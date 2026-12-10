// Callisto and Artio on the real engine (docs/bosses/callisto.md): each recorded timing in data.ts pinned, the orb's
// knockback, roars and bear traps, a kill with each preset, a death with Invincible off and the asset manifest.

import { describe, expect, it } from 'vitest';
import {
  type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Prayer, type Tile, type TickReport,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ARTIO_OFFSET, ATTACK_GAP, DESPAWN, FLYBACK_SEQ, FIRST_ATTACK, KNOCK, KNOCK_MOVE, KNOCK_STUN, MELEE, ROAR_UNFREEZE, NPC, ORB_EVERY, RANGED_MAX, REGION, ROAR_ATTACK_DELAY, SEQ, SIZE,
  SPOT, TRAP, TRAP_HIT, TRAP_LIFE, TRAP_LOC, flightEnd, orbDelay, playerStart, rangedDelay, spawnTile, trapBox, ORB_FLIGHT,
  RANGED_FLIGHT, type Bear,
} from './data';
import { createFight, type BearInstance } from './fight';
import { callistoEncounter } from '.';

/** Callisto's Den floor, dumped from map square 13473 (x 3344.., top row y 10342); Artio's is the same room shifted. */
const DEN = [
  '#################################', '#################################', '#################################',
  '#################################', '#################################', '##########...#.....##############',
  '#########..............##########', '########................#########', '#######.................#########',
  '#######.................#########', '#######.................#########', '######..................#########',
  '######..................#########', '######...................########', '######...................########',
  '######...................########', '######...................########', '######..................#########',
  '######..................#########', '#######.................#########', '#######.................#########',
  '########...............##########', '#########.............###########', '##########...........############',
  '###########.........#############', '############.......##############', '#############....################',
  '#################################', '#################################', '#################################',
  '#################################', '#################################', '#################################',
];
const den = (b: Bear) => (b === 'Artio' ? collisionFromMask(DEN, 3344 + ARTIO_OFFSET.x, 10310 + ARTIO_OFFSET.y) : collisionFromMask(DEN, 3344, 10310));
const open = () => createCollisionMap(3200, 10200, 256, 256);

interface Opts { bear?: Bear; prayers?: Prayer[]; invincible?: boolean; seed?: number; lo?: Loadout; map?: 'den' | 'open' }
function start(o: Opts = {}) {
  const bear = o.bear ?? 'Callisto';
  let inst!: BearInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...callistoEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  const lo = o.lo ?? loadout({ quickPrayers: o.prayers ?? [] });
  engine.start({
    encounter: enc, options: { invincible: o.invincible ?? true, bear, quickPrayersOn: (o.prayers ?? []).length > 0 }, loadout: lo,
    collision: o.map === 'open' ? open() : den(bear), items: createItemTables(), assets: NO_ASSETS, seed: o.seed ?? 1,
  });
  const heal = () => {
    (engine.world.player.skills.hitpoints as { current: number }).current = 99;
    (engine.world.player as { prayerPoints: number }).prayerPoints = 99;
  };
  return { engine, s: () => inst.state, inst: () => inst, ctx: () => ctx, heal, bear };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, before?: (tick: number) => InputPacket[] | void, heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    const p = before?.(r.engine.world.tick + 1);
    out.push(r.engine.runTick(p ?? []));
  }
  return out;
}
const hits = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
/** Keep the player on a fixed offset from the boss SW tile (pins distance on the open map). */
const keepAt = (r: Run, dx: number, dy: number) => () => {
  const b = r.s().boss.tile;
  r.ctx().placePlayer(T(b.x + dx, b.y + dy));
};

