import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, EQUIP_SLOTS, type InputPacket, type MenuEntry, type WorldSnapshot } from '../../shared';
import { fakeSnapshot } from '../dev/fakes';
import { CSS } from '../screens/dom';
import type { HudEnv } from './env';
import { computeLayout, orbCircle, prayerRect, type Layout } from './layout';
import { createMinimapPanel } from './minimap';
import { createHudPredictor } from './predict';
import { dollRect, prayerBook, SKILL_CELLS, skillRect, createSidePanel, staffLayout, styleRect, styleSlots } from './sidePanel';
import { autocastRects } from './autocast';
import { createWorldOverlay, crossFrame, hoverLabel } from './world';
import type { Press } from '../input/layer';
import type { Rect } from '../menu/contextMenu';
import type { Renderer, ActorAnchor } from '../../shared';
import type { SpriteCache } from '../draw/sprites';
import type { TextRenderer } from '../draw/text';

const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function setup(tab: HudEnv['tabs']['active']) {
  const packets: InputPacket[] = [];
  const messages: string[] = [];
  const layout = computeLayout('resizable-modern', 1600, 1000, 1);
  let snap: WorldSnapshot = fakeSnapshot();
  const push = (p: InputPacket) => void packets.push(p);
  const env = {
    settings: { get: () => DEFAULT_SETTINGS },
    input: { push },
    menuDeps: { input: { push }, npcDef: () => undefined, objDef: () => undefined, message: () => {}, ctrl: () => false, frameId: () => 1 },
    layout: () => layout,
    snapshot: () => snap,
    tabs: { active: tab, open: true },
    clientMessage: (m: string) => void messages.push(m),
    predict: createHudPredictor(),
    renderer: { camera: { yaw: 0 } },
  } as unknown as HudEnv;
  const press = (x: number, y: number): Press => ({ x, y, button: 0, shift: false, ctrl: false, t: 5 });
  return { env, packets, messages, layout, setSnap: (s: WorldSnapshot) => (snap = s), press };
}

const top = (e: readonly MenuEntry[]): MenuEntry => e[0]!;
const centre = (r: Rect) => [r.x + r.w / 2, r.y + r.h / 2] as const;

describe('prayer tab: lit on the click, effect next tick', () => {
  it('a click lights the prayer and flips its menu to Deactivate before any snapshot changes', () => {
    const s = setup('prayer');
    const panel = createSidePanel(s.env);
    const book = prayerBook(fakeSnapshot().hud);
    const [x, y] = centre(prayerRect(s.layout.content, book.indexOf('protect_from_missiles')));
    const entries = panel.entriesAt!(x, y, s.press(x, y));
    expect(top(entries).option).toBe('Activate');
    top(entries).select(5);
    expect(s.packets).toEqual([{ kind: 'prayer', prayer: 'protect_from_missiles', t: 5, frameId: 1 }]);
    expect(s.env.predict.apply(fakeSnapshot().hud).activePrayers).toContain('protect_from_missiles');
    expect(top(panel.entriesAt!(x, y, s.press(x, y))).option).toBe('Deactivate');
    // Next tick's snapshot: the engine's state wins.
    s.env.predict.reconcile(11);
    expect(s.env.predict.apply(fakeSnapshot(11).hud).activePrayers).not.toContain('protect_from_missiles');
  });

  it('with no prayer points the click is refused on the client with the game message', () => {
    const s = setup('prayer');
    s.setSnap({ ...fakeSnapshot(), hud: { ...fakeSnapshot().hud, prayerPoints: 0, activePrayers: [] } });
    const panel = createSidePanel(s.env);
    const [x, y] = centre(prayerRect(s.layout.content, 0));
    top(panel.entriesAt!(x, y, s.press(x, y))).select(5);
    expect(s.packets).toEqual([]);
    expect(s.messages).toEqual(['You need to recharge your Prayer at an altar.']);
  });

  it('combat style buttons switch on the click', () => {
    const s = setup('combat');
    const panel = createSidePanel(s.env);
    const [x, y] = centre(styleRect(s.layout.content, 2));
    top(panel.entriesAt!(x, y, s.press(x, y))).select(5);
    expect(s.env.predict.apply(fakeSnapshot().hud).styleIndex).toBe(2);
    expect(s.packets[0]).toMatchObject({ kind: 'combat', styleIndex: 2 });
  });

  it("a crossbow's Longrange sits in the bottom right button as in game", () => {
    const s = setup('combat');
    const env = { ...s.env, weaponCategory: () => 'crossbow' } as HudEnv;
    const panel = createSidePanel(env);
    const [bx, by] = centre(styleRect(s.layout.content, 2));
    expect(panel.entriesAt!(bx, by, s.press(bx, by))).toEqual([]);
    const [x, y] = centre(styleRect(s.layout.content, 3));
    top(panel.entriesAt!(x, y, s.press(x, y))).select(5);
    expect(s.packets[0]).toMatchObject({ kind: 'combat', styleIndex: 2 });
  });
});

