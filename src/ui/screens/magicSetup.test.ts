import { describe, expect, it } from 'vitest';
import { castProblem, COMBAT_SPELLS, payRunes, runeSupply, spellRow, type ItemStack, type ItemTables, type Loadout } from '../../shared';
import { CATEGORIES, RUNE_ENTRIES, search, searchRunes } from './catalogue';
import { SETUP_CSS } from './setupCss';
import { autocastChoices, normalisePouch, POUCH_MAX, POUCH_RUNES, pouchTypes, runeLabel, withAutocast, withPouch, withSpellbook } from './magicSetup';
import { exportSetup, importSetup, unknownIds } from './setups';

const s = (id: number, qty: number): ItemStack => ({ id, qty });
const base = { name: 'T', equipment: {}, inventory: Array(28).fill(null), stats: {}, unlocks: { deadeyeMysticVigour: false } } as unknown as Loadout;
const none: ItemTables = { combat: () => undefined, consumable: () => undefined, ids: () => [] };

describe('rune pouch editing', () => {
  it('keeps up to four rune types, each 1..16000, a repeated rune merged', () => {
    expect(normalisePouch([s(565, 99999), s(560, 5), s(565, 1), s(554, 3), s(555, 1), s(556, 1)])).toEqual([s(565, POUCH_MAX), s(560, 5), s(554, 3), s(555, 1)]);
  });

  it('drops non-runes and empty rows but keeps combination runes (wiki loadouts hold dust, steam, aether)', () => {
    expect(normalisePouch([s(4151, 1), s(4695, 10), s(560, 0), s(560, 7)])).toEqual([s(4695, 10), s(560, 7)]);
    expect(POUCH_RUNES).toHaveLength(23);
    expect(runeLabel(4696)).toBe('Dust rune');
    expect(runeLabel(556)).toBe('Air rune');
  });

  it('a combination rune in the pouch casts for each of its runes', () => {
    const sup = runeSupply({}, base.inventory, [s(4694, 10), s(560, 1)]);
    expect(sup.counts.get(554)).toBe(10);
    expect(sup.counts.get(555)).toBe(10);
  });

  it('an empty pouch removes the field; a filled one sets it', () => {
    const filled = withPouch(base, [s(560, 10)]);
    expect(filled.runePouch).toEqual([s(560, 10)]);
    expect(withPouch(filled, []).runePouch).toBeUndefined();
  });

  it('holds 3 rune types in the plain pouch and 4 in the divine one', () => {
    const four = [s(560, 1), s(565, 1), s(555, 1), s(556, 1)];
    expect(pouchTypes(12791)).toBe(3);
    expect(pouchTypes(27281)).toBe(4);
    expect(withPouch(base, four, pouchTypes(12791)).runePouch).toEqual(four.slice(0, 3));
    expect(withPouch(base, four, pouchTypes(27281)).runePouch).toEqual(four);
  });

  it('survives an Inventory Setups export and import', () => {
    const l = withPouch({ ...base, inventory: [s(12791, 1), ...Array(27).fill(null)] }, [s(560, 16000), s(565, 16000), s(555, 16000), s(556, 16000)]);
    const back = importSetup(exportSetup(l), base);
    expect(back?.runePouch).toEqual(l.runePouch);
  });

  it('pouch runes cast a spell', () => {
    const l = withPouch(base, [s(560, 4), s(565, 2), s(555, 6)]);
    const row = spellRow(4651)!;
    const sup = runeSupply({}, l.inventory, l.runePouch ?? []);
    expect(castProblem(row, 99, sup, {})).toBeNull();
    const pouch = (l.runePouch ?? []).map((x) => ({ ...x }));
    payRunes(row, sup, [...l.inventory] as (ItemStack | null)[], pouch);
    expect(pouch.find((x) => x.id === 560)?.qty ?? 0).toBe(0);
  });
});

describe('runes in the catalogue', () => {
  it('lists every base rune, the combination runes and both pouches', () => {
    const ids = RUNE_ENTRIES.map((e) => e.id);
    for (const id of [554, 556, 560, 565, 566, 9075, 21880, 4695, 30843, 12791, 27281]) expect(ids).toContain(id);
    expect(RUNE_ENTRIES.find((e) => e.id === 556)).toMatchObject({ name: 'Air rune', stackable: true, slot: null });
    expect(RUNE_ENTRIES.find((e) => e.id === 12791)).toMatchObject({ name: 'Rune pouch', stackable: false });
  });

  it('is found by name, by the Runes chip and under All items, never for a worn slot', () => {
    expect(search([], 'death rune', { category: 'all', slot: null }).entries.map((e) => e.id)).toEqual([560]);
    expect(search([], 'pouch', { category: 'all', slot: 'inventory' }).entries.map((e) => e.id).sort()).toEqual([12791, 27281]);
    expect(search([], '', { category: 'rune', slot: null }).entries).toHaveLength(RUNE_ENTRIES.length);
    expect(search([], '', { category: 'weapon', slot: null }).entries).toHaveLength(0);
    expect(searchRunes('air', { category: 'all', slot: 'weapon' })).toEqual([]);
  });

  it('is not an unknown item on import', () => {
    expect(unknownIds({ ...base, inventory: [s(556, 100), s(12791, 1), s(4695, 5), ...Array(25).fill(null)] }, none)).toEqual([]);
  });
});

describe('setup fit', () => {
  it('the four player tabs share the row (no fixed width) and the chips stay one row', () => {
    expect(SETUP_CSS).toMatch(/\.tabs button \{ flex: 1 1 0; min-width: 0;/);
    expect(CATEGORIES).toHaveLength(10);
  });
});

describe('spellbook and autocast choice', () => {
  const staff = { ...base, equipment: { weapon: s(4675, 1) } } as Loadout;

  it('offers the book\'s spells to a staff and drops an autocast of another book', () => {
    const ancient = withSpellbook(staff, 'ancient');
    expect(autocastChoices(ancient, 'staff')).toContain(4651);
    expect(autocastChoices(ancient, 'staff').every((id) => COMBAT_SPELLS.get(id)?.book === 'ancient')).toBe(true);
    const casting = withAutocast(ancient, 4651);
    expect(casting.autocast).toEqual({ spell: 4651, defensive: false });
    expect(withSpellbook(casting, 'standard').autocast).toBeUndefined();
    expect(withSpellbook(casting, 'ancient').autocast?.spell).toBe(4651);
    expect(withAutocast(casting, null).autocast).toBeUndefined();
  });

  it('offers nothing without a staff', () => {
    expect(autocastChoices(base, null)).toEqual([]);
    expect(autocastChoices(staff, 'bow')).toEqual([]);
  });
});
