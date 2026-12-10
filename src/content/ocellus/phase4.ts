// Ocellus Phase 4, the last quadrant (ocellus.md 4, 11): a fixed 60-tick cycle of deflects and void floors,
// two winds (half your hp, a soul fragment, six explosions on your tile), two quadrant attacks and Void Rifts.

import type { ActorKey, ActorRef, CombatStyle, EncounterContext, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import { walkable } from './room';
import {
  ARENA_SPOT, CORNER, CROSS_CENTRE, DAMAGE, DEFLECT_MESSAGE, MESSAGE, NPC, P4, P4_COMBAT, P4_START_FRACTION, QUADRANTS, RIFT_REACH, ROOM, SEQ, SHOUT, SOUND, SPOT, VOID_DAMAGE,
  chebyshev, fromFootprint, inQuadrant, p4PlayerStart, p4Spawn, ringTiles, riftSpawn, sameTile, t, withTeamDrain, type Quadrant,
} from './data';
import { PLAYER, typeless } from './hits';
import type { OcellusOptions } from './options';
import { p4RoomLocs } from './room';
import { Schedule } from './schedule';

export type VoidKind = 'under' | 'around';

/** The void floor on cycle offset o (ocellus.md 4.3): under him + 1 for o in [0, 21), the rest in [31, 50). */
export function voidKind(o: number): VoidKind | null {
  if (o >= P4.voidUnder[0]! && o < P4.voidUnder[1]!) return 'under';
  if (o >= P4.voidAround[0]! && o < P4.voidAround[1]!) return 'around';
  return null;
}

/** Whether a tile is on the void of that kind. */
export function onVoid(kind: VoidKind, q: Quadrant, boss: Tile, tile: Tile): boolean {
  const d = fromFootprint(boss, tile);
  return kind === 'under' ? d <= 1 : d >= 2 && inQuadrant(q, tile.x, tile.y);
}

export interface Orb {
  readonly tile: Tile;
  /** First idle tick: the first it can be picked up, by the tile the player ended the tick before on. */
  readonly idleFrom: number;
  /** Last idle tick: the last whose end-of-tick tile picks it up. */
  readonly until: number;
  amount: number;
}

/** The phase's state as tests and add-ons read it. */
export interface P4View {
  readonly boss: NpcState;
  readonly quadrant: Quadrant;
  /** First deflect; the cycle repeats every 60. */
  readonly x0: number;
  readonly orb: Orb | null;
  readonly windOn: boolean;
  /** His last quadrant attack's style; melee before the first (the P3-form default). */
  readonly style: CombatStyle;
  /** Live Void Rifts and the tick each spawned. */
  readonly rifts: readonly { readonly key: ActorKey; readonly spawn: number }[];
}

export interface Phase4 {
  readonly boss: NpcState;
  readonly view: () => P4View;
  onTickStart(c: EncounterContext): void;
  onPlayerAttack(target: NpcState, c: EncounterContext): void;
  controller(n: NpcState): NpcController | undefined;
  practice(id: string, c: EncounterContext): void;
  readonly over: () => boolean;
}

/** Ticks of the six explosions after a wind at f (ocellus.md 4.5). */
export function explosionTicks(f: number): number[] {
  return Array.from({ length: P4.explosions }, (_, j) => f + P4.explosionFirst + P4.explosionGap * j);
}

export function createPhase4(ctx: EncounterContext, opts: OcellusOptions): Phase4 {
  const rng = ctx.world.rng;
  const sched = new Schedule();
  const q: Quadrant = opts.quadrant === 'Random' ? QUADRANTS[rng.int(3)]! : opts.quadrant;
  // The room as P3 leaves it (ocellus.md 6.1); only the last quadrant is floor, also where no map is loaded.
  for (const loc of p4RoomLocs(q)) ctx.addLoc(loc);
  for (let x = ROOM.x0 - 2; x <= ROOM.x1 + 2; x++) for (let y = ROOM.y0 - 2; y <= ROOM.y1 + 2; y++) if (!inQuadrant(q, x, y)) ctx.setBlocked(t(x, y), true);
  ctx.placePlayer(p4PlayerStart(q));
  const boss = ctx.spawnNpc(withTeamDrain({ ...p4Spawn(CORNER[q]), hp: Math.round(P4_COMBAT.hitpoints * P4_START_FRACTION) }, opts.teamDrain));
  const ref: ActorRef = { kind: 'npc', index: boss.index };
  ctx.setTarget(boss, PLAYER);
  // Facing (ocellus.md 4.8): the room centre at once, then the player only from deflect in to deflect out; he
  // keeps that angle for the rest of the cycle.
  ctx.faceTile(boss, CROSS_CENTRE, true);
  ctx.message(SHOUT.end, 'npc', 'Ocellus');
  const x0 = ctx.now + P4.endToDeflect;

  let c = ctx;
  let won = false;
  const explosionTiles = new Map<number, Tile>();
  let orb: Orb | null = null;
  let style: CombatStyle = 'melee';
  const rifts = new Map<number, { spawn: number; killed: boolean }>();
  const riftControllers = new Map<number, NpcController>();

  const arena = ARENA_SPOT[q];
  const me = (): Tile => c.world.player.tile;
  // The quadrant's floor: the map has walkable pockets just outside the room (4109,5663; 4117,5655), never used live.
  const onFloor = (x: Tile): boolean =>
    inQuadrant(q, x.x, x.y) && x.x >= ROOM.x0 && x.x <= ROOM.x1 && x.y >= ROOM.y0 && x.y <= ROOM.y1 && walkable(c.world, x);

  // ---- wind, soul fragment and explosions (4.4, 4.5) ----

  /**
   * Wind 1's fragment lies off the under-void (2+ from his 3x3: 60 of 61 mapanims 4311), wind 2's on the safe ring
   * 1 from it (52 of 52 mapanims 4309), so neither lies on the void it overlaps. Both on the quadrant's floor
   * (113 of 113).
   */
  const orbTile = (second: boolean): Tile | null => {
    const p = me();
    if (second) {
      const ring = ringTiles(boss.tile, 1).filter((x) => fromFootprint(boss.tile, x) === 1 && onFloor(x));
      if (ring.length === 0) return null;
      const near = ring.filter((x) => chebyshev(x, p) >= P4.orbMin && chebyshev(x, p) <= P4.orbMax);
      const pool = near.length > 0 ? near : ring;
      return pool[rng.int(pool.length - 1)]!;
    }
    // A distance 3-8 at random among those with a floor tile, then a tile at it.
    const rings: Tile[][] = [];
    for (let d = P4.orbMin; d <= P4.orbMax; d++) {
      const ring: Tile[] = [];
      for (let x = p.x - d; x <= p.x + d; x++) for (let y = p.y - d; y <= p.y + d; y++) {
        const tile = t(x, y);
        if (chebyshev(tile, p) === d && fromFootprint(boss.tile, tile) >= 2 && onFloor(tile)) ring.push(tile);
      }
      if (ring.length > 0) rings.push(ring);
    }
    if (rings.length === 0) return null;
    const ring = rings[rng.int(rings.length - 1)]!;
    return ring[rng.int(ring.length - 1)]!;
  };

  const wind = (second: boolean): void => {
    const f = c.now;
    c.playSeq(ref, SEQ.windStart);
    c.message(MESSAGE.wind);
    c.spotAnim(PLAYER, SPOT.windPlayer, 0);
    c.spotAnim(ref, second ? SPOT.windAfterAttack : SPOT.windAfterDeflect, 0, second ? 0 : 30);
    const tile = orbTile(second);
    if (tile) {
      const idleFrom = f + (second ? P4.orbIdle6 : P4.orbIdle12);
      orb = { tile, idleFrom, until: idleFrom + P4.orbTicks - 1, amount: 0 };
      c.mapAnim(tile, second ? SPOT.orbSpawn6 : SPOT.orbSpawn12, 0, 30);
    }
    const mine = orb;
    sched.at(f + P4.windHit, () => {
      const p = c.world.player;
      if (p.dead) return;
      // floor(current hp / 2), not prayable (110 of 112 exact).
      const amount = Math.floor(p.skills.hitpoints.current / 2);
      if (mine) mine.amount = amount;
      c.queueHit(typeless(ref, { min: amount, max: amount }, c.now, 'Ocellus wind'));
    });
    sched.at(f + P4.telegraph, () => c.spotAnim(PLAYER, SPOT.voidTelegraph, 0));
    for (const e of explosionTicks(f)) {
      // On E: mapanim on the player's tile of E - 1; still on it at the end of E -> hit at E + 1 (153 of 153).
      sched.at(e, () => {
        const tile = me();
        explosionTiles.set(e, tile);
        c.mapAnim(tile, SPOT.voidExplosion, 0);
      });
      sched.at(e + 1, () => {
        const tile = explosionTiles.get(e);
        explosionTiles.delete(e);
        if (!tile || c.world.player.dead) return;
        if (sameTile(tile, me())) c.queueHit(typeless(ref, DAMAGE.p4Explosion, c.now, 'Ocellus explosion'));
        // A perfect dodge (one tile off it on E) ends the attack cooldown: any weapon attacks at E + 1 (4.5).
        else if (chebyshev(tile, me()) === 1) c.readyPlayerAttack();
      });
    }
  };

  /**
   * The soul fragment: idle graphic each tick it lies. Picked up at the start of tick T >= idleFrom by the tile the
   * player ended T - 1 on, so ending idleFrom - 1 on it and stepping off on idleFrom still takes it (ocellus.md 4.4).
   */
  const tickOrb = (): void => {
    if (!orb) return;
    const prev = c.now - 1;
    if (c.now >= orb.idleFrom && prev <= orb.until && sameTile(orb.tile, me()) && !c.world.player.dead) {
      c.healPlayer(orb.amount, true);
      c.spotAnim(PLAYER, SPOT.orbRegain, 0);
      c.mapAnim(orb.tile, SPOT.orbDespawn, 0);
      orb = null;
      return;
    }
    if (prev >= orb.until) {
      // Left alone: it goes and he heals the wind damage a tick later (o 29 / 54).
      c.mapAnim(orb.tile, SPOT.orbDespawn, 0);
      const amount = orb.amount;
      if (amount > 0) sched.at(c.now + P4.orbHealAfter, () => c.heal(boss, amount, true));
      orb = null;
      return;
    }
    if (c.now >= orb.idleFrom) c.mapAnim(orb.tile, SPOT.orbIdle, 0);
  };

  // ---- quadrant attack (4.6) ----

  const quadrantAttack = (): void => {
    const pick: CombatStyle = opts.p4Style === 'Melee' ? 'melee' : opts.p4Style === 'Magic' ? 'magic' : opts.p4Style === 'Ranged' ? 'ranged' : (['melee', 'magic', 'ranged'] as const)[rng.int(2)]!;
    style = pick;
    c.playSeq(ref, SEQ.quadrantAttack);
    c.spotAnim(ref, pick === 'melee' ? SPOT.hybridMelee : pick === 'magic' ? SPOT.hybridMagic : SPOT.hybridRanged, 0);
    const h = c.now + P4.hybridHit;
    // Prayer on the hit tick decides: prayed 5-11, unprayed 20-51 (95 of 97).
    const hit: HitSpec = {
      source: ref, target: PLAYER, style: pick, ...(pick === 'melee' ? { meleeType: 'slash' as const } : {}),
      minHit: DAMAGE.hybridUnprayed.min, maxHit: DAMAGE.hybridUnprayed.max, prayed: { minHit: DAMAGE.hybridPrayed.min, maxHit: DAMAGE.hybridPrayed.max },
      prayerTick: h, applyTick: h, accuracy: 'always', blockedByPrayer: true, capped: true, label: `Ocellus quadrant ${pick}`,
      // Soul split: an unprayed hit heals him its damage 2 ticks after it lands; a prayed one heals nothing.
      onRoll: (roll) => {
        const amount = roll.damage;
        if (!roll.prayed && amount > 0) sched.at(h + P4.soulSplitAfter, () => c.heal(boss, amount, true));
      },
    };
    c.queueHit(hit);
  };

  // ---- Void Rifts (4.7) ----

  const spawnRifts = (n: number): void => {
    for (let i = 0; i < n; i++) {
      let tile: Tile | null = null;
      for (let tries = 0; tries < 64 && !tile; tries++) {
        const cand = t(boss.tile.x + rng.int(14) - 7, boss.tile.y + rng.int(14) - 7);
        const d = chebyshev(cand, boss.tile);
        if (d < 3 || d > 7 || fromFootprint(boss.tile, cand) === 0 || !onFloor(cand)) continue;
        if (sameTile(cand, me()) || c.world.npcs.some((m) => !m.dead && sameTile(m.tile, cand))) continue;
        tile = cand;
      }
      if (!tile) continue;
      const rift = c.spawnNpc(riftSpawn(tile, c.assets.npc(NPC.rift)?.standSeq ?? -1));
      const rref: ActorRef = { kind: 'npc', index: rift.index };
      c.playSeq(rref, SEQ.riftSpawn);
      const st = { spawn: c.now, killed: false };
      rifts.set(rift.index, st);
      sched.at(c.now + P4.riftDetonate, () => {
        if (st.killed || !c.world.npc(rift.index)) return;
        c.playSeq(rref, SEQ.riftDetonate);
        // The blast hits a player within 2 tiles that tick, with 4306 and synth 7387 (2 of 2); farther, nothing (10 of 10).
        const n1 = c.world.npc(rift.index);
        if (n1 && !c.world.player.dead && chebyshev(n1.tile, me()) <= RIFT_REACH) {
          c.spotAnim(PLAYER, SPOT.riftBlast, 0, 30);
          c.sound(SOUND.riftDetonate);
          c.queueHit(typeless(rref, DAMAGE.rift, c.now, 'Void Rift'));
        }
        sched.at(c.now + P4.riftDespawnAfterDetonate, () => {
          const n2 = c.world.npc(rift.index);
          if (n2) c.despawnNpc(n2);
        });
      });
      riftControllers.set(rift.index, {
        tick: () => {},
        onDeath(n, cc) {
          st.killed = true;
          cc.playSeq({ kind: 'npc', index: n.index }, SEQ.riftDeath);
          sched.at(cc.now + P4.riftDespawnAfterDeath, () => {
            const n2 = c.world.npc(n.index);
            if (n2) c.despawnNpc(n2);
          });
        },
      });
    }
  };

  // ---- the cycle (4.2) ----

  const onTickStart = (cc: EncounterContext): void => {
    c = cc;
    sched.run(c.now);
    if (won || boss.dead) return;
    tickOrb();
    if (c.now < x0) return;
    const prev = c.now - 1;
    if (opts.p4Void && prev >= x0 && !c.world.player.dead) {
      const kind = voidKind((prev - x0) % P4.cycle);
      if (kind && onVoid(kind, q, boss.tile, me())) c.queueHit(typeless(ref, { min: VOID_DAMAGE, max: VOID_DAMAGE }, c.now, 'Void floor'));
    }
    const o = (c.now - x0) % P4.cycle;
    const k = Math.floor((c.now - x0) / P4.cycle);
    if (o === 0) {
      c.face(boss, PLAYER);
      c.playSeq(ref, SEQ.deflectIn);
      c.sound(SOUND.deflect);
      c.spotAnim(ref, arena, 0);
    }
    if (o > 0 && o < P4.deflectOut && o % P4.arenaLoopEvery === 1) c.spotAnim(ref, arena + 1, 0);
    if (o === P4.deflectLoop) c.playSeq(ref, SEQ.deflectLoop);
    if (o === P4.deflectOut) {
      c.face(boss, null);
      c.playSeq(ref, SEQ.deflectOut);
      c.spotAnim(ref, arena + 2, 0);
    }
    if (o === P4.meleeArena) c.spotAnim(ref, arena + 3, 0);
    // Loop at X+32, 35, ..., 47 (every recorded cycle), like the range loop's start + 1.
    if (o > P4.meleeArena && o < P4.windEnd && (o - P4.meleeArena) % P4.arenaLoopEvery === 1) c.spotAnim(ref, arena + 4, 0);
    if (o === P4.windEnd) {
      c.playSeq(ref, SEQ.windEnd);
      c.sound(SOUND.windEnd);
      c.spotAnim(ref, arena + 5, 0);
    }
    if (opts.p4Wind && P4.winds.includes(o)) wind(o === P4.winds[1]);
    if (opts.p4Attack && P4.attacks.includes(o)) quadrantAttack();
    // 2 rifts before the 2nd deflect, then 3, 4, 5, 5 ... (none before X0).
    if (opts.p4Rifts && o === P4.riftSpawn) spawnRifts(Math.min(k + 2, P4.maxRifts));
  };

  /** Deflect by the cycle offset of the attack tick: melee o 0-24, ranged o 31-52; magic is never deflected (UNVERIFIED). */
  const deflected = (o: number, style: CombatStyle): boolean => {
    const [m0, m1] = P4.deflectMelee as [number, number];
    const [r0, r1] = P4.deflectRanged as [number, number];
    return (style === 'melee' && o >= m0 && o <= m1) || (style === 'ranged' && o >= r0 && o <= r1);
  };
  /** Tick of the player's last attack: a hit is deflected by the offset it was launched on. */
  let attackTick = -1;

  const bossController: NpcController = {
    tick: () => {},
    modifyIncoming(_n, hit, cc) {
      if (!opts.p4Deflect || hit.source.kind !== 'player') return hit.damage;
      const launch = attackTick >= 0 ? attackTick : cc.now;
      if (launch < x0 || !deflected((launch - x0) % P4.cycle, hit.style)) return hit.damage;
      // Deflected: 0 on him, the damage on the player as a typeless splat, the message and synth 5196.
      if (hit.damage > 0 && !cc.world.player.dead) cc.queueHit(typeless(ref, { min: hit.damage, max: hit.damage }, cc.now, 'Ocellus deflect'));
      cc.message(DEFLECT_MESSAGE);
      cc.sound(SOUND.deflected);
      return 0;
    },
    onDeath(n, cc) {
      won = true;
      sched.clear();
      orb = null;
      explosionTiles.clear();
      const r: ActorRef = { kind: 'npc', index: n.index };
      const die = (): void => {
        cc.playSeq(r, SEQ.death);
        cc.spotAnim(r, SPOT.death, 0);
        cc.spotAnim(r, SPOT.deathSkirt, 0);
        cc.spotAnim(r, SPOT.deathCrack, 0);
      };
      // Floating (o 0-20): he lands on the kill tick and dies 3 later; grounded, at once.
      const o = cc.now >= x0 ? (cc.now - x0) % P4.cycle : -1;
      if (o >= P4.voidUnder[0]! && o < P4.deflectOut) {
        cc.playSeq(r, SEQ.deflectOut);
        sched.at(cc.now + P4.deathAfterLanding, die);
      } else die();
    },
  };

  return {
    boss,
    view: () => ({
      boss, quadrant: q, x0, orb, windOn: opts.p4Wind, style,
      rifts: [...rifts].flatMap(([i, st]) => {
        const n = c.world.npc(i);
        return n && !n.dead && !st.killed ? [{ key: n.key, spawn: st.spawn }] : [];
      }),
    }),
    onTickStart,
    onPlayerAttack(target, cc) {
      if (target.index === boss.index) attackTick = cc.now;
    },
    controller: (n) => (n.index === boss.index ? bossController : riftControllers.get(n.index)),
    practice(id, cc) {
      c = cc;
      if (id === 'spawnRift' && !won) spawnRifts(1);
    },
    over: () => won,
  };
}
