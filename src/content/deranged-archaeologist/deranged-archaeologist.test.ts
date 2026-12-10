// The Deranged archaeologist on the real engine over his lair's floor (regions 14649 / 14650 collision dump): each
// recorded timing of data.ts pinned, a kill with each preset and a death with Invincible off. "R t<tick>" cites
// replays/bosses/OSRS-DerangedArcheo.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, NpcController, Tile, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOSS_START, DESPAWN, EXPLOSION_HIT, MAX_HIT, NPC, PLAYER_START, SEQ, SHOUTS, SPECIAL, SPECIAL_COOLDOWN, SPOT, bookEnd, bookTicks,
} from './data';
import { createFight, LABEL, type ArchaeologistInstance } from './fight';
import { derangedArchaeologistEncounter, PRESETS } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Floor of the lair, x 3665.. (top row y 3715): the map's full blocks and tar as '#', the trunk and edges round it. */
const MASK = [
  '########################################', // 3716
  '###########..####..##.#######...........', // 3715
  '#################..#########............', // 3714
  '######..#########..########.............', // 3713
  '.###....####....##.#######..............', // 3712
  '........####....##.#######..............', // 3711
  '........####........########............', // 3710
  '........###.........######.##...........', // 3709
  '.......####.............##..###.........', // 3708
  '......######............########........', // 3707
  '......#.####..............####.#........', // 3706
  '......#.####..............####.##.......', // 3705
  '......######..............####.#........', // 3704
  '.......#..####...........####.##........', // 3703
  '.......##.####.....############.........', // 3702
  '........####..###..##.######.##.........', // 3701
  '..........###.#####.....####.##.........', // 3700
  '########################################', // 3699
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
  let inst!: ArchaeologistInstance;
  let ctx!: EncounterContext;
  const e: Emits = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set() };
  const enc: Encounter = {
    ...derangedArchaeologistEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(wrapCtx(c, e));
      const wrapped: ArchaeologistInstance = Object.create(inst);
      return Object.assign(wrapped, {
        onTickStart: (cc: EncounterContext) => inst.onTickStart!(wrapCtx(cc, e)),
        controller: (n: Parameters<ArchaeologistInstance['controller']>[0]) => {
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
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: collisionFromMask(MASK, 3665, 3699), items: createItemTables(), assets: NO_ASSETS, seed });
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

describe('Deranged archaeologist: spawn', () => {
  it('stands on his respawn tile, 1x1 with 200 hp; the player is inside the trunk', () => {
    const r = start();
    const boss = r.inst().boss!;
    expect(boss.tile).toEqual(BOSS_START);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.standSeq]).toEqual([1, 200, NPC.boss, SEQ.stand]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
  });
});

describe('Deranged archaeologist: attacks (R)', () => {
  it('throws on tick 1, then every 3 ticks', () => {
    const r = start({ learnToRead: false });
    runN(r, 60);
    const ticks = r.s().log.map(([t]) => t);
    expect(ticks[0]).toBe(1);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
  });

  it('the book flies 46 + 5 per tile and hits 1 + floor((3 + d) / 6) ticks later (R t296, t18, t12)', () => {
    expect([2, 3, 4, 6].map(bookEnd)).toEqual([56, 61, 66, 76]);
    expect([2, 3, 4, 6].map(bookTicks)).toEqual([1, 2, 2, 2]);
    const r = start({ learnToRead: false });
    const rs = runN(r, 30);
    const hits = hitsBy(rs, LABEL.ranged);
    const d = 4; // PLAYER_START is 4 tiles north of him.
    const throws = r.s().log.filter(([, k]) => k === 'ranged').map(([t]) => t);
    expect(hits.map((h) => h.at)).toEqual(throws.map((t) => t + bookTicks(d)).filter((t) => t <= 30));
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.ranged);
  });

  it('shouts one of his lines on every throw', () => {
    const r = start({ learnToRead: false });
    const said: string[] = [];
    const c = r.ctx();
    const orig = c.say.bind(c);
    (c as { say: typeof c.say }).say = (n, text) => (said.push(text), orig(n, text));
    runN(r, 31);
    expect(said.length).toBe(r.s().log.length);
    for (const s of said) expect(SHOUTS as readonly string[]).toContain(s);
  });

  it('Protect from Missiles blocks every throw', () => {
    const r = start({ learnToRead: false, quickPrayersOn: true }, 3, PRAY_MISSILES);
    const rs = runN(r, 90);
    const hits = hitsBy(rs, LABEL.ranged);
    expect(hits.length).toBeGreaterThan(20);
    expect(hits.every((h) => h.damage === 0)).toBe(true);
  });

  it('next to him (diagonals too) he also punches: crush up to 25 on the attack tick', () => {
    const r = start({ learnToRead: false });
    r.ctx().placePlayer(T(BOSS_START.x + 1, BOSS_START.y + 1));
    const rs = runN(r, 120);
    const melee = r.s().log.filter(([, k]) => k === 'melee').map(([t]) => t);
    expect(melee.length).toBeGreaterThan(5);
    const hits = hitsBy(rs, LABEL.melee);
    expect(hits.map((h) => h.at)).toEqual(melee);
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.melee);
    const far = start({ learnToRead: false });
    runN(far, 60);
    expect(far.s().log.some(([, k]) => k === 'melee')).toBe(false);
  });
});

