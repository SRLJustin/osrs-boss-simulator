import { describe, expect, it } from 'vitest';
import type { InputPacket, MenuEntry } from '../../shared';
import { createContextMenu } from '../menu/contextMenu';
import { CANCEL } from '../menu/entries';
import { createInputLayer, eventTime, type Press, type UiPanel } from './layer';

const press = (x: number, y: number, button = 0, t = 1000): Press => ({ x, y, button, shift: false, ctrl: false, t });

function setup() {
  const packets: InputPacket[] = [];
  const log: string[] = [];
  const walk: MenuEntry = { option: 'Walk here', target: '', targetColor: 'none', select: (t) => packets.push({ kind: 'walk', x: 1, y: 2, ctrl: false, t, frameId: 0 }) };
  const attack: MenuEntry = { option: 'Attack', target: 'Jad', targetColor: 'npc', select: (t) => packets.push({ kind: 'opnpc', index: 1, op: 2, t, frameId: 0 }) };
  const orb: MenuEntry = { option: 'Toggle Run', target: '', targetColor: 'none', select: (t) => packets.push({ kind: 'run', t, frameId: 0 }) };
  // A panel at x 0..100, a button panel on top of it at 0..20 that handles its own press.
  const button: UiPanel = {
    id: 'button',
    contains: (x, y) => x < 20 && y < 20,
    pointerDown: () => true,
    draw: () => {},
    entriesAt: () => [],
    press: () => (log.push('button'), true),
  };
  const panel: UiPanel = { id: 'orbs', contains: (x) => x < 100, pointerDown: () => true, draw: () => {}, entriesAt: () => [orb, CANCEL] };
  const menu = createContextMenu((s) => s.length * 6);
  let worldEntries: MenuEntry[] = [walk, CANCEL];
  const layer = createInputLayer({ menu, panels: () => [button, panel], world: () => worldEntries });
  return { packets, log, menu, layer, setWorld: (e: MenuEntry[]) => (worldEntries = e), attack, walk };
}

