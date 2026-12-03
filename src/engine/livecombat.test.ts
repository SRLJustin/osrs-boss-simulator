// Live-exact combat (docs/combat.md 8.1 mismatches) and engine-side facing (docs/facing.md 9), one test per rule
// with the spec's worked numbers.

import { describe, expect, it } from 'vitest';
import { angleTo, faceToward, npcStats, stepOrientation, withNpcStats, type NpcCombat, type Rng, type WeaponStyle } from '../shared';
import { magicMaxHit, meanRoll, meleeMaxHit, npcAttackRoll, npcDefenceRoll, playerHitDamage, twistedBow, type Attacker } from './combat';
import { JAD_COMBAT, loadout, pk, scripted, spawnAt, startEngine } from './enginetest';
import { crystalFactors, rangedClassOf, rubyCanFire, specBoltChance, staffBaseMax } from './gear';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const zero = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 };
const fixedRng = (int: number): Rng => ({ next: () => 0, int: () => int, state: () => 0 });

describe('player damage roll (combat.md 3.4)', () => {
  it('pushes a 0 on a successful player roll up to 1', () => {
    expect(playerHitDamage(fixedRng(0), 30)).toBe(1);
    expect(playerHitDamage(fixedRng(17), 30)).toBe(17);
    expect(playerHitDamage(fixedRng(0), 0)).toBe(0);
  });

  it('never shows a 0 for a player hit that passed its accuracy roll (engine)', () => {
    // Npc defence roll 0 (bonus -64): every roll above 0 hits, so a 0 splat could only come from the damage roll.
    const soft: NpcCombat = { ...JAD_COMBAT, hitpoints: 100000, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } };
    const e = startEngine(scripted({ start: P, npc: spawnAt(T(3011, 3008), 5, soft) }));
    let zeros = 0, hits = 0;
    e.runTick([pk.attack(0)]);
    for (let i = 0; i < 1200; i++) {
      for (const ev of e.runTick([]).events) {
        if (ev.kind === 'hit' && ev.target.kind === 'npc') {
          hits++;
          if (ev.damage === 0) zeros++;
        }
      }
    }
    expect(hits).toBeGreaterThan(250);
    // Old code: about 1 in 12 (unarmed max 11). Now only the accuracy roll's a = 0 case (~1 in 13000).
    expect(zeros).toBeLessThanOrEqual(1);
  });
});

describe('twisted bow (combat.md 4)', () => {
  it('uses the higher of the magic level and the magic attack bonus, capped at 250', () => {
    expect(twistedBow(150)).toEqual({ accuracy: 1.14, damage: 1.64 });
    // TzKal-Zuk: magic 150, magic attack +550 -> M = 250.
    expect(twistedBow(150, 550)).toEqual({ accuracy: 1.4, damage: 2.15 });
  });

  it('floors (10 floor(3M/10) - 14) / 100, not (3M - 14) / 100', () => {
    // M = 105: t = 31, 250 + floor(296/100) - floor(109^2/100) = 250 + 2 - 118 = 134.
    expect(twistedBow(105).damage).toBe(1.34);
  });
});

describe('npc rolls (combat.md 2, 6)', () => {
  it('rolls each attack style with its own attack bonus (Jad magic +60)', () => {
    const jad = withNpcStats(3127, JAD_COMBAT);
    expect(npcAttackRoll(jad, 'magic')).toBe((480 + 9) * (60 + 64));
    expect(npcAttackRoll(jad, 'ranged')).toBe((960 + 9) * 64);
    expect(npcAttackRoll(jad, 'melee')).toBe((640 + 9) * 64);
  });

  it('keeps an encounter-given attackBonuses and leaves unknown npcs alone', () => {
    const own = { ...JAD_COMBAT, attackBonuses: { melee: 1, ranged: 2, magic: 3 } };
    expect(withNpcStats(3127, own).attackBonuses).toEqual({ melee: 1, ranged: 2, magic: 3 });
    expect(withNpcStats(999999, JAD_COMBAT)).toBe(JAD_COMBAT);
  });

  it("averages Zuk's ranged and magic rolls, each with +550", () => {
    const zuk = withNpcStats(7706, { ...JAD_COMBAT, attack: 350, ranged: 400, magic: 150, attackBonus: 0 });
    expect(meanRoll(['ranged', 'magic'], (s) => npcAttackRoll(zuk, s))).toBe(Math.floor((409 * 614 + 159 * 614) / 2));
  });

  it('picks the ranged defence by ammo class (Ocellus P1 light 50 / standard 135 / heavy 50)', () => {
    const p1 = withNpcStats(16674, { ...JAD_COMBAT, defence: 215, defenceBonus: { stab: 150, slash: 95, crush: 60, magic: 100, ranged: 50 } });
    expect(npcDefenceRoll(p1, 'ranged', 'crush', 'standard')).toBe(224 * (135 + 64));
    expect(npcDefenceRoll(p1, 'ranged', 'crush', 'heavy')).toBe(224 * (50 + 64));
    expect(npcDefenceRoll(p1, 'ranged', 'crush', 'light')).toBe(224 * (50 + 64));
    expect([rangedClassOf('crossbow'), rangedClassOf('bow'), rangedClassOf('thrown')]).toEqual(['heavy', 'standard', 'light']);
  });

  it('gives Ocellus P2 the shared P2-4 pool (HUD base hp ratio 5250 / 2500 at the transform)', () => {
    expect(npcStats(16675)?.hitpoints).toBe(5250);
    expect(npcStats(16675)?.defence).toBe(npcStats(16677)?.defence);
  });
});

