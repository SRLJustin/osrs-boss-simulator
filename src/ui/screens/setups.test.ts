import { describe, expect, it } from 'vitest';
import { INVENTORY_SIZE, type Loadout } from '../../shared';
import { exportSetup, importSetup, slotForWearPos, swapSlots, unknownIds, withAllStats } from './setups';
import { ocellusEncounter } from '../../content/ocellus';

const base: Loadout = {
  name: 'Test',
  equipment: { weapon: { id: 11785, qty: 1 }, ammo: { id: 9244, qty: 500 } },
  inventory: [{ id: 6685, qty: 1 }, null, { id: 3024, qty: 1 }, ...new Array(INVENTORY_SIZE - 3).fill(null)],
  stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 },
  unlocks: { deadeyeMysticVigour: false },
};

describe('inventory setups', () => {
  it('round-trips a loadout', () => {
    const back = importSetup(exportSetup(base), { ...base, name: 'x', equipment: {}, inventory: [] });
    expect(back).toEqual(base);
  });

  it('round-trips every Ocellus wiki setup with its quiver and rune pouch', () => {
    for (const p of ocellusEncounter.info.presets) {
      const back = importSetup(exportSetup(p), { ...p, name: 'x', equipment: {}, inventory: [], runePouch: [] });
      expect(back).toEqual(p);
    }
    expect(ocellusEncounter.info.presets[0]!.equipment.quiver).toBeDefined();
    // The free slot Tonalztics and Eclipse keep for the 2h swap survives export and import.
    for (const name of ['Tonalztics + Tbow', 'Eclipse + ACB']) {
      const p = ocellusEncounter.info.presets.find((x) => x.name === name)!;
      expect(importSetup(exportSetup(p), { ...p, inventory: [] })!.inventory.filter((s) => s === null), name).toHaveLength(1);
    }
    // A setup without a pouch does not keep the base's runes.
    expect(importSetup(exportSetup(base), { ...base, runePouch: [{ id: 565, qty: 1 }] })!.runePouch).toBeUndefined();
  });

  it('reads the flat form and keeps stats from the base', () => {
    const text = JSON.stringify({ name: 'Jad', inv: [{ id: 1, q: 3 }, null], eq: [null, null, null, { id: 20997, q: 1 }] });
    const l = importSetup(text, withAllStats(base, 70))!;
    expect(l.name).toBe('Jad');
    expect(l.inventory).toHaveLength(INVENTORY_SIZE);
    expect(l.inventory[0]).toEqual({ id: 1, qty: 3 });
    expect(l.equipment).toEqual({ weapon: { id: 20997, qty: 1 } });
    expect(l.stats.ranged).toBe(70);
  });

  it('reads a wiki DPS calculator loadout export', () => {
    const text = '{"setup":{"inv":[{"id":31113,"q":1},{"id":31106,"q":1},{"id":23995,"q":1},{"id":19553,"q":1},{"id":29013,"q":1},{"id":29016,"q":1},null,{"id":22981,"q":1},{"id":24248,"q":1},null,{"id":23685,"q":1},{"id":23733,"q":1},{"id":6685,"q":1},{"id":6685,"q":1},{"id":6685,"q":1},{"id":6685,"q":1},{"id":6685,"q":1},{"id":6685,"q":1},{"id":6685,"q":1},{"id":6685,"q":1},{"id":3024,"q":1},{"id":3024,"q":1},{"id":3024,"q":1},{"id":3024,"q":1},{"id":3024,"q":1},{"id":3024,"q":1},{"id":13441,"q":1},{"id":13441,"q":1}],"eq":[{"id":12931,"q":1},{"id":22109,"q":1},{"id":19547,"q":1},{"id":25865,"q":1},{"id":33166,"q":1},{"id":23597,"q":1},null,{"id":33168,"q":1},null,{"id":23593,"q":1},{"id":31088,"q":1},null,{"id":23595,"q":1},{"id":22945,"q":1}],"name":"My Preset OLM"}}';
    const l = importSetup(text, base)!;
    expect(l.name).toBe('My Preset OLM');
    const worn = Object.fromEntries(Object.entries(l.equipment).map(([k, s]) => [k, s!.id]));
    expect(worn).toEqual({
      head: 12931, cape: 22109, amulet: 19547, weapon: 25865, body: 33166, shield: 23597, legs: 33168, hands: 23593, feet: 31088, ring: 23595, ammo: 22945,
    });
    expect(l.inventory).toHaveLength(INVENTORY_SIZE);
    expect(l.inventory.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0)).toEqual([6, 9]);
    expect(l.inventory[0]).toEqual({ id: 31113, qty: 1 });
    expect(l.inventory[27]).toEqual({ id: 13441, qty: 1 });
    expect(l.stats).toEqual(base.stats);
  });

  it('lists the ids the item tables do not know', () => {
    const known = new Set([11785, 9244, 3024]);
    const items = { combat: (id: number) => (known.has(id) ? ({} as never) : undefined), consumable: () => undefined };
    const l = { ...base, inventory: [{ id: 6685, qty: 1 }, { id: 6685, qty: 1 }, { id: 3024, qty: 1 }, { id: 12791, qty: 1 }] };
    expect(unknownIds(l, items)).toEqual([6685]);
  });

  it('rejects text that is not a setup', () => {
    expect(importSetup('hello', base)).toBeNull();
    expect(importSetup('{"a":1}', base)).toBeNull();
  });

  it('maps cache wear positions to slots', () => {
    expect(slotForWearPos(3)).toBe('weapon');
    expect(slotForWearPos(13)).toBe('ammo');
    expect(slotForWearPos(6)).toBeNull();
  });

  it('swaps inventory slots', () => {
    expect(swapSlots(base, 0, 1).inventory.slice(0, 2)).toEqual([null, { id: 6685, qty: 1 }]);
  });
});
