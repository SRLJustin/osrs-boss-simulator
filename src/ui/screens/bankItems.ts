// The setup screen's item list (docs/setup-ui.md 3.10): which section an item goes in, which variants are hidden
// and the order inside a section. Pure; the grid is drawn by bankScreen.ts.

import type { Bonuses, ConsumableDef, EquipSlot, ItemTables } from '../../shared';
import { fitsTarget, matchRank, normalise, type CatalogueEntry } from './catalogue';
import { POUCH_RUNES } from './magicSetup';

export type BankTab = 'all' | 'weapons' | 'ammo' | 'armour' | 'runes' | 'potions' | 'food' | 'other';

export const BANK_TABS: readonly { readonly id: BankTab; readonly label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'weapons', label: 'Weapons' }, { id: 'ammo', label: 'Ammo' }, { id: 'armour', label: 'Armour' },
  { id: 'runes', label: 'Runes' }, { id: 'potions', label: 'Potions' }, { id: 'food', label: 'Food' }, { id: 'other', label: 'Other' },
];

export type BankGroup =
  | 'melee' | 'ranged' | 'magic'
  | 'arrows' | 'bolts' | 'thrown' | 'javelins' | 'chinchompas' | 'ammo'
  | 'head' | 'cape' | 'neck' | 'body' | 'legs' | 'shield' | 'hands' | 'feet' | 'ring'
  | 'runes' | 'potions' | 'food' | 'other';

/** Every group in display order: its tab and its heading in the grid. */
export const BANK_GROUPS: readonly { readonly id: BankGroup; readonly tab: Exclude<BankTab, 'all'>; readonly label: string }[] = [
  { id: 'melee', tab: 'weapons', label: 'Weapons - melee' },
  { id: 'ranged', tab: 'weapons', label: 'Weapons - ranged' },
  { id: 'magic', tab: 'weapons', label: 'Weapons - magic' },
  { id: 'arrows', tab: 'ammo', label: 'Ammo - arrows' },
  { id: 'bolts', tab: 'ammo', label: 'Ammo - bolts' },
  { id: 'thrown', tab: 'ammo', label: 'Ammo - darts, knives and thrown' },
  { id: 'javelins', tab: 'ammo', label: 'Ammo - javelins' },
  { id: 'chinchompas', tab: 'ammo', label: 'Ammo - chinchompas' },
  { id: 'ammo', tab: 'ammo', label: 'Ammo - other' },
  { id: 'head', tab: 'armour', label: 'Armour - head' },
  { id: 'cape', tab: 'armour', label: 'Armour - cape' },
  { id: 'neck', tab: 'armour', label: 'Armour - neck' },
  { id: 'body', tab: 'armour', label: 'Armour - body' },
  { id: 'legs', tab: 'armour', label: 'Armour - legs' },
  { id: 'shield', tab: 'armour', label: 'Armour - shield and off-hand' },
  { id: 'hands', tab: 'armour', label: 'Armour - hands' },
  { id: 'feet', tab: 'armour', label: 'Armour - feet' },
  { id: 'ring', tab: 'armour', label: 'Armour - ring' },
  { id: 'runes', tab: 'runes', label: 'Runes and pouches' },
  { id: 'potions', tab: 'potions', label: 'Potions' },
  { id: 'food', tab: 'food', label: 'Food' },
  { id: 'other', tab: 'other', label: 'Other' },
];
const GROUP_ORDER = new Map(BANK_GROUPS.map((g, i) => [g.id, i]));
export const groupTab = (g: BankGroup): Exclude<BankTab, 'all'> => BANK_GROUPS[GROUP_ORDER.get(g)!]!.tab;

/** What the item tables know about an entry, beyond the catalogue row. */
export interface BankFacts {
  readonly weaponCategory: string | null;
  readonly bonuses: Bonuses | null;
  readonly consumable: ConsumableDef | null;
}

export function bankFacts(items: ItemTables, id: number): BankFacts {
  const c = items.combat(id);
  return { weaponCategory: c?.weapon?.category ?? null, bonuses: c?.bonuses ?? null, consumable: items.consumable(id) ?? null };
}

