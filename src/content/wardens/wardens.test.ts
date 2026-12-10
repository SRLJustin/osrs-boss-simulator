// Wardens P3 / P4 on the real engine over a mask of the arena floor (docs/bosses/wardens.md): each measured timing
// pinned - slam order, timing and hit tiles, siphon thresholds and waves, the enrage heal, lightning and collapse
// cadence, phantom cadence and prayer ticks, the P3 -> P4 flow and the P4 start.

import { describe, expect, it } from 'vitest';
import { Collision, type ActorRef, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type NpcController, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { INVOCATIONS, NPC, PLANE, SEQ, SIPHON_LAYOUTS, SLAM_CADENCE, SLAM_ORIGIN, akkhaSplat, baseHp, floorTiles, onFloor, siphonTiles, slamCadence, slamHitOffset, slamTiles } from './data';
import { createFight, INVOCATION_OPTION, readOptions, type WardensInstance } from './fight';
import { wardensEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const PLAYER: ActorRef = { kind: 'player', pid: 0 };

/** The floor trapezoid (map dump of region 15696 plane 1: rows 5157..5165). */
function room() {
  const m = createCollisionMap(3904, 5120, 64, 64);
  for (let y = 5120; y < 5184; y++) for (let x = 3904; x < 3968; x++) if (!onFloor(T(x, y))) m.add(x, y, PLANE, Collision.Object);
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'mapAnim', 'projectile', 'projectileToTile', 'heal', 'queueHit', 'addLoc', 'spawnNpc', 'despawnNpc', 'message', 'damageNpc', 'spotAnim', 'soundAt']);

function recording(c: EncounterContext, log: Call[]): EncounterContext {
  return new Proxy(c, {
    get(target, k) {
      const v = Reflect.get(target, k) as unknown;
      if (typeof v !== 'function') return v;
      const f = (v as (...a: unknown[]) => unknown).bind(target);
      return LOGGED.has(String(k)) ? (...a: unknown[]) => (log.push({ tick: target.now, fn: String(k), args: a }), f(...a)) : f;
    },
  });
}

function start(options: Record<string, boolean | string> = {}, seed = 1) {
  let inst!: WardensInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...wardensEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(recording(c, calls));
      const wrap = (ctl: NpcController | undefined): NpcController | undefined =>
        ctl && {
          tick: (n, cc) => ctl.tick(n, recording(cc, calls)),
          modifyIncoming: ctl.modifyIncoming && ((n, h, cc) => ctl.modifyIncoming!(n, h, recording(cc, calls))),
          onHit: (n, d, b, cc, s) => ctl.onHit?.(n, d, b, recording(cc, calls), s),
          onDeath: (n, cc) => ctl.onDeath?.(n, recording(cc, calls)),
        };
      return {
        onTickStart: (cc) => inst.onTickStart!(recording(cc, calls)),
        controller: (n) => wrap(inst.controller(n)),
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, recording(cc, calls)),
        onPlayerHit: (d, l, cc) => inst.onPlayerHit?.(d, l, recording(cc, calls)),
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { raidLevel: '0', ...options }, loadout: loadout(), collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, calls, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

let pt = 0;
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });

function runUntil(r: Run, until: () => boolean, max: number, each?: (next: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < max && !until(); i++) {
    r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const runN = (r: Run, n: number, each?: (next: number) => InputPacket[]) => {
  const end = r.engine.world.tick + n;
  return runUntil(r, () => r.engine.world.tick >= end, n, each);
};
/** Teleport the player (test only): walk packets are refused while far, so place via ctx. */
const place = (r: Run, p: Tile) => r.ctx().placePlayer(p);
const of = (r: Run, fn: string) => r.calls.filter((c) => c.fn === fn);
const seqTicks = (r: Run, seqs: readonly number[]) => of(r, 'playSeq').filter((c) => seqs.includes(c.args[1] as number)).map((c) => c.tick);
const logOf = (r: Run, prefix: string) => r.s().log.filter((l) => l.what.startsWith(prefix));
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));
const SLOW = [SEQ.slamWest[0], SEQ.slamEast[0], SEQ.slamCentre[0]];
const FAST = [SEQ.slamWest[1], SEQ.slamEast[1], SEQ.slamCentre[1]];
const warden = (r: Run) => r.s().warden!;
const hitWarden = (r: Run, n: number) => r.ctx().damageNpc(warden(r), n, PLAYER);