describe('Callisto: spawn (data.ts)', () => {
  it('Callisto 5x5 with 1000 hp on his recorded spawn, the player at the den entrance, spawn seq 10016', () => {
    const r = start();
    const b = r.s().boss;
    expect([b.spawn.npcId, b.spawn.size, b.maxHp, b.spawn.combatLevel]).toEqual([NPC.callisto, 5, 1000, 470]);
    expect(b.tile).toEqual(T(3356, 10322));
    expect(r.engine.world.player.tile).toEqual(T(3359, 10336));
    expect(r.engine.snapshot().actors.find((a) => a.kind === 'npc')!.actionSeq?.seqId).toBe(SEQ.spawn);
    expect(callistoEncounter.regions({})).toEqual([REGION.Callisto]);
  });

  it('Artio 3x3 with 450 hp in the same room 1600 west and 1216 north', () => {
    const r = start({ bear: 'Artio' });
    const b = r.s().boss;
    expect([b.spawn.npcId, b.spawn.size, b.maxHp, b.spawn.combatLevel]).toEqual([NPC.artio, 3, 450, 320]);
    expect(b.tile).toEqual(T(1756, 11538));
    expect(r.engine.world.player.tile).toEqual(playerStart('Artio'));
    expect(callistoEncounter.regions({ bear: 'Artio' })).toEqual([7092]);
    expect(spawnTile('Artio')).toEqual(T(spawnTile('Callisto').x - 1600, spawnTile('Callisto').y + 1216));
  });
});

describe('Callisto: attacks (recordings)', () => {
  it('first attack 7 ticks after the spawn; melee every 6 ticks in reach, 35..55 on the swing tick, never 0', () => {
    const r = start({ map: 'open' });
    const rs = runN(r, 120, keepAt(r, -1, 2));
    const a = r.s().attacks;
    expect(a[0]!.tick).toBe(FIRST_ATTACK);
    expect(a.every((x) => x.kind === 'melee')).toBe(true);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(ATTACK_GAP.melee);
    const m = hits(rs, 'Callisto melee');
    expect(m.length).toBe(a.length);
    for (const h of m) {
      expect(h.damage).toBeGreaterThanOrEqual(MELEE.Callisto.min);
      expect(h.damage).toBeLessThanOrEqual(MELEE.Callisto.max);
      expect(a.some((x) => x.tick === h.tick)).toBe(true);
    }
  });

  it('Protect from Melee: Callisto 18..28, Artio 5..11 (a third)', () => {
    for (const bear of ['Callisto', 'Artio'] as const) {
      const r = start({ bear, map: 'open', prayers: ['protect_from_melee'] });
      const rs = runN(r, 150, keepAt(r, -1, 1));
      const m = hits(rs, `${bear} melee`).map((h) => h.damage);
      expect(m.length).toBeGreaterThan(10);
      expect(Math.min(...m)).toBeGreaterThanOrEqual(MELEE[bear].prayedMin);
      expect(Math.max(...m)).toBeLessThanOrEqual(MELEE[bear].prayedMax);
    }
  });

  it('out of reach: ranged every 5 ticks landing floor((30 + 6d) / 30) later, an orb every 8..12 attacks, 8 ticks after it', () => {
    const r = start({ map: 'open', seed: 3 });
    // Callisto's centre is SW + 2; the player 6 tiles north of it: d = 6, end 66, 2 ticks.
    const rs = runN(r, 400, keepAt(r, 2, 8));
    const a = r.s().attacks;
    expect(a.every((x) => x.kind !== 'melee')).toBe(true);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(ATTACK_GAP[a[i - 1]!.kind]);
    expect(flightEnd(RANGED_FLIGHT, 6)).toBe(66);
    expect(rangedDelay(6)).toBe(2);
    const landed = hits(rs, 'Callisto ranged');
    for (const x of a.filter((k) => k.kind === 'ranged')) expect(landed.some((h) => h.tick === x.tick + 2)).toBe(true);
    expect(Math.max(...landed.map((h) => h.damage))).toBeLessThanOrEqual(RANGED_MAX.Callisto);
    const orbs = a.map((x, i) => (x.kind === 'magic' ? i : -1)).filter((i) => i >= 0);
    expect(orbs[0]!).toBeLessThanOrEqual(2);
    for (let i = 1; i < orbs.length; i++) {
      expect(orbs[i]! - orbs[i - 1]! - 1).toBeGreaterThanOrEqual(ORB_EVERY.min);
      expect(orbs[i]! - orbs[i - 1]! - 1).toBeLessThanOrEqual(ORB_EVERY.max);
    }
    expect(orbs.length).toBeGreaterThan(3);
  });

  it('Protect from Missiles blocks the ranged attack in full', () => {
    const r = start({ map: 'open', prayers: ['protect_from_missiles'] });
    const rs = runN(r, 200, keepAt(r, 2, 8));
    const landed = hits(rs, 'Callisto ranged');
    expect(landed.length).toBeGreaterThan(10);
    expect(landed.every((h) => h.damage === 0)).toBe(true);
  });

  it('melee reach takes in the corner tiles and the tiles under him, for both bears', () => {
    for (const bear of ['Callisto', 'Artio'] as const) {
      const sz = SIZE[bear];
      for (const [dx, dy] of [[-1, -1], [sz, sz], [-1, sz], [sz, -1], [1, 1], [0, 0]] as const) {
        const r = start({ bear, map: 'open' });
        const rs = runN(r, 40, keepAt(r, dx, dy));
        const a = r.s().attacks;
        expect(a.length, `${bear} ${dx},${dy}`).toBeGreaterThan(4);
        expect(a.every((x) => x.kind === 'melee'), `${bear} ${dx},${dy}`).toBe(true);
        expect(hits(rs, `${bear} melee`).length).toBe(a.length);
      }
      // Two tiles out on the diagonal is out of reach (frozen, so he cannot step in).
      const far = start({ bear, map: 'open' });
      (far.s().boss as unknown as { frozenUntil: number }).frozenUntil = 1000;
      runN(far, 40, keepAt(far, -2, -2));
      expect(far.s().attacks.some((x) => x.kind === 'melee')).toBe(false);
    }
  });

  it('no orb while the player stays in melee reach', () => {
    const r = start({ map: 'open', seed: 9 });
    runN(r, 300, keepAt(r, -1, 2));
    expect(r.s().attacks.some((x) => x.kind === 'magic')).toBe(false);
  });
});

