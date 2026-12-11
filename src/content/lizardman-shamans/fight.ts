// The Chambers of Xeric shaman room, solo (docs/bosses/lizardman-shamans.md).

import { Collision } from '../../shared';
import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile, World } from '../../shared';
import {
  ACID, ACID_DAMAGE, ATTACK_RANGE, ATTACK_SPEED, BLOCKER, BLOCKER_TILES, COMBAT, DESPAWN, EXPLOSION_DAMAGE, FIRST_ATTACK,
  JUMP, JUMP_DAMAGE, MAX_HIT, MODES, PARTY, POISON, SANFEW, SEQ, SHAMAN_COUNT, SHAMAN_TILES, SOUND, SOUND_RANGE,
  SPAWN_SEQ, SPIT, SPOT, START, SUMMON, WINDUP_SOUND_DELAY, acidEnd, blockerSpawn, landTicks, shamanSpawn, spitEnd,
  spawnSpawn, type Mode, type Party,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const MODE_OPTION = 'mode';
export const PARTY_OPTION = 'party';
export const POISON_OPTION = 'poison';

export interface ShamanOptions { readonly mode: Mode; readonly party: Party; readonly poison: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): ShamanOptions {
  const mode = MODES.find((m) => m === o[MODE_OPTION]) ?? 'Normal';
  const party = PARTY.find((p) => p === o[PARTY_OPTION]) ?? PARTY[0];
  return { mode, party, poison: o[POISON_OPTION] !== false };
}

export type AttackKind = 'melee' | 'spit' | 'acid' | 'jump' | 'summon';
export interface AttackLog { readonly tick: number; readonly npc: number; readonly kind: AttackKind; readonly land: number; readonly tile: Tile }

interface Shaman {
  readonly npc: NpcState;
  nextAttack: number;
  lastSummon: number;
  /** In the air: lands on `land` with its SW tile on `sw`. */
  jump: { readonly land: number; readonly sw: Tile } | null;
}

interface Spawn { readonly npc: NpcState; readonly added: number; readonly order: number }

export interface ShamanState {
  readonly shamans: NpcState[];
  readonly spawns: NpcState[];
  readonly attacks: AttackLog[];
  /** Tick each npc index died. */
  readonly deaths: Map<number, number>;
  /** Spawn explosions: tick and tile. */
  readonly explosions: { readonly tick: number; readonly tile: Tile }[];
  /** Exit blockers shown once the last shaman died. */
  readonly blockers: NpcState[];
  /** Tick the exit blockers exploded, or -1. */
  blockersGone: number;
  /** Poison counter (damage = ceil(counter / 5)); 0 = not poisoned. */
  poison: number;
  nextPoison: number;
  immuneUntil: number;
  /** Practice: the next attack of each shaman is this kind when it can be. */
  force: AttackKind | null;
}

export interface ShamanInstance extends EncounterInstance { readonly state: ShamanState }

const area = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });
const centre = (n: NpcState): Tile => ({ x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane });
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function under(n: NpcState, p: Tile): boolean {
  const s = n.spawn.size;
  return p.x >= n.tile.x && p.x < n.tile.x + s && p.y >= n.tile.y && p.y < n.tile.y + s;
}

export const walkable = (w: World, x: number, y: number, plane: number) => (w.collision.flags(x, y, plane) & Collision.BlockMovementFull) === 0;

/** The jump's landing SW tile: the 3x3 centred on the player, or null when any of it is blocked. */
export function jumpTile(w: World): Tile | null {
  const p = w.player.tile;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (!walkable(w, p.x + dx, p.y + dy, p.plane)) return null;
  return { x: p.x - 1, y: p.y - 1, plane: p.plane };
}