describe('Wardens: arena and stats (wardens.md 2, 3)', () => {
  it('scales her hp with the raid level, rounded to 10 (22/22 recorded)', () => {
    expect([0, 150, 300, 500].map(baseHp)).toEqual([880, 1410, 1940, 2640]);
    const r = start({ raidLevel: '300' });
    expect(warden(r).hp).toBe(1940);
    expect(warden(r).spawn.npcId).toBe(NPC.Tumeken.warden);
    expect(warden(r).tile).toEqual(T(3934, 5152));
  });

  it('puts you on one of the nine entry tiles and Amascut behind her', () => {
    const r = start();
    const p = r.engine.world.player.tile;
    expect(p.x >= 3935 && p.x <= 3937 && p.y >= 5160 && p.y <= 5162).toBe(true);
    expect(r.engine.world.npcs.map((n) => n.spawn.npcId)).toContain(NPC.amascut);
  });

  it('has the floor trapezoid of the map: 9 at the front row, 21 from 5163', () => {
    const rows = new Map<number, number>();
    for (const p of floorTiles()) rows.set(p.y, (rows.get(p.y) ?? 0) + 1);
    expect([...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, n]) => n)).toEqual([9, 11, 13, 15, 17, 19, 21, 21, 21]);
  });
});

describe('Wardens P3: slams (wardens.md 4)', () => {
  it('the speed invocations set the slam cadence: none 7, Overclocked 5, Overclocked 2 4, Insanity 3 (4.3)', () => {
    expect(INVOCATIONS.map((invocation) => readOptions({ invocation }).cadence)).toEqual([7, 5, 4, 3]);
    expect(readOptions({}).cadence).toBe(7);
    // Only no invocation drops to 6 below half hp.
    expect(INVOCATIONS.map((i) => slamCadence(SLAM_CADENCE[i], 439, 880))).toEqual([6, 5, 4, 3]);
    expect(INVOCATIONS.map((i) => slamCadence(SLAM_CADENCE[i], 440, 880))).toEqual([7, 5, 4, 3]);
  });

  it('slams every 5 / 4 / 3 ticks on Overclocked / Overclocked 2 / Insanity, slow seqs at 5, fast at 4 and 3', () => {
    for (const [invocation, first, gap, seqs] of [['Overclocked', 6, 5, SLOW], ['Overclocked 2', 6, 4, FAST], ['Insanity', 4, 3, FAST]] as const) {
      const r = start({ invocation });
      r.s().waves = 4;
      runN(r, first + 3 * gap);
      expect(seqTicks(r, seqs)).toEqual([0, 1, 2, 3].map((k) => first + k * gap));
      expect(seqTicks(r, seqs === SLOW ? FAST : SLOW)).toEqual([]);
    }
  });

  it('with no speed invocation switches 7 -> 6 at the slam decided under 50% hp', () => {
    const r = start();
    r.s().waves = 4;
    runN(r, 14);
    expect(seqTicks(r, SLOW)).toEqual([6, 13]);
    r.ctx().setNpcHp(warden(r), 439);
    runN(r, 20);
    // The slam at 13 was decided at full hp (next 20); from 20 on every 6.
    expect(seqTicks(r, SLOW)).toEqual([6, 13, 20, 26, 32]);
  });

  it('opens west at S+6, then east, centre, west every 7 ticks with the slow seqs', () => {
    const r = start();
    const S = r.s().startTick;
    runN(r, 30);
    expect(seqTicks(r, SLOW).map((t) => t - S)).toEqual([6, 13, 20, 27]);
    expect(logOf(r, 'slam').map((l) => l.what)).toEqual(['slam west', 'slam east', 'slam centre', 'slam west']);
    expect(of(r, 'playSeq').filter((c) => c.tick === S + 6).map((c) => c.args[1])).toEqual([SEQ.slamWest[0]]);
  });

  it('on Insanity opens at S+4 with the fast seqs, every 3 ticks', () => {
    const r = start({ invocation: 'Insanity' });
    const S = r.s().startTick;
    runN(r, 14);
    expect(seqTicks(r, FAST).map((t) => t - S)).toEqual([4, 7, 10, 13]);
  });

  it('hits every floor tile but the safe side: 78 a side, 138 for centre (1017/1017)', () => {
    expect(slamTiles('west')).toHaveLength(78);
    expect(slamTiles('east')).toHaveLength(78);
    expect(slamTiles('centre')).toHaveLength(138);
    expect(slamTiles('west').every((p) => p.x >= 3936)).toBe(true);
    expect(slamTiles('centre').some((p) => p.x === 3936)).toBe(false);
  });

  it('sends one mapanim per hit tile with delay base + 6 * max(|dx|, dy)', () => {
    const r = start();
    runN(r, 6);
    const anims = of(r, 'mapAnim').filter((c) => c.tick === 6);
    expect(anims).toHaveLength(78);
    const front = anims.find((c) => (c.args[0] as Tile).x === 3936 && (c.args[0] as Tile).y === 5157)!;
    expect(front.args[3]).toBe(90);
    const corner = anims.find((c) => (c.args[0] as Tile).x === 3946 && (c.args[0] as Tile).y === 5165)!;
    expect(corner.args[3]).toBe(90 + 60);
  });

  it('lands the front rows at A+3 (slow) / A+2 (fast) and the back rows a tick later, from the tile at hit - 1', () => {
    expect(slamHitOffset(T(3937, 5158), false)).toBe(3);
    expect(slamHitOffset(T(3937, 5158), true)).toBe(2);
    expect(slamHitOffset(T(3937, 5164), false)).toBe(4);
    expect(slamHitOffset(T(3937, 5164), true)).toBe(3);
    // Standing east of the column on the west-safe slam: hit at A+3.
    const r = start();
    place(r, T(3938, 5159));
    const rs = runN(r, 10);
    expect(hits(rs, 'Warden slam').map((h) => h.tick)).toEqual([9]);
    // West of it: nothing.
    const safe = start();
    place(safe, T(3934, 5159));
    expect(hits(runN(safe, 10), 'Warden slam')).toEqual([]);
  });

  it('cannot die before the enrage: P3 hp stops at 1 until the 5% enrage', () => {
    const r = start({ stage: 'Phase 3' });
    const w = warden(r);
    expect(wardensEncounter.create).toBeDefined();
    const ctl = r.inst().controller(w)!;
    expect(ctl.modifyIncoming!(w, { source: PLAYER, style: 'melee', damage: 5000 }, r.ctx())).toBe(w.hp - 1);
  });
});

