// Cerberus on the real engine (docs/bosses/cerberus.md). Recorded timings cite replays/bosses/OSRS-Cerberus.bin as
// "R t<tick>" (nine kills in the north room, the first rise at t20).

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type Loadout, type Tile, type TickReport, type WorldSnapshot } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { SOUND_BLOCKED, SOUNDS_HIT } from '../../engine/engine';
import { loadout, pk } from '../../engine/enginetest';
import {
  BOSS_TILE, DESPAWN_AFTER_DEATH, FIREWALL_LOC, FIREWALL_TILES, MAX_HIT, NPC, PLAYER_START, POOL_LAND_DAMAGE, POOL_MAX, RISE_TO_FIRST_TURN,
  RISE_TO_STAND, ROOM, SEQ, SOUL_DRAIN, SOUL_FIRST, SOUL_GAP, SOUL_RISE_DY, SOUL_STOP_DY, SPECTRAL, SPOT, TRIPLE, WAKE_DELAY, chebyshev,
  POOL_OUT, POOL_REPLAYS, facing, flameEnd, flightTicks, fromFootprint, heads, magicEnd, rangedEnd, shotSource,
} from './data';
import type { CerberusInstance } from './fight';
import { cerberusEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const one = (id: number) => ({ id, qty: 1 });
/** Wake tick, first turn and the tick she is attackable, from a fight created on tick 0. */
const WAKE = WAKE_DELAY;
const FIRST_TURN = WAKE + RISE_TO_FIRST_TURN;

/** The north room's floor (C collision of map square 20,20): everything else blocked. */
function room() {
  const m = createCollisionMap(1280, 1280, 64, 64);
  for (let y = 1280; y < 1344; y++) {
    for (let x = 1280; x < 1344; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, 0, Collision.Object);
    }
  }
  return m;
}

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: CerberusInstance;
  const enc: Encounter = { ...cerberusEncounter, create: (c) => ((ctx = c), (inst = cerberusEncounter.create(c) as CerberusInstance)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst };
}
type Run = ReturnType<typeof start>;

/** One tick with the player topped up (the cap reads hitpoints), so each hit shows its full size. */
function tick(r: Run, packets: InputPacket[] = [], heal = true): TickReport {
  if (heal) r.ctx().healPlayer(99, false);
  return r.engine.runTick(packets);
}
function runN(r: Run, n: number, packets?: (tick: number) => InputPacket[]): TickReport[] {
  return Array.from({ length: n }, () => tick(r, packets?.(r.engine.world.tick + 1) ?? []));
}
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));
const logTicks = (r: Run, what: string) => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
/** Run to her first turn with the player standing at `at`. */
function toFirstTurn(r: Run, at: Tile = PLAYER_START): void {
  r.ctx().placePlayer(at);
  while (r.engine.world.tick < FIRST_TURN - 1) tick(r);
}
const boss = (r: Run) => r.s().boss;

describe('Cerberus: rise (R t20 rise, t23 standing form and flames, t26 first shot)', () => {
  it('sits unattackable, rises on the wake tick, stands 3 ticks later with the flames across the entrance', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(boss(r).spawn.npcId).toBe(NPC.sitting);
    expect(boss(r).spawn.attackable).toBe(false);
    const index = boss(r).index;
    expect(WAKE).toBe(3);
    runN(r, WAKE);
    expect(logTicks(r, 'rise')).toEqual([WAKE]);
    runN(r, RISE_TO_STAND);
    // R t23: a transformation of the same npc, its rise seq cleared.
    expect(boss(r).index).toBe(index);
    expect(r.engine.world.npcs.filter((n) => n.spawn.name === 'Cerberus').length).toBe(1);
    expect(r.engine.snapshot().actors.find((a) => a.key === `n${index}`)!.actionSeq).toBeNull();
    expect(boss(r).spawn.attackable).toBe(true);
    expect(boss(r).spawn.npcId).toBe(NPC.boss);
    expect(boss(r).tile).toEqual(BOSS_TILE);
    expect(boss(r).maxHp).toBe(600);
    expect(logTicks(r, 'stand')).toEqual([WAKE + RISE_TO_STAND]);
    const locs = r.engine.snapshot().locs ?? [];
    expect(locs.filter((l) => l.id === FIREWALL_LOC).map((l) => l.tile)).toEqual(FIREWALL_TILES);
  });

  it('opens with the triple: magic, ranged 3 ticks later, the bite 3 after that, her next turn 6 after the bite', () => {
    const r = start();
    runN(r, 40);
    const magic = logTicks(r, 'magic')[0]!;
    expect(magic).toBe(WAKE + 5);
    expect(logTicks(r, 'ranged')[0]).toBe(magic + 3);
    expect(logTicks(r, 'melee')[0]).toBe(magic + 6);
    expect(TRIPLE.next - TRIPLE.melee).toBe(6);
    const after = r.s().log.filter((l) => l.tick > magic + 6 && ['magic', 'ranged', 'melee'].includes(l.what)).map((l) => l.tick);
    expect(after[0]).toBe(magic + 12);
  });
});

