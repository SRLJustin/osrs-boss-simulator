// The Leviathan's recorded timings (docs/bosses/leviathan.md), run on the real engine over the arena's collision.
// Recordings: N = replays/bosses/dt2/OSRS-Leviathan-normal.bin (rq file 267), F = zUNFILED_OSRS-leviathan-fastest
// (4551), A = rsprox-3285-rev234 t17905-18009 (rq 80, an awakened kill), A2 = rsprox-100-rev227 t8212-8340 (rq 103).

import { describe, expect, it } from 'vitest';
import { INVENTORY_SIZE, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { BEAM_DIRS, CENTRE, NPC, ORB_SOUND, PATHFINDER_CORNERS, RUBBLE, SOUND, VOLLEYS, beamAngle, beamTiles, dirOf, inBiteReach, inPool, landAfter, lineTiles, orbDelay } from './data';
import type { LeviathanInstance, LeviathanState } from './fight';
import { leviathanEncounter } from '.';

/** Region 8291 walk mask, cache 2746 (a SIM_NET dump of buildCollision), y 6386 down to 6358, x from 2064. */
const MASK = [
  '################################.',
  '####################...######.##.',
  '###########...###..#####.###...##',
  '#######..######..###...#####...##',
  '######.####...#####......###...##',
  '#####.##..................##..###',
  '#####.##...................#.####',
  '#####.##...................#.###.',
  '#####.##...................#.###.',
  '#######....................######',
  '#######.......#######.......#.###',
  '#####.#......#########......#.###',
  '#####.#......#########......##.##',
  '#######......#########.......####',
  '######.......#########.......##.#',
  '######.......#########.......##.#',
  '.....#.......#########.......##.#',
  '##...##......#########......##..#',
  '......#.......#######......##...#',
  '##....#....................#...##',
  '##....##...................#..###',
  '#####.##...................#..###',
  '#####..#...................#.####',
  '#####..##..........####...##.####',
  '#######.####.....##########.#####',
  '########...########.##.#....#####',
  '#######......###...##.....#######',
  '##########.#.....################',
  '###############.#################',
];
const room = () => collisionFromMask(MASK, 2064, 6358);

const AWAKENED = { mode: 'Awakened', invincible: true } as const;
const NORMAL = { mode: 'Normal', invincible: true } as const;

function start(options: EncounterOptions, seed = 1) {
  let ctx!: EncounterContext;
  let inst!: LeviathanInstance;
  const enc: Encounter = { ...leviathanEncounter, create: (c) => ((ctx = c), (inst = leviathanEncounter.create(c) as LeviathanInstance)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options, loadout: loadout(), collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, ctx: () => ctx, inst: () => inst, s: (): LeviathanState => inst.state };
}

function runTo(e: ReturnType<typeof createEngine>, to: number, packets: Record<number, InputPacket[]> = {}, each?: () => void): TickReport[] {
  const out: TickReport[] = [];
  while (e.world.tick < to) {
    out.push(e.runTick(packets[e.world.tick + 1] ?? []));
    each?.();
  }
  return out;
}
const hits = (rs: TickReport[], label: string) =>
  rs.flatMap((r) => r.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.label.startsWith(label)).map((e) => ({ tick: r.tick, damage: e.damage })));
const ticksOf = (s: LeviathanState, what: string) => s.log.filter((x) => x.what === what).map((x) => x.tick);
const gaps = (xs: number[]) => xs.slice(1).map((x, i) => x - xs[i]!);

describe('Leviathan module', () => {
  it('presets carry 28 slots, the ancient spellbook and shadow spell runes; ids unique', () => {
    for (const p of leviathanEncounter.info.presets) {
      expect(p.inventory).toHaveLength(INVENTORY_SIZE);
      expect(p.spellbook).toBe('ancient');
      expect(p.runePouch!.map((r) => r.id)).toEqual([565, 560, 566, 556]);
    }
    const ids = leviathanEncounter.info.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('mode');
    expect(leviathanEncounter.info.variants!.list.map((v) => v.value)).toEqual(['Awakened', 'Normal']);
    expect(leviathanEncounter.assets({}).npcs).toContain(leviathanEncounter.info.lobbyNpcId);
  });

  it('the pool matches the cache collision; bite reach is 2 from the 7x7: N t402 bite from (2086,6367)', () => {
    for (let y = 6368; y <= 6376; y++) for (let x = 2077; x <= 2085; x++) {
      const row = MASK[6386 - y]!;
      expect(inPool(x, y), `${x},${y}`).toBe(row[x - 2064] === '#');
    }
    expect(inBiteReach({ x: 2086, y: 6367, plane: 0 })).toBe(true);
    expect(inBiteReach({ x: 2084, y: 6367, plane: 0 })).toBe(true);
    expect(inBiteReach({ x: 2072, y: 6366, plane: 0 })).toBe(false);
    expect(inBiteReach({ x: 2081, y: 6366, plane: 0 })).toBe(false);
  });
});

describe('Leviathan volleys (N, F, A)', () => {
  it('normal ladder: orbs from spawn + 4, roars at last + max(2, every), next volley 5 later (N t24-127)', () => {
    const { engine, s } = start(NORMAL);
    runTo(engine, 104);
    // N relative to the spawn seq at t24: orbs 28-43 /3, roar 46, 51-65 /2, 67, 72-86 /2, 88, 93-104 /1, 106,
    // 111-120 /1, 122, 127.
    const orbs = ticksOf(s(), 'orb');
    const roars = ticksOf(s(), 'roar');
    expect(roars).toEqual([46, 67, 88, 106, 122].map((t) => t - 24));
    expect(orbs.filter((t) => t < 22)).toEqual([28, 31, 34, 37, 40, 43].map((t) => t - 24));
    expect(orbs.filter((t) => t > 22 && t < 43)).toEqual([51, 53, 55, 57, 59, 61, 63, 65].map((t) => t - 24));
    expect(orbs.filter((t) => t > 64 && t < 82)).toHaveLength(12);
    expect(gaps(orbs.filter((t) => t > 64 && t < 82))).toEqual(Array(11).fill(1));
    expect(orbs.filter((t) => t > 82 && t < 98)).toHaveLength(10);
    expect(Math.min(...orbs.filter((t) => t > 98))).toBe(127 - 24);
  });

  it('flights 120/120/90/60/60/30/20 land 5/5/4/3/3/2/1 ticks after the launch (N, F t248-254)', () => {
    expect(VOLLEYS.map((v) => v.flight)).toEqual([120, 120, 90, 60, 60, 30, 20]);
    expect(VOLLEYS.map((v) => orbDelay(v.flight))).toEqual([5, 5, 4, 3, 3, 2, 1]);
    // N t28 launch, t33 splat on the player; t93 (flight 60) -> t96.
    const { engine, s } = start(NORMAL);
    const rs = runTo(engine, 12);
    const orbHits = hits(rs, 'The Leviathan').filter((h) => h.tick > 0).map((h) => h.tick);
    const launches = ticksOf(s(), 'orb');
    expect(orbHits.slice(0, 2)).toEqual(launches.slice(0, 2).map((t) => t + 5));
  });

  it('awakened starts on the 2-tick row: 8 orbs from spawn + 4, roar at spawn + 20 (A t17905-17925)', () => {
    const { engine, s } = start(AWAKENED);
    runTo(engine, 30);
    expect(ticksOf(s(), 'orb').filter((t) => t <= 20)).toEqual([4, 6, 8, 10, 12, 14, 16, 18]);
    expect(ticksOf(s(), 'roar')[0]).toBe(17925 - 17905);
    expect(engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!.maxHp).toBe(2700);
  });

  it('a roar chips 4..7 the next tick and its stay rock leaves rubble 7 ticks on (N t46 -> t47, t53)', () => {
    const { engine, s } = start(NORMAL);
    const rs = runTo(engine, 31);
    const roar = ticksOf(s(), 'roar')[0]!;
    const chip = hits(rs, 'The Leviathan roar');
    expect(chip.map((h) => h.tick)).toEqual([roar + 1]);
    expect(chip[0]!.damage).toBeGreaterThanOrEqual(4);
    expect(chip[0]!.damage).toBeLessThanOrEqual(7);
    // Your tile and the two foretelling rocks (E/W or N/S) leave rubble.
    expect(s().rubble.has('2072,6366')).toBe(true);
    expect(s().rubble.size).toBe(3);
  });

  it('a 1-tick row drops its field and chip a tick before the roar, with the field synth (N t105 / t106, t121 / t122)', () => {
    const { engine, s } = start(NORMAL);
    const field: number[] = [];
    const rs = runTo(engine, 100, {}, () => {
      if (engine.snapshot().sounds.some((so) => !so.tile && so.soundId === SOUND.field.id)) field.push(engine.world.tick);
    });
    const roars = ticksOf(s(), 'roar');
    expect(roars).toEqual([46, 67, 88, 106, 122].map((t) => t - 24).filter((t) => t <= 100));
    // 3- and 2-tick rows: the field on the roar's tick; the 1-tick row: one tick before.
    expect(field).toEqual([22, 43, 64, 81, 97]);
    expect(hits(rs, 'The Leviathan roar').map((h) => h.tick)).toEqual([23, 44, 65, 82, 98]);
  });

  it('break rocks land 6 / 7 / 8 ticks after the field for delay 20 / 50 / 80, stay rocks on the 7th (N)', () => {
    const { engine, s } = start(NORMAL);
    runTo(engine, 22);
    const snap = engine.snapshot();
    const delays = new Set(snap.mapAnims.filter((m) => m.spotAnimId === 2475 || m.spotAnimId === 2476).map((m) => m.startCycle - snap.cycleBase));
    for (const d of delays) expect([20, 50, 80]).toContain(d);
    expect(new Set(s().falls.map((f) => f.land - 22))).toEqual(new Set([6, 7, 8]));
    expect(s().falls.find((f) => f.stays.length)!.land).toBe(22 + 7);
    expect(landAfter(20)).toBe(6);
    expect(landAfter(80)).toBe(8);
  });

  it('each orb launch sends its style synth (N 7030 magic, 7041 ranged, 7040 melee)', () => {
    const { engine, s } = start(NORMAL);
    let checked = 0;
    runTo(engine, 60, {}, () => {
      const orb = s().log.find((x) => x.what === 'orb' && x.tick === engine.world.tick);
      if (!orb) return;
      expect(engine.snapshot().sounds.some((so) => !so.tile && so.soundId === ORB_SOUND[orb.style!].launch)).toBe(true);
      checked++;
    });
    expect(checked).toBeGreaterThan(10);
  });

  it('next to the pool it bites now and then, not on every slot (N 1 bite in 12 slots in reach)', () => {
    const { engine, s, ctx } = start(NORMAL, 5);
    const spot = { x: 2084, y: 6367, plane: 0 };
    ctx().placePlayer(spot);
    runTo(engine, 400, {}, () => ctx().placePlayer(spot));
    const bites = ticksOf(s(), 'bite').length;
    const orbs = ticksOf(s(), 'orb').length;
    expect(bites).toBeGreaterThan(0);
    expect(orbs).toBeGreaterThan(bites * 3);
  });

  it('awakened stay rocks fall in a + of five on you (A t17963)', () => {
    const { engine, s } = start(AWAKENED);
    engine.world.player; // stand at the start tile
    runTo(engine, 20);
    const fall = s().falls[0]!;
    const p = { x: 2072, y: 6366 };
    const plus = fall.stays.filter((q) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) <= 1);
    // (2071,6366) is off the floor; the rest of the + is on it.
    expect(plus.map((q) => `${q.x},${q.y}`).sort()).toEqual(['2072,6365', '2072,6366', '2072,6367', '2073,6366']);
  });
});

