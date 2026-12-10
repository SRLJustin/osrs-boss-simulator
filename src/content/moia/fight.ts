// Moia (docs/bosses/moia.md): from a post outside the 9x9 floor she throws a dagger every 5 ticks, and every 4th or 5th
// slot teleports to another post (a magic volley) or casts the smoke spell (a cough that ramps poison and drains prayer).
// Undead binders walk a loop of stations and swing at anyone within 2. At 33% she hides, gathers the binders round
// the centre and comes back there to charge a blast that hurts per binder still up, then summons the next set.
// Built for one player.

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState, Tile } from '../../shared';
import {
  ADD_AFTER_START, BINDERS_AFTER_ADD, BINDER_COUGH, BINDER_GONE, BINDER_MAX, BINDER_PRAYED_MAX, BINDER_REACH, BINDER_READY, BINDER_SEQ,
  BINDERS_DIE_AFTER, BLAST_PER_BINDER, CENTRE, CHANT_AFTER_RETURN, COUGH, COUGH_SPREAD, DAGGER, DEATH_GONE, EMPOWER, ENRAGE_PERCENT,
  ENRAGE_POST, FIRST_ATTACK, FIRST_SHUFFLE, FIRST_SPECIAL, FIRST_WAVE, GATHER, GATHER_AFTER_HIDE, HEIGHT, HIDE_AFTER, INFECT, KEPT_UP, LINES,
  NEXT_SET_AFTER_FILL, OPS_BACK, POSTS, PLAYER_START, RETURN_AFTER_HIDE, RETURN_ANGLE, RING, RING_STEPS, SEQ, SERPENTINE, SET_SIZE,
  SHOVED_SEQ, SHUFFLE_EVERY, SIZE, SLOT, SOUND, SPECIAL_GAP, SPECIAL_ORDER, SPOT, START_POST, STATION, STATIONS, T, VOLLEY, VOLLEY_AFTER_TELEPORT,
  WAVE_EVERY, binderSpawn, centreOf, chargeTicks, chebyshev, moiaSpawn, volleyLand, type Post,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const ref = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
export const LABEL = {
  dagger: 'Moia dagger', volley: 'Moia magic volley', cough: 'Moia cough', binder: 'Undead binder', blast: 'Moia blast',
} as const;

export type Phase = 'waiting' | 'normal' | 'hidden' | 'enraged' | 'dead';
export type Special = (typeof SPECIAL_ORDER)[number];

export interface Binder {
  readonly index: number;
  /** Station it holds or walks to (index into STATIONS), null once it joined the enrage ring. */
  station: number | null;
  /** Ring tile (index into RING) in the enrage, else -1. */
  ring: number;
  /** Enrage set it belongs to, 0 = none. */
  set: number;
  target: Tile;
  readyAt: number;
  goneAt: number;
}

export interface MoiaState {
  phase: Phase;
  post: Post | 'centre';
  nextAttack: number;
  slotsSinceSpecial: number;
  specialGap: number;
  specialIndex: number;
  /** Practice: the next slot runs this special. */
  forced: Special | null;
  /** Enrage sets begun, the tick the running charge fills and its length. */
  sets: number;
  chargeAt: number;
  chargeLength: number;
  nextSetDue: boolean;
  binders: Map<number, Binder>;
  /** Infections by actor ('player' or an npc index): the tick each began. */
  infections: Map<'player' | number, { start: number; lastCough: number }>;
  deathTick: number;
  log: { tick: number; what: string }[];
}

export interface MoiaInstance extends EncounterInstance {
  readonly state: MoiaState;
  /** Moia once added (3 ticks in), else undefined. */
  readonly boss: NpcState | undefined;
}

interface Task {
  readonly tick: number;
  readonly run: () => void;
}

export function createFight(ctx: EncounterContext): MoiaInstance {
  ctx.placePlayer(PLAYER_START);
  const start = ctx.now;
  const s: MoiaState = {
    phase: 'waiting', post: START_POST, nextAttack: -1, slotsSinceSpecial: 0, specialGap: FIRST_SPECIAL, specialIndex: 0, forced: null, sets: 0,
    chargeAt: -1, chargeLength: 0, nextSetDue: false, binders: new Map(), infections: new Map(), deathTick: -1, log: [],
  };
  let boss: NpcState | undefined;
  let tasks: Task[] = [];
  const setWay = new Map<number, number>();
  let shuffleTick = -1;
  const beforeShuffle = new Map<number, { station: number; readyAt: number }>();
  const controllers = new Map<number, NpcController>();

  const later = (at: number, run: () => void): void => void tasks.push({ tick: at, run });
  const note = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });
  const live = (c: EncounterContext): NpcState | undefined => (boss ? c.world.npc(boss.index) : undefined);
  const alive = (c: EncounterContext): boolean => { const b = live(c); return b !== undefined && !b.dead && s.phase !== 'dead'; };
  const between = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);
  const upBinders = (c: EncounterContext): Binder[] => [...s.binders.values()].filter((b) => { const n = c.world.npc(b.index); return n !== undefined && !n.dead; });
  const resisted = (c: EncounterContext): boolean => SERPENTINE.includes((c.world.player.equipment.head?.id ?? -1) as (typeof SERPENTINE)[number]);
  /** `n` distinct entries of `from` at random. */
  function pick<V>(c: EncounterContext, from: readonly V[], n: number): V[] {
    const pool = [...from];
    const out: V[] = [];
    while (out.length < n && pool.length) out.push(pool.splice(c.world.rng.int(pool.length - 1), 1)[0]!);
    return out;
  }

  // ---- Moia ----
  function addMoia(c: EncounterContext): void {
    boss = c.spawnNpc(moiaSpawn(POSTS[START_POST]));
    c.spotAnim(ref(boss), SPOT.teleportIn, 0);
    c.fadeNpc(boss, 255, 0, 0, 15);
    c.faceTile(boss, CENTRE);
    controllers.set(boss.index, moiaController);
    s.phase = 'normal';
    s.nextAttack = c.now + FIRST_ATTACK;
    note(c, 'add');
    const at = c.now;
    later(at + BINDERS_AFTER_ADD, () => {
      for (let i = 0; i < STATIONS.length; i++) if (i !== STATION.west) spawnBinder(c, STATIONS[i]!, i);
    });
    later(at + FIRST_SHUFFLE, () => shuffle(c));
    later(at + FIRST_WAVE, () => wave(c));
  }

  function slot(c: EncounterContext, n: NpcState): void {
    s.nextAttack = c.now + SLOT;
    if (s.phase === 'normal' && Math.floor((n.hp * 100) / n.maxHp) <= ENRAGE_PERCENT) return enrage(c, n);
    s.slotsSinceSpecial++;
    if (s.phase === 'enraged' && s.nextSetDue) return nextSet(c, n);
    if (s.phase === 'normal' && s.forced) {
      const f = s.forced;
      s.forced = null;
      s.slotsSinceSpecial = 0;
      return f === 'teleport' ? teleport(c, n) : infect(c, n);
    }
    if (s.slotsSinceSpecial < s.specialGap) return daggers(c, n);
    s.slotsSinceSpecial = 0;
    s.specialGap = between(c, SPECIAL_GAP.min, SPECIAL_GAP.max);
    if (s.phase === 'enraged') return volley(c, n, true);
    const special = SPECIAL_ORDER[s.specialIndex % SPECIAL_ORDER.length]!;
    s.specialIndex++;
    if (special === 'teleport') teleport(c, n);
    else infect(c, n);
  }

  function daggers(c: EncounterContext, n: NpcState): void {
    if (c.world.player.dead) return;
    c.face(n, PLAYER);
    c.playSeq(ref(n), SEQ.attack);
    c.projectile({
      spotAnimId: SPOT.dagger, source: ref(n), sourceTile: centreOf(n.tile), target: PLAYER, startCycle: DAGGER.start, endCycle: DAGGER.end,
      startHeight: DAGGER.startHeight, endHeight: DAGGER.endHeight, slope: DAGGER.slope, progress: DAGGER.progress,
    });
    c.sound(SOUND.dagger[c.world.rng.int(SOUND.dagger.length - 1)]!, SOUND.daggerDelay);
    // A: Protect from Missiles is read on the throw tick.
    c.queueHitIf({
      source: ref(n), target: PLAYER, style: 'ranged', minHit: DAGGER.min, maxHit: DAGGER.max, prayerTick: c.now, applyTick: c.now + DAGGER.land,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.dagger,
    }, () => !alive(c));
    note(c, 'dagger');
  }

  function teleport(c: EncounterContext, n: NpcState): void {
    c.playSeq(ref(n), SEQ.teleport);
    c.spotAnim(ref(n), SPOT.teleportOut, 0);
    note(c, 'teleport');
    later(c.now + VOLLEY_AFTER_TELEPORT, () => {
      const b = live(c);
      if (!b || !alive(c)) return;
      s.post = nextPost(c, s.post === 'centre' ? START_POST : s.post);
      c.moveNpc(b, POSTS[s.post], 'teleport');
      c.spotAnim(ref(b), SPOT.teleportIn, 0);
      c.fadeNpc(b, 255, 0, 0, 15);
      // A: her Attack op is hidden on the jump tick and back the next.
      c.setNpcAttackable(b, false);
      later(c.now + OPS_BACK, () => { const m = live(c); if (m && alive(c)) c.setNpcAttackable(m, true); });
      volley(c, c.world.npc(b.index) ?? b, false);
      note(c, `post ${s.post}`);
    });
  }

  /**
   * A: of the three other posts, the one whose south-west tile is nearest the players (summed Chebyshev distance; 19 of 19
   * jumps with players up). Solo that is the player's distance; a tie is random.
   */
  function nextPost(c: EncounterContext, from: Post): Post {
    const others = (Object.keys(POSTS) as Post[]).filter((p) => p !== from);
    const p = c.world.player.tile;
    const best = Math.min(...others.map((o) => chebyshev(POSTS[o], p)));
    const tied = others.filter((o) => chebyshev(POSTS[o], p) === best);
    return tied[c.world.rng.int(tied.length - 1)]!;
  }

  function volley(c: EncounterContext, n: NpcState, enraged: boolean): void {
    c.playSeq(ref(n), SEQ.attack);
    c.face(n, PLAYER);
    if (c.world.player.dead) return;
    c.projectile({
      spotAnimId: SPOT.volley, source: ref(n), sourceTile: centreOf(n.tile), target: PLAYER, startCycle: VOLLEY.start,
      endCycle: enraged ? VOLLEY.enrageEnd : VOLLEY.end, startHeight: VOLLEY.startHeight, endHeight: VOLLEY.endHeight, slope: VOLLEY.slope,
      progress: VOLLEY.progress,
    });
    c.sound(SOUND.volley);
    const land = c.now + volleyLand(enraged);
    // A: Protect from Magic is read on the landing tick; 4216 on the player as it lands.
    c.queueHitIf({
      source: ref(n), target: PLAYER, style: 'magic', maxHit: VOLLEY.max, prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true,
      capped: true, label: LABEL.volley, onRoll: () => c.spotAnim(PLAYER, SPOT.volleyImpact, HEIGHT.volleyImpact),
    }, () => !alive(c));
    note(c, enraged ? 'volleyCentre' : 'volley');
  }

  function infect(c: EncounterContext, n: NpcState): void {
    c.face(n, PLAYER);
    c.playSeq(ref(n), SEQ.infect);
    c.spotAnim(ref(n), SPOT.infectCast, 0);
    c.message(LINES.smoke);
    c.soundAt(centreOf(n.tile), SOUND.infect[0], SOUND.infect[1]);
    c.projectile({
      spotAnimId: SPOT.infect, source: ref(n), sourceTile: centreOf(n.tile), target: PLAYER, startCycle: INFECT.start, endCycle: INFECT.end,
      startHeight: INFECT.startHeight, endHeight: INFECT.endHeight, slope: INFECT.slope, progress: INFECT.progress,
    });
    note(c, 'infect');
    later(c.now + INFECT.land, () => {
      if (!alive(c) || c.world.player.dead || s.infections.has('player')) return;
      s.infections.set('player', { start: c.now, lastCough: -1 });
      if (!resisted(c)) c.message(LINES.poisoned);
      c.message(LINES.infected);
      note(c, 'infected');
    });
  }

  // ---- enrage ----
  function enrage(c: EncounterContext, n: NpcState): void {
    s.phase = 'hidden';
    if (shuffleTick === c.now) undoShuffle(c);
    c.say(n, LINES.enrage);
    note(c, 'enrage');
    later(c.now + HIDE_AFTER, () => hide(c));
  }

  function hide(c: EncounterContext): void {
    const b = live(c);
    if (!b || !alive(c)) return;
    c.mapAnim(centreOf(b.tile), SPOT.teleportOut, 0);
    c.fadeNpc(b, 0, 255, 0, 1);
    c.setNpcAttackable(b, false);
    const up = upBinders(c);
    for (const bd of up) {
      const m = c.world.npc(bd.index)!;
      if (m.hp < m.maxHp) c.heal(m, m.maxHp - m.hp, true);
    }
    const taken = new Set(up.map((bd) => bd.station));
    const free = STATIONS.map((_, i) => i).filter((i) => !taken.has(i));
    for (const i of pick(c, free, Math.max(1, KEPT_UP - up.length))) spawnBinder(c, STATIONS[i]!, i);
    note(c, 'hide');
    later(c.now + GATHER_AFTER_HIDE, () => gather(c));
    later(c.now + RETURN_AFTER_HIDE, () => reappear(c));
  }

  function gather(c: EncounterContext): void {
    const used = new Set<number>();
    for (const bd of upBinders(c)) {
      if (bd.station === null) continue;
      let r: number = GATHER[bd.station]!;
      while (used.has(r) && used.size < RING.length) r = (r + 1) % RING.length;
      used.add(r);
      bd.station = null;
      bd.ring = r;
      bd.set = 1;
      bd.target = RING[r]!;
    }
    note(c, 'gather');
  }

  function reappear(c: EncounterContext): void {
    const b = live(c);
    if (!b || !alive(c)) return;
    s.post = 'centre';
    c.moveNpc(b, ENRAGE_POST, 'teleport');
    c.faceAngle(b, RETURN_ANGLE, true);
    c.fadeNpc(b, 255, 0, 0, 15);
    c.spotAnim(ref(b), SPOT.teleportIn, 0);
    c.setNpcAttackable(b, true);
    note(c, 'return');
    later(c.now + CHANT_AFTER_RETURN, () => {
      const m = live(c);
      if (!m || !alive(c)) return;
      s.phase = 'enraged';
      c.say(m, LINES.firstSet);
      startSet(c, m, upBinders(c), false);
    });
  }

  function nextSet(c: EncounterContext, n: NpcState): void {
    s.nextSetDue = false;
    c.say(n, LINES.nextSet);
    const taken = new Set(upBinders(c).map((bd) => bd.ring));
    const fresh = pick(c, RING.map((_, i) => i).filter((i) => !taken.has(i)), SET_SIZE).map((r) => {
      const bd = spawnBinder(c, RING[r]!, null);
      bd.ring = r;
      return bd;
    });
    startSet(c, n, fresh, true);
  }

  function startSet(c: EncounterContext, n: NpcState, members: readonly Binder[], fresh: boolean): void {
    c.playSeq(ref(n), SEQ.chant);
    s.sets++;
    const set = s.sets;
    s.chargeLength = chargeTicks(set - 1);
    s.chargeAt = c.now + s.chargeLength;
    // UNVERIFIED odds: A has 2 of 8 sets clockwise.
    setWay.set(set, c.world.rng.int(3) === 0 ? 1 : -1);
    for (const bd of members) bd.set = set;
    if (set === 1) {
      s.slotsSinceSpecial = 0;
      s.specialGap = FIRST_SPECIAL;
    }
    s.nextAttack = c.now + SLOT;
    note(c, `set ${set}`);
    const at = c.now;
    const ofSet = (): NpcState[] => upBinders(c).filter((bd) => bd.set === set).map((bd) => c.world.npc(bd.index)!);
    later(at + EMPOWER.inAfter, () => { for (const m of ofSet()) c.spotAnim(ref(m), SPOT.empowerIn, 0, EMPOWER.inDelay); });
    later(at + EMPOWER.after, () => { for (const m of ofSet()) c.spotAnim(ref(m), SPOT.empower, 0); });
    if (fresh) later(at + RING_STEPS.fresh, () => ringStep(c, set, false));
    later(at + RING_STEPS.second, () => ringStep(c, set, false));
    later(at + RING_STEPS.third, () => ringStep(c, set, true));
  }

  function ringStep(c: EncounterContext, set: number, repeat: boolean): void {
    if (!alive(c)) return;
    const way = setWay.get(set) ?? 1;
    const members = upBinders(c).filter((bd) => bd.set === set && bd.ring >= 0);
    for (const bd of members) {
      bd.ring = (bd.ring + way + RING.length) % RING.length;
      bd.target = RING[bd.ring]!;
    }
    if (repeat && members.length) later(c.now + RING_STEPS.every, () => ringStep(c, set, true));
  }

  /** The charge filled: 14785, no projectile; each binder still up adds 20-30 to one unprayable hit (W). */
  function chargeFull(c: EncounterContext, n: NpcState): void {
    s.chargeAt = -1;
    c.playSeq(ref(n), SEQ.attack);
    const up = upBinders(c);
    let dmg = 0;
    if (up.length && !c.world.player.dead) {
      for (const bd of up) {
        c.spotAnim(ref(c.world.npc(bd.index)!), SPOT.empowerOut, 0);
        dmg += between(c, BLAST_PER_BINDER.min, BLAST_PER_BINDER.max);
      }
      c.queueHit({
        source: ref(n), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now, accuracy: 'always',
        blockedByPrayer: false, capped: false, label: LABEL.blast,
      });
    }
    s.nextSetDue = true;
    s.nextAttack = c.now + NEXT_SET_AFTER_FILL;
    note(c, `fill ${up.length} ${dmg}`);
  }

  // ---- binders ----
  function spawnBinder(c: EncounterContext, tile: Tile, station: number | null): Binder {
    const n = c.spawnNpc(binderSpawn(tile));
    c.mapAnim(tile, SPOT.binderSpawn, 0);
    c.soundAt(tile, SOUND.binderSpawn[0], SOUND.binderSpawn[1]);
    const bd: Binder = { index: n.index, station, ring: -1, set: 0, target: tile, readyAt: c.now + BINDER_READY, goneAt: -1 };
    s.binders.set(n.index, bd);
    controllers.set(n.index, binderController);
    return bd;
  }

  function shuffle(c: EncounterContext): void {
    if (!alive(c) || s.phase !== 'normal') return;
    shuffleTick = c.now;
    beforeShuffle.clear();
    for (const bd of upBinders(c)) {
      if (bd.station === null) continue;
      beforeShuffle.set(bd.index, { station: bd.station, readyAt: bd.readyAt });
      bd.station = (bd.station + 1) % STATIONS.length;
      bd.target = STATIONS[bd.station]!;
    }
    note(c, 'shuffle');
    later(c.now + SHUFFLE_EVERY, () => shuffle(c));
  }

  /** A: the enrage slot on a shuffle tick keeps every binder still (her controller runs before theirs). */
  function undoShuffle(c: EncounterContext): void {
    for (const [i, before] of beforeShuffle) {
      const bd = s.binders.get(i);
      if (!bd) continue;
      bd.station = before.station;
      bd.target = STATIONS[before.station]!;
      bd.readyAt = before.readyAt;
    }
    beforeShuffle.clear();
    note(c, 'unshuffle');
  }

  function wave(c: EncounterContext): void {
    if (!alive(c) || s.phase !== 'normal') return;
    const up = upBinders(c);
    const taken = new Set(up.map((bd) => bd.station));
    const order = STATIONS.map((_, i) => (STATION.nw + i) % STATIONS.length).filter((i) => !taken.has(i));
    const picks = order.slice(0, Math.max(1, KEPT_UP - up.length));
    for (const i of picks) spawnBinder(c, STATIONS[i]!, i);
    note(c, `wave ${picks.length}`);
    later(c.now + WAVE_EVERY, () => wave(c));
  }

  /** A shove: one tile toward the floor centre on the longer axis, north / south on a tie (A: south-west -> north). */
  function shoveTile(t: Tile): Tile {
    const dx = CENTRE.x - t.x, dy = CENTRE.y - t.y;
    if (dx === 0 && dy === 0) return T(t.x, t.y + 1);
    return Math.abs(dy) >= Math.abs(dx) ? T(t.x, t.y + Math.sign(dy)) : T(t.x + Math.sign(dx), t.y);
  }

  const binderController: NpcController = {
    tick(n, c) {
      const bd = s.binders.get(n.index);
      if (!bd) return;
      if (n.dead) {
        if (bd.goneAt >= 0 && c.now >= bd.goneAt) {
          c.despawnNpc(n);
          s.binders.delete(n.index);
        }
        return;
      }
      if (s.phase === 'dead') return;
      if (!same(n.tile, bd.target)) {
        // A: one tile a tick, diagonal first.
        c.moveNpc(n, T(n.tile.x + Math.sign(bd.target.x - n.tile.x), n.tile.y + Math.sign(bd.target.y - n.tile.y)), 'walk');
        bd.readyAt = c.now + BINDER_READY;
        return;
      }
      const p = c.world.player;
      if (c.now < bd.readyAt || p.dead || chebyshev(n.tile, p.tile) > BINDER_REACH) return;
      bd.readyAt = c.now + n.spawn.combat.attackSpeed;
      c.face(n, PLAYER);
      c.playSeq(ref(n), BINDER_SEQ.attack);
      c.queueHit({
        source: ref(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: BINDER_MAX, prayed: { minHit: 0, maxHit: BINDER_PRAYED_MAX },
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.binder,
      });
      if (same(p.tile, n.tile)) {
        c.placePlayer(shoveTile(n.tile));
        c.playSeq(PLAYER, SHOVED_SEQ);
        c.say(n, LINES.shove);
        note(c, 'shove');
      }
    },
    onDeath(n, c) {
      const bd = s.binders.get(n.index);
      c.playSeq(ref(n), BINDER_SEQ.death);
      if (bd) bd.goneAt = c.now + BINDER_GONE;
      s.infections.delete(n.index);
    },
  };

  // ---- infection ----
  function coughs(c: EncounterContext): void {
    for (const [who, inf] of [...s.infections]) {
      if (who === 'player' ? c.world.player.dead : c.world.npc(who)?.dead !== false) {
        s.infections.delete(who);
        continue;
      }
      const e = c.now - inf.start;
      if (e >= COUGH.lasts) {
        s.infections.delete(who);
        if (who === 'player') c.message(LINES.cured);
        continue;
      }
      if (inf.lastCough === c.now || e % COUGH.every !== 0 || e / COUGH.every >= COUGH.count) continue;
      inf.lastCough = c.now;
      cough(c, who, e / COUGH.every);
    }
  }

  function cough(c: EncounterContext, who: 'player' | number, n: number): void {
    const m = live(c)!;
    if (who !== 'player') {
      const b = c.world.npc(who)!;
      c.say(b, LINES.cough);
      c.spotAnim(ref(b), SPOT.cough, HEIGHT.cough);
      c.damageNpc(b, between(c, BINDER_COUGH.min, BINDER_COUGH.max), ref(m));
      return;
    }
    c.spotAnim(PLAYER, SPOT.cough, HEIGHT.cough);
    const res = resisted(c);
    c.drainPrayer(res ? COUGH.resisted : COUGH.drain[n]!);
    const dmg = res ? COUGH.resisted : COUGH.damage[n]!;
    const at = c.now + COUGH.splatAfter;
    c.queueHitIf({
      source: ref(m), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: at, applyTick: at, accuracy: 'always',
      blockedByPrayer: false, capped: false, label: LABEL.cough, splat: 'poison',
    }, () => !alive(c));
    note(c, `cough ${n}`);
    const p = c.world.player.tile;
    for (const bd of upBinders(c)) {
      const b = c.world.npc(bd.index)!;
      if (chebyshev(b.tile, p) <= COUGH_SPREAD && !s.infections.has(bd.index)) {
        s.infections.set(bd.index, { start: c.now, lastCough: -1 });
        note(c, 'binderInfected');
      }
    }
  }

  // ---- controllers ----
  const moiaController: NpcController = {
    tick(n, c) {
      if (n.dead || s.phase === 'hidden' || s.phase === 'dead') return;
      if (s.phase === 'enraged' && s.chargeAt >= 0 && c.now >= s.chargeAt) chargeFull(c, n);
      if (s.nextAttack >= 0 && c.now >= s.nextAttack) slot(c, n);
    },
    onDeath(n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      c.playSeq(ref(n), SEQ.death);
      c.spotAnim(ref(n), SPOT.death, 0);
      c.say(n, LINES.death);
      c.setBossBarExtra(null);
      tasks = [];
      s.infections.clear();
      note(c, 'death');
      later(c.now + BINDERS_DIE_AFTER, () => {
        for (const bd of upBinders(c)) {
          const b = c.world.npc(bd.index)!;
          c.damageNpc(b, b.hp, ref(n));
        }
      });
      later(c.now + DEATH_GONE, () => c.despawnNpc(n));
    },
  };

  later(start + ADD_AFTER_START, () => addMoia(ctx));

  return {
    state: s,
    get boss() { return boss; },
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      const due = tasks.filter((t) => t.tick <= c.now);
      tasks = tasks.filter((t) => t.tick > c.now);
      for (const t of due) t.run();
      if (alive(c)) coughs(c);
      if (s.phase === 'enraged' && s.chargeAt >= 0) c.setBossBarExtra({ value: s.chargeAt - c.now, max: s.chargeLength });
      else if (s.phase !== 'dead') c.setBossBarExtra(null);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DEATH_GONE ? 'won' : 'running';
    },
    practice(id, c) {
      const b = live(c);
      if (s.phase === 'dead') return;
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (!b || s.phase !== 'normal') return;
      if (id === 'enrage') c.setNpcHp(b, Math.min(b.hp, Math.floor((b.maxHp * ENRAGE_PERCENT) / 100)));
      if (id === 'teleport' || id === 'infect') s.forced = id;
    },
    cameraTarget: () => {
      const b = boss ? ctx.world.npc(boss.index) : undefined;
      return { tile: b?.tile ?? POSTS[START_POST], size: SIZE.moia };
    },
  };
}
