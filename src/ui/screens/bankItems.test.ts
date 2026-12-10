import { describe, expect, it } from 'vitest';
import { createItemTables } from '../../engine/items/table';
import type { Bonuses } from '../../shared';
import {
  BANK_GROUPS, BANK_TABS, bankFacts, bankGroupOf, bankList, buildBankIndex, groupTab, hiddenVariants, HIDE_RULES, rankScore, shownLine, type BankFacts, type VariantItem,
} from './bankItems';
import { parseDrop, slotFilter } from './bankScreen';
import { asExternal, nameWords, normalise, RUNE_ENTRIES, searchExternal, type CatalogueEntry } from './catalogue';

const tables = createItemTables();
const handEntries = searchExternal(asExternal(tables)!, tables, '', { category: 'all', slot: null }, new Map()).entries;

const ZERO = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 };
const bonus = (o: Partial<{ attack: Partial<typeof ZERO>; defence: Partial<typeof ZERO>; strength: number; rangedStrength: number; magicDamage: number; prayer: number }>): Bonuses => ({
  attack: { ...ZERO, ...o.attack }, defence: { ...ZERO, ...o.defence }, strength: o.strength ?? 0, rangedStrength: o.rangedStrength ?? 0, magicDamage: o.magicDamage ?? 0, prayer: o.prayer ?? 0,
});
const entry = (id: number, name: string, category: CatalogueEntry['category'], slot: CatalogueEntry['slot'] = null, stackable = false): CatalogueEntry =>
  ({ id, name, base: name, variant: '', category, slot, twoHanded: false, stackable, known: true, detail: '', words: nameWords(name), norm: normalise(name) });
const NONE: BankFacts = { weaponCategory: null, bonuses: null, consumable: null };

describe('item sections', () => {
  it('puts every catalogue item in exactly one known group, in tab order', () => {
    const ids = new Set<string>();
    for (const e of [...handEntries, ...RUNE_ENTRIES]) {
      const g = bankGroupOf(e, bankFacts(tables, e.id));
      expect(BANK_GROUPS.some((x) => x.id === g), e.name).toBe(true);
      ids.add(g);
    }
    expect(BANK_TABS.map((t) => t.id)).toEqual(['all', 'weapons', 'ammo', 'armour', 'runes', 'potions', 'food', 'other']);
    // Groups run in tab order, so "All" lists the tabs' sections in the tabs' order.
    const tabsInOrder = BANK_GROUPS.map((g) => groupTab(g.id)).filter((t, i, a) => a.indexOf(t) === i);
    expect(tabsInOrder).toEqual(BANK_TABS.slice(1).map((t) => t.id));
    for (const r of RUNE_ENTRIES) expect(bankGroupOf(r, NONE)).toBe('runes');
  });

  it('sorts weapons by combat interface, ammo and thrown weapons by name, armour by slot', () => {
    const w = (name: string, cat: string | null, b: Bonuses | null = null, stack = false) => bankGroupOf(entry(1, name, 'weapon', 'weapon', stack), { weaponCategory: cat, bonuses: b });
    expect(w('Abyssal whip', 'whip')).toBe('melee');
    expect(w('Twisted bow', 'bow')).toBe('ranged');
    expect(w('Tonalztics of Ralos', 'thrown')).toBe('ranged');
    expect(w("Tumeken's shadow", 'powered_staff')).toBe('magic');
    expect(w('Dragon dart', 'thrown', null, true)).toBe('thrown');
    expect(w('Red chinchompa', 'chinchompa', null, true)).toBe('chinchompas');
    expect(w("Pharaoh's sceptre", 'polestaff', bonus({ attack: { crush: 12, magic: 20 } }))).toBe('magic');
    expect(w('Dragon cane', 'polestaff', bonus({ attack: { crush: 40 } }))).toBe('melee');
    const a = (name: string) => bankGroupOf(entry(1, name, 'ammo', 'ammo', true), NONE);
    expect([a('Dragon arrow'), a('Dragon bolts (e)'), a('Dragon javelin'), a("Rada's blessing 4")]).toEqual(['arrows', 'bolts', 'javelins', 'ammo']);
    expect(bankGroupOf(entry(1, 'Amulet of fury', 'jewellery', 'amulet'), NONE)).toBe('neck');
    expect(bankGroupOf(entry(1, 'Dragon defender', 'armour', 'shield'), NONE)).toBe('shield');
    expect(bankGroupOf(entry(1, 'Shark', 'food'), NONE)).toBe('food');
    expect(bankGroupOf(entry(1, 'Blackstone fragment', 'other'), NONE)).toBe('other');
  });
});

