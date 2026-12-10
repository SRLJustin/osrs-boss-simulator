// Target-dependent gear: salve amulet, slayer helmet, obsidian set, berserker necklace, tomes, Twinflame staff
// (docs/combat.md 4.2) and the npc attribute tags.

import { describe, expect, it } from 'vitest';
import { COMBAT_SPELLS, npcHasAttribute, npcStats, type Bonuses, type EquipSlot, type ItemStack, type WeaponStyle } from '../shared';
import { applyStages, magicMaxHit, meleeMaxHit, playerAttackRoll, rangedMaxHit, type Attacker } from './combat';
import { obsidianBonus, spellStages, targetStages, type NameOf } from './gear';

const zero = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 };
const bonus = (over: Partial<Bonuses> = {}): Bonuses => ({ attack: zero, defence: zero, strength: 0, rangedStrength: 0, magicDamage: 0, prayer: 0, ...over });
const L99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99 };
const melee: WeaponStyle = { name: 'x', style: 'melee', stance: 'aggressive', meleeType: 'slash', speedDelta: 0, rangeDelta: 0 };
const attacker = (over: Partial<Attacker>): Attacker => ({
  levels: L99, prayers: new Set(), bonuses: bonus({ strength: 100, attack: { ...zero, slash: 100 } }), style: melee,
  voidSet: 'none', gearAccuracy: 1, gearDamage: 1, ...over,
});

const NAMES: { [id: number]: string } = {
  1: 'Salve amulet', 2: 'Salve amulet (e)', 3: 'Salve amulet(i)', 4: 'Salve amulet(ei)',
  5: 'Slayer helmet', 6: 'Slayer helmet (i)', 7: 'Black mask', 8: 'Black slayer helmet (i)', 9: 'Black mask (i)',
  10: 'Obsidian helmet', 11: 'Obsidian platebody', 12: 'Obsidian platelegs', 13: 'Toktz-xil-ak', 14: 'Berserker necklace',
  15: 'Berserker necklace (or)', 16: 'Abyssal whip', 17: 'Twinflame staff', 18: 'Tzhaar-ket-om',
};
const nameOf: NameOf = (id) => NAMES[id];
const worn = (o: { [K in EquipSlot]?: number }): { [K in EquipSlot]?: ItemStack } =>
  Object.fromEntries(Object.entries(o).map(([slot, id]) => [slot, { id, qty: 1 }]));
const pct = (x: number, r: { n: number; d: number }): number => Math.floor((x * r.n) / r.d);

describe('npc attributes [W infoboxes, npcstats.ts]', () => {
  it('tags the demon bosses and adds, and no other boss', () => {
    for (const id of [12191, 14176, 14180, 16674, 16677, 5862, 16665, 16666, 16684]) expect(npcHasAttribute(id, 'demon')).toBe(true);
    for (const id of [3127, 7706, 12821, 8340, 12191]) expect(npcHasAttribute(id, 'undead')).toBe(false);
    for (const id of [3127, 7706, 12821, 8340, 3162, 963, 13685, 14009, 16640]) expect(npcHasAttribute(id, 'demon')).toBe(false);
  });

  it('marks the poison-immune bosses and leaves the Kalphite Queen poisonable', () => {
    for (const id of [5862, 3162, 8713, 13685, 14009, 14011, 14014, 14017, 16640, 16665, 16684]) expect(npcStats(id)?.immunePoison, `${id}`).toBe(true);
    expect(npcStats(963)?.immunePoison).toBeUndefined();
  });
});

