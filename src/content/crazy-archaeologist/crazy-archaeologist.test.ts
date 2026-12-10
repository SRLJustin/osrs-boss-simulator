// The Crazy archaeologist on the real engine over the ruins' full blocks (regions 11833 / 11834 collision dump, walls
// left out): each timing of data.ts pinned, the recorded throws and death of replays/community/slayer/
// OSRS-SpiritualMage-1463-rev224 replayed, a kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, NpcController, Tile, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOOK, BOSS_START, DEATH, DESPAWN, EXPLOSION, EXPLOSION_HIT, MAX_HIT, NPC, PLAYER_START, SEQ, SHOUTS, SOUND, SPECIAL, SPECIAL_CHANCE,
  SPECIAL_COOLDOWN, SPOT, bookEnd, bookTicks,
} from './data';
import { createFight, LABEL, type CrazyInstance } from './fight';
import { crazyArchaeologistEncounter, PRESETS } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Full blocks of the ruins, x 2960.. (top row y 3714). */
const MASK = [
  '.#.......................................', // 3714
  '.............#...........................', // 3713
  '.........................................', // 3712
  '............................#............', // 3711
  '...#.........#....#.....#................', // 3710
  '..........#....#.................#.......', // 3709
  '.................#.#..#...##.#.#.....#...', // 3708
  '#.......................#.##.............', // 3707
  '.......#.................................', // 3706
  '.................#........#...#..........', // 3705
  '.........................................', // 3704
  '....................#...............#....', // 3703
  '...........................#.............', // 3702
  '...##...........#....#...................', // 3701
  '...##..#.................................', // 3700
  '...##..#.............................#..#', // 3699
  '.......#.................................', // 3698
  '............................###..........', // 3697
  '......................................#..', // 3696
  '...........................#.............', // 3695
  '.#.....................................#.', // 3694
  '......................................#..', // 3693
  '.........................................', // 3692
];

interface Emits { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number> }

function wrapCtx(c: EncounterContext, e: Emits): EncounterContext {
  return new Proxy(c, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv);
      if (typeof v !== 'function') return v;
      return (...args: unknown[]) => {
        const a0 = args[0] as Record<string, unknown>;
        if (prop === 'spawnNpc') e.npcs.add(a0.npcId as number);
        if (prop === 'playSeq') e.seqs.add(args[1] as number);
        if (prop === 'spotAnim' || prop === 'mapAnim') e.spots.add(args[1] as number);
        if (prop === 'projectile' || prop === 'projectileToTile') e.spots.add(a0.spotAnimId as number);
        if (prop === 'sound') e.sounds.add(args[0] as number);
        if (prop === 'soundAt') e.sounds.add(args[1] as number);
        return (v as (...x: unknown[]) => unknown).apply(target, args);
      };
    },
  });
}

function start(options: EncounterOptions = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: CrazyInstance;
  let ctx!: EncounterContext;
  const e: Emits = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set() };
  const enc: Encounter = {
    ...crazyArchaeologistEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(wrapCtx(c, e));
      const wrapped: CrazyInstance = Object.create(inst);
      return Object.assign(wrapped, {
        onTickStart: (cc: EncounterContext) => inst.onTickStart!(wrapCtx(cc, e)),
        controller: (n: Parameters<CrazyInstance['controller']>[0]) => {
          const k = inst.controller(n);
          return k && ({
            tick: (nn, cc) => k.tick(nn, wrapCtx(cc, e)),
            onHit: k.onHit && ((nn, d, b, cc, src) => k.onHit!(nn, d, b, wrapCtx(cc, e), src)),
            onDeath: k.onDeath && ((nn, cc) => k.onDeath!(nn, wrapCtx(cc, e))),
          } satisfies NpcController);
        },
      });
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: collisionFromMask(MASK, 2960, 3692), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state, e };
}
type Run = ReturnType<typeof start>;

