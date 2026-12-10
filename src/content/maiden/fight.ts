// The running Maiden fight (docs/bosses/maiden.md): her tornado attack, blood throws, blood spots and spawns with
// their trails, the Nylocas Matomenos at 70 / 50 / 30% and her death. Teammates are virtual: tiles her attacks pick
// from, optional hits on her and their own Matomenos killed for them (UNVERIFIED behaviour, maiden.md 7).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  ATTACK_SPEED, BLOOD_CHANCE, BLOOD_COOLDOWN, BLOOD_EXTRAS, BLOOD_PROJ, CENTRE, DEATH, DEATH_ANGLE, EXTRA_RADIUS, FIRST_ATTACK, HARD_SPEEDUPS,
  LOC, LOC_SHAPE, MAIDEN_SIZE, MAIDEN_TILE, MATE_TILES, MAX_SPAWNS, MESSAGES, MODES, NPC, NYLO_DESPAWN, NYLO_HEAL_FACTOR, NYLO_HP, NYLO_SIZE,
  NYLO_TILES, PARTY_LABELS, PLAYER_START, SEQ, SOUND, SOUND_RANGE, SPAWN_CHANCE, SPAWN_CHANCE_HIT, SPAWN_DELAY, SPAWN_DESPAWN, SPAWN_KEEP_HEADING,
  SPOT, SPOT_LIFE, SPOT_MIN, START_HP, TEAM_HIT, TEAM_NYLO_KILL, THRESHOLDS, TORNADO, TRAIL_DAMAGE, TRAIL_LIFE, attackHitDelay, attackMax, tornadoEnd,
  bloodEnd, bloodSpawn, cheb, gapTo, inRoom, landDelay, maidenSpawn, nyloCount, nyloSpawn, spotDrain, spotMax, underMaiden, type Mode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Source of a virtual teammate's hit. */
const TEAMMATE: ActorRef = { kind: 'npc', index: -2 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (p: Tile): string => `${p.x},${p.y}`;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const DIRS: readonly (readonly [number, number])[] = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];

export interface MaidenOptions {
  readonly mode: Mode;
  /** Players 1..5. */
  readonly party: number;
  /** Teammates hit her. */
  readonly teamDamage: boolean;
  /** Teammates freeze and kill their own Matomenos (two each). */
  readonly teamNylos: boolean;
}

export function readOptions(o: EncounterOptions): MaidenOptions {
  const mode = MODES.find((m) => m === o.mode) ?? 'Normal';
  const pi = PARTY_LABELS.findIndex((l) => l === o.party);
  return { mode, party: pi >= 0 ? pi + 1 : 1, teamDamage: o.teamDamage !== false, teamNylos: o.teamNylos !== false };
}

export type Phase = 'fight' | 'dying' | 'gone';

/** A blood spot on the floor. */
export interface BloodSpot {
  readonly tile: Tile;
  /** First tick it hurts; it hurts through land + SPOT_LIFE. */
  readonly land: number;
  readonly throwId: number;
}

/** The fight's state (tests and add-ons read it). */
export interface MaidenState {
  phase: Phase;
  boss: NpcState | null;
  maxHp: number;
  /** Thresholds passed (0..3). */
  form: number;
  /** Matomenos that reached her. */
  reached: number;
  nextAttack: number;
  /** Attack slots left before a blood throw may come again. */
  cooldown: number;
  /** Practice: the next attack is a blood throw. */
  forceBlood: boolean;
  spots: BloodSpot[];
  /** Per throw: whether a player stood in it, and spawns it made. */
  throws: { hit: boolean; spawned: number }[];
  /** Trail tiles (key -> tile and the tick it goes; Infinity in Hard Mode). */
  trails: Map<string, { tile: Tile; until: number }>;
  /** Live Matomenos (index -> owner: 0 = you, else a teammate). */
  nylos: Map<number, { owner: number; spawn: number }>;
  /** Live blood spawns (index -> heading). */
  spawns: Map<number, number>;
  /** Teammates' tiles; order = party order (0 = you) for ties in her targeting. */
  mates: Tile[];
  order: number[];
  deathTick: number;
  log: { tick: number; what: string; tile?: Tile; target?: number }[];
}

export type MaidenInstance = EncounterInstance & { readonly state: MaidenState; readonly opts: MaidenOptions };

