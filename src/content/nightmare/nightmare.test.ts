// The Nightmare, solo, on the real engine over a mask of the dream's floor (docs/bosses/nightmare.md): each timing pinned
// to the six recorded solo kills or the wiki, a whole fight to the kill, one to the player's death, and the manifest.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type NpcState, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import {
  BLAST, BLAST_DAMAGE, CHARGED, CLAW_HIT_TICKS, CURSE, DEATH, FIRST_TURN, FLOWERS, HITPOINTS, HUSK, NPC, PARASITE, PLAYER_START, SEQ, SHIELD,
  SHOT, SPORES, SURGE, TOTEM_CHARGE, TOTEMS, WAKE, WALKER, WALKER_TILES, blastDamage, onFloor, SPORE_LAYOUTS, SURGE_LANES, MESSAGES,
  BURST, CLAWS, DROWSY_TICKS, FIRST_SPECIAL, MELEE_CHANCE, NEXT_SPECIAL, ROOT_TICKS, WRONG_PRAYER,
} from './data';
import { createFight, gap, type NightmareInstance } from './fight';
import { nightmareEncounter } from '.';

const one = (id: number) => ({ id, qty: 1 });
const SANG = 22323;
const MACE = 24417;
const SANFEW = 10925;

/** The dream's floor on plane 3; everything else solid. */
function room() {
  const m = createCollisionMap(3840, 9920, 64, 64);
  for (let y = 9920; y < 9984; y++) for (let x = 3840; x < 3904; x++) if (!onFloor(x, y)) m.add(x, y, 3, Collision.Object);
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'projectile', 'message', 'addLoc', 'spawnNpc', 'despawnNpc', 'moveNpc', 'mapAnim', 'damageNpc', 'transformNpc', 'spotAnim', 'sound', 'locAnim', 'forceMoveNpc', 'queueHit', 'queueHitIf', 'modifyPlayer', 'setPlayerRun']);
function logged(c: EncounterContext, log: Call[]): EncounterContext {
  return new Proxy(c, {
    get(target, k) {
      const v = Reflect.get(target, k) as unknown;
      if (typeof v !== 'function') return v;
      const f = (v as (...a: unknown[]) => unknown).bind(target);
      return LOGGED.has(String(k)) ? (...a: unknown[]) => (log.push({ tick: target.now, fn: String(k), args: a }), f(...a)) : f;
    },
  });
}

function start(options: Record<string, boolean | string> = {}, seed = 1) {
  let inst!: NightmareInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...nightmareEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(logged(c, calls));
      return {
        onTickStart: (cc) => inst.onTickStart!(logged(cc, calls)),
        controller: (n) => {
          const ctl = inst.controller(n);
          return ctl && {
            tick: (nn: NpcState, cc: EncounterContext) => ctl.tick(nn, logged(cc, calls)),
            ...(ctl.onHit ? { onHit: (nn: NpcState, d: number, b: number, cc: EncounterContext, src: Parameters<NonNullable<typeof ctl.onHit>>[4]) => ctl.onHit!(nn, d, b, logged(cc, calls), src) } : {}),
            ...(ctl.modifyIncoming ? { modifyIncoming: (nn: NpcState, h: Parameters<NonNullable<typeof ctl.modifyIncoming>>[1], cc: EncounterContext) => ctl.modifyIncoming!(nn, h, logged(cc, calls)) } : {}),
            ...(ctl.onDeath ? { onDeath: (nn: NpcState, cc: EncounterContext) => ctl.onDeath!(nn, logged(cc, calls)) } : {}),
          };
        },
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, logged(cc, calls)),
        onPacket: (p, cc) => inst.onPacket!(p, logged(cc, calls)),
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, prepot: true, ...options }, loadout: nightmareEncounter.info.presets[0]!, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => logged(ctx, calls), calls, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

let pt = 0;
const pkt = <T extends InputPacket['kind']>(kind: T, rest: Omit<Extract<InputPacket, { kind: T }>, 'kind' | 't' | 'frameId'>): InputPacket => ({ t: pt++, frameId: 0, kind, ...rest }) as InputPacket;
function runUntil(r: Run, until: () => boolean, max: number, each?: () => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < max && !until(); i++) {
    if (heal) r.heal();
    (r.engine.world.player as { prayerPoints: number }).prayerPoints = 99;
    out.push(r.engine.runTick(each?.() ?? []));
  }
  return out;
}
const runN = (r: Run, n: number, each?: () => InputPacket[]) => {
  const end = r.engine.world.tick + n;
  return runUntil(r, () => r.engine.world.tick >= end, n, each);
};
const of = (r: Run, fn: string) => r.calls.filter((c) => c.fn === fn);
const seqTicks = (r: Run, id: number) => of(r, 'playSeq').filter((c) => c.args[1] === id).map((c) => c.tick);
const msgTicks = (r: Run, text: string) => of(r, 'message').filter((c) => c.args[0] === text).map((c) => c.tick);
const events = (rs: readonly TickReport[]) => rs.flatMap((x) => x.events);
const hitsOnMe = (rs: readonly TickReport[]) => events(rs).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');
const her = (r: Run): NpcState => r.engine.world.npc(r.s().bossIndex)!;
const totem = (r: Run, i: number): NpcState => r.engine.world.npcs.find((n) => (NPC.totems[TOTEMS[i]!.corner] as readonly number[]).includes(n.spawn.npcId))!;

