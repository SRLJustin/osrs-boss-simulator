// Settings side tab (interface 116, 190x261): the Controls / Audio / Display buttons (116:58/66/67), the header
// (116:2), the page (116:3, 184x176 at y 49) and the All Settings button (116:32, 140x30). Rows sit where the
// game's do: audio sliders 116:83/97/111/125, display rows 116:25-28, controls rows 116:5-8. The game's own
// settings fill them where the sim has the same setting; the All Settings window holds every setting.

import type { MenuEntry } from '../../shared';
import { DEFAULT_SETTINGS } from '../../shared';
import { SETTINGS } from '../draw/ids';
import type { Press } from '../input/layer';
import type { Rect } from '../menu/contextMenu';
import { CANCEL, simpleEntry } from '../menu/entries';
import { getPath } from '../settings/store';
import { osrsRow, type OsrsRow } from '../settings/osrs';
import type { HudEnv } from './env';
import { inside } from './layout';
import {
  choiceLabel, dragHit, drawButton, drawCheckbox, drawDropdownBox, drawDropdownList, drawSlider, drawText, dropdownItems, hitAt, pressHit, readValue,
  sliderFraction, sliderTrack, TEXT, writeValue, type Dropdown, type Hit, type SettingsHooks,
} from './settingsUi';

export type SettingsPage = 'controls' | 'audio' | 'display';
export const SETTINGS_PAGES: readonly SettingsPage[] = ['controls', 'audio', 'display'];
const PAGE_TITLE: Readonly<Record<SettingsPage, string>> = { controls: 'Controls', audio: 'Audio', display: 'Display' };
const PAGE_ICON: Readonly<Record<SettingsPage, number>> = { controls: SETTINGS.iconControls, audio: SETTINGS.iconAudio, display: SETTINGS.iconDisplay };

/** The All Settings row (same choices), with the tab's own label. */
const rowOf = (path: string, label: string): OsrsRow => ({ ...osrsRow(path)!, label });

export interface SettingsTabHooks extends SettingsHooks {
  /** The All Settings button (and the Keybinding button: its Controls category). */
  openAll?(category?: string): void;
}

export interface SettingsTab {
  readonly page: SettingsPage;
  hits(c: Rect): Hit[];
  press(c: Rect, p: Press): boolean;
  move(x: number): void;
  release(): void;
  entriesAt(c: Rect, x: number, y: number): readonly MenuEntry[];
  draw(ctx: CanvasRenderingContext2D, c: Rect): void;
}

export const pageButtonRect = (c: Rect, i: number): Rect => ({ x: c.x + [2, 65, 128][i]!, y: c.y, w: 60, h: 30 });
export const allSettingsRect = (c: Rect): Rect => ({ x: c.x + 25, y: c.y + 228, w: 140, h: 30 });
const middle = (c: Rect): Rect => ({ x: c.x + 3, y: c.y + 49, w: 184, h: 176 });
const AUDIO_Y = [0, 42, 96, 138];
const VOLUMES: readonly { path: string; label: string; icon: number }[] = [
  { path: 'audio.master', label: 'Master volume', icon: SETTINGS.master },
  { path: 'audio.soundEffects', label: 'Sound effect volume', icon: SETTINGS.sound },
  { path: 'audio.areaSounds', label: 'Area sound volume', icon: SETTINGS.area },
];
/** The four buttons of 116:8 (40x40 at x 1, 43, 85, 127). */
const CONTROL_BUTTONS: readonly { path: string | null; label: string; icon: number }[] = [
  { path: null, label: 'Keybinding', icon: SETTINGS.keys },
  { path: 'plugins.camera.on', label: 'Camera', icon: SETTINGS.camera },
  { path: 'plugins.mouseTooltips.on', label: 'Mouse Tooltips', icon: SETTINGS.tooltip },
  { path: 'plugins.antiDrag.requireShift', label: 'Anti Drag - Require Shift to drag', icon: SETTINGS.shift },
];

