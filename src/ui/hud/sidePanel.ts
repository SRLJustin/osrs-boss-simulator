// Side panel: stone tabs and the tab contents (inventory, equipment, prayer, combat, skills, spellbook).
// The settings tab's contents are settingsTab.ts (interface 116).
// Tab switches are client-only and instant (docs/engine.md 14); everything else enqueues packets.

import { AUTOCAST_CATEGORIES, EQUIP_SLOTS, PRAYERS, SIDE_TABS, type EquipSlot, type MenuEntry, type PlayerHud, type Prayer, type SideTab, type Skill } from '../../shared';
import { AUTO_RETALIATE, COMBAT_BOX_OFF, COMBAT_BOX_ON, COMBAT_STYLE_ICONS, EQUIP_SLOT_TILE, PRAYER_GLOW, PRAYER_ICON, SIDE_PANEL_BG_FIXED, SIDE_PANEL_BG_RESIZABLE, SKILL_ICON, SPEC_BUTTON, TAB_ICON, TAB_SELECTED, WORN_ICON } from '../draw/ids';
import type { EffectiveHud } from './predict';
import { createItemDrag, DEFAULT_DRAG_DELAY_MS } from '../input/drag';
import type { Press, UiPanel } from '../input/layer';
import type { Rect } from '../menu/contextMenu';
import { buildEquipmentMenu, buildInventoryMenu, buildPrayerMenu, CANCEL, prayerName, simpleEntry } from '../menu/entries';
import { COLORS, stackLabel, stoneBox, type HudEnv } from './env';
import { STYLE_TOOLTIP_COLORS, STYLE_TOOLTIP_METRICS, styleTooltipLines, styleTooltipRect } from './styleTooltip';
import { inside, inventorySlotAt, inventorySlotRect, prayerAt, prayerRect } from './layout';
import { createSettingsTab, type SettingsTabHooks } from './settingsTab';
import { drawSpellbook, spellbookEntries } from './spellbook';
import { activeAutocast, autocastEntries, autocastList, autocastPick, drawAutocastButtons, drawAutocastPick } from './autocast';

export const TAB_LABEL: Readonly<Record<SideTab, string>> = {
  combat: 'Combat Options',
  skills: 'Skills',
  inventory: 'Inventory',
  equipment: 'Worn Equipment',
  prayer: 'Prayer',
  spellbook: 'Magic',
  settings: 'Settings',
};

/** The 29 book slots; Deadeye / Mystic Vigour take Eagle Eye / Mystic Might's slots when unlocked. */
export function prayerBook(hud: PlayerHud): Prayer[] {
  const book = PRAYERS.slice(0, 29) as Prayer[];
  if (hud.unlocks.deadeyeMysticVigour) {
    book[book.indexOf('eagle_eye')] = 'deadeye';
    book[book.indexOf('mystic_might')] = 'mystic_vigour';
  }
  return book;
}

/** Paper doll positions inside the content box (equipment tab). */
const DOLL: Readonly<Record<EquipSlot, readonly [number, number]>> = {
  head: [77, 8],
  quiver: [118, 8], // right of the head, above ammo (was overlapping the ammo slot)
  cape: [36, 47],
  amulet: [77, 47],
  ammo: [118, 47],
  weapon: [21, 86],
  body: [77, 86],
  shield: [133, 86],
  legs: [77, 126],
  hands: [21, 166],
  feet: [77, 166],
  ring: [133, 166],
};

export function dollRect(content: Rect, slot: EquipSlot): Rect {
  const [x, y] = DOLL[slot];
  return { x: content.x + x, y: content.y + y, w: 36, h: 36 };
}

/** Spec bar state: hidden when the weapon has no spec, dim when energy is below its cost. */
export function specState(hud: PlayerHud): 'none' | 'low' | 'ready' {
  if (hud.specCost === undefined) return 'none';
  return hud.specEnergy >= hud.specCost * 10 ? 'ready' : 'low';
}