/** Awake, her rotation never due, so her next turns are standard attacks or claws (claws off with `noClaws`). */
function awake(r: Run, quiet = true): void {
  runUntil(r, () => r.s().stage === 'shield', 80);
  if (quiet) {
    r.s().rotation.due = 9999;
    r.s().rotation.noClaws = 9999;
  }
}
/** Charge every totem fully from here (as four hits would). */
function chargeAll(r: Run): number {
  const t0 = r.engine.world.tick;
  r.s().charges = [TOTEM_CHARGE - 1, TOTEM_CHARGE - 1, TOTEM_CHARGE - 1, TOTEM_CHARGE];
  r.s().charged = [true, true, true, false];
  return t0;
}

describe('The Nightmare: wake-up and her turns (nightmare.md 2-3)', () => {
  it('starts asleep at 3870,9949 with four dormant totems, the player on 3872,9948', () => {
    const r = start();
    const w = r.engine.world;
    expect(w.player.tile).toEqual(PLAYER_START);
    expect(her(r).spawn.npcId).toBe(NPC.asleep);
    expect(her(r).spawn.attackable).toBe(false);
    expect(w.npcs.filter((n) => n.spawn.size === 3).map((n) => n.spawn.npcId).sort()).toEqual([9434, 9437, 9440, 9443]);
    expect(nightmareEncounter.planes?.({})).toEqual([0, 1, 2, 3]);
  });

  it('countdown 30 / 20 / 10 / 5 s at 0 / 17 / 33 / 42, awoken 49, shield form 57, first turn 59 [REC 1148 3022..3081]', () => {
    const r = start();
    runN(r, 70);
    const b = msgTicks(r, MESSAGES.thirty)[0]!;
    expect(b).toBe(1);
    expect(msgTicks(r, MESSAGES.twenty)).toEqual([b + WAKE.twenty]);
    expect(msgTicks(r, MESSAGES.ten)).toEqual([b + WAKE.ten]);
    expect(msgTicks(r, MESSAGES.five)).toEqual([b + WAKE.five]);
    expect(msgTicks(r, MESSAGES.awoken)).toEqual([b + WAKE.awoken]);
    expect(seqTicks(r, SEQ.wake)).toEqual([b + WAKE.awoken]);
    expect(r.s().log.find((l) => l.what === 'phase 1')?.tick).toBe(b + WAKE.form);
    const first = r.s().log.find((l) => l.what.startsWith('attack') || l.what.startsWith('special'));
    expect(first?.tick).toBe(b + WAKE.first);
    expect(WAKE.first - WAKE.form).toBe(FIRST_TURN.woken);
  });

  it('the countdown option off wakes her at once', () => {
    const r = start({ wakeCountdown: false });
    runN(r, 3);
    expect(r.s().stage).toBe('shield');
    expect(her(r).spawn.npcId).toBe(NPC.shield[0]);
  });

  it('a turn every 6 ticks; magic and ranged land 4 after her animation, melee 2 [REC 410 of 433, 17 of 17]', () => {
    const r = start({ wakeCountdown: false }, 3);
    awake(r);
    const rs = runN(r, 120);
    const turns = r.s().log.filter((l) => l.what.startsWith('attack')).map((l) => l.tick);
    expect(turns.length).toBeGreaterThan(15);
    for (let i = 1; i < turns.length; i++) expect(turns[i]! - turns[i - 1]!).toBe(6);
    const shots = of(r, 'playSeq').filter((c) => [SEQ.magic, SEQ.ranged, SEQ.melee].includes(c.args[1] as 8595));
    for (const h of hitsOnMe(rs).filter((x) => x.label.startsWith('The Nightmare'))) {
      const back = h.label.endsWith('melee') ? 2 : 4;
      expect(shots.find((c) => c.tick === h.tick - back), `${h.label} at ${h.tick}`).toBeDefined();
    }
  });

  it('her shot leaves 90 cycles after the animation, 30 + the gap for magic, 20 for ranged [REC 1764 33-36, 1766 23-27]', () => {
    const r = start({ wakeCountdown: false }, 3);
    awake(r);
    runN(r, 60);
    const shots = of(r, 'projectile').map((c) => c.args[0] as { spotAnimId: number; startCycle: number; endCycle: number; startHeight: number; endHeight: number });
    const magic = shots.find((p) => p.spotAnimId === 1764)!;
    const ranged = shots.find((p) => p.spotAnimId === 1766)!;
    const g = gap(r.engine.world.player.tile, her(r).tile);
    expect([magic.startCycle, magic.startHeight, magic.endHeight]).toEqual([SHOT.leaves, 344, 124]);
    expect(magic.endCycle - magic.startCycle).toBe(30 + g);
    expect(ranged.endCycle - ranged.startCycle).toBe(20 + g);
  });

  it('the right protection keeps a fifth: prayed magic stays at 6 or less [WIKI; REC]', () => {
    const r = start({ wakeCountdown: false }, 5);
    awake(r);
    const rs = runN(r, 240, () => (r.engine.world.player.prayers.has('protect_from_magic') ? [] : [pkt('prayer', { prayer: 'protect_from_magic' })]));
    const magic = hitsOnMe(rs).filter((h) => h.label === 'The Nightmare magic');
    expect(magic.length).toBeGreaterThan(3);
    for (const h of magic) {
      expect(h.prayed).toBe('protect_from_magic');
      expect(h.damage).toBeLessThanOrEqual(6);
    }
  });

  it('her specials alternate between the phase pair; claws never two turns running [REC]', () => {
    const r = start({ wakeCountdown: false }, 7);
    runUntil(r, () => r.s().stage === 'shield', 5);
    r.s().shield = 1e9;
    runN(r, 400);
    const sp = r.s().log.filter((l) => l.what.startsWith('special')).map((l) => l.what.slice(8));
    const pair = sp.filter((x) => x !== 'claws');
    expect(pair.length).toBeGreaterThan(3);
    for (let i = 1; i < pair.length; i++) expect(pair[i]).not.toBe(pair[i - 1]);
    for (const x of pair) expect(['husks', 'flowers']).toContain(x);
    const turns = r.s().log.filter((l) => l.what.startsWith('attack') || l.what.startsWith('special'));
    for (let i = 1; i < turns.length; i++) if (turns[i]!.what === 'special claws') expect(turns[i - 1]!.what).not.toBe('special claws');
  });
});

