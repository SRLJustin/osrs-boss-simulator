// King Black Dragon on the real engine (docs/bosses/kbd.md). Recorded timings cite replays/bosses/OSRS-KBD.bin as
// "R t<tick>" (12 kills, transcript replays/_transcripts/poh/bosses_OSRS-KBD.txt).

import { describe, expect, it } from 'vitest';
import type {
  CombatEvent, Encounter, EncounterContext, EncounterInstance, EncounterOptions, InputPacket, Loadout, NpcController, Prayer, TickReport, Tile,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_RANGE, ATTACK_SPEED, BOSS_TILE, DEATH_TICKS, FREEZE_TICKS, NPC_ID, PLAYER_START, POISON_INTERVAL, SEQ, SOUND, SPOT, UNPROTECTED,
  breathEnd, breathMax, edgeDistance, headTile,
} from './data';
import { shieldKind, type KbdInstance } from './fight';
import { kbdEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Walk mask of the lair, region 9033 plane 0 (a SIM_NET dump of buildCollision), y 4716 down to 4676, x from 2240. */
const MASK = [
  '#####################################....#######################', // 4716
  '####################################.#..#.######################', // 4715
  '#######################...#######...#....#...###################', // 4714
  '#################...##.###...###.#...........###################', // 4713
  '###############..###..#######...#...........#....###############', // 4712
  '###############..................................###############', // 4711
  '###############..................................###############', // 4710
  '##############.#................................#.##############', // 4709
  '#############.##.................................#.#############', // 4708
  '#############.##...................................#############', // 4707
  '#############.##.................................#.#############', // 4706
  '##############.#................................#.##############', // 4705
  '##############.#................................##.#############', // 4704
  '##############.#................................#..#############', // 4703
  '###############.................................#..#############', // 4702
  '##############.#...................................#############', // 4701
  '##############.#.................................#.#############', // 4700
  '##############.#................................#.##############', // 4699
  '##############.#.................................###############', // 4698
  '##############.#.................................###############', // 4697
  '###############..................................###############', // 4696
  '###############..................................###############', // 4695
  '##############.#................................#.##############', // 4694
  '#############.#.................................#.##############', // 4693
  '#############...................................#.##############', // 4692
  '#############...................................#.##############', // 4691
  '#############.#.................................#.##############', // 4690
  '##############..................................#.##############', // 4689
  '##############..................................##.#############', // 4688
  '#############.#.................................##.#############', // 4687
  '############.#.#................................##.#############', // 4686
  '############...#................................##.#############', // 4685
  '############.#.#................................###.############', // 4684
  '#############.#.................................###.############', // 4683
  '##############..................................###.############', // 4682
  '##############.#................................##.#############', // 4681
  '###############...............................#.##.#############', // 4680
  '###############....#......#..#.....###..#######...##############', // 4679
  '###################...#.....#.#####...##.#####.#################', // 4678
  '######################.#...#.############.....##################', // 4677
  '#######################.....####################################', // 4676
];

/** Ids the fight emits, collected through every ctx it is handed. */
interface Emitted { seqs: Set<number>; spots: Set<number>; sounds: Set<number>; npcs: Set<number>; messages: { tick: number; text: string }[] }

function wrapCtx(c: EncounterContext, e: Emitted): EncounterContext {
  return new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'playSeq') e.seqs.add(a[1] as number);
        if (key === 'spotAnim' || key === 'mapAnim') e.spots.add(a[1] as number);
        if (key === 'projectile' || key === 'projectileToTile') e.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (key === 'sound' || key === 'soundAt') e.sounds.add(a[key === 'sound' ? 0 : 1] as number);
        if (key === 'spawnNpc') e.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'message') e.messages.push({ tick: target.now, text: a[0] as string });
        return f.apply(target, a);
      };
    },
  });
}

function wrapController(ctl: NpcController, e: Emitted): NpcController {
  return {
    tick: (n, c) => ctl.tick(n, wrapCtx(c, e)),
    ...(ctl.onHit ? { onHit: (n, d, b, c, s) => ctl.onHit!(n, d, b, wrapCtx(c, e), s) } : {}),
    ...(ctl.modifyIncoming ? { modifyIncoming: (n, h, c) => ctl.modifyIncoming!(n, h, wrapCtx(c, e)) } : {}),
    ...(ctl.onDeath ? { onDeath: (n, c) => ctl.onDeath!(n, wrapCtx(c, e)) } : {}),
  };
}

