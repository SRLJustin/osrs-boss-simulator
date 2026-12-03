import { describe, expect, it } from 'vitest';
import type { Bonuses, ConsumableDef, ItemCombatStats, ItemTables, Loadout } from '../../shared';
import { emptyLoadout } from './encounter';
import { applyPick, boostedLevels, boostGroups, clampLevel, combatLevel, moveItem, setQuantity, setupWarnings, wornTotals } from './loadoutCalc';
import { withAllStats } from './setups';
import { createItemTables } from '../../engine';

const bon = (stab: number, str: number): Bonuses => ({
  attack: { stab, slash: 0, crush: 0, magic: 0, ranged: 0 },
  defence: { stab: 1, slash: 0, crush: 0, magic: 0, ranged: 0 },
  strength: str, rangedStrength: 0, magicDamage: 0, prayer: 1,
});
const combat: Record<number, ItemCombatStats> = {
  4151: { id: 4151, slot: 'weapon', twoHanded: false, bonuses: bon(82, 82), weapon: { speed: 4, range: 1, category: 'whip', styles: [] } },
  20997: { id: 20997, slot: 'weapon', twoHanded: true, bonuses: bon(0, 0), weapon: { speed: 5, range: 10, category: 'bow', styles: [] } },
  11785: { id: 11785, slot: 'weapon', twoHanded: false, bonuses: bon(0, 0), weapon: { speed: 5, range: 8, category: 'crossbow', styles: [] } },
  12954: { id: 12954, slot: 'shield', twoHanded: false, bonuses: bon(0, 0) },
};
const cons: Record<number, ConsumableDef> = {
  385: { id: 385, kind: 'food', heal: 20, next: -1 },
  2444: { id: 2444, kind: 'potion', heal: 0, next: 169, boosts: [{ skill: 'ranged', flat: 4, percent: 10 }] },
  22461: { id: 22461, kind: 'potion', heal: 0, next: -1, boosts: [{ skill: 'ranged', flat: 4, percent: 10 }, { skill: 'defence', flat: 5, percent: 15 }] },
  6685: { id: 6685, kind: 'potion', heal: 0, next: -1, boosts: [{ skill: 'defence', flat: 2, percent: 20 }, { skill: 'ranged', flat: -2, percent: -10 }] },
};
const items: ItemTables = { combat: (id) => combat[id], consumable: (id) => cons[id], ids: () => [] };
const names: Record<number, string> = { 20997: 'Twisted bow', 11785: 'Armadyl crossbow', 11212: 'Dragon arrow', 9244: 'Dragon bolts (e)' };
const nameOf = (id: number) => names[id] ?? `Item ${id}`;
const L = (l: Partial<Loadout>): Loadout => ({ ...emptyLoadout(), ...l });

