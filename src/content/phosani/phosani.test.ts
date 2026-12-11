// Phosani's Nightmare on the real engine over a mask of the dream's floor (docs/bosses/phosani.md): each timing pinned to
// replays/bosses/OSRS-Phosani.bin (one full kill) or the wiki, then a whole fight to the kill with a preset.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type NpcState, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import {
  BLAST, BLAST_SHARE, DESPERATION, FLOWERS, FORM_SPECIALS, HITPOINTS, MELEE_CHANCE, NPC, PARASITE, SPECIAL_CLOCK, PHASES, PLAYER_START, RUN, SEQ, SHIELD, SPORES, SURGE, TOTEMS, WAKE, WALKER,
  blastDamage, isFloor, yawnDrain, FLOOR,
} from './data';
import { createFight, type PhosaniInstance } from './fight';
import { phosaniEncounter } from '.';

const one = (id: number) => ({ id, qty: 1 });

/** The dream's floor on plane 3; everything else solid. */
function room() {
  const m = createCollisionMap(3840, 9920, 64, 64);
  for (let y = 9920; y < 9984; y++) for (let x = 3840; x < 3904; x++) if (!isFloor(x, y)) m.add(x, y, 3, Collision.Object);
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'projectile', 'message', 'addLoc', 'removeLoc', 'spawnNpc', 'despawnNpc', 'moveNpc', 'holdPlayer', 'mapAnim', 'disablePrayer', 'damageNpc']);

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

const SCYTHE = 22325;
const SHADOW = 22323;
const SANFEW = 10925;

