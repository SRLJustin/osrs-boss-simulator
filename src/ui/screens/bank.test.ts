import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../content';
import { runeSupply, wornOff, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import {
  CANNOT_WEAR, depositInventory, depositWorn, deposit, dropItem, encounterLoadouts, INVENTORY_FULL, loadoutItemIds, NO_POUCH, ONLY_RUNES, pouchClear, pouchOf, pouchPut,
  pouchSlots, putInInventory, SETUP, setupFit, STACK_ALL, takeOff, wear, withdraw, withdrawAmount, wrongSlot, type DragSource, type DropRules, type DropTarget, type WearRules,
} from './bank';
import { BANK_CSS } from './bankCss';
import { emptyLoadout } from './encounter';
import { POUCH_MAX, POUCH_RUNES, withPouch } from './magicSetup';
import type { SavedLoadout } from './savedLoadouts';
import { SETUP_CSS } from './setupCss';

const SHARK = { id: 385, stackable: false };
const AIR = { id: 556, stackable: true };
const TBOW = 20997;
const WHIP = 4151;
const DEFENDER = 12954;
const BOLTS = 21944;
const POUCH = 12791;

const SLOTS: Record<number, EquipSlot> = { [TBOW]: 'weapon', [WHIP]: 'weapon', [DEFENDER]: 'shield', [BOLTS]: 'ammo' };
const rules: WearRules = { slotOf: (id) => SLOTS[id] ?? null, isTwoHanded: (id) => id === TBOW };

const filled = (n: number, id = 1): Loadout => ({ ...emptyLoadout(), inventory: Array.from({ length: 28 }, (_, i) => (i < n ? { id, qty: 1 } : null)) });
const used = (l: Loadout): number => l.inventory.filter(Boolean).length;
const eq = (o: Partial<Record<EquipSlot, ItemStack>>, l: Loadout = emptyLoadout()): Loadout => ({ ...l, equipment: o });

describe('bank withdraw', () => {
  it('takes 1 / 5 / 10 / X into the first free slots, All filling every free one', () => {
    expect(used(withdraw(emptyLoadout(), SHARK, 1).loadout)).toBe(1);
    expect(used(withdraw(emptyLoadout(), SHARK, 5).loadout)).toBe(5);
    expect(used(withdraw(filled(3), SHARK, 10).loadout)).toBe(13);
    expect(withdraw(filled(3), SHARK, 10).loadout.inventory[3]).toEqual({ id: 385, qty: 1 });
    expect(used(withdraw(filled(3), SHARK, withdrawAmount('x', 14)).loadout)).toBe(17);
    const all = withdraw(filled(6), SHARK, 'all');
    expect(all.added).toBe(22);
    expect(all.note).toBeNull();
    expect(used(all.loadout)).toBe(28);
  });

  it('says the inventory is full when nothing fits, or fewer than asked', () => {
    const full = filled(28);
    const r = withdraw(full, SHARK, 1);
    expect(r.loadout).toBe(full);
    expect(r.note).toBe(INVENTORY_FULL);
    const part = withdraw(filled(25), SHARK, 5);
    expect(part.added).toBe(3);
    expect(part.note).toBe(INVENTORY_FULL);
  });

  it('puts a stackable in one slot and adds later withdrawals to that stack, even with the inventory full', () => {
    let l = withdraw(filled(2), AIR, 10).loadout;
    expect(l.inventory[2]).toEqual({ id: 556, qty: 10 });
    l = withdraw(l, AIR, 'all').loadout;
    expect(l.inventory[2]).toEqual({ id: 556, qty: 10 + STACK_ALL });
    expect(used(l)).toBe(3);
    const full = { ...filled(27), inventory: [...filled(27).inventory.slice(0, 27), { id: 556, qty: 5 }] };
    expect(withdraw(full, AIR, 5).loadout.inventory[27]).toEqual({ id: 556, qty: 10 });
    expect(withdraw(filled(28), AIR, 5).note).toBe(INVENTORY_FULL);
  });
});

describe('bank wear and take off', () => {
  it('uses the engine wear rule: a two-handed weapon takes the shield off, a shield a two-handed weapon, ammo stacks', () => {
    const worn = { weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 }, ammo: { id: BOLTS, qty: 50 } };
    expect(wornOff(worn, TBOW, 'weapon', true, rules.isTwoHanded)).toEqual(['weapon', 'shield']);
    expect(wornOff({ weapon: { id: TBOW, qty: 1 } }, DEFENDER, 'shield', false, rules.isTwoHanded)).toEqual(['shield', 'weapon']);
    expect(wornOff(worn, BOLTS, 'ammo', false, rules.isTwoHanded)).toBe('stack');
  });

  it('wears from the bank; what came off goes to the inventory', () => {
    const r = wear(eq({ weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 } }), { kind: 'bank', id: TBOW, qty: 1 }, rules);
    expect(r.loadout.equipment).toEqual({ weapon: { id: TBOW, qty: 1 } });
    expect(r.loadout.inventory.slice(0, 2)).toEqual([{ id: WHIP, qty: 1 }, { id: DEFENDER, qty: 1 }]);
    expect(r.note).toBeNull();
  });

  it('wears from an inventory slot, the old item taking that slot first', () => {
    const l = eq({ weapon: { id: TBOW, qty: 1 } }, { ...filled(28), inventory: [...filled(27).inventory.slice(0, 27), { id: DEFENDER, qty: 1 }] });
    const r = wear(l, { kind: 'inventory', index: 27 }, rules);
    expect(r.loadout.equipment).toEqual({ shield: { id: DEFENDER, qty: 1 } });
    expect(r.loadout.inventory[27]).toEqual({ id: TBOW, qty: 1 });
    expect(r.banked).toBe(0);
  });

  it('banks what came off when the inventory has no room', () => {
    const r = wear(eq({ weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 } }, filled(28)), { kind: 'bank', id: TBOW, qty: 1 }, rules);
    expect(r.loadout.equipment).toEqual({ weapon: { id: TBOW, qty: 1 } });
    expect(r.banked).toBe(2);
    expect(r.note).toMatch(/full/);
    const s = wear(eq({ weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 } }, filled(28, TBOW)), { kind: 'inventory', index: 4 }, rules);
    expect(s.loadout.inventory[4]).toEqual({ id: WHIP, qty: 1 });
    expect(s.banked).toBe(1);
  });

  it('stacks worn ammo and refuses what cannot be worn', () => {
    const r = wear(eq({ ammo: { id: BOLTS, qty: 50 } }), { kind: 'bank', id: BOLTS, qty: 100 }, rules);
    expect(r.loadout.equipment.ammo).toEqual({ id: BOLTS, qty: 150 });
    const l = filled(1, 385);
    expect(wear(l, { kind: 'inventory', index: 0 }, rules).loadout).toBe(l);
  });

  it('takes a worn item off into the inventory, joining a stack, or to the bank when full', () => {
    const l = eq({ weapon: { id: WHIP, qty: 1 }, ammo: { id: BOLTS, qty: 50 } }, { ...filled(1), inventory: [{ id: BOLTS, qty: 10 }, ...filled(1).inventory.slice(1)] });
    const a = takeOff(l, 'ammo', (id) => id === BOLTS).loadout;
    expect(a.inventory[0]).toEqual({ id: BOLTS, qty: 60 });
    expect(a.equipment.ammo).toBeUndefined();
    const b = takeOff(l, 'weapon', () => false).loadout;
    expect(b.inventory[1]).toEqual({ id: WHIP, qty: 1 });
    const c = takeOff(eq({ weapon: { id: WHIP, qty: 1 } }, filled(28)), 'weapon', () => false);
    expect(c.loadout.equipment.weapon).toBeUndefined();
    expect(used(c.loadout)).toBe(28);
    expect(c.note).toMatch(/bank/);
  });
});

