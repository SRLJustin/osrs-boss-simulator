import { describe, expect, it } from 'vitest';
import type { ConsumableDef, ItemCombatStats, ItemTables, ObjDef } from '../../shared';
import { asExternal, boostDetail, buildCatalogue, classify, searchExternal, enumerateObjs, matchRank, nameWords, search, splitVariant } from './catalogue';

const obj = (id: number, name: string, o: Partial<ObjDef> = {}): ObjDef =>
  ({ id, name, iops: [null, 'Wield', null, null, 'Drop'], wearPos1: -1, wearPos2: -1, notedTemplate: -1, notedId: -1, stackable: false, params: new Map(), ...o }) as unknown as ObjDef;
const wear = (pos: number, extra: Partial<ObjDef> = {}): Partial<ObjDef> => ({ wearPos1: pos, ...extra });
const drink: Partial<ObjDef> = { iops: ['Drink', null, 'Empty', null, 'Drop'] };
const eat: Partial<ObjDef> = { iops: ['Eat', null, null, null, 'Drop'] };

const items: ItemTables = {
  combat: (id) => (id === 4151 ? ({ id, slot: 'weapon', twoHanded: false } as ItemCombatStats) : undefined),
  consumable: (id) => (id === 385 ? ({ id, kind: 'food', heal: 20, next: -1 } as ConsumableDef) : id === 2444 ? ({ id, kind: 'potion', heal: 0, next: 169, boosts: [{ skill: 'ranged', flat: 4, percent: 10 }] } as ConsumableDef) : undefined),
  ids: () => [4151, 385, 2444],
};

const OBJS = [
  obj(4151, 'Abyssal whip', wear(3, { notedId: 4152 })),
  obj(4152, 'Abyssal whip', wear(3, { notedTemplate: 799 })),
  obj(20405, 'Abyssal whip', wear(3)),
  obj(385, 'Shark', eat),
  obj(2444, 'Ranging potion(4)', drink),
  obj(6685, 'Saradomin brew(4)', drink),
  obj(3105, 'Climbing boots', wear(10, { iops: [null, 'Wear', null, null, 'Drop'] })),
  obj(2550, "Ring of recoil", wear(12, { iops: [null, 'Wear', null, null, 'Drop'] })),
  obj(2503, "Black d'hide body", wear(4, { iops: [null, 'Wear', null, null, 'Drop'] })),
  obj(11212, 'Dragon arrow', wear(13, { stackable: true })),
  obj(11227, 'Dragon arrow(p++)', wear(13, { stackable: true, params: new Map([[12, 60], [0, 1]]) })),
  obj(1, 'Toolkit', { iops: [null, null, null, null, 'Drop'] }),
  obj(2, 'Some beard', wear(11, { iops: [null, 'Wear', null, null, 'Drop'] })),
  obj(3, 'Dusty helm', wear(0, { iops: [null, null, null, null, 'Drop'] })),
  obj(4, 'null', wear(0)),
];