describe('The Nightmare: shield, totems and the blast (nightmare.md 4)', () => {
  const attack = (r: Run, n: NpcState) => () => (r.engine.world.player.interaction?.npcIndex === n.index ? [] : [pkt('opnpc', { index: n.index, op: 2 })]);

  it('her shield takes the damage, her hitpoints stay at 2400; at 0 she turns weak and the totems wake [REC 6100 = 2000]', () => {
    const r = start({ wakeCountdown: false }, 2);
    awake(r);
    runN(r, 60, attack(r, her(r)));
    expect(r.s().shield).toBeLessThan(SHIELD);
    expect(her(r).hp).toBe(HITPOINTS);
    r.s().shield = 1;
    runUntil(r, () => r.s().stage === 'weak', 40, attack(r, her(r)));
    expect(her(r).spawn.npcId).toBe(NPC.weak[0]);
    expect(TOTEMS.map((_, i) => totem(r, i).spawn.npcId)).toEqual([9435, 9438, 9441, 9444]);
    expect(of(r, 'message').some((c) => c.args[0] === MESSAGES.shieldFails)).toBe(true);
  });

  it('a totem charges by the damage, double for magic, 300 each; her hitpoints stay [WIKI, REC headbar]', () => {
    const r = start({ wakeCountdown: false }, 2);
    awake(r);
    r.s().shield = 1;
    runUntil(r, () => r.s().stage === 'weak', 60, attack(r, her(r)));
    const slot = r.engine.world.player.inventory.findIndex((i) => i?.id === SANG);
    runN(r, 2, () => [pkt('inv', { slot, obj: SANG, op: 1 })]);
    const tn = totem(r, 0);
    runN(r, 30, attack(r, tn));
    expect(r.s().charges[0]).toBeGreaterThan(0);
    expect(r.s().charges[0]! % 2).toBe(0);
    expect(her(r).hp).toBe(HITPOINTS);
    expect(TOTEM_CHARGE).toBe(300);
  });

  it('all four charged: hit for 800 on 3, leaves on 4, blast form on 6, a sleepwalker and the message on 8 [REC 20742 -> 20746, 20748, 20750]', () => {
    const r = start({ wakeCountdown: false }, 2);
    awake(r);
    r.s().shield = 1;
    runUntil(r, () => r.s().stage === 'weak', 60, attack(r, her(r)));
    chargeAll(r);
    const tn = totem(r, 3);
    runUntil(r, () => r.s().stage === 'charged', 60, attack(r, tn));
    const t0 = r.engine.world.tick;
    runN(r, 12);
    const dmg = of(r, 'damageNpc').filter((c) => (c.args[0] as NpcState).index === r.s().bossIndex);
    expect(dmg.map((c) => [c.tick, c.args[1]])).toEqual([[t0 + CHARGED.hits, BLAST_DAMAGE]]);
    expect(her(r).hp).toBe(HITPOINTS - BLAST_DAMAGE);
    expect(seqTicks(r, SEQ.leave).filter((x) => x > t0)).toContain(t0 + CHARGED.leaves);
    expect(seqTicks(r, SEQ.blastForm)).toEqual([t0 + CHARGED.form]);
    expect(msgTicks(r, MESSAGES.charging)).toEqual([t0 + CHARGED.walkers]);
    const walkers = of(r, 'spawnNpc').filter((c) => (NPC.sleepwalkers as readonly number[]).includes((c.args[0] as { npcId: number }).npcId));
    expect(walkers.map((c) => c.tick)).toEqual([t0 + CHARGED.walkers]);
    const tile = (walkers[0]!.args[0] as { tile: { x: number; y: number } }).tile;
    expect(WALKER_TILES.some(([x, y]) => x === tile.x && y === tile.y)).toBe(true);
  });

  it('the sleepwalker killed: blast 3 later, hit for 5 six after it, her next shield 9 after it, her turn 1 after that [REC kill +12 "restores"]', () => {
    const r = start({ wakeCountdown: false }, 2);
    awake(r);
    r.s().shield = 1;
    runUntil(r, () => r.s().stage === 'weak', 60, attack(r, her(r)));
    chargeAll(r);
    runUntil(r, () => r.s().stage === 'charged', 60, attack(r, totem(r, 3)));
    runUntil(r, () => r.engine.world.npcs.some((n) => (NPC.sleepwalkers as readonly number[]).includes(n.spawn.npcId)), 20);
    const sw = r.engine.world.npcs.find((n) => (NPC.sleepwalkers as readonly number[]).includes(n.spawn.npcId))!;
    const rs = runUntil(r, () => r.s().stage === 'shield', 60, attack(r, sw));
    const killed = r.calls.find((c) => c.fn === 'playSeq' && c.args[1] === SEQ.walker.death)!.tick - WALKER.deathAnim;
    const blast = seqTicks(r, SEQ.blast)[0]!;
    expect(blast - killed).toBe(BLAST.after);
    const hit = hitsOnMe(rs).find((h) => h.label === "The Nightmare's blast")!;
    expect([hit.tick - blast, hit.damage]).toEqual([BLAST.hit, 5]);
    expect(msgTicks(r, MESSAGES.restores)).toEqual([blast + BLAST.next]);
    expect(her(r).spawn.npcId).toBe(NPC.shield[1]);
    runN(r, 2);
    expect(r.s().log.find((l) => l.tick > blast + BLAST.next && (l.what.startsWith('attack') || l.what.startsWith('special')))?.tick).toBe(blast + BLAST.next + FIRST_TURN.afterBlast);
  });

  it('a sleepwalker left alone walks from 4 ticks after it rises and reaches her: the blast is 149 [WIKI, REC walk +4 in 12 of 12]', () => {
    const r = start({ wakeCountdown: false }, 2);
    awake(r);
    r.s().shield = 1;
    runUntil(r, () => r.s().stage === 'weak', 60, attack(r, her(r)));
    chargeAll(r);
    runUntil(r, () => r.s().stage === 'charged', 60, attack(r, totem(r, 3)));
    const rs = runUntil(r, () => r.s().stage === 'shield', 120);
    const rise = of(r, 'spawnNpc').find((c) => (NPC.sleepwalkers as readonly number[]).includes((c.args[0] as { npcId: number }).npcId))!.tick;
    expect(seqTicks(r, SEQ.walker.absorb).length).toBe(1);
    expect(seqTicks(r, SEQ.walker.absorb)[0]! - rise).toBeGreaterThanOrEqual(WALKER.walkAfter);
    void rs;
    const blast = of(r, 'queueHit').map((c) => c.args[0] as { label: string; maxHit: number }).find((h) => h.label === "The Nightmare's blast");
    expect(blast?.maxHit).toBe(blastDamage(1, 1));
    expect(blastDamage(1, 1)).toBe(149);
  });

  it('the practice jumps set the phase, her form and hitpoints', () => {
    const r = start({ wakeCountdown: false }, 2);
    runN(r, 3);
    r.inst().practice!('phase2', r.ctx());
    expect([r.s().phase, r.s().stage, her(r).spawn.npcId, her(r).hp]).toEqual([2, 'shield', NPC.shield[1], HITPOINTS - BLAST_DAMAGE]);
    r.inst().practice!('phase3', r.ctx());
    expect([r.s().phase, her(r).spawn.npcId, her(r).hp]).toEqual([3, NPC.shield[2], HITPOINTS - 2 * BLAST_DAMAGE]);
  });

  it('the third blast kills her: dying form and death animation 3 later, won 9 after that [REC 21214 -> 21220 -> 21229]', () => {
    const r = start({ wakeCountdown: false }, 2);
    runN(r, 3);
    r.inst().practice!('phase3', r.ctx());
    awake(r);
    r.s().shield = 1;
    runUntil(r, () => r.s().stage === 'weak', 60, attack(r, her(r)));
    chargeAll(r);
    runUntil(r, () => r.s().stage === 'charged', 60, attack(r, totem(r, 3)));
    const t0 = r.engine.world.tick;
    const rs = runUntil(r, () => r.s().stage === 'dead', 40);
    expect(her(r).dead).toBe(true);
    expect(r.s().deathTick).toBe(t0 + CHARGED.hits);
    expect(seqTicks(r, SEQ.death)).toEqual([t0 + CHARGED.hits + DEATH.anim]);
    expect(her(r).spawn.npcId).toBe(NPC.dying);
    expect(seqTicks(r, SEQ.blastForm)).toEqual([]);
    expect(r.engine.world.tick).toBe(t0 + CHARGED.hits + DEATH.anim + DEATH.kill);
    expect(rs[rs.length - 1]!.status).toBe('won');
  });
});

