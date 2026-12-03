import { describe, expect, it } from 'vitest';
import { solEncounter } from '../../content/sol';
import { createItemCatalogue, matchRank, normalise, splitDose, type CatalogueItem } from './catalogue';
import { anglerfishHeal, tierByName, weaponCategory } from './facts';
import { HAND_INDEX, ammoKind, createItemTables, itemName, itemWeight, weaponExtra } from './table';

const item = (o: Partial<CatalogueItem> & Pick<CatalogueItem, 'id' | 'name' | 'kind'>): CatalogueItem => ({
  slot: -1, twoHanded: false, bonuses: [], speed: 0, range: 0, category: -1, specCost: 0, reqs: [], weight: 0, members: true,
  stackable: false, tradeable: true, ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [], ...o,
});

describe('offline item tables', () => {
  it('resolve every Sol preset item (scythe, Saeldor, Torva and the budget set)', () => {
    const t = createItemTables();
    for (const p of solEncounter.info.presets) {
      for (const [slot, st] of Object.entries(p.equipment)) expect([st!.id, t.combat(st!.id)?.slot]).toEqual([st!.id, slot]);
      for (const st of p.inventory) if (st) expect([st.id, !!(t.combat(st.id) || t.consumable(st.id))]).toEqual([st.id, true]);
    }
    expect(t.combat(22325)?.weapon).toMatchObject({ speed: 5, range: 1, category: 'scythe' });
    expect(t.combat(23995)?.weapon?.styles.map((s) => s.meleeType)).toEqual(['slash', 'slash', 'stab', 'slash']);
    expect(t.combat(11806)?.weapon?.specCost).toBe(50);
  });

  it('keep the hand consumables and add divine, sanfew and anglerfish', () => {
    const t = createItemTables();
    expect(t.consumable(6685)).toMatchObject({ kind: 'potion', next: 6687 });
    expect(t.consumable(6691)?.next).toBe(-1);
    expect(t.consumable(3144)?.kind).toBe('combo_food');
    expect(t.consumable(23685)).toMatchObject({ kind: 'potion', next: 23688, divine: true });
    expect(t.consumable(23685)?.boosts?.map((b) => [b.skill, b.flat, b.percent])).toEqual([['attack', 5, 15], ['strength', 5, 15], ['defence', 5, 15]]);
    expect(t.consumable(10925)).toMatchObject({ restoreStats: { flat: 4, percent: 30 }, restorePrayer: { flat: 4, percent: 30 } });
    expect(t.consumable(13441)?.heal).toBe(22);
    expect(anglerfishHeal(99)).toBe(22);
    expect(anglerfishHeal(50)).toBe(11);
  });

  it('drive the module lookups: names, weight, ammo kind and per-category weapon extras', () => {
    createItemTables();
    expect(itemName(6685)).toBe('Saradomin brew(4)');
    expect(itemWeight(22325)).toBe(3.175);
    expect(ammoKind(11212)).toBe('arrow');
    expect(ammoKind(9243)).toBe('bolt');
    expect(weaponExtra(22325).attackSeq).toBe(8056);
    expect(weaponExtra(22325).blockSeq).toBe(435);
    expect(weaponExtra(4151).attackSeq).toBe(1658);
    expect(weaponExtra(undefined).attackSeq).toBe(422);
  });

  it('an installed index replaces the hand set and resolves aliases', () => {
    const t = createItemTables({
      cacheId: 1,
      items: [
        item({ id: 4151, name: 'Abyssal whip', kind: 'equip', slot: 3, speed: 4, range: 1, category: 150, bonuses: [0, 82], aliases: [20405] }),
        item({ id: 861, name: 'Magic shortbow', kind: 'equip', slot: 3, speed: 4, range: 7, category: 64, reqs: [[4, 50]] }),
        item({ id: 892, name: 'Rune arrow', kind: 'equip', slot: 13, category: 62 }),
        item({ id: 11212, name: 'Dragon arrow', kind: 'equip', slot: 13, category: 701, ammoFamily: 3, ammoTier: 60 }),
      ],
    });
    expect(t.combat(20405)?.weapon?.category).toBe('whip');
    expect(t.combat(20405)?.id).toBe(20405);
    expect(itemName(20405)).toBe('Abyssal whip');
    expect(t.ammoAllowed(861, 892)).toBe(true);
    expect(t.ammoAllowed(861, 11212)).toBe(false);
    expect(weaponExtra(861).attackSeq).toBe(426);
    expect(t.combat(6685)).toBeUndefined();
    createItemTables(HAND_INDEX);
  });
});