describe('Leviathan stun and weak spot (N, A2)', () => {
  it('a shadow spell stuns 2 ticks after the cast; awakened resumes the volley 9 ticks on (A2 t8242 -> t8251)', () => {
    const { engine, s, inst, ctx } = start(AWAKENED);
    runTo(engine, 9);
    const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
    inst().onPlayerAttack!(boss, ctx(), 4648);
    runTo(engine, 11);
    expect(ticksOf(s(), 'stun')).toEqual([11]);
    const before = ticksOf(s(), 'orb').length;
    runTo(engine, 20);
    expect(ticksOf(s(), 'orb').filter((t) => t > 11)).toEqual([20]);
    // 8 orbs in the 2-tick volley in all, before and after the stun (A2: 3 + 5).
    runTo(engine, 40);
    expect(ticksOf(s(), 'orb').filter((t) => t <= 30).length).toBe(8);
    expect(before).toBe(4);
  });

  it('a non-shadow spell does not stun', () => {
    const { engine, s, inst, ctx } = start(NORMAL);
    runTo(engine, 9);
    inst().onPlayerAttack!(engine.world.npcs[0]!, ctx(), 4651);
    runTo(engine, 15);
    expect(ticksOf(s(), 'stun')).toEqual([]);
  });

  function stunAndHitBehind(options: EncounterOptions, first: 'lightning' | 'smoke') {
    const r = start(options);
    const { engine, s, inst, ctx } = r;
    s().nextSpecial = first;
    runTo(engine, 9);
    const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
    inst().onPlayerAttack!(boss, ctx(), 4648);
    runTo(engine, 11);
    // From (2072,6366) to the north side: the boss's back.
    ctx().placePlayer({ x: 2081, y: 6380, plane: 0 });
    ctx().damageNpc(boss, 30, { kind: 'player', pid: 0 });
    return { ...r, w: engine.world.tick };
  }

  it('lightning: beam from +7 for 35 ticks, then the 2-tick volley at +48 (N t143-191)', () => {
    const { engine, s, w } = stunAndHitBehind(NORMAL, 'lightning');
    expect(s().special).toBe('lightning');
    runTo(engine, w + 49);
    const orbs = ticksOf(s(), 'orb').filter((t) => t > w);
    expect(orbs[0]).toBe(w + 48);
    expect(s().volley).toBe(1);
  });

  it('smoke: ten throws from +4, blast at +16, next orb at +24 (N t414-438)', () => {
    const { engine, s, w } = stunAndHitBehind(NORMAL, 'smoke');
    expect(s().special).toBe('smoke');
    runTo(engine, w + 26);
    expect(ticksOf(s(), 'blast')).toEqual([w + 16]);
    expect(ticksOf(s(), 'orb').filter((t) => t > w)[0]).toBe(w + 24);
    // The ten thrown rocks became rubble on the tiles you stood on.
    expect(s().rubble.has('2081,6380')).toBe(true);
  });

  it('the stun caps a hit from the front at 10 (W)', () => {
    const { engine, inst, ctx } = start(NORMAL);
    runTo(engine, 9);
    const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
    inst().onPlayerAttack!(boss, ctx(), 4648);
    runTo(engine, 11);
    const c = inst().controller(boss)!;
    expect(c.modifyIncoming!(boss, { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 40 }, ctx())).toBe(10);
    ctx().placePlayer({ x: 2081, y: 6380, plane: 0 });
    expect(c.modifyIncoming!(boss, { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 40 }, ctx())).toBe(40);
  });
});

