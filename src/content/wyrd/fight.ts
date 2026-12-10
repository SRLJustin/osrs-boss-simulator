// The Wyrd in the Burgh de Rott ruin (docs/bosses/wyrd.md): a punch when he walks onto the player, a ranged tantrum
// when his chase ends short of them, a screech after every second punch, ground slams after every third screech
// from the second, and below BLOODY_HP the bloody screech's blood rain. The fight ends at END_HP (a quest boss).

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState, Prayer, Tile } from '../../shared';
import { Collision } from '../../shared';
import {
  ARENA, BLOODY_HP, BURST, CHASE_CAP, CHASE_FROM, DOME_FROM, DOME_HIT, EAR_COVER, EAR_COVER_FACTOR, END_DESPAWN, END_HP,
  FIRST_ATTACK, FIRST_CHASE, GRUNTS, GRUNT_ONE_IN, HIT_DELAY, HOLDER_LIFE, KNOCK_MOVE, LIGHTNING_SOUND_DELAY, NPC,
  PLAYER_START, POOL_LOC, POOL_RING, POOL_SHAPE, PUNCHES_PER_SCREECH, PUNCH_AFTER_PUNCH, PUNCH_GAP, PUNCH_MAX,
  PUNCH_PRAYED, ROAR_DELAYS, SCATTER, SCATTER_FROM, SCREECH_AFTER_PUNCH, SCREECH_CAST, SCREECH_HOLD, SCREECH_MESSAGE,
  SCREECH_OVERHEADS, SEQ, SIZE, SLAM_AFTER, SLAM_HIT_DELAY, SLAM_MAX, SLAM_REACH_PAST, SLAM_SCREECH_EVERY,
  SLAM_SCREECH_FIRST, SLAM_SECOND, SOUND, SOUND_RANGE, SPOT, TANTRUM_GAP, TANTRUM_MAX, TAUNTS, TAUNT_AFTER, TAUNT_POSE,
  WALL_MAX, WALL_MESSAGE, WAVE_DAMAGE, WAVE_DRAIN_DIVISOR, WAVE_FIRST, domeRadius, holderSpawn, scatterBand,
  scenerySpawns, shockDelay, wyrdSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;
const OVERHEADS: readonly Prayer[] = SCREECH_OVERHEADS;

export type Hand = 'left' | 'right';
export type AttackKind = 'punch' | 'tantrum' | 'screech' | 'slam' | 'bloody' | 'taunt';
export interface AttackLog { readonly tick: number; readonly kind: AttackKind; readonly hand?: Hand; readonly waves?: number }

/** His right-hand side for each cardinal facing (JAU11): north -> east, east -> south, south -> west, west -> north. */
const RIGHT_OF: Record<number, readonly [number, number]> = { 1024: [1, 0], 1536: [0, -1], 0: [-1, 0], 512: [0, 1] };

/**
 * The tiles one slam's shockwave covers, with their map anim delays (data.ts SLAM_REACH_PAST): his footprint plus every
 * open tile on the slam's side of his facing, or on his centre line, within manhattan reach of his centre.
 */
export function slamFan(centre: Tile, player: Tile, hand: Hand, angle: number, open: (t: Tile) => boolean): { tile: Tile; delay: number }[] {
  const [rx, ry] = RIGHT_OF[angle] ?? [1, 0];
  const sx = hand === 'right' ? rx : -rx, sy = hand === 'right' ? ry : -ry;
  const reach = Math.abs(player.x - centre.x) + Math.abs(player.y - centre.y) + SLAM_REACH_PAST;
  const out: { tile: Tile; delay: number }[] = [];
  for (let dx = -reach; dx <= reach; dx++) {
    for (let dy = -reach; dy <= reach; dy++) {
      const inner = Math.max(Math.abs(dx), Math.abs(dy)) <= 1;
      if (!inner && (Math.abs(dx) + Math.abs(dy) > reach || dx * sx + dy * sy < 0)) continue;
      const tile = { x: centre.x + dx, y: centre.y + dy, plane: centre.plane };
      if (inner || open(tile)) out.push({ tile, delay: shockDelay(dx, dy, reach) });
    }
  }
  return out;
}

export interface WyrdState {
  readonly boss: NpcState;
  attacks: AttackLog[];
  /** Tick of the last punch / tantrum / screech / slam (the cadence counts from it). */
  last: number;
  /** He stands until this tick (inclusive of the tick before it): screech and slams. */
  holdUntil: number;
  /** The chase goal, latched on the first chase tick; null = not chasing yet. */
  goal: Tile | null;
  steps: number;
  /** Tick his footprint first covered the goal (-1 = not yet); the tantrum comes after it. */
  arrivedAt: number;
  /** The last attack was a punch (the next punch waits PUNCH_AFTER_PUNCH, else PUNCH_GAP). */
  lastPunch: boolean;
  /** Punches since the last screech slot, and their hands (the slams follow them). */
  punches: Hand[];
  /** The open punch pair began below BLOODY_HP: its slot arms the bloody screech. */
  pairBloody: boolean;
  screechAt: number;
  screeches: number;
  /** The bloody screech fires on the next attack with the player in reach. */
  bloodyArmed: boolean;
  /** Live pools by tile, the tick they appeared (-1 = no rain), the bursts so far and the dome hits so far. */
  pools: Map<string, Tile>;
  rainFrom: number;
  bursts: number;
  domeHits: number;
  /** Due taunt index, -1 = none; next taunt to come due. */
  tauntDue: number;
  taunt: number;
  /** End tick (hp reached END_HP), -1 while running. */
  endTick: number;
}

export interface WyrdInstance extends EncounterInstance { readonly state: WyrdState }

export function createFight(ctx: EncounterContext): WyrdInstance {
  ctx.placePlayer(PLAYER_START);
  for (const s of scenerySpawns()) ctx.spawnNpc(s);
  const boss = ctx.spawnNpc(wyrdSpawn());
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  const rng = () => ctx.world.rng;
  const s: WyrdState = {
    boss, attacks: [], last: ctx.now + FIRST_ATTACK - PUNCH_AFTER_PUNCH, holdUntil: ctx.now + FIRST_CHASE, goal: null, steps: 0, arrivedAt: -1,
    lastPunch: true, punches: [], pairBloody: false,
    screechAt: -1, screeches: 0, bloodyArmed: false, pools: new Map(), rainFrom: -1, bursts: 0, domeHits: 0,
    tauntDue: -1, taunt: 0, endTick: -1,
  };
  let opened = false;

  // Scheduled work, run at the start of its tick.
  const queue: { tick: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, fn: (c: EncounterContext) => void) => queue.push({ tick, fn });

  const live = () => !boss.dead && s.endTick < 0;
  const centre = (): Tile => ({ x: boss.tile.x + 1, y: boss.tile.y + 1, plane: boss.tile.plane });
  const covers = (p: Tile): boolean => p.x >= boss.tile.x && p.x < boss.tile.x + SIZE && p.y >= boss.tile.y && p.y < boss.tile.y + SIZE;
  /** Within one tile of his footprint, diagonals included, or under it. */
  const near = (p: Tile): boolean =>
    p.x >= boss.tile.x - 1 && p.x <= boss.tile.x + SIZE && p.y >= boss.tile.y - 1 && p.y <= boss.tile.y + SIZE;
  const inArena = (p: Tile): boolean => p.x >= ARENA.x0 && p.x <= ARENA.x1 && p.y >= ARENA.y0 && p.y <= ARENA.y1;
  const open = (c: EncounterContext, p: Tile): boolean =>
    inArena(p) && (c.world.collision.flags(p.x, p.y, p.plane) & Collision.BlockMovementFull) === 0;
  const overhead = (c: EncounterContext): boolean => OVERHEADS.some((p) => c.world.player.prayers.has(p));

  function log(c: EncounterContext, kind: AttackKind, extra: Partial<AttackLog> = {}): void {
    s.attacks.push({ tick: c.now, kind, ...extra });
    s.lastPunch = kind === 'punch';
  }

  /** The cadence restarts: stand next tick, chase from `from`. */
  function rest(now: number, from = now + CHASE_FROM): void {
    s.last = now;
    s.holdUntil = from;
    s.goal = null;
    s.steps = 0;
  }

  // ---- basic attacks ----

  /** One tile away from his centre at the start of the tick, longer axis; ties NE -> N, SE -> E, SW -> S, NW -> W. */
  function pushDir(p: Tile, cx: number, cy: number): [number, number] {
    const dx = p.x - cx, dy = p.y - cy;
    if (Math.abs(dx) > Math.abs(dy)) return [Math.sign(dx) || 1, 0];
    if (Math.abs(dy) > Math.abs(dx)) return [0, Math.sign(dy) || 1];
    if (dx === 0) return [0, -1];
    return (dx > 0) === (dy > 0) ? [0, Math.sign(dy)] : [Math.sign(dx), 0];
  }

  function punch(c: EncounterContext, cx: number, cy: number): void {
    const hand: Hand = rng().int(1) === 0 ? 'right' : 'left';
    c.playSeq(refOf(boss), hand === 'right' ? SEQ.punchRight : SEQ.punchLeft);
    if (rng().int(GRUNT_ONE_IN - 1) === 0) c.say(boss, GRUNTS[rng().int(GRUNTS.length - 1)]!);
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: PUNCH_MAX, prayed: PUNCH_PRAYED,
      prayerTick: c.now, applyTick: c.now + HIT_DELAY, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Wyrd punch',
    });
    const p = c.world.player.tile;
    const [dx, dy] = pushDir(p, cx, cy);
    const to = { x: p.x + dx, y: p.y + dy, plane: p.plane };
    if (c.world.collision.canStep({ ...p, size: 1 }, dx, dy) && inArena(to)) {
      c.forceMovePlayer(to, KNOCK_MOVE.start, KNOCK_MOVE.end - KNOCK_MOVE.start);
    } else {
      c.message(WALL_MESSAGE);
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', maxHit: WALL_MAX, prayerTick: c.now, applyTick: c.now + HIT_DELAY,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Wyrd wall recoil',
      });
    }
    if (s.punches.length === 0) s.pairBloody = boss.hp < BLOODY_HP;
    s.punches.push(hand);
    log(c, 'punch', { hand });
    rest(c.now);
    if (s.punches.length >= PUNCHES_PER_SCREECH) s.screechAt = c.now + SCREECH_AFTER_PUNCH;
  }

  function tantrum(c: EncounterContext): void {
    c.playSeq(refOf(boss), SEQ.tantrum);
    c.spotAnim(refOf(boss), SPOT.tantrum, 0);
    c.spotAnim(PLAYER, SPOT.tantrumImpact, 0, 10);
    c.sound(SOUND.tantrum);
    // Not cut by Protect from Melee or Magic (R); Protect from Missiles is not recorded (UNVERIFIED).
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'ranged', maxHit: TANTRUM_MAX, prayerTick: c.now, applyTick: c.now + HIT_DELAY,
      accuracy: 'roll', blockedByPrayer: false, capped: true, label: 'Wyrd tantrum',
    });
    log(c, 'tantrum');
    rest(c.now);
  }

  // ---- screech and slams ----

  /** Cardinal facing toward the player (R t27801 east, t27847 north; every slam). */
  function cardinal(c: EncounterContext): number {
    const p = c.world.player.tile, ce = centre();
    const dx = p.x - ce.x, dy = p.y - ce.y;
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 1536 : 512;
    return dy >= 0 ? 1024 : 0;
  }

  function roar(c: EncounterContext, delays: readonly number[], angle: number): void {
    const h = c.spawnNpc(holderSpawn(centre(), angle));
    for (const d of delays) c.spotAnim(refOf(h), SPOT.roar, 0, d);
    at(c.now + HOLDER_LIFE, (cc) => cc.despawnNpc(h));
  }

  function wave(c: EncounterContext, land: number, first: { said: boolean }): void {
    const head = c.world.player.equipment.head?.id;
    const f = head !== undefined && EAR_COVER.has(head) ? EAR_COVER_FACTOR : 1;
    c.queueHitIf({
      source: refOf(boss), target: PLAYER, style: 'typeless', minHit: Math.floor(WAVE_DAMAGE.min * f), maxHit: Math.floor(WAVE_DAMAGE.max * f),
      prayerTick: land, applyTick: land, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Wyrd screech',
      onRoll: (r) => {
        c.drainPrayer(Math.floor(r.damage / WAVE_DRAIN_DIVISOR));
        c.playSeq(PLAYER, SEQ.playerImpact);
        if (!first.said) c.message(SCREECH_MESSAGE);
        first.said = true;
      },
    }, () => !live() || !overhead(c));
  }

  function screech(c: EncounterContext): void {
    s.screechAt = -1;
    const hands = s.punches;
    s.punches = [];
    if (s.pairBloody) {
      // The slot arms it; it fires on a later attack (R t27986 -> t28006, t28880 -> t28882).
      s.bloodyArmed = true;
      return;
    }
    s.screeches++;
    const slams = s.screeches >= SLAM_SCREECH_FIRST && (s.screeches - SLAM_SCREECH_FIRST) % SLAM_SCREECH_EVERY === 0;
    const angle = cardinal(c);
    c.face(boss, null);
    c.faceAngle(boss, angle);
    c.playSeq(refOf(boss), slams ? SEQ.screech1 : SEQ.screech2);
    const delays = slams ? ROAR_DELAYS.one : ROAR_DELAYS.two;
    roar(c, delays, angle);
    const said = { said: false };
    delays.forEach((_, i) => wave(c, c.now + WAVE_FIRST + i, said));
    log(c, 'screech', { waves: delays.length });
    if (!slams) {
      rest(c.now, c.now + SCREECH_HOLD);
      // The cast counts as the attack slot: the next attack is no sooner than S + 10 (UNVERIFIED for a punch).
      s.last = c.now + SCREECH_CAST;
      s.lastPunch = true;
      return;
    }
    const first = c.now + SLAM_AFTER, second = first + SLAM_SECOND;
    rest(c.now, second + CHASE_FROM);
    at(first, (cc) => { if (live()) slam(cc, hands[0] ?? 'right'); });
    at(second, (cc) => {
      if (!live()) return;
      slam(cc, hands[1] ?? hands[0] ?? 'right');
      s.last = cc.now;
    });
  }

  function slam(c: EncounterContext, hand: Hand): void {
    const angle = cardinal(c);
    c.faceAngle(boss, angle);
    c.playSeq(refOf(boss), hand === 'right' ? SEQ.slam : SEQ.tantrum);
    const ce = centre(), p = c.world.player.tile;
    c.soundAt(ce, SOUND.slam, SOUND_RANGE);
    const tiles = slamFan(ce, p, hand, angle, (t) => open(c, t));
    for (const { tile, delay } of tiles) c.mapAnim(tile, SPOT.shockwave, 0, delay);
    const land = c.now + SLAM_HIT_DELAY;
    // Where the player stands at the slam decides it (R t27958: off the fan, no hit).
    if (tiles.some((t) => t.tile.x === p.x && t.tile.y === p.y)) {
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', maxHit: SLAM_MAX, prayerTick: land, applyTick: land,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Wyrd slam',
      });
    }
    log(c, 'slam', { hand });
  }

  // ---- bloody screech ----

  function bloodyScreech(c: EncounterContext): void {
    s.bloodyArmed = false;
    // The attack's tantrum seq, no gfx and no hit (R t28006, t28882), and the pools.
    c.playSeq(refOf(boss), SEQ.tantrum);
    const ce = centre();
    for (let dx = -POOL_RING.outer; dx <= POOL_RING.outer; dx++) {
      for (let dy = -POOL_RING.outer; dy <= POOL_RING.outer; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < POOL_RING.inner) continue;
        const tile = { x: ce.x + dx, y: ce.y + dy, plane: ce.plane };
        if (!open(c, tile) || s.pools.has(key(tile))) continue;
        s.pools.set(key(tile), tile);
        c.addLoc({ id: POOL_LOC, tile, shape: POOL_SHAPE, rotation: 0 });
        c.locAnim(tile, SEQ.poolSpawn);
      }
    }
    c.soundAt(ce, SOUND.bloodRain, SOUND_RANGE);
    log(c, 'bloody');
    s.rainFrom = c.now;
    s.bursts = 0;
    s.domeHits = 0;
    rest(c.now);
    at(c.now + 1, (cc) => {
      if (!live()) return;
      const angle = cardinal(cc);
      cc.face(boss, null);
      cc.faceAngle(boss, angle);
      cc.playSeq(refOf(boss), SEQ.screech3);
      cc.mapAnim(centre(), SPOT.shield, 0);
      roar(cc, ROAR_DELAYS.bloody, angle);
      const said = { said: false };
      // UNVERIFIED: the waves bite like the screech's, one per roar, landing as their roar does.
      for (const d of ROAR_DELAYS.bloody) wave(cc, cc.now + WAVE_FIRST + Math.floor(d / 30), said);
    });
  }

  function clearPool(c: EncounterContext, tile: Tile): void {
    s.pools.delete(key(tile));
    c.removeLoc(tile, POOL_SHAPE);
  }

  function strike(c: EncounterContext, t: Tile): void {
    clearPool(c, t);
    c.mapAnim(t, SPOT.lightning, 0);
    c.soundAt(t, SOUND.lightning, SOUND_RANGE, LIGHTNING_SOUND_DELAY);
  }

  /** The rain ends when the last pool is gone; he stands through it and chases 2 ticks later (UNVERIFIED). */
  function stopRain(c: EncounterContext): void {
    for (const t of [...s.pools.values()]) clearPool(c, t);
    s.rainFrom = -1;
    rest(c.now);
  }

  function rainTick(c: EncounterContext): void {
    if (s.rainFrom < 0) return;
    const age = c.now - s.rainFrom;
    if (age < 1) return;
    if (!live() || s.pools.size === 0) {
      stopRain(c);
      return;
    }
    const ce = centre(), p = c.world.player.tile;
    const dist = (t: Tile) => Math.hypot(t.x - ce.x, t.y - ce.y);
    // The pool where the player ended the last tick bursts (R t28007 at the t28006 tile).
    if (!c.world.player.dead && s.pools.has(key(p))) {
      clearPool(c, p);
      c.mapAnim(p, SPOT.poolBurst, 0);
      const dmg = BURST.base + BURST.ramp * s.bursts + rng().int(BURST.spread);
      s.bursts++;
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
        accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Wyrd blood pool',
      });
    }
    if (age >= DOME_FROM) {
      const r = domeRadius(age);
      for (const t of [...s.pools.values()]) if (dist(t) <= r) strike(c, t);
      if (!c.world.player.dead && dist(p) <= r) {
        const dmg = DOME_HIT.base + DOME_HIT.ramp * s.domeHits++;
        c.queueHit({
          source: refOf(boss), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Wyrd lightning dome',
        });
      }
    }
    const n = SCATTER[age - SCATTER_FROM];
    if (n !== undefined) {
      const [lo, hi] = scatterBand(age);
      const band = [...s.pools.values()].filter((t) => dist(t) >= lo && dist(t) < hi);
      for (let i = 0; i < n && band.length > 0; i++) strike(c, band.splice(rng().int(band.length - 1), 1)[0]!);
    }
    if (s.pools.size === 0) stopRain(c);
  }

  // ---- taunt ----

  function taunt(c: EncounterContext): void {
    const line = TAUNTS[s.tauntDue]!;
    s.tauntDue = -1;
    c.playSeq(refOf(boss), SEQ.screech1);
    c.say(boss, line.text);
    log(c, 'taunt');
    at(c.now + TAUNT_POSE, (cc) => {
      if (!live()) return;
      cc.playSeq(refOf(boss), SEQ.tantrum);
      cc.sayPlayer(line.answer);
    });
    // He walks on through the pose (R: no idle tick after it, 5 of 5): the cadence restarts at the pose.
    s.last = c.now + TAUNT_POSE;
    s.goal = null;
    s.steps = 0;
  }

  // ---- the end ----

  function end(c: EncounterContext): void {
    s.endTick = c.now;
    for (const t of [...s.pools.values()]) clearPool(c, t);
    s.rainFrom = -1;
    c.setTarget(boss, null);
    c.face(boss, null);
    c.transformNpc(boss, { npcId: NPC.post, boss: true });
    c.setNpcAttackable(boss, false);
  }

  const controller: NpcController = {
    tick(n, c) {
      if (!live()) return;
      const p = c.world.player;
      if (p.dead) return;
      if (c.now === s.screechAt) {
        screech(c);
        return;
      }
      // He stands through the blood rain (UNVERIFIED: both recorded players died in it).
      if (s.rainFrom >= 0 || c.now < s.holdUntil) return;
      // His centre before this tick's step: the punch's push is away from it (R).
      const cx = boss.tile.x + 1, cy = boss.tile.y + 1;
      if (s.goal === null) {
        s.goal = p.tile;
        s.arrivedAt = -1;
      }
      const since = c.now - s.last;
      const pending = s.screechAt > c.now;
      const ready = since >= (s.lastPunch ? PUNCH_AFTER_PUNCH : PUNCH_GAP);
      if (!pending && s.tauntDue >= 0 && s.punches.length === 0 && since >= TAUNT_AFTER && !s.bloodyArmed) {
        taunt(c);
        return;
      }
      // In reach and ready: a step onto the player and the punch (R: every punch on a step tick, 21 of 21), or the
      // armed bloody screech, thrown standing (R t28006, t28882).
      if (!pending && ready && near(p.tile)) {
        opened = true;
        if (s.bloodyArmed) {
          bloodyScreech(c);
          return;
        }
        if (!covers(p.tile)) c.stepToward(n, p.tile);
        punch(c, cx, cy);
        return;
      }
      // Beside the player and not ready: he waits there (R: idle ticks next to the player before a punch, t27790).
      if (near(p.tile)) return;
      // Chase the latched goal until his footprint covers it; a blocked step ends the chase (UNVERIFIED).
      if (!covers(s.goal) && s.steps < CHASE_CAP) s.steps = c.stepToward(n, s.goal) ? s.steps + 1 : CHASE_CAP;
      if (pending) return;
      const arrived = covers(s.goal) || s.steps >= CHASE_CAP;
      if (!arrived) return;
      // The opening attack is always a punch (R 3 of 3): until then he re-latches and keeps coming.
      if (!opened && s.steps < CHASE_CAP) {
        s.goal = null;
        return;
      }
      // He throws the tantrum standing, the tick after he arrives.
      if (s.arrivedAt < 0) s.arrivedAt = c.now;
      else if (since >= TANTRUM_GAP) {
        opened = true;
        tantrum(c);
      }
    },
    onHit(n, _damage, _hpBefore, c) {
      c.sound(SOUND.hurt);
      if (s.endTick >= 0) return;
      // A hit crossing a taunt line makes it due; a newer one replaces one still unsaid (R, data.ts TAUNTS).
      while (s.taunt < TAUNTS.length && n.hp < n.maxHp * TAUNTS[s.taunt]!.frac) s.tauntDue = s.taunt++;
      if (n.hp <= END_HP) end(c);
    },
    modifyIncoming(n, hit) {
      // He never dies: the fight ends at END_HP.
      return Math.min(hit.damage, Math.max(0, n.hp - 1));
    },
  };

  return {
    state: s,
    controller: (n) => (n.index === boss.index ? controller : undefined),
    onTickStart(c) {
      const due = queue.filter((q) => q.tick <= c.now);
      for (const q of due) queue.splice(queue.indexOf(q), 1);
      for (const q of due) q.fn(c);
      rainTick(c);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.endTick >= 0 && c.now >= s.endTick + END_DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (!live()) return;
      if (id === 'heal') c.setNpcHp(boss, boss.maxHp);
      if (id === 'screech') {
        s.punches = ['right', 'right'];
        s.pairBloody = false;
        s.screechAt = c.now + 1;
      }
      if (id === 'slams') {
        s.screeches = SLAM_SCREECH_FIRST - 1;
        s.punches = [rng().int(1) ? 'left' : 'right', rng().int(1) ? 'left' : 'right'];
        s.pairBloody = false;
        s.screechAt = c.now + 1;
      }
      if (id === 'bloody') {
        if (boss.hp >= BLOODY_HP) c.setNpcHp(boss, BLOODY_HP - 1);
        s.bloodyArmed = true;
      }
    },
  };
}
