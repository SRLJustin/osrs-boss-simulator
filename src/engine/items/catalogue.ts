// The runtime item catalogue: the cache item index (src/cache/items.ts, passed in by the app) joined with the
// hand fact tables (facts.ts) into combat stats, consumable effects and a search for the setup screen.
// The engine has no cache access, so CatalogueItem mirrors src/cache CacheItem structurally.

import type { Bonuses, ConsumableDef, EquipSlot, ItemCombatStats, ItemTables, WeaponStyle } from '../../shared';
import {
  AMMO_FAMILY_OP94, AMMO_FAMILY_PARAM, COMBO_FOOD, DIVINE_BASE, FOOD_HEALS, MIX_BASE, MIX_HEAL, POTIONS,
  STYLES_BY_CATEGORY, anglerfishHeal, tierByName, weaponCategory, type AmmoFamily,
} from './facts';
import { DIVINE_ROW, FORGOTTEN_BREW, OTHER_POTIONS, RAID_POTION_BY_ID, type PotionRow } from './potions';

/** Same shape as src/cache CacheItem (docs/items.md 5). */
export interface CatalogueItem {
  readonly id: number;
  readonly name: string;
  readonly kind: 'equip' | 'food' | 'potion';
  readonly slot: number;
  readonly twoHanded: boolean;
  readonly bonuses: readonly number[];
  readonly speed: number;
  readonly range: number;
  readonly category: number;
  readonly specCost: number;
  readonly reqs: readonly (readonly [number, number])[];
  readonly weight: number;
  readonly members: boolean;
  readonly stackable: boolean;
  readonly tradeable: boolean;
  readonly ammoFamily: number;
  readonly ammoTier: number;
  readonly potionFamily: number;
  readonly aliases: readonly number[];
}

export interface CatalogueIndex {
  readonly cacheId: number;
  readonly items: readonly CatalogueItem[];
}

/** Search filter chips (docs/items.md 6.2, docs/setup-ui.md 3.4). */
export const ITEM_GROUPS = ['weapons', 'armour', 'jewellery', 'gloves', 'boots', 'ammo', 'potions', 'food'] as const;
export type ItemGroup = (typeof ITEM_GROUPS)[number];

/** wearPos1 -> paper doll slot (RuneLite EquipmentInventorySlot numbering). */
export const SLOT_BY_WEARPOS: { readonly [w: number]: EquipSlot } = {
  0: 'head', 1: 'cape', 2: 'amulet', 3: 'weapon', 4: 'body', 5: 'shield', 7: 'legs', 9: 'hands', 10: 'feet', 12: 'ring', 13: 'ammo',
};

const GROUP_BY_SLOT: { readonly [s in EquipSlot]: ItemGroup } = {
  weapon: 'weapons', head: 'armour', cape: 'armour', body: 'armour', shield: 'armour', legs: 'armour',
  amulet: 'jewellery', ring: 'jewellery', hands: 'gloves', feet: 'boots', ammo: 'ammo', quiver: 'ammo',
};

/** One searchable entry: the cache record plus what the facts add. */
export interface CatalogueEntry extends CatalogueItem {
  readonly group: ItemGroup;
  /** Paper doll slot, null for consumables. */
  readonly equipSlot: EquipSlot | null;
  /** Weapons: combat interface (facts.ts), null when unknown. */
  readonly weaponCategory: string | null;
  /** Ammo family of ammo, and of a launcher the family it fires ('none' = needs no ammo). */
  readonly ammo: AmmoFamily | 'none' | null;
  /** Ammo: own tier; launcher: highest tier it fires. */
  readonly tier: number;
  /** Consumables with an effect the sim applies. */
  readonly consumable?: ConsumableDef & { readonly divine?: boolean };
  /** Short ui detail ("Weapon, 2h", "Heals 20", "+4+10% Ranged"); "no effect" when the sim has none. */
  readonly detail: string;
}

export interface SearchOptions {
  readonly group?: ItemGroup;
  readonly slot?: EquipSlot;
  /** Default 50 (docs/items.md 6.3). */
  readonly limit?: number;
}

/** ItemTables plus lookups and search for the ui (contract request: add these to src/shared). */
export interface ItemCatalogue extends ItemTables {
  readonly cacheId: number;
  /** Entries after dedupe. */
  readonly size: number;
  /** Entry for an id or any of its aliases. */
  entry(id: number): CatalogueEntry | undefined;
  name(id: number): string | undefined;
  search(query: string, opts?: SearchOptions): readonly CatalogueEntry[];
  /** Whether a launcher fires this ammo (family and tier); undefined when either id is unknown. */
  ammoAllowed(weaponId: number, ammoId: number): boolean | undefined;
  /** Ammo family of an ammo id, undefined when it is not ammo. */
  ammoFamily(id: number): AmmoFamily | undefined;
  /** Kg of one item, 0 when unknown. */
  weight(id: number): number;
}

