// Setup screen helpers for magic: the rune pouch's contents and the spellbook / autocast choice (pure, tested).

import { autocastSpells, COMBAT_SPELLS, runeName, type Autocast, type ItemStack, type Loadout, type Spellbook } from '../../shared';

/**
 * Rune types a pouch holds and the most of one type (wiki: 16,000 each). The rune pouch holds 3 types and the
 * divine rune pouch (27281) 4.
 */
export const POUCH_TYPES = 4;
export const pouchTypes = (pouchId: number): number => (pouchId === 27281 ? 4 : 3);
export const POUCH_MAX = 16000;

/** Combination runes; the wiki's Divine rune pouch loadouts hold dust, steam and aether runes. */
export const COMBINATION_NAMES: Readonly<Record<number, string>> = {
  4694: 'Steam rune', 4695: 'Mist rune', 4696: 'Dust rune', 4697: 'Smoke rune', 4698: 'Mud rune', 4699: 'Lava rune',
  28929: 'Sunfire rune', 30843: 'Aether rune',
};

/** Runes a pouch can hold: base runes in the cache's order, then the combination runes. */
export const POUCH_RUNES: readonly number[] = [
  554, 555, 556, 557, 558, 559, 560, 561, 562, 563, 564, 565, 566, 9075, 21880,
  ...Object.keys(COMBINATION_NAMES).map(Number),
];

/** Item name of a pouch rune ("Air rune", "Dust rune"). */
export const runeLabel = (id: number): string => COMBINATION_NAMES[id] ?? `${runeName(id)} rune`;

export const clampPouchQty = (n: number): number => Math.max(1, Math.min(POUCH_MAX, Math.floor(Number.isFinite(n) ? n : 1)));

/**
 * A pouch's rows from an edited list: unknown ids dropped, a rune once (quantities add, capped),
 * at most `types` types (default the divine pouch's), quantities 1..POUCH_MAX.
 */
export function normalisePouch(rows: readonly ItemStack[], types = POUCH_TYPES): ItemStack[] {
  const out: ItemStack[] = [];
  for (const r of rows) {
    if (!POUCH_RUNES.includes(r.id) || r.qty < 1) continue;
    const at = out.findIndex((o) => o.id === r.id);
    if (at >= 0) out[at] = { id: r.id, qty: clampPouchQty(out[at]!.qty + r.qty) };
    else if (out.length < types) out.push({ id: r.id, qty: clampPouchQty(r.qty) });
  }
  return out;
}

/** The loadout with this pouch content; an empty one removes the field. */
export function withPouch(l: Loadout, rows: readonly ItemStack[], types = POUCH_TYPES): Loadout {
  const { runePouch: _, ...rest } = l;
  const pouch = normalisePouch(rows, types);
  return pouch.length ? { ...rest, runePouch: pouch } : rest;
}

/** Autocast spells the worn weapon offers in the loadout's book. */
export const autocastChoices = (l: Loadout, weaponCategory: string | null): number[] =>
  autocastSpells(l.equipment.weapon?.id, weaponCategory, l.spellbook ?? 'standard');

/** A spellbook choice; an autocast from another book is dropped. */
export function withSpellbook(l: Loadout, book: Spellbook): Loadout {
  const { autocast, ...rest } = l;
  return { ...rest, spellbook: book, ...(autocast && COMBAT_SPELLS.get(autocast.spell)?.book === book ? { autocast } : {}) };
}

/** An autocast choice (null clears it). */
export function withAutocast(l: Loadout, spell: number | null, defensive = false): Loadout {
  const { autocast: _, ...rest } = l;
  return spell === null ? rest : { ...rest, autocast: { spell, defensive } as Autocast };
}