describe('magic max hit (combat.md 3.3)', () => {
  it('has the staff bases at 99 Magic: trident 31, sang 33, shadow 34', () => {
    expect([staffBaseMax(12899, 99), staffBaseMax(22323, 99), staffBaseMax(27275, 99)]).toEqual([31, 33, 34]);
  });

  it('adds elite void 5% and prayer outside the shadow multiplier', () => {
    expect(magicMaxHit(33, 0, 5)).toBe(34);
    // Shadow: 40% gear x3 capped at 100%, + 4% Augury: floor(34 * 2.04) = 69.
    expect(magicMaxHit(34, 40, 4, 3)).toBe(69);
  });
});

describe('gear effects (combat.md 1.4, 4)', () => {
  const st: WeaponStyle = { name: 'x', style: 'melee', meleeType: 'slash', stance: 'accurate', speedDelta: 0, rangeDelta: 0 };
  const a = (voidSet: Attacker['voidSet']): Attacker => ({
    levels: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99 }, prayers: new Set(),
    bonuses: { attack: zero, defence: zero, strength: 0, rangedStrength: 0, magicDamage: 0, prayer: 0 }, style: st, voidSet, gearAccuracy: 1, gearDamage: 1,
  });

  it('void melee multiplies effective strength by 1.1', () => {
    expect(meleeMaxHit(a('none'))).toBe(11);
    expect(meleeMaxHit(a('melee'))).toBe(12);
  });

  it('crystal armour with a bow of Faerdhinen: 30% accuracy, 15% damage', () => {
    const eq = { weapon: { id: 25865, qty: 1 }, head: { id: 23971, qty: 1 }, body: { id: 23975, qty: 1 }, legs: { id: 23979, qty: 1 } };
    expect(crystalFactors(eq)).toEqual({ accuracy: 1.3, damage: 1.15 });
    expect(crystalFactors({ ...eq, weapon: { id: 20997, qty: 1 } })).toEqual({ accuracy: 1, damage: 1 });
  });

  it('Armadyl Eye doubles the bolt effect chance; ruby needs a spare hitpoint', () => {
    expect(specBoltChance(11785)).toBe(2);
    expect(specBoltChance(26374)).toBe(1);
    expect(rubyCanFire(1)).toBe(false);
    expect(rubyCanFire(2)).toBe(true);
  });
});

describe('facing (facing.md)', () => {
  it('truncates the angle to a point like the client (recorded fallbackangle 703)', () => {
    expect(faceToward(T(1828, 3103), 1, T(1823, 3103), 5)).toBe(703);
    expect(angleTo(0, 0, 0, 128)).toBe(1024);
    expect(stepOrientation(T(0, 0), T(-1, -1))).toBe(256);
  });

  it('keeps facing where the target stood after it dies, instead of turning back to the old step', () => {
    const e = startEngine(scripted({ start: P, npc: spawnAt(T(3011, 3008), 5, { ...JAD_COMBAT, hitpoints: 1, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } }) }));
    e.runTick([pk.walk(3010, 3009)]); // step south: orientation 0
    expect(e.world.player.tile).toEqual(T(3010, 3009));
    e.runTick([pk.attack(0)]);
    for (let i = 0; i < 3 && !e.world.npcs[0]?.dead; i++) e.runTick([]);
    expect(e.world.npcs[0]?.dead).toBe(true);
    const me = e.snapshot().actors[0]!;
    expect(me.facing).toBeNull();
    expect(me.orientation).toBe(faceToward(T(3010, 3009), 1, T(3011, 3008), 5));
  });

  it('sends both waypoints of a run tick and the forward run seq', () => {
    const e = startEngine(scripted({ start: P }));
    e.runTick([pk.walk(3012, 3010)]);
    const me = e.snapshot().actors[0]!;
    expect(me.steps).toEqual([T(3011, 3010), T(3012, 3010)]);
    expect(me.orientation).toBe(1536);
  });

  it('marks an npc snapshot instant on its spawn tick only', () => {
    const e = startEngine(scripted({ start: P, npc: spawnAt(T(3020, 3020)) }));
    expect(e.snapshot().actors[1]!.instantTurn).toBe(true);
    e.runTick([]);
    expect(e.snapshot().actors[1]!.instantTurn).toBeUndefined();
  });
});