const heal = (r: Run) => ((r.engine.world.player.skills.hitpoints as { current: number }).current = 99);
function runN(r: Run, n: number, each?: () => InputPacket[], keepAlive = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (keepAlive) heal(r);
    out.push(r.engine.runTick(each?.() ?? []));
  }
  return out;
}
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label).map((e) => ({ ...e, at: x.tick })));
const PRAY_MISSILES = loadout({ quickPrayers: ['protect_from_missiles'] });
const NO_SPECIAL = { rainOfKnowledge: false };

describe('Crazy archaeologist: spawn', () => {
  it('stands on his spawn tile, 1x1 with 225 hp; the player is 9 tiles east', () => {
    const r = start();
    const boss = r.inst().boss!;
    expect(boss.tile).toEqual(BOSS_START);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.standSeq]).toEqual([1, 225, NPC.boss, SEQ.stand]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
  });
});

describe('Crazy archaeologist: attacks', () => {
  it('throws on tick 1, then every 3 ticks', () => {
    const r = start(NO_SPECIAL);
    runN(r, 60);
    const ticks = r.s().log.map(([t]) => t);
    expect(ticks[0]).toBe(1);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
  });

  it('the book flies 41 -> 46 + 5 per tile (71 at 5 tiles, as recorded) and hits 1 + floor((3 + d) / 6) ticks later', () => {
    expect([1, 2, 4, 5, 9, 10].map(bookEnd)).toEqual([51, 56, 66, 71, 91, 96]);
    expect([1, 2, 4, 5, 9, 10].map(bookTicks)).toEqual([1, 1, 2, 2, 3, 3]);
    expect([BOOK.start, BOOK.slope, BOOK.progress]).toEqual([41, 15, 11]);
    const r = start(NO_SPECIAL);
    const rs = runN(r, 30);
    const hits = hitsBy(rs, LABEL.ranged);
    const throws = r.s().log.filter(([, k]) => k === 'ranged').map(([t]) => t);
    expect(hits.map((h) => h.at)).toEqual(throws.map((t) => t + bookTicks(9)).filter((t) => t <= 30));
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.ranged);
  });

  it('shouts one of his lines on every throw', () => {
    const r = start(NO_SPECIAL);
    const said: string[] = [];
    const c = r.ctx();
    const orig = c.say.bind(c);
    (c as { say: typeof c.say }).say = (n, text) => (said.push(text), orig(n, text));
    runN(r, 31);
    expect(said.length).toBe(r.s().log.length);
    for (const s of said) expect(SHOUTS as readonly string[]).toContain(s);
  });

  it('Protect from Missiles blocks every throw', () => {
    const r = start({ ...NO_SPECIAL, quickPrayersOn: true }, 3, PRAY_MISSILES);
    const rs = runN(r, 90);
    const hits = hitsBy(rs, LABEL.ranged);
    expect(hits.length).toBeGreaterThan(20);
    expect(hits.every((h) => h.damage === 0)).toBe(true);
  });

  it('next to him (diagonals too) every attack that is not the special is a punch (crush, up to 14, on the attack tick)', () => {
    for (const at of [T(BOSS_START.x + 1, BOSS_START.y), T(BOSS_START.x + 1, BOSS_START.y + 1)]) {
      const r = start(NO_SPECIAL);
      r.ctx().placePlayer(at);
      const rs = runN(r, 60);
      const log = r.s().log;
      expect(log.length).toBeGreaterThan(15);
      expect(log.every(([, k]) => k === 'melee')).toBe(true);
      const hits = hitsBy(rs, LABEL.melee);
      expect(hits.map((h) => h.at)).toEqual(log.map(([t]) => t));
      expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.melee);
    }
    // With the special on he still casts it in melee range.
    const r = start({}, 4);
    r.ctx().placePlayer(T(BOSS_START.x + 1, BOSS_START.y));
    runN(r, 300);
    const kinds = new Set(r.s().log.map(([, k]) => k));
    expect([...kinds].sort()).toEqual(['melee', 'special']);
  });
});

