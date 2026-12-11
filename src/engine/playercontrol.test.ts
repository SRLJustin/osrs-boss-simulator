// Encounter API for player movement and attack control: exact move and forced walking, refused attacks, per-npc
// attack changes (always hit, max hit, accuracy, extra targets), the launch roll, the after-player hook and worn
// items taken and given back (docs/engine.md 18).

import { describe, expect, it } from 'vitest';
import {
  type Encounter,
  type EncounterContext,
  type IncomingHit,
  type ItemStack,
  type NpcCombat,
  type NpcController,
  type NpcSpawn,
  type NpcState,
  type PlayerAttackInfo,
  type PlayerLaunch,
  type TickReport,
  type Tile,
} from '../shared';
import { JAD_COMBAT, loadout, pk, spawnAt, startEngine } from './enginetest';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const s = (id: number, qty: number): ItemStack => ({ id, qty });
const WHIP = 4151, FIRE_SURGE = 21879;
const SOFT: NpcCombat = { ...JAD_COMBAT, hitpoints: 100000, magic: 1, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } };
/** About 1 in 100 player rolls hit. */
const HARD: NpcCombat = { ...SOFT, defence: 1000, magic: 1000, defenceBonus: { stab: 1000, slash: 1000, crush: 1000, magic: 1000, ranged: 1000 } };
const one = (tile: Tile, combat = SOFT): NpcSpawn => ({ ...spawnAt(tile, 1, combat), boss: false });
const whip = () => loadout({ equipment: { weapon: s(WHIP, 1) } });
const mage = () => loadout({ spellbook: 'standard', equipment: { weapon: s(WHIP, 1) } }, [s(556, 1000), s(554, 1000), s(21880, 100)]);
const cast = (spell: number, index: number) => ({ t: 0, frameId: 0, kind: 'cast' as const, spell, index });

interface Hooks {
  npcs?: NpcSpawn[];
  tickStart?: (c: EncounterContext, npcs: NpcState[]) => void;
  controller?: (n: NpcState) => Partial<NpcController>;
  attack?: (target: NpcState, spell: number | undefined, launch: PlayerLaunch | undefined) => void;
  after?: (c: EncounterContext) => void;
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
        onPlayerAttack: (t, _c, spell, launch) => h.attack?.(t, spell, launch),
        afterPlayer: (c) => h.after?.(c),
        status: () => 'running',
      };
    },
  };
}

const attacks = (r: TickReport) => r.events.filter((e) => e.kind === 'attack' && e.source.kind === 'player');
const npcHits = (r: TickReport) => r.events.filter((e) => e.kind === 'hit' && e.target.kind === 'npc') as { target: { index: number }; damage: number }[];
const chat = (e: ReturnType<typeof startEngine>) => e.snapshot().chat.map((c) => c.text);
const playerView = (e: ReturnType<typeof startEngine>) => e.snapshot().actors.find((a) => a.kind === 'player')!;

describe('forceMovePlayer', () => {
  it('moves the tile at once, draws the slide, plays the seq and refuses move / attack clicks until it ends', () => {
    const e = startEngine(enc({
      npcs: [one(T(3011, 3010))],
      tickStart: (c) => c.now === 2 && c.forceMovePlayer(T(3013, 3010), 0, 60, { seq: 1157 }),
    }), whip());
    e.runTick([pk.attack(0)]);
    expect(e.world.player.interaction?.npcIndex).toBe(0);
    const r = e.runTick([pk.walk(3005, 3010)]);
    expect(e.world.player.tile).toEqual(T(3013, 3010));
    expect(e.world.player.interaction).toBeNull();
    expect(r.refused[0]?.reason).toBe('forced movement');
    expect(playerView(e)).toMatchObject({ moveMode: 'teleport', forceMove: { from: P, startCycle: 60, endCycle: 120 }, actionSeq: { seqId: 1157, startCycle: 60 } });
    // Ends at cycle 120 = the start of tick 4: locked through tick 3.
    expect(e.world.player.lock).toEqual({ until: 3, run: false });
    expect(e.runTick([pk.attack(0)]).refused[0]?.reason).toBe('forced movement');
    expect(e.runTick([pk.walk(3013, 3012)]).refused).toHaveLength(0);
    expect(e.world.player.tile).toEqual(T(3013, 3012));
  });

  it('takes lockUntil from the encounter', () => {
    const e = startEngine(enc({ tickStart: (c) => c.now === 1 && c.forceMovePlayer(T(3012, 3010), 30, 30, { lockUntil: 5 }) }));
    e.runTick([]);
    expect(e.world.player.lock?.until).toBe(5);
    for (let i = 0; i < 4; i++) expect(e.runTick([pk.walk(3000, 3010)]).refused).toHaveLength(1);
    expect(e.runTick([pk.walk(3000, 3010)]).refused).toHaveLength(0);
  });
});