describe('Leviathan lightning beam (N t150-184, t1701-1735)', () => {
  it('20 directions 18 degrees apart; it starts 2 behind the tile you stood on at +5', () => {
    expect([...Array(BEAM_DIRS).keys()].map(beamAngle).slice(0, 3)).toEqual([9, 27, 45]);
    // N t148 (2079,6380) -> first beam at -45; t1699 (2077,6378) -> -63.
    expect(beamAngle(dirOf({ x: 2079, y: 6380, plane: 0 }) - 2)).toBe(315);
    expect(beamAngle(dirOf({ x: 2077, y: 6378, plane: 0 }) - 2)).toBe(297);
  });

  it('the recorded beam tiles of t150 lie on direction 315', () => {
    const rec = [[2079, 6374], [2077, 6375], [2078, 6375], [2076, 6376], [2077, 6376], [2078, 6376], [2075, 6377], [2076, 6377], [2077, 6377],
      [2073, 6378], [2074, 6378], [2075, 6378], [2076, 6378], [2072, 6379], [2073, 6379], [2074, 6379], [2075, 6379], [2072, 6380], [2073, 6380],
      [2074, 6380], [2075, 6380], [2072, 6381], [2073, 6381], [2074, 6381], [2080, 6373]];
    const ours = new Set(beamTiles(dirOf({ x: 2079, y: 6380, plane: 0 }) - 2).map((q) => `${q.x},${q.y}`));
    for (const [x, y] of rec) expect(ours.has(`${x},${y}`), `${x},${y}`).toBe(true);
  });

  it('a beam on your tile hits and holds there one tick (N t162/163, t1709/1710)', () => {
    const { engine, s, inst, ctx } = start(NORMAL);
    s().nextSpecial = 'lightning';
    runTo(engine, 9);
    const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
    inst().onPlayerAttack!(boss, ctx(), 4648);
    runTo(engine, 11);
    ctx().placePlayer({ x: 2081, y: 6380, plane: 0 });
    ctx().damageNpc(boss, 30, { kind: 'player', pid: 0 });
    const w = engine.world.tick;
    const dirs: number[] = [];
    // Stand still north of it: the beam comes round clockwise and holds on you.
    const rs = runTo(engine, w + 41, {}, () => {
      if (engine.world.tick >= w + 7) dirs.push(s().beamDir);
    });
    const beam = hits(rs, 'The Leviathan lightning');
    expect(beam.length).toBeGreaterThan(0);
    expect(beam[0]!.damage).toBeGreaterThanOrEqual(18);
    const holds = gaps(dirs).filter((g) => g === 0).length;
    expect(holds).toBe(beam.length);
  });
});