/** Combat interfaces that fire missiles; staves cast. Anything else is melee unless its bonuses say otherwise. */
const RANGED_CATEGORIES = new Set(['bow', 'crossbow', 'thrown', 'chinchompa', 'salamander']);
const MAGIC_CATEGORIES = new Set(['staff', 'powered_staff', 'bladed_staff']);
/** Interfaces that say little about the style (mjolnirs, sceptres, banners, unknown): the biggest attack bonus decides. */
const VAGUE_CATEGORIES = new Set(['polestaff', 'banner', 'unarmed']);
const THROWN_NAME = /\b(dart|knife|thrownaxe|throwing axe)s?\b/i;

const ARMOUR_GROUP: Readonly<Partial<Record<EquipSlot, BankGroup>>> = {
  head: 'head', cape: 'cape', amulet: 'neck', body: 'body', legs: 'legs', shield: 'shield', hands: 'hands', feet: 'feet', ring: 'ring',
};

function ammoGroup(name: string): BankGroup {
  if (/chinchompa/i.test(name)) return 'chinchompas';
  if (/javelin/i.test(name)) return 'javelins';
  if (THROWN_NAME.test(name)) return 'thrown';
  if (/\bbolts?\b/i.test(name)) return 'bolts';
  if (/\barrows?\b/i.test(name)) return 'arrows';
  return 'ammo';
}

function weaponStyle(category: string | null, b: Bonuses | null): BankGroup {
  if (category && RANGED_CATEGORIES.has(category)) return 'ranged';
  if (category && MAGIC_CATEGORIES.has(category)) return 'magic';
  if (category && !VAGUE_CATEGORIES.has(category)) return 'melee';
  if (!b) return 'melee';
  const melee = Math.max(b.attack.stab, b.attack.slash, b.attack.crush);
  if (b.attack.magic > melee && b.attack.magic >= b.attack.ranged) return 'magic';
  if (b.attack.ranged > melee) return 'ranged';
  return 'melee';
}

/**
 * The one group an entry is listed in: runes and pouches, potions and food by the catalogue's own category; worn
 * ammo, and stackable thrown weapons (darts, knives, chinchompas), in Ammo by name; other weapons by their combat
 * interface (melee, ranged, magic); other worn items by slot; anything else Other.
 */
export function bankGroupOf(e: Pick<CatalogueEntry, 'category' | 'slot' | 'stackable' | 'name'>, f: Pick<BankFacts, 'weaponCategory' | 'bonuses'>): BankGroup {
  if (e.category === 'rune') return 'runes';
  if (e.category === 'potion') return 'potions';
  if (e.category === 'food') return 'food';
  if (!e.slot) return 'other';
  if (e.slot === 'ammo' || e.slot === 'quiver') return ammoGroup(e.name);
  if (e.slot === 'weapon') {
    const cat = f.weaponCategory;
    if (e.stackable && ((cat !== null && (cat === 'thrown' || cat === 'chinchompa')) || THROWN_NAME.test(e.name) || /chinchompa|javelin/i.test(e.name))) return ammoGroup(e.name);
    return weaponStyle(cat, f.bonuses);
  }
  return ARMOUR_GROUP[e.slot] ?? 'other';
}

// --- variants ----------------------------------------------------------------------------------------------

export type HideRule = 'locked' | 'uncharged' | 'degraded' | 'dose' | 'poison' | 'cosmetic';

/** Each rule, first match wins (docs/setup-ui.md 3.10). A hidden item is still listed when its full name is typed. */
export const HIDE_RULES: readonly { readonly id: HideRule; readonly text: string }[] = [
  { id: 'locked', text: 'Locked copies: "(l)" in the name.' },
  { id: 'uncharged', text: 'Uncharged or spent: "uncharged", "(empty)", "(inactive)" or "(inert)" in the name.' },
  { id: 'degraded', text: 'Degraded or broken: Barrows " 100/75/50/25/0" when the fresh item is listed, crystal " n/10", "broken".' },
  { id: 'dose', text: 'Lower doses and charges: "(n)" when the same item with a higher n is listed, and the bare name when numbered ones are.' },
  { id: 'poison', text: 'Weaker poison: "(p)", "(p+)", "(kp)" when the "(p++)" item is listed.' },
  { id: 'cosmetic', text: 'Cosmetic copies: "<name> (<tag>)" with the same slot and stats as a listed <name>, unless the tag changes what it does.' },
];

