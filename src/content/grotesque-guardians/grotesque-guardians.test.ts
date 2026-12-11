// The Grotesque Guardians on the real engine over the roof's floor (docs/bosses/grotesque-guardians.md): each timing
// of data.ts pinned, the four phases in order, the manifest holding every emitted id, a kill and a death.

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcState, type TickReport, type Tile,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ABSORB, ATTACK_SPEED, DAWN_DIES, DAWN_ORB, DAWN_SEQ, DUSK_DIES, DUSK_ORB, DUSK_SEQ, FLY_AWAY, FORCEFIELD, LIGHTNING, NPC,
  ORB, P1, P2, P3, P4, PHASE_HP, PLAYER_START, PRISON, PRISON_BOX, RETURN, ROCK, ROOM, SIZE, SPAWN, SPOT, STONE, orbFlight,
  rockLand, sphereEnd, stoneLand, stoneShadow,
} from './data';
import { createFight, knockDir, type GuardiansInstance } from './fight';

const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
import { grotesqueGuardiansEncounter as enc } from '.';

/** The roof [MAP: region 6727 plane 0]: the 16 x 16 square; everything else blocked. */
function roof() {
  const m = createCollisionMap(1664, 4544, 64, 64);
  for (let y = 4544; y < 4608; y++) {
    for (let x = 1664; x < 1728; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, 0, Collision.Object);
    }
  }
  return m;
}

const BOWFA = loadout({ equipment: { weapon: { id: 25865, qty: 1 } } });