describe('bank deposits', () => {
  it('puts back one slot, the whole inventory or every worn item', () => {
    const l = eq({ weapon: { id: WHIP, qty: 1 } }, filled(5));
    expect(used(deposit(l, 2))).toBe(4);
    expect(deposit(l, 2).inventory[2]).toBeNull();
    expect(used(depositInventory(l))).toBe(0);
    expect(depositInventory(l).inventory).toHaveLength(28);
    expect(depositInventory(l).equipment).toEqual(l.equipment);
    expect(depositWorn(l).equipment).toEqual({});
    expect(depositWorn(l).inventory).toEqual(l.inventory);
  });

  it('keeps the rune pouch runes through a deposit and a new withdrawal, and spells still see them', () => {
    let l = withdraw(emptyLoadout(), { id: POUCH, stackable: false }, 1).loadout;
    l = withPouch(l, [{ id: 560, qty: 1000 }, { id: 565, qty: 2000 }], 3);
    const at = l.inventory.findIndex((s) => s?.id === POUCH);
    l = deposit(l, at);
    expect(l.inventory.some((s) => s?.id === POUCH)).toBe(false);
    l = withdraw(l, { id: POUCH, stackable: false }, 1).loadout;
    expect(l.runePouch).toEqual([{ id: 560, qty: 1000 }, { id: 565, qty: 2000 }]);
    l = withdraw(l, AIR, 50).loadout;
    const supply = runeSupply(l.equipment, l.inventory, l.runePouch ?? []);
    expect([supply.counts.get(560), supply.counts.get(565), supply.counts.get(556)]).toEqual([1000, 2000, 50]);
  });
});

