import { describe, expect, it } from 'vitest';
import {
  CYCLES_PER_TICK,
  CYCLE_MS,
  DEFAULT_SETTINGS,
  EQUIP_SLOTS,
  INVENTORY_SIZE,
  KEY_ACTIONS,
  LAST_WINS_KINDS,
  PRAYERS,
  TICK_MS,
  protectionFor,
  regionIdOf,
  startOptions,
  tileIndex,
  type EncounterInfo,
  type SimAddon,
} from './index';

describe('shared contracts', () => {
  it('ties the tick to 30 client cycles', () => {
    expect(TICK_MS / CYCLE_MS).toBe(CYCLES_PER_TICK);
  });

  it('maps the Jad arenas to their regions (docs/cache.md 13)', () => {
    expect(regionIdOf(2400, 5088)).toBe(9551);
    expect(regionIdOf(2271, 5351)).toBe(9043);
    expect(tileIndex(3, 63, 63)).toBe(4 * 4096 - 1);
  });

  it('keeps only route and interaction packets last-wins', () => {
    expect([...LAST_WINS_KINDS].sort()).toEqual(['cast', 'opnpc', 'walk']);
  });

  it('maps styles to protection prayers', () => {
    expect(protectionFor('magic')).toBe('protect_from_magic');
    expect(protectionFor('ranged')).toBe('protect_from_missiles');
    expect(protectionFor('melee')).toBe('protect_from_melee');
    expect(protectionFor('typeless')).toBeNull();
    expect(new Set(PRAYERS).size).toBe(PRAYERS.length);
  });

  it('defaults to a 144 fps cap and a complete keybind table', () => {
    expect(DEFAULT_SETTINGS.graphics.fpsCap).toBe(144);
    expect(DEFAULT_SETTINGS.countdown.lengthTicks).toBe(3);
    expect(Object.keys(DEFAULT_SETTINGS.keybinds).sort()).toEqual([...KEY_ACTIONS].sort());
    expect(EQUIP_SLOTS).toHaveLength(12);
    expect(INVENTORY_SIZE).toBe(28);
  });

  it("starts with every option the setup page shows at its default, the add-on's included", () => {
    const info = { options: [
      { kind: 'toggle', id: 'a', section: 'preparation', label: 'A', help: '', default: true },
      { kind: 'toggle', id: 'x', section: 'extra', label: 'X', help: '', default: true },
    ] } as unknown as EncounterInfo;
    expect(startOptions(info, null)).toEqual({ a: true });
    const y = { kind: 'toggle', id: 'y', section: 'extra', label: 'Y', help: '', default: true } as const;
    const addon: SimAddon = { setupInfo: (i) => ({ ...i, options: [...i.options, y] }) };
    expect(startOptions(info, addon)).toEqual({ a: true, x: true, y: true });
    expect(startOptions(info, addon, { y: false })).toEqual({ a: true, x: true, y: false });
  });
});
