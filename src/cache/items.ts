// Item database built from the cache (docs/items.md): every equipable and every Eat / Drink consumable, with
// bonuses, speed, range, slot, requirements and spec cost from obj params (op 249) and enum 906. Built once
// in the browser from config groups 10 (objs), 11 (param defaults) and 8 (enums); the built index is stored
// in the group store (IndexedDB) under ITEM_INDEX_KEY so later visits skip the decode.

import type { ArchiveReader, GroupStore } from '../shared';
import { Archive, ConfigGroup } from '../shared';
import { decodeEnum, ENUM_GROUP } from './config/enum';
import { decodeObj, type CacheObjDef } from './config/obj';
import { decodeParam } from './config/small';

/** Bump when CacheItem or the build rules change (old entries are swept with the next cache id). */
export const ITEM_INDEX_VERSION = 2;
export const itemIndexKey = (cacheId: number): string => `items/v${ITEM_INDEX_VERSION}/c${cacheId}`;

/** Enum 906: obj -> special attack cost in tenths of a percent [CACHE, docs/items.md 4.4]. */
export const SPEC_COST_ENUM = 906;
/** op 149 value on every placeholder [CACHE]. */
export const PLACEHOLDER_TEMPLATE = 14401;

/** wearPos1 values the paper doll has (RuneLite EquipmentInventorySlot); 6 arms, 8 hair, 11 jaw are not slots. */
export const WEAR_SLOTS: ReadonlySet<number> = new Set([0, 1, 2, 3, 4, 5, 7, 9, 10, 12, 13]);

/** One item as the cache describes it. Plain data (JSON-safe). */
export interface CacheItem {
  readonly id: number;
  readonly name: string;
  readonly kind: 'equip' | 'food' | 'potion';
  /** wearPos1, -1 for consumables. */
  readonly slot: number;
  readonly twoHanded: boolean;
  /** stab, slash, crush, magic, ranged attack; same five defence; strength, ranged strength, magic damage %, prayer. */
  readonly bonuses: readonly number[];
  /** Attack speed in ticks and range in tiles (weapons; range 0 in the cache = 1). */
  readonly speed: number;
  readonly range: number;
  /** Obj op 94, -1 = none. */
  readonly category: number;
  /** Percent of special energy, 0 = no special. */
  readonly specCost: number;
  /** [skill index, level] (params 434/436, 435/437; 0 att, 1 def, 2 str, 3 hp, 4 rng, 5 pray, 6 mag, 18 slayer). */
  readonly reqs: readonly (readonly [number, number])[];
  /** Kg. */
  readonly weight: number;
  readonly members: boolean;
  readonly stackable: boolean;
  readonly tradeable: boolean;
  /** Params 1562 / 1563 (ammo family / tier), 0 = absent (docs/items.md 3.2). */
  readonly ammoFamily: number;
  readonly ammoTier: number;
  /** Param 468 potion family, 0 = absent. */
  readonly potionFamily: number;
  /** Other ids collapsed into this one (LMS / BH / Deadman copies with the same name and stats). */
  readonly aliases: readonly number[];
}

export interface ItemIndex {
  readonly version: number;
  readonly cacheId: number;
  readonly items: readonly CacheItem[];
}

// Params [CACHE, docs/items.md 3.1]: bonus order as CacheItem.bonuses; ranged strength is 12 or 189 (no obj has
// both); 299 is magic damage in tenths of a percent.
const BONUS_PARAMS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const P_RANGED_STR = 12;
const P_RANGED_STR_ARMOUR = 189;
const P_MAGIC_DMG = 299;
const P_PRAYER = 11;
const P_RANGE = 13;
const P_SPEED = 14;
const REQ_PARAMS = [[434, 436], [435, 437]] as const;
const P_AMMO_FAMILY = 1562;
const P_AMMO_TIER = 1563;
const P_POTION_FAMILY = 468;

const WEAR_OPS: ReadonlySet<string> = new Set(['Wield', 'Wear', 'Equip']);

/** Param default values (config group 11); a param absent from an obj takes its default (speed 4). */
export type ParamDefaults = (param: number) => number;

function num(o: CacheObjDef, p: number, defaults: ParamDefaults): number {
  const v = o.params.get(p);
  return typeof v === 'number' ? v : defaults(p);
}

/** What the obj is in the picker, or null when it is not listed (docs/items.md 6.1). */
export function itemKind(o: CacheObjDef): CacheItem['kind'] | null {
  if (o.name === 'null' || o.notedTemplate !== -1 || o.placeholderTemplate !== -1) return null;
  if (o.wearPos1 >= 0 && WEAR_SLOTS.has(o.wearPos1) && o.iops.some((s) => s !== null && WEAR_OPS.has(s))) return 'equip';
  if (o.iops[0] === 'Eat') return 'food';
  if (o.iops[0] === 'Drink') return 'potion';
  return null;
}

