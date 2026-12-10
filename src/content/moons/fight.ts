// The running Moons of Peril fight (docs/bosses/moons.md): one moon in its own room. A block of six standard attacks
// (three hits each) with the player on Eyatlalli's lit glyph, a new-moon special, a second block, a full-moon
// special, round again. The specials are in specials.ts; this file runs the cycle, the glyph, the attacks and the curse.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, InputPacket, NpcController, NpcSpawn, NpcState, Tile } from '../../shared';
import {
  ATTACKS_PER_BLOCK, ATTACK_FIRST, ATTACK_SPEED, BLOOD_HEAL_DELAY, BLOOD_MECH_HEAL, BLOOD_SIGILS, BLOOD_THIRD_HEAL_BASE, BLUE_CURSE, CHAIN_MAX, CHAIN_STACKS, CYCLE,
  ECLIPSE_GLANCE, FLAT_ARMOUR, GLYPHS_BEFORE_FULL, GLYPHS_BEFORE_NEW, GLYPH_MOVES, MESSAGES, MOONS, MOON_BY_CHOICE, MOON_OPTION, OFF_GLYPH_MAX,
  PLAYER_START, SEQ, STACK_DECAY, STACK_MAX, at, bossSpawn, cycleLength, glyphSpawn, type MoonDef, type MoonId, type Offset,
} from './data';
import { startFullMoon, startNewMoon } from './specials';

export const PLAYER: ActorRef = { kind: 'player', pid: 0 };
export const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export function readMoon(o: EncounterOptions): MoonId {
  const v = o[MOON_OPTION];
  return (typeof v === 'string' && MOON_BY_CHOICE[v]) || 'blood';
}

export type Phase = 'block1' | 'newMoon' | 'block2' | 'fullMoon';

/** Everything the specials and the tests read. */
export interface MoonsState {
  readonly moon: MoonDef;
  readonly boss: NpcState;
  /** Tick the current cycle's first glyph appeared. */
  c0: number;
  phase: Phase;
  /** Lit glyph: its npc, south-west tile, and the first tick standing off it hurts. */
  glyph: { npc: NpcState; tile: Tile; armedAt: number } | null;
  /** Consecutive ticks off the armed glyph. */
  offGlyph: number;
  /** Curse of the Moons stacks. */
  stacks: number;
  /** The boss can be attacked (false through every special: recorded opflags 0). */
  attackable: boolean;
  deathTick: number;
  log: { tick: number; what: string }[];
}

/** What the specials get from the fight. */
export interface Core {
  readonly s: MoonsState;
  readonly m: MoonDef;
  later(c: EncounterContext, ticks: number, run: (c: EncounterContext) => void): void;
  note(c: EncounterContext, what: string): void;
  /** A typeless hit on the player on `tick` (>= now), with no accuracy roll; `unless` drops it at that tick. */
  hurt(c: EncounterContext, label: string, min: number, max: number, tick: number, unless?: () => boolean): void;
  healBoss(c: EncounterContext, amount: number, delay: number): void;
  /** A runtime loc removed after `life` ticks (0 = kept until the next cleanup). */
  addLoc(c: EncounterContext, id: number, tile: Tile, shape: number, rotation: number, life: number): void;
  /** An add the fight tracks (despawned on a practice jump) with an optional controller. */
  spawn(c: EncounterContext, spawn: NpcSpawn, ctl?: NpcController): NpcState;
  despawn(c: EncounterContext, npc: NpcState): void;
  setGlyph(c: EncounterContext, off: Offset | null, armedAt: number): void;
  hideBoss(c: EncounterContext, seq: number, hideAfter: number): void;
  showBoss(c: EncounterContext, seq: number): void;
  addStacks(c: EncounterContext, n: number): void;
  /** lo..hi inclusive from the fight's rng. */
  rand(c: EncounterContext, lo: number, hi: number): number;
  /** Packet hook of the running special (the Eclipse clones read the player's facing click); null = none. */
  packet: ((packet: InputPacket, c: EncounterContext) => boolean) | null;
}

