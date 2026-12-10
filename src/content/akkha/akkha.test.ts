// Akkha on the real engine over a mask of his arena (docs/bosses/akkha.md): each timing pinned, the asset manifest,
// a full fight to the kill and one to the player's death.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterInstance, type InputPacket, type Loadout, type NpcController, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  BASE_X, BASE_Y, BOSS_START, FINAL, ICE, INWARD, LIGHTNING_TICKS, MEMORY, NPC, ORB_SPAWNS, OUTWARD, PLAYER_START, PROJECTILE, SEQ, SHADOW_CHARGE, SHADOW_TILES, SOUND, SPOT,
  THRESHOLDS, TRAIL, flightCycles, flightTicks, hitpoints, inArena, inOrbOctagon, maxHit, orbDirections, quadrantOf, quadrantTile, quadrantTiles,
  readSettings, unstableHit, type Quadrant,
} from './data';
import { MESSAGES, createFight, type AkkhaInstance } from './fight';
import { akkhaEncounter } from '.';

/** Region 14676 with only the arena's tiles open on plane 1. */
function arena() {
  const m = createCollisionMap(BASE_X, BASE_Y, 64, 64);
  for (let x = BASE_X; x < BASE_X + 64; x++)
    for (let y = BASE_Y; y < BASE_Y + 64; y++) if (!inArena({ x, y })) m.add(x, y, 1, Collision.Object);
  return m;
}

type Hit = Extract<CombatEvent, { kind: 'hit' }>;

interface Emits {
  npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; locs: Set<number>; messages: string[];
  /** Ticked calls: messages, forced chat, player modifiers, sounds. */
  log: { tick: number; prop: string; arg: unknown }[];
}

/** Records every id the fight emits, through each ctx the engine hands the instance and its controllers. */
function wrapCtx(c: EncounterContext, e: Emits): EncounterContext {
  return new Proxy(c, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv);
      if (typeof v !== 'function') return v;
      return (...args: unknown[]) => {
        const a0 = args[0] as Record<string, unknown>;
        if (prop === 'spawnNpc') e.npcs.add(a0.npcId as number);
        if (prop === 'playSeq' || prop === 'locAnim') e.seqs.add(args[1] as number);
        if (prop === 'spotAnim' || prop === 'mapAnim') e.spots.add(args[1] as number);
        if (prop === 'projectile' || prop === 'projectileToTile') e.spots.add(a0.spotAnimId as number);
        if (prop === 'sound') e.sounds.add(args[0] as number);
        if (prop === 'soundAt') e.sounds.add(args[1] as number);
        if (prop === 'addLoc') e.locs.add(a0.id as number);
        if (prop === 'message') e.messages.push(args[0] as string);
        if (prop === 'message' || prop === 'sayPlayer' || prop === 'modifyPlayer' || prop === 'sound' || prop === 'spotAnim') e.log.push({ tick: target.now, prop, arg: args[prop === 'spotAnim' ? 1 : 0] });
        return (v as (...x: unknown[]) => unknown).apply(target, args);
      };
    },
  });
}

function wrapController(k: NpcController, e: Emits): NpcController {
  return {
    tick: (n, c) => k.tick(n, wrapCtx(c, e)),
    onHit: k.onHit && ((n, d, b, c, s) => k.onHit!(n, d, b, wrapCtx(c, e), s)),
    modifyIncoming: k.modifyIncoming && ((n, h, c) => k.modifyIncoming!(n, h, wrapCtx(c, e))),
    onDeath: k.onDeath && ((n, c) => k.onDeath!(n, wrapCtx(c, e))),
  };
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: AkkhaInstance;
  let ctx!: EncounterContext;
  const emits: Emits = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), locs: new Set(), messages: [], log: [] };
  const enc: Encounter = {
    ...akkhaEncounter,
    create: (c) => {
      ctx = wrapCtx(c, emits);
      inst = createFight(ctx);
      const wrapped: EncounterInstance = {
        controller: (n) => {
          const k = inst.controller(n);
          return k && wrapController(k, emits);
        },
        status: (c2) => inst.status(c2),
        onTickStart: (c2) => inst.onTickStart!(wrapCtx(c2, emits)),
        practice: (id, c2) => inst.practice!(id, wrapCtx(c2, emits)),
      };
      return wrapped;
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: false, ...options }, loadout: lo, collision: arena(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, get inst() { return inst; }, get ctx() { return ctx; }, emits };
}

type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hitsOn = (rs: TickReport[], label?: string): { tick: number; hit: Hit }[] =>
  rs.flatMap((t) => t.events.filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((hit) => ({ tick: t.tick, hit })));
const attacksOf = (rs: TickReport[]) =>
  rs.flatMap((t) => t.events.filter((e) => e.kind === 'attack' && e.source.kind === 'npc').map((e) => ({ tick: t.tick, style: (e as { style: string }).style })));