describe('Callisto: knockback orb', () => {
  it('orb flight 60 + 12d; off prayer the player flies 3 tiles away and takes 5 three ticks after it lands', () => {
    expect(flightEnd(ORB_FLIGHT, 6)).toBe(132);
    expect(orbDelay(6)).toBe(4);
    const r = start({ seed: 2 });
    // Tick 0, the boss on its spawn: the player in the open middle of the den, 6 north of its centre (3358, 10324).
    r.ctx().placePlayer(T(3358, 10330));
    const moves: unknown[][] = [];
    const ctx = r.ctx();
    const real = ctx.forceMovePlayer.bind(ctx);
    ctx.forceMovePlayer = (...a) => (moves.push([ctx.world.player.tile, ...a]), real(...a));
    r.inst().practice!('orb', ctx);
    const cast = r.engine.world.tick;
    const rs = runN(r, 10);
    const k = r.s().knocks[0]!;
    // The cast tick is the practice ctx's `now` (orbFrom = cast + 3).
    expect(k.tick).toBe(r.s().orbFrom - TRAP.orbHoldFrom + orbDelay(6));
    expect(k.tick).toBeGreaterThan(cast);
    expect([k.tiles, k.trapped, k.prayed]).toEqual([3, false, false]);
    expect(r.engine.world.player.tile).toEqual(T(3358, 10333));
    // An exact move from the old tile, cycles 10..30, locked until the knockback hit.
    expect(moves).toEqual([[T(3358, 10330), T(3358, 10333), KNOCK_MOVE.start, KNOCK_MOVE.end - KNOCK_MOVE.start, { lockUntil: k.tick + KNOCK_STUN }]]);
    const h = hits(rs, 'Callisto knockback').filter((x) => x.damage > 0);
    expect(h.map((x) => [x.tick, x.damage])).toEqual([[k.tick + KNOCK.hitDelay, 5]]);
  });

  it('a bear trap in the way ends the flight on it: still 5, the trap hit on the same tick, the player stunned till then', () => {
    const r = start({ seed: 2 });
    const trap = T(3358, 10332);
    r.s().traps.set('3358,10332', { tile: trap, added: 0 });
    r.ctx().addLoc({ id: TRAP_LOC, tile: trap, shape: 10, rotation: 0 });
    r.ctx().placePlayer(T(3358, 10330));
    r.inst().practice!('orb', r.ctx());
    let pt = 0;
    // Walk clicks every tick once the orb has landed (tick orbDelay(6) = 4).
    const rs = runN(r, 10, (tick) => (tick > orbDelay(6) ? [{ t: pt++, frameId: 0, kind: 'walk', x: 3352, y: 10330, ctrl: false }] : []));
    const k = r.s().knocks[0]!;
    expect([k.tiles, k.trapped]).toEqual([2, true]);
    const land = k.tick + KNOCK.hitDelay;
    expect(hits(rs, 'Callisto knockback').map((x) => [x.tick, x.damage])).toEqual([[land, 5]]);
    expect(hits(rs, 'Bear trap').map((x) => x.tick)).toEqual([land]);
    // No step before the knockback hit lands.
    const at = (tick: number) => rs.find((x) => x.tick === tick)!;
    expect(at(land).refused.length + at(land - 1).refused.length).toBeGreaterThan(0);
    expect(r.s().traps.has('3358,10332')).toBe(false);
  });

  it('against the wall: 50; on Protect from Magic: no push and a 0 a tick after it lands', () => {
    const r = start({ seed: 2 });
    // At tick 0, boss on its spawn.
    // North wall: (3357, 10337) is solid.
    r.ctx().placePlayer(T(3357, 10336));
    r.inst().practice!('orb', r.ctx());
    const rs = runN(r, 12);
    expect(r.s().knocks[0]!.tiles).toBe(0);
    expect(hits(rs, 'Callisto knockback').some((x) => x.damage === KNOCK.damage[0])).toBe(true);

    const p = start({ seed: 2, prayers: ['protect_from_magic'] });
    // At tick 0.
    p.ctx().placePlayer(T(3358, 10330));
    p.inst().practice!('orb', p.ctx());
    const prs = runN(p, 10);
    const k = p.s().knocks[0]!;
    expect(k.prayed).toBe(true);
    expect(p.engine.world.player.tile).toEqual(T(3358, 10330));
    expect(hits(prs, 'Callisto knockback').map((x) => [x.tick, x.damage])).toEqual([[k.tick + KNOCK.prayedDelay, 0]]);
  });
});

