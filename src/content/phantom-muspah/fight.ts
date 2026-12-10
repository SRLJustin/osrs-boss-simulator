// The running Phantom Muspah fight (docs/bosses/phantom-muspah.md): it spawns in Ranged or Melee form and swaps
// after 100 / 80 damage, with spikes rising at each swap; at 75% and 50% health it uses its two specials (lightning
// clouds, homing spikes) in the order its spawn form gives; under 128 hp it jumps to the middle for a shockwave,
// then fights behind a prayer shield, and once the shield is gone attacks faster with spikes every four attacks.

import { Collision } from '../../shared';
import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitRoll, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  ARENA_CENTRE, ATTACK_SPEED, BOSS_HP, CLOUD, CORRUPTION, DEFENCE, DESPAWN_AFTER_DEATH, FIRST_ATTACK, FLIGHT, HIT_TICKS, HOMING,
  IMPACT_HEIGHT, INITIAL_SPIKES, KNOCK_SLIDE, KNOCKBACK, LOC, MAGIC_CHANCE, MAGIC_LAUNCH, MAX_HIT, MESSAGES, NPC, PLAYER_START,
  POST_SHIELD_SPIKES_EVERY, RANGED_PRAYED_FRACTION, SEQ, SHIELD_DRAIN, SHIELD_HP, SHIELD_TRIGGER_HP, SHOCKWAVE, SOUL_SPLIT, SOUND,
  SPAWN_MOVE_AFTER, SPECIAL_HP, SPIKE_GROWTH, SPIKE_HIT, SPIKE_RISE, SPIKE_SHAPE, SPOT, SWAP, TELEPORT, TELEPORT_END, TELEPORT_TILES,
  bossSpawn, centreOf, chebyshev, cloudSpots, formFields, homingStep, inRegion, key, lineBetween, local, magicEnd, orbSpawn, rangedEnd, sameTile,
  shouldSwap, spikeHeal, underBoss, type Form,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export const START_FORM_OPTION = 'startForm';
export const START_FORM_CHOICES = ['Random', 'Ranged', 'Melee'] as const;

export type Phase = 'fight' | 'teleport' | 'shockwave' | 'shield' | 'postShield' | 'dying';
export type Special = 'teleport' | 'homing';

export interface MuspahOptions {
  readonly startForm: (typeof START_FORM_CHOICES)[number];
}

export function readOptions(o: EncounterOptions): MuspahOptions {
  const v = o[START_FORM_OPTION];
  return { startForm: typeof v === 'string' && (START_FORM_CHOICES as readonly string[]).includes(v) ? (v as MuspahOptions['startForm']) : 'Random' };
}

interface Homing {
  tile: Tile;
  /** Tick the idle spike falls; it moves its first tile 2 ticks later. */
  fallAt: number;
  nextStep: number;
  /** Tick it hardens (the special's end). */
  endAt: number;
  steps: number;
  done: boolean;
}

interface Cloud {
  npc: NpcState;
  dir: readonly [number, number];
  /** Tick of its first step. */
  from: number;
  steps: number;
  /** It stepped onto the player: burst and hit on this tick. */
  hitAt: number;
  done: boolean;
}

/** Everything the tests read. */
export interface MuspahState {
  phase: Phase;
  boss: NpcState;
  /** Ranged / Melee form of the swap cycle (and the form the clouds return to). */
  form: 'ranged' | 'melee';
  startedRanged: boolean;
  nextAttack: number;
  moveAfter: number;
  /** Tick the pending swap changes form, -1 = none. */
  swapAt: number;
  settleUntil: number;
  formDamage: number;
  formHits: number;
  swapped: boolean;
  /** Specials started: 0, 1, 2, then 3 once the shockwave began. */
  specials: number;
  lastMagic: boolean;
  steppedAt: number;
  spikes: Map<string, Tile>;
  homing: Homing[];
  clouds: Cloud[];
  shield: number;
  /** Next passive shield drain tick. */
  shieldDrainAt: number;
  postShieldAttacks: number;
  /** Hp reached 0 before the shield: it goes on at 1 hp with no shield (W shield skip). */
  skip: boolean;
  spikeImmuneUntil: number;
  deathTick: number;
  log: { tick: number; what: string; tile?: Tile }[];
}

export type MuspahInstance = EncounterInstance & { readonly state: MuspahState; readonly opts: MuspahOptions };

/**
 * Boxed in by spikes on all 8 sides: the nearest free tile further out (UNVERIFIED: no recording shows it; the
 * player is never left on a spike).
 */
