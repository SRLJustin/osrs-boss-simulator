// The Sol encounter's numbers (docs/bosses/sol.md), run on the real engine over the wave-12 arena mask.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, HitSpec, InputPacket, NpcController, NpcState, OverlayItem, Tile, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import type { EncounterInstance as SolInstance } from '../../shared';
type SolHitSpec = HitSpec;
type SolHooks = EncounterContext;
import {
  AOE_MAX, ARENA, CRYSTAL_ID, CRYSTAL_SPAWNS, DESPAWN_AFTER_DEATH, EAGER_MESSAGE, LASER_FIRE, PHASE_HP, PHASE_LINES, PLAYER_START,
  SEATED_ID, SEQ, SOL_ID, SOL_LAND, SOUND, SPOT, TOTEM_ID, arenaTiles, inArena, shieldRing,
} from './data';
import { centreOf, cheb, directionOf, keyOf, patternTiles } from './patterns';
import { TILE_OPTIONS, type SolFightState } from './fight';
import { COLOUR } from './overlay';
import { solEncounter } from '.';

/** Wave-12 floor: the 192 tiles walkable, everything around blocked. */
function arena() {
  const x0 = ARENA.x0 - 2;
  const y1 = ARENA.y1 + 2;
  const rows: string[] = [];
  for (let y = y1; y >= ARENA.y0 - 2; y--) {
    let r = '';
    for (let x = x0; x <= ARENA.x1 + 2; x++) r += inArena(x, y) ? '.' : '#';
    rows.push(r);
  }
  return collisionFromMask(rows, x0, ARENA.y0 - 2);
}

type Inst = SolInstance & { state: SolFightState };

const GEAR = { body: { id: 11832, qty: 1 }, cape: { id: 6570, qty: 1 }, hands: { id: 7462, qty: 1 }, legs: { id: 11834, qty: 1 }, feet: { id: 11840, qty: 1 } };

function start(options: Record<string, boolean | string> = {}, extra: Partial<SolHooks> = {}, seed = 1, l = loadout()) {
  let ctx!: EncounterContext;
  let inst!: Inst;
  const queued: { tick: number; spec: SolHitSpec }[] = [];
  const enc: Encounter = {
    ...solEncounter,
    create: (c) => {
      ctx = new Proxy(c, {
        get(target, prop, recv) {
          if (prop === 'queueHit') return (hit: HitSpec) => (queued.push({ tick: target.now, spec: hit }), target.queueHit(hit));
          if (prop in extra) return extra[prop as keyof SolHooks];
          return Reflect.get(target, prop, recv);
        },
      });
      inst = solEncounter.create(ctx) as Inst;
      // The engine hands its own context to the instance; route it through the proxy so the hooks are seen.
      const wrap = (ctl: NpcController | undefined): NpcController | undefined =>
        ctl && { tick: (n) => ctl.tick(n, ctx), onHit: (n, d, b, _c, src) => ctl.onHit?.(n, d, b, ctx, src), onDeath: (n) => ctl.onDeath?.(n, ctx) };
      return { ...inst, onTickStart: () => inst.onTickStart!(ctx), controller: (n: NpcState) => wrap(inst.controller(n)), status: () => inst.status(ctx) };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { intro: false, ...options }, loadout: l, collision: arena(), items: createItemTables(), assets: NO_ASSETS, seed });
  const sol = (): NpcState | undefined => engine.world.npcs.find((n) => n.spawn.npcId === SOL_ID);
  const view = (key: string) => engine.snapshot().actors.find((a) => a.key === key);
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, sol, view, queued, heal };
}

let pt = 0;
const pray = (): InputPacket => ({ t: pt++, frameId: 0, kind: 'prayer', prayer: 'protect_from_melee' });
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });
const unequip = (slot: 'body' | 'cape' | 'hands' | 'legs' | 'feet'): InputPacket => ({ t: pt++, frameId: 0, kind: 'unequip', slot });

function runTo(e: ReturnType<typeof createEngine>, to: number, packets: Record<number, InputPacket[]> = {}, each?: () => void): TickReport[] {
  const out: TickReport[] = [];
  while (e.world.tick < to) {
    out.push(e.runTick(packets[e.world.tick + 1] ?? []));
    each?.();
  }
  return out;
}
const hitsOnPlayer = (rs: TickReport[]) =>
  rs.flatMap((r) => r.events).filter((ev): ev is Extract<CombatEvent, { kind: 'hit' }> => ev.kind === 'hit' && ev.target.kind === 'player');
const msgs = (e: ReturnType<typeof createEngine>) => e.snapshot().chat.map((c) => c.text);
const setHp = (n: NpcState, hp: number) => ((n as { hp: number }).hp = hp);

/** South of Sol's landing footprint (1823..1827 x 3108..3112), side-touching. */
const SOUTH: Tile = { x: 1825, y: 3107, plane: 0 };
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });
/** Every tile toggle on, as the setup defaults. */
const TILES = Object.fromEntries(Object.values(TILE_OPTIONS).map((id) => [id, true]));
const keys = (ts: Tile[]) => new Set(ts.map(keyOf));
const markers = (items: readonly OverlayItem[], colour: string) =>
  items.filter((o): o is Extract<OverlayItem, { kind: 'marker' }> => o.kind === 'marker' && o.color === colour);

describe('arena (sol.md 2)', () => {
  it('has 192 walkable tiles and a 48-loc shield ring', () => {
    expect(arenaTiles()).toHaveLength(192);
    expect(inArena(1818, 3100)).toBe(false);
    expect(inArena(1819, 3100)).toBe(true);
    expect(shieldRing()).toHaveLength(48);
  });
});