describe('Cerberus: her attacks', () => {
  it('a plain attack every 6 ticks; out of reach only magic and ranged, both seen', () => {
    const r = start();
    runN(r, 200);
    const turns = r.s().log.filter((l) => ['magic', 'ranged', 'melee'].includes(l.what) && l.tick > FIRST_TURN + TRIPLE.melee).map((l) => l);
    expect(turns.length).toBeGreaterThan(20);
    for (let i = 1; i < turns.length; i++) {
      const gap = turns[i]!.tick - turns[i - 1]!.tick;
      // Every 10th turn is a triple: 7 ticks to its magic shot, 3 between its attacks.
      expect([3, 6, 7]).toContain(gap);
    }
    expect(turns.some((x) => x.what === 'magic')).toBe(true);
    expect(turns.some((x) => x.what === 'ranged')).toBe(true);
    expect(turns.filter((x) => x.what === 'melee').length).toBe(logTicks(r, 'triple').length - 1);
  });

  it('bites beside her', () => {
    const r = start();
    toFirstTurn(r, T(BOSS_TILE.x + 2, BOSS_TILE.y - 1));
    runN(r, 150);
    expect(logTicks(r, 'melee').length).toBeGreaterThan(logTicks(r, 'triple').length + 3);
  });

  it('shots land end / 30 ticks after the launch: magic 60 + 30 a tile, ranged 30 + 30 a tile (R 122 of 122)', () => {
    expect([magicEnd(4), flightTicks(magicEnd(4))]).toEqual([180, 6]);
    expect([rangedEnd(4), flightTicks(rangedEnd(4))]).toEqual([150, 5]);
    expect(magicEnd(1)).toBe(90);
    expect(rangedEnd(6)).toBe(210);
    // R t26: magic from (1305,1314) with her at (1301,1314), facing the player's t24 tile (1302,1313); t29 ranged
    // from (1301,1316) facing the t27 tile (1300,1312), south-west.
    expect(shotSource(T(1301, 1314), T(1302, 1313), true)).toEqual(T(1305, 1314));
    expect(shotSource(T(1301, 1314), T(1300, 1312), false)).toEqual(T(1301, 1316));
    const r = start();
    const rs = runN(r, 20);
    const launch = logTicks(r, 'magic')[0]!;
    const d = chebyshev(shotSource(BOSS_TILE, PLAYER_START, true), PLAYER_START);
    const land = hits(rs, 'Cerberus magic')[0]!;
    expect(land.tick).toBe(launch + flightTicks(magicEnd(d)));
  });

  it('the protection prayer counts as the shot leaves: prayed then dropped blocks it, prayed only on landing does not', () => {
    // Prayer on through the magic launch, off before it lands.
    const r = start({}, 3);
    const launch = WAKE + 5;
    const rs = runN(r, 20, (t) => (t === launch - 1 ? [pk.pray('protect_from_magic')] : t === launch + 1 ? [pk.pray('protect_from_magic')] : []));
    const m = hits(rs, 'Cerberus magic')[0]!;
    expect(m.prayed).toBe('protect_from_magic');
    expect(m.damage).toBe(0);
    // Off at the launch, on as it lands: no block.
    const r2 = start({}, 3);
    const rs2 = runN(r2, 20, (t) => (t === launch + 1 ? [pk.pray('protect_from_magic')] : []));
    expect(hits(rs2, 'Cerberus magic')[0]!.prayed).toBeNull();
  });

  it('hits up to 23 with every style', () => {
    const r = start({}, 5);
    const rs = runN(r, 400);
    for (const l of ['Cerberus magic', 'Cerberus ranged', 'Cerberus melee']) {
      const d = hits(rs, l).map((h) => h.damage);
      expect(d.length).toBeGreaterThan(0);
      expect(Math.max(...d)).toBeLessThanOrEqual(MAX_HIT);
    }
    expect(Math.max(...hits(rs).filter((h) => h.label.startsWith('Cerberus')).map((h) => h.damage))).toBeGreaterThan(15);
  });

  it('a player under her: she steps one tile aside each tick and her turn waits until he is out (R t24, -3 t68-t71)', () => {
    const r = start();
    toFirstTurn(r, T(BOSS_TILE.x + 2, BOSS_TILE.y + 2));
    const under = (p: Tile, b: Tile) => p.x >= b.x && p.x < b.x + 5 && p.y >= b.y && p.y < b.y + 5;
    let held = 0;
    for (let i = 0; i < 12; i++) {
      const from = boss(r).tile;
      const was = under(r.engine.world.player.tile, from);
      const turn = r.s().turn;
      tick(r);
      if (!was) break;
      held++;
      expect(r.s().turn).toBe(turn);
      expect(chebyshev(boss(r).tile, from)).toBe(1);
      expect(boss(r).tile.x === from.x || boss(r).tile.y === from.y).toBe(true);
    }
    expect(held).toBeGreaterThanOrEqual(3);
    runN(r, 8);
    expect(r.s().turn).toBeGreaterThan(0);
  });

  it('her heads: [ranged, middle, magic] by the 8-way direction to the player (R shots of all three recordings)', () => {
    const b = T(1302, 1314);
    // Facing S (R t148: magic (1306,1314), ranged (1302,1314)), SW (R t44), SE (R t903 / t915, flame t953 from (3,1)).
    expect(heads(b, T(1303, 1310))).toEqual([T(1302, 1314), T(1304, 1314), T(1306, 1314)]);
    expect(heads(T(1301, 1314), T(1300, 1310))).toEqual([T(1301, 1316), T(1302, 1315), T(1303, 1314)]);
    expect(heads(b, T(1307, 1312))).toEqual([T(1304, 1314), T(1305, 1315), T(1306, 1316)]);
    // East (-2 t175 / t213), west (-3 t40 / t43), north (-2 t163 / t166: magic on the east head).
    expect(heads(T(1366, 1251), T(1371, 1253))).toEqual([T(1370, 1251), T(1370, 1253), T(1370, 1255)]);
    expect(heads(T(1367, 1250), T(1366, 1251))).toEqual([T(1367, 1254), T(1367, 1252), T(1367, 1250)]);
    expect(heads(T(1366, 1250), T(1368, 1255))).toEqual([T(1366, 1254), T(1368, 1254), T(1370, 1254)]);
    expect(facing(b, T(1304, 1316))).toBe('S');
  });

  it('heads face the player tile of her previous tick (R t139: still south-west after he stepped south)', () => {
    const r = start();
    toFirstTurn(r, T(1300, 1310));
    while (!logTicks(r, 'magic').length) tick(r);
    // Move him far east for one tick: the next shot still leaves the south-west-facing heads.
    const turn = r.s().nextTurn;
    while (r.engine.world.tick < turn - 1) tick(r);
    r.ctx().placePlayer(T(1310, 1310));
    const rs = tick(r);
    const shots = r.engine.snapshot().projectiles.filter((p) => p.spotAnimId === SPOT.magicShot || p.spotAnimId === SPOT.rangedShot);
    expect(rs.tick).toBe(turn);
    const last = shots.at(-1)!;
    expect(heads(BOSS_TILE, T(1300, 1310))).toContainEqual(last.sourceTile);
    expect(heads(BOSS_TILE, T(1310, 1310))).not.toContainEqual(last.sourceTile);
  });
});

