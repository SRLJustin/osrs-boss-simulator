// Chatbox (interface 162): tab buttons + the red end button (Collapse), the lines with a scrollbar, the
// "Player: *" input line. Transparent by default; a transparent chatbox lets clicks through to the game
// when "Click through" is on (ux.md 5).

import type { ChatLine } from '../../shared';
import { CHAT_BACKGROUND, CHAT_RED, CHAT_STONES, CHAT_TAB, SCROLL_PARCHMENT, SCROLL_TRANS } from '../draw/ids';
import type { UiPanel } from '../input/layer';
import type { Rect } from '../menu/contextMenu';
import { CANCEL, simpleEntry } from '../menu/entries';
import { stoneBox, type HudEnv } from './env';
import { inside } from './layout';

const FILTERS = ['All', 'Game', 'Public', 'Private', 'Channel', 'Clan', 'Trade'] as const;
const MAX_LINES = 100;
const LINE_H = 14;
/** Interface 162: 56x22 tabs at x 3 + 62 i, the 79x22 end button 3 px from the right edge. */
const TAB_W = 56;
const TAB_PITCH = 62;
const END_W = 79;
const BTN_H = 22;
/** Scrollbar column (16 wide) at the right of the lines, above the input line. */
const SCROLL_W = 16;

export interface Chatbox extends UiPanel {
  add(lines: readonly ChatLine[]): void;
  readonly lines: readonly ChatLine[];
}

/** Button i of the row (0..6 the tabs, 7 the end button). */
export function buttonRect(row: Rect, i: number): Rect {
  if (i === FILTERS.length) return { x: row.x + row.w - 3 - END_W, y: row.y + 1, w: END_W, h: BTN_H };
  return { x: row.x + 3 + i * TAB_PITCH, y: row.y + 1, w: TAB_W, h: BTN_H };
}

/** Scrollbar track: right edge of the chat, from the top to the input line separator. */
export function scrollRect(chat: Rect): Rect {
  return { x: chat.x + chat.w - SCROLL_W - 7, y: chat.y + 7, w: SCROLL_W, h: chat.h - 7 - 23 };
}

/** Lines that fit above the input line. */
export const visibleLines = (chat: Rect): number => Math.floor((chat.h - 26) / LINE_H);

/** Dragger box for `shown` of `total` lines scrolled `back` lines up from the newest. */
export function draggerRect(track: Rect, total: number, shown: number, back: number): Rect {
  const inner = { y: track.y + SCROLL_W, h: track.h - 2 * SCROLL_W };
  if (total <= shown) return { x: track.x, y: inner.y, w: track.w, h: inner.h };
  const h = Math.max(10, Math.round((inner.h * shown) / total));
  const maxBack = total - shown;
  const y = inner.y + Math.round(((inner.h - h) * (maxBack - Math.min(back, maxBack))) / maxBack);
  return { x: track.x, y, w: track.w, h };
}