describe('spawn and the throne jump (sol.md 3)', () => {
  it('jump at J, seated removed at J+4, Sol lands at J+6 with seq 10877, spot 2666 (delay 15), synth 3825; say at land+3', () => {
    const s = start({ intro: true });
    expect(s.engine.world.player.tile).toEqual(PLAYER_START);
    expect(s.engine.world.npcs.find((n) => n.spawn.npcId === SEATED_ID)).toBeDefined();
    runTo(s.engine, 3);
    expect(s.engine.world.npcs.find((n) => n.spawn.npcId === SEATED_ID)).toBeDefined();
    runTo(s.engine, 4);
    expect(s.engine.world.npcs.find((n) => n.spawn.npcId === SEATED_ID)).toBeUndefined();
    runTo(s.engine, 5);
    expect(s.sol()).toBeUndefined();
    runTo(s.engine, 6);
    const sol = s.sol()!;
    expect(sol.tile).toEqual(SOL_LAND);
    expect(sol.hp).toBe(1500);
    const v = s.view(sol.key)!;
    expect(v.actionSeq).toEqual({ seqId: SEQ.land, startCycle: 180 });
    expect(v.spotAnims.find((x) => x.spotAnimId === SPOT.land)!.startCycle).toBe(195);
    expect(s.engine.snapshot().sounds.some((x) => x.soundId === SOUND.land)).toBe(true);
    runTo(s.engine, 9);
    expect(msgs(s.engine)).toContain(PHASE_LINES[0]);
  });

  it('opens with Spear 1 at say+2 when the player is adjacent', () => {
    const s = start();
    s.ctx().placePlayer(SOUTH);
    runTo(s.engine, 4);
    expect(s.view(s.sol()!.key)!.actionSeq?.seqId).not.toBe(SEQ.spear);
    runTo(s.engine, 5);
    expect(s.view(s.sol()!.key)!.actionSeq).toEqual({ seqId: SEQ.spear, startCycle: 150 });
    expect(s.s().log[0]).toEqual({ tick: 5, action: 'spear', variant: 1 });
  });

  it('chases a player who is not adjacent, no earlier than land+6, and attacks once adjacent', () => {
    const s = start();
    runTo(s.engine, 5);
    expect(s.sol()!.tile).toEqual(SOL_LAND);
    expect(s.s().log).toHaveLength(0);
    runTo(s.engine, 6);
    expect(s.sol()!.tile).not.toEqual(SOL_LAND);
    runTo(s.engine, 12);
    expect(s.s().log.length).toBeGreaterThan(0);
  });
});

describe('spear and shield tiles (sol.md 4.2)', () => {
  const sw = t(1823, 3104); // centre (1825,3106)
  it('directions: straight when level on one axis, diagonal beyond both, under inside', () => {
    expect(directionOf(sw, t(1825, 3109))).toBe('N');
    expect(directionOf(sw, t(1822, 3106))).toBe('W');
    expect(directionOf(sw, t(1828, 3109))).toBe('NE');
    expect(directionOf(sw, t(1822, 3103))).toBe('SW');
    expect(directionOf(sw, t(1825, 3106))).toBe('under');
  });

  it('spear 1 straight: footprint, front row and columns centre+-1 to the edge', () => {
    const k = keys(patternTiles('spear', 1, sw, 'N'));
    for (let x = 1823; x <= 1827; x++) expect(k.has(`${x},3109`)).toBe(true);
    for (let y = 3110; y <= 3113; y++) {
      expect(k.has(`1824,${y}`) && k.has(`1826,${y}`)).toBe(true);
      expect(k.has(`1825,${y}`) || k.has(`1823,${y}`) || k.has(`1827,${y}`)).toBe(false);
    }
    expect(k.size).toBe(25 + 5 + 8);
  });

  it('spear 2 straight: columns centre-2, centre, centre+2', () => {
    const k = keys(patternTiles('spear', 2, sw, 'S'));
    for (let y = 3100; y <= 3102; y++) {
      expect([1823, 1825, 1827].every((x) => k.has(`${x},${y}`))).toBe(true);
      expect(k.has(`1824,${y}`) || k.has(`1826,${y}`)).toBe(false);
    }
    expect(k.has('1824,3103')).toBe(true); // front row
  });

  it('spear diagonals: 1 = beside the corner diagonal, 2 = the corner diagonal plus two', () => {
    const c = centreOf(sw);
    const k1 = keys(patternTiles('spear', 1, sw, 'NE'));
    for (const [dx, dy] of [[3, 2], [4, 3], [5, 4], [2, 3], [3, 4], [4, 5]] as [number, number][]) expect(k1.has(`${c.x + dx},${c.y + dy}`)).toBe(true);
    expect(k1.has(`${c.x + 3},${c.y + 3}`)).toBe(false);
    const k2 = keys(patternTiles('spear', 2, sw, 'SW'));
    for (const [dx, dy] of [[3, 3], [4, 4], [3, 0], [0, 3]] as [number, number][]) expect(k2.has(`${c.x - dx},${c.y - dy}`)).toBe(true);
    expect(k1.size).toBe(31);
  });

  it('under him: the footprint only', () => {
    expect(patternTiles('spear', 1, sw, 'under')).toHaveLength(25);
  });

  it('shield 1 safe ring cheb 4, shield 2 safe ring cheb 5, every other arena tile hit', () => {
    const c = centreOf(sw);
    for (const v of [1, 2] as const) {
      const tiles = patternTiles('shield', v, sw, 'N');
      const k = keys(tiles);
      for (const a of arenaTiles()) expect(k.has(keyOf(a))).toBe(cheb(a, c) !== 3 + v);
      expect(tiles.length).toBeGreaterThanOrEqual(140);
    }
  });
});