/** Staves stack their styles in the left column beside the Spell buttons (script 7593's autocast branch). */
export const staffLayout = (category: string | null): boolean => category !== null && AUTOCAST_CATEGORIES.has(category);

/**
 * Style button box by slot (0 top left .. 3 bottom right), as script 7593 sets interface 593 on desktop:
 * 71x47 at x 20 / 99, y 45 / 99; a staff's 71x32 stacked at x 20, y 45 + 36 per slot.
 */
export function styleRect(content: Rect, slot: number, staff = false): Rect {
  if (staff) return { x: content.x + 20, y: content.y + 45 + slot * 36, w: 71, h: 32 };
  return { x: content.x + 20 + (slot % 2) * 79, y: content.y + 45 + Math.floor(slot / 2) * 54, w: 71, h: 47 };
}

/** Button slot of each style: the game's per category (3-style weapons leave the bottom left empty). */
export function styleSlots(category: string | null, count: number): number[] {
  const t = category && !staffLayout(category) ? COMBAT_STYLE_ICONS[category] : undefined;
  return t && t.slots.length === count ? [...t.slots] : Array.from({ length: count }, (_, i) => i);
}

// Script 7593: Auto Retaliate 150x44 centred at y 153, the spec bar 150x28 7 px below it.
const autoRetaliateRect = (c: Rect): Rect => ({ x: c.x + 20, y: c.y + 153, w: 150, h: 44 });
const specRect = (c: Rect): Rect => ({ x: c.x + 20, y: c.y + 204, w: 150, h: 28 });

/**
 * Skills tab: the client's 3 x 8 grid, row by row (Attack Hitpoints Mining / Strength Agility Smithing /
 * Defence Herblore Fishing / Ranged ... / Prayer ... / Magic ...). The sim's 8 skills sit in their own cells;
 * the other cells are drawn as dim stones.
 */
export const SKILL_CELLS: ReadonlyMap<number, Skill> = new Map<number, Skill>([
  [0, 'attack'], [1, 'hitpoints'], [3, 'strength'], [4, 'agility'], [6, 'defence'], [9, 'ranged'], [12, 'prayer'], [15, 'magic'],
]);
export const skillRect = (c: Rect, i: number): Rect => ({ x: c.x + (i % 3) * 63, y: c.y + 2 + Math.floor(i / 3) * 32, w: 62, h: 31 });