export function createFight(ctx: EncounterContext): ShamanInstance {
  const o = readOptions(ctx.options);
  const combat = COMBAT[o.mode];
  const max = MAX_HIT[o.mode];
  ctx.placePlayer(START);
  const s: ShamanState = {
    shamans: [], spawns: [], attacks: [], deaths: new Map(), explosions: [], blockers: [], blockersGone: -1, poison: 0,
    nextPoison: 0, immuneUntil: -1, force: null,
  };
  const shamans = new Map<number, Shaman>();
  const spawns = new Map<number, Spawn>();
  /** Scheduled events, run in onTickStart. */
  const events: { at: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, fn: (c: EncounterContext) => void) => events.push({ at: tick, fn });

  for (let i = 0; i < SHAMAN_COUNT[o.party]; i++) {
    const n = ctx.spawnNpc(shamanSpawn(i, SHAMAN_TILES[i]!, combat));
    ctx.setTarget(n, PLAYER);
    s.shamans.push(n);
    shamans.set(n.index, { npc: n, nextAttack: ctx.now + FIRST_ATTACK, lastSummon: -Infinity, jump: null });
  }

  function poison(c: EncounterContext) {
    if (!o.poison || s.poison > 0 || c.now <= s.immuneUntil) return;
    s.poison = POISON.counter;
    s.nextPoison = c.now + POISON.first;
    c.message('You have been poisoned!');
  }

  /** A typeless hit on the player now when `inside` still holds after this tick's moves. */
  function areaHit(c: EncounterContext, n: NpcState | null, label: string, min: number, maxHit: number, inside: () => boolean, splat?: 'poison', onHit?: () => void) {
    c.queueHitIf({
      source: n ? refOf(n) : NO_ACTOR, target: PLAYER, style: 'typeless', minHit: min, maxHit, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: false, label, ...(splat ? { splat } : {}),
      onRoll: (r) => { if (r.damage > 0) onHit?.(); },
    }, () => !inside());
  }

  /** Spit and melee poison on their attack tick by chance, prayed or not (data.ts POISON). */
  function attackPoison(c: EncounterContext) {
    if (c.world.rng.int(POISON.attackOneIn - 1) === 0) poison(c);
  }

  function spit(n: NpcState, c: EncounterContext) {
    const p = c.world.player.tile;
    const end = spitEnd(c.world.distance(area(n), playerArea(c.world)));
    const land = c.now + landTicks(end);
    c.projectile({
      spotAnimId: SPOT.spit, source: refOf(n), sourceTile: centre(n), target: PLAYER, startCycle: SPIT.start, endCycle: end,
      startHeight: SPIT.startHeight, endHeight: SPIT.endHeight, slope: SPIT.slope, progress: SPIT.progress,
    });
    // Prayer and roll on the attack tick [CM t1990].
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'ranged', maxHit: max.ranged, prayerTick: c.now, applyTick: land, accuracy: 'roll',
      blockedByPrayer: true, capped: true, label: 'Lizardman shaman ranged',
    });
    attackPoison(c);
    s.attacks.push({ tick: c.now, npc: n.index, kind: 'spit', land, tile: p });
  }

  function acid(n: NpcState, c: EncounterContext) {
    const target = c.world.player.tile;
    const end = acidEnd(c.world.distance(area(n), { ...target, size: 1 }));
    const land = c.now + landTicks(end);
    c.projectileToTile({
      spotAnimId: SPOT.acid, source: refOf(n), sourceTile: centre(n), targetTile: target, startCycle: ACID.start, endCycle: end,
      startHeight: ACID.startHeight, endHeight: ACID.endHeight, slope: ACID.slope, progress: ACID.progress,
    });
    at(land, (cc) => {
      cc.mapAnim(target, SPOT.splash, 0);
      cc.soundAt(target, SOUND.splash, SOUND_RANGE.other);
      const inside = () => !cc.world.player.dead && cheb(cc.world.player.tile, target) <= ACID.radius;
      areaHit(cc, n, 'Lizardman shaman acid', ACID_DAMAGE.min, ACID_DAMAGE.max, inside, 'poison', () => poison(cc));
    });
    s.attacks.push({ tick: c.now, npc: n.index, kind: 'acid', land, tile: target });
  }

  function melee(n: NpcState, c: EncounterContext) {
    c.playSeq(refOf(n), SEQ.melee);
    c.soundAt(centre(n), SOUND.melee, SOUND_RANGE.melee);
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: max.melee, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Lizardman shaman melee',
    });
    attackPoison(c);
    s.attacks.push({ tick: c.now, npc: n.index, kind: 'melee', land: c.now, tile: c.world.player.tile });
  }

  function jump(sh: Shaman, sw: Tile, c: EncounterContext) {
    const n = sh.npc;
    const land = c.now + JUMP.land;
    sh.jump = { land, sw };
    c.playSeq(refOf(n), SEQ.jump);
    c.face(n, null);
    c.soundAt(centre(n), SOUND.jump, SOUND_RANGE.other);
    // Out of sight once the leap's 2 ticks have played (UNVERIFIED), back on landing.
    c.fadeNpc(n, 0, 255, 50, 10);
    s.attacks.push({ tick: c.now, npc: n.index, kind: 'jump', land, tile: { x: sw.x + 1, y: sw.y + 1, plane: sw.plane } });
  }

  function landJump(sh: Shaman, c: EncounterContext) {
    const n = sh.npc;
    const sw = sh.jump!.sw;
    sh.jump = null;
    sh.nextAttack = c.now + JUMP.nextAttack;
    c.moveNpc(n, sw, 'teleport');
    c.fadeNpc(n, 255, 0, 0, 1);
    c.playSeq(refOf(n), SEQ.land);
    c.face(n, PLAYER);
    const mid = { x: sw.x + 1, y: sw.y + 1, plane: sw.plane };
    c.soundAt(mid, SOUND.land, SOUND_RANGE.other);
    areaHit(c, n, 'Lizardman shaman jump', JUMP_DAMAGE.min, JUMP_DAMAGE.max, () => !c.world.player.dead && cheb(c.world.player.tile, mid) <= 1);
  }

  function summon(sh: Shaman, c: EncounterContext) {
    const n = sh.npc;
    sh.lastSummon = c.now;
    c.playSeq(refOf(n), SEQ.summon);
    s.attacks.push({ tick: c.now, npc: n.index, kind: 'summon', land: c.now + SUMMON.appear, tile: c.world.player.tile });
    at(c.now + SUMMON.appear, (cc) => {
      const p = cc.world.player.tile;
      const free: Tile[] = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (walkable(cc.world, p.x + dx, p.y + dy, p.plane)) free.push({ x: p.x + dx, y: p.y + dy, plane: p.plane });
      for (let i = 0; i < SUMMON.count && free.length > 0; i++) {
        const tile = free.splice(cc.world.rng.int(free.length - 1), 1)[0]!;
        const m = cc.spawnNpc(spawnSpawn(tile));
        cc.playSeq(refOf(m), SPAWN_SEQ.rise);
        cc.setTarget(m, PLAYER);
        s.spawns.push(m);
        spawns.set(m.index, { npc: m, added: cc.now, order: i });
        if (i === 0) cc.soundAt(tile, SOUND.summon, SOUND_RANGE.other);
      }
    });
  }

  function attack(sh: Shaman, c: EncounterContext) {
    const n = sh.npc;
    const p = c.world.player;
    const sw = jumpTile(c.world);
    const kinds: AttackKind[] = ['spit', 'acid'];
    if (sw) kinds.push('jump');
    if (c.now - sh.lastSummon >= SUMMON.cooldown) kinds.push('summon');
    const forced = s.force && kinds.includes(s.force) ? s.force : null;
    const kind = forced ?? kinds[c.world.rng.int(kinds.length - 1)]!;
    if (forced) s.force = null;
    sh.nextAttack = c.now + ATTACK_SPEED;
    c.face(n, PLAYER);
    if (kind === 'jump') return jump(sh, sw!, c);
    if (kind === 'summon') return summon(sh, c);
    // The standard attack is melee when touching, diagonals included [W Lizardman_shaman].
    if (kind === 'spit' && c.world.distance(area(n), playerArea(c.world)) <= 1 && !under(n, p.tile)) return melee(n, c);
    c.playSeq(refOf(n), SEQ.spit);
    c.soundAt(centre(n), SOUND.spit, SOUND_RANGE.spit);
    if (kind === 'acid') acid(n, c);
    else spit(n, c);
  }

  /** With the player under it (after a landing) it steps off one tile, west / east / south / north first free (UNVERIFIED). */
  function stepOff(n: NpcState, c: EncounterContext) {
    const p = c.world.player.tile;
    const dirs: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const ok = dirs.filter(([dx, dy]) => c.world.collision.canStep(area(n), dx, dy));
    const free = ok.find(([dx, dy]) => {
      const x0 = n.tile.x + dx, y0 = n.tile.y + dy;
      return !(p.x >= x0 && p.x < x0 + n.spawn.size && p.y >= y0 && p.y < y0 + n.spawn.size);
    }) ?? ok[0];
    if (free) c.moveNpc(n, { x: n.tile.x + free[0], y: n.tile.y + free[1], plane: n.tile.plane }, 'walk');
  }

  function shamanController(sh: Shaman): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now >= (s.deaths.get(n.index) ?? Infinity) + DESPAWN) c.despawnNpc(n);
          return;
        }
        if (sh.jump) {
          if (c.now >= sh.jump.land) landJump(sh, c);
          return;
        }
        const p = c.world.player;
        if (p.dead) return;
        if (under(n, p.tile)) {
          stepOff(n, c);
          return;
        }
        const inRange = c.world.distance(area(n), playerArea(c.world)) <= ATTACK_RANGE && c.world.collision.hasLineOfSight(area(n), playerArea(c.world));
        if (!inRange) {
          c.stepToward(n, p.tile);
          return;
        }
        if (c.now < sh.nextAttack) return;
        attack(sh, c);
      },
      modifyIncoming(_n, hit) {
        return sh.jump ? 0 : hit.damage;
      },
      onHit(n, _damage, _before, c) {
        if (n.hp > 0 && !sh.jump && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), SEQ.defend);
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        c.playSeq(refOf(n), SEQ.death);
        // Live spawns run out their fuses; the exit blockers show and blow (data.ts BLOCKER).
        if (s.shamans.every((x) => x.dead)) at(c.now + BLOCKER.show, showBlockers);
      },
    };
  }

  function showBlockers(c: EncounterContext) {
    for (const tile of BLOCKER_TILES) {
      const b = c.spawnNpc(blockerSpawn(tile));
      c.playSeq(refOf(b), SPAWN_SEQ.windup);
      c.soundAt(tile, SOUND.windup, BLOCKER.primeRange);
      s.blockers.push(b);
    }
    at(c.now + BLOCKER.explode, (cc) => {
      for (const b of s.blockers) {
        cc.mapAnim(b.tile, SPOT.explode, 0);
        cc.soundAt(b.tile, SOUND.explode, BLOCKER.explodeRange);
        cc.despawnNpc(b);
      }
      s.blockersGone = cc.now;
    });
  }

  function removeSpawn(m: NpcState, c: EncounterContext) {
    spawns.delete(m.index);
    s.spawns.splice(s.spawns.indexOf(m), 1);
    c.despawnNpc(m);
  }

  function spawnController(sp: Spawn): NpcController {
    return {
      tick(m, c) {
        const age = c.now - sp.added;
        const windup = SUMMON.windup[sp.order]!;
        if (age === SUMMON.explode[sp.order]) {
          const tile = m.tile;
          removeSpawn(m, c);
          c.mapAnim(tile, SPOT.explode, 0);
          c.soundAt(tile, SOUND.explode, SOUND_RANGE.other);
          s.explosions.push({ tick: c.now, tile });
          areaHit(c, null, 'Spawn explosion', EXPLOSION_DAMAGE.min, EXPLOSION_DAMAGE.max, () => !c.world.player.dead && cheb(c.world.player.tile, tile) <= SUMMON.radius);
          return;
        }
        if (age === windup) {
          c.playSeq(refOf(m), SPAWN_SEQ.windup);
          c.soundAt(m.tile, SOUND.windup, SOUND_RANGE.windup, WINDUP_SOUND_DELAY);
          return;
        }
        if (age >= SUMMON.walkFrom && age < windup && !c.world.player.dead) c.stepToward(m, c.world.player.tile);
      },
    };
  }

  return {
    state: s,
    controller(n) {
      const sh = shamans.get(n.index);
      if (sh) return shamanController(sh);
      const sp = spawns.get(n.index);
      return sp ? spawnController(sp) : undefined;
    },
    onTickStart(c) {
      const due = events.filter((e) => e.at <= c.now);
      for (const e of due) events.splice(events.indexOf(e), 1);
      for (const e of due) e.fn(c);
      if (s.poison > 0 && c.now >= s.nextPoison && !c.world.player.dead) {
        const dmg = Math.ceil(s.poison / 5);
        s.poison--;
        s.nextPoison = c.now + POISON.interval;
        c.queueHit({
          source: NO_ACTOR, target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Poison', splat: 'poison',
        });
      }
    },
    onPacket(packet, c) {
      // A Sanfew serum cures and gives immunity; the engine still drinks it.
      if (packet.kind === 'inv' && packet.op === 0 && (SANFEW as readonly number[]).includes(packet.obj)) {
        s.poison = 0;
        s.immuneUntil = c.now + POISON.immunity;
      }
      return false;
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      // Won once the exit blockers blew and the last spawn went off.
      return s.blockersGone >= 0 && s.spawns.length === 0 ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(START);
      if (id === 'heal') for (const n of s.shamans) if (!n.dead) c.setNpcHp(n, n.maxHp);
      if (id === 'cure') { s.poison = 0; }
      if (id === 'spit' || id === 'acid' || id === 'jump' || id === 'summon') {
        s.force = id;
        for (const sh of shamans.values()) {
          sh.lastSummon = -Infinity;
          sh.nextAttack = Math.min(sh.nextAttack, c.now + 1);
        }
      }
    },
  };
}