describe('regular attacks (sol.md 4.1, 4.3, 5.1)', () => {
  it('decided by the tile at the end of T+2: stepping off on T+3 still hits, off by T+2 is safe', () => {
    const hit = start({ style: 'Shield' });
    hit.ctx().placePlayer(SOUTH); // cheb 3 from the centre: shield 1 hits
    const r1 = hitsOnPlayer(runTo(hit.engine, 8, { 8: [walk(1825, 3106)] }));
    expect(r1).toHaveLength(1);
    expect(r1[0]!.tick).toBe(8);
    expect(r1[0]!.label).toBe('Sol Heredit shield');
    const safe = start({ style: 'Shield' });
    safe.ctx().placePlayer(SOUTH);
    expect(hitsOnPlayer(runTo(safe.engine, 9, { 7: [walk(1825, 3106)] }))).toHaveLength(0);
  });

  it('typeless 1..44 (+Relentless), not blocked by prayer', () => {
    const s = start({ style: 'Shield', relentless: 'III' });
    s.ctx().placePlayer(SOUTH);
    runTo(s.engine, 8, { 6: [pray()] });
    const q = s.queued.find((x) => x.spec.label === 'Sol Heredit shield')!;
    expect(q.tick).toBe(8);
    expect(q.spec).toMatchObject({ style: 'typeless', maxHit: AOE_MAX + 6, minHit: 1, blockedByPrayer: false, prayerTick: 8, applyTick: 8 });
  });

  it('mapanims 2669-2671 at T+3 with delay 2 x cheb from the centre', () => {
    const s = start({ style: 'Shield' });
    s.ctx().placePlayer(SOUTH);
    runTo(s.engine, 8);
    const c = centreOf(SOL_LAND);
    const m = s.engine.snapshot().mapAnims.filter((x) => (SPOT.aoe as readonly number[]).includes(x.spotAnimId));
    expect(m.length).toBe(s.s().lastTiles.length);
    for (const x of m) expect(x.startCycle - 8 * 30).toBe(2 * cheb(x.tile, c));
  });

  it('alternates the pattern on repeats: spear 1 -> 2 -> 1 every 7 ticks above 75%, shield 6', () => {
    const s = start({ style: 'Spear' });
    s.ctx().placePlayer(t(1825, 3110)); // under him: never moves, always adjacent
    runTo(s.engine, 26, {}, s.heal);
    expect(s.s().log.map((l) => [l.tick, l.variant])).toEqual([[5, 1], [12, 2], [19, 1], [26, 2]]);
    const sh = start({ style: 'Shield' });
    sh.ctx().placePlayer(t(1825, 3110));
    runTo(sh.engine, 17, {}, sh.heal);
    expect(sh.s().log.map((l) => l.tick)).toEqual([5, 11, 17]);
  });

  it('a spear after a shield (and after a special) uses pattern 1', () => {
    const s = start({ style: 'Shield' });
    s.ctx().placePlayer(t(1825, 3110));
    runTo(s.engine, 11, {}, s.heal); // shield 1 at 5, shield 2 at 11
    s.inst().practice!('nextSpear', s.ctx());
    runTo(s.engine, 16, {}, s.heal); // phase 0: shield cooldown 6 -> 17
    runTo(s.engine, 17, {}, s.heal);
    expect(s.s().log.at(-1)).toEqual({ tick: 17, action: 'spear', variant: 1 });
  });

  it('below 75% the cooldowns drop by one: spear 6, shield 5', () => {
    const s = start({ style: 'Spear', sand: false, lasers: false, specials: false });
    s.ctx().placePlayer(t(1825, 3110));
    s.s().phase = 2;
    setHp(s.sol()!, 1000);
    runTo(s.engine, 17, {}, s.heal);
    expect(s.s().log.map((l) => l.tick)).toEqual([5, 11, 17]);
  });

  it('waits while the player is not adjacent', () => {
    const s = start({ style: 'Spear' });
    s.ctx().placePlayer(t(1825, 3101)); // far south; Sol cannot move before land+6
    runTo(s.engine, 5);
    expect(s.s().log).toHaveLength(0);
  });
});

describe('phases and transitions (sol.md 5.2)', () => {
  it('replaces the next action: say on S, beams on S+1 (one on the player), crystal on S+2, sand on S+6, spear on S+7', () => {
    const s = start();
    s.ctx().placePlayer(t(1825, 3110));
    runTo(s.engine, 5, {}, s.heal); // the opening Spear 1 at 5, next due 12
    expect(s.s().log[0]).toEqual({ tick: 5, action: 'spear', variant: 1 });
    setHp(s.sol()!, PHASE_HP[0] - 1);
    runTo(s.engine, 11, {}, s.heal);
    expect(s.s().phase).toBe(0);
    runTo(s.engine, 12, {}, s.heal);
    expect(s.s().phase).toBe(1);
    expect(msgs(s.engine)).toContain(PHASE_LINES[1]);
    expect(s.s().log.at(-1)).toEqual({ tick: 12, action: 'transition' });
    const p = s.engine.world.player.tile;
    runTo(s.engine, 13, {}, s.heal);
    const beams = s.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.sandBeam);
    expect(beams).toHaveLength(6);
    expect(beams.every((b) => b.startCycle === 13 * 30 + 30 && cheb(b.tile, p) <= 4)).toBe(true);
    expect(beams.some((b) => b.tile.x === p.x && b.tile.y === p.y)).toBe(true);
    runTo(s.engine, 14, {}, s.heal);
    expect(s.engine.world.npcs.filter((n) => n.spawn.npcId === CRYSTAL_ID)).toHaveLength(1);
    runTo(s.engine, 17, {}, s.heal);
    expect(s.s().sand.size).toBe(0);
    runTo(s.engine, 18, {}, s.heal);
    expect(s.s().sand.size).toBe(6);
    runTo(s.engine, 19, {}, s.heal);
    // Always a spear after a transition; the pattern memory carries over (spear 1 before -> spear 2).
    expect(s.s().log.at(-1)).toEqual({ tick: 19, action: 'spear', variant: 2 });
  });

  it('several thresholds crossed give back-to-back transitions 7 ticks apart', () => {
    const s = start({ style: 'Spear' });
    s.ctx().placePlayer(t(1825, 3110));
    runTo(s.engine, 5, {}, s.heal);
    setHp(s.sol()!, 1000);
    runTo(s.engine, 19, {}, s.heal);
    expect(s.s().log.filter((l) => l.action === 'transition').map((l) => l.tick)).toEqual([12, 19]);
    expect(s.s().phase).toBe(2);
  });

  it('enrage: no crystal, one sand beam every 3 ticks from S+7', () => {
    const s = start({ style: 'Spear', lasers: false });
    s.ctx().placePlayer(t(1825, 3110));
    s.s().phase = 4;
    runTo(s.engine, 5, {}, s.heal);
    setHp(s.sol()!, 100);
    runTo(s.engine, 12, {}, s.heal); // spear cooldown 6 in phase 4 -> transition at 11
    expect(s.s().phase).toBe(5);
    expect(s.s().enrageFrom).toBe(18);
    const beamTicks: number[] = [];
    for (let k = 13; k <= 25; k++) {
      runTo(s.engine, k, {}, s.heal);
      if (s.engine.snapshot().mapAnims.some((m) => m.spotAnimId === SPOT.sandBeam && m.startCycle === k * 30 + 30)) beamTicks.push(k);
    }
    expect(beamTicks).toEqual([18, 21, 24]);
  });
});