describe('facts', () => {
  it('weapon category: name rules first, then op 94', () => {
    expect(weaponCategory('Scythe of Vitur', 15)).toBe('scythe');
    expect(weaponCategory('Armadyl godsword', 15)).toBe('2h_sword');
    expect(weaponCategory("Tumeken's shadow", 1)).toBe('powered_staff');
    expect(weaponCategory('Toxic staff of the dead', 1)).toBe('bladed_staff');
    expect(weaponCategory('Mystic fire staff', 1)).toBe('staff');
    expect(weaponCategory('Abyssal bludgeon', 26)).toBe('bludgeon');
    expect(weaponCategory('Elder maul', 26)).toBe('blunt');
    expect(weaponCategory("Verac's flail", 39)).toBe('flail');
    expect(weaponCategory('Rubber chicken', 15)).toBeNull();
  });

  it('ammo tiers by material when the cache has no tier param', () => {
    expect(tierByName('arrow', 'Rune arrow(p++)')).toBe(40);
    expect(tierByName('arrow', 'Bronze arrow')).toBe(1);
    expect(tierByName('bolt', 'Ruby dragon bolts (e)')).toBe(64);
    expect(tierByName('bolt', 'Ruby bolts (e)')).toBe(46);
    expect(tierByName('bolt', 'Onyx bolts (e)')).toBe(61);
    expect(tierByName('javelin', 'Dragon javelin')).toBe(0);
  });
});

describe('search', () => {
  const c = createItemCatalogue(HAND_INDEX);
  it('normalises and ranks: exact, prefix, word prefixes, substring, subsequence', () => {
    expect(normalise("Black d'hide body")).toBe('black dhide body');
    expect(splitDose('Saradomin brew(4)')).toEqual(['Saradomin brew', 4]);
    expect(matchRank('abyssal whip', 'abyssal whip')).toBe(0);
    expect(matchRank('abyssal whip', 'abys')).toBe(1);
    expect(matchRank('abyssal whip', 'ab wh')).toBe(2);
    expect(matchRank('abyssal whip', 'wh ab')).toBe(3);
    expect(matchRank('abyssal whip', 'sal wh')).toBe(4);
    expect(matchRank('abyssal whip', 'abwp')).toBe(5);
    expect(matchRank('abyssal whip', 'zcb')).toBe(-1);
  });

  it('finds by name within a group or slot and reports effects', () => {
    expect(c.search('ab wh')[0]?.id).toBe(4151);
    expect(c.search('brew 4')[0]?.id).toBe(6685);
    expect(c.search('', { group: 'food' }).map((e) => e.id).sort((a, b) => a - b)).toEqual([385, 391, 3144, 13441]);
    expect(c.search('', { slot: 'feet' }).every((e) => e.equipSlot === 'feet')).toBe(true);
    expect(c.search('', { slot: 'quiver' }).every((e) => e.equipSlot === 'ammo')).toBe(true);
    expect(c.search('ranging', { group: 'potions' })[0]?.detail).toBe('+4+10% Ranged');
    expect(c.search('scythe')[0]?.detail).toBe('Weapon, 2h, speed 5');
    expect(c.search('', { group: 'weapons', limit: 3 }).length).toBe(3);
  });
});
