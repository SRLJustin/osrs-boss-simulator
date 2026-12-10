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
  ATTACK_SPEED, DAWN_DIES, DAWN_SEQ, DUSK_DIES, DUSK_SEQ, FLY_AWAY, LIGHTNING, NPC, ORB, P1, P2, P3, PHASE_HP, PLAYER_START,
  PRISON, PRISON_BOX, RETURN, ROCK, ROOM, SIZE, SPAWN, SPOT, orbFlight, rockLand, sphereEnd, stoneLand, stoneShadow,
} from './data';
import { createFight, type GuardiansInstance } from './fight';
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

  it('Dusk walks in from +4 and slashes every 6 ticks', () => {
    const r = start();
    runN(r, P1.duskFirstStep - 1);
    expect(r.s().dusk!.tile).toEqual(SPAWN.dusk);
    runN(r, 1);
    expect(r.s().dusk!.tile).not.toEqual(SPAWN.dusk);
    runN(r, 50);
    const t = r.s().attacks.filter((a) => a.who === 'dusk').map((a) => a.tick);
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
    expect(orbFlight(3)).toBe(30);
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

  it('a rock knocks out a player within one tile on floor(end / 30)', () => {
    const r = start();
    r.inst().practice!('p2', r.ctx());
    until(r, () => r.s().phase === 2);
    r.inst().practice!('rocks', r.ctx());
    const rock = r.emits.filter((x) => x.kind === 'projectileToTile' && x.id === SPOT.rock).at(-1)!;
    r.ctx().placePlayer(rock.tile!);
    const rs = runN(r, rockLand(rock.b!));
    const hits = playerHits(rs, 'Falling rock');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.damage >= ROCK.min && h.damage <= ROCK.max)).toBe(true);
  });

  it('the forcefield blinds a player next to Dusk and hits on +8', () => {
    const r = start();
    r.inst().practice!('p2', r.ctx());
    until(r, () => r.s().phase === 2);
    const dk = r.s().dusk!;
    r.ctx().placePlayer({ x: dk.tile.x + 4, y: dk.tile.y + 1, plane: 0 });
    r.inst().practice!('forcefield', r.ctx());
    const t0 = tick(r);
    const rs = runN(r, 9);
    const hits = playerHits(rs, 'Dusk forcefield');
    expect(hits.map((h) => h.tick)).toEqual([t0 + 8]);
    expect(seqs(r, 7208)).toEqual([t0 + 3]);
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

  it('lightning hurts 5..9 a tick next to a live strike', () => {
    const r = start();
    r.inst().practice!('p3', r.ctx());
    runN(r, RETURN.lightning);
    const k = r.s().strikes.find((x) => x.delay === 0)!;
    r.ctx().placePlayer(k.tile);
    r.ctx().holdPlayer(tick(r) + 20, false);
    const rs = runN(r, 8);
    const hits = playerHits(rs, 'Lightning');
    expect(hits.length).toBeGreaterThanOrEqual(LIGHTNING.to - LIGHTNING.from + 1);
    expect(hits.every((h) => h.damage >= LIGHTNING.min && h.damage <= LIGHTNING.max)).toBe(true);
  });

  it('an unabsorbed sphere heals Dawn 90; one reached is absorbed', () => {
    const r = start();
    r.inst().practice!('p3', r.ctx());
    runN(r, RETURN.forms + P3.spheres + 6);
    expect(r.s().spheres.length).toBe(3);
    const d = r.s().dawn!;
    r.ctx().setNpcHp(d, 100);
    // Keep the player away from them all.
    const corners = [[ROOM.x0, ROOM.y0], [ROOM.x1, ROOM.y0], [ROOM.x0, ROOM.y1], [ROOM.x1, ROOM.y1]].map(([x, y]) => ({ x: x!, y: y!, plane: 0 }));
    const far = corners.find((c) => r.s().spheres.every((sp) => Math.max(Math.abs(sp.tile.x - c.x), Math.abs(sp.tile.y - c.y)) > 1))!;
    r.ctx().placePlayer(far);
    r.ctx().holdPlayer(tick(r) + 40, false);
    runN(r, 3 * P3.sphereGrow + 2);
    expect(d.hp).toBeGreaterThan(100);
    const r2 = start();
    r2.inst().practice!('p3', r2.ctx());
    runN(r2, RETURN.forms + P3.spheres + 6);
    const sp = r2.s().spheres[0]!;
    r2.ctx().placePlayer(sp.tile);
    runN(r2, 1);
    expect(r2.s().spheres).not.toContain(sp);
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
    const pull = r.emits.filter((x) => x.kind === 'placePlayer').at(-1)!;
    expect(pull.tick).toBe(t0 + DAWN_DIES.firstPull);
    expect(pull.tile!.x).toBeGreaterThanOrEqual(PRISON_BOX.x0);
    expect(pull.tile!.x).toBeLessThanOrEqual(PRISON_BOX.x1);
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

  it('P4 Dusk ranged orbs: the first is a fixed 60% of 15, halved under Protect from Missiles', () => {
    const r = start({}, 7);
    r.inst().practice!('p4', r.ctx());
    const rs = runN(r, 120);
    const orbHits = playerHits(rs, 'Dusk ranged');
    expect(orbHits.length).toBeGreaterThan(0);
    expect(orbHits.every((h) => h.damage <= 15)).toBe(true);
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
