import { describe, expect, it } from 'vitest';
import type { Bonuses, WeaponStyle } from '../shared';
import {
  combatLevel,
  hitChance,
  meleeMaxHit,
  npcAttackRoll,
  npcDefenceRoll,
  playerAttackRoll,
  playerDefenceRoll,
  playerHitDelay,
  rangedMaxHit,
  rollAccuracy,
  twistedBow,
  type Attacker,
} from './combat';
import { applyBoost, consume, type Consumer } from './consumables';
import { runDrain, runRegen } from './energy';
import { createItemTables } from './items/table';
import { activate, drainResistance, drainTick, multiplier } from './prayer';
import { createRng } from './rng';
import { JAD_COMBAT } from './enginetest';

const zero = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 };
const bonus = (over: Partial<Bonuses> = {}): Bonuses => ({ attack: zero, defence: zero, strength: 0, rangedStrength: 0, magicDamage: 0, prayer: 0, ...over });
const L99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99 };
const style = (s: Partial<WeaponStyle>): WeaponStyle => ({ name: 'x', style: 'ranged', stance: 'accurate', speedDelta: 0, rangeDelta: 0, ...s });
const attacker = (over: Partial<Attacker>): Attacker => ({
  levels: L99,
  prayers: new Set(),
  bonuses: bonus(),
  style: style({}),
  voidSet: 'none',
  gearAccuracy: 1,
  gearDamage: 1,
  ...over,
});

describe('accuracy (engine.md 7)', () => {
  it('uses the closed form on both sides of A = D', () => {
    expect(hitChance(1000, 500)).toBeCloseTo(1 - 502 / 2002);
    expect(hitChance(500, 1000)).toBeCloseTo(500 / 2002);
    expect(hitChance(0, 0)).toBe(0);
  });

  it('matches the closed form when rolled', () => {
    const rng = createRng(42);
    let hits = 0;
    const n = 40000;
    for (let i = 0; i < n; i++) if (rollAccuracy(rng, 3000, 2000)) hits++;
    expect(hits / n).toBeCloseTo(hitChance(3000, 2000), 1);
  });

  it('builds npc rolls as (level + 9) * (bonus + 64)', () => {
    expect(npcDefenceRoll(JAD_COMBAT, 'ranged')).toBe(489 * 64);
    expect(npcDefenceRoll(JAD_COMBAT, 'magic')).toBe(489 * 64);
    expect(npcAttackRoll(JAD_COMBAT, 'ranged')).toBe(969 * 64);
    expect(npcAttackRoll(JAD_COMBAT, 'melee')).toBe(649 * 64);
  });

  it('builds the player ranged attack roll with prayer, stance and void', () => {
    // floor(99 * 1.2) = 118, +3 accurate, +8 = 129; * (70 + 64) = 17286.
    const a = attacker({ prayers: new Set(['rigour']), bonuses: bonus({ attack: { ...zero, ranged: 70 } }) });
    expect(playerAttackRoll(a)).toBe(129 * 134);
    // Void: floor(129 * 1.1) = 141.
    expect(playerAttackRoll({ ...a, voidSet: 'ranged' })).toBe(141 * 134);
    // Twisted bow accuracy into the gear bonus.
    expect(playerAttackRoll({ ...a, gearAccuracy: 1.4 })).toBe(Math.floor(129 * 134 * 1.4));
  });

  it('builds the player magic attack roll (void before stance, +8)', () => {
    const a = attacker({ style: style({ style: 'magic', stance: 'accurate' }), prayers: new Set(['augury']), bonuses: bonus({ attack: { ...zero, magic: 100 } }) });
    // floor(99 * 1.25) = 123, +3, +8 = 134.
    expect(playerAttackRoll(a)).toBe(134 * 164);
    expect(playerAttackRoll({ ...a, voidSet: 'magic' })).toBe((Math.floor(123 * 1.45) + 11) * 164);
  });

  it('builds the player defence roll; defensive stances add 3', () => {
    const b = bonus({ defence: { ...zero, ranged: 100, stab: 50 } });
    // floor(99 * 1.25) = 123, +0 (rapid), +8 = 131.
    expect(playerDefenceRoll(L99, new Set(['rigour']), b, 'rapid', 'ranged')).toBe(131 * 164);
    expect(playerDefenceRoll(L99, new Set(), b, 'longrange', 'ranged')).toBe((99 + 3 + 8) * 164);
    expect(playerDefenceRoll(L99, new Set(), b, 'accurate', 'melee', 'stab')).toBe(107 * 114);
    // Magic: 70% Magic + 30% Defence (wiki Defence), then stance and +8.
    const lowDef = { ...L99, defence: 1 };
    expect(playerDefenceRoll(lowDef, new Set(), b, 'accurate', 'magic')).toBe((Math.floor(99 * 0.7 + 1 * 0.3) + 8) * (b.defence.magic + 64));
  });
});

