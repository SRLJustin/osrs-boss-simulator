// The Maiden of Sugadinti on the real engine over a mask of the room (docs/bosses/maiden.md 1): each recorded timing
// pinned, the Matomenos, blood spots, spawns and trails, a kill and a death.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcController, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  BLOOD_PROJ, CENTRE, DEATH, FIRST_ATTACK, LOC, MAIDEN_TILE, NPC, NYLO_HP, NYLO_TILES, PLANE, PLAYER_START, ROOM, SEQ, SOUND, SPOT, SPOT_LIFE, START_HP,
  TRAIL_LIFE, attackHitDelay, attackMax, cheb, inRoom, landDelay, nyloCount, spotMax, tornadoEnd, underMaiden,
} from './data';
import { createFight, type MaidenInstance } from './fight';
import { maidenEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The floor and her 6x6 blocked (map dump of region 12613 plane 0, maiden.md 1). */
function room() {
  const m = createCollisionMap(3136, 4416, 64, 64);
  for (let y = 4416; y < 4480; y++) {
    for (let x = 3136; x < 3200; x++) {
      const p = T(x, y);
      if (!inRoom(p) || underMaiden(p)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'projectile', 'projectileToTile', 'mapAnim', 'spotAnim', 'soundAt', 'sound', 'heal', 'queueHit', 'addLoc', 'removeLoc', 'spawnNpc', 'despawnNpc', 'transformNpc', 'message', 'drainPrayer']);

function recording(c: EncounterContext, log: Call[]): EncounterContext {
  return new Proxy(c, {
    get(target, k) {
      const v = Reflect.get(target, k) as unknown;
      if (typeof v !== 'function') return v;
      const f = (v as (...a: unknown[]) => unknown).bind(target);
      return LOGGED.has(String(k)) ? (...a: unknown[]) => (log.push({ tick: target.now, fn: String(k), args: a }), f(...a)) : f;
    },
  });
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: MaidenInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...maidenEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(recording(c, calls));
      const wrap = (ctl: NpcController | undefined): NpcController | undefined =>
        ctl && {
          tick: (n, cc) => ctl.tick(n, recording(cc, calls)),
          onHit: (n, d, b, cc, s) => ctl.onHit?.(n, d, b, recording(cc, calls), s),
          onDeath: (n, cc) => ctl.onDeath?.(n, recording(cc, calls)),
          modifyIncoming: ctl.modifyIncoming && ((n, h, cc) => ctl.modifyIncoming!(n, h, recording(cc, calls))),
        };
      return {
        onTickStart: (cc) => inst.onTickStart!(recording(cc, calls)),
        controller: (n) => wrap(inst.controller(n)),
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, recording(cc, calls)),
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, calls, s: () => inst.state, heal, inst: () => inst, ctx: () => ctx };
}

type Run = ReturnType<typeof start>;
let pt = 0;
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });
const attack = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index, op: 2 });
const prayer = (): InputPacket => ({ t: pt++, frameId: 0, kind: 'prayer', prayer: 'protect_from_magic' });