export function createSidePanel(env: HudEnv, settingsHooks: SettingsTabHooks = {}): UiPanel {
  const { tabs } = env;
  const settings = createSettingsTab(env, settingsHooks);
  const settingsShown = (): boolean => tabs.open && tabs.active === 'settings';
  let settingsHeld = false;
  const hud = (): EffectiveHud | null => {
    const s = env.snapshot();
    return s ? env.predict.apply(s.hud) : null;
  };
  const tick = (): number => env.snapshot()?.tick ?? 0;
  const raw = (): PlayerHud => env.snapshot()!.hud;
  const contentShown = (): boolean => tabs.open;
  /** Inventory Use: picks the item for a target click (a spell picked before is dropped). */
  const useItem = (obj: number) => (slot: number): void => {
    if (!env.useTarget) return;
    env.useTarget.selected = { slot, obj };
    if (env.spellTarget) env.spellTarget.selected = null;
  };
  const drag = createItemDrag(() => {
    const a = env.settings.get().plugins.antiDrag;
    return a.on ? a : { delayMs: DEFAULT_DRAG_DELAY_MS, requireShift: false, ctrlDragsNow: true };
  });
  let dragAt = { x: 0, y: 0 };
  const invSlotAt = (x: number, y: number): number =>
    tabs.open && tabs.active === 'inventory' ? inventorySlotAt(env.layout().content, x, y) : -1;

  const selectTab = (tab: SideTab): void => {
    const modern = env.layout().layout !== 'fixed';
    if (tabs.active === tab && modern) tabs.open = !tabs.open;
    else {
      tabs.active = tab;
      tabs.open = true;
    }
  };

  const contentEntries = (x: number, y: number, h: EffectiveHud): readonly MenuEntry[] => {
    const c = env.layout().content;
    const d = env.menuDeps;
    switch (tabs.active) {
      case 'inventory': {
        const slot = inventorySlotAt(c, x, y);
        const stack = slot >= 0 ? h.inventory[slot] : null;
        return stack ? buildInventoryMenu(slot, stack, d, useItem(stack.id), h.runePouch) : [];
      }
      case 'equipment': {
        const slot = EQUIP_SLOTS.find((s) => inside(dollRect(c, s), x, y));
        const stack = slot ? h.equipment[slot] : undefined;
        return slot && stack ? buildEquipmentMenu(slot, stack, d) : [];
      }
      case 'prayer': {
        const book = prayerBook(h);
        const i = prayerAt(c, book.length, x, y);
        const p = book[i];
        if (!p) return [];
        return buildPrayerMenu(p, h.activePrayers.includes(p), d).map((e) =>
          e.option === 'Cancel'
            ? e
            : {
                ...e,
                select: (t: number) => {
                  // Script 462 refuses on the client (level too low, no points): message, no change.
                  const refused = env.predict.pressPrayer(p, raw(), tick());
                  if (refused) env.clientMessage(refused);
                  else e.select(t);
                },
              },
        );
      }
      case 'combat': {
        const cast = autocastEntries(env, h, c, x, y, weaponCategory(env, h));
        if (cast) return cast;
        const names = h.styles;
        const category = weaponCategory(env, h);
        const slots = styleSlots(category, names.length);
        const i = names.findIndex((_, k) => inside(styleRect(c, slots[k]!, staffLayout(category)), x, y));
        if (i >= 0)
          return [
            simpleEntry(names[i]!, (t) => {
              env.predict.pressStyle(i, tick());
              env.input.push({ kind: 'combat', styleIndex: i, t, frameId: d.frameId() });
            }),
            CANCEL,
          ];
        if (inside(autoRetaliateRect(c), x, y))
          return [simpleEntry('Auto retaliate', (t) => env.input.push({ kind: 'combat', autoRetaliate: !h.autoRetaliate, t, frameId: d.frameId() })), CANCEL];
        if (specState(h) !== 'none' && inside(specRect(c), x, y))
          return [
            simpleEntry('Use', (t) => {
              env.predict.pressSpec(raw(), tick());
              env.input.push({ kind: 'spec', t, frameId: d.frameId() });
            }, 'Special Attack'),
            CANCEL,
          ];
        return [];
      }
      case 'spellbook':
        return spellbookEntries(env, c, x, y, h);
      default:
        return [];
    }
  };

  return {
    id: 'side',
    contains(x, y) {
      const L = env.layout();
      return L.tabs.some((t) => inside(t.rect, x, y)) || (contentShown() && inside(L.panel, x, y));
    },
    pointerDown: () => true,
    press(p: Press) {
      if (settingsShown() && inside(env.layout().content, p.x, p.y)) {
        settingsHeld = settings.press(env.layout().content, p);
        return settingsHeld;
      }
      const slot = p.button === 0 ? invSlotAt(p.x, p.y) : -1;
      if (slot < 0 || !hud()?.inventory[slot]) return false;
      drag.start(slot, p.x, p.y, p.t, p.shift);
      dragAt = { x: p.x, y: p.y };
      // Act on press (engine.md 12 rule 2); a drag that follows still swaps. With an item picked by Use a click
      // drops the selection (item on item is not modelled).
      const stack = hud()!.inventory[slot]!;
      if (env.useTarget?.selected) {
        env.useTarget.selected = null;
        return true;
      }
      const top = buildInventoryMenu(slot, stack, env.menuDeps, useItem(stack.id), hud()!.runePouch)[0];
      top?.select(p.t);
      return true;
    },
    move(x, y, now, ctrl) {
      if (settingsHeld) return settings.move(x);
      dragAt = { x, y };
      drag.move(x, y, now, ctrl);
    },
    release(p: Press) {
      if (settingsHeld) {
        settingsHeld = false;
        return settings.release();
      }
      const r = drag.end(invSlotAt(p.x, p.y));
      if (r.kind === 'swap') env.input.push({ kind: 'invswap', from: r.from, to: r.to, t: p.t, frameId: env.menuDeps.frameId() });
    },
    cancel() {
      settingsHeld = false;
      settings.release();
      drag.end(-1);
    },
    draw(ctx, frame) {
      drawSidePanel(ctx, env, env.predict.apply(frame.snapshot.hud), drag.dragging);
      if (settingsShown()) settings.draw(ctx, env.layout().content);
      const stack = drag.dragging >= 0 ? frame.snapshot.hud.inventory[drag.dragging] : null;
      if (stack) {
        ctx.save();
        ctx.globalAlpha = 0.6;
        drawItem(ctx, env, stack.id, stack.qty, dragAt.x - 18, dragAt.y - 16, false);
        ctx.restore();
      }
    },
    entriesAt(x: number, y: number, _p: Press) {
      const L = env.layout();
      const tab = L.tabs.find((t) => inside(t.rect, x, y));
      if (tab) return [simpleEntry(TAB_LABEL[tab.tab], () => selectTab(tab.tab)), CANCEL];
      if (settingsShown() && inside(L.content, x, y)) return settings.entriesAt(L.content, x, y);
      const h = hud();
      return h ? contentEntries(x, y, h) : [];
    },
  };
}