export type MoonsInstance = EncounterInstance & { readonly state: MoonsState; readonly core: Core };

const LAST_ATTACK = ATTACK_FIRST + ATTACK_SPEED * (ATTACKS_PER_BLOCK - 1);

/** Ticks from the cycle start of each part (data.ts CYCLE). */
export function schedule(m: MoonId): { newMoon: number; block2: number; fullMoon: number; length: number } {
  const c = CYCLE[m];
  const newMoon = LAST_ATTACK + c.newMoon.start;
  const block2 = newMoon + c.newMoon.toBlock;
  const fullMoon = block2 + LAST_ATTACK + c.fullMoon.start;
  return { newMoon, block2, fullMoon, length: cycleLength(m) };
}

export function createFight(ctx: EncounterContext): MoonsInstance {
  const m = MOONS[readMoon(ctx.options)];
  const plan = schedule(m.id);
  const boss = ctx.spawnNpc(bossSpawn(m));
  const s: MoonsState = {
    moon: m, boss, c0: ctx.now + 1, phase: 'block1', glyph: null, offGlyph: 0, stacks: 0, attackable: true, deathTick: -1, log: [],
  };
  let tasks: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const adds = new Map<number, { npc: NpcState; ctl?: NpcController }>();
  let locs: { tile: Tile; shape: number }[] = [];
  /** Damage a chain hit landed, for the blood heal and the curse. */
  const chainLabel = (i: number): string => `${m.name} (hit ${i + 1})`;

  const core: Core = {
    s, m,
    later(c, ticks, run) {
      tasks.push({ tick: c.now + Math.max(1, ticks), run });
    },
    note(c, what) {
      s.log.push({ tick: c.now, what });
    },
    hurt(c, label, min, max, tick, unless) {
      const spec: HitSpec = {
        source: refOf(s.boss), target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: tick, applyTick: tick,
        accuracy: 'always', blockedByPrayer: false, capped: true, label,
      };
      if (unless) c.queueHitIf(spec, unless);
      else c.queueHit(spec);
    },
    healBoss(c, amount, delay) {
      if (amount <= 0) return;
      const run = (c1: EncounterContext): void => {
        if (!s.boss.dead) c1.heal(s.boss, amount, true);
      };
      if (delay <= 0) run(c);
      else core.later(c, delay, run);
    },
    addLoc(c, id, tile, shape, rotation, life) {
      c.addLoc({ id, tile, shape, rotation });
      locs.push({ tile, shape });
      if (life > 0) {
        core.later(c, life, (c1) => {
          const i = locs.findIndex((l) => l.tile.x === tile.x && l.tile.y === tile.y && l.shape === shape);
          if (i < 0) return;
          locs.splice(i, 1);
          c1.removeLoc(tile, shape);
        });
      }
    },
    spawn(c, spawn, ctl) {
      const npc = c.spawnNpc(spawn);
      adds.set(npc.index, { npc, ...(ctl ? { ctl } : {}) });
      return npc;
    },
    despawn(c, npc) {
      if (!adds.delete(npc.index)) return;
      c.despawnNpc(npc);
    },
    setGlyph(c, off, armedAt) {
      if (s.glyph) core.despawn(c, s.glyph.npc);
      s.glyph = null;
      s.offGlyph = 0;
      if (!off) return;
      const tile = at(m, off);
      const npc = core.spawn(c, glyphSpawn(tile));
      c.playSeq(refOf(npc), SEQ.glyphSpawn);
      s.glyph = { npc, tile, armedAt };
      c.faceTile(s.boss, tile);
    },
    hideBoss(c, seq, hideAfter) {
      c.playSeq(refOf(s.boss), seq);
      c.fadeNpc(s.boss, 0, 255, hideAfter * 30, 1);
    },
    showBoss(c, seq) {
      c.fadeNpc(s.boss, 255, 0, 0, 1);
      c.playSeq(refOf(s.boss), seq);
    },
    addStacks(c, n) {
      const before = s.stacks;
      s.stacks = Math.max(0, Math.min(STACK_MAX, s.stacks + n));
      if (m.id !== 'blue' || n <= 0) return;
      if (before < BLUE_CURSE.cold && s.stacks >= BLUE_CURSE.cold && s.stacks < BLUE_CURSE.joints) c.message(MESSAGES.blueCold);
      if (before < BLUE_CURSE.joints && s.stacks >= BLUE_CURSE.joints) c.message(MESSAGES.blueJoints);
    },
    rand(c, lo, hi) {
      return lo + c.world.rng.int(Math.max(0, hi - lo));
    },
    packet: null,
  };

  const onGlyph = (p: Tile): boolean => !!s.glyph && p.x >= s.glyph.tile.x && p.x <= s.glyph.tile.x + 1 && p.y >= s.glyph.tile.y && p.y <= s.glyph.tile.y + 1;

  /** One link of the three-hit chain; a miss turns the rest into 0s (wiki Standard attacks). */
  const chainHit = (c: EncounterContext, i: number, tick: number, alive: boolean): void => {
    c.queueHit({
      source: refOf(s.boss), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: alive ? CHAIN_MAX[i]! : 0, prayerTick: tick, applyTick: tick,
      accuracy: alive ? 'roll' : 'always', blockedByPrayer: false, capped: true, label: chainLabel(i),
      onRoll: (roll) => {
        // A 0 ends the chain as a miss does: none of 160 recorded chains (A, B) has a hit after a 0 (A t1204-1206: 1, 0, 0).
        const ok = alive && roll.accuracy === 'hit' && roll.damage > 0;
        if (i === 0 && ok) c.message(MESSAGES[m.id]);
        if (i < CHAIN_MAX.length - 1) chainHit(c, i + 1, tick + 1, ok);
      },
    });
  };

  const attack = (c: EncounterContext): void => {
    if (s.glyph) c.faceTile(s.boss, s.glyph.tile);
    c.playSeq(refOf(s.boss), m.combo);
    chainHit(c, 0, c.now + 1, true);
    core.note(c, 'attack');
  };

  const startBlock = (c: EncounterContext, glyphs: readonly Offset[], phase: Phase): void => {
    s.phase = phase;
    s.attackable = true;
    c.setNpcAttackable(s.boss, true);
    core.setGlyph(c, glyphs[0]!, c.now + ATTACK_FIRST);
    core.note(c, phase);
  };

  const startSpecial = (c: EncounterContext, phase: Phase): void => {
    s.phase = phase;
    s.attackable = false;
    c.setNpcAttackable(s.boss, false);
    core.note(c, phase);
    if (phase === 'newMoon') startNewMoon(core, c);
    else startFullMoon(core, c);
  };

  /** The cycle step for the tick `rel` after c0. */
  const step = (c: EncounterContext, rel: number): void => {
    for (const [base, glyphs, phase] of [[0, GLYPHS_BEFORE_NEW, 'block1'], [plan.block2, GLYPHS_BEFORE_FULL, 'block2']] as const) {
      const r = rel - base;
      if (r === 0) startBlock(c, glyphs, phase);
      if (r >= ATTACK_FIRST && r <= LAST_ATTACK && (r - ATTACK_FIRST) % ATTACK_SPEED === 0) attack(c);
      const move = GLYPH_MOVES.indexOf(r as (typeof GLYPH_MOVES)[number]);
      if (move >= 0) core.setGlyph(c, glyphs[move + 1]!, c.now + 3);
    }
    if (rel === plan.newMoon) startSpecial(c, 'newMoon');
    if (rel === plan.fullMoon) startSpecial(c, 'fullMoon');
  };

  /** Clear every add, loc, task and hold (practice jumps). */
  const cleanup = (c: EncounterContext): void => {
    tasks = [];
    core.packet = null;
    for (const { npc } of [...adds.values()]) core.despawn(c, npc);
    for (const l of locs) c.removeLoc(l.tile, l.shape);
    locs = [];
    s.glyph = null;
    c.holdPlayer(c.now - 1, false);
    c.fadeNpc(s.boss, 0, 0, 0, 1);
  };

  ctx.placePlayer(at(m, PLAYER_START));
  ctx.setTarget(boss, PLAYER);
  if (m.id === 'blood') for (const [id, off] of BLOOD_SIGILS) core.addLoc(ctx, id, at(m, off), 11, 0, 0);
  // The boss appears the tick after its first glyph (A t564 glyph, t565 appear seq).
  core.later(ctx, 2, (c) => c.playSeq(refOf(s.boss), m.appear));

  const bossCtl: NpcController = {
    tick() {},
    modifyIncoming(_n, hit, c) {
      if (!s.attackable || s.boss.dead) return 0;
      let dmg = hit.damage;
      if (hit.source.kind !== 'player' || dmg <= 0) return dmg;
      if (m.id === 'blue' && s.stacks >= BLUE_CURSE.lock) {
        c.message(MESSAGES.blueLock);
        s.stacks -= BLUE_CURSE.lock;
        return 0;
      }
      if (m.id === 'eclipse' && c.world.rng.int(ECLIPSE_GLANCE.fullAt - 1) < s.stacks) {
        c.message(MESSAGES.glance);
        dmg = Math.max(0, dmg - ECLIPSE_GLANCE.cut);
      }
      return Math.max(0, dmg - FLAT_ARMOUR[m.id]);
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      core.note(c, 'death');
      cleanup(c);
    },
  };

  const jump = (c: EncounterContext, rel: number): void => {
    cleanup(c);
    s.attackable = true;
    c.setNpcAttackable(s.boss, true);
    s.c0 = c.now + 1 - rel;
  };

  return {
    state: s,
    core,
    onTickStart(c) {
      if (s.boss.dead) return;
      const due = tasks.filter((t) => t.tick <= c.now);
      tasks = tasks.filter((t) => t.tick > c.now);
      for (const t of due) t.run(c);
      if (c.now % STACK_DECAY.every === 0) s.stacks = Math.max(0, s.stacks - STACK_DECAY.amount);
      let rel = c.now - s.c0;
      if (rel >= plan.length) {
        s.c0 += plan.length;
        rel -= plan.length;
      }
      if (rel >= 0) step(c, rel);
      // Off the armed glyph: 1, 2, 4, 8, 16 a tick, then a stack a tick at 16 (read at the end of the last tick).
      const p = c.world.player;
      if (s.glyph && c.now >= s.glyph.armedAt && !p.dead && !onGlyph(p.tile)) {
        s.offGlyph++;
        const dmg = Math.min(OFF_GLYPH_MAX, 2 ** (s.offGlyph - 1));
        core.hurt(c, 'Curse of the Moons', dmg, dmg, c.now);
        if (dmg >= OFF_GLYPH_MAX) core.addStacks(c, 1);
      } else s.offGlyph = 0;
    },
    controller: (n) => (n.index === boss.index ? bossCtl : adds.get(n.index)?.ctl),
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now > s.deathTick ? 'won' : 'running'),
    onPlayerHit(damage, label, c) {
      if (damage <= 0) return;
      const mech = m.id === 'blood' ? BLOOD_MECH_HEAL[label] : undefined;
      if (mech) core.healBoss(c, damage * mech, BLOOD_HEAL_DELAY);
      const i = [0, 1, 2].find((k) => label === chainLabel(k));
      if (i === undefined) return;
      core.addStacks(c, CHAIN_STACKS[i]!);
      if (m.id === 'blood') core.healBoss(c, i < 2 ? damage * (i + 1) : core.rand(c, BLOOD_THIRD_HEAL_BASE, BLOOD_THIRD_HEAL_BASE + damage), BLOOD_HEAL_DELAY);
    },
    onPacket(packet, c) {
      return core.packet?.(packet, c) ?? false;
    },
    practice(id, c) {
      if (id === 'block') jump(c, 0);
      else if (id === 'newMoon') jump(c, plan.newMoon - 1);
      else if (id === 'fullMoon') jump(c, plan.fullMoon - 1);
    },
  };
}