describe('click routing', () => {
  it('tests UI panels before the 3D view, topmost first', () => {
    const s = setup();
    expect(s.layer.press(press(10, 10))).toBe('panel');
    expect(s.log).toEqual(['button']);
    expect(s.layer.press(press(50, 50))).toBe('panel');
    expect(s.packets.map((p) => p.kind)).toEqual(['run']);
    expect(s.layer.press(press(500, 50))).toBe('world');
    expect(s.packets.map((p) => p.kind)).toEqual(['run', 'walk']);
  });

  it('left press runs the top entry with the press time', () => {
    const s = setup();
    s.setWorld([s.attack, s.walk, CANCEL]);
    s.layer.press(press(500, 50, 0, 4321.25));
    expect(s.packets).toEqual([{ kind: 'opnpc', index: 1, op: 2, t: 4321.25, frameId: 0 }]);
  });

  it('left press on a Cancel-only menu does nothing', () => {
    const s = setup();
    s.setWorld([CANCEL]);
    s.layer.press(press(500, 50));
    expect(s.packets).toEqual([]);
  });

  it('right press opens the menu; a press on a row selects it at that press time', () => {
    const s = setup();
    s.setWorld([s.attack, s.walk, CANCEL]);
    s.layer.press(press(500, 300, 2, 100));
    expect(s.menu.open).toBe(true);
    expect(s.packets).toEqual([]);
    const r = s.menu.rect;
    expect(s.layer.press(press(r.x + 4, r.y + 19 + 15 + 4, 0, 900))).toBe('menu');
    expect(s.menu.open).toBe(false);
    expect(s.packets).toEqual([{ kind: 'walk', x: 1, y: 2, ctrl: false, t: 900, frameId: 0 }]);
  });

  it('a press outside an open menu closes it and still lands (no dead click)', () => {
    const s = setup();
    s.layer.press(press(500, 300, 2));
    expect(s.menu.open).toBe(true);
    expect(s.layer.press(press(50, 50, 0, 1500))).toBe('panel');
    expect(s.menu.open).toBe(false);
    expect(s.packets).toEqual([{ kind: 'run', t: 1500, frameId: 0 }]);
  });

  it('every press in a burst lands, in order', () => {
    const s = setup();
    for (let i = 0; i < 10; i++) s.layer.press(press(500 + i, 50, 0, 1000 + i));
    expect(s.packets.map((p) => p.t)).toEqual([...Array(10).keys()].map((i) => 1000 + i));
  });

  it('moves and the release go to the panel that took the press', () => {
    const seen: string[] = [];
    const menu = createContextMenu((s) => s.length * 6);
    const panel: UiPanel = {
      id: 'inv', contains: () => true, pointerDown: () => true, draw: () => {}, entriesAt: () => [],
      press: () => (seen.push('press'), true),
      move: (x) => void seen.push(`move ${x}`),
      release: (p) => void seen.push(`release ${p.t}`),
    };
    const layer = createInputLayer({ menu, panels: () => [panel], world: () => [] });
    layer.move(1, 1, 0, false);
    layer.press(press(5, 5, 0, 10));
    layer.move(9, 9, 20, false);
    layer.release(press(9, 9, 0, 30));
    layer.release(press(9, 9, 0, 40));
    expect(seen).toEqual(['press', 'move 9', 'release 30']);
  });

  it('a new press first cancels the held one (no stale drag)', () => {
    const seen: string[] = [];
    const menu = createContextMenu((s) => s.length * 6);
    const panel: UiPanel = {
      id: 'inv', contains: (x) => x < 100, pointerDown: () => true, draw: () => {}, entriesAt: () => [],
      press: () => (seen.push('press'), true),
      release: () => void seen.push('release'),
      cancel: () => void seen.push('cancel'),
    };
    const layer = createInputLayer({ menu, panels: () => [panel], world: () => [] });
    layer.press(press(5, 5, 0));
    layer.press(press(500, 5, 2));
    layer.release(press(5, 5, 0));
    expect(seen).toEqual(['press', 'cancel']);
    layer.press(press(5, 5, 0));
    layer.cancel();
    expect(seen).toEqual(['press', 'cancel', 'press', 'cancel']);
  });

  it('presses outside the 3D view (fixed client stone frame) do nothing', () => {
    const packets: InputPacket[] = [];
    const menu = createContextMenu((s) => s.length * 6);
    const walk: MenuEntry = { option: 'Walk here', target: '', targetColor: 'none', select: (t) => packets.push({ kind: 'walk', x: 1, y: 2, ctrl: false, t, frameId: 0 }) };
    const layer = createInputLayer({ menu, panels: () => [], world: () => [walk, CANCEL], inWorld: (x) => x < 512 });
    expect(layer.press(press(600, 50))).toBe('none');
    expect(layer.press(press(600, 50, 2))).toBe('none');
    expect(menu.open).toBe(false);
    expect(layer.hover(press(600, 50))).toEqual([]);
    expect(packets).toEqual([]);
    expect(layer.press(press(100, 50))).toBe('world');
    expect(packets).toHaveLength(1);
  });

  it('middle press is left to the camera', () => {
    const s = setup();
    expect(s.layer.press(press(500, 50, 1))).toBe('none');
    expect(s.packets).toEqual([]);
  });

  it('hover gives mouse-over entries without acting', () => {
    const s = setup();
    expect(s.layer.hover(press(50, 50))[0]!.option).toBe('Toggle Run');
    expect(s.packets).toEqual([]);
  });
});

describe('event time', () => {
  it('uses the event stamp, falls back to now for missing or epoch stamps', () => {
    expect(eventTime(995.5, 1000)).toBe(995.5);
    expect(eventTime(0, 1000)).toBe(1000);
    expect(eventTime(1_700_000_000_000, 1000)).toBe(1000);
  });
});
