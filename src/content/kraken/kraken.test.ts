// The Kraken on the real engine over the boss room's walk mask (docs/bosses/kraken.md): each number of data.ts pinned,
// the wake order, a full kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import {
  CYCLES_PER_TICK, type CombatEvent, type Encounter, type EncounterContext, type HitSpec, type InputPacket, type Loadout, type NpcState, type TickReport,
  type WorldSnapshot as Snapshot,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BRIDGE_TOP, DESPAWN, EXPLOSIVE, EXPLOSIVE_RANGE, FIRST_ATTACK, FLIGHT, KRAKEN_SEQ, MAX_HIT, MSG, NPC, PLAYER_START, POOL_TILE, SIZE, SPOT, TENTACLE_SEQ,
  flightEnd, missTicks, SURFACE, rangedOnKraken, tentacleTile,
} from './data';
import { createFight, type KrakenInstance } from './fight';
import { krakenEncounter } from '.';

/** Walk mask of the room, current cache (a SIM_NET dump of buildCollision, region 9116 plane 0), y 10047 down to 10010, x from 2260. */
const MASK = [
  '#########################################',
  '#########################################',
  '#########################################',
  '###############...........###############',
  '##############.............##############',
  '.############...#.###.......#############',
  '..##########..#############..############',
  '...########..###############..###########',
  '..########..#################..##########',
  '.##########.#################..##########',
  '###########.#################..##########',
  '##########..#################..##########',
  '##########..#################..##########',
  '##########..#################..##########',
  '##########...###############...##########',
  '###########...#############...###########',
  '############.................############',
  '################.........################',
  '.################..###..#################',
  '..###############..###..#################',
  '..###############..###..#################',
  '....#############..###..#################',
  '.....############..###.##################',
  '#....############..###..#################',
  '###..############..###..#################',
  '###...############.....##################',
  '####...##################################',
  '#####....################################',
  '#####.....########################.######',
  '######....########################..#####',
  '#######....#######################..#####',
  '#..######..##...........##########...####',
  '##########.........###...####..###....###',
  '##########.........###.........###....###',
  '##########........#####...............###',
  '....#####.....#########..............####',
  '.##..####....############............####',
  '.##..####...##############...........####',
];
/** The pool's water blocks walking, not sight (the npcs attack across it). */
const room = () => collisionFromMask(MASK, 2260, 10010, false);

/** Sanguinesti staff (powered, range 7): a hand row in the unit item table. */
const SANG = loadout({ equipment: { weapon: { id: 22323, qty: 1 } } });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = SANG) {
  let inst!: KrakenInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...krakenEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;
/** Everything up before tick 1 (the practice action). */
function blown(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = SANG): Run {
  const r = start(options, seed, lo);
  r.inst().practice!('explosive', r.ctx());
  return r;
}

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
let pt = 0;
const op = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index, op: 2 });
/** Disturb / attack: the first still-dormant tentacle, then the big whirlpool / Kraken; a click only on a change of target. */
function wakeAndKill(r: Run) {
  let last = -1;
  return (): InputPacket[] => {
    const s = r.s();
    const dormant = s.tentacles.find((n) => !n.dead && !s.woke.has(n.index));
    const target = dormant ?? s.boss;
    if (target.index === last && r.engine.world.player.interaction?.npcIndex === target.index) return [];
    last = target.index;
    return [op(target.index)];
  };
}
const playerHits = (rs: readonly TickReport[]) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');