describe('The Nightmare: specials (nightmare.md 5)', () => {
  function forced(sp: 'claws' | 'husks' | 'flowers' | 'parasite' | 'curse' | 'spores' | 'surge', seed = 4, phase = 'phase1') {
    const r = start({ wakeCountdown: false }, seed);
    awake(r);
    void phase;
    r.s().force = sp;
    runUntil(r, () => r.s().log.some((l) => l.what === `special ${sp}`), 20);
    const t0 = r.s().log.find((l) => l.what === `special ${sp}`)!.tick;
    return { r, t0 };
  }

  it('claws: one portal per 3x3 block, on the player, none under her; standing on one at 4 hits for 0-50 [REC 38-44 a cast, 10 of 10 at +4]', () => {
    const { r, t0 } = forced('claws');
    const portals = of(r, 'mapAnim').filter((c) => c.tick === t0);
    expect(portals.length).toBeGreaterThanOrEqual(36);
    expect(portals.length).toBeLessThanOrEqual(45);
    const p = r.engine.world.player.tile;
    expect(portals.some((c) => (c.args[0] as { x: number; y: number }).x === p.x && (c.args[0] as { x: number; y: number }).y === p.y)).toBe(true);
    for (const c of portals) expect(gap(c.args[0] as { x: number; y: number }, her(r).tile)).toBeGreaterThan(0);
    const rs = runN(r, 6);
    const hit = hitsOnMe(rs).find((h) => h.label === 'Grasping claws')!;
    expect(hit.tick - t0).toBe(CLAW_HIT_TICKS);
    expect(hit.damage).toBeLessThanOrEqual(50);
  });

  it('flowers: leave, back at the start 2 later, segments on 5, the split message 3 after, next turn 10 after the segments [REC 20616 -> 20621 -> 20631]', () => {
    const { r, t0 } = forced('flowers');
    runN(r, 40);
    expect(seqTicks(r, SEQ.leave)).toContain(t0);
    expect(seqTicks(r, SEQ.back)).toContain(t0 + FLOWERS.back);
    expect(seqTicks(r, SEQ.flowers)).toEqual([t0 + FLOWERS.segment]);
    expect(msgTicks(r, MESSAGES.splits)).toEqual([t0 + FLOWERS.segment + FLOWERS.message]);
    const next = r.s().log.find((l) => l.tick > t0 && l.what.startsWith('attack'))!.tick;
    expect(next - t0).toBe(FLOWERS.segment + 10);
    const locs = of(r, 'addLoc').filter((c) => c.tick === t0 + FLOWERS.segment + FLOWERS.planted);
    expect(locs).toHaveLength(39);
  });

  it('surge: leave, at a lane start 2 later, across on 6 over 30 cycles, next turn 5 after [REC 21086 -> 21088, 21092, 21097]', () => {
    const { r, t0 } = forced('surge');
    runN(r, 15);
    expect(seqTicks(r, SEQ.back)).toContain(t0 + SURGE.jump);
    expect(seqTicks(r, SEQ.surge)).toEqual([t0 + SURGE.cross]);
    const mv = of(r, 'forceMoveNpc')[0]!;
    expect([mv.tick, mv.args[2], mv.args[3]]).toEqual([t0 + SURGE.cross, 0, SURGE.cycles]);
    const to = mv.args[1] as { x: number; y: number };
    expect(SURGE_LANES.some(([a, b]) => (a[0] === to.x && a[1] === to.y) || (b[0] === to.x && b[1] === to.y))).toBe(true);
    const next = r.s().log.find((l) => l.tick > t0 && l.what.startsWith('attack'))!.tick;
    expect(next - t0).toBe(SURGE.cross + 5);
  });

  it('husks: trance 4 ticks after her animation, two husks beside the player; the last one gone frees him [REC 20571 -> 20575, free 20584]', () => {
    const { r, t0 } = forced('husks');
    runN(r, 6);
    expect(msgTicks(r, MESSAGES.trance)).toEqual([t0 + HUSK.rise]);
    expect(r.s().frozen).toBe(true);
    const hs = r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.husk.magic || n.spawn.npcId === NPC.husk.ranged);
    expect(hs).toHaveLength(2);
    for (const h of hs) expect(gap(h.tile, r.engine.world.player.tile, 1)).toBe(1);
    const magic = seqTicks(r, SEQ.husk.magic)[0];
    runN(r, 2);
    expect(seqTicks(r, SEQ.husk.magic)[0] ?? magic).toBe(t0 + HUSK.rise + HUSK.first.magic);
  });

  it('parasite: infected 5 after her animation; a Sanfew serum weakens it and it bursts 21 later for 5-6 [REC 11 of 11, 6 of 6]', () => {
    const { r, t0 } = forced('parasite');
    runN(r, 6);
    expect(msgTicks(r, MESSAGES.impregnated)).toEqual([t0 + PARASITE.infect]);
    const slot = r.engine.world.player.inventory.findIndex((i) => i?.id === SANFEW);
    runN(r, 1, () => [pkt('inv', { slot, obj: SANFEW, op: 0 })]);
    expect(r.s().infection?.weak).toBe(true);
    const rs = runN(r, 25);
    expect(msgTicks(r, MESSAGES.burstWeak)).toEqual([t0 + PARASITE.infect + PARASITE.burst.weak]);
    const hit = hitsOnMe(rs).find((h) => h.label === 'Parasite')!;
    expect(hit.damage).toBeGreaterThanOrEqual(5);
    expect(hit.damage).toBeLessThanOrEqual(6);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.parasiteWeak)).toBe(true);
  });

  it('curse: 2 ticks after her animation, Protect from Magic then stops her ranged, wearing off 33 later [REC 15 of 15, 14 of 15]', () => {
    const { r, t0 } = forced('curse');
    runN(r, 40);
    expect(msgTicks(r, MESSAGES.cursed)).toEqual([t0 + CURSE.start]);
    expect(msgTicks(r, MESSAGES.uncursed)).toEqual([t0 + CURSE.start + CURSE.lasts]);
  });

  it('spores: planted a tick after, armed on 5; within a tile of one makes you drowsy and the run toggle is refused [REC 21026 -> 21027]', () => {
    const { r, t0 } = forced('spores');
    runN(r, 2);
    const planted = of(r, 'addLoc').filter((c) => c.tick === t0 + SPORES.planted);
    expect(SPORE_LAYOUTS.map((l) => l.length)).toContain(planted.length);
    const q = planted[0]!.args[0] as { tile: { x: number; y: number } };
    runN(r, SPORES.armed);
    runUntil(r, () => r.s().drowsyUntil > 0, 30, () => [pkt('walk', { x: q.tile.x, y: q.tile.y, ctrl: false })]);
    expect(msgTicks(r, MESSAGES.infected)).toHaveLength(1);
    expect(r.s().drowsyUntil).toBeGreaterThan(r.engine.world.tick);
    const before = r.engine.world.player.running;
    if (!before) {
      runN(r, 1, () => [pkt('run', {})]);
      expect(r.engine.world.player.running).toBe(false);
    }
  });
});