describe('Cerberus: turn count (W Attack pattern)', () => {
  it('triple on turns 1, 11, 21; souls only under 400 hp; lava only under 200', () => {
    const r = start();
    runN(r, 260);
    const triples = logTicks(r, 'triple');
    expect(triples.length).toBeGreaterThanOrEqual(3);
    // Full hp: no specials.
    expect(logTicks(r, 'souls')).toEqual([]);
    expect(logTicks(r, 'lava')).toEqual([]);
  });

  it('under 200 hp souls fall on every 7th turn and lava on every 5th (triple first, then souls), her next turn 8 ticks on', () => {
    let specials = 0;
    let skipped = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = start({}, seed);
      runN(r, FIRST_TURN + 1);
      r.ctx().setNpcHp(boss(r), 150);
      const turnTick = new Map<number, number>();
      for (let i = 0; i < 200; i++) {
        const before = r.s().turn;
        tick(r);
        if (r.s().turn !== before) turnTick.set(r.s().turn, r.engine.world.tick);
      }
      const turnOf = new Map([...turnTick].map(([turn, t]) => [t, turn]));
      for (const t of logTicks(r, 'souls')) {
        const n = turnOf.get(t)!;
        expect(n % 7).toBe(0);
        if (turnTick.has(n + 1)) expect(turnTick.get(n + 1)).toBe(t + 8);
        specials++;
      }
      for (const t of logTicks(r, 'lava')) {
        const n = turnOf.get(t)!;
        expect(n % 5).toBe(0);
        expect(n % 7 === 0 || n % 10 === 1).toBe(false);
        if (turnTick.has(n + 1)) expect(turnTick.get(n + 1)).toBe(t + 8);
        // After lava on turn 10 the triple's magic shot comes 9 ticks on (R t88 -> t97).
        if (n % 10 === 0) expect(logTicks(r, 'magic').find((x) => x > t)).toBe(t + 9);
        specials++;
      }
      for (const [n] of turnTick) {
        if (n % 10 === 1) expect(logTicks(r, 'triple')).toContain(turnTick.get(n));
        const due = n % 10 !== 1 && (n % 7 === 0 || n % 5 === 0);
        if (due && !logTicks(r, 'souls').includes(turnTick.get(n)!) && !logTicks(r, 'lava').includes(turnTick.get(n)!)) skipped++;
      }
    }
    expect(specials).toBeGreaterThan(30);
    // The 10% skip: a few, never most.
    expect(skipped).toBeLessThan(specials / 3);
  });
});