describe('Kraken: spawn (data.ts)', () => {
  it('the player on the bridge, the 5x5 big whirlpool and four 2x2 small ones on their tiles, all dormant', () => {
    const r = start();
    const s = r.s();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect([s.boss.spawn.npcId, s.boss.spawn.size, s.boss.tile, s.boss.maxHp]).toEqual([NPC.pool, SIZE.pool, POOL_TILE, 255]);
    expect(s.tentacles.map((n) => [n.spawn.npcId, n.spawn.size, n.maxHp])).toEqual(Array(4).fill([NPC.tentaclePool, 2, 120]));
    expect(s.tentacles.map((n) => n.tile)).toEqual([0, 1, 2, 3].map(tentacleTile));
    expect(tentacleTile(0)).toEqual({ x: 2275, y: 10038, plane: 0 });
    expect(tentacleTile(3)).toEqual({ x: 2284, y: 10034, plane: 0 });
    // The bridge's two walkways start either side of the tile (x 2278 and 2282 north of it).
    expect(r.engine.world.collision.canStep({ ...PLAYER_START, size: 1 }, -1, 0)).toBe(true);
    expect(r.engine.world.collision.canStep({ ...BRIDGE_TOP, size: 1 }, 1, 0)).toBe(true);
  });

  it('nothing attacks while every whirlpool is dormant', () => {
    expect(playerHits(runN(start(), 40))).toEqual([]);
  });
});