describe('molten sand (sol.md 8)', () => {
  it('standing on it at the end of the previous tick -> 6..8 this tick', () => {
    const s = start({ solAttacks: false });
    const p = t(1825, 3103);
    s.ctx().placePlayer(p);
    s.s().sand.set(keyOf(p), p);
    runTo(s.engine, 1);
    const q = s.queued.filter((x) => x.spec.label === 'Molten sand');
    expect(q).toHaveLength(1);
    expect(q[0]!.spec).toMatchObject({ minHit: 6, maxHit: 8, style: 'typeless', prayerTick: 1 });
  });
});

describe('triple attack (sol.md 6.1)', () => {
  const triple = (phase: number, options: Record<string, string | boolean> = {}, packets: Record<number, InputPacket[]> = {}) => {
    const s = start({ lasers: false, sand: false, ...options });
    s.ctx().placePlayer(t(1825, 3110));
    s.s().phase = phase;
    setHp(s.sol()!, phase >= 3 ? 700 : 1300);
    s.inst().practice!('nextTriple', s.ctx());
    const rs = runTo(s.engine, 5, packets, s.heal);
    const spots = s.view(s.sol()!.key)!.spotAnims.map((x) => x.spotAnimId);
    rs.push(...runTo(s.engine, 16, packets, s.heal));
    return { s, rs, spots, hits: s.queued.filter((q) => q.spec.label === 'Sol Heredit triple') };
  };

  it('short (90-50%): seq 10887 + spot 2668, hits T+3, T+6, T+9 for 15, 25, 35; next action at T+12', () => {
    const { s, hits, spots } = triple(1);
    expect(s.s().log[0]).toEqual({ tick: 5, action: 'triple' });
    expect(spots).toContain(SPOT.tripleShort);
    expect(hits.map((h) => [h.tick, h.spec.minHit, h.spec.maxHit])).toEqual([[8, 15, 15], [11, 25, 25], [14, 35, 35]]);
    expect(hits.every((h) => h.spec.style === 'melee' && h.spec.blockedByPrayer)).toBe(true);
    const s2 = triple(1).s;
    runTo(s2.engine, 17, {}, s2.heal);
    expect(s2.s().log[1]!.tick).toBe(17);
  });

  it('long (< 50%): seq 10886 + spot 2667, hits T+3, T+6, T+10 for 15, 30, 45 (+1 with Relentless I)', () => {
    const { hits, spots } = triple(3, { relentless: 'I' });
    expect(spots).toContain(SPOT.tripleLong);
    expect(hits.map((h) => [h.tick, h.spec.maxHit])).toEqual([[8, 16], [11, 31], [15, 46]]);
  });

  it('Protect from Melee switched on in the hit tick blocks it', () => {
    const { rs } = triple(1, {}, { 8: [pray()] });
    const first = hitsOnPlayer(rs).find((h) => h.tick === 8)!;
    expect(first.prayed).toBe('protect_from_melee');
    expect(first.damage).toBe(0);
  });

  it('eager prayer: on from the tick before -> message, switched off, unblocked', () => {
    const { rs, hits } = triple(1, {}, { 7: [pray()] });
    expect(hits[0]!.spec.blockedByPrayer).toBe(false);
    expect(hitsOnPlayer(rs).find((h) => h.tick === 8)!.prayed).toBeNull();
    const calls: [string, number][] = [];
    const s2 = start({ lasers: false, sand: false }, { disablePrayer: (p, until) => void calls.push([p, until]) });
    s2.ctx().placePlayer(t(1825, 3110));
    s2.s().phase = 1;
    setHp(s2.sol()!, 1300);
    s2.inst().practice!('nextTriple', s2.ctx());
    runTo(s2.engine, 7, { 7: [pray()] }, s2.heal);
    runTo(s2.engine, 8, {}, s2.heal);
    expect(msgs(s2.engine)).toContain(EAGER_MESSAGE);
    expect(calls).toEqual([['protect_from_melee', 8]]);
  });
});