const SKILL_SHORT = ['Attack', 'Defence', 'Strength', 'Hitpoints', 'Ranged', 'Prayer', 'Magic'];

export function bonusesOf(b: readonly number[]): Bonuses {
  const v = (i: number): number => b[i] ?? 0;
  return {
    attack: { stab: v(0), slash: v(1), crush: v(2), magic: v(3), ranged: v(4) },
    defence: { stab: v(5), slash: v(6), crush: v(7), magic: v(8), ranged: v(9) },
    strength: v(10),
    rangedStrength: v(11),
    magicDamage: v(12),
    prayer: v(13),
  };
}

// ---- consumables ---------------------------------------------------------------------------------------

const DOSE = /^(.*?)\s*\((\d)\)$/;

/** Base name and dose: "Saradomin brew(4)" -> ["Saradomin brew", 4]; no suffix -> [name, 0]. */
export function splitDose(name: string): readonly [string, number] {
  const mm = DOSE.exec(name);
  return mm ? [mm[1]!, Number(mm[2])] : [name, 0];
}

function potionFact(base: string, id: number): { fact: PotionRow; divine: boolean; mix: boolean } | null {
  const raid = RAID_POTION_BY_ID.get(id);
  if (raid) return { fact: raid, divine: false, mix: false };
  if (base === 'Forgotten brew') return { fact: FORGOTTEN_BREW, divine: false, mix: false };
  const other = OTHER_POTIONS[base];
  if (other) return { fact: other, divine: false, mix: false };
  const div = DIVINE_BASE[base];
  if (div && POTIONS[div]) return { fact: POTIONS[div]!, divine: true, mix: false };
  const mix = MIX_BASE[base];
  if (mix && POTIONS[mix]) return { fact: POTIONS[mix]!, divine: false, mix: true };
  const p = POTIONS[base];
  return p ? { fact: p, divine: false, mix: false } : null;
}

/**
 * Next dose: same base name, dose - 1 (written with the item's own space before the bracket, as in "Egniol potion
 * (3)"), nearest id (LMS copies chain among themselves); -1 after (1).
 */
function nextDose(item: CatalogueItem, byName: ReadonlyMap<string, readonly number[]>): number {
  const [base, dose] = splitDose(item.name);
  if (dose <= 1) return -1;
  const gap = item.name.endsWith(` (${dose})`) ? ' ' : '';
  const ids = byName.get(`${base}${gap}(${dose - 1})`);
  if (!ids?.length) return -1;
  let best = ids[0]!;
  for (const i of ids) if (Math.abs(i - item.id) < Math.abs(best - item.id)) best = i;
  return best;
}

/** Hitpoints level the anglerfish's ConsumableDef.heal and detail quote; the engine heals by the live level. */
const ANGLER_HP = 99;

/** Search detail of the anglerfish, as consume() applies it: heal by level, cap level + heal. */
export function anglerfishDetail(): string {
  const h = anglerfishHeal(ANGLER_HP);
  return `Heals ${h} at ${ANGLER_HP} Hitpoints (by level), up to ${ANGLER_HP + h}`;
}