describe('Wardens P3: siphons (wardens.md 5)', () => {
  it('charges a tick before the first slot under 80%, siphons at C+6 on the solo layout, releases on tick 15', () => {
    const r = start();
    runN(r, 1);
    hitWarden(r, 880 - 704);
    expect(warden(r).hp).toBe(704);
    runUntil(r, () => r.s().phase === 'wave', 20);
    const C = r.engine.world.tick;
    // The first slot was S+6: no slam, the charge at S+5.
    expect(C).toBe(5);
    expect(seqTicks(r, [SEQ.charge])).toEqual([C]);
    expect(warden(r).spawn.npcId).toBe(NPC.Tumeken.charging);
    runN(r, 6);
    const live = r.engine.world.npcs.filter((n) => !n.dead && n.spawn.npcId === NPC.siphon);
    expect(live.map((n) => n.tile)).toEqual(siphonTiles(0));
    expect(r.s().wave!.releaseAt).toBe(C + 6 + 15 - 1);
    runUntil(r, () => r.s().phase === 'p3', 30);
    expect(seqTicks(r, [SEQ.release])).toEqual([C + 6 + 14]);
    expect(r.s().nextSlot).toBe(C + 20 + 9);
    // Charging form until release + 5 (replays/bosses/toa/OSRS-TOA-RIGHT-JUSTIN t2840 -> t2845).
    expect(warden(r).spawn.npcId).toBe(NPC.Tumeken.charging);
    runN(r, 4);
    expect(warden(r).spawn.npcId).toBe(NPC.Tumeken.charging);
    runN(r, 1);
    expect(warden(r).spawn.npcId).toBe(NPC.Tumeken.warden);
    runN(r, 5);
    expect(logOf(r, 'slam').map((l) => l.what)).toEqual(['slam west']);
  });

  it('sends the release floor wave over every floor tile without a siphon, delay 30 + 6 * Chebyshev from (3936,5161)', () => {
    const r = start();
    runN(r, 1);
    hitWarden(r, 200);
    runUntil(r, () => r.s().phase === 'wave', 20);
    runUntil(r, () => r.s().log.some((l) => l.what === 'release'), 40);
    const R = r.engine.world.tick;
    const wave = of(r, 'mapAnim').filter((c) => c.tick === R && [2220, 2221, 2222, 2223].includes(c.args[1] as number));
    expect(wave).toHaveLength(floorTiles().length - 4);
    for (const c of wave) {
      const p = c.args[0] as Tile;
      expect(siphonTiles(0).some((q) => q.x === p.x && q.y === p.y)).toBe(false);
      expect(c.args[3]).toBe(30 + 6 * Math.max(Math.abs(p.x - 3936), Math.abs(p.y - 5161)));
    }
  });

  it('beams and sounds every siphon, blue or reversed, every 2 ticks', () => {
    const r = start();
    runN(r, 1);
    hitWarden(r, 200);
    runUntil(r, () => r.s().phase === 'wave', 20);
    runN(r, 6);
    const S = r.engine.world.tick;
    r.ctx().damageNpc(r.s().wave!.siphons[0]!.npc, 1, PLAYER);
    runN(r, 4);
    const beams = of(r, 'projectileToTile').filter((c) => (c.args[0] as { spotAnimId: number }).spotAnimId === 2227).map((c) => c.tick - S);
    const loops = of(r, 'soundAt').filter((c) => c.args[1] === 6230).map((c) => c.tick - S);
    expect(beams).toEqual([2, 2, 2, 2, 4, 4, 4, 4]);
    expect(loops).toEqual(beams);
  });

  it('staggers two ticks after the last siphon is reversed and takes 5% of base hp a tick later', () => {
    const r = start();
    runN(r, 1);
    hitWarden(r, 200);
    runUntil(r, () => r.s().phase === 'wave', 20);
    runN(r, 6);
    const hpBefore = warden(r).hp;
    for (const x of [...r.s().wave!.siphons]) r.ctx().damageNpc(x.npc, 1, PLAYER);
    const R = r.engine.world.tick;
    expect(r.s().wave!.reversedAt).toBe(R);
    expect(r.engine.world.npcs.filter((n) => !n.dead && n.spawn.npcId === NPC.siphonReversed)).toHaveLength(4);
    runN(r, 3);
    expect(seqTicks(r, [SEQ.stagger])).toEqual([R + 2]);
    expect(of(r, 'damageNpc').filter((c) => c.tick === R + 3).map((c) => c.args[1])).toEqual([Math.round(880 * 0.05)]);
    expect(warden(r).hp).toBe(hpBefore - 44);
    expect(r.s().nextSlot).toBe(R + 2 + 9);
  });

  it('reverses only to melee', () => {
    const r = start();
    runN(r, 1);
    hitWarden(r, 200);
    runUntil(r, () => r.s().phase === 'wave', 20);
    runN(r, 6);
    const sp = r.s().wave!.siphons[0]!;
    const ctl = r.inst().controller(sp.npc)!;
    expect(ctl.modifyIncoming!(sp.npc, { source: PLAYER, style: 'ranged', damage: 5 }, r.ctx())).toBe(0);
    expect(ctl.modifyIncoming!(sp.npc, { source: PLAYER, style: 'magic', damage: 5 }, r.ctx())).toBe(0);
    expect(ctl.modifyIncoming!(sp.npc, { source: PLAYER, style: 'melee', damage: 5 }, r.ctx())).toBe(5);
  });

  it('waves at 80/60/40/20% with 4, 5, 6, 7 siphons; the east phantom joins with wave 2, the west with wave 3', () => {
    const r = start();
    const counts: number[] = [];
    for (let wave = 0; wave < 4; wave++) {
      r.inst().practice!('siphons', r.ctx());
      runUntil(r, () => r.s().phase === 'wave', 40);
      runN(r, 6);
      counts.push(r.s().wave!.siphons.length);
      if (wave === 1) expect(r.s().phantoms.map((p) => p.npc.spawn.npcId)).toEqual([NPC.Tumeken.east]);
      if (wave === 2) expect(r.s().phantoms.map((p) => p.npc.spawn.npcId)).toEqual([NPC.Tumeken.east, NPC.Tumeken.west]);
      runUntil(r, () => r.s().phase === 'p3', 40);
    }
    expect(counts).toEqual(SIPHON_LAYOUTS.map((l) => l.length));
    expect(r.s().waves).toBe(4);
  });

  it('on Insanity carries the rotation on after a wave instead of restarting west', () => {
    const r = start({ invocation: 'Insanity' });
    runN(r, 4);
    expect(logOf(r, 'slam').map((l) => l.what)).toEqual(['slam west']);
    r.inst().practice!('siphons', r.ctx());
    runUntil(r, () => r.s().phase === 'wave', 10);
    runUntil(r, () => r.s().phase === 'p3', 40);
    runN(r, 10);
    expect(logOf(r, 'slam').map((l) => l.what)[1]).toBe('slam east');
  });
});

