// Encounter API for npcs and the world: npc poison / venom, flat armour, Defence and max hitpoints, splat-less
// damage, the extra HitSpec rules (defence style, prayed accuracy, wrong prayer, hidden misses, splat delay),
// looping spotanims, clickable locs, npc ops and items used on npcs, and inventory changes (docs/engine.md 19).

import { describe, expect, it } from 'vitest';
import {
  type Assets,
  type Encounter,
  type EncounterContext,
  type HitRoll,
  type HitSpec,
  type InputPacket,
  type ItemStack,
  type Loadout,
  type NpcCombat,
  type NpcController,
  type NpcSpawn,
  type NpcState,
  type ObjDef,
  type Tile,
} from '../shared';
import { createCollisionMap } from './collision';
import { createEngine } from './engine';
import { JAD_COMBAT, loadout, pk, spawnAt } from './enginetest';
import { createItemTables } from './items/table';
import { NO_ASSETS } from './state';
import { locDef } from './testutil';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const s = (id: number, qty: number): ItemStack => ({ id, qty });
const WHIP = 4151;
const SOFT: NpcCombat = { ...JAD_COMBAT, hitpoints: 100000, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } };
/** An npc with no NPC_STATS row (no immunities). */
const plain = (tile: Tile, combat = SOFT, npcId = 9999): NpcSpawn => ({ ...spawnAt(tile, 1, combat), npcId, boss: false });
const base = { t: 0, frameId: 0 };

interface Hooks {
  npcs?: NpcSpawn[];
  tickStart?: (c: EncounterContext, npcs: NpcState[]) => void;
  controller?: (n: NpcState) => Partial<NpcController>;
  locOp?: (loc: { id: number; tile: Tile }, op: number, c: EncounterContext) => void;
  playerHit?: (dmg: number) => void;
}

function enc(h: Hooks): Encounter {
  return {
    info: { id: 'test', name: 'test', subtitle: '', wikiUrl: '', tags: [], lobbyNpcId: 0, options: [], presets: [], practice: [] },
    regions: () => [],
    assets: () => ({}) as never,
    create(ctx) {
      ctx.placePlayer(P);
      const npcs = (h.npcs ?? []).map((n) => ctx.spawnNpc(n));
      return {
        onTickStart: (c) => h.tickStart?.(c, npcs),
        controller: (n) => ({ tick: () => undefined, ...h.controller?.(n) }),
        onLocOp: (l, op, c) => h.locOp?.(l, op, c),
        onPlayerHit: (d) => h.playerHit?.(d),
        status: () => 'running',
      };
    },
  };
}

function start(e: Encounter, l: Loadout = loadout(), assets: Assets = NO_ASSETS) {
  const engine = createEngine();
  engine.start({ encounter: e, options: {}, loadout: l, collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables(), assets, seed: 1 });
  return engine;
}

const run = (e: ReturnType<typeof start>, n: number, packets: InputPacket[] = []) => {
  for (let i = 0; i < n; i++) e.runTick(i === 0 ? packets : []);
};
const npcSplats = (e: ReturnType<typeof start>) => e.snapshot().hitsplats.filter((h) => h.target.startsWith('n')).map((h) => [h.kind, h.value]);
const mySplats = (e: ReturnType<typeof start>) => e.snapshot().hitsplats.filter((h) => h.target === 'p0');