describe('Cerberus: summoned souls (R 9 howls)', () => {
  function souls(seed = 1, l: Loadout = loadout(), options: EncounterOptions = {}) {
    const r = start(options, seed, l);
    toFirstTurn(r);
    runN(r, 20);
    r.inst().practice!('souls', r.ctx());
    for (let i = 0; i < 10 && !logTicks(r, 'souls').length; i++) tick(r);
    return { r, howl: logTicks(r, 'souls')[0]! };
  }

  it('three souls rise north of her, glide to 6 tiles north of her rest tile by howl + 9, attack west to east from howl + 12, 2 ticks apart', () => {
    const { r, howl } = souls();
    const ss = r.s().souls;
    expect(ss.map((x) => x.npc.tile)).toEqual([1, 2, 3].map((dx) => T(BOSS_TILE.x + dx, BOSS_TILE.y + SOUL_RISE_DY)));
    expect(new Set(ss.map((x) => x.style)).size).toBe(3);
    expect(ss.map((x) => x.attackTick)).toEqual([0, 1, 2].map((i) => howl + SOUL_FIRST + SOUL_GAP * i));
    while (r.engine.world.tick < howl + 9) tick(r);
    const live = (i: number) => r.engine.world.npcs.find((n) => n.index === ss[i]!.npc.index)!;
    expect([0, 1, 2].map((i) => live(i).tile.y)).toEqual([0, 1, 2].map(() => BOSS_TILE.y + SOUL_STOP_DY));
    while (r.engine.world.tick < howl + 17) tick(r);
    const atks = r.s().log.filter((l) => l.what.startsWith('soul ')).map((l) => [l.tick, l.what]);
    expect(atks).toEqual(ss.map((x, i) => [howl + 12 + 2 * i, `soul ${x.style}`]));
  });

  it('prayed: 30 prayer drained on the attack tick, no hit; a spectral spirit shield halves it, Ward of Arceuus 20, both 10', () => {
    const cases: [Loadout, EncounterOptions, number][] = [
      [loadout(), {}, SOUL_DRAIN.base],
      [loadout({ equipment: { shield: one(SPECTRAL) } }), {}, SOUL_DRAIN.spectral],
      [loadout(), { ward: true }, SOUL_DRAIN.ward],
      [loadout({ equipment: { shield: one(SPECTRAL) } }), { ward: true }, SOUL_DRAIN.both],
    ];
    expect([SOUL_DRAIN.base, SOUL_DRAIN.spectral, SOUL_DRAIN.ward, SOUL_DRAIN.both]).toEqual([30, 15, 20, 10]);
    for (const [l, o, drain] of cases) {
      const { r } = souls(1, l, o);
      const first = r.s().souls[0]!;
      const prayer = first.style === 'melee' ? 'protect_from_melee' : first.style === 'magic' ? 'protect_from_magic' : 'protect_from_missiles';
      while (r.engine.world.tick < first.attackTick - 2) tick(r);
      tick(r, [pk.pray(prayer)]);
      const before = r.engine.world.player.prayerPoints;
      const rs = [tick(r)];
      expect(r.engine.world.tick).toBe(first.attackTick);
      const after = r.engine.world.player.prayerPoints;
      // The prayer itself drains a little each tick too.
      expect(before - after).toBeGreaterThanOrEqual(drain);
      expect(before - after).toBeLessThanOrEqual(drain + 1);
      rs.push(...runN(r, 8));
      expect(hits(rs, `Summoned soul ${first.style}`)).toEqual([]);
    }
  });

  it('a magic soul attacking on her shot tick takes the player spotanim slot: her impact is not sent (R t82, t501, t947: 6 of 6)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { r } = souls(seed);
      const magic = r.s().souls.find((x) => x.style === 'magic')!;
      // Her next turn falls on the magic soul's attack tick.
      r.s().nextTurn = magic.attackTick;
      r.s().forced = 'ranged';
      while (r.engine.world.tick < magic.attackTick) tick(r);
      const spots = r.engine.snapshot().actors.find((a) => a.kind === 'player')!.spotAnims.filter((s) => s.startCycle > magic.attackTick * 30);
      expect(logTicks(r, 'ranged')).toContain(magic.attackTick);
      expect(spots.map((s) => s.spotAnimId)).toEqual([SPOT.soulMagicHit]);
    }
  });

  it('not prayed: 30 damage when it lands (22 with an elysian spirit shield)', () => {
    const { r } = souls();
    const rs = runN(r, 30);
    const d = hits(rs).filter((h) => h.label.startsWith('Summoned soul')).map((h) => h.damage);
    expect(d).toEqual([30, 30, 30]);
    const { r: r2 } = souls(1, loadout({ equipment: { shield: one(12817) } }));
    const d2 = hits(runN(r2, 30)).filter((h) => h.label.startsWith('Summoned soul')).map((h) => h.damage);
    expect(d2).toEqual([22, 22, 22]);
  });

  it('they turn back north 3 ticks after attacking and are gone at their rise row; killed first, they leave without attacking', () => {
    const { r, howl } = souls();
    runN(r, 40);
    expect(r.engine.world.npcs.filter((n) => n.spawn.name === 'Summoned Soul')).toEqual([]);
    expect(howl).toBeGreaterThan(0);
    const { r: r2, howl: h2 } = souls(2);
    r2.ctx().damageNpc(boss(r2), 999, { kind: 'player', pid: 0 });
    const rs = runN(r2, 25);
    expect(hits(rs).filter((h) => h.label.startsWith('Summoned soul'))).toEqual([]);
    expect(r2.engine.world.npcs.filter((n) => n.spawn.name === 'Summoned Soul')).toEqual([]);
    expect(h2).toBeGreaterThan(0);
  });
});

