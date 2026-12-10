// The running Kephri fight (docs/bosses/kephri.md): fireballs on a timer, Dung Strike and Mass Incubation while she
// is shielded, two intermissions with scarab swarms, bombers and guardians, then the final phase on her own hitpoints.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  AGILE_LIMIT, AGILE_RUN_CHANCE, AGILE_SHOT, ARCANE_CHARGE, ARCANE_CHARGE_EVERY, ARCANE_CHARGES, ARCANE_HEAVY, ARCANE_HIT_DELAY, ARCANE_HITS,
  ARCANE_MOVE, ARCANE_RING, ARCANE_SHOT, ARCANE_SPOTS, ATTACK_SPEED, BLOCK_LOC, BOMBER, BOSS_SIZE, BOSS_TILE, CENTRE, CORNERS, DUNG_DROP_STEP,
  DUNG_DROP_TICK, DUNG_HIT, DUNG_LOC, DUNG_LOC_TICK, DUNG_WARN, DUNGBALL, EGG_BURST_MAX, EGG_LAND, EGG_LAYOUTS, EGG_LIFE, FALL, FALL_DELAY,
  FIREBALLS_PER_SPECIAL, FIRST_ATTACK, GUARD_MAX, GUARD_SPEED, GUARD_TILE, GUARDS, HATCH_EGGS, KNOCK_SLIDE, KNOCK_STUN, KNOCK_TILES, MEDIC,
  NPC, OPENING_FIREBALLS, OVERCHARGE_PERCENT, PLAYER_START, PRAYED_KEEP, RISE, ROOM, SEQ, SHADOW, SHOT_RANGE, SHOVE_ORDER, SOLDIER_HEAL,
  SOUND, SOUND_RANGE, SPECIAL_GAP, SPIT, SPIT_POISON, SPOT, SWARM_GAPS, SWARM_GONE, SWARM_HEAL_SPREAD, SWARM_MERGE, SWARM_POINTS,
  SWARM_WALK_AFTER, SWARMS, WAKE_AFTER_LAST, WAKE_FIRST_ATTACK, agileSpawn, bossSpawn, cheb, eggSpawn, guardSpawn, key, readSettings,
  scaledMax, swarmHealPercent, swarmSpawn, throwDirection, trioEvery, type GuardKind, type Settings,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: CENTRE.plane });
const FOOT = { x0: BOSS_TILE.x, x1: BOSS_TILE.x + BOSS_SIZE - 1, y0: BOSS_TILE.y, y1: BOSS_TILE.y + BOSS_SIZE - 1 };
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const underHer = (p: { readonly x: number; readonly y: number }): boolean => p.x >= FOOT.x0 && p.x <= FOOT.x1 && p.y >= FOOT.y0 && p.y <= FOOT.y1;
const inRoom = (p: { readonly x: number; readonly y: number }): boolean => p.x >= ROOM.x0 && p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;

export type Phase = 'shield' | 'stunned' | 'final' | 'dead';
type Special = 'dung' | 'eggs';

interface Blast { readonly tiles: readonly Tile[]; readonly at: number; readonly label: string }
interface Swarm {
  readonly npc: NpcState;
  readonly born: number;
  readonly target: Tile;
  readonly heals: boolean;
  /** Ticks after spawning it starts walking / may merge (Medic! swarms walk at once). */
  readonly walkAfter: number;
  readonly mergeAfter: number;
  gone: number;
  merged: boolean;
}
interface Egg { readonly npc: NpcState; readonly hatch: boolean; readonly burst: number }
interface Guard {
  readonly npc: NpcState;
  readonly kind: GuardKind;
  nextAttack: number;
  nextHeal: number;
  gone: number;
  // Arcane only: its spot index, arrival tick, hits taken there, the tick it leaves.
  spot: number;
  arrived: number;
  hits: number;
  leaving: number;
}
interface Agile { readonly npc: NpcState; nextAttack: number; gone: number }

export interface KephriState {
  phase: Phase;
  /** Shield phases broken so far (0..3); the intermission running is `broken - 1`. */
  broken: number;
  /** Next slot of her attack cycle. */
  next: { tick: number; kind: 'fireball' | Special } | null;
  fireballsLeft: number;
  special: Special;
  layout: number;
  warnAt: number;
  /** Shield the swarms and the soldier put back while she is stunned (up to 115%). */
  recharge: number;
  /** Shield above her max after a wake: the bar stays full and hits take this first. */
  over: number;
  /** Next Medic! swarm (-1 = none). */
  nextMedic: number;
  stunTick: number;
  wakeTick: number;
  swarmTicks: number[];
  swarmsSpawned: number;
  swarmPoint: number;
  nextBomber: number;
  readonly blasts: Blast[];
  readonly dung: Set<string>;
  readonly dungDrops: { readonly tile: Tile; readonly at: number }[];
  readonly swarms: Swarm[];
  readonly eggs: Egg[];
  readonly guards: Guard[];
  readonly agiles: Agile[];
  deathTick: number;
  readonly log: { readonly tick: number; readonly what: string }[];
}

export interface KephriInstance extends EncounterInstance {
  readonly settings: Settings;
  readonly boss: NpcState;
  readonly state: KephriState;
}