/** Suffix tags that change what an item does, so a same-stats copy is kept: imbued, enchanted, charged, lit, poison... */
export const FUNCTIONAL_TAGS: ReadonlySet<string> = new Set(['i', 'e', 'ei', 'ri', 'c', 'a', 'au', 'u', 'r', 'lit', 'full', 'p', 'p+', 'p++', 'kp']);

export interface VariantItem {
  readonly id: number;
  readonly name: string;
  /** Equal for two items with the same slot and stats (or the same consumable effect). */
  readonly statKey: string;
  readonly group: BankGroup;
}

const DOSE = /^(.*?)\s*\((\d{1,2})\)$/;
const TAG = /^(.*\S)\s*\(([^()]+)\)$/;
const BARROWS = /^(.*\S)\s+(?:100|75|50|25|0)$/;

/** Hidden variants of a list (id -> the rule that hides it). */
export function hiddenVariants(list: readonly VariantItem[]): Map<number, HideRule> {
  const byName = new Map<string, VariantItem[]>();
  for (const v of list) {
    const k = normalise(v.name);
    byName.set(k, [...(byName.get(k) ?? []), v]);
  }
  const maxDose = new Map<string, number>();
  for (const v of list) {
    const m = DOSE.exec(v.name);
    if (!m) continue;
    const k = `${v.group}|${normalise(m[1]!)}`;
    maxDose.set(k, Math.max(maxDose.get(k) ?? 0, Number(m[2])));
  }
  const has = (name: string): boolean => byName.has(normalise(name));
  const out = new Map<number, HideRule>();
  for (const v of list) {
    const n = v.name;
    let rule: HideRule | null = null;
    if (/\(l\)/i.test(n)) rule = 'locked';
    else if (/\buncharged\b|\((?:empty|inactive|inert)\)/i.test(n)) rule = 'uncharged';
    else if (/\b\d\/10\b|\bbroken\b/i.test(n) || (BARROWS.test(n) && has(BARROWS.exec(n)![1]!))) rule = 'degraded';
    else {
      const d = DOSE.exec(n);
      if (d ? Number(d[2]) < maxDose.get(`${v.group}|${normalise(d[1]!)}`)! : maxDose.has(`${v.group}|${normalise(n)}`)) rule = 'dose';
      else if (/\((?:p|p\+|kp)\)/i.test(n) && has(n.replace(/\((?:p|p\+|kp)\)/i, '(p++)'))) rule = 'poison';
      else {
        const t = TAG.exec(n);
        if (t && !/^\d+$/.test(t[2]!) && !FUNCTIONAL_TAGS.has(t[2]!.toLowerCase()) &&byName.get(normalise(t[1]!))?.some((b) => b.statKey === v.statKey && b.id !== v.id)) rule = 'cosmetic';
      }
    }
    if (rule) out.set(v.id, rule);
  }
  return out;
}

// --- order ----------------------------------------------------------------------------------------------

const melee = (b: Bonuses): number => Math.max(b.attack.stab, b.attack.slash, b.attack.crush) + b.strength;
const ranged = (b: Bonuses): number => b.attack.ranged + b.rangedStrength;
const magic = (b: Bonuses): number => b.attack.magic + 3 * b.magicDamage;

/**
 * How good an item is inside its group (higher first): weapons by their style's attack bonus plus its strength;
 * ammo by ranged strength and attack; armour by its best style's offence, then defence and prayer; potions with an
 * effect in the sim by the size of it; food by heal; runes pouches first, then the cache's rune order.
 */
export function rankScore(group: BankGroup, id: number, f: Pick<BankFacts, 'bonuses' | 'consumable'>): number {
  const b = f.bonuses;
  switch (group) {
    case 'melee': return b ? melee(b) : 0;
    case 'ranged': return b ? ranged(b) : 0;
    case 'magic': return b ? magic(b) : 0;
    case 'runes': {
      const at = POUCH_RUNES.indexOf(id);
      return at >= 0 ? 100 - at : id === 27281 ? 1000 : 999;
    }
    case 'potions': {
      const c = f.consumable;
      if (!c) return 0;
      const up = (c.boosts ?? []).reduce((s, x) => s + Math.max(0, x.flat) + Math.max(0, x.percent), 0);
      return 100 + up + c.heal + (c.restorePrayer ? 20 : 0) + (c.restoreStats ? 10 : 0);
    }
    case 'food': return f.consumable?.heal ?? 0;
    case 'other': return 0;
    default: {
      if (!b) return 0;
      if (GROUP_ORDER.get(group)! < GROUP_ORDER.get('head')!) return ranged(b);
      const def = Object.values(b.defence).reduce((s, x) => s + Math.max(0, x), 0);
      return 2 * Math.max(melee(b), ranged(b), magic(b)) + def / 5 + 2 * b.prayer;
    }
  }
}