describe('salve amulet and slayer helmet [W Salve_amulet(ei) 15365051, Slayer_helmet 15389555]', () => {
  it('melee: plain and (i) 7/6, (e) and (ei) 6/5, only against the undead', () => {
    const s = (id: number, undead = true) => targetStages(worn({ amulet: id }), 'melee', undead, nameOf);
    expect(s(1).accuracy).toEqual([{ n: 7, d: 6 }]);
    expect(s(2).damage).toEqual([{ n: 6, d: 5 }]);
    expect(s(3).accuracy).toEqual([{ n: 7, d: 6 }]);
    expect(s(4).damage).toEqual([{ n: 6, d: 5 }]);
    expect(s(4, false).accuracy).toEqual([]);
  });

  it('ranged and magic: only the imbued amulets; the magic damage is a sum percent, not a stage', () => {
    const r = (id: number) => targetStages(worn({ amulet: id }), 'ranged', true, nameOf);
    expect(r(1).accuracy).toEqual([]);
    expect(r(2).accuracy).toEqual([]);
    expect(r(3).damage).toEqual([{ n: 7, d: 6 }]);
    expect(r(4).damage).toEqual([{ n: 6, d: 5 }]);
    const m = (id: number) => targetStages(worn({ amulet: id }), 'magic', true, nameOf);
    expect(m(2)).toEqual({ accuracy: [], damage: [], magicDamagePercent: 0 });
    expect(m(3)).toEqual({ accuracy: [{ n: 23, d: 20 }], damage: [], magicDamagePercent: 15 });
    expect(m(4)).toEqual({ accuracy: [{ n: 6, d: 5 }], damage: [], magicDamagePercent: 20 });
  });

  it('Fire Surge (24) with 25% worn and an (ei) is 34: the 20% adds to the sum, not 36', () => {
    expect(magicMaxHit(24, 25, targetStages(worn({ amulet: 4 }), 'magic', true, nameOf).magicDamagePercent)).toBe(34);
    expect(Math.floor(magicMaxHit(24, 25) * 1.2)).toBe(36);
  });

  it('slayer helmet and black mask: melee 7/6, the (i) versions 23/20 on ranged and magic', () => {
    const h = (id: number, style: 'melee' | 'ranged' | 'magic') => targetStages(worn({ head: id }), style, false, nameOf);
    for (const id of [5, 6, 7, 8, 9]) expect(h(id, 'melee').damage).toEqual([{ n: 7, d: 6 }]);
    expect(h(5, 'ranged').accuracy).toEqual([]);
    expect(h(7, 'magic').damage).toEqual([]);
    for (const id of [6, 8, 9]) {
      expect(h(id, 'ranged')).toEqual({ accuracy: [{ n: 23, d: 20 }], damage: [{ n: 23, d: 20 }], magicDamagePercent: 0 });
      expect(h(id, 'magic').damage).toEqual([{ n: 23, d: 20 }]);
    }
  });

  it('a helmet off task gives nothing', () => {
    expect(targetStages(worn({ head: 5 }), 'melee', false, nameOf, false)).toEqual({ accuracy: [], damage: [], magicDamagePercent: 0 });
  });

  it('the amulet replaces the helmet on the undead and does not stack; a plain amulet on ranged leaves the helmet', () => {
    const w = worn({ head: 6, amulet: 4 });
    expect(targetStages(w, 'melee', true, nameOf).damage).toEqual([{ n: 6, d: 5 }]);
    expect(targetStages(w, 'melee', false, nameOf).damage).toEqual([{ n: 7, d: 6 }]);
    expect(targetStages(worn({ head: 6, amulet: 1 }), 'ranged', true, nameOf).damage).toEqual([{ n: 23, d: 20 }]);
  });

  it('stages floor in order: max 45 with a slayer helmet is 52, ranged and melee rolls scale', () => {
    expect(applyStages(45, [{ n: 7, d: 6 }])).toBe(52);
    const base = meleeMaxHit(attacker({}));
    const st = targetStages(worn({ amulet: 2 }), 'melee', true, nameOf);
    expect(meleeMaxHit(attacker({ damageStages: st.damage }))).toBe(pct(base, { n: 6, d: 5 }));
    const roll = playerAttackRoll(attacker({}));
    expect(playerAttackRoll(attacker({ accuracyStages: st.accuracy }))).toBe(pct(roll, { n: 6, d: 5 }));
    const r = attacker({ style: { ...melee, style: 'ranged', stance: 'accurate' }, bonuses: bonus({ rangedStrength: 100 }) });
    expect(rangedMaxHit({ ...r, damageStages: [{ n: 23, d: 20 }] })).toBe(pct(rangedMaxHit(r), { n: 23, d: 20 }));
  });

  it('a slayer helmet (i) multiplies the whole magic max hit after the damage sum', () => {
    expect(magicMaxHit(24, 25, 0, 1, [{ n: 23, d: 20 }])).toBe(Math.floor((Math.floor(24 * 1.25)) * 1.15));
  });
});