describe('item catalogue', () => {
  const cat = buildCatalogue(OBJS, items);
  const ids = cat.map((e) => e.id);

  it('lists every weapon, armour, jewellery, gloves, boots, ammo, potion and food obj', () => {
    expect(classify(OBJS[3]!, items)?.category).toBe('food');
    expect(classify(OBJS[5]!, items)?.category).toBe('potion');
    expect(classify(OBJS[6]!, items)?.category).toBe('boots');
    expect(classify(OBJS[7]!, items)?.category).toBe('jewellery');
    expect(classify(OBJS[8]!, items)?.category).toBe('armour');
    expect(classify(OBJS[9]!, items)?.category).toBe('ammo');
    expect(ids).toContain(6685);
  });

  it('drops noted, cosmetic, unnamed and unwearable objs and dedupes same-stat copies', () => {
    expect(ids).not.toContain(4152);
    expect(ids).not.toContain(1);
    expect(ids).not.toContain(2);
    expect(ids).not.toContain(3);
    expect(ids).not.toContain(4);
    expect(ids.filter((i) => i === 4151 || i === 20405)).toEqual([4151]);
  });

  it('marks items with no engine data and says what consumables do', () => {
    expect(cat.find((e) => e.id === 4151)!.known).toBe(true);
    expect(cat.find((e) => e.id === 3105)!.detail).toBe('Feet - no sim stats');
    expect(cat.find((e) => e.id === 385)!.detail).toBe('Heals 20');
    expect(cat.find((e) => e.id === 2444)!.detail).toBe('+4+10% Ranged');
    expect(cat.find((e) => e.id === 6685)!.detail).toBe('no effect in sim');
  });

  it('splits the variant suffix', () => {
    expect(splitVariant('Dragon arrow(p++)')).toEqual({ base: 'Dragon arrow', variant: '(p++)' });
    expect(splitVariant('Abyssal whip')).toEqual({ base: 'Abyssal whip', variant: '' });
  });

  it('finds shark, saradomin brew, dragon arrow, bl d hide and dhide', () => {
    const f = { category: 'all', slot: null } as const;
    expect(search(cat, 'shark', f).entries.map((e) => e.id)).toEqual([385]);
    expect(search(cat, 'saradomin brew', f).entries.map((e) => e.id)).toEqual([6685]);
    expect(search(cat, 'brew 4', f).entries.map((e) => e.id)).toEqual([6685]);
    expect(search(cat, 'dragon arrow', f).entries.map((e) => e.id)).toEqual([11212, 11227]);
    expect(search(cat, 'bl d hide', f).entries.map((e) => e.id)).toEqual([2503]);
    expect(search(cat, "d'hide", f).entries.map((e) => e.id)).toEqual([2503]);
    expect(nameWords("Black d'hide body")).toEqual(expect.arrayContaining(['dhide', 'd', 'hide']));
  });

  it('ranks exact, then starts-with, then every word, then substring', () => {
    const e = (name: string) => buildCatalogue([obj(9, name, wear(3))], items)[0]!;
    expect(matchRank(e('Whip'), 'whip')).toBe(0);
    expect(matchRank(e('Whip of x'), 'whip')).toBe(1);
    expect(matchRank(e('Abyssal whip'), 'ab wh')).toBe(2);
    expect(matchRank(e('Abyssal whip'), 'sal')).toBe(3);
    expect(matchRank(e('Abyssal whip'), 'zcb')).toBe(-1);
  });

  it('filters by category chip and by the target slot (quiver takes ammo)', () => {
    expect(search(cat, '', { category: 'food', slot: null }).entries.map((e) => e.id)).toEqual([385]);
    expect(search(cat, '', { category: 'all', slot: 'quiver' }).entries.every((e) => e.category === 'ammo')).toBe(true);
    expect(search(cat, '', { category: 'all', slot: 'ring' }).entries.map((e) => e.id)).toEqual([2550]);
  });

  it('puts featured ids first on an empty query', () => {
    const r = search(cat, '', { category: 'all', slot: null, featured: new Set([6685]) });
    expect(r.featuredCount).toBe(1);
    expect(r.entries[0]!.id).toBe(6685);
  });

  it('reads the engine catalogue when the app passes one: its hits, ui filter mapped, featured first', () => {
    const calls: unknown[] = [];
    const ext = {
      size: 2,
      search: (q: string, o?: unknown) => {
        calls.push([q, o]);
        return [
          { id: 385, name: 'Shark', group: 'food', equipSlot: null, twoHanded: false, stackable: false, detail: 'Heals 20' },
          { id: 2444, name: 'Ranging potion(4)', group: 'potions', equipSlot: null, twoHanded: false, stackable: false, detail: '' },
        ];
      },
    };
    const both = { ...items, ...ext };
    expect(asExternal(items)).toBeNull();
    expect(asExternal(both)).not.toBeNull();
    const r = searchExternal(asExternal(both)!, both, '', { category: 'potion', slot: 'inventory', featured: new Set([2444]) }, new Map());
    expect(calls[0]).toEqual(['', { group: 'potions', limit: 1 << 20 }]);
    expect(r.entries.map((e) => [e.id, e.category, e.detail])).toEqual([[2444, 'potion', '+4+10% Ranged'], [385, 'food', 'Heals 20']]);
    expect(r.featuredCount).toBe(1);
    expect(r.entries[0]!.variant).toBe('(4)');
  });

  it('enumerates objs across gaps', () => {
    const have = new Set([0, 5, 300]);
    expect(enumerateObjs((i) => (have.has(i) ? obj(i, 'x') : undefined), 1000).map((o) => o.id)).toEqual([0, 5, 300]);
  });
});

describe('boost detail', () => {
  it('merges equal boosts into one short line', () => {
    const c = { id: 1, kind: 'potion', heal: 0, next: -1, boosts: [{ skill: 'attack', flat: 5, percent: 15 }, { skill: 'strength', flat: 5, percent: 15 }, { skill: 'defence', flat: 5, percent: 15 }] } as ConsumableDef;
    expect(boostDetail(c)).toBe('+5+15% Att/Str/Def');
    const brew = { id: 2, kind: 'potion', heal: 16, next: -1, boosts: [{ skill: 'defence', flat: 2, percent: 20 }, { skill: 'attack', flat: 0, percent: -10 }, { skill: 'strength', flat: 0, percent: -10 }] } as ConsumableDef;
    expect(boostDetail(brew)).toBe('+2+20% Def, -10% Att/Str');
  });
});
