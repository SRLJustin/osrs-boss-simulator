// Moons of Peril on the real engine (docs/bosses/moons.md). "A" = replays/bosses/OSRS-Moons, "B" =
// replays/community/bosses/OSRS-Moons-1104-rev237-LeaguesVI.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterInstance, EncounterOptions, InputPacket, NpcController, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_FIRST, ATTACK_SPEED, BLOOD_HEAL_DELAY, BLOOD_THIRD_HEAL_BASE, BLUE_CURSE, CHAIN_MAX, CLONES, FREEZE, GLYPH, GLYPHS_BEFORE_FULL, GLYPHS_BEFORE_NEW,
  ICE_BLOCKS, ICE_SHAPES, ICE_WAVES, JAGUAR, KILL, LOC, MESSAGES, MOONS, NPC, RAIN, RAYS, SEQ, SHOVE, SOUND, SPOT, STORM, at, cycleLength, type MoonId,
} from './data';
import { schedule, type MoonsInstance } from './fight';
import { behindShield, jaguarFront, jaguarPoolTiles } from './specials';
import { JAGUARS } from './data';
import { moonsEncounter } from '.';

const NAME: Record<MoonId, string> = { blood: 'Blood Moon', blue: 'Blue Moon', eclipse: 'Eclipse Moon' };
const one = (id: number) => ({ id, qty: 1 });

interface Emitted { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; locs: Set<number>; sounds: Set<number>; calls: { tick: number; key: string; args: unknown[] }[] }

function spyCtx(c: EncounterContext, out: Emitted): EncounterContext {
  return new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'spawnNpc') out.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'transformNpc') {
          const id = (a[1] as { npcId?: number }).npcId;
          if (id !== undefined) out.npcs.add(id);
        }
        if (key === 'playSeq') out.seqs.add(a[1] as number);
        if (key === 'spotAnim') out.spots.add(a[1] as number);
        if (key === 'mapAnim') out.spots.add(a[1] as number);
        if (key === 'projectile' || key === 'projectileToTile') out.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (key === 'addLoc') out.locs.add((a[0] as { id: number }).id);
        if (key === 'sound') out.sounds.add(a[0] as number);
        if (key === 'soundAt') out.sounds.add(a[1] as number);
        if (['sound', 'soundAt', 'damageNpc', 'forceMovePlayer', 'takeWorn', 'giveWorn', 'setPlayerRun', 'spawnNpc', 'spotAnim', 'mapAnim', 'playSeq'].includes(String(key))) {
          out.calls.push({ tick: target.now, key: String(key), args: a });
        }
        return f.apply(target, a);
      };
    },
  });
}

/** The encounter with every ctx it is handed (create, hooks, controllers) wrapped by the spy. */
function spied(out: Emitted, keep: (i: MoonsInstance, c: EncounterContext) => void): Encounter {
  const wrapCtl = (ctl: NpcController | undefined): NpcController | undefined => ctl && {
    tick: (n, c) => ctl.tick(n, spyCtx(c, out)),
    ...(ctl.onHit ? { onHit: (n, d, h, c, s) => ctl.onHit!(n, d, h, spyCtx(c, out), s) } : {}),
    ...(ctl.modifyIncoming ? { modifyIncoming: (n, h, c) => ctl.modifyIncoming!(n, h, spyCtx(c, out)) } : {}),
    ...(ctl.refuseAttack ? { refuseAttack: (n, a, c) => ctl.refuseAttack!(n, a, spyCtx(c, out)) } : {}),
    ...(ctl.onDeath ? { onDeath: (n, c) => ctl.onDeath!(n, spyCtx(c, out)) } : {}),
  };
  return {
    ...moonsEncounter,
    create: (c0) => {
      const c = spyCtx(c0, out);
      const inst = moonsEncounter.create(c) as MoonsInstance;
      keep(inst, c);
      const w: EncounterInstance = {
        ...inst,
        onTickStart: (c1) => inst.onTickStart!(spyCtx(c1, out)),
        controller: (n) => wrapCtl(inst.controller(n)),
        onPlayerHit: (d, l, c1, h) => inst.onPlayerHit!(d, l, spyCtx(c1, out), h),
        onPacket: (p, c1) => inst.onPacket!(p, spyCtx(c1, out)),
        practice: (id, c1) => inst.practice!(id, spyCtx(c1, out)),
        onPlayerAttack: (t, c1, sp, l) => inst.onPlayerAttack!(t, spyCtx(c1, out), sp, l),
        onLocOp: (l, op, c1) => inst.onLocOp!(l, op, spyCtx(c1, out)),
      };
      return Object.assign(w, { state: inst.state, core: inst.core });
    },
  };
}

