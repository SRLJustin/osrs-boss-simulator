// Gear effects the combat maths applies by obj id (docs/combat.md 3-4). Obj ids from the cache objtypes names;
// each rule cites its wiki page [W page oldid].

import type { CombatSpell, EquipSlot, ItemStack, RangedClass } from '../shared';
import type { Ratio } from './combat';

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

// ---- target-dependent gear (docs/combat.md 4.2) -------------------------------------------------------------

/** Item name by id (the engine passes its item table's); names keep every recolour and imbued variant covered. */
export type NameOf = (id: number) => string | undefined;
type Worn = { readonly [K in EquipSlot]?: ItemStack };

const SIXTH: Ratio = { n: 7, d: 6 };
const FIFTH: Ratio = { n: 6, d: 5 };
const IMBUED: Ratio = { n: 23, d: 20 };
const TENTH: Ratio = { n: 11, d: 10 };

const lower = (worn: Worn, slot: EquipSlot, nameOf: NameOf): string => {
  const id = worn[slot]?.id;
  return id === undefined ? '' : (nameOf(id) ?? '').toLowerCase();
};

export interface TargetStages {
  readonly accuracy: readonly Ratio[];
  readonly damage: readonly Ratio[];
  /** Whole percent added to the magic damage sum (imbued salve amulet on the undead). */
  readonly magicDamagePercent: number;
}

const NO_STAGES: TargetStages = { accuracy: [], damage: [], magicDamagePercent: 0 };
const both = (r: Ratio): TargetStages => ({ accuracy: [r], damage: [r], magicDamagePercent: 0 });
const HELMET = /^(?:(?:black|green|red|purple|turquoise|hydra|twisted) )?slayer helmet(?: \(i\))?$|^black mask(?: \(\d+\))?(?: \(i\))?$/;

/**
 * Salve amulet and slayer helmet / black mask. Against the undead a salve amulet gives melee 7/6 (plain) or 6/5
 * (e); (i) 7/6 melee and ranged and +15% magic; (ei) 6/5 for all three [W Salve_amulet(ei) 15365051]. The amulet
 * and the helmet do not stack: when the amulet applies it replaces the helmet. A salve amulet's magic damage is
 * added to the magic damage sum, only its accuracy is a stage [W Maximum_magic_hit 15414371]. A slayer helmet or
 * black mask gives melee 7/6; the (i) versions 23/20 ranged and magic, accuracy and damage [W Slayer_helmet
 * 15389555]. The helmet needs a slayer task: `onTask` is the setup option "On slayer task" (the engine passes it).
 */
export function targetStages(worn: Worn, style: 'melee' | 'ranged' | 'magic', undead: boolean, nameOf: NameOf, onTask = true): TargetStages {
  const amulet = /^salve amulet ?(?:\((e|i|ei)\))?$/.exec(lower(worn, 'amulet', nameOf));
  if (amulet && undead) {
    const kind = amulet[1] ?? '';
    const strong = kind === 'e' || kind === 'ei';
    if (style === 'melee') return both(strong ? FIFTH : SIXTH);
    if (kind === 'i' || kind === 'ei') {
      if (style === 'ranged') return both(kind === 'ei' ? FIFTH : SIXTH);
      return { accuracy: [kind === 'ei' ? FIFTH : IMBUED], damage: [], magicDamagePercent: kind === 'ei' ? 20 : 15 };
    }
  }
  const head = lower(worn, 'head', nameOf);
  if (!onTask || !HELMET.test(head)) return NO_STAGES;
  if (style === 'melee') return both(SIXTH);
  return head.endsWith('(i)') ? both(IMBUED) : NO_STAGES;
}

const OBSIDIAN_WEAPONS: ReadonlySet<string> = new Set(['toktz-xil-ak', 'toktz-xil-ek', 'tzhaar-ket-em', 'tzhaar-ket-om', 'tzhaar-ket-om (t)']);

/**
 * Obsidian melee weapons: the helmet, platebody and platelegs give +10% accuracy and damage, the berserker
 * necklace +20% damage, and they stack [W Obsidian_armour 15161777, Berserker_necklace 15386870]. The ornamented
 * Tzhaar-ket-om (t) counting and the order (set: a tenth of the base roll / max added; necklace multiplies after)
 * are UNVERIFIED. Undefined when the weapon is not an obsidian one.
 */
export function obsidianBonus(worn: Worn, nameOf: NameOf): { set: boolean; necklace: boolean } | undefined {
  if (!OBSIDIAN_WEAPONS.has(lower(worn, 'weapon', nameOf))) return undefined;
  return {
    set: lower(worn, 'head', nameOf) === 'obsidian helmet' && lower(worn, 'body', nameOf) === 'obsidian platebody' && lower(worn, 'legs', nameOf) === 'obsidian platelegs',
    necklace: /^berserker necklace(?: \(or\))?$/.test(lower(worn, 'amulet', nameOf)),
  };
}

const TOME_ELEMENT: { readonly [id: number]: NonNullable<CombatSpell['element']> } = { 20714: 'fire', 25574: 'water', 30064: 'earth' };

/**
 * Standard spellbook elemental spells: a charged tome of the spell's element +10% damage on npcs, water also +20%
 * accuracy [W Tome_of_fire 15362122, Tome_of_water 15409521, Tome_of_earth 15310850]; a Twinflame staff +10% accuracy
 * and damage on all of them [W Twinflame_staff 15389683]. All multiply after the magic damage sum; their order
 * against the slayer helmet's stage is UNVERIFIED. The staff's second hit is `twinflameSecond`. Ice and the other
 * books get nothing.
 */
export function spellStages(worn: Worn, spell: CombatSpell, nameOf: NameOf): { accuracy: readonly Ratio[]; damage: readonly Ratio[] } {
  if (spell.book !== 'standard' || !spell.element) return { accuracy: [], damage: [] };
  const accuracy: Ratio[] = [];
  const damage: Ratio[] = [];
  const shield = worn.shield?.id;
  if (shield !== undefined && TOME_ELEMENT[shield] === spell.element) {
    damage.push(TENTH);
    if (spell.element === 'water') accuracy.push(FIFTH);
  }
  if (lower(worn, 'weapon', nameOf) === 'twinflame staff') {
    accuracy.push(TENTH);
    damage.push(TENTH);
  }
  return { accuracy, damage };
}

/** Twinflame staff cast speed in ticks [W Twinflame_staff 15389683: "an attack and cast speed of 6"]. */
export const TWINFLAME_SPEED = 6;

/**
 * Twinflame staff second spell: on elemental standard spells but Strikes and Surges it lands a tick after the first
 * for 40% of the first's damage, floored, with no runes and no experience [W Twinflame_staff 15389683]. Undefined
 * when it does not apply. Only after a first that passed its accuracy roll, by hand and by autocast (UNVERIFIED:
 * the wiki gives neither).
 */
export function twinflameSecond(worn: Worn, spell: CombatSpell, nameOf: NameOf, firstDamage: number): number | undefined {
  if (lower(worn, 'weapon', nameOf) !== 'twinflame staff' || spell.book !== 'standard' || !spell.element) return undefined;
  if (spell.tier === undefined || spell.tier === 'strike' || spell.tier === 'surge') return undefined;
  return Math.floor(firstDamage * 0.4);
}
