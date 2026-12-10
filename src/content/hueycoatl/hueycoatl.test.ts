// The Hueycoatl on the real engine (docs/bosses/hueycoatl.md). Recorded timings cite replays/bosses/OSRS-Huey-Solo.bin
// as "S t<tick>" (the player enters at t15).

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  BODIES, FIRST_LIGHTNING, FIRST_RAIN, HEAD_CENTRE, HEAD_TILE, HURT_SOUND, LIGHTNING, LIGHTNING_EVERY, NPC, PATH_OPEN, PLAYER_START, RAIN,
  RAIN_EVERY, RAIN_SOUND, SHIELD_AT, SHIELD_UP, SLAM, SLAM_ORIGIN, SYMBOLS_FIXED, TAIL_BROKEN, TAIL_CAP, TAIL_FINAL, TAIL_SHIELDED, TAIL_TILE, manhattan, waveTick,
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

  it('body phase feathers start NW of the player; launch synth per style; splash on the landing tick, its synth only with damage', () => {
    const r = start({}, 4);
    let landed = 0;
    for (let i = 0; i < 200; i++) {
      const before = new Set(r.engine.snapshot().projectiles.map((p) => p.id));
      const p = r.engine.world.player.tile;
      const rep = tick(r);
      const snap = r.engine.snapshot();
      for (const pr of snap.projectiles) {
        if (before.has(pr.id) || ![2969, 2972, 2975].includes(pr.spotAnimId)) continue;
        expect([pr.sourceTile.x - p.x, pr.sourceTile.y - p.y]).toEqual([...RAIN.bodyOffset]);
        const style = r.s().rain.at(-1)!.style;
        expect(snap.sounds.some((so) => !so.tile && so.soundId === RAIN_SOUND.launch[style])).toBe(true);
      }
      for (const st of ['melee', 'ranged', 'magic'] as const) {
        for (const h of hits([rep], LABEL.rain[st])) {
          landed++;
          const pl = snap.actors.find((a) => a.kind === 'player')!;
          expect(pl.spotAnims.some((sp) => sp.startCycle === snap.cycleBase && [2970, 2973, 2976].includes(sp.spotAnimId))).toBe(true);
          expect(snap.sounds.some((so) => so.soundId === RAIN_SOUND.land[st])).toBe(h.damage > 0);
        }
      }
    }
    expect(landed).toBeGreaterThan(5);
  });

  it('a hurt sound once per tick a part takes hits: body and tail 9594 range 8 at the centre, the head 9596 range 10 (S)', () => {
    const r = start();
    tick(r);
    const b = r.s().bodies[0]!.npc;
    // Land the hits inside a tick, as the engine lands a player's hits.
    const inst = r.inst();
    const tickStart = inst.onTickStart!.bind(inst);
    inst.onTickStart = (c) => {
      tickStart(c);
      c.damageNpc(b, 10, { kind: 'player', pid: 0 });
      c.damageNpc(b, 10, { kind: 'player', pid: 0 });
      c.damageNpc(r.s().head, 5, { kind: 'player', pid: 0 });
    };
    tick(r);
    const snd = r.engine.snapshot().sounds.filter((so) => so.tile);
    const part = snd.filter((so) => so.soundId === HURT_SOUND.part);
    expect(part).toHaveLength(1);
    expect(part[0]!.tile).toEqual(b.tile);
    expect(part[0]!.range).toBe(HURT_SOUND.partRange);
    expect(snd.find((so) => so.soundId === HURT_SOUND.head)!.tile).toEqual(HEAD_CENTRE);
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

  it('on the summit rains 22 ticks after the first, then 18, 18, 24 over and over, with a 5-tick flight (S t274-452, t278 -> t283)', () => {
    const r = start();
    tick(r);
    practice(r, 'summit');
    const reps = run(r, 200);
    const a = logStarts(r, 'rain ');
    expect(gaps(a).slice(0, 8)).toEqual([22, 18, 18, 24, 18, 18, 24, 18]);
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

  it('caps hits on the tail at 4 (0 stays 0), or 9 with crush the highest bonus (0 becomes 1) (W; S 70 zeros of 204, G no zero in 449)', () => {
    const r = start();
    tick(r);
    practice(r, 'shielded');
    run(r, 2);
    const tail = r.s().tail!;
    const ctl = r.inst().controller(tail)!;
    const slash = { stab: 60, slash: 130, crush: 50, magic: 0, ranged: 0 };
    const crush = { stab: 0, slash: 0, crush: 120, magic: -10, ranged: 0 };
    const hit = (damage: number, attackBonuses?: typeof slash) =>
      ctl.modifyIncoming!(tail, { source: { kind: 'player', pid: 0 }, style: 'melee', damage, ...(attackBonuses ? { attackBonuses } : {}) }, r.ctx());
    expect([hit(30, slash), hit(3, slash), hit(0, slash), hit(30)]).toEqual([TAIL_CAP.normal, 3, 0, TAIL_CAP.normal]);
    expect([hit(30, crush), hit(7, crush), hit(0, crush)]).toEqual([TAIL_CAP.crush, 7, TAIL_CAP.crushMiss]);
    // Down in its hole: no Attack op; a hit landing on the disappear tick still counts (S, G), later ones do not.
    while (!r.s().tailHidden) tick(r);
    expect(tail.spawn.attackable).toBe(false);
    expect(hit(30, slash)).toBe(TAIL_CAP.normal);
    tick(r);
    expect(hit(30, slash)).toBe(0);
    while (r.s().tailHidden) tick(r);
    expect(tail.spawn.attackable).toBe(true);
  });

  it('the tail breaks as the same npc, its in-flight hits still land, and the head changes form in place (S t466 / t917 / t920 / t1141)', () => {
    const r = start();
    tick(r);
    const head = r.s().head.index;
    practice(r, 'shielded');
    expect(r.s().head.index).toBe(head);
    run(r, 3);
    const tail = r.s().tail!;
    r.ctx().damageNpc(tail, tail.hp, { kind: 'player', pid: 0 });
    expect(r.s().phase).toBe('final');
    expect(r.s().tail!.index).toBe(tail.index);
    expect(r.s().tail!.spawn.npcId).toBe(NPC.tailBroken);
    expect(r.s().tail!.dead).toBe(false);
    run(r, TAIL_FINAL.shieldDown);
    expect(r.s().head.index).toBe(head);
    expect(r.s().head.spawn.npcId).toBe(NPC.head);
    r.ctx().damageNpc(r.s().head, r.s().head.hp, { kind: 'player', pid: 0 });
    expect(r.s().head.index).toBe(head);
    expect(r.s().head.spawn.npcId).toBe(NPC.defeated);
    // The tail goes down with her.
    expect(r.s().log.at(-2)!.what).toBe('disappear');
  });

  it('the head takes damage before the path opens (G 3400 t54) and none while shielded', () => {
    const r = start();
    tick(r);
    const head = r.s().head;
    const ctl = r.inst().controller(head)!;
    const hit = { source: { kind: 'player', pid: 0 } as const, style: 'typeless' as const, damage: 2 };
    expect(ctl.modifyIncoming!(head, hit, r.ctx())).toBe(2);
    practice(r, 'shielded');
    expect(ctl.modifyIncoming!(head, hit, r.ctx())).toBe(0);
  });

  it('a segment becomes Rubble as the same npc (S t62 transformation)', () => {
    const r = start();
    tick(r);
    const b = r.s().bodies[0]!;
    const index = b.npc.index;
    r.ctx().damageNpc(b.npc, 250, { kind: 'player', pid: 0 });
    const rubble = r.engine.world.npcs.find((n) => n.index === index)!;
    expect(rubble.spawn.npcId).toBe(NPC.rubble);
    expect(rubble.spawn.attackable).toBe(false);
  });

  it('first shielded rain: +8, or the summit timer when it is 9-13 ticks away (15 of 19 kills; S +10)', () => {
    // The first summit rain fires 4 ticks after the practice jump; the next is due 22 later.
    for (const [wait, want] of [[0, 8], [10, 12], [13, 9], [16, 8]] as const) {
      const r = start();
      tick(r);
      practice(r, 'summit');
      run(r, 4 + wait);
      expect(r.s().nextRain - r.engine.world.tick).toBe(22 - wait);
      r.ctx().damageNpc(r.s().head, r.s().head.hp - SHIELD_AT, { kind: 'player', pid: 0 });
      expect(r.s().nextRain - r.engine.world.tick, `wait ${wait}`).toBe(want);
    }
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

  it('breaks the tail: head unshielded 3 ticks on, the tail up 13 ticks after each symbol cast, symbols 24 (S t917-t1139)', () => {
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
    const l = logTicks(r, 'lightning').filter((t) => t > b);
    expect(l[0]! - b).toBeGreaterThanOrEqual(TAIL_BROKEN.atLeast);
    expect(gaps(l).every((g) => g === LIGHTNING_EVERY.final)).toBe(true);
    const jumps = logStarts(r, 'jump ').filter((t) => t > b);
    expect(jumps.slice(0, 4)).toEqual(l.slice(0, 4).map((t) => t + TAIL_FINAL.jumpAfterSymbols));
    const slams = logStarts(r, 'slam ').filter((t) => t > b);
    expect(slams.slice(0, 4)).toEqual(jumps.slice(0, 4).map((t) => t + TAIL_FINAL.slamAfterJump));
    const downs = logTicks(r, 'disappear').filter((t) => t > b + TAIL_FINAL.disappearAfter);
    expect(downs.slice(0, 4)).toEqual(jumps.slice(0, 4).map((t) => t + TAIL_FINAL.up));
  });

  it('final rain: every 11 until one would fall a tick before a tail jump, then on the jump and every 12 (S t926-1139)', () => {
    const r = start();
    tick(r);
    practice(r, 'final');
    const b = r.engine.world.tick;
    run(r, 160);
    const a = logStarts(r, 'rain ').filter((t) => t > b);
    const jumps = new Set(logStarts(r, 'jump ').filter((t) => t > b));
    const lock = a.findIndex((t, i) => i > 0 && t - a[i - 1]! === RAIN_EVERY.final + 1);
    expect(lock).toBeGreaterThan(0);
    expect(jumps.has(a[lock]!)).toBe(true);
    expect(gaps(a.slice(0, lock)).every((g) => g === RAIN_EVERY.final)).toBe(true);
    expect(gaps(a.slice(lock)).every((g) => g === RAIN_EVERY.finalLocked)).toBe(true);
  });

  it('the break keeps the symbols on an 18-tick beat from the last shielded cast, at least 5 ticks on (G 3399 t755 -> t796, S t916 -> t934)', () => {
    // [ticks from the last cast to the break, ticks from the break to the next cast]: S 1 -> 17, L 4052 21 -> 15,
    // G 837 27 -> 9, G 3274 15 -> 5, G 3400 32 -> 5.
    for (const [after, want] of [[1, 17], [3, 15], [15, 5], [21, 15], [27, 9], [32, 5]] as const) {
      const r = start();
      tick(r);
      practice(r, 'shielded');
      run(r, SHIELD_UP.lightning);
      expect(r.s().lastLightning).toBe(r.engine.world.tick);
      run(r, after);
      r.ctx().damageNpc(r.s().tail!, r.s().tail!.hp, { kind: 'player', pid: 0 });
      expect(r.s().nextLightning - r.engine.world.tick, `after ${after}`).toBe(want);
    }
  });

  it('the break keeps the rain on its 15-tick timer, at least 5 ticks on (16 of 18 kills)', () => {
    for (const [after, want] of [[1, 14], [6, 9], [12, 5]] as const) {
      const r = start();
      tick(r);
      practice(r, 'shielded');
      run(r, SHIELD_UP.rain);
      expect(logStarts(r, 'rain ').at(-1)).toBe(r.engine.world.tick);
      run(r, after);
      r.ctx().damageNpc(r.s().tail!, r.s().tail!.hp, { kind: 'player', pid: 0 });
      expect(r.s().nextRain - r.engine.world.tick, `after ${after}`).toBe(want);
    }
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
      // Synths too, but not the engine's own (hit sounds, weapon seq sounds: all below 3000 here).
      for (const so of snap.sounds) if (so.tile || so.soundId >= 3000) seen.sound.add(so.soundId);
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
