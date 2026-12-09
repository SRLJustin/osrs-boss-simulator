// Special attacks and passives of the PvM weapons added after the first weapon pass (items/weapons.ts rules,
// weaponhits.ts): Quick Smash, Sever, Saradomin's Lightning (both swords), Power of Death, Burning barrage, soul
// stacks and Behead, Soul Rend, Duality, Brutal Swing, Zorya's flow, Bloodrager, and the thrown / staff shots.

import { afterAll, describe, expect, it } from 'vitest';
import type { CombatEvent, EncounterContext, Loadout, NpcCombat, Rng } from '../shared';
import { createCollisionMap } from './collision';
import { createEngine } from './engine';
import { JAD_COMBAT, loadout, pk, scripted, spawnAt } from './enginetest';
import type { CatalogueItem } from './items/catalogue';
import { pummelStrength, STYLES_BY_CATEGORY, weaponCategory } from './items/facts';
import { createItemTables, HAND_INDEX, shotFor, weaponExtra } from './items/table';
import { NO_ASSETS, type PlayerInternal } from './state';
import { burningClawSplats, weaponHits } from './weaponhits';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const one = (id: number) => ({ id, qty: 1 });
const SOFT: NpcCombat = { ...JAD_COMBAT, hitpoints: 1e7, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } };
const SPEC = { t: 0, frameId: 0, kind: 'spec' } as const;