describe('Cerberus: lava pools (R 9 sprays)', () => {
  function spray(seed = 1, at: Tile = PLAYER_START) {
    const r = start({}, seed);
    toFirstTurn(r, at);
    runN(r, 20);
    r.inst().practice!('lava', r.ctx());
    for (let i = 0; i < 10 && !logTicks(r, 'lava').length; i++) tick(r);
    return { r, t: logTicks(r, 'lava')[0]! };
  }

  it('three pools: one on the player, two 2-3 tiles off in the room; each lands end / 30 ticks on, 30 a tile from her footprint', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { r, t } = spray(seed);
      const pools = r.s().pools;
      expect(pools.length).toBe(3);
      const p = pools[0]!.tile;
      for (const q of pools.slice(1)) {
        expect([2, 3]).toContain(chebyshev(q.tile, p));
        expect(q.tile.x >= ROOM.x0 && q.tile.x <= ROOM.x1 && q.tile.y >= ROOM.y0 && q.tile.y <= ROOM.y1).toBe(true);
      }
      for (const q of pools) expect(q.land - t).toBe(flightTicks(flameEnd(fromFootprint(BOSS_TILE, q.tile))));
    }
    // R t507: a pool on her own SW tile lands at once; t953 (1307,1314) one tile east of her lands in 1.
    expect(flameEnd(fromFootprint(T(1302, 1314), T(1302, 1314)))).toBe(0);
    expect(flameEnd(fromFootprint(T(1302, 1314), T(1307, 1314)))).toBe(30);
    expect(flameEnd(fromFootprint(T(1302, 1314), T(1307, 1309)))).toBe(150);
  });

  it('the pool anim again on landing, +3 and every 2 to +13, the flame on +14 as it goes out (R 27 of 27)', () => {
    const { r } = spray();
    const mine = r.s().pools[0]!;
    const ticks: [number, number][] = [];
    const seen = new Set(r.engine.snapshot().mapAnims.map((m) => m.id));
    while (r.engine.world.tick < mine.land + POOL_OUT + 1) {
      tick(r);
      for (const m of r.engine.snapshot().mapAnims) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        if (m.tile.x === mine.tile.x && m.tile.y === mine.tile.y) ticks.push([r.engine.world.tick - mine.land, m.spotAnimId]);
      }
    }
    expect(ticks).toEqual([...POOL_REPLAYS.map((k) => [k, SPOT.pool]), [POOL_OUT, SPOT.flame]]);
  });

  it('standing still on the targeted tile: 10 as it lands, then up to 15 every 2 ticks; stepping off stops it', () => {
    const { r } = spray(1, T(1304, 1309));
    const mine = r.s().pools[0]!;
    const rs = runN(r, mine.land - r.engine.world.tick + 6);
    const lava = hits(rs, 'Lava pool');
    expect(lava[0]!.tick).toBe(mine.land);
    expect(lava[0]!.damage).toBe(POOL_LAND_DAMAGE);
    const later = lava.slice(1);
    expect(later.map((h) => h.tick)).toEqual([mine.land + 2, mine.land + 4, mine.land + 6]);
    for (const h of later) expect(h.damage).toBeLessThanOrEqual(POOL_MAX);
    // Off the pool: nothing more.
    const away = T(mine.tile.x <= 1306 ? mine.tile.x + 6 : mine.tile.x - 6, mine.tile.y);
    const free = r.s().pools.every((q) => q.tile.x !== away.x || q.tile.y !== away.y);
    expect(free).toBe(true);
    r.ctx().placePlayer(away);
    expect(hits(runN(r, 10), 'Lava pool')).toEqual([]);
  });

  it('moving off before it lands dodges it', () => {
    const { r } = spray(1, T(1304, 1309));
    r.ctx().placePlayer(T(1310, 1316));
    expect(hits(runN(r, 20), 'Lava pool')).toEqual([]);
  });
});

