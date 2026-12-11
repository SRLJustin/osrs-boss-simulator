// Game vocabulary shared by engine, ui and content: skills, prayers, equipment, items, loadouts.

import type { Spellbook } from './spells';

/** Skills the sim tracks (the encounter modal's stat fields). */
export const SKILLS = ['attack', 'strength', 'defence', 'ranged', 'magic', 'prayer', 'hitpoints', 'agility'] as const;
export type Skill = (typeof SKILLS)[number];

/** Base and current (boosted/drained) level per skill. */
export type SkillLevels = { readonly [K in Skill]: { readonly base: number; readonly current: number } };

/** Prayer book in book order (5 columns, row by row). */
export const PRAYERS = [
  'thick_skin', 'burst_of_strength', 'clarity_of_thought', 'sharp_eye', 'mystic_will',
  'rock_skin', 'superhuman_strength', 'improved_reflexes', 'rapid_restore', 'rapid_heal',
  'protect_item', 'hawk_eye', 'mystic_lore', 'steel_skin', 'ultimate_strength',
  'incredible_reflexes', 'protect_from_magic', 'protect_from_missiles', 'protect_from_melee', 'eagle_eye',
  'mystic_might', 'retribution', 'redemption', 'smite', 'preserve',
  'chivalry', 'piety', 'rigour', 'augury',
  // Account unlocks that replace eagle_eye / mystic_might in the same slot.
  'deadeye', 'mystic_vigour',
] as const;
export type Prayer = (typeof PRAYERS)[number];

/** What an attack is, for prayer and defence. */
export type CombatStyle = 'melee' | 'ranged' | 'magic' | 'typeless';
/** Melee sub-type for defence bonuses. */
export type MeleeType = 'stab' | 'slash' | 'crush';
/** Protection prayer that blocks a style, null when nothing does. */
export function protectionFor(style: CombatStyle): Prayer | null {
  if (style === 'melee') return 'protect_from_melee';
  if (style === 'ranged') return 'protect_from_missiles';
  if (style === 'magic') return 'protect_from_magic';
  return null;
}

/**
 * Overhead icon shown above a player (appearance values: 0 melee, 1 ranged, 2 magic) or an npc; the combined
 * ones are npc headicons only (the Kalphite Queen's grounded form: 'ranged_magic'), as are the curses Nex wears
 * (wrath, soul split, deflect melee).
 */
export type OverheadIcon =
  | 'melee' | 'ranged' | 'magic' | 'retribution' | 'smite' | 'redemption'
  | 'ranged_magic' | 'ranged_melee' | 'magic_melee' | 'ranged_magic_melee'
  | 'wrath' | 'soul_split' | 'deflect_melee';

/** Equipment slots (ux.md 3 paper doll). */
export const EQUIP_SLOTS = [
  'head', 'cape', 'amulet', 'weapon', 'body', 'shield', 'legs', 'hands', 'feet', 'ring', 'ammo', 'quiver',
] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];

/** Inventory size. */
export const INVENTORY_SIZE = 28;

/** An item and its count. */
export interface ItemStack {
  readonly id: number;
  readonly qty: number;
}

/** Combat bonuses of one item (or the sum of worn items). */
export interface Bonuses {
  readonly attack: { readonly stab: number; readonly slash: number; readonly crush: number; readonly magic: number; readonly ranged: number };
  readonly defence: { readonly stab: number; readonly slash: number; readonly crush: number; readonly magic: number; readonly ranged: number };
  readonly strength: number;
  readonly rangedStrength: number;
  /** Percent. */
  readonly magicDamage: number;
  readonly prayer: number;
}

/** One selectable combat style of a weapon (combat tab button). */
export interface WeaponStyle {
  readonly name: string;
  readonly style: CombatStyle;
  readonly meleeType?: MeleeType;
  /** accurate / aggressive / controlled / defensive / rapid / longrange / autocast. */
  readonly stance: string;
  /** Change to attack speed (rapid -1) and range (longrange +2). */
  readonly speedDelta: number;
  readonly rangeDelta: number;
  /** Ranged styles: the ammo class the npc's ranged defence is picked by; absent = from the weapon category. */
  readonly rangedClass?: 'light' | 'standard' | 'heavy';
}

