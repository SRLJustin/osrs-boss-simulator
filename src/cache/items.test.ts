// Item index: offline rules on hand-built objs, and acceptance against OpenRS2 cache 2746 (SIM_NET=1).

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE, RUNE_POUCH_IDS, isRune } from '../shared';
import { CacheAssetsImpl } from './assets';
import { decodeObj, type CacheObjDef } from './config/obj';
import { weaponExtra, attackSeqFor, shotFor } from '../engine/items/table';
import { buildItemIndex, itemFromObj, ITEM_INDEX_VERSION, itemIndexKey, loadItemIndex, type ItemIndex } from './items';
import { MemoryStore } from './store';
import { createItemTables } from '../engine/items/table';
import { ENCOUNTERS } from '../content';

const base: CacheObjDef = {
  id: 0, name: 'null', inventoryModel: 0, zoom2d: 2000, xan2d: 0, yan2d: 0, zan2d: 0, offsetX2d: 0, offsetY2d: 0,
  stackable: false, members: true, iops: [null, null, null, null, 'Drop'], ops: [null, null, null, null, null],
  wearPos1: -1, wearPos2: -1, wearPos3: -1, male: { models: [], offset: 0 }, female: { models: [], offset: 0 },
  maleHead: [], femaleHead: [], recolor: null, retexture: null, countObj: [], countCo: [], resizeX: 128, resizeY: 128,
  resizeZ: 128, ambient: 0, contrast: 0, notedTemplate: -1, notedId: -1, params: new Map(), weight: 0, category: -1,
  placeholderId: -1, placeholderTemplate: -1, tradeable: false,
};
const obj = (o: Partial<CacheObjDef>): CacheObjDef => ({ ...base, ...o });
const wield = (id: number, name: string, params: [number, number][], o: Partial<CacheObjDef> = {}): CacheObjDef =>
  obj({ id, name, wearPos1: 3, iops: [null, 'Wield', null, null, 'Drop'], params: new Map(params), ...o });
const DEFAULTS = (p: number): number => (p === 14 ? 4 : p === 434 || p === 435 ? -1 : 0);

describe('obj stack flags (op 11 = type 1, op 160 = type 2; isStackable is type 1)', () => {
  it('op 11 stacks, op 160 does not', () => {
    expect(decodeObj(1, Uint8Array.of(11, 0)).stackable).toBe(true);
    // Old code: op 160 read as stackable, so the Obligator, Tonalztics and Venator bow showed a quantity.
    expect(decodeObj(1, Uint8Array.of(160, 0)).stackable).toBe(false);
  });
});