describe('bank items', () => {
  it('lists in "In loadouts" every item of every registered encounter preset, variants included, and saved loadouts', () => {
    const saved: SavedLoadout = { name: 'Mine', equipment: { ring: { id: 99999, qty: 1 } }, inventory: [], runePouch: [{ id: 30843, qty: 5 }] };
    const ids = loadoutItemIds([...encounterLoadouts(ENCOUNTERS.map((e) => e.info)), saved]);
    expect(ids.has(99999) && ids.has(30843)).toBe(true);
    for (const e of ENCOUNTERS) {
      const presets = [...e.info.presets, ...(e.info.variants?.list.flatMap((v) => v.presets) ?? [])];
      for (const p of presets) {
        for (const s of [...Object.values(p.equipment), ...p.inventory, ...(p.runePouch ?? [])]) if (s) expect(ids.has(s.id), `${e.info.id} ${p.name} ${s.id}`).toBe(true);
      }
    }
  });
});

const DIVINE = 27281;
const DEATH = 560;
const BLOOD = 565;
const DUST = 4696;
const QUIVER_AMMO = 11212;
const DROP_SLOTS: Record<number, EquipSlot> = { ...SLOTS, [QUIVER_AMMO]: 'ammo' };
const drop: DropRules = { slotOf: (id) => DROP_SLOTS[id] ?? null, isTwoHanded: (id) => id === TBOW, stackable: (id) => id === BOLTS || id === QUIVER_AMMO || POUCH_RUNES.includes(id) };
const inv = (...s: (ItemStack | null)[]): Loadout => ({ ...emptyLoadout(), inventory: Array.from({ length: 28 }, (_, i) => s[i] ?? null) });
const withRunes = (l: Loadout, pouch = POUCH): Loadout => withPouch({ ...l, inventory: [...l.inventory.slice(0, 27), { id: pouch, qty: 1 }] }, [{ id: DEATH, qty: 100 }, { id: BLOOD, qty: 200 }], 4);
const go = (l: Loadout, from: DragSource, to: DropTarget, n: number | 'all' = 1) => dropItem(l, from, to, n, drop);

