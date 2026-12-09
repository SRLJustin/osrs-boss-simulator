// Target-dependent gear through the engine (docs/combat.md 4.2): salve on an undead-tagged npc, the slayer helmet
// with and without the "On slayer task" option, the obsidian set, a tome. The undead tag is mocked: no sim boss is undead.

import { describe, expect, it, vi } from 'vitest';
import { SETUP_OPTION, type EncounterOptions, type ItemStack, type Loadout } from '../shared';
import { createEngine } from './engine';
import { createCollisionMap } from './collision';
import { loadout, pk, scripted, spawnAt } from './enginetest';
import { createItemTables, HAND_INDEX } from './items/table';
import type { CatalogueItem } from './items/catalogue';
import { NO_ASSETS } from './state';

vi.mock('../shared/npcstats', async (orig) => ({
  ...(await orig<typeof import('../shared/npcstats')>()),
  npcHasAttribute: (id: number, a: string) => a === 'undead' && id === UNDEAD_ID,
}));

const UNDEAD_ID = 99001;
const LIVING_ID = 99002;
const P = { x: 3010, y: 3010, plane: 0 };
const s = (id: number): ItemStack => ({ id, qty: 1 });
const FIRE_SURGE = 21879;
const RUNES = [{ id: 556, qty: 100 }, { id: 554, qty: 100 }, { id: 21880, qty: 10 }];

const gear = (id: number, name: string, slot: number): CatalogueItem => ({
  id, name, kind: 'equip', slot, twoHanded: false, bonuses: [], speed: 0, range: 0, category: -1, specCost: 0, reqs: [], weight: 0,
  members: true, stackable: false, tradeable: true, ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [],
});
const ID = { salveEi: 90001, salveI: 90002, helm: 90003, helmI: 90004, obHelm: 90005, obBody: 90006, obLegs: 90007, ak: 90008, necklace: 90009 };
const EXTRA = [
  gear(ID.salveEi, 'Salve amulet(ei)', 2), gear(ID.salveI, 'Salve amulet(i)', 2), gear(ID.helm, 'Slayer helmet', 0), gear(ID.helmI, 'Slayer helmet (i)', 0),
  gear(ID.obHelm, 'Obsidian helmet', 0), gear(ID.obBody, 'Obsidian platebody', 4), gear(ID.obLegs, 'Obsidian platelegs', 7),
  gear(ID.ak, 'Toktz-xil-ak', 3), gear(ID.necklace, 'Berserker necklace', 2),
];

/** The first attack's max hit: a melee swing, or Fire Surge when `cast`. */
function maxHit(equipment: Loadout['equipment'], npcId: number, options: EncounterOptions = {}, cast = false): number {
  const e = createEngine();
  const enc = scripted({ start: P, npc: { ...spawnAt({ x: 3011, y: 3008, plane: 0 }), npcId } });
  const items = createItemTables({ ...HAND_INDEX, items: [...HAND_INDEX.items, ...EXTRA] });
  const l = loadout({ spellbook: 'standard', equipment }, cast ? RUNES : []);
  e.start({ encounter: enc, options, loadout: l, collision: createCollisionMap(3000, 3000, 64, 64), items, assets: NO_ASSETS, seed: 1 });
  const first = cast ? { t: 0, frameId: 0, kind: 'cast' as const, spell: FIRE_SURGE, index: 0 } : pk.attack(0);
  let r = e.runTick([first]);
  for (let i = 0; i < 12 && !r.events.some((x) => x.kind === 'attack'); i++) r = e.runTick([]);
  const ev = r.events.find((x) => x.kind === 'attack');
  if (ev?.kind !== 'attack') throw new Error('no attack');
  return ev.maxHit;
}

const WHIP = s(4151);
const floorMul = (x: number, n: number, d: number): number => Math.floor((x * n) / d);

describe('target gear in the engine', () => {
  it('a salve amulet (ei) raises the melee max 6/5 on the undead only', () => {
    const base = maxHit({ weapon: WHIP }, UNDEAD_ID);
    expect(maxHit({ weapon: WHIP, amulet: s(ID.salveEi) }, UNDEAD_ID)).toBe(floorMul(base, 6, 5));
    expect(maxHit({ weapon: WHIP, amulet: s(ID.salveEi) }, LIVING_ID)).toBe(base);
  });

  it('an imbued salve adds 15% to a spell max hit on the undead', () => {
    const base = maxHit({ weapon: WHIP }, UNDEAD_ID, {}, true);
    expect(base).toBe(24);
    expect(maxHit({ weapon: WHIP, amulet: s(ID.salveI) }, UNDEAD_ID, {}, true)).toBe(27);
    expect(maxHit({ weapon: WHIP, amulet: s(ID.salveI) }, LIVING_ID, {}, true)).toBe(24);
  });

  it('a slayer helmet counts only with "On slayer task" on', () => {
    const base = maxHit({ weapon: WHIP }, LIVING_ID);
    const on = { [SETUP_OPTION.onTask]: true };
    expect(maxHit({ weapon: WHIP, head: s(ID.helm) }, LIVING_ID)).toBe(base);
    expect(maxHit({ weapon: WHIP, head: s(ID.helm) }, LIVING_ID, { [SETUP_OPTION.onTask]: false })).toBe(base);
    expect(maxHit({ weapon: WHIP, head: s(ID.helm) }, LIVING_ID, on)).toBe(floorMul(base, 7, 6));
  });

  it('an imbued slayer helmet scales a spell max hit on task', () => {
    expect(maxHit({ weapon: WHIP, head: s(ID.helmI) }, LIVING_ID, {}, true)).toBe(24);
    expect(maxHit({ weapon: WHIP, head: s(ID.helmI) }, LIVING_ID, { [SETUP_OPTION.onTask]: true }, true)).toBe(floorMul(24, 23, 20));
  });

  it('the obsidian set and the berserker necklace raise a Toktz-xil-ak max hit', () => {
    const w = { weapon: s(ID.ak) };
    const base = maxHit(w, LIVING_ID);
    const set = { ...w, head: s(ID.obHelm), body: s(ID.obBody), legs: s(ID.obLegs) };
    const withSet = maxHit(set, LIVING_ID);
    expect(withSet).toBeGreaterThan(base);
    expect(maxHit({ ...set, amulet: s(ID.necklace) }, LIVING_ID)).toBe(floorMul(withSet, 6, 5));
    expect(maxHit({ ...w, head: s(ID.obHelm) }, LIVING_ID)).toBe(base);
  });

  it('a tome of fire adds 10% to a fire spell', () => {
    expect(maxHit({ weapon: WHIP, shield: s(20714) }, LIVING_ID, {}, true)).toBe(26);
  });
});