describe('Wardens P4: the enrage (wardens.md 6)', () => {
  it('enrages on the hit taking her under 5%: heal of exactly 20% of base, slams stop', () => {
    const r = start({ raidLevel: '300' });
    runN(r, 1);
    hitWarden(r, 1940 - 90);
    expect(r.s().phase).toBe('p4');
    const E = r.engine.world.tick;
    expect(r.s().enrageTick).toBe(E);
    expect(of(r, 'heal').map((c) => c.args[1])).toEqual([388]);
    expect(warden(r).hp).toBe(90 + 388);
    expect(seqTicks(r, [SEQ.enrage])).toEqual([E]);
    runN(r, 30);
    expect(logOf(r, 'slam')).toEqual([]);
  });

  it('casts lightning shadows on 3 ticks every 6 from E+5, striking 3 ticks after each', () => {
    const r = start();
    runN(r, 1);
    hitWarden(r, 840);
    const E = r.s().enrageTick;
    runN(r, 30);
    const shadows = [...new Set(of(r, 'mapAnim').filter((c) => c.args[1] === 1446).map((c) => c.tick - E))];
    expect(shadows.slice(0, 12)).toEqual([5, 6, 7, 11, 12, 13, 17, 18, 19, 23, 24, 25]);
    const strikes = [...new Set(of(r, 'mapAnim').filter((c) => c.args[1] === 2197).map((c) => c.tick - E))];
    expect(strikes.slice(0, 6)).toEqual([8, 9, 10, 14, 15, 16]);
    // First bursts 9 / 8 / 6 bolts.
    const n = (k: number) => of(r, 'mapAnim').filter((c) => c.args[1] === 1446 && c.tick === E + k).length;
    expect([n(5), n(6), n(7)]).toEqual([9, 8, 6]);
  });

  it('hits whoever stands on a struck tile at the end of the tick before the strike', () => {
    const r = start({ invincible: true });
    runN(r, 1);
    hitWarden(r, 840);
    const rs = runN(r, 40);
    const struck = of(r, 'mapAnim').filter((c) => c.args[1] === 2197);
    for (const h of hits(rs, 'Red lightning')) expect(struck.some((c) => c.tick === h.tick)).toBe(true);
  });

  it('drops the back row at E+6 and each next row 18 ticks later (12 on Insanity)', () => {
    for (const [invocation, gap] of [['None', 18], ['Insanity', 12]] as const) {
      const r = start({ invocation });
      runN(r, 1);
      hitWarden(r, 840);
      const E = r.s().enrageTick;
      runN(r, 6 + 2 * gap + 4);
      expect(logOf(r, 'collapse').map((l) => [l.tick - E, l.what])).toEqual([[6, 'collapse 5165'], [6 + gap, 'collapse 5164'], [6 + 2 * gap, 'collapse 5163']]);
      expect(r.s().collapsed.size).toBe(63);
      expect(r.engine.world.collision.flags(3936, 5165, PLANE) & Collision.BlockMovementFull).not.toBe(0);
    }
  });

  it("Amascut: 2229 every 2 ticks from E+9, 2230 at E+16 and every 12, no 2229 the tick after a 2230", () => {
    const r = start();
    runN(r, 1);
    hitWarden(r, 840);
    const E = r.s().enrageTick;
    runN(r, 45);
    const spots = (id: number) => of(r, 'spotAnim').filter((c) => c.args[1] === id && (c.args[0] as { index: number }).index === r.s().amascut!.index).map((c) => c.tick - E);
    // replays/bosses/toa/OSRS-TOA-LEFT-JUSTIN enrage t3002: 2229 at +9, 11, 13, 15, 19 ...; 2230 at +16, 28, 40.
    expect(spots(2230)).toEqual([16, 28, 40]);
    expect(spots(2229).slice(0, 8)).toEqual([9, 11, 13, 15, 19, 21, 23, 25]);
    expect(spots(2229)).not.toContain(29);
  });

  it('the warden shows spotanim 2219 every 3 ticks from S+1', () => {
    const r = start();
    runN(r, 20);
    const ticks = of(r, 'spotAnim').filter((c) => c.args[1] === 2219).map((c) => c.tick);
    expect(ticks).toEqual([1, 4, 7, 10, 13, 16, 19]);
  });

  it('dies only in P4: death npcs, the message, then won once the phantoms leave', () => {
    const r = start();
    runN(r, 1);
    hitWarden(r, 840);
    hitWarden(r, 5000);
    expect(r.s().phase).toBe('dead');
    expect(of(r, 'message').map((c) => c.args[0])).toEqual([expect.stringMatching(/^Challenge complete: The Wardens/)]);
    expect(r.engine.world.npcs.filter((n) => !n.dead && n.spawn.npcId === NPC.Tumeken.death)).toHaveLength(5);
    expect(runN(r, 4).at(-1)!.status).toBe('won');
  });

  it('Phase 3 ends at the enrage; Whole fight goes on into P4', () => {
    const p3 = start({ stage: 'Phase 3' });
    runN(p3, 1);
    hitWarden(p3, 840);
    expect(p3.s().phase).toBe('done');
    expect(runN(p3, 1)[0]!.status).toBe('won');
    const whole = start({ stage: 'Whole fight' });
    runN(whole, 1);
    hitWarden(whole, 840);
    expect(whole.s().phase).toBe('p4');
    expect(runN(whole, 1)[0]!.status).toBe('running');
  });

  it('Phase 4 starts with both phantoms up, defence 180 and the enrage on S+1', () => {
    const r = start({ stage: 'Phase 4', warden: 'Elidinis' });
    expect(r.s().phantoms.map((p) => p.npc.spawn.npcId)).toEqual([NPC.Elidinis.east, NPC.Elidinis.west]);
    expect(warden(r).defence).toBe(180);
    runN(r, 1);
    expect(r.s().enrageTick).toBe(1);
    expect(warden(r).hp).toBe(43 + 176);
  });
});