function until(r: Run, ok: () => boolean, max = 400): TickReport[] {
  const out: TickReport[] = [];
  while (!ok() && out.length < max) out.push(tick(r));
  return out;
}
const PLAYER = { kind: 'player', pid: 0 } as const;
const practice = (r: Run, id: string): void => r.inst.practice!(id, r.ctx);
const prayer = (p: 'protect_from_melee' | 'protect_from_missiles' | 'protect_from_magic'): InputPacket => ({ kind: 'prayer', prayer: p, t: 0, frameId: 0 });

describe('rules', () => {
  it('scales hitpoints like the recorded final stand heals', () => {
    expect(hitpoints(400, 0, 0)).toBe(400);
    // 20% heals of 308 and 410 [REC 3431 raid 500 path 5, 844 raid 750 path 5]; the shadow took 270 at raid 500 path 5.
    expect(hitpoints(400, 500, 5) / 5).toBe(308);
    expect(hitpoints(400, 750, 5) / 5).toBe(410);
    expect(hitpoints(70, 500, 5)).toBe(270);
  });

  it('caps damage at raid 375: his melee max is 55 there', () => {
    expect(maxHit('melee', 0, 0)).toBe(22);
    expect(maxHit('melee', 375, 0)).toBe(55);
    expect(maxHit('melee', 600, 0)).toBe(55);
  });

  it('adds a symbol every two path levels, speeds the blasts with Feeling Special, specials sooner with Stay Vigilant', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((p) => readSettings({ path: String(p) }).symbols)).toEqual([4, 4, 5, 5, 6, 6, 6]);
    expect(readSettings({}).blastGap).toBe(4);
    expect(readSettings({ special: true }).blastGap).toBe(2);
    expect(readSettings({}).autos).toBe(6);
    expect(readSettings({ vigilant: true }).autos).toBe(5);
    expect(readSettings({ other: '100', keepBack: true, vigilant: true, special: true }).raid).toBe(145);
  });

  it('caps the unstable orbs at 25; Protect from Magic helps only below the cap', () => {
    expect(unstableHit(0, 0, false)).toBe(15);
    expect(unstableHit(0, 0, true)).toBe(11);
    expect(unstableHit(600, 6, false)).toBe(25);
    expect(unstableHit(600, 6, true)).toBe(25);
  });

  it('has 75 tiles a quadrant, all in the right quadrant', () => {
    for (const q of [0, 1, 2, 3] as Quadrant[]) {
      const tiles = quadrantTiles(q);
      expect(tiles.length).toBe(75);
      for (const t of tiles) expect(quadrantOf(t.tile)).toBe(q);
    }
    expect(inArena(PLAYER_START)).toBe(true);
    expect(quadrantOf({ x: SHADOW_TILES[3]!.x + 1, y: SHADOW_TILES[3]!.y + 1 })).toBe(3);
  });
});

