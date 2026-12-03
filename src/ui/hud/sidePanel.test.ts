import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type InputPacket, type ObjDef } from '../../shared';
import { fakeSnapshot } from '../dev/fakes';
import type { Press } from '../input/layer';
import type { HudEnv } from './env';
import { computeLayout, inventorySlotRect } from './layout';
import { createHudPredictor } from './predict';
import { createSidePanel } from './sidePanel';

function setup() {
  const packets: InputPacket[] = [];
  const layout = computeLayout('resizable-modern', 1600, 1000, 1);
  const snap = fakeSnapshot();
  const env = {
    settings: { get: () => DEFAULT_SETTINGS },
    input: { push: (p: InputPacket) => packets.push(p) },
    menuDeps: {
      input: { push: (p: InputPacket) => packets.push(p) },
      npcDef: () => undefined,
      objDef: (id: number) => ({ id, name: `Item ${id}`, iops: ['Drink', null, null, null, 'Drop'] }) as unknown as ObjDef,
      message: () => {},
      ctrl: () => false,
      frameId: () => 7,
    },
    layout: () => layout,
    snapshot: () => snap,
    tabs: { active: 'inventory', open: true },
    predict: createHudPredictor(),
  } as unknown as HudEnv;
  const panel = createSidePanel(env);
  const at = (slot: number, t: number, button = 0): Press => {
    const r = inventorySlotRect(layout.content, slot);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2, button, shift: false, ctrl: false, t };
  };
  return { packets, panel, at };
}

describe('inventory clicks', () => {
  it('act at the press, stamped with the press time, not at the release', () => {
    const s = setup();
    expect(s.panel.press!(s.at(2, 1000))).toBe(true);
    expect(s.packets).toEqual([{ kind: 'inv', slot: 2, obj: 3024, op: 0, t: 1000, frameId: 7 }]);
    s.panel.release!(s.at(2, 1090));
    expect(s.packets).toHaveLength(1);
  });

  it('a drag after the press still swaps the slots', () => {
    const s = setup();
    s.panel.press!(s.at(2, 1000));
    const to = s.at(5, 1400); // past the default 300 ms anti-drag delay
    s.panel.move!(to.x, to.y, 1400, false);
    s.panel.release!(to);
    expect(s.packets.map((p) => p.kind)).toEqual(['inv', 'invswap']);
    expect(s.packets[1]).toMatchObject({ from: 2, to: 5 });
  });

  it('a cancelled press leaves no drag behind', () => {
    const s = setup();
    s.panel.press!(s.at(2, 1000));
    s.panel.cancel!();
    const to = s.at(5, 1400);
    s.panel.move!(to.x, to.y, 1400, false);
    s.panel.release!(to);
    expect(s.packets.map((p) => p.kind)).toEqual(['inv']);
  });
});