describe('Wardens: phantoms (wardens.md 6.4, 7)', () => {
  it('attack 8 after spawning, every 8 before the enrage and every 5 after', () => {
    const r = start({ stage: 'Phase 4' });
    runN(r, 30);
    // The enrage is at 1, so every attack after the first waits the enraged cycle.
    expect(seqTicks(r, [SEQ.zebak])).toEqual([8, 13, 18, 23, 28]);
    expect(seqTicks(r, [SEQ.baba])).toEqual([8, 13, 18, 23, 28]);
    const ins = start({ stage: 'Phase 4', invocation: 'Insanity' });
    runN(ins, 20);
    expect(seqTicks(ins, [SEQ.zebak])).toEqual([7, 11, 15, 19]);
    expect(seqTicks(ins, [SEQ.baba])).toEqual([7, 10, 13, 16, 19]);
  });

  it("Zebak's rock reads the prayer at A+7 and lands at A+8, blocked by the matching prayer", () => {
    const r = start({ stage: 'Phase 4' });
    runN(r, 8);
    const q = of(r, 'queueHit').find((c) => (c.args[0] as { label: string }).label.startsWith("Zebak's"))!;
    const h = q.args[0] as { prayerTick: number; applyTick: number; blockedByPrayer: boolean };
    expect([q.tick, h.prayerTick, h.applyTick, h.blockedByPrayer]).toEqual([8, 15, 16, true]);
  });

  it("Ba-Ba's boulder lands 6 ticks later on your tile of the tick before", () => {
    const r = start({ stage: 'Phase 4' });
    runN(r, 7);
    const tile = r.engine.world.player.tile;
    runN(r, 1);
    const anim = of(r, 'mapAnim').find((c) => c.args[1] === 2250)!;
    expect([anim.tick, anim.args[0]]).toEqual([8, tile]);
    const rs = runN(r, 6);
    expect(hits(rs, "Ba-Ba's Phantom boulder").map((h) => h.tick)).toEqual([14]);
  });

  it("Ba-Ba's boulder on Insanity is the faster one (2251), landing 4 ticks later", () => {
    const r = start({ stage: 'Phase 4', invocation: 'Insanity' });
    runN(r, 6);
    const tile = r.engine.world.player.tile;
    runN(r, 1);
    const anim = of(r, 'mapAnim').find((c) => c.args[1] === 2251)!;
    expect([anim.tick, anim.args[0]]).toEqual([7, tile]);
    expect(of(r, 'mapAnim').some((c) => c.args[1] === 2250)).toBe(false);
    expect(r.s().ground.find((g) => g.kind === 'boulder')!.decide).toBe(10);
    expect(hits(runN(r, 4), "Ba-Ba's Phantom boulder").map((h) => h.tick)).toEqual([11]);
  });

  it("Kephri's bombs are 3x3 with Aerial Assault (default), one tile without", () => {
    for (const [aerial, size, shadows] of [[undefined, 3, 9], [false, 1, 0]] as const) {
      const r = start({ stage: 'Phase 4', warden: 'Elidinis', ...(aerial === undefined ? {} : { [INVOCATION_OPTION.aerialAssault]: aerial }) });
      runN(r, 11);
      const bomb = r.s().ground.find((g) => g.kind === 'bomb')!;
      expect(bomb.size).toBe(size);
      expect(of(r, 'mapAnim').filter((c) => c.tick === 11 && c.args[1] === 1447)).toHaveLength(shadows);
    }
  });

  it('Quiet Prayers lets a protected phantom hit roll up to 10% of its max; off it is blocked', () => {
    const quiet = start({ stage: 'Phase 4', [INVOCATION_OPTION.quietPrayers]: true });
    runN(quiet, 8);
    const q = of(quiet, 'queueHit').find((c) => (c.args[0] as { label: string }).label.startsWith("Zebak's"))!;
    expect((q.args[0] as { prayed?: unknown }).prayed).toEqual({ minHit: 0, maxHit: 3 });
    const plain = start({ stage: 'Phase 4' });
    runN(plain, 8);
    const p = of(plain, 'queueHit').find((c) => (c.args[0] as { label: string }).label.startsWith("Zebak's"))!;
    expect((p.args[0] as { prayed?: unknown }).prayed).toBeUndefined();
  });

  it('Deadly Prayers drains prayer by 20% of each hit taken', () => {
    const drained = (deadly: boolean): number => {
      const r = start({ stage: 'Phase 4', [INVOCATION_OPTION.deadlyPrayers]: deadly });
      const before = r.engine.world.player.prayerPoints;
      r.ctx().queueHit({ source: PLAYER, target: PLAYER, style: 'typeless', minHit: 50, maxHit: 50, prayerTick: 0, applyTick: 0, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
      r.engine.runTick([]);
      return before - r.engine.world.player.prayerPoints;
    };
    // Same seed both ways: the difference is the hit's drain alone.
    expect(drained(true) - drained(false)).toBe(10);
  });

  it('Akkha fires at most 3 of a style, then a switch slot; the splat lands floor((flight + 19) / 30) after launch', () => {
    expect([30, 36, 48, 66, 70, 72, 80, 100, 120, 150].map(akkhaSplat)).toEqual([1, 1, 2, 2, 2, 3, 3, 3, 4, 5]);
    for (const seed of [1, 2, 3, 4]) {
      const r = start({ stage: 'Phase 4', warden: 'Elidinis' }, seed);
      runN(r, 150);
      const seqs = of(r, 'playSeq').map((c) => c.args[1] as number).filter((id) => id === SEQ.akkhaRanged || id === SEQ.akkhaMagic || id === SEQ.akkhaSwitch);
      let run = 0;
      for (let i = 0; i < seqs.length; i++) {
        if (seqs[i] === SEQ.akkhaSwitch) {
          expect(run).toBeGreaterThan(0);
          if (i + 1 < seqs.length) expect(seqs[i + 1]).not.toBe(seqs[i - 1]);
          run = 0;
        } else {
          run++;
          expect(run).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it("Akkha opens ranged and fires at A+2, read at launch", () => {
    const r = start({ stage: 'Phase 4', warden: 'Elidinis' }, 3);
    runN(r, 40);
    const seqs = of(r, 'playSeq').filter((c) => ([SEQ.akkhaRanged, SEQ.akkhaMagic, SEQ.akkhaSwitch] as number[]).includes(c.args[1] as number));
    const first = seqs.find((c) => c.args[1] !== SEQ.akkhaSwitch)!;
    const shots = of(r, 'queueHit').filter((c) => (c.args[0] as { label: string }).label.startsWith("Akkha's"));
    expect(shots.length).toBeGreaterThan(0);
    expect(shots[0]!.tick).toBe(first.tick + 2);
    expect((shots[0]!.args[0] as { prayerTick: number }).prayerTick).toBe(first.tick + 2);
  });
});

describe('Wardens: the slam origin', () => {
  it('sits 5 tiles in front of her SW tile, one east', () => {
    expect(SLAM_ORIGIN).toEqual(T(3936, 5157));
  });
});
