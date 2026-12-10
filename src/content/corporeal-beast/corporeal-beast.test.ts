// The Corporeal Beast on the real engine over its room's floor (docs/bosses/corporeal-beast.md): each number of data.ts
// pinned, the core's throw / siphon / jump, a kill and a death with Invincible off, the manifest holding every id emitted.

import { describe, expect, it } from 'vitest';
import {
  CYCLES_PER_TICK, Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile,
  type TickReport, type WorldSnapshot as Snapshot,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AOE, ATTACK_SPEED, CORE_COMBAT, CORP_DESPAWN, CORP_TILE, FLOOR, FLOOR_BASE, JUMP, MAGIC_FLIGHT, MAX_HIT, NPC, PLANE, SEQ, SIPHON,
  SIPHON_MESSAGE, SOUND, SPLIT_FLIGHT, SPOT, STARTS, STOMP, STOMP_MESSAGE, THROW, THROW_BOX, jumpEnd, jumpTicks, landTicks,
  magicEnd, pickAttack, prayedMax, sourceTile, splitEnd, splitHitAfterLand, throwTicks,
} from './data';
import { LABEL, createFight, type CorpInstance } from './fight';
import { corporealBeastEncounter } from '.';

/** The room's floor on plane 2 from FLOOR (cache collision of region 11842); everything else blocked. */
function room() {
  const m = createCollisionMap(FLOOR_BASE.x, FLOOR_BASE.y, 64, 64);
  for (let y = FLOOR_BASE.y; y < FLOOR_BASE.y + 64; y++) {
    for (let x = FLOOR_BASE.x; x < FLOOR_BASE.x + 64; x++) {
      const row = FLOOR[FLOOR.length - 1 - (y - FLOOR_BASE.y)];
      if (row?.[x - FLOOR_BASE.x] !== '.') m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

/** Scythe of vitur (a hand row of the unit item table): not corpbane, so every hit is halved. */
const SCYTHE = loadout({ equipment: { weapon: { id: 22325, qty: 1 } } });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = SCYTHE) {
  let inst!: CorpInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...corporealBeastEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true, snaps?: Snapshot[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    snaps?.push(r.engine.snapshot());
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsOn = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events.filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((e) => ({ ...e, tick: x.tick })));
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Projectiles of `id` launched on the snapshot's tick. */
const launched = (snap: Snapshot, id: number) => snap.projectiles.filter((x) => x.spotAnimId === id && x.startCycle >= snap.tick * CYCLES_PER_TICK);
const rel = (snap: Snapshot, c: number) => c - snap.tick * CYCLES_PER_TICK;
const npcSeq = (snap: Snapshot, id: number) => snap.actors.find((a) => a.npcId === id)?.actionSeq;
const newSeq = (snap: Snapshot, id: number) => {
  const s = npcSeq(snap, id);
  return s && s.startCycle >= snap.tick * CYCLES_PER_TICK ? s.seqId : null;
};
const attack = (r: Run, idx: () => number) => {
  let pt = 0;
  return () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: idx(), op: 2 } as InputPacket];
};

describe('Corporeal Beast: spawn and data', () => {
  it('the player at the entrance tile, the 5x5 beast with 2000 hp on his spawn tile facing west, no core', () => {
    const r = start();
    const b = r.s().boss;
    expect(r.engine.world.player.tile).toEqual(STARTS.Entrance);
    expect([b.tile, b.spawn.size, b.maxHp, b.spawn.npcId, b.spawn.orientation, b.spawn.combat.attackSpeed]).toEqual([CORP_TILE, 5, 2000, NPC.corp, 512, 4]);
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.core)).toEqual([]);
  });

  it('attack choice: in reach 2 / 5 melee and 1 / 5 each spell; out of reach 1 / 3 each spell', () => {
    expect([0, 1, 2, 3, 4].map((x) => pickAttack(true, x))).toEqual(['melee', 'melee', 'high', 'drain', 'aoe']);
    expect([0, 1, 2].map((x) => pickAttack(false, x))).toEqual(['high', 'drain', 'aoe']);
  });

  it('magic flight law: source clamped into the inner 3x3, end 21 + 10 per tile (at least 1), splat on floor(end / 30)', () => {
    expect(sourceTile(CORP_TILE, T(2974, 4256))).toEqual(T(2994, 4256));
    expect(sourceTile(CORP_TILE, T(3010, 4240))).toEqual(T(2996, 4255));
    expect([1, 2, 3, 4, 6, 7, 9, 20].map(magicEnd)).toEqual([31, 41, 51, 61, 81, 91, 111, 221]);
    expect([31, 51, 61, 81, 91, 221].map(landTicks)).toEqual([1, 1, 2, 2, 3, 7]);
    expect([1, 2, 3].map(splitEnd)).toEqual([41, 51, 61]);
    expect([41, 51, 61].map(splitHitAfterLand)).toEqual([3, 3, 4]);
    expect([65, 55, 40, 30, 20].map(prayedMax)).toEqual([43, 36, 26, 20, 13]);
    expect([jumpEnd(6), jumpEnd(7), jumpTicks(105), jumpTicks(155), throwTicks(105), throwTicks(55)]).toEqual([105, 155, 3, 4, 2, 1]);
  });
});

