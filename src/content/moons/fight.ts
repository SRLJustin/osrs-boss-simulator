// The running Moons of Peril fight (docs/bosses/moons.md): one moon in its own room. A block of six standard attacks
// (three hits each) with the player on Eyatlalli's lit glyph, a new-moon special, a second block, a full-moon
// special, round again. The specials are in specials.ts; this file runs the cycle, the glyph, the attacks and the curse.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, InputPacket, NpcController, NpcSpawn, NpcState, PlayerLaunch, Prayer, Tile } from '../../shared';
import {
  ATTACKS_PER_BLOCK, ATTACK_FIRST, ATTACK_SPEED, BLOOD_HEAL_DELAY, BLOOD_MECH_HEAL, BLOOD_SIGILS, BLOOD_THIRD_HEAL_BASE, BLUE_CURSE, CHAIN_MAX, CHAIN_STACKS, CYCLE,
  ECLIPSE_GLANCE, FLAT_ARMOUR, GLYPHS_BEFORE_FULL, GLYPHS_BEFORE_NEW, GLYPH_MOVES, KILL, MESSAGES, MOONS, MOON_BY_CHOICE, MOON_OPTION, NPC, OFF_GLYPH_MAX,
  PLAYER_START, SELF_DAMAGE, SEQ, SHOVE, SOUND, SPOT, STACK_DECAY, STACK_MAX, at, bossSpawn, cycleLength, glyphSpawn, trackerSpawn, type MoonDef, type MoonId, type Offset,
} from './data';
import { relightBraziers, setupBraziers, startFullMoon, startNewMoon, type Brazier } from './specials';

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
  /** The Blue Moon's two braziers (specials.ts); empty in the other rooms. */
  braziers: Brazier[];
  /** Loc op hook (the braziers); null = none. */
  locOp: ((loc: { readonly id: number; readonly tile: Tile }, op: number, c: EncounterContext) => void) | null;
  /** Runs on a practice jump or the kill, before the adds go (the freeze gives the weapon back). */
  onCleanup: ((c: EncounterContext) => void)[];
  /** Synth to the player now or `delay` cycles on. */
  sound(c: EncounterContext, id: number, delay?: number): void;
  /** Exact move of the player to `tile` (60 cycles, seq 9799, spotanim 245, synth 3201). */
  shove(c: EncounterContext, tile: Tile): void;
  /** The moon's own splat-less damage, never below 1 hp. */
  selfHurt(c: EncounterContext, amount: number): void;
  /**
   * The player's melee max hit with the weapon now worn, for the clone parry: the max of its last melee attack this
   * fight, else from Strength, worn strength and prayers; null = the weapon's last attack was not melee.
   */
  meleeMax(c: EncounterContext): number | null;
}