describe('variant rules', () => {
  const v = (id: number, name: string, statKey = 'same', group: VariantItem['group'] = 'body'): VariantItem => ({ id, name, statKey, group });
  const hide = (list: VariantItem[]) => Object.fromEntries([...hiddenVariants(list)].map(([id, r]) => [list.find((x) => x.id === id)!.name, r]));

  it('hides locked, uncharged, degraded and broken copies', () => {
    expect(hide([v(1, 'Dragon defender'), v(2, 'Dragon defender (l)'), v(3, 'Scythe of Vitur (uncharged)'), v(4, 'Tome of Fire (empty)'), v(5, 'Bow of Faerdhinen (inactive)'),
      v(6, "Ahrim's hood"), v(7, "Ahrim's hood 50"), v(8, "Ahrim's hood 0"), v(9, 'Crystal bow 7/10'), v(10, 'Ghost buster 500')])).toEqual({
      'Dragon defender (l)': 'locked', 'Scythe of Vitur (uncharged)': 'uncharged', 'Tome of Fire (empty)': 'uncharged', 'Bow of Faerdhinen (inactive)': 'uncharged',
      "Ahrim's hood 50": 'degraded', "Ahrim's hood 0": 'degraded', 'Crystal bow 7/10': 'degraded',
    });
  });

  it('keeps the highest dose or charge and hides the bare name when numbered ones exist', () => {
    const r = hide([v(1, 'Saradomin brew(4)', 'a', 'potions'), v(2, 'Saradomin brew(3)', 'a', 'potions'), v(3, 'Amulet of glory'), v(4, 'Amulet of glory(6)'), v(5, 'Amulet of glory(1)'), v(6, 'Super restore(1)', 'a', 'potions')]);
    expect(r).toEqual({ 'Saradomin brew(3)': 'dose', 'Amulet of glory': 'dose', 'Amulet of glory(1)': 'dose' });
  });

  it('keeps only the strongest poison, and a cosmetic tag only when the plain item has the same stats', () => {
    expect(hide([v(1, 'Dragon dagger'), v(2, 'Dragon dagger(p)'), v(3, 'Dragon dagger(p+)'), v(4, 'Dragon dagger(p++)'), v(5, 'Rune knife(p)')])).toEqual({ 'Dragon dagger(p)': 'poison', 'Dragon dagger(p+)': 'poison' });
    const r = hide([v(1, 'Rune platebody'), v(2, 'Rune platebody (g)'), v(3, 'Amulet of fury'), v(4, 'Amulet of fury (or)'), v(5, 'Rune kiteshield'), v(6, 'Rune kiteshield (t)', 'other'),
      v(7, 'Opal bolts'), v(8, 'Opal bolts (e)'), v(9, 'Salve amulet(i)'), v(10, 'Salve amulet'), v(11, 'Masori body (f)'), v(12, 'Twisted hat (t1)')]);
    expect(r).toEqual({ 'Rune platebody (g)': 'cosmetic', 'Amulet of fury (or)': 'cosmetic' });
    expect(HIDE_RULES.map((x) => x.id)).toEqual(['locked', 'uncharged', 'degraded', 'dose', 'poison', 'cosmetic']);
  });
});