describe('Deranged archaeologist: Learn to Read! (R, 11 casts)', () => {
  it('three books, one on your tile, exploding 4 ticks after the shout; the centre bursts into two more 4 ticks later', () => {
    const r = start({}, 2);
    let at = -1;
    for (let i = 0; i < 200 && at < 0; i++) {
      runN(r, 1);
      const last = r.s().log.at(-1);
      if (last?.[1] === 'special' && last[0] === r.engine.world.tick) at = last[0];
    }
    expect(at).toBeGreaterThan(0);
    const centre = { ...r.engine.world.player.tile };
    const first = r.inst().pendingBooks.filter((b) => b.lands === at + SPECIAL.lands);
    expect(first.length).toBe(3);
    expect(first.filter((b) => b.centre).map((b) => [b.tile.x, b.tile.y])).toEqual([[centre.x, centre.y]]);
    expect(new Set(first.map((b) => `${b.tile.x},${b.tile.y}`)).size).toBe(3);
    runN(r, SPECIAL.lands);
    const burst = r.inst().pendingBooks.filter((b) => b.lands === at + SPECIAL.lands + SPECIAL.burstLands);
    expect(burst.length).toBe(2);
    for (const b of burst) expect(b.tile.x === centre.x && b.tile.y === centre.y).toBe(false);
    runN(r, SPECIAL.burstLands);
    expect(r.inst().pendingBooks.length).toBe(0);
  });

  it('standing on the centre takes up to 56 through Protect from Missiles; running 9 tiles off takes nothing', () => {
    let worst = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = start({ quickPrayersOn: true }, seed, PRAY_MISSILES);
      r.inst().practice!('special', r.ctx());
      const rs = runN(r, 12);
      const book = hitsBy(rs, LABEL.book);
      expect(book.length).toBeGreaterThan(0);
      expect(book[0]!.at).toBe(1 + SPECIAL.lands);
      worst = Math.max(worst, ...book.map((h) => h.damage));
      for (const h of book) expect(h.damage).toBeLessThanOrEqual(EXPLOSION_HIT.direct);
    }
    expect(worst).toBeGreaterThan(EXPLOSION_HIT.splash);
    const run = start({ quickPrayersOn: true }, 1, PRAY_MISSILES);
    run.inst().practice!('special', run.ctx());
    runN(run, 1);
    let sent = false;
    const rs = runN(run, 12, () => (sent ? [] : ((sent = true), [pk.walk(PLAYER_START.x - 6, PLAYER_START.y)])));
    expect(run.engine.world.player.tile.x).toBe(PLAYER_START.x - 6);
    expect(hitsBy(rs, LABEL.book)).toEqual([]);
  });

  it('never again within 25 ticks; his first attack may be it', () => {
    const r = start({}, 4);
    runN(r, 400);
    const specials = r.s().log.filter(([, k]) => k === 'special').map(([t]) => t);
    expect(specials.length).toBeGreaterThan(5);
    for (let i = 1; i < specials.length; i++) expect(specials[i]! - specials[i - 1]!).toBeGreaterThanOrEqual(SPECIAL_COOLDOWN);
    // R: 27 ticks apart (the first throw past the cooldown) in 4 of 5.
    const gaps = specials.slice(1).map((t, i) => t - specials[i]!);
    expect(gaps.filter((g) => g === 27).length / gaps.length).toBeGreaterThan(0.5);
    const firsts = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => { const q = start({}, seed); runN(q, 1); return q.s().log[0]![1]; });
    expect(firsts).toContain('special');
    expect(firsts).toContain('ranged');
  });
});

describe('Deranged archaeologist: death and the manifest', () => {
  it('plays 836, says "Oh!", is gone 2 ticks later and the run is won', () => {
    const r = start();
    runN(r, 3);
    const boss = r.inst().boss!;
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN + 2);
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    expect(rs.find((x) => x.tick === d + DESPAWN - 1)?.status ?? 'running').toBe('running');
    expect(rs.find((x) => x.tick === d + DESPAWN)!.status).toBe('won');
    expect(r.inst().boss).toBeNull();
    expect(r.e.seqs.has(SEQ.death)).toBe(true);
  });

  it('every id the fight emits is in assets()', () => {
    const r = start({}, 5);
    r.ctx().placePlayer(T(BOSS_START.x, BOSS_START.y + 1));
    let pt = 0;
    runN(r, 300, () => (pt++ % 3 === 0 ? [{ t: pt, frameId: 0, kind: 'opnpc', index: r.inst().state.boss?.index ?? 0, op: 2 }] : []));
    const m = derangedArchaeologistEncounter.assets({});
    for (const id of r.e.seqs) expect(m.seqs).toContain(id);
    for (const id of r.e.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.e.sounds) expect(m.sounds).toContain(id);
    expect(r.e.spots.has(SPOT.explosion)).toBe(true);
    expect(m.npcs).toContain(NPC.boss);
  });
});

describe('Deranged archaeologist: whole fights', () => {
  for (const preset of PRESETS) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows: a weapon with no row is swapped for one that has one.
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const lo = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 12899, qty: 1 } } };
      const r = start({ quickPrayersOn: true }, 7, lo);
      const idx = r.inst().boss!.index;
      let pt = 0;
      const rs = runN(r, 600, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: idx, op: 2 }]);
      expect(r.s().deathTick).toBeGreaterThan(0);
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
