import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../content';
import { runeSupply, wornOff, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import {
  BANK, bankFit, bankSections, bankTabOf, depositInventory, depositWorn, deposit, encounterLoadouts, inBankTab, INVENTORY_FULL, loadoutItemIds,
  shownLine, STACK_ALL, takeOff, wear, withdraw, withdrawAmount, type WearRules,
} from './bank';
import { BANK_CSS } from './bankCss';
import { RUNE_ENTRIES, search, type CatalogueEntry } from './catalogue';
import { emptyLoadout } from './encounter';
import { withPouch } from './magicSetup';
import type { SavedLoadout } from './savedLoadouts';

const SHARK = { id: 385, stackable: false };
const AIR = { id: 556, stackable: true };
const TBOW = 20997;
const WHIP = 4151;
const DEFENDER = 12954;
const BOLTS = 21944;
const POUCH = 12791;

const SLOTS: Record<number, EquipSlot> = { [TBOW]: 'weapon', [WHIP]: 'weapon', [DEFENDER]: 'shield', [BOLTS]: 'ammo' };
const rules: WearRules = { slotOf: (id) => SLOTS[id] ?? null, isTwoHanded: (id) => id === TBOW };

const filled = (n: number, id = 1): Loadout => ({ ...emptyLoadout(), inventory: Array.from({ length: 28 }, (_, i) => (i < n ? { id, qty: 1 } : null)) });
const used = (l: Loadout): number => l.inventory.filter(Boolean).length;
const eq = (o: Partial<Record<EquipSlot, ItemStack>>, l: Loadout = emptyLoadout()): Loadout => ({ ...l, equipment: o });

describe('bank withdraw', () => {
  it('takes 1 / 5 / 10 / X into the first free slots, All filling every free one', () => {
    expect(used(withdraw(emptyLoadout(), SHARK, 1).loadout)).toBe(1);
    expect(used(withdraw(emptyLoadout(), SHARK, 5).loadout)).toBe(5);
    expect(used(withdraw(filled(3), SHARK, 10).loadout)).toBe(13);
    expect(withdraw(filled(3), SHARK, 10).loadout.inventory[3]).toEqual({ id: 385, qty: 1 });
    expect(used(withdraw(filled(3), SHARK, withdrawAmount('x', 14)).loadout)).toBe(17);
    const all = withdraw(filled(6), SHARK, 'all');
    expect(all.added).toBe(22);
    expect(all.note).toBeNull();
    expect(used(all.loadout)).toBe(28);
  });

  it('says the inventory is full when nothing fits, or fewer than asked', () => {
    const full = filled(28);
    const r = withdraw(full, SHARK, 1);
    expect(r.loadout).toBe(full);
    expect(r.note).toBe(INVENTORY_FULL);
    const part = withdraw(filled(25), SHARK, 5);
    expect(part.added).toBe(3);
    expect(part.note).toBe(INVENTORY_FULL);
  });

  it('puts a stackable in one slot and adds later withdrawals to that stack, even with the inventory full', () => {
    let l = withdraw(filled(2), AIR, 10).loadout;
    expect(l.inventory[2]).toEqual({ id: 556, qty: 10 });
    l = withdraw(l, AIR, 'all').loadout;
    expect(l.inventory[2]).toEqual({ id: 556, qty: 10 + STACK_ALL });
    expect(used(l)).toBe(3);
    const full = { ...filled(27), inventory: [...filled(27).inventory.slice(0, 27), { id: 556, qty: 5 }] };
    expect(withdraw(full, AIR, 5).loadout.inventory[27]).toEqual({ id: 556, qty: 10 });
    expect(withdraw(filled(28), AIR, 5).note).toBe(INVENTORY_FULL);
  });
});

describe('bank wear and take off', () => {
  it('uses the engine wear rule: a two-handed weapon takes the shield off, a shield a two-handed weapon, ammo stacks', () => {
    const worn = { weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 }, ammo: { id: BOLTS, qty: 50 } };
    expect(wornOff(worn, TBOW, 'weapon', true, rules.isTwoHanded)).toEqual(['weapon', 'shield']);
    expect(wornOff({ weapon: { id: TBOW, qty: 1 } }, DEFENDER, 'shield', false, rules.isTwoHanded)).toEqual(['shield', 'weapon']);
    expect(wornOff(worn, BOLTS, 'ammo', false, rules.isTwoHanded)).toBe('stack');
  });

  it('wears from the bank; what came off goes to the inventory', () => {
    const r = wear(eq({ weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 } }), { kind: 'bank', id: TBOW, qty: 1 }, rules);
    expect(r.loadout.equipment).toEqual({ weapon: { id: TBOW, qty: 1 } });
    expect(r.loadout.inventory.slice(0, 2)).toEqual([{ id: WHIP, qty: 1 }, { id: DEFENDER, qty: 1 }]);
    expect(r.note).toBeNull();
  });

  it('wears from an inventory slot, the old item taking that slot first', () => {
    const l = eq({ weapon: { id: TBOW, qty: 1 } }, { ...filled(28), inventory: [...filled(27).inventory.slice(0, 27), { id: DEFENDER, qty: 1 }] });
    const r = wear(l, { kind: 'inventory', index: 27 }, rules);
    expect(r.loadout.equipment).toEqual({ shield: { id: DEFENDER, qty: 1 } });
    expect(r.loadout.inventory[27]).toEqual({ id: TBOW, qty: 1 });
    expect(r.banked).toBe(0);
  });

  it('banks what came off when the inventory has no room', () => {
    const r = wear(eq({ weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 } }, filled(28)), { kind: 'bank', id: TBOW, qty: 1 }, rules);
    expect(r.loadout.equipment).toEqual({ weapon: { id: TBOW, qty: 1 } });
    expect(r.banked).toBe(2);
    expect(r.note).toMatch(/full/);
    const s = wear(eq({ weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 } }, filled(28, TBOW)), { kind: 'inventory', index: 4 }, rules);
    expect(s.loadout.inventory[4]).toEqual({ id: WHIP, qty: 1 });
    expect(s.banked).toBe(1);
  });

  it('stacks worn ammo and refuses what cannot be worn', () => {
    const r = wear(eq({ ammo: { id: BOLTS, qty: 50 } }), { kind: 'bank', id: BOLTS, qty: 100 }, rules);
    expect(r.loadout.equipment.ammo).toEqual({ id: BOLTS, qty: 150 });
    const l = filled(1, 385);
    expect(wear(l, { kind: 'inventory', index: 0 }, rules).loadout).toBe(l);
  });

  it('takes a worn item off into the inventory, joining a stack, or to the bank when full', () => {
    const l = eq({ weapon: { id: WHIP, qty: 1 }, ammo: { id: BOLTS, qty: 50 } }, { ...filled(1), inventory: [{ id: BOLTS, qty: 10 }, ...filled(1).inventory.slice(1)] });
    const a = takeOff(l, 'ammo', (id) => id === BOLTS).loadout;
    expect(a.inventory[0]).toEqual({ id: BOLTS, qty: 60 });
    expect(a.equipment.ammo).toBeUndefined();
    const b = takeOff(l, 'weapon', () => false).loadout;
    expect(b.inventory[1]).toEqual({ id: WHIP, qty: 1 });
    const c = takeOff(eq({ weapon: { id: WHIP, qty: 1 } }, filled(28)), 'weapon', () => false);
    expect(c.loadout.equipment.weapon).toBeUndefined();
    expect(used(c.loadout)).toBe(28);
    expect(c.note).toMatch(/bank/);
  });
});