function consumableOf(item: CatalogueItem, byName: ReadonlyMap<string, readonly number[]>): { def?: CatalogueEntry['consumable']; detail: string } {
  const next = nextDose(item, byName);
  if (item.kind === 'food') {
    if (item.name === 'Anglerfish') return { def: { id: item.id, kind: 'food', heal: anglerfishHeal(ANGLER_HP), overheal: true, next: -1 }, detail: anglerfishDetail() };
    const heal = FOOD_HEALS[item.name];
    if (heal === undefined) return { detail: 'no effect' };
    return { def: { id: item.id, kind: COMBO_FOOD.has(item.name) ? 'combo_food' : 'food', heal, next: -1 }, detail: `Heals ${heal}` };
  }
  const [base] = splitDose(item.name);
  const p = potionFact(base, item.id);
  if (!p) return { detail: 'no effect' };
  const { fact, divine, mix } = p;
  const extra: Partial<PotionRow> = divine ? DIVINE_ROW : fact;
  const def = {
    id: item.id,
    kind: mix ? ('barbarian_mix' as const) : ('potion' as const),
    heal: mix ? MIX_HEAL : 0,
    next,
    ...(fact.boosts ? { boosts: fact.boosts } : {}),
    ...(fact.restorePrayer ? { restorePrayer: fact.restorePrayer } : {}),
    ...(fact.restoreStats ? { restoreStats: fact.restoreStats } : {}),
    ...(fact.restoreEnergy ? { restoreEnergy: fact.restoreEnergy } : {}),
    ...(fact.restoreSpec ? { restoreSpec: fact.restoreSpec } : {}),
    ...(fact.cure ? { cure: fact.cure } : {}),
    ...(extra.refuseAtHp ? { refuseAtHp: extra.refuseAtHp } : {}),
    ...(extra.selfDamage ? { selfDamage: extra.selfDamage } : {}),
    ...(extra.refusedWhile ? { refusedWhile: extra.refusedWhile } : {}),
    ...(extra.timed ? { timed: extra.timed } : {}),
    ...(divine ? { divine: true } : {}),
  };
  return { def, detail: divine ? `${fact.label}, held 5 min` : mix ? `${fact.label}, heals ${MIX_HEAL}` : fact.label };
}

// ---- search --------------------------------------------------------------------------------------------

/** Lower case, apostrophes / brackets / punctuation dropped, spaces collapsed (docs/items.md 6.3). */
export function normalise(s: string): string {
  return s.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9+]+/g, ' ').trim();
}

/** 0 exact, 1 name starts with query, 2 every word prefix-matches in order, 3 any order, 4 substring, 5 subsequence, -1 none. */
export function matchRank(name: string, query: string): number {
  if (!query) return 3;
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  const words = name.split(' ');
  const q = query.split(' ');
  let wi = 0;
  let inOrder = true;
  for (const part of q) {
    while (wi < words.length && !words[wi]!.startsWith(part)) wi++;
    if (wi >= words.length) {
      inOrder = false;
      break;
    }
    wi++;
  }
  if (inOrder) return 2;
  if (q.every((part) => words.some((w) => w.startsWith(part)))) return 3;
  if (name.includes(query)) return 4;
  const compact = query.replace(/ /g, '');
  let i = 0;
  for (const c of name) if (c === compact[i]) i++;
  return i === compact.length ? 5 : -1;
}

function offence(e: CatalogueEntry): number {
  const b = e.bonuses;
  return Math.max(b[0] ?? 0, b[1] ?? 0, b[2] ?? 0, b[3] ?? 0, b[4] ?? 0) + (b[10] ?? 0) + (b[11] ?? 0);
}

// ---- build ---------------------------------------------------------------------------------------------

function detailOf(e: Omit<CatalogueEntry, 'detail'>): string {
  if (!e.equipSlot) return '';
  const slot = e.equipSlot[0]!.toUpperCase() + e.equipSlot.slice(1);
  if (e.equipSlot !== 'weapon') return slot;
  return `${slot}${e.twoHanded ? ', 2h' : ''}, speed ${e.speed}`;
}