describe('poisonNpc / venomNpc', () => {
  it('poisons at 5 x damage: a proc 30 ticks on, readable as poisonSeverity', () => {
    const e = start(enc({ npcs: [plain(T(3020, 3020))], tickStart: (c, [n]) => c.now === 1 && c.poisonNpc(n!, 6) }));
    run(e, 1);
    expect(e.world.npcs[0]!.poisonSeverity).toBe(30);
    run(e, 29);
    expect(npcSplats(e)).toEqual([]);
    run(e, 1); // tick 31
    expect(npcSplats(e)).toEqual([['poison', 6]]);
    expect(e.world.npcs[0]!.poisonSeverity).toBe(29);
  });

  it('venom: 6, 8, 10 every 30 ticks with the venom splat; a later poison does not downgrade it', () => {
    const got: number[] = [];
    const e = start(enc({
      npcs: [plain(T(3020, 3020))],
      tickStart: (c, [n]) => {
        if (c.now === 1) c.venomNpc(n!);
        if (c.now === 2) c.poisonNpc(n!, 10);
      },
    }));
    for (let t = 1; t <= 91; t++) {
      e.runTick([]);
      for (const [k, v] of npcSplats(e)) if (k === 'venom') got.push(v as number);
    }
    expect(got).toEqual([6, 8, 10]);
    expect(e.world.npcs[0]!.venomDamage).toBe(12);
    expect(e.world.npcs[0]!.poisonSeverity).toBe(0);
  });

  it('a venom-immune npc that poison hurts is poisoned at severity 26; a poison-immune one gets nothing', () => {
    // 494 Kraken: venom converts to poison; 7530 Vespula: immune to both.
    const e = start(enc({
      npcs: [plain(T(3020, 3020), SOFT, 494), plain(T(3030, 3030), SOFT, 7530)],
      tickStart: (c, ns) => c.now === 1 && ns.forEach((n) => c.venomNpc(n)),
    }));
    run(e, 1);
    expect(e.world.npcs.map((n) => [n.poisonSeverity, n.venomDamage])).toEqual([[26, undefined], [0, undefined]]);
    run(e, 30);
    expect(npcSplats(e)).toEqual([['poison', 6]]);
  });
});

describe('npc Defence, max hitpoints and splat-less damage', () => {
  it('setNpcDefence sets the level; setNpcMaxHp keeps hp up to the new max; damageNpc splat false draws none', () => {
    const e = start(enc({
      npcs: [plain(T(3020, 3020), { ...SOFT, hitpoints: 500 })],
      tickStart: (c, [n]) => {
        if (c.now === 1) {
          c.setNpcDefence(n!, 12);
          c.setNpcMaxHp(n!, 300);
        }
        if (c.now === 2) c.damageNpc(n!, 50, { kind: 'player', pid: 0 }, { splat: false });
      },
    }));
    run(e, 1);
    expect(e.world.npcs[0]).toMatchObject({ defence: 12, maxHp: 300, hp: 300 });
    run(e, 1);
    expect(e.world.npcs[0]!.hp).toBe(250);
    expect(npcSplats(e)).toEqual([]);
  });
});

describe('flat armour', () => {
  /** Whip hits that always land for the max: the armour comes off each splat. */
  function hits(flatArmour: number | undefined): number[] {
    const combat = flatArmour === undefined ? SOFT : { ...SOFT, flatArmour };
    const e = start(enc({
      npcs: [plain(T(3011, 3010), combat)],
      controller: () => ({ modifyPlayerAttack: () => ({ alwaysHit: true, maxHit: true }) }),
    }), loadout({ equipment: { weapon: s(WHIP, 1) } }));
    const out: number[] = [];
    e.runTick([pk.attack(0)]);
    for (let i = 0; i < 12; i++) {
      e.runTick([]);
      for (const [, v] of npcSplats(e)) out.push(v as number);
    }
    return out;
  }

  it('takes the flat armour off successful melee hits; negative armour adds', () => {
    const plainHits = hits(undefined);
    expect(plainHits.length).toBeGreaterThan(1);
    expect(hits(3)).toEqual(plainHits.map((d) => d - 3));
    expect(hits(-4)).toEqual(plainHits.map((d) => d + 4));
  });
});