describe('item index rules (docs/items.md 3, 6.1)', () => {
  it('reads bonuses, speed default 4, range 0 as 1, 2h, reqs, weight and spec cost', () => {
    const whip = itemFromObj(wield(4151, 'Abyssal whip', [[1, 82], [10, 82], [434, 0], [436, 70]], { weight: 453 }), DEFAULTS, new Map([[4151, 500]]))!;
    expect(whip).toMatchObject({ kind: 'equip', slot: 3, speed: 4, range: 1, twoHanded: false, specCost: 50, weight: 0.453, reqs: [[0, 70]] });
    expect(whip.bonuses).toEqual([0, 82, 0, 0, 0, 0, 0, 0, 0, 0, 82, 0, 0, 0]);
    const tbow = itemFromObj(wield(20997, 'Twisted bow', [[4, 70], [13, 10], [14, 6], [189, 20]], { wearPos2: 5 }), DEFAULTS, new Map())!;
    expect(tbow).toMatchObject({ twoHanded: true, speed: 6, range: 10, specCost: 0 });
    expect(tbow.bonuses[11]).toBe(20);
    const occult = itemFromObj(obj({ id: 12002, name: 'Occult necklace', wearPos1: 2, iops: [null, 'Wear', null, null, null], params: new Map([[299, 50]]) }), DEFAULTS, new Map())!;
    expect(occult.bonuses[12]).toBe(5);
  });

  it('lists Eat / Drink consumables and drops noted, placeholder, null, jaw and unwearable objs', () => {
    expect(itemFromObj(obj({ id: 385, name: 'Shark', iops: ['Eat', null, null, null, 'Drop'] }), DEFAULTS, new Map())?.kind).toBe('food');
    expect(itemFromObj(obj({ id: 6685, name: 'Saradomin brew(4)', iops: ['Drink', null, null, 'Empty', 'Drop'] }), DEFAULTS, new Map())?.kind).toBe('potion');
    expect(itemFromObj(wield(4152, 'Abyssal whip', [], { notedTemplate: 799 }), DEFAULTS, new Map())).toBeNull();
    expect(itemFromObj(wield(14032, 'Abyssal whip', [], { placeholderTemplate: 14401 }), DEFAULTS, new Map())).toBeNull();
    expect(itemFromObj(wield(1, 'null', []), DEFAULTS, new Map())).toBeNull();
    expect(itemFromObj(obj({ id: 2, name: 'Beard', wearPos1: 11, iops: [null, 'Wear', null, null, null] }), DEFAULTS, new Map())).toBeNull();
    expect(itemFromObj(obj({ id: 4178, name: 'Abyssal whip', wearPos1: 3 }), DEFAULTS, new Map())).toBeNull();
  });

  it('collapses same-name same-stat copies onto the noted, then tradeable, then lowest id', () => {
    const s = [[1, 82], [10, 82]] as [number, number][];
    const items = buildItemIndex(
      [wield(20405, 'Abyssal whip', s), wield(4151, 'Abyssal whip', s, { notedId: 4152 }), wield(26482, 'Abyssal whip', s, { tradeable: true }), wield(12773, 'Volcanic abyssal whip', s)],
      DEFAULTS, new Map(),
    );
    expect(items.map((i) => [i.id, i.aliases])).toEqual([[4151, [20405, 26482]], [12773, []]]);
  });

  it('stores the built index under a key the cache-id sweep can drop', async () => {
    const store = new MemoryStore();
    const idx: ItemIndex = { version: ITEM_INDEX_VERSION, cacheId: 7, items: [] };
    await store.put(itemIndexKey(7), new TextEncoder().encode(JSON.stringify(idx)));
    const reader = { cacheId: 7, init: () => Promise.reject(new Error('no network')) } as unknown as Parameters<typeof loadItemIndex>[0];
    await expect(loadItemIndex(reader, store)).resolves.toEqual(idx);
    expect(itemIndexKey(7)).toBe('items/v2/c7');
  });
});

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';
if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

