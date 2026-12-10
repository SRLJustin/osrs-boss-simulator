import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings, type SettingsStore } from '../../shared';
import { computeLayout, partAt, partBounds, partHandle, HUD_PARTS } from './layout';
import { createHudMover, parsePositions, screenKey, withPosition } from './move';

function store(): SettingsStore {
  let s: Settings = DEFAULT_SETTINGS;
  return {
    get: () => s,
    set: (section, patch) => void (s = { ...s, [section]: { ...s[section], ...patch } }),
    reset: () => void (s = DEFAULT_SETTINGS),
    defaults: () => DEFAULT_SETTINGS,
    subscribe: () => () => {},
  };
}

describe('hud positions storage', () => {
  it('round-trips per screen and drops a part reset to default', () => {
    const key = screenKey('resizable-modern', 1280, 720);
    let json = withPosition('', key, 'chat', { dx: 10, dy: -200 });
    json = withPosition(json, key, 'minimap', { dx: -300, dy: 40 });
    expect(parsePositions(json)[key]).toEqual({ chat: { dx: 10, dy: -200 }, minimap: { dx: -300, dy: 40 } });
    expect(parsePositions(json)[screenKey('resizable-modern', 1920, 1080)]).toBeUndefined();
    json = withPosition(json, key, 'chat', null);
    json = withPosition(json, key, 'minimap', { dx: 0, dy: 0 });
    expect(json).toBe('');
  });

  it('reads malformed json as no positions', () => {
    expect(parsePositions('{oops')).toEqual({});
    expect(parsePositions('[1]')).toEqual({});
    expect(parsePositions('{"a":{"chat":{"dx":"1","dy":2}}}')).toEqual({});
  });
});

describe('moved hud parts', () => {
  it('shift every piece of a part and stay clamped on screen', () => {
    const base = computeLayout('resizable-modern', 1280, 720, 1);
    const moved = computeLayout('resizable-modern', 1280, 720, 1, { chat: { dx: 100, dy: -300 }, minimap: { dx: -5000, dy: 5000 } });
    expect(moved.chat).toEqual({ ...base.chat, x: base.chat.x + 100, y: base.chat.y - 300 });
    expect(moved.chatButtons.y - moved.chat.y).toBe(base.chatButtons.y - base.chat.y);
    const mb = partBounds(moved, 'minimap');
    expect(mb.x).toBe(0);
    expect(mb.y + mb.h).toBe(720);
    expect(moved.minimap.cx - moved.orbs.hp.x).toBe(base.minimap.cx - base.orbs.hp.x);
    // Same offsets on a smaller window: still all on screen.
    const small = computeLayout('resizable-modern', 800, 600, 1, { chat: { dx: 2000, dy: -2000 } });
    const cb = partBounds(small, 'chat');
    expect(cb.x + cb.w).toBeLessThanOrEqual(800);
    expect(cb.y).toBeGreaterThanOrEqual(0);
  });

  it('do not move in the fixed client', () => {
    const base = computeLayout('fixed', 1280, 720, 1);
    expect(computeLayout('fixed', 1280, 720, 1, { chat: { dx: 50, dy: -50 } })).toEqual(base);
    expect(partAt(base, base.chat.x + 5, base.chat.y + 5)).toBeNull();
  });

  it('every part is hit by a point inside its handle', () => {
    const L = computeLayout('resizable-classic', 1280, 720, 1);
    for (const p of HUD_PARTS) {
      const b = partHandle(L, p);
      expect(partAt(L, b.x + b.w / 2, b.y + b.h / 2)).toBe(p);
    }
  });

  it.each(['resizable-classic', 'resizable-modern'] as const)('%s: the side panel is grabbed by its body, never by a tab stone', (layout) => {
    const L = computeLayout(layout, 1280, 720, 1);
    for (const t of L.tabs) expect(partAt(L, t.rect.x + t.rect.w / 2, t.rect.y + t.rect.h / 2)).toBeNull();
    expect(partAt(L, L.panel.x + L.panel.w / 2, L.panel.y + L.panel.h / 2)).toBe('side');
  });
});

describe('alt drag', () => {
  it('moves a part live, saves it on release, and Alt + right-click resets it', () => {
    const s = store();
    const m = createHudMover(s, () => {});
    const key = screenKey('resizable-modern', 1280, 720);
    const L = computeLayout('resizable-modern', 1280, 720, 1);
    expect(m.press(L, L, key, L.chat.x + 50, L.chat.y + 50, 0)).toBe(true);
    m.move(L.chat.x + 150, L.chat.y - 150);
    expect(m.offsets(key).chat).toEqual({ dx: 100, dy: -200 });
    expect(s.get().interface.hudPositions).toBe('');
    m.release();
    expect(m.dragging).toBeNull();
    expect(parsePositions(s.get().interface.hudPositions)[key]?.chat).toEqual({ dx: 100, dy: -200 });
    const moved = computeLayout('resizable-modern', 1280, 720, 1, m.offsets(key));
    expect(m.press(L, moved, key, moved.chat.x + 5, moved.chat.y + 5, 2)).toBe(true);
    expect(s.get().interface.hudPositions).toBe('');
  });

  it('Alt on a tab stone does not move the panel; a drag on the body moves the stones with it', () => {
    const m = createHudMover(store(), () => {});
    const key = screenKey('resizable-modern', 1280, 720);
    const L = computeLayout('resizable-modern', 1280, 720, 1);
    const stone = L.tabs[2]!.rect;
    expect(m.press(L, L, key, stone.x + 10, stone.y + 10, 0)).toBe(false);
    expect(m.press(L, L, key, stone.x + 10, stone.y + 10, 2)).toBe(false);
    expect(m.dragging).toBeNull();
    expect(m.press(L, L, key, L.panel.x + 50, L.panel.y + 50, 0)).toBe(true);
    m.move(L.panel.x - 250, L.panel.y - 100);
    m.release();
    const moved = computeLayout('resizable-modern', 1280, 720, 1, m.offsets(key));
    expect(moved.panel.x - L.panel.x).toBe(-300);
    expect(moved.tabs[2]!.rect).toEqual({ ...stone, x: stone.x - 300, y: stone.y - 150 });
  });

  it('a press off every part is not taken', () => {
    const m = createHudMover(store(), () => {});
    const L = computeLayout('resizable-modern', 1280, 720, 1);
    expect(m.press(L, L, 'k', 640, 300, 0)).toBe(false);
    expect(m.dragging).toBeNull();
  });
});
