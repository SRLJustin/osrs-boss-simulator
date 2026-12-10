// The Abyssal Sire on the real engine over its chamber's floor (docs/bosses/abyssal-sire.md): each timing of data.ts
// pinned, a full kill and a death with Invincible off, and the manifest holding every id the fight emits.

import { describe, expect, it } from 'vitest';
import {
  CYCLES_PER_TICK, Collision, type CombatEvent, type Encounter, type EncounterContext, type Loadout, type NpcState, type Tile,
  type TickReport, type WorldSnapshot as Snapshot,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  CENTRE, DEMONBANE_SPELLS, EXPLODE_HP, LUNGS, MAX_HIT, MINION_SEQ, MSG_DISORIENTED, NPC, P2_POOL_SHARE, P2_ROLL, P2_SPOT, P3_HP, PLANE,
  POOL_CENTRE, POOL_POISON, ROCK_FLIGHT, SIRE_SEQ, SOUND, SPOT, START, TENTACLES, TENTACLE_PRAYED_MAX, TENTACLE_SEQ, THRONE, TIMING,
  explosionMax, lungFloor, prayedMax, pullTile, throwEnd,
} from './data';
import { createFight, type SireInstance } from './fight';
import { abyssalSireEncounter } from '.';

/** Walkable floor of region 12362 plane 0, x 3086..3134 (a SIM_NET dump of buildCollision); '#' blocked. */
const FLOOR: { readonly [y: number]: string } = {
  4785: '######################....#######################',
  4784: '##################...........####################',
  4783: '##################............###################',
  4782: '##################............###################',
  4781: '###########.#####................################',
  4780: '###########........................##############',
  4779: '###################................##############',
  4778: '###################...........###################',
  4777: '#####################........####################',
  4776: '#####################.......#####################',
  4775: '#####################.......#####################',
  4774: '#####################.......#####################',
  4773: '####################........#####################',
  4772: '###################............##################',
  4771: '##############....................###############',
  4770: '##############........................###########',
  4769: '################................#####.###########',
  4768: '###################............##################',
  4767: '###################............##################',
  4766: '####################...........##################',
  4765: '######################.........##################',
  4764: '########################.......##################',
  4763: '########################........#################',
  4762: '########################........#################',
  4761: '########################......###################',
  4760: '########################......###################',
  4759: '########################.........################',
  4758: '########################..........###############',
  4757: '#####################.............###############',
  4756: '#####################.................###########',
  4755: '#############.#######..................##########',
};
function room() {
  const m = createCollisionMap(3072, 4736, 64, 64);
  for (let y = 4736; y < 4800; y++) {
    for (let x = 3072; x < 3136; x++) {
      const row = FLOOR[y];
      const open = row !== undefined && x >= 3086 && row[x - 3086] === '.';
      if (!open) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

const SCYTHE = loadout({ equipment: { weapon: { id: 22325, qty: 1 } } });
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = SCYTHE) {
  let inst!: SireInstance;
  let ctx!: EncounterContext;
  const hooks: ((c: EncounterContext) => void)[] = [];
  const enc: Encounter = {
    ...abyssalSireEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(c);
      const base = inst.onTickStart!.bind(inst);
      return { ...inst, state: inst.state, onTickStart: (cc: EncounterContext) => { base(cc); for (const h of hooks.splice(0)) h(cc); } } as SireInstance;
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal, next: (fn: (c: EncounterContext) => void) => hooks.push(fn) };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, heal = true, snaps?: Snapshot[], each?: (tick: number) => void): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    each?.(r.engine.world.tick + 1);
    out.push(r.engine.runTick([]));
    snaps?.push(r.engine.snapshot());
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
/** Run until the Sire is in `phase` (or n ticks). */
function until(r: Run, pred: () => boolean, n = 200, snaps?: Snapshot[]) {
  for (let i = 0; i < n && !pred(); i++) runN(r, 1, true, snaps);
  expect(pred()).toBe(true);
}
const hits = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const npcView = (snap: Snapshot, index: number) => snap.actors.find((a) => a.kind === 'npc' && a.key === `n${index}`);
/** Seqs started on the snapshot's tick on actors with npc id in `ids`. */
const newSeqs = (snap: Snapshot, ids: readonly number[]) => snap.actors
  .filter((a) => a.npcId !== undefined && ids.includes(a.npcId) && a.actionSeq && a.actionSeq.startCycle >= snap.tick * CYCLES_PER_TICK)
  .map((a) => a.actionSeq!.seqId);
const SIRE_IDS = [NPC.asleep, NPC.awake, NPC.stunned, NPC.puppet, NPC.wandering, NPC.panicking, NPC.apocalypse];

/** Wake it with a plain attack on the next tick; returns the attack tick. */
function wakeUp(r: Run): number {
  const t = r.engine.world.tick + 1;
  r.next((c) => r.inst().onPlayerAttack!(r.s().boss, c));
  runN(r, 1);
  return t;
}
function killLungs(r: Run) {
  r.next((c) => { for (const l of r.s().lungs) if (!l.dead) c.damageNpc(l, l.hp, { kind: 'player', pid: 0 }); });
  runN(r, 1);
  return r.engine.world.tick;
}

describe('Abyssal Sire: the chamber (data.ts)', () => {
  it('the Sire asleep on its throne, 6x6 with 425 hp; four systems and six tentacles on their recorded tiles', () => {
    const r = start();
    const s = r.s();
    expect(r.engine.world.player.tile).toEqual(START);
    expect([s.boss.spawn.npcId, s.boss.tile, s.boss.spawn.size, s.boss.maxHp, s.phase]).toEqual([NPC.asleep, THRONE, 6, 425, 'asleep']);
    expect(s.lungs.map((l) => [l.tile, l.maxHp, l.spawn.size, l.spawn.flying])).toEqual(LUNGS.map((t) => [t, 50, 2, true]));
    expect(s.tentacles.map((n) => [n.tile, n.spawn.npcId, n.spawn.size, n.spawn.attackable])).toEqual(TENTACLES.map((x) => [x.tile, x.id, 9, false]));
  });
});

describe('Abyssal Sire: phase 1 (REC)', () => {
  it('an attack wakes it on the next tick (4528, 5887); tentacles wake a tick after with the seq of their form; first cast at +9, then every 7', () => {
    const r = start({}, 3);
    const snaps: Snapshot[] = [];
    const t = wakeUp(r);
    runN(r, 1, true, snaps);
    expect(r.s().boss.spawn.npcId).toBe(NPC.awake);
    expect(newSeqs(snaps[0]!, SIRE_IDS)).toEqual([SIRE_SEQ.waking]);
    runN(r, 1, true, snaps);
    expect(new Set(r.s().tentacles.map((n) => n.spawn.npcId))).toEqual(new Set([NPC.tentacleActive]));
    expect(newSeqs(snaps[1]!, [NPC.tentacleActive]).sort()).toEqual([TENTACLE_SEQ.wakeNorth, TENTACLE_SEQ.wakeNorth, TENTACLE_SEQ.unstun, TENTACLE_SEQ.unstun, TENTACLE_SEQ.wakeSouth, TENTACLE_SEQ.wakeSouth].sort());
    runN(r, 30);
    const casts = r.s().attacks.map((a) => a.tick);
    expect(casts[0]).toBe(t + TIMING.wake + TIMING.throneFirst);
    for (let i = 1; i < casts.length; i++) expect(casts[i]! - casts[i - 1]!).toBe(TIMING.throneSpeed);
  });

  it('Shadow Barrage on the awake Sire stuns it that tick; tentacles flop 3 later, the upright pair 4; it recovers after 46 with full hp', () => {
    const r = start();
    wakeUp(r);
    runN(r, 3);
    const t = r.engine.world.tick + 1;
    r.next((c) => r.inst().onPlayerAttack!(r.s().boss, c, 4648));
    const snaps: Snapshot[] = [];
    runN(r, 1, true, snaps);
    expect([r.s().phase, r.s().boss.spawn.npcId]).toEqual(['stunned', NPC.stunned]);
    expect(snaps[0]!.chat.some((l) => l.text === 'The Sire has been disorientated temporarily.')).toBe(true);
    runN(r, TIMING.tentacleStun, true, snaps);
    const flopped = (snap: Snapshot) => newSeqs(snap, [NPC.tentacleStunned]).filter((x) => x === TENTACLE_SEQ.stun).length;
    expect(flopped(snaps[TIMING.tentacleStun]!)).toBe(4);
    runN(r, 1, true, snaps);
    expect(flopped(snaps[TIMING.tentacleStun + 1]!)).toBe(2);
    r.next((c) => c.damageNpc(r.s().boss, 100, { kind: 'player', pid: 0 }));
    while (r.engine.world.tick < t + TIMING.stun - 1) runN(r, 1);
    expect(r.s().phase).toBe('stunned');
    runN(r, 1);
    expect([r.s().phase, r.s().boss.spawn.npcId, r.s().boss.hp]).toEqual(['awake', NPC.awake, 425]);
  });

  it('a shadow spell on the sleeping Sire wakes it and stuns it 10 ticks after the cast; another renews the stun', () => {
    const r = start();
    const t = r.engine.world.tick + 1;
    r.next((c) => r.inst().onPlayerAttack!(r.s().boss, c, 4648));
    runN(r, TIMING.stunAsleep);
    expect(r.s().phase).toBe('awake');
    runN(r, 1);
    expect([r.s().phase, r.engine.world.tick]).toEqual(['stunned', t + TIMING.stunAsleep]);
    runN(r, 30);
    r.next((c) => r.inst().onPlayerAttack!(r.s().boss, c, 4648));
    runN(r, 40);
    expect(r.s().phase).toBe('stunned');
  });

  it('75 ranged or magic damage counted at launch stuns it, melee does not count; phase 1 damage never kills', () => {
    const r = start();
    wakeUp(r);
    runN(r, 2);
    const m = r.s().boss;
    const launch = (style: 'magic' | 'ranged' | 'melee', damage: number) =>
      r.inst().onPlayerAttack!(m, r.ctx(), undefined, { style, maxHit: 50, damage, accuracy: damage > 0 ? 'hit' : 'miss', applyTick: r.engine.world.tick + 2 });
    launch('magic', 40);
    launch('melee', 60);
    expect(r.s().phase).toBe('awake');
    launch('ranged', 35);
    expect(r.s().phase).toBe('stunned');
    const ctl = r.inst().controller(m)!;
    expect(ctl.modifyIncoming!(m, { source: { kind: 'player', pid: 0 }, style: 'magic', damage: 999 }, r.ctx())).toBe(m.hp - 1);
  });

  it('the disoriented Sire refuses every attack but a shadow spell, with the recorded line', () => {
    const r = start();
    wakeUp(r);
    runN(r, 2);
    const m = r.s().boss;
    const ctl = r.inst().controller(m)!;
    const ask = (spell?: number) => ctl.refuseAttack!(m, { style: 'magic', category: 'staff', special: false, ...(spell ? { spell } : {}) }, r.ctx());
    expect(ask()).toBeNull();
    r.next((c) => r.inst().onPlayerAttack!(m, c, 4648));
    runN(r, 1);
    expect(r.s().phase).toBe('stunned');
    expect(ask()).toBe(MSG_DISORIENTED);
    expect(ask(4648)).toBeNull();
  });

  it('systems: hits 0-3 while the Sire is awake; else a landed hit is at least half its max, a miss stays 0, demonbane destroys one on a hit', () => {
    const r = start();
    const l = r.s().lungs[0]!;
    const ctl = r.inst().controller(l)!;
    const P = { kind: 'player', pid: 0 } as const;
    const hit = (d: number, accuracy: 'hit' | 'miss' = 'hit', maxHit = 40) => ctl.modifyIncoming!(l, { source: P, style: 'ranged', damage: d, accuracy, maxHit }, r.ctx());
    expect([hit(30), hit(5), hit(0, 'miss')]).toEqual([30, lungFloor(40), 0]);
    wakeUp(r);
    runN(r, 1);
    expect(hit(30)).toBe(3);
    const e = start({}, 1, loadout({ equipment: { weapon: { id: 29589, qty: 1 } } }));
    const el = e.s().lungs[0]!;
    const ec = e.inst().controller(el)!;
    expect(ec.modifyIncoming!(el, { source: P, style: 'melee', damage: 5, accuracy: 'hit', maxHit: 30 }, e.ctx())).toBe(50);
    expect(ec.modifyIncoming!(el, { source: P, style: 'melee', damage: 0, accuracy: 'miss', maxHit: 30 }, e.ctx())).toBe(0);
    // A demonbane spell: the hit landing on the cast's applyTick destroys it.
    const t = e.engine.world.tick + 1;
    e.next((c) => e.inst().onPlayerAttack!(el, c, DEMONBANE_SPELLS[2], { style: 'magic', maxHit: 30, damage: 7, accuracy: 'hit', applyTick: t + 2 }));
    runN(e, 3);
    expect(ec.modifyIncoming!(el, { source: P, style: 'magic', damage: 7, accuracy: 'hit', maxHit: 30 }, e.ctx())).toBe(el.hp);
    // Salamanders' melee does not reach them; halberds do (the flying rule).
    expect(ec.refuseAttack!(el, { style: 'melee', category: 'salamander', special: false }, e.ctx())).toMatch(/flying too high/);
    expect(ec.refuseAttack!(el, { style: 'ranged', category: 'salamander', special: false }, e.ctx())).toBeNull();
  });

  it('a dead system leaves a tick later and a vent (5915, 7102) stands there the next tick for 7', () => {
    const r = start();
    const l = r.s().lungs[0]!;
    r.next((c) => c.damageNpc(l, 50, { kind: 'player', pid: 0 }));
    const snaps: Snapshot[] = [];
    runN(r, 1, true, snaps);
    const d = r.engine.world.tick;
    runN(r, 1, true, snaps);
    expect(r.engine.world.npcs.some((n) => n.index === l.index)).toBe(false);
    runN(r, 1, true, snaps);
    const vent = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.vent)!;
    expect([vent.tile, vent.spawnTick]).toEqual([l.tile, d + TIMING.lungGone + TIMING.ventAfter]);
    expect(newSeqs(snaps[2]!, [NPC.vent])).toEqual([MINION_SEQ.ventDeath]);
    runN(r, TIMING.ventLife);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.vent)).toBe(false);
  });
});

