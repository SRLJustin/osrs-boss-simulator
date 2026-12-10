// The Chaos Fanatic on the real engine over the open ground round his spawn (regions 11836 / 11835 collision dump):
// each timing of data.ts pinned (all UNVERIFIED but the wiki's attack speed and attack choice), a kill with each
// preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, NpcController, Tile, TickReport } from '../../shared';
import type { AchievementRun } from '../../shared/achievements';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOSS_START, DESPAWN, EXPLOSION_COOLDOWN, MAX_HIT, NPC, PLAYER_START, SEQ, SHOUTS, SPOT, boltEnd, landTicks, orbEnd,
} from './data';
import { cooldownAfter, createFight, LABEL, pickAttack, type Attack, type FanaticInstance } from './fight';
import { chaosFanaticAchievements } from './achievements';
import { chaosFanaticEncounter, PRESETS } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Plane 0 round his spawn, x 2955.. (top row y 3866): full blocks as '#' (a few rocks on open ground). */
const MASK = [
  '..............................................##..', // 3866
  '..............................................###..', // 3865
  '.......................#...#....................#..', // 3864
  '...##..............................................', // 3863
  '...##..............................................', // 3862
  '...................................................', // 3861
  '.................................#.................', // 3860
  '...................................................', // 3859
  '.#.................................................', // 3858
  '...................................................', // 3857
  '##.................................................', // 3856
  '##.................................................', // 3855
  '#..................................................', // 3854
  '#...............................#..................', // 3853
  '..##............................##.................', // 3852
  '..##...........................####................', // 3851
  '...................................................', // 3850
  '#..................................................', // 3849
  '#..................##..............................', // 3848
  '...................##..............................', // 3847
  '#..............................##..................', // 3846
  '#..............................##..................', // 3845
  '...................................................', // 3844
  '.....................##............................', // 3843
  '.....................##............................', // 3842
  '...................................................', // 3841
  '...................................................', // 3840
  '...................................................', // 3839
  '...................................................', // 3838
  '...................................................', // 3837
  '...................................................', // 3836
];
const MASK_X = 2955, MASK_Y = 3836;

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
  let inst!: FanaticInstance;
  let ctx!: EncounterContext;
  const e: Emits = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set() };
  const enc: Encounter = {
    ...chaosFanaticEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(wrapCtx(c, e));
      const wrapped: FanaticInstance = Object.create(inst);
      return Object.assign(wrapped, {
        onTickStart: (cc: EncounterContext) => inst.onTickStart!(wrapCtx(cc, e)),
        controller: (n: Parameters<FanaticInstance['controller']>[0]) => {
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
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: collisionFromMask(MASK, MASK_X, MASK_Y), items: createItemTables(), assets: NO_ASSETS, seed });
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
const PRAY_MAGIC = loadout({ quickPrayers: ['protect_from_magic'] });
const BOWFA = 25865;
const ARMED = loadout({ quickPrayers: ['protect_from_magic'], equipment: { weapon: { id: BOWFA, qty: 1 } } });
/** Wield the weapon again from the inventory after a disarm (the first option of the item). */
function rewield(r: Run, weaponId: number): InputPacket[] {
  const p = r.engine.world.player;
  if (p.equipment.weapon) return [];
  const slot = p.inventory.findIndex((s) => s?.id === weaponId);
  return slot < 0 ? [] : [pk.inv(slot, weaponId, 0)];
}
const BOLTS_ONLY = { explosion: false, disarm: false };
const of = (r: Run, k: Attack) => r.s().log.filter(([, a]) => a === k).map(([t]) => t);
/** PLAYER_START is 6 tiles north of him. */
const D = 6;

describe('Chaos Fanatic: spawn', () => {
  it('is tagged Available', () => {
    expect(chaosFanaticEncounter.info.tags).toContain('Available');
    expect(chaosFanaticEncounter.info.tags).not.toContain('Unfinished');
  });

  it('stands on his spawn, 1x1 with 225 hp; the player starts 6 tiles north', () => {
    const r = start();
    const boss = r.inst().boss!;
    expect(boss.tile).toEqual(BOSS_START);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.standSeq]).toEqual([1, 225, NPC.boss, SEQ.stand]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(PLAYER_START.y - BOSS_START.y).toBe(D);
  });
});

describe('Chaos Fanatic: attack choice (wiki)', () => {
  it('10/15 bolt, 4/15 explosion, 1/15 disarm; only bolts in the cooldown; an off special is a bolt', () => {
    const picks = Array.from({ length: 15 }, (_, i) => pickAttack(0, i));
    expect(picks.filter((a) => a === 'bolt').length).toBe(10);
    expect(picks.filter((a) => a === 'explosion').length).toBe(4);
    expect(picks.filter((a) => a === 'disarm').length).toBe(1);
    for (let i = 0; i < 15; i++) expect(pickAttack(1, i)).toBe('bolt');
    expect(pickAttack(0, 12, { explosion: false, disarm: true })).toBe('bolt');
    expect(pickAttack(0, 14, { explosion: true, disarm: false })).toBe('bolt');
  });

  it('an explosion owes 12 bolts; each other attack pays one back', () => {
    expect(cooldownAfter(0, 'explosion')).toBe(EXPLOSION_COOLDOWN);
    expect(EXPLOSION_COOLDOWN).toBe(12);
    expect(cooldownAfter(12, 'bolt')).toBe(11);
    expect(cooldownAfter(0, 'disarm')).toBe(0);
  });

  it('in a fight: the 12 attacks after every explosion are bolts', () => {
    const r = start({}, 3);
    runN(r, 600);
    const log = r.s().log;
    const blasts = log.flatMap(([, a], i) => (a === 'explosion' ? [i] : []));
    expect(blasts.length).toBeGreaterThan(5);
    for (const i of blasts) for (const [, a] of log.slice(i + 1, i + 1 + EXPLOSION_COOLDOWN)) expect(a).toBe('bolt');
    expect(of(r, 'disarm').length).toBeGreaterThan(0);
  });
});

describe('Chaos Fanatic: the red bolt', () => {
  it('casts 811 on tick 1, then every 2 ticks, shouting one of his lines', () => {
    const r = start(BOLTS_ONLY);
    const said: string[] = [];
    const c = r.ctx();
    const orig = c.say.bind(c);
    (c as { say: typeof c.say }).say = (n, text) => (said.push(text), orig(n, text));
    runN(r, 40);
    const ticks = r.s().log.map(([t]) => t);
    expect(ticks[0]).toBe(1);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
    expect(r.e.seqs.has(SEQ.cast)).toBe(true);
    expect(said.length).toBe(ticks.length);
    for (const s of said) expect(SHOUTS as readonly string[]).toContain(s);
  });

  it('flies 84 + 5 per tile and hits floor(end / 30) ticks later, up to 21', () => {
    expect([1, 6, 10].map(boltEnd)).toEqual([89, 114, 134]);
    expect([1, 6, 10].map((d) => landTicks(boltEnd(d)))).toEqual([2, 3, 4]);
    const r = start(BOLTS_ONLY);
    const rs = runN(r, 60);
    const hits = hitsBy(rs, LABEL.bolt);
    expect(hits.map((h) => h.at)).toEqual(of(r, 'bolt').map((t) => t + landTicks(boltEnd(D))).filter((t) => t <= 60));
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.bolt);
    expect(hits.some((h) => h.damage > 0)).toBe(true);
  });

  it('Protect from Magic blocks every bolt', () => {
    const r = start({ ...BOLTS_ONLY, quickPrayersOn: true }, 3, PRAY_MAGIC);
    const hits = hitsBy(runN(r, 90), LABEL.bolt);
    expect(hits.length).toBeGreaterThan(30);
    expect(hits.every((h) => h.damage === 0)).toBe(true);
  });

  it('rolls against ranged defence (ranged magic), not magic defence', () => {
    let spec: Record<string, unknown> | undefined;
    const r = start(BOLTS_ONLY);
    const c = r.ctx();
    const orig = c.queueHit.bind(c);
    (c as { queueHit: typeof c.queueHit }).queueHit = (h) => ((spec ??= h as unknown as Record<string, unknown>), orig(h));
    runN(r, 2);
    expect(spec).toMatchObject({ style: 'magic', defenceStyle: 'ranged', blockedByPrayer: true, accuracy: 'roll', maxHit: 21 });
  });

  it('casts only within 10 tiles and never walks after you', () => {
    const r = start(BOLTS_ONLY);
    r.ctx().placePlayer(T(BOSS_START.x, BOSS_START.y + 11));
    runN(r, 20);
    expect(r.s().log).toEqual([]);
    expect(r.inst().boss!.tile).toEqual(BOSS_START);
  });

  it('with the player under him he steps off one side tile, then casts', () => {
    const r = start(BOLTS_ONLY);
    r.ctx().placePlayer(BOSS_START);
    runN(r, 6);
    const b = r.inst().boss!.tile;
    expect(Math.abs(b.x - BOSS_START.x) + Math.abs(b.y - BOSS_START.y)).toBe(1);
    expect(r.s().log.length).toBeGreaterThan(0);
  });
});