/** Strength prayer multipliers (wiki Maximum melee hit). */
const STRENGTH_PRAYER: readonly (readonly [Prayer, number])[] = [
  ['piety', 1.23], ['chivalry', 1.18], ['ultimate_strength', 1.15], ['superhuman_strength', 1.1], ['burst_of_strength', 1.05],
];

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
    braziers: [],
    locOp: null,
    onCleanup: [],
    sound(c, id, delay = 0) {
      c.sound(id, delay);
    },
    shove(c, tile) {
      c.forceMovePlayer(tile, 0, SHOVE.cycles, { seq: SEQ.shoved });
      c.spotAnim(PLAYER, SPOT.stunned, 124);
      c.sound(SHOVE.sound);
    },
    selfHurt(c, amount) {
      const n = Math.min(amount, s.boss.hp - 1);
      if (n > 0 && !s.boss.dead) c.damageNpc(s.boss, n, refOf(s.boss), { splat: false });
    },
    meleeMax(c) {
      const p = c.world.player;
      const w = p.equipment.weapon?.id ?? -1;
      const seen = launches.get(w);
      if (seen) return seen.style === 'melee' ? seen.maxHit : null;
      // Effective strength + 8 + 3 (aggressive stance: UNVERIFIED, the stance is not known here).
      const mult = STRENGTH_PRAYER.find(([pr]) => p.prayers.has(pr))?.[1] ?? 1;
      const eff = Math.floor(p.skills.strength.current * mult) + 8 + 3;
      return Math.floor((eff * (c.playerBonuses().strength + 64) + 320) / 640);
    },
  };
  /** The last launch per worn weapon id (-1 = unarmed): its style and max hit. */
  const launches = new Map<number, Pick<PlayerLaunch, 'style' | 'maxHit'>>();

  const onGlyph = (p: Tile): boolean => !!s.glyph && p.x >= s.glyph.tile.x && p.x <= s.glyph.tile.x + 1 && p.y >= s.glyph.tile.y && p.y <= s.glyph.tile.y + 1;

  /**
   * One link of the three-hit chain, rolled on T + i and landing a tick later; a miss turns the rest into 0s (wiki
   * Standard attacks). The curse goes up on the roll tick by the damage x 1 / 2 / 5 (A t1499-1501: 4, 6, 2 -> +4, +12,
   * +10; t389 / 395, t1493-1494: 1 -> +1, 3 -> +3, 2, 1 -> +2, +2) with the line on the first (A t389, t1493).
   */
  const chainHit = (c: EncounterContext, i: number, tick: number, alive: boolean): void => {
    c.queueHit({
      source: refOf(s.boss), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: alive ? CHAIN_MAX[i]! : 0, prayerTick: tick, applyTick: tick + 1,
      accuracy: alive ? 'roll' : 'always', blockedByPrayer: false, capped: true, label: chainLabel(i),
      onRoll: (roll) => {
        // A 0 ends the chain as a miss does: none of 160 recorded chains (A, B) has a hit after a 0 (A t1204-1206: 1, 0, 0).
        const ok = alive && roll.accuracy === 'hit' && roll.damage > 0;
        if (ok) {
          if (i === 0) c.message(MESSAGES[m.id]);
          core.addStacks(c, roll.damage * CHAIN_STACKS[i]!);
        }
        if (i < CHAIN_MAX.length - 1) chainHit(c, i + 1, tick + 1, ok);
      },
    });
  };

  /** Her splat-less self damage on T, T + 1, T + 2 of a standard attack (data.ts SELF_DAMAGE). */
  const attackSelf = (c: EncounterContext): void => core.selfHurt(c, Math.max(1, Math.floor((s.boss.hp - 1) / SELF_DAMAGE.attackDiv)));

  const attack = (c: EncounterContext): void => {
    if (s.glyph) c.faceTile(s.boss, s.glyph.tile);
    c.playSeq(refOf(s.boss), m.combo);
    chainHit(c, 0, c.now, true);
    attackSelf(c);
    core.later(c, 1, attackSelf);
    core.later(c, 2, attackSelf);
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
      // The attack's sounds come the tick before its seq (A t1196 -> t1197).
      if (r + 1 >= ATTACK_FIRST && r + 1 <= LAST_ATTACK && (r + 1 - ATTACK_FIRST) % ATTACK_SPEED === 0) for (const [id, d] of SOUND.combo[m.id]) core.sound(c, id, d);
      const move = GLYPH_MOVES.indexOf(r as (typeof GLYPH_MOVES)[number]);
      if (move >= 0) core.setGlyph(c, glyphs[move + 1]!, c.now + 3);
    }
    // The storm's room sound comes the tick before its moonfire (A t724 / t725, t148 / t149).
    if (m.id === 'blue' && rel === plan.newMoon - 1) c.soundAt(at(m, [2, 2]), SOUND.moonfire, 10);
    // The jaguars' sound comes the tick before they appear (A t607 / t608, t1231 / t1232).
    if (m.id === 'blood' && rel === plan.newMoon - 1) core.sound(c, SOUND.jaguarSpawn);
    if (rel === plan.newMoon) startSpecial(c, 'newMoon');
    if (rel === plan.fullMoon) startSpecial(c, 'fullMoon');
  };

  /** Clear every add, loc, task and hold (practice jumps). */
  const cleanup = (c: EncounterContext): void => {
    tasks = [];
    for (const f of core.onCleanup.splice(0)) f(c);
    core.packet = null;
    core.locOp = null;
    for (const { npc } of [...adds.values()]) core.despawn(c, npc);
    for (const l of locs) c.removeLoc(l.tile, l.shape);
    locs = [];
    s.glyph = null;
    c.holdPlayer(c.now - 1, false);
    c.fadeNpc(s.boss, 0, 0, 0, 1);
    if (m.id === 'blue') relightBraziers(core, c);
  };

  /**
   * The kill (A t112-118, t305-311, t439-445): on the lethal tick the moon is hidden and a tracking npc 13009 at her
   * tile, facing the player, plays her fake-death spotanim; it goes 6 ticks on, when the fight ends. The game also
   * shows a cosmetic 125-153 splat (hitsplat 44, no damage) on the player 4 ticks on: no such splat kind in the sim.
   */
  const kill = (c: EncounterContext): void => {
    cleanup(c);
    c.fadeNpc(s.boss, 255, 255, 0, 1);
    const tracker = core.spawn(c, trackerSpawn(s.boss.tile));
    c.face(tracker, PLAYER);
    c.spotAnim(refOf(tracker), m.id === 'blood' ? SPOT.deathBlood : m.id === 'blue' ? SPOT.deathBlue : SPOT.deathEclipse, 0);
    core.later(c, KILL.end, (c1) => core.despawn(c1, tracker));
  };

  ctx.placePlayer(at(m, PLAYER_START));
  ctx.setTarget(boss, PLAYER);
  // Not tracked by core.addLoc: they stay through practice jumps.
  if (m.id === 'blood') for (const [id, off] of BLOOD_SIGILS) ctx.addLoc({ id, tile: at(m, off), shape: 11, rotation: 0 });
  if (m.id === 'blue') setupBraziers(core, ctx);
  // The boss appears the tick after its first glyph (A t564 glyph, t565 appear seq).
  core.later(ctx, 2, (c) => c.playSeq(refOf(s.boss), m.appear));

  const bossCtl: NpcController = {
    tick() {},
    // Blue curse at 18 stacks: the attack does not happen and 18 come off (wiki Blue Moon).
    refuseAttack(_n, _a, c) {
      if (m.id !== 'blue' || s.stacks < BLUE_CURSE.lock) return null;
      s.stacks -= BLUE_CURSE.lock;
      return MESSAGES.blueLock;
    },
    modifyIncoming(_n, hit, c) {
      if (!s.attackable || s.boss.dead) return 0;
      let dmg = hit.damage;
      if (hit.source.kind !== 'player' || dmg <= 0) return dmg;
      if (m.id === 'eclipse' && c.world.rng.int(ECLIPSE_GLANCE.fullAt - 1) < s.stacks) {
        c.message(MESSAGES.glance);
        dmg = Math.max(0, dmg - ECLIPSE_GLANCE.cut);
      }
      return Math.max(0, dmg - FLAT_ARMOUR[m.id]);
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      core.note(c, 'death');
      kill(c);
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
      const due = tasks.filter((t) => t.tick <= c.now);
      tasks = tasks.filter((t) => t.tick > c.now);
      for (const t of due) t.run(c);
      if (s.boss.dead) return;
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
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + KILL.end ? 'won' : 'running'),
    onPlayerAttack(_t, _c, _spell, launch) {
      if (launch) launches.set(_c.world.player.equipment.weapon?.id ?? -1, { style: launch.style, maxHit: launch.maxHit });
    },
    onLocOp(loc, op, c) {
      core.locOp?.(loc, op, c);
    },
    onPlayerHit(damage, label, c) {
      if (damage <= 0) return;
      const mech = m.id === 'blood' ? BLOOD_MECH_HEAL[label] : undefined;
      if (mech) core.healBoss(c, damage * mech, BLOOD_HEAL_DELAY);
      const i = [0, 1, 2].find((k) => label === chainLabel(k));
      if (i === undefined) return;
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