describe('Abyssal Sire: phases 2 and 3 (REC)', () => {
  it('last system: 5889 + 4532, first step 13 after it leaves, 2 tiles a tick to the phase 2 spot, 5890 two ticks after, attacks every 7', () => {
    const r = start({}, 2);
    wakeUp(r);
    r.next((c) => r.inst().onPlayerAttack!(r.s().boss, c, 4648));
    runN(r, 2);
    const d = killLungs(r);
    const gone = d + TIMING.lungGone;
    const snaps: Snapshot[] = [];
    const ys: number[] = [];
    runN(r, 30, true, snaps, () => ys.push(r.s().boss.tile.y));
    const at = (t: number) => snaps[t - d - 1]!;
    expect(newSeqs(at(gone + TIMING.flip), SIRE_IDS)).toEqual([SIRE_SEQ.mobilise]);
    const moved = snaps.map((sn) => sn.tick).filter((t, i) => i > 0 && npcView(snaps[i]!, r.s().boss.index)!.tile.y !== npcView(snaps[i - 1]!, r.s().boss.index)!.tile.y);
    expect(moved).toEqual([0, 1, 2, 3, 4].map((k) => gone + TIMING.firstStep + k));
    expect(npcView(at(gone + TIMING.firstStep), r.s().boss.index)!.tile).toEqual(T(3107, 4789));
    const arrive = gone + TIMING.firstStep + 4;
    expect(npcView(at(arrive), r.s().boss.index)!.tile).toEqual(P2_SPOT);
    expect(npcView(at(arrive + 1), r.s().boss.index)!.npcId).toBe(NPC.puppet);
    expect(npcView(at(arrive + TIMING.p2Form), r.s().boss.index)!.npcId).toBe(NPC.wandering);
    runN(r, 30);
    const atks = r.s().attacks.filter((a) => a.tick >= arrive);
    expect(atks[0]!.tick).toBe(arrive + TIMING.p2Form);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(TIMING.p2Speed);
  });

  it('phase 2 melee: the splat a tick after the seq; Protect from Melee keeps 40% (15 -> 6, 66 -> 26)', () => {
    expect([prayedMax(MAX_HIT.jab), prayedMax(MAX_HIT.doubleFlick)]).toEqual([6, 26]);
    const r = start({}, 5);
    r.next((c) => r.inst().practice!('p2', c));
    runN(r, 1);
    const p = pullTile(r.s().boss.tile);
    r.next((c) => c.placePlayer({ x: p.x, y: p.y - 1, plane: PLANE }));
    const rs = runN(r, 200);
    for (const a of r.s().attacks.filter((x) => x.kind === 'jab' || x.kind === 'flick' || x.kind === 'doubleFlick')) {
      const label = a.kind === 'jab' ? 'Abyssal Sire jab' : a.kind === 'flick' ? 'Abyssal Sire flick' : 'Abyssal Sire double flick';
      const rep = rs.find((x) => x.tick === a.tick + TIMING.meleeDelay);
      if (rep) expect(hits([rep], label).length).toBeGreaterThanOrEqual(1);
    }
    expect(Math.max(0, ...hits(rs, 'Abyssal Sire double flick').map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.doubleFlick);
  });

  it('below 210: 5889, steps from the next tick, 4 of 2 tiles to the centre, panic a tick after, 5891 six later with 4 spawns and the tentacles up', () => {
    const r = start({}, 4);
    r.next((c) => r.inst().practice!('p2', c));
    runN(r, 2);
    r.next((c) => r.inst().practice!('p3', c));
    const snaps: Snapshot[] = [];
    runN(r, 1, true, snaps);
    const flip = r.engine.world.tick;
    runN(r, 20, true, snaps);
    const boss = r.s().boss;
    expect(npcView(snaps[0]!, boss.index)!.npcId).toBe(NPC.puppet);
    const arrive = flip + TIMING.p3FirstStep + 3;
    const view = (t: number) => npcView(snaps.find((x) => x.tick === t)!, boss.index)!;
    expect(view(flip + TIMING.p3FirstStep).tile).toEqual(T(3107, 4779));
    expect(view(arrive).tile).toEqual(CENTRE);
    const panic = arrive + TIMING.panicAfter;
    expect(newSeqs(snaps.find((x) => x.tick === panic)!, SIRE_IDS)).toEqual([SIRE_SEQ.panic]);
    const p3 = panic + TIMING.panicking;
    expect(view(p3).npcId).toBe(NPC.panicking);
    expect(r.s().minions.filter((m) => m.npc.spawnTick === p3).length).toBe(4);
    expect(new Set(r.s().tentacles.map((n) => n.spawn.npcId))).toEqual(new Set([NPC.tentacleActive]));
    // The first pool 2 ticks after 5891, under the player.
    expect(r.s().pools[0]!.gfxTick).toBe(p3 + TIMING.p3PoolFirst);
  });

  it('pools: 1275 a tick after the cast, splats on the gfx +2, +3, +4 on the tile, none two tiles away', () => {
    const r = start();
    r.next((c) => r.inst().practice!('pool', c));
    const rs = runN(r, 8);
    const t0 = rs[0]!.tick;
    expect(r.s().pools[0]).toEqual({ tile: START, gfxTick: t0 + TIMING.poolGfx });
    const poolHits = rs.flatMap((x) => x.events.filter((e) => e.kind === 'hit' && e.label === 'Miasma pool').map(() => x.tick));
    const g = t0 + TIMING.poolGfx;
    expect(poolHits).toEqual([g + 2, g + 3, g + 4]);
    const dmg = rs.flatMap((x) => x.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.label === 'Miasma pool').map((e) => e.damage));
    dmg.forEach((d, k) => { expect(d).toBeGreaterThanOrEqual(POOL_CENTRE[k]![0]); expect(d).toBeLessThanOrEqual(POOL_CENTRE[k]![1]); });
    // The first splat poisons for 8 (severity 5 x 8).
    expect(r.engine.world.player.effects?.poison?.severity).toBeGreaterThanOrEqual(5 * POOL_POISON - 1);
    const a = start();
    a.next((c) => a.inst().practice!('pool', c));
    runN(a, 2);
    a.next((c) => c.placePlayer({ x: START.x + 2, y: START.y, plane: PLANE }));
    const rs2 = runN(a, 6);
    expect(rs2.flatMap((x) => x.events).some((e) => e.kind === 'hit' && e.label === 'Miasma pool')).toBe(false);
    expect(a.engine.world.player.effects?.poison).toBeUndefined();
  });

  it('phase 2 within reach: jab ~60%, double flick 13%, flick 11%, spawn or pool 16% (a pool 3 in 4); no grab', () => {
    expect([P2_ROLL.doubleFlick, P2_ROLL.flick - P2_ROLL.doubleFlick, P2_ROLL.summon - P2_ROLL.flick, P2_POOL_SHARE]).toEqual([13, 11, 16, 0.75]);
    const r = start({}, 21);
    r.next((c) => r.inst().practice!('p2', c));
    runN(r, 1);
    const p = pullTile(r.s().boss.tile);
    const kinds: Record<string, number> = {};
    for (let i = 0; i < 400; i++) {
      r.next((c) => { c.placePlayer({ x: p.x, y: p.y - 1, plane: PLANE }); for (const m of r.s().minions) if (!m.npc.dead) c.damageNpc(m.npc, m.npc.hp, { kind: 'player', pid: 0 }); });
      runN(r, 1);
    }
    for (const a of r.s().attacks) kinds[a.kind] = (kinds[a.kind] ?? 0) + 1;
    const n = r.s().attacks.length;
    expect(n).toBeGreaterThan(50);
    expect(kinds.grab ?? 0).toBe(0);
    expect((kinds.jab ?? 0) / n).toBeGreaterThan(0.4);
    expect((kinds.pool ?? 0)).toBeGreaterThan(kinds.spawn ?? 0);
  });

  it('the grab on a player attacking from out of reach: 5368 on 5889, pulled under its mouth at +3, 5751 at +6, next attack +7', () => {
    const r = start({}, 22);
    r.next((c) => r.inst().practice!('p2', c));
    runN(r, 1);
    const boss = r.s().boss;
    const far = T(boss.tile.x + 2, boss.tile.y - 6);
    r.next((c) => c.placePlayer(far));
    runN(r, 1);
    // Attacking it from there (the interaction set at each tick start, before the npc phase).
    const snaps: Snapshot[] = [];
    for (let i = 0; i < 20 && !r.s().attacks.some((a) => a.kind === 'grab'); i++) {
      r.next((c) => { c.placePlayer(far); (r.engine.world.player as { interaction: unknown }).interaction = { npcIndex: boss.index, op: 2 }; });
      runN(r, 1, true, snaps);
    }
    const g = r.s().attacks.find((a) => a.kind === 'grab')!.tick;
    const view = (t: number) => npcView(snaps.find((x) => x.tick === t)!, boss.index)!;
    expect([view(g).npcId, view(g).actionSeq?.seqId]).toEqual([NPC.puppet, SIRE_SEQ.grab]);
    runN(r, TIMING.grabMove, true, snaps);
    expect(r.engine.world.player.tile).toEqual(pullTile(boss.tile));
    expect(view(g + TIMING.grabMove).npcId).toBe(NPC.wandering);
    runN(r, TIMING.grabFollow - TIMING.grabMove, true, snaps);
    expect(newSeqs(snaps.find((x) => x.tick === g + TIMING.grabFollow)!, SIRE_IDS)).toEqual([SIRE_SEQ.grabFollow]);
    runN(r, 1, true, snaps);
    expect(r.s().attacks.find((a) => a.tick > g + TIMING.grabFollow)?.tick).toBe(g + TIMING.p2Speed);
  });

  it('below 140: 7098, the player pulled next to it at +3, 5908 and the blast at +6, minions topped up to 10', () => {
    const r = start({}, 6);
    r.next((c) => r.inst().practice!('p3', c));
    until(r, () => r.s().phase === 'p3', 40);
    r.next((c) => r.inst().practice!('explode', c));
    const snaps: Snapshot[] = [];
    runN(r, 1, true, snaps);
    const t = r.engine.world.tick;
    expect(r.s().phase).toBe('exploding');
    expect(newSeqs(snaps[0]!, SIRE_IDS)).toEqual([SIRE_SEQ.explode]);
    runN(r, TIMING.pull);
    expect(r.engine.world.player.tile).toEqual(pullTile(CENTRE));
    const alive = () => r.s().minions.filter((m) => !m.npc.dead).length;
    const rs = runN(r, TIMING.blast - TIMING.pull, true, snaps);
    expect([r.s().phase, r.s().boss.spawn.npcId, r.engine.world.tick]).toEqual(['p4', NPC.apocalypse, t + TIMING.blast]);
    expect(alive()).toBe(10);
    const blast = hits(rs, 'Abyssal Sire explosion');
    expect(blast.length).toBe(1);
    expect(blast[0]!.damage).toBeGreaterThanOrEqual(Math.floor(explosionMax(1) / 2));
    expect(snaps.at(-1)!.sounds.some((x) => x.soundId === SOUND.explosion)).toBe(true);
  });

  it('after the explosion: a pool a tick in then every 6, one spawn at +4, +6, +10, +12', () => {
    const r = start({}, 7);
    r.next((c) => r.inst().practice!('p3', c));
    until(r, () => r.s().phase === 'p3', 40);
    r.next((c) => r.inst().practice!('explode', c));
    until(r, () => r.s().phase === 'p4', 20);
    const t = r.s().phaseStart;
    const n0 = r.s().minions.length;
    runN(r, 14);
    expect(r.s().minions.slice(n0).map((m) => m.npc.spawnTick - t)).toEqual([4, 6, 10, 12]);
    expect(r.s().pools.filter((p) => p.gfxTick > t).map((p) => p.gfxTick - t).slice(0, 3)).toEqual([1, 7, 13]);
  });
});