function runUntil(r: Run, until: () => boolean, max: number, each?: (next: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < max && !until(); i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const runN = (r: Run, n: number, each?: (next: number) => InputPacket[]) => {
  const end = r.engine.world.tick + n;
  return runUntil(r, () => r.engine.world.tick >= end, n, each);
};
/** A melee player on her east side: steps to a clean melee tile off spots and trails, attacks every 5 ticks. */
const MELEE: readonly Tile[] = [T(3168, 4446), T(3168, 4448), T(3168, 4445), T(3168, 4447), T(3168, 4449), T(3168, 4444)];
function fighter(r: Run): (t: number) => InputPacket[] {
  return (t) => {
    const s = r.s();
    const boss = s.boss;
    const p = r.engine.world.player.tile;
    const bad = (q: Tile) => s.spots.some((sp) => sp.tile.x === q.x && sp.tile.y === q.y && sp.land + SPOT_LIFE >= t) || s.trails.has(`${q.x},${q.y}`);
    if (t === 1 || bad(p)) {
      const to = MELEE.find((q) => !bad(q));
      if (to && (to.x !== p.x || to.y !== p.y)) return [walk(to.x, to.y)];
    }
    return boss && !boss.dead && t % 5 === 0 ? [attack(boss.index)] : [];
  };
}
const SCYTHE = () => loadout({ equipment: { weapon: { id: 22325, qty: 1 } }, styleIndex: 1 });

const practice = (r: Run, id: string) => r.inst().practice!(id, recording(r.ctx(), r.calls));

const of = (r: Run, fn: string) => r.calls.filter((c) => c.fn === fn);
const seqTicks = (r: Run, seq: number) => of(r, 'playSeq').filter((c) => c.args[1] === seq).map((c) => c.tick);
const logOf = (r: Run, what: string) => r.s().log.filter((l) => l.what === what);
const hitsOnPlayer = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));
const live = (r: Run, id: number) => r.engine.world.npcs.filter((n) => !n.dead && n.spawn.npcId === id);

describe('Maiden: the room and her attack (maiden.md 1, 3)', () => {
  it('starts with her at full scaled hp and you inside the barrier', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const boss = r.s().boss!;
    expect(boss.tile).toEqual(MAIDEN_TILE);
    expect(boss.spawn.npcId).toBe(NPC.Normal.f100);
    expect(boss.hp).toBe(2625);
    expect(START_HP).toEqual([2625, 2625, 2625, 3062, 3500]);
    expect(start({ party: '5-man' }).s().boss!.hp).toBe(3500);
  });

  it('attacks first at +7, then every 10 ticks', () => {
    const r = start();
    const t0 = r.engine.world.tick;
    runN(r, 61);
    const ticks = r.s().log.filter((l) => l.what === 'attack' || l.what === 'blood').map((l) => l.tick - t0);
    expect(ticks).toEqual([FIRST_ATTACK, 17, 27, 37, 47, 57]);
  });

  it('never throws blood in the two slots after a throw; about 1 in 3 slots otherwise', () => {
    let eligible = 0, throws = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start({}, seed);
      runN(r, 600);
      const kinds = r.s().log.filter((l) => l.what === 'attack' || l.what === 'blood').map((l) => l.what);
      let cool = 0;
      for (const k of kinds) {
        if (cool > 0) {
          expect(k).toBe('attack');
          cool--;
          continue;
        }
        eligible++;
        if (k === 'blood') (throws++, (cool = 2));
      }
    }
    expect(throws / eligible).toBeGreaterThan(0.25);
    expect(throws / eligible).toBeLessThan(0.45);
  });

  it('the tornado flies 109 -> 109 + 10 per tile, its sound waits for the end, the hit lands at end / 30', () => {
    expect([3, 4, 5, 6, 7, 8, 9, 11].map(tornadoEnd)).toEqual([139, 149, 159, 169, 179, 189, 199, 219]);
    expect([3, 4, 5, 6, 7, 8, 9, 11].map(attackHitDelay)).toEqual([4, 4, 5, 5, 5, 6, 6, 7]);
    const r = start({}, 2);
    runUntil(r, () => cheb(r.engine.world.player.tile, T(3172, 4446)) === 0, 20, (t) => (t === 1 ? [walk(3172, 4446)] : []));
    runN(r, 30);
    const shots = of(r, 'projectile').map((c) => c.args[0] as { spotAnimId: number; startCycle: number; endCycle: number }).filter((x) => x.spotAnimId === SPOT.tornado);
    expect(shots.length).toBeGreaterThan(0);
    expect(shots.at(-1)).toMatchObject({ startCycle: 109, endCycle: tornadoEnd(7) });
    expect(of(r, 'soundAt').filter((c) => c.args[1] === SOUND.attack).at(-1)!.args[3]).toBe(tornadoEnd(7));
    for (const tile of [T(3168, 4446), T(3172, 4446), T(3178, 4446)]) {
      const r = start({}, 2);
      runUntil(r, () => cheb(r.engine.world.player.tile, tile) === 0, 20, (t) => (t === 1 ? [walk(tile.x, tile.y)] : []));
      const rs = runN(r, 80);
      const last = r.engine.world.tick;
      const attacks = logOf(r, 'attack').filter((l) => l.target === 0 && l.tick + attackHitDelay(cheb(CENTRE, tile)) <= last);
      const hits = hitsOnPlayer(rs, 'The Maiden of Sugadinti magic').map((h) => h.tick);
      expect(attacks.length).toBeGreaterThan(2);
      for (const a of attacks) expect(hits).toContain(a.tick + attackHitDelay(cheb(CENTRE, tile)));
    }
  });

  it('max 36 (+3.5 per Matomenos that reached her), Protect from Magic rolls half, no tick-eating cap', () => {
    expect(attackMax(0)).toBe(36);
    expect(attackMax(4)).toBe(50);
    const r = start();
    runN(r, 20);
    const spec = of(r, 'queueHit').map((c) => c.args[0] as { label: string; maxHit: number; prayed?: { maxHit: number }; capped: boolean; style: string })
      .find((h) => h.label === 'The Maiden of Sugadinti magic')!;
    expect(spec).toMatchObject({ maxHit: 36, prayed: { maxHit: 18 }, blockedByPrayer: true, capped: false, style: 'magic' });
  });

  it('prayed, no hit above 18; unprayed hits go above it', () => {
    const r = start({}, 3);
    const pp = r.engine.world.player as unknown as { prayerPoints: number };
    const rs = runN(r, 600, (t) => ((pp.prayerPoints = 99), t === 1 ? [prayer()] : []));
    const prayed = hitsOnPlayer(rs, 'The Maiden of Sugadinti magic').map((h) => h.damage);
    expect(prayed.length).toBeGreaterThan(20);
    expect(Math.max(...prayed)).toBeLessThanOrEqual(18);
    const r2 = start({}, 3);
    const open = hitsOnPlayer(runN(r2, 600), 'The Maiden of Sugadinti magic').map((h) => h.damage);
    expect(Math.max(...open)).toBeGreaterThan(18);
    expect(Math.max(...open)).toBeLessThanOrEqual(36);
  });

  it('with teammates closer to her, the tornado goes to them', () => {
    const r = start({ party: 'Trio' }, 1);
    const rs = runN(r, 80);
    expect(logOf(r, 'attack').every((l) => l.target !== 0)).toBe(true);
    expect(hitsOnPlayer(rs, 'The Maiden of Sugadinti magic')).toEqual([]);
  });
});