describe('walkPlayer', () => {
  it('walks one tile a tick (two with run), refusing clicks and not attacking', () => {
    const e = startEngine(enc({
      npcs: [one(T(3011, 3010))],
      tickStart: (c) => c.now === 2 && c.walkPlayer(T(3010, 3005), 3),
    }), whip());
    e.runTick([pk.attack(0)]);
    const r = e.runTick([pk.attack(0)]);
    expect(r.refused[0]?.reason).toBe('forced movement');
    expect(attacks(r)).toHaveLength(0);
    expect(e.world.player.tile).toEqual(T(3010, 3009));
    e.runTick([]);
    expect(e.world.player.tile).toEqual(T(3010, 3008));
    // Free again on tick 4: the route goes on as a normal walk.
    expect(e.runTick([]).refused).toHaveLength(0);
    expect(e.world.player.tile).toEqual(T(3010, 3007));

    const ran = startEngine(enc({ tickStart: (c) => c.now === 1 && c.walkPlayer(T(3010, 3005), 2, true) }));
    ran.runTick([]);
    expect(ran.world.player.tile).toEqual(T(3010, 3008));
  });
});

describe('refuseAttack', () => {
  it('says its line, ends the attack before any step and sees the attack style', () => {
    const seen: PlayerAttackInfo[] = [];
    const e = startEngine(enc({
      npcs: [one(T(3014, 3010))],
      controller: () => ({ refuseAttack: (_n, a) => (seen.push(a), a.style === 'melee' ? 'It is out of reach.' : null) }),
    }), mage());
    const r = e.runTick([pk.attack(0)]);
    expect(attacks(r)).toHaveLength(0);
    expect(chat(e)).toContain('It is out of reach.');
    expect(e.world.player.interaction).toBeNull();
    expect(e.world.player.tile).toEqual(P);
    expect(seen[0]).toEqual({ style: 'melee', meleeType: 'slash', weapon: WHIP, category: 'whip', special: false });
    expect(attacks(e.runTick([cast(FIRE_SURGE, 0)]))).toHaveLength(1);
    expect(seen[1]).toMatchObject({ style: 'magic', spell: FIRE_SURGE });
  });

  it("'' refuses with no chat line", () => {
    const e = startEngine(enc({ npcs: [one(T(3011, 3010))], controller: () => ({ refuseAttack: () => '' }) }), whip());
    expect(attacks(e.runTick([pk.attack(0)]))).toHaveLength(0);
    expect(chat(e)).toEqual([]);
  });
});

describe('modifyPlayerAttack', () => {
  const swings = (controller: Hooks['controller'], combat = HARD, l = whip(), ticks = 80) => {
    const seen: IncomingHit[] = [];
    const launches: PlayerLaunch[] = [];
    const e = startEngine(enc({
      npcs: [one(T(3011, 3010), combat)],
      controller: (n) => ({ ...controller?.(n), modifyIncoming: (_n, h) => (seen.push(h), h.damage) }),
      attack: (_t, _s, l) => l && launches.push(l),
    }), l);
    e.runTick([pk.attack(0)]);
    for (let i = 0; i < ticks; i++) e.runTick([]);
    return { seen, launches };
  };

  it('alwaysHit lands every swing on a target the player almost never hits', () => {
    const plain = swings(undefined);
    expect(plain.seen.filter((h) => h.accuracy === 'hit').length).toBeLessThan(4);
    expect(plain.seen.filter((h) => h.accuracy === 'miss').every((h) => h.damage === 0)).toBe(true);
    const sure = swings(() => ({ modifyPlayerAttack: () => ({ alwaysHit: true }) }));
    expect(sure.seen.length).toBeGreaterThan(15);
    expect(sure.seen.every((h) => h.accuracy === 'hit' && h.damage > 0)).toBe(true);
  });

  it('maxHit deals the max on a hit; accuracy 0 never hits', () => {
    const max = swings(() => ({ modifyPlayerAttack: () => ({ alwaysHit: true, maxHit: true }) }));
    expect(max.seen.every((h) => h.damage === h.maxHit)).toBe(true);
    const none = swings(() => ({ modifyPlayerAttack: () => ({ accuracy: 0 }) }), SOFT);
    expect(none.seen.length).toBeGreaterThan(15);
    expect(none.seen.every((h) => h.accuracy === 'miss' && h.damage === 0)).toBe(true);
  });

  it('sees the attack; a spell gets the same changes', () => {
    const seen: PlayerAttackInfo[] = [];
    const r = swings(() => ({ modifyPlayerAttack: (_n, a) => (seen.push(a), { alwaysHit: true, maxHit: true }) }), HARD, mage(), 0);
    expect(seen[0]).toEqual({ style: 'melee', meleeType: 'slash', weapon: WHIP, category: 'whip', special: false });
    expect(r.launches[0]).toMatchObject({ style: 'melee', accuracy: 'hit', applyTick: 2 });
    const launches: PlayerLaunch[] = [];
    const e = startEngine(enc({
      npcs: [one(T(3014, 3010), HARD)],
      controller: () => ({ modifyPlayerAttack: () => ({ alwaysHit: true, maxHit: true }) }),
      attack: (_t, _s, l) => l && launches.push(l),
    }), mage());
    e.runTick([cast(FIRE_SURGE, 0)]);
    expect(launches[0]).toMatchObject({ style: 'magic', accuracy: 'hit', maxHit: 24, damage: 24 });
  });

  it('alsoHit: one swing or cast also hits the listed npcs on the same tick', () => {
    for (const [l, pkt] of [[whip(), pk.attack(0)], [mage(), cast(FIRE_SURGE, 0)]] as const) {
      const e = startEngine(enc({
        npcs: [one(T(3011, 3010)), one(T(3020, 3020))],
        controller: (n) => ({ modifyPlayerAttack: (_n, _a, c) => (n.index === 0 ? { alsoHit: [c.world.npcs[1]!] } : { alwaysHit: true }) }),
      }), l);
      const reports = [e.runTick([pkt]), e.runTick([]), e.runTick([])];
      const hits = reports.flatMap(npcHits);
      expect(hits.map((h) => h.target.index).sort()).toEqual([0, 1]);
      expect(reports.filter((r) => npcHits(r).length > 0)).toHaveLength(1);
      expect(hits.find((h) => h.target.index === 1)!.damage).toBeGreaterThan(0);
    }
  });
});

