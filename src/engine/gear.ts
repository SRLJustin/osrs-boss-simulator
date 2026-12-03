// Gear effects the combat maths applies by obj id (docs/combat.md 3-4). Obj ids from the cache objtypes names;
// each rule cites its wiki page [W page oldid].

import type { EquipSlot, ItemStack, RangedClass } from '../shared';

export const TWISTED_BOW = 20997;
export const ARMADYL_CROSSBOW = 11785;
export const TUMEKENS_SHADOW = 27275;
export const SANGUINESTI_STAFF = 22323;
export const WARPED_SCEPTRE = 28585;
export const VOID_MELEE_HELM = 11665;

/**
 * Powered staff base max hit from the current Magic level: trident of the seas floor(m/3) - 5, swamp - 2
 * [W Trident_of_the_swamp 15372008], Sanguinesti floor(m/3) (5 March 2025) [W Sanguinesti_staff 15336446],
 * Tumeken's shadow floor(m/3) + 1 [W Tumeken's_shadow 15373159]. Undefined = not a staff listed here.
 */
export function staffBaseMax(weaponId: number | undefined, magic: number): number | undefined {
  const m = Math.floor(magic / 3);
  switch (weaponId) {
    case 11905:
    case 11907:
      return m - 5;
    case 12899:
      return m - 2;
    case SANGUINESTI_STAFF:
      return m;
    case TUMEKENS_SHADOW:
      return m + 1;
    case WARPED_SCEPTRE:
      // floor((8 x Magic + 96) / 37): 16 at 62, 24 at 99 [W Warped_sceptre 15223410].
      return Math.floor((8 * magic + 96) / 37);
    default:
      return undefined;
  }
}

/** Sanguinesti staff passive: a successful hit has 1 in 5 to deal 8 more and heal half the damage dealt [W Sanguinesti_staff]. */
export const SANG_PROC = { chance: 0.2, extra: 8 } as const;

/** Bow of Faerdhinen ids (charged, infinite and its recolours) [cache objtypes bow_of_faerdhinen*]. */
const CRYSTAL_BOWS: ReadonlySet<number> = new Set([25865, 25867, 25884, 25886, 25888, 25890, 25892, 25894, 25896, 33021]);
/**
 * Crystal armour with a crystal bow or bowfa, per piece accuracy / damage in tenths of a percent: helm 5 / 2.5,
 * body 15 / 7.5, legs 10 / 5 [W Crystal_armour 15355197]. Base ids only (recolours UNVERIFIED).
 */
const CRYSTAL_PIECES: { readonly [id: number]: { readonly slot: EquipSlot; readonly acc: number; readonly dmg: number } } = {
  23971: { slot: 'head', acc: 50, dmg: 25 },
  23975: { slot: 'body', acc: 150, dmg: 75 },
  23979: { slot: 'legs', acc: 100, dmg: 50 },
};

/** Crystal armour factors for the worn set: multipliers on the ranged attack roll and the max hit. */
export function crystalFactors(equipment: { readonly [K in EquipSlot]?: ItemStack }): { accuracy: number; damage: number } {
  const w = equipment.weapon?.id;
  if (w === undefined || !CRYSTAL_BOWS.has(w)) return { accuracy: 1, damage: 1 };
  let acc = 0, dmg = 0;
  for (const slot of ['head', 'body', 'legs'] as const) {
    const id = equipment[slot]?.id;
    const p = id !== undefined ? CRYSTAL_PIECES[id] : undefined;
    if (p && p.slot === slot) {
      acc += p.acc;
      dmg += p.dmg;
    }
  }
  return { accuracy: (1000 + acc) / 1000, damage: (1000 + dmg) / 1000 };
}

/**
 * Ammo class a ranged weapon fires [W Ranged 15373088]: light = darts, knives, thrownaxes, blowpipes
 * (category thrown); standard = arrows and crystal bows (bow); heavy = bolts, javelins, chinchompas.
 */
export function rangedClassOf(category: string): RangedClass {
  switch (category) {
    case 'thrown':
      return 'light';
    case 'crossbow':
    case 'chinchompa':
    case 'ballista':
      return 'heavy';
    default:
      return 'standard';
  }
}

/** Bolt effect chance multiplier for a special attack: Armadyl Eye doubles it [W Armadyl_crossbow 15378592]. */
export function specBoltChance(weaponId: number | undefined): number {
  return weaponId === ARMADYL_CROSSBOW ? 2 : 1;
}

/**
 * Ruby bolts (e) do not activate if the player cannot spare at least 1 hitpoint [W Ruby_bolts_(e) 15358865];
 * read here as: the player must survive losing 1 hp.
 */
export function rubyCanFire(hp: number): boolean {
  return hp >= 2;
}