describe('auto attacks', () => {
  it('starts in melee form under Protect from Melee, walks in and swings every 6 ticks, landing a tick later', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.inst.boss!.tile).toEqual(BOSS_START);
    expect(r.inst.state.style).toBe('melee');
    r.inst.state.nextSpecial = 'trail';
    const rs = run(r, 45);
    const atk = attacksOf(rs).filter((a) => a.style === 'melee');
    expect(atk.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < atk.length; i++) expect(atk[i]!.tick - atk[i - 1]!.tick).toBe(6);
    const melee = hitsOn(rs, 'Akkha melee');
    expect(melee[0]!.tick).toBe(atk[0]!.tick + 1);
  });

  it('casts a special after six autos and changes style on its tick: melee, ranged, magic', () => {
    const r = start({ invincible: true });
    r.inst.state.nextSpecial = 'trail';
    const styles: string[] = [];
    const rs: TickReport[] = [];
    for (let i = 0; i < 320; i++) {
      rs.push(tick(r));
      if (styles[styles.length - 1] !== r.inst.state.style) styles.push(r.inst.state.style);
    }
    expect(styles.slice(0, 4)).toEqual(['melee', 'ranged', 'magic', 'melee']);
    const atk = attacksOf(rs);
    // 6 melee, then the special (no attack event), then ranged 6 ticks after the special.
    expect(atk.slice(0, 6).every((a) => a.style === 'melee')).toBe(true);
    expect(atk[6]!.style).toBe('ranged');
    expect(atk[6]!.tick - atk[5]!.tick).toBe(12);
  });

  it('switches his overhead on the special tick itself', () => {
    const r = start({ invincible: true });
    r.inst.state.nextSpecial = 'trail';
    r.inst.state.autos = 6;
    r.inst.state.attackTick = r.engine.world.tick + 1;
    until(r, () => r.emits.seqs.has(SEQ.trail), 5);
    expect(r.inst.state.style).toBe('ranged');
  });

  it('flies ranged max(30, 6d) and magic max(30, 10d) cycles from his centre and lands by the flight', () => {
    expect([2, 5, 6, 10, 13].map((d) => flightCycles('ranged', d))).toEqual([30, 30, 36, 60, 78]);
    expect([2, 3, 4, 10, 15].map((d) => flightCycles('magic', d))).toEqual([30, 30, 40, 100, 150]);
    expect([30, 36, 42, 70, 72, 100, 120, 150].map(flightTicks)).toEqual([1, 1, 2, 2, 3, 3, 4, 5]);
    const r = start();
    r.inst.state.style = 'magic';
    const b = r.inst.boss!;
    r.ctx.placePlayer({ x: b.tile.x + 1 + 10, y: b.tile.y + 1, plane: 1 });
    r.inst.state.attackTick = r.engine.world.tick + 1;
    const rs: TickReport[] = [];
    let flight = -1;
    for (let i = 0; i < 8; i++) {
      rs.push(tick(r));
      const p = r.engine.snapshot().projectiles.find((x) => x.spotAnimId === 2253);
      if (p && flight < 0) flight = p.endCycle - p.startCycle;
    }
    const atk = attacksOf(rs).filter((a) => a.style === 'magic');
    const h = hitsOn(rs, 'Akkha magic');
    expect(h[0]!.tick).toBe(atk[0]!.tick + PROJECTILE.delay + 3);
    expect(flight).toBe(100);
    expect(r.emits.sounds.has(SOUND.magicImpact)).toBe(true);
  });

  it('lands ranged 3 ticks after the attack, read on the projectile tick, and prayer leaves a tenth', () => {
    const r = start();
    r.inst.state.style = 'ranged';
    r.ctx.placePlayer({ x: r.inst.boss!.tile.x + 4, y: r.inst.boss!.tile.y + 1, plane: 1 });
    r.inst.state.attackTick = r.engine.world.tick + 2;
    tick(r, [prayer('protect_from_missiles')]);
    const rs = run(r, 20);
    const atk = attacksOf(rs).filter((a) => a.style === 'ranged');
    const h = hitsOn(rs, 'Akkha ranged');
    expect(h[0]!.tick).toBe(atk[0]!.tick + PROJECTILE.delay + 1);
    for (const x of h) expect(x.hit.damage).toBeLessThanOrEqual(Math.floor(maxHit('ranged', 0, 0) * 0.1));
  });

  it('adds a Keep Back melee hit the tick after a ranged attack on a player beside him', () => {
    const r = start({ keepBack: true });
    r.inst.state.style = 'magic';
    const b = r.inst.boss!;
    r.ctx.placePlayer({ x: b.tile.x + 3, y: b.tile.y, plane: 1 });
    r.inst.state.attackTick = r.engine.world.tick + 1;
    const rs = run(r, 6);
    const atk = attacksOf(rs).filter((a) => a.style === 'magic');
    expect(atk.length).toBe(1);
    const kb = hitsOn(rs, 'Akkha Keep Back');
    expect(kb.length).toBe(1);
    expect(kb[0]!.tick).toBe(atk[0]!.tick + 1);
  });

  it('takes nothing from the style he prays against', () => {
    const r = start();
    const k = r.inst.controller(r.inst.boss!)!;
    expect(k.modifyIncoming!(r.inst.boss!, { source: PLAYER, style: 'melee', damage: 30 }, r.ctx)).toBe(0);
    expect(k.modifyIncoming!(r.inst.boss!, { source: PLAYER, style: 'magic', damage: 30 }, r.ctx)).toBe(30);
  });
});