interface Emit { readonly tick: number; readonly kind: string; readonly id: number; readonly a?: number; readonly b?: number; readonly tile?: Tile }

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = BOWFA) {
  let inst!: GuardiansInstance;
  let ctx!: EncounterContext;
  const emits: Emit[] = [];
  const wrap = (c: EncounterContext) => {
    const k = c as unknown as Record<string, (...a: unknown[]) => unknown>;
    const now = () => c.world.tick;
    const spy = (name: string, f: (...a: never[]) => Omit<Emit, 'tick' | 'kind'>) => {
      const orig = k[name]!.bind(c);
      k[name] = (...a: unknown[]) => { emits.push({ tick: now(), kind: name, ...f(...(a as never[])) }); return orig(...a); };
    };
    spy('playSeq', (_r: unknown, id: number) => ({ id }));
    spy('spotAnim', (_r: unknown, id: number) => ({ id }));
    spy('mapAnim', (tile: Tile, id: number, h: number, d?: number) => ({ id, tile, a: h, b: d ?? 0 }));
    spy('projectile', (p: { spotAnimId: number; startCycle: number; endCycle: number }) => ({ id: p.spotAnimId, a: p.startCycle, b: p.endCycle }));
    spy('projectileToTile', (p: { spotAnimId: number; startCycle: number; endCycle: number; targetTile: Tile }) => ({ id: p.spotAnimId, a: p.startCycle, b: p.endCycle, tile: p.targetTile }));
    spy('soundAt', (tile: Tile, id: number, range: number, d?: number) => ({ id, tile, a: range, b: d ?? 0 }));
    spy('sound', (id: number) => ({ id }));
    spy('addLoc', (l: { id: number; tile: Tile }) => ({ id: l.id, tile: l.tile }));
    spy('transformNpc', (_n: unknown, f: { npcId?: number }) => ({ id: f.npcId ?? -1 }));
    spy('spawnNpc', (sp: { npcId: number }) => ({ id: sp.npcId }));
    spy('placePlayer', (tile: Tile) => ({ id: 0, tile }));
    spy('holdPlayer', (until: number, stun: boolean) => ({ id: until, a: stun ? 1 : 0 }));
    spy('forceMovePlayer', (tile: Tile, d: number, dur: number, o?: { seq?: number; lockUntil?: number }) =>
      ({ id: o?.seq ?? -1, tile, a: dur, b: o?.lockUntil ?? -1 }));
    spy('sayPlayer', () => ({ id: 0 }));
    spy('message', () => ({ id: 0 }));
  };
  const e: Encounter = { ...enc, create: (c) => { ctx = c; wrap(c); inst = createFight(c); return inst; } };
  const engine = createEngine();
  engine.start({ encounter: e, options: { invincible: true, ...options }, loadout: lo, collision: roof(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, emits, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
const tick = (r: Run) => r.engine.world.tick;
const seqs = (r: Run, id: number) => r.emits.filter((x) => x.kind === 'playSeq' && x.id === id).map((x) => x.tick);
const forms = (r: Run, id: number) => r.emits.filter((x) => (x.kind === 'transformNpc' || x.kind === 'spawnNpc') && x.id === id).map((x) => x.tick);
const playerHits = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((ev): ev is Extract<CombatEvent, { kind: 'hit' }> => ev.kind === 'hit' && ev.target.kind === 'player' && ev.label === label);
/** Damage a guardian through onHit (the wrapped hook path), as a player hit would land. */
const damage = (r: Run, n: NpcState, amount: number) => r.ctx().damageNpc(n, amount, { kind: 'player', pid: 0 });

/** Run until the predicate holds (or n ticks). */
function until(r: Run, pred: () => boolean, n = 200, each?: (tick: number) => InputPacket[]) {
  for (let i = 0; i < n && !pred(); i++) runN(r, 1, each);
  expect(pred()).toBe(true);
}

describe('grotesque guardians: phase 1', () => {
  it('starts with both on their recorded tiles, the player by the bell', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.s().dusk!.tile).toEqual(SPAWN.dusk);
    expect(r.s().dawn!.tile).toEqual(SPAWN.dawn);
    expect(r.s().dusk!.spawn.size).toBe(SIZE.small);
    expect(r.s().dawn!.spawn.flying).toBe(true);
  });

  it("Dawn attacks first on +3, then every 6 ticks", () => {
    const r = start();
    runN(r, 40);
    const t = r.s().attacks.filter((a) => a.who === 'dawn').map((a) => a.tick);
    expect(t[0]).toBe(P1.dawnFirst);
    for (let i = 1; i < t.length; i++) expect(t[i]! - t[i - 1]!).toBe(ATTACK_SPEED);
  });

  it('Dusk walks in from +3, five steps to (1694, 4578), slashes on +8, then every 6 ticks', () => {
    const r = start();
    // The recorded quick-start tile north of his path (1697, 4582).
    r.ctx().placePlayer({ x: 1697, y: 4582, plane: 0 });
    r.ctx().holdPlayer(200, false);
    runN(r, P1.duskFirstStep - 1);
    expect(r.s().dusk!.tile).toEqual(SPAWN.dusk);
    runN(r, 1);
    expect(r.s().dusk!.tile).not.toEqual(SPAWN.dusk);
    runN(r, 50);
    const t = r.s().attacks.filter((a) => a.who === 'dusk').map((a) => a.tick);
    expect(t[0]).toBe(8);
    expect(r.s().dusk!.tile).toEqual({ x: 1694, y: 4578, plane: 0 });
    expect(t.length).toBeGreaterThan(3);
    for (let i = 1; i < t.length; i++) expect(t[i]! - t[i - 1]!).toBe(ATTACK_SPEED);
    expect(seqs(r, DUSK_SEQ.slash).length).toBe(t.length);
  });

  it('the ranged attack is two orbs at cycles 30 and 60 with one flight, landing on cast + floor(end / 30)', () => {
    const r = start({}, 3);
    const rs = runN(r, 60);
    const orbs = r.emits.filter((x) => x.kind === 'projectile' && x.id === SPOT.orb);
    expect(orbs.length).toBeGreaterThan(1);
    const first = orbs[0]!;
    const pair = orbs.filter((o) => o.tick === first.tick);
    expect(pair.map((o) => o.a)).toEqual([...ORB.starts]);
    expect(pair[1]!.b! - pair[1]!.a!).toBe(pair[0]!.b! - pair[0]!.a!);
    const hits = playerHits(rs, 'Dawn ranged').filter((h) => h.tick <= first.tick + 4);
    expect(hits.map((h) => h.tick)).toEqual(pair.map((o) => first.tick + Math.floor(o.b! / 30)));
    expect([0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12].map((g) => orbFlight(g))).toEqual([15, 15, 25, 25, 30, 40, 40, 50, 50, 60, 60]);
    expect(orbFlight(1, true)).toBe(40);
    expect(orbFlight(3, true)).toBe(25);
  });

  it("Dawn's orbs: the first a fixed 8 on a hit, the second 0..8; Protect from Missiles blocks both", () => {
    const r = start({}, 5);
    const rs = runN(r, 300);
    const hits = playerHits(rs, 'Dawn ranged');
    expect(hits.length).toBeGreaterThan(10);
    expect(hits.every((h) => h.damage <= DAWN_ORB.first)).toBe(true);
    expect(hits.some((h) => h.damage === DAWN_ORB.first)).toBe(true);
    const r2 = start({}, 5);
    (r2.engine.world.player.prayers as Set<string>).add('protect_from_missiles');
    const rs2 = runN(r2, 300, () => {
      (r2.engine.world.player as { prayerPoints: number }).prayerPoints = 990;
      return [];
    });
    expect(playerHits(rs2, 'Dawn ranged').every((h) => h.damage === 0)).toBe(true);
  });

  it('a stone ball traps a player within one tile and freezes them through +8', () => {
    const r = start();
    runN(r, 1);
    r.inst().practice!('stone', r.ctx());
    const ball = r.emits.find((x) => x.kind === 'projectileToTile' && x.id === SPOT.stone)!;
    r.ctx().placePlayer({ x: ball.tile!.x, y: ball.tile!.y - 1, plane: 0 });
    const land = ball.tick + stoneLand(ball.b!);
    runN(r, land - tick(r));
    expect(r.emits.filter((x) => x.kind === 'holdPlayer').map((x) => [x.tick, x.id, x.a])).toEqual([[land, land + STONE.freezeTicks, 0]]);
  });

  it('Dusk takes no damage in his wing stance; Dawn refuses melee (flying)', () => {
    const r = start();
    runN(r, 1);
    const dk = r.s().dusk!;
    const ctl = r.inst().controller(dk)!;
    expect(ctl.modifyIncoming!(dk, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 30 }, r.ctx())).toBe(0);
    const d = r.s().dawn!;
    const dc = r.inst().controller(d)!;
    expect(dc.modifyIncoming!(d, { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 30 }, r.ctx())).toBe(30);
    // The P1 form keeps 1 hp whatever lands.
    expect(dc.modifyIncoming!(d, { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 999 }, r.ctx())).toBe(d.hp - 1);
  });

  it('the stone ball lands ceil(end / 30) later with the shadow for that landing tick', () => {
    expect([65, 85].map(stoneShadow)).toEqual([1446, 1446]);
    expect([95, 115].map(stoneShadow)).toEqual([1447, 1447]);
    expect([125, 135].map(stoneShadow)).toEqual([1448, 1448]);
    const r = start();
    runN(r, 1);
    r.inst().practice!('stone', r.ctx());
    const ball = r.emits.find((x) => x.kind === 'projectileToTile' && x.id === SPOT.stone)!;
    expect(ball.a).toBe(30);
    // Stand on the target: trapped in stone on the landing tick.
    r.ctx().placePlayer(ball.tile!);
    const rs = runN(r, stoneLand(ball.b!));
    expect(playerHits(rs, 'Dawn stone ball').map((h) => h.tick)).toEqual([ball.tick + stoneLand(ball.b!)]);
  });
});

describe('grotesque guardians: phase 1 -> 2 -> 3', () => {
  it('Dawn flies off at 55%: 7853 now, 7773 on +3, gone and Dusk 7882 on +5', () => {
    const r = start();
    runN(r, 2);
    damage(r, r.s().dawn!, r.s().dawn!.hp - PHASE_HP);
    const t0 = tick(r);
    expect(forms(r, NPC.dawnFly)).toEqual([t0]);
    runN(r, FLY_AWAY.gone);
    expect(seqs(r, DAWN_SEQ.flyUp)).toEqual([t0 + FLY_AWAY.anim]);
    expect(forms(r, NPC.duskP2)).toEqual([t0 + FLY_AWAY.gone]);
    expect(r.s().dawn).toBeNull();
    expect(r.s().phase).toBe(2);
  });

  it('P2: first attack +5, the second is the forcefield, rocks from +11', () => {
    const r = start();
    r.inst().practice!('p2', r.ctx());
    until(r, () => r.s().phase === 2);
    const t2 = tick(r);
    runN(r, 30);
    const att = r.s().attacks.filter((a) => a.who === 'dusk' && a.tick >= t2);
    expect(att[0]!.tick).toBe(t2 + P2.firstAttack);
    expect(att[1]!.seq).toBe(DUSK_SEQ.forcefield);
    const rocks = r.emits.filter((x) => x.kind === 'projectileToTile' && x.id === SPOT.rock);
    expect(rocks[0]!.tick).toBe(t2 + P2.firstRocks);
    const volley = rocks.filter((x) => x.tick === rocks[0]!.tick);
    expect(volley.length).toBe(ROCK.count);
    for (const v of volley) {
      expect(v.a).toBeGreaterThanOrEqual(ROCK.startMin);
      expect(v.a).toBeLessThanOrEqual(ROCK.startMax);
      expect(ROCK.ends).toContain(v.b);
    }
    expect(new Set(volley.map((v) => `${v.tile!.x},${v.tile!.y}`)).size).toBe(ROCK.count);
  });

  /** A P2 fight with Dusk frozen in place (no attacks, no steps) so practice actions run alone. */
  function p2Still(): Run {
    const r = start();
    r.inst().practice!('p2', r.ctx());
    until(r, () => r.s().phase === 2);
    r.s().duskNext = 10_000;
    return r;
  }

  it('a rock hurts a player within one tile on floor(end / 30); only a direct hit knocks out and stuns through +10', () => {
    const ran: number[] = [];
    for (const off of [0, 1]) {
      const r = p2Still();
      r.inst().practice!('rocks', r.ctx());
      const all = r.emits.filter((x) => x.kind === 'projectileToTile' && x.id === SPOT.rock);
      // A rock with no other within 3 tiles, so only it can land on the player.
      const rock = all.find((k) => all.every((o) => o === k || cheb(o.tile!, k.tile!) > 3))!;
      const land = rock.tick + rockLand(rock.b!);
      const tile = { x: rock.tile!.x + off, y: rock.tile!.y, plane: 0 };
      r.ctx().placePlayer(tile);
      r.ctx().holdPlayer(land + 20, false);
      const rs = runN(r, land - tick(r));
      const hits = playerHits(rs, 'Falling rock');
      expect(hits.map((h) => h.tick)).toEqual([land]);
      expect(hits[0]!.damage).toBeGreaterThanOrEqual(ROCK.min);
      expect(hits[0]!.damage).toBeLessThanOrEqual(ROCK.max);
      const stun = r.emits.filter((x) => x.kind === 'holdPlayer' && x.tick === land && x.a === 1);
      expect(stun.map((x) => x.id)).toEqual(off === 0 ? [land + ROCK.stunTicks] : []);
      ran.push(off);
    }
    expect(ran).toEqual([0, 1]);
  });

  it('rock volleys come every 15..30 ticks in P2', () => {
    const r = p2Still();
    runN(r, 300);
    const ticks = [...new Set(r.emits.filter((x) => x.kind === 'projectileToTile' && x.id === SPOT.rock).map((x) => x.tick))];
    expect(ticks.length).toBeGreaterThan(8);
    for (let i = 1; i < ticks.length; i++) {
      expect(ticks[i]! - ticks[i - 1]!).toBeGreaterThanOrEqual(P2.rocksMin);
      expect(ticks[i]! - ticks[i - 1]!).toBeLessThanOrEqual(P2.rocksMax);
    }
  });

  it('the forcefield blinds a player next to Dusk, knocks them away on +4 and hits on +8', () => {
    const r = p2Still();
    const dk = r.s().dusk!;
    // East of him, level with his centre: knocked east.
    const from = { x: dk.tile.x + 4, y: dk.tile.y + 2, plane: 0 };
    r.ctx().placePlayer(from);
    r.inst().practice!('forcefield', r.ctx());
    const t0 = tick(r);
    const rs = runN(r, 9);
    const hits = playerHits(rs, 'Dusk forcefield');
    expect(hits.map((h) => h.tick)).toEqual([t0 + 8]);
    expect(seqs(r, 7208)).toEqual([t0 + 3]);
    const knock = r.emits.filter((x) => x.kind === 'forceMovePlayer');
    expect(knock.length).toBe(1);
    expect(knock[0]!.tick).toBe(t0 + FORCEFIELD.knock);
    expect(knock[0]!.id).toBe(368);
    expect(knock[0]!.b).toBe(t0 + FORCEFIELD.hit);
    const moved = knock[0]!.tile!.x - from.x;
    expect(knock[0]!.tile!.y).toBe(from.y);
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThanOrEqual(FORCEFIELD.knockTiles);
    expect(knock[0]!.a).toBe(FORCEFIELD.cyclesPerTile * moved);
  });

  it('the knock direction matches the recorded knocks (offsets from his centre)', () => {
    // [offset x, offset y, direction] from replays/community/bosses/OSRS-GrotesqueGuardians-*-LeaguesV.
    const cases: [number, number, [number, number]][] = [
      [0, 2, [0, 1]], [1, 2, [0, 1]], [0, 2, [0, 1]], [-3, -2, [-1, 0]], [-2, 2, [-1, 0]], [-2, 2, [-1, 0]],
      [2, -2, [0, -1]], [2, -3, [0, -1]], [2, -1, [1, 0]], [-3, -1, [-1, 0]], [-3, 0, [-1, 0]], [0, -3, [0, -1]],
      [1, -3, [0, -1]], [-3, -1, [-1, 0]], [1, -3, [0, -1]], [-3, -2, [-1, 0]],
    ];
    for (const [x, y, d] of cases) expect(knockDir(x, y), `${x},${y}`).toEqual(d);
  });

  it('P2 forcefields: the second attack, then after every 7 other attacks', () => {
    const r = start();
    r.inst().practice!('p2', r.ctx());
    until(r, () => r.s().phase === 2);
    const t2 = tick(r);
    // Stay in his reach and out from under him: north of him, re-placed each tick.
    runN(r, 200, () => {
      const dk = r.s().dusk!;
      r.ctx().placePlayer({ x: dk.tile.x + 1, y: dk.tile.y + dk.spawn.size, plane: 0 });
      r.ctx().setNpcHp(dk, 400);
      return [];
    });
    const att = r.s().attacks.filter((a) => a.who === 'dusk' && a.tick >= t2 && a.seq >= 0).map((a) => a.seq);
    expect(att.length).toBeGreaterThan(17);
    att.forEach((sq, i) => expect(sq === DUSK_SEQ.forcefield, `attack ${i}`).toBe(i === 1 || (i > 1 && (i - 1) % 8 === 0)));
  });

  it('standing under Dusk in P2 tramples once a cycle when he is due, and his attack waits', () => {
    const r = p2Still();
    const dk = r.s().dusk!;
    r.s().duskNext = tick(r) + 3;
    const rs = runN(r, 12, () => { r.ctx().placePlayer({ x: dk.tile.x + 1, y: dk.tile.y + 1, plane: 0 }); return []; });
    const t = playerHits(rs, 'Dusk trample').map((h) => h.tick);
    expect(t.length).toBe(2);
    expect(t[1]! - t[0]!).toBe(ATTACK_SPEED);
    expect(r.s().attacks.filter((a) => a.who === 'dusk' && a.seq >= 0).length).toBe(0);
    expect(playerHits(rs, 'Dusk trample').every((h) => h.damage >= P4.trampleMin && h.damage <= P4.trampleMax)).toBe(true);
  });

  it('Dusk at 55%: glides away, Dawn back with her hp, lightning on +4, P3 forms on +15, spheres on +20', () => {
    const r = start();
    r.inst().practice!('p3', r.ctx());
    const t0 = tick(r);
    expect(forms(r, NPC.duskFly)).toEqual([t0]);
    expect(r.s().dawn!.hp).toBe(PHASE_HP);
    runN(r, RETURN.lightning);
    const strikes = r.emits.filter((x) => x.kind === 'mapAnim' && (x.id === SPOT.lightningDusk || x.id === SPOT.lightningDawn));
    expect(strikes.length).toBe(16);
    expect(strikes.every((x) => x.tick === t0 + RETURN.lightning)).toBe(true);
    for (const d of LIGHTNING.delays) expect(strikes.filter((x) => x.b === d).length).toBe(4);
    runN(r, RETURN.forms - RETURN.lightning);
    expect(forms(r, NPC.dawnP3)).toEqual([t0 + RETURN.forms]);
    expect(forms(r, NPC.duskP3)).toEqual([t0 + RETURN.forms]);
    expect(r.s().phase).toBe(3);
    runN(r, P3.spheres);
    const spheres = r.emits.filter((x) => x.kind === 'projectileToTile' && x.id === SPOT.sphereSmall);
    expect(spheres.length).toBe(3);
    const d = r.s().dawn!;
    for (const sp of spheres) {
      expect(sp.tick).toBe(t0 + RETURN.forms + P3.spheres);
      expect(sp.b).toBe(sphereEnd(Math.max(Math.abs(sp.tile!.x - d.tile.x), Math.abs(sp.tile!.y - (d.tile.y + 1)))));
    }
  });

  it('lightning hurts 5..9 a tick next to a live strike, from 3 + delay / 30 ticks after the cast through +9', () => {
    let ran = 0;
    for (const delay of LIGHTNING.delays) {
      const r = start();
      r.inst().practice!('p3', r.ctx());
      runN(r, RETURN.lightning);
      const cast = r.s().castTick;
      const k = r.s().strikes.find((x) => x.delay === delay && r.s().strikes.every((o) => o === x || cheb(o.tile, x.tile) > 2));
      if (!k) continue;
      r.ctx().placePlayer(k.tile);
      r.ctx().holdPlayer(tick(r) + 20, false);
      const rs = runN(r, 12);
      const hits = playerHits(rs, 'Lightning');
      const want: number[] = [];
      for (let t = cast + LIGHTNING.from + delay / 30; t <= cast + LIGHTNING.to; t++) want.push(t);
      expect(hits.map((h) => h.tick), `delay ${delay}`).toEqual(want);
      expect(hits.every((h) => h.damage >= LIGHTNING.min && h.damage <= LIGHTNING.max)).toBe(true);
      ran++;
    }
    expect(ran).toBeGreaterThan(1);
  });

  /** Into P3 with Dusk and Dawn idle, the spheres of the first volley landed. */
  function p3Spheres(): Run {
    const r = start();
    r.inst().practice!('p3', r.ctx());
    runN(r, RETURN.forms + P3.spheres + 6);
    r.s().duskNext = 10_000;
    r.s().dawnNext = 10_000;
    return r;
  }

  it('spheres grow every 10 ticks; one left 30 ticks flies to Dawn and heals her 90 on landing', () => {
    const r = p3Spheres();
    expect(r.s().spheres.length).toBe(3);
    const d = r.s().dawn!;
    r.ctx().setNpcHp(d, 100);
    const born = Math.min(...r.s().spheres.map((sp) => sp.born));
    runN(r, born + 2 * P3.sphereGrow - tick(r));
    expect(r.s().spheres.every((sp) => sp.stage === Math.floor((tick(r) - sp.born) / P3.sphereGrow))).toBe(true);
    const rs = runN(r, born + P3.sphereLife + 8 - tick(r));
    const heals = r.emits.filter((x) => x.kind === 'projectile' && x.id === SPOT.sphereLarge);
    expect(heals.length).toBe(3);
    const healTicks = rs.flatMap((x) => x.events).filter((ev) => ev.kind === 'heal').map((ev) => ev.tick);
    expect(healTicks.sort()).toEqual(heals.map((h) => h.tick + Math.ceil(h.b! / 30)).sort());
    expect(d.hp).toBe(100 + 3 * P3.sphereHeal);
    expect(r.s().spheres).toEqual([]);
  });

  it('Absorb on a sphere (loc op 1) walks beside it and absorbs it', () => {
    const r = p3Spheres();
    const sp = r.s().spheres[0]!;
    r.ctx().placePlayer({ x: sp.tile.x, y: sp.tile.y + 1, plane: 0 });
    r.engine.runTick([{ t: 0, frameId: 0, kind: 'oploc', id: sp.loc, x: sp.tile.x, y: sp.tile.y, op: ABSORB.op }]);
    runN(r, 2);
    expect(r.s().spheres).not.toContain(sp);
    expect(r.emits.some((x) => x.kind === 'spotAnim' && x.id === SPOT.absorbSmall)).toBe(true);
  });

  it("Dawn's P3 clock: a sphere volley on +5, the next attack 6 later, the next volley 16 slots on", () => {
    const r = start();
    r.inst().practice!('p3', r.ctx());
    runN(r, RETURN.forms);
    const t3 = tick(r);
    runN(r, 5 + 16 * ATTACK_SPEED + 1, () => { r.ctx().setNpcHp(r.s().dawn!, 400); return []; });
    const dawn = r.s().attacks.filter((a) => a.who === 'dawn' && a.tick > t3);
    const volleys = [...new Set(r.emits.filter((x) => x.kind === 'projectileToTile' && x.id === SPOT.sphereSmall).map((x) => x.tick))];
    expect(dawn[0]!.tick).toBe(t3 + P3.spheres);
    expect(dawn[1]!.tick).toBe(t3 + P3.spheres + ATTACK_SPEED);
    expect(volleys).toEqual([t3 + P3.spheres, t3 + P3.spheres + P3.sphereEvery * ATTACK_SPEED]);
  });
});

describe('grotesque guardians: phase 3 -> 4', () => {
  it("Dawn's death: 7886, +2 7885, +6 7887 (6x6) one tile south-west, +10 the pull, +21 7888, attack 5 later", () => {
    const r = start();
    r.inst().practice!('p4', r.ctx());
    const t0 = tick(r);
    const sw = r.s().dusk!.tile;
    expect(forms(r, NPC.duskDawnDies)).toEqual([t0]);
    runN(r, DAWN_DIES.firstPull);
    expect(forms(r, NPC.dawnDeath)).toEqual([t0 + DAWN_DIES.smash]);
    expect(forms(r, NPC.duskP4Spawn)).toEqual([t0 + DAWN_DIES.jump]);
    expect(r.s().dusk!.tile).toEqual({ x: sw.x - 1, y: sw.y - 1, plane: 0 });
    expect(r.s().dusk!.spawn.size).toBe(SIZE.big);
    const pull = r.emits.filter((x) => x.kind === 'forceMovePlayer').at(-1)!;
    expect(pull.tick).toBe(t0 + DAWN_DIES.firstPull);
    expect(pull.id).toBe(1157);
    expect(pull.a).toBe(PRISON.pullCycles);
    expect(pull.b).toBe(pull.tick + PRISON.hold);
    expect(r.emits.filter((x) => x.kind === 'sayPlayer').map((x) => x.tick)).toEqual([pull.tick]);
    expect(pull.tile!.x).toBeGreaterThanOrEqual(PRISON_BOX.x0);
    expect(pull.tile!.x).toBeLessThanOrEqual(PRISON_BOX.x1);
    const dk = r.s().dusk!;
    const g = Math.max(
      Math.max(0, dk.tile.x - pull.tile!.x, pull.tile!.x - (dk.tile.x + SIZE.big - 1)),
      Math.max(0, dk.tile.y - pull.tile!.y, pull.tile!.y - (dk.tile.y + SIZE.big - 1)),
    );
    expect(g).toBeGreaterThanOrEqual(PRISON.minGap);
    runN(r, DAWN_DIES.enraged - DAWN_DIES.firstPull + DAWN_DIES.firstAttack);
    expect(forms(r, NPC.duskP4)).toEqual([t0 + DAWN_DIES.enraged]);
    const att = r.s().attacks.filter((a) => a.who === 'dusk');
    expect(att[0]!.tick).toBe(t0 + DAWN_DIES.enraged + DAWN_DIES.firstAttack);
  });

  it('a player left in the prison cell is burned on +6 and Dusk heals as much; walking out avoids it', () => {
    const r = start();
    r.inst().practice!('p4', r.ctx());
    runN(r, DAWN_DIES.firstPull);
    const dk = r.s().dusk!;
    r.ctx().setNpcHp(dk, 100);
    const rs = runN(r, PRISON.cell);
    const hit = playerHits(rs, 'Dusk prison');
    expect(hit.length).toBe(1);
    expect(dk.hp).toBe(100 + hit[0]!.damage);
    const rings = r.emits.filter((x) => x.kind === 'mapAnim' && x.id === SPOT.prison);
    expect(rings.filter((x) => x.tick === hit[0]!.tick - (PRISON.cell - PRISON.ring)).length).toBe(15);
    expect(rings.filter((x) => x.tick === hit[0]!.tick).length).toBe(9);

    const r2 = start();
    r2.inst().practice!('p4', r2.ctx());
    runN(r2, DAWN_DIES.firstPull + PRISON.ring);
    const exit = r2.s().prison!.exit;
    const c = r2.s().prison!.centre;
    const out = { x: exit.x + Math.sign(exit.x - c.x), y: exit.y + Math.sign(exit.y - c.y), plane: 0 };
    r2.ctx().placePlayer(out);
    const rs2 = runN(r2, PRISON.cell - PRISON.ring);
    expect(playerHits(rs2, 'Dusk prison')).toEqual([]);
  });

  it("Dusk's death: 7803, 7889 + 7809 on +3, removed 4 later and the fight is won", () => {
    const r = start();
    r.inst().practice!('p4', r.ctx());
    runN(r, DAWN_DIES.enraged);
    damage(r, r.s().dusk!, 1000);
    const t0 = tick(r);
    expect(seqs(r, DUSK_SEQ.death)).toEqual([t0]);
    const rs = runN(r, DUSK_DIES.crumble + DUSK_DIES.gone);
    expect(forms(r, NPC.duskDeath)).toEqual([t0 + DUSK_DIES.crumble]);
    expect(rs.at(-1)!.status).toBe('won');
  });

  /** Into P4, Dusk enraged; the player kept `away` tiles east of his footprint each tick (0 = in reach). */
  function p4(away: number, seed = 7, prayer?: 'protect_from_missiles') {
    const r = start({}, seed);
    r.inst().practice!('p4', r.ctx());
    runN(r, DAWN_DIES.enraged);
    const place = () => {
      const dk = r.s().dusk!;
      r.ctx().placePlayer({ x: Math.min(ROOM.x1, dk.tile.x + SIZE.big + away), y: dk.tile.y + 2, plane: 0 });
      r.ctx().setNpcHp(dk, 400);
      if (prayer) {
        (r.engine.world.player.prayers as Set<string>).add(prayer);
        (r.engine.world.player as { prayerPoints: number }).prayerPoints = 990;
      }
      return [];
    };
    return { r, place };
  }

  it('P4 ranged orbs: the first a fixed 13 on a hit (6 under Protect from Missiles), the second at most that', () => {
    const { r, place } = p4(4);
    const first = (rs: TickReport[]) => {
      const hits = playerHits(rs, 'Dusk ranged');
      return hits.filter((_, i) => i % 2 === 0).filter((h) => h.damage > 0).map((h) => h.damage);
    };
    const rs = runN(r, 200, place);
    expect(first(rs).length).toBeGreaterThan(3);
    expect(new Set(first(rs))).toEqual(new Set([DUSK_ORB.first]));
    expect(playerHits(rs, 'Dusk ranged').every((h) => h.damage <= DUSK_ORB.first)).toBe(true);
    const q = p4(4, 7, 'protect_from_missiles');
    const rs2 = runN(q.r, 200, q.place);
    expect(new Set(first(rs2))).toEqual(new Set([DUSK_ORB.prayed]));
    expect(playerHits(rs2, 'Dusk ranged').every((h) => h.damage <= DUSK_ORB.prayed)).toBe(true);
  });

  it('P4 from out of reach: only ranged; he walks toward the player', () => {
    const { r } = p4(3);
    const t0 = tick(r);
    const sw = r.s().dusk!.tile;
    // Kept two tiles out north of him each tick (he walks after, up to the roof edge).
    const gapAt = new Map<number, number>();
    runN(r, 60, (t) => {
      const dk = r.s().dusk!;
      const spot = { x: dk.tile.x + 2, y: dk.tile.y + SIZE.big + 1, plane: 0 };
      r.ctx().placePlayer(spot);
      r.ctx().setNpcHp(dk, 400);
      gapAt.set(t, Math.max(
        Math.max(0, dk.tile.x - spot.x, spot.x - (dk.tile.x + SIZE.big - 1)),
        Math.max(0, dk.tile.y - spot.y, spot.y - (dk.tile.y + SIZE.big - 1)),
      ));
      return [];
    });
    const att = r.s().attacks.filter((a) => a.who === 'dusk' && a.tick > t0 && a.seq >= 0);
    const far = att.filter((a) => (gapAt.get(a.tick) ?? 0) >= 2);
    expect(far.length).toBeGreaterThan(0);
    expect(far.every((a) => a.seq === DUSK_SEQ.p4Ranged || a.seq === DUSK_SEQ.prison)).toBe(true);
    expect(r.s().dusk!.tile).not.toEqual(sw);
  });

  it('later prisons: 7799 after 8..10 attacks, then after every 15; the pull 3 later and his next attack 15 after it', () => {
    const { r, place } = p4(0, 11);
    const t0 = tick(r);
    runN(r, 260, place);
    const att = r.s().attacks.filter((a) => a.who === 'dusk' && a.tick > t0 && a.seq >= 0);
    const ps = att.map((a, i) => (a.seq === DUSK_SEQ.prison ? i : -1)).filter((i) => i >= 0);
    expect(ps.length).toBeGreaterThanOrEqual(2);
    expect(ps[0]).toBeGreaterThanOrEqual(PRISON.before2ndMin);
    expect(ps[0]).toBeLessThanOrEqual(PRISON.before2ndMax);
    expect(ps[1]! - ps[0]! - 1).toBe(PRISON.between);
    const p0 = att[ps[0]!]!;
    const pulls = r.emits.filter((x) => x.kind === 'forceMovePlayer' && x.id === 1157 && x.tick > p0.tick).map((x) => x.tick);
    expect(pulls[0]).toBe(p0.tick + PRISON.animToPull);
    expect(att[ps[0]! + 1]!.tick).toBe(p0.tick + PRISON.animToPull + PRISON.pullToAttack);
  });
});

describe('grotesque guardians: whole fights', () => {
  /** Lands `per` on whichever guardian is attackable every other tick, as the player's damage would. */
  function killer(r: Run, per: number) {
    const orig = r.inst().onTickStart!;
    (r.inst() as { onTickStart: (c: EncounterContext) => void }).onTickStart = (c) => {
      orig(c);
      if (c.now % 2) return;
      const s = r.s();
      const target = s.phase === 1 || s.phase === 3 ? s.dawn : s.dusk;
      if (!target || target.dead) return;
      const form = target.spawn.npcId;
      if (form !== NPC.dawnP1 && form !== NPC.dawnP3 && form !== NPC.duskP2 && form !== NPC.duskP4) return;
      c.damageNpc(target, Math.min(per, target.hp - (form === NPC.duskP4 || form === NPC.dawnP3 ? 0 : 1)), { kind: 'player', pid: 0 });
    };
  }

  it('runs all four phases in order to the kill', () => {
    const r = start();
    killer(r, 25);
    const phases: number[] = [];
    let rs: TickReport[] = [];
    for (let i = 0; i < 800; i++) {
      rs = runN(r, 1);
      if (phases.at(-1) !== r.s().phase) phases.push(r.s().phase);
      if (rs.at(-1)!.status !== 'running') break;
    }
    expect(rs.at(-1)!.status).toBe('won');
    expect(phases).toEqual([1, 2, 3, 4]);
    expect(seqs(r, DUSK_SEQ.forcefield).length).toBeGreaterThan(0);
  });

  it('kills a player who stands still with Invincible off', () => {
    const r = start({ invincible: false });
    const rs = runN(r, 3000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
  });

  it('the manifest lists every id the fight emits', () => {
    const m = enc.assets({});
    const r = start();
    killer(r, 25);
    runN(r, 800);
    for (const id of ['p2', 'p3', 'p4']) { r.inst().practice!(id, r.ctx()); runN(r, 60); }
    for (const x of r.emits) {
      if (x.kind === 'playSeq') expect(m.seqs, `seq ${x.id}`).toContain(x.id);
      if (x.kind === 'spotAnim' || x.kind === 'mapAnim' || x.kind === 'projectile' || x.kind === 'projectileToTile') expect(m.spotAnims, `spot ${x.id}`).toContain(x.id);
      if (x.kind === 'soundAt' || x.kind === 'sound') expect(m.sounds, `sound ${x.id}`).toContain(x.id);
      if (x.kind === 'addLoc') expect(m.locs, `loc ${x.id}`).toContain(x.id);
      if ((x.kind === 'transformNpc' || x.kind === 'spawnNpc') && x.id >= 0) expect(m.npcs, `npc ${x.id}`).toContain(x.id);
    }
    expect(m.npcs).toContain(enc.info.lobbyNpcId);
    expect(m.regions).toEqual(enc.regions({}));
  });
});