describe('drag and drop', () => {
  it('bank -> inventory slot: a stackable becomes one stack there, anything else fills that slot then the next free ones', () => {
    expect(go(inv(), { kind: 'bank', id: SHARK.id }, { kind: 'inventory', index: 5 }).loadout.inventory[5]).toEqual({ id: 385, qty: 1 });
    const five = go(inv(null, null, null, null, null, null, { id: 1, qty: 1 }), { kind: 'bank', id: SHARK.id }, { kind: 'inventory', index: 5 }, 5).loadout;
    expect(five.inventory.slice(5, 11).map((s) => s?.id ?? 0)).toEqual([385, 1, 385, 385, 385, 385]);
    const wrap = go(filled(26), { kind: 'bank', id: SHARK.id }, { kind: 'inventory', index: 26 }, 'all').loadout;
    expect(used(wrap)).toBe(28);
    expect(go(filled(27), { kind: 'bank', id: SHARK.id }, { kind: 'inventory', index: 27 }, 5).note).toBe(INVENTORY_FULL);
    const bolts = go(inv({ id: BOLTS, qty: 10 }), { kind: 'bank', id: BOLTS }, { kind: 'inventory', index: 3 }, 'all').loadout;
    expect(bolts.inventory[3]).toEqual({ id: BOLTS, qty: 10 + STACK_ALL });
    expect(bolts.inventory[0]).toBeNull();
    // What the slot held goes back to the bank; a moved stack leaves the other item in its old slot.
    expect(go(inv({ id: WHIP, qty: 1 }), { kind: 'bank', id: SHARK.id }, { kind: 'inventory', index: 0 }).loadout.inventory[0]).toEqual({ id: 385, qty: 1 });
    const swap = putInInventory(inv({ id: BOLTS, qty: 5 }, { id: WHIP, qty: 1 }), 1, BOLTS, true, 10).loadout;
    expect(swap.inventory.slice(0, 2)).toEqual([{ id: WHIP, qty: 1 }, { id: BOLTS, qty: 15 }]);
  });

  it('bank -> worn slot: wears by the game rule when it fits, refuses the wrong slot', () => {
    const r = go(eq({ weapon: { id: WHIP, qty: 1 }, shield: { id: DEFENDER, qty: 1 } }), { kind: 'bank', id: TBOW }, { kind: 'equip', slot: 'weapon' });
    expect(r.loadout.equipment).toEqual({ weapon: { id: TBOW, qty: 1 } });
    expect(r.loadout.inventory.slice(0, 2)).toEqual([{ id: WHIP, qty: 1 }, { id: DEFENDER, qty: 1 }]);
    const wrong = go(emptyLoadout(), { kind: 'bank', id: TBOW }, { kind: 'equip', slot: 'head' });
    expect(wrong.loadout).toEqual(emptyLoadout());
    expect(wrong.note).toBe(wrongSlot('weapon'));
    expect(go(emptyLoadout(), { kind: 'bank', id: SHARK.id }, { kind: 'equip', slot: 'head' }).note).toBe(CANNOT_WEAR);
    expect(go(emptyLoadout(), { kind: 'bank', id: BOLTS }, { kind: 'equip', slot: 'ammo' }, 500).loadout.equipment.ammo).toEqual({ id: BOLTS, qty: 500 });
    expect(go(emptyLoadout(), { kind: 'bank', id: QUIVER_AMMO }, { kind: 'equip', slot: 'quiver' }, 50).loadout.equipment.quiver).toEqual({ id: QUIVER_AMMO, qty: 50 });
  });

  it('bank -> pouch slot: runes only, the selected amount, a rune already in the pouch joins its stack', () => {
    const l = withRunes(emptyLoadout());
    expect(go(l, { kind: 'bank', id: DUST }, { kind: 'pouch', index: 2 }, 500).loadout.runePouch).toEqual([{ id: DEATH, qty: 100 }, { id: BLOOD, qty: 200 }, { id: DUST, qty: 500 }]);
    expect(go(l, { kind: 'bank', id: DUST }, { kind: 'pouch', index: 0 }, 'all').loadout.runePouch![0]).toEqual({ id: DUST, qty: POUCH_MAX });
    expect(go(l, { kind: 'bank', id: BLOOD }, { kind: 'pouch', index: 0 }, 10).loadout.runePouch).toEqual([{ id: DEATH, qty: 100 }, { id: BLOOD, qty: 210 }]);
    expect(go(l, { kind: 'bank', id: SHARK.id }, { kind: 'pouch', index: 2 }).note).toBe(ONLY_RUNES);
    expect(go(emptyLoadout(), { kind: 'bank', id: DEATH }, { kind: 'pouch', index: 0 }).note).toBe(NO_POUCH);
  });

  it('inventory -> inventory swaps, -> worn wears (the old item takes the slot), -> pouch moves runes, -> bank deposits', () => {
    const l = eq({ weapon: { id: WHIP, qty: 1 } }, inv({ id: TBOW, qty: 1 }, { id: SHARK.id, qty: 1 }));
    expect(go(l, { kind: 'inventory', index: 0 }, { kind: 'inventory', index: 1 }).loadout.inventory.slice(0, 2)).toEqual([{ id: 385, qty: 1 }, { id: TBOW, qty: 1 }]);
    const worn = go(l, { kind: 'inventory', index: 0 }, { kind: 'equip', slot: 'weapon' }).loadout;
    expect(worn.equipment.weapon).toEqual({ id: TBOW, qty: 1 });
    expect(worn.inventory[0]).toEqual({ id: WHIP, qty: 1 });
    expect(go(l, { kind: 'inventory', index: 1 }, { kind: 'equip', slot: 'weapon' }).note).toBe(CANNOT_WEAR);
    expect(go(l, { kind: 'inventory', index: 0 }, { kind: 'equip', slot: 'shield' }).note).toBe(wrongSlot('weapon'));
    expect(go(l, { kind: 'inventory', index: 1 }, { kind: 'bank' }).loadout.inventory[1]).toBeNull();
    const runes = withRunes(inv({ id: DUST, qty: 20000 }));
    const moved = go(runes, { kind: 'inventory', index: 0 }, { kind: 'pouch', index: 2 }).loadout;
    expect(moved.runePouch![2]).toEqual({ id: DUST, qty: POUCH_MAX });
    expect(moved.inventory[0]).toEqual({ id: DUST, qty: 20000 - POUCH_MAX });
    expect(go(runes, { kind: 'inventory', index: 27 }, { kind: 'pouch', index: 2 }).note).toBe(ONLY_RUNES);
  });

  it('worn -> inventory takes off (onto that slot, a stack, or swapping a wearable), -> bank removes, -> another slot refuses', () => {
    const l = eq({ weapon: { id: WHIP, qty: 1 }, ammo: { id: BOLTS, qty: 50 } }, inv({ id: BOLTS, qty: 5 }, { id: TBOW, qty: 1 }, { id: SHARK.id, qty: 1 }));
    expect(go(l, { kind: 'equip', slot: 'weapon' }, { kind: 'inventory', index: 9 }).loadout.inventory[9]).toEqual({ id: WHIP, qty: 1 });
    expect(go(l, { kind: 'equip', slot: 'ammo' }, { kind: 'inventory', index: 0 }).loadout.inventory[0]).toEqual({ id: BOLTS, qty: 55 });
    const swapped = go(l, { kind: 'equip', slot: 'weapon' }, { kind: 'inventory', index: 1 }).loadout;
    expect([swapped.equipment.weapon?.id, swapped.inventory[1]?.id]).toEqual([TBOW, WHIP]);
    const off = go(l, { kind: 'equip', slot: 'weapon' }, { kind: 'inventory', index: 2 }).loadout;
    expect([off.equipment.weapon, off.inventory[2]?.id, off.inventory[3]?.id]).toEqual([undefined, 385, WHIP]);
    expect(go(l, { kind: 'equip', slot: 'weapon' }, { kind: 'bank' }).loadout.equipment.weapon).toBeUndefined();
    expect(go(l, { kind: 'equip', slot: 'weapon' }, { kind: 'equip', slot: 'head' }).note).toBe(wrongSlot('weapon'));
    expect(go(l, { kind: 'equip', slot: 'weapon' }, { kind: 'pouch', index: 0 }).note).toBe(ONLY_RUNES);
    const q = go(eq({ ammo: { id: QUIVER_AMMO, qty: 9 } }), { kind: 'equip', slot: 'ammo' }, { kind: 'equip', slot: 'quiver' }).loadout;
    expect(q.equipment).toEqual({ quiver: { id: QUIVER_AMMO, qty: 9 } });
  });

  it('pouch -> inventory takes the runes out, -> bank empties the slot, -> another pouch slot swaps, -> worn refuses', () => {
    const l = withRunes(inv({ id: BLOOD, qty: 5 }));
    const out = go(l, { kind: 'pouch', index: 1 }, { kind: 'inventory', index: 4 }).loadout;
    expect(out.inventory[0]).toEqual({ id: BLOOD, qty: 205 });
    expect(out.runePouch).toEqual([{ id: DEATH, qty: 100 }]);
    expect(go(l, { kind: 'pouch', index: 0 }, { kind: 'inventory', index: 4 }).loadout.inventory[4]).toEqual({ id: DEATH, qty: 100 });
    expect(go(l, { kind: 'pouch', index: 0 }, { kind: 'bank' }).loadout.runePouch).toEqual([{ id: BLOOD, qty: 200 }]);
    expect(go(l, { kind: 'pouch', index: 0 }, { kind: 'pouch', index: 1 }).loadout.runePouch).toEqual([{ id: BLOOD, qty: 200 }, { id: DEATH, qty: 100 }]);
    expect(go(l, { kind: 'pouch', index: 0 }, { kind: 'equip', slot: 'ammo' }).note).toBe(CANNOT_WEAR);
    expect(go(l, { kind: 'bank', id: DEATH }, { kind: 'bank' }).loadout).toBe(l);
  });
});

