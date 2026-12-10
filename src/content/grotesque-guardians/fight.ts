// The Grotesque Guardians: Dusk and Dawn on the Slayer Tower roof, four phases (docs/bosses/grotesque-guardians.md).
// Quick-start: both stand on their fight tiles at tick 0, the player beside the bell.

import type {
  ActorRef, Area, EncounterContext, EncounterInstance, HitSpec, IncomingHit, NpcController, NpcSpawn, NpcState, Tile,
} from '../../shared';
import {
  ATTACK_SPEED, DAWN_DIES, DAWN_SEQ, DUSK_DIES, DUSK_P3_TILE, DUSK_P4_COMBAT, DUSK_ORB_FIRST, DUSK_SEQ, DUSK_WALL,
  FLY_AWAY, FORCEFIELD, LIGHTNING, MAX_HIT, NPC, ORB, P1, P2, P3, P4, PHASE_HP, PLAYER_GFX_HEIGHT, PLAYER_SEQ, PLAYER_START,
  PRAYED_FRACTION, PRISON, PRISON_BOX, RETURN, ROCK, ROCK_SHADOW, ROOM, SIZE, SOUND, SPAWN, SPHERE_LOCS, SPOT, STONE,
  dawnSpawn, duskSpawn, orbFlight, rockLand, sphereEnd, stoneLand, stoneShadow,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const NO_SOURCE: ActorRef = { kind: 'npc', index: -1 };

export type Phase = 1 | 2 | 3 | 4;

interface Strike { readonly tile: Tile; readonly delay: number }
interface Sphere { readonly loc: number; readonly tile: Tile; readonly born: number; stage: number }

/** What the fight exposes (add-on helpers, tests). */
export interface GuardiansState {
  phase: Phase;
  dusk: NpcState | null;
  dawn: NpcState | null;
  /** Dusk's and Dawn's next attack ticks. */
  duskNext: number;
  dawnNext: number;
  /** Lightning strikes of the last cast and its tick. */
  strikes: Strike[];
  castTick: number;
  spheres: Sphere[];
  prisons: number;
  /** The live prison's centre and gap, null when none. */
  prison: { readonly centre: Tile; readonly exit: Tile; readonly pull: number } | null;
  /** Each attack made: tick and seq. */
  readonly attacks: { readonly tick: number; readonly who: 'dusk' | 'dawn'; readonly seq: number }[];
  won: boolean;
}

export interface GuardiansInstance extends EncounterInstance { readonly state: GuardiansState }

const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const area = (n: NpcState): Area => ({ ...n.tile, size: n.spawn.size });
const inRoom = (p: Tile): boolean => p.x >= ROOM.x0 && p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;
const under = (n: NpcState, p: Tile): boolean =>
  p.x >= n.tile.x && p.x < n.tile.x + n.spawn.size && p.y >= n.tile.y && p.y < n.tile.y + n.spawn.size;
/** Gap from a footprint to a tile (0 = under or touching an edge tile's side). */
function gap(n: NpcState, p: Tile): number {
  const s = n.spawn.size;
  const dx = Math.max(0, n.tile.x - p.x, p.x - (n.tile.x + s - 1));
  const dy = Math.max(0, n.tile.y - p.y, p.y - (n.tile.y + s - 1));
  return Math.max(dx, dy);
}

export function createFight(ctx: EncounterContext): GuardiansInstance {
  ctx.placePlayer(PLAYER_START);
  const s: GuardiansState = {
    phase: 1, dusk: null, dawn: null, duskNext: 0, dawnNext: 0, strikes: [], castTick: -100, spheres: [], prisons: 0,
    prison: null, attacks: [], won: false,
  };
  /** Scheduled events; a new phase jump drops the old ones (gen). */
  let queue: { tick: number; gen: number; fn: (c: EncounterContext) => void }[] = [];
  let gen = 0;
  const at = (tick: number, fn: (c: EncounterContext) => void) => queue.push({ tick, gen, fn });
  /** Fight-state flags. */
  let duskLocked = false;
  let dawnLocked = false;
  let duskMoveFrom = 0;
  let p2Attacks = 0;
  let nextRocks = -1;
  let dawnHpKept = PHASE_HP;
  let p4Style: 'melee' | 'ranged' | null = null;
  let attacksSincePrison = 0;
  let duskGone = false;
  const blocked: Tile[] = [];

  const rng = (c: EncounterContext) => c.world.rng;
  const roll = (c: EncounterContext, min: number, max: number) => min + rng(c).int(max - min);

  function randomRoofTiles(c: EncounterContext, n: number, box: { x0: number; x1: number; y0: number; y1: number } = ROOM): Tile[] {
    const out: Tile[] = [];
    for (let guard = 0; out.length < n && guard < 500; guard++) {
      const tile = { x: box.x0 + rng(c).int(box.x1 - box.x0), y: box.y0 + rng(c).int(box.y1 - box.y0), plane: 0 };
      if (!out.some((o) => o.x === tile.x && o.y === tile.y)) out.push(tile);
    }
    return out;
  }

  /** An area hit on the player (rocks, lightning, stone, blind, prison, trample): no roll, no prayer. */
  function areaHit(c: EncounterContext, source: NpcState | null, min: number, max: number, label: string, onRoll?: HitSpec['onRoll']) {
    if (!source) return;
    c.queueHit({
      source: refOf(source), target: PLAYER, style: 'typeless', minHit: min, maxHit: max,
      prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label, ...(onRoll ? { onRoll } : {}),
    });
  }

  // ---------------------------------------------------------------- spawns and forms

  function spawnDusk(c: EncounterContext, sp: NpcSpawn = duskSpawn()): NpcState {
    const n = c.spawnNpc(sp);
    c.setTarget(n, PLAYER);
    c.face(n, PLAYER);
    s.dusk = n;
    return n;
  }

  function spawnDawn(c: EncounterContext, sp: NpcSpawn = dawnSpawn()): NpcState {
    const n = c.spawnNpc(sp);
    c.setTarget(n, PLAYER);
    c.face(n, PLAYER);
    s.dawn = n;
    return n;
  }

  const duskP2Form = { npcId: NPC.duskP2, standSeq: DUSK_SEQ.p2Stand, walkSeq: DUSK_SEQ.p2Walk, size: SIZE.small } as const;
  const duskP3Form = { npcId: NPC.duskP3, standSeq: DUSK_SEQ.stand, walkSeq: DUSK_SEQ.walk, size: SIZE.small } as const;

  function startP1(c: EncounterContext) {
    s.phase = 1;
    spawnDusk(c);
    spawnDawn(c);
    s.duskNext = c.now;
    s.dawnNext = c.now + P1.dawnFirst;
    duskMoveFrom = c.now + P1.duskFirstStep;
  }

  /** P1 -> P2: Dawn takes 7853, walks to her return tile, flies up; Dusk takes 7882 on +5. */
  function flyAway(c: EncounterContext) {
    const d = s.dawn;
    if (!d) return;
    dawnLocked = true;
    c.transformNpc(d, { npcId: NPC.dawnFly });
    c.setNpcAttackable(d, false);
    c.setTarget(d, null);
    c.face(d, null);
    // Two tiles west, one a tick [R1863: 7853 at x 1700, removed from x 1699].
    c.moveNpc(d, { x: SPAWN.dawnBack.x + 1, y: SPAWN.dawnBack.y, plane: 0 }, 'walk');
    at(c.now + 1, (c2) => c2.moveNpc(d, SPAWN.dawnBack, 'walk'));
    at(c.now + FLY_AWAY.face, (c2) => c2.faceTile(d, { x: 1696, y: 4575, plane: 0 }));
    at(c.now + FLY_AWAY.anim, (c2) => c2.playSeq(refOf(d), DAWN_SEQ.flyUp));
    at(c.now + FLY_AWAY.gone, (c2) => {
      dawnHpKept = d.hp;
      c2.despawnNpc(d);
      s.dawn = null;
      const dk = s.dusk;
      if (!dk) return;
      c2.transformNpc(dk, duskP2Form);
      c2.setNpcAttackable(dk, true);
      s.phase = 2;
      p2Attacks = 0;
      s.duskNext = c2.now + P2.firstAttack;
      duskMoveFrom = c2.now;
      nextRocks = c2.now + P2.firstRocks;
    });
  }

  /** P2 -> P3: Dusk glides to the west wall, Dawn returns; lightning on +4, the P3 forms on +15, spheres 5 later. */
  function dawnReturns(c: EncounterContext) {
    const dk = s.dusk;
    if (!dk) return;
    duskLocked = true;
    nextRocks = -1;
    c.setTarget(dk, null);
    c.face(dk, null);
    c.transformNpc(dk, { npcId: NPC.duskFly, size: SIZE.big, standSeq: DUSK_SEQ.flyStand, walkSeq: DUSK_SEQ.flyStand });
    c.setNpcAttackable(dk, false);
    c.forceMoveNpc(dk, DUSK_WALL, 0, RETURN.glideCycles);
    c.playSeq(refOf(dk), DUSK_SEQ.glide);
    const d = spawnDawn(c, { ...dawnSpawn(SPAWN.dawnBack), npcId: NPC.dawnFly, attackable: false, hp: dawnHpKept });
    dawnLocked = true;
    c.setTarget(d, null);
    c.faceTile(d, { x: 1696, y: 4575, plane: 0 });
    c.playSeq(refOf(d), DAWN_SEQ.flyDown);
    at(c.now + RETURN.lightning, (c2) => {
      c2.faceTile(dk, { x: 1711, y: 4575, plane: 0 });
      c2.playSeq(refOf(dk), DUSK_SEQ.lightning);
      c2.playSeq(refOf(d), DAWN_SEQ.lightning);
      castLightning(c2);
    });
    at(c.now + RETURN.lightningEnd, (c2) => c2.playSeq(refOf(dk), DUSK_SEQ.lightningEnd));
    at(c.now + RETURN.forms, (c2) => {
      c2.transformNpc(d, { npcId: NPC.dawnP3 });
      c2.setNpcAttackable(d, true);
      c2.setTarget(d, PLAYER);
      c2.face(d, PLAYER);
      dawnLocked = false;
      c2.transformNpc(dk, duskP3Form);
      c2.moveNpc(dk, DUSK_P3_TILE, 'teleport');
      c2.setNpcAttackable(dk, true);
      c2.setTarget(dk, PLAYER);
      c2.face(dk, PLAYER);
      duskLocked = false;
      s.phase = 3;
      s.duskNext = c2.now + P3.duskFirst;
      duskMoveFrom = c2.now;
      s.dawnNext = c2.now + P3.dawnFirst;
      at(c2.now + P3.spheres, (c3) => { if (s.phase === 3 && s.dawn === d) launchSpheres(c3, d); });
    });
  }

  /** P3 -> P4 from Dawn's 7776: flames, Dusk mourns, steps into his 6x6, prisons the player; 7888 on +21. */
  function dawnDies(c: EncounterContext) {
    const d = s.dawn;
    const dk = s.dusk;
    if (!d || !dk) return;
    dawnLocked = true;
    duskLocked = true;
    c.setNpcAttackable(d, false);
    c.setTarget(d, null);
    c.face(d, null);
    c.playSeq(refOf(d), DAWN_SEQ.death);
    clearSpheres(c);
    c.transformNpc(dk, { npcId: NPC.duskDawnDies });
    c.setNpcAttackable(dk, false);
    c.setTarget(dk, null);
    c.faceTile(dk, { x: d.tile.x + 2, y: d.tile.y + 2, plane: 0 });
    at(c.now + DAWN_DIES.smash, (c2) => {
      c2.transformNpc(d, { npcId: NPC.dawnDeath });
      c2.playSeq(refOf(d), DAWN_SEQ.crumble);
      c2.playSeq(refOf(dk), DUSK_SEQ.mourn);
      c2.soundAt(d.tile, SOUND.crumble, 15);
      for (const t of corners(d.tile)) c2.mapAnim(t, SPOT.dawnFlame, 0);
      for (const t of corners(dk.tile)) c2.mapAnim(t, SPOT.duskFlame, 0);
    });
    at(c.now + DAWN_DIES.jump, (c2) => {
      c2.despawnNpc(d);
      s.dawn = null;
      c2.moveNpc(dk, { x: dk.tile.x - 1, y: dk.tile.y - 1, plane: 0 }, 'teleport');
      c2.transformNpc(dk, { npcId: NPC.duskP4Spawn, size: SIZE.big, standSeq: DUSK_SEQ.p4Stand, walkSeq: DUSK_SEQ.p4Walk, combat: DUSK_P4_COMBAT, combatLevel: 328 });
      c2.playSeq(refOf(dk), DUSK_SEQ.prisonSpawn);
      s.phase = 4;
    });
    at(c.now + DAWN_DIES.firstPull, (c2) => prisonPull(c2));
    at(c.now + DAWN_DIES.enraged, (c2) => {
      if (duskGone || !s.dusk) return;
      c2.transformNpc(dk, { npcId: NPC.duskP4 });
      c2.setNpcAttackable(dk, true);
      c2.setTarget(dk, PLAYER);
      c2.face(dk, PLAYER);
      duskLocked = false;
      s.duskNext = c2.now + DAWN_DIES.firstAttack;
      p4Style = null;
    });
  }

  function duskDies(c: EncounterContext) {
    const dk = s.dusk;
    if (!dk) return;
    duskLocked = true;
    duskGone = true;
    c.setNpcAttackable(dk, false);
    c.setTarget(dk, null);
    c.face(dk, null);
    c.playSeq(refOf(dk), DUSK_SEQ.death);
    unblockPrison(c);
    at(c.now + DUSK_DIES.crumble, (c2) => {
      c2.transformNpc(dk, { npcId: NPC.duskDeath });
      c2.playSeq(refOf(dk), DUSK_SEQ.crumble);
      c2.soundAt({ x: dk.tile.x + 3, y: dk.tile.y + 3, plane: 0 }, SOUND.crumble, 15);
    });
    at(c.now + DUSK_DIES.crumble + DUSK_DIES.gone, (c2) => {
      c2.despawnNpc(dk);
      s.dusk = null;
      s.won = true;
    });
  }

  const corners = (sw: Tile): Tile[] => [
    sw, { x: sw.x + 3, y: sw.y, plane: 0 }, { x: sw.x + 3, y: sw.y + 3, plane: 0 }, { x: sw.x, y: sw.y + 3, plane: 0 },
  ];

  // ---------------------------------------------------------------- attacks

  function log(c: EncounterContext, who: 'dusk' | 'dawn', seq: number) {
    s.attacks.push({ tick: c.now, who, seq });
  }

  function duskMelee(c: EncounterContext, dk: NpcState, seq: number, max: number) {
    c.playSeq(refOf(dk), seq);
    log(c, 'dusk', seq);
    c.queueHit({
      source: refOf(dk), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: max,
      prayed: { minHit: 0, maxHit: Math.floor(max * PRAYED_FRACTION) },
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Dusk melee',
    });
  }

  /** Two orbs at cycles 30 and 60, each landing on cast + floor(end / 30); a miss plays 227 at end + 6. */
  function orbs(c: EncounterContext, n: NpcState, who: 'dusk' | 'dawn') {
    const flight = orbFlight(c.world.distance(area(n), { ...c.world.player.tile, size: 1 }));
    ORB.starts.forEach((start, i) => {
      const end = start + flight;
      const land = c.now + Math.floor(end / 30);
      c.projectile({
        spotAnimId: SPOT.orb, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: start, endCycle: end,
        startHeight: ORB.startHeight, endHeight: ORB.endHeight, slope: 0, progress: 0,
      });
      const onRoll: HitSpec['onRoll'] = (r) => {
        if (r.accuracy === 'miss') c.soundAt(c.world.player.tile, SOUND.miss, 10, end - 30 * Math.floor(end / 30) + 6);
      };
      if (who === 'dawn') {
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'ranged', maxHit: MAX_HIT.dawnOrb, prayerTick: land, applyTick: land,
          accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Dawn ranged', onRoll,
        });
        return;
      }
      // P4 Dusk [W Dusk "Mechanics"]: the first orb is a fixed 60% of his max (half prayed), the second rolls 0..(0..max).
      const first = Math.floor(MAX_HIT.duskOrb * DUSK_ORB_FIRST);
      const second = rng(c).int(rng(c).int(MAX_HIT.duskOrb));
      const dmg = i === 0 ? first : second;
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'ranged', minHit: dmg, maxHit: dmg,
        ...(i === 0 ? { prayed: { minHit: Math.floor(first / 2), maxHit: Math.floor(first / 2) } } : {}),
        prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Dusk ranged', onRoll,
      });
    });
  }

  function stoneBall(c: EncounterContext, d: NpcState) {
    c.playSeq(refOf(d), DAWN_SEQ.stone);
    log(c, 'dawn', DAWN_SEQ.stone);
    const p = c.world.player.tile;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const target = {
      x: clamp(p.x - STONE.spread + rng(c).int(2 * STONE.spread), ROOM.x0, ROOM.x1),
      y: clamp(p.y - STONE.spread + rng(c).int(2 * STONE.spread), ROOM.y0, ROOM.y1), plane: 0,
    };
    const end = STONE.ends[rng(c).int(STONE.ends.length - 1)]!;
    const source = { x: d.tile.x + 1, y: d.tile.y + 2, plane: 0 };
    c.projectileToTile({
      spotAnimId: SPOT.stone, source: refOf(d), sourceTile: source, targetTile: target, startCycle: STONE.start, endCycle: end,
      startHeight: 50, endHeight: 31, slope: 0, progress: 0,
    });
    c.mapAnim(target, stoneShadow(end), 0, 0);
    c.mapAnim(target, SPOT.stoneHit, PLAYER_GFX_HEIGHT, end);
    c.soundAt(target, SOUND.stone, 10, end);
    at(c.now + stoneLand(end), (c2) => {
      if (!s.dawn || c2.world.player.dead || cheb(c2.world.player.tile, target) > 1) return;
      areaHit(c2, s.dawn, 0, MAX_HIT.stone, 'Dawn stone ball');
      c2.spotAnim(PLAYER, SPOT.trapped, 0);
      c2.holdPlayer(c2.now + STONE.freezeTicks - 1, false);
      c2.message('You have been trapped in stone!');
    });
  }

  function dawnAttack(c: EncounterContext, d: NpcState) {
    s.dawnNext = c.now + ATTACK_SPEED;
    if (rng(c).int(STONE.oneIn - 1) === 0) return stoneBall(c, d);
    const melee = c.world.inMeleeRange(area(d), { ...c.world.player.tile, size: 1 }) && rng(c).int(1) === 0;
    if (melee) {
      c.playSeq(refOf(d), DAWN_SEQ.kick);
      log(c, 'dawn', DAWN_SEQ.kick);
      c.queueHit({
        source: refOf(d), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: MAX_HIT.dawnKick,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Dawn kick',
      });
      return;
    }
    c.playSeq(refOf(d), DAWN_SEQ.ranged);
    log(c, 'dawn', DAWN_SEQ.ranged);
    orbs(c, d, 'dawn');
  }

  // ---------------------------------------------------------------- P2: forcefield and rocks

  function forcefield(c: EncounterContext, dk: NpcState) {
    c.playSeq(refOf(dk), DUSK_SEQ.forcefield);
    log(c, 'dusk', DUSK_SEQ.forcefield);
    s.duskNext = c.now + P2.forcefieldAfter;
    duskMoveFrom = c.now + P2.chaseAfter;
    at(c.now + FORCEFIELD.check, (c2) => {
      const p = c2.world.player;
      if (s.phase !== 2 || s.dusk !== dk || p.dead || gap(dk, p.tile) > 1) return;
      c2.holdPlayer(c2.now + FORCEFIELD.hit - FORCEFIELD.check, true);
      c2.playSeq(PLAYER, PLAYER_SEQ.blind, 15);
      at(c2.now + FORCEFIELD.knock - FORCEFIELD.check, (c3) => {
        c3.playSeq(PLAYER, PLAYER_SEQ.knockback);
        c3.placePlayer(knockTile(c3, dk));
      });
      at(c2.now + FORCEFIELD.land - FORCEFIELD.check, (c3) => c3.playSeq(PLAYER, PLAYER_SEQ.land));
      at(c2.now + FORCEFIELD.hit - FORCEFIELD.check, (c3) => {
        if (!c3.world.player.dead) areaHit(c3, dk, FORCEFIELD.min, FORCEFIELD.max, 'Dusk forcefield');
      });
    });
  }

  /** North of him: north; west of him (not south): west; else south; up to 6 tiles, stopped by walls. UNVERIFIED rule. */
  function knockTile(c: EncounterContext, dk: NpcState): Tile {
    const p = c.world.player.tile;
    const s4 = dk.spawn.size;
    const north = p.y > dk.tile.y + s4 - 1;
    const west = !north && p.x < dk.tile.x && p.y >= dk.tile.y;
    const [dx, dy] = north ? [0, 1] : west ? [-1, 0] : [0, -1];
    let cur = p;
    for (let i = 0; i < FORCEFIELD.knockTiles; i++) {
      const next = { x: cur.x + dx, y: cur.y + dy, plane: 0 };
      if (!inRoom(next) || !c.world.collision.canStep({ ...cur, size: 1 }, dx, dy)) break;
      cur = next;
    }
    return cur;
  }

  function rockVolley(c: EncounterContext) {
    for (const tile of randomRoofTiles(c, ROCK.count)) {
      const start = roll(c, ROCK.startMin, ROCK.startMax);
      const k = rng(c).int(ROCK.ends.length - 1);
      const end = ROCK.ends[k]!;
      c.projectileToTile({
        spotAnimId: SPOT.rock, source: NO_SOURCE, sourceTile: { x: tile.x - 1, y: tile.y - 1, plane: 0 }, targetTile: tile,
        startCycle: start, endCycle: end, startHeight: ROCK.startHeight, endHeight: ROCK.endHeight, slope: 0, progress: 0,
      });
      c.mapAnim(tile, ROCK_SHADOW[k]!, 0, start - ROCK.startMin);
      c.soundAt(tile, SOUND.rock, 4, ROCK.soundDelay[k]!);
      at(c.now + rockLand(end), (c2) => {
        const p = c2.world.player;
        if ((s.phase !== 2 && s.phase !== 3) || p.dead || cheb(p.tile, tile) > 1) return;
        areaHit(c2, s.dusk, ROCK.min, ROCK.max, 'Falling rock');
        c2.spotAnim(PLAYER, SPOT.knockedOut, PLAYER_GFX_HEIGHT);
        c2.message('You have been knocked out!');
        c2.holdPlayer(c2.now + ROCK.stunTicks - 1, true);
      });
    }
  }

  // ---------------------------------------------------------------- P2 -> P3: lightning; P3: spheres

  function castLightning(c: EncounterContext) {
    const tiles = randomRoofTiles(c, 2 * LIGHTNING.delays.length * LIGHTNING.perDelay);
    s.strikes = [];
    s.castTick = c.now;
    let i = 0;
    for (const spot of [SPOT.lightningDusk, SPOT.lightningDawn]) {
      for (const delay of LIGHTNING.delays) {
        for (let k = 0; k < LIGHTNING.perDelay; k++) {
          const tile = tiles[i++]!;
          s.strikes.push({ tile, delay });
          c.mapAnim(tile, spot, 0, delay);
          c.soundAt(tile, SOUND.lightning, 6, delay + 60);
        }
      }
    }
  }

  function lightningTick(c: EncounterContext) {
    if (s.strikes.length === 0) return;
    const since = c.now - s.castTick;
    if (since > LIGHTNING.to + LIGHTNING.delays[LIGHTNING.delays.length - 1]! / 30) {
      s.strikes = [];
      return;
    }
    const p = c.world.player;
    if (p.dead) return;
    const live = s.strikes.some((k) => {
      const d = since - k.delay / 30;
      return d >= LIGHTNING.from && d <= LIGHTNING.to && cheb(p.tile, k.tile) <= 1;
    });
    if (live) areaHit(c, s.dusk, LIGHTNING.min, LIGHTNING.max, 'Lightning');
  }

  function launchSpheres(c: EncounterContext, d: NpcState) {
    const source = { x: d.tile.x, y: d.tile.y + 1, plane: 0 };
    randomRoofTiles(c, P3.sphereCount).forEach((tile, i) => {
      const end = sphereEnd(cheb(source, tile));
      c.projectileToTile({
        spotAnimId: SPOT.sphereSmall, source: refOf(d), sourceTile: source, targetTile: tile, startCycle: 30, endCycle: end,
        startHeight: 50, endHeight: 0, slope: 0, progress: 0,
      });
      at(c.now + Math.ceil(end / 30), (c2) => {
        if (s.phase !== 3 || s.dawn !== d) return;
        const loc = SPHERE_LOCS[i]!;
        c2.addLoc({ id: loc, tile, shape: 10, rotation: 0 });
        s.spheres.push({ loc, tile, born: c2.now, stage: 0 });
        c2.mapAnim(tile, SPOT.sphereSmall, 0);
      });
    });
  }

  const sphereSpot = (stage: number): number => [SPOT.sphereSmall, SPOT.sphereMed, SPOT.sphereLarge][Math.min(2, stage)]!;

  function spheresTick(c: EncounterContext) {
    const d = s.dawn;
    for (const sp of [...s.spheres]) {
      const p = c.world.player;
      // Stand-in for the Absorb click: reaching the sphere (on or next to it) absorbs it. UNVERIFIED.
      if (!p.dead && cheb(p.tile, sp.tile) <= 1) {
        c.message('You absorb the energy sphere.');
        c.projectile({
          spotAnimId: sphereSpot(sp.stage), source: NO_SOURCE, sourceTile: sp.tile, target: PLAYER, startCycle: 0, endCycle: 30,
          startHeight: 0, endHeight: 0, slope: 0, progress: 0,
        });
        removeSphere(c, sp);
        continue;
      }
      const age = c.now - sp.born;
      if (age > 0 && age % P3.sphereGrow === 0) {
        if (sp.stage >= 2 && d) {
          c.projectile({
            spotAnimId: SPOT.sphereLarge, source: NO_SOURCE, sourceTile: sp.tile, target: refOf(d), startCycle: 0, endCycle: 30,
            startHeight: 0, endHeight: 0, slope: 0, progress: 0,
          });
          at(c.now + 1, (c2) => { if (s.dawn === d && !d.dead) c2.heal(d, P3.sphereHeal, true); });
          removeSphere(c, sp);
          continue;
        }
        sp.stage++;
      }
      // The sphere locs change model by varbit in the game; the sim shows each stage's spotanim instead.
      if (age % 2 === 0) c.mapAnim(sp.tile, sphereSpot(sp.stage), 0);
    }
  }

  function removeSphere(c: EncounterContext, sp: Sphere) {
    c.removeLoc(sp.tile, 10);
    s.spheres = s.spheres.filter((o) => o !== sp);
  }

  function clearSpheres(c: EncounterContext) {
    for (const sp of [...s.spheres]) removeSphere(c, sp);
  }

  // ---------------------------------------------------------------- P4: prisons

  function ring(centre: Tile): Tile[] {
    const out: Tile[] = [];
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) === 2) out.push({ x: centre.x + dx, y: centre.y + dy, plane: 0 });
    }
    return out;
  }

  function unblockPrison(c: EncounterContext) {
    for (const t of blocked.splice(0)) c.setBlocked(t, false);
  }

  function prisonPull(c: EncounterContext) {
    const dk = s.dusk;
    const p = c.world.player;
    if (!dk || duskGone || p.dead) return;
    s.prisons++;
    attacksSincePrison = 0;
    const [centre] = randomRoofTiles(c, 1, PRISON_BOX);
    const exits = ring(centre!).filter((t) => Math.abs(t.x - centre!.x) !== 2 || Math.abs(t.y - centre!.y) !== 2);
    const exit = exits[rng(c).int(exits.length - 1)]!;
    const pull = c.now;
    s.prison = { centre: centre!, exit, pull };
    c.placePlayer(centre!);
    c.playSeq(PLAYER, PLAYER_SEQ.pulled);
    c.holdPlayer(c.now + PRISON.hold - 1, true);
    c.faceTile(dk, centre!);
    at(pull + PRISON.ring, (c2) => {
      if (duskGone) return;
      for (const t of ring(centre!)) {
        if (t.x === exit.x && t.y === exit.y) continue;
        c2.mapAnim(t, SPOT.prison, 0);
        c2.setBlocked(t, true);
        blocked.push(t);
      }
      c2.soundAt(centre!, SOUND.lightning, 15);
    });
    at(pull + PRISON.cell, (c2) => {
      unblockPrison(c2);
      s.prison = null;
      if (duskGone) return;
      const cell: Tile[] = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) cell.push({ x: centre!.x + dx, y: centre!.y + dy, plane: 0 });
      for (const t of cell) c2.mapAnim(t, SPOT.prison, 0);
      c2.soundAt(centre!, SOUND.lightning, 10);
      const pt = c2.world.player.tile;
      if (c2.world.player.dead || cheb(pt, centre!) > 1) return;
      areaHit(c2, dk, 0, MAX_HIT.prison, 'Dusk prison', (r) => { if (r.damage > 0 && s.dusk === dk && !duskGone) c2.heal(dk, r.damage, true); });
    });
  }

  function laterPrison(c: EncounterContext, dk: NpcState) {
    c.playSeq(refOf(dk), DUSK_SEQ.prison);
    log(c, 'dusk', DUSK_SEQ.prison);
    s.duskNext = c.now + PRISON.animToPull + PRISON.pullToAttack;
    at(c.now + PRISON.animToPull, (c2) => prisonPull(c2));
  }

  /** The style of P4 Dusk's next attack [W Dusk "Mechanics"]. */
  function p4StyleNext(c: EncounterContext): 'melee' | 'ranged' {
    const prays = c.world.player.prayers;
    const against = (st: 'melee' | 'ranged') => prays.has(st === 'melee' ? 'protect_from_melee' : 'protect_from_missiles');
    if (p4Style === null) {
      // First attack: the style not prayed against 2 in 3; with neither prayer 1 in 2 UNVERIFIED.
      const other = against('melee') ? 'ranged' : against('ranged') ? 'melee' : null;
      if (other === null) p4Style = rng(c).int(1) === 0 ? 'melee' : 'ranged';
      else p4Style = rng(c).int(2) < 2 ? other : other === 'melee' ? 'ranged' : 'melee';
      return p4Style;
    }
    const oneIn = against(p4Style) ? P4.switchPrayedOneIn : P4.switchOneIn;
    if (rng(c).int(oneIn - 1) === 0) p4Style = p4Style === 'melee' ? 'ranged' : 'melee';
    return p4Style;
  }

  function trample(c: EncounterContext, dk: NpcState) {
    log(c, 'dusk', -1);
    areaHit(c, dk, P4.trampleMin, P4.trampleMax, 'Dusk trample');
  }

  // ---------------------------------------------------------------- controllers

  const duskController: NpcController = {
    tick(dk, c) {
      const p = c.world.player;
      if (duskLocked || dk.dead || p.dead) return;
      const me = area(dk);
      const pa = { ...p.tile, size: 1 };
      const reach = c.world.inMeleeRange(me, pa);
      const beneath = under(dk, p.tile);
      if (s.phase !== 4 && !reach && !beneath && c.now >= duskMoveFrom) c.stepToward(dk, p.tile);
      if (c.now < s.duskNext) return;
      const reachNow = c.world.inMeleeRange(area(dk), pa);
      if (s.phase === 1 || s.phase === 3) {
        if (!reachNow) return;
        s.duskNext = c.now + ATTACK_SPEED;
        duskMelee(c, dk, DUSK_SEQ.slash, MAX_HIT.dusk);
        return;
      }
      if (s.phase === 2) {
        const slot = p2Attacks;
        if (slot === 1 || (slot > 1 && (slot - 1) % P2.forcefieldEvery === 0)) {
          p2Attacks++;
          forcefield(c, dk);
          return;
        }
        if (beneath) {
          p2Attacks++;
          s.duskNext = c.now + ATTACK_SPEED;
          trample(c, dk);
          return;
        }
        if (!reachNow) return;
        p2Attacks++;
        s.duskNext = c.now + ATTACK_SPEED;
        duskMelee(c, dk, rng(c).int(1) === 0 ? DUSK_SEQ.p2Slash : DUSK_SEQ.p2Sweep, MAX_HIT.dusk);
        return;
      }
      // P4: no chase; prisons take an attack slot.
      if (attacksSincePrison >= (s.prisons <= 1 ? PRISON.before2nd : PRISON.between)) {
        laterPrison(c, dk);
        return;
      }
      attacksSincePrison++;
      s.duskNext = c.now + ATTACK_SPEED;
      if (beneath) return trample(c, dk);
      const style = p4StyleNext(c);
      if (style === 'melee' && reachNow) return duskMelee(c, dk, DUSK_SEQ.p4Slash, MAX_HIT.duskP4);
      c.playSeq(refOf(dk), DUSK_SEQ.p4Ranged);
      log(c, 'dusk', DUSK_SEQ.p4Ranged);
      orbs(c, dk, 'dusk');
    },
    modifyIncoming(dk, hit: IncomingHit, c) {
      const form = dk.spawn.npcId;
      if (hit.damage <= 0) return hit.damage;
      if (form === NPC.duskP1 || form === NPC.duskP3) {
        if (hit.source.kind === 'player') c.message('Dusk is defending himself with his wing! He absorbs the attack.');
        return 0;
      }
      if (form !== NPC.duskP2 && form !== NPC.duskP4) return 0;
      if (hit.style === 'ranged' || hit.style === 'magic') {
        if (hit.source.kind === 'player') c.message("Dusk's stone armour absorbs all magic and ranged based attacks.");
        return 0;
      }
      // Only the P4 form dies; P2 keeps 1 hp.
      return form === NPC.duskP4 ? hit.damage : Math.min(hit.damage, dk.hp - 1);
    },
    onHit(dk, damage, before, c) {
      const form = dk.spawn.npcId;
      if (form === NPC.duskP2 && before > PHASE_HP && dk.hp <= PHASE_HP && !duskLocked) {
        dawnReturns(c);
        return;
      }
      if (form === NPC.duskP4 && dk.hp <= 0) {
        c.setNpcHp(dk, 1);
        duskDies(c);
        return;
      }
      if (damage > 0 && !s.attacks.some((a) => a.who === 'dusk' && a.tick === c.now) && !duskLocked) {
        c.playSeq(refOf(dk), form === NPC.duskP4 ? DUSK_SEQ.p4Stand : DUSK_SEQ.defend);
      }
    },
  };

  const dawnController: NpcController = {
    tick(d, c) {
      if (dawnLocked || d.dead || c.world.player.dead) return;
      if (c.now < s.dawnNext) return;
      dawnAttack(c, d);
    },
    modifyIncoming(d, hit: IncomingHit) {
      if (hit.damage <= 0) return hit.damage;
      if (d.spawn.npcId !== NPC.dawnP1 && d.spawn.npcId !== NPC.dawnP3) return 0;
      // Only the P3 form dies; P1 keeps 1 hp.
      return d.spawn.npcId === NPC.dawnP3 ? hit.damage : Math.min(hit.damage, d.hp - 1);
    },
    onHit(d, damage, before, c) {
      if (d.spawn.npcId === NPC.dawnP1 && before > PHASE_HP && d.hp <= PHASE_HP && !dawnLocked) {
        flyAway(c);
        return;
      }
      if (d.spawn.npcId === NPC.dawnP3 && d.hp <= 0) {
        c.setNpcHp(d, 1);
        dawnDies(c);
        return;
      }
      if (damage > 0 && !s.attacks.some((a) => a.who === 'dawn' && a.tick === c.now) && !dawnLocked) c.playSeq(refOf(d), DAWN_SEQ.defend);
    },
  };

  // ---------------------------------------------------------------- phase jumps

  function reset(c: EncounterContext) {
    gen++;
    queue = [];
    for (const n of [s.dusk, s.dawn]) if (n) c.despawnNpc(n);
    s.dusk = null;
    s.dawn = null;
    clearSpheres(c);
    unblockPrison(c);
    s.strikes = [];
    s.prison = null;
    s.prisons = 0;
    s.won = false;
    duskLocked = false;
    dawnLocked = false;
    duskGone = false;
    nextRocks = -1;
    p2Attacks = 0;
    p4Style = null;
    attacksSincePrison = 0;
    dawnHpKept = PHASE_HP;
  }

  function jump(id: string, c: EncounterContext) {
    reset(c);
    c.placePlayer(PLAYER_START);
    if (id === 'p1') return startP1(c);
    if (id === 'p2') {
      startP1(c);
      c.setNpcHp(s.dawn!, PHASE_HP);
      return flyAway(c);
    }
    if (id === 'p3') {
      spawnDusk(c, { ...duskSpawn(), ...duskP2Form, hp: PHASE_HP });
      s.phase = 2;
      return dawnReturns(c);
    }
    // p4: Dawn dies at once.
    spawnDusk(c, { ...duskSpawn(), ...duskP3Form, tile: DUSK_P3_TILE });
    spawnDawn(c, { ...dawnSpawn(SPAWN.dawnBack), npcId: NPC.dawnP3, hp: 1 });
    s.phase = 3;
    dawnDies(c);
  }

  startP1(ctx);

  return {
    state: s,
    controller: (n) => (n === s.dusk ? duskController : n === s.dawn ? dawnController : undefined),
    onTickStart(c) {
      const due = queue.filter((q) => q.tick <= c.now && q.gen === gen);
      queue = queue.filter((q) => q.tick > c.now && q.gen === gen);
      for (const q of due) q.fn(c);
      if (s.phase === 2 && nextRocks >= 0 && c.now >= nextRocks && !duskLocked) {
        rockVolley(c);
        nextRocks = c.now + roll(c, P2.rocksMin, P2.rocksMax);
      }
      lightningTick(c);
      if (s.phase === 3) spheresTick(c);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.won ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'p1' || id === 'p2' || id === 'p3' || id === 'p4') return jump(id, c);
      if (id === 'rocks' && (s.phase === 2 || s.phase === 3)) rockVolley(c);
      if (id === 'lightning') castLightning(c);
      if (id === 'spheres' && s.phase === 3 && s.dawn && !dawnLocked) launchSpheres(c, s.dawn);
      if (id === 'stone' && s.dawn && !dawnLocked) stoneBall(c, s.dawn);
      if (id === 'forcefield' && s.phase === 2 && s.dusk && !duskLocked) forcefield(c, s.dusk);
      if (id === 'prison' && s.phase === 4 && s.dusk && !duskLocked) prisonPull(c);
    },
  };
}