describe('orbs switch on the click', () => {
  it('quick prayers and run', () => {
    const s = setup('inventory');
    const mm = createMinimapPanel(s.env);
    const o = s.layout.orbs;
    const at = (r: Rect) => {
      const c = orbCircle(r);
      return top(mm.entriesAt!(c.x, c.y, s.press(c.x, c.y)));
    };
    at(o.prayer).select(5);
    at(o.run).select(5);
    const e = s.env.predict.apply(fakeSnapshot().hud);
    expect([e.quickPrayersOn, e.running]).toEqual([true, false]); // fake starts off / running
    expect(at(o.prayer).option).toBe('Deactivate');
    expect(s.packets.map((p) => p.kind)).toEqual(['quickprayer', 'run']);
  });
});

describe('tabs', () => {
  it('quiver slot no longer overlaps the ammo slot', () => {
    const c = computeLayout('resizable-modern', 1600, 1000, 1).content;
    for (let i = 0; i < EQUIP_SLOTS.length; i++)
      for (let j = i + 1; j < EQUIP_SLOTS.length; j++) expect(overlap(dollRect(c, EQUIP_SLOTS[i]!), dollRect(c, EQUIP_SLOTS[j]!))).toBe(false);
  });

  it('skills sit in the client grid cells inside the content box', () => {
    const c = computeLayout('resizable-modern', 1600, 1000, 1).content;
    expect([...SKILL_CELLS.entries()]).toContainEqual([1, 'hitpoints']);
    expect([...SKILL_CELLS.entries()]).toContainEqual([15, 'magic']);
    const last = skillRect(c, 23);
    expect(last.x + last.w).toBeLessThanOrEqual(c.x + c.w);
    expect(last.y + last.h).toBeLessThanOrEqual(c.y + c.h);
  });
});

describe('hud layout: xp counter', () => {
  for (const mode of ['resizable-modern', 'resizable-classic', 'fixed'] as Layout[]) {
    it(`${mode}: on screen, clear of the orbs, compass and fps`, () => {
      const L = computeLayout(mode, 1600, 1000, 1);
      const x = L.xpCounter;
      expect(x.x).toBeGreaterThanOrEqual(0);
      for (const r of [L.compass, ...Object.values(L.orbs)]) expect(overlap(x, r)).toBe(false);
      expect(x.y > L.fps.y || x.y + x.h < L.fps.y - 10 || x.x + x.w < L.fps.x - 30).toBe(true);
      // Mouse-over text inside the 3D view, below the DOM top bar in resizable modes.
      expect(L.mouseover.x).toBeGreaterThanOrEqual(L.viewport.x);
      expect(L.mouseover.y).toBeGreaterThan(mode === 'fixed' ? L.viewport.y : 34);
    });
  }
});