/** Every settings path the tab itself edits (tests). */
export const TAB_PATHS: readonly string[] = [
  'plugins.antiDrag.on', 'plugins.antiDrag.delayMs', 'interface.hotkeysCloseSidePanel', ...CONTROL_BUTTONS.flatMap((b) => (b.path ? [b.path] : [])),
  ...VOLUMES.map((v) => v.path), 'audio.muteWhenUnfocused',
  'graphics.brightness', 'graphics.renderScale', 'interface.layout', 'graphics.fpsCap',
];

export function createSettingsTab(env: HudEnv, hooks: SettingsTabHooks = {}): SettingsTab {
  const store = env.settings;
  let page: SettingsPage = 'controls';
  let drop: Dropdown | null = null;
  let drag: Hit | null = null;
  const unmuted = new Map<string, number>();

  const toggleMute = (path: string): void => {
    const v = Number(readValue(store, path));
    if (v > 0) {
      unmuted.set(path, v);
      writeValue(store, path, 0);
    } else writeValue(store, path, unmuted.get(path) ?? (getPath(DEFAULT_SETTINGS, path) as number));
  };

  const pageHits = (c: Rect): Hit[] => {
    const m = middle(c);
    const out: Hit[] = [];
    if (page === 'controls') {
      out.push({ rect: { x: m.x + 5, y: m.y + 6, w: 174, h: 28 }, kind: 'toggle', label: 'Anti Drag', row: rowOf('plugins.antiDrag.on', 'Anti Drag') });
      out.push({ rect: { x: m.x + 20, y: m.y + 56, w: 144, h: 16 }, kind: 'slider', label: 'Anti Drag - Delay', row: rowOf('plugins.antiDrag.delayMs', 'Anti Drag - Delay'), track: sliderTrack(m.x + 20, m.y + 56, 9) });
      out.push({ rect: { x: m.x + 5, y: m.y + 80, w: 174, h: 28 }, kind: 'toggle', label: 'Hotkeys close side panel', row: rowOf('interface.hotkeysCloseSidePanel', 'Hotkeys close side panel') });
      CONTROL_BUTTONS.forEach((b, i) => {
        const rect = { x: m.x + 8 + [1, 43, 85, 127][i]!, y: m.y + 132, w: 40, h: 40 };
        out.push(b.path
          ? { rect, kind: 'toggle', label: b.label, row: rowOf(b.path, b.label) }
          : { rect, kind: 'button', label: b.label, run: () => hooks.openAll?.('controls') });
      });
    } else if (page === 'audio') {
      VOLUMES.forEach((v, i) => {
        const y = m.y + AUDIO_Y[i]!;
        out.push({ rect: { x: m.x, y, w: 36, h: 38 }, kind: 'button', label: Number(readValue(store, v.path)) > 0 ? `Mute ${v.label}` : `Unmute ${v.label}`, run: () => toggleMute(v.path) });
        out.push({ rect: { x: m.x + 40, y: y + 11, w: 144, h: 16 }, kind: 'slider', label: v.label, row: rowOf(v.path, v.label), track: sliderTrack(m.x + 40, y + 11, 9) });
      });
      out.push({ rect: { x: m.x, y: m.y + AUDIO_Y[3]!, w: 184, h: 38 }, kind: 'toggle', label: 'Mute when unfocused', row: rowOf('audio.muteWhenUnfocused', 'Mute when unfocused') });
    } else {
      out.push({ rect: { x: m.x + 40, y: m.y + 13, w: 144, h: 16 }, kind: 'slider', label: 'Screen Brightness', row: rowOf('graphics.brightness', 'Screen Brightness'), track: sliderTrack(m.x + 40, m.y + 13, 9) });
      out.push({ rect: { x: m.x + 34, y: m.y + 50, w: 144, h: 16 }, kind: 'slider', label: '3D render scale', row: rowOf('graphics.renderScale', '3D render scale'), track: sliderTrack(m.x + 34, m.y + 50, 9) });
      out.push({ rect: { x: m.x + 5, y: m.y + 94, w: 174, h: 20 }, kind: 'dropdown', label: 'Game client layout', row: rowOf('interface.layout', 'Game client layout') });
      out.push({ rect: { x: m.x + 5, y: m.y + 135, w: 174, h: 20 }, kind: 'dropdown', label: 'Limit framerate', row: rowOf('graphics.fpsCap', 'Limit framerate') });
    }
    return out;
  };

  const hits = (c: Rect): Hit[] => [
    ...SETTINGS_PAGES.map((p, i): Hit => ({ rect: pageButtonRect(c, i), kind: 'button', label: PAGE_TITLE[p], run: () => ((page = p), (drop = null)) })),
    ...pageHits(c),
    { rect: allSettingsRect(c), kind: 'button', label: 'All Settings', run: () => hooks.openAll?.() },
  ];

  const act = (h: Hit, x: number): void => {
    const r = pressHit(h, x, store, hooks);
    drag = r.drag ?? null;
    drop = r.dropdown ?? null;
  };

  const draw = (ctx: CanvasRenderingContext2D, c: Rect): void => {
    const mouse = env.mouse?.() ?? null;
    const over = (r: Rect): boolean => !!mouse && !drop && inside(r, mouse.x, mouse.y);
    const sp = env.sprites;
    SETTINGS_PAGES.forEach((p, i) => {
      const r = pageButtonRect(c, i);
      const sel = p === page;
      // Fill (black, its opacity UNVERIFIED: darker when selected) under the stone outline, right piece flipped.
      ctx.save();
      ctx.globalAlpha = sel ? 0.55 : over(r) ? 0.3 : 0.15;
      sp.draw(ctx, SETTINGS.tabFill, r.x, r.y + 3);
      sp.draw(ctx, SETTINGS.tabFillMid, r.x + 20, r.y + 3);
      flipped(ctx, r.x + 40, () => sp.draw(ctx, SETTINGS.tabFill, 0, r.y + 3));
      ctx.restore();
      const edge = sp.draw(ctx, SETTINGS.tabEdge, r.x, r.y + 3);
      sp.draw(ctx, SETTINGS.tabEdgeMid, r.x + 20, r.y + 3);
      flipped(ctx, r.x + 40, () => sp.draw(ctx, SETTINGS.tabEdge, 0, r.y + 3));
      if (!edge) {
        ctx.strokeStyle = sel ? '#9a8a6c' : '#5a4e3c';
        ctx.strokeRect(r.x + 0.5, r.y + 3.5, r.w - 1, r.h - 4);
      }
      const icon = sp.sprite(PAGE_ICON[p]);
      if (icon) sp.draw(ctx, PAGE_ICON[p], r.x + Math.round((r.w - icon.maxWidth) / 2), r.y + 3 + Math.round((26 - icon.maxHeight) / 2));
      else drawText(ctx, env, PAGE_TITLE[p].slice(0, 4), r.x + r.w / 2, r.y + 21, TEXT.orange, 'p11', 'center');
    });
    drawText(ctx, env, PAGE_TITLE[page], c.x + c.w / 2, c.y + 44, TEXT.orange, 'b12', 'center');
    const hs = pageHits(c);
    const m = middle(c);
    for (const h of hs) drawHit(ctx, h, over);
    if (page === 'controls') drawText(ctx, env, 'Anti Drag - Delay', m.x + 92, m.y + 50, TEXT.orange, 'p12', 'center');
    if (page === 'audio') {
      VOLUMES.forEach((v, i) => {
        const y = m.y + AUDIO_Y[i]!;
        const s = sp.sprite(v.icon);
        if (s) sp.draw(ctx, v.icon, m.x + Math.round((36 - s.maxWidth) / 2), y + Math.round((38 - s.maxHeight) / 2));
        else drawText(ctx, env, v.label.slice(0, 3), m.x + 18, y + 23, TEXT.orange, 'p11', 'center');
        if (Number(readValue(store, v.path)) <= 0) sp.draw(ctx, SETTINGS.disabled, m.x + 1, y + 2);
      });
    }
    if (page === 'display') {
      if (!sp.draw(ctx, SETTINGS.sun, m.x + 2, m.y + 5)) drawText(ctx, env, 'Bri', m.x + 18, m.y + 25, TEXT.orange, 'p11', 'center');
      if (!sp.draw(ctx, SETTINGS.monitor, m.x + 8, m.y + 44)) drawText(ctx, env, '3D', m.x + 22, m.y + 62, TEXT.orange, 'p11', 'center');
      drawText(ctx, env, 'Game client layout', m.x + 92, m.y + 89, TEXT.orange, 'p12', 'center');
      drawText(ctx, env, 'Limit framerate', m.x + 92, m.y + 130, TEXT.orange, 'p12', 'center');
    }
    const all = allSettingsRect(c);
    drawButton(ctx, env, all, 'All Settings', false, over(all));
    if (drop) drawDropdownList(ctx, env, drop, c, readValue(store, drop.row.path), mouse);
  };

  const drawHit = (ctx: CanvasRenderingContext2D, h: Hit, over: (r: Rect) => boolean): void => {
    const r = h.row;
    const v = r ? readValue(store, r.path) : undefined;
    const big = h.rect.w === 40;
    if (big) {
      // 116:8 buttons: options_boxes, red while the setting is on.
      const on = h.kind === 'toggle' && v === true;
      if (!env.sprites.draw(ctx, on ? SETTINGS.boxOn : SETTINGS.boxOff, h.rect.x, h.rect.y)) drawButton(ctx, env, h.rect, '', on);
      const icon = CONTROL_BUTTONS.find((b) => b.label === h.label)?.icon;
      const s = icon !== undefined ? env.sprites.sprite(icon) : undefined;
      if (s && icon !== undefined) env.sprites.draw(ctx, icon, h.rect.x + Math.round((40 - s.maxWidth) / 2), h.rect.y + Math.round((40 - s.maxHeight) / 2));
      else drawText(ctx, env, h.label.slice(0, 4), h.rect.x + 20, h.rect.y + 24, TEXT.orange, 'p11', 'center');
      return;
    }
    if (!r) return;
    if (h.kind === 'toggle') {
      drawCheckbox(ctx, env, { x: h.rect.x + 4, y: h.rect.y + Math.round((h.rect.h - 16) / 2), w: 16, h: 16 }, v === true, over(h.rect));
      drawText(ctx, env, h.label, h.rect.x + 26, h.rect.y + Math.round(h.rect.h / 2) + 5, over(h.rect) ? TEXT.white : TEXT.orange);
    } else if (h.kind === 'slider' && (r.kind === 'range' || r.kind === 'number')) {
      drawSlider(ctx, env, h.rect.x, h.rect.y, 9, sliderFraction(r, Number(v)), r.path.startsWith('audio.') ? SETTINGS.knobGreen : SETTINGS.knobBlue);
    } else if (h.kind === 'dropdown' && r.kind === 'choice') {
      drawDropdownBox(ctx, env, h.rect, choiceLabel(r, v), over(h.rect));
    }
  };

  return {
    get page() {
      return page;
    },
    hits,
    press(c, p) {
      if (p.button !== 0) return false;
      if (drop) {
        const it = dropdownItems(drop, c).items.find((i) => inside(i.rect, p.x, p.y));
        if (it) writeValue(store, drop.row.path, it.value);
        drop = null;
        return true;
      }
      const h = hitAt(hits(c), p.x, p.y);
      if (h) act(h, p.x);
      return true;
    },
    move(x) {
      if (drag) dragHit(drag, x, store);
    },
    release() {
      drag = null;
    },
    entriesAt(c, x, y) {
      if (drop) return [];
      const h = hitAt(hits(c), x, y);
      if (!h) return [];
      if (h.kind === 'button') return [simpleEntry(h.label, () => h.run?.()), CANCEL];
      const option = h.kind === 'toggle' ? 'Toggle' : h.kind === 'slider' ? 'Adjust' : 'Select';
      return [simpleEntry(option, () => act(h, h.rect.x + h.rect.w / 2), h.label), CANCEL];
    },
    draw,
  };
}

function flipped(ctx: CanvasRenderingContext2D, x: number, fn: () => void): void {
  ctx.save();
  ctx.translate(x + 20, 0);
  ctx.scale(-1, 1);
  fn();
  ctx.restore();
}