describe('bank deposits', () => {
  it('puts back one slot, the whole inventory or every worn item', () => {
    const l = eq({ weapon: { id: WHIP, qty: 1 } }, filled(5));
    expect(used(deposit(l, 2))).toBe(4);
    expect(deposit(l, 2).inventory[2]).toBeNull();
    expect(used(depositInventory(l))).toBe(0);
    expect(depositInventory(l).inventory).toHaveLength(28);
    expect(depositInventory(l).equipment).toEqual(l.equipment);
    expect(depositWorn(l).equipment).toEqual({});
    expect(depositWorn(l).inventory).toEqual(l.inventory);
  });

  it('keeps the rune pouch runes through a deposit and a new withdrawal, and spells still see them', () => {
    let l = withdraw(emptyLoadout(), { id: POUCH, stackable: false }, 1).loadout;
    l = withPouch(l, [{ id: 560, qty: 1000 }, { id: 565, qty: 2000 }], 3);
    const at = l.inventory.findIndex((s) => s?.id === POUCH);
    l = deposit(l, at);
    expect(l.inventory.some((s) => s?.id === POUCH)).toBe(false);
    l = withdraw(l, { id: POUCH, stackable: false }, 1).loadout;
    expect(l.runePouch).toEqual([{ id: 560, qty: 1000 }, { id: 565, qty: 2000 }]);
    l = withdraw(l, AIR, 50).loadout;
    const supply = runeSupply(l.equipment, l.inventory, l.runePouch ?? []);
    expect([supply.counts.get(560), supply.counts.get(565), supply.counts.get(556)]).toEqual([1000, 2000, 50]);
  });
});