describe('Corporeal Beast: attacks', () => {
  it('first attack on tick 1, then every 4 ticks (now and then 3); only spells from the entrance', () => {
    const r = start({}, 3);
    runN(r, 400);
    const a = r.s().attacks.filter((x) => x.kind !== 'stomp');
    expect(a[0]!.tick).toBe(1);
    const gaps = a.slice(1).map((x, i) => x.tick - a[i]!.tick);
    expect(gaps.every((g) => g === ATTACK_SPEED || g === ATTACK_SPEED - 1)).toBe(true);
    expect(gaps.filter((g) => g === ATTACK_SPEED).length).toBeGreaterThan(gaps.length * 0.9);
    expect(a.some((x) => x.kind === 'melee')).toBe(false);
    expect(new Set(a.map((x) => x.kind))).toEqual(new Set(['high', 'drain', 'aoe']));
  });

  it('each spell plays its own seq and projectile on the attack tick, from the clamped tile, the splat on cast + floor(end / 30)', () => {
    const r = start({}, 5);
    const snaps: Snapshot[] = [];
    const rs = runN(r, 120, undefined, true, snaps);
    const seqOf = { high: SEQ.high, drain: SEQ.drain, aoe: SEQ.aoe } as const;
    const spotOf = { high: SPOT.high, drain: SPOT.drain, aoe: SPOT.aoe } as const;
    let checked = 0;
    for (const a of r.s().attacks) {
      if (a.kind === 'melee' || a.kind === 'stomp' || a.kind === 'throw') continue;
      const snap = snaps[a.tick - 1]!;
      expect(newSeq(snap, NPC.corp)).toBe(seqOf[a.kind]);
      const p = launched(snap, spotOf[a.kind]).find((x) => rel(snap, x.startCycle) === MAGIC_FLIGHT.start)!;
      const me = STARTS.Entrance;
      expect(p.sourceTile).toEqual(sourceTile(CORP_TILE, me));
      expect(rel(snap, p.endCycle)).toBe(magicEnd(cheb(p.sourceTile, me)));
      expect([p.startHeight, p.endHeight, p.slope, p.progress]).toEqual([190, a.kind === 'aoe' ? 0 : 124, 10, 127]);
      const at = a.tick + landTicks(rel(snap, p.endCycle));
      if (a.kind !== 'aoe' && at <= rs.length) {
        expect(hitsOn(rs, LABEL[a.kind]).some((h) => h.tick === at)).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('Protect from Magic takes a third off every spell (max 43 / 36), the AoE parts too', () => {
    const r = start({ quickPrayersOn: true }, 7, loadout({ equipment: { weapon: { id: 22325, qty: 1 } }, quickPrayers: ['protect_from_magic'] }));
    const rs: TickReport[] = [];
    for (let i = 0; i < 6; i++) {
      (r.engine.world.player as { prayerPoints: number }).prayerPoints = 99;
      rs.push(...runN(r, 100));
    }
    const high = hitsOn(rs, LABEL.high), drain = hitsOn(rs, LABEL.drain);
    expect(high.length).toBeGreaterThan(10);
    expect(Math.max(...high.map((h) => h.damage))).toBeLessThanOrEqual(prayedMax(MAX_HIT.high));
    expect(Math.max(...drain.map((h) => h.damage))).toBeLessThanOrEqual(prayedMax(MAX_HIT.drain));
    expect(Math.max(0, ...hitsOn(rs, LABEL.aoe).map((h) => h.damage))).toBeLessThanOrEqual(prayedMax(MAX_HIT.aoe));
    expect(high.every((h) => h.prayed === 'protect_from_magic')).toBe(true);
  });

  it('beside him he claws (seq 1682 / 1683, splat on that tick, crush) and Protect from Melee blocks it', () => {
    const r = start({ start: 'Beside him', quickPrayersOn: true }, 2, loadout({ equipment: { weapon: { id: 22325, qty: 1 } }, quickPrayers: ['protect_from_melee'] }));
    const snaps: Snapshot[] = [];
    const rs = runN(r, 200, undefined, true, snaps);
    const claws = r.s().attacks.filter((a) => a.kind === 'melee');
    expect(claws.length).toBeGreaterThan(10);
    for (const c of claws) {
      expect([SEQ.claw1, SEQ.claw2]).toContain(newSeq(snaps[c.tick - 1]!, NPC.corp));
      const h = hitsOn(rs, LABEL.melee).find((x) => x.tick === c.tick)!;
      expect([h.damage, h.prayed]).toEqual([0, 'protect_from_melee']);
    }
    // 40% melee in reach: about 2 of 5 attacks.
    const share = claws.length / r.s().attacks.filter((a) => a.kind !== 'stomp').length;
    expect(share).toBeGreaterThan(0.25);
    expect(share).toBeLessThan(0.55);
  });
});

describe('Corporeal Beast: the AoE', () => {
  it('lands on cast + floor(end / 30) with a splash and six splits to distinct 7x7 tiles; its 3x3 hits on landing + 1, each split on landing + 2 + floor(end / 30)', () => {
    const r = start({}, 11);
    r.inst().practice!('aoe', r.ctx());
    const snaps: Snapshot[] = [];
    const rs = runN(r, 12, undefined, true, snaps);
    const a = r.s().aoes[0]!;
    expect(a.cast).toBe(1);
    const cast = snaps[a.cast - 1]!;
    const p = launched(cast, SPOT.aoe)[0]!;
    expect(a.land).toBe(a.cast + landTicks(rel(cast, p.endCycle)));
    const land = snaps[a.land - 1]!;
    expect(land.mapAnims.filter((m) => m.spotAnimId === SPOT.splash && m.startCycle === land.cycleBase && m.tile.x === a.tile.x && m.tile.y === a.tile.y).length).toBe(1);
    const splits = launched(land, SPOT.aoe).filter((x) => rel(land, x.startCycle) === SPLIT_FLIGHT.start);
    expect(splits.length).toBe(AOE.splits);
    expect(new Set(a.splits.map((t) => `${t.x},${t.y}`)).size).toBe(AOE.splits);
    for (const sp of splits) {
      const d = cheb(a.tile, sp.targetTile);
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(AOE.radius);
      expect(rel(land, sp.endCycle)).toBe(splitEnd(d));
      expect([sp.startHeight, sp.endHeight, sp.slope, sp.progress]).toEqual([0, 0, 30, 0]);
      expect(land.mapAnims.some((m) => m.spotAnimId === SPOT.splash && m.tile.x === sp.targetTile.x && m.tile.y === sp.targetTile.y && rel(land, m.startCycle) === splitEnd(d))).toBe(true);
    }
    // The player stood on the AoE tile: its own hit on landing + 1, one split hit per split within 1 tile.
    expect(hitsOn(rs, LABEL.aoe).map((h) => h.tick)).toEqual([a.land + 1]);
    const want = a.splits.filter((t) => cheb(t, a.tile) <= 1).map((t) => a.land + splitHitAfterLand(splitEnd(cheb(a.tile, t)))).sort();
    expect(hitsOn(rs, LABEL.split).map((h) => h.tick).sort()).toEqual(want);
  });

  it('a player 5 or more tiles from the AoE tile by its first hit takes nothing from it', () => {
    const r = start({}, 11);
    r.inst().practice!('aoe', r.ctx());
    runN(r, 1);
    r.ctx().placePlayer(T(2974, 4250));
    const rs = runN(r, 10);
    expect([...hitsOn(rs, LABEL.aoe), ...hitsOn(rs, LABEL.split)]).toEqual([]);
  });
});

describe('Corporeal Beast: stomp and damage taken', () => {
  it('a player under him is stomped on the 7-tick timer (first 5 ticks in) for 30..51, no prayer, and gets no attack', () => {
    const r = start({ quickPrayersOn: true }, 4, loadout({ equipment: { weapon: { id: 22325, qty: 1 } }, quickPrayers: ['protect_from_melee'] }));
    r.ctx().placePlayer(T(2995, 4256));
    const snaps: Snapshot[] = [];
    const rs = runN(r, 30, undefined, true, snaps);
    const st = hitsOn(rs, LABEL.stomp);
    expect(st.map((h) => h.tick)).toEqual([5, 12, 19, 26]);
    for (const h of st) {
      expect(h.damage).toBeGreaterThanOrEqual(STOMP.min);
      expect(h.damage).toBeLessThanOrEqual(STOMP.max);
      expect(newSeq(snaps[h.tick - 1]!, NPC.corp)).toBe(SEQ.stomp);
      expect(snaps[h.tick - 1]!.chat.some((c) => c.text === STOMP_MESSAGE)).toBe(true);
    }
    expect(r.s().attacks.filter((a) => a.kind !== 'stomp')).toEqual([]);
  });

  it('half damage from everything but magic and a corpbane weapon on stab', () => {
    const fang = start({}, 1, loadout({ equipment: { weapon: { id: 26219, qty: 1 } } }));
    const scythe = start();
    const of = (r: Run) => (style: 'melee' | 'ranged' | 'magic', meleeType?: 'stab' | 'slash') =>
      r.inst().controller(r.s().boss)!.modifyIncoming!(r.s().boss, { source: { kind: 'player', pid: 0 }, style, damage: 41, ...(meleeType ? { meleeType } : {}) }, r.ctx());
    expect([of(fang)('melee', 'stab'), of(fang)('melee', 'slash'), of(fang)('ranged'), of(fang)('magic')]).toEqual([41, 20, 20, 41]);
    expect([of(scythe)('melee', 'stab'), of(scythe)('melee', 'slash')]).toEqual([20, 20]);
  });
});

describe('Corporeal Beast: the dark energy core', () => {
  it('a throw: projectile 319 from his SW tile, the core appears 2 ticks later (end 105) or 1 (end 55) on an open tile of the box', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start({}, seed);
      r.inst().practice!('core', r.ctx());
      const f = r.s().coreFlight!;
      const snaps: Snapshot[] = [];
      runN(r, 1, undefined, true, snaps);
      const p = snaps[0]!.projectiles.find((x) => x.spotAnimId === SPOT.core)!;
      const end = p.endCycle - 0;
      expect(THROW.ends).toContain(end);
      expect(p.sourceTile).toEqual(CORP_TILE);
      expect(f.at).toBe(throwTicks(end));
      const dx = f.tile.x - CORP_TILE.x, dy = f.tile.y - CORP_TILE.y;
      expect(dx >= THROW_BOX.dx0 && dx <= THROW_BOX.dx1 && dy >= THROW_BOX.dy0 && dy <= THROW_BOX.dy1).toBe(true);
      runN(r, f.at - 1);
      const core = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.core && !n.dead)!;
      expect([core.tile, core.hp, core.spawn.standSeq]).toEqual([f.tile, CORE_COMBAT.hitpoints, SEQ.coreStand]);
    }
  });

  it('a player in its 3x3 is siphoned every 2 ticks for 5..10, the beast healed by half on that tick', () => {
    const r = start({}, 9);
    r.inst().practice!('core', r.ctx());
    const f = r.s().coreFlight!;
    r.ctx().placePlayer(f.tile);
    r.ctx().setNpcHp(r.s().boss, 1500);
    const snaps: Snapshot[] = [];
    const rs = runN(r, 30, undefined, true, snaps);
    const sip = hitsOn(rs, LABEL.siphon);
    expect(sip.length).toBeGreaterThan(8);
    expect(sip.slice(1).every((h, i) => h.tick - sip[i]!.tick === 2)).toBe(true);
    expect(sip.every((h) => h.damage >= SIPHON.min && h.damage <= SIPHON.max)).toBe(true);
    for (const h of sip) {
      const heal = rs.find((x) => x.tick === h.tick)!.events.find((e) => e.kind === 'heal' && e.target.kind === 'npc');
      expect(heal && heal.kind === 'heal' ? heal.amount : 0).toBe(Math.floor(h.damage / 2));
      expect(snaps[h.tick - 1]!.chat.some((c) => c.text === SIPHON_MESSAGE)).toBe(true);
    }
  });

  it('with nobody beside it, it jumps to the player on its 2-tick beat: seq 1689, sound 3901, gone the next tick, back on the tile 3 or 4 ticks after the launch with its hp', () => {
    const r = start({}, 9);
    r.inst().practice!('core', r.ctx());
    const f = r.s().coreFlight!;
    runN(r, f.at - 1);
    const snaps: Snapshot[] = [];
    let launch = -1;
    for (let i = 0; i < 6 && launch < 0; i++) {
      runN(r, 1, undefined, true, snaps);
      const snap = snaps.at(-1)!;
      if (snap.projectiles.some((p) => p.spotAnimId === SPOT.core && rel(snap, p.startCycle) === JUMP.start)) launch = snap.tick;
    }
    expect(launch).toBeGreaterThan(0);
    const snap = snaps.at(-1)!;
    const p = snap.projectiles.find((x) => x.spotAnimId === SPOT.core && rel(snap, x.startCycle) === JUMP.start)!;
    expect(newSeq(snap, NPC.core)).toBe(SEQ.coreJump);
    expect(snap.sounds.some((x) => x.soundId === SOUND.coreJump && x.range === 4)).toBe(true);
    expect(rel(snap, p.endCycle)).toBe(jumpEnd(cheb(p.sourceTile, p.targetTile)));
    expect(p.targetTile).toEqual(r.engine.world.player.tile);
    runN(r, 1);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.core)).toBe(false);
    runN(r, jumpTicks(rel(snap, p.endCycle)) - 1);
    const core = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.core)!;
    expect([core.tile, core.hp]).toEqual([p.targetTile, CORE_COMBAT.hitpoints]);
  });

  it('a large-hit roll throws the core on the next attack tick in place of the attack; the next attack 4 ticks later', () => {
    const r = start({}, 1);
    runN(r, 2);
    r.s().coreDue = true;
    const due = r.s().nextAttack;
    runN(r, due - r.engine.world.tick + 4);
    const a = r.s().attacks;
    const th = a.find((x) => x.kind === 'throw')!;
    expect(th.tick).toBe(due);
    expect(a.find((x) => x.tick > th.tick)!.tick - th.tick).toBe(4);
    expect(a.filter((x) => x.tick === th.tick).length).toBe(1);
  });

  it('a killed core is removed 3 ticks later and can come back; killed between its jump launch and its removal it never does', () => {
    const r = start({}, 9);
    r.inst().practice!('core', r.ctx());
    runN(r, r.s().coreFlight!.at);
    const core = r.s().core!;
    r.ctx().damageNpc(core, 25, { kind: 'player', pid: 0 });
    const died = r.engine.world.tick;
    runN(r, 3);
    expect(r.engine.world.npcs.some((n) => n === core && !n.dead)).toBe(false);
    expect(r.s().core).toBe(null);
    expect(r.engine.world.tick - died).toBe(3);
    expect(r.s().coreBanned).toBe(false);
    // A jump launched from the entrance tile: kill it on the launch tick.
    r.inst().practice!('core', r.ctx());
    for (let i = 0; i < 12 && (r.s().coreFlight?.removeAt ?? -1) < 0; i++) runN(r, 1);
    expect(r.s().coreFlight!.removeAt).toBe(r.engine.world.tick + 1);
    const throws = r.s().attacks.filter((a) => a.kind === 'throw').length;
    r.ctx().damageNpc(r.s().core!, 25, { kind: 'player', pid: 0 });
    expect(r.s().coreBanned).toBe(true);
    r.s().coreDue = true;
    runN(r, 40);
    expect(r.s().attacks.filter((a) => a.kind === 'throw').length).toBe(throws);
  });

  it('his death takes the core with it', () => {
    const r = start({}, 9);
    r.inst().practice!('core', r.ctx());
    runN(r, r.s().coreFlight!.at);
    expect(r.s().core).not.toBe(null);
    r.ctx().damageNpc(r.s().boss, 2000, { kind: 'player', pid: 0 });
    runN(r, 2);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.core && !n.dead)).toBe(false);
  });

  it('the Dark energy core option off: no throw', () => {
    const r = start({ darkCore: false }, 1);
    r.s().coreDue = true;
    runN(r, 40);
    expect(r.s().attacks.some((x) => x.kind === 'throw')).toBe(false);
  });

  it('a drain that lands heals him by half and drains Prayer or says Magic was drained', () => {
    const r = start({}, 13);
    r.ctx().setNpcHp(r.s().boss, 1000);
    const rs: TickReport[] = [];
    const snaps: Snapshot[] = [];
    for (let i = 0; i < 60; i++) {
      r.s().forced = 'drain';
      rs.push(...runN(r, 1, undefined, true, snaps));
    }
    const drains = hitsOn(rs, LABEL.drain).filter((h) => h.damage > 0);
    expect(drains.length).toBeGreaterThan(3);
    for (const h of drains) {
      const chat = snaps[h.tick - 1]!.chat.map((c) => c.text);
      expect(chat.some((t) => /slightly drained/.test(t))).toBe(true);
    }
    expect(rs.flatMap((x) => x.events).some((e) => e.kind === 'heal' && e.target.kind === 'npc')).toBe(true);
  });
});