describe('max hits (engine.md 7)', () => {
  it('ranged: floor(0.5 + effStr * (rngStr + 64) / 640) then gear', () => {
    // Rigour 1.23: floor(121.77) = 121, +3 accurate +8 = 132; tbow 20 + dragon arrow 60.
    const a = attacker({ prayers: new Set(['rigour']), bonuses: bonus({ rangedStrength: 80 }) });
    expect(rangedMaxHit(a)).toBe(Math.floor(0.5 + (132 * 144) / 640));
    expect(rangedMaxHit({ ...a, gearDamage: 2.15 })).toBe(Math.floor(30 * 2.15));
    // Elite void: floor(132 * 1.125) = 148.
    expect(rangedMaxHit({ ...a, voidSet: 'elite_ranged' })).toBe(Math.floor(0.5 + (148 * 144) / 640));
  });

  it('melee: floor((effStr * (str + 64) + 320) / 640)', () => {
    const a = attacker({ style: style({ style: 'melee', stance: 'aggressive', meleeType: 'slash' }), prayers: new Set(['piety']), bonuses: bonus({ strength: 82 }) });
    expect(meleeMaxHit(a)).toBe(Math.floor((132 * 146 + 320) / 640));
  });

  it('twisted bow caps at 140% accuracy and 250% damage, 215% at magic 250', () => {
    expect(twistedBow(480)).toEqual({ accuracy: 1.4, damage: 2.15 });
    expect(twistedBow(250)).toEqual(twistedBow(1000));
    expect(twistedBow(1).damage).toBeLessThan(1);
  });
});

describe('hit delays (engine.md 6, wiki Hit_delay)', () => {
  it('bows and crossbows: 1 + floor((3 + d) / 6)', () => {
    expect([1, 2].map((d) => playerHitDelay('bow', d))).toEqual([1, 1]);
    expect([3, 8].map((d) => playerHitDelay('crossbow', d))).toEqual([2, 2]);
    expect([9, 10].map((d) => playerHitDelay('bow', d))).toEqual([3, 3]);
  });
  it('thrown 1 + floor(d / 6), magic 1 + floor((1 + d) / 3), melee 0', () => {
    expect([1, 5, 6].map((d) => playerHitDelay('thrown', d))).toEqual([1, 1, 2]);
    expect([1, 2, 5, 8].map((d) => playerHitDelay('powered_staff', d))).toEqual([1, 2, 3, 4]);
    expect(playerHitDelay('whip', 1)).toBe(0);
  });
});

describe('combat level', () => {
  it('is 126 at all 99s and 3 at level-1 stats with 10 hp', () => {
    expect(combatLevel({ attack: 99, strength: 99, defence: 99, hitpoints: 99, prayer: 99, ranged: 99, magic: 99 })).toBe(126);
    expect(combatLevel({ attack: 1, strength: 1, defence: 1, hitpoints: 10, prayer: 1, ranged: 1, magic: 1 })).toBe(3);
  });
});

describe('prayer data (engine.md 8)', () => {
  it('resistance 60 + 2 * bonus and the drain counter', () => {
    expect(drainResistance(15)).toBe(90);
    const on = new Set(['piety', 'protect_from_magic'] as const);
    let c = 0;
    let lost = 0;
    for (let i = 0; i < 10; i++) {
      const r = drainTick(c, on, new Set(), 0);
      c = r.counter;
      lost += r.lost;
    }
    // 36 per tick for 10 ticks = 360 -> 5 points (counter must exceed 60 each time), 60 left.
    expect(lost).toBe(5);
    expect(c).toBe(60);
  });

  it('multiplies only active prayers and keeps one per group', () => {
    expect(multiplier(new Set(['piety']), 'str')).toBe(1.23);
    expect(multiplier(new Set(['steel_skin']), 'def')).toBe(1.15);
    // Deadeye's defence adds to a Skin prayer's (wiki Deadeye: additive).
    expect(multiplier(new Set(['steel_skin', 'deadeye']), 'def')).toBe(1.2);
    expect([...activate(new Set(['steel_skin']), 'mystic_vigour')].sort()).toEqual(['mystic_vigour', 'steel_skin']);
    expect([...activate(new Set(['eagle_eye', 'protect_from_magic', 'steel_skin']), 'mystic_might')].sort()).toEqual(['mystic_might', 'protect_from_magic', 'steel_skin']);
    expect([...activate(new Set(['protect_from_magic']), 'protect_from_missiles')]).toEqual(['protect_from_missiles']);
    expect([...activate(new Set(['rigour']), 'augury')]).toEqual(['augury']);
  });
});