describe('Maiden: blood (maiden.md 4)', () => {
  /** Force a throw and return its tick. */
  const forceThrow = (r: Run): number => {
    practice(r, 'blood');
    runUntil(r, () => logOf(r, 'blood').length > 0, 30);
    return logOf(r, 'blood')[0]!.tick;
  };

  it('solo: one at your tile (start 20) and two within 2 of you (start 45), end + 15 per tile from her centre', () => {
    const r = start({}, 4);
    const t = forceThrow(r);
    const shots = of(r, 'projectileToTile').filter((c) => c.tick === t).map((c) => c.args[0] as { targetTile: Tile; startCycle: number; endCycle: number; spotAnimId: number });
    expect(shots).toHaveLength(3);
    const me = r.engine.world.player.tile;
    const d = cheb(CENTRE, me);
    expect(shots[0]).toMatchObject({ targetTile: { x: me.x, y: me.y }, startCycle: 20, endCycle: 20 + 15 * d, spotAnimId: SPOT.bloodProj });
    for (const x of shots.slice(1)) {
      expect(x.startCycle).toBe(45);
      expect(x.endCycle).toBe(45 + 15 * d);
      expect(cheb(x.targetTile, me)).toBeLessThanOrEqual(2);
    }
    // Spot gfx and the landing sound wait for the end of each flight.
    expect(of(r, 'mapAnim').filter((c) => c.tick === t).map((c) => [c.args[1], c.args[3]])).toEqual(shots.map((x) => [SPOT.bloodSpot, x.endCycle]));
    expect(of(r, 'soundAt').filter((c) => c.tick === t && c.args[1] === SOUND.splat)).toHaveLength(3);
    expect(BLOOD_PROJ.perTile).toBe(15);
  });

  it('a party throw is one per player plus two round one random player, flying for that player\'s distance', () => {
    const anchors = new Set<number>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = start({ party: '4-man' }, seed);
      const t = forceThrow(r);
      const shots = of(r, 'projectileToTile').map((c) => ({ tick: c.tick, ...(c.args[0] as { spotAnimId: number; targetTile: Tile; startCycle: number; endCycle: number }) }))
        .filter((x) => x.tick === t && x.spotAnimId === SPOT.bloodProj);
      expect(shots).toHaveLength(6);
      const main = shots.filter((x) => x.startCycle === 20);
      const extras = shots.filter((x) => x.startCycle === 45);
      expect(main).toHaveLength(4);
      const fits = main.filter((m) => extras.every((x) => cheb(x.targetTile, m.targetTile) <= 2 && x.endCycle === 45 + 15 * cheb(CENTRE, m.targetTile)));
      expect(fits.length).toBeGreaterThan(0);
      anchors.add(logOf(r, 'blood')[0]!.target!);
    }
    expect(anchors.size).toBeGreaterThan(1);
  });

  it('standing on a spot hurts from its landing tick through +10, heals her the same and drains prayer', () => {
    const r = start({}, 4);
    const t = forceThrow(r);
    const d = cheb(CENTRE, r.engine.world.player.tile);
    const land = t + landDelay(20 + 15 * d);
    const rs = runN(r, land - t + SPOT_LIFE + 4);
    const hits = hitsOnPlayer(rs, 'Blood spot');
    expect(hits.map((h) => h.tick)).toEqual(Array.from({ length: SPOT_LIFE + 1 }, (_, i) => land + i));
    for (const h of hits) {
      expect(h.damage).toBeGreaterThanOrEqual(5);
      expect(h.damage).toBeLessThanOrEqual(spotMax(0));
    }
    const heals = of(r, 'heal').filter((c) => c.tick >= land && c.tick <= land + SPOT_LIFE).map((c) => c.args[1]);
    expect(heals).toEqual(hits.map((h) => h.damage));
    expect(of(r, 'drainPrayer').length).toBe(hits.length);
  });

  it('stepping off before it lands takes no hit', () => {
    const r = start({}, 4);
    practice(r, 'blood');
    runUntil(r, () => logOf(r, 'blood').length > 0, 30);
    const rs = runN(r, 15, (t) => (t === r.engine.world.tick + 1 ? [walk(3180, 4440)] : []));
    expect(hitsOnPlayer(rs, 'Blood spot')).toEqual([]);
  });

  it('a spawn appears on a spot 10 ticks after it lands and leaves a trail that goes 29 ticks later', () => {
    let found = false;
    for (let seed = 1; seed < 60 && !found; seed++) {
      const r = start({}, seed);
      practice(r, 'blood');
      runUntil(r, () => logOf(r, 'blood').length > 0, 30);
      const t = logOf(r, 'blood')[0]!.tick;
      const shots = of(r, 'projectileToTile').filter((c) => c.tick === t).map((c) => c.args[0] as { targetTile: Tile; endCycle: number });
      runN(r, 40, (n) => (n === t + 1 ? [walk(3180, 4440)] : []));
      const sp = logOf(r, 'spawn')[0];
      if (!sp) continue;
      found = true;
      const shot = shots.find((x) => x.targetTile.x === sp.tile!.x && x.targetTile.y === sp.tile!.y)!;
      expect(sp.tick).toBe(t + landDelay(shot.endCycle) + 10);
      const trail = of(r, 'addLoc').filter((c) => (c.args[0] as { id: number }).id === LOC.trail)[0]!;
      expect(trail.tick).toBe(sp.tick + 1);
      expect((trail.args[0] as { tile: Tile }).tile).toMatchObject({ x: sp.tile!.x, y: sp.tile!.y });
      runN(r, TRAIL_LIFE + 2);
      const gone = of(r, 'removeLoc').filter((c) => (c.args[0] as Tile).x === sp.tile!.x && (c.args[0] as Tile).y === sp.tile!.y).map((c) => c.tick);
      expect(gone[0]).toBe(trail.tick + TRAIL_LIFE);
    }
    expect(found).toBe(true);
  });

  it('Hard Mode: trails stay and the spawns take no damage', () => {
    for (let seed = 1; seed < 60; seed++) {
      const r = start({ mode: 'Hard' }, seed);
      practice(r, 'blood');
      runUntil(r, () => logOf(r, 'blood').length > 0, 30);
      const t = logOf(r, 'blood')[0]!.tick;
      runN(r, 60, (n) => (n === t + 1 ? [walk(3180, 4440)] : []));
      if (!logOf(r, 'spawn').length) continue;
      expect(of(r, 'removeLoc')).toEqual([]);
      expect(r.s().trails.size).toBeGreaterThan(0);
      const spawn = live(r, NPC.Hard.spawn)[0]!;
      expect(spawn.hp).toBe(120);
      const ctl = r.inst().controller(spawn)!;
      expect(ctl.modifyIncoming!(spawn, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 40 }, r.ctx())).toBe(0);
      return;
    }
    throw new Error('no spawn in 60 seeds');
  });
});

