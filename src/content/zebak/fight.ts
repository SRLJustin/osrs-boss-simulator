// The running Zebak fight (docs/bosses/zebak.md): spits and bites, the Great Roar and Tidal Wave specials with their
// jugs, boulders and acid, the water, blood magic (barrage and clouds), the bleed and the enrage.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type HitSpec, type InputPacket, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ACID_CRESTS, ACID_HIT, AREA, ACID_SHAPE, BITE, BITE_IMPACT_DEPTH, BLEED, BLOOD, BLOOD_HANDS, CLOUD, CLOUD_SPAWN, ENRAGE_PERCENT, FIRST_ATTACK, FIRST_ROARS,
  FLOOR, GAP_START, JUG_OP, JUG_SLIDE, MELEE_DELAY, MELEE_PRAYER, PLAYER_START, QUIET_LEAK, ROAR, ROAR_SOUNDS, SECOND_ROARS, SEQ, SHELTER_REACH, SHORE_ROCK_COLUMNS,
  SOUND, SPLIT_OFFSET, SPOT, STYLE_SWITCH, SURGE_DELAYS, THRESHOLDS, THROW, THROW_MOUTH, WATER, WAVES, WAVE_COLUMNS, WAVE_HIT, WAVE_JUGS, WAVE_SINGLES, WAVE_SPREADS,
  NPC, acidLoc, autoMaxHit, bossSpawn, cheb, cloudSpawn, crestShore, jugSpawn, key, landingTicks, local, readSettings, rockSpawn, roarWindup,
  scaleDamage, spitTiming, tailSpawn, waveSpawn, water, type Layout, type Settings,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const tileOf = (x: number, y: number, like: Tile): Tile => ({ x, y, plane: like.plane });

type Kind = 'roar' | 'waves';
type Drop = { readonly kind: 'rock' | 'jug' | 'acid'; readonly tile: Tile; readonly spot: number; readonly spread: boolean };

interface Active {
  readonly kind: Kind;
  readonly start: number;
  readonly dir: 1 | -1;
  readonly second: boolean;
  /** 1 when a blood spell was cast with the special: the throw and its landings are a tick later. */
  readonly delay: number;
  drops: Drop[];
  landed: { rock: boolean; jug: boolean; acid: boolean };
  /** Spreading pools still on the way: arrival tick and tile. */
  spread: { readonly tick: number; readonly tile: Tile }[];
}

interface Front {
  readonly start: number;
  readonly dir: 1 | -1;
  readonly gap: number;
  readonly gapWidth: number;
  y: number;
  last: number;
  readonly npcs: NpcState[];
}

interface Jug {
  readonly npc: NpcState;
  step: { readonly dx: number; readonly dy: number } | null;
  remaining: number;
  /** Set once it is broken: the tick its water goes off. */
  shatter: number;
  cause: 'weapon' | 'collision' | 'roar';
}

interface Cloud {
  readonly npc: NpcState;
  readonly aggro: boolean;
  rest: number;
  contact: number;
  decayResumes: number;
  died: number;
}

export interface ZebakInstance extends EncounterInstance {
  readonly settings: Settings;
  readonly boss: NpcState;
  readonly tail: NpcState;
  /** Test and practice hooks. */
  readonly state: {
    active: Active | null;
    enraged: boolean;
    queue: Kind[];
    water: { readonly dir: 1 | -1; readonly entered: number } | null;
    readonly acid: ReadonlyMap<string, unknown>;
    readonly jugs: readonly Jug[];
    readonly rocks: readonly NpcState[];
    readonly clouds: readonly Cloud[];
    readonly fronts: readonly Front[];
    attackTick: number;
    bleedStart: number | null;
  };
}

export const MESSAGES = { water: "You can't attack while you are in the water.", reach: 'You cannot reach that.' } as const;