describe.skipIf(!NET)('item index from OpenRS2 cache 2746', () => {
  const assets = new CacheAssetsImpl({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false });
  let idx: ItemIndex;
  beforeAll(async () => {
    idx = await assets.itemIndex();
  }, 300_000);
  const item = (id: number) => idx.items.find((i) => i.id === id || i.aliases.includes(id));

  it('has the known items with live stats', () => {
    expect(item(4151)).toMatchObject({ name: 'Abyssal whip', slot: 3, speed: 4, range: 1, specCost: 50, category: 150 });
    expect(item(4151)!.bonuses.slice(0, 11)).toEqual([0, 82, 0, 0, 0, 0, 0, 0, 0, 0, 82]);
    expect(item(20997)).toMatchObject({ name: 'Twisted bow', twoHanded: true, speed: 6, range: 10, ammoFamily: 3, ammoTier: 75 });
    expect(item(20997)!.bonuses[4]).toBe(70);
    expect(item(20997)!.bonuses[11]).toBe(20);
    expect(item(11785)).toMatchObject({ name: 'Armadyl crossbow', speed: 6, range: 8, specCost: 50, ammoFamily: 5, ammoTier: 70 });
    expect(item(11212)).toMatchObject({ name: 'Dragon arrow', slot: 13, ammoFamily: 3, ammoTier: 60 });
    expect(item(11212)!.bonuses[11]).toBe(60);
    expect(item(6685)).toMatchObject({ name: 'Saradomin brew(4)', kind: 'potion' });
    expect(item(22325)).toMatchObject({ name: 'Scythe of Vitur', twoHanded: true, speed: 5, category: 1193, reqs: [[0, 80], [2, 90]] });
    expect(item(22325)!.bonuses.slice(0, 3)).toEqual([70, 125, 30]);
    expect(item(26384)).toMatchObject({ name: 'Torva platebody', slot: 4 });
    expect(item(26384)!.bonuses.slice(5, 11)).toEqual([117, 111, 117, -11, 142, 6]);
    expect(item(20405)!.id).toBe(4151); // the untradeable copy maps to the shown whip
  });

  it('the hand rows match the cache', () => {
    const t = createItemTables();
    const live = createItemTables(idx);
    for (const id of t.ids()) {
      const a = t.combat(id);
      if (a) expect([id, live.combat(id)?.bonuses]).toEqual([id, a.bonuses]);
      if (a?.weapon) expect([id, live.combat(id)?.weapon]).toMatchObject([id, { speed: a.weapon.speed, range: a.weapon.range, category: a.weapon.category }]);
      const c = t.consumable(id);
      if (c) expect([id, live.consumable(id)]).toEqual([id, c]);
    }
  });

  it('every preset of every fight resolves: gear has combat stats in its slot, supplies an effect', () => {
    const live = createItemTables(idx);
    for (const e of ENCOUNTERS) {
      for (const p of e.info.presets) {
        for (const [slot, st] of Object.entries(p.equipment)) {
          const c = live.combat(st!.id);
          expect([e.info.id, p.name, st!.id, c?.slot === slot || (slot === 'quiver' && c?.slot === 'ammo')]).toEqual([e.info.id, p.name, st!.id, true]);
        }
        // The blackstone fragment (28357) has no row: the Whisperer fight handles its clicks. Runes have no row
        // either (spells read them from the inventory).
        for (const st of p.inventory) if (st && !RUNE_POUCH_IDS.has(st.id) && !isRune(st.id) && st.id !== 28357) expect([p.name, st.id, !!(live.combat(st.id) || live.consumable(st.id))]).toEqual([p.name, st.id, true]);
      }
    }
  });

  it('search covers every category and finds names by word prefixes', () => {
    const live = createItemTables(idx);
    for (const g of ['weapons', 'armour', 'jewellery', 'gloves', 'boots', 'ammo', 'potions', 'food'] as const)
      expect([g, live.search('', { group: g, limit: 5000 }).length > 50]).toEqual([g, true]);
    expect(live.search('ab wh')[0]?.name).toBe('Abyssal whip');
    expect(live.search('bl d hide', { group: 'armour' }).some((e) => e.name === "Black d'hide body")).toBe(true);
    expect(live.search('saradomin brew')[0]?.consumable?.boosts?.length).toBe(6);
    expect(live.search('shark', { group: 'food' })[0]?.detail).toBe('Heals 20');
    expect(live.ammoAllowed(20997, 11212)).toBe(true);
    expect(live.ammoAllowed(9185, 21905)).toBe(false); // dragon bolts need a dragon crossbow
    expect(live.ammoAllowed(21902, 21905)).toBe(true);
    expect(live.combat(27275)?.weapon?.category).toBe('powered_staff');
    expect(live.combat(23995)?.weapon?.styles.map((s) => s.name)).toEqual(['Chop', 'Slash', 'Lunge', 'Block']);
  });

  // Only thrown ammo-weapons stack [W Thrown_weapons]; charged weapons carry op 160 (stack type 2, not stackable).
  const STACKS = /\bdart\b|knife|thrownaxe|throwing axe|chinchompa|javelin|holy water|snowball|toktz-xil-ul|blisterwood stake|^spine$|imbued tephra|hunter's spear/i;
  it('no wieldable weapon stacks unless it is thrown', () => {
    const live = createItemTables(idx);
    const bad = idx.items.filter((i) => i.slot === 3 && i.stackable && !STACKS.test(i.name)).map((i) => `${i.id} ${i.name}`);
    expect(bad).toEqual([]);
    for (const id of [34715, 28922, 34681, 27610, 12926, 22325]) expect([id, item(id)?.stackable]).toEqual([id, false]);
    expect(item(11230)?.stackable).toBe(true);
    expect(live.combat(34715)?.weapon?.category).toBe('obligator');
    expect(live.combat(34717)?.weapon?.category).toBe('obligator');
    expect(live.combat(28922)?.weapon?.category).toBe('thrown');
    expect(live.combat(34681)?.weapon).toMatchObject({ category: 'crossbow', speed: 3, range: 6 });
  });

  it('every weapon of a known interface has an attack seq per style, ranged ones a shot', () => {
    const live = createItemTables(idx);
    const punch: string[] = [];
    for (const it of idx.items) {
      const w = live.combat(it.id)?.weapon;
      if (!w || w.category === 'unarmed') continue;
      const x = weaponExtra(it.id);
      if (w.styles.some((_, i) => attackSeqFor(x, i) === 422)) punch.push(`${it.id} ${it.name}`);
    }
    expect(punch).toEqual([]);
    expect(shotFor(weaponExtra(28922), undefined)?.projectile).toBe(2727);
    expect(shotFor(weaponExtra(34681), 34696)?.projectile).toBe(4439);
    expect(shotFor(weaponExtra(806), undefined)?.projectile).toBe(226);
  });
});