describe('Maiden: the Nylocas Matomenos (maiden.md 5)', () => {
  it('at 70%: her form changes and two per player spawn on the wall tiles (ten in Hard Mode)', () => {
    const r = start({}, 1);
    practice(r, 'p70');
    runN(r, 1);
    expect(r.s().boss!.spawn.npcId).toBe(NPC.Normal.f70);
    const nylos = live(r, NPC.Normal.nylo);
    expect(nylos).toHaveLength(2);
    for (const n of nylos) {
      expect(NYLO_TILES.some((p) => p.x === n.spawn.tile.x && p.y === n.spawn.tile.y)).toBe(true);
      expect(n.maxHp).toBe(NYLO_HP[0]);
    }
    expect(nyloCount('Normal', 4)).toBe(8);
    expect(nyloCount('Normal', 5)).toBe(10);
    expect(nyloCount('Hard', 1)).toBe(10);
    const h = start({ mode: 'Hard' }, 1);
    practice(h, 'p70');
    expect(live(h, NPC.Hard.nylo)).toHaveLength(10);
    expect(live(h, NPC.Hard.nylo).map((n) => `${n.tile.x},${n.tile.y}`).sort()).toEqual(NYLO_TILES.map((p) => `${p.x},${p.y}`).sort());
  });

  it('they walk a tile a tick straight at her; touching her, they heal 2 x their hp the next tick and go 2 later', () => {
    const r = start({ mode: 'Hard' }, 1);
    practice(r, 'p70');
    const sp = r.engine.world.tick;
    const ne = live(r, NPC.Hard.nylo).find((n) => n.tile.x === 3185 && n.tile.y === 4454)!;
    const path: string[] = [];
    const arrived = () => ne.tile.x === 3168 && ne.tile.y === 4444;
    runUntil(r, arrived, 40, () => (path.push(`${ne.tile.x},${ne.tile.y}`), []));
    // Recorded TOB-1 t468-486: 10 diagonal steps to y 4444, then west to x 3168 at +17, healing at +18.
    expect(r.engine.world.tick - sp).toBe(17);
    expect(path.slice(0, 3)).toEqual(['3185,4454', '3184,4453', '3183,4452']);
    runN(r, 1);
    const reach = logOf(r, 'reach').filter((l) => l.tick - sp === 18 && l.tile!.x === 3168 && l.tile!.y === 4444);
    expect(reach.length).toBeGreaterThan(0);
    const heals = of(r, 'heal').filter((c) => c.tick === sp + 18).map((c) => c.args[1]);
    expect(heals).toContain(2 * NYLO_HP[0]!);
    runN(r, 3);
    expect(of(r, 'despawnNpc').some((c) => c.tick === sp + 20)).toBe(true);
    expect(r.s().reached).toBeGreaterThan(0);
  });

  it('a reached Matomenos raises her max hit and her spot damage', () => {
    const r = start({ mode: 'Hard' }, 1);
    practice(r, 'p70');
    runUntil(r, () => r.s().reached > 0, 40);
    const k = r.s().reached;
    runN(r, 12);
    const spec = of(r, 'queueHit').map((c) => c.args[0] as { label: string; maxHit: number; prayerTick: number }).filter((h) => h.label === 'The Maiden of Sugadinti magic').at(-1);
    if (spec) expect(spec.maxHit).toBeGreaterThanOrEqual(attackMax(k));
    expect(spotMax(k)).toBe(10 + 2 * k);
  });

  it('Hard Mode: an attack a tick faster per Matomenos that reached her', () => {
    const r = start({ mode: 'Hard' }, 1);
    practice(r, 'p70');
    runUntil(r, () => r.s().reached > 0, 40);
    runN(r, 60);
    const k = Math.min(r.s().reached, 5);
    const at = r.s().log.filter((l) => l.what === 'attack' || l.what === 'blood').map((l) => l.tick);
    expect(at.at(-1)! - at.at(-2)!).toBe(10 - k);
  });

  it('an Ice Barrage freezes one in place', () => {
    const lo = loadout({ spellbook: 'ancient', equipment: { weapon: { id: 28262, qty: 1 } }, runePouch: [560, 565, 555].map((id) => ({ id, qty: 1000 })) });
    for (let seed = 1; seed < 30; seed++) {
      const r = start({ party: 'Solo' }, seed, lo);
      practice(r, 'p70');
      const nylo = live(r, NPC.Normal.nylo)[0]!;
      const rs = runN(r, 1, () => [{ t: pt++, frameId: 0, kind: 'cast', spell: 4651, index: nylo.index }]);
      runN(r, 4);
      void rs;
      const before = { ...nylo.tile };
      runN(r, 6);
      if (nylo.dead || nylo.tile.x !== before.x || nylo.tile.y !== before.y) continue;
      expect(nylo.tile).toEqual(before);
      return;
    }
    throw new Error('never froze in 30 seeds');
  });

  it('teammates kill their own Matomenos 10 ticks after the spawn; yours are left', () => {
    const r = start({ party: 'Trio' }, 1);
    practice(r, 'p70');
    expect(live(r, NPC.Normal.nylo)).toHaveLength(6);
    runN(r, 11);
    expect(live(r, NPC.Normal.nylo).length).toBeLessThanOrEqual(2);
  });
});