export function createItemCatalogue(index: CatalogueIndex): ItemCatalogue {
  const byName = new Map<string, number[]>();
  for (const it of index.items) {
    for (const id of [it.id, ...it.aliases]) {
      const l = byName.get(it.name);
      if (l) l.push(id);
      else byName.set(it.name, [id]);
    }
  }
  const entries = new Map<number, CatalogueEntry>();
  const alias = new Map<number, number>();
  const norm = new Map<number, string>();
  const list: CatalogueEntry[] = [];
  for (const it of index.items) {
    const equipSlot = it.kind === 'equip' ? (SLOT_BY_WEARPOS[it.slot] ?? null) : null;
    const group: ItemGroup = equipSlot ? GROUP_BY_SLOT[equipSlot] : it.kind === 'food' ? 'food' : 'potions';
    const category = equipSlot === 'weapon' ? weaponCategory(it.name, it.category) : null;
    let ammo: CatalogueEntry['ammo'] = null;
    let tier = 0;
    const paramFamily = AMMO_FAMILY_PARAM[it.ammoFamily];
    if (equipSlot === 'ammo') {
      ammo = paramFamily ?? AMMO_FAMILY_OP94[it.category] ?? null;
      tier = it.ammoTier || (ammo ? tierByName(ammo, it.name) : 0);
    } else if (equipSlot === 'weapon' && (category === 'bow' || category === 'crossbow' || paramFamily)) {
      // Launchers without param 1563 fire up to their own Ranged requirement (docs/items.md 7.4; params agree:
      // maple shortbow 30, magic shortbow 50, rune crossbow 61, dragon crossbow 64).
      ammo = paramFamily ?? (it.category === 106 ? 'none' : category === 'bow' ? 'arrow' : 'bolt');
      const rangedReq = it.reqs.find(([s]) => s === 4)?.[1] ?? 1;
      tier = it.ammoFamily ? it.ammoTier : rangedReq;
      if (paramFamily && it.ammoTier === 0 && paramFamily !== 'javelin') ammo = 'none';
    }
    const cons = it.kind === 'equip' ? null : consumableOf(it, byName);
    const base = { ...it, group, equipSlot, weaponCategory: category, ammo, tier, ...(cons?.def ? { consumable: cons.def } : {}) };
    const entry: CatalogueEntry = { ...base, detail: cons ? cons.detail : detailOf(base) };
    entries.set(it.id, entry);
    for (const a of it.aliases) alias.set(a, it.id);
    norm.set(it.id, normalise(it.name));
    list.push(entry);
  }

  const entry = (id: number): CatalogueEntry | undefined => entries.get(alias.get(id) ?? id);

  const combatCache = new Map<number, ItemCombatStats | null>();
  const combat = (id: number): ItemCombatStats | undefined => {
    let c = combatCache.get(id);
    if (c === undefined) {
      const e = entry(id);
      c = null;
      if (e?.equipSlot) {
        const styles: readonly WeaponStyle[] = STYLES_BY_CATEGORY[e.weaponCategory ?? 'unarmed'] ?? STYLES_BY_CATEGORY.unarmed!;
        c = {
          id,
          slot: e.equipSlot,
          twoHanded: e.twoHanded,
          bonuses: bonusesOf(e.bonuses),
          ...(e.weight ? { weight: e.weight } : {}),
          ...(e.equipSlot === 'weapon'
            ? { weapon: { speed: e.speed, range: e.range, category: e.weaponCategory ?? 'unarmed', styles, ...(e.specCost ? { specCost: e.specCost } : {}) } }
            : {}),
        };
      }
      combatCache.set(id, c);
    }
    return c ?? undefined;
  };

  const consumable = (id: number): ConsumableDef | undefined => {
    const e = entry(id);
    return e?.consumable ? { ...e.consumable, id } : undefined;
  };

  const search = (query: string, opts: SearchOptions = {}): readonly CatalogueEntry[] => {
    const q = normalise(query);
    const limit = opts.limit ?? 50;
    const hits: { e: CatalogueEntry; rank: number; n: string }[] = [];
    for (const e of list) {
      if (opts.group && e.group !== opts.group) continue;
      if (opts.slot && e.equipSlot !== opts.slot && !(opts.slot === 'quiver' && e.equipSlot === 'ammo')) continue;
      const n = norm.get(e.id)!;
      const rank = matchRank(n, q);
      if (rank >= 0) hits.push({ e, rank, n });
    }
    hits.sort((a, b) => a.rank - b.rank || offence(b.e) - offence(a.e) || a.n.length - b.n.length || a.n.localeCompare(b.n) || a.e.id - b.e.id);
    return hits.slice(0, limit).map((h) => h.e);
  };

  const ammoAllowed = (weaponId: number, ammoId: number): boolean | undefined => {
    const w = entry(weaponId);
    const a = entry(ammoId);
    if (!w || !a || a.equipSlot !== 'ammo') return undefined;
    if (!w.ammo || w.ammo === 'none' || !a.ammo) return false;
    return w.ammo === a.ammo && a.tier <= w.tier;
  };

  return {
    cacheId: index.cacheId,
    size: list.length,
    combat,
    consumable,
    ids: () => list.map((e) => e.id),
    entry,
    name: (id) => entry(id)?.name,
    search,
    ammoAllowed,
    ammoFamily: (id) => {
      const e = entry(id);
      return e?.equipSlot === 'ammo' && e.ammo && e.ammo !== 'none' ? e.ammo : undefined;
    },
    weight: (id) => entry(id)?.weight ?? 0,
  };
}

/** Requirement text for the picker ("Needs 85 Ranged"); skills beyond the sim's list by index. */
export function requirementText(e: CatalogueItem): string {
  return e.reqs.map(([s, l]) => `${l} ${SKILL_SHORT[s] ?? (s === 18 ? 'Slayer' : `skill ${s}`)}`).join(', ');
}
