// Item catalogue for the setup screen's search (docs/setup-ui.md 3.4, docs/items.md 6): every equipable,
// potion and food obj in the cache, deduped, with category, slot and a short detail, plus the ranked search.

import { RUNE_POUCH_IDS, runeName, type ConsumableDef, type EquipSlot, type ItemTables, type ObjDef, type Skill } from '../../shared';
import { POUCH_RUNES } from './magicSetup';
import { slotForWearPos } from './setups';

export const CATEGORIES = ['all', 'weapon', 'armour', 'jewellery', 'gloves', 'boots', 'ammo', 'potion', 'food', 'rune'] as const;
export type Category = (typeof CATEGORIES)[number];
export type ItemCategory = Exclude<Category, 'all'>;

export const CATEGORY_LABEL: Readonly<Record<Category, string>> = {
  all: 'All items', weapon: 'Weapons', armour: 'Armour', jewellery: 'Jewellery', gloves: 'Gloves',
  boots: 'Boots', ammo: 'Ammo', potion: 'Potions', food: 'Food', rune: 'Runes',
};

export interface CatalogueEntry {
  readonly id: number;
  /** Name without a trailing "(...)" variant. */
  readonly base: string;
  /** Trailing "(4)", "(p++)" or "" (shown dim). */
  readonly variant: string;
  readonly name: string;
  readonly category: ItemCategory;
  readonly slot: EquipSlot | null;
  readonly twoHanded: boolean;
  readonly stackable: boolean;
  /** The engine has combat or consumable data for it. */
  readonly known: boolean;
  /** Right-hand detail: "Weapon, 2h", "Ring", "Heals 20", "+4+10% Ranged". */
  readonly detail: string;
  /** Normalised words of the name, for matching. */
  readonly words: readonly string[];
  readonly norm: string;
}

const SLOT_CATEGORY: Readonly<Partial<Record<EquipSlot, ItemCategory>>> = {
  weapon: 'weapon', head: 'armour', cape: 'armour', body: 'armour', shield: 'armour', legs: 'armour',
  amulet: 'jewellery', ring: 'jewellery', hands: 'gloves', feet: 'boots', ammo: 'ammo',
};

const SLOT_LABEL: Readonly<Record<EquipSlot, string>> = {
  head: 'Head', cape: 'Cape', amulet: 'Neck', weapon: 'Weapon', body: 'Body', shield: 'Shield', legs: 'Legs',
  hands: 'Hands', feet: 'Feet', ring: 'Ring', ammo: 'Ammo', quiver: 'Quiver',
};

const SKILL_SHORT: Readonly<Record<Skill, string>> = {
  attack: 'Attack', strength: 'Strength', defence: 'Defence', ranged: 'Ranged', magic: 'Magic', prayer: 'Prayer', hitpoints: 'HP', agility: 'Agility',
};

/** Combination runes the engine splits into their runes when casting (shared/spells.ts COMBINATION_RUNES). */
const COMBINATION_NAMES: Readonly<Record<number, string>> = {
  4694: 'Steam rune', 4695: 'Mist rune', 4696: 'Dust rune', 4697: 'Smoke rune', 4698: 'Mud rune', 4699: 'Lava rune',
  28929: 'Sunfire rune', 30843: 'Aether rune',
};

/** Runes and the two rune pouches: no combat or consumable data, so they are always listed (not read from the cache scan). */
export const RUNE_ENTRIES: readonly CatalogueEntry[] = [
  ...POUCH_RUNES.map((id) => ({ id, name: `${runeName(id)} rune`, detail: 'Rune', stackable: true })),
  ...Object.entries(COMBINATION_NAMES).map(([id, name]) => ({ id: Number(id), name, detail: 'Combination rune', stackable: true })),
  ...[...RUNE_POUCH_IDS].map((id) => ({ id, name: id === 12791 ? 'Rune pouch' : 'Divine rune pouch', detail: 'Holds 4 rune types', stackable: false })),
].map((r): CatalogueEntry => ({ ...r, base: r.name, variant: '', category: 'rune', slot: null, twoHanded: false, known: true, words: nameWords(r.name), norm: normalise(r.name) }));