export function createChatbox(env: HudEnv): Chatbox {
  let lines: ChatLine[] = [];
  let collapsed = false;
  let back = 0; // lines scrolled up from the newest
  const s = () => env.settings.get().interface;
  const maxBack = (): number => Math.max(0, lines.length - visibleLines(env.layout().chat));
  const scrollBy = (n: number): void => void (back = Math.min(maxBack(), Math.max(0, back + n)));
  const toggle = (): void => void (collapsed = !collapsed);

  return {
    id: 'chat',
    get lines() {
      return lines;
    },
    add(more) {
      if (more.length === 0) return;
      lines = [...lines, ...more].slice(-MAX_LINES);
      // Scrolled up: keep the same lines in view.
      if (back > 0) back = Math.min(maxBack(), back + more.length);
    },
    contains(x, y) {
      const L = env.layout();
      if (inside(L.chatButtons, x, y)) return true;
      if (collapsed || !inside(L.chat, x, y)) return false;
      if (inside(scrollRect(L.chat), x, y)) return true;
      return L.layout === 'fixed' || !(s().transparentChatbox && s().clickThroughChatbox);
    },
    pointerDown: () => true,
    press(p) {
      const L = env.layout();
      if (p.button !== 0 || collapsed) return false;
      const track = scrollRect(L.chat);
      if (!inside(track, p.x, p.y)) return false;
      if (p.y < track.y + SCROLL_W) scrollBy(1);
      else if (p.y >= track.y + track.h - SCROLL_W) scrollBy(-1);
      else scrollBy(p.y < draggerRect(track, lines.length, visibleLines(L.chat), back).y ? visibleLines(L.chat) : -visibleLines(L.chat));
      return true;
    },
    entriesAt(x, y) {
      const L = env.layout();
      if (!inside(L.chatButtons, x, y)) return [];
      if (inside(buttonRect(L.chatButtons, FILTERS.length), x, y)) return [simpleEntry(collapsed ? 'Expand' : 'Collapse', toggle, 'chatbox'), CANCEL];
      const i = FILTERS.findIndex((_, k) => inside(buttonRect(L.chatButtons, k), x, y));
      const name = FILTERS[i];
      if (!name) return [];
      // As in game: clicking the open tab collapses or expands the chatbox.
      if (i === 0) return [simpleEntry(collapsed ? 'Expand' : 'Collapse', toggle, 'chatbox'), CANCEL];
      return [simpleEntry(`View ${name}`, () => {}), CANCEL];
    },
    draw(ctx) {
      const L = env.layout();
      const transparent = s().transparentChatbox && L.layout !== 'fixed';
      if (!collapsed) drawLines(ctx, env, L.chat, lines, back, transparent);
      if (!env.sprites.draw(ctx, CHAT_STONES, L.chatButtons.x, L.chatButtons.y)) {
        ctx.fillStyle = 'rgba(30, 26, 20, 0.9)';
        ctx.fillRect(L.chatButtons.x, L.chatButtons.y, L.chatButtons.w, L.chatButtons.h);
      }
      FILTERS.forEach((name, i) => {
        const r = buttonRect(L.chatButtons, i);
        const selected = i === 0 && !collapsed;
        if (!env.sprites.draw(ctx, selected ? CHAT_TAB.selected : CHAT_TAB.normal, r.x, r.y)) stoneBox(ctx, r, 1, selected);
        env.text.draw(ctx, name, r.x + r.w / 2, r.y + (i === 0 ? 15 : 10), '#ffffff', { font: 'p11', align: 'center', shadow: true });
        if (i > 0) env.text.draw(ctx, 'On', r.x + r.w / 2, r.y + 20, '#00ff00', { font: 'p11', align: 'center', shadow: true });
      });
      const end = buttonRect(L.chatButtons, FILTERS.length);
      if (!env.sprites.draw(ctx, CHAT_RED.normal, end.x, end.y)) stoneBox(ctx, end, 1, true);
      env.text.draw(ctx, collapsed ? 'Expand' : 'Collapse', end.x + end.w / 2, end.y + 15, '#ffffff', { font: 'p11', align: 'center', shadow: true });
    },
  };
}