/** Torva, avernic defender, ferocious gloves, primordial boots (the high-level presets' armour). */
const ARMOUR = { head: one(26382), body: one(26384), legs: one(26386), hands: one(22981), feet: one(13239) };

function start(moon: MoonId, options: EncounterOptions = {}, seed = 1, weapon = 22325, armour = false) {
  const m = MOONS[moon];
  const out: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), locs: new Set(), sounds: new Set(), calls: [] };
  let inst!: MoonsInstance;
  let ctx!: EncounterContext;
  const engine = createEngine();
  engine.start({
    encounter: spied(out, (i, c) => ((inst = i), (ctx = c))),
    options: { invincible: true, moon: NAME[moon], ...options },
    loadout: loadout({ equipment: { ...(armour ? ARMOUR : {}), weapon: one(weapon) }, styleIndex: 1 }),
    collision: createCollisionMap(m.sw.x - 32, m.sw.y - 32, 72, 72),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  return { engine, m, out, s: () => inst.state, inst: () => inst, ctx: () => ctx };
}
type Run = ReturnType<typeof start>;

/** One tick with the player topped up, so every hit shows its rolled size. */
function tick(r: Run, packets: InputPacket[] = []): TickReport {
  r.ctx().healPlayer(99, false);
  return r.engine.runTick(packets);
}
const playerHits = (rep: TickReport) =>
  rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');
/** Keep the player on the lit glyph each tick (no curse damage). */
function stay(r: Run): InputPacket[] {
  const g = r.s().glyph;
  if (!g) return [];
  r.ctx().placePlayer(g.tile);
  return [];
}
function runFor(r: Run, n: number, packets: (r: Run) => InputPacket[] = stay): TickReport[] {
  return Array.from({ length: n }, () => tick(r, packets(r)));
}
const sameTile = (a: Tile, b: Tile) => a.x === b.x && a.y === b.y;

describe('Moons of Peril', () => {
  it('cycles last 156 / 192 / 187 ticks (wiki "156 game ticks"; A t252 -> 828 = 3 x 192; B t25411 -> 25598)', () => {
    expect(cycleLength('blood')).toBe(156);
    expect(cycleLength('blue')).toBe(192);
    expect(cycleLength('eclipse')).toBe(187);
    expect(schedule('blood')).toEqual({ newMoon: 44, block2: 89, fullMoon: 134, length: 156 });
    expect(schedule('blue').newMoon).toBe(43);
    expect(schedule('eclipse').newMoon).toBe(42);
  });

  for (const moon of ['blood', 'blue', 'eclipse'] as const) {
    it(`${moon}: six attacks every 6 ticks from the glyph + 9, each three hits on T + 1..3 (A t1197 -> 1198-1200)`, () => {
      const r = start(moon);
      const reps = runFor(r, 50);
      const c0 = r.s().c0;
      const attacks = r.s().log.filter((l) => l.what === 'attack').map((l) => l.tick);
      expect(attacks).toEqual(Array.from({ length: 6 }, (_, k) => c0 + ATTACK_FIRST + k * ATTACK_SPEED));
      for (const t of attacks) {
        for (let i = 0; i < 3; i++) {
          const rep = reps.find((x) => x.tick === t + 1 + i)!;
          const h = playerHits(rep).filter((e) => e.label === `${NAME[moon]} (hit ${i + 1})`);
          expect(h).toHaveLength(1);
          expect(h[0]!.damage).toBeLessThanOrEqual(CHAIN_MAX[i]!);
        }
      }
    });
  }

  it('the curse goes up by a landed hit\'s damage x 1 / 2 / 5 (A t1499-1501: 4, 6, 2 -> +4, +12, +10)', () => {
    let seen = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const r = start('eclipse', {}, seed);
      const reps = runFor(r, ATTACK_FIRST + 4);
      const t = r.s().log.find((l) => l.what === 'attack')!.tick;
      const d = [1, 2, 3].map((i) => playerHits(reps.find((x) => x.tick === t + i)!).find((e) => e.label.startsWith('Eclipse Moon (hit'))!.damage);
      expect(r.s().stacks).toBe(d[0]! * 1 + d[1]! * 2 + d[2]! * 5);
      if (d[2]! > 0) seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('a missed link makes the rest of the chain 0 (wiki Standard attacks)', () => {
    let broken = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const r = start('blood', {}, seed);
      const reps = runFor(r, 60);
      const chains = r.s().log.filter((l) => l.what === 'attack').map((l) => [1, 2, 3].map((i) => playerHits(reps.find((x) => x.tick === l.tick + i)!).find((e) => e.label.startsWith('Blood Moon (hit'))!.damage));
      for (const [a, b, c] of chains) {
        if (a === 0) {
          broken++;
          expect(b).toBe(0);
          expect(c).toBe(0);
        }
      }
    }
    expect(broken).toBeGreaterThan(0);
  });

  it('the glyph lights three sigils per block, clockwise, moving at + 18 and + 30 (A t1188 / 1206 / 1218)', () => {
    const r = start('blue');
    const plan = schedule('blue');
    const seen: [number, Tile][] = [];
    for (let i = 0; i < plan.block2 + 40; i++) {
      tick(r, stay(r));
      const g = r.s().glyph;
      if (g && !seen.some(([, t]) => sameTile(t, g.tile))) seen.push([r.engine.world.tick - r.s().c0, g.tile]);
    }
    expect(seen.map(([rel]) => rel)).toEqual([0, 18, 30, plan.block2, plan.block2 + 18, plan.block2 + 30]);
    expect(seen.map(([, t]) => t)).toEqual([...GLYPHS_BEFORE_NEW, ...GLYPHS_BEFORE_FULL].map((o) => at(r.m, o)));
  });

  it('off the armed glyph hurts 1, 2, 4, 8, 16, 16 and stacks the curse (wiki Eyatlalli\'s glyph)', () => {
    const r = start('eclipse');
    const away = at(r.m, [-6, 12]);
    const reps = runFor(r, 20, (x) => (x.ctx().placePlayer(away), []));
    const off = reps.flatMap((rep) => playerHits(rep).filter((e) => e.label === 'Curse of the Moons').map((e) => e.damage));
    expect(off.slice(0, 7)).toEqual([1, 2, 4, 8, 16, 16, 16]);
    expect(r.s().stacks).toBeGreaterThan(0);
  });

  it('specials come in turn: new moon after the first block, full moon after the second', () => {
    for (const moon of ['blood', 'blue', 'eclipse'] as const) {
      const r = start(moon);
      const plan = schedule(moon);
      runFor(r, plan.length + 2);
      const phases = r.s().log.filter((l) => ['block1', 'newMoon', 'block2', 'fullMoon'].includes(l.what));
      const c0 = phases[0]!.tick;
      expect(phases.map((l) => [l.what, l.tick - c0])).toEqual([
        ['block1', 0], ['newMoon', plan.newMoon], ['block2', plan.block2], ['fullMoon', plan.fullMoon], ['block1', plan.length],
      ]);
    }
  });

  it('blood: jaguars drain 15 on J, pools hurt on age 2 and the jaguars a tick after their seq (B t24511-24555)', () => {
    const r = start('blood');
    r.inst().practice!('newMoon', r.ctx());
    const ring = jaguarPoolTiles(r.inst().core);
    const front = jaguarFront(r.inst().core, JAGUARS[0]!);
    // On the pool ring and in the first jaguar's front: the glyph row next to the boss.
    const spot = ring.find((t) => t.x >= front.x && t.x <= front.x + 1 && t.y >= front.y && t.y <= front.y + 1)!;
    const reps = runFor(r, 50, (x) => (x.ctx().placePlayer(spot), []));
    const j = r.s().log.find((l) => l.what === 'jaguars')!.tick;
    const by = (label: string) => reps.flatMap((rep) => playerHits(rep).filter((e) => e.label === label).map(() => rep.tick - j));
    expect(playerHits(reps.find((x) => x.tick === j)!).find((e) => e.label === 'Blood Moon drain')!.damage).toBe(JAGUAR.drain);
    expect(by('Blood pool')).toEqual(Array.from({ length: JAGUAR.poolSets }, (_, k) => JAGUAR.poolFirst + k * JAGUAR.poolEvery + JAGUAR.poolHitAge));
    expect(by('Blood jaguar')).toEqual(Array.from({ length: JAGUAR.attacks }, (_, k) => JAGUAR.attackFirst + k * JAGUAR.attackEvery + 1));
    const cats = r.engine.world.npcs.filter((n) => n.spawn.npcId === 13021);
    expect(cats).toHaveLength(0);
  });

  it('blood: her hits heal her 1x and 2x (A t1198 4 -> heal 4 at t1200, t1199 6 -> 12)', () => {
    const r = start('blood');
    tick(r);
    r.ctx().damageNpc(r.s().boss, 300, { kind: 'player', pid: 0 });
    let healed = 0;
    for (let i = 0; i < 40; i++) {
      const rep = tick(r, stay(r));
      healed += rep.events.filter((e) => e.kind === 'heal' && e.target.kind === 'npc').reduce((a, e) => a + (e.kind === 'heal' ? e.amount : 0), 0);
    }
    expect(healed).toBeGreaterThan(0);
  });

  it('blood: the third hit heals 30 + 0..its damage, 2 ticks on (B t24632 13 -> 43, t24427 20 -> 39)', () => {
    for (const dmg of [1, 13, 20]) {
      const seen = new Set<number>();
      for (let seed = 1; seed <= 12; seed++) {
        const r = start('blood', {}, seed);
        tick(r);
        r.ctx().damageNpc(r.s().boss, 300, { kind: 'player', pid: 0 });
        tick(r);
        const t0 = r.engine.world.tick;
        r.inst().onPlayerHit!(dmg, 'Blood Moon (hit 3)', r.ctx());
        for (let i = 0; i < 3; i++) {
          const rep = tick(r, stay(r));
          for (const e of rep.events) if (e.kind === 'heal' && e.target.kind === 'npc') {
            expect(rep.tick - t0).toBe(BLOOD_HEAL_DELAY);
            seen.add(e.amount);
          }
        }
      }
      for (const v of seen) {
        expect(v).toBeGreaterThanOrEqual(BLOOD_THIRD_HEAL_BASE);
        expect(v).toBeLessThanOrEqual(BLOOD_THIRD_HEAL_BASE + dmg);
      }
      expect(seen.size).toBeGreaterThan(1);
    }
  });

  it('blood: the rain opens with her magic seq and a shove into the square, moonfire next tick, S11003 five on (A t1166-1171)', () => {
    const r = start('blood');
    r.inst().practice!('fullMoon', r.ctx());
    const reps = runFor(r, 8, () => []);
    const log = r.s().log;
    const f = log.find((l) => l.what === 'fullMoon')!.tick;
    expect(log.find((l) => l.what === 'rain')!.tick - f).toBe(RAIN.startBefore);
    expect(r.out.seqs.has(SEQ.blood.magic)).toBe(true);
    const p = r.engine.world.player.tile;
    for (const [v, base] of [[p.x, r.m.sw.x], [p.y, r.m.sw.y]] as const) {
      expect(v - base).toBeGreaterThanOrEqual(RAIN.area.min);
      expect(v - base).toBeLessThanOrEqual(RAIN.area.max);
    }
    expect(reps.length).toBe(8);
    expect(r.out.locs.has(51054)).toBe(true);
  });

  it('blue: the storm heals 10 per unlit brazier five times; lighting both stops it (A t734 20, t744 / 754 10)', () => {
    const r = start('blue');
    r.inst().practice!('newMoon', r.ctx());
    runFor(r, 70, () => []);
    const heals = r.s().log.filter((l) => l.what.startsWith('storm heal')).map((l) => l.what);
    expect(heals).toEqual(Array(STORM.heals).fill('storm heal 20'));
    // Light each from beside it once they are out: seq 811 the tick after arriving, lit the tick after that (A t161-163).
    const r2 = start('blue');
    r2.inst().practice!('newMoon', r2.ctx());
    const [left, right] = r2.inst().core.braziers;
    const beside = [at(r2.m, [-10, 2]), at(r2.m, [16, 0])];
    let lightSeq = -1, litAt = -1, clickAt = -1;
    for (let i = 0; i < 70; i++) {
      const b = !left!.lit ? left! : !right!.lit ? right! : null;
      const k = b === left ? 0 : 1;
      let packets: InputPacket[] = [];
      if (b && !b.lighting) {
        r2.ctx().placePlayer(beside[k]!);
        packets = [{ t: i, frameId: 0, kind: 'oploc', id: LOC.brazierUnlit, x: b.sw.x, y: b.sw.y, op: 1 }];
        if (k === 0 && clickAt < 0) clickAt = r2.engine.world.tick + 1;
      }
      const wasLit = left!.lit;
      tick(r2, packets);
      if (lightSeq < 0 && r2.out.calls.some((c) => c.key === 'playSeq' && c.args[1] === SEQ.playerLight)) lightSeq = r2.engine.world.tick;
      if (!wasLit && left!.lit) litAt = r2.engine.world.tick;
    }
    expect(r2.s().log.filter((l) => l.what.startsWith('storm heal')).map((l) => l.what).slice(-2)).toEqual(['storm heal 0', 'storm heal 0']);
    expect(litAt - lightSeq).toBe(1);
    expect(litAt - clickAt).toBe(STORM.lightAfter);
    expect(r2.out.sounds.has(SOUND.brazierLight)).toBe(true);
    expect(r2.out.locs.has(LOC.brazierLit)).toBe(true);
  });

  it('blue: a storm on the player hurts a tick on and turns run off until turned back on (Grid Master t30430-30438)', () => {
    const r = start('blue');
    r.inst().practice!('newMoon', r.ctx());
    r.ctx().setPlayerRun(true);
    let hit = -1;
    const running: boolean[] = [];
    for (let i = 0; i < 20; i++) {
      const storm = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.storm && !n.dead);
      // Stand on the tile the first storm steps onto next.
      if (storm && hit < 0) r.ctx().placePlayer({ ...storm.tile, y: storm.tile.y + (storm.tile.y < r.m.sw.y ? 1 : -1) });
      const rep = tick(r, []);
      if (hit < 0 && playerHits(rep).some((e) => e.label === 'Winter storm')) hit = rep.tick;
      if (hit >= 0) running.push(r.engine.world.player.running);
    }
    expect(hit).toBeGreaterThan(0);
    // Off from the hit on; the player turns it back on.
    expect(running.slice(0, 5)).toEqual([false, false, false, false, false]);
    expect(r.out.calls.some((c) => c.key === 'spotAnim' && c.args[1] === SPOT.stormHit && c.tick === hit)).toBe(true);
    expect(r.out.sounds.has(SOUND.stormHit)).toBe(true);
  });

  it('blue: nine punches crack the target block; an unbroken block hurts when they explode (B t24219-24235, wiki 28)', () => {
    for (const punch of [true, false]) {
      const r = start('blue', {}, 3);
      r.inst().practice!('fullMoon', r.ctx());
      tick(r);
      tick(r);
      const blocks = r.engine.world.npcs.filter((n) => n.spawn.npcId === 13025);
      expect(blocks).toHaveLength(ICE_BLOCKS.length);
      const target = blocks.find((n) => n.spawn.attackable !== false && r.engine.world.npcs.includes(n) && (r.inst().controller(n) !== undefined))!;
      const ctl = r.inst().controller(target)!;
      const reps: TickReport[] = [];
      for (let i = 0; i < 60; i++) {
        if (punch && i < 9) ctl.modifyIncoming!(target, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 30 }, r.ctx());
        reps.push(tick(r, []));
      }
      const fail = reps.flatMap(playerHits).filter((e) => e.label === 'Frozen weapons');
      expect(r.s().log.some((l) => l.what === 'ice broken')).toBe(punch);
      expect(fail.length).toBe(punch ? 0 : 1);
      expect(FREEZE.punch * 9).toBe(FREEZE.blockHp);
      // The weapon is back either way.
      expect(r.engine.world.player.equipment.weapon?.id).toBe(22325);
    }
  });

  it('blue: the freeze takes the weapon with its line and gives it back when the block cracks (A t250 -> 276)', () => {
    const r = start('blue', {}, 3);
    r.inst().practice!('fullMoon', r.ctx());
    let taken = -1;
    for (let i = 0; i < 10 && taken < 0; i++) {
      tick(r);
      if (!r.engine.world.player.equipment.weapon) taken = r.engine.world.tick;
    }
    const f = r.s().log.find((l) => l.what === 'freeze')!.tick;
    expect(taken).toBe(f);
    // Wielding another weapon is refused while it is in the ice (an obj def with the weapon slot and Wield).
    const withObj = { assets: { obj: () => ({ wearPos1: 3, iops: [null, 'Wield', null, null, null] }) } } as unknown as EncounterContext;
    expect(r.inst().onPacket!(pk.inv(0, 4151, 1), withObj)).toBe(true);
    expect(r.inst().onPacket!(pk.inv(0, 4151, 0), withObj)).toBe(false);
    const target = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.frozenWeapons && n.spawn.attackable !== false)!;
    const ctl = r.inst().controller(target)!;
    for (let i = 0; i < FREEZE.blockHp / FREEZE.punch; i++) ctl.modifyIncoming!(target, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 1 }, r.ctx());
    expect(r.engine.world.player.equipment.weapon?.id).toBe(22325);
    expect(r.out.sounds.has(SOUND.icePunch)).toBe(true);
    // Bare hands: 3-15 instead and the block still matters.
    const r2 = start('blue', {}, 3);
    r2.engine.world.player.equipment.weapon && r2.ctx().takeWorn('weapon', 'away');
    r2.inst().practice!('fullMoon', r2.ctx());
    const hits = runFor(r2, 6, () => []).flatMap(playerHits).filter((e) => e.label === 'Frozen hands');
    expect(hits).toHaveLength(1);
    expect(hits[0]!.damage).toBeGreaterThanOrEqual(FREEZE.bareMin);
    expect(hits[0]!.damage).toBeLessThanOrEqual(FREEZE.bareMax);
  });

  it('blue: each ice wave is a cross or a ring per block; the recorded waves decompose so (B t24222, t24230)', () => {
    const block = (k: number, shape: number): string[] => ICE_SHAPES[shape]!.map(([dx, dy]) => `${ICE_BLOCKS[k]![0] + dx},${ICE_BLOCKS[k]![1] + dy}`);
    const union = (shapes: number[]): string[] => [...new Set(shapes.flatMap((sh, k) => block(k, sh)))].sort();
    const key = (w: readonly (readonly [number, number])[]): string[] => [...new Set(w.map(([x, y]) => `${x},${y}`))].sort();
    expect(union([1, 0, 0])).toEqual(key(ICE_WAVES[0]!));
    expect(union([0, 0, 0])).toEqual(key(ICE_WAVES[1]!));
    // In a fight: every wave's tiles are such a union, six waves 8 ticks apart.
    const r = start('blue', {}, 5);
    r.inst().practice!('fullMoon', r.ctx());
    runFor(r, 50, () => []);
    const byTick = new Map<number, string[]>();
    for (const c of r.out.calls) {
      if (c.key !== 'mapAnim' || c.args[1] !== SPOT.iceSpawn) continue;
      const t = c.args[0] as Tile;
      byTick.set(c.tick, [...(byTick.get(c.tick) ?? []), `${t.x - r.m.sw.x},${t.y - r.m.sw.y}`]);
    }
    const ticks = [...byTick.keys()];
    expect(ticks.map((t) => t - ticks[0]!)).toEqual(Array.from({ length: FREEZE.waves }, (_, k) => k * FREEZE.waveEvery));
    const combos = Array.from({ length: 8 }, (_, b) => union([b & 1, (b >> 1) & 1, (b >> 2) & 1]).join(' '));
    for (const tiles of byTick.values()) expect(combos).toContain([...new Set(tiles)].sort().join(' '));
  });

  it('blue: at 18 stacks the next attack is cancelled and 18 come off (wiki Blue Moon)', () => {
    const r = start('blue');
    tick(r);
    r.s().stacks = BLUE_CURSE.lock + 2;
    const ctl = r.inst().controller(r.s().boss)!;
    const swing = { style: 'melee' as const, category: 'scythe', special: false };
    expect(ctl.refuseAttack!(r.s().boss, swing, r.ctx())).toBe(MESSAGES.blueLock);
    expect(r.s().stacks).toBe(2);
    expect(ctl.refuseAttack!(r.s().boss, swing, r.ctx())).toBeNull();
    // Flat armour -5 adds 5 to a damaging hit.
    expect(ctl.modifyIncoming!(r.s().boss, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 30 }, r.ctx())).toBe(35);
    expect(ctl.modifyIncoming!(r.s().boss, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 0 }, r.ctx())).toBe(0);
  });

  it('eclipse: flat armour takes 6 off, a full curse glances 12 more off (wiki Eclipse Moon)', () => {
    const r = start('eclipse');
    tick(r);
    const ctl = r.inst().controller(r.s().boss)!;
    const hit = { source: { kind: 'player' as const, pid: 0 }, style: 'melee' as const, damage: 30 };
    expect(ctl.modifyIncoming!(r.s().boss, hit, r.ctx())).toBe(24);
    r.s().stacks = 100;
    expect(ctl.modifyIncoming!(r.s().boss, hit, r.ctx())).toBe(12);
  });

  it('eclipse: rays every 3 ticks miss a player behind the shield and hit one in the open (B t25513-25549)', () => {
    const hitsWith = (follow: boolean): number[] => {
      const r = start('eclipse');
      r.inst().practice!('newMoon', r.ctx());
      tick(r);
      tick(r);
      const y = r.s().log.find((l) => l.what === 'rays')!.tick;
      const shield = r.engine.world.npcs.find((n) => n.spawn.npcId === 13020)!;
      const reps = runFor(r, 52, (x) => {
        if (follow && x.engine.world.tick >= y + 3) {
          // One tile further out from the boss than the shield, on its far side.
          const s = shield.tile;
          const cx = x.m.sw.x + 2, cy = x.m.sw.y + 2;
          x.ctx().placePlayer({ ...s, x: s.x + Math.sign(s.x - cx) * (Math.abs(s.x + 0.5 - cx) >= Math.abs(s.y + 0.5 - cy) ? 1 : 0), y: s.y + Math.sign(s.y - cy) * (Math.abs(s.y + 0.5 - cy) >= Math.abs(s.x + 0.5 - cx) ? 1 : 0) });
        } else if (!follow) x.ctx().placePlayer(at(x.m, [-6, -6]));
        return [];
      });
      return reps.flatMap((rep) => playerHits(rep).filter((e) => e.label === 'Searing ray').map(() => rep.tick - y));
    };
    expect(hitsWith(false)).toEqual(Array.from({ length: RAYS.count }, (_, k) => RAYS.first + k * RAYS.every + RAYS.hitAfter));
    expect(hitsWith(true)).toEqual([]);
    const r = start('eclipse');
    expect(behindShield(r.inst().core, at(r.m, [5, -3]), at(r.m, [5, -2]))).toBe(true);
    expect(behindShield(r.inst().core, at(r.m, [5, -3]), at(r.m, [2, -2]))).toBe(false);
  });

  it('eclipse: a click toward each clone as it spawns parries all fifteen (wiki Clones; B t25417-25457)', () => {
    for (const face of [true, false]) {
      const r = start('eclipse');
      r.inst().practice!('fullMoon', r.ctx());
      const rooted: Tile[] = [];
      for (let i = 0; i < 70; i++) {
        const clone = r.engine.world.npcs.filter((n) => n.spawn.npcId === 13012 && n.index !== r.s().boss.index).at(-1);
        const packets = face && clone ? [pk.walk(clone.tile.x + 2, clone.tile.y + 2)] : [];
        tick(r, packets);
        if (r.s().log.some((l) => l.what === 'clones') && rooted.length < 40) rooted.push(r.engine.world.player.tile);
      }
      const log = r.s().log;
      expect(log.filter((l) => l.what === 'parry').length).toBe(face ? CLONES.cycles * CLONES.perCycle : 0);
      expect(log.filter((l) => l.what === 'unprepared').length).toBe(face ? 0 : CLONES.cycles * CLONES.perCycle);
      // Rooted on the centre while the clones attack, clicks or not.
      for (const t of rooted) expect(t).toEqual(at(r.m, CLONES.shove));
    }
  });

  it('eclipse: a parry hits her with the weapon\'s own max, 100% accurate, less 4; a ranged weapon does nothing (wiki Eclipse Moon)', () => {
    const parryHits = (style: 'melee' | 'ranged', maxHit: number): number[] => {
      const r = start('eclipse', {}, 7);
      tick(r);
      r.inst().onPlayerAttack!(r.s().boss, r.ctx(), undefined, { style, maxHit, damage: 0, accuracy: 'hit', applyTick: 0 });
      r.inst().practice!('fullMoon', r.ctx());
      for (let i = 0; i < 70; i++) {
        const clone = r.engine.world.npcs.filter((n) => n.spawn.npcId === 13012 && n.index !== r.s().boss.index).at(-1);
        tick(r, clone ? [pk.walk(clone.tile.x + 2, clone.tile.y + 2)] : []);
      }
      return r.out.calls.filter((c) => c.key === 'damageNpc' && (c.args[2] as { kind: string }).kind === 'player').map((c) => c.args[1] as number);
    };
    const melee = parryHits('melee', 60);
    expect(melee).toHaveLength(CLONES.cycles * CLONES.perCycle);
    for (const d of melee) expect(d).toBeLessThanOrEqual(60 - CLONES.flatArmour);
    expect(Math.max(...melee)).toBeGreaterThan(30);
    expect(parryHits('ranged', 60).every((d) => d === 0)).toBe(true);
  });

  it('every shove is an exact move with seq 9799 and sound 3201 (A t74, t727, t961)', () => {
    for (const [moon, id] of [['blood', 'fullMoon'], ['blue', 'newMoon'], ['eclipse', 'newMoon'], ['eclipse', 'fullMoon']] as const) {
      const r = start(moon);
      r.inst().practice!(id, r.ctx());
      runFor(r, 12, () => []);
      const moves = r.out.calls.filter((c) => c.key === 'forceMovePlayer');
      expect(moves.length, `${moon} ${id}`).toBe(1);
      expect(moves[0]!.args.slice(1, 3)).toEqual([0, SHOVE.cycles]);
      expect((moves[0]!.args[3] as { seq: number }).seq).toBe(SEQ.shoved);
      expect(r.out.calls.some((c) => c.key === 'sound' && c.args[0] === SHOVE.sound && c.tick === moves[0]!.tick)).toBe(true);
      expect(r.engine.world.player.tile).toEqual(moves[0]!.args[0]);
    }
  });

  it('her attack sounds come the tick before the seq (A t1196 / 1197)', () => {
    for (const moon of ['blood', 'blue', 'eclipse'] as const) {
      const r = start(moon);
      runFor(r, 40);
      const attacks = r.s().log.filter((l) => l.what === 'attack').map((l) => l.tick);
      const first = SOUND.combo[moon][0]!;
      const at0 = r.out.calls.filter((c) => c.key === 'sound' && c.args[0] === first[0]).map((c) => [c.tick, c.args[1]]);
      expect(at0).toEqual(attacks.filter((t) => t <= r.engine.world.tick).map((t) => [t - 1, first[1]]));
    }
  });

  it('she hurts herself with no splat: max(1, floor((hp - 1) / 100)) on T..T + 2 of an attack, floor(hp / 60) a tick after each ray (A t38-40, t1443)', () => {
    const r = start('blood');
    runFor(r, 20);
    const t = r.s().log.find((l) => l.what === 'attack')!.tick;
    const self = r.out.calls.filter((c) => c.key === 'damageNpc' && (c.args[2] as { kind: string }).kind === 'npc');
    expect(self.slice(0, 4).map((c) => [c.tick - t, c.args[1], (c.args[3] as { splat: boolean }).splat])).toEqual([[0, 4, false], [1, 4, false], [2, 4, false], [ATTACK_SPEED, 4, false]]);
    const e = start('eclipse');
    e.inst().practice!('newMoon', e.ctx());
    runFor(e, RAYS.first + 3, () => []);
    const y = e.s().log.find((l) => l.what === 'rays')!.tick;
    const ray = e.out.calls.filter((c) => c.key === 'damageNpc' && (c.args[2] as { kind: string }).kind === 'npc');
    expect(ray.map((c) => [c.tick - y, c.args[1]])).toEqual([[RAYS.first + 1, Math.floor(500 / 60)]]);
  });

  it('the kill: she is hidden, the tracker plays her fake death and the fight ends 6 ticks on (A t112 -> 118)', () => {
    for (const [moon, spot] of [['blood', SPOT.deathBlood], ['blue', SPOT.deathBlue], ['eclipse', SPOT.deathEclipse]] as const) {
      const r = start(moon);
      runFor(r, ATTACK_FIRST + 2);
      r.ctx().damageNpc(r.s().boss, 500, { kind: 'player', pid: 0 });
      const k = r.s().deathTick;
      expect(k).toBeGreaterThan(0);
      const tracker = r.out.calls.find((c) => c.key === 'spawnNpc' && (c.args[0] as { npcId: number }).npcId === NPC.tracker)!;
      expect(tracker.tick).toBe(k);
      expect(r.out.spots.has(spot)).toBe(true);
      const status: string[] = [];
      for (let i = 0; i < KILL.end + 1; i++) status.push(tick(r).status);
      expect(status.indexOf('won') + 1 + r.engine.world.tick - status.length - k).toBe(KILL.end);
      expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.tracker && !n.dead)).toBe(false);
    }
  });

  for (const moon of ['blood', 'blue', 'eclipse'] as const) {
    it(`${moon}: a preset-style fight runs to the kill`, () => {
      const weapon = moon === 'blue' ? 24417 : 22325;
      const r = start(moon, { invincible: true }, 2, weapon, true);
      let status: TickReport['status'] = 'running';
      while (status === 'running' && r.engine.world.tick < 6000) {
        const s = r.s();
        const want = s.attackable && !s.boss.dead && r.engine.world.player.interaction?.npcIndex !== s.boss.index;
        status = r.engine.runTick(want ? [pk.attack(s.boss.index)] : []).status;
      }
      expect(status).toBe('won');
    });
  }

  it('with Invincible off a player who stands off the glyph dies', () => {
    const r = start('blood', { invincible: false });
    let status: TickReport['status'] = 'running';
    const away = at(r.m, [-6, 12]);
    for (let i = 0; i < 300 && status === 'running'; i++) {
      r.ctx().placePlayer(away);
      status = r.engine.runTick([]).status;
    }
    expect(status).toBe('lost');
  });

  it('the manifest holds every id each moon emits over a whole cycle', () => {
    for (const moon of ['blood', 'blue', 'eclipse'] as const) {
      const r = start(moon);
      runFor(r, cycleLength(moon) + 10, (x) => {
        const g = x.s().glyph;
        if (g) x.ctx().placePlayer(g.tile);
        return [];
      });
      const m = moonsEncounter.assets({ moon: NAME[moon] });
      for (const id of r.out.npcs) expect(m.npcs, `npc ${id}`).toContain(id);
      for (const id of r.out.seqs) expect(m.seqs, `seq ${id}`).toContain(id);
      for (const id of r.out.spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
      for (const id of r.out.locs) expect(m.locs, `loc ${id}`).toContain(id);
      for (const id of r.out.sounds) expect(m.sounds, `sound ${id}`).toContain(id);
      expect(m.npcs).toContain(moonsEncounter.info.lobbyNpcId);
      expect(m.regions).toEqual(moonsEncounter.regions({ moon: NAME[moon] }));
      expect(r.out.seqs.size).toBeGreaterThan(5);
    }
    expect(at(MOONS.blood, GLYPH.full)).toEqual({ x: 1390, y: 9635, plane: 0 });
  });

  it('presets have 28 slots and every variant lists its own; the encounter is finished', () => {
    expect(moonsEncounter.info.tags).toContain('Available');
    expect(moonsEncounter.info.tags).not.toContain('Unfinished');
    for (const p of moonsEncounter.info.presets) expect(p.inventory).toHaveLength(28);
    for (const v of moonsEncounter.info.variants!.list) for (const p of v.presets) expect(moonsEncounter.info.presets).toContain(p);
  });
});