/** Rune entries matching a query and the filter (none when another category or a worn slot is targeted). */
export function searchRunes(query: string, f: SearchFilter): CatalogueEntry[] {
  if ((f.category !== 'all' && f.category !== 'rune') || !fitsTarget(RUNE_ENTRIES[0]!, f.slot)) return [];
  const q = normalise(query);
  const ranked: { e: CatalogueEntry; r: number }[] = [];
  for (const e of RUNE_ENTRIES) {
    const r = matchRank(e, q);
    if (r >= 0) ranked.push({ e, r });
  }
  return ranked.sort((a, b) => a.r - b.r || a.e.id - b.e.id).map((x) => x.e);
}

const WEAR_OPS =new Set(['wield', 'wear', 'equip']);

/** Lower case, apostrophes dropped, other punctuation except + as spaces, collapsed. */
export function normalise(s: string): string {
  return s.toLowerCase().replace(/['`]/g, '').replace(/[^a-z0-9+]+/g, ' ').trim();
}

/** Words to match against: apostrophes both dropped ("dhide") and as breaks ("d hide"). */
export function nameWords(name: string): string[] {
  const split = name.toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim().split(' ');
  return [...new Set([...normalise(name).split(' '), ...split])].filter(Boolean);
}

export function splitVariant(name: string): { base: string; variant: string } {
  const m = /^(.*?)\s*(\([^()]*\))$/.exec(name);
  return m && m[1] ? { base: m[1], variant: m[2]! } : { base: name, variant: '' };
}

/** Level effect on one line, equal boosts merged: "+5+15% Att/Str/Def", "-10% Att/Str". */
export function boostDetail(c: ConsumableDef | undefined): string {
  const by = new Map<string, string[]>();
  for (const b of c?.boosts ?? []) {
    const amt = `${b.flat < 0 || b.percent < 0 ? '' : '+'}${b.flat || ''}${b.percent ? `${b.percent > 0 && b.flat ? '+' : ''}${b.percent}%` : ''}`;
    by.set(amt, [...(by.get(amt) ?? []), SKILL_SHORT[b.skill].slice(0, 3)]);
  }
  return [...by].map(([amt, sk]) => `${amt} ${sk.join('/')}`).join(', ');
}

/** "Heals 20", "+4+10% Ranged", "Restores Prayer". */
export function consumableDetail(c: ConsumableDef | undefined): string {
  if (!c) return 'no effect in sim';
  const parts: string[] = [];
  if (c.heal > 0) parts.push(`Heals ${c.heal}`);
  for (const b of c.boosts ?? []) {
    if (b.flat < 0 || b.percent < 0) continue;
    parts.push(`+${b.flat}${b.percent ? `+${b.percent}%` : ''} ${SKILL_SHORT[b.skill]}`);
  }
  if (c.restorePrayer && !c.restoreStats) parts.push('Restores Prayer');
  if (c.restoreStats) parts.push('Restores stats');
  return parts.slice(0, 2).join(', ') || 'no effect in sim';
}

function makeEntry(o: ObjDef, category: ItemCategory, slot: EquipSlot | null, items: ItemTables): CatalogueEntry {
  const { base, variant } = splitVariant(o.name);
  const twoHanded = slot === 'weapon' && (items.combat(o.id)?.twoHanded ?? o.wearPos2 === 5);
  const known = slot ? items.combat(o.id) !== undefined : items.consumable(o.id) !== undefined;
  const detail = slot
    ? `${SLOT_LABEL[slot]}${twoHanded ? ', 2h' : ''}${known ? '' : ' - no sim stats'}`
    : consumableDetail(items.consumable(o.id));
  return { id: o.id, base, variant, name: o.name, category, slot, twoHanded, stackable: o.stackable, known, detail, words: nameWords(o.name), norm: normalise(o.name) };
}

/** Classify one obj, or null when it is not listed (noted, unnamed, cosmetic, no wear/eat/drink op). */
export function classify(o: ObjDef, items: ItemTables): CatalogueEntry | null {
  if (o.notedTemplate >= 0 || !o.name || o.name === 'null') return null;
  const ops = o.iops.map((s) => (s ?? '').toLowerCase());
  if (ops[0] === 'eat') return makeEntry(o, 'food', null, items);
  if (ops[0] === 'drink') return makeEntry(o, 'potion', null, items);
  const slot = items.combat(o.id)?.slot ?? (o.wearPos1 >= 0 ? slotForWearPos(o.wearPos1) : null);
  if (!slot) return null;
  const cat = SLOT_CATEGORY[slot === 'quiver' ? 'ammo' : slot];
  if (!cat) return null;
  if (!items.combat(o.id) && !ops.some((s) => WEAR_OPS.has(s))) return null;
  return makeEntry(o, cat, slot, items);
}

/** Stat params that make two same-named objs different (docs/items.md 3.1). */
const STAT_PARAMS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 189, 299];

function dedupeKey(o: ObjDef, e: CatalogueEntry): string {
  return `${e.name}|${e.slot ?? e.category}|${STAT_PARAMS.map((p) => o.params?.get(p) ?? 0).join(',')}`;
}

/** Every obj id that decodes, from 0 until a long run of misses. */
export function enumerateObjs(get: (id: number) => ObjDef | undefined, maxMisses = 4096): ObjDef[] {
  const out: ObjDef[] = [];
  for (let id = 0, miss = 0; miss < maxMisses; id++) {
    const o = get(id);
    if (o) {
      out.push(o);
      miss = 0;
    } else miss++;
  }
  return out;
}

/** Build the catalogue: classify, dedupe by (name, slot, stats) keeping noted-link > engine-known > lowest id. */
export function buildCatalogue(objs: Iterable<ObjDef>, items: ItemTables): CatalogueEntry[] {
  const best = new Map<string, { o: ObjDef; e: CatalogueEntry }>();
  const score = (o: ObjDef, e: CatalogueEntry): number => (e.known ? 2 : 0) + (o.notedId >= 0 ? 1 : 0);
  for (const o of objs) {
    const e = classify(o, items);
    if (!e) continue;
    const k = dedupeKey(o, e);
    const cur = best.get(k);
    if (!cur || score(o, e) > score(cur.o, cur.e) || (score(o, e) === score(cur.o, cur.e) && o.id < cur.o.id)) best.set(k, { o, e });
  }
  return [...best.values()].map((v) => v.e).sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
}

// --- the engine's item catalogue (src/engine/items/catalogue.ts ItemCatalogue), read structurally --------
// UiDeps.items is typed ItemTables; when the app passes the full catalogue (contract request: ItemCatalogue in
// src/shared), its search, dedupe and aliases are used instead of the cache scan above.

export interface ExternalEntry {
  readonly id: number;
  readonly name: string;
  readonly group: string;
  readonly equipSlot: EquipSlot | null;
  readonly twoHanded: boolean;
  readonly stackable: boolean;
  readonly detail: string;
}

export interface ExternalCatalogue {
  readonly size: number;
  search(query: string, opts?: { readonly group?: string; readonly slot?: EquipSlot; readonly limit?: number }): readonly ExternalEntry[];
}

const GROUP_OF: Readonly<Record<ItemCategory, string>> = {
  weapon: 'weapons', armour: 'armour', jewellery: 'jewellery', gloves: 'gloves', boots: 'boots', ammo: 'ammo', potion: 'potions', food: 'food', rune: 'runes',
};
const CATEGORY_OF: Readonly<Record<string, ItemCategory>> = Object.fromEntries(Object.entries(GROUP_OF).map(([k, v]) => [v, k as ItemCategory]));

export function asExternal(items: ItemTables): ExternalCatalogue | null {
  const x = items as Partial<ExternalCatalogue>;
  return typeof x.search === 'function' && typeof x.size === 'number' ? (items as unknown as ExternalCatalogue) : null;
}

/** An engine catalogue entry as a ui row. */
export function fromExternal(e: ExternalEntry, items: ItemTables): CatalogueEntry {
  const { base, variant } = splitVariant(e.name);
  const slot = e.equipSlot;
  const known = slot ? items.combat(e.id) !== undefined : items.consumable(e.id) !== undefined;
  const category = CATEGORY_OF[e.group] ?? (slot ? (SLOT_CATEGORY[slot] ?? 'armour') : 'potion');
  const detail = slot ? e.detail || SLOT_LABEL[slot] : known ? e.detail || consumableDetail(items.consumable(e.id)) : 'no effect in sim';
  return { id: e.id, base, variant, name: e.name, category, slot, twoHanded: e.twoHanded, stackable: e.stackable, known, detail, words: nameWords(e.name), norm: normalise(e.name) };
}

/** Search the engine catalogue with the ui's filter; featured ids first on an empty query. */
export function searchExternal(ext: ExternalCatalogue, items: ItemTables, query: string, f: SearchFilter, memo: Map<number, CatalogueEntry>): SearchResult {
  const slot = f.slot === null || f.slot === 'inventory' ? undefined : f.slot;
  const hits = f.category === 'rune' ? [] : ext.search(query, { ...(f.category === 'all' ? {} : { group: GROUP_OF[f.category] }), ...(slot ? { slot } : {}), limit: 1 << 20 });
  const entries = hits.map((e) => {
    let m = memo.get(e.id);
    if (!m) memo.set(e.id, (m = fromExternal(e, items)));
    return m;
  });
  const runes = searchRunes(query, f);
  if (normalise(query)) return { entries: [...entries, ...runes], featuredCount: 0 };
  const feat = f.featured ?? new Set<number>();
  const first = entries.filter((e) => feat.has(e.id));
  const rest = entries.filter((e) => !feat.has(e.id)).sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  return { entries: [...first, ...rest, ...runes], featuredCount: first.length };
}

export interface SearchFilter {
  readonly category: Category;
  /** Target slot: equipment slot, 'inventory' (anything), or null (no target). */
  readonly slot: EquipSlot | 'inventory' | null;
  /** Ids listed first on an empty query (the encounter's preset items). */
  readonly featured?: ReadonlySet<number>;
}

export function fitsTarget(e: CatalogueEntry, slot: SearchFilter['slot']): boolean {
  if (slot === null || slot === 'inventory') return true;
  if (slot === 'quiver') return e.slot === 'ammo' || e.slot === 'quiver';
  return e.slot === slot;
}

/** 0 exact, 1 starts with, 2 every word prefix-matches, 3 substring; -1 no match. */
export function matchRank(e: CatalogueEntry, q: string): number {
  if (!q) return 0;
  if (e.norm === q) return 0;
  if (e.norm.startsWith(q)) return 1;
  const qw = q.split(' ');
  if (qw.every((w) => e.words.some((x) => x.startsWith(w)))) return 2;
  if (e.norm.includes(q) || e.norm.replace(/ /g, '').includes(q.replace(/ /g, ''))) return 3;
  return -1;
}

export interface SearchResult {
  readonly entries: readonly CatalogueEntry[];
  /** Index where the "In presets" group ends (empty query only), else 0. */
  readonly featuredCount: number;
}

export function search(cat: readonly CatalogueEntry[], query: string, f: SearchFilter): SearchResult {
  const q = normalise(query);
  const pool = cat.filter((e) => (f.category === 'all' || e.category === f.category) && fitsTarget(e, f.slot));
  if (!q) {
    const feat = f.featured ?? new Set<number>();
    const first = pool.filter((e) => feat.has(e.id));
    return { entries: [...first, ...pool.filter((e) => !feat.has(e.id)), ...searchRunes('', f)], featuredCount: first.length };
  }
  const ranked: { e: CatalogueEntry; r: number }[] = [];
  for (const e of pool) {
    const r = matchRank(e, q);
    if (r >= 0) ranked.push({ e, r });
  }
  ranked.sort((a, b) => a.r - b.r || a.e.name.localeCompare(b.e.name) || a.e.id - b.e.id);
  return { entries: [...ranked.map((x) => x.e), ...searchRunes(query, f)], featuredCount: 0 };
}