const PFM: Prayer[] = ['protect_from_magic'];

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: KbdInstance;
  const emitted: Emitted = { seqs: new Set(), spots: new Set(), sounds: new Set(), npcs: new Set(), messages: [] };
  const enc: Encounter = {
    ...kbdEncounter,
    create: (c) => {
      ctx = c;
      inst = kbdEncounter.create(wrapCtx(c, emitted)) as KbdInstance;
      const wrapped: EncounterInstance = {
        ...inst,
        controller: (n) => {
          const ctl = inst.controller(n);
          return ctl ? wrapController(ctl, emitted) : undefined;
        },
        onTickStart: (c2) => inst.onTickStart!(wrapCtx(c2, emitted)),
        onPlayerHit: (d, label, c2, hit) => inst.onPlayerHit!(d, label, wrapCtx(c2, emitted), hit),
        practice: (id, c2) => inst.practice!(id, wrapCtx(c2, emitted)),
      };
      return wrapped;
    },
  };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, antifire: 'None', antipoison: true, ...options }, loadout: l,
    collision: collisionFromMask(MASK, 2240, 4676), items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC_ID)!;
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss, emitted };
}
type Run = ReturnType<typeof start>;

/** One tick with the player topped up (the damage cap reads hitpoints), so a hit shows its rolled size. */
function tick(r: Run, packets: InputPacket[] = [], topUp = true): TickReport {
  if (topUp) r.ctx().healPlayer(99, false);
  return r.engine.runTick(packets);
}
const playerHits = (rep: TickReport, label?: string) =>
  rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));
const attacks = (r: Run) => r.s().log.filter((l) => !/Effect$|^death$/.test(l.what));

/** Stand the player on a tile next to him and let him attack only from there. */
function beside(r: Run, tile: Tile): void {
  r.ctx().placePlayer(tile);
}