describe('Leviathan smoke blast shadow', () => {
  it('rubble on the line from the centre hides you', () => {
    const line = lineTiles({ x: 2082, y: 6381, plane: 0 }).map((q) => `${q.x},${q.y}`);
    expect(line[0]).not.toBe(`${CENTRE.x},${CENTRE.y}`);
    expect(line).toContain('2082,6380');
    expect(line).not.toContain('2082,6381');
  });
});

describe('Leviathan enrage (N, A)', () => {
  it('normal: message 3 after the roar, the pathfinder at the NW corner walks east from +3, orbs every 2 from +5 (N t779-808)', () => {
    const { engine, s, inst, ctx } = start(NORMAL);
    runTo(engine, 5);
    inst().practice!('enrage', ctx());
    const e = engine.world.tick;
    runTo(engine, e + 12);
    expect(s().enrageMsg).toBe(e + 3);
    const pfLog = s().log.find((x) => x.what === 'pathfinder')!;
    expect(pfLog.tick).toBe(e + 3);
    expect(pfLog.tile).toEqual(PATHFINDER_CORNERS[0]);
    const pf = engine.world.npcs.find((n) => n.spawn.npcId === NPC.pathfinder)!;
    // From the message: still for 2 ticks, then a tile a tick east (N 782 -> 785).
    expect(pf.tile.x - PATHFINDER_CORNERS[0]!.x).toBe(e + 12 - (e + 3 + 3) + 1);
    const orbs = ticksOf(s(), 'orb').filter((t) => t > e);
    expect(orbs[0]).toBe(e + 5);
    expect(gaps(orbs)).toEqual(Array(orbs.length - 1).fill(2));
  });

  it('awakened: message 2 after the roar, orbs every tick (A t17984-18002)', () => {
    const { engine, s, inst, ctx } = start({ ...AWAKENED, tornado: false });
    runTo(engine, 5);
    inst().practice!('enrage', ctx());
    const e = engine.world.tick;
    runTo(engine, e + 12);
    expect(s().enrageMsg).toBe(e + 2);
    const orbs = ticksOf(s(), 'orb').filter((t) => t > e);
    expect(gaps(orbs)).toEqual(Array(orbs.length - 1).fill(1));
  });

  it('out of the aura the enrage orbs ignore your prayer', () => {
    const { engine, inst, ctx } = start(NORMAL, 3);
    runTo(engine, 5);
    inst().practice!('enrage', ctx());
    const rs = runTo(engine, 60);
    expect(hits(rs, 'The Leviathan').some((h) => h.damage > 0)).toBe(true);
  });
});

describe('Leviathan tornado (A t17963-18003)', () => {
  it('spawns at 50% on the north rim, steps a tile a tick to you, hits and rests 7', () => {
    const { engine, s, inst, ctx } = start(AWAKENED);
    runTo(engine, 5);
    inst().practice!('tornado', ctx());
    const t0 = engine.world.tick;
    expect(s().tornado).not.toBeNull();
    const rs = runTo(engine, t0 + 40);
    const th = hits(rs, 'Tornado');
    expect(th.length).toBeGreaterThan(0);
    expect(th[0]!.damage).toBeGreaterThanOrEqual(35);
    if (th.length > 1) expect(th[1]!.tick - th[0]!.tick).toBeGreaterThanOrEqual(7);
  });
});

describe('Leviathan rubble', () => {
  it('rubble is a solid shape-10 loc', () => {
    expect(RUBBLE).toEqual({ id: 47590, shape: 10 });
  });
});