/** One record from an obj (no alias collapsing). */
export function itemFromObj(o: CacheObjDef, defaults: ParamDefaults, specCost: ReadonlyMap<number, number>): CacheItem | null {
  const kind = itemKind(o);
  if (!kind) return null;
  const equip = kind === 'equip';
  const n = (p: number): number => (equip ? num(o, p, defaults) : 0);
  const bonuses = [
    ...BONUS_PARAMS.map(n),
    n(P_RANGED_STR) + n(P_RANGED_STR_ARMOUR),
    n(P_MAGIC_DMG) / 10,
    n(P_PRAYER),
  ];
  const weapon = equip && o.wearPos1 === 3;
  const reqs: [number, number][] = [];
  for (const [sp, lp] of REQ_PARAMS) {
    const skill = num(o, sp, defaults);
    const level = num(o, lp, defaults);
    if (skill >= 0 && level > 0) reqs.push([skill, level]);
  }
  const spec = specCost.get(o.id);
  return {
    id: o.id,
    name: o.name,
    kind,
    slot: equip ? o.wearPos1 : -1,
    twoHanded: equip && o.wearPos1 === 3 && o.wearPos2 === 5,
    bonuses,
    speed: weapon ? n(P_SPEED) : 0,
    range: weapon ? Math.max(1, n(P_RANGE)) : 0,
    category: o.category,
    specCost: spec !== undefined && spec > 0 ? spec / 10 : 0,
    reqs,
    weight: o.weight / 1000,
    members: o.members,
    stackable: o.stackable,
    tradeable: o.tradeable,
    ammoFamily: num(o, P_AMMO_FAMILY, defaults),
    ammoTier: num(o, P_AMMO_TIER, defaults),
    potionFamily: num(o, P_POTION_FAMILY, defaults),
    aliases: [],
  };
}

/** Same name, slot, kind and stats = one entry. Kept: has a note link > tradeable > lowest id (docs/items.md 6.1). */
export function buildItemIndex(objs: Iterable<CacheObjDef>, defaults: ParamDefaults, specCost: ReadonlyMap<number, number>): CacheItem[] {
  const groups = new Map<string, { item: CacheItem; noted: boolean; ids: number[] }>();
  for (const o of objs) {
    const item = itemFromObj(o, defaults, specCost);
    if (!item) continue;
    const key = `${item.name}|${item.kind}|${item.slot}|${item.twoHanded}|${item.bonuses.join(',')}|${item.speed}|${item.range}`;
    const noted = o.notedId >= 0;
    const g = groups.get(key);
    if (!g) {
      groups.set(key, { item, noted, ids: [item.id] });
      continue;
    }
    g.ids.push(item.id);
    const better =
      noted !== g.noted ? noted : item.tradeable !== g.item.tradeable ? item.tradeable : item.id < g.item.id;
    if (better) {
      g.item = item;
      g.noted = noted;
    }
  }
  const out: CacheItem[] = [];
  for (const g of groups.values()) out.push({ ...g.item, aliases: g.ids.filter((i) => i !== g.item.id).sort((a, b) => a - b) });
  return out.sort((a, b) => a.id - b.id);
}

/** Decode the three config groups and build the index (no store). */
export async function buildItemIndexFrom(reader: ArchiveReader): Promise<ItemIndex> {
  const [objFiles, paramFiles, enumFiles] = await Promise.all([
    reader.files(Archive.Configs, ConfigGroup.Obj),
    reader.files(Archive.Configs, ConfigGroup.Param),
    reader.files(Archive.Configs, ENUM_GROUP),
  ]);
  if (!objFiles) throw new Error('item index: obj config group missing');
  const paramDefaults = new Map<number, number>();
  const defaults: ParamDefaults = (p) => {
    let v = paramDefaults.get(p);
    if (v === undefined) {
      const data = paramFiles?.get(p);
      v = data ? decodeParam(p, data).defaultInt : 0;
      paramDefaults.set(p, v);
    }
    return v;
  };
  const specData = enumFiles?.get(SPEC_COST_ENUM);
  const specCost = specData ? decodeEnum(SPEC_COST_ENUM, specData).ints : new Map<number, number>();
  const objs = function* (): Generator<CacheObjDef> {
    for (const [id, data] of objFiles) yield decodeObj(id, data);
  };
  return { version: ITEM_INDEX_VERSION, cacheId: reader.cacheId, items: buildItemIndex(objs(), defaults, specCost) };
}

/** Stored index when this cache id and version have one, else build and store it. */
export async function loadItemIndex(reader: ArchiveReader, store: GroupStore): Promise<ItemIndex> {
  const key = itemIndexKey(reader.cacheId);
  const raw = await store.get(key);
  if (raw) {
    try {
      const idx = JSON.parse(new TextDecoder().decode(raw)) as ItemIndex;
      if (idx.version === ITEM_INDEX_VERSION && idx.cacheId === reader.cacheId && Array.isArray(idx.items)) return idx;
    } catch {
      // corrupt entry: rebuild
    }
  }
  await reader.init();
  const idx = await buildItemIndexFrom(reader);
  await store.put(key, new TextEncoder().encode(JSON.stringify(idx)));
  return idx;
}