describe('obsidian set and berserker necklace [W Obsidian_armour 15161777, Berserker_necklace 15386870]', () => {
  const set = { head: 10, body: 11, legs: 12 };
  it('needs an obsidian weapon; the set needs all three pieces; the (or) necklace counts', () => {
    expect(obsidianBonus(worn({ ...set, weapon: 16 }), nameOf)).toBeUndefined();
    expect(obsidianBonus(worn({ ...set, weapon: 13, amulet: 14 }), nameOf)).toEqual({ set: true, necklace: true });
    expect(obsidianBonus(worn({ ...set, weapon: 18, amulet: 15 }), nameOf)).toEqual({ set: true, necklace: true });
    expect(obsidianBonus(worn({ head: 10, body: 11, weapon: 13 }), nameOf)).toEqual({ set: false, necklace: false });
  });

  it('the set adds a tenth of the base max hit and roll; the necklace multiplies by 6/5 after', () => {
    const base = meleeMaxHit(attacker({}));
    expect(meleeMaxHit(attacker({ obsidian: { set: true, necklace: false } }))).toBe(base + Math.floor(base / 10));
    expect(meleeMaxHit(attacker({ obsidian: { set: false, necklace: true } }))).toBe(Math.floor((base * 6) / 5));
    expect(meleeMaxHit(attacker({ obsidian: { set: true, necklace: true } }))).toBe(Math.floor(((base + Math.floor(base / 10)) * 6) / 5));
    const roll = playerAttackRoll(attacker({}));
    expect(playerAttackRoll(attacker({ obsidian: { set: true, necklace: true } }))).toBe(roll + Math.floor(roll / 10));
  });

  it('with a salve (e) on the undead a base of 45 is 58, not 59', () => {
    // Stage 6/5 then + 45/10, as the max-hit order in docs/combat.md 4.2.
    const a = attacker({});
    const base = meleeMaxHit(a);
    const m = meleeMaxHit(attacker({ damageStages: [{ n: 6, d: 5 }], obsidian: { set: true, necklace: false } }));
    expect(m).toBe(Math.floor((base * 6) / 5) + Math.floor(base / 10));
  });
});

describe('tomes and the Twinflame staff [W Tome_of_fire 15362122, Tome_of_water 15409521, Twinflame_staff 15389683]', () => {
  const FIRE_SURGE = COMBAT_SPELLS.get(21879)!, WATER_STRIKE = COMBAT_SPELLS.get(3275)!, WIND_BOLT = COMBAT_SPELLS.get(3281)!;
  const ICE_BARRAGE = COMBAT_SPELLS.get(4651)!, EARTH_BLAST = COMBAT_SPELLS.get(3302)!;
  it('tags the standard spells by element', () => {
    expect(FIRE_SURGE.element).toBe('fire');
    expect(WATER_STRIKE.element).toBe('water');
    expect(WIND_BOLT.element).toBe('air');
    expect(EARTH_BLAST.element).toBe('earth');
    expect(ICE_BARRAGE.element).toBeUndefined();
  });

  it('a tome boosts only its own element: fire +10% damage, water +10% damage and +20% accuracy, earth +10%', () => {
    const tome = (id: number, spell = FIRE_SURGE) => spellStages(worn({ shield: id }), spell, nameOf);
    expect(tome(20714).damage).toEqual([{ n: 11, d: 10 }]);
    expect(tome(20714).accuracy).toEqual([]);
    expect(tome(20714, WATER_STRIKE)).toEqual({ accuracy: [], damage: [] });
    expect(tome(25574, WATER_STRIKE)).toEqual({ accuracy: [{ n: 6, d: 5 }], damage: [{ n: 11, d: 10 }] });
    expect(tome(30064, EARTH_BLAST).damage).toEqual([{ n: 11, d: 10 }]);
    expect(tome(20714, WIND_BOLT).damage).toEqual([]);
    expect(tome(20714, ICE_BARRAGE).damage).toEqual([]);
  });

  it('Fire Surge 24 with 25% worn and a tome of fire is floor(30 x 1.1) = 33', () => {
    expect(magicMaxHit(24, 25, 0, 1, spellStages(worn({ shield: 20714 }), FIRE_SURGE, nameOf).damage)).toBe(33);
  });

  it('a Twinflame staff gives +10% accuracy and damage on every standard elemental spell, none on ice', () => {
    const w = worn({ weapon: 17 });
    expect(spellStages(w, WIND_BOLT, nameOf)).toEqual({ accuracy: [{ n: 11, d: 10 }], damage: [{ n: 11, d: 10 }] });
    expect(spellStages(w, ICE_BARRAGE, nameOf)).toEqual({ accuracy: [], damage: [] });
  });
});