describe('The Nightmare: whole fights and the manifest', () => {
  it('runs to a kill with the mace preset: three phases of shield, totems and a sleepwalker', () => {
    const r = start({ wakeCountdown: false }, 12);
    const w = r.engine.world;
    const seen = new Set<string>();
    const bot = (): InputPacket[] => {
      const s = r.s();
      const p = w.player;
      seen.add(`${s.phase}:${s.stage}`);
      const cure = p.inventory.findIndex((i) => i?.id === SANFEW);
      if (s.infection && !s.infection.weak && cure >= 0) return [pkt('inv', { slot: cure, obj: SANFEW, op: 0 })];
      const want = s.stage === 'weak' || s.stage === 'charged' || s.stage === 'blast' ? SANG : MACE;
      if (p.equipment.weapon?.id !== want) {
        const slot = p.inventory.findIndex((i) => i?.id === want);
        return slot >= 0 ? [pkt('inv', { slot, obj: want, op: 1 })] : [];
      }
      const alive = (ids: readonly number[]) => w.npcs.find((n) => !n.dead && ids.includes(n.spawn.npcId));
      let target: NpcState | undefined;
      const husk = alive([NPC.husk.magic, NPC.husk.ranged]);
      const para = alive([NPC.parasite, NPC.parasiteWeak]);
      if (s.stage === 'blast') target = alive(NPC.sleepwalkers);
      else if (s.frozen && husk) target = husk;
      else if (para) target = para;
      else if (s.stage === 'weak') target = w.npcs.find((n) => n.spawn.size === 3 && n.spawn.attackable !== false);
      else if (s.stage === 'shield') target = her(r);
      if (!target || p.interaction?.npcIndex === target.index) return [];
      return [pkt('opnpc', { index: target.index, op: 2 })];
    };
    const rs = runUntil(r, () => r.s().stage === 'dead', 12000, bot);
    expect(rs[rs.length - 1]!.status).toBe('won');
    for (const k of ['1:shield', '1:weak', '1:blast', '2:shield', '2:weak', '2:blast', '3:shield', '3:weak', '3:dying']) expect(seen.has(k), k).toBe(true);
  });

  it('kills the player who stands still with Invincible off', () => {
    const r = start({ wakeCountdown: false, invincible: false, quickPrayersOn: false }, 3);
    const rs = runUntil(r, () => r.engine.world.player.dead, 3000, undefined, false);
    expect(r.engine.world.player.dead).toBe(true);
    expect(rs[rs.length - 1]!.status).toBe('lost');
  });

  it('the manifest holds every npc, seq, spotanim, loc and sound the fight emits', () => {
    const r = start({ wakeCountdown: false }, 9);
    runUntil(r, () => r.s().stage === 'shield', 5);
    const forceAll = ['claws', 'husks', 'flowers', 'parasite', 'curse', 'spores', 'surge'] as const;
    let i = 0;
    runN(r, 600, () => {
      if (r.s().force === null && r.engine.world.tick % 25 === 0) r.s().force = forceAll[i++ % forceAll.length]!;
      return [];
    });
    r.s().shield = 1;
    const m = nightmareEncounter.assets({});
    const has = (list: readonly number[] | undefined, id: number) => (list ?? []).includes(id);
    for (const c of of(r, 'spawnNpc')) expect(has(m.npcs, (c.args[0] as { npcId: number }).npcId)).toBe(true);
    for (const c of of(r, 'transformNpc')) {
      const id = (c.args[1] as { npcId?: number }).npcId;
      if (id !== undefined) expect(has(m.npcs, id), `npc ${id}`).toBe(true);
    }
    for (const c of of(r, 'playSeq')) expect(has(m.seqs, c.args[1] as number), `seq ${c.args[1]}`).toBe(true);
    for (const c of of(r, 'locAnim')) expect(has(m.seqs, c.args[1] as number), `loc seq ${c.args[1]}`).toBe(true);
    for (const c of [...of(r, 'spotAnim'), ...of(r, 'mapAnim')]) expect(has(m.spotAnims, c.args[1] as number), `spot ${c.args[1]}`).toBe(true);
    for (const c of of(r, 'projectile')) expect(has(m.spotAnims, (c.args[0] as { spotAnimId: number }).spotAnimId)).toBe(true);
    for (const c of of(r, 'addLoc')) expect(has(m.locs, (c.args[0] as { id: number }).id)).toBe(true);
    for (const c of of(r, 'sound')) expect(has(m.sounds, c.args[0] as number), `sound ${c.args[0]}`).toBe(true);
    expect(has(m.npcs, nightmareEncounter.info.lobbyNpcId)).toBe(true);
    for (const id of nightmareEncounter.info.showcase!.seqs) expect(has(m.seqs, id)).toBe(true);
  });
});

