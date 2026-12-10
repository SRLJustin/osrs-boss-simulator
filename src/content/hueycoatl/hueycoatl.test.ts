// The Hueycoatl on the real engine (docs/bosses/hueycoatl.md). Recorded timings cite replays/bosses/OSRS-Huey-Solo.bin
// as "S t<tick>" (the player enters at t15).

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  BODIES, FIRST_LIGHTNING, FIRST_RAIN, HEAD_TILE, LIGHTNING, LIGHTNING_EVERY, NPC, PATH_OPEN, PLAYER_START, RAIN, RAIN_EVERY, SHIELD_AT,
  SHIELD_UP, SLAM, SLAM_ORIGIN, SYMBOLS_FIXED, TAIL_BROKEN, TAIL_CAP, TAIL_FINAL, TAIL_SHIELDED, TAIL_TILE, manhattan, waveTick,
} from './data';
import { LABEL, type HueycoatlInstance } from './fight';
import { hueycoatlEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: HueycoatlInstance;
  const enc: Encounter = { ...hueycoatlEncounter, create: (c) => ((ctx = c), (inst = hueycoatlEncounter.create(c) as HueycoatlInstance)) };
  const engine = createEngine();
  // Map square 23,51 with no walls (the unit tests load no map).
  const collision = createCollisionMap(1472, 3264, 64, 64);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const t0 = ctx.now;
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state, t0 };
}
type Run = ReturnType<typeof start>;

