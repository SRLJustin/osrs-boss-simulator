// Bank mode (docs/setup-ui.md 3.10): a layer over the setup modal that edits the setup's own loadout like the
// game's bank - withdraw 1 / 5 / 10 / X / All, shift-click to wear, deposit buttons, spellbook and rune pouch.

import { RUNE_POUCH_IDS, SPELLBOOKS, type ItemStack, type Loadout } from '../../shared';
import { WORN_ICON } from '../draw/ids';
import {
  BANK_QUANTITIES, BANK_TABS, bankSections, clampX, deposit, depositInventory, depositWorn, DOLL, shownLine, STACK_ALL, takeOff, wear, withdraw, withdrawAmount,
  type BankQuantity, type BankTab, type WearFrom, type WearRules,
} from './bank';
import type { CatalogueEntry } from './catalogue';
import { h } from './dom';
import { withSpellbook } from './magicSetup';
import { swapSlots } from './setups';

export interface BankIcons {
  item(id: number, qty: number, silhouette?: number): HTMLCanvasElement;
  silhouette(id: number): HTMLCanvasElement;
}

export interface BankHost extends WearRules {
  loadout(): Loadout;
  /** Apply an edit to the setup's loadout (the setup re-renders). */
  set(l: Loadout): void;
  icons: BankIcons;
  /** Every catalogue entry matching the query, runes included; null while the catalogue loads. */
  search(query: string): readonly CatalogueEntry[] | null;
  /** Ids used in any encounter's presets or the user's saved loadouts. */
  featured(): ReadonlySet<number>;
  nameOf(id: number): string;
  stackable(id: number): boolean;
  /** Popover menus and the pouch editor, placed in `host`. */
  openMenu(el: HTMLElement, anchor: HTMLElement, host: HTMLElement): void;
  closeMenu(): boolean;
  editPouch(anchor: HTMLElement, pouchId: number, host: HTMLElement): void;
  close(): void;
}

/** Drag one inventory slot onto another to swap them (the setup's inventory and the bank's). */
export function invDrag(el: HTMLElement, i: number, from: { at: number }, swap: (a: number, b: number) => void): void {
  el.draggable = true;
  el.ondragstart = () => (from.at = i);
  el.ondragover = (e) => (e.preventDefault(), el.classList.add('drag-over'));
  el.ondragleave = () => el.classList.remove('drag-over');
  el.ondrop = (e) => {
    e.preventDefault();
    if (from.at >= 0 && from.at !== i) swap(from.at, i);
  };
}

// The quantity choice lasts the session.
let quantity: BankQuantity = 1;
let xAmount = 14;

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export interface BankLayer extends HTMLElement {
  /** Redraw the worn items and inventory (after any loadout change, the pouch editor's included). */
  update(): void;
  /** Search again (the catalogue finished loading). */
  refresh(): void;
}

