// The Wyrd in the Burgh de Rott ruin (docs/bosses/wyrd.md): a punch when he walks onto the player, a ranged tantrum
// when his chase ends short of them, a screech after every second punch, ground slams after every third screech
// from the second, and below BLOODY_HP the bloody screech's blood rain. The fight ends at END_HP (a quest boss).

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState, Prayer, Tile } from '../../shared';
import { Collision } from '../../shared';
import {
  ARENA, BLOODY_DEFER, BLOODY_HP, BURST, CHASE_CAP, CHASE_FROM, END_DESPAWN, END_HP, FIRST_CHASE, GRUNTS,
  GRUNT_ONE_IN, HIT_DELAY, HOLDER_LIFE, LIGHTNING_COUNT, LIGHTNING_FROM, LIGHTNING_SOUND_DELAY, NPC, PLAYER_START,
  FIRST_ATTACK, POOL_LOC, POOL_RING, POOL_SHAPE, PUNCHES_PER_SCREECH, PUNCH_AFTER_PUNCH, PUNCH_GAP, PUNCH_MAX, PUNCH_PRAYED, RAIN_TICKS, ROAR_DELAYS,
  SCREECH_AFTER_PUNCH, SCREECH_CAST, SCREECH_HOLD, SCREECH_MESSAGE, SEQ, SIZE, SLAM_AFTER, SLAM_HIT_DELAY, SLAM_MAX, SLAM_REACH,
  SLAM_SCREECH_EVERY, SLAM_SCREECH_FIRST, SLAM_SECOND, SOUND, SOUND_RANGE, SPOT, TANTRUM_GAP, TANTRUM_MAX, TAUNTS,
  TAUNT_AFTER, TAUNT_POSE, WALL_MAX, WALL_MESSAGE, WAVE_DAMAGE, WAVE_DRAIN_DIVISOR, WAVE_FIRST, holderSpawn,
  scenerySpawns, shockDelay, wyrdSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;
const OVERHEADS: readonly Prayer[] = ['protect_from_magic', 'protect_from_missiles', 'protect_from_melee'];

export type Hand = 'left' | 'right';
export type AttackKind = 'punch' | 'tantrum' | 'screech' | 'slam' | 'bloody' | 'taunt';
export interface AttackLog { readonly tick: number; readonly kind: AttackKind; readonly hand?: Hand; readonly waves?: number }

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
  screechAt: number;
  screeches: number;
  /** >0 while the bloody screech is armed: attacks left before it fires. */
  bloodyIn: number;
  phase2: boolean;
  /** Live pools by tile, the rain's start and the bursts so far. */
  pools: Map<string, Tile>;
  rainFrom: number;
  bursts: number;
  /** Next taunt index, and whether it is due. */
  taunt: number;
  tauntDue: boolean;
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
    lastPunch: true, punches: [],
    screechAt: -1, screeches: 0, bloodyIn: 0, phase2: false, pools: new Map(), rainFrom: -1, bursts: 0, taunt: 0,
    tauntDue: false, endTick: -1,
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
      // The game slides the player with an exact move (KNOCK_MOVE); the sim snaps them there.
      c.placePlayer(to);
    } else {
      c.message(WALL_MESSAGE);
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', maxHit: WALL_MAX, prayerTick: c.now, applyTick: c.now + HIT_DELAY,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Wyrd wall recoil',
      });
    }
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

  /** A basic attack: a punch in reach, else a tantrum; counts down an armed bloody screech. */
  function attack(c: EncounterContext, cx: number, cy: number, melee: boolean): void {
    if (s.bloodyIn > 0 && --s.bloodyIn === 0) {
      bloodyScreech(c);
      return;
    }
    if (melee) punch(c, cx, cy);
    else tantrum(c);
  }

  // ---- screech and slams ----

  /** Cardinal facing toward the player, held through the screech and slams (R t27801 east, t27847 north). */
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
    c.queueHitIf({
      source: refOf(boss), target: PLAYER, style: 'typeless', minHit: WAVE_DAMAGE.min, maxHit: WAVE_DAMAGE.max,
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
    if (!s.phase2 && boss.hp <= BLOODY_HP) s.phase2 = true;
    if (s.phase2) {
      // The slot arms it; it fires on a later attack (R t27986 -> t28006, t28880 -> t28882).
      s.bloodyIn = BLOODY_DEFER.min + rng().int(BLOODY_DEFER.max - BLOODY_DEFER.min);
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
    at(first, (cc) => { if (live()) slam(cc, hands[0] ?? 'right', angle); });
    at(second, (cc) => {
      if (!live()) return;
      slam(cc, hands[1] ?? hands[0] ?? 'right', angle);
      s.last = cc.now;
    });
  }

  /** Tiles a slam of `hand` reaches with his facing `angle` (JAU11 cardinal): that side and the centre line. */
  function slamTiles(c: EncounterContext, hand: Hand, angle: number): { tile: Tile; d: number }[] {
    // His right-hand side for each facing: north -> east, east -> south, south -> west, west -> north.
    const right: Record<number, [number, number]> = { 1024: [1, 0], 1536: [0, -1], 0: [-1, 0], 512: [0, 1] };
    const [rx, ry] = right[angle] ?? [1, 0];
    const sx = hand === 'right' ? rx : -rx, sy = hand === 'right' ? ry : -ry;
    const ce = centre(), out: { tile: Tile; d: number }[] = [];
    for (let dx = -SLAM_REACH; dx <= SLAM_REACH; dx++) {
      for (let dy = -SLAM_REACH; dy <= SLAM_REACH; dy++) {
        if (dx * sx + dy * sy < 0) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (d <= 1) continue;
        const tile = { x: ce.x + dx, y: ce.y + dy, plane: ce.plane };
        if (open(c, tile)) out.push({ tile, d });
      }
    }
    return out;
  }

  function slam(c: EncounterContext, hand: Hand, angle: number): void {
    c.faceAngle(boss, angle);
    c.playSeq(refOf(boss), hand === 'right' ? SEQ.slam : SEQ.tantrum);
    const ce = centre();
    c.soundAt(ce, SOUND.slam, SOUND_RANGE);
    c.mapAnim(ce, SPOT.shockwave, 0);
    const tiles = slamTiles(c, hand, angle);
    for (const { tile, d } of tiles) c.mapAnim(tile, SPOT.shockwave, 0, shockDelay(d));
    const hit = new Set(tiles.map((t) => key(t.tile)));
    const land = c.now + SLAM_HIT_DELAY;
    // Where the player stands at the slam decides it (R t27958: 13 tiles off the fan, no hit).
    if (hit.has(key(c.world.player.tile))) {
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', maxHit: SLAM_MAX, prayerTick: land, applyTick: land,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Wyrd slam',
      });
    }
    log(c, 'slam', { hand });
  }

  // ---- bloody screech ----

  function bloodyScreech(c: EncounterContext): void {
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
    rest(c.now, c.now + 1 + SCREECH_HOLD);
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
      s.rainFrom = cc.now;
      s.bursts = 0;
    });
  }

  function clearPool(c: EncounterContext, tile: Tile): void {
    s.pools.delete(key(tile));
    c.removeLoc(tile, POOL_SHAPE);
  }

  function rainTick(c: EncounterContext): void {
    if (s.rainFrom < 0) return;
    const age = c.now - s.rainFrom;
    if (!live() || age > RAIN_TICKS || s.pools.size === 0) {
      for (const t of [...s.pools.values()]) clearPool(c, t);
      s.rainFrom = -1;
      return;
    }
    // The pool where the player ended the last tick bursts (R t28008 at the t28007 tile).
    const p = c.world.player.tile;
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
    if (age >= LIGHTNING_FROM) {
      const n = LIGHTNING_COUNT.min + rng().int(LIGHTNING_COUNT.max - LIGHTNING_COUNT.min);
      for (let i = 0; i < n && s.pools.size > 0; i++) {
        const all = [...s.pools.values()];
        const t = all[rng().int(all.length - 1)]!;
        clearPool(c, t);
        c.mapAnim(t, SPOT.lightning, 0);
        c.soundAt(t, SOUND.lightning, SOUND_RANGE, LIGHTNING_SOUND_DELAY);
      }
    }
  }

  // ---- taunt ----

  function taunt(c: EncounterContext): void {
    const line = TAUNTS[s.taunt]!;
    s.taunt++;
    s.tauntDue = false;
    c.playSeq(refOf(boss), SEQ.screech1);
    c.say(boss, line.text);
    log(c, 'taunt');
    at(c.now + TAUNT_POSE, (cc) => { if (live()) cc.playSeq(refOf(boss), SEQ.tantrum); });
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
      if (c.now < s.holdUntil) return;
      // His centre before this tick's step: the punch's push is away from it (R).
      const cx = boss.tile.x + 1, cy = boss.tile.y + 1;
      if (s.goal === null) {
        s.goal = p.tile;
        s.arrivedAt = -1;
      }
      const since = c.now - s.last;
      const pending = s.screechAt > c.now;
      const ready = since >= (s.lastPunch ? PUNCH_AFTER_PUNCH : PUNCH_GAP);
      if (!pending && s.tauntDue && since >= TAUNT_AFTER && s.bloodyIn === 0) {
        taunt(c);
        return;
      }
      // In reach and ready: a step onto the player and the punch (R: every punch on a step tick, 21 of 21).
      if (!pending && ready && near(p.tile)) {
        if (!covers(p.tile)) c.stepToward(n, p.tile);
        opened = true;
        attack(c, cx, cy, true);
        return;
      }
      // Beside the player and not ready: he waits there (R: idle ticks next to the player before a punch, t27790).
      if (near(p.tile)) return;
      // Chase the latched goal until his footprint covers it.
      if (!covers(s.goal) && s.steps < CHASE_CAP && c.stepToward(n, s.goal)) s.steps++;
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
        attack(c, cx, cy, false);
      }
    },
    onHit(n, _damage, _hpBefore, c) {
      c.sound(SOUND.hurt);
      if (s.endTick >= 0) return;
      const next = TAUNTS[s.taunt];
      if (next && n.hp < n.maxHp * next.frac) s.tauntDue = true;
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
        s.screechAt = c.now + 1;
      }
      if (id === 'slams') {
        s.screeches = SLAM_SCREECH_FIRST - 1;
        s.punches = [rng().int(1) ? 'left' : 'right', rng().int(1) ? 'left' : 'right'];
        s.screechAt = c.now + 1;
      }
      if (id === 'bloody') {
        if (boss.hp > BLOODY_HP) c.setNpcHp(boss, BLOODY_HP);
        s.phase2 = true;
        s.bloodyIn = 1;
      }
    },
  };
}