describe('Corporeal Beast: whole fights', () => {
  it("a kill beside him with Inquisitor's mace, his Defence drained to 0 (the wiki's solo plan), no core (an ignored core out-heals the mace): death seq 1676, gone 6 ticks later, won", () => {
    const r = start({ start: 'Beside him', darkCore: false }, 21, loadout({ equipment: { weapon: { id: 24417, qty: 1 } }, styleIndex: 0 }));
    Object.assign(r.s().boss, { defence: 0 });
    const snaps: Snapshot[] = [];
    const rs = runN(r, 6000, attack(r, () => r.s().boss.index), true, snaps);
    expect(rs.at(-1)!.status).toBe('won');
    const d = r.s().deaths.get(r.s().boss.index)!;
    expect(newSeq(snaps[d - 1]!, NPC.corp)).toBe(SEQ.death);
    expect(rs.at(-1)!.tick).toBe(d + CORP_DESPAWN);
  }, 60_000);

  it('Invincible off, standing at the entrance: the player dies and the fight is lost', () => {
    const r = start({ invincible: false }, 5);
    const rs = runN(r, 2000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
  });

  it('the manifest holds every npc, seq, spotanim and sound the fight emits', () => {
    const m = corporealBeastEncounter.assets({});
    const seen = { npcs: new Set<number>(), seqs: new Set<number>(), spots: new Set<number>(), sounds: new Set<number>() };
    const ENGINE_SOUNDS = new Set([511, 518, 519, 520, 521]);
    for (const seed of [1, 2, 3]) {
      for (const opts of [{}, { start: 'Beside him' }] as Record<string, string>[]) {
        const r = start(opts, seed);
        r.inst().practice!('core', r.ctx());
        r.inst().practice!('aoe', r.ctx());
        const snaps: Snapshot[] = [];
        runN(r, 25, undefined, true, snaps);
        r.ctx().placePlayer(T(2995, 4256));
        runN(r, 15, undefined, true, snaps);
        for (const s of snaps) {
          for (const a of s.actors) {
            if (a.kind !== 'npc') continue;
            seen.npcs.add(a.npcId!);
            if (a.actionSeq && a.actionSeq.startCycle >= s.cycleBase) seen.seqs.add(a.actionSeq.seqId);
            for (const g of a.spotAnims) seen.spots.add(g.spotAnimId);
          }
          for (const p of s.projectiles) seen.spots.add(p.spotAnimId);
          for (const x of s.mapAnims) seen.spots.add(x.spotAnimId);
          for (const x of s.sounds) if (!ENGINE_SOUNDS.has(x.soundId) && x.tile) seen.sounds.add(x.soundId);
        }
      }
    }
    expect([...seen.npcs].filter((x) => !m.npcs!.includes(x))).toEqual([]);
    expect([...seen.seqs].filter((x) => !m.seqs!.includes(x))).toEqual([]);
    expect([...seen.spots].filter((x) => !m.spotAnims!.includes(x))).toEqual([]);
    expect([...seen.sounds].filter((x) => !m.sounds!.includes(x))).toEqual([]);
    expect(seen.spots).toContain(SPOT.splash);
    expect(seen.spots).toContain(SPOT.core);
    expect(seen.seqs).toContain(SEQ.stomp);
  });

  it('info: tagged Unfinished, showcase seqs from data.ts, presets of 28 slots with corpbane weapons on stab', () => {
    const i = corporealBeastEncounter.info;
    expect(i.tags).toContain('Unfinished');
    expect(i.showcase!.seqs).toEqual([SEQ.high, SEQ.aoe, SEQ.claw1, SEQ.stomp]);
    for (const p of i.presets) expect([p.inventory.length, p.styleIndex]).toEqual([28, 0]);
    expect(corporealBeastEncounter.regions({})).toEqual([11842]);
  });
});