describe('HitSpec: defenceStyle, prayedAccuracy, wrongPrayer, hideMiss, splatDelay', () => {
  const hit = (over: Partial<HitSpec>, now: number): HitSpec => ({
    source: { kind: 'npc', index: 0 }, target: { kind: 'player', pid: 0 }, style: 'melee', maxHit: 10, minHit: 10,
    prayerTick: now, applyTick: now, accuracy: 'always', blockedByPrayer: true, capped: false, label: 'test', ...over,
  });

  it('defenceStyle rolls the player magic defence against a ranged attack roll', () => {
    const expected = (over: Partial<HitSpec>): number => {
      const e = start(enc({ npcs: [plain(T(3020, 3020))], tickStart: (c) => c.now === 1 && c.queueHit(hit({ style: 'ranged', accuracy: 'roll', minHit: 0, ...over }, c.now)) }),
        loadout({ stats: { attack: 1, strength: 1, defence: 1, ranged: 1, magic: 99, prayer: 99, hitpoints: 99, agility: 99 } }));
      const r = e.runTick([]);
      return (r.events.find((x) => x.kind === 'attack') as { expected: number }).expected;
    };
    // Magic defence is 70% Magic level: with Magic 99 and Defence 1 it blocks far more than ranged defence.
    expect(expected({ defenceStyle: 'magic' })).toBeLessThan(expected({}));
  });

  it('prayedAccuracy scales the attack roll under the matching prayer; hideMiss drops the miss splat only', () => {
    const rolls: HitRoll[] = [];
    let landed = 0;
    const e = start(enc({
      npcs: [plain(T(3020, 3020))],
      tickStart: (c) => c.now >= 2 && c.now <= 6 && c.queueHit(hit({ style: 'magic', accuracy: 'roll', prayed: { minHit: 0, maxHit: 5 }, prayedAccuracy: 0, hideMiss: true, onRoll: (r) => rolls.push(r) }, c.now)),
      playerHit: () => landed++,
    }));
    e.runTick([pk.pray('protect_from_magic')]);
    for (let i = 0; i < 5; i++) {
      e.runTick([]);
      expect(mySplats(e)).toEqual([]);
    }
    expect(rolls.map((r) => r.accuracy)).toEqual(['miss', 'miss', 'miss', 'miss', 'miss']);
    expect(landed).toBe(5);
  });

  it('wrongPrayer multiplies the damage only while another protection prayer is on', () => {
    const dmg: number[] = [];
    const e = start(enc({
      npcs: [plain(T(3020, 3020))],
      tickStart: (c) => (c.now === 1 || c.now === 3) && c.queueHit(hit({ wrongPrayer: 1.2 }, c.now)),
      playerHit: (d) => dmg.push(d),
    }));
    e.runTick([]);
    e.runTick([pk.pray('protect_from_magic')]);
    e.runTick([]);
    expect(dmg).toEqual([10, 12]);
  });

  it('splatDelay starts the hitsplat that many cycles into the landing tick', () => {
    const e = start(enc({ npcs: [plain(T(3020, 3020))], tickStart: (c) => c.now === 1 && c.queueHit(hit({ splatDelay: 20 }, c.now)) }));
    e.runTick([]);
    expect(mySplats(e).map((h) => h.startCycle - e.snapshot().cycleBase)).toEqual([20]);
  });
});

describe('looping spotanims', () => {
  it('a loop stays in the snapshot until its end cycle and stopSpotAnim ends it', () => {
    const e = start(enc({
      npcs: [plain(T(3020, 3020))],
      tickStart: (c, [n]) => {
        if (c.now === 1) {
          c.spotAnim({ kind: 'npc', index: n!.index }, 1234, 0, 0, 900);
          c.mapAnim(T(3021, 3021), 1235, 0, 0, 900);
        }
        if (c.now === 20) c.stopSpotAnim({ kind: 'npc', index: n!.index }, 1234);
      },
    }));
    run(e, 15);
    const npc = () => e.snapshot().actors.find((a) => a.key === 'n0')!;
    expect(npc().spotAnims).toEqual([{ spotAnimId: 1234, height: 0, startCycle: 30, endCycle: 930 }]);
    expect(e.snapshot().mapAnims.map((m) => m.endCycle)).toEqual([930]);
    run(e, 5); // tick 20
    expect(npc().spotAnims).toEqual([]);
    expect(e.snapshot().mapAnims.length).toBe(1);
  });
});