function farther(from: Tile, free: (t: Tile) => boolean): Tile | undefined {
  for (let r = 2; r <= 10; r++) {
    const ring: Tile[] = [];
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push({ ...from, x: from.x + dx, y: from.y + dy });
    }
    const d2 = (t: Tile): number => (t.x - from.x) ** 2 + (t.y - from.y) ** 2;
    const hit = ring.filter(free).sort((a, b) => d2(a) - d2(b) || a.x - b.x || a.y - b.y)[0];
    if (hit) return hit;
  }
  return undefined;
}

export function createFight(ctx: EncounterContext): MuspahInstance {
  const opts = readOptions(ctx.options);
  const ranged = opts.startForm === 'Ranged' || (opts.startForm === 'Random' && ctx.world.rng.int(1) === 0);
  const form: 'ranged' | 'melee' = ranged ? 'ranged' : 'melee';
  const boss = ctx.spawnNpc(bossSpawn(form));
  // The spawn seq shows on the first tick the engine runs (ctx.now is the tick before it).
  const born = ctx.now + 1;
  const s: MuspahState = {
    phase: 'fight', boss, form, startedRanged: ranged, nextAttack: born + FIRST_ATTACK, moveAfter: born + SPAWN_MOVE_AFTER, swapAt: -1,
    settleUntil: -1, formDamage: 0, formHits: 0, swapped: false, specials: 0, lastMagic: false, steppedAt: -10, spikes: new Map(),
    homing: [], clouds: [], shield: 0, shieldDrainAt: -1, postShieldAttacks: 0, skip: false, spikeImmuneUntil: -1, deathTick: -1, log: [],
  };
  /** Bumped when a special is cut short (shield skip): its scheduled steps check it. */
  let gen = 0;
  const tasks: { tick: number; run: (c: EncounterContext) => void }[] = [];
  /** A step of a special: dropped when the special is cut short or the boss died. */
  const later = (c: EncounterContext, ticks: number, run: (c: EncounterContext) => void): void => {
    const g = gen;
    tasks.push({ tick: c.now + Math.max(1, ticks), run: (c1) => (g === gen && !s.boss.dead ? run(c1) : undefined) });
  };
  /** A step that always runs (spikes rising, clouds and homing spikes finishing). */
  const soon = (c: EncounterContext, ticks: number, run: (c: EncounterContext) => void): void =>
    void tasks.push({ tick: c.now + Math.max(1, ticks), run });
  const note = (c: EncounterContext, what: string, tile?: Tile): void => void s.log.push({ tick: c.now, what, ...(tile ? { tile } : {}) });
  const bref = (): ActorRef => refOf(s.boss);
  const floor = (c: EncounterContext, t: Tile): boolean =>
    inRegion(t) && (c.world.collision.flags(t.x, t.y, t.plane) & Collision.BlockMovementFull) === 0;
  const clear = (c: EncounterContext, t: Tile): boolean => floor(c, t) && !s.spikes.has(key(t));
  const pick = <V>(c: EncounterContext, list: readonly V[]): V => list[c.world.rng.int(list.length - 1)]!;
  const between = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);

  ctx.placePlayer(PLAYER_START);
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  ctx.playSeq(bref(), SEQ.spawn);

  const sounds = (c: EncounterContext, list: readonly (readonly [number, number])[]): void => {
    for (const [id, delay] of list) c.sound(id, delay);
  };

  // ---- spikes ----

  const spikeHit = (c: EncounterContext): void => {
    if (c.now <= s.spikeImmuneUntil || c.world.player.dead) return;
    s.spikeImmuneUntil = c.now + 1;
    const dmg = between(c, SPIKE_HIT.minHit, SPIKE_HIT.maxHit);
    c.queueHit({
      source: bref(), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now + 1, applyTick: c.now + 1,
      accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Spike',
    });
    if (!s.boss.dead && s.phase !== 'dying') c.heal(s.boss, spikeHeal(dmg), true);
    const from = c.world.player.tile;
    const free = (t: Tile): boolean => clear(c, t) && !underBoss(s.boss.tile, t);
    const dest = KNOCKBACK.map(([dx, dy]) => ({ ...from, x: from.x + dx, y: from.y + dy })).find(free) ?? farther(from, free);
    // R: an exact move over 29 cycles with seq 1114; the player walks again 2 ticks on.
    if (dest) c.forceMovePlayer(dest, 0, KNOCK_SLIDE, { seq: SEQ.playerKnocked, lockUntil: c.now + 1 });
    else {
      c.playSeq(PLAYER, SEQ.playerKnocked);
      c.holdPlayer(c.now + 1, true);
    }
    c.sound(SOUND.spikeStep[0], SOUND.spikeStep[1]);
    note(c, 'spikeHit', from);
  };

  const raiseSpikes = (c: EncounterContext, tiles: readonly Tile[]): void => {
    if (!tiles.length) return;
    for (const t of tiles) c.mapAnim(t, SPOT.spikeWarning, 0);
    note(c, 'spikes');
    soon(c, SPIKE_RISE.loc, (c1) => {
      for (const t of tiles) {
        c1.mapAnim(t, SPOT.spikeRise, 0);
        c1.addLoc({ id: LOC.rising, tile: t, shape: SPIKE_SHAPE, rotation: c1.world.rng.int(3) });
      }
    });
    soon(c, SPIKE_RISE.spike, (c1) => {
      for (const t of tiles) {
        c1.addLoc({ id: LOC.spike, tile: t, shape: SPIKE_SHAPE, rotation: c1.world.rng.int(3) });
        s.spikes.set(key(t), t);
      }
      c1.sound(SOUND.spikes);
      c1.sound(SOUND.rumble);
      if (tiles.some((t) => sameTile(t, c1.world.player.tile))) spikeHit(c1);
    });
  };

  /** W: one on the player's tile; and one beside each spike (UNVERIFIED growth rule). */
  const nextSpikes = (c: EncounterContext): void => {
    const out: Tile[] = [];
    const taken = (t: Tile): boolean => out.some((o) => sameTile(o, t));
    const ok = (t: Tile): boolean => clear(c, t) && !underBoss(s.boss.tile, t) && !taken(t);
    if (ok(c.world.player.tile)) out.push(c.world.player.tile);
    for (const sp of s.spikes.values()) {
      for (const [dx, dy] of SPIKE_GROWTH) {
        const t = { ...sp, x: sp.x + dx, y: sp.y + dy };
        if (ok(t)) {
          out.push(t);
          break;
        }
      }
    }
    raiseSpikes(c, out);
  };

  const initialSpikes = (c: EncounterContext): void => {
    const open = INITIAL_SPIKES.filter((t) => clear(c, t));
    const a = open.length ? pick(c, open) : undefined;
    const rest = open.filter((t) => t !== a);
    const b = rest.length ? pick(c, rest) : undefined;
    raiseSpikes(c, [a, b].filter((t): t is Tile => !!t));
  };

  // ---- attacks ----

  const distance = (c: EncounterContext): number => chebyshev(centreOf(s.boss.tile), c.world.player.tile);

  const rangedShot = (c: EncounterContext, max: number, withSeq: boolean): void => {
    s.lastMagic = false;
    if (withSeq) c.playSeq(bref(), SEQ.ranged);
    for (const [id, delay] of SOUND.rangedCast) c.sound(id, delay);
    const end = rangedEnd(distance(c));
    const f = FLIGHT.ranged;
    c.projectile({
      spotAnimId: SPOT.rangedShot, source: bref(), sourceTile: centreOf(s.boss.tile), target: PLAYER, startCycle: f.start, endCycle: end,
      startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
    });
    const spec: HitSpec = {
      source: bref(), target: PLAYER, style: 'ranged', maxHit: max, prayed: { minHit: 0, maxHit: Math.floor(max * RANGED_PRAYED_FRACTION) },
      prayerTick: c.now, applyTick: c.now + HIT_TICKS.ranged, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Phantom Muspah ranged',
      onRoll: (r: HitRoll) => {
        if (r.accuracy !== 'hit') return;
        c.spotAnim(PLAYER, SPOT.rangedImpact, 0, end);
        c.sound(SOUND.rangedLand, end);
      },
    };
    c.queueHitIf(spec, () => s.boss.dead);
    note(c, 'ranged');
  };

  const magicShot = (c: EncounterContext, max: number, withSeq: boolean): void => {
    s.lastMagic = true;
    if (withSeq) {
      c.playSeq(bref(), SEQ.magic);
      c.spotAnim(bref(), SPOT.magicCharge, 0);
    }
    for (const [id, delay] of SOUND.magicCast) c.sound(id, delay);
    soon(c, MAGIC_LAUNCH, (c1) => {
      if (c1.world.player.dead || s.boss.dead) return;
      const f = FLIGHT.magic;
      c1.sound(SOUND.magicThrow[0], SOUND.magicThrow[1]);
      c1.projectile({
        spotAnimId: SPOT.magicShot, source: bref(), sourceTile: centreOf(s.boss.tile), target: PLAYER, startCycle: f.start,
        endCycle: magicEnd(chebyshev(centreOf(s.boss.tile), c1.world.player.tile)), startHeight: f.startHeight, endHeight: f.endHeight,
        slope: f.slope, progress: f.progress,
      });
    });
    c.queueHitIf({
      source: bref(), target: PLAYER, style: 'magic', maxHit: max, prayerTick: c.now + HIT_TICKS.magicPrayer, applyTick: c.now + HIT_TICKS.magic,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Phantom Muspah magic',
      // The impact (or splash) shows on the splat tick, a tick after the read.
      onRoll: (r: HitRoll) => {
        if (r.accuracy === 'none') return;
        if (r.accuracy === 'hit') {
          c.spotAnim(PLAYER, SPOT.magicImpact, IMPACT_HEIGHT, 30);
          c.sound(SOUND.magicLand);
        } else c.spotAnim(PLAYER, SPOT.splash, IMPACT_HEIGHT, 60);
      },
    }, () => s.boss.dead);
    note(c, 'magic');
  };

  const melee = (c: EncounterContext): void => {
    s.lastMagic = false;
    c.playSeq(bref(), SEQ.melee);
    c.spotAnim(bref(), SPOT.meleeSwing, 0);
    c.sound(SOUND.melee[0], SOUND.melee[1]);
    // W step-back method: Protect from Melee blocks the swing only when it chased a step this tick or the one before.
    const chased = s.steppedAt >= c.now - 1;
    c.queueHit({
      source: bref(), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: MAX_HIT.melee, prayerTick: c.now, applyTick: c.now + HIT_TICKS.melee,
      accuracy: 'roll', blockedByPrayer: chased, capped: true, label: 'Phantom Muspah melee',
    });
    note(c, chased ? 'meleeChased' : 'melee');
  };

  /** A ranged or magic turn: magic one turn in `chance`, never twice running. */
  const rangedTurn = (c: EncounterContext, chance: number, rangedMax: number, magicMax: number, withSeq = true): void => {
    const magic = !s.lastMagic && c.world.rng.int(chance - 1) === 0;
    if (magic) magicShot(c, magicMax, withSeq);
    else rangedShot(c, rangedMax, withSeq);
  };

  // ---- forms ----

  const setForm = (c: EncounterContext, f: Form): void => {
    c.transformNpc(s.boss, formFields(f));
  };

  const completeSwap = (c: EncounterContext): void => {
    s.form = s.form === 'ranged' ? 'melee' : 'ranged';
    s.swapAt = -1;
    s.formDamage = 0;
    s.formHits = 0;
    s.swapped = true;
    setForm(c, s.form);
    c.playSeq(bref(), SEQ.swapIn);
    c.spotAnim(bref(), SPOT.swap, 0);
    s.nextAttack = c.now + SWAP.firstAttack[s.form];
    s.moveAfter = c.now + SWAP.meleeMoveAfter;
    s.settleUntil = c.now + SWAP.settle;
    note(c, `swap:${s.form}`);
    nextSpikes(c);
  };

  // ---- lightning clouds ----

  const spawnCloud = (c: EncounterContext, tile: Tile, dir: readonly [number, number]): void => {
    if (s.spikes.has(key(tile))) return;
    const npc = c.spawnNpc(orbSpawn(tile));
    s.clouds.push({ npc, dir, from: c.now + CLOUD.wait, steps: 0, hitAt: -1, done: false });
  };

  /** R: the burst (9948) and its sound, removed the next tick. */
  const popCloud = (c: EncounterContext, cl: Cloud): void => {
    cl.done = true;
    c.playSeq(refOf(cl.npc), SEQ.orbExplode);
    c.sound(SOUND.orbExplode[0], SOUND.orbExplode[1]);
    soon(c, 1, (c1) => c1.despawnNpc(cl.npc));
  };

  const cloudHit = (c: EncounterContext, cl: Cloud): void => {
    popCloud(c, cl);
    const dmg = between(c, CLOUD.minHit, CLOUD.maxHit);
    c.queueHit({
      source: refOf(cl.npc), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Lightning cloud',
    });
    note(c, 'cloudHit', cl.npc.tile);
  };

  const tickClouds = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    for (const cl of s.clouds) {
      if (cl.done || c.now < cl.from) continue;
      // R: a cloud that reached the player (or that the player walked onto) bursts and hits a tick later.
      if (cl.hitAt === c.now || sameTile(cl.npc.tile, p)) {
        cloudHit(c, cl);
        continue;
      }
      if (cl.steps >= CLOUD.steps) {
        // R: after its last step it is removed with no burst.
        cl.done = true;
        c.despawnNpc(cl.npc);
        continue;
      }
      const next = { ...cl.npc.tile, x: cl.npc.tile.x + cl.dir[0], y: cl.npc.tile.y + cl.dir[1] };
      if (!floor(c, next) || s.spikes.has(key(next))) {
        popCloud(c, cl);
        continue;
      }
      c.moveNpc(cl.npc, next, 'teleport');
      cl.steps++;
      if (sameTile(next, p)) cl.hitAt = c.now + 1;
    }
    s.clouds = s.clouds.filter((cl) => !cl.done);
  };

  const teleportSpecial = (c: EncounterContext): void => {
    s.phase = 'teleport';
    c.playSeq(bref(), SEQ.teleportOut);
    c.spotAnim(bref(), SPOT.teleportOut, 0);
    sounds(c, SOUND.teleportOut);
    c.message(MESSAGES.darkness);
    note(c, 'teleport');
    later(c, TELEPORT.transform, (c1) => setForm(c1, 'teleporting'));
    for (let i = 0; i < TELEPORT.jumps; i++) {
      later(c, TELEPORT.firstJump + i, (c1) => {
        // R: each spawn spot of this jump tile is rolled on its own.
        for (const [x, y, dx, dy, pct] of cloudSpots(TELEPORT_TILES[i]!)) {
          if (c1.world.rng.int(99) < pct) spawnCloud(c1, local(x, y), [dx, dy]);
        }
        // The attacks run on through the jumps, from the tile before the jump, with no attack seq.
        const attacking = c1.now >= s.nextAttack && !c1.world.player.dead;
        if (attacking) {
          rangedTurn(c1, MAGIC_CHANCE.normal, MAX_HIT.ranged, MAX_HIT.magic, false);
          s.nextAttack = c1.now + TELEPORT.attackSpeed;
        }
        c1.moveNpc(s.boss, TELEPORT_TILES[i]!, 'teleport');
        if (!attacking) c1.playSeq(bref(), SEQ.teleportJump);
        c1.spotAnim(bref(), SPOT.teleportJump, 0);
        c1.sound(SOUND.teleportJump);
      });
    }
    later(c, TELEPORT.back, (c1) => {
      c1.moveNpc(s.boss, TELEPORT_END, 'teleport');
      setForm(c1, s.form);
      c1.playSeq(bref(), SEQ.teleportIn);
      c1.spotAnim(bref(), SPOT.swap, 0);
      // W: the form after the clouds takes a full 100 (or 80) damage before it swaps.
      s.formDamage = 0;
      s.formHits = 0;
    });
    later(c, TELEPORT.over, (c1) => {
      s.phase = 'fight';
      s.nextAttack = c1.now + TELEPORT.nextAttack;
    });
  };

  // ---- homing spikes ----

  const homingSpecial = (c: EncounterContext): void => {
    c.message(MESSAGES.darkness);
    c.playSeq(bref(), SEQ.summon);
    c.spotAnim(bref(), SPOT.summon, 0);
    note(c, 'homing');
    const p = c.world.player.tile;
    // W: never a spike next to the player or under the boss.
    const eligible = [...s.spikes.values()].filter((t) => chebyshev(t, p) > HOMING.minDistance && !underBoss(s.boss.tile, t));
    const chosen: Tile[] = [];
    while (chosen.length < HOMING.max && eligible.length) chosen.push(eligible.splice(c.world.rng.int(eligible.length - 1), 1)[0]!);
    chosen.forEach((t, i) => {
      // R: one falls a tick from the next tick on; each moves its first tile 2 ticks after its fall.
      const fallAt = c.now + 1 + i;
      s.homing.push({ tile: t, fallAt, nextStep: fallAt + HOMING.firstStep, endAt: c.now + HOMING.duration, steps: 0, done: false });
    });
    s.nextAttack = c.now + HOMING.nextAttack;
  };

  const harden = (c: EncounterContext, h: Homing): void => {
    h.done = true;
    c.addLoc({ id: LOC.spike, tile: h.tile, shape: SPIKE_SHAPE, rotation: c.world.rng.int(3) });
    s.spikes.set(key(h.tile), h.tile);
  };

  const tickHoming = (c: EncounterContext): void => {
    // W: going into the shielded form ends the attack.
    const ending = s.phase === 'shield' || s.phase === 'postShield' || s.phase === 'dying';
    const p = c.world.player.tile;
    for (const h of s.homing) {
      if (h.done) continue;
      if (c.now < h.fallAt) {
        if (ending) h.done = true;
        continue;
      }
      if (c.now === h.fallAt) {
        s.spikes.delete(key(h.tile));
        c.addLoc({ id: LOC.fallen, tile: h.tile, shape: SPIKE_SHAPE, rotation: 0 });
        c.mapAnim(h.tile, SPOT.spikeFall, 0);
        continue;
      }
      if (ending || c.now >= h.endAt) {
        harden(c, h);
        continue;
      }
      if (c.now === h.fallAt + 1 && h.steps === 0) c.removeLoc(h.tile, SPIKE_SHAPE);
      if (c.now < h.nextStep) continue;
      h.nextStep = c.now + HOMING.interval;
      const next = homingStep(h.tile, p);
      if (s.spikes.has(key(next)) || s.homing.some((o) => o !== h && !o.done && o.steps > 0 && sameTile(o.tile, next))) continue;
      if (h.steps > 0) c.removeLoc(h.tile, SPIKE_SHAPE);
      if (sameTile(next, p)) {
        h.done = true;
        c.mapAnim(next, SPOT.spikeFall, 0);
        spikeHit(c);
        continue;
      }
      h.tile = next;
      h.steps++;
      c.addLoc({ id: LOC.moving, tile: next, shape: SPIKE_SHAPE, rotation: 0 });
      c.mapAnim(next, SPOT.spikeMove, 0);
      sounds(c, SOUND.movingSpike);
    }
    s.homing = s.homing.filter((h) => !h.done);
  };

  // ---- shockwave, shield, post-shield ----

  const toPostShield = (c: EncounterContext, hp?: number): void => {
    gen++;
    s.phase = 'postShield';
    s.shield = 0;
    s.swapAt = -1;
    c.setBossBarExtra(null);
    setForm(c, 'postShield');
    if (hp !== undefined) c.setNpcHp(s.boss, hp);
    c.sound(SOUND.shieldDown);
    note(c, 'postShield');
    nextSpikes(c);
  };

  const shockwave = (c: EncounterContext): void => {
    s.phase = 'shockwave';
    s.specials = 3;
    c.playSeq(bref(), SEQ.teleportOut);
    c.spotAnim(bref(), SPOT.teleportOut, 0);
    sounds(c, SOUND.teleportOut);
    c.message(MESSAGES.darkness);
    note(c, 'shockwave');
    later(c, SHOCKWAVE.jump, (c1) => {
      c1.moveNpc(s.boss, ARENA_CENTRE, 'teleport');
      c1.playSeq(bref(), SEQ.teleportIn);
      c1.spotAnim(bref(), SPOT.swap, 0);
    });
    later(c, SHOCKWAVE.charge, (c1) => {
      c1.playSeq(bref(), SEQ.explosion);
      c1.spotAnim(bref(), SPOT.explosionCharge, 0);
      sounds(c1, SOUND.explosionCharge);
    });
    later(c, SHOCKWAVE.wave, (c1) => wave(c1));
    later(c, SHOCKWAVE.shield, (c1) => {
      if (s.skip) return toPostShield(c1, 1);
      s.phase = 'shield';
      s.shield = SHIELD_HP;
      s.shieldDrainAt = c1.now + SHIELD_DRAIN.first;
      // R: its first shielded attack 5 ticks on (91 t8198 -> t8203, 3282 t5455 -> t5460, t5596 -> t5601).
      s.nextAttack = c1.now + ATTACK_SPEED.other;
      setForm(c1, 'shielded');
      // W: its Defence goes back to 200 with the shield.
      c1.setNpcDefence(s.boss, DEFENCE.reset);
      c1.setBossBarExtra({ value: s.shield, max: SHIELD_HP });
      note(c1, 'shield');
    });
  };

  /** The wave: rings out from the middle; a spike between it and the player blocks it (W; UNVERIFIED: by line). */
  const wave = (c: EncounterContext): void => {
    const mid = centreOf(s.boss.tile);
    c.spotAnim(bref(), SPOT.explosionWave, 0);
    c.sound(SOUND.smash);
    for (let r = 2; r <= SHOCKWAVE.maxRadius; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const t = { ...mid, x: mid.x + dx, y: mid.y + dy };
          if (!floor(c, t)) continue;
          const ax = Math.abs(dx);
          const ay = Math.abs(dy);
          const purple = (r === 2 && ax !== 0 && ay !== 0) || (ax + ay >= 5 && ax + ay <= 8);
          c.mapAnim(t, purple ? SPOT.ringPurple : SPOT.ringWhite, 0, (ax + ay) * 3 + (purple ? 5 : 0));
        }
      }
    }
    const p = c.world.player.tile;
    if (chebyshev(mid, p) > SHOCKWAVE.maxRadius) return;
    const blocked = lineBetween(mid, p).some((t) => s.spikes.has(key(t)));
    note(c, blocked ? 'waveBlocked' : 'wave');
    if (blocked) return;
    const dmg = between(c, SHOCKWAVE.minHit, MAX_HIT.shockwave);
    c.queueHit({
      source: bref(), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Shockwave',
    });
  };

  const drainShield = (c: EncounterContext, amount: number): void => {
    s.shield = Math.max(0, s.shield - amount);
    c.setBossBarExtra({ value: s.shield, max: SHIELD_HP });
    if (s.shield === 0) toPostShield(c);
  };

  // ---- corruption ----

  /** Bumped by each new corruption: it replaces the one running (UNVERIFIED: no overlap in the recordings). */
  let corruption = 0;
  const corrupt = (c: EncounterContext, kind: keyof typeof CORRUPTION): void => {
    const g = ++corruption;
    const { at, drains } = CORRUPTION[kind];
    c.message(MESSAGES.corrupted);
    drains.forEach((d, i) => {
      tasks.push({
        tick: c.now + at[i]!,
        run: (c1) => {
          if (g !== corruption || c1.world.player.dead) return;
          c1.drainPrayer(d);
          if (i === drains.length - 1) c1.message(MESSAGES.corruptionOver);
        },
      });
    });
  };

  // ---- the boss's turn ----

  const fightTurn = (n: NpcState, c: EncounterContext): void => {
    if (s.swapAt >= 0) {
      if (c.now >= s.swapAt) completeSwap(c);
      return;
    }
    if (c.now < s.settleUntil) return;
    c.face(n, PLAYER);
    if (n.hp <= SHIELD_TRIGGER_HP && s.specials < 3) return shockwave(c);
    if (s.specials < 2 && n.hp <= SPECIAL_HP[s.specials]!) {
      // W: a Ranged spawn has the clouds first, a Melee spawn the homing spikes; the other comes at 50%.
      const first: Special = s.startedRanged ? 'teleport' : 'homing';
      const which: Special = s.specials === 0 ? first : first === 'teleport' ? 'homing' : 'teleport';
      s.specials++;
      return which === 'teleport' ? teleportSpecial(c) : homingSpecial(c);
    }
    const p = c.world.player;
    if (s.form === 'ranged') {
      if (c.now >= s.nextAttack) {
        rangedTurn(c, MAGIC_CHANCE.normal, MAX_HIT.ranged, MAX_HIT.magic);
        s.nextAttack = c.now + ATTACK_SPEED.ranged;
      }
      return;
    }
    const reach = (): boolean => c.world.inMeleeRange({ ...n.tile, size: n.spawn.size }, { ...p.tile, size: 1 });
    if (!reach() && c.now >= s.moveAfter && c.stepToward(n, p.tile)) s.steppedAt = c.now;
    // W step-back method: it chases a step and swings on the same tick.
    if (reach() && c.now >= s.nextAttack) {
      melee(c);
      s.nextAttack = c.now + ATTACK_SPEED.other;
    }
  };

  const shieldTurn = (n: NpcState, c: EncounterContext): void => {
    c.face(n, PLAYER);
    if (c.now < s.nextAttack) return;
    rangedTurn(c, MAGIC_CHANCE.normal, MAX_HIT.shieldRanged, MAX_HIT.shieldMagic);
    s.nextAttack = c.now + ATTACK_SPEED.other;
  };

  const postShieldTurn = (n: NpcState, c: EncounterContext): void => {
    c.face(n, PLAYER);
    if (c.now < s.nextAttack) return;
    s.postShieldAttacks++;
    if (s.postShieldAttacks % POST_SHIELD_SPIKES_EVERY === 0) nextSpikes(c);
    rangedTurn(c, MAGIC_CHANCE.postShield, MAX_HIT.finalRanged, MAX_HIT.finalMagic);
    s.nextAttack = c.now + ATTACK_SPEED.other;
  };

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead || s.phase === 'dying') {
        if (s.deathTick >= 0 && c.now === s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      if (c.world.player.dead) return;
      if (s.skip && s.phase === 'fight') return toPostShield(c, 1);
      if (s.phase === 'fight') fightTurn(n, c);
      else if (s.phase === 'shield') shieldTurn(n, c);
      else if (s.phase === 'postShield') postShieldTurn(n, c);
    },
    modifyIncoming(n, hit, c) {
      if (hit.source.kind !== 'player') return hit.damage;
      if (s.phase === 'shield') {
        // W: immune to regular damage; Smite drains the shield (a quarter of the hit, as prayer).
        if (c.world.player.prayers.has('smite')) {
          const cut = Math.floor(hit.damage * SHIELD_DRAIN.smiteFraction);
          if (cut > 0) drainShield(c, cut);
        } else if (hit.damage > 0) c.message(MESSAGES.mitigate);
        return 0;
      }
      if (s.phase !== 'postShield' && hit.damage >= n.hp) {
        // W shield skip: hp reaching 0 before the shield is applied leaves it at 1 hp with no shield.
        s.skip = true;
        return Math.max(0, n.hp - 1);
      }
      return hit.damage;
    },
    onHit(n, damage, _before, c, source) {
      if (source.kind !== 'player' || damage <= 0 || s.phase !== 'fight' || s.swapAt >= 0) return;
      s.formDamage += damage;
      s.formHits++;
      if (n.hp > 0 && shouldSwap(s.form, s.formDamage, s.formHits, s.swapped)) {
        c.playSeq(bref(), SEQ.swapOut);
        s.swapAt = c.now + SWAP.transformAfter;
        note(c, 'swapStart');
      }
    },
    onDeath(_n, c) {
      gen++;
      s.phase = 'dying';
      s.deathTick = c.now;
      c.playSeq(bref(), SEQ.death);
      c.setBossBarExtra(null);
      for (const cl of s.clouds) if (!cl.done) popCloud(c, cl);
      note(c, 'death');
    },
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      // With the spawn seq (map anims sent before the first tick are not shown).
      if (c.now === born) {
        initialSpikes(c);
        c.sound(SOUND.spawn[0], SOUND.spawn[1]);
      }
      for (const t of tasks.filter((t) => t.tick <= c.now)) t.run(c);
      for (let i = tasks.length - 1; i >= 0; i--) if (tasks[i]!.tick <= c.now) tasks.splice(i, 1);
      if (s.phase === 'dying') return;
      tickClouds(c);
      tickHoming(c);
      if (s.phase === 'shield' && c.now >= s.shieldDrainAt) {
        s.shieldDrainAt = c.now + SHIELD_DRAIN.every;
        drainShield(c, SHIELD_DRAIN.amount);
      }
      const p = c.world.player.tile;
      if (s.spikes.has(key(p)) || s.homing.some((h) => h.steps > 0 && sameTile(h.tile, p))) spikeHit(c);
    },
    controller: (n) => (n.index === boss.index ? bossController : undefined),
    onPlayerHit(damage, label, c) {
      if (damage <= 0) return;
      if (label === 'Phantom Muspah magic') corrupt(c, 'magic');
      if (label === 'Shockwave') corrupt(c, 'shockwave');
      // W Soul Split: in the shielded form it heals half of the damage it deals.
      if (s.phase === 'shield' && label.startsWith('Phantom Muspah')) {
        const heal = Math.floor(damage * SOUL_SPLIT);
        if (heal <= 0) return;
        const f = FLIGHT.soulSplit;
        c.projectile({
          spotAnimId: SPOT.soulSplit, source: PLAYER, sourceTile: c.world.player.tile, target: bref(), startCycle: f.start, endCycle: f.end,
          startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
        });
        c.sound(SOUND.soulSplit);
        c.heal(s.boss, Math.min(heal, BOSS_HP - s.boss.hp), false);
      }
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running'),
    practice(id, c) {
      if (s.phase === 'dying') return;
      if (id === 'start') return c.placePlayer(PLAYER_START);
      if (s.phase !== 'fight' || s.swapAt >= 0) return;
      // The special at the next threshold, now: its hp drops to the line.
      if (id === 'teleport' || id === 'homing') {
        const first: Special = s.startedRanged ? 'teleport' : 'homing';
        const slot = id === first ? 0 : 1;
        s.specials = slot;
        c.setNpcHp(s.boss, Math.min(s.boss.hp, SPECIAL_HP[slot]!));
      } else if (id === 'shockwave') {
        s.specials = 2;
        c.setNpcHp(s.boss, Math.min(s.boss.hp, SHIELD_TRIGGER_HP));
      }
    },
  };
}