describe('Kraken: waking', () => {
  it('the big whirlpool gives "There was no response." while a small one is dormant, and stays down', () => {
    const r = start();
    const rs = runN(r, 20, () => [op(r.s().boss.index)]);
    expect(r.s().woke.size).toBe(0);
    expect(r.engine.world.player.interaction).toBeNull();
    expect(r.engine.snapshot().chat.some((l) => l.text === MSG.noResponse)).toBe(true);
    expect(playerHits(rs)).toEqual([]);
  });

  it('disturbing a small whirlpool raises a tentacle (5535, seq 3860) that first attacks 4 ticks later, then every 4', () => {
    const r = start();
    const t0 = r.s().tentacles[2]!;
    const snaps: Snapshot[] = [];
    const rs = runN(r, 60, () => [op(t0.index)], true, snaps);
    const woke = r.s().woke.get(t0.index)!;
    expect(woke).toBeGreaterThan(0);
    expect([t0.spawn.npcId, t0.spawn.name, t0.spawn.combatLevel]).toEqual([NPC.tentacle, 'Enormous Tentacle', 112]);
    expect(snaps[woke - 1]!.actors.find((a) => a.npcId === NPC.tentacle)?.actionSeq?.seqId).toBe(TENTACLE_SEQ.spawn);
    const at = r.s().attacks.filter((a) => a.index === t0.index).map((a) => a.tick);
    expect(at[0]).toBe(woke + FIRST_ATTACK.tentacle);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBe(ATTACK_SPEED);
    for (const h of playerHits(rs)) expect(h.damage).toBeLessThanOrEqual(MAX_HIT.tentacle);
    // The player's disturbing attack lands on the tentacle.
    expect(t0.hp).toBeLessThan(t0.maxHp);
  });

  it('once all four are up the big whirlpool wakes the Kraken (494, 4x4, boss, seq 7135), attacking every 4 up to 28', () => {
    const r = start();
    const snaps: Snapshot[] = [];
    const drive = wakeAndKill(r);
    const rs = runN(r, 400, drive, true, snaps);
    const s = r.s();
    const woke = s.woke.get(s.boss.index)!;
    expect(woke).toBeGreaterThan(Math.max(...s.tentacles.map((n) => s.woke.get(n.index)!)));
    expect([s.boss.spawn.npcId, s.boss.spawn.size, s.boss.spawn.boss, s.boss.tile]).toEqual([NPC.kraken, SIZE.kraken, true, POOL_TILE]);
    expect(snaps[woke - 1]!.actors.find((a) => a.npcId === NPC.kraken)?.actionSeq?.seqId).toBe(KRAKEN_SEQ.arise);
    const at = s.attacks.filter((a) => a.who === 'kraken').map((a) => a.tick);
    expect(at[0]).toBe(woke + FIRST_ATTACK.kraken);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBe(ATTACK_SPEED);
    const kr = rs.flatMap((x) => x.events).filter((e) => e.kind === 'hit' && e.target.kind === 'player' && e.label === 'Kraken magic');
    expect(kr.length).toBeGreaterThan(0);
    for (const h of kr) expect((h as { damage: number }).damage).toBeLessThanOrEqual(MAX_HIT.kraken);
  });

  it('Fishing explosive (practice): the Kraken and all four tentacles are up on tick 0', () => {
    const r = blown();
    const s = r.s();
    expect(s.woke.size).toBe(5);
    expect([s.boss.spawn.npcId, ...s.tentacles.map((n) => n.spawn.npcId)]).toEqual([NPC.kraken, ...Array(4).fill(NPC.tentacle)]);
    runN(r, FIRST_ATTACK.kraken + 1);
    expect(s.attacks.filter((a) => a.tick === FIRST_ATTACK.tentacle).map((a) => a.who)).toEqual(Array(4).fill('tentacle'));
    expect(s.attacks.filter((a) => a.tick === FIRST_ATTACK.kraken).map((a) => a.who)).toContain('kraken');
  });

  it('the fishing explosive item: carried by default, used on the big whirlpool it raises all five and is used up', () => {
    const r = start();
    const inv = () => r.engine.world.player.inventory;
    const slot = inv().findIndex((x) => x?.id === EXPLOSIVE);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(krakenEncounter.assets({}).objs).toContain(EXPLOSIVE);
    const use = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'useonnpc', slot, obj: EXPLOSIVE, index });
    // On a small whirlpool: nothing, the explosive kept.
    r.engine.runTick([use(r.s().tentacles[0]!.index)]);
    expect(r.s().woke.size).toBe(0);
    expect(r.engine.snapshot().chat.some((l) => l.text === MSG.nothing)).toBe(true);
    // From the south end of the bridge the big whirlpool is out of reach.
    r.engine.runTick([use(r.s().boss.index)]);
    expect(r.s().woke.size).toBe(0);
    expect(r.engine.snapshot().chat.some((l) => l.text === MSG.noReach)).toBe(true);
    // 11 tiles out: still too far; the recorded throw was from (2278, 10024), 10 tiles out.
    r.ctx().placePlayer({ x: 2278, y: 10023, plane: 0 });
    r.engine.runTick([use(r.s().boss.index)]);
    expect(r.s().blast).toBeUndefined();
    r.ctx().placePlayer({ x: 2278, y: 10024, plane: 0 });
    const now = r.engine.world.tick + 1;
    const snaps: Snapshot[] = [];
    runN(r, 1, () => [use(r.s().boss.index)], true, snaps);
    expect(EXPLOSIVE_RANGE).toBe(10);
    expect(inv().some((x) => x?.id === EXPLOSIVE)).toBe(false);
    expect(snaps[0]!.chat.some((l) => l.text === MSG.thrown)).toBe(true);
    expect(snaps[0]!.projectiles.some((p) => p.spotAnimId === SPOT.vial)).toBe(true);
    expect(r.s().woke.size).toBe(0);
    // Recorded: the tentacles 16 ticks after the throw, the Kraken 18.
    runN(r, SURFACE.kraken + 1);
    const s = r.s();
    expect(s.tentacles.map((n) => s.woke.get(n.index))).toEqual(Array(4).fill(now + SURFACE.tentacles));
    expect(s.woke.get(s.boss.index)).toBe(now + SURFACE.kraken);
    expect([SURFACE.tentacles, SURFACE.kraken]).toEqual([16, 18]);
  });

  it('Whirlpools start: no explosive is given', () => {
    const r = start({ start: 'Whirlpools' });
    expect(r.engine.world.player.inventory.some((x) => x?.id === EXPLOSIVE)).toBe(false);
  });

  it('dead tentacles do not block the big whirlpool (Unnecessary Optimisation)', () => {
    const r = start();
    r.engine.runTick([]);
    r.inst().practice!('killTentacles', r.ctx());
    runN(r, DESPAWN.tentacle + 2);
    expect(r.s().tentacles.every((n) => n.dead)).toBe(true);
    runN(r, 40, () => [op(r.s().boss.index)]);
    expect(r.s().woke.has(r.s().boss.index)).toBe(true);
  });
});