// --- the list ---------------------------------------------------------------------------------------------

export interface BankRow {
  readonly e: CatalogueEntry;
  readonly group: BankGroup;
  readonly score: number;
  readonly hidden: HideRule | null;
  /** Used in an encounter preset or a saved loadout: ranks first in its group and is never hidden. */
  readonly featured: boolean;
}

export interface BankIndex {
  readonly rows: readonly BankRow[];
  /** Rows listed with no search (not hidden). */
  readonly listed: number;
  readonly hidden: number;
}

const statKeyOf = (e: CatalogueEntry, f: BankFacts): string =>
  e.slot ? `${e.slot}|${f.weaponCategory ?? ''}|${f.bonuses ? JSON.stringify(f.bonuses) : ''}` : `${e.category}|${e.detail}`;

export function buildBankIndex(entries: readonly CatalogueEntry[], facts: (e: CatalogueEntry) => BankFacts, featured: ReadonlySet<number>): BankIndex {
  const pre = entries.map((e) => {
    const f = facts(e);
    const group = bankGroupOf(e, f);
    return { e, f, group, statKey: statKeyOf(e, f) };
  });
  const hide = hiddenVariants(pre.map((p) => ({ id: p.e.id, name: p.e.name, statKey: p.statKey, group: p.group })));
  const rows = pre.map((p): BankRow => {
    const feat = featured.has(p.e.id);
    return { e: p.e, group: p.group, score: rankScore(p.group, p.e.id, p.f), hidden: feat ? null : (hide.get(p.e.id) ?? null), featured: feat };
  });
  const hidden = rows.filter((r) => r.hidden).length;
  return { rows, listed: rows.length - hidden, hidden };
}

/** A slot the next pick fills: the grid then lists only what fits it. */
export type SlotFilter = { readonly kind: 'equip'; readonly slot: EquipSlot } | { readonly kind: 'pouch' } | { readonly kind: 'inventory' } | null;

export interface BankSection {
  readonly group: BankGroup;
  readonly label: string;
  readonly rows: readonly BankRow[];
}

/**
 * The grid's sections for a tab, a query and a slot filter, in group order. No query: listed rows, featured first,
 * then by score, then name. A query: matching rows (a hidden one only when its full name is typed), ranked by match
 * first.
 */
export function bankList(index: BankIndex, query: string, tab: BankTab, filter: SlotFilter = null): { sections: BankSection[]; shown: number } {
  const q = normalise(query);
  const by = new Map<BankGroup, { r: BankRow; m: number }[]>();
  for (const r of index.rows) {
    if (tab !== 'all' && groupTab(r.group) !== tab) continue;
    if (filter?.kind === 'equip' && !fitsTarget(r.e, filter.slot)) continue;
    if (filter?.kind === 'pouch' && !POUCH_RUNES.includes(r.e.id)) continue;
    let m = 0;
    if (q) {
      m = r.hidden ? (r.e.norm === q ? 0 : -1) : matchRank(r.e, q);
      if (m < 0) continue;
    } else if (r.hidden) continue;
    const l = by.get(r.group);
    if (l) l.push({ r, m });
    else by.set(r.group, [{ r, m }]);
  }
  const sections: BankSection[] = [];
  let shown = 0;
  for (const g of BANK_GROUPS) {
    const l = by.get(g.id);
    if (!l) continue;
    l.sort((a, b) => a.m - b.m || Number(b.r.featured) - Number(a.r.featured) || b.r.score - a.r.score || a.r.e.name.localeCompare(b.r.e.name) || a.r.e.id - b.r.e.id);
    sections.push({ group: g.id, label: g.label, rows: l.map((x) => x.r) });
    shown += l.length;
  }
  return { sections, shown };
}

/** The count line under the grid. */
export function shownLine(shown: number, listed: number, hidden: number): string {
  const f = (n: number): string => n.toLocaleString('en-US');
  return `${f(shown)} of ${f(listed)} shown${hidden ? `, ${f(hidden)} variants hidden` : ''}.`;
}