export function createFight(c0: EncounterContext): KephriInstance {
  const settings = readSettings(c0.options);
  const R = (): number => c0.world.rng.next();
  const roll = (n: number): number => Math.floor(R() * n);

  const t0 = c0.now;
  c0.placePlayer(PLAYER_START);
  const boss = c0.spawnNpc(bossSpawn(settings));
  const bossRef = refOf(boss);
  c0.faceAngle(boss, bossSpawn(settings).orientation, true);
  c0.addLoc({ id: BLOCK_LOC, tile: BOSS_TILE, shape: 10, rotation: 0 });
  c0.spotAnim(bossRef, SPOT.shieldAlive, 0);

  const s: KephriState = {
    phase: 'shield', broken: 0,
    next: { tick: c0.now + FIRST_ATTACK, kind: 'fireball' }, fireballsLeft: OPENING_FIREBALLS.start, special: 'dung', layout: 0, warnAt: -1,
    recharge: 0, over: 0, nextMedic: settings.medic ? c0.now + MEDIC.every[0]! + MEDIC.lead : -1, stunTick: -1, wakeTick: -1, swarmTicks: [], swarmsSpawned: 0, swarmPoint: 0, nextBomber: -1,
    blasts: [], dung: new Set(), dungDrops: [], swarms: [], eggs: [], guards: [], agiles: [], deathTick: -1, log: [],
  };
  const note = (c: EncounterContext, what: string): void => { s.log.push({ tick: c.now, what }); };
  const alive = (n: NpcState): boolean => !n.dead && n.hp > 0;
  const walkable = (c: EncounterContext, p: Tile): boolean =>
    inRoom(p) && !underHer(p) && !s.dung.has(key(p)) && (c.world.collision.flags(p.x, p.y, p.plane) & Collision.BlockMovementFull) === 0;

  // ---- tile attacks ----

  function threeByThree(p: Tile, wide: boolean): Tile[] {
    const out: Tile[] = [];
    const r = wide ? 1 : 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const q = T(p.x + dx, p.y + dy);
      if (inRoom(q) && !underHer(q)) out.push(q);
    }
    return out;
  }

  function blastHit(c: EncounterContext, b: Blast): void {
    const pick = SPOT.explosions[roll(3)]!;
    for (const q of b.tiles) c.mapAnim(q, pick, 0);
    const mid = b.tiles[Math.floor(b.tiles.length / 2)] ?? CENTRE;
    c.soundAt(mid, SOUND.explode, SOUND_RANGE.explode);
    const p = c.world.player;
    if (p.dead || !b.tiles.some((q) => q.x === p.tile.x && q.y === p.tile.y)) return;
    const max = settings.fireballMax;
    c.queueHit({ source: bossRef, target: PLAYER, style: 'magic', ...halfToMax(max), prayerTick: c.now, applyTick: c.now, accuracy: 'always', capped: true, label: b.label });
  }

  /** Half to full max, two thirds of that under Protect from Magic (data.ts FIREBALL_MAX, PRAYED_KEEP). */
  function halfToMax(max: number) {
    const min = Math.floor(max / 2);
    const keep = (v: number): number => Math.floor((v * PRAYED_KEEP.num) / PRAYED_KEEP.den);
    return { minHit: min, maxHit: max, prayed: { minHit: keep(min), maxHit: keep(max) }, blockedByPrayer: true } as const;
  }

  function fireball(c: EncounterContext): void {
    c.face(boss, PLAYER);
    c.playSeq(bossRef, SEQ.attack);
    c.sound(SOUND.cast);
    const p = c.world.player.tile;
    const apex = T(CENTRE.x + Math.sign(p.x - CENTRE.x), CENTRE.y + Math.sign(p.y - CENTRE.y));
    c.projectileToTile({ spotAnimId: SPOT.rise, source: bossRef, sourceTile: CENTRE, targetTile: apex, startCycle: RISE.start, endCycle: RISE.end, startHeight: RISE.from, endHeight: RISE.to, slope: RISE.slope, progress: 0 });
    pendingFalls.push({ at: c.now + FALL_DELAY, apex });
    note(c, 'fireball');
  }

  const pendingFalls: { readonly at: number; readonly apex: Tile }[] = [];

  function startFall(c: EncounterContext, apex: Tile): void {
    const target = c.world.player.tile;
    const tiles = threeByThree(target, settings.aerial);
    for (const q of tiles) c.mapAnim(q, SHADOW[settings.fall]!, 0);
    c.projectileToTile({ spotAnimId: SPOT.fall, source: NO_ACTOR, sourceTile: apex, targetTile: target, startCycle: 0, endCycle: settings.fall, startHeight: FALL.from, endHeight: FALL.to, slope: FALL.slope, progress: 0 });
    c.soundAt(CENTRE, SOUND.fall, SOUND_RANGE.fall);
    s.blasts.push({ tiles, at: c.now + settings.fall / 30, label: 'Kephri fireball' });
  }

  function bomber(c: EncounterContext): void {
    const target = c.world.player.tile;
    const from = CORNERS[roll(CORNERS.length)]!;
    const tiles = threeByThree(target, settings.aerial);
    for (const q of tiles) c.mapAnim(q, SHADOW[BOMBER.flight]!, 0);
    c.projectileToTile({ spotAnimId: SPOT.bomber, source: NO_ACTOR, sourceTile: from, targetTile: target, startCycle: 0, endCycle: BOMBER.flight, startHeight: BOMBER.from, endHeight: BOMBER.to, slope: BOMBER.slope, progress: 0 });
    s.blasts.push({ tiles, at: c.now + BOMBER.flight / 30, label: 'Bomber scarab' });
    note(c, 'bomber');
  }

  // ---- Dung Strike ----

  /** Tiles from a to b inclusive, one per step of the longer axis. */
  function line(a: Tile, b: Tile): Tile[] {
    const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    const out: Tile[] = [];
    for (let i = 0; i <= n; i++) {
      const f = n === 0 ? 0 : i / n;
      out.push(T(Math.round(a.x + (b.x - a.x) * f), Math.round(a.y + (b.y - a.y) * f)));
    }
    return out;
  }

  function dungStrike(c: EncounterContext): void {
    c.playSeq(bossRef, SEQ.special);
    c.soundAt(CENTRE, SOUND.throwArea, SOUND_RANGE.throwArea);
    c.sound(SOUND.throwSynth);
    const p = c.world.player;
    if (p.dead) return;
    const from = p.tile;
    const d = throwDirection(from.x - CENTRE.x, from.y - CENTRE.y);
    let dest = from;
    for (let i = 0; i < KNOCK_TILES; i++) {
      const n = T(dest.x + d.dx, dest.y + d.dy);
      if (!walkable(c, n) || !c.world.collision.canStep({ ...dest, size: 1 }, d.dx, d.dy)) break;
      dest = n;
    }
    c.message('Kephri throws you back!');
    const tiles = cheb(from, dest);
    if (tiles > 0) {
      const end = tiles >= KNOCK_SLIDE.longTiles ? KNOCK_SLIDE.long : KNOCK_SLIDE.short;
      c.forceMovePlayer(dest, KNOCK_SLIDE.delay, end - KNOCK_SLIDE.delay, { seq: SEQ.playerFlyback });
    } else c.playSeq(PLAYER, SEQ.playerFlyback);
    c.spotAnim(PLAYER, SPOT.stun, 124);
    c.holdPlayer(c.now + KNOCK_STUN, true);
    const start = T(
      d.dx > 0 ? FOOT.x1 + 1 : d.dx < 0 ? FOOT.x0 - 1 : clamp(from.x, FOOT.x0, FOOT.x1),
      d.dy > 0 ? FOOT.y1 + 1 : d.dy < 0 ? FOOT.y0 - 1 : clamp(from.y, FOOT.y0, FOOT.y1),
    );
    const trail = line(start, dest).filter((q) => inRoom(q) && !underHer(q) && !s.dung.has(key(q)));
    trail.forEach((q, i) => s.dungDrops.push({ tile: q, at: c.now + DUNG_LOC_TICK + (i >= 3 ? 1 : 0) }));
    pendingDrops.push({ at: c.now + DUNG_DROP_TICK, tiles: trail });
    note(c, 'dung');
  }

  const pendingDrops: { readonly at: number; readonly tiles: readonly Tile[] }[] = [];

  function landDung(c: EncounterContext, q: Tile): void {
    if (s.dung.has(key(q))) return;
    s.dung.add(key(q));
    c.addLoc({ id: DUNG_LOC, tile: q, shape: 10, rotation: roll(4) });
    const p = c.world.player;
    if (p.dead || p.tile.x !== q.x || p.tile.y !== q.y) return;
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'typeless', minHit: DUNG_HIT, maxHit: DUNG_HIT, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Dung',
    });
    c.sayPlayer('Ouch!');
    c.playSeq(PLAYER, SEQ.ouch);
    for (const [dx, dy] of SHOVE_ORDER) {
      const n = T(q.x + dx, q.y + dy);
      if (walkable(c, n)) { c.placePlayer(n); return; }
    }
    // No free neighbour: the nearest free tile within ten [W].
    for (let r = 2; r <= 10; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const n = T(q.x + dx, q.y + dy);
        if (walkable(c, n)) { c.placePlayer(n); return; }
      }
    }
  }

  // ---- Mass Incubation ----

  function massIncubation(c: EncounterContext): void {
    c.playSeq(bossRef, SEQ.special);
    const layout = EGG_LAYOUTS[s.layout % EGG_LAYOUTS.length]!;
    s.layout++;
    const tiles = layout.map(([dx, dy]) => T(CENTRE.x + dx, CENTRE.y + dy)).filter((q) => !s.dung.has(key(q)));
    const dark = settings.larvae ? HATCH_EGGS.larvae[0] + roll(HATCH_EGGS.larvae[1] - HATCH_EGGS.larvae[0] + 1) : HATCH_EGGS.normal;
    const order = tiles.map((q, i) => ({ q, r: R(), i })).sort((a, b) => a.r - b.r);
    const hatch = new Set(order.slice(0, dark).map((o) => o.i));
    tiles.forEach((q, i) => {
      c.projectileToTile({
        spotAnimId: hatch.has(i) ? SPOT.dungballHatch : SPOT.dungballExplode, source: bossRef, sourceTile: CENTRE, targetTile: q,
        startCycle: DUNGBALL.start, endCycle: DUNGBALL.end, startHeight: DUNGBALL.from, endHeight: 0, slope: DUNGBALL.slope, progress: DUNGBALL.progress,
      });
    });
    pendingEggs.push({ at: c.now + EGG_LAND, tiles, hatch });
    note(c, 'eggs');
  }

  const pendingEggs: { readonly at: number; readonly tiles: readonly Tile[]; readonly hatch: ReadonlySet<number> }[] = [];

  function burstEgg(c: EncounterContext, e: Egg): void {
    if (!alive(e.npc)) return;
    c.despawnNpc(e.npc);
    if (e.hatch) {
      c.mapAnim(e.npc.tile, SPOT.hatchBurst, 0);
      const a = c.spawnNpc(agileSpawn(e.npc.tile));
      c.setTarget(a, PLAYER);
      s.agiles.push({ npc: a, nextAttack: c.now + GUARD_SPEED.agile, gone: -1 });
      return;
    }
    const tiles = threeByThree(e.npc.tile, true);
    for (const q of tiles) c.mapAnim(q, SPOT.explosions[roll(4)]!, 0);
    c.soundAt(e.npc.tile, SOUND.eggBurst, SOUND_RANGE.eggBurst);
    const p = c.world.player;
    if (!p.dead && cheb(p.tile, e.npc.tile) <= 1) {
      const max = scaledMax(EGG_BURST_MAX, settings);
      c.queueHit({
        source: refOf(e.npc), target: PLAYER, style: 'typeless', minHit: Math.floor(max / 2), maxHit: max, prayerTick: c.now, applyTick: c.now,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Egg explosion',
      });
    }
  }

  // ---- phases ----

  const overCap = Math.floor((settings.shieldHp * OVERCHARGE_PERCENT) / 100);

  function restore(c: EncounterContext, amount: number): void {
    if (amount <= 0 || s.phase === 'dead') return;
    if (s.phase === 'stunned') {
      s.recharge = Math.min(overCap, s.recharge + amount);
      c.setNpcHp(boss, Math.max(1, Math.min(settings.shieldHp, s.recharge)));
    } else if (s.phase === 'final') {
      c.setNpcHp(boss, Math.min(settings.finalHp, boss.hp + amount));
    } else {
      // Shielded (Medic! swarms, a soldier): up to 115% too, the part above the bar kept in `over`.
      const total = Math.min(overCap, boss.hp + s.over + amount);
      c.setNpcHp(boss, Math.min(settings.shieldHp, total));
      s.over = Math.max(0, total - settings.shieldHp);
    }
  }

  /** A swarm's heal on the pool she is on (data.ts swarmHealPercent). */
  const swarmHeal = (): number => {
    const pool = s.phase === 'final' ? settings.finalHp : settings.shieldHp;
    return Math.floor((pool * swarmHealPercent(settings.path)) / 100) + roll(2 * SWARM_HEAL_SPREAD + 1) - SWARM_HEAL_SPREAD;
  };

  function breakShield(c: EncounterContext): void {
    s.broken++;
    s.next = null;
    s.warnAt = -1;
    if (s.broken >= 3) { startFinal(c); return; }
    s.phase = 'stunned';
    s.stunTick = c.now;
    s.recharge = 0;
    c.setNpcHp(boss, 1);
    c.transformNpc(boss, { npcId: NPC.stunned, standSeq: SEQ.stunnedIdle, walkSeq: SEQ.stunnedIdle, attackable: false });
    c.playSeq(bossRef, SEQ.stunned);
    c.spotAnim(bossRef, SPOT.shieldBreak, 0);
    const i = s.broken - 1;
    const mode = settings.overlords ? 'overlords' : 'normal';
    // The first on the stun tick itself [REC S3429 546], the rest one a tick.
    GUARDS[mode][i]!.forEach((k, j) => (j === 0 ? spawnGuard(c, k) : pendingGuards.push({ at: c.now + j, kind: k })));
    s.swarmTicks = [];
    const plan = swarmPlan(i);
    let at = c.now + plan.first;
    for (let n = 0; n < plan.total; n++) {
      s.swarmTicks.push(at);
      at += SWARM_GAPS[n] ?? 1;
    }
    s.swarmsSpawned = 0;
    s.swarmPoint = roll(SWARM_POINTS.length);
    s.wakeTick = s.swarmTicks[s.swarmTicks.length - 1]! + WAKE_AFTER_LAST;
    s.nextBomber = c.now + BOMBER.first[0] + roll(BOMBER.first[1] - BOMBER.first[0] + 1);
    s.over = 0;
    s.nextMedic = -1;
    note(c, `stunned${i + 1}`);
  }

  const pendingGuards: { readonly at: number; readonly kind: GuardKind }[] = [];
  const swarmPlan = (i: number) => SWARMS[settings.overlords ? 'overlords' : 'normal'][i]!;

  function spawnGuard(c: EncounterContext, kind: GuardKind): void {
    const tile = GUARD_TILE[kind];
    const n = c.spawnNpc(guardSpawn(kind, settings, tile));
    c.setTarget(n, PLAYER);
    c.playSeq(refOf(n), kind === 'arcane' ? SEQ.flySpawn : SEQ.scarabSpawn);
    s.guards.push({ npc: n, kind, nextAttack: c.now + 5, nextHeal: c.now + SOLDIER_HEAL.first, gone: -1, spot: 0, arrived: c.now, hits: 0, leaving: -1 });
  }

  function wake(c: EncounterContext): void {
    for (const w of s.swarms) if (alive(w.npc) && !w.merged && w.gone < 0) { c.playSeq(refOf(w.npc), SEQ.swarmDeath); c.setNpcAttackable(w.npc, false); w.gone = c.now + SWARM_GONE.death; }
    s.nextBomber = -1;
    if (s.recharge <= 0) { s.phase = 'shield'; breakShield(c); return; }
    s.phase = 'shield';
    c.transformNpc(boss, { npcId: NPC.shielded, standSeq: SEQ.stand, walkSeq: SEQ.stand, attackable: true });
    c.playSeq(bossRef, SEQ.wake);
    c.spotAnim(bossRef, SPOT.shieldReform, 0);
    c.setNpcHp(boss, Math.min(settings.shieldHp, s.recharge));
    s.over = Math.max(0, s.recharge - settings.shieldHp);
    s.next = { tick: c.now + WAKE_FIRST_ATTACK, kind: 'fireball' };
    // The specials keep alternating across the intermission [REC RJ 1069, ED 1591: Mass Incubation first].
    s.fireballsLeft = R() < OPENING_FIREBALLS.wakeFive ? OPENING_FIREBALLS.wake[1] : OPENING_FIREBALLS.wake[0];
    if (settings.medic) s.nextMedic = c.now + medicEvery() + MEDIC.lead;
    note(c, 'wake');
  }

  function startFinal(c: EncounterContext): void {
    s.phase = 'final';
    c.transformNpc(boss, { npcId: NPC.final, standSeq: SEQ.stand, walkSeq: SEQ.stand, attackable: true });
    // A pool of her own: the bar starts full [REC S3429 665: 285 / 285].
    c.setNpcMaxHp(boss, settings.finalHp);
    c.setNpcHp(boss, settings.finalHp);
    // Her Defence is restored for the final phase [W].
    c.setNpcDefence(boss, boss.spawn.combat.defence);
    dungStrike(c);
    s.next = { tick: c.now + SPECIAL_GAP.dung.after, kind: 'fireball' };
    s.fireballsLeft = FIREBALLS_PER_SPECIAL;
    s.over = 0;
    if (settings.medic && s.nextMedic < 0) s.nextMedic = c.now + medicEvery();
    note(c, 'final');
  }

  /** Medic! cadence by shield phase: 12, 10, then 8 (third and final) [data.ts MEDIC]. */
  const medicEvery = (): number => MEDIC.every[Math.min(s.broken, MEDIC.every.length - 1)]!;

  function spawnMedic(c: EncounterContext): void {
    const p = SWARM_POINTS[roll(SWARM_POINTS.length)]!;
    const along = p.x === ROOM.x0 || p.x === ROOM.x1 ? { dx: 0, dy: 1 } : { dx: 1, dy: 0 };
    const o = roll(3) - 1;
    const q = T(p.x + along.dx * o, p.y + along.dy * o);
    const npc = c.spawnNpc(swarmSpawn(q));
    c.playSeq(refOf(npc), SEQ.swarmSpawn);
    c.setNpcAttackable(npc, true);
    s.swarms.push({ npc, born: c.now, target: swarmTarget(q), heals: true, walkAfter: 0, mergeAfter: MEDIC.merge, gone: -1, merged: false });
    note(c, 'medic');
  }

  // ---- her clock ----

  function runCycle(c: EncounterContext): void {
    const n = s.next;
    if (!n) return;
    if (s.warnAt === c.now) c.spotAnim(PLAYER, SPOT.dungFlies, 0);
    if (c.now < n.tick || c.world.player.dead) return;
    if (n.kind === 'fireball') {
      fireball(c);
      s.fireballsLeft--;
      if (s.fireballsLeft > 0) { s.next = { tick: c.now + ATTACK_SPEED, kind: 'fireball' }; return; }
      // The final phase lays eggs too [REC rsprox 1845 / 1852 / 1753 final phases]; its opening throw is outside the alternation.
      let k: Special = s.special;
      if (k === 'eggs' && s.agiles.filter((a) => alive(a.npc)).length >= AGILE_LIMIT) k = 'dung';
      s.next = { tick: c.now + SPECIAL_GAP[k].before, kind: k };
      if (k === 'dung') s.warnAt = s.next.tick - DUNG_WARN;
      return;
    }
    if (n.kind === 'dung') dungStrike(c);
    else massIncubation(c);
    s.special = n.kind === 'dung' ? 'eggs' : 'dung';
    s.fireballsLeft = FIREBALLS_PER_SPECIAL;
    s.next = { tick: c.now + SPECIAL_GAP[n.kind].after, kind: 'fireball' };
  }

  function swarmTarget(from: Tile): Tile {
    if (from.x < FOOT.x0 || from.x > FOOT.x1) return T(from.x < FOOT.x0 ? FOOT.x0 - 1 : FOOT.x1 + 1, clamp(from.y, FOOT.y0, FOOT.y1));
    return T(clamp(from.x, FOOT.x0, FOOT.x1), from.y < FOOT.y0 ? FOOT.y0 - 1 : FOOT.y1 + 1);
  }

  function spawnSwarms(c: EncounterContext): void {
    const i = s.broken - 1;
    while (s.swarmsSpawned < s.swarmTicks.length && s.swarmTicks[s.swarmsSpawned] === c.now) {
      const n = s.swarmsSpawned++;
      const point = SWARM_POINTS[(s.swarmPoint + n) % SWARM_POINTS.length]!;
      const every = trioEvery(settings.path);
      const trio = every > 0 && (n + 1) % every === 0;
      const along = point.x === ROOM.x0 || point.x === ROOM.x1 ? { dx: 0, dy: 1 } : { dx: 1, dy: 0 };
      const tiles = trio ? [-1, 0, 1].map((o) => T(point.x + along.dx * o, point.y + along.dy * o)) : [point];
      for (const q of tiles) {
        const npc = c.spawnNpc(swarmSpawn(q));
        c.playSeq(refOf(npc), SEQ.swarmSpawn);
        c.setNpcAttackable(npc, true);
        s.swarms.push({ npc, born: c.now, target: swarmTarget(q), heals: n < swarmPlan(i).heal, walkAfter: SWARM_WALK_AFTER, mergeAfter: SWARM_MERGE, gone: -1, merged: false });
      }
    }
  }

  // ---- controllers ----

  const bossController: NpcController = {
    tick(_n, c) {
      if (s.phase === 'dead') return;
      // Shield sparkle every 3 ticks [REC 2141 / 2142 on 3-tick steps].
      if (s.phase !== 'final' && (c.now - t0) % 3 === 0) c.spotAnim(bossRef, s.phase === 'stunned' ? SPOT.shieldDead : SPOT.shieldAlive, 0);
      for (let i = pendingFalls.length - 1; i >= 0; i--) if (pendingFalls[i]!.at <= c.now) { startFall(c, pendingFalls[i]!.apex); pendingFalls.splice(i, 1); }
      for (let i = s.blasts.length - 1; i >= 0; i--) if (s.blasts[i]!.at <= c.now) { blastHit(c, s.blasts[i]!); s.blasts.splice(i, 1); }
      for (let i = pendingDrops.length - 1; i >= 0; i--) {
        const d = pendingDrops[i]!;
        if (d.at > c.now) continue;
        d.tiles.forEach((q, j) => {
          c.mapAnim(q, SPOT.dungDrop, 0, DUNG_DROP_STEP * j);
          c.soundAt(q, SOUND.dungDrop, SOUND_RANGE.dungDrop, 17 + DUNG_DROP_STEP * j);
        });
        c.sound(SOUND.dungShake);
        pendingDrops.splice(i, 1);
      }
      for (let i = s.dungDrops.length - 1; i >= 0; i--) if (s.dungDrops[i]!.at <= c.now) { landDung(c, s.dungDrops[i]!.tile); s.dungDrops.splice(i, 1); }
      for (let i = pendingEggs.length - 1; i >= 0; i--) {
        const g = pendingEggs[i]!;
        if (g.at > c.now) continue;
        g.tiles.forEach((q, j) => {
          const npc = c.spawnNpc(eggSpawn(q, g.hatch.has(j)));
          c.playSeq(refOf(npc), SEQ.eggSpawn);
          c.soundAt(q, SOUND.eggLand, SOUND_RANGE.eggLand);
          s.eggs.push({ npc, hatch: g.hatch.has(j), burst: c.now + EGG_LIFE });
        });
        pendingEggs.splice(i, 1);
      }
      for (const e of s.eggs) if (e.burst === c.now) burstEgg(c, e);
      const due = pendingGuards.filter((g) => g.at <= c.now);
      for (const g of due) { spawnGuard(c, g.kind); pendingGuards.splice(pendingGuards.indexOf(g), 1); }

      if (s.phase === 'stunned') {
        spawnSwarms(c);
        if (s.nextBomber === c.now) { bomber(c); s.nextBomber = c.now + BOMBER.every; }
        if (c.now >= s.wakeTick) wake(c);
        return;
      }
      if (s.nextMedic >= 0 && c.now >= s.nextMedic) { spawnMedic(c); s.nextMedic = c.now + medicEvery(); }
      runCycle(c);
    },
    // Stunned she takes nothing: the rest of a multi-hit swing that broke the shield is lost.
    modifyIncoming: (_n, hit) => (s.phase === 'stunned' || s.phase === 'dead' ? 0 : hit.damage),
    onHit(n, damage, _before, c) {
      if (s.phase === 'shield') {
        c.soundAt(CENTRE, SOUND.shieldHit, SOUND_RANGE.shieldHit);
        // Overcharge takes the hit first; the bar shows full until it is gone [REC 744 / 670 at a full bar, LJ 1059].
        if (s.over > 0 && damage > 0) {
          const back = Math.min(s.over, damage);
          s.over -= back;
          c.setNpcHp(n, n.hp + back);
        }
        if (n.hp <= 0) breakShield(c);
      }
    },
    onDeath(_n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      s.next = null;
      c.transformNpc(boss, { npcId: NPC.dead, standSeq: SEQ.deadIdle, walkSeq: SEQ.deadIdle, attackable: false });
      c.playSeq(bossRef, SEQ.death);
      for (const w of s.swarms) if (!w.npc.dead && w.gone < 0) c.despawnNpc(w.npc);
      for (const e of s.eggs) if (!e.npc.dead) c.despawnNpc(e.npc);
      for (const g of s.guards) if (!g.npc.dead && g.gone < 0) c.despawnNpc(g.npc);
      for (const a of s.agiles) if (!a.npc.dead && a.gone < 0) c.despawnNpc(a.npc);
      s.blasts.length = 0;
      pendingFalls.length = 0;
      pendingEggs.length = 0;
      note(c, 'death');
    },
  };

  const swarmOf = (n: NpcState): Swarm | undefined => s.swarms.find((w) => w.npc.index === n.index);
  const swarmController: NpcController = {
    tick(n, c) {
      const w = swarmOf(n);
      if (!w) return;
      if (w.gone >= 0) { if (c.now >= w.gone) c.despawnNpc(n); return; }
      if (n.dead || w.merged) return;
      if (c.now < w.born + w.walkAfter) return;
      const at = n.tile.x === w.target.x && n.tile.y === w.target.y;
      if (!at) {
        c.moveNpc(n, T(n.tile.x + Math.sign(w.target.x - n.tile.x), n.tile.y + Math.sign(w.target.y - n.tile.y)), 'walk');
        return;
      }
      if (c.now < w.born + w.mergeAfter) return;
      w.merged = true;
      c.playSeq(refOf(n), SEQ.swarmMerge);
      c.setNpcAttackable(n, false);
      w.gone = c.now + SWARM_GONE.merge;
      if (w.heals) restore(c, swarmHeal());
      note(c, 'merge');
    },
    // The player always deals their max hit to a swarm [W Strategies].
    modifyIncoming: (_n, h) => h.maxHit ?? h.damage,
    onDeath(n, c) {
      const w = swarmOf(n);
      c.playSeq(refOf(n), SEQ.swarmDeath);
      if (w) w.gone = c.now + SWARM_GONE.death;
    },
  };

  const eggController: NpcController = {
    tick() { /* eggs only wait; the boss controller bursts them */ },
    // The player always deals their max hit to an egg [W Egg]: a 35 hp egg takes two hits below 35.
    modifyIncoming: (_n, h) => h.maxHit ?? h.damage,
    onDeath(n, c) { c.despawnNpc(n); },
  };

  const guardOf = (n: NpcState): Guard | undefined => s.guards.find((g) => g.npc.index === n.index);

  function shoot(c: EncounterContext, from: NpcState, shot: typeof SPIT | typeof AGILE_SHOT, maxHit: number, label: string, throughPrayer: boolean): void {
    const p = c.world.player;
    const dist = c.world.distance({ ...from.tile, size: from.spawn.size }, { ...p.tile, size: 1 });
    const end = shot.start + shot.perTile * Math.max(1, dist);
    c.projectile({ spotAnimId: SPOT.spit, source: refOf(from), sourceTile: from.tile, target: PLAYER, startCycle: shot.start, endCycle: end, startHeight: shot.from, endHeight: shot.to, slope: shot.slope, progress: shot.progress });
    const land = c.now + Math.ceil(end / 30);
    c.queueHit({ source: refOf(from), target: PLAYER, style: 'ranged', maxHit, prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: !throughPrayer, capped: true, label });
  }

  const guardController: NpcController = {
    tick(n, c) {
      const g = guardOf(n);
      if (!g) return;
      if (g.gone >= 0) { if (c.now >= g.gone) c.despawnNpc(n); return; }
      if (n.dead) return;
      const p = c.world.player;
      if (p.dead) return;
      const me = { ...n.tile, size: n.spawn.size };
      const dist = c.world.distance(me, { ...p.tile, size: 1 });
      if (g.kind === 'spitter') {
        // Ranged every 3 ticks at anyone within 8 [W, REC S3429 551 / 554]; it hits through prayer [W].
        if (c.now >= g.nextAttack && dist <= SHOT_RANGE) {
          c.face(n, PLAYER);
          c.playSeq(refOf(n), SEQ.spitAttack);
          shoot(c, n, SPIT, scaledMax(GUARD_MAX.spitter, settings), 'Spitting Scarab', true);
          g.nextAttack = c.now + GUARD_SPEED.spitter;
        }
        return;
      }
      if (g.kind === 'soldier') {
        if (c.now >= g.nextHeal) {
          g.nextHeal = c.now + SOLDIER_HEAL.every;
          if (s.phase !== 'dead') {
            c.projectile({ spotAnimId: SPOT.soldierHeal, source: refOf(n), sourceTile: n.tile, target: bossRef, startCycle: 0, endCycle: 30, startHeight: 100, endHeight: 250, slope: 2, progress: 30 });
            restore(c, Math.floor((settings.shieldHp * SOLDIER_HEAL.permille * n.hp) / 1000 / Math.max(1, n.spawn.combat.hitpoints)));
          }
        }
        if (!c.world.inMeleeRange(me, { ...p.tile, size: 1 })) { c.stepToward(n, p.tile); return; }
        if (c.now < g.nextAttack) return;
        c.face(n, PLAYER);
        c.playSeq(refOf(n), SEQ.soldierAttack);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: scaledMax(GUARD_MAX.soldier, settings),
          prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Soldier Scarab',
        });
        g.nextAttack = c.now + GUARD_SPEED.soldier;
        return;
      }
      // Arcane: charge, release, move on.
      if (g.leaving >= 0) {
        if (c.now < g.leaving) return;
        g.spot = (g.spot + 1) % ARCANE_SPOTS.length;
        c.moveNpc(n, ARCANE_SPOTS[g.spot]!, 'teleport');
        c.playSeq(refOf(n), SEQ.flySpawn);
        g.arrived = c.now;
        g.hits = 0;
        g.leaving = -1;
        return;
      }
      // A swarm grows round it one ring tile every 3 ticks, then it releases at the player [data.ts ARCANE_*].
      const k = c.now - g.arrived - ARCANE_CHARGE;
      if (k >= 0 && k % ARCANE_CHARGE_EVERY === 0 && k / ARCANE_CHARGE_EVERY < ARCANE_CHARGES) {
        for (const [dx, dy] of ARCANE_RING.slice(0, k / ARCANE_CHARGE_EVERY + 1)) c.mapAnim(T(n.tile.x + dx, n.tile.y + dy), SPOT.arcaneCharge, 0);
      }
      if (k === ARCANE_CHARGES * ARCANE_CHARGE_EVERY) {
        c.playSeq(refOf(n), SEQ.arcaneCast);
        c.sound(SOUND.arcaneRelease);
        c.projectileToTile({
          spotAnimId: SPOT.arcaneCharge, source: refOf(n), sourceTile: T(n.tile.x + 1, n.tile.y + 1), targetTile: p.tile,
          startCycle: 0, endCycle: ARCANE_SHOT.end, startHeight: 0, endHeight: 0, slope: ARCANE_SHOT.slope, progress: 0,
        });
        const at = c.now + ARCANE_HIT_DELAY;
        c.queueHit({ source: refOf(n), target: PLAYER, style: 'magic', ...halfToMax(scaledMax(GUARD_MAX.arcane, settings)), prayerTick: at, applyTick: at, accuracy: 'always', capped: true, label: 'Arcane Scarab' });
        leave(c, g);
      }
    },
    onHit(n, damage, _before, c) {
      const g = guardOf(n);
      if (!g || g.kind !== 'arcane' || n.hp <= 0 || g.leaving >= 0) return;
      g.hits++;
      if (g.hits >= ARCANE_HITS || damage >= ARCANE_HEAVY) leave(c, g);
    },
    onDeath(n, c) {
      const g = guardOf(n);
      if (!g) return;
      c.playSeq(refOf(n), g.kind === 'arcane' ? SEQ.flyDeath : SEQ.scarabDeath);
      g.gone = c.now + 4;
    },
  };

  function leave(c: EncounterContext, g: Guard): void {
    c.playSeq(refOf(g.npc), SEQ.flyLeave);
    g.leaving = c.now + ARCANE_MOVE;
  }

  const agileOf = (n: NpcState): Agile | undefined => s.agiles.find((a) => a.npc.index === n.index);
  const agileController: NpcController = {
    tick(n, c) {
      const a = agileOf(n);
      if (!a) return;
      if (a.gone >= 0) { if (c.now >= a.gone) c.despawnNpc(n); return; }
      if (n.dead) return;
      const p = c.world.player;
      if (p.dead) return;
      const d = cheb(n.tile, p.tile);
      if (c.now < a.nextAttack || d > SHOT_RANGE) {
        // Runs two tiles on about 3 ticks in 10, whatever the distance [data.ts AGILE_RUN_CHANCE]; random direction.
        if (R() >= AGILE_RUN_CHANCE) return;
        const dx = roll(3) - 1, dy = roll(3) - 1;
        let at = n.tile;
        for (let i = 0; i < 2 && (dx || dy); i++) {
          const q = T(at.x + dx, at.y + dy);
          if (!walkable(c, q)) break;
          at = q;
        }
        if (at !== n.tile) c.moveNpc(n, at, 'run');
        return;
      }
      c.face(n, PLAYER);
      c.playSeq(refOf(n), SEQ.flyAttack);
      shoot(c, n, AGILE_SHOT, GUARD_MAX.agile, 'Agile Scarab', false);
      a.nextAttack = c.now + GUARD_SPEED.agile;
    },
    onDeath(n, c) {
      const a = agileOf(n);
      c.playSeq(refOf(n), SEQ.flyDeath);
      if (a) a.gone = c.now + 2;
    },
  };

  // ---- practice ----

  function clearAdds(c: EncounterContext): void {
    for (const w of s.swarms) if (!w.npc.dead && w.gone < 0) c.despawnNpc(w.npc);
    for (const e of s.eggs) if (!e.npc.dead) c.despawnNpc(e.npc);
    for (const g of s.guards) if (!g.npc.dead && g.gone < 0) c.despawnNpc(g.npc);
    for (const a of s.agiles) if (!a.npc.dead && a.gone < 0) c.despawnNpc(a.npc);
    s.swarms.length = 0;
    s.eggs.length = 0;
    s.guards.length = 0;
    s.agiles.length = 0;
    s.blasts.length = 0;
    pendingFalls.length = 0;
    pendingEggs.length = 0;
    pendingGuards.length = 0;
  }

  return {
    settings,
    boss,
    state: s,
    controller(n) {
      if (n.index === boss.index) return bossController;
      switch (n.spawn.npcId) {
        case NPC.swarm: return swarmController;
        case NPC.eggExplode: case NPC.eggHatch: return eggController;
        case NPC.soldier: case NPC.spitter: case NPC.arcane: return guardController;
        case NPC.agile: return agileController;
        default: return undefined;
      }
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.phase === 'dead' ? 'won' : 'running'),
    onPlayerHit(damage, label, c) {
      if (label === 'Spitting Scarab' && damage > 0) c.poisonPlayer(SPIT_POISON);
    },
    practice(id, c) {
      if (s.phase === 'dead') return;
      if (id === 'dung' || id === 'eggs') {
        if (s.phase === 'stunned') return;
        if (id === 'dung') dungStrike(c); else massIncubation(c);
        s.next = { tick: c.now + SPECIAL_GAP[id].after, kind: 'fireball' };
        s.fireballsLeft = FIREBALLS_PER_SPECIAL;
        return;
      }
      const jump = { intermission1: 0, intermission2: 1, final: 2 }[id];
      if (jump === undefined) return;
      clearAdds(c);
      if (s.phase === 'stunned') {
        s.phase = 'shield';
        c.transformNpc(boss, { npcId: NPC.shielded, standSeq: SEQ.stand, walkSeq: SEQ.stand, attackable: true });
      }
      s.phase = 'shield';
      s.broken = jump;
      breakShield(c);
    },
  };
}