describe('Kraken: attacks', () => {
  it('flight 41 to 41 + 5 + 5 per tile (recorded 61 at 3, 66 at 4, 81 at 7); a miss shows on floor(end / 30)', () => {
    expect([flightEnd(3), flightEnd(4), flightEnd(7)]).toEqual([61, 66, 81]);
    expect([FLIGHT.startHeight, FLIGHT.endHeight, FLIGHT.slope, FLIGHT.progress]).toEqual([163, 146, 15, 11]);
    expect([missTicks(61), missTicks(66), missTicks(81), missTicks(20), missTicks(90)]).toEqual([2, 2, 2, 1, 3]);
    const r = blown();
    r.ctx().placePlayer(BRIDGE_TOP);
    const snaps: Snapshot[] = [];
    runN(r, 30, undefined, true, snaps);
    for (const a of r.s().attacks) {
      expect(a.land).toBe(a.tick + missTicks(a.end));
      const snap = snaps[a.tick - 1]!;
      const ends = snap.projectiles.filter((p) => p.startCycle >= snap.tick * CYCLES_PER_TICK + FLIGHT.start - 1).map((p) => p.endCycle - snap.tick * CYCLES_PER_TICK);
      expect(ends).toContain(a.end);
    }
    const spots = new Set(snaps.flatMap((x) => x.projectiles.map((p) => p.spotAnimId)));
    expect([...spots].sort()).toEqual([SPOT.kraken, SPOT.tentacle].sort());
  });

  it('typeless: Protect from Magic does not stop the hits', () => {
    const r = blown();
    r.ctx().placePlayer(BRIDGE_TOP);
    (r.engine.world.player.prayers as Set<string>).add('protect_from_magic');
    const hits = playerHits(runN(r, 200));
    expect(r.engine.world.player.prayers.has('protect_from_magic')).toBe(true);
    expect(hits.some((h) => h.label === 'Enormous Tentacle magic' && h.damage > 0)).toBe(true);
    expect(hits.some((h) => h.label === 'Kraken magic' && h.damage > MAX_HIT.tentacle)).toBe(true);
  });

  it('magical ranged: the npc Ranged roll against the player magic defence, no prayer, Protect from Missiles neither', () => {
    const r = blown();
    const specs: HitSpec[] = [];
    const ctx = r.ctx() as { queueHit: EncounterContext['queueHit'] };
    const q = ctx.queueHit.bind(ctx);
    ctx.queueHit = (spec) => (specs.push(spec), q(spec));
    r.ctx().placePlayer(BRIDGE_TOP);
    (r.engine.world.player.prayers as Set<string>).add('protect_from_missiles');
    const hits = playerHits(runN(r, 200));
    const rolls = specs.filter((s) => s.accuracy === 'roll');
    expect(rolls.length).toBe(r.s().attacks.length);
    for (const s of rolls) expect([s.style, s.defenceStyle, s.blockedByPrayer, s.accuracyStyles]).toEqual(['ranged', 'magic', false, undefined]);
    expect(hits.some((h) => h.damage > 0)).toBe(true);
  });

  it('an accurate roll splats on the attack tick, a miss shows its 0 on the miss tick with the splash (recorded)', () => {
    const r = blown();
    const rolls: { tick: number; land: number; hit: boolean }[] = [];
    const ctx = r.ctx() as { queueHit: EncounterContext['queueHit'] };
    const q = ctx.queueHit.bind(ctx);
    ctx.queueHit = (spec) => {
      if (spec.accuracy !== 'roll') return q(spec);
      const a = r.s().attacks.length;
      q({ ...spec, onRoll: (x) => { const log = r.s().attacks[a]!; rolls.push({ tick: log.tick, land: log.land, hit: x.accuracy === 'hit' }); spec.onRoll?.(x); } });
    };
    r.ctx().placePlayer(BRIDGE_TOP);
    const snaps: Snapshot[] = [];
    runN(r, 120, undefined, true, snaps);
    expect(rolls.some((x) => x.hit) && rolls.some((x) => !x.hit)).toBe(true);
    for (const snap of snaps) {
      const splats = snap.hitsplats.filter((h) => h.target === snap.localPlayer && h.startCycle === snap.tick * CYCLES_PER_TICK);
      const want = rolls.filter((x) => (x.hit ? x.tick : x.land) === snap.tick).length;
      expect(splats.length, `tick ${snap.tick}`).toBe(want);
      if (rolls.some((x) => !x.hit && x.tick === snap.tick)) {
        expect(snap.actors.find((a) => a.kind === 'player')!.spotAnims.some((s) => s.spotAnimId === SPOT.splash)).toBe(true);
      }
    }
  });

  it('ranged on the Kraken: 0 stays 0, else / 7 with a floor of 1; melee does nothing', () => {
    expect([0, 1, 6, 7, 13, 14, 70].map(rangedOnKraken)).toEqual([0, 1, 1, 1, 1, 2, 10]);
    const r = blown();
    const c = r.inst().controller(r.s().boss)!;
    const src = { kind: 'player', pid: 0 } as const;
    expect(c.modifyIncoming!(r.s().boss, { source: src, style: 'ranged', damage: 30 }, r.ctx())).toBe(4);
    expect(c.modifyIncoming!(r.s().boss, { source: src, style: 'magic', damage: 30 }, r.ctx())).toBe(30);
    expect(c.modifyIncoming!(r.s().boss, { source: src, style: 'melee', damage: 30 }, r.ctx())).toBe(0);
    const t = r.inst().controller(r.s().tentacles[0]!)!;
    expect(t.modifyIncoming!(r.s().tentacles[0]!, { source: src, style: 'ranged', damage: 30 }, r.ctx())).toBe(30);
  });
});