describe('Maiden: thresholds, death and the full fight (maiden.md 5, 6)', () => {
  it('70 / 50 / 30% change her form in order as her hp drops', () => {
    const r = start({}, 1);
    practice(r, 'p50');
    runN(r, 1);
    expect(r.s().boss!.spawn.npcId).toBe(NPC.Normal.f50);
    expect(r.s().form).toBe(2);
    practice(r, 'p30');
    runN(r, 1);
    expect(r.s().boss!.spawn.npcId).toBe(NPC.Normal.f30);
  });

  it('dies: dying form now, 8093 +1, 8094 and the second form +4, gone with her remains +8', () => {
    const r = start({ invincible: true }, 1, SCYTHE());
    practice(r, 'p30');
    runUntil(r, () => r.s().phase === 'gone', 2000, fighter(r));
    const d = r.s().deathTick;
    expect(seqTicks(r, SEQ.deathA)).toEqual([d + DEATH.seqA]);
    expect(seqTicks(r, SEQ.deathB)).toEqual([d + DEATH.formB]);
    const forms = of(r, 'transformNpc').filter((c) => c.tick >= d).map((c) => [c.tick - d, (c.args[1] as { npcId: number }).npcId]);
    expect(forms).toEqual([[0, NPC.Normal.dyingA], [4, NPC.Normal.dyingB]]);
    const remains = of(r, 'addLoc').find((c) => (c.args[0] as { id: number }).id === LOC.remains)!;
    expect(remains.tick).toBe(d + DEATH.gone);
    expect(of(r, 'message').some((c) => String(c.args[0]).startsWith("Wave 'The Maiden of Sugadinti' (Normal Mode) complete!"))).toBe(true);
  });

  it('a solo scythe kill from the start: three spawns of two, then her death', () => {
    const r = start({ invincible: true }, 5, SCYTHE());
    const reps = runUntil(r, () => r.s().phase === 'gone', 3000, fighter(r));
    expect(reps.at(-1)!.status).toBe('won');
    expect(r.s().log.filter((l) => l.what === 'nylos').map((l) => l.target)).toEqual([2, 2, 2]);
    expect(logOf(r, 'death')).toHaveLength(1);
  });

  it('with Invincible off and no food, she kills you', () => {
    const r = start({}, 1);
    const reps = runUntil(r, () => r.engine.world.player.dead, 3000, undefined, false);
    expect(r.engine.world.player.dead).toBe(true);
    expect(reps.length).toBeLessThan(3000);
  });
});