function drawSidePanel(ctx: CanvasRenderingContext2D, env: HudEnv, hud: EffectiveHud, draggingSlot: number): void {
  const L = env.layout();
  const s = env.settings.get().interface;
  const alpha = s.transparentSidePanel && L.layout === 'resizable-modern' ? 0.75 : 1;
  if (env.tabs.open) {
    const bg = L.layout === 'fixed' ? SIDE_PANEL_BG_FIXED : SIDE_PANEL_BG_RESIZABLE;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (!env.sprites.drawIn(ctx, bg, L.panel.x, L.panel.y, L.panel.w, L.panel.h)) stoneBox(ctx, L.panel, 1);
    ctx.restore();
    drawContent(ctx, env, hud, L.content, draggingSlot);
  }
  for (const t of L.tabs) {
    const selected = env.tabs.open && t.tab === env.tabs.active;
    stoneBox(ctx, t.rect, 1, selected);
    if (selected) env.sprites.drawIn(ctx, TAB_SELECTED, t.rect.x, t.rect.y, t.rect.w, t.rect.h);
    const icon = env.sprites.sprite(TAB_ICON[t.tab]);
    if (icon) env.sprites.draw(ctx, TAB_ICON[t.tab], t.rect.x + (t.rect.w - icon.maxWidth) / 2, t.rect.y + (t.rect.h - icon.maxHeight) / 2);
    else env.text.draw(ctx, TAB_LABEL[t.tab].slice(0, 3), t.rect.x + t.rect.w / 2, t.rect.y + 22, COLORS.orange, { font: 'p11', align: 'center' });
  }
}

function drawContent(ctx: CanvasRenderingContext2D, env: HudEnv, hud: EffectiveHud, c: Rect, draggingSlot: number): void {
  switch (env.tabs.active) {
    case 'inventory':
      return drawInventory(ctx, env, hud, c, draggingSlot);
    case 'equipment':
      return drawEquipment(ctx, env, hud, c);
    case 'prayer':
      return drawPrayer(ctx, env, hud, c);
    case 'combat':
      return drawCombat(ctx, env, hud, c);
    case 'skills':
      return drawSkills(ctx, env, hud, c);
    case 'spellbook':
      return drawSpellbook(ctx, env, c, hud);
    case 'settings':
      return; // settingsTab.ts, drawn by the panel
  }
}

