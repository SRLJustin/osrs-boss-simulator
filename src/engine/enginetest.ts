// Test fixtures for the engine (not shipped): a scripted encounter and a loadout.

import {
  INVENTORY_SIZE,
  type ActorRef,
  type Encounter,
  type EncounterContext,
  type InputPacket,
  type ItemStack,
  type Loadout,
  type NpcCombat,
  type NpcSpawn,
  type NpcState,
  type Prayer,
  type Tile,
} from '../shared';
import { createCollisionMap } from './collision';
import { createEngine } from './engine';
import { createItemTables } from './items/table';
import { NO_ASSETS } from './state';

export const JAD_COMBAT: NpcCombat = {
  hitpoints: 250,
  attack: 640,
  strength: 960,
  defence: 480,
  ranged: 960,
  magic: 480,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  attackBonus: 0,
  attackSpeed: 8,
};

export function spawnAt(tile: Tile, size = 5, combat: NpcCombat = JAD_COMBAT): NpcSpawn {
  return { npcId: 3127, name: 'TzTok-Jad', combatLevel: 702, tile, size, standSeq: 2650, walkSeq: 2651, orientation: 0, combat, boss: true };
}

export function loadout(over: Partial<Loadout> = {}, inv: (ItemStack | null)[] = []): Loadout {
  const inventory = new Array<ItemStack | null>(INVENTORY_SIZE).fill(null);
  inv.forEach((s, i) => (inventory[i] = s));
  return {
    name: 'test',
    equipment: {},
    inventory,
    stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 },
    unlocks: { deadeyeMysticVigour: false },
    ...over,
  };
}

export type Script = (npc: NpcState, ctx: EncounterContext) => void;

/** One npc (optional) driven by a per-tick script; the player starts on `start`. */
export function scripted(opts: {
  start: Tile;
  npc?: NpcSpawn;
  script?: Script;
  onHit?: (npc: NpcState, dmg: number, before: number, source: ActorRef) => void;
  onCreate?: (ctx: EncounterContext) => void;
}): Encounter {
  return {
    info: { id: 'test', name: 'test', subtitle: '', wikiUrl: '', tags: [], lobbyNpcId: 0, options: [], presets: [], practice: [] },
    regions: () => [],
    assets: () => ({}) as never,
    create(ctx) {
      ctx.placePlayer(opts.start);
      if (opts.npc) ctx.spawnNpc(opts.npc);
      opts.onCreate?.(ctx);
      return {
        controller: () => ({
          tick: (npc, c) => opts.script?.(npc, c),
          onHit: (npc, dmg, before, _ctx, source) => opts.onHit?.(npc, dmg, before, source),
        }),
        status: () => 'running',
      };
    },
  };
}

export function startEngine(enc: Encounter, l: Loadout = loadout(), seed = 1) {
  const engine = createEngine();
  engine.start({ encounter: enc, options: {}, loadout: l, collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables(), assets: NO_ASSETS, seed });
  return engine;
}

let t = 0;
const base = { t: 0, frameId: 0 };
export const pk = {
  walk: (x: number, y: number, ctrl = false): InputPacket => ({ ...base, t: t++, kind: 'walk', x, y, ctrl }),
  attack: (index: number): InputPacket => ({ ...base, t: t++, kind: 'opnpc', index, op: 2 }),
  pray: (prayer: Prayer): InputPacket => ({ ...base, t: t++, kind: 'prayer', prayer }),
  quick: (): InputPacket => ({ ...base, t: t++, kind: 'quickprayer' }),
  inv: (slot: number, obj: number, op = 0): InputPacket => ({ ...base, t: t++, kind: 'inv', slot, obj, op }),
  run: (): InputPacket => ({ ...base, t: t++, kind: 'run' }),
  style: (styleIndex: number): InputPacket => ({ ...base, t: t++, kind: 'combat', styleIndex }),
};
