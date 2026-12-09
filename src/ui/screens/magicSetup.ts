// Setup screen helpers for magic: the rune pouch's contents and the spellbook / autocast choice (pure, tested).

import { autocastSpells, COMBAT_SPELLS, isRune, type Autocast, type ItemStack, type Loadout, type Spellbook } from '../../shared';

/** Rune types a pouch holds (both pouches; the task brief), and the most of one type. */
export const POUCH_TYPES = 4;
export const POUCH_MAX = 16000;

/** Base runes a pouch can hold, in the cache's order. Combination runes are left out (UNVERIFIED: wiki says they cannot be stored). */
export const POUCH_RUNES: readonly number[] = [554, 555, 556, 557, 558, 559, 560, 561, 562, 563, 564, 565, 566, 9075, 21880];

export const clampPouchQty = (n: number): number => Math.max(1, Math.min(POUCH_MAX, Math.floor(Number.isFinite(n) ? n : 1)));

/**
 * A pouch's rows from an edited list: unknown or combination runes dropped, a rune once (quantities add, capped),
 * at most POUCH_TYPES types, quantities 1..POUCH_MAX.
 */
export function normalisePouch(rows: readonly ItemStack[]): ItemStack[] {
  const out: ItemStack[] = [];
  for (const r of rows) {
    if (!isRune(r.id) || r.qty < 1) continue;
    const at = out.findIndex((o) => o.id === r.id);
    if (at >= 0) out[at] = { id: r.id, qty: clampPouchQty(out[at]!.qty + r.qty) };
    else if (out.length < POUCH_TYPES) out.push({ id: r.id, qty: clampPouchQty(r.qty) });
  }
  return out;
}

/** The loadout with this pouch content; an empty one removes the field. */
export function withPouch(l: Loadout, rows: readonly ItemStack[]): Loadout {
  const { runePouch: _, ...rest } = l;
  const pouch = normalisePouch(rows);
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