/** One tick with the player topped up, so a hit shows its rolled size and nobody dies by accident. */
function tick(r: Run, packets: InputPacket[] = [], heal = true): TickReport {
  if (heal) r.ctx().healPlayer(99, false);
  return r.engine.runTick(packets);
}
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (reps: readonly TickReport[], label: string) =>
  reps.flatMap((rep) => rep.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const logTicks = (r: Run, what: string): number[] => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const logStarts = (r: Run, what: string): number[] => r.s().log.filter((l) => l.what.startsWith(what)).map((l) => l.tick);
const gaps = (ts: readonly number[]): number[] => ts.slice(1).map((v, i) => v - ts[i]!);
const practice = (r: Run, id: string): void => r.inst().practice!(id, r.ctx());

describe('The Hueycoatl', () => {
  it('spawns the head and the five body segments where the recording has them (S t1)', () => {
    const r = start();
    const w = r.engine.world;
    expect(w.player.tile).toEqual(PLAYER_START);
    const head = w.npcs.find((n) => n.spawn.npcId === NPC.head)!;
    expect(head.tile).toEqual(HEAD_TILE);
    expect(head.spawn.size).toBe(7);
    expect(head.hp).toBe(2500);
    const bodies = w.npcs.filter((n) => n.spawn.npcId === NPC.body);
    expect(bodies.map((b) => b.tile)).toEqual(BODIES.map((b) => b.npc));
    expect(bodies.every((b) => b.hp === 250 && b.spawn.size === 1)).toBe(true);
  });

  it('casts symbols 20 ticks in and rains 21 in, then every 26 and 20 in the body phase (S t35 / t36, t61 / t56 ...)', () => {
    const r = start();
    run(r, 120);
    const l = logTicks(r, 'lightning').map((t) => t - r.t0);
    const a = logStarts(r, 'rain ').map((t) => t - r.t0);
    expect(l[0]).toBe(FIRST_LIGHTNING);
    expect(a[0]).toBe(FIRST_RAIN);
    expect(gaps(l).every((g) => g === LIGHTNING_EVERY.body)).toBe(true);
    expect(gaps(a).every((g) => g === RAIN_EVERY.body)).toBe(true);
    expect([FIRST_LIGHTNING, FIRST_RAIN, LIGHTNING_EVERY.body, RAIN_EVERY.body]).toEqual([20, 21, 26, 20]);
  });

  it('drops the feather 4 ticks after the attack seq and it lands 7 ticks later in the body phase (S t36 -> t40 -> t47)', () => {
    const r = start();
    const reps = run(r, 60);
    const anim = logStarts(r, 'rain ')[0]!;
    const launch = logStarts(r, 'launch ')[0]!;
    expect(launch - anim).toBe(RAIN.launchAfter);
    const style = r.s().log.find((l) => l.what.startsWith('rain '))!.what.slice(5) as 'melee' | 'ranged' | 'magic';
    const landed = reps.find((rep) => hits([rep], LABEL.rain[style]).length > 0)!;
    expect(landed.tick - launch).toBe(7);
  });

  it('the matching protection prayer on the landing tick cuts rain fire to 0-2; unprayed it reaches up to 14 (W, S t147)', () => {
    const prayer = { melee: 'protect_from_melee', ranged: 'protect_from_missiles', magic: 'protect_from_magic' } as const;
    let prayedMax = 0;
    let openMax = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const r = start({}, seed);
      for (let i = 0; i < 400; i++) {
        const due = r.s().rain.find((f) => f.land === r.engine.world.tick + 1);
        const want = due && seed % 2 === 0 ? prayer[due.style] : null;
        const on = r.engine.world.player.prayers;
        const packets: InputPacket[] = want && !on.has(want) ? [pk.pray(want)] : [];
        const rep = tick(r, packets);
        for (const st of ['melee', 'ranged', 'magic'] as const) {
          for (const h of hits([rep], LABEL.rain[st])) {
            if (h.prayed) prayedMax = Math.max(prayedMax, h.damage);
            else openMax = Math.max(openMax, h.damage);
          }
        }
      }
    }
    expect(prayedMax).toBeLessThanOrEqual(RAIN.prayed.maxHit);
    expect(openMax).toBeGreaterThan(RAIN.prayed.maxHit);
    expect(openMax).toBeLessThanOrEqual(RAIN.maxHit);
  });

  it('puts symbols on the fixed tiles and the player, and strikes 4 ticks on a player still there (S t35-t39; G, M 67 of 68)', () => {
    const r = start();
    run(r, FIRST_LIGHTNING);
    const sym = r.s().symbols!;
    expect(sym.strikeAt - r.engine.world.tick).toBe(LIGHTNING.strikeAfter);
    for (const t of SYMBOLS_FIXED.body) expect(sym.tiles).toContainEqual(t);
    expect(sym.tiles).toContainEqual(PLAYER_START);
    const reps = run(r, LIGHTNING.strikeAfter);
    const struck = hits(reps, LABEL.lightning);
    expect(struck).toHaveLength(1);
    expect(struck[0]!.tick).toBe(sym.strikeAt);
    expect(struck[0]!.damage).toBeGreaterThanOrEqual(LIGHTNING.minHit);
    expect(struck[0]!.damage).toBeLessThanOrEqual(LIGHTNING.maxHit);
  });

  it('misses a player who stepped off the symbols by the end of the third tick (S t87)', () => {
    const r = start();
    run(r, FIRST_LIGHTNING);
    const sym = r.s().symbols!;
    const off = [T(1531, 3284), T(1532, 3284), T(1533, 3284)].find((t) => !sym.tiles.some((s) => s.x === t.x && s.y === t.y))!;
    run(r, 2);
    // Placed between ticks = where the player ended the third tick.
    r.ctx().placePlayer(off);
    expect(hits(run(r, 2), LABEL.lightning)).toEqual([]);
  });

  it('opens the summit when the fifth segment dies: barrier 9 ticks on, symbols at +23, rain at +24 (S t250 -> t259, t273, t274)', () => {
    const r = start();
    tick(r);
    for (const b of r.s().bodies) r.ctx().damageNpc(b.npc, 250, { kind: 'player', pid: 0 });
    const d = r.engine.world.tick;
    expect(r.s().phase).toBe('summit');
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.rubble)).toHaveLength(5);
    run(r, PATH_OPEN.rain);
    expect(logTicks(r, 'lightning').filter((t) => t > d)[0]! - d).toBe(PATH_OPEN.lightning);
    expect(logStarts(r, 'rain ').filter((t) => t > d)[0]! - d).toBe(PATH_OPEN.rain);
    expect(r.engine.snapshot().locs?.some((l) => l.id === 55207)).toBe(true);
  });

  it('on the summit rains every 18 ticks with a 5-tick flight and the head takes damage (S t274-452, t278 -> t283)', () => {
    const r = start();
    tick(r);
    practice(r, 'summit');
    const reps = run(r, 80);
    const a = logStarts(r, 'rain ');
    expect(gaps(a).every((g) => g === RAIN_EVERY.summit)).toBe(true);
    const l = logTicks(r, 'lightning');
    expect(gaps(l).every((g) => g === LIGHTNING_EVERY.summit)).toBe(true);
    const launch = logStarts(r, 'launch ')[0]!;
    const style = r.s().log.find((x) => x.what.startsWith('launch '))!.what.slice(7) as 'melee' | 'ranged' | 'magic';
    expect(reps.find((rep) => hits([rep], LABEL.rain[style]).length > 0)!.tick - launch).toBe(5);
    const ctl = r.inst().controller(r.s().head)!;
    expect(ctl.modifyIncoming!(r.s().head, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 40 }, r.ctx())).toBe(40);
  });

  it('shields at half hp: the tail comes up east, jumps west, slams 2 ticks after each jump, every 36 (S t466-t541)', () => {
    const r = start();
    tick(r);
    practice(r, 'summit');
    tick(r);
    r.ctx().damageNpc(r.s().head, 2500 - SHIELD_AT, { kind: 'player', pid: 0 });
    const sh = r.engine.world.tick;
    expect(r.s().phase).toBe('shielded');
    expect(r.s().head.spawn.npcId).toBe(NPC.shielded);
    expect(r.s().head.hp).toBe(SHIELD_AT);
    expect(r.s().tail!.tile).toEqual(TAIL_TILE.east);
    run(r, 120);
    const jumps = r.s().log.filter((l) => l.what.startsWith('jump ')).map((l) => [l.tick - sh, l.what] as const);
    expect(jumps.slice(0, 4)).toEqual([[1, 'jump west'], [39, 'jump east'], [75, 'jump west'], [111, 'jump east']]);
    const slams = logStarts(r, 'slam ').map((t) => t - sh);
    expect(slams.slice(0, 3)).toEqual([3, 41, 77]);
    expect(logTicks(r, 'disappear').map((t) => t - sh).slice(0, 2)).toEqual([1 + TAIL_SHIELDED.firstUp, 39 + TAIL_SHIELDED.up]);
    const a = logStarts(r, 'rain ').filter((t) => t > sh);
    expect(a[0]! - sh).toBe(SHIELD_UP.rain);
    expect(gaps(a).every((g) => g === RAIN_EVERY.shielded)).toBe(true);
    const l = logTicks(r, 'lightning').filter((t) => t > sh);
    expect(l[0]! - sh).toBe(SHIELD_UP.lightning);
    expect(gaps(l).every((g) => g === LIGHTNING_EVERY.shielded)).toBe(true);
    // Immune while shielded.
    const head = r.s().head;
    expect(r.inst().controller(head)!.modifyIncoming!(head, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 40 }, r.ctx())).toBe(0);
  });

  it('caps hits on the tail at 4, a miss counts 1, nothing while it is in its hole (W)', () => {
    const r = start();
    tick(r);
    practice(r, 'shielded');
    run(r, 2);
    const tail = r.s().tail!;
    const ctl = r.inst().controller(tail)!;
    const hit = (damage: number) => ctl.modifyIncoming!(tail, { source: { kind: 'player', pid: 0 }, style: 'melee', damage }, r.ctx());
    expect([hit(30), hit(3), hit(0)]).toEqual([TAIL_CAP.normal, 3, TAIL_CAP.miss]);
    while (!r.s().tailHidden) tick(r);
    expect(hit(30)).toBe(0);
  });

  it('the shockwave hits a player 1 + floor(d / 2) ticks after the slam, read on the tile of the tick before (S 21 of 21 slams)', () => {
    for (const d of [0, 3, 6, 11, 16]) {
      const r = start();
      tick(r);
      practice(r, 'shielded');
      const sh = r.engine.world.tick;
      // West origin (1505, 3282); a tile d east of it, then up if it runs out of the box.
      const dx = Math.min(d, SLAM.box.x1 - SLAM_ORIGIN.west.x);
      const tile = T(SLAM_ORIGIN.west.x + dx, SLAM_ORIGIN.west.y + (d - dx));
      expect(manhattan(tile, SLAM_ORIGIN.west)).toBe(d);
      r.ctx().placePlayer(tile);
      const reps = run(r, 14);
      const got = hits(reps, LABEL.slam);
      expect(got, `d ${d}`).toHaveLength(1);
      expect(got[0]!.tick - (sh + 3)).toBe(waveTick(d));
      expect(got[0]!.damage).toBeGreaterThanOrEqual(SLAM.minHit);
      expect(got[0]!.damage).toBeLessThanOrEqual(SLAM.maxHit);
    }
  });

  it('the shockwave misses a player off the summit or one who crosses it diagonally (W strategy)', () => {
    const far = start();
    tick(far);
    practice(far, 'shielded');
    far.ctx().placePlayer(T(1530, 3270));
    expect(hits(run(far, 14), LABEL.slam)).toEqual([]);
    // S t469-478, the slam M = 3 ticks after the shield: the tile the player ended each tick M-3 .. M+10 on, placed
    // before the next tick (the wave reads it then). They run at the wave and pass through it.
    const r = start();
    tick(r);
    practice(r, 'shielded');
    const path = [
      ...Array<Tile>(8).fill(T(1512, 3289)), T(1512, 3287), T(1510, 3287), T(1510, 3287), T(1508, 3286), T(1507, 3285), T(1507, 3285),
    ];
    const reps: TickReport[] = [];
    for (const p of path) {
      r.ctx().placePlayer(p);
      reps.push(tick(r));
    }
    expect(hits(reps, LABEL.slam)).toEqual([]);
  });

  it('breaks the tail: head unshielded 3 ticks on, the tail slams every 24 from tick 32, rain 12 and symbols 24 (S t917-t1139)', () => {
    const r = start();
    tick(r);
    practice(r, 'final');
    const b = r.engine.world.tick;
    expect(r.s().phase).toBe('final');
    expect(r.s().tail!.spawn.npcId).toBe(NPC.tailBroken);
    run(r, TAIL_FINAL.shieldDown);
    expect(r.s().head.spawn.npcId).toBe(NPC.head);
    run(r, 120);
    expect(logTicks(r, 'disappear').filter((t) => t > b)[0]! - b).toBe(TAIL_FINAL.disappearAfter);
    const jumps = logStarts(r, 'jump ').filter((t) => t > b).map((t) => t - b);
    expect(jumps.slice(0, 3)).toEqual([30, 54, 78]);
    const slams = logStarts(r, 'slam ').filter((t) => t > b).map((t) => t - b);
    expect(slams.slice(0, 3)).toEqual([32, 56, 80]);
    const a = logStarts(r, 'rain ').filter((t) => t > b);
    expect(a[0]! - b).toBe(TAIL_BROKEN.rain);
    expect(gaps(a).every((g) => g === RAIN_EVERY.final)).toBe(true);
    const l = logTicks(r, 'lightning').filter((t) => t > b);
    expect(l[0]! - b).toBe(TAIL_BROKEN.lightning);
    expect(gaps(l).every((g) => g === LIGHTNING_EVERY.final)).toBe(true);
  });

  it('ends 3 ticks after the head is knocked out', () => {
    const r = start();
    tick(r);
    practice(r, 'final');
    run(r, TAIL_FINAL.shieldDown + 1);
    r.ctx().damageNpc(r.s().head, r.s().head.hp, { kind: 'player', pid: 0 });
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    let rep = tick(r);
    while (rep.status === 'running' && rep.tick < d + 10) rep = tick(r);
    expect(rep.status).toBe('won');
    expect(rep.tick).toBe(d + 3);
  });

  it('kills the player who stands still with Invincible off', () => {
    const r = start({ invincible: false }, 3, loadout({ stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 10, agility: 99 } }));
    let status = 'running';
    for (let i = 0; i < 200 && status === 'running'; i++) status = tick(r, [], false).status;
    expect(status).toBe('lost');
  });

  it('runs to a kill with the scythe preset: segments, head, tail and head again', () => {
    const r = start({}, 7, hueycoatlEncounter.info.presets[0]);
    let status = 'running';
    for (let i = 0; i < 4000 && status === 'running'; i++) {
      const s = r.s();
      const w = r.engine.world;
      let target = -1;
      if (s.phase === 'body') {
        const p = w.player.tile;
        const alive = s.bodies.filter((b) => b.alive).sort((a, b) => manhattan(a.npc.tile, p) - manhattan(b.npc.tile, p));
        target = alive[0]?.npc.index ?? -1;
      } else if (s.phase === 'shielded' && s.tail && !s.tailHidden) target = s.tail.index;
      else if (s.phase === 'summit' || s.phase === 'final') target = s.head.index;
      const packets = target >= 0 && w.player.interaction?.npcIndex !== target ? [pk.attack(target)] : [];
      status = tick(r, packets).status;
    }
    expect(status).toBe('won');
    const order = r.s().log.filter((l) => ['summit', 'shield', 'tail broken', 'death'].includes(l.what)).map((l) => l.what);
    expect(order).toEqual(['summit', 'shield', 'tail broken', 'death']);
  });

  it('lists every id the fight emits in its asset manifest', () => {
    const r = start({}, 5, hueycoatlEncounter.info.presets[0]);
    const m = hueycoatlEncounter.assets({});
    const seqs = new Set(m.seqs), spots = new Set(m.spotAnims), sounds = new Set(m.sounds), locs = new Set(m.locs), npcs = new Set(m.npcs);
    const seen = { seq: new Set<number>(), spot: new Set<number>(), sound: new Set<number>(), loc: new Set<number>(), npc: new Set<number>() };
    const look = () => {
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind !== 'npc') continue;
        if (a.npcId !== undefined) seen.npc.add(a.npcId);
        if (a.actionSeq) seen.seq.add(a.actionSeq.seqId);
        if (a.baseSeq >= 0) seen.seq.add(a.baseSeq);
        for (const sp of a.spotAnims) seen.spot.add(sp.spotAnimId);
      }
      for (const p of snap.projectiles) seen.spot.add(p.spotAnimId);
      for (const ma of snap.mapAnims) seen.spot.add(ma.spotAnimId);
      for (const so of snap.sounds) if (so.tile) seen.sound.add(so.soundId);
      for (const l of snap.locs ?? []) {
        seen.loc.add(l.id);
        if (l.seq) seen.seq.add(l.seq.seqId);
      }
    };
    const phases = ['summit', 'shielded', 'final'];
    for (let i = 0; i < 600; i++) {
      if (i % 150 === 149) practice(r, phases[(i - 149) / 150]!);
      if (i === 590) r.ctx().damageNpc(r.s().head, r.s().head.hp, { kind: 'player', pid: 0 });
      const rep = tick(r);
      look();
      // The player's own impact spotanims come from the rain.
      const pl = r.engine.snapshot().actors.find((a) => a.kind === 'player')!;
      for (const sp of pl.spotAnims) seen.spot.add(sp.spotAnimId);
      if (rep.status !== 'running') break;
    }
    for (const id of seen.npc) expect(npcs.has(id), `npc ${id}`).toBe(true);
    for (const id of seen.seq) expect(seqs.has(id), `seq ${id}`).toBe(true);
    for (const id of seen.spot) expect(spots.has(id), `spot ${id}`).toBe(true);
    for (const id of seen.sound) expect(sounds.has(id), `sound ${id}`).toBe(true);
    for (const id of seen.loc) expect(locs.has(id), `loc ${id}`).toBe(true);
    expect(seen.spot.size).toBeGreaterThan(10);
    expect(m.npcs).toContain(hueycoatlEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(hueycoatlEncounter.regions({}));
  });

  it('has presets of 28 slots and showcase seqs from data.ts', () => {
    expect(hueycoatlEncounter.info.presets.length).toBeGreaterThanOrEqual(2);
    for (const p of hueycoatlEncounter.info.presets) expect(p.inventory).toHaveLength(28);
    expect(hueycoatlEncounter.info.showcase!.seqs.length).toBeGreaterThanOrEqual(2);
  });
});