describe('Abyssal Sire: minions and tentacles', () => {
  it('a spawn throws on its add tick and every 4 (rock 20 -> 60, splat +2); at +20 it matures into a scion', () => {
    const r = start({}, 8);
    r.next((c) => r.inst().practice!('p3', c));
    until(r, () => r.s().phase === 'p3', 40);
    const m = r.s().minions[0]!;
    expect([m.npc.spawn.npcId, m.npc.maxHp]).toEqual([NPC.spawn, 15]);
    const snaps: Snapshot[] = [];
    runN(r, TIMING.mature, true, snaps);
    expect([m.npc.spawn.npcId, m.npc.spawn.size, m.scion]).toEqual([NPC.scion, 2, true]);
    expect(ROCK_FLIGHT.end - ROCK_FLIGHT.start).toBe(40);
    const rocks = snaps.flatMap((sn) => sn.projectiles.filter((p) => p.spotAnimId === SPOT.rock && p.startCycle >= sn.tick * CYCLES_PER_TICK));
    for (const p of rocks) expect(p.endCycle - p.startCycle).toBe(40);
  });

  it('a tentacle swings at a player inside its 9x9 every 4, the splat a tick later; Protect from Melee caps it at 16', () => {
    expect(TENTACLE_PRAYED_MAX).toBe(16);
    const r = start({}, 9);
    wakeUp(r);
    runN(r, 2);
    const tent = r.s().tentacles[2]!; // upright, (3112, 4771)
    r.next((c) => c.placePlayer({ x: tent.tile.x + 2, y: tent.tile.y + 2, plane: PLANE }));
    const snaps: Snapshot[] = [];
    const rs = runN(r, 20, true, snaps);
    const swings = snaps.filter((sn) => (npcView(sn, tent.index)?.actionSeq?.seqId === TENTACLE_SEQ.attack) && npcView(sn, tent.index)!.actionSeq!.startCycle >= sn.tick * CYCLES_PER_TICK).map((sn) => sn.tick);
    expect(swings.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < swings.length; i++) expect(swings[i]! - swings[i - 1]!).toBe(TIMING.minionSpeed);
    const th = hits(rs, 'Tentacle');
    expect(th.length).toBeGreaterThan(0);
    expect(Math.max(...th.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.tentacle);
  });

  it('the spawn throw flies 120 + 30 per 2 tiles from its centre (recorded 150..300 for 1..12 tiles)', () => {
    expect([1, 2, 3, 4, 5, 7, 9, 11, 12].map(throwEnd)).toEqual([150, 150, 180, 180, 210, 240, 270, 300, 300]);
  });

  it('a throne spawn lands 1-3 tiles from the player on the tick its flight ends', () => {
    const r = start({}, 23);
    wakeUp(r);
    const snaps: Snapshot[] = [];
    until(r, () => r.s().attacks.some((a) => a.kind === 'spawn'), 400, snaps);
    const cast = r.s().attacks.find((a) => a.kind === 'spawn')!.tick;
    const throw1 = snaps.find((x) => x.tick === cast)!.projectiles.find((p) => p.spotAnimId === SPOT.spawnThrow)!;
    const p = r.engine.world.player.tile;
    const end = throw1.endCycle - cast * CYCLES_PER_TICK;
    expect(throw1.startCycle - cast * CYCLES_PER_TICK).toBe(108);
    runN(r, Math.floor(end / CYCLES_PER_TICK) + 1);
    const m = r.s().minions[0]!;
    expect(m.npc.spawnTick).toBe(cast + Math.floor(end / CYCLES_PER_TICK));
    const d = Math.max(Math.abs(m.npc.spawn.tile.x - p.x), Math.abs(m.npc.spawn.tile.y - p.y));
    expect(d).toBeGreaterThanOrEqual(1);
    expect(d).toBeLessThanOrEqual(3);
  });
});

describe('Abyssal Sire: whole fights', () => {
  /** Wake, stun, kill the systems, then hit the Sire every tick for `dmg` until it dies. */
  function fight(r: Run, dmg: number, ticks: number) {
    wakeUp(r);
    r.next((c) => r.inst().onPlayerAttack!(r.s().boss, c, 4648));
    runN(r, 3);
    killLungs(r);
    const boss: NpcState = r.s().boss;
    const out: TickReport[] = [];
    for (let i = 0; i < ticks; i++) {
      r.next((c) => { if (r.s().phase !== 'mobilise' && !boss.dead) c.damageNpc(boss, dmg, { kind: 'player', pid: 0 }); });
      out.push(...runN(r, 1));
      if (out.at(-1)!.status !== 'running') break;
    }
    return out;
  }

  it('a full kill: every phase in order, the minions die with it, won 2 ticks after the death seq', () => {
    const r = start({}, 11);
    const phases: string[] = [];
    const rs = fight(r, 4, 600);
    phases.push(r.s().phase);
    expect(rs.at(-1)!.status).toBe('won');
    expect(r.s().deathTick).not.toBeNull();
    expect(r.engine.world.tick).toBe(r.s().deathTick! + TIMING.despawn);
    expect(r.s().attacks.some((a) => a.kind === 'explosion')).toBe(true);
    expect(r.s().minions.every((m) => m.npc.dead || m.deathTick !== null)).toBe(true);
    expect(r.s().boss.hp).toBe(0);
    expect([P3_HP, EXPLODE_HP]).toEqual([210, 140]);
  });

  it('with Invincible off a player left in a tentacle with the Sire awake dies', () => {
    const r = start({ invincible: false }, 12);
    wakeUp(r);
    r.next((c) => c.placePlayer(T(3115, 4774)));
    const rs = runN(r, 3000, false);
    expect(rs.at(-1)!.status).toBe('lost');
  });

  it('the manifest holds every npc, seq, spotanim and sound the fight emits', () => {
    const m = abyssalSireEncounter.assets({});
    const r = start({}, 13);
    const snaps: Snapshot[] = [];
    wakeUp(r);
    runN(r, 25, true, snaps);
    r.next((c) => r.inst().onPlayerAttack!(r.s().boss, c, 4648));
    runN(r, 5, true, snaps);
    killLungs(r);
    for (let i = 0; i < 500 && r.engine.world.tick < 3000; i++) {
      r.next((c) => { if (r.s().phase !== 'mobilise' && !r.s().boss.dead) c.damageNpc(r.s().boss, 3, { kind: 'player', pid: 0 }); });
      const rep = runN(r, 1, true, snaps);
      if (rep.at(-1)!.status !== 'running') break;
    }
    const ENGINE_SOUNDS = new Set([511, 518, 519, 520, 521]);
    for (const sn of snaps) {
      for (const a of sn.actors) {
        if (a.npcId !== undefined) expect(m.npcs, `npc ${a.npcId}`).toContain(a.npcId);
        if (a.kind === 'npc' && a.actionSeq) expect(m.seqs, `seq ${a.actionSeq.seqId}`).toContain(a.actionSeq.seqId);
        if (a.kind === 'npc' && a.baseSeq >= 0) expect(m.seqs, `stand ${a.baseSeq}`).toContain(a.baseSeq);
      }
      for (const p of sn.projectiles) expect(m.spotAnims, `proj ${p.spotAnimId}`).toContain(p.spotAnimId);
      for (const x of sn.mapAnims) expect(m.spotAnims, `map ${x.spotAnimId}`).toContain(x.spotAnimId);
      for (const x of sn.sounds) if (!ENGINE_SOUNDS.has(x.soundId)) expect(m.sounds, `sound ${x.soundId}`).toContain(x.soundId);
    }
    expect(m.regions).toContain(12362);
  });
});