describe('grapple (sol.md 6.2)', () => {
  const grapple = (extra: Partial<SolHooks> = {}, gear = true) => {
    const s = start({ lasers: false, sand: false }, extra, 1, gear ? loadout({ equipment: GEAR }) : loadout());
    s.ctx().placePlayer(t(1825, 3110));
    s.s().phase = 2;
    setHp(s.sol()!, 1100);
    s.inst().practice!('nextGrapple', s.ctx());
    runTo(s.engine, 5, {}, s.heal);
    return s;
  };

  it('seq 10884 with packet delay 30, the call in chat, varbit 9800 = 1, next action T+7', () => {
    const vb: [number, number][] = [];
    const s = grapple({ setVarbit: (id, v) => void vb.push([id, v]) });
    expect(s.view(s.sol()!.key)!.actionSeq).toEqual({ seqId: SEQ.grapple, startCycle: 5 * 30 + 30 });
    const g = s.s().grapple!;
    expect(msgs(s.engine)).toContain(g.call.call);
    expect(vb).toEqual([[9800, 1]]);
    runTo(s.engine, 12, {}, s.heal);
    expect(s.s().log[1]!.tick).toBe(12);
  });

  it('a click on T+4 is a perfect parry (seq 4177, max-hit buff for 5 ticks); T+1..T+3 defends', () => {
    const boosts: number[] = [];
    const s = grapple({ boostNextPlayerHit: (u) => void boosts.push(u) });
    runTo(s.engine, 9, {}, s.heal);
    const slot = s.s().grapple!.call.slot as 'body';
    expect(s.inst().onPacket!(unequip(slot), s.ctx())).toBe(true);
    expect(s.s().grapple!.defended).toBe('perfect');
    expect(boosts).toEqual([14]);
    const early = grapple();
    runTo(early.engine, 7, {}, early.heal);
    early.inst().onPacket!(unequip(early.s().grapple!.call.slot as 'body'), early.ctx());
    expect(early.s().grapple!.defended).toBe('early');
  });

  it('undefended (empty slot): hit 0..44 with queueHitIf on T+4; nothing unequipped', () => {
    const native: { tick: number; spec: SolHitSpec }[] = [];
    const s = grapple({ queueHitIf: (spec) => void native.push({ tick: s.engine.world.tick, spec }) }, false);
    runTo(s.engine, 10, {}, s.heal);
    expect(native.map((n) => [n.tick, n.spec.maxHit, n.spec.label])).toEqual([[9, 44, 'Sol Heredit grapple']]);
    const f = grapple({}, false);
    const rs = runTo(f.engine, 10, {}, f.heal);
    expect(f.engine.world.player.inventory.every((x) => x === null)).toBe(true);
    expect(hitsOnPlayer(rs).filter((h) => h.label === 'Sol Heredit grapple').map((h) => h.tick)).toEqual([9]);
  });

  it('a Remove click on the called slot defends (onPacket consumes it)', () => {
    const s = grapple();
    const slot = s.s().grapple!.call.slot as 'body';
    const rs = runTo(s.engine, 10, { 7: [unequip(slot)] }, s.heal);
    expect(s.s().grapple!.defended).toBe('early');
    expect(hitsOnPlayer(rs).filter((h) => h.label === 'Sol Heredit grapple')).toHaveLength(0);
  });
});

describe('light beams (sol.md 7)', () => {
  it('crystal on an edge spawn tile; charge, then fire 4 ticks later along its whole row or column (13 tiles) for 65..75', () => {
    const s = start({ solAttacks: false, sand: false });
    s.ctx().placePlayer(t(1825, 3103));
    // Cross 90% so the transition (tick 1) adds the first crystal on S+2.
    s.s().nextAction = 1;
    setHp(s.sol()!, PHASE_HP[1] + 10);
    runTo(s.engine, 3);
    const cr = s.s().crystals[0]!;
    expect(Object.values(CRYSTAL_SPAWNS).flat().some((x) => x.x === cr.npc.tile.x && x.y === cr.npc.tile.y)).toBe(true);
    s.s().nextCharge = 10;
    runTo(s.engine, 10);
    const beams = cr.beams;
    expect(beams).toHaveLength(13);
    expect(s.s().fireTick).toBe(10 + LASER_FIRE);
    const on = beams[5]!;
    runTo(s.engine, 12, { 12: [walk(on.x, on.y)] });
    runTo(s.engine, 14);
    const q = s.queued.filter((x) => x.spec.label === 'Light beam');
    expect(q.map((x) => [x.tick, x.spec.minHit, x.spec.maxHit])).toEqual([[14, 65, 75]]);
    expect(s.engine.snapshot().sounds.some((x) => x.soundId === SOUND.laser)).toBe(true);
  });
});

describe('crystal crawl (sol.md 7)', () => {
  it('moves 1 tile every 2 ticks along its edge and holds still from charge to fire; off the beam is safe', () => {
    const s = start({ solAttacks: false, sand: false });
    s.ctx().placePlayer(t(1825, 3103));
    s.s().nextAction = 1;
    setHp(s.sol()!, PHASE_HP[1] + 10);
    runTo(s.engine, 3); // crystal added on 3 (S = 1, S+2)
    const cr = s.s().crystals[0]!;
    const at3 = { ...s.engine.world.npc(cr.npc.index)!.tile };
    runTo(s.engine, 4);
    expect(s.engine.world.npc(cr.npc.index)!.tile).toEqual(at3);
    runTo(s.engine, 5);
    const at5 = s.engine.world.npc(cr.npc.index)!.tile;
    expect(Math.abs(at5.x - at3.x) + Math.abs(at5.y - at3.y)).toBe(1);
    s.s().nextCharge = 7;
    runTo(s.engine, 11);
    expect(s.engine.world.npc(cr.npc.index)!.tile).toEqual(at5);
    const p = s.engine.world.player.tile;
    if (!cr.beams.some((b) => b.x === p.x && b.y === p.y)) expect(s.queued.some((q) => q.spec.label === 'Light beam')).toBe(false);
  });
});