// Cache 2746 obj rows (id, name, slot, op94, speed, range, bonuses, spec cost), dumped 2026-10-30.
const row = (id: number, name: string, op94: number, speed: number, range: number, b: number[], o: Partial<CatalogueItem> = {}, slot = 3): CatalogueItem => ({
  id, name, kind: 'equip', slot, twoHanded: false, bonuses: b, speed, range, category: op94, specCost: 0, reqs: [], weight: 0, members: true,
  stackable: false, tradeable: true, ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [], ...o,
});
const EXTRA: CatalogueItem[] = [
  row(4153, 'Granite maul', 26, 7, 1, [0, 0, 81, 0, 0, 0, 0, 0, 0, 0, 79, 0, 0, 0], { twoHanded: true, specCost: 60 }),
  row(4587, 'Dragon scimitar', 21, 4, 1, [8, 67, -2, 0, 0, 0, 1, 0, 0, 0, 66, 0, 0, 0], { specCost: 55 }),
  row(11838, 'Saradomin sword', 61, 4, 1, [0, 82, 60, 0, 0, 0, 0, 0, 0, 0, 82, 0, 0, 2], { twoHanded: true, specCost: 100 }),
  row(12809, "Saradomin's blessed sword", 61, 4, 1, [0, 100, 60, 0, 0, 0, 0, 0, 0, 0, 88, 0, 0, 2], { twoHanded: true, specCost: 65 }),
  row(11791, 'Staff of the Dead', 1, 4, 1, [55, 70, 0, 17, 0, 0, 3, 3, 17, 0, 72, 0, 15, 0], { specCost: 100 }),
  row(29577, 'Burning claws', 65, 4, 1, [43, 54, 0, 0, 0, 3, 6, 1, 0, 0, 32, 0, 0, 0], { twoHanded: true, specCost: 35 }),
  row(28338, 'Soulreaper axe', 35, 5, 1, [28, 134, 66, 0, 0, 0, 0, 0, 0, 0, 125, 0, 0, 0], { twoHanded: true }),
  row(31113, 'Eye of Ayak', 1, 3, 6, [0, 0, 0, 30, 0, 1, 5, 5, 10, 0, 0, 0, 0, 2], { specCost: 50 }),
  row(22804, 'Dragon knife', 24, 3, 4, [0, 0, 0, 0, 28, 0, 0, 0, 0, 0, 0, 30, 0, 0], { specCost: 25, stackable: true }),
  row(11061, 'Ancient mace', 39, 5, 1, [0, 0, 65, 0, 0, 0, 0, 0, 0, 0, 63, 0, 0, 0], { specCost: 100 }),
  row(33243, 'Infernal tecpatl', 2418, 4, 1, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], { specCost: 50 }),
  row(33631, 'Crimson kisten', 39, 4, 1, [0, 0, 80, 0, 0, 0, 0, 0, 0, 0, 56, 0, 0, 0], { twoHanded: true, specCost: 50 }),
  row(34725, "Zorya's tome", 2544, 3, 7, [0, 0, 0, 45, 0, 1, 5, 5, 10, 0, 0, 0, 15, 2], { twoHanded: true, specCost: 50 }),
  row(28997, 'Dual macuahuitl', 39, 4, 1, [115, -4, 121, -4, 0, 0, 0, 0, 0, 0, 81, 0, 0, 0], { twoHanded: true, specCost: 25 }),
  row(29028, 'Blood Moon helm', 2, 0, 0, [0, 0, 0, -6, -2, 20, 31, 34, 7, 29, 4, 0, 0, 0], {}, 0),
  row(29022, 'Blood Moon chestplate', 7, 0, 0, [0, 0, 0, -15, -10, 60, 80, 80, 40, 79, 4, 0, 0, 0], {}, 4),
  row(29025, 'Blood Moon tassets', 8, 0, 0, [0, 0, 0, -21, -7, 30, 50, 49, 32, 46, 2, 0, 0, 0], {}, 7),
  row(11908, 'Uncharged trident', 1, 4, 7, [0, 0, 0, 15, 0, 2, 3, 1, 15, 0, 0, 0, 0, 0]),
  row(12900, 'Uncharged toxic trident', 1, 4, 7, [0, 0, 0, 25, 0, 2, 3, 1, 15, 0, 0, 0, 0, 0]),
  row(22555, "Thammaron's sceptre", 1, 4, 7, [0, 0, 0, 15, 0, 0, 0, 0, 20, 0, 0, 0, 0, 0]),
  row(27665, 'Accursed sceptre', 1, 4, 7, [0, 0, 0, 22, 0, 0, 0, 0, 20, 0, 0, 0, 0, 0], { specCost: 50 }),
  row(23898, 'Crystal staff (basic)', 1, 4, 10, [0, 0, 0, 84, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]),
  row(23853, 'Corrupted staff (attuned)', 1, 4, 10, [0, 0, 0, 128, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]),
  row(22516, 'Dawnbringer', 1, 4, 10, [0, 0, 0, 25, 0, 2, 3, 1, 15, 0, 0, 0, 0, 0], { specCost: 35 }),
  row(6522, 'Toktz-xil-ul', 24, 4, 7, [0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 49, 0, 0], { stackable: true }),
  row(22634, "Morrigan's throwing axe", 24, 5, 4, [0, 0, 0, 0, 93, 0, 0, 0, 0, 0, 0, 117, 0, 0], { specCost: 25, stackable: true }),
  row(22636, "Morrigan's javelin", 24, 6, 5, [0, 0, 0, 0, 105, 0, 0, 0, 0, 0, 0, 145, 0, 0], { specCost: 50, stackable: true }),
  row(732, 'Holy water', 24, 4, 4, [0, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 12, 0, 0], { stackable: true }),
  row(28773, "Sage's axe", 24, 3, 5, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  row(29305, "Hunter's spear", 24, 6, 5, [0, 0, 0, 0, 73, 0, 0, 0, 0, 0, 48, 0, 0, 1]),
  row(24424, 'Volatile nightmare staff', 1, 4, 1, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], { twoHanded: true, specCost: 55 }),
  row(1377, 'Dragon battleaxe', 35, 5, 1, [105, 0, 0, 0, 0, 0, 0, 0, 0, 0, 108, 0, 0, 0], { specCost: 100 }),
  row(21015, "Dinh's bulwark", 1014, 7, 1, [0, 0, 0, 0, 0, 400, 400, 400, 0, 400, 0, 0, 0, 0], { twoHanded: true, specCost: 50 }),
  row(1249, 'Dragon spear', 36, 4, 1, [55, 55, 55, 0, 0, 5, 5, 5, 0, 5, 56, 0, 0, 0], { twoHanded: true, specCost: 25 }),
  row(30634, 'Twinflame staff', 1, 6, 10, [0, 0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  row(33716, 'Blisterwood stake', 24, 3, 6, [0, 0, 0, 0, 16, 0, 0, 0, 0, 0, 0, 14, 0, 0], { stackable: true }),
  row(33790, 'Spine', 24, 3, 4, [0, 0, 0, 0, 16, 0, 0, 0, 0, 0, 0, 26, 0, 0], { stackable: true }),
];
const tables = () => createItemTables({ cacheId: 1, items: [...HAND_INDEX.items, ...EXTRA] });
afterAll(() => createItemTables());

function start(l: Loadout, combat: NpcCombat = SOFT, seed = 1, onCreate?: (c: EncounterContext) => void, npcAt = T(3011, 3008), size = 5) {
  const e = createEngine();
  const enc = scripted({ start: P, npc: spawnAt(npcAt, size, combat), ...(onCreate ? { onCreate } : {}) });
  e.start({ encounter: enc, options: {}, loadout: l, collision: createCollisionMap(3000, 3000, 64, 64), items: tables(), assets: NO_ASSETS, seed });
  return e;
}
const wield = (id: number, more: Loadout['equipment'] = {}, qty = 1) => loadout({ equipment: { weapon: { id, qty }, ...more } });

interface Seen { tick: number; kind: 'attack' | 'hit'; maxHit?: number; expected?: number; damage?: number; style?: string; seq?: number }
/** Player attacks and hits on the npc for `ticks` ticks; packets[i] go in on tick i + 1. */
function run(e: ReturnType<typeof start>, ticks: number, packets: Record<number, Parameters<typeof e.runTick>[0]> = { 0: [pk.attack(0)] }) {
  const out: Seen[] = [];
  for (let i = 0; i < ticks; i++) {
    const r = e.runTick(packets[i] ?? []);
    for (const ev of r.events as CombatEvent[]) {
      if (ev.kind === 'attack' && ev.source.kind === 'player') out.push({ tick: ev.tick, kind: 'attack', maxHit: ev.maxHit, expected: ev.expected, seq: e.snapshot().actors[0]!.actionSeq?.seqId ?? -1 });
      if (ev.kind === 'hit' && ev.target.kind === 'npc' && ev.source.kind === 'player') out.push({ tick: ev.tick, kind: 'hit', damage: ev.damage, style: ev.style });
    }
  }
  return out;
}
const me = (e: ReturnType<typeof start>): PlayerInternal => e.world.player as unknown as PlayerInternal;
const attacks = (s: Seen[]) => s.filter((x) => x.kind === 'attack');
const hits = (s: Seen[]) => s.filter((x) => x.kind === 'hit');

/** Queued ints, then 0. */
const seqRng = (ints: number[]): Rng => ({ int: () => ints.shift() ?? 0, next: () => 0, state: () => 0 });
const MELEE = { name: 'Slash', style: 'melee', meleeType: 'slash', stance: 'aggressive', speedDelta: 0, rangeDelta: 0 } as const;

describe('Granite maul Quick Smash (wiki: an instant attack that keeps the attack delay)', () => {
  it('fires on the tick it is armed while the maul is cooling down, and the next normal attack keeps its time', () => {
    const s = run(start(wield(4153)), 12, { 0: [pk.attack(0)], 2: [SPEC] });
    const a = attacks(s);
    // Old code: no spec (the bar refuses), attacks only every 7 ticks.
    expect(a.map((x) => x.tick)).toEqual([1, 3, 8]);
    expect(a[1]!.seq).toBe(1667);
  });
});

describe('Dragon scimitar Sever and the Saradomin swords', () => {
  it('Sever: 1.25x accuracy against slash with seq 1872', () => {
    tables();
    const sp = weaponExtra(4587).spec!;
    expect([sp.accuracy, sp.damage, sp.meleeType, sp.anim?.seq]).toEqual([1.25, 1, 'slash', 1872]);
  });

  it("Saradomin's Lightning: a x1.1 melee hit plus a 1-16 magic splat on the same tick when it hits", () => {
    const s = run(start(wield(11838)), 4, { 0: [SPEC, pk.attack(0)] });
    const h = hits(s);
    expect(h).toHaveLength(2);
    expect(h[0]!.tick).toBe(h[1]!.tick);
    expect(h[1]!.style).toBe('magic');
    expect(h[1]!.damage).toBeGreaterThanOrEqual(1);
    expect(h[1]!.damage).toBeLessThanOrEqual(16);
    const r = weaponHits({ rng: seqRng([5, 0, 9, 15]), att: 10, def: 10, max: 40, baseMax: 40, style: MELEE, extra: weaponExtra(11838), spec: weaponExtra(11838).spec, target: { size: 1, combat: SOFT } })!;
    expect(r.splats.map((x) => x.damage)).toEqual([9, 16]);
  });

  it("the blessed sword's spec rolls against magic defence: a high magic defence makes it miss", () => {
    const WARD: NpcCombat = { ...SOFT, magic: 400, defenceBonus: { ...SOFT.defenceBonus, magic: 400 } };
    const normal = attacks(run(start(wield(12809), WARD), 2))[0]!;
    const spec = attacks(run(start(wield(12809), WARD), 2, { 0: [SPEC, pk.attack(0)] }))[0]!;
    expect(spec.maxHit).toBe(Math.floor(normal.maxHit! * 1.25));
    // Old code: no spec; the normal roll against slash -64 nearly always hits.
    expect(spec.expected! / spec.maxHit!).toBeLessThan(0.2 * (normal.expected! / normal.maxHit!));
  });
});

describe('Staff of the Dead Power of Death (wiki: melee damage halved for a minute)', () => {
  it('needs no target, and halves a melee hit while the staff is worn', () => {
    let ctx!: EncounterContext;
    const e = start(wield(11791), SOFT, 1, (c) => (ctx = c));
    e.runTick([SPEC]);
    expect(e.world.player.specEnergy).toBe(0);
    expect(e.snapshot().chat.map((c) => c.text).join()).toMatch(/Spirits of deceased evildoers/);
    const hp0 = e.world.player.skills.hitpoints.current;
    ctx.queueHit({ source: { kind: 'npc', index: 0 }, target: { kind: 'player', pid: 0 }, style: 'melee', maxHit: 40, minHit: 40, prayerTick: 2, applyTick: 2, accuracy: 'always', blockedByPrayer: false, capped: false, label: 't' });
    e.runTick([]);
    // Old code: the spec bar refused, the hit took 40.
    expect(hp0 - e.world.player.skills.hitpoints.current).toBe(20);
  });
});

describe('Burning claws Burning barrage (wiki: three rolls, 25/25/50 splits)', () => {
  it('splits as the wiki examples: 29 -> 7 7 14, 16 -> 7 2 7, 9 -> 1 1 7', () => {
    expect(burningClawSplats(0, 29)).toEqual([7, 7, 14]);
    expect(burningClawSplats(1, 16)).toEqual([7, 2, 7]);
    expect(burningClawSplats(2, 9)).toEqual([1, 1, 7]);
  });

  it('the first roll landing deals 75%..175% of the max in three splats, the big one a tick later', () => {
    // Roll 1 hits (5 > 0); total = floor(0.75 * 40) + 20 = 50.
    const r = weaponHits({ rng: seqRng([5, 0, 20]), att: 10, def: 10, max: 40, baseMax: 40, style: MELEE, extra: weaponExtra(29577), spec: weaponExtra(29577).spec, target: { size: 1, combat: SOFT } })!;
    expect(r.splats.map((x) => [x.damage, x.extraTicks])).toEqual([[12, 0], [12, 0], [25, 1]]);
    const s = hits(run(start(wield(29577)), 4, { 0: [SPEC, pk.attack(0)] }));
    expect(s).toHaveLength(3);
    expect(s[2]!.tick).toBe(s[0]!.tick + 1);
  });
});

describe('Soulreaper axe soul stacks and Behead (wiki)', () => {
  it('gains a stack per attack up to five, each +6% Strength, and Behead spends them', () => {
    const e = start(wield(28338));
    const s = run(e, 40);
    const maxes = attacks(s).map((x) => x.maxHit!);
    expect(me(e).soulStacks).toBe(5);
    // Old code: the same max on every swing.
    expect(maxes[5]!).toBeGreaterThan(maxes[0]!);
    expect(maxes.slice(0, 6)).toEqual([...maxes.slice(0, 6)].sort((a, b) => a - b));
    // Behead consumes all five; the next swing starts over at one.
    let seen = false;
    for (let i = 0; i < 8 && !seen; i++) seen = attacks(run(e, 1, i === 0 ? { 0: [SPEC] } : {})).some((x) => x.seq === 10173);
    expect(seen).toBe(true);
    expect(me(e).soulStacks).toBe(0);
  });

  it('Behead with five stacks: damage 30%..130% of the unboosted max', () => {
    const x = weaponExtra(28338);
    const r = weaponHits({ rng: seqRng([5, 0, 0]), att: 10, def: 10, max: 50, baseMax: 50, style: MELEE, extra: x, spec: x.spec, target: { size: 1, combat: SOFT }, stacks: 5 })!;
    expect(r.splats[0]!.damage).toBe(15);
    const hi = weaponHits({ rng: seqRng([5, 0, 50]), att: 10, def: 10, max: 50, baseMax: 50, style: MELEE, extra: x, spec: x.spec, target: { size: 1, combat: SOFT }, stacks: 5 })!;
    expect(hi.splats[0]!.damage).toBe(65);
  });

  it('stacks decay one every 50 ticks without an attack', () => {
    const e = start(wield(28338));
    run(e, 30);
    me(e).interaction = null;
    const at = me(e).soulStacks;
    run(e, 120, {});
    expect(me(e).soulStacks).toBe(at - 2);
  });
});

describe('Eye of Ayak Soul Rend (wiki: 2x accuracy, 1.3x base max, 5 ticks, drains magic defence)', () => {
  it('spends 5 ticks, hits 1.3x the base max and lowers the magic defence bonus by the damage', () => {
    const WARD: NpcCombat = { ...SOFT, defenceBonus: { ...SOFT.defenceBonus, magic: 500 } };
    const e = start(wield(31113), WARD);
    const s = run(e, 12, { 0: [SPEC, pk.attack(0)] });
    const a = attacks(s);
    // 99 Magic: floor(99 / 3) - 6 = 27; x1.3 = 35.
    expect(a[0]!.maxHit).toBe(35);
    expect(a[1]!.tick - a[0]!.tick).toBe(5);
    const dealt = hits(s).filter((x) => x.tick <= a[1]!.tick).reduce((n, x) => n + x.damage!, 0);
    expect((e.world.npcs[0] as unknown as { magicDefenceDrain: number }).magicDefenceDrain).toBe(dealt);
  });
});

describe('Dragon knife Duality, Crimson kisten Brutal Swing', () => {
  it('Duality throws two knives on one tick with seq 8194 and projectile 699', () => {
    const s = run(start(wield(22804, {}, 1000)), 5, { 0: [SPEC, pk.attack(0)] });
    const h = hits(s);
    expect(h).toHaveLength(2);
    expect(h[0]!.tick).toBe(h[1]!.tick);
    expect(attacks(s)[0]!.seq).toBe(8194);
    expect(weaponExtra(22804).spec?.shot?.projectile).toBe(699);
  });

  it('Brutal Swing: n of 4 rolls landed = (50 + 20n)%..(90 + 20n)% of the max', () => {
    const x = weaponExtra(33631);
    // Rolls: hit, miss, hit, hit = 3 landed -> 110%..150% of 40 = 44..60; damage roll 6 -> 50.
    const r = weaponHits({ rng: seqRng([5, 0, 0, 5, 5, 0, 5, 0, 6]), att: 10, def: 10, max: 40, baseMax: 40, style: MELEE, extra: x, spec: x.spec, target: { size: 1, combat: SOFT } })!;
    expect(r.splats[0]!.damage).toBe(50);
    expect(x.spec?.meleeType).toBe('crush');
  });
});

describe("Zorya's tome and the Blood Moon set", () => {
  it("a landed Zorya's flow makes the next three tome attacks 2 ticks apart, then 3 again", () => {
    const s = run(start(wield(34725)), 20, { 0: [SPEC, pk.attack(0)] });
    const t = attacks(s).map((x) => x.tick);
    // Old code: no spec, every 3 ticks.
    expect(t.slice(0, 6).map((v, i, a) => (i ? v - a[i - 1]! : 0)).slice(1)).toEqual([3, 2, 2, 2, 3]);
  });

  it('Bloodrager: with the full set some macuahuitl attacks come a tick early; without it never', () => {
    const gaps = (l: Loadout) => {
      const t = attacks(run(start(l), 200)).map((x) => x.tick);
      return new Set(t.slice(1).map((v, i) => v - t[i]!));
    };
    const set = { head: one(29028), body: one(29022), legs: one(29025) };
    expect([...gaps(wield(28997))]).toEqual([4]);
    expect(gaps(wield(28997, set)).has(3)).toBe(true);
  });
});

describe('Ancient mace Favour of the War God and the Infernal tecpatl styles', () => {
  it('the mace spec is an ordinary hit (seq 6147) that restores Prayer by the damage dealt', () => {
    tables();
    const sp = weaponExtra(11061).spec!;
    expect([sp.accuracy, sp.damage, sp.anim?.seq, sp.restore]).toEqual([1, 1, 6147, { hp: 0, minHp: 0, prayer: 1, minPrayer: 0, overflow: true }]);
  });

  it('the tecpatl (op 94 2418) fights with Poke, Slash, Pound and Block, not the unarmed punch and kick', () => {
    expect(weaponCategory('Infernal tecpatl', 2418)).toBe('multi_melee');
    expect(STYLES_BY_CATEGORY.multi_melee!.map((x) => [x.name, x.meleeType])).toEqual([['Poke', 'stab'], ['Slash', 'slash'], ['Pound', 'crush'], ['Block', 'slash']]);
    tables();
    expect(weaponExtra(33243).styleSeqs).toEqual([13763, 13763, 13763, 13763]);
  });
});

describe('projectiles and max hits of the staves and thrown weapons that lacked them', () => {
  it('every one has a shot; the uncharged tridents fight as the charged ones', () => {
    tables();
    const shot = (id: number) => shotFor(weaponExtra(id), undefined)?.projectile;
    expect([6522, 22634, 22636, 732, 28773, 29305, 33716, 33790].map(shot)).toEqual([442, 1623, 1620, 192, 2600, 2661, 3987, 3988]);
    expect([22555, 27665, 23898, 23853, 22516, 34725, 11908, 12900].map(shot)).toEqual([2340, 2337, 1720, 1723, 1544, 4427, 1252, 1040]);
    expect(weaponExtra(11908).staffMax?.(99)).toBe(28);
    expect(weaponExtra(12900).staffMax?.(99)).toBe(31);
    expect(weaponExtra(22516).staffMax?.(99)).toBe(15);
  });
});

describe('Volatile nightmare staff Immolate (wiki: a runeless magic hit, 10 tiles, max by Magic level)', () => {
  it('casts from 9 tiles, max 58 at 99 Magic, a magic hit two ticks later', () => {
    const e = start(wield(24424), SOFT, 1, undefined, T(3019, 3010), 1);
    const s = run(e, 8, { 0: [SPEC, pk.attack(0)] });
    const a = attacks(s)[0]!;
    expect(a.maxHit).toBe(58);
    expect(a.seq).toBe(8532);
    const h = hits(s)[0]!;
    expect(h.style).toBe('magic');
    expect(h.tick - a.tick).toBe(2);
    expect(e.world.player.specEnergy).toBe(450);
  });

  it('base max by Magic level: 29 at 50, capped at 58', () => {
    const f = weaponExtra(24424).spec!.magicHit!.max;
    expect([f(1), f(50), f(99)]).toEqual([1, 30, 58]);
    expect(weaponExtra(24424).spec!.accuracy).toBe(1.5);
  });

  it('a normal attack with the staff stays melee (no cast out of reach)', () => {
    const e = start(wield(24424), SOFT, 1, undefined, T(3019, 3010), 1);
    const s = run(e, 3, { 0: [pk.attack(0)] });
    expect(attacks(s)).toHaveLength(0);
  });
});

describe('Dragon battleaxe Rampage (wiki: no attack, four levels -10%, Strength up)', () => {
  it('drops Attack, Defence, Ranged and Magic by a tenth and raises Strength by 10 + a quarter of the drain', () => {
    const e = start(wield(1377));
    const s = run(e, 3, { 0: [SPEC] });
    const k = e.world.player.skills;
    expect([k.attack.current, k.defence.current, k.ranged.current, k.magic.current]).toEqual([90, 90, 90, 90]);
    // 4 x 9 drained: 99 + 10 + 9.
    expect(k.strength.current).toBe(118);
    expect(e.world.player.specEnergy).toBe(0);
    expect(attacks(s)).toHaveLength(0);
  });

  it('leaves a higher Strength alone', () => {
    const e = start(wield(1377));
    me(e).skills.strength.current = 130;
    run(e, 2, { 0: [SPEC] });
    expect(e.world.player.skills.strength.current).toBe(130);
  });
});

describe("Dinh's bulwark (wiki: no attack in Block, 20% less damage taken, Pummel strength from defences)", () => {
  const BLOCK = pk.style(1);
  const hitMe = (c: EncounterContext, at: number) =>
    c.queueHit({ source: { kind: 'npc', index: 0 }, target: { kind: 'player', pid: 0 }, style: 'melee', maxHit: 40, minHit: 40, prayerTick: at, applyTick: at, accuracy: 'always', blockedByPrayer: false, capped: false, label: 't' });

  it('Block makes no attack, Pummel does', () => {
    expect(attacks(run(start(wield(21015)), 6))).not.toHaveLength(0);
    expect(attacks(run(start(wield(21015)), 6, { 0: [BLOCK, pk.attack(0)] }))).toHaveLength(0);
  });

  it('Block cuts an npc hit by 20%, floored; Pummel does not', () => {
    let ctx!: EncounterContext;
    const blocked = start(wield(21015), SOFT, 1, (c) => (ctx = c));
    blocked.runTick([BLOCK]);
    const before = blocked.world.player.skills.hitpoints.current;
    hitMe(ctx, 3);
    run(blocked, 3, {});
    expect(before - blocked.world.player.skills.hitpoints.current).toBe(32);
    const open = start(wield(21015), SOFT, 1, (c) => (ctx = c));
    open.runTick([]);
    const b2 = open.world.player.skills.hitpoints.current;
    hitMe(ctx, 3);
    run(open, 3, {});
    expect(b2 - open.world.player.skills.hitpoints.current).toBe(40);
  });

  it('Pummel adds max(0, (stab + slash + crush + ranged defence - 800) / 12 - 38) to the strength bonus', () => {
    const pummel = STYLES_BY_CATEGORY.bulwark![0]!;
    const block = STYLES_BY_CATEGORY.bulwark![1]!;
    const d = (n: number) => ({ stab: n, slash: n, crush: n, ranged: n });
    expect(pummelStrength('bulwark', pummel, d(314))).toBe(0);
    expect(pummelStrength('bulwark', pummel, d(400))).toBe(28);
    expect(pummelStrength('bulwark', block, d(400))).toBe(0);
    expect(pummelStrength('blunt', pummel, d(400))).toBe(0);
  });
});

describe("Dinh's bulwark Shield Bash (wiki: the target twice, up to 9 others within 5 tiles once, -5% highest offensive level)", () => {
  const STRONG: NpcCombat = { ...SOFT, attack: 1000, strength: 100, ranged: 100, magic: 100 };
  interface Pack { want: number | null; others: number[] }
  const field = (at: [number, number][], combat: NpcCombat = STRONG) => {
    const pack: Pack = { want: null, others: [] };
    const e = createEngine();
    const enc = scripted({
      start: P,
      npc: spawnAt(T(3011, 3008), 5, SOFT),
      onCreate: (c) => {
        for (const [x, y] of at) pack.others.push(c.spawnNpc({ ...spawnAt(T(x, y), 1, combat), boss: false }).index);
      },
      script: (_n, c) => {
        if (pack.want === null) return;
        c.queueHit({ source: { kind: 'npc', index: pack.want }, target: { kind: 'player', pid: 0 }, style: 'melee', maxHit: 1, prayerTick: 1e6, applyTick: 1e6, accuracy: 'roll', blockedByPrayer: false, capped: false, label: 't' });
        pack.want = null;
      },
    });
    e.start({ encounter: enc, options: {}, loadout: wield(21015), collision: createCollisionMap(3000, 3000, 64, 64), items: tables(), assets: NO_ASSETS, seed: 1 });
    return { e, pack };
  };
  const perTarget = (e: ReturnType<typeof start>, ticks: number, packets: Record<number, Parameters<typeof e.runTick>[0]>) => {
    const n = new Map<number, number>();
    for (let i = 0; i < ticks; i++) {
      for (const ev of e.runTick(packets[i] ?? []).events as CombatEvent[]) {
        if (ev.kind === 'hit' && ev.target.kind === 'npc' && ev.source.kind === 'player') n.set(ev.target.index, (n.get(ev.target.index) ?? 0) + 1);
      }
    }
    return n;
  };
  const rollOf = (e: ReturnType<typeof start>, pack: Pack, index: number): number => {
    pack.want = index;
    const a = (e.runTick([]).events as CombatEvent[]).find((x) => x.kind === 'attack' && x.source.kind === 'npc');
    return a?.kind === 'attack' ? a.expected : 0;
  };

  it('is a 1.2x crush roll with two hits, from the Pummel swing', () => {
    tables();
    const sp = weaponExtra(21015).spec!;
    expect([sp.accuracy, sp.meleeType, sp.hits, sp.anim?.seq, sp.shieldBash]).toEqual([1.2, 'crush', 2, 7511, true]);
  });

  it('hits the target twice, each other npc within 5 tiles once, and none beyond', () => {
    const { e } = field([[3014, 3014], [3013, 3010], [3017, 3010]]);
    const n = perTarget(e, 6, { 0: [SPEC, pk.attack(0)] });
    expect(n.get(0)).toBe(2);
    const near = [...n.entries()].filter(([i]) => i !== 0).map(([, c]) => c);
    expect(near).toEqual([1, 1]);
    expect(e.world.player.specEnergy).toBe(500);
  });

  it('takes at most 9 others', () => {
    const { e } = field(Array.from({ length: 12 }, (_, i): [number, number] => [3013 + (i % 4), 3013 + Math.floor(i / 4)]));
    const n = perTarget(e, 6, { 0: [SPEC, pk.attack(0)] });
    expect(n.size).toBe(10);
  });

  it("a hit that deals damage lowers the other's highest offensive level by 5% (Attack 1000 -> 950)", () => {
    const { e, pack } = field([[3014, 3014]]);
    const before = rollOf(e, pack, pack.others[0]!);
    perTarget(e, 5, { 0: [SPEC, pk.attack(0)] });
    const after = rollOf(e, pack, pack.others[0]!);
    expect(after).toBeLessThan(before);
    // (1000 + 9) / (950 + 9) of the roll, to the rounding of the hit chance.
    expect(after / before).toBeGreaterThan(0.93);
    expect(after / before).toBeLessThan(0.97);
  });
});

describe('Twinflame staff second spell (wiki: elemental spells but Strikes and Surges, 40% floored, a tick later, no xp)', () => {
  const WIND_STRIKE = 3273, WIND_BOLT = 3281, FIRE_SURGE = 21879;
  const cast = (spell: number) => ({ t: 0, frameId: 0, kind: 'cast' as const, spell, index: 0 });
  const mage = (weapon: number) => wield(weapon, {}, 1);
  const withRunes = (l: Loadout): Loadout => ({ ...l, runePouch: [one(562), one(556), one(554), one(558), one(21880)].map((s) => ({ ...s, qty: 500 })) });

  it('adds floor(40%) of the first hit one tick after it, for a Bolt', () => {
    const e = start(withRunes(mage(30634)), SOFT, 1, undefined, T(3011, 3010), 1);
    const got: { tick: number; damage: number }[] = [];
    for (let i = 0; i < 8; i++) {
      for (const ev of e.runTick(i === 0 ? [cast(WIND_BOLT)] : []).events as CombatEvent[]) {
        if (ev.kind === 'hit' && ev.target.kind === 'npc' && ev.source.kind === 'player') got.push({ tick: ev.tick, damage: ev.damage });
      }
    }
    expect(got).toHaveLength(2);
    expect(got[1]!.tick).toBe(got[0]!.tick + 1);
    expect(got[1]!.damage).toBe(Math.floor(got[0]!.damage * 0.4));
  });

  it('a Strike, a Surge or another staff gets no second hit', () => {
    const hitsOf = (id: number, spell: number): number => {
      const e = start(withRunes(mage(id)), SOFT, 1, undefined, T(3011, 3010), 1);
      let n = 0;
      for (let i = 0; i < 8; i++) {
        for (const ev of e.runTick(i === 0 ? [cast(spell)] : []).events as CombatEvent[]) n += ev.kind === 'hit' && ev.target.kind === 'npc' && ev.source.kind === 'player' ? 1 : 0;
      }
      return n;
    };
    expect(hitsOf(30634, WIND_STRIKE)).toBe(1);
    expect(hitsOf(30634, FIRE_SURGE)).toBe(1);
    expect(hitsOf(1381, WIND_BOLT)).toBe(1);
  });

  it('the staff casts every 6 ticks, one more than other staves', () => {
    const timer = (id: number): number => {
      const e = start(withRunes(mage(id)), SOFT, 1, undefined, T(3011, 3010), 1);
      e.runTick([cast(WIND_BOLT)]);
      return e.world.player.attackTimer;
    };
    expect(timer(30634)).toBe(timer(1381) + 1);
  });
});

describe('spear Shove (wiki: refused on a target over 1x1)', () => {
  it('on a big target: a message, no energy spent, a normal attack follows', () => {
    const e = start(wield(1249));
    const said: string[] = [];
    const s: Seen[] = [];
    for (let i = 0; i < 4; i++) {
      s.push(...run(e, 1, i === 0 ? { 0: [SPEC, pk.attack(0)] } : {}));
      said.push(...e.snapshot().chat.map((c) => c.text));
    }
    expect(e.world.player.specEnergy).toBe(1000);
    expect(attacks(s)).not.toHaveLength(0);
    expect(said.join()).toMatch(/too large to knock back/);
  });

  it('on a 1x1 target: the energy is spent and no damage is dealt', () => {
    const e = start(wield(1249), SOFT, 1, undefined, T(3011, 3010), 1);
    const s = run(e, 2, { 0: [SPEC, pk.attack(0)] });
    expect(e.world.player.specEnergy).toBe(750);
    expect(hits(s)).toHaveLength(0);
  });
});

describe('Ancient mace Favour of the War God passes the Prayer level', () => {
  it('restores Prayer by the damage dealt, above the base level', () => {
    const e = start(wield(11061));
    const s = run(e, 4, { 0: [SPEC, pk.attack(0)] });
    const dealt = hits(s).reduce((n, x) => n + x.damage!, 0);
    expect(dealt).toBeGreaterThan(0);
    expect(me(e).prayerPoints).toBe(99 + dealt);
  });
});

describe('snapshot npc hitpoints and drained Defence (health bar setting, Defence tracker)', () => {
  it('carries the hitpoints share and the Defence only while a drain holds it down', () => {
    const e = start(wield(4151));
    e.runTick([]);
    const npc = () => e.snapshot().actors.find((a) => a.kind === 'npc')!;
    expect(npc().hpRatio).toBe(1);
    expect(npc().defence).toBeUndefined();
    (e.world.npcs[0] as unknown as { defence: number; hp: number }).defence = 360;
    (e.world.npcs[0] as unknown as { hp: number }).hp = SOFT.hitpoints / 2;
    e.runTick([]);
    expect(npc().hpRatio).toBe(0.5);
    expect(npc().defence).toEqual({ base: SOFT.defence, current: 360 });
  });
});