describe('shadows', () => {
  function toThreshold(r: Run): void {
    practice(r, 'shadows');
    tick(r);
  }

  it('stops at 80%, spawns four shadows the tick after, and shields him', () => {
    const r = start();
    const b = r.inst.boss!;
    const k = r.inst.controller(b)!;
    // The hit that crosses 80% stops on it.
    expect(k.modifyIncoming!(b, { source: PLAYER, style: 'magic', damage: b.hp }, r.ctx)).toBe(b.hp - Math.floor((b.maxHp * THRESHOLDS[0]!) / 100));
    toThreshold(r);
    expect(r.inst.state.phase).toBe(1);
    expect(r.inst.state.shadows.size).toBe(4);
    expect(r.emits.messages).toContain(MESSAGES.shadows);
    expect(k.modifyIncoming!(b, { source: PLAYER, style: 'magic', damage: 30 }, r.ctx)).toBe(0);
  });

  it('says he is immune when a hit is cut on the threshold, not when it lands on it exactly', () => {
    const r = start();
    const b = r.inst.boss!;
    const k = r.inst.controller(b)!;
    const room = b.hp - Math.floor((b.maxHp * THRESHOLDS[0]!) / 100);
    k.modifyIncoming!(b, { source: PLAYER, style: 'magic', damage: room }, r.ctx);
    expect(r.emits.messages).not.toContain(MESSAGES.immune);
    k.modifyIncoming!(b, { source: PLAYER, style: 'magic', damage: room + 1 }, r.ctx);
    expect(r.emits.messages).toContain(MESSAGES.immune);
  });

  it('faces each shadow out of its corner and lets Akkha walk over them', () => {
    const r = start();
    toThreshold(r);
    for (const [q, sh] of r.inst.state.shadows) {
      expect(sh.spawn.orientation).toBe(OUTWARD[q]);
      expect(sh.spawn.blocksNpcs).toBe(false);
    }
  });

  it('holds the charge from the tick he leaves for a memory blast through the tick he returns', () => {
    const r = start();
    toThreshold(r);
    r.inst.state.attackTick = 1e9;
    run(r, 10);
    const before = r.inst.state.charge;
    practice(r, 'memory');
    r.inst.state.attackTick = r.engine.world.tick + 1;
    until(r, () => r.inst.state.memory !== null, 5);
    const m = r.inst.state.memory!;
    const charge: number[] = [];
    while (r.engine.world.tick < m.reappear + 2) {
      tick(r);
      charge[r.engine.world.tick] = r.inst.state.charge;
    }
    // Charging up to the tick before he goes, flat from the gone tick to the reappear tick, rising after.
    expect(charge[m.cast + MEMORY.gone - 1]! - before).toBeGreaterThan(0);
    expect(charge[m.reappear]).toBe(charge[m.cast + MEMORY.gone - 1]);
    expect(charge[m.reappear + 1]).toBe(charge[m.reappear]! + 1);
  });

  it('lets him be hurt only in the quadrant of the dispelled shadow; a quadrant gives once a kill', () => {
    const r = start();
    toThreshold(r);
    const ne = r.inst.state.shadows.get(3)!;
    r.ctx.damageNpc(ne, ne.hp, PLAYER);
    expect(r.inst.state.open).toBe(3);
    const b = r.inst.boss!;
    const k = r.inst.controller(b)!;
    r.ctx.moveNpc(b, SHADOW_TILES[0]!, 'teleport');
    expect(k.modifyIncoming!(b, { source: PLAYER, style: 'magic', damage: 30 }, r.ctx)).toBe(0);
    r.ctx.moveNpc(b, SHADOW_TILES[3]!, 'teleport');
    expect(k.modifyIncoming!(b, { source: PLAYER, style: 'magic', damage: 30 }, r.ctx)).toBe(30);
    // Down to 60%: restored, and the north-east shadow can no longer be dispelled.
    r.ctx.damageNpc(b, b.hp - Math.floor((b.maxHp * THRESHOLDS[1]!) / 100), PLAYER);
    tick(r);
    expect(r.inst.state.phase).toBe(2);
    expect(r.emits.messages).toContain(MESSAGES.restored);
    const ne2 = r.inst.state.shadows.get(3)!;
    expect(r.inst.controller(ne2)!.modifyIncoming!(ne2, { source: PLAYER, style: 'magic', damage: 30 }, r.ctx)).toBe(0);
    const sw = r.inst.state.shadows.get(0)!;
    expect(r.inst.controller(sw)!.modifyIncoming!(sw, { source: PLAYER, style: 'magic', damage: 30 }, r.ctx)).toBe(30);
  });

  it('slams every live shadow quadrant after the charge; the dispelled quadrant is safe', () => {
    const r = start();
    toThreshold(r);
    const nw = r.inst.state.shadows.get(2)!;
    r.ctx.damageNpc(nw, nw.hp, PLAYER);
    r.inst.state.attackTick = 1e9;
    r.ctx.placePlayer(quadrantTile(2, 3, 3));
    const safe = run(r, SHADOW_CHARGE + 4);
    expect(hitsOn(safe, 'Akkha shadow slam')).toEqual([]);
    r.ctx.placePlayer(quadrantTile(0, 3, 3));
    const hit = run(r, SHADOW_CHARGE + 4);
    expect(hitsOn(hit, 'Akkha shadow slam').length).toBe(1);
  });
});

describe('memory blast', () => {
  it('glows from 4 ticks after the cast, 2 apart, blasts 2 after the last glow then every 4, and he returns 2 after', () => {
    const r = start();
    r.ctx.setNpcHp(r.inst.boss!, 350);
    practice(r, 'memory');
    until(r, () => r.inst.state.memory !== null, 5);
    const m = r.inst.state.memory!;
    expect(m.glows.length).toBe(4);
    for (let i = 1; i < m.glows.length; i++) expect([1, 2]).toContain(m.glows[i]! ^ m.glows[i - 1]!);
    const lastGlow = m.cast + MEMORY.firstGlow + 2 * 3;
    expect(m.blasts).toEqual([lastGlow + 2, lastGlow + 6, lastGlow + 10, lastGlow + 14]);
    expect(m.reappear).toBe(lastGlow + 16);
    until(r, () => r.engine.world.tick >= m.cast + MEMORY.gone + 1, 10);
    expect(r.inst.boss).toBeNull();
    // Stand in each glowing quadrant: no blast lands.
    const rs: TickReport[] = [];
    while (r.engine.world.tick < m.reappear + 1) {
      const now = r.engine.world.tick + 1;
      const i = m.blasts.findIndex((b) => now <= b + 2);
      if (i >= 0) r.ctx.placePlayer(quadrantTile(m.glows[i]!, 3, 3));
      rs.push(tick(r));
    }
    expect(hitsOn(rs, 'Akkha memory blast')).toEqual([]);
    expect(r.inst.boss).not.toBeNull();
    expect(r.inst.boss!.hp).toBe(350);
    expect(r.inst.state.attackTick).toBe(m.reappear + MEMORY.attackAfter);
  });

  it('hits once a blast for standing in a blasted quadrant', () => {
    const r = start();
    practice(r, 'memory');
    until(r, () => r.inst.state.memory !== null, 5);
    const m = r.inst.state.memory!;
    const rs = run(r, m.reappear - r.engine.world.tick);
    const unsafe = m.glows.filter((q) => q !== quadrantOf(PLAYER_START)).length;
    expect(hitsOn(rs, 'Akkha memory blast').length).toBe(unsafe);
  });

  it('runs the blasts two apart with Feeling Special, the first on the last glow', () => {
    const r = start({ special: true });
    practice(r, 'memory');
    until(r, () => r.inst.state.memory !== null, 5);
    const m = r.inst.state.memory!;
    const lastGlow = m.cast + MEMORY.firstGlow + 2 * 3;
    expect(m.blasts).toEqual([lastGlow, lastGlow + 2, lastGlow + 4, lastGlow + 6]);
  });
});