export function createFight(ctx: EncounterContext): MaidenInstance {
  const opts = readOptions(ctx.options);
  const mode = opts.mode;
  const ids = NPC[mode];
  const n = opts.party - 1;
  const s: MaidenState = {
    phase: 'fight', boss: null, maxHp: START_HP[n]!, form: 0, reached: 0, nextAttack: ctx.now + FIRST_ATTACK, cooldown: 0,
    forceBlood: false, spots: [], throws: [], trails: new Map(), nylos: new Map(), spawns: new Map(), mates: [], order: [],
    deathTick: -1, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const alive = (): boolean => s.phase === 'fight' && !!s.boss && !s.boss.dead;

  ctx.placePlayer(PLAYER_START);
  s.boss = ctx.spawnNpc(maidenSpawn(mode, s.maxHp));
  ctx.faceAngle(s.boss, 1536, true);
  s.mates = MATE_TILES.slice(0, n);
  // Party order (ties in her targeting): where you sit in it is random.
  const first = ctx.world.rng.int(n);
  s.order = Array.from({ length: opts.party }, (_, i) => (first + i) % opts.party);

  const tileOf = (member: number, c: EncounterContext): Tile => (member === 0 ? c.world.player.tile : s.mates[member - 1]!);
  const gap = (p: Tile): number => gapTo(MAIDEN_TILE, MAIDEN_SIZE, p);

  // ---- her attack (maiden.md 3) ----

  const speed = (): number => (mode === 'Hard' ? ATTACK_SPEED - Math.min(s.reached, HARD_SPEEDUPS) : ATTACK_SPEED);

  const attack = (c: EncounterContext): void => {
    s.nextAttack = c.now + speed();
    const blood = s.forceBlood || (s.cooldown === 0 && c.world.rng.next() < BLOOD_CHANCE);
    s.forceBlood = false;
    if (blood) {
      s.cooldown = BLOOD_COOLDOWN;
      throwBlood(c);
    } else {
      s.cooldown = Math.max(0, s.cooldown - 1);
      tornado(c);
    }
  };

  /** The closest player to her, ties by party order (W Strategies). */
  const target = (c: EncounterContext): number => {
    let best = s.order[0]!;
    for (const m of s.order) if (gap(tileOf(m, c)) < gap(tileOf(best, c))) best = m;
    return best;
  };

  const tornado = (c: EncounterContext): void => {
    const boss = s.boss!;
    const who = target(c);
    const tile = tileOf(who, c);
    const d = cheb(CENTRE, tile);
    const delay = attackHitDelay(d);
    const end = tornadoEnd(d);
    c.playSeq(refOf(boss), SEQ.attack);
    c.soundAt(CENTRE, SOUND.attack, SOUND_RANGE, end);
    const flight = { spotAnimId: SPOT.tornado, source: refOf(boss), sourceTile: CENTRE, startCycle: TORNADO.start, endCycle: end, startHeight: TORNADO.startHeight, endHeight: TORNADO.endHeight, slope: TORNADO.slope, progress: TORNADO.progress };
    s.log.push({ tick: c.now, what: 'attack', tile, target: who });
    if (who !== 0) {
      c.faceTile(boss, tile);
      c.projectileToTile({ ...flight, targetTile: tile });
      return;
    }
    c.face(boss, PLAYER);
    c.projectile({ ...flight, target: PLAYER });
    const max = attackMax(s.reached);
    const hit: HitSpec = {
      source: refOf(boss), target: PLAYER, style: 'magic', minHit: 0, maxHit: max, prayed: { minHit: 0, maxHit: Math.floor(max / 2) },
      // blockedByPrayer + prayed: Protect from Magic rolls the halved range instead of blocking.
      prayerTick: c.now + delay, applyTick: c.now + delay, accuracy: 'always', blockedByPrayer: true, capped: false,
      label: 'The Maiden of Sugadinti magic',
    };
    c.queueHit(hit);
  };

  // ---- blood (maiden.md 4) ----

  const freeTileNear = (c: EncounterContext, around: Tile, taken: Tile[]): Tile | null => {
    const all: Tile[] = [];
    for (let dy = -EXTRA_RADIUS; dy <= EXTRA_RADIUS; dy++) {
      for (let dx = -EXTRA_RADIUS; dx <= EXTRA_RADIUS; dx++) {
        const p = { x: around.x + dx, y: around.y + dy, plane: around.plane };
        if (inRoom(p) && !underMaiden(p) && !taken.some((q) => same(q, p))) all.push(p);
      }
    }
    return all.length ? all[c.world.rng.int(all.length - 1)]! : null;
  };

  const throwBlood = (c: EncounterContext): void => {
    const boss = s.boss!;
    const throwId = s.throws.length;
    s.throws.push({ hit: false, spawned: 0 });
    c.playSeq(refOf(boss), SEQ.blood);
    const members = s.order.map((m) => ({ m, tile: { ...tileOf(m, c) } }));
    // The two extras go round one random player and fly for that player's distance (maiden.md 4.1).
    const anchor = members[c.world.rng.int(members.length - 1)]!;
    const shots: { tile: Tile; start: number; end: number }[] = members.map((e) => ({ tile: e.tile, start: BLOOD_PROJ.start, end: bloodEnd(BLOOD_PROJ.start, cheb(CENTRE, e.tile)) }));
    const taken = members.map((e) => e.tile);
    for (let i = 0; i < BLOOD_EXTRAS; i++) {
      const p = freeTileNear(c, anchor.tile, taken);
      if (!p) break;
      taken.push(p);
      shots.push({ tile: p, start: BLOOD_PROJ.extraStart, end: bloodEnd(BLOOD_PROJ.extraStart, cheb(CENTRE, anchor.tile)) });
    }
    for (const { tile, start, end } of shots) {
      c.projectileToTile({ spotAnimId: SPOT.bloodProj, source: refOf(boss), sourceTile: CENTRE, targetTile: tile, startCycle: start, endCycle: end, startHeight: BLOOD_PROJ.startHeight, endHeight: BLOOD_PROJ.endHeight, slope: BLOOD_PROJ.slope, progress: BLOOD_PROJ.progress });
      c.mapAnim(tile, SPOT.bloodSpot, 0, end);
      c.soundAt(tile, SOUND.splat, SOUND_RANGE, end);
      const land = c.now + landDelay(end);
      s.spots.push({ tile, land, throwId });
      at(land + SPAWN_DELAY, (cc) => maybeSpawn(cc, tile, throwId));
    }
    s.log.push({ tick: c.now, what: 'blood', target: anchor.m });
  };

  const maybeSpawn = (c: EncounterContext, tile: Tile, throwId: number): void => {
    if (!alive() || s.spawns.size >= MAX_SPAWNS) return;
    const th = s.throws[throwId]!;
    // A throw nobody stood in makes at most one spawn (W Blood spawn).
    if (!th.hit && th.spawned >= 1) return;
    if (c.world.rng.next() >= (th.hit ? SPAWN_CHANCE_HIT : SPAWN_CHANCE)) return;
    th.spawned++;
    const npc = c.spawnNpc(bloodSpawn(mode, tile));
    s.spawns.set(npc.index, c.world.rng.int(DIRS.length - 1));
    s.log.push({ tick: c.now, what: 'spawn', tile });
  };

  const addTrail = (c: EncounterContext, tile: Tile): void => {
    c.addLoc({ id: LOC.trail, tile, shape: LOC_SHAPE, rotation: c.world.rng.int(3) });
    s.trails.set(key(tile), { tile, until: mode === 'Hard' ? Infinity : c.now + TRAIL_LIFE });
  };

  const floorHit = (c: EncounterContext, label: string, min: number, max: number, onDamage: (d: number) => void): void => {
    const hit: HitSpec = {
      source: refOf(s.boss!), target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: false, label,
      onRoll: (r) => {
        if (r.damage <= 0) return;
        onDamage(r.damage);
        if (s.boss && !s.boss.dead) c.heal(s.boss, r.damage, true);
      },
    };
    c.queueHit(hit);
  };

  /** Spots and trails under the tile you ended the last tick on (maiden.md 4.2, 4.4). */
  const floorTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    const spot = s.spots.find((sp) => same(sp.tile, p) && c.now >= sp.land && c.now <= sp.land + SPOT_LIFE);
    if (spot) {
      s.throws[spot.throwId]!.hit = true;
      floorHit(c, 'Blood spot', SPOT_MIN, spotMax(s.reached), (d) => c.drainPrayer(spotDrain(d)));
      s.log.push({ tick: c.now, what: 'spotHit', tile: p });
    }
    if (s.trails.has(key(p))) {
      floorHit(c, 'Blood trail', TRAIL_DAMAGE[0], TRAIL_DAMAGE[1], () => {});
      s.log.push({ tick: c.now, what: 'trailHit', tile: p });
    }
  };

  const spawnController: NpcController = {
    tick(npc, c) {
      // First step the tick after it appears [REC].
      if (npc.dead || !alive() || npc.spawnTick === c.now) return;
      let h = s.spawns.get(npc.index) ?? 0;
      if (c.world.rng.next() >= SPAWN_KEEP_HEADING) h = c.world.rng.int(DIRS.length - 1);
      for (let k = 0; k < DIRS.length; k++) {
        const [dx, dy] = DIRS[(h + k) % DIRS.length]!;
        const to = { x: npc.tile.x + dx, y: npc.tile.y + dy, plane: npc.tile.plane };
        if (!inRoom(to) || underMaiden(to)) continue;
        const from = npc.tile;
        if (c.stepToward(npc, to)) {
          s.spawns.set(npc.index, (h + k) % DIRS.length);
          addTrail(c, from);
        }
        return;
      }
    },
    modifyIncoming(_npc, hit) {
      // Hard Mode: the spawns take no damage (W).
      return mode === 'Hard' ? 0 : hit.damage;
    },
    onDeath(npc, c) {
      s.spawns.delete(npc.index);
      c.playSeq(refOf(npc), SEQ.spawnDeath);
      at(c.now + SPAWN_DESPAWN, (cc) => cc.despawnNpc(npc));
    },
  };

  // ---- Matomenos (maiden.md 5) ----

  const spawnNylos = (c: EncounterContext): void => {
    const count = nyloCount(mode, opts.party);
    const tiles = count >= NYLO_TILES.length ? [...NYLO_TILES] : pickDistinct(c, NYLO_TILES, count);
    // Teammates kill two each; the rest are yours (all of them solo or without teammate freezers).
    const mine = opts.teamNylos ? Math.max(Math.min(count, 2), count - 2 * n) : count;
    const ownerSlots = pickDistinct(c, tiles.map((_, i) => i), mine);
    tiles.forEach((tile, i) => {
      const npc = c.spawnNpc(nyloSpawn(mode, NYLO_HP[n]!, tile));
      const owner = ownerSlots.includes(i) ? 0 : 1;
      s.nylos.set(npc.index, { owner, spawn: c.now });
      c.face(npc, refOf(s.boss!));
      if (owner !== 0) {
        at(c.now + TEAM_NYLO_KILL, (cc) => {
          if (!npc.dead && s.nylos.has(npc.index)) cc.damageNpc(npc, npc.hp, TEAMMATE);
        });
      }
    });
    s.log.push({ tick: c.now, what: 'nylos', target: count });
  };

  const pickDistinct = <T,>(c: EncounterContext, xs: readonly T[], k: number): T[] => {
    const pool = [...xs];
    const out: T[] = [];
    while (out.length < k && pool.length) out.push(pool.splice(c.world.rng.int(pool.length - 1), 1)[0]!);
    return out;
  };

  /** Touching her: the two footprints share an edge or a corner. */
  const touching = (npc: NpcState): boolean => {
    const gx = Math.max(0, MAIDEN_TILE.x - (npc.tile.x + NYLO_SIZE - 1), npc.tile.x - (MAIDEN_TILE.x + MAIDEN_SIZE - 1));
    const gy = Math.max(0, MAIDEN_TILE.y - (npc.tile.y + NYLO_SIZE - 1), npc.tile.y - (MAIDEN_TILE.y + MAIDEN_SIZE - 1));
    return Math.max(gx, gy) <= 1;
  };

  const nyloController: NpcController = {
    tick(npc, c) {
      if (npc.dead || !alive() || !s.nylos.has(npc.index) || npc.spawnTick === c.now) return;
      if (touching(npc)) {
        s.nylos.delete(npc.index);
        s.reached++;
        c.heal(s.boss!, NYLO_HEAL_FACTOR * npc.hp, true);
        c.setNpcAttackable(npc, false);
        c.playSeq(refOf(npc), SEQ.nyloDeath);
        s.log.push({ tick: c.now, what: 'reach', tile: npc.tile });
        at(c.now + NYLO_DESPAWN, (cc) => cc.despawnNpc(npc));
        return;
      }
      c.stepToward(npc, MAIDEN_TILE);
    },
    onDeath(npc, c) {
      s.nylos.delete(npc.index);
      c.playSeq(refOf(npc), SEQ.nyloDeath);
      at(c.now + NYLO_DESPAWN, (cc) => cc.despawnNpc(npc));
    },
  };

  /** Pass every threshold her hp is at or below: change form and spawn the Matomenos. */
  const thresholds = (c: EncounterContext): void => {
    const boss = s.boss!;
    while (s.form < THRESHOLDS.length && boss.hp > 0 && boss.hp <= s.maxHp * THRESHOLDS[s.form]!.share) {
      c.transformNpc(boss, { npcId: ids[THRESHOLDS[s.form]!.form] });
      s.form++;
      s.log.push({ tick: c.now, what: `form ${s.form}` });
      spawnNylos(c);
    }
  };

  // ---- death (maiden.md 6) ----

  const die = (c: EncounterContext, npc: NpcState): void => {
    s.phase = 'dying';
    s.deathTick = c.now;
    c.transformNpc(npc, { npcId: ids.dyingA, boss: false });
    c.setNpcAttackable(npc, false);
    at(c.now + DEATH.seqA, (cc) => {
      cc.playSeq(refOf(npc), SEQ.deathA);
      cc.face(npc, null);
      for (const idx of [...s.nylos.keys(), ...s.spawns.keys()]) {
        const add = cc.world.npcs.find((x) => x.index === idx);
        if (!add || add.dead) continue;
        cc.playSeq(refOf(add), s.spawns.has(idx) ? SEQ.spawnDeath : SEQ.nyloDeath);
        cc.setNpcAttackable(add, false);
        at(cc.now + DEATH.addsGone - DEATH.addsDie, (c3) => c3.despawnNpc(add));
      }
      s.nylos.clear();
      s.spawns.clear();
    });
    at(c.now + DEATH.formB, (cc) => {
      cc.transformNpc(npc, { npcId: ids.dyingB });
      cc.playSeq(refOf(npc), SEQ.deathB);
      cc.faceAngle(npc, DEATH_ANGLE);
    });
    at(c.now + DEATH.gone, (cc) => {
      cc.despawnNpc(npc);
      s.boss = null;
      s.phase = 'gone';
      cc.addLoc({ id: LOC.remains, tile: MAIDEN_TILE, shape: LOC_SHAPE, rotation: 0 });
      cc.message(MESSAGES.complete(mode));
    });
    s.log.push({ tick: c.now, what: 'death' });
  };

  const bossController: NpcController = {
    tick() {},
    onHit(npc, _damage, _before, c) {
      if (s.phase === 'fight' && !npc.dead) thresholds(c);
    },
    onDeath(npc, c) {
      if (s.phase === 'fight') die(c, npc);
    },
  };

  /** Virtual teammates' attacks: one each every TEAM_HIT.every ticks, staggered (UNVERIFIED, maiden.md 7). */
  const teamTick = (c: EncounterContext): void => {
    if (!opts.teamDamage) return;
    for (let i = 1; i < opts.party; i++) {
      if (c.now % TEAM_HIT.every !== i % TEAM_HIT.every) continue;
      c.damageNpc(s.boss!, c.world.rng.int(TEAM_HIT.max), TEAMMATE);
      if (!alive()) return;
    }
  };

  /** Practice: her hp to a threshold, the earlier ones passed without their Matomenos. */
  const jumpTo = (c: EncounterContext, k: number): void => {
    if (!alive()) return;
    const boss = s.boss!;
    while (s.form < k) c.transformNpc(boss, { npcId: ids[THRESHOLDS[s.form++]!.form] });
    c.setNpcHp(boss, Math.min(boss.hp, Math.floor(s.maxHp * THRESHOLDS[k]!.share)));
    thresholds(c);
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((ev) => ev.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      for (const [k, tr] of s.trails) {
        if (tr.until <= c.now) {
          c.removeLoc(tr.tile, LOC_SHAPE);
          s.trails.delete(k);
        }
      }
      s.spots = s.spots.filter((sp) => sp.land + SPOT_LIFE >= c.now);
      if (!alive() || c.world.player.dead) return;
      if (c.now === s.nextAttack) attack(c);
      floorTick(c);
      teamTick(c);
    },
    controller(npc) {
      if (s.boss && npc.index === s.boss.index) return bossController;
      if (s.nylos.has(npc.index)) return nyloController;
      if (s.spawns.has(npc.index)) return spawnController;
      return undefined;
    },
    status: () => (s.phase === 'gone' ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'p70') jumpTo(c, 0);
      if (id === 'p50') jumpTo(c, 1);
      if (id === 'p30') jumpTo(c, 2);
      if (id === 'blood') s.forceBlood = true;
    },
  };
}