describe('Callisto: roars and bear traps', () => {
  it('2/3 hp roars on his next turn, the next attack 6 later; 5 traps the tick after, their locs a tick later, gone after 29', () => {
    const r = start({ seed: 4 });
    runN(r, 2);
    const b = r.s().boss;
    r.ctx().damageNpc(b, 340, { kind: 'player', pid: 0 });
    const hitTick = r.engine.world.tick;
    // Keep the player out of the trap box so none springs.
    const away = () => r.ctx().placePlayer(T(3349, 10331));
    const rs = runN(r, 3, away);
    const roar = r.s().roarTicks[0]!;
    expect(roar).toBe(hitTick + 1);
    expect(r.s().nextAttack).toBeGreaterThanOrEqual(roar + ROAR_ATTACK_DELAY);
    expect(r.s().batches[0]).toBe(roar + 1);
    const snapFx = rs[1]!;
    expect(snapFx.tick).toBe(roar + 1);
    expect(r.s().traps.size).toBe(TRAP.batch);
    for (const t of r.s().traps.values()) {
      expect(t.added).toBe(roar + 2);
      const bx = trapBox('Callisto');
      expect(t.tile.x >= bx.x0 && t.tile.x <= bx.x1 && t.tile.y >= bx.y0 && t.tile.y <= bx.y1).toBe(true);
    }
    const first = [...r.s().traps.values()][0]!;
    runN(r, TRAP_LIFE.Callisto - 2, away);
    expect([...r.s().traps.values()].includes(first)).toBe(true);
    runN(r, 2, away);
    expect([...r.s().traps.values()].includes(first)).toBe(false);
    // Batches keep coming every 6 ticks or a little later.
    const g = r.s().batches.slice(1).map((x, i) => x - r.s().batches[i]!);
    expect(g.length).toBeGreaterThan(2);
    for (const x of g) expect(x).toBeGreaterThanOrEqual(TRAP.interval);
  });

  it('a trap springs the tick after the player stands on it: 10..14 a tick later and the player held', () => {
    const r = start({ seed: 4 });
    runN(r, 2);
    r.inst().practice!('roar1', r.ctx());
    runN(r, 3, () => r.ctx().placePlayer(T(3349, 10331)));
    const trap = [...r.s().traps.values()][0]!;
    r.ctx().placePlayer(trap.tile);
    const rs = runN(r, 4, () => undefined);
    const spring = r.s().springs[0]!;
    const h = hits(rs, 'Bear trap');
    expect(h.length).toBe(1);
    expect(h[0]!.tick).toBe(spring + TRAP_HIT.delay);
    expect(h[0]!.damage).toBeGreaterThanOrEqual(TRAP_HIT.min);
    expect(h[0]!.damage).toBeLessThanOrEqual(TRAP_HIT.max);
    expect(r.s().traps.has(`${trap.tile.x},${trap.tile.y}`)).toBe(false);
    expect(rs.flatMap((x) => x.events).length).toBeGreaterThan(0);
  });
});