/**
 * Runs one memory blast: the player ends the first blast tick whose safe quadrant is not `q` in q, and every other blast
 * tick in its safe quadrant. A placement before tick t is the tile held at the end of t - 1, so it is made before the
 * blast tick and the tick after. Returns the reports and the tick the hit is read.
 */
function blastIn(r: Run, q: Quadrant): { rs: TickReport[]; hitTick: number } {
  r.ctx.setNpcHp(r.inst.boss!, Math.floor(r.inst.boss!.maxHp * 0.9));
  practice(r, 'memory');
  until(r, () => r.inst.state.memory !== null, 5);
  const m = r.inst.state.memory!;
  const i = m.glows.findIndex((g) => g !== q);
  const rs: TickReport[] = [];
  while (r.engine.world.tick < m.reappear) {
    const now = r.engine.world.tick + 1;
    const j = m.blasts.findIndex((b) => now <= b + 1);
    if (j === i && now >= m.blasts[i]!) r.ctx.placePlayer(quadrantTile(q, 1, 1));
    else if (j >= 0) r.ctx.placePlayer(quadrantTile(m.glows[j === i ? j + 1 : j] ?? m.glows[j]!, 1, 1));
    rs.push(tick(r));
  }
  return { rs, hitTick: m.blasts[i]! + 1 };
}

describe('hazards and their elements', () => {
  it('reads a blast the tick after it from the quadrant held at the end of the blast tick', () => {
    // ZebakLVL4-1: blast t2246 with the player ending it in the south-east, hit t2247 after stepping on.
    const r = start();
    const { rs, hitTick } = blastIn(r, 1);
    const h = hitsOn(rs, 'Akkha memory blast');
    expect(h.map((x) => x.tick)).toEqual([hitTick]);
    expect(r.emits.messages).toContain("You have been struck by lightning and can't use protection prayers!");
  });

  it('rolls the blast inside the recorded 30-41 at raid 380 path 5, and 9-14 unscaled', () => {
    const lo = (raid: string, path: string) => {
      const r = start({ other: raid, path, invincible: true }, 7);
      const { rs } = blastIn(r, 1);
      return hitsOn(rs, 'Akkha memory blast')[0]!.hit;
    };
    const a = lo('380', '5');
    expect(a.damage).toBeGreaterThanOrEqual(28);
    expect(a.damage).toBeLessThanOrEqual(44);
    const b = lo('0', '0');
    expect(b.damage).toBeGreaterThanOrEqual(9);
    expect(b.damage).toBeLessThanOrEqual(14);
  });

  it('drains every combat stat by 3 with a darkness hit, then 5 and 1 more a tick for four ticks', () => {
    const r = start();
    const { rs, hitTick } = blastIn(r, 3);
    const d = hitsOn(rs, 'Akkha darkness');
    expect(d.map((x) => [x.tick, x.hit.damage])).toEqual([1, 2, 3, 4].map((k) => [hitTick + k, 5]));
    const sk = r.engine.world.player.skills;
    for (const k of ['attack', 'strength', 'defence', 'ranged', 'magic'] as const) expect(sk[k].current).toBe(sk[k].base - 3 - 4);
    expect(r.emits.messages).toContain('You have been consumed by darkness!');
    expect(r.emits.log.filter((l) => l.prop === 'sound' && l.arg === SOUND.darkness).map((l) => l.tick)).toEqual([0, 1, 2, 3, 4].map((k) => hitTick + k));
  });

  it('sets the player alight: a 5 every 3 ticks from 2 after the hit, five times, out on the fifteenth', () => {
    const r = start();
    const { rs, hitTick } = blastIn(r, 2);
    const more = run(r, 20);
    const b = hitsOn([...rs, ...more], 'Akkha burn');
    expect(b.map((x) => [x.tick, x.hit.damage])).toEqual([0, 1, 2, 3, 4].map((k) => [hitTick + 2 + 3 * k, 5]));
    expect(r.emits.log.filter((l) => l.prop === 'spotAnim' && l.arg === SPOT.burning).map((l) => l.tick)).toEqual([0, 1, 2, 3, 4].map((k) => hitTick + 1 + 3 * k));
    expect(r.emits.log.find((l) => l.prop === 'sayPlayer')).toEqual({ tick: hitTick, prop: 'sayPlayer', arg: 'Argh! It burns!' });
    expect(r.emits.log.find((l) => l.prop === 'message' && l.arg === 'The fire around you goes out.')?.tick).toBe(hitTick + 15);
  });

  it('turns protection prayers off for 8 ticks with lightning', () => {
    const r = start();
    const { hitTick } = blastIn(r, 1);
    run(r, Math.max(0, hitTick + 1 - r.engine.world.tick - 1));
    while (r.engine.world.tick < hitTick + LIGHTNING_TICKS) {
      tick(r, [prayer('protect_from_magic')]);
      expect(r.engine.world.player.prayers.has('protect_from_magic')).toBe(false);
    }
    tick(r, [prayer('protect_from_magic')]);
    expect(r.engine.world.player.prayers.has('protect_from_magic')).toBe(true);
  });

  it('slows the player\'s attacks by a tick with ice until it melts', () => {
    const r = start();
    const { hitTick } = blastIn(r, 0);
    run(r, ICE.ticks + 2);
    const mods = r.emits.log.filter((l) => l.prop === 'modifyPlayer');
    expect(mods).toEqual([
      { tick: hitTick, prop: 'modifyPlayer', arg: { attackSpeedDelta: 1 } },
      { tick: hitTick + ICE.ticks, prop: 'modifyPlayer', arg: { attackSpeedDelta: 0 } },
    ]);
    expect(r.emits.messages).toContain('Your attacks have been slowed by some ice!');
    expect(r.emits.messages).toContain('The ice around you melts away.');
  });
});