describe('Crazy archaeologist: Rain of knowledge!', () => {
  it('three books, one on your tile and two within 4 tiles, exploding 4 ticks on; the centre splits into two more 4 ticks later', () => {
    for (const seed of [2, 3, 4, 5, 6, 7]) {
      const r = start(NO_SPECIAL, seed);
      r.inst().practice!('special', r.ctx());
      runN(r, 1);
      expect(r.s().log).toEqual([[1, 'special']]);
      const at = 1;
      const centre = { ...r.engine.world.player.tile };
      const first = r.inst().pendingBooks.filter((b) => b.lands === at + SPECIAL.lands);
      expect(first.length).toBe(3);
      expect(first.filter((b) => b.centre).map((b) => [b.tile.x, b.tile.y])).toEqual([[centre.x, centre.y]]);
      const key = (q: Tile) => `${q.x},${q.y}`;
      expect(new Set(first.map((b) => key(b.tile))).size).toBe(3);
      for (const b of first) expect(Math.max(Math.abs(b.tile.x - centre.x), Math.abs(b.tile.y - centre.y))).toBeLessThanOrEqual(4);
      runN(r, SPECIAL.lands);
      const burst = r.inst().pendingBooks.filter((b) => b.lands === at + SPECIAL.lands + SPECIAL.burstLands);
      expect(burst.length).toBe(2);
      for (const b of burst) expect(b.tile.x === centre.x && b.tile.y === centre.y).toBe(false);
      runN(r, SPECIAL.burstLands);
      expect(r.inst().pendingBooks.length).toBe(0);
    }
  });

  it('books land at 120 / 122 / 124 whatever the distance and explode as 157 at height 75, delay 2', () => {
    expect(SPECIAL.first.map((f) => [f.start, f.end])).toEqual([[41, 120], [43, 122], [45, 124]]);
    expect(EXPLOSION).toEqual({ height: 75, delay: 2 });
    expect([SPECIAL.lands, SPECIAL.burstLands]).toEqual([4, 4]);
  });

  it('standing still takes hits of up to 24 through Protect from Missiles; running 6 tiles off takes nothing', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = start({ quickPrayersOn: true }, seed, PRAY_MISSILES);
      r.inst().practice!('special', r.ctx());
      const rs = runN(r, 12);
      const book = hitsBy(rs, LABEL.book);
      // The centre book's 3x3 always holds you; one hit per book in reach.
      const first = hitsBy(rs, LABEL.book).filter((h) => h.at === 1 + SPECIAL.lands).length;
      expect(first).toBeGreaterThanOrEqual(1);
      expect(first).toBeLessThanOrEqual(3);
      for (const h of book) expect(h.damage).toBeLessThanOrEqual(EXPLOSION_HIT);
    }
    const run = start({ quickPrayersOn: true }, 1, PRAY_MISSILES);
    run.inst().practice!('special', run.ctx());
    runN(run, 1);
    let sent = false;
    const rs = runN(run, 12, () => (sent ? [] : ((sent = true), [pk.walk(PLAYER_START.x, PLAYER_START.y + 6)])));
    expect(run.engine.world.player.tile.y).toBe(PLAYER_START.y + 6);
    expect(hitsBy(rs, LABEL.book)).toEqual([]);
  });

  it('never twice within 25 ticks; past that 1 in 3 of his attacks', () => {
    const r = start({}, 4);
    runN(r, 1500);
    const log = r.s().log;
    const specials = log.filter(([, k]) => k === 'special').map(([t]) => t);
    expect(specials.length).toBeGreaterThan(20);
    for (let i = 1; i < specials.length; i++) expect(specials[i]! - specials[i - 1]!).toBeGreaterThanOrEqual(SPECIAL_COOLDOWN);
    // Attacks on or after the cooldown that could be a special: about a third are.
    let open = 0, taken = 0, ready = 0;
    for (const [t, k] of log) {
      if (t < ready) continue;
      open++;
      if (k === 'special') (taken++, (ready = t + SPECIAL_COOLDOWN));
    }
    expect(Math.abs(taken / open - SPECIAL_CHANCE)).toBeLessThan(0.1);
  });
});