describe('Callisto: freezes', () => {
  const ICE_BARRAGE = 4651, BLOOD_BARRAGE = 4659;
  const info = (spell: number) => ({ style: 'magic' as const, category: 'staff', spell, special: false });
  const freezeOf = (r: Run) => r.s().boss as unknown as { frozenUntil: number; freezeImmuneUntil: number };

  it('the roar breaks a freeze: he walks again 4 ticks after it', () => {
    const r = start({ seed: 4 });
    runN(r, 2);
    const f = freezeOf(r);
    f.frozenUntil = r.engine.world.tick + 30;
    f.freezeImmuneUntil = f.frozenUntil + 5;
    r.inst().practice!('roar1', r.ctx());
    const moved: number[] = [];
    for (let i = 0; i < 10; i++) {
      r.ctx().placePlayer(T(3349, 10331));
      const before = { ...r.s().boss.tile };
      const rep = r.engine.runTick([]);
      if (before.x !== r.s().boss.tile.x || before.y !== r.s().boss.tile.y) moved.push(rep.tick);
    }
    const roar = r.s().roarTicks[0]!;
    expect([f.frozenUntil, f.freezeImmuneUntil]).toEqual([roar + ROAR_UNFREEZE, roar + ROAR_UNFREEZE]);
    expect(moved[0]).toBe(roar + ROAR_UNFREEZE + 1);
  });

  it('a roar on a bear not frozen leaves his freeze timers alone', () => {
    const r = start({ seed: 4 });
    runN(r, 2);
    r.inst().practice!('roar1', r.ctx());
    runN(r, 2, () => r.ctx().placePlayer(T(3349, 10331)));
    expect(freezeOf(r).frozenUntil).toBe(-1);
  });

  it('the first freezing spell on a bear not frozen always hits, with magic accuracy worn', () => {
    const staff = loadout({ equipment: { weapon: { id: 22323, qty: 1 } } });
    const r = start({ lo: staff });
    const b = r.s().boss, ctl = r.inst().controller(b)!;
    expect(r.ctx().playerBonuses().attack.magic).toBeGreaterThan(0);
    expect(ctl.modifyPlayerAttack!(b, info(ICE_BARRAGE), r.ctx())).toEqual({ alwaysHit: true });
    expect(ctl.modifyPlayerAttack!(b, info(BLOOD_BARRAGE), r.ctx())).toBeNull();
    expect(ctl.modifyPlayerAttack!(b, { style: 'ranged', category: 'bow', special: false }, r.ctx())).toBeNull();
    freezeOf(r).frozenUntil = r.engine.world.tick + 10;
    expect(ctl.modifyPlayerAttack!(b, info(ICE_BARRAGE), r.ctx())).toBeNull();
    freezeOf(r).frozenUntil = -1;
    freezeOf(r).freezeImmuneUntil = r.engine.world.tick + 2;
    expect(ctl.modifyPlayerAttack!(b, info(ICE_BARRAGE), r.ctx())).toBeNull();
    // No magic accuracy worn: rolled as usual.
    const bare = start();
    const bb = bare.s().boss;
    expect(bare.inst().controller(bb)!.modifyPlayerAttack!(bb, info(ICE_BARRAGE), bare.ctx())).toBeNull();
  });
});