describe('clickable locs, npc ops and items used on npcs', () => {
  const assets: Assets = {
    ...NO_ASSETS,
    loc: (id) => (id === 777 ? locDef(777, { sizeX: 3, sizeY: 1, ops: ['Take-axe', null, null, null, null] }) : undefined),
    npc: (id) => (id === 9999 ? ({ ops: [null, 'Attack', 'Mine', null, null] } as never) : undefined),
    obj: (id) => (id === 555 ? ({ stackable: true } as ObjDef) : undefined),
  };

  it('a loc op walks the player beside the footprint, then onLocOp runs once', () => {
    const ops: [number, Tile, number][] = [];
    const e = start(enc({
      tickStart: (c) => c.now === 1 && c.setLocClickable({ id: 777, tile: T(3015, 3010), rotation: 1 }, true),
      locOp: (l, op, c) => ops.push([l.id, l.tile, c.now]),
    }), loadout(), assets);
    e.runTick([]);
    // Rotation 1 turns the 3x1 into 1x3.
    expect(e.snapshot().opLocs).toEqual([{ id: 777, tile: T(3015, 3010), sizeX: 1, sizeY: 3 }]);
    e.runTick([{ ...base, kind: 'oploc', id: 777, x: 3015, y: 3010, op: 1 }]);
    run(e, 3);
    expect(e.world.player.tile).toEqual(T(3014, 3010));
    expect(ops).toEqual([[777, T(3015, 3010), 3]]);
  });

  it('an npc op other than Attack walks into reach and calls onOp; Attack still attacks', () => {
    const seen: number[] = [];
    const e = start(enc({ npcs: [plain(T(3016, 3010))], controller: () => ({ onOp: (_n, op) => seen.push(op) }) }), loadout({ equipment: { weapon: s(WHIP, 1) } }), assets);
    e.runTick([{ ...base, kind: 'opnpc', index: 0, op: 3 }]);
    run(e, 4);
    expect(seen).toEqual([3]);
    expect(e.world.player.interaction).toBeNull();
    e.runTick([pk.attack(0)]);
    expect(e.world.player.interaction?.npcIndex).toBe(0);
  });

  it('an item used on an npc reaches onItemUse; without one the game line', () => {
    const used: [number, number][] = [];
    const inv = [s(6664, 1)];
    const withHook = start(enc({ npcs: [plain(T(3012, 3010))], controller: () => ({ onItemUse: (_n, it) => used.push([it.slot, it.id]) }) }), loadout({}, inv), assets);
    withHook.runTick([{ ...base, kind: 'useonnpc', slot: 0, obj: 6664, index: 0 }]);
    run(withHook, 2);
    expect(used).toEqual([[0, 6664]]);
    const without = start(enc({ npcs: [plain(T(3011, 3010))] }), loadout({}, inv), assets);
    without.runTick([{ ...base, kind: 'useonnpc', slot: 0, obj: 6664, index: 0 }]);
    expect(without.snapshot().chat.map((c) => c.text)).toContain('Nothing interesting happens.');
  });

  it('giveItem stacks stackables and refuses without room; takeItem returns what it took', () => {
    let got: unknown[] = [];
    const full = new Array<ItemStack>(27).fill(s(1, 1));
    const e = start(enc({
      tickStart: (c) => {
        if (c.now !== 1) return;
        got = [c.giveItem(555, 3), c.giveItem(555, 2), c.takeItem(555, 10), c.giveItem(6664, 2), c.giveItem(6664, 1), c.takeItem(1, 2)];
      },
    }), loadout({}, full), assets);
    e.runTick([]);
    expect(got).toEqual([true, true, 5, false, true, 2]);
    expect(e.world.player.inventory.filter((x) => x?.id === 6664).length).toBe(1);
    expect(e.world.player.inventory.filter((x) => x?.id === 555).length).toBe(0);
  });
});