describe('onPlayerAttack launch', () => {
  it('carries the damage rolled at the attack, which lands later', () => {
    const launches: PlayerLaunch[] = [];
    const e = startEngine(enc({ npcs: [one(T(3011, 3010))], attack: (_t, _s, l) => l && launches.push(l) }), whip());
    e.runTick([pk.attack(0)]);
    const landed = npcHits(e.runTick([]))[0]!;
    expect(launches[0]).toMatchObject({ style: 'melee', damage: landed.damage, applyTick: 2 });
    expect(launches[0]!.maxHit).toBeGreaterThan(0);
  });
});

describe('afterPlayer', () => {
  it('runs after the player moved, on the tile the player ended the tick on', () => {
    const tiles: Tile[] = [];
    const e = startEngine(enc({ after: (c) => tiles.push(c.world.player.tile) }));
    e.runTick([pk.walk(3010, 3014)]);
    e.runTick([]);
    expect(tiles).toEqual([T(3010, 3012), T(3010, 3014)]);
  });
});

describe('takeWorn / giveWorn', () => {
  it("takes the weapon away (unarmed attacks), gives it back; 'inventory' needs a free slot", () => {
    let lastCtx: EncounterContext | null = null;
    const e2 = startEngine(enc({ npcs: [one(T(3011, 3010))], tickStart: (c) => (lastCtx = c) }), whip());
    e2.runTick([]);
    const taken = lastCtx!.takeWorn('weapon', 'away');
    expect(taken).toEqual(s(WHIP, 1));
    expect(e2.world.player.equipment.weapon).toBeUndefined();
    expect(lastCtx!.takeWorn('weapon', 'away')).toBeNull();
    expect(attacks(e2.runTick([pk.attack(0)]))[0]).toMatchObject({ style: 'melee' });
    expect(e2.snapshot().hud.weaponName).toBe('Unarmed');
    expect(lastCtx!.giveWorn(taken!, 'weapon')).toBe('worn');
    expect(e2.world.player.equipment.weapon).toEqual(s(WHIP, 1));
    // Slot taken: into the inventory.
    expect(lastCtx!.giveWorn(s(WHIP, 1), 'weapon')).toBe('inventory');
    expect(e2.world.player.inventory[0]).toEqual(s(WHIP, 1));
    expect(lastCtx!.takeWorn('weapon', 'inventory')).toEqual(s(WHIP, 1));
    expect(e2.world.player.inventory[1]).toEqual(s(WHIP, 1));

    const full = startEngine(enc({ tickStart: (c) => (lastCtx = c) }), loadout({ equipment: { weapon: s(WHIP, 1) } }, new Array(28).fill(s(385, 1))));
    full.runTick([]);
    expect(lastCtx!.takeWorn('weapon', 'inventory')).toBeNull();
    expect(full.world.player.equipment.weapon).toEqual(s(WHIP, 1));
    expect(lastCtx!.giveWorn(s(WHIP, 1), 'weapon')).toBeNull();
  });
});