describe('Crazy archaeologist: the recording', () => {
  it('two throws 3 ticks apart at a player 5 tiles off fly 41 -> 71 with the throw and impact sounds (t1783, t1786)', () => {
    const r = start(NO_SPECIAL);
    const projectiles: { start: number; end: number; at: number }[] = [];
    const sounds: [number, number, number | undefined][] = [];
    const c = r.ctx();
    const pj = c.projectile.bind(c), sa = c.soundAt.bind(c);
    (c as { projectile: typeof c.projectile }).projectile = (p) => (projectiles.push({ start: p.startCycle, end: p.endCycle, at: c.now }), pj(p));
    (c as { soundAt: typeof c.soundAt }).soundAt = (tile, id, range, delay) => (sounds.push([id, range, delay]), sa(tile, id, range, delay));
    // 5 tiles off as recorded (the recorded tile, (2978, 3707), is behind a full block of this test's mask).
    r.ctx().placePlayer(T(BOSS_START.x + 5, BOSS_START.y));
    runN(r, 4);
    expect(projectiles.map((p) => [p.at, p.start, p.end])).toEqual([[1, 41, 71], [4, 41, 71]]);
    expect(sounds.filter(([id]) => id === SOUND.throw).map(([, range]) => range)).toEqual([8, 8]);
  });

  it('says "Ow!" on his death tick, plays 836 two ticks later, is gone two after that and the run is won (t1764 .. t1768)', () => {
    const r = start();
    runN(r, 3);
    const boss = r.inst().boss!;
    const said: [number, string][] = [];
    const c = r.ctx();
    const orig = c.say.bind(c);
    (c as { say: typeof c.say }).say = (n, text) => (said.push([c.now, text]), orig(n, text));
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN + 2);
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    expect(said.filter(([, t]) => t === 'Ow!').map(([t]) => t)).toEqual([d]);
    const seqAt = rs.find((x) => x.tick === d + DEATH.seq)!;
    expect(seqAt).toBeDefined();
    expect(r.e.seqs.has(SEQ.death)).toBe(true);
    expect(rs.find((x) => x.tick === d + DESPAWN - 1)?.status ?? 'running').toBe('running');
    expect(rs.find((x) => x.tick === d + DESPAWN)!.status).toBe('won');
    expect(r.inst().boss).toBeNull();
    expect([DEATH.seq, DEATH.despawn]).toEqual([2, 4]);
  });

  it('every id the fight emits is in assets()', () => {
    const r = start({}, 5);
    let pt = 0;
    runN(r, 300, () => {
      if (pt === 150) r.ctx().placePlayer(T(BOSS_START.x, BOSS_START.y + 1));
      return pt++ % 3 === 0 ? [{ t: pt, frameId: 0, kind: 'opnpc', index: r.inst().state.boss?.index ?? 0, op: 2 }] : [];
    });
    const m = crazyArchaeologistEncounter.assets({});
    for (const id of r.e.seqs) expect(m.seqs).toContain(id);
    for (const id of r.e.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.e.sounds) expect(m.sounds).toContain(id);
    for (const id of r.e.npcs) expect(m.npcs).toContain(id);
    expect(r.e.spots.has(SPOT.explosion)).toBe(true);
    expect(r.e.seqs.has(SEQ.melee)).toBe(true);
  });
});

describe('Crazy archaeologist: whole fights', () => {
  for (const preset of PRESETS) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows: a set whose weapon or ammo has none gets the bowfa (no ammo).
      const items = createItemTables();
      const covered = [preset.equipment.weapon, preset.equipment.ammo].every((q) => !q || items.combat(q.id) !== undefined);
      const lo = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 25865, qty: 1 }, ammo: undefined } };
      const r = start({ quickPrayersOn: true }, 7, lo);
      const idx = r.inst().boss!.index;
      let pt = 0;
      // 240 Defence and +250 ranged / magic defence: the mid-level sets miss a lot, so allow a long fight.
      const rs: TickReport[] = [];
      while (rs.length < 3000 && rs.at(-1)?.status !== 'won') rs.push(...runN(r, 1, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: idx, op: 2 }]));
      expect(r.s().deathTick, `hp left ${r.inst().boss?.hp}`).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('Invincible off, no prayer, standing still: he kills the player', () => {
    const r = start({ invincible: false }, 9);
    const rs = runN(r, 1500, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});