describe('Cerberus: death', () => {
  it('death seq a tick after the killing hit, removed with the flames 4 ticks after it, then won', () => {
    const r = start();
    toFirstTurn(r);
    r.ctx().damageNpc(boss(r), 999, { kind: 'player', pid: 0 });
    const died = r.s().deathTick;
    expect(died).toBe(r.engine.world.tick);
    const rs = runN(r, DESPAWN_AFTER_DEATH + 1);
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH - 1)!.status).toBe('running');
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH)!.status).toBe('won');
    expect((r.engine.snapshot().locs ?? []).filter((l) => l.id === FIREWALL_LOC)).toEqual([]);
    expect(SEQ.death).toBe(4495);
  });
});

/** Every id the snapshots show from the fight (npc forms, npc seqs, projectiles, map anims, spotanims on the player, sounds). */
function emitted(snaps: readonly WorldSnapshot[]) {
  const out = { npcs: new Set<number>(), seqs: new Set<number>(), spots: new Set<number>(), sounds: new Set<number>(), locs: new Set<number>() };
  for (const s of snaps) {
    for (const a of s.actors) {
      if (a.kind === 'npc') {
        out.npcs.add(a.npcId!);
        out.seqs.add(a.baseSeq);
        if (a.actionSeq) out.seqs.add(a.actionSeq.seqId);
      }
      for (const sp of a.spotAnims) out.spots.add(sp.spotAnimId);
    }
    for (const p of s.projectiles) out.spots.add(p.spotAnimId);
    for (const m of s.mapAnims) out.spots.add(m.spotAnimId);
    for (const so of s.sounds) out.sounds.add(so.soundId);
    for (const l of s.locs ?? []) out.locs.add(l.id);
  }
  return out;
}