describe('item order and the grid list', () => {
  const rows = [
    entry(1, 'Bronze sword', 'weapon', 'weapon'), entry(2, 'Abyssal whip', 'weapon', 'weapon'), entry(3, 'Ghrazi rapier', 'weapon', 'weapon'),
    entry(4, 'Shark', 'food'), entry(5, 'Manta ray', 'food'), entry(6, 'Saradomin brew(4)', 'potion'), entry(7, 'Saradomin brew(3)', 'potion'),
    entry(8, 'Rune platebody', 'armour', 'body'), entry(9, 'Rune platebody (g)', 'armour', 'body'), ...RUNE_ENTRIES,
  ];
  const facts: Record<number, BankFacts> = {
    1: { weaponCategory: 'stab_sword', bonuses: bonus({ attack: { stab: 4 }, strength: 5 }), consumable: null },
    2: { weaponCategory: 'whip', bonuses: bonus({ attack: { slash: 82 }, strength: 82 }), consumable: null },
    3: { weaponCategory: 'stab_sword', bonuses: bonus({ attack: { stab: 94 }, strength: 89 }), consumable: null },
    4: { weaponCategory: null, bonuses: null, consumable: { id: 4, kind: 'food', heal: 20, next: -1 } },
    5: { weaponCategory: null, bonuses: null, consumable: { id: 5, kind: 'food', heal: 22, next: -1 } },
    8: { weaponCategory: null, bonuses: bonus({ defence: { stab: 82 } }), consumable: null },
    9: { weaponCategory: null, bonuses: bonus({ defence: { stab: 82 } }), consumable: null },
  };
  const index = buildBankIndex(rows, (e) => facts[e.id] ?? NONE, new Set([1, 7]));
  const names = (q: string, tab: Parameters<typeof bankList>[2] = 'all', f: Parameters<typeof bankList>[3] = null) =>
    bankList(index, q, tab, f).sections.map((s) => [s.group, s.rows.map((r) => r.e.name)]);

  it('ranks inside a section: items used in loadouts first, then the best, and never hides a used variant', () => {
    expect(names('', 'weapons')).toEqual([['melee', ['Bronze sword', 'Ghrazi rapier', 'Abyssal whip']]]);
    expect(names('', 'food')).toEqual([['food', ['Manta ray', 'Shark']]]);
    expect(names('', 'potions')).toEqual([['potions', ['Saradomin brew(3)', 'Saradomin brew(4)']]]);
    expect(names('', 'armour')).toEqual([['body', ['Rune platebody']]]);
    expect(rankScore('runes', 27281, NONE)).toBeGreaterThan(rankScore('runes', 12791, NONE));
    expect(rankScore('runes', 12791, NONE)).toBeGreaterThan(rankScore('runes', 554, NONE));
    expect(index.rows.find((r) => r.e.id === 1)!.featured).toBe(true);
  });

  it('shows the sections in tab order with a query, and a hidden variant only for its full name', () => {
    expect(names('rune pl')).toEqual([['body', ['Rune platebody']]]);
    expect(names('Rune platebody (g)')).toEqual([['body', ['Rune platebody (g)']]]);
    expect(names('sha').map(([g]) => g)).toEqual(['food']);
    expect(bankList(index, '', 'all').sections.map((s) => s.group)).toEqual(['melee', 'body', 'runes', 'potions', 'food']);
    expect(shownLine(4078, 4078, 1318)).toBe('4,078 of 4,078 shown, 1,318 variants hidden.');
    expect(shownLine(3, 10, 0)).toBe('3 of 10 shown.');
  });

  it('single-slot flow: a clicked slot filters the grid to what fits it (runes for a pouch slot)', () => {
    expect(names('', 'all', slotFilter({ kind: 'equip', slot: 'weapon' }))).toEqual([['melee', ['Bronze sword', 'Ghrazi rapier', 'Abyssal whip']]]);
    expect(names('', 'all', slotFilter({ kind: 'equip', slot: 'body' }))).toEqual([['body', ['Rune platebody']]]);
    const pouch = names('', 'all', slotFilter({ kind: 'pouch', index: 0 }));
    expect(pouch.length).toBe(1);
    expect(pouch[0]![1]).not.toContain('Rune pouch');
    expect(pouch[0]![1]!.length).toBe(RUNE_ENTRIES.length - 2);
    expect(slotFilter({ kind: 'inventory', index: 3 })).toEqual({ kind: 'inventory' });
    expect(bankList(index, '', 'all', slotFilter({ kind: 'inventory', index: 3 })).shown).toBe(bankList(index, '', 'all').shown);
    expect(slotFilter(null)).toBeNull();
  });

  it('reads drop targets from the slots', () => {
    expect(parseDrop('inv:12')).toEqual({ kind: 'inventory', index: 12 });
    expect(parseDrop('eq:weapon')).toEqual({ kind: 'equip', slot: 'weapon' });
    expect(parseDrop('pouch:2')).toEqual({ kind: 'pouch', index: 2 });
    expect(parseDrop('bank')).toEqual({ kind: 'bank' });
    expect(parseDrop(undefined)).toBeNull();
  });
});
