import { describe, expect, it } from 'vitest';
import type { Loadout } from '../../shared';
import { readSaved, removeSaved, SAVED_LOADOUTS_KEY, SAVED_LOADOUTS_MAX, saveLoadout, toLoadout, type KeyStore } from './savedLoadouts';

function memStore(): KeyStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const loadout = (name: string, level = 99): Loadout => ({
  name,
  equipment: { weapon: { id: 25865, qty: 1 } },
  inventory: [{ id: 6685, qty: 1 }, null],
  runePouch: [{ id: 565, qty: 100 }],
  stats: { attack: level, strength: level, defence: level, ranged: level, magic: level, prayer: level, hitpoints: level, agility: level },
  unlocks: { deadeyeMysticVigour: false },
});

describe('saved loadouts', () => {
  it('saves gear only, newest first, and replaces the same name', () => {
    const s = memStore();
    saveLoadout(s, loadout('A'));
    saveLoadout(s, loadout('B'));
    saveLoadout(s, { ...loadout('A'), inventory: [] });
    const list = readSaved(s);
    expect(list.map((x) => x.name)).toEqual(['A', 'B']);
    expect(list[0]!.inventory).toEqual([]);
    expect(Object.keys(list[1]!).sort()).toEqual(['equipment', 'inventory', 'name', 'runePouch']);
  });

  it('caps the list and removes by name', () => {
    const s = memStore();
    for (let i = 0; i < SAVED_LOADOUTS_MAX + 5; i++) saveLoadout(s, loadout(`L${i}`));
    expect(readSaved(s)).toHaveLength(SAVED_LOADOUTS_MAX);
    expect(readSaved(s)[0]!.name).toBe(`L${SAVED_LOADOUTS_MAX + 4}`);
    expect(removeSaved(s, `L${SAVED_LOADOUTS_MAX + 4}`)).toHaveLength(SAVED_LOADOUTS_MAX - 1);
  });

  it('takes stats from the current loadout', () => {
    const s = memStore();
    saveLoadout(s, loadout('A', 99));
    const l = toLoadout(readSaved(s)[0]!, { ...loadout('cur', 70), runePouch: undefined });
    expect(l.name).toBe('A');
    expect(l.stats.ranged).toBe(70);
    expect(l.runePouch).toEqual([{ id: 565, qty: 100 }]);
  });

  it('survives junk, a missing store and a throwing store', () => {
    const s = memStore();
    s.data.set(SAVED_LOADOUTS_KEY, 'not json');
    expect(readSaved(s)).toEqual([]);
    s.data.set(SAVED_LOADOUTS_KEY, JSON.stringify([{ name: 'ok', equipment: {}, inventory: [null] }, { name: 1 }]));
    expect(readSaved(s).map((x) => x.name)).toEqual(['ok']);
    expect(readSaved(null)).toEqual([]);
    const bad: KeyStore = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(saveLoadout(bad, loadout('A')).map((x) => x.name)).toEqual(['A']);
  });
});