describe('a recorded memory blast', () => {
  // replays/bosses/toa/OSRS-ZebakLVL4-1, official world, raid 380, Het path 5, Feeling Special (blasts 2 apart): cast
  // t2560, symbols SE NE NW SW SE NE (t2564 ... t2574), blasts t2574 ... t2584. The recorder's tile at the end of each
  // tick from the cast, and their hits: blast 41 (lightning) t2577, blast 38 (darkness) t2579, then 5 a tick t2580-2583.
  const END_TILES: readonly (readonly [number, number])[] = [
    ...Array(5).fill([3689, 5408]), [3687, 5408], [3685, 5408], [3683, 5408], ...Array(9).fill([3681, 5407]),
    [3681, 5408], [3681, 5408], [3680, 5408], [3680, 5407], [3680, 5407], [3681, 5407], [3681, 5408], [3681, 5408],
  ];

  it('hits on the recorded ticks, in the recorded quadrants, inside the recorded damage', () => {
    const r = start({ other: '360', path: '5', special: true, invincible: true }, 11);
    expect(r.inst.settings.raid).toBe(380);
    r.ctx.setNpcHp(r.inst.boss!, Math.floor(r.inst.boss!.maxHp * 0.9));
    r.inst.state.glowOrder = [1, 3, 2, 0, 1, 3];
    practice(r, 'memory');
    until(r, () => r.inst.state.memory !== null, 5);
    const cast = r.inst.state.memory!.cast;
    expect(r.inst.state.memory!.blasts).toEqual([14, 16, 18, 20, 22, 24].map((k) => cast + k));
    const rs: TickReport[] = [];
    for (let k = r.engine.world.tick - cast + 1; k < END_TILES.length; k++) {
      const [x, y] = END_TILES[k - 1]!;
      r.ctx.placePlayer({ x, y, plane: 1 });
      rs.push(tick(r));
    }
    const blasts = hitsOn(rs, 'Akkha memory blast');
    expect(blasts.map((h) => h.tick - cast)).toEqual([17, 19]);
    for (const h of blasts) {
      expect(h.hit.damage).toBeGreaterThanOrEqual(28);
      expect(h.hit.damage).toBeLessThanOrEqual(44);
    }
    expect(hitsOn(rs, 'Akkha darkness').map((h) => h.tick - cast)).toEqual([20, 21, 22, 23]);
    const msg = r.emits.log.filter((l) => l.prop === 'message');
    expect(msg.find((l) => l.arg === "You have been struck by lightning and can't use protection prayers!")?.tick).toBe(cast + 17);
    expect(msg.find((l) => l.arg === 'You have been consumed by darkness!')?.tick).toBe(cast + 19);
  });
});