export function createFight(c0: EncounterContext): ZebakInstance {
  const settings = readSettings(c0.options);
  const { raid } = settings;
  const R = (): number => c0.world.rng.next();
  const roll = (n: number): number => Math.floor(R() * n);

  c0.placePlayer(PLAYER_START);
  const boss = c0.spawnNpc(bossSpawn(settings));
  const tail = c0.spawnNpc(tailSpawn(settings));
  c0.faceAngle(boss, 1536, true);
  c0.faceAngle(tail, 1536, true);
  const bossRef = refOf(boss);
  const tailRef = refOf(tail);
  const plane = PLAYER_START.plane;

  // Floor: the platform tiles that are free of collision now (before the boulders block any).
  const floor = new Set<string>();
  for (let x = FLOOR.x0; x <= FLOOR.x1; x++)
    for (let y = FLOOR.y0; y <= FLOOR.y1; y++) {
      const t = local(x, y);
      if ((c0.world.collision.flags(t.x, t.y, plane) & Collision.BlockMovementFull) === 0) floor.add(key(t));
    }
  const land = (t: { readonly x: number; readonly y: number }): boolean => floor.has(key(t));
  const rel = (x: number, y: number): Tile => ({ x: boss.tile.x - 14 + x, y: boss.tile.y - 28 + y, plane });

  const s = {
    active: null as Active | null,
    enraged: false,
    queue: [] as Kind[],
    next: (R() < 0.5 ? 'roar' : 'waves') as Kind,
    crossed: 0,
    count: { roar: 0, waves: 0 },
    attackTick: FIRST_ATTACK,
    magic: R() < 0.5,
    autoCount: 0,
    bloodEvery: BLOOD.every as number,
    bloodIndex: 0,
    pending: [] as { readonly tick: number; readonly spell: 'clouds' | 'barrage' }[],
    firstEnraged: false,
    bleedStart: null as number | null,
    water: null as { readonly dir: 1 | -1; readonly entered: number; climbAt?: number } | null,
    acid: new Map<string, { readonly tile: Tile; crests: number | null }>(),
    jugs: [] as Jug[],
    rocks: [] as NpcState[],
    clouds: [] as Cloud[],
    fronts: [] as Front[],
    jugOp: null as { readonly index: number; readonly op: number } | null,
    deathTick: -1,
    tailGone: -1,
  };

  // ---- small helpers ----

  const onBite = (t: Tile, depth: number): boolean =>
    t.x >= boss.tile.x + 9 && t.x < boss.tile.x + 9 + depth && t.y >= boss.tile.y && t.y < boss.tile.y + 9;

  /** A hit no prayer or roll changes (acid, waves, roar, bleed). */
  function hazard(c: EncounterContext, label: string, min: number, max: number, extra: Partial<HitSpec> = {}): void {
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: true, label, ...extra,
    });
  }

  const sayAnim = (c: EncounterContext, head: number, tailSeq: number | null, delay = 0): void => {
    c.playSeq(bossRef, head, delay);
    if (tailSeq !== null) c.playSeq(tailRef, tailSeq, delay);
  };

  const rocksCover = (t: { readonly x: number; readonly y: number }): boolean => s.rocks.some((r) => r.tile.x === t.x && r.tile.y === t.y);

  // ---- acid ----

  function depositAcid(c: EncounterContext, t: Tile): void {
    const k = key(t);
    if (s.acid.has(k)) return;
    s.acid.set(k, { tile: t, crests: null });
    c.addLoc({ id: acidLoc(t.x, t.y), tile: t, shape: ACID_SHAPE, rotation: (t.x + t.y) % 4 });
  }
  function clearAcid(c: EncounterContext, t: { readonly x: number; readonly y: number }): void {
    const k = key(t);
    const p = s.acid.get(k);
    if (!p) return;
    s.acid.delete(k);
    c.removeLoc(p.tile, ACID_SHAPE);
  }

  // ---- specials ----

  function layoutFor(kind: Kind, iteration: number): Layout {
    if (kind === 'roar') {
      const list = iteration === 0 ? FIRST_ROARS : SECOND_ROARS;
      return list[roll(list.length)]!;
    }
    return { rocks: [], jugs: WAVE_JUGS, spread: WAVE_SPREADS[roll(WAVE_SPREADS.length)]!, singles: WAVE_SINGLES };
  }

  function begin(c: EncounterContext, kind: Kind, afterBlood: boolean): void {
    const iteration = s.count[kind]++;
    const delay = afterBlood ? THROW.bloodDelay : 0;
    const layout = layoutFor(kind, iteration);
    const drops: Drop[] = [];
    const add = (list: readonly [number, number][], k: Drop['kind'], spot: number, spread = false): void => {
      for (const [x, y] of list) {
        const t = local(x, y);
        if (land(t)) drops.push({ kind: k, tile: t, spot, spread });
      }
    };
    add(layout.rocks, 'rock', SPOT.rock);
    add(layout.jugs, 'jug', SPOT.jug);
    add(layout.spread, 'acid', SPOT.spread, true);
    add(layout.singles, 'acid', SPOT.single);
    const landing = landingTicks(settings.path);
    s.active = { kind, start: c.now, dir: iteration % 2 ? -1 : 1, second: kind === 'roar' && iteration > 0, delay, drops, landed: { rock: false, jug: false, acid: false }, spread: [] };
    const mouth = rel(14 + THROW_MOUTH.x, 28 + THROW_MOUTH.y);
    // Only his head plays the throw; the tail stays idle.
    c.playSeq(bossRef, SEQ.spit, THROW.animationCycles + delay * 30);
    for (const d of drops) {
      const ticks = (d.kind === 'rock' ? landing.rock : d.kind === 'jug' ? landing.jug : landing.acid) + delay;
      c.projectileToTile({
        spotAnimId: d.spot, source: bossRef, sourceTile: mouth, targetTile: d.tile, startCycle: THROW.releaseCycles + delay * 30,
        endCycle: ticks * 30, startHeight: THROW.startHeight, endHeight: 0, slope: THROW.slope, progress: 0,
      });
    }
    // The throw sound comes with the throws, the tick after the animation [REC LVL2-1 t254 / t299].
    c.soundAt(mouth, SOUND.throwSound, AREA.throwSound, THROW.releaseCycles - 30 + delay * 30);
  }

  function landThrows(c: EncounterContext, a: Active): void {
    const age = c.now - a.start - a.delay;
    const landing = landingTicks(settings.path);
    if (!a.landed.acid && age >= landing.acid) {
      a.landed.acid = true;
      const spread = new Map<string, { from: Tile; to: Tile }>();
      const r = (settings.acidWidth - 1) / 2;
      for (const d of a.drops) {
        if (d.kind !== 'acid') continue;
        depositAcid(c, d.tile);
        if (!d.spread) continue;
        for (let dx = -r; dx <= r; dx++)
          for (let dy = -r; dy <= r; dy++) {
            const to = tileOf(d.tile.x + dx, d.tile.y + dy, d.tile);
            if ((dx || dy) && land(to) && R() < 0.6) spread.set(key(to), { from: d.tile, to });
          }
      }
      for (const { from, to } of spread.values()) {
        const ticks = cheb(from, to);
        c.projectileToTile({ spotAnimId: SPOT.single, source: NO_ACTOR, sourceTile: from, targetTile: to, startCycle: 0, endCycle: ticks * 30, startHeight: 0, endHeight: 0, slope: 20, progress: 0 });
        a.spread.push({ tick: c.now + ticks, tile: to });
      }
      const pool = a.drops.find((d) => d.kind === 'acid');
      if (pool) c.soundAt(pool.tile, SOUND.acidLanded, AREA.acid, 1);
    }
    a.spread = a.spread.filter((p) => {
      if (p.tick > c.now) return true;
      depositAcid(c, p.tile);
      return false;
    });
    if (!a.landed.rock && age >= landing.rock) {
      a.landed.rock = true;
      for (const d of a.drops) {
        if (d.kind !== 'rock') continue;
        const npc = c.spawnNpc(rockSpawn(d.tile));
        s.rocks.push(npc);
        c.setBlocked(d.tile, true);
        c.mapAnim(d.tile, SPOT.dust, 0);
      }
      c.soundAt(a.drops.find((d) => d.kind !== 'acid')?.tile ?? boss.tile, SOUND.landed, AREA.landed);
    }
    if (!a.landed.jug && age >= landing.jug) {
      a.landed.jug = true;
      for (const d of a.drops) {
        if (d.kind !== 'jug') continue;
        s.jugs.push({ npc: c.spawnNpc(jugSpawn(d.tile)), step: null, remaining: 0, shatter: -1, cause: 'weapon' });
        c.mapAnim(d.tile, SPOT.dust, 0);
      }
      c.soundAt(a.drops.find((d) => d.kind !== 'acid')?.tile ?? boss.tile, SOUND.landed, AREA.landed);
    }
  }

  function removeRocks(c: EncounterContext): void {
    for (const r of s.rocks) {
      c.setBlocked(r.tile, false);
      c.despawnNpc(r);
    }
    s.rocks = [];
  }

  /** The special is over (or he enraged): boulders, jugs and unlanded throws go; keepWaves lets risen crests run on. */
  function clearSpecial(c: EncounterContext, keepWaves = false): void {
    if (!keepWaves) {
      for (const f of s.fronts) for (const w of f.npcs) c.despawnNpc(w);
      s.fronts = [];
    }
    removeRocks(c);
    for (const j of s.jugs) c.despawnNpc(j.npc);
    s.jugs = [];
    s.active = null;
  }

  const canBegin = (c: EncounterContext): boolean => !s.enraged && (!s.active || (s.active.kind === 'waves' && c.now - s.active.start >= WAVES.next));

  // ---- jugs ----

  function breakJug(c: EncounterContext, j: Jug, cause: Jug['cause'], at?: Tile): void {
    if (j.shatter >= 0 || j.npc.dead) return;
    j.cause = cause;
    j.step = null;
    if (at) c.moveNpc(j.npc, at, 'teleport');
    c.damageNpc(j.npc, j.npc.hp, bossRef);
  }

  /** The tile a broken jug's water cleans and when. */
  const washes: { readonly tick: number; readonly tile: Tile }[] = [];

  // A broken jug: splash and a droplet to every tile of its square; the pools under it go the tick after, each with a
  // water graphic [REC LVL2-1 t318 / t334-335: 2193 x9 per jug at 10..20 cycles, 95 only on the pools cleaned].
  function splash(c: EncounterContext, j: Jug): void {
    const o = j.npc.tile;
    const r = (settings.jugWidth - 1) / 2;
    c.mapAnim(o, SPOT.jugSplash, 0);
    for (let dx = -r; dx <= r; dx++)
      for (let dy = -r; dy <= r; dy++) {
        const t = tileOf(o.x + dx, o.y + dy, o);
        washes.push({ tick: c.now + 1, tile: t });
        c.projectileToTile({ spotAnimId: SPOT.droplet, source: NO_ACTOR, sourceTile: o, targetTile: t, startCycle: 10, endCycle: 20, startHeight: 30, endHeight: 0, slope: 20, progress: 0 });
      }
    c.soundAt(o, SOUND.jugBreak, AREA.jugBreak);
    c.despawnNpc(j.npc);
  }

  function wash(c: EncounterContext): void {
    for (let i = washes.length - 1; i >= 0; i--) {
      const w = washes[i]!;
      if (w.tick > c.now) continue;
      washes.splice(i, 1);
      if (!s.acid.has(key(w.tile))) continue;
      clearAcid(c, w.tile);
      c.mapAnim(w.tile, SPOT.waterTile, 0);
    }
  }

  /** A jug off the platform splashes into the water [REC LVL2-1 t290: 68 and area sound 5869 on its tile]. */
  function sink(c: EncounterContext, j: Jug, at: Tile): void {
    c.mapAnim(at, SPOT.boulderSplash, 0);
    c.soundAt(at, SOUND.jugSplash, AREA.jugSplash);
    c.despawnNpc(j.npc);
    s.jugs = s.jugs.filter((x) => x !== j);
  }

  function stepJugs(c: EncounterContext): void {
    wash(c);
    for (const j of [...s.jugs]) {
      if (j.shatter >= 0) {
        if (c.now >= j.shatter) {
          splash(c, j);
          s.jugs = s.jugs.filter((x) => x !== j);
        }
        continue;
      }
      if (!j.step) continue;
      if (j.remaining <= 0) {
        j.step = null;
        continue;
      }
      const dest = tileOf(j.npc.tile.x + j.step.dx, j.npc.tile.y + j.step.dy, j.npc.tile);
      if (rocksCover(dest)) breakJug(c, j, 'collision', dest);
      else if (!land(dest)) sink(c, j, dest);
      else {
        c.moveNpc(j.npc, dest, 'walk');
        j.remaining--;
      }
    }
  }

  /** Push or pull a jug from the player's side: it slides away from or toward the player. */
  function slide(c: EncounterContext, j: Jug, op: number): void {
    const p = c.world.player.tile;
    if (cheb(p, j.npc.tile) > 1) {
      c.message(MESSAGES.reach);
      return;
    }
    const sign = op === JUG_OP.push ? 1 : -1;
    const dx = sign * Math.sign(j.npc.tile.x - p.x);
    const dy = sign * Math.sign(j.npc.tile.y - p.y);
    if (!dx && !dy) return;
    j.step = { dx, dy };
    j.remaining = JUG_SLIDE;
    // One push per click: a stun for this tick ends the interaction, so the next weapon swing is not another push.
    s.jugOp = null;
    c.holdPlayer(c.now, true);
  }

  const jugController: NpcController = {
    tick() {},
    modifyIncoming(n, _hit, c) {
      const j = s.jugs.find((x) => x.npc === n);
      if (!j) return 0;
      const op = s.jugOp?.index === n.index ? s.jugOp.op : JUG_OP.hit;
      // Push and Pull reach the jug through the attack path: the click lands as a hit that does nothing but move it.
      if (op === JUG_OP.push || op === JUG_OP.pull) {
        slide(c, j, op);
        return 0;
      }
      return n.hp;
    },
    onDeath(n, c) {
      const j = s.jugs.find((x) => x.npc === n);
      if (j && j.shatter < 0) j.shatter = c.now + 1;
    },
  };

  // ---- clouds (blood spell) ----

  function summonClouds(c: EncounterContext): void {
    const south = R() < 0.5;
    for (let i = 0; i < settings.cloudCount; i++) {
      const t = rel(CLOUD_SPAWN.x + roll(3), (south ? CLOUD_SPAWN.south : CLOUD_SPAWN.north) + roll(3));
      const npc = c.spawnNpc(cloudSpawn(t, settings.clouds));
      s.clouds.push({ npc, aggro: cheb(t, c.world.player.tile) <= CLOUD.aggroRange, rest: -1, contact: -1, decayResumes: -1, died: -1 });
    }
  }

  const covers = (n: NpcState, t: Tile): boolean => t.x >= n.tile.x && t.x < n.tile.x + n.spawn.size && t.y >= n.tile.y && t.y < n.tile.y + n.spawn.size;

  function stepClouds(c: EncounterContext): void {
    const p = c.world.player;
    for (const k of [...s.clouds]) {
      const n = k.npc;
      if (k.died >= 0) {
        if (c.now === k.died + CLOUD.deathSeq) c.playSeq(refOf(n), SEQ.cloudDeath);
        if (c.now >= k.died + CLOUD.deathSeq + CLOUD.deathTicks) {
          c.despawnNpc(n);
          s.clouds = s.clouds.filter((x) => x !== k);
        }
        continue;
      }
      const age = c.now - n.spawnTick;
      if (k.contact === c.now) {
        const dmg = scaleDamage(CLOUD.hitMin + roll(CLOUD.hitMax - CLOUD.hitMin + 1), raid);
        hazard(c, 'Blood cloud', dmg, dmg);
        const heal = Math.floor(dmg / 2);
        if (heal > 0) c.heal(n, heal, true);
        if (settings.spray && !boss.dead) c.heal(boss, BLOOD.cloudSpray, false);
        k.decayResumes = c.now + CLOUD.restTicks;
      }
      if (age >= CLOUD.decayFrom && !(c.now < k.decayResumes && k.contact !== c.now)) {
        c.damageNpc(n, Math.min(n.hp, CLOUD.decay), bossRef);
        if (n.hp <= 0) {
          k.died = c.now;
          continue;
        }
      }
      if (age < CLOUD.moveFrom || c.now <= k.rest) continue;
      const sx = Math.sign(p.tile.x < n.tile.x ? p.tile.x - n.tile.x : p.tile.x >= n.tile.x + n.spawn.size ? p.tile.x - (n.tile.x + n.spawn.size - 1) : 0);
      const sy = Math.sign(p.tile.y < n.tile.y ? p.tile.y - n.tile.y : p.tile.y >= n.tile.y + n.spawn.size ? p.tile.y - (n.tile.y + n.spawn.size - 1) : 0);
      const dx = k.aggro ? sx : roll(3) - 1;
      const dy = k.aggro ? sy : roll(3) - 1;
      const step = [[dx, dy], [dx, 0], [0, dy]]
        .map(([ax, ay]) => tileOf(n.tile.x + ax!, n.tile.y + ay!, n.tile))
        .find((t) => (t.x !== n.tile.x || t.y !== n.tile.y) && land(t) && !rocksCover(t));
      if (step) c.moveNpc(n, step, 'walk');
    }
    // After everything has moved: a cloud over the player's tile hits next tick, then rests.
    for (const k of s.clouds) {
      if (k.died >= 0 || !k.aggro || c.now <= k.rest || c.now - k.npc.spawnTick < CLOUD.moveFrom) continue;
      if (!covers(k.npc, p.tile)) continue;
      k.contact = c.now + 1;
      k.rest = c.now + CLOUD.restTicks;
    }
  }

  // ---- blood spells ----

  /** Every 6th auto (8th once enraged) he casts a spell: two barrages, then clouds. Returns whether one started. */
  function castBlood(c: EncounterContext): boolean {
    if (!settings.blood || s.active || ++s.autoCount < s.bloodEvery) return false;
    s.autoCount = 0;
    s.bloodEvery = s.enraged ? BLOOD.everyEnraged : BLOOD.every;
    s.pending.push({ tick: c.now + BLOOD.delay, spell: s.bloodIndex === 2 ? 'clouds' : 'barrage' });
    for (const [hx, hy] of BLOOD_HANDS) c.mapAnim(rel(14 + hx, 28 + hy), SPOT.bloodHand, 0);
    s.bloodIndex = (s.bloodIndex + 1) % 3;
    return true;
  }

  function resolveBlood(c: EncounterContext): void {
    const due = s.pending.filter((p) => p.tick <= c.now);
    if (!due.length) return;
    s.pending = s.pending.filter((p) => p.tick > c.now);
    for (const p of due) {
      if (boss.dead) continue;
      if (p.spell === 'clouds') {
        summonClouds(c);
        continue;
      }
      c.spotAnim(PLAYER, SPOT.bloodHand, 0);
      c.sound(SOUND.barrage);
      const quiet = settings.quiet ? { prayed: { minHit: 0, maxHit: Math.ceil(scaleDamage(BLOOD.hitMax, raid) * QUIET_LEAK) } } : {};
      c.queueHit({
        source: bossRef, target: PLAYER, style: 'magic', minHit: scaleDamage(BLOOD.hitMin, raid), maxHit: scaleDamage(BLOOD.hitMax, raid), prayerTick: c.now, applyTick: c.now + BLOOD.splatDelay,
        accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Blood Barrage', ...quiet,
      });
    }
  }

  // ---- waves ----

  const inWave = (f: Front, t: { readonly x: number; readonly y: number }): boolean => {
    const x = t.x - (boss.tile.x - 14);
    const y = t.y - (boss.tile.y - 28);
    const behind = (f.y - y) * f.dir;
    return behind >= 0 && behind <= 2 && x >= WAVE_COLUMNS.x0 && x <= WAVE_COLUMNS.x1 && !(x >= f.gap && x < f.gap + f.gapWidth);
  };

  function strike(c: EncounterContext, f: Front): void {
    const p = c.world.player;
    if (p.dead || s.water) return;
    // He is hit when his tile and the tile of his last step are both in the wave's three rows (his last step is where he stood before).
    if (!inWave(f, p.tile) || !inWave(f, p.prevTile)) return;
    hazard(c, 'Tidal Wave', scaleDamage(WAVE_HIT.min, raid), scaleDamage(WAVE_HIT.max, raid));
    c.sound(SOUND.waveHit);
    // Thrown three rows on, into the water past the platform's edge.
    let to = p.tile;
    let swimming = false;
    for (let rows = 1; rows <= WAVE_HIT.push && !swimming; rows++) {
      to = tileOf(p.tile.x, p.tile.y + f.dir * rows, p.tile);
      swimming = !land(to);
    }
    if (swimming) {
      const w = water(f.dir);
      to = rel(p.tile.x - (boss.tile.x - 14), w.lane);
      s.water = { dir: f.dir, entered: c.now };
    }
    c.placePlayer(to);
  }

  function washRow(c: EncounterContext, f: Front): void {
    for (let x = FLOOR.x0; x <= FLOOR.x1; x++) {
      if (x >= f.gap && x < f.gap + f.gapWidth) continue;
      const t = rel(x, f.y);
      const p = s.acid.get(key(t));
      if (!p) continue;
      p.crests ??= 1 + roll(ACID_CRESTS);
      if (--p.crests === 0) clearAcid(c, t);
    }
  }

  function advanceFronts(c: EncounterContext): void {
    for (const f of [...s.fronts]) {
      const offset = c.now - f.start;
      if (offset > WAVES.lifetime) {
        for (const w of f.npcs) c.despawnNpc(w);
        s.fronts = s.fronts.filter((x) => x !== f);
        continue;
      }
      // A crest strikes before it steps, so the tick after it rose is its first.
      if (f.last < c.now) strike(c, f);
      f.y = crestShore(f.dir) + f.dir * offset;
      if (f.last !== c.now) washRow(c, f);
      f.last = c.now;
      for (const w of f.npcs) c.moveNpc(w, tileOf(w.tile.x, rel(0, f.y).y, w.tile), 'walk');
      for (const j of [...s.jugs]) {
        const jx = j.npc.tile.x - (boss.tile.x - 14);
        const jy = j.npc.tile.y - (boss.tile.y - 28);
        if (jy !== f.y || (jx >= f.gap && jx < f.gap + f.gapWidth) || j.shatter >= 0) continue;
        const dest = tileOf(j.npc.tile.x, j.npc.tile.y + f.dir, j.npc.tile);
        if (land(dest)) {
          c.moveNpc(j.npc, dest, 'walk');
          clearAcid(c, dest);
        } else sink(c, j, dest);
      }
    }
  }

  function stepWater(c: EncounterContext): void {
    const w = s.water;
    if (!w) return;
    const p = c.world.player;
    if (p.dead) return;
    if ((c.now - w.entered) % WATER.biteEvery === 0 && c.now > w.entered) {
      c.queueHit({
        source: bossRef, target: PLAYER, style: 'melee', meleeType: 'crush', minHit: WATER.min, maxHit: WATER.max, prayerTick: c.now, applyTick: c.now,
        accuracy: 'always', blockedByPrayer: true, prayed: { minHit: 0, maxHit: Math.floor(WATER.max * WATER.biteTakes) }, capped: true, label: 'Crocodile bite',
      });
    }
    const info = water(w.dir);
    const lx = p.tile.x - (boss.tile.x - 14);
    // Standing on the Rock steps' column climbs back onto the platform a tick later.
    if (w.climbAt === undefined && info.columns.includes(lx) && p.tile.y === rel(0, info.lane).y) w.climbAt = c.now + 1;
    if (w.climbAt !== undefined && c.now >= w.climbAt) {
      const col = info.columns.find((x) => land(rel(x, info.edge)) && x === lx) ?? info.columns.find((x) => land(rel(x, info.edge))) ?? lx;
      c.placePlayer(rel(col, info.edge));
      s.water = null;
    }
  }

  // ---- the special's timeline ----

  function stepSpecial(c: EncounterContext): void {
    const a = s.active;
    if (!a) return;
    if (a.drops.length) landThrows(c, a);
    const age = c.now - a.start;
    if (a.kind === 'roar') {
      const t = age - roarWindup(settings.period, a.second);
      if (t === 0) {
        sayAnim(c, SEQ.roar, SEQ.tailRoar);
        for (const [id, delay] of ROAR_SOUNDS) c.sound(id, delay);
      }
      const sheltered = (tl: Tile): boolean => s.rocks.some((r) => r.tile.y === tl.y && tl.x > r.tile.x && tl.x <= r.tile.x + SHELTER_REACH);
      if ((ROAR.dust as readonly number[]).includes(t)) {
        const origin = rel(ROAR.dustOrigin.x, ROAR.dustOrigin.y);
        for (const k of floor) {
          const [x, y] = k.split(',').map(Number) as [number, number];
          const tl = tileOf(x, y, origin);
          if (sheltered(tl) || rocksCover(tl)) continue;
          c.mapAnim(tl, SPOT.dust, 0, 1 + Math.abs(x - origin.x) + Math.abs(y - origin.y));
        }
        // [REC LVL2-1 t332 / t334 / t336: 4089, then the pulse's own synth a cycle later].
        c.sound(SOUND.roarDust);
        c.sound(SOUND.roarPulse[(ROAR.dust as readonly number[]).indexOf(t)]!, 1);
      }
      if ((ROAR.damage as readonly number[]).includes(t)) {
        if (!sheltered(c.world.player.tile)) hazard(c, 'Great Roar', ROAR.hit, ROAR.hit);
        for (const j of [...s.jugs]) breakJug(c, j, 'roar');
        // The boulders take 50 a pulse, down to 0 on the last; they stand until they crumble [REC LVL2-1 t333..341].
        for (const r of s.rocks) {
          const dmg = Math.min(ROAR.rockDamage, r.hp);
          if (dmg > 0) c.damageNpc(r, dmg, bossRef);
        }
      }
      if (t === ROAR.crumble) for (const r of s.rocks) c.playSeq(refOf(r), SEQ.rockCrumble);
      if (t >= ROAR.over) {
        for (const r of s.rocks) c.mapAnim(r.tile, SPOT.rockHit, 0);
        clearSpecial(c);
      }
      return;
    }
    // Tidal Waves.
    const shore = crestShore(a.dir);
    if (age === WAVES.tail) sayAnim(c, SEQ.tail, SEQ.tailWave);
    if (age === WAVES.boulders) {
      // [REC LVL2-1 t260: 2195 at once and 68 at 200 cycles on every third shore column, dust 2174 off the two pillars, the surges.]
      for (const x of SHORE_ROCK_COLUMNS) {
        const t = rel(x, shore);
        c.mapAnim(t, SPOT.boulder, 0);
        c.mapAnim(t, SPOT.boulderSplash, 0, 200);
      }
      for (const y of [30, 34]) c.mapAnim(rel(4, y), SPOT.dustfall, 0);
      c.sound(SOUND.shoreA);
      c.sound(SOUND.shoreB);
      c.sound(SOUND.shoreC, 200);
      for (const d of SURGE_DELAYS) c.sound(SOUND.surge, d);
    }
    // The third crest sets his next attack, whatever his speed.
    if (age === WAVES.resetAt) s.attackTick = a.start + WAVES.resume;
    if (WAVES.crests.includes(age)) {
      const gap = GAP_START.first + roll(GAP_START.count);
      const f: Front = { start: c.now, dir: a.dir, gap, gapWidth: settings.gap, y: shore, last: c.now, npcs: [] };
      for (let x = WAVE_COLUMNS.x0; x <= WAVE_COLUMNS.x1; x++) {
        if (x >= gap && x < gap + settings.gap) continue;
        f.npcs.push(c.spawnNpc(waveSpawn(rel(x, shore), a.dir)));
      }
      s.fronts.push(f);
    }
    if (age >= WAVES.over) clearSpecial(c);
  }

  // ---- per tick ----

  function observe(c: EncounterContext): void {
    if (s.enraged || boss.dead) return;
    if (boss.hp * 100 < boss.maxHp * ENRAGE_PERCENT) {
      s.enraged = true;
      s.queue = [];
      // No more specials; crests already risen run on to the far shore.
      clearSpecial(c, true);
      s.firstEnraged = true;
      s.attackTick = Math.min(s.attackTick, c.now + settings.period);
      return;
    }
    while (s.crossed < THRESHOLDS.length && boss.hp * 100 <= boss.maxHp * THRESHOLDS[s.crossed]!) {
      s.queue.push(s.next);
      s.next = s.next === 'roar' ? 'waves' : 'roar';
      s.crossed++;
    }
  }

  function onTickStart(c: EncounterContext): void {
    if (s.tailGone >= 0 && c.now >= s.tailGone) {
      c.despawnNpc(tail);
      s.tailGone = -1;
    }
    if (boss.dead) return;
    const p = c.world.player;
    if (p.dead) return;
    observe(c);
    if (s.active) stepSpecial(c);
    stepJugs(c);
    stepClouds(c);
    resolveBlood(c);
    // Standing on a pool: a poison hit every tick.
    if (s.acid.has(key(p.tile))) hazard(c, 'Zebak acid', scaleDamage(ACID_HIT.min, raid), scaleDamage(ACID_HIT.max, raid), { splat: 'poison' });
    stepWater(c);
    advanceFronts(c);
    if (s.bleedStart !== null && c.now > s.bleedStart) {
      const moved = p.tile.x !== p.prevTile.x || p.tile.y !== p.prevTile.y;
      if (moved || c.now === s.bleedStart + 1) hazard(c, 'Zebak bleed', BLEED.min, BLEED.max);
      if (c.now >= s.bleedStart + BLEED.duration) s.bleedStart = null;
    }
  }

  // ---- the boss ----

  function spit(c: EncounterContext, magic: boolean): void {
    const t = spitTiming(settings.path, s.enraged);
    const pot = magic ? (t.enragedAnim ? SPOT.magicPotFast : SPOT.magicPot) : t.enragedAnim ? SPOT.rangedPotFast : SPOT.rangedPot;
    const mouth = rel(14 + Math.floor(t.mouth.x), 28 + Math.floor(t.mouth.y));
    const split = rel(14 + SPLIT_OFFSET.x, 28 + SPLIT_OFFSET.y);
    c.projectileToTile({ spotAnimId: pot, source: bossRef, sourceTile: mouth, targetTile: split, startCycle: t.release, endCycle: t.split, startHeight: t.mouth.height, endHeight: t.burstHeight, slope: t.slopes[0], progress: 0 });
    c.projectile({
      spotAnimId: magic ? SPOT.magicPiece : SPOT.rangedPiece, source: NO_ACTOR, sourceTile: split, target: PLAYER, startCycle: t.split, endCycle: t.arrival,
      startHeight: t.burstHeight, endHeight: t.endHeight, slope: t.slopes[1], progress: 0,
    });
    c.mapAnim(split, magic ? SPOT.magicBurst : SPOT.rangedBurst, t.burstGraphicHeight, t.split);
    c.sound(magic ? SOUND.magicSpit : SOUND.rangedSpit);
    c.sound(magic ? SOUND.magicSplit : SOUND.rangedSplit, t.split);
    c.sound(SOUND.impact, t.arrival);
    // The impact graphic is sent with the burst, timed to the piece's arrival, prayed or not [REC: 1103 / 131 at height 90].
    c.spotAnim(PLAYER, magic ? SPOT.magicImpact : SPOT.rangedImpact, 90, t.arrival);
    const max = autoMaxHit(false, raid, settings.path);
    c.queueHit({
      source: bossRef, target: PLAYER, style: magic ? 'magic' : 'ranged', maxHit: max, prayerTick: c.now + t.impact - 1, applyTick: c.now + t.impact,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: magic ? 'Zebak magic' : 'Zebak ranged',
      ...(settings.quiet ? { prayed: { minHit: 0, maxHit: Math.ceil(max * QUIET_LEAK) } } : {}),
    });
    sayAnim(c, t.enragedAnim ? SEQ.spitEnraged : SEQ.spit, t.enragedAnim ? SEQ.tailSpitEnraged : SEQ.tailSpit);
  }

  function bite(c: EncounterContext): void {
    const max = autoMaxHit(true, raid, settings.path);
    const pl = c.world.player;
    c.queueHitIf({
      source: bossRef, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: max, prayerTick: c.now + MELEE_DELAY, applyTick: c.now + MELEE_DELAY,
      accuracy: 'roll', blockedByPrayer: true, prayed: { minHit: 0, maxHit: Math.floor(max * MELEE_PRAYER.damage) }, capped: true, label: 'Zebak melee',
    }, () => !onBite(pl.tile, BITE_IMPACT_DEPTH) || (pl.prayers.has('protect_from_melee') && R() < MELEE_PRAYER.failChance));
    sayAnim(c, s.enraged ? SEQ.meleeEnraged : SEQ.melee, s.enraged ? SEQ.tailMeleeEnraged : SEQ.tailMelee);
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead || c.now < s.attackTick) return;
      const p = c.world.player;
      if (s.active) {
        const elapsed = c.now - s.active.start;
        // Waves: from tick 16 on (the third crest resets the next attack, in stepSpecial). Roar: through the windup,
        // not from the tick before the roar until 11 after it [REC: 21 roars, 13 Tidal Waves].
        const roar = roarWindup(settings.period, s.active.second);
        const held = s.active.kind === 'roar' ? elapsed >= roar + ROAR.holdFrom && elapsed < roar + ROAR.resume : elapsed < WAVES.firstAttack;
        if (held) return;
      }
      if (s.queue.length && canBegin(c)) {
        const kind = s.queue.shift()!;
        const afterBlood = castBlood(c);
        begin(c, kind, afterBlood);
        s.attackTick = c.now + (kind === 'roar' ? ROAR.firstAttack : WAVES.firstAttack);
        return;
      }
      if (p.dead) return;
      s.attackTick = c.now + (s.enraged && !s.firstEnraged ? settings.enragePeriod : settings.period);
      s.firstEnraged = false;
      castBlood(c);
      if (onBite(p.tile, 1)) {
        bite(c);
        return;
      }
      if (R() < STYLE_SWITCH) s.magic = !s.magic;
      spit(c, s.magic);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.death);
      c.playSeq(tailRef, SEQ.tailDeath);
      s.tailGone = c.now + 5;
      clearSpecial(c);
      for (const k of s.clouds) c.despawnNpc(k.npc);
      s.clouds = [];
      for (const p of [...s.acid.values()]) clearAcid(c, p.tile);
      s.pending = [];
      s.queue = [];
      s.water = null;
    },
  };

  const noop: NpcController = { tick() {} };

  return {
    settings, boss, tail,
    get state() {
      return {
        active: s.active, enraged: s.enraged, queue: s.queue, water: s.water, acid: s.acid, jugs: s.jugs, rocks: s.rocks, clouds: s.clouds,
        fronts: s.fronts, attackTick: s.attackTick, bleedStart: s.bleedStart,
      };
    },
    onTickStart,
    controller(n) {
      if (n === boss || n.index === boss.index) return bossController;
      if (n.spawn.npcId === NPC.jug) return jugController;
      return noop;
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 ? 'won' : 'running'),
    onPacket(packet: InputPacket, c) {
      if (s.water && (packet.kind === 'opnpc' || packet.kind === 'cast' || packet.kind === 'spec')) {
        c.message(MESSAGES.water);
        return true;
      }
      if (packet.kind === 'opnpc') s.jugOp = { index: packet.index, op: packet.op };
      return false;
    },
    onPlayerHit(damage, label, c) {
      if (label === 'Blood Barrage' && damage > 0 && !boss.dead) c.heal(boss, damage * (settings.spray ? BLOOD.healxSpray : BLOOD.healx), true);
      if (label === 'Zebak melee' && R() < BLEED.chance) s.bleedStart = c.now;
    },
    practice(id, c) {
      if (boss.dead) return;
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'roar' || id === 'waves') {
        if (!s.enraged && !s.active) s.queue.push(id);
      } else if (id === 'enrage') c.setNpcHp(boss, Math.floor((boss.maxHp * (ENRAGE_PERCENT - 1)) / 100));
    },
  } as ZebakInstance;
}