/** Combat data of an equippable item. Source table is engine-owned (cache params mapping UNVERIFIED). */
export interface ItemCombatStats {
  readonly id: number;
  readonly slot: EquipSlot;
  readonly twoHanded: boolean;
  readonly bonuses: Bonuses;
  /** Weapons only. */
  readonly weapon?: {
    readonly speed: number;
    readonly range: number;
    readonly category: string;
    readonly styles: readonly WeaponStyle[];
    readonly specCost?: number;
  };
  /** Kg, for run energy drain; absent = 0. */
  readonly weight?: number;
}

/** Food / potion effect, engine-owned table (docs/engine.md 9). */
export interface ConsumableDef {
  readonly id: number;
  readonly kind: 'food' | 'combo_food' | 'potion' | 'barbarian_mix';
  readonly heal: number;
  /**
   * Anglerfish: the heal comes from the Hitpoints level (floor(hp/10) + 2 floor(hp/25) + 5 floor(hp/93) + 2; `heal`
   * holds it at 99) and may go above the level by that amount [W Anglerfish].
   */
  readonly overheal?: boolean;
  /** Item left after use (next dose, or -1). */
  readonly next: number;
  readonly boosts?: readonly { readonly skill: Skill; readonly flat: number; readonly percent: number }[];
  /** `over`: percent of the base level the restore may carry Prayer above it (forgotten brew). */
  readonly restorePrayer?: { readonly flat: number; readonly percent: number; readonly over?: number };
  /** Drained stats back toward base by flat + percent of base (super restore). */
  readonly restoreStats?: { readonly flat: number; readonly percent: number };
  /** Run energy back by this percent of a full bar (stamina potion 20, Egniol potion 40). */
  readonly restoreEnergy?: number;
  /** Special attack energy back by this percent (surge potion 25). */
  readonly restoreSpec?: number;
  /** Refused at this many hitpoints or fewer; the message is the game line said then. */
  readonly refuseAtHp?: { readonly hp: number; readonly message: string };
  /** Hitpoints lost on drinking (a divine potion), never below 1. */
  readonly selfDamage?: number;
  /** Refused while this timed potion runs, of any strength. */
  readonly refusedWhile?: TimedPotion['kind'];
  /** A potion that goes on acting after the drink. */
  readonly timed?: TimedPotion;
  /** Cures poison (docs/engine.md 17); `venom` false turns venom into poison instead. Immunities in ticks. */
  readonly cure?: PoisonCure;
}

export interface PoisonCure {
  readonly venom: boolean;
  readonly poisonImmunity: number;
  readonly venomImmunity?: number;
}

/** A potion acting over time (docs/engine.md 9). */
export type TimedPotion =
  /** Combat stats boosted by percent + flat now and every 25 ticks for 500, five hits of 10 early on, the boost removed and 50 healed at the end. */
  | { readonly kind: 'overload'; readonly percent: number; readonly flat: number }
  /** One Prayer point per interval: floor(prayer level / 2 + 31) points spread over 500 ticks. */
  | { readonly kind: 'prayer_enhance' }
  /** Run energy drained 70% less for 200 ticks (stamina potion, Egniol potion). */
  | { readonly kind: 'stamina' }
  /** The surge potion's cooldown: no other dose for 500 ticks. */
  | { readonly kind: 'surge' };

/** Player setup an encounter starts from (encounter modal). */
export interface Loadout {
  readonly name: string;
  readonly equipment: { readonly [K in EquipSlot]?: ItemStack };
  /** Exactly INVENTORY_SIZE entries, null = empty. */
  readonly inventory: readonly (ItemStack | null)[];
  /** Base levels. */
  readonly stats: { readonly [K in Skill]: number };
  readonly unlocks: { readonly deadeyeMysticVigour: boolean };
  /** Quick prayers selected at start (the orb toggles them); absent = none. */
  readonly quickPrayers?: readonly Prayer[];
  /** Combat style button selected at start (index into the weapon's styles); absent = 0. */
  readonly styleIndex?: number;
  /** Runes in the inventory's rune pouch; spells take runes from it and the inventory. */
  readonly runePouch?: readonly ItemStack[];
  /** Spellbook at start; absent = standard. */
  readonly spellbook?: Spellbook;
  /** Autocast spell (spell obj id) selected at start, on a staff that can cast it; absent = none. */
  readonly autocast?: Autocast;
}

/** An autocast selection: the spell and whether it is the defensive (shield) button. */
export interface Autocast {
  readonly spell: number;
  readonly defensive: boolean;
}

/** Rune pouch and divine rune pouch: carried, no combat stats or effect. */
export const RUNE_POUCH_IDS: ReadonlySet<number> = new Set([12791, 27281]);