function drawLines(ctx: CanvasRenderingContext2D, env: HudEnv, chat: Rect, lines: readonly ChatLine[], back: number, transparent: boolean): void {
  if (!transparent && !env.sprites.draw(ctx, CHAT_BACKGROUND, chat.x, chat.y)) {
    ctx.fillStyle = '#c8b791';
    ctx.fillRect(chat.x, chat.y, chat.w, chat.h);
  }
  const track = scrollRect(chat);
  ctx.strokeStyle = transparent ? 'rgba(255,255,255,0.25)' : '#3e3529';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(chat.x + 7, chat.y + chat.h - 20.5);
  ctx.lineTo(chat.x + chat.w - 7, chat.y + chat.h - 20.5);
  ctx.stroke();
  const shown = visibleLines(chat);
  const end = lines.length - Math.min(back, Math.max(0, lines.length - shown));
  const view = lines.slice(Math.max(0, end - shown), end);
  ctx.save();
  ctx.beginPath();
  ctx.rect(chat.x, chat.y + 4, track.x - chat.x - 2, chat.h - 26);
  ctx.clip();
  view.forEach((line, i) => {
    const y = chat.y + chat.h - 26 - (view.length - 1 - i) * LINE_H;
    drawLine(ctx, env, line, chat.x + 8, y, transparent);
  });
  ctx.restore();
  drawScrollbar(ctx, env, track, lines.length, shown, back, transparent);
  env.text.draw(ctx, 'Player: ', chat.x + 8, chat.y + chat.h - 5, transparent ? '#ffffff' : '#000000', { shadow: transparent });
  const pw = env.text.width('Player: ');
  env.text.draw(ctx, '*', chat.x + 8 + pw, chat.y + chat.h - 5, transparent ? '#9090ff' : '#0000ff', { shadow: transparent });
}

function drawScrollbar(ctx: CanvasRenderingContext2D, env: HudEnv, t: Rect, total: number, shown: number, back: number, transparent: boolean): void {
  const sp = env.sprites;
  const d = draggerRect(t, total, shown, back);
  if (transparent) {
    const up = sp.sprite(SCROLL_TRANS.up);
    if (!up) return;
    const ax = t.x + Math.round((t.w - up.maxWidth) / 2);
    sp.draw(ctx, SCROLL_TRANS.up, ax, t.y + 3);
    sp.draw(ctx, SCROLL_TRANS.down, ax, t.y + t.h - 3 - up.maxHeight);
    // The see-through dragger is a faint white bar over the game.
    const cap = sp.sprite(SCROLL_TRANS.top);
    const cw = cap?.maxWidth ?? 14;
    const cx = t.x + Math.round((t.w - cw) / 2);
    ctx.save();
    ctx.globalAlpha = 0.35;
    sp.draw(ctx, SCROLL_TRANS.top, cx, d.y);
    sp.tile(ctx, SCROLL_TRANS.middle, cx, d.y + 2, cw, d.h - 4);
    sp.draw(ctx, SCROLL_TRANS.bottom, cx, d.y + d.h - 2);
    ctx.restore();
    return;
  }
  if (!sp.tile(ctx, SCROLL_PARCHMENT.track, t.x, t.y + SCROLL_W, t.w, t.h - 2 * SCROLL_W)) return;
  sp.draw(ctx, SCROLL_PARCHMENT.up, t.x, t.y);
  sp.draw(ctx, SCROLL_PARCHMENT.down, t.x, t.y + t.h - SCROLL_W);
  const cap = sp.sprite(SCROLL_PARCHMENT.top);
  const ch = cap?.maxHeight ?? 5;
  sp.draw(ctx, SCROLL_PARCHMENT.top, t.x + 1, d.y);
  sp.tile(ctx, SCROLL_PARCHMENT.middle, t.x + 1, d.y + ch, t.w - 2, d.h - 2 * ch);
  sp.draw(ctx, SCROLL_PARCHMENT.bottom, t.x + 1, d.y + d.h - ch);
}

function drawLine(ctx: CanvasRenderingContext2D, env: HudEnv, line: ChatLine, x: number, y: number, transparent: boolean): void {
  const base = transparent ? '#ffffff' : '#000000';
  if (line.kind === 'npc' && line.speaker) {
    const w = env.text.draw(ctx, `${line.speaker}: `, x, y, base, { shadow: transparent });
    env.text.draw(ctx, line.text, x + w, y, transparent ? '#9090ff' : '#0000ff', { shadow: transparent });
    return;
  }
  env.text.draw(ctx, line.text, x, y, line.kind === 'system' ? (transparent ? '#ff5050' : '#7f0000') : base, { shadow: transparent });
}