describe('rune pouch slots', () => {
  it('shows a row of the rune types of the carried or worn pouch: divine 4, rune pouch 3, none without a pouch', () => {
    expect(pouchSlots(emptyLoadout())).toBe(0);
    expect(pouchSlots(inv({ id: POUCH, qty: 1 }))).toBe(3);
    expect(pouchSlots(inv({ id: POUCH, qty: 1 }, { id: DIVINE, qty: 1 }))).toBe(4);
    expect(pouchOf(eq({ cape: { id: DIVINE, qty: 1 } }))).toBe(DIVINE);
  });

  it('holds runes and combination runes only, capped per rune, and round-trips through the editor rules', () => {
    const l = inv({ id: POUCH, qty: 1 });
    expect(pouchPut(l, 0, SHARK.id, 1).note).toBe(ONLY_RUNES);
    let p = pouchPut(l, 0, DUST, 100).loadout;
    p = pouchPut(p, 1, DEATH, 50).loadout;
    p = pouchPut(p, 2, BLOOD, 99999).loadout;
    expect(p.runePouch).toEqual([{ id: DUST, qty: 100 }, { id: DEATH, qty: 50 }, { id: BLOOD, qty: POUCH_MAX }]);
    expect(pouchPut(p, 2, 555, 1).loadout.runePouch![2]).toEqual({ id: 555, qty: 1 });
    expect(withPouch(p, p.runePouch!, 3)).toEqual(p);
    const back = pouchClear(p, 1);
    expect(back.runePouch).toEqual([{ id: DUST, qty: 100 }, { id: BLOOD, qty: POUCH_MAX }]);
    expect(pouchClear(pouchClear(back, 0), 0).runePouch).toBeUndefined();
  });
});

