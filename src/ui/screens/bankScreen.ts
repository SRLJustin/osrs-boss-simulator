// The setup screen's gear editing (docs/setup-ui.md 3.10), drawn like the game's bank: the character column
// (equipment, inventory, rune pouch slots, deposits, spellbook) and the Items tab (search, section tabs, the item
// grid, withdraw quantity). Click a slot, then an item, to fill that slot; drag items between the grid and the
// slots. Rules are in bank.ts and bankItems.ts.

import { SPELLBOOKS, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { WORN_ICON } from '../draw/ids';
import {
  BANK_QUANTITIES, CANNOT_WEAR, clampX, depositInventory, depositWorn, DOLL, dropItem, pouchClear, pouchSlots, STACK_ALL, wear, withdraw, withdrawAmount,
  type BankQuantity, type DragSource, type DropRules, type DropTarget,
} from './bank';
import { BANK_TABS, bankList, buildBankIndex, shownLine, type BankFacts, type BankIndex, type BankRow, type BankTab, type SlotFilter } from './bankItems';
import type { CatalogueEntry } from './catalogue';
import { h } from './dom';
import { runeLabel, withSpellbook } from './magicSetup';

export interface GearIcons {
  item(id: number, qty: number, silhouette?: number): HTMLCanvasElement;
  silhouette(id: number): HTMLCanvasElement;
}

/** A slot of the character column. */
export type SlotRef = { readonly kind: 'equip'; readonly slot: EquipSlot } | { readonly kind: 'inventory'; readonly index: number } | { readonly kind: 'pouch'; readonly index: number };

export interface GearHost extends DropRules {
  loadout(): Loadout;
  /** Apply an edit (the setup re-renders and calls update()); a note goes to the status line. */
  set(l: Loadout, note?: string | null): void;
  say(text: string): void;
  icons: GearIcons;
  /** Every catalogue entry, runes and the encounters' own items included; null while the catalogue loads. */
  entries(): readonly CatalogueEntry[] | null;
  facts(e: CatalogueEntry): BankFacts;
  /** Ids used in any encounter's presets or the saved loadouts (a new set when that changes). */
  featured(): ReadonlySet<number>;
  nameOf(id: number): string;
  slotWarnings(slot: EquipSlot): readonly string[];
  /** Right-click menu of a worn or inventory slot. */
  slotMenu(t: Exclude<SlotRef, { kind: 'pouch' }>, anchor: HTMLElement): void;
  openMenu(el: HTMLElement, anchor: HTMLElement): void;
  closeMenu(): boolean;
  /** The element the drag ghost is drawn in (positioned). */
  layer(): HTMLElement;
  /** Show the Items tab (a slot was clicked). */
  showItems(): void;
}

export interface GearUi {
  readonly character: HTMLElement;
  readonly items: HTMLElement;
  /** Redraw the slots (after any loadout change). */
  update(): void;
  /** List again (the catalogue loaded, or the loadouts changed). */
  refresh(): void;
  focusSearch(): void;
  /** Make a slot the target of the next pick (the same slot again clears it). */
  select(t: SlotRef): void;
}

// The quantity choice lasts the session.
let quantity: BankQuantity = 1;
let xAmount = 14;

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const sameRef = (a: SlotRef | null, b: SlotRef): boolean =>
  !!a && a.kind === b.kind && (a.kind === 'equip' ? a.slot === (b as { slot: EquipSlot }).slot : a.index === (b as { index: number }).index);
const dropKey = (t: SlotRef): string => (t.kind === 'equip' ? `eq:${t.slot}` : t.kind === 'inventory' ? `inv:${t.index}` : `pouch:${t.index}`);

/** data-drop value -> drop target. */
export function parseDrop(v: string | undefined): DropTarget | null {
  if (!v) return null;
  if (v === 'bank') return { kind: 'bank' };
  const [k, x] = v.split(':');
  if (k === 'eq' && x) return { kind: 'equip', slot: x as EquipSlot };
  if (k === 'inv' && x) return { kind: 'inventory', index: Number(x) };
  if (k === 'pouch' && x) return { kind: 'pouch', index: Number(x) };
  return null;
}

/** The grid filter while a slot is the target. */
export const slotFilter = (t: SlotRef | null): SlotFilter =>
  !t ? null : t.kind === 'equip' ? { kind: 'equip', slot: t.slot } : t.kind === 'pouch' ? { kind: 'pouch' } : { kind: 'inventory' };

export function createGear(host: GearHost): GearUi {
  let target: SlotRef | null = null;
  let tab: BankTab = 'all';
  const amount = (): number | 'all' => withdrawAmount(quantity, xAmount);
  const apply = (r: { loadout: Loadout; note: string | null }): boolean => {
    if (r.loadout !== host.loadout()) {
      host.set(r.loadout, r.note);
      return true;
    }
    if (r.note) host.say(r.note);
    return false;
  };

  // --- drag and drop (pointer events: they work in a framed page and need no dataTransfer) -----------------
  let drag: { src: DragSource; icon: ItemStack; x0: number; y0: number; active: boolean; ghost: HTMLElement | null; over: HTMLElement | null } | null = null;
  let suppressClick = false;
  const clearOver = (): void => {
    drag?.over?.classList.remove('drop-ok', 'drop-no');
    if (drag) drag.over = null;
  };
  const endDrag = (): void => {
    if (!drag) return;
    clearOver();
    drag.ghost?.remove();
    host.layer().classList.remove('dragging');
    if (drag.active) {
      suppressClick = true;
      setTimeout(() => (suppressClick = false), 0);
    }
    drag = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', endDrag);
    window.removeEventListener('keydown', onKey, true);
  };
  const targetAt = (x: number, y: number): HTMLElement | null => (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]') ?? null;
  const onMove = (e: PointerEvent): void => {
    if (!drag) return;
    if (e.buttons === 0) return endDrag(); // released outside the frame
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return;
      drag.active = true;
      host.closeMenu();
      const g = h('div', { class: 'drag-ghost', 'aria-hidden': 'true' }, host.icons.item(drag.icon.id, drag.icon.qty));
      host.layer().append(g);
      host.layer().classList.add('dragging');
      drag.ghost = g;
    }
    e.preventDefault();
    const m = host.layer().getBoundingClientRect();
    drag.ghost!.style.left = `${e.clientX - m.left - 18}px`;
    drag.ghost!.style.top = `${e.clientY - m.top - 16}px`;
    const el = targetAt(e.clientX, e.clientY);
    if (el === drag.over) return;
    clearOver();
    const t = parseDrop(el?.dataset.drop);
    if (!el || !t || (t.kind === 'bank' && drag.src.kind === 'bank')) return;
    const l = host.loadout();
    const r = dropItem(l, drag.src, t, amount(), host);
    el.classList.add(r.loadout === l && r.note ? 'drop-no' : 'drop-ok');
    drag.over = el;
  };
  const onUp = (e: PointerEvent): void => {
    if (!drag?.active) return endDrag();
    const t = parseDrop(targetAt(e.clientX, e.clientY)?.dataset.drop);
    const src = drag.src;
    endDrag();
    if (t) apply(dropItem(host.loadout(), src, t, amount(), host));
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || !drag) return;
    e.preventDefault();
    e.stopPropagation();
    endDrag();
  };
  const armDrag = (el: HTMLElement, src: () => { src: DragSource; icon: ItemStack } | null): void => {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.shiftKey || drag) return;
      const s = src();
      if (!s) return;
      drag = { ...s, x0: e.clientX, y0: e.clientY, active: false, ghost: null, over: null };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', endDrag);
      window.addEventListener('keydown', onKey, true);
    });
  };

  // --- the character column ----------------------------------------------------------------------------------
  const character = h('div', { class: 'cbody' });

  const tipOf = (stack: ItemStack | null | undefined, label: string, lines: readonly string[]): string =>
    [stack ? `${host.nameOf(stack.id)}${stack.qty > 1 ? ` x ${stack.qty.toLocaleString('en-US')}` : ''}` : `${label} (empty)`, ...lines].join('\n');

  const slotEl = (t: SlotRef, stack: ItemStack | null | undefined, label: string, sil: number | undefined, tip: readonly string[], warn = false): HTMLButtonElement => {
    const el = h(
      'button',
      { type: 'button', class: `slot${sameRef(target, t) ? ' sel' : ''}`, 'data-drop': dropKey(t), title: tipOf(stack, label, tip), 'aria-label': stack ? `${label}: ${host.nameOf(stack.id)}` : `${label}: empty` },
      stack ? host.icons.item(stack.id, stack.qty, sil) : sil !== undefined ? host.icons.silhouette(sil) : null,
      warn ? h('span', { class: 'warn' }) : null,
    );
    return el;
  };

  const renderCharacter = (): void => {
    const l = host.loadout();
    const doll = h(
      'div',
      { class: 'doll' },
      ...DOLL.map((slot) => {
        if (!slot) return h('div');
        const t: SlotRef = { kind: 'equip', slot };
        const warns = host.slotWarnings(slot);
        const el = slotEl(t, l.equipment[slot], cap(slot), WORN_ICON[slot], [...warns, 'Click: pick an item for this slot. Drag: move it. Right-click: more.'], warns.length > 0);
        el.onclick = () => !suppressClick && select(t);
        el.oncontextmenu = (e) => {
          e.preventDefault();
          e.stopPropagation();
          host.slotMenu(t, el);
        };
        armDrag(el, () => {
          const s = host.loadout().equipment[slot];
          return s ? { src: { kind: 'equip', slot }, icon: s } : null;
        });
        return el;
      }),
    );
    const inv = h(
      'div',
      { class: 'inv' },
      ...Array.from({ length: Math.max(28, l.inventory.length) }, (_, i) => {
        const t: SlotRef = { kind: 'inventory', index: i };
        const el = slotEl(t, l.inventory[i], `Inventory slot ${i + 1}`, undefined, ['Click: pick an item for this slot. Shift-click: wear. Drag: move it. Right-click: more.']);
        el.onclick = (e) => {
          if (suppressClick) return;
          if (e.shiftKey && host.loadout().inventory[i]) return void apply(wear(host.loadout(), { kind: 'inventory', index: i }, host));
          select(t);
        };
        el.oncontextmenu = (e) => {
          e.preventDefault();
          e.stopPropagation();
          host.slotMenu(t, el);
        };
        armDrag(el, () => {
          const s = host.loadout().inventory[i];
          return s ? { src: { kind: 'inventory', index: i }, icon: s } : null;
        });
        return el;
      }),
    );
    const slots = pouchSlots(l);
    const pouch = slots
      ? h(
          'div',
          { class: 'pouch' },
          h('div', { class: 'lbl', text: 'Rune pouch' }),
          h(
            'div',
            { class: 'pslots' },
            ...Array.from({ length: slots }, (_, i) => {
              const t: SlotRef = { kind: 'pouch', index: i };
              const r = l.runePouch?.[i];
              const el = slotEl(t, r, `Rune pouch slot ${i + 1}`, undefined, r ? ['Right-click: empty. Drag: move it out.'] : ['Click, then pick a rune. Drag a rune here.']);
              el.onclick = () => !suppressClick && select(t);
              el.oncontextmenu = (e) => {
                e.preventDefault();
                e.stopPropagation();
                const cur = host.loadout().runePouch?.[i];
                if (cur) host.set(pouchClear(host.loadout(), i), `${runeLabel(cur.id)} taken out of the pouch.`);
              };
              armDrag(el, () => {
                const s = host.loadout().runePouch?.[i];
                return s ? { src: { kind: 'pouch', index: i }, icon: s } : null;
              });
              return el;
            }),
          ),
        )
      : null;
    const book = l.spellbook ?? 'standard';
    character.replaceChildren(
      h(
        'div',
        { class: 'cgrids' },
        h('div', {}, h('div', { class: 'lbl', text: 'Equipment' }), doll),
        h('div', {}, h('div', { class: 'lbl', text: 'Inventory' }), inv),
      ),
      ...(pouch ? [pouch] : []),
      h(
        'div',
        { class: 'deps' },
        h('button', { type: 'button', class: 'btn sm', text: 'Deposit inventory', title: 'Put every inventory item back in the bank', onclick: () => host.set(depositInventory(host.loadout())) }),
        h('button', { type: 'button', class: 'btn sm', text: 'Deposit worn items', title: 'Put every worn item back in the bank', onclick: () => host.set(depositWorn(host.loadout())) }),
      ),
      h(
        'div',
        { class: 'book' },
        h('div', { class: 'lbl', text: 'Spellbook' }),
        h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Spellbook' }, ...SPELLBOOKS.map((b) => {
          const el = h('button', { type: 'button', role: 'radio', 'aria-checked': b === book ? 'true' : 'false', class: b === book ? 'on' : '', text: cap(b) });
          el.onclick = () => host.set(withSpellbook(host.loadout(), b));
          return el;
        })),
      ),
    );
  };

  // --- the Items tab -------------------------------------------------------------------------------------------
  const input = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'Loading items...', 'aria-label': 'Search items', class: 'bsearch' });
  const targetTag = h('button', { type: 'button', class: 'target', hidden: true, title: 'Stop filling this slot (Esc)' });
  const clearBtn = h('button', { type: 'button', class: 'clear', text: 'x', title: 'Clear search', 'aria-label': 'Clear search', tabindex: -1, hidden: true });
  const searchBox = h('div', { class: 'search' }, h('span', { class: 'mag' }), input, targetTag, clearBtn);
  const tabButtons = BANK_TABS.map((t) => {
    const b = h('button', { type: 'button', text: t.label, role: 'tab' });
    b.onclick = () => setTab(t.id);
    return b;
  });
  const syncTabs = (): void =>
    tabButtons.forEach((b, i) => {
      b.classList.toggle('on', BANK_TABS[i]!.id === tab);
      b.setAttribute('aria-selected', BANK_TABS[i]!.id === tab ? 'true' : 'false');
    });
  const grid = h('div', { class: 'bgrid', role: 'grid', 'aria-label': 'Items', 'data-drop': 'bank' });
  const spacer = h('div', { style: 'position:relative' });
  grid.append(spacer);
  const count = h('div', { class: 'bcount' });

  const qtyButtons = BANK_QUANTITIES.map((q) => h('button', { type: 'button' }));
  const xBox = h('input', { type: 'text', inputmode: 'numeric', value: xAmount, 'aria-label': 'Withdraw-X amount' });
  const syncQty = (): void =>
    qtyButtons.forEach((b, i) => {
      const q = BANK_QUANTITIES[i]!;
      b.textContent = q === 'x' ? `X: ${xAmount.toLocaleString('en-US')}` : q === 'all' ? 'All' : String(q);
      b.classList.toggle('on', q === quantity);
      b.setAttribute('aria-pressed', q === quantity ? 'true' : 'false');
    });
  qtyButtons.forEach((b, i) => (b.onclick = () => ((quantity = BANK_QUANTITIES[i]!), syncQty())));
  xBox.oninput = () => {
    const n = Number(xBox.value.replace(/[^0-9]/g, ''));
    if (n > 0) xAmount = clampX(n);
    quantity = 'x';
    syncQty();
  };
  xBox.onblur = () => void (xBox.value = String(xAmount));
  syncQty();

  const items = h(
    'div',
    { class: 'itemsTab' },
    searchBox,
    h('div', { class: 'btabs', role: 'tablist', 'aria-label': 'Item sections' }, ...tabButtons),
    grid,
    h('div', { class: 'bqty' }, h('span', { class: 'lbl', text: 'Quantity' }), h('div', { class: 'seg', role: 'group', 'aria-label': 'Withdraw quantity' }, ...qtyButtons), xBox),
    count,
  );

  // A bank item: click withdraws (or fills the target slot), shift-click wears, right-click lists the amounts.
  const fromBank = (e: CatalogueEntry, to: DropTarget): void => {
    const r = dropItem(host.loadout(), { kind: 'bank', id: e.id }, to, amount(), host);
    if (r.loadout === host.loadout()) return void (r.note && host.say(r.note));
    target = null;
    host.set(r.loadout, r.note);
    list();
    input.select();
  };
  const wearBank = (e: CatalogueEntry): void => {
    if (!e.slot) return host.say(CANNOT_WEAR);
    const n = amount();
    apply(wear(host.loadout(), { kind: 'bank', id: e.id, qty: e.stackable ? (n === 'all' ? STACK_ALL : n) : 1 }, host));
  };
  const take = (e: CatalogueEntry, n: number | 'all'): void => void apply(withdraw(host.loadout(), e, n));
  const activate = (e: CatalogueEntry, shift: boolean): void => {
    if (target) return fromBank(e, target);
    if (shift) return wearBank(e);
    take(e, amount());
  };
  const itemMenu = (e: CatalogueEntry, anchor: HTMLElement): void => {
    const opt = (text: string, fn: () => void): HTMLElement => h('button', { text, onclick: () => (host.closeMenu(), fn()) });
    host.openMenu(
      h(
        'div',
        { class: 'menu', role: 'menu' },
        h('div', { class: 'dim', style: 'padding:4px 10px;font-size:12px', text: e.name }),
        opt('Withdraw-1', () => take(e, 1)),
        opt('Withdraw-5', () => take(e, 5)),
        opt('Withdraw-10', () => take(e, 10)),
        opt(`Withdraw-${xAmount.toLocaleString('en-US')}`, () => take(e, xAmount)),
        opt('Withdraw-All', () => take(e, 'all')),
        e.slot ? opt('Wear', () => wearBank(e)) : null,
      ),
      anchor,
    );
  };

  type GridRow = { kind: 'head'; text: string; top: number } | { kind: 'cells'; items: readonly BankRow[]; top: number };
  const PITCH_W = 44;
  const PITCH_H = 40;
  const HEAD_H = 24;
  let sections: ReturnType<typeof bankList>['sections'] = [];
  let rows: GridRow[] = [];
  let height = 0;
  let index: BankIndex | null = null;
  let indexOf: { entries: readonly CatalogueEntry[]; featured: ReadonlySet<number> } | null = null;

  const layoutRows = (): void => {
    const cols = Math.max(1, Math.floor((grid.clientWidth - 12 + 4) / PITCH_W));
    rows = [];
    let y = 0;
    for (const s of sections) {
      rows.push({ kind: 'head', text: `${s.label} (${s.rows.length.toLocaleString('en-US')})`, top: y });
      y += HEAD_H;
      for (let i = 0; i < s.rows.length; i += cols) {
        rows.push({ kind: 'cells', items: s.rows.slice(i, i + cols), top: y });
        y += PITCH_H;
      }
    }
    height = y + 8;
  };
  // Painted icons are kept per id, so scrolling back does not draw them again ('sil' = not painted yet).
  const iconCache = new Map<number, HTMLCanvasElement>();
  const iconFor = (e: CatalogueEntry): HTMLCanvasElement => {
    const c = iconCache.get(e.id);
    if (c && !c.classList.contains('sil')) return c;
    const n = host.icons.item(e.id, 1, e.slot ? WORN_ICON[e.slot] : undefined);
    iconCache.set(e.id, n);
    return n;
  };
  const cell = (r: BankRow, left: number, top: number): HTMLElement => {
    const e = r.e;
    const how = target ? 'Click: put it in the chosen slot.' : 'Click: withdraw. Shift-click: wear.';
    const el = h(
      'button',
      {
        type: 'button', class: `slot bcell${r.featured ? ' feat' : ''}`, style: `left:${left}px;top:${top}px`, 'aria-label': e.name,
        title: `${e.name}\n${e.detail}${r.featured ? '\nUsed in a preset or saved loadout' : ''}\n${how} Drag onto a slot. Right-click: more.`,
      },
      iconFor(e),
    );
    el.onclick = (ev) => !suppressClick && activate(e, ev.shiftKey);
    el.oncontextmenu = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      itemMenu(e, el);
    };
    armDrag(el, () => ({ src: { kind: 'bank', id: e.id }, icon: { id: e.id, qty: 1 } }));
    return el;
  };
  let drawn = '';
  const paint = (force = false): void => {
    spacer.style.height = `${height}px`;
    const top = grid.scrollTop - PITCH_H;
    const bottom = grid.scrollTop + grid.clientHeight + PITCH_H;
    let first = rows.findIndex((r) => r.top + PITCH_H >= top);
    if (first < 0) first = rows.length;
    let end = first;
    while (end < rows.length && rows[end]!.top <= bottom) end++;
    if (!force && drawn === `${first}:${end}`) return;
    drawn = `${first}:${end}`;
    const out: HTMLElement[] = [];
    for (let i = first; i < end; i++) {
      const row = rows[i]!;
      if (row.kind === 'head') out.push(h('div', { class: 'bhead', style: `top:${row.top}px`, text: row.text }));
      else row.items.forEach((r, c) => out.push(cell(r, 6 + c * PITCH_W, row.top + 4)));
    }
    spacer.replaceChildren(...out);
  };
  grid.onscroll = () => paint();

  const ensureIndex = (): BankIndex | null => {
    const entries = host.entries();
    if (!entries) return null;
    const featured = host.featured();
    if (!index || indexOf?.entries !== entries || indexOf.featured !== featured) {
      index = buildBankIndex(entries, host.facts, featured);
      indexOf = { entries, featured };
    }
    return index;
  };
  const targetText = (t: SlotRef): string => (t.kind === 'equip' ? `${cap(t.slot)} slot` : t.kind === 'inventory' ? `Inventory slot ${t.index + 1}` : `Pouch slot ${t.index + 1}`);
  const list = (): void => {
    targetTag.hidden = !target;
    targetTag.textContent = target ? `${targetText(target)}  x` : '';
    clearBtn.hidden = !input.value;
    syncTabs();
    const idx = ensureIndex();
    if (!idx) return;
    input.placeholder = `Search ${idx.listed.toLocaleString('en-US')} items`;
    const res = bankList(idx, input.value, tab, slotFilter(target));
    sections = res.sections;
    count.textContent = shownLine(res.shown, idx.listed, idx.hidden);
    grid.scrollTop = 0;
    layoutRows();
    grid.querySelector('.none')?.remove();
    if (!res.shown) grid.append(h('div', { class: 'none', text: input.value ? `No items match "${input.value}".` : 'No items in this section.' }));
    paint(true);
  };
  const setTab = (t: BankTab): void => {
    tab = t;
    list();
  };
  input.oninput = list;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const first = sections[0]?.rows[0];
      if (first) activate(first.e, e.shiftKey);
    } else if (e.key === 'Escape') {
      if (input.value) input.value = '';
      else if (target) target = null;
      else return;
      e.stopPropagation();
      renderCharacter();
      list();
    }
  };
  clearBtn.onclick = () => {
    input.value = '';
    list();
    input.focus();
  };
  targetTag.onclick = () => {
    target = null;
    renderCharacter();
    list();
  };
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      layoutRows();
      paint(true);
    }).observe(grid);
  }

  const select = (t: SlotRef): void => {
    target = sameRef(target, t) ? null : t;
    if (target) tab = 'all';
    host.closeMenu();
    host.showItems();
    renderCharacter();
    list();
    if (target) {
      input.focus();
      input.select();
    }
  };

  renderCharacter();
  syncTabs();
  requestAnimationFrame(list);
  return {
    character,
    items,
    update: renderCharacter,
    refresh: list,
    focusSearch: () => {
      host.showItems();
      input.focus();
      input.select();
    },
    select,
  };
}