describe('loadout maths', () => {
  it('computes combat level from base levels', () => {
    expect(combatLevel(emptyLoadout().stats)).toBe(126);
    expect(combatLevel(withAllStats(emptyLoadout(), 1).stats)).toBe(1);
    expect(combatLevel({ ...withAllStats(emptyLoadout(), 1).stats, hitpoints: 10 })).toBe(3);
  });

  it('clamps typed levels to 1..99', () => {
    expect(clampLevel(150)).toBe(99);
    expect(clampLevel(0)).toBe(1);
    expect(clampLevel(Number('x'))).toBe(1);
    expect(clampLevel(42.6)).toBe(43);
  });

  it('shows start boosts: the best boost per skill, drains after', () => {
    const s = emptyLoadout().stats;
    expect(boostedLevels(s, [2444], items).ranged).toBe(112);
    expect(boostedLevels(s, [2444, 22461], items).ranged).toBe(112);
    expect(boostedLevels(s, [22461], items).defence).toBe(118);
    const brewed = boostedLevels(s, [2444, 6685], items);
    expect(brewed.ranged).toBe(112 - 2 - 11);
    expect(brewed.attack).toBe(99);
  });

  it('sums worn bonuses and flags items with no data', () => {
    const t = wornTotals(L({ equipment: { weapon: { id: 4151, qty: 1 }, head: { id: 1, qty: 1 } } }), items);
    expect(t.bonuses.attack.stab).toBe(82);
    expect(t.bonuses.strength).toBe(82);
    expect(t.speed).toBe(4);
    expect(t.unknown).toEqual(['head']);
  });

  it('warns about a 2h with a shield, a crossbow without bolts, unknown items and no food', () => {
    const w = setupWarnings(L({ equipment: { weapon: { id: 20997, qty: 1 }, shield: { id: 12954, qty: 1 }, ammo: { id: 11212, qty: 100 } } }), items, nameOf);
    expect(w.map((x) => x.text)).toEqual(['Two-handed weapon with a shield', 'Dragon arrow: stats unknown, counts as 0', 'No food in inventory']);
    const x = setupWarnings(L({ equipment: { weapon: { id: 11785, qty: 1 } }, inventory: [{ id: 385, qty: 1 }, ...new Array(27).fill(null)] }), items, nameOf);
    expect(x).toEqual([{ slot: 'ammo', text: 'Crossbow has no bolts' }]);
    // Brews count as food (the real table's brew: a hitpoints boost, no heal).
    const real = createItemTables();
    expect(real.consumable(6685)?.heal ?? 0).toBe(0);
    const brew = setupWarnings(L({ inventory: [{ id: 6685, qty: 1 }, ...new Array(27).fill(null)] }), real, nameOf);
    expect(brew.map((x) => x.text)).not.toContain('No food in inventory');
  });

  it('does not throw on a weapon with no category', () => {
    const odd: ItemTables = { ...items, combat: (id) => (id === 1 ? ({ id, slot: 'weapon', twoHanded: false, bonuses: bon(0, 0), weapon: { speed: 4, range: 1 } } as unknown as ItemCombatStats) : undefined) };
    expect(() => setupWarnings(L({ equipment: { weapon: { id: 1, qty: 1 } } }), odd, nameOf)).not.toThrow();
  });

  it('equips a pick into its slot and drops the shield for a two-handed weapon', () => {
    const l = L({ equipment: { shield: { id: 12954, qty: 1 } } });
    const r = applyPick(l, { id: 20997, slot: 'weapon', twoHanded: true }, null, false);
    expect(r.loadout.equipment).toEqual({ weapon: { id: 20997, qty: 1 } });
    expect(r.note).toBe('Shield removed: two-handed weapon');
  });

  it('puts consumables and shift-picks in the target or first empty inventory slot, keeping a same-item qty', () => {
    const inv = [{ id: 385, qty: 1 }, null, ...new Array(26).fill(null)];
    const a = applyPick(L({ inventory: inv }), { id: 2444, slot: null, twoHanded: false }, null, false);
    expect(a.loadout.inventory[1]).toEqual({ id: 2444, qty: 1 });
    const b = applyPick(L({ inventory: inv }), { id: 4151, slot: 'weapon', twoHanded: false }, { kind: 'inventory', index: 5 }, false);
    expect(b.loadout.inventory[5]).toEqual({ id: 4151, qty: 1 });
    expect(b.loadout.equipment.weapon).toBeUndefined();
    const c = applyPick(L({ equipment: { ammo: { id: 11212, qty: 500 } } }), { id: 11212, slot: 'ammo', twoHanded: false }, { kind: 'equip', slot: 'ammo' }, false);
    expect(c.loadout.equipment.ammo).toEqual({ id: 11212, qty: 500 });
    const full = applyPick(L({ inventory: new Array(28).fill({ id: 385, qty: 1 }) }), { id: 2444, slot: null, twoHanded: false }, null, false);
    expect(full.note).toBe('Inventory is full');
  });

  it('sets quantities and moves items between worn and inventory', () => {
    const l = L({ equipment: { ammo: { id: 11212, qty: 1 } } });
    expect(setQuantity(l, { kind: 'equip', slot: 'ammo' }, 2500).equipment.ammo).toEqual({ id: 11212, qty: 2500 });
    expect(setQuantity(l, { kind: 'equip', slot: 'ammo' }, 0).equipment.ammo).toBeUndefined();
    const moved = moveItem(l, { kind: 'equip', slot: 'ammo' }, () => 'ammo');
    expect(moved.equipment.ammo).toBeUndefined();
    expect(moved.inventory[0]).toEqual({ id: 11212, qty: 1 });
    const back = moveItem(moved, { kind: 'inventory', index: 0 }, () => 'ammo');
    expect(back.equipment.ammo).toEqual({ id: 11212, qty: 1 });
    expect(back.inventory[0]).toBeNull();
  });
});

describe('boost preview list', () => {
  const sc = [{ skill: 'attack', flat: 5, percent: 15 }, { skill: 'strength', flat: 5, percent: 15 }, { skill: 'defence', flat: 5, percent: 15 }] as const;
  const pot: Record<number, ConsumableDef> = {
    12695: { id: 12695, kind: 'potion', heal: 0, next: 12697, boosts: sc },
    12697: { id: 12697, kind: 'potion', heal: 0, next: -1, boosts: sc },
    23685: { id: 23685, kind: 'potion', heal: 0, next: -1, boosts: sc },
    2444: { id: 2444, kind: 'potion', heal: 0, next: -1, boosts: [{ skill: 'ranged', flat: 4, percent: 10 }] },
    11951: { id: 11951, kind: 'barbarian_mix', heal: 6, next: -1, boosts: [{ skill: 'ranged', flat: 4, percent: 10 }] },
    2440: { id: 2440, kind: 'potion', heal: 0, next: -1, boosts: [{ skill: 'strength', flat: 5, percent: 15 }] },
    385: { id: 385, kind: 'food', heal: 20, next: -1 },
  };
  const pn: Record<number, string> = {
    12695: 'Super combat potion(4)', 12697: 'Super combat potion(3)', 23685: 'Divine super combat potion(4)',
    2444: 'Ranging potion(4)', 11951: 'Ranging mix(2)', 2440: 'Super strength(4)', 385: 'Shark',
  };
  const t: ItemTables = { combat: () => undefined, consumable: (id) => pot[id], ids: () => Object.keys(pot).map(Number) };

  it('gives one row per level effect, named after the plain potion, so the full item index stays short', () => {
    const g = boostGroups(t, (id) => pn[id]!);
    expect(g.map((x) => x.label)).toEqual(['Super combat potion', 'Super strength', 'Ranging potion']);
    expect(g.find((x) => x.label === 'Super combat potion')).toEqual({ id: 12695, label: 'Super combat potion', also: ['Divine super combat potion'] });
    expect(g.find((x) => x.label === 'Ranging potion')!.also).toEqual(['Ranging mix']);
  });
});