describe('specials schedule (sol.md 5.3)', () => {
  it('none in phase 0; in phase 1 the first after at least 5 regular attacks and 38 ticks', () => {
    const s = start({ lasers: false, sand: false });
    s.ctx().placePlayer(t(1825, 3110));
    runTo(s.engine, 120, {}, s.heal);
    expect(s.s().log.some((l) => l.action === 'triple' || l.action === 'grapple')).toBe(false);
    const p = start({ lasers: false, sand: false });
    p.ctx().placePlayer(t(1825, 3110));
    p.s().phase = 1;
    setHp(p.sol()!, 1300);
    runTo(p.engine, 200, {}, p.heal);
    const first = p.s().log.findIndex((l) => l.action === 'triple');
    expect(first).toBeGreaterThanOrEqual(5);
    expect(first).toBeLessThanOrEqual(11);
    expect(p.s().log.some((l) => l.action === 'grapple')).toBe(false);
  });
});

describe('death and modifiers (sol.md 9, 10)', () => {
  it('death seq 10888 + spot 2680, removed at death+9, then the fight is won', () => {
    const s = start({ solAttacks: false });
    const sol = s.sol()!;
    runTo(s.engine, 1);
    s.ctx().queueHit({ source: { kind: 'player', pid: 0 }, target: { kind: 'npc', index: sol.index }, style: 'melee', maxHit: 0, prayerTick: 1, applyTick: 1, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
    setHp(sol, 0);
    s.inst().controller(sol)!.onDeath!(sol, s.ctx());
    const d = s.engine.world.tick;
    runTo(s.engine, d + 1);
    expect(s.view(sol.key)!.actionSeq!.seqId).toBe(SEQ.death);
    expect(s.view(sol.key)!.spotAnims.some((x) => x.spotAnimId === SPOT.death)).toBe(true);
    runTo(s.engine, d + DESPAWN_AFTER_DEATH - 1);
    expect(s.sol()).toBeDefined();
    const rs = runTo(s.engine, d + DESPAWN_AFTER_DEATH);
    expect(s.sol()).toBeUndefined();
    expect(rs.at(-1)!.status).toBe('won');
  });

  it('Volatility II: blast 9x9 on the centre at removal, 15..20 when inside', () => {
    const s = start({ solAttacks: false, volatility: 'II' });
    const sol = s.sol()!;
    s.ctx().placePlayer(t(1829, 3106)); // cheb 4 from (1825,3110)
    s.inst().controller(sol)!.onDeath!(sol, s.ctx());
    runTo(s.engine, DESPAWN_AFTER_DEATH);
    expect(s.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.explosionTile)).toHaveLength(81);
    expect(s.queued.find((q) => q.spec.label === 'Volatility')!.spec).toMatchObject({ minHit: 15, maxHit: 20 });
  });

  it('Totemic: a totem at SW-(1,1) below 750 that heals Sol +75 six ticks after each attack', () => {
    const s = start({ solAttacks: false, totemic: true, sand: false, lasers: false });
    const sol = s.sol()!;
    setHp(sol, 700);
    s.inst().controller(sol)!.onHit!(sol, 60, 760, s.ctx(), { kind: 'player', pid: 0 });
    const totem = s.engine.world.npcs.find((n) => n.spawn.npcId === TOTEM_ID)!;
    expect(totem.tile).toEqual(t(SOL_LAND.x - 1, SOL_LAND.y - 1));
    runTo(s.engine, 6);
    expect(s.engine.snapshot().projectiles.some((p) => p.spotAnimId === SPOT.totemProjectile)).toBe(true);
    runTo(s.engine, 11);
    expect(s.sol()!.hp).toBe(700);
    runTo(s.engine, 12);
    expect(s.sol()!.hp).toBe(775);
  });

  it('Doom kills at the tier limit; Blasphemy drains a share of the damage', () => {
    const killed: string[] = [];
    const drained: number[] = [];
    const s = start({ solAttacks: false, doom: 'III', blasphemy: 'II' }, { killPlayer: (r) => void killed.push(r), drainPrayer: (p) => void drained.push(p) });
    for (let i = 0; i < 5; i++) s.inst().onPlayerHit!(10, 'x', s.ctx());
    expect(killed).toEqual(['Doom']);
    expect(drained).toEqual([4, 4, 4, 4, 4]);
  });
});

describe('wave-5 audit fixes (recordings)', () => {
  const crossTo90 = (options: Record<string, boolean | string> = {}) => {
    const s = start({ solAttacks: false, sand: false, ...options });
    s.ctx().placePlayer(t(1825, 3103));
    s.s().nextAction = 1;
    setHp(s.sol()!, PHASE_HP[1] + 10);
    return s; // transition on 1, crystal on 3
  };

  it('the first crystal charges 8 ticks after its spawn [REC 18 of 20]', () => {
    const s = crossTo90();
    runTo(s.engine, 3);
    expect(s.s().crystals[0]!.spawnTick).toBe(3);
    expect(s.s().nextCharge).toBe(11);
    runTo(s.engine, 11);
    expect(s.view(s.s().crystals[0]!.npc.key)!.actionSeq?.seqId).toBe(10801);
    expect(s.s().fireTick).toBe(11 + LASER_FIRE);
  });

  it('a later crystal pushes a sooner charge back to its spawn + 8, never a later one [REC 45 of 45 >= +8]', () => {
    const s = crossTo90();
    runTo(s.engine, 3);
    s.s().nextCharge = 20;
    setHp(s.sol()!, PHASE_HP[2] + 10);
    s.s().nextAction = 18;
    runTo(s.engine, 20); // transition 18, second crystal 20
    expect(s.s().crystals).toHaveLength(2);
    expect(s.s().nextCharge).toBe(28);
    const far = crossTo90();
    runTo(far.engine, 3);
    far.s().nextCharge = 40;
    setHp(far.sol()!, PHASE_HP[2] + 10);
    far.s().nextAction = 18;
    runTo(far.engine, 20);
    expect(far.s().nextCharge).toBe(40);
  });

  it('new sand burns from the tick after it appears, then every tick [REC age-0 sand splats on t+1]', () => {
    const s = start({ solAttacks: false, lasers: false });
    s.ctx().placePlayer(t(1825, 3103));
    s.s().nextAction = 1;
    setHp(s.sol()!, PHASE_HP[0] - 1);
    runTo(s.engine, 1); // transition on 1, beams on 2 (one under the player), sand on 7
    runTo(s.engine, 9, {}, s.heal);
    const ticks = s.queued.filter((x) => x.spec.label === 'Molten sand').map((x) => x.tick);
    expect(s.s().sandAt.get(keyOf(t(1825, 3103)))).toBe(7);
    expect(ticks).toEqual([8, 9]);
  });

  it('grapple: the grab message shows with the hit on T+4, not T+5', () => {
    const s = start({ lasers: false, sand: false }, {}, 1, loadout());
    s.ctx().placePlayer(t(1825, 3110));
    s.s().phase = 2;
    setHp(s.sol()!, 1100);
    s.inst().practice!('nextGrapple', s.ctx());
    runTo(s.engine, 9, {}, s.heal); // grapple at 5, hit on 9
    expect(msgs(s.engine).some((m) => m.startsWith('Sol Heredit grabs hold of your'))).toBe(true);
  });

  it('Show hit tiles re-aims the spear from the player tile after each tick until T+2', () => {
    const s = start({ style: 'Spear', ...TILES, lasers: false, sand: false });
    s.ctx().placePlayer(SOUTH);
    runTo(s.engine, 5, {}, s.heal); // spear at 5
    const sol = s.sol()!;
    const aim = () => keys(markers(s.inst().overlay!(s.engine.world), COLOUR.boss).filter((m) => m.size === 1).map((m) => m.tile));
    expect(aim()).toEqual(keys(patternTiles('spear', 1, sol.tile, directionOf(sol.tile, SOUTH))));
    const west = t(sol.tile.x - 1, sol.tile.y + 2);
    s.ctx().placePlayer(west);
    expect(aim()).toEqual(keys(patternTiles('spear', 1, sol.tile, directionOf(sol.tile, west))));
    runTo(s.engine, 8, {}, s.heal);
    expect(aim()).toEqual(new Set());
  });

  it('Totemic: a practice jump below 750 hp spawns the totem', () => {
    const s = start({ solAttacks: false, totemic: true, sand: false, lasers: false });
    s.inst().practice!('phase3', s.ctx());
    expect(s.engine.world.npcs.some((n) => n.spawn.npcId === TOTEM_ID)).toBe(true);
  });
});

describe('Colosseum helper overlays', () => {
  const ov = (s: ReturnType<typeof start>) => s.inst().overlay!(s.engine.world);
  const counts = (items: readonly OverlayItem[], colour: string) => [...new Set(markers(items, colour).map((m) => m.count))];

  it('spear tiles count to T+2, the tick whose end tile decides the hit', () => {
    const s = start({ style: 'Spear', ...TILES, lasers: false, sand: false });
    s.ctx().placePlayer(SOUTH);
    const seen: (number | null)[][] = [];
    runTo(s.engine, 7, {}, () => (s.heal(), seen.push(counts(ov(s).filter((o) => o.kind !== 'marker' || o.size === 1), COLOUR.boss))));
    expect(seen.slice(4)).toEqual([[2], [1], []]); // ticks 5, 6, 7: gone after its 1
    runTo(s.engine, 8, {}, s.heal);
    expect(ov(s).some((o) => o.kind === 'tiles')).toBe(false); // no hit tiles after the count
  });

  it('prayer helper: Protect from Melee for each triple hit, 1 on the tick before it lands', () => {
    const s = start({ lasers: false, sand: false });
    s.ctx().placePlayer(t(1825, 3110));
    s.s().phase = 1;
    setHp(s.sol()!, 1300);
    s.inst().practice!('nextTriple', s.ctx());
    runTo(s.engine, 5, {}, s.heal); // triple on 5, hits 8, 11, 14
    const pr = () => ov(s).filter((o): o is Extract<OverlayItem, { kind: 'prayer' }> => o.kind === 'prayer');
    expect(pr().map((p) => [p.prayer, p.ticks])).toEqual([['protect_from_melee', 3], ['protect_from_melee', 6], ['protect_from_melee', 9]]);
    runTo(s.engine, 7, {}, s.heal);
    expect(pr().map((p) => p.ticks)).toEqual([1, 4, 7]);
    expect(pr()[0]!.color).toBe('#ff0000');
    runTo(s.engine, 14, {}, s.heal);
    expect(pr()).toEqual([]);
    const off = start({ lasers: false, sand: false, ovPrayer: false });
    off.ctx().placePlayer(t(1825, 3110));
    off.s().phase = 1;
    setHp(off.sol()!, 1300);
    off.inst().practice!('nextTriple', off.ctx());
    runTo(off.engine, 5, {}, off.heal);
    expect(ov(off).some((o) => o.kind === 'prayer')).toBe(false);
  });

  it('sand beams count to the tick they turn to sand', () => {
    const s = start({ solAttacks: false, lasers: false, ...TILES });
    s.ctx().placePlayer(t(1825, 3103));
    s.s().nextAction = 1;
    setHp(s.sol()!, PHASE_HP[0] - 1);
    runTo(s.engine, 2); // beams on 2, sand on 7
    const sand = markers(ov(s), COLOUR.sand);
    expect(sand.length).toBeGreaterThan(0);
    expect(sand.find((m) => m.tile.x === 1825 && m.tile.y === 3103)?.count).toBe(5);
    runTo(s.engine, 6);
    expect(counts(ov(s), COLOUR.sand)).toEqual([1]);
    runTo(s.engine, 7);
    expect(markers(ov(s), COLOUR.sand)).toEqual([]);
  });

  it('light beam lines count to the tick before they fire; the crystal is marked', () => {
    const s = start({ solAttacks: false, sand: false, ...TILES });
    s.ctx().placePlayer(t(1825, 3103));
    s.s().nextAction = 1;
    setHp(s.sol()!, PHASE_HP[1] + 10);
    runTo(s.engine, 3);
    expect(markers(ov(s), COLOUR.crystal)).toHaveLength(1);
    s.s().nextCharge = 10;
    runTo(s.engine, 10);
    const lines = markers(ov(s), COLOUR.boss).filter((m) => m.size === 1);
    expect(keys(lines.map((m) => m.tile))).toEqual(keys(s.s().crystals[0]!.beams));
    expect(counts(ov(s), COLOUR.boss).filter((c) => c !== null)).toEqual([3]);
    runTo(s.engine, 12);
    expect(counts(ov(s), COLOUR.boss).filter((c) => c !== null)).toEqual([1]);
    runTo(s.engine, 13);
    expect(markers(ov(s), COLOUR.boss).filter((m) => m.size === 1)).toEqual([]);
  });

  it('Volatility II: the 9x9 blast square counts to death + 8', () => {
    const s = start({ solAttacks: false, volatility: 'II', ...TILES });
    const sol = s.sol()!;
    s.inst().controller(sol)!.onDeath!(sol, s.ctx());
    const blast = markers(ov(s), COLOUR.volatility);
    // The helper marks walkable tiles only: the square's arena tiles, not the corners cut off the floor.
    let floor = 0;
    for (let x = 1821; x <= 1829; x++) for (let y = 3106; y <= 3114; y++) if (inArena(x, y)) floor++;
    expect(floor).toBeLessThan(81);
    expect(blast).toHaveLength(floor);
    expect(counts(ov(s), COLOUR.volatility)).toEqual([DESPAWN_AFTER_DEATH - 1]);
    runTo(s.engine, DESPAWN_AFTER_DEATH - 2);
    expect(counts(ov(s), COLOUR.volatility)).toEqual([1]);
    runTo(s.engine, DESPAWN_AFTER_DEATH - 1);
    expect(markers(ov(s), COLOUR.volatility)).toEqual([]);
  });

  it('marks Sol on his 5x5 tiles while alive; with every tile toggle off it draws no markers', () => {
    const s = start({ ...TILES });
    expect(markers(ov(s), COLOUR.boss).filter((m) => m.size === 5).map((m) => m.tile)).toEqual([s.sol()!.tile]);
    const off = start({ style: 'Spear' });
    off.ctx().placePlayer(SOUTH);
    runTo(off.engine, 5, {}, off.heal);
    expect(ov(off).filter((o) => o.kind === 'marker')).toEqual([]);
  });

  it('gives each overlay its own toggle: Sol tile off keeps the spear tiles', () => {
    const s = start({ ...TILES, [TILE_OPTIONS.sol]: false, style: 'Spear', lasers: false, sand: false });
    s.ctx().placePlayer(SOUTH);
    runTo(s.engine, 5, {}, s.heal);
    const boss = markers(ov(s), COLOUR.boss);
    expect(boss.some((m) => m.size === 5)).toBe(false);
    expect(boss.some((m) => m.size === 1)).toBe(true);
    const ids = solEncounter.info.options.filter((o) => o.section === 'assists').map((o) => o.id);
    expect(ids).toEqual(expect.arrayContaining(Object.values(TILE_OPTIONS)));
    expect(solEncounter.info.options.filter((o) => o.section === 'assists').every((o) => o.default === true)).toBe(true);
  });
});

describe('encounter info', () => {
  it('fills the Sol pedestal and preloads its ids', () => {
    expect(solEncounter.info.id).toBe('sol');
    expect(solEncounter.info.lobbyNpcId).toBe(SOL_ID);
    const a = solEncounter.assets({});
    expect(a.regions).toEqual([7216]);
    expect(a.seqs).toContain(SEQ.tripleLong);
    expect(a.spotAnims).toContain(SPOT.aoe[2]);
  });
});

describe('facing (docs/facing.md 10)', () => {
  it('lands facing south at once and faces the player from the next tick', () => {
    const s = start();
    const v0 = s.view(s.sol()!.key)!;
    expect(v0.facing).toBeNull();
    expect(v0.orientation).toBe(0);
    expect(v0.instantTurn).toBe(true);
    runTo(s.engine, 1, {}, s.heal);
    expect(s.view(s.sol()!.key)!.facing).toBe('p0');
  });

  it('a phase line faces the player tile and stops tracking for 5 ticks', () => {
    const s = start();
    s.ctx().placePlayer(t(1825, 3110));
    runTo(s.engine, 5, {}, s.heal);
    setHp(s.sol()!, PHASE_HP[0] - 1);
    const seen: (string | null)[] = [];
    runTo(s.engine, 18, {}, () => (s.heal(), seen.push(s.view(s.sol()!.key)!.facing)));
    // Ticks 6..18: the line on 12, the player again on 17.
    expect(seen).toEqual([...Array(6).fill('p0'), ...Array(5).fill(null), 'p0', 'p0']);
  });
});