function start(options: Record<string, boolean | string> = {}, seed = 1, inv: number[] = []) {
  let inst!: PhosaniInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...phosaniEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(recording(c, calls));
      return {
        onTickStart: (cc) => inst.onTickStart!(recording(cc, calls)),
        controller: (n) => {
          const ctl = inst.controller(n);
          return ctl && {
            tick: (nn: NpcState, cc: EncounterContext) => ctl.tick(nn, recording(cc, calls)),
            ...(ctl.onHit ? { onHit: (nn: NpcState, d: number, b: number, cc: EncounterContext, src: Parameters<NonNullable<typeof ctl.onHit>>[4]) => ctl.onHit!(nn, d, b, recording(cc, calls), src) } : {}),
            ...(ctl.modifyIncoming ? { modifyIncoming: (nn: NpcState, h: Parameters<NonNullable<typeof ctl.modifyIncoming>>[1], cc: EncounterContext) => ctl.modifyIncoming!(nn, h, recording(cc, calls)) } : {}),
            ...(ctl.onDeath ? { onDeath: (nn: NpcState, cc: EncounterContext) => ctl.onDeath!(nn, recording(cc, calls)) } : {}),
          };
        },
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, recording(cc, calls)),
        onPacket: (p, cc) => inst.onPacket!(p, recording(cc, calls)),
      };
    },
  };
  const engine = createEngine();
  void inv;
  // The preset's Tumeken's shadow is a cache-built item row; the default tables of a test have the Sanguinesti staff instead.
  const preset = phosaniEncounter.info.presets[1]!;
  const lo = { ...preset, inventory: preset.inventory.map((i) => (i?.id === 27275 ? one(SHADOW) : i)) };
  engine.start({ encounter: enc, options: { invincible: true, prepot: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, calls, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

let pt = 0;
const pkt = <T extends InputPacket['kind']>(kind: T, rest: Omit<Extract<InputPacket, { kind: T }>, 'kind' | 't' | 'frameId'>): InputPacket => ({ t: pt++, frameId: 0, kind, ...rest }) as InputPacket;

function runUntil(r: Run, until: () => boolean, max: number, each?: () => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < max && !until(); i++) {
    r.heal();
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
const msgTick = (r: Run, text: string) => of(r, 'message').filter((c) => c.args[0] === text).map((c) => c.tick);
const events = (rs: readonly TickReport[]) => rs.flatMap((x) => x.events);
const attackEvents = (rs: readonly TickReport[]) => events(rs).filter((e): e is Extract<CombatEvent, { kind: 'attack' }> => e.kind === 'attack');
const hitsOnMe = (rs: readonly TickReport[]) =>
  events(rs).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');
const npcs = (r: Run, id: number) => r.engine.world.npcs.filter((n) => n.spawn.npcId === id && !n.dead);
const boss = (r: Run): NpcState => r.engine.world.npc(r.s().bossIndex)!;
const FORM_IDS: number[] = NPC.forms.flatMap((f) => [f.form, f.weak]);

/** Past the wake-up with her specials off: the next attack is at s.nextAttack. */
function awake(r: Run, quiet = true): void {
  runUntil(r, () => r.s().stage === 'shield', 60);
  if (quiet) r.s().clock = null;
}

describe('Phosani: the dream (phosani.md 2)', () => {
  it('draws the planes below the dream: its floor is plane 2 locs, plane 3 terrain is hidden', () => {
    expect(phosaniEncounter.planes?.({})).toEqual([0, 1, 2, 3]);
  });

  it('starts asleep with four dormant totems, the player south of her', () => {
    const r = start();
    const w = r.engine.world;
    expect(w.player.tile).toEqual(PLAYER_START);
    expect(w.npcs.filter((n) => n.spawn.npcId === NPC.asleep)).toHaveLength(1);
    expect(w.npcs.filter((n) => n.spawn.attackable === false && n.spawn.size === 3).map((n) => n.spawn.npcId).sort()).toEqual([9434, 9437, 9440, 9443]);
    expect(boss(r).spawn.attackable).toBe(false);
  });

  it('wake-up: messages 9 and 7 ticks apart, her form at 27, first attack at 29 [REC 102/111/118, first attack 10 after "awoken"]', () => {
    const r = start();
    const rs = runN(r, 40);
    expect(msgTick(r, 'The Nightmare will awaken in 10 seconds!')).toEqual([WAKE.tenSeconds]);
    expect(msgTick(r, 'The Nightmare will awaken in 5 seconds!')).toEqual([WAKE.fiveSeconds]);
    expect(msgTick(r, 'The Nightmare has awoken!')).toEqual([WAKE.awoken]);
    expect(WAKE.fiveSeconds - WAKE.tenSeconds).toBe(9);
    expect(WAKE.awoken - WAKE.fiveSeconds).toBe(7);
    expect(r.s().log.find((l) => l.what === 'woke')?.tick).toBe(WAKE.form);
    expect(FORM_IDS).toContain(boss(r).spawn.npcId);
    expect(attackEvents(rs)[0]?.tick).toBe(WAKE.form + 2);
  });

  it('the wake-up option off wakes her at once', () => {
    const r = start({ wakeCountdown: false });
    runN(r, 3);
    expect(r.s().stage).toBe('shield');
  });

  it('her forms come in the cycle 9416, 11153, 9418, 9417 from a random start, one a phase [REC 9416 -> 11153 -> 9418]', () => {
    const cycle = NPC.forms.map((f) => f.form);
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start({}, seed);
      const ix = r.s().forms;
      expect(ix[1]).toBe((ix[0]! + 1) % 4);
      expect(ix[2]).toBe((ix[0]! + 2) % 4);
      expect(cycle).toEqual([9416, 11153, 9418, 9417]);
    }
  });
});

describe('Phosani: when her specials come (phosani.md 5)', () => {
  /** Her turns in phase 1 with form 9416 (no trance), the player idle: 'attack <style>' or 'special <name>'. */
  function turns(seed: number): string[] | null {
    const r = start({ wakeCountdown: false }, seed);
    if (r.s().forms[0] !== 0) return null;
    runUntil(r, () => r.s().stage === 'shield', 60);
    // Auto retaliate can break her shield: stop at the blast.
    runUntil(r, () => r.s().stage === 'blast' || r.s().phase !== 1, 900);
    return r.s().log.map((l) => l.what).filter((w) => w.startsWith('attack ') || w.startsWith('special '));
  }

  it('her set special on a swing count: first after 2-5 swings, then 4-8 (claws counted, a claw run 4); claws never first or back to back; the set in order [REC]', () => {
    const list = FORM_SPECIALS[0]!;
    let sets = 0;
    let claws = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const seq = turns(seed);
      if (!seq) continue;
      expect(seq[0]).not.toBe('special claws');
      let n = 0;
      let lastSet: string | null = null;
      let prev = '';
      for (const w of seq) {
        if (w === 'special claws') {
          expect(prev).not.toBe(w);
          claws++;
          n++;
        } else if (w.startsWith('attack ')) n++;
        else {
          const sp = w.slice(8);
          const [lo, hi] = lastSet === null ? [2, 5] : [4, 8];
          expect(n).toBeGreaterThanOrEqual(lo);
          // A surge still on holds the special one swing.
          expect(n).toBeLessThanOrEqual(hi + 1);
          if (lastSet !== null) expect(sp).toBe(list[(list.indexOf(lastSet as never) + 1) % 3]);
          lastSet = sp;
          n = sp === 'flowers' || sp === 'spores' ? SPECIAL_CLOCK.runSwings : 0;
          sets++;
        }
        prev = w;
      }
    }
    expect(sets).toBeGreaterThan(20);
    expect(claws).toBeGreaterThan(5);
  });

  it('melee only with the player in reach: 6% of her attacks in phases 1-2, 29% in phase 3 [REC 9 of 142, 29 of 100]', () => {
    expect(MELEE_CHANCE).toEqual({ early: 0.06, last: 0.29 });
  });
});

describe('Phosani: standard attacks (phosani.md 3)', () => {
  it('every 6 ticks, magic and ranged landing 4 after her animation, melee 2 [REC magic 128 -> hit 132, melee 134 -> 136]', () => {
    const r = start({}, 3);
    awake(r);
    const rs = runN(r, 80);
    const ticks = attackEvents(rs).map((e) => e.tick);
    expect(ticks.length).toBeGreaterThan(8);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(6);
    const shots = of(r, 'playSeq').filter((c) => [SEQ.magic, SEQ.ranged, SEQ.melee].includes(c.args[1] as 8595));
    expect(shots.length).toBeGreaterThan(8);
    const hits = hitsOnMe(rs).filter((h) => h.label.startsWith("Phosani's Nightmare"));
    for (const h of hits) {
      const shot = shots.find((c) => c.tick === h.tick - (h.label.endsWith('melee') ? 2 : 4));
      expect(shot, `${h.label} at ${h.tick}`).toBeDefined();
    }
  });

  it('her projectile leaves 3 ticks after the animation with the recorded heights [REC 1764 346 -> 124]', () => {
    const r = start({}, 3);
    awake(r);
    runN(r, 40);
    const p = of(r, 'projectile').find((c) => [1764, 1766].includes((c.args[0] as { spotAnimId: number }).spotAnimId))!;
    const a = p.args[0] as { startCycle: number; startHeight: number; endHeight: number; slope: number };
    expect([a.startCycle, a.startHeight, a.endHeight, a.slope]).toEqual([90, 346, 124, 14]);
  });

  /** Keeps `prayer` on, clicking it only when it is off. */
  const keep = (r: Run, prayer: 'protect_from_magic' | 'protect_from_missiles' | 'protect_from_melee') => () =>
    r.engine.world.player.prayers.has(prayer) ? [] : [pkt('prayer', { prayer })];

  it('the matching protection prayer blocks her standard attack', () => {
    const r = start({}, 3);
    awake(r);
    const rs = runN(r, 90, keep(r, 'protect_from_magic'));
    const magic = hitsOnMe(rs).filter((h) => h.label === "Phosani's Nightmare magic");
    expect(magic.length).toBeGreaterThan(2);
    for (const h of magic) {
      expect(h.prayed).toBe('protect_from_magic');
      expect(h.damage).toBe(0);
    }
  });

  it('phase 3 turns off the protection that would stop the attack on her animation tick, and no other [WIKI, REC "disabled your prayer"]', () => {
    const r = start({}, 3);
    awake(r);
    r.s().phase = 3;
    const rs = runN(r, 120, keep(r, 'protect_from_magic'));
    void rs;
    const off = of(r, 'disablePrayer');
    const magic = of(r, 'playSeq').filter((c) => c.args[1] === SEQ.magic).map((c) => c.tick);
    const others = of(r, 'playSeq').filter((c) => c.args[1] === SEQ.ranged).map((c) => c.tick);
    expect(magic.length).toBeGreaterThan(1);
    expect(off.map((c) => c.tick)).toEqual(magic);
    expect(off.every((c) => c.args[0] === 'protect_from_magic')).toBe(true);
    expect(others.length).toBeGreaterThan(0);
  });

  it('phases 1 and 2 leave the prayer on', () => {
    const r = start({}, 3);
    awake(r);
    runN(r, 120, keep(r, 'protect_from_magic'));
    expect(of(r, 'disablePrayer')).toHaveLength(0);
  });
});

describe('Phosani: her shield and the totems (phosani.md 4)', () => {
  function attack(r: Run, target: () => number | undefined): () => InputPacket[] {
    return () => {
      const i = target();
      const p = r.engine.world.player;
      return i !== undefined && p.interaction?.npcIndex !== i ? [pkt('opnpc', { index: i, op: 2 })] : [];
    };
  }
  const wield = (r: Run, id: number): InputPacket[] =>
    r.engine.world.player.equipment.weapon?.id === id ? [] : [pkt('inv', { slot: r.engine.world.player.inventory.findIndex((i) => i?.id === id), obj: id, op: 1 })];

  it('melee wears the shield down and her hitpoints do not move; it breaks at 400 into the weakened form and wakes the totems', () => {
    const r = start({ wakeCountdown: false }, 2);
    awake(r);
    expect(r.s().shield).toBe(SHIELD);
    runUntil(r, () => r.s().shield < SHIELD, 80, attack(r, () => r.s().bossIndex));
    expect(r.s().shield).toBeLessThan(SHIELD);
    expect(boss(r).hp).toBe(HITPOINTS);
    runUntil(r, () => r.s().stage === 'totems', 400, attack(r, () => r.s().bossIndex));
    expect(r.s().stage).toBe('totems');
    expect(boss(r).hp).toBe(HITPOINTS);
    expect(NPC.forms.map((f) => f.weak)).toContain(boss(r).spawn.npcId);
    expect(msgTick(r, "As the Nightmare's shield fails, the totems in the area are activated.")).toHaveLength(1);
    expect(r.engine.world.npcs.filter((n) => n.spawn.attackable && n.spawn.size === 3)).toHaveLength(4);
  });

  /** In the totem stage with a magic weapon in hand, fresh. */
  function totemStage(seed: number): Run {
    const r = start({ wakeCountdown: false }, seed);
    awake(r);
    r.s().shield = 1;
    runUntil(r, () => r.s().stage === 'totems', 400, attack(r, () => r.s().bossIndex));
    r.engine.runTick(wield(r, SHADOW));
    expect(r.engine.world.player.equipment.weapon?.id).toBe(SHADOW);
    return r;
  }
  const totemNpc = (r: Run, i: number) => r.engine.world.npcs.find((n) => !n.dead && n.spawn.size === 3 && n.spawn.npcId === NPC.totems[TOTEMS[i]!.corner][1]);

  it('a hit on a totem charges it by its damage, doubled for magic; her hitpoints stay', () => {
    const r = totemStage(2);
    r.s().clock = null;
    runUntil(r, () => r.s().charges[0]! > 0, 80, attack(r, () => totemNpc(r, 0)?.index));
    const c = r.s().charges[0]!;
    expect(c).toBeGreaterThan(0);
    expect(c % 2).toBe(0);
    expect(c).toBeLessThanOrEqual(200);
    expect(boss(r).hp).toBe(HITPOINTS);
  });

  it('the last totem charged: she is hit for a third on 3, leaves on 4, comes back in her blast form on 6, the charge message on 8 [REC 259 -> 262, 263, 265, 267]', () => {
    expect([BLAST.hits, BLAST.leaves, BLAST.form]).toEqual([3, 4, 6]);
    const r = totemStage(2);
    r.s().clock = null;
    r.s().charges = [200, 200, 200, 199];
    r.s().charged = [true, true, true, false];
    runUntil(r, () => r.s().stage === 'blast', 80, attack(r, () => totemNpc(r, 3)?.index));
    expect(r.s().stage).toBe('blast');
    const t0 = msgTick(r, 'All four totems are fully charged.')[0]!;
    expect(r.engine.world.tick).toBe(t0);
    runN(r, 9);
    const hit = of(r, 'damageNpc').find((c) => c.args[1] === BLAST_SHARE)!;
    expect(hit.tick).toBe(t0 + BLAST.hits);
    expect(seqTicks(r, SEQ.leave).filter((t) => t === t0 + BLAST.leaves)).toHaveLength(1);
    expect(seqTicks(r, SEQ.blastForm)).toEqual([t0 + BLAST.form]);
    expect(msgTick(r, 'The Nightmare begins to charge up a devastating attack.')).toEqual([t0 + BLAST.form + WALKER.rise]);
    expect(boss(r).spawn.npcId).toBe(NPC.blast);
    expect(boss(r).hp).toBe(HITPOINTS - BLAST_SHARE);
    expect(npcs(r, NPC.sleepwalker)).toHaveLength(2);
  });

  it('after the sleepwalkers the blast lands and her next form comes with a restored shield [WIKI, REC 287]', () => {
    const r = totemStage(2);
    r.s().clock = null;
    r.s().charges = [200, 200, 200, 199];
    r.s().charged = [true, true, true, false];
    runUntil(r, () => r.s().stage === 'blast', 80, attack(r, () => totemNpc(r, 3)?.index));
    const w = r.engine.world;
    const rs = runUntil(r, () => r.s().phase === 2 && r.s().stage === 'shield', 120, () => {
      const walker = w.npcs.find((n) => !n.dead && n.spawn.npcId === NPC.sleepwalker);
      return walker && w.player.interaction?.npcIndex !== walker.index ? [pkt('opnpc', { index: walker.index, op: 2 })] : [];
    });
    expect(r.s().phase).toBe(2);
    expect(msgTick(r, 'The Nightmare restores her shield.')).toHaveLength(1);
    const blast = hitsOnMe(rs).find((h) => h.label === "The Nightmare's blast");
    // 5 with both killed, 77 with one taken in, 149 with both [WIKI table].
    expect([5, 77, 149]).toContain(blast?.damage);
    expect(r.s().shield).toBe(SHIELD);
    expect(boss(r).spawn.npcId).toBe(NPC.forms[r.s().forms[1]!]!.form);
  });

  it('blast damage 5 + 144 shared over those that reached her: 5 / 41 / 77 / 113 / 149 with four, 5 / 53 / 101 / 149 with three [WIKI table]', () => {
    expect([0, 1, 2, 3, 4].map((k) => blastDamage(k, 4))).toEqual([5, 41, 77, 113, 149]);
    expect([0, 1, 2, 3].map((k) => blastDamage(k, 3))).toEqual([5, 53, 101, 149]);
    expect([0, 1, 2].map((k) => blastDamage(k, 2))).toEqual([5, 77, 149]);
    expect(BLAST_SHARE).toBe(1066);
    expect(HITPOINTS - 2 * BLAST_SHARE).toBe(1068);
  });
});

describe('Phosani: specials (phosani.md 5)', () => {
  /** Force a special at her next turn and return the tick of it. */
  function special(r: Run, sp: Parameters<typeof Object.assign>[1] & string): number {
    awake(r);
    r.s().force = sp as never;
    const at = r.s().nextAttack;
    runUntil(r, () => r.engine.world.tick >= at, 40);
    r.s().clock = null;
    return at;
  }

  it('flowers: leave, back 2, segment 5, claws 14, a set every 5 for 5 sets, end 5 after the last, next turn 6 later [REC 158, 160, 163, 172..192, 197, 203]', () => {
    const r = start({ wakeCountdown: false }, 4);
    const x = special(r, 'flowers');
    runN(r, 60);
    expect(seqTicks(r, SEQ.leave).filter((t) => t === x)).toHaveLength(1);
    expect(seqTicks(r, SEQ.back)).toContain(x + FLOWERS.back);
    expect(seqTicks(r, SEQ.flowers)).toEqual([x + 5]);
    expect(seqTicks(r, SEQ.clawStart)).toEqual([x + 5 + FLOWERS.clawsAfter]);
    expect(seqTicks(r, SEQ.clawRun)).toEqual([1, 2, 3, 4].map((k) => x + 14 + 5 * k));
    expect(seqTicks(r, SEQ.clawEnd)).toEqual([x + 14 + 5 * RUN.flowers]);
    // Her next turn: 6 after the last set, 45 after her animation [REC 158 -> 203].
    const turns = r.s().log.filter((l) => l.what.startsWith('attack') && l.tick > x).map((l) => l.tick);
    expect(turns[0]).toBe(x + 5 + FLOWERS.clawsAfter + RUN.every * RUN.flowers + FLOWERS.nextTurn);
    expect(turns[0]).toBe(x + 45);
    expect(msgTick(r, 'The Nightmare splits the area into segments!')).toEqual([x + 5 + FLOWERS.message]);
  });

  it('flowers are planted along both axes of the centre and cleared at the end', () => {
    const r = start({ wakeCountdown: false }, 4);
    const x = special(r, 'flowers');
    runN(r, 5 + FLOWERS.ready + 2);
    expect(r.s().flowers).not.toBeNull();
    expect(of(r, 'addLoc').length).toBeGreaterThan(30);
    runN(r, FLOWERS.end + 2);
    expect(r.s().flowers).toBeNull();
    expect(of(r, 'removeLoc').length).toBeGreaterThanOrEqual(30);
    void x;
  });

  it('surge: leave, at a lane end 2 later, across on 6, her next attack 11 after the leave [REC 306, 308, 312, 317]', () => {
    const r = start({ wakeCountdown: false }, 5);
    const x = special(r, 'surge');
    runN(r, 20);
    expect(seqTicks(r, SEQ.leave)).toContain(x);
    expect(seqTicks(r, SEQ.back)).toContain(x + SURGE.jump);
    expect(seqTicks(r, SEQ.surge)).toEqual([x + SURGE.cross]);
    expect(SURGE.cross + SURGE.next).toBe(11);
    expect(r.s().log.find((l) => l.what === 'special surge')?.tick).toBe(x);
  });

  it('claws: portals under the player come up 4 ticks after her animation and hit for 50-65', () => {
    const r = start({ wakeCountdown: false }, 6);
    const x = special(r, 'claws');
    const rs = runN(r, 12);
    expect(seqTicks(r, SEQ.claws)).toEqual([x]);
    expect(r.s().clawSets).toHaveLength(0);
    const claws = hitsOnMe(rs).filter((h) => h.label === 'Grasping Claws');
    for (const h of claws) {
      expect(h.tick).toBe(x + 4);
      expect(h.damage).toBeGreaterThanOrEqual(50);
      expect(h.damage).toBeLessThanOrEqual(65);
    }
    // The player's own tile is always a portal.
    expect(claws.length).toBe(1);
  });

  it('husks: trance 4 ticks after her animation, two husks beside the player, killed ones free him [REC 354 trance, 363 free]', () => {
    const r = start({ wakeCountdown: false }, 7);
    const x = special(r, 'husks');
    runN(r, 6);
    expect(msgTick(r, 'The Nightmare puts you in a strange trance, preventing you from moving!')).toEqual([x + 4]);
    expect(r.s().frozen).toBe(true);
    const magic = npcs(r, NPC.husk.magic);
    const ranged = npcs(r, NPC.husk.ranged);
    expect(magic).toHaveLength(1);
    expect(ranged).toHaveLength(1);
    const p = r.engine.world.player.tile;
    for (const h of [magic[0]!, ranged[0]!]) expect(Math.abs(h.tile.x - p.x) + Math.abs(h.tile.y - p.y)).toBe(1);
    const here = { ...p };
    runN(r, 3);
    expect(r.engine.world.player.tile).toEqual(here);
    const ctx = r.ctx();
    for (const h of [...npcs(r, NPC.husk.magic), ...npcs(r, NPC.husk.ranged)]) ctx.damageNpc(h, 20, { kind: 'player', pid: 0 });
    runN(r, 1);
    expect(r.s().frozen).toBe(false);
    expect(msgTick(r, "As the last husk dies, you feel yourself become free of the Nightmare's trance.")).toHaveLength(1);
  });

  it('husks hit first 3 (magic) and 5 (ranged) ticks after they rise [LOG, UNVERIFIED]', () => {
    const r = start({ wakeCountdown: false }, 7);
    const x = special(r, 'husks');
    const rs = runN(r, 20);
    const rise = x + 4;
    const hits = hitsOnMe(rs).filter((h) => h.label.startsWith('Husk'));
    const first = (style: string) => hits.find((h) => h.label === `Husk ${style}`)?.tick;
    expect(first('magic')! - rise).toBeGreaterThanOrEqual(3);
    expect(first('ranged')! - rise).toBeGreaterThanOrEqual(5);
  });

  it('parasite: infected 5 ticks after her animation, bursts 20 later fully grown, 21 weakened by a Sanfew serum [REC 258 -> 279 weak]', () => {
    const r = start({ wakeCountdown: false }, 8, [SANFEW]);
    const x = special(r, 'parasite');
    runN(r, 5);
    expect(msgTick(r, 'The Nightmare has impregnated you with a deadly parasite!')).toEqual([x + PARASITE.infect]);
    const slot = r.engine.world.player.inventory.findIndex((i) => i?.id === SANFEW);
    r.engine.runTick([pkt('inv', { slot, obj: SANFEW, op: 0 })]);
    expect(msgTick(r, 'The parasite within you has been weakened.')).toHaveLength(1);
    const rs = runN(r, 25);
    expect(msgTick(r, 'The parasite bursts out of you, weakened by your potion!')).toEqual([x + PARASITE.infect + PARASITE.burst.weak]);
    const burst = hitsOnMe(rs).find((h) => h.label === 'Parasite' && h.tick === x + PARASITE.infect + PARASITE.burst.weak)!;
    expect(burst.damage).toBeGreaterThanOrEqual(PARASITE.damage.weak[0]);
    expect(burst.damage).toBeLessThanOrEqual(PARASITE.damage.weak[1]);
    // REC weakened bursts: 3, 10, 3, 5, 5, 5, 5, 6.
    expect(PARASITE.damage.weak).toEqual([3, 10]);
    expect(npcs(r, NPC.parasiteWeak)).toHaveLength(1);
  });

  it('parasite left alone bursts fully grown at 20 for 56-80 and its hitpoints add what it did', () => {
    const r = start({ wakeCountdown: false }, 8);
    const x = special(r, 'parasite');
    const rs = runN(r, 28);
    expect(msgTick(r, 'The parasite bursts out of you, fully grown!')).toEqual([x + PARASITE.infect + PARASITE.burst.full]);
    const burst = hitsOnMe(rs).find((h) => h.label === 'Parasite')!;
    expect(burst.damage).toBeGreaterThanOrEqual(56);
    expect(burst.damage).toBeLessThanOrEqual(80);
    const para = npcs(r, NPC.parasite)[0]!;
    expect(para.maxHp).toBe(PARASITE.hp + burst.damage);
  });

  it('spores: planted a tick after, armed on 5; standing within a tile of one makes you drowsy, a yawn drains prayer every 6 [LOG, WIKI]', () => {
    const r = start({ wakeCountdown: false }, 9);
    const x = special(r, 'spores');
    runN(r, SPORES.armed + 1);
    expect(r.s().spores?.tiles.length).toBeGreaterThan(10);
    expect(msgTick(r, 'The Nightmare summons some infectious spores!')).toEqual([x + SPORES.message]);
    // Put the player on a spore: the next tick's check sets it off.
    const spore = r.s().spores!.tiles[0]!;
    r.ctx().placePlayer(spore);
    const w = r.engine.world;
    const points = w.player.prayerPoints;
    runN(r, 2);
    expect(r.s().drowsy).not.toBeNull();
    expect(msgTick(r, "The Nightmare's spores have infected you, making you feel drowsy!")).toHaveLength(1);
    runN(r, 3);
    expect(w.player.prayerPoints).toBeLessThanOrEqual(points - yawnDrain(points) + 1);
    expect(r.s().drowsy!.until - x).toBeGreaterThan(20);
  });

  it('spores: with the run toggle refused while drowsy', () => {
    const r = start({ wakeCountdown: false }, 9);
    special(r, 'spores');
    runN(r, SPORES.armed + 1);
    r.ctx().placePlayer(r.s().spores!.tiles[0]!);
    runN(r, 2);
    expect(r.s().drowsy).not.toBeNull();
    const rs = runN(r, 1, () => [pkt('run', {})]);
    if (!r.engine.world.player.running) expect(rs[0]!.applied.some((p) => p.kind === 'run')).toBe(true);
  });

  it('curse: the message 2 ticks after her animation shuffles the prayers; a ranged attack is now stopped by Protect from Magic [WIKI, REC 492]', () => {
    const r = start({ wakeCountdown: false }, 10);
    const x = special(r, 'curse');
    runN(r, 3);
    expect(msgTick(r, 'The Nightmare has cursed you, shuffling your prayers!')).toEqual([x + 2]);
    expect(r.s().curse).not.toBeNull();
    // Her next attack: ranged is blocked by the magic prayer, magic by melee, melee by missiles.
    const rs = runN(r, 20);
    const shots = of(r, 'playSeq').filter((c) => c.tick > x && [SEQ.magic, SEQ.ranged, SEQ.melee].includes(c.args[1] as 8595));
    const ev = attackEvents(rs).filter((e) => e.tick > x + 2);
    expect(shots.length).toBeGreaterThan(0);
    const real = shots[0]!.args[1] === SEQ.magic ? 'magic' : shots[0]!.args[1] === SEQ.ranged ? 'ranged' : 'melee';
    const stopped = { ranged: 'magic', magic: 'melee', melee: 'ranged' } as const;
    expect(ev[0]!.style).toBe(stopped[real]);
  });

  it('curse ends 5 ticks after her fifth turn from it, or at the blast', () => {
    const r = start({ wakeCountdown: false }, 10);
    special(r, 'curse');
    runUntil(r, () => r.s().curse !== null, 10);
    const wasAt = r.engine.world.tick;
    runUntil(r, () => r.s().curse === null, 80);
    expect(r.s().curse).toBeNull();
    expect(r.engine.world.tick - wasAt).toBeGreaterThan(24);
    expect(msgTick(r, "You feel the effects of the Nightmare's curse wear off.")).toHaveLength(1);
  });
});

describe('Phosani: floor and sleepwalkers (phosani.md 6, 7)', () => {
  it('the floor is the dream on plane 3: 19 wide, 21 tall, corners cut for the totems and gates', () => {
    expect(FLOOR.maxX - FLOOR.minX + 1).toBe(19);
    expect(FLOOR.maxY - FLOOR.minY + 1).toBe(21);
    expect(isFloor(3863, 9942)).toBe(false);
    expect(isFloor(3866, 9942)).toBe(true);
    expect(isFloor(3870, 9941)).toBe(true);
    expect(isFloor(3869, 9941)).toBe(false);
    expect(TOTEMS.map((t) => t.tile.plane)).toEqual([3, 3, 3, 3]);
  });

  it('every sleepwalker and spore tile is on the floor', () => {
    for (const [x, y] of [[3881, 9945], [3878, 9960], [3863, 9957], [3866, 9942], [3881, 9957], [3866, 9960], [3863, 9945], [3878, 9942]]) expect(isFloor(x!, y!)).toBe(true);
  });
});

describe('Phosani: practice and the whole fight', () => {
  it('the practice jumps set the phase, her hitpoints and the form', () => {
    const r = start({ wakeCountdown: false }, 11);
    awake(r);
    r.inst().practice!('phase3', r.ctx());
    expect(r.s().phase).toBe(3);
    expect(r.s().stage).toBe('shield');
    expect(boss(r).hp).toBe(HITPOINTS - 2 * BLAST_SHARE);
    r.inst().practice!('desperation', r.ctx());
    expect(r.s().stage).toBe('desperate');
    expect(boss(r).hp).toBe(150);
    expect(boss(r).spawn.npcId).toBe(NPC.desperation);
  });

  it('desperation: claws without end, a sleepwalker every 8 ticks, each that reaches her hits for 15 [WIKI]', () => {
    const r = start({ wakeCountdown: false }, 11);
    awake(r);
    r.inst().practice!('desperation', r.ctx());
    const t0 = r.engine.world.tick;
    runN(r, 60);
    expect(r.s().run).not.toBeNull();
    expect(seqTicks(r, SEQ.clawEnd)).toHaveLength(0);
    const rises = of(r, 'spawnNpc').filter((c) => (c.args[0] as { npcId: number }).npcId === NPC.sleepwalker).map((c) => c.tick);
    expect(rises[0]).toBe(t0 + DESPERATION.first);
    expect(rises[1]! - rises[0]!).toBe(DESPERATION.every);
  });

  it('runs to a kill with the Scythe preset: three phases of shield, totems and sleepwalkers, then her last stand', () => {
    const r = start({ wakeCountdown: false }, 12);
    const w = r.engine.world;
    const phases = new Set<string>();
    const bot = (): InputPacket[] => {
      const s = r.s();
      const p = w.player;
      phases.add(`${s.phase}:${s.stage}`);
      // A parasite growing in you: a Sanfew serum weakens it.
      const cure = p.inventory.findIndex((i) => i?.id === SANFEW);
      if (s.infection && !s.infection.weak && cure >= 0) return [pkt('inv', { slot: cure, obj: SANFEW, op: 0 })];
      const want = s.stage === 'totems' || s.stage === 'blast' ? SHADOW : SCYTHE;
      if (p.equipment.weapon?.id !== want) {
        const slot = p.inventory.findIndex((i) => i?.id === want);
        return slot >= 0 ? [pkt('inv', { slot, obj: want, op: 1 })] : [];
      }
      let target: NpcState | undefined;
      const husk = w.npcs.find((n) => !n.dead && (n.spawn.npcId === NPC.husk.magic || n.spawn.npcId === NPC.husk.ranged));
      const para = w.npcs.find((n) => !n.dead && (n.spawn.npcId === NPC.parasite || n.spawn.npcId === NPC.parasiteWeak));
      if (s.frozen && husk) target = husk;
      else if (para) target = para;
      else if (s.stage === 'totems') target = w.npcs.find((n) => !n.dead && n.spawn.size === 3 && n.spawn.attackable !== false && !s.charged[TOTEMS.findIndex((t) => NPC.totems[t.corner].includes(n.spawn.npcId as never))]);
      else if (s.stage === 'blast') target = w.npcs.find((n) => !n.dead && n.spawn.npcId === NPC.sleepwalker);
      else if (s.stage === 'shield' || s.stage === 'desperate') target = boss(r);
      if (!target || p.interaction?.npcIndex === target.index) return [];
      return [pkt('opnpc', { index: target.index, op: 2 })];
    };
    const rs = runUntil(r, () => r.s().deathTick >= 0 && r.engine.world.tick > r.s().deathTick + 12, 6000, bot);
    expect(r.s().deathTick).toBeGreaterThan(0);
    expect(rs[rs.length - 1]!.status).toBe('won');
    for (const k of ['1:shield', '1:totems', '1:blast', '2:shield', '2:totems', '3:shield', '3:totems', '3:desperate']) expect(phases.has(k), k).toBe(true);
    expect(PHASES).toBe(3);
  });
});