describe('Chaos Fanatic: explosion and disarm', () => {
  it('three orbs in an L round your tile, landing floor((115 + 5d) / 30) ticks after the cast', () => {
    expect(orbEnd(D)).toBe(145);
    expect(landTicks(orbEnd(D))).toBe(4);
    const r = start({ disarm: false }, 2);
    r.inst().practice!('explosion', r.ctx());
    runN(r, 1);
    expect(of(r, 'explosion')).toEqual([1]);
    const [b] = r.inst().pendingBlasts;
    expect(b!.lands).toBe(1 + 4);
    expect(b!.tiles[0]).toEqual(PLAYER_START);
    expect(new Set(b!.tiles.map((q) => `${q.x},${q.y}`)).size).toBe(3);
    for (const q of b!.tiles.slice(1)) expect(Math.abs(q.x - PLAYER_START.x) + Math.abs(q.y - PLAYER_START.y)).toBe(1);
    const [o1, o2] = b!.tiles.slice(1);
    expect(o1!.x !== o2!.x && o1!.y !== o2!.y).toBe(true);
    runN(r, 4);
    expect(r.inst().pendingBlasts).toEqual([]);
    expect(r.e.spots.has(SPOT.centreBurst) && r.e.spots.has(SPOT.outerBurst)).toBe(true);
  });

  it('standing still takes 0..31 through Protect from Magic; walking 2 tiles off takes nothing', () => {
    let any = false;
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = start({ disarm: false, quickPrayersOn: true }, seed, PRAY_MAGIC);
      r.inst().practice!('explosion', r.ctx());
      const blast = hitsBy(runN(r, 8), LABEL.explosion);
      expect(blast.map((h) => h.at)).toEqual([5]);
      expect(blast[0]!.damage).toBeLessThanOrEqual(MAX_HIT.explosion);
      any ||= blast[0]!.damage > 0;
    }
    expect(any).toBe(true);
    const run = start({ disarm: false, quickPrayersOn: true }, 1, PRAY_MAGIC);
    run.inst().practice!('explosion', run.ctx());
    runN(run, 1);
    let sent = false;
    const rs = runN(run, 8, () => (sent ? [] : ((sent = true), [pk.walk(PLAYER_START.x + 2, PLAYER_START.y + 2)])));
    expect(hitsBy(rs, LABEL.explosion)).toEqual([]);
  });

  it('the disarm orb puts the weapon in the inventory as it lands, with no hit', () => {
    const r = start({ quickPrayersOn: true }, 4, ARMED);
    const weapon = r.engine.world.player.equipment.weapon;
    expect(weapon?.id).toBe(BOWFA);
    r.inst().practice!('disarm', r.ctx());
    const lands = 1 + landTicks(orbEnd(D));
    const rs = runN(r, lands - 1);
    expect(r.engine.world.player.equipment.weapon?.id).toBe(weapon!.id);
    rs.push(...runN(r, 3));
    expect(r.engine.world.player.equipment.weapon ?? null).toBeNull();
    expect(r.engine.world.player.inventory.some((s) => s?.id === weapon!.id)).toBe(true);
    expect(hitsBy(rs, LABEL.disarm)).toEqual([]);
  });

  it('a full inventory stops the disarm', () => {
    const full = { ...ARMED, inventory: ARMED.inventory.map((s) => s ?? { id: 385, qty: 1 }) };
    const r = start({ quickPrayersOn: true }, 4, full);
    r.inst().practice!('disarm', r.ctx());
    runN(r, 8);
    expect(r.s().log.map(([, a]) => a)).toContain('disarm');
    expect(r.engine.world.player.equipment.weapon?.id).toBe(BOWFA);
  });

  it('turned off, neither comes', () => {
    const r = start(BOLTS_ONLY, 3);
    runN(r, 400);
    expect(r.s().log.every(([, a]) => a === 'bolt')).toBe(true);
  });
});