describe('setup fit', () => {
  it.each([[1280, 720], [1600, 900], [1920, 1080]])('fits %ix%i: the character column whole, the options their 428 px, the grid rows to scroll', (w, hgt) => {
    const f = setupFit(w, hgt);
    expect(f.modalW).toBeLessThanOrEqual(w - 32);
    expect(f.leftNeed).toBeLessThanOrEqual(f.panelH);
    expect(f.rightW).toBe(SETUP.right);
    expect(f.gridCols).toBeGreaterThanOrEqual(8);
    expect(f.gridRows).toBeGreaterThanOrEqual(hgt >= 900 ? 9 : 5);
  });

  it('at 1280x720 keeps the setup frame: 1248 x 688, 554 px panels inside the 1 px border', () => {
    const f = setupFit(1280, 720);
    expect([f.modalW, f.modalH, f.panelH]).toEqual([1248, 688, 554]);
  });

  it('narrows the options, then the grid, never the character column, down to 1000 px wide', () => {
    const f = setupFit(1000, 720);
    expect(f.modalW).toBe(968);
    expect(f.rightW).toBeGreaterThanOrEqual(SETUP.rightMin);
    expect(f.middleW).toBeGreaterThanOrEqual(SETUP.middleMin);
    expect(f.gridCols).toBeGreaterThanOrEqual(4);
    expect(f.leftNeed).toBeLessThanOrEqual(f.panelH);
  });

  it('lays the CSS out from the fit model, with only the grid scrolling', () => {
    expect(SETUP_CSS).toContain(`grid-template-columns: ${SETUP.left}px minmax(${SETUP.middleMin}px, 1fr) minmax(${SETUP.rightMin}px, ${SETUP.right}px)`);
    expect(SETUP_CSS).toContain(`width: min(calc(100vw - 32px), ${SETUP.maxW}px)`);
    expect(BANK_CSS).toMatch(/\.gearpanel \.cbody \{[^}]*overflow: hidden;/);
    expect(BANK_CSS).toMatch(/\.pbody\.items \{[^}]*overflow: hidden;/);
    expect(BANK_CSS).toMatch(/\.bgrid \{[^}]*overflow-y: auto;/);
    expect(BANK_CSS).not.toMatch(/gradient|box-shadow/);
  });
});