describe('Callisto: death', () => {
  it('plays 10017, is removed 4 ticks later and the run is won', () => {
    const r = start();
    runN(r, 3);
    r.ctx().damageNpc(r.s().boss, 2000, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN + 2);
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    expect(rs.find((x) => x.tick === d + DESPAWN - 1)!.status).toBe('running');
    expect(rs.find((x) => x.tick === d + DESPAWN)!.status).toBe('won');
  });

  it('with Invincible off, standing in his reach unprayed kills the player', () => {
    const r = start({ invincible: false, map: 'open' });
    const rs = runN(r, 100, keepAt(r, -1, 2), false);
    expect(rs.at(-1)!.status).toBe('lost');
  });
});

describe('Callisto: a full kill with each preset, both bears', () => {
  for (const bear of ['Callisto', 'Artio'] as const) {
    for (const preset of callistoEncounter.info.presets) {
      it(`${bear}, ${preset.name}: the player attacks until the bear dies and the run is won`, () => {
        expect(preset.inventory.length).toBe(28);
        // Unit tests carry only the hand item rows; the cache rows are checked with SIM_NET (items.test.ts).
        const w = preset.equipment.weapon!.id;
        const covered = createItemTables().combat(w) !== undefined;
        const lo = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: w === 27275 ? 22323 : 4151, qty: 1 } } };
        const r = start({ bear, lo, seed: 7 });
        const boss = r.s().boss;
        let pt = 0;
        const rs = runN(r, 3000, () => {
          // Big pools keep a long kill going; the fight itself is what is under test.
          return [{ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 }];
        });
        expect(r.s().deathTick).toBeGreaterThan(0);
        expect(rs.at(-1)!.status).toBe('won');
        expect(r.s().roarTicks.length).toBe(2);
      });
    }
  }
});

describe('Callisto: asset manifest', () => {
  it('holds every npc, seq, spotanim, sound and loc the fight emits', () => {
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), locs = new Set<number>();
    for (const bear of ['Callisto', 'Artio'] as const) {
      const m = callistoEncounter.assets({ bear });
      const r = start({ bear, seed: 5 });
      for (let i = 0; i < 400; i++) {
        r.heal();
        if (i === 30) r.inst().practice!('roar1', r.ctx());
        if (i === 120) r.inst().practice!('roar2', r.ctx());
        if (i === 200) r.inst().practice!('orb', r.ctx());
        if (i === 380) r.ctx().damageNpc(r.s().boss, 2000, { kind: 'player', pid: 0 });
        // Walk the player over trap tiles now and then.
        if (i % 9 === 0 && r.s().traps.size) r.ctx().placePlayer([...r.s().traps.values()][0]!.tile);
        r.engine.runTick([]);
        const snap = r.engine.snapshot();
        for (const a of snap.actors) {
          // On the player only the fight's own seq and gfx; its weapon's and block seqs are the engine's.
          if (a.actionSeq && (a.kind === 'npc' || a.actionSeq.seqId === FLYBACK_SEQ)) seqs.add(a.actionSeq.seqId);
          for (const s of a.spotAnims) if (a.kind === 'npc' || Object.values(SPOT).some((id) => id === s.spotAnimId)) spots.add(s.spotAnimId);
        }
        for (const p of snap.projectiles) spots.add(p.spotAnimId);
        for (const a of snap.mapAnims) spots.add(a.spotAnimId);
        for (const s of snap.sounds) if (![511, 518, 519, 520, 521].includes(s.soundId)) sounds.add(s.soundId);
        for (const l of snap.locs ?? []) {
          locs.add(l.id);
          if (l.seq) seqs.add(l.seq.seqId);
        }
      }
      for (const n of r.engine.world.npcs) expect(m.npcs).toContain(n.spawn.npcId);
      for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
      for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
      for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
      for (const id of locs) expect(m.locs, `loc ${id}`).toContain(id);
      expect(m.npcs).toContain(callistoEncounter.info.lobbyNpcId);
      expect(m.regions).toEqual(callistoEncounter.regions({ bear }));
    }
    for (const id of [SPOT.stomp, SPOT.rangedProj, SPOT.orb, SPOT.trapAppear, SPOT.roarCallisto, SPOT.roarArtio]) expect(spots.has(id), `spot ${id}`).toBe(true);
    expect(locs.has(TRAP_LOC)).toBe(true);
    expect(SIZE.Callisto).toBe(5);
  });
});