describe('world overlay', () => {
  const recording = (log: string[]) =>
    new Proxy({} as Record<string, unknown>, {
      get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => void (k === 'lineTo' && log.push(`line ${a.join(',')}`))),
      set: (t, k: string, v) => ((t[k] = v), true),
    }) as unknown as CanvasRenderingContext2D;

  it('no npc true-tile highlight in the lobby', () => {
    const quad = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    const renderer = { projectTile: () => quad } as unknown as Renderer;
    const sprites = new Proxy({}, { get: () => () => null }) as unknown as SpriteCache;
    const text = { draw: () => {}, width: () => 0 } as unknown as TextRenderer;
    const args = (lobby: boolean) => ({
      snapshot: fakeSnapshot(), anchors: new Map<string, ActorAnchor>(), cycle: 0, now: 0,
      settings: { ...DEFAULT_SETTINGS, plugins: { ...DEFAULT_SETTINGS.plugins, tileIndicators: { ...DEFAULT_SETTINGS.plugins.tileIndicators, on: false } } },
      hoverTile: null, mouse: null, hoverEntries: [], menuOpen: false, lobby,
    });
    const fight: string[] = [];
    const lobby: string[] = [];
    createWorldOverlay(renderer, sprites, text).draw(recording(fight), args(false));
    createWorldOverlay(renderer, sprites, text).draw(recording(lobby), args(true));
    expect(fight.length).toBeGreaterThan(0);
    expect(lobby).toEqual([]);
  });

  it('mouse-over text sits at the top left of the 3D view, not by the cursor', () => {
    const drawn: [string, number, number][] = [];
    const text = { draw: (_c: unknown, s: string, x: number, y: number) => void drawn.push([s, x, y]), width: () => 0 } as unknown as TextRenderer;
    const w = createWorldOverlay({ projectTile: () => null } as unknown as Renderer, new Proxy({}, { get: () => () => null }) as unknown as SpriteCache, text);
    const walk: MenuEntry = { option: 'Walk here', target: '', targetColor: 'none', select: () => {} };
    const cancel: MenuEntry = { option: 'Cancel', target: '', targetColor: 'none', select: () => {} };
    w.drawHover({} as CanvasRenderingContext2D, {
      snapshot: fakeSnapshot(), anchors: new Map(), cycle: 0, now: 0, settings: DEFAULT_SETTINGS,
      hoverTile: null, mouse: { x: 900, y: 600 }, hoverEntries: [walk, walk, cancel], menuOpen: false, clip: { x: 4, y: 4, w: 512, h: 334 },
    });
    expect(drawn).toEqual([['Walk here<col=ffffff> / 1 more options', 8, 19]]);
    expect(hoverLabel([walk], true)).toBeNull();
  });

  it('mouse-over text is the client string: coloured target and level, Walk here on a bare tile', () => {
    const cancel: MenuEntry = { option: 'Cancel', target: '', targetColor: 'none', select: () => {} };
    const walk: MenuEntry = { option: 'Walk here', target: '', targetColor: 'none', select: () => {} };
    const attack: MenuEntry = { option: 'Attack', target: 'TzTok-Jad', targetColor: 'npc', level: 702, select: () => {} };
    expect(hoverLabel([walk, cancel], false)).toBe('Walk here');
    expect(hoverLabel([cancel], false)).toBeNull();
    expect(hoverLabel([attack, walk, attack, cancel], false, 126)).toBe('Attack <col=ffff00>TzTok-Jad<col=ff0000>  (level-702)<col=ffffff> / 2 more options');
  });

  it('click cross steps through its 4 sprite frames every 5 client cycles and is gone after 20', () => {
    const at = (ms: number, kind: 'walk' | 'act' = 'walk'): number | null => crossFrame(kind, 1005, 1005 + ms);
    // Clicked 5 ms into a cycle: the first boundary is 15 ms later.
    expect([0, 14, 15, 94, 95, 115, 195, 295, 375, 394, 395].map((ms) => at(ms))).toEqual([0, 0, 0, 0, 1, 1, 2, 3, 3, 3, null]);
    expect(at(0, 'act')).toBe(4);
    expect(at(300, 'act')).toBe(7);
  });
});

describe('encounter modal', () => {
  it('option button rows wrap instead of overflowing the column', () => {
    expect(CSS).toMatch(/\.rl-seg \{[^}]*flex-wrap: wrap/);
  });
});

describe('combat tab slots (dbtable 78)', () => {
  it('3-style weapons skip the bottom left button, salamanders do not', () => {
    expect(styleSlots('crossbow', 3)).toEqual([0, 1, 3]);
    expect(styleSlots('unarmed', 3)).toEqual([0, 1, 3]);
    expect(styleSlots('salamander', 3)).toEqual([0, 1, 2]);
    expect(styleSlots('scythe', 4)).toEqual([0, 1, 2, 3]);
    expect(styleSlots('bulwark', 2)).toEqual([0, 3]);
    expect(styleSlots(null, 3)).toEqual([0, 1, 2]);
  });

  // Script 7593 on cache 2746 (desktop): 71 wide columns at x 20 / 99; styles 47 tall at y 45 / 99, a staff's
  // 32 tall stacked every 36 px; the Spell buttons 71x50 at x 99, y 45 and 99.
  it('buttons sit where script 7593 puts interface 593, staves stack beside the Spell buttons', () => {
    const c = { x: 0, y: 0, w: 190, h: 261 };
    expect([0, 1, 2, 3].map((s) => styleRect(c, s))).toEqual([
      { x: 20, y: 45, w: 71, h: 47 }, { x: 99, y: 45, w: 71, h: 47 }, { x: 20, y: 99, w: 71, h: 47 }, { x: 99, y: 99, w: 71, h: 47 },
    ]);
    expect(staffLayout('staff') && staffLayout('bladed_staff') && !staffLayout('crossbow') && !staffLayout(null)).toBe(true);
    expect(styleSlots('staff', 3)).toEqual([0, 1, 2]);
    expect([0, 1, 2].map((s) => styleRect(c, s, true))).toEqual([{ x: 20, y: 45, w: 71, h: 32 }, { x: 20, y: 81, w: 71, h: 32 }, { x: 20, y: 117, w: 71, h: 32 }]);
    expect(autocastRects(c)).toEqual({ defensive: { x: 99, y: 45, w: 71, h: 50 }, offensive: { x: 99, y: 99, w: 71, h: 50 } });
  });
});