describe('Maiden: the encounter module', () => {
  it('presets carry 28 slots with the Ancient spellbook; showcase seqs are hers', () => {
    for (const p of maidenEncounter.info.presets) {
      expect(p.inventory).toHaveLength(28);
      expect(p.spellbook).toBe('ancient');
    }
    expect(maidenEncounter.info.showcase!.seqs).toEqual([SEQ.attack, SEQ.blood]);
    expect(maidenEncounter.info.tags).not.toContain('Unfinished');
  });

  it('the manifest holds every id the fight emits', () => {
    const opts: Record<string, string>[] = [{}, { mode: 'Hard', party: '5-man' }];
    for (const o of opts) {
      const m = maidenEncounter.assets(o);
      const r = start({ invincible: true, ...o }, 5, SCYTHE());
      practice(r, 'blood');
      runUntil(r, () => r.s().phase === 'gone', 3000, fighter(r));
      expect(r.s().phase).toBe('gone');
      for (const c of of(r, 'playSeq')) expect(m.seqs).toContain(c.args[1]);
      for (const c of [...of(r, 'projectile'), ...of(r, 'projectileToTile')]) expect(m.spotAnims).toContain((c.args[0] as { spotAnimId: number }).spotAnimId);
      for (const c of of(r, 'mapAnim')) expect(m.spotAnims).toContain(c.args[1]);
      for (const c of of(r, 'soundAt')) expect(m.sounds).toContain(c.args[1]);
      for (const c of of(r, 'addLoc')) expect(m.locs).toContain((c.args[0] as { id: number }).id);
      for (const c of of(r, 'spawnNpc')) expect(m.npcs).toContain((c.args[0] as { npcId: number }).npcId);
      for (const c of of(r, 'transformNpc')) expect(m.npcs).toContain((c.args[1] as { npcId: number }).npcId);
      for (const n of r.engine.world.npcs) {
        expect(m.seqs).toContain(n.spawn.standSeq);
        expect(m.seqs).toContain(n.spawn.walkSeq);
      }
    }
    expect(maidenEncounter.assets({}).regions).toEqual([12613]);
    expect(ROOM.x0).toBe(3161);
  });
});