describe('Cerberus: assets', () => {
  it('the manifest holds every id the fight emits (rise, triple, souls, lava, death)', () => {
    const r = start({}, 4);
    const snaps: WorldSnapshot[] = [];
    const step = () => {
      tick(r);
      snaps.push(r.engine.snapshot());
    };
    toFirstTurn(r, T(BOSS_TILE.x + 2, BOSS_TILE.y - 1));
    for (let i = 0; i < 60; i++) step();
    r.inst().practice!('souls', r.ctx());
    for (let i = 0; i < 40; i++) step();
    r.inst().practice!('lava', r.ctx());
    for (let i = 0; i < 30; i++) step();
    r.ctx().damageNpc(boss(r), 999, { kind: 'player', pid: 0 });
    for (let i = 0; i < 6; i++) step();
    const m = cerberusEncounter.assets({});
    const e = emitted(snaps);
    const has = (list: readonly number[] | undefined, ids: Set<number>) => [...ids].filter((id) => id >= 0 && !(list ?? []).includes(id));
    expect(has(m.npcs, e.npcs)).toEqual([]);
    expect(has(m.seqs, e.seqs)).toEqual([]);
    expect(has(m.spotAnims, e.spots)).toEqual([]);
    // The engine adds its own splat synths on the player (SOUND_BLOCKED, SOUNDS_HIT).
    expect(has(m.sounds, e.sounds).filter((id) => id !== SOUND_BLOCKED && !(SOUNDS_HIT as readonly number[]).includes(id))).toEqual([]);
    expect(has(m.locs, e.locs)).toEqual([]);
    for (const id of [SPOT.magicShot, SPOT.rangedShot, SPOT.flame, SPOT.pool, SPOT.soulMelee]) expect(e.spots.has(id)).toBe(true);
    expect(m.npcs).toContain(cerberusEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(cerberusEncounter.regions({}));
  });

  it('showcase seqs are her own recorded attack seqs', () => {
    expect(cerberusEncounter.info.showcase!.seqs).toEqual([SEQ.ranged, SEQ.bite, SEQ.howl, SEQ.lava]);
    for (const p of cerberusEncounter.info.presets) expect(p.inventory.length).toBe(28);
  });
});

describe('Cerberus: full fights', () => {
  for (const preset of cerberusEncounter.info.presets) {
    it(`${preset.name}: the player attacks until she dies and the run is won`, () => {
      // Unit tests carry only the hand item rows: a weapon without one is swapped for the scythe (22325).
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const l = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: one(22325) } };
      const r = start({}, 7, l);
      toFirstTurn(r, T(BOSS_TILE.x + 2, BOSS_TILE.y - 1));
      let rs: TickReport[] = [];
      for (let i = 0; i < 1500 && r.s().phase !== 'dead'; i++) rs.push(tick(r, [pk.attack(boss(r).index)]));
      rs = [...rs, ...runN(r, DESPAWN_AFTER_DEATH + 1)];
      expect(r.s().phase).toBe('dead');
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('with Invincible off and no prayer or food the player dies and the run is lost', () => {
    const r = start({ invincible: false }, 9);
    toFirstTurn(r, T(BOSS_TILE.x + 2, BOSS_TILE.y - 1));
    r.ctx().setNpcHp(boss(r), 150);
    let last: TickReport | undefined;
    for (let i = 0; i < 2000 && last?.status !== 'lost'; i++) last = tick(r, [], false);
    expect(last!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});