describe('bank items', () => {
  it('lists in "In loadouts" every item of every registered encounter preset, variants included, and saved loadouts', () => {
    const saved: SavedLoadout = { name: 'Mine', equipment: { ring: { id: 99999, qty: 1 } }, inventory: [], runePouch: [{ id: 30843, qty: 5 }] };
    const ids = loadoutItemIds([...encounterLoadouts(ENCOUNTERS.map((e) => e.info)), saved]);
    expect(ids.has(99999) && ids.has(30843)).toBe(true);
    for (const e of ENCOUNTERS) {
      const presets = [...e.info.presets, ...(e.info.variants?.list.flatMap((v) => v.presets) ?? [])];
      for (const p of presets) {
        for (const s of [...Object.values(p.equipment), ...p.inventory, ...(p.runePouch ?? [])]) if (s) expect(ids.has(s.id), `${e.info.id} ${p.name} ${s.id}`).toBe(true);
      }
    }
  });

  const entry = (id: number, name: string, category: CatalogueEntry['category'], slot: CatalogueEntry['slot'] = null): CatalogueEntry =>
    ({ id, name, base: name, variant: '', category, slot, twoHanded: false, stackable: false, known: true, detail: '', words: [name.toLowerCase()], norm: name.toLowerCase() });

  it('sorts the catalogue into Food, Potions, Runes and Gear by its own categories', () => {
    expect(bankTabOf(entry(385, 'Shark', 'food'))).toBe('food');
    expect(bankTabOf(entry(2444, 'Ranging potion(4)', 'potion'))).toBe('potions');
    for (const r of RUNE_ENTRIES) expect(bankTabOf(r)).toBe('runes');
    for (const c of ['weapon', 'armour', 'jewellery', 'gloves', 'boots', 'ammo'] as const) expect(bankTabOf(entry(1, 'x', c, 'head'))).toBe('gear');
    expect(inBankTab(entry(385, 'Shark', 'food'), 'all')).toBe(true);
    expect(inBankTab(entry(385, 'Shark', 'food'), 'gear')).toBe(false);
  });

  it('splits a search into the two sections in search order and counts what is shown', () => {
    const cat = [entry(385, 'Shark', 'food'), entry(WHIP, 'Abyssal whip', 'weapon', 'weapon'), entry(6685, 'Saradomin brew(4)', 'potion')];
    const res = search(cat, '', { category: 'all', slot: null }).entries;
    const s = bankSections(res, 'all', new Set([WHIP]));
    expect(s.inLoadouts.map((e) => e.id)).toEqual([WHIP]);
    expect(s.rest.map((e) => e.id)).toEqual([385, 6685, ...RUNE_ENTRIES.map((e) => e.id).sort((a, b) => a - b)]);
    const runes = bankSections(search(cat, 'rune', { category: 'all', slot: null }).entries, 'runes', new Set());
    expect(runes.rest.length).toBe(RUNE_ENTRIES.length);
    expect(bankSections(res, 'food', new Set([WHIP])).rest.map((e) => e.id)).toEqual([385]);
    expect(shownLine(321, 4412)).toBe('321 of 4,412 shown. Search or pick a tab to narrow.');
    expect(shownLine(12, 4412)).toBe('12 of 4,412 shown.');
  });
});

describe('bank fit', () => {
  it.each([[1280, 720], [1600, 900], [1920, 1080]])('fits %ix%i: both side columns whole, the grid at least 8 rows', (w, hgt) => {
    const f = bankFit(w, hgt);
    expect(f.modalW).toBeLessThanOrEqual(w - 32);
    expect(BANK.leftNeed).toBeLessThanOrEqual(f.columnH);
    expect(BANK.rightNeed).toBeLessThanOrEqual(f.columnH);
    expect(f.gridRows).toBeGreaterThanOrEqual(8);
    expect(f.gridCols).toBeGreaterThanOrEqual(14);
  });

  it('narrows the grid, never the side columns, down to 1000 px wide', () => {
    const f = bankFit(1000, 720);
    expect(f.modalW).toBe(968);
    expect(f.gridCols).toBeGreaterThanOrEqual(9);
    expect(BANK.leftNeed).toBeLessThanOrEqual(f.columnH);
  });

  it('lays the CSS out from the fit model, with only the grid scrolling', () => {
    expect(BANK_CSS).toContain(`grid-template-columns: ${BANK.side}px minmax(0, 1fr) ${BANK.side}px`);
    expect(BANK_CSS).toMatch(/\.bcol \{[^}]*overflow: hidden;/);
    expect(BANK_CSS).toMatch(/\.bgrid \{[^}]*overflow-y: auto;/);
    expect(BANK_CSS).not.toMatch(/gradient|box-shadow/);
  });
});