describe('invocations', () => {
  it('casts the memory blast and the trailing orbs together with Double Trouble', () => {
    const r = start({ doubleTrouble: true });
    expect(r.inst.settings.raid).toBe(20);
    practice(r, 'trail');
    until(r, () => r.inst.state.memory !== null, 5);
    expect(r.inst.state.trailUntil).toBeGreaterThan(r.engine.world.tick);
  });

  it('leaves a second trail orb ahead of each step with Feeling Special', () => {
    const r = start({ special: true });
    practice(r, 'trail');
    until(r, () => r.inst.state.trailUntil > 0, 5);
    const cast = r.inst.state.trailUntil - TRAIL.until;
    until(r, () => r.engine.world.tick >= cast + TRAIL.from, 5);
    r.ctx.placePlayer(quadrantTile(1, 4, 4));
    tick(r);
    r.ctx.placePlayer(quadrantTile(1, 5, 4));
    run(r, 2);
    const at = (t: { x: number; y: number }) => r.inst.state.orbs.some((o) => o.npc.tile.x === t.x && o.npc.tile.y === t.y);
    expect(at(quadrantTile(1, 4, 4))).toBe(true);
    expect(at(quadrantTile(1, 6, 4))).toBe(true);
  });
});

describe('trailing orbs', () => {
  it('drops an orb on each tile left from 3 ticks after the cast, the tick after the step, for 7 ticks', () => {
    const r = start();
    practice(r, 'trail');
    until(r, () => r.inst.state.trailUntil > 0, 5);
    const cast = r.inst.state.trailUntil - TRAIL.until;
    until(r, () => r.engine.world.tick >= cast + TRAIL.from - 1, 5);
    const a = quadrantTile(1, 4, 4);
    const b = quadrantTile(1, 5, 4);
    r.ctx.placePlayer(a);
    tick(r);
    r.ctx.placePlayer(b);
    tick(r);
    tick(r);
    const orb = r.inst.state.orbs.find((o) => o.npc.tile.x === b.x && o.npc.tile.y === b.y) ?? r.inst.state.orbs.find((o) => o.npc.tile.x === a.x && o.npc.tile.y === a.y);
    expect(orb).toBeDefined();
    expect(orb!.npc.spawn.npcId).toBe(NPC.trailOrbs[1]);
    expect(orb!.until - orb!.npc.spawnTick).toBe(TRAIL.life);
  });

  it('explodes under a player who steps back onto it', () => {
    const r = start();
    practice(r, 'trail');
    until(r, () => r.inst.state.trailUntil > 0, 5);
    const cast = r.inst.state.trailUntil - TRAIL.until;
    until(r, () => r.engine.world.tick >= cast + TRAIL.from, 5);
    const a = quadrantTile(0, 4, 4);
    const b = quadrantTile(0, 5, 4);
    r.ctx.placePlayer(a);
    tick(r);
    r.ctx.placePlayer(b);
    run(r, 2);
    expect(r.inst.state.orbs.some((o) => o.npc.tile.x === a.x && o.npc.tile.y === a.y)).toBe(true);
    r.ctx.placePlayer(a);
    const rs = run(r, 3);
    expect(hitsOn(rs, 'Akkha trail orb').length).toBe(1);
  });
});