function drawItem(ctx: CanvasRenderingContext2D, env: HudEnv, id: number, qty: number, x: number, y: number, showQty: boolean): void {
  const icon = env.renderer.itemIcon(id, qty);
  if (icon) ctx.drawImage(icon, x, y);
  else {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 4, y + 3, 28, 26);
    const name = env.assets.obj(id)?.name ?? String(id);
    env.text.draw(ctx, name.slice(0, 5), x + 18, y + 20, COLORS.orange, { font: 'p11', align: 'center' });
  }
  if (showQty) {
    const l = stackLabel(qty);
    env.text.draw(ctx, l.text, x, y + 9, l.color, { font: 'p11' });
  }
}

function drawInventory(ctx: CanvasRenderingContext2D, env: HudEnv, hud: PlayerHud, c: Rect, draggingSlot: number): void {
  const picked = env.useTarget?.selected ?? null;
  hud.inventory.forEach((stack, slot) => {
    if (!stack || slot === draggingSlot) return;
    const r = inventorySlotRect(c, slot);
    const stackable = env.assets.obj(stack.id)?.stackable ?? stack.qty > 1;
    if (picked?.slot === slot && picked.obj === stack.id) drawOutline(ctx, env, stack.id, stack.qty, r.x, r.y);
    drawItem(ctx, env, stack.id, stack.qty, r.x, r.y, stackable);
  });
}

/** The item picked by Use: a 1 px white outline round its icon, as the client draws it. */
function drawOutline(ctx: CanvasRenderingContext2D, env: HudEnv, id: number, qty: number, x: number, y: number): void {
  const icon = env.renderer.itemIcon(id, qty);
  if (!icon || typeof document === 'undefined') return;
  const tmp = document.createElement('canvas');
  tmp.width = icon.width;
  tmp.height = icon.height;
  const t = tmp.getContext('2d');
  if (!t) return;
  t.drawImage(icon, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = '#ffffff';
  t.fillRect(0, 0, tmp.width, tmp.height);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) ctx.drawImage(tmp, x + dx, y + dy);
}

function drawEquipment(ctx: CanvasRenderingContext2D, env: HudEnv, hud: PlayerHud, c: Rect): void {
  for (const slot of EQUIP_SLOTS) {
    const r = dollRect(c, slot);
    if (!env.sprites.draw(ctx, EQUIP_SLOT_TILE, r.x, r.y)) stoneBox(ctx, r, 0.8);
    const stack = hud.equipment[slot];
    // Counts only on stacks of more than one (ammo, quiver ammo); empty slots show the worn-item outline.
    if (stack) drawItem(ctx, env, stack.id, stack.qty, r.x, r.y + 2, (slot === 'ammo' || slot === 'quiver') && stack.qty > 1);
    else {
      const icon = env.sprites.sprite(WORN_ICON[slot]);
      if (icon) env.sprites.draw(ctx, WORN_ICON[slot], r.x + (r.w - icon.maxWidth) / 2, r.y + (r.h - icon.maxHeight) / 2);
    }
  }
}