describe('Chaos Fanatic: death and the manifest', () => {
  it('plays 836, is gone 2 ticks later and the run is won; a blast in the air then hits nobody', () => {
    const r = start({}, 1);
    r.inst().practice!('explosion', r.ctx());
    runN(r, 2);
    r.ctx().damageNpc(r.inst().boss!, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN + 4);
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    expect(rs.find((x) => x.tick === d + DESPAWN)!.status).toBe('won');
    expect(r.inst().boss).toBeNull();
    expect(r.e.seqs.has(SEQ.death)).toBe(true);
    expect(hitsBy(rs, LABEL.explosion)).toEqual([]);
  });

  it('every id the fight emits is in assets()', () => {
    const r = start({}, 5);
    let pt = 0;
    runN(r, 300, () => (pt++ % 3 === 0 ? [{ t: pt, frameId: 0, kind: 'opnpc', index: r.inst().state.boss?.index ?? 0, op: 2 }] : []));
    const m = chaosFanaticEncounter.assets({});
    for (const id of r.e.npcs) expect(m.npcs).toContain(id);
    for (const id of r.e.seqs) expect(m.seqs).toContain(id);
    for (const id of r.e.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.e.sounds) expect(m.sounds).toContain(id);
    for (const id of Object.values(SPOT)) expect(r.e.spots.has(id), `spot ${id}`).toBe(true);
  });
});