describe('Kraken: death', () => {
  it('plays 3993, is removed 3 ticks later and the run is won with tentacles alive', () => {
    const r = blown();
    runN(r, 2);
    const boss = r.s().boss;
    const snaps: Snapshot[] = [];
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN.kraken + 2, undefined, true, snaps);
    const died = r.s().deaths.get(boss.index)!;
    expect(died).toBeGreaterThan(0);
    expect(rs.find((x) => x.tick < died + DESPAWN.kraken)?.status).toBe('running');
    expect(rs.find((x) => x.tick === died + DESPAWN.kraken)!.status).toBe('won');
    expect(r.s().tentacles.some((n) => !n.dead)).toBe(true);
  });

  it('with Invincible off and no food the player dies and the run is lost', () => {
    const r = blown({ invincible: false }, 3, loadout());
    const rs = runN(r, 3000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Kraken: a full kill with each preset', () => {
  for (const preset of krakenEncounter.info.presets) {
    it(`${preset.name}: the player wakes the four tentacles, then the Kraken, and kills it`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; the cache rows of the other weapons are checked with SIM_NET (items.test.ts).
      const covered = createItemTables().combat(preset.equipment.weapon!.id) !== undefined;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 22323, qty: 1 } } });
      const rs = runN(r, 1500, wakeAndKill(r));
      expect(r.s().woke.size).toBe(5);
      expect(r.s().deaths.has(r.s().boss.index)).toBe(true);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Kraken: asset manifest', () => {
  it('holds every npc, seq and spotanim the fight emits', () => {
    const m = krakenEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>();
    const r = start({}, 5);
    const drive = wakeAndKill(r);
    for (let i = 0; i < 1500; i++) {
      r.heal();
      const rep = r.engine.runTick(drive());
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind === 'npc' && a.actionSeq) seqs.add(a.actionSeq.seqId);
        // The fight puts gfx only on the player; the ones on npcs are the player's weapon's (the engine's).
        for (const s of a.spotAnims) if (a.kind === 'player' && Object.values(SPOT).some((id) => id === s.spotAnimId)) spots.add(s.spotAnimId);
      }
      for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
      if (rep.status !== 'running') break;
    }
    for (const n of [r.s().boss, ...r.s().tentacles]) {
      expect(m.npcs).toContain(n.spawn.npcId);
      seqs.add(n.spawn.standSeq);
    }
    for (const id of [KRAKEN_SEQ.arise, KRAKEN_SEQ.cast, KRAKEN_SEQ.death, TENTACLE_SEQ.spawn, TENTACLE_SEQ.attack]) expect(seqs.has(id), `seq ${id} emitted`).toBe(true);
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of [NPC.pool, NPC.tentaclePool]) expect(m.npcs).toContain(id);
    expect(m.npcs).toContain(krakenEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(krakenEncounter.regions({}));
  });
});