/** The bank layer; append it over the setup modal. `host.set` must call the layer's update(). */
export function createBank(host: BankHost): BankLayer {
  let tab: BankTab = 'all';
  const status = h('div', { class: 'bstatus', role: 'status' });
  const say = (t: string | null): void => void (status.textContent = t ?? '');
  const set = (l: Loadout, note: string | null = null): void => {
    host.set(l);
    say(note);
    // A redraw drops the focused slot; keep focus in the bank so Esc closes the bank, not the setup.
    if (!modal.contains(document.activeElement)) modal.focus();
  };

  // --- centre: search, tabs, grid, quantity ---------------------------------------------------------------
  const input = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'Loading items...', 'aria-label': 'Search the bank', class: 'bsearch' });
  const searchBox = h('div', { class: 'search' }, h('span', { class: 'mag' }), input);
  const tabButtons = BANK_TABS.map((t) => {
    const b = h('button', { type: 'button', text: t.label, role: 'tab', class: t.id === tab ? 'on' : '', 'aria-selected': t.id === tab ? 'true' : 'false' });
    b.onclick = () => {
      tab = t.id;
      tabButtons.forEach((x, i) => {
        x.classList.toggle('on', BANK_TABS[i]!.id === tab);
        x.setAttribute('aria-selected', BANK_TABS[i]!.id === tab ? 'true' : 'false');
      });
      refresh();
    };
    return b;
  });
  const grid = h('div', { class: 'bgrid', role: 'grid', 'aria-label': 'Bank items' });
  const spacer = h('div', { style: 'position:relative' });
  grid.append(spacer);
  const count = h('div', { class: 'bcount' });

  const qtyButtons = BANK_QUANTITIES.map((q) => h('button', { type: 'button', class: q === quantity ? 'on' : '', 'aria-pressed': q === quantity ? 'true' : 'false' }));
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

  const take = (e: CatalogueEntry, n: number | 'all'): void => {
    const r = withdraw(host.loadout(), e, n);
    set(r.loadout, r.note);
  };
  const wearFromBank = (e: CatalogueEntry): void => {
    const n = withdrawAmount(quantity, xAmount);
    wearFrom({ kind: 'bank', id: e.id, qty: e.stackable ? (n === 'all' ? STACK_ALL : n) : 1 });
  };
  const wearFrom = (from: WearFrom): void => {
    const r = wear(host.loadout(), from, host);
    if (r.loadout !== host.loadout()) set(r.loadout, r.note);
    else say(r.note);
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
        e.slot ? opt('Wear', () => wearFromBank(e)) : null,
      ),
      anchor,
      modal,
    );
  };

  type Row = { kind: 'head'; text: string } | { kind: 'cells'; items: readonly CatalogueEntry[] };
  const PITCH_W = 44;
  const PITCH_H = 40;
  let rows: Row[] = [];
  let cols = 0;
  let matches: { inLoadouts: CatalogueEntry[]; rest: CatalogueEntry[] } = { inLoadouts: [], rest: [] };
  let total: number | null = null;

  const layoutRows = (): void => {
    cols = Math.max(1, Math.floor((grid.clientWidth - 12 + 4) / PITCH_W));
    const chunk = (list: readonly CatalogueEntry[]): Row[] => {
      const out: Row[] = [];
      for (let i = 0; i < list.length; i += cols) out.push({ kind: 'cells', items: list.slice(i, i + cols) });
      return out;
    };
    rows = [];
    if (matches.inLoadouts.length) rows.push({ kind: 'head', text: 'In loadouts' }, ...chunk(matches.inLoadouts));
    if (matches.rest.length) rows.push({ kind: 'head', text: matches.inLoadouts.length ? 'Everything else' : 'All items' }, ...chunk(matches.rest));
  };
  const cell = (e: CatalogueEntry, left: number, top: number): HTMLElement => {
    const el = h(
      'button',
      { type: 'button', class: 'slot bcell', style: `left:${left}px;top:${top}px`, title: `${e.name}\n${e.detail}\nClick: withdraw. Shift-click: wear. Right-click: more.`, 'aria-label': e.name },
      iconFor(e),
    );
    el.onclick = (ev) => (ev.shiftKey ? e.slot ? wearFromBank(e) : say('That cannot be worn.') : take(e, withdrawAmount(quantity, xAmount)));
    el.oncontextmenu = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      itemMenu(e, el);
    };
    return el;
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
  // Only the rows in view (plus two each side) exist; a scroll inside the same rows does nothing.
  let drawn = '';
  const paint = (force = false): void => {
    spacer.style.height = `${rows.length * PITCH_H + 8}px`;
    const top = grid.scrollTop;
    const first = Math.max(0, Math.floor(top / PITCH_H) - 2);
    const end = Math.min(rows.length, Math.ceil((top + grid.clientHeight) / PITCH_H) + 2);
    if (!force && drawn === `${first}:${end}`) return;
    drawn = `${first}:${end}`;
    const out: HTMLElement[] = [];
    for (let r = first; r < end; r++) {
      const row = rows[r]!;
      const y = r * PITCH_H + 4;
      if (row.kind === 'head') out.push(h('div', { class: 'bhead', style: `top:${r * PITCH_H}px`, text: row.text }));
      else row.items.forEach((e, c) => out.push(cell(e, 6 + c * PITCH_W, y)));
    }
    spacer.replaceChildren(...out);
  };
  grid.onscroll = () => paint();
  const refresh = (): void => {
    total ??= host.search('')?.length ?? null;
    const found = host.search(input.value);
    input.placeholder = total === null ? 'Loading items...' : `Search ${total.toLocaleString('en-US')} items`;
    if (!found) return;
    matches = bankSections(found, tab, host.featured());
    const n = matches.inLoadouts.length + matches.rest.length;
    count.textContent = total === null ? '' : shownLine(n, total);
    grid.scrollTop = 0;
    layoutRows();
    grid.querySelector('.none')?.remove();
    if (!n) grid.append(h('div', { class: 'none', text: input.value ? `No items match "${input.value}".` : 'No items in this tab.' }));
    paint(true);
  };
  input.oninput = refresh;
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      layoutRows();
      paint(true);
    }).observe(grid);
  }

  const centre = h(
    'section',
    { class: 'bcol centre', 'aria-label': 'Bank' },
    searchBox,
    h('div', { class: 'btabs', role: 'tablist', 'aria-label': 'Bank tabs' }, ...tabButtons),
    grid,
    status,
    h('div', { class: 'bqty' }, h('span', { class: 'lbl', text: 'Quantity' }), h('div', { class: 'seg', role: 'group', 'aria-label': 'Withdraw quantity' }, ...qtyButtons), xBox),
    count,
  );

  // --- sides: worn items + spellbook, inventory ---------------------------------------------------------------
  const left = h('section', { class: 'bcol side', 'aria-label': 'Equipment' });
  const right = h('section', { class: 'bcol side', 'aria-label': 'Inventory' });
  const drag = { at: -1 };

  const slotButton = (stack: ItemStack | null | undefined, label: string, sil: number | undefined, tip: string): HTMLButtonElement => {
    const name = stack ? host.nameOf(stack.id) : label;
    return h(
      'button',
      { type: 'button', class: 'slot', title: stack ? `${name}${stack.qty > 1 ? ` x ${stack.qty.toLocaleString('en-US')}` : ''}${tip}` : `${label} (empty)`, 'aria-label': stack ? `${label}: ${name}` : `${label}: empty` },
      stack ? host.icons.item(stack.id, stack.qty, sil) : sil !== undefined ? host.icons.silhouette(sil) : null,
    );
  };

  const renderSides = (): void => {
    const l = host.loadout();
    const doll = h(
      'div',
      { class: 'doll' },
      ...DOLL.map((slot) => {
        if (!slot) return h('div');
        const el = slotButton(l.equipment[slot], cap(slot), WORN_ICON[slot], '\nClick: take it off.');
        el.onclick = () => {
          const r = takeOff(host.loadout(), slot, host.stackable);
          set(r.loadout, r.note);
        };
        return el;
      }),
    );
    const book = l.spellbook ?? 'standard';
    left.replaceChildren(
      h('div', { class: 'lbl', text: 'Equipment' }),
      doll,
      h('button', { type: 'button', class: 'btn', text: 'Deposit worn items', onclick: () => set(depositWorn(host.loadout())) }),
      h('div', { class: 'bhint', text: 'Shift-click an item to wear it. Click a worn item to take it off.' }),
      h(
        'div',
        { class: 'bbook' },
        h('div', { class: 'lbl', style: 'text-align:center', text: 'Spellbook' }),
        h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Spellbook' }, ...SPELLBOOKS.map((b) => {
          const el = h('button', { type: 'button', role: 'radio', 'aria-checked': b === book ? 'true' : 'false', class: b === book ? 'on' : '', text: cap(b) });
          el.onclick = () => set(withSpellbook(host.loadout(), b));
          return el;
        })),
      ),
    );

    const pouchTip = (): string => {
      const p = host.loadout().runePouch ?? [];
      return `\n${p.length ? p.map((r) => `${host.nameOf(r.id)} x ${r.qty.toLocaleString('en-US')}`).join(', ') : 'Empty'}\nRight-click: edit runes.`;
    };
    const inv = h(
      'div',
      { class: 'inv' },
      ...Array.from({ length: l.inventory.length }, (_, i) => {
        const stack = l.inventory[i];
        const pouch = !!stack && RUNE_POUCH_IDS.has(stack.id);
        const el = slotButton(stack, `Inventory slot ${i + 1}`, undefined, pouch ? pouchTip() : '\nClick: put it back. Shift-click: wear. Right-click: more.');
        el.onclick = (ev) => {
          if (!host.loadout().inventory[i]) return;
          if (ev.shiftKey) wearFrom({ kind: 'inventory', index: i });
          else set(deposit(host.loadout(), i));
        };
        el.oncontextmenu = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const s = host.loadout().inventory[i];
          if (!s) return;
          if (RUNE_POUCH_IDS.has(s.id)) return host.editPouch(el, s.id, modal);
          const opt = (text: string, fn: () => void): HTMLElement => h('button', { text, onclick: () => (host.closeMenu(), fn()) });
          host.openMenu(
            h(
              'div',
              { class: 'menu', role: 'menu' },
              h('div', { class: 'dim', style: 'padding:4px 10px;font-size:12px', text: host.nameOf(s.id) }),
              host.slotOf(s.id) ? opt('Wear', () => wearFrom({ kind: 'inventory', index: i })) : null,
              opt('Deposit', () => set(deposit(host.loadout(), i))),
            ),
            el,
            modal,
          );
        };
        invDrag(el, i, drag, (a, b) => set(swapSlots(host.loadout(), a, b)));
        return el;
      }),
    );
    right.replaceChildren(
      h('div', { class: 'lbl', text: 'Inventory' }),
      inv,
      h('button', { type: 'button', class: 'btn', text: 'Deposit inventory', onclick: () => set(depositInventory(host.loadout())) }),
      h('div', { class: 'bhint', text: 'Click an item to put it back. Drag one onto another slot to swap them. Right-click a rune pouch for its runes.' }),
      h('div', { class: 'grow' }),
      h('button', { type: 'button', class: 'btn primary done', text: 'Done', onclick: () => host.close() }),
    );
  };

  const modal = h(
    'div',
    { class: 'rl-setup bank', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Bank mode', tabindex: -1 },
    h(
      'header',
      {},
      h('h2', { text: 'Bank mode' }),
      h('span', { class: 'sub', text: host.loadout().name }),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', class: 'btn icon close', text: 'X', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => host.close() }),
    ),
    h('div', { class: 'bbody' }, left, centre, right),
  );
  modal.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    if (!host.closeMenu()) host.close();
  });
  modal.addEventListener('mousedown', (e) => {
    if (!(e.target as HTMLElement).closest('.menu')) host.closeMenu();
  });

  renderSides();
  requestAnimationFrame(refresh);
  setTimeout(() => modal.isConnected && input.focus(), 0);
  const layer = h('div', { class: 'rl-setup-backdrop bank-layer' }, modal);
  return Object.assign(layer, { refresh, update: renderSides });
}