describe('Chaos Fanatic: whole fights', () => {
  for (const preset of PRESETS) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows: a set whose weapon or ammo has none gets the bowfa (no ammo).
      const items = createItemTables();
      const covered = [preset.equipment.weapon, preset.equipment.ammo].every((s) => !s || items.combat(s.id) !== undefined);
      const lo = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 25865, qty: 1 }, ammo: undefined } };
      const r = start({ quickPrayersOn: true }, 7, lo);
      const idx = r.inst().boss!.index;
      let pt = 0;
      const wid = lo.equipment.weapon!.id;
      const rs = runN(r, 800, () => [...rewield(r, wid), { t: pt++, frameId: 0, kind: 'opnpc', index: idx, op: 2 }]);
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

describe('Chaos Fanatic: combat achievements', () => {
  const run = (events: CombatEvent[]): AchievementRun => ({
    encounterId: 'chaos-fanatic', options: {}, durationTicks: 1,
    ticks: [{ tick: 0, events: [], hitpoints: 99, prayerPoints: 99, npcs: [] }, { tick: 1, events, hitpoints: 99, prayerPoints: 99, npcs: [] }],
  });
  const hit = (label: string, damage: number): CombatEvent =>
    ({ kind: 'hit', tick: 1, source: { kind: 'npc', index: 0 }, target: { kind: 'player', pid: 0 }, style: 'typeless', damage, prayed: null, label });
  const task = (id: string) => chaosFanaticAchievements.tasks.find((x) => x.id === id)!;

  it('Sorry, What Was That?: any explosion hit fails it, a 0 too; bolts do not', () => {
    const t = task('sorry_what_was_that');
    expect(t.check(run([hit(LABEL.bolt, 20), hit(LABEL.disarm, 10)]), { kills: 1 })).toBe(true);
    expect(t.check(run([hit(LABEL.explosion, 0)]), { kills: 1 })).toBe(false);
    expect(t.failed!(run([hit(LABEL.explosion, 5)]))).toBeTruthy();
  });

  it('kill counts', () => {
    expect(task('chaos_fanatic_champion').check(run([]), { kills: 9 })).toBe(false);
    expect(task('chaos_fanatic_champion').check(run([]), { kills: 10 })).toBe(true);
    expect(task('chaos_fanatic_adept').check(run([]), { kills: 25 })).toBe(true);
  });
});