describe('King Black Dragon', () => {
  it('walks in from the lever until the player is within 10 tiles, then attacks every 4 ticks (R t134-137; 136 of 137 gaps)', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.boss.tile).toEqual(BOSS_TILE);
    // The lever tile is 17 tiles from his footprint: he walks first.
    expect(edgeDistance(BOSS_TILE, PLAYER_START)).toBe(17);
    let first = -1;
    for (let i = 0; i < 40 && first < 0; i++) {
      tick(r);
      if (attacks(r).length) first = attacks(r)[0]!.tick;
    }
    expect(first).toBeGreaterThan(0);
    expect(edgeDistance(r.boss.tile, r.engine.world.player.tile)).toBeLessThanOrEqual(ATTACK_RANGE);
    expect(edgeDistance(r.boss.tile, r.engine.world.player.tile)).toBeGreaterThan(ATTACK_RANGE - 1);
    for (let i = 0; i < 60; i++) tick(r);
    const ticks = attacks(r).map((a) => a.tick);
    expect(ticks.length).toBeGreaterThan(10);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
  });

  it('breathes from his middle tile plus 2 toward the target, 46 + 10 cycles a tile (R 98 of 98)', () => {
    // R t141: him at (2258,4705), player (2264,4702) -> source (2262,4705), 5 tiles to (2266,4700), end 96.
    expect(headTile(T(2258, 4705), T(2264, 4702))).toEqual(T(2262, 4705));
    // R t224 and t318.
    expect(headTile(T(2269, 4697), T(2267, 4705))).toEqual(T(2269, 4701));
    expect(headTile(T(2270, 4698), T(2269, 4699))).toEqual(T(2270, 4698));
    expect([1, 4, 5, 10].map(breathEnd)).toEqual([56, 86, 96, 146]);
  });

  it('holds the 18 rows of the dragonfire table (W Strategies)', () => {
    const rows: [boolean, 'none' | 'shield' | 'wyvern', boolean, 'none' | 'antifire' | 'super', number][] = [
      [false, 'none', false, 'none', 65], [true, 'none', false, 'none', 50],
      [false, 'none', false, 'antifire', 50], [true, 'none', false, 'antifire', 50],
      [false, 'none', false, 'super', 0], [true, 'none', false, 'super', 50],
      [false, 'none', true, 'none', 20], [true, 'none', true, 'none', 15],
      [false, 'wyvern', false, 'none', 18], [true, 'wyvern', false, 'none', 12],
      [false, 'shield', false, 'none', 15], [true, 'shield', false, 'none', 10],
      [false, 'wyvern', true, 'none', 18], [false, 'shield', true, 'none', 15],
      [false, 'none', true, 'antifire', 5], [true, 'none', true, 'antifire', 15],
      [false, 'none', true, 'super', 0], [true, 'none', true, 'super', 15],
      [false, 'wyvern', false, 'antifire', 3], [false, 'wyvern', false, 'super', 0], [true, 'wyvern', false, 'super', 12],
      [false, 'shield', false, 'antifire', 0], [false, 'shield', true, 'super', 0], [true, 'shield', true, 'super', 10],
      [false, 'wyvern', true, 'antifire', 3], [true, 'wyvern', true, 'super', 12],
    ];
    for (const [special, shield, prayer, anti, max] of rows) expect(breathMax(special, shield, prayer, anti), JSON.stringify([special, shield, prayer, anti])).toBe(max);
    expect(shieldKind(1540)).toBe('shield');
    expect(shieldKind(22002)).toBe('shield');
    expect(shieldKind(21633)).toBe('wyvern');
    expect(shieldKind(22322)).toBe('none');
  });

  it('lands fire on the breath tick and a special on the next (R 51 of 51 fire, 47 of 47 specials)', () => {
    const r = start();
    beside(r, T(2271, 4696));
    const seen = { fire: 0, special: 0 };
    for (let i = 0; i < 300; i++) {
      const rep = tick(r);
      const a = attacks(r).at(-1);
      if (!a || a.tick !== rep.tick || a.what === 'melee' || a.what === 'headbutt') continue;
      const label = { fire: 'Dragonfire', toxic: 'Toxic breath', shock: 'Shocking breath', ice: 'Icy breath' }[a.what]!;
      if (a.what === 'fire') {
        expect(playerHits(rep, label).length).toBe(1);
        seen.fire++;
      } else {
        expect(playerHits(rep, label).length).toBe(0);
        const next = tick(r);
        expect(playerHits(next, label).length).toBe(1);
        seen.special++;
      }
    }
    expect(seen.fire).toBeGreaterThan(3);
    expect(seen.special).toBeGreaterThan(3);
  });

  it('swings only from a side tile, about a third of the time there (W 1/3; R 51 of 155)', () => {
    const side = start({}, 3);
    beside(side, T(2271, 4696));
    for (let i = 0; i < 800; i++) tick(side);
    const a = attacks(side);
    const swings = a.filter((x) => x.what === 'melee' || x.what === 'headbutt').length;
    expect(swings / a.length).toBeGreaterThan(0.25);
    expect(swings / a.length).toBeLessThan(0.42);
    const fire = a.filter((x) => x.what === 'fire').length;
    expect(fire / (a.length - swings)).toBeGreaterThan(0.4);
    expect(fire / (a.length - swings)).toBeLessThan(0.6);
    const corner = start({}, 3);
    beside(corner, T(2268, 4696));
    for (let i = 0; i < 300; i++) tick(corner);
    expect(attacks(corner).some((x) => x.what === 'melee' || x.what === 'headbutt')).toBe(false);
    expect(attacks(corner).length).toBeGreaterThan(50);
  });

  it('melee hits on the swing tick and Protect from Melee stops it', () => {
    const r = start({ quickPrayersOn: true }, 5, loadout({ quickPrayers: ['protect_from_melee'] }));
    beside(r, T(2271, 4696));
    r.inst().practice!('melee', r.ctx());
    let found = false;
    for (let i = 0; i < 6 && !found; i++) {
      const rep = tick(r);
      const a = attacks(r).at(-1);
      if (a?.tick === rep.tick && a.what === 'melee') {
        const h = playerHits(rep, 'King Black Dragon melee');
        expect(h.length).toBe(1);
        expect(h[0]!.damage).toBe(0);
        found = true;
      }
    }
    expect(found).toBe(true);
  });

  it('super antifire and Protect from Magic: fire never hurts, specials stay at or under 15 (R: fire 0 x51, specials up to 15)', () => {
    const r = start({ antifire: 'Super antifire', quickPrayersOn: true }, 2, loadout({ quickPrayers: PFM }));
    beside(r, T(2271, 4696));
    let specialMax = 0;
    for (let i = 0; i < 250; i++) {
      const rep = tick(r);
      for (const h of playerHits(rep)) {
        if (h.label === 'Dragonfire') expect(h.damage).toBe(0);
        if (h.label !== 'Dragonfire' && h.label !== 'King Black Dragon melee') specialMax = Math.max(specialMax, h.damage);
      }
    }
    expect(specialMax).toBeGreaterThan(0);
    expect(specialMax).toBeLessThanOrEqual(15);
  });

  it('the icy breath roots the player for 10 ticks, attacks still allowed (W; R t190-200, t311-321, t904-914)', () => {
    let frozenAt = -1;
    let r!: Run;
    for (let seed = 1; seed < 40 && frozenAt < 0; seed++) {
      r = start({}, seed);
      beside(r, T(2271, 4696));
      for (let i = 0; i < 40 && frozenAt < 0; i++) {
        r.inst().practice!('ice', r.ctx());
        tick(r);
        frozenAt = r.s().log.find((l) => l.what === 'iceEffect')?.tick ?? -1;
      }
    }
    expect(frozenAt).toBeGreaterThan(0);
    const from = r.engine.world.player.tile;
    const moved: boolean[] = [];
    for (let k = 1; k <= FREEZE_TICKS + 2; k++) {
      tick(r, [pk.walk(2271, 4690)]);
      moved.push(r.engine.world.player.tile.y !== from.y);
    }
    expect(moved.slice(0, FREEZE_TICKS - 1).every((m) => !m)).toBe(true);
    expect(moved.at(-1)).toBe(true);
  });

  it('the toxic breath poisons at 8 every 30 ticks without an antipoison (W)', () => {
    let at = -1;
    let r!: Run;
    for (let seed = 1; seed < 40 && at < 0; seed++) {
      r = start({ antipoison: false }, seed);
      beside(r, T(2271, 4696));
      for (let i = 0; i < 40 && at < 0; i++) {
        r.inst().practice!('toxic', r.ctx());
        tick(r);
        at = r.s().log.find((l) => l.what === 'toxicEffect')?.tick ?? -1;
      }
    }
    expect(at).toBeGreaterThan(0);
    expect(r.s().poison?.severity).toBe(40);
    const poisonTicks: number[] = [];
    for (let i = 0; i < 2 * POISON_INTERVAL + 2; i++) {
      const rep = tick(r);
      for (const h of playerHits(rep, 'Poison')) {
        expect(h.damage).toBe(8);
        poisonTicks.push(rep.tick);
      }
    }
    expect(poisonTicks).toEqual([at + POISON_INTERVAL, at + 2 * POISON_INTERVAL]);
  });

  it('steps off a player under him one cardinal tile a tick, no attack until 4 ticks after (R t390 -> t394, 7 of 9)', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = start({}, seed);
      // R t389: he is up on (2269,4697) with the player on (2271,4699), under him.
      r.ctx().placePlayer(T(2271, 4699));
      let lastStep = -1;
      // The player stands still; he steps each tick while the player is under him.
      for (let i = 0; i < 20 && !attacks(r).length; i++) {
        const from = r.boss.tile;
        const under = edgeDistance(from, r.engine.world.player.tile) === 0;
        const rep = tick(r);
        const moved = Math.abs(r.boss.tile.x - from.x) + Math.abs(r.boss.tile.y - from.y);
        if (under) {
          expect(moved, `seed ${seed} t${rep.tick}`).toBe(1);
          lastStep = rep.tick;
        }
      }
      expect(lastStep).toBeGreaterThan(0);
      expect(edgeDistance(r.boss.tile, r.engine.world.player.tile)).toBeGreaterThan(0);
      expect(attacks(r)[0]!.tick - lastStep).toBe(ATTACK_SPEED);
    }
  });

  it('a breath that harms an unprotected player sends its line; with Protect from Magic none (W Trivia; R t137)', () => {
    const open = start({}, 9);
    beside(open, T(2271, 4696));
    for (let i = 0; i < 200; i++) tick(open);
    const lines = new Set(open.emitted.messages.map((m) => m.text));
    expect(lines.has(UNPROTECTED.fire)).toBe(true);
    expect([UNPROTECTED.toxic, UNPROTECTED.shock, UNPROTECTED.ice].some((l) => lines.has(l))).toBe(true);
    const prayed = start({ quickPrayersOn: true }, 9, loadout({ quickPrayers: PFM }));
    beside(prayed, T(2271, 4696));
    for (let i = 0; i < 200; i++) tick(prayed);
    const quiet = prayed.emitted.messages.map((m) => m.text);
    for (const l of Object.values(UNPROTECTED)) expect(quiet).not.toContain(l);
  });

  it('dies with seq 92 and is removed 6 ticks later; the run is won (R t202 -> t208)', () => {
    const r = start();
    tick(r);
    r.ctx().damageNpc(r.boss, 999, { kind: 'player', pid: 0 });
    const died = r.s().deathTick;
    expect(died).toBeGreaterThan(0);
    const reps: TickReport[] = [];
    for (let i = 0; i < DEATH_TICKS + 1; i++) reps.push(tick(r));
    expect(reps.find((x) => x.tick === died + DEATH_TICKS - 1)!.status).toBe('running');
    expect(reps.find((x) => x.tick === died + DEATH_TICKS)!.status).toBe('won');
    expect(r.emitted.seqs.has(SEQ.death)).toBe(true);
  });
});