describe('consumables (engine.md 9)', () => {
  const tables = createItemTables();
  const consumer = (): Consumer => ({
    skills: Object.fromEntries(['attack', 'strength', 'defence', 'ranged', 'magic', 'prayer', 'hitpoints', 'agility'].map((s) => [s, { base: 99, current: 99 }])) as Consumer['skills'],
    prayerPoints: 50,
    runEnergy: 0,
    specEnergy: 0,
    attackTimer: 0,
    foodTimer: 0,
    potionTimer: 0,
    comboTimer: 0,
    timed: [],
    selfDamage: 0,
  });

  it('Saradomin brew: +15%+2 hp and +20%+2 defence over base, -10%-2 of current offence', () => {
    const c = consumer();
    expect(consume(c, tables.consumable(6685)!)).toBeNull();
    expect(c.skills.hitpoints.current).toBe(99 + 16);
    expect(c.skills.defence.current).toBe(99 + 21);
    expect(c.skills.ranged.current).toBe(99 - 11);
    c.potionTimer = 0;
    consume(c, tables.consumable(6687)!);
    expect(c.skills.hitpoints.current).toBe(115); // capped at base + 16
    expect(c.skills.ranged.current).toBe(88 - (2 + 8));
  });

  it('super restore: prayer and drained stats +8 + 25% of base, never above base', () => {
    const c = consumer();
    c.skills.ranged.current = 60;
    c.skills.attack.current = 95;
    consume(c, tables.consumable(3024)!);
    expect(c.prayerPoints).toBe(50 + 32);
    expect(c.skills.ranged.current).toBe(92);
    expect(c.skills.attack.current).toBe(99);
    expect(tables.consumable(3024)!.next).toBe(3026);
    expect(tables.consumable(3030)!.next).toBe(-1);
  });

  it('prayer potion +7 + 25%, ranging +4 + 10% capped at base + boost', () => {
    const c = consumer();
    consume(c, tables.consumable(2434)!);
    expect(c.prayerPoints).toBe(81);
    c.potionTimer = 0;
    consume(c, tables.consumable(2444)!);
    expect(c.skills.ranged.current).toBe(112);
    c.potionTimer = 0;
    consume(c, tables.consumable(169)!);
    expect(c.skills.ranged.current).toBe(112);
  });

  it('food heals up to base only; potions keep their own timer', () => {
    const c = consumer();
    c.skills.hitpoints.current = 90;
    consume(c, tables.consumable(385)!);
    expect(c.skills.hitpoints.current).toBe(99);
    expect(c.foodTimer).toBe(3);
    expect(consume(c, tables.consumable(385)!)).toBe('eat delay');
    expect(consume(c, tables.consumable(2434)!)).toBeNull();
  });

  it('boost helper: drains use the current level', () => {
    const s = { base: 99, current: 50 };
    applyBoost(s, -2, -10);
    expect(s.current).toBe(43);
  });
});

describe('run energy (engine.md 10)', () => {
  it('drains floor(60 + 67w/64) * (1 - agility/300) and regens floor(agility/10) + 15', () => {
    expect(runDrain(0, 99)).toBe(40);
    expect(runDrain(64, 88)).toBe(89);
    expect(runDrain(100, 1)).toBe(Math.floor(127 * (1 - 1 / 300)));
    expect(runRegen(88)).toBe(23);
    expect(runRegen(99)).toBe(24);
  });
});

describe('item tables', () => {
  it('has the Jad loadout weapons with wiki speeds and ranges', () => {
    const t = createItemTables();
    expect(t.combat(20997)?.weapon).toMatchObject({ speed: 6, range: 10, category: 'bow' });
    expect(t.combat(20997)?.twoHanded).toBe(true);
    expect(t.combat(12926)?.weapon).toMatchObject({ speed: 3, range: 5 });
    expect(t.combat(9185)?.weapon).toMatchObject({ speed: 6, range: 7, category: 'crossbow' });
    expect(t.combat(27235)?.bonuses.attack.ranged).toBe(12);
    expect(t.combat(385)).toBeUndefined();
    expect(t.consumable(3144)?.kind).toBe('combo_food');
  });

  it('draws rng.int inclusive of n', () => {
    const rng = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(rng.int(3));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });
});