describe('final stand', () => {
  it('heals 20% two ticks on, appears in a corner with three shadows on the fifth, and fires orbs from the seventh every 3', () => {
    const r = start();
    const b = r.inst.boss!;
    practice(r, 'final');
    const t = r.engine.world.tick;
    expect(r.emits.messages).toContain(MESSAGES.finalStand);
    until(r, () => r.engine.world.tick >= t + FINAL.heal, 5);
    expect(b.hp).toBe(Math.floor((b.maxHp * FINAL.healPercent) / 100));
    until(r, () => r.engine.world.tick >= t + FINAL.appear, 5);
    expect(SHADOW_TILES.some((s) => s.x === b.tile.x && s.y === b.tile.y)).toBe(true);
    expect(r.inst.state.finalShadows.length).toBe(3);
    expect(r.inst.state.unstable.length).toBe(0);
    until(r, () => r.engine.world.tick >= t + FINAL.orbsFrom, 5);
    expect(r.inst.state.unstable.length).toBeGreaterThanOrEqual(FINAL.orbMin);
    const k = r.inst.controller(b)!;
    expect(k.modifyIncoming!(b, { source: PLAYER, style: 'ranged', damage: 30 }, r.ctx)).toBe(0);
    expect(k.modifyIncoming!(b, { source: PLAYER, style: 'melee', damage: 30 }, r.ctx)).toBe(30);
    for (const sh of r.inst.state.finalShadows) expect(sh.spawn.orientation).toBe(INWARD[quadrantOf(sh.tile)]);
  });

  it('takes no damage from the final stand seq through the heal', () => {
    const r = start();
    const b = r.inst.boss!;
    practice(r, 'final');
    const k = r.inst.controller(b)!;
    for (let i = 0; i <= FINAL.heal; i++) {
      expect(k.modifyIncoming!(b, { source: PLAYER, style: 'melee', damage: 30 }, r.ctx)).toBe(0);
      tick(r);
    }
    expect(k.modifyIncoming!(b, { source: PLAYER, style: 'melee', damage: 30 }, r.ctx)).toBe(30);
  });

  it('adds unstable orbs on the octagon rim, flies them straight inward and drops them 2 ticks after the last step', () => {
    expect(ORB_SPAWNS.length).toBe(56);
    for (const t of ORB_SPAWNS) expect(orbDirections(t.x, t.y).length).toBeGreaterThanOrEqual(2);
    // West edge: east, north-east, south-east; the south-west junction 3670,5404: east and north-east only.
    expect(orbDirections(3670, 5410).map(([dx, dy]) => `${dx},${dy}`).sort()).toEqual(['1,-1', '1,0', '1,1']);
    expect(orbDirections(3670, 5404).map(([dx, dy]) => `${dx},${dy}`).sort()).toEqual(['1,0', '1,1']);
    const r = start();
    practice(r, 'final');
    until(r, () => r.inst.state.unstable.length > 0, 12);
    const o = r.inst.state.unstable[0]!;
    const first = { ...o.npc.tile };
    expect(ORB_SPAWNS.some((t) => t.x === first.x && t.y === first.y)).toBe(true);
    // Out of every orb's path: the entrance, east of the octagon.
    r.ctx.placePlayer({ x: 3696, y: 5407, plane: 1 });
    const path: { x: number; y: number; tick: number }[] = [];
    let gone = -1;
    for (let i = 0; i < 40 && gone < 0; i++) {
      tick(r);
      if (!r.inst.state.unstable.includes(o)) gone = r.engine.world.tick;
      else if (path.length === 0 || path[path.length - 1]!.x !== o.npc.tile.x || path[path.length - 1]!.y !== o.npc.tile.y) path.push({ ...o.npc.tile, tick: r.engine.world.tick });
    }
    const last = path[path.length - 1]!;
    expect(gone - last.tick).toBe(2);
    expect(inOrbOctagon(last.x + o.dx, last.y + o.dy, 6)).toBe(false);
  });

  it('moves him to another corner after three landed hits', () => {
    const r = start();
    const b = r.inst.boss!;
    practice(r, 'final');
    run(r, FINAL.appear + 1);
    const from = { ...b.tile };
    for (let i = 0; i < 3; i++) r.ctx.damageNpc(b, 1, PLAYER);
    run(r, 2);
    expect(b.tile.x !== from.x || b.tile.y !== from.y).toBe(true);
    expect(SHADOW_TILES.some((s) => s.x === b.tile.x && s.y === b.tile.y)).toBe(true);
  });
});

describe('a full fight', () => {
  it('runs to a kill with the scythe preset, through the shadows, both specials and the final stand', () => {
    const lo = akkhaEncounter.info.presets[2]!;
    const r = start({ invincible: true }, 3, lo);
    let status: TickReport['status'] = 'running';
    const seen = new Set<string>();
    for (let i = 0; i < 6000 && status === 'running'; i++) {
      const st = r.inst.state;
      const p = r.engine.world.player;
      let target = r.inst.boss;
      if (st.final < 0 && st.phase > 0 && st.open === null) {
        target = [...st.shadows.entries()].find(([q, sh]) => !st.spent.has(q) && !sh.dead)?.[1] ?? null;
      } else if (st.final < 0 && st.open !== null && target) {
        const want = quadrantTile(st.open, 4, 4);
        if (quadrantOf(p.tile) !== st.open) r.ctx.placePlayer(want);
      }
      const packets: InputPacket[] = target && !target.dead && p.interaction?.npcIndex !== target.index ? [{ kind: 'opnpc', index: target.index, op: 2, t: 0, frameId: 0 }] : [];
      const rep = tick(r, packets);
      status = rep.status;
      if (st.memory) seen.add('memory');
      if (st.trailUntil > r.engine.world.tick) seen.add('trail');
      if (st.final >= 0) seen.add('final');
      if (st.phase >= 4) seen.add('shadows');
    }
    expect(status).toBe('won');
    expect([...seen].sort()).toEqual(['final', 'memory', 'shadows', 'trail']);
    // Every id the fight emitted is in its asset manifest.
    const m = akkhaEncounter.assets({});
    for (const id of r.emits.npcs) expect(m.npcs).toContain(id);
    for (const id of r.emits.seqs) expect(m.seqs).toContain(id);
    for (const id of r.emits.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.emits.sounds) expect(m.sounds).toContain(id);
    for (const id of r.emits.locs) expect(m.locs).toContain(id);
    expect(r.emits.locs.size).toBeGreaterThan(0);
  });

  it('kills a player who stands still without prayers at a high raid level', () => {
    const r = start({ other: '600', path: '6' }, 5);
    let status: TickReport['status'] = 'running';
    for (let i = 0; i < 2000 && status === 'running'; i++) status = tick(r).status;
    expect(status).toBe('lost');
  });

  it('lists every npc, seq, spotanim, sound and loc of the fight in its manifest', () => {
    const m = akkhaEncounter.assets({});
    expect(m.npcs).toContain(akkhaEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(akkhaEncounter.regions({}));
    for (const s of akkhaEncounter.info.showcase!.seqs) expect(m.seqs).toContain(s);
  });
});