describe('King Black Dragon: full fights', () => {
  for (const preset of kbdEncounter.info.presets) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; a cache-only weapon is swapped for the whip.
      const w = preset.equipment.weapon!.id;
      const sub = createItemTables().combat(w) !== undefined ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 4151, qty: 1 } } };
      const r = start({ antifire: 'Super antifire', quickPrayersOn: true }, 7, sub);
      for (let i = 0; i < 1500 && r.s().deathTick < 0; i++) tick(r, [pk.attack(r.boss.index)]);
      let last: TickReport | null = null;
      for (let i = 0; i < DEATH_TICKS + 1; i++) last = tick(r);
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(last!.status).toBe('won');
    });
  }

  it('kills the player with Invincible off, no prayers and no dragonfire protection', () => {
    const r = start({ invincible: false, antifire: 'None' }, 4);
    beside(r, T(2271, 4696));
    let last: TickReport | null = null;
    for (let i = 0; i < 400; i++) {
      last = tick(r, [], false);
      if (last.status !== 'running') break;
    }
    expect(last!.status).toBe('lost');
  });

  it('lists every npc, seq, spotanim and sound the fight emits in its manifest', () => {
    const m = kbdEncounter.assets({});
    const r = start({ antipoison: false }, 6);
    beside(r, T(2271, 4696));
    for (const id of ['fire', 'toxic', 'shock', 'ice', 'melee']) {
      r.inst().practice!(id, r.ctx());
      for (let i = 0; i < ATTACK_SPEED + 1; i++) tick(r);
    }
    for (let i = 0; i < 200; i++) tick(r, [pk.attack(r.boss.index)]);
    r.ctx().damageNpc(r.boss, 999, { kind: 'player', pid: 0 });
    for (let i = 0; i < DEATH_TICKS + 1; i++) tick(r);
    for (const id of r.emitted.seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of r.emitted.spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of r.emitted.sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect(m.npcs).toContain(NPC_ID);
    expect(m.regions).toContain(9033);
    expect(r.emitted.spots.size).toBe(Object.values(SPOT).length);
    expect([...r.emitted.sounds].sort()).toEqual(Object.values(SOUND).sort());
    expect(kbdEncounter.info.showcase!.seqs.every((s) => (Object.values(SEQ) as number[]).includes(s))).toBe(true);
  });
});