/**
 * The recorded kill (replays/community/agility/Other/OSRS-Agility-Other-20260420T1207-rev237-Leagues, ticks
 * 11208..11304): the explosive used from (2278, 10024) on 11208, the recorder on (2280, 10031) from 11214, the
 * tentacle at (2284, 10034) killed on 11252, the other three on 11258, the Kraken on 11300. Sim tick = recorded - 11208.
 */
describe('Kraken: the recorded kill, tick by tick', () => {
  const REC = 11208;
  const step = (from: number, to: number) => Array.from({ length: Math.floor((to - from) / 4) + 1 }, (_, i) => from + 4 * i);
  it('surfacing, every attack tick, projectile ends, deaths and despawns match', () => {
    const r = start();
    r.ctx().placePlayer({ x: 2278, y: 10024, plane: 0 });
    const s = r.s();
    const kills = new Map<number, NpcState[]>([[11252, [s.tentacles[3]!]], [11258, s.tentacles.slice(0, 3)], [11300, [s.boss]]]);
    const inst = r.inst() as { onTickStart?: (c: EncounterContext) => void };
    const base = inst.onTickStart!.bind(inst);
    inst.onTickStart = (c) => {
      base(c);
      if (c.now + REC >= 11211) c.placePlayer({ x: 2280, y: 10031, plane: 0 });
      for (const n of kills.get(c.now + REC) ?? []) c.damageNpc(n, n.hp, { kind: 'player', pid: 0 });
    };
    const slot = r.engine.world.player.inventory.findIndex((x) => x?.id === EXPLOSIVE);
    const gone = new Map<number, number>();
    const rs = runN(r, 11304 - REC, (t) => {
      // Called before tick t: an npc missing now went on tick t - 1.
      for (const n of [s.boss, ...s.tentacles]) if (!gone.has(n.index) && !r.engine.world.npcs.some((m) => m.index === n.index)) gone.set(n.index, t - 1 + REC);
      return t === 1 ? [{ t: pt++, frameId: 0, kind: 'useonnpc', slot, obj: EXPLOSIVE, index: s.boss.index }] : [];
    });
    if (!r.engine.world.npcs.some((m) => m.index === s.boss.index)) gone.set(s.boss.index, rs.at(-1)!.tick + REC);
    expect(rs.at(-1)!.status).toBe('won');
    const rec = (n: NpcState) => s.attacks.filter((a) => a.index === n.index).map((a) => a.tick + REC);
    expect(s.tentacles.map((n) => s.woke.get(n.index)! + REC)).toEqual(Array(4).fill(11225));
    expect(s.woke.get(s.boss.index)! + REC).toBe(11227);
    expect(rec(s.tentacles[3]!)).toEqual(step(11226, 11250));
    for (const n of s.tentacles.slice(0, 3)) expect(rec(n)).toEqual(step(11226, 11254));
    expect(rec(s.boss)).toEqual(step(11230, 11298));
    const ends = (n: NpcState) => new Set(s.attacks.filter((a) => a.index === n.index).map((a) => a.end));
    expect([s.boss, ...s.tentacles].map((n) => [...ends(n)])).toEqual([[61], [81], [81], [66], [66]]);
    expect([gone.get(s.tentacles[3]!.index), gone.get(s.tentacles[0]!.index), gone.get(s.boss.index)]).toEqual([11254, 11260, 11304]);
  });
});