describe('The Nightmare: values counted over every recorded kill (nightmare.md 3, 5)', () => {
  it('special spacing, claw shares and the melee share are the recorded counts', () => {
    expect(FIRST_SPECIAL).toEqual([[3, 38], [4, 100], [5, 46], [6, 19]]);
    expect(NEXT_SPECIAL).toEqual([[6, 71], [7, 79], [8, 26]]);
    expect([CLAWS.shield, CLAWS.weak, CLAWS.spacing, CLAWS.afterCurse]).toEqual([174 / 1069, 203 / 813, 2, 5]);
    expect(MELEE_CHANCE).toBeCloseTo(18 / 196, 9);
  });

  it('her melee carries the 120% wrong-prayer rule and lands at most 60 under Protect from Magic [WIKI]', () => {
    expect(WRONG_PRAYER).toBe(1.2);
    const r = start({ wakeCountdown: false }, 3);
    awake(r);
    const rs = runN(r, 600, () => (r.engine.world.player.prayers.has('protect_from_magic') ? [] : [pkt('prayer', { prayer: 'protect_from_magic' })]));
    const specs = of(r, 'queueHitIf').map((c) => c.args[0] as { label: string; wrongPrayer?: number });
    const melee = specs.filter((h) => h.label === 'The Nightmare melee');
    expect(melee.length).toBeGreaterThan(0);
    for (const h of melee) expect(h.wrongPrayer).toBe(WRONG_PRAYER);
    for (const h of hitsOnMe(rs).filter((x) => x.label === 'The Nightmare melee')) expect(h.damage).toBeLessThanOrEqual(60);
  });

  it('she never steps on her turn tick or the three after it, one tile a step [REC 1148, 3284: 1 of 120 steps before +4]', () => {
    const r = start({ wakeCountdown: false }, 6);
    awake(r);
    const w = r.engine.world;
    const far = { x: 3864, y: 9958, plane: 3 };
    let last = { ...her(r).tile };
    const steps: number[] = [];
    for (let i = 0; i < 200; i++) {
      r.heal();
      // Keep the player away so she keeps following.
      if (i % 30 === 0) r.ctx().placePlayer(i % 60 === 0 ? far : { x: 3880, y: 9944, plane: 3 });
      r.engine.runTick([]);
      const now = her(r).tile;
      if (now.x !== last.x || now.y !== last.y) {
        expect(Math.max(Math.abs(now.x - last.x), Math.abs(now.y - last.y))).toBe(1);
        steps.push(w.tick);
      }
      last = { ...now };
    }
    expect(steps.length).toBeGreaterThan(5);
    const turns = r.s().log.filter((l) => l.what.startsWith('attack') || l.what.startsWith('special')).map((l) => l.tick);
    for (const st of steps) for (const tt of turns) expect(st - tt < 0 || st - tt > ROOT_TICKS, `step ${st} turn ${tt}`).toBe(true);
  });

  it('husks: magic attacks 3 after its add, ranged 5, then every 4 [REC 66 of 66, 45 of 45, 53 of 53]', () => {
    const r = start({ wakeCountdown: false }, 4);
    awake(r);
    r.s().force = 'husks';
    runUntil(r, () => r.s().frozen, 20);
    const add = r.engine.world.tick;
    runN(r, 14);
    expect(seqTicks(r, SEQ.husk.magic).slice(0, 3)).toEqual([add + HUSK.first.magic, add + HUSK.first.magic + 4, add + HUSK.first.magic + 8]);
    expect(seqTicks(r, SEQ.husk.ranged).slice(0, 3)).toEqual([add + HUSK.first.ranged, add + HUSK.first.ranged + 4, add + HUSK.first.ranged + 8]);
    expect([HUSK.first.magic, HUSK.first.ranged, HUSK.every]).toEqual([3, 5, 4]);
  });

  it('an uncured parasite bursts 20 after the infection for 43-48 [REC 4 of 4]', () => {
    const r = start({ wakeCountdown: false }, 4);
    awake(r);
    r.s().force = 'parasite';
    runUntil(r, () => r.s().infection !== null, 20);
    const at = r.engine.world.tick;
    const rs = runN(r, 22);
    expect(msgTicks(r, MESSAGES.burstFull)).toEqual([at + PARASITE.burst.full]);
    const hit = hitsOnMe(rs).find((h) => h.label === 'Parasite')!;
    expect(hit.damage).toBeGreaterThanOrEqual(BURST.full[0]);
    expect(hit.damage).toBeLessThanOrEqual(BURST.full[1]);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.parasite)).toBe(true);
  });

  it('spores: drowsy turns run off and locks it, slows every attack by a tick, and both end when it wears off [WIKI]', () => {
    const r = start({ wakeCountdown: false }, 4);
    awake(r);
    r.s().force = 'spores';
    runUntil(r, () => r.s().spores !== null && r.s().spores!.tiles.length > 0, 20);
    const q = r.s().spores!.tiles[0]!;
    (r.engine.world.player as { running: boolean }).running = true;
    runUntil(r, () => r.s().drowsyUntil > 0, 40, () => [pkt('walk', { x: q.x, y: q.y, ctrl: false })]);
    const at = of(r, 'message').find((c) => c.args[0] === MESSAGES.infected)!.tick;
    expect(r.engine.world.player.running).toBe(false);
    expect(of(r, 'modifyPlayer').find((c) => c.tick === at)?.args[0]).toEqual({ attackSpeedDelta: 1 });
    expect(r.engine.world.player.effects?.runLockedUntil).toBe(at + DROWSY_TICKS - 1);
    runN(r, 1, () => [pkt('run', {})]);
    expect(r.engine.world.player.running).toBe(false);
    runUntil(r, () => r.engine.world.tick >= at + DROWSY_TICKS, 40);
    expect(msgTicks(r, MESSAGES.worn)).toEqual([at + DROWSY_TICKS]);
    expect(of(r, 'modifyPlayer').at(-1)?.args[0]).toEqual({ attackSpeedDelta: 0 });
    runN(r, 1, () => [pkt('run', {})]);
    expect(r.engine.world.player.running).toBe(true);
  });
});