function drawPrayer(ctx: CanvasRenderingContext2D, env: HudEnv, hud: PlayerHud, c: Rect): void {
  const book = prayerBook(hud);
  book.forEach((p, i) => {
    const r = prayerRect(c, i);
    const on = hud.activePrayers.includes(p);
    const glow = on ? env.sprites.sprite(PRAYER_GLOW) : undefined;
    if (glow) env.sprites.draw(ctx, PRAYER_GLOW, r.x + (r.w - glow.maxWidth) / 2, r.y + (r.h - glow.maxHeight) / 2);
    else if (on) {
      ctx.fillStyle = 'rgba(255, 238, 170, 0.28)';
      ctx.beginPath();
      ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    const icon = PRAYER_ICON[p];
    const id = hud.skills.prayer.base >= icon.level ? icon.on : icon.off;
    const sprite = env.sprites.sprite(id);
    if (sprite) env.sprites.draw(ctx, id, r.x + (r.w - sprite.maxWidth) / 2, r.y + (r.h - sprite.maxHeight) / 2);
    else env.text.draw(ctx, prayerName(p).split(' ').map((w) => w[0]).join(''), r.x + r.w / 2, r.y + 23, on ? COLORS.white : COLORS.orange, { font: 'p11', align: 'center' });
  });
  const lvl = hud.skills.prayer;
  env.text.draw(ctx, `${hud.prayerPoints} / ${lvl.base}`, c.x + c.w / 2, c.y + c.h - 6, COLORS.orange, { align: 'center' });
}

/** Sim weapon category of the equipped weapon (null = unarmed or unknown). */
function weaponCategory(env: HudEnv, hud: PlayerHud): string | null {
  const id = hud.equipment.weapon?.id;
  return id === undefined ? 'unarmed' : (env.weaponCategory?.(id) ?? null);
}

/** Combat tab button: the game's 9-slice box (red when on), stone box until the sprites load. */
function combatBox(ctx: CanvasRenderingContext2D, env: HudEnv, r: Rect, on: boolean): void {
  if (!env.sprites.nineSlice(ctx, on ? COMBAT_BOX_ON : COMBAT_BOX_OFF, r.x, r.y, r.w, r.h)) stoneBox(ctx, r, 1, on);
}

/** Hover text of the style button under the pointer (styleTooltip.ts); none for an unknown weapon. */
function drawStyleTooltip(ctx: CanvasRenderingContext2D, env: HudEnv, hud: EffectiveHud, c: Rect, category: string | null, slots: number[], staff: boolean): void {
  const mouse = env.mouse?.() ?? null;
  const id = hud.equipment.weapon?.id;
  if (!mouse || id === undefined) return;
  const styles = env.weaponStyles?.(id);
  if (!styles || styles.length !== hud.styles.length) return;
  const i = hud.styles.findIndex((_, k) => inside(styleRect(c, slots[k]!, staff), mouse.x, mouse.y));
  const lines = i < 0 ? [] : styleTooltipLines(styles[i]!);
  if (lines.length === 0) return;
  const m = STYLE_TOOLTIP_METRICS;
  const r = styleTooltipRect(lines.map((l) => env.text.width(l, 'p12')), styleRect(c, slots[i]!, staff), c);
  ctx.fillStyle = STYLE_TOOLTIP_COLORS.fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.lineWidth = 1;
  ctx.strokeStyle = STYLE_TOOLTIP_COLORS.border;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  lines.forEach((l, k) => env.text.draw(ctx, l, r.x + m.padX, r.y + m.padY + 11 + k * m.lineH, STYLE_TOOLTIP_COLORS.text, { font: 'p12', shadow: false }));
}

function drawCombat(ctx: CanvasRenderingContext2D, env: HudEnv, hud: EffectiveHud, c: Rect): void {
  const category = weaponCategory(env, hud);
  if (autocastPick.defensive !== null) {
    if (autocastList(hud, category).length > 0) return drawAutocastPick(ctx, env, hud, c, category);
    autocastPick.defensive = null;
  }
  env.text.draw(ctx, hud.weaponName, c.x + c.w / 2, c.y + 16, COLORS.orange, { font: 'b12', align: 'center' });
  env.text.draw(ctx, `Combat Lvl: ${hud.combatLevel}`, c.x + c.w / 2, c.y + 32, COLORS.orange, { font: 'p11', align: 'center' });
  const icons = category ? COMBAT_STYLE_ICONS[category]?.icons : undefined;
  const slots = styleSlots(category, hud.styles.length);
  const casting = activeAutocast(hud, category) !== null;
  drawAutocastButtons(ctx, env, hud, c, category, (r, on) => combatBox(ctx, env, r, on));
  const staff = staffLayout(category);
  // Icon box centred 6 px up (a staff's 1 px), the name's 13 px box 13 px down (a staff's 10 px): script 7593.
  const iconMid = staff ? 15 : 17, textBase = staff ? 30 : 41;
  hud.styles.forEach((name, i) => {
    const r = styleRect(c, slots[i]!, staff);
    combatBox(ctx, env, r, !casting && i === hud.styleIndex);
    const icon = icons && icons.length === hud.styles.length ? icons[i] : undefined;
    const s = icon !== undefined ? env.sprites.sprite(icon) : undefined;
    if (s && icon !== undefined) env.sprites.draw(ctx, icon, r.x + Math.round((r.w - s.maxWidth) / 2), r.y + iconMid - Math.round(s.maxHeight / 2));
    env.text.draw(ctx, name, r.x + r.w / 2, r.y + textBase, COLORS.orange, { font: 'p11', align: 'center' });
  });
  drawStyleTooltip(ctx, env, hud, c, category, slots, staff);
  const ar = autoRetaliateRect(c);
  combatBox(ctx, env, ar, hud.autoRetaliate);
  const ari = hud.autoRetaliate ? AUTO_RETALIATE.on : AUTO_RETALIATE.off;
  const hasIcon = env.sprites.draw(ctx, ari, ar.x + 7, ar.y + 3);
  const tx = hasIcon ? ar.x + 33 + (ar.w - 33) / 2 : ar.x + ar.w / 2;
  env.text.draw(ctx, 'Auto Retaliate', tx, ar.y + 19, COLORS.orange, { font: 'p11', align: 'center' });
  env.text.draw(ctx, hud.autoRetaliate ? '(On)' : '(Off)', tx, ar.y + 33, COLORS.orange, { font: 'p11', align: 'center' });
  const spec = specState(hud);
  if (spec === 'none') return;
  const sr = specRect(c);
  if (!env.sprites.draw(ctx, SPEC_BUTTON, sr.x, sr.y)) stoneBox(ctx, sr);
  ctx.fillStyle = spec === 'ready' ? '#397d3b' : '#24502a';
  ctx.fillRect(sr.x + 4, sr.y + 4, ((sr.w - 8) * hud.specEnergy) / 1000, sr.h - 8);
  // Armed spec: the bar text turns yellow.
  env.text.draw(ctx, `Special Attack: ${Math.floor(hud.specEnergy / 10)}%`, sr.x + sr.w / 2, sr.y + 16, hud.specArmed ? COLORS.yellow : COLORS.white, { font: 'p11', align: 'center' });
}

function drawSkills(ctx: CanvasRenderingContext2D, env: HudEnv, hud: PlayerHud, c: Rect): void {
  for (let i = 0; i < 24; i++) {
    const r = skillRect(c, i);
    const skill = SKILL_CELLS.get(i);
    stoneBox(ctx, r, skill ? 0.9 : 0.35);
    if (!skill) continue;
    const lv = hud.skills[skill];
    const icon = env.sprites.sprite(SKILL_ICON[skill]);
    if (icon) env.sprites.draw(ctx, SKILL_ICON[skill], r.x + 4 + (24 - icon.maxWidth) / 2, r.y + (r.h - icon.maxHeight) / 2);
    else env.text.draw(ctx, skill.slice(0, 3), r.x + 4, r.y + 13, '#c8b591', { font: 'p11' });
    env.text.draw(ctx, String(lv.current), r.x + 44, r.y + 14, COLORS.yellow, { font: 'p11', align: 'right' });
    env.text.draw(ctx, '/', r.x + 46, r.y + 20, COLORS.yellow, { font: 'p11', align: 'center' });
    env.text.draw(ctx, String(lv.base), r.x + 58, r.y + 27, COLORS.yellow, { font: 'p11', align: 'right' });
  }
}

/** All tabs, for the keybind list and tests. */
export const SIDE_PANEL_TABS = SIDE_TABS;
