// Everything in the room besides the Doom himself: thrown rocks and the rocks they leave, larvae, volatile earth and
// the earthen shield, acid blood, holy water (docs/bosses/doom.md 4-9).

import type { NpcState, OverheadIcon, Prayer } from '../../shared';
import {
  ACID_DAMAGE, BOSS_START, BOSS_SIZE, EARTH_COUNT, EARTH_POOL, EARTH_POOL_AT_START, FLOOR, HOLY_WATER, LARVA, LARVAE, LARVA_BLAST_MAX, NPC, PLAYER_SHOVE_SEQ, ROCK_DAMAGE, SEQ,
  SHIELD, SHOCKWAVE, SHOCKWAVE_DAMAGE, SOUND, SPOT, minionSpawn, type LarvaKind,
} from './data';
import { NO_SOURCE, PLAYER, cheb, key, ptOf, tileOf, unkey, type Pt, type Room } from './room';

type Style = 'ranged' | 'magic' | 'melee';

/** A projectile that leaves one tile for another. */
function tileProjectile(r: Room, spot: number, from: Pt, to: Pt, startCycle: number, endCycle: number, startHeight: number, endHeight: number, slope = 0, progress = 0): void {
  r.c.projectileToTile({ spotAnimId: spot, source: NO_SOURCE, sourceTile: tileOf(from), targetTile: tileOf(to), startCycle, endCycle, startHeight, endHeight, slope, progress });
}

const PROTECT: readonly Prayer[] = ['protect_from_melee', 'protect_from_missiles', 'protect_from_magic'];
/** The headicon of a larva that takes only this style: the other two. */
const COLOURED_ICON: Record<Style, OverheadIcon> = { melee: 'ranged_magic', magic: 'ranged_melee', ranged: 'magic_melee' };
const sign = (n: number): number => (n > 0 ? 1 : n < 0 ? -1 : 0);

/** The room's own npcs keep their kind and per-npc state in the npc's data bag. */
export interface LarvaData {
  role: 'larva';
  prayer: Style | null;
  style: Style | null;
  giant: boolean;
  movedAt: number;
  bossAt: Pt;
}

// ---- holy water ----

/**
 * Killed by a punish (within a tick of it), seven drops of holy water fall from above his centre, one a tick, on
 * tiles 2 to 4 from it, each with a shadow first and a splash [R: projectile 192 from his centre, 30 cycles a drop,
 * shadow 1446, splash 68]. Each restores 4 hitpoints and 3 prayer points as it lands, the 25% special attack comes
 * at once (HOLY_WATER). Each landing clears acid in a 3x3 [W].
 */
export function holyWater(r: Room, centre: Pt): void {
  if (!r.c.world.player.dead) r.c.restoreSpecEnergy(HOLY_WATER.spec);
  const tiles: Pt[] = [];
  for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) if (Math.max(Math.abs(dx), Math.abs(dy)) >= 2) tiles.push([centre[0] + dx, centre[1] + dy]);
  for (let drop = 0; drop < HOLY_WATER.drops; drop++) {
    const tile = tiles.splice(r.int(0, tiles.length - 1), 1)[0]!;
    tileProjectile(r, SPOT.holyWater, centre, tile, 0, 30 * (drop + 1), 600, 0, 10);
    r.c.mapAnim(tileOf(tile), SPOT.holyWaterShadow, 0, 30 * drop);
    r.c.mapAnim(tileOf(tile), SPOT.holyWaterSplash, 0, 30 * (drop + 1));
    r.later(drop + 1, () => {
      if (r.c.world.player.dead) return;
      r.c.healPlayer(HOLY_WATER.hp, true);
      r.c.restorePrayer(HOLY_WATER.prayer);
      r.acid.clearAround(tile);
    });
  }
}

// ---- rocks ----

/**
 * A thrown rock lands beside the Doom, towards the player, and bursts into pieces: one on the player's tile, the rest
 * within four tiles. The player's protection prayers go off. Three ticks later a rock stands on the marked tile (a
 * player there is pushed aside), a player on any piece is hit for 12-21, and the rock's orbs leave from the pieces,
 * landing a tick apart, alternating styles. At delve 8 the two rocks leave together for the same tile, the second
 * flying 3 ticks longer [R: cycles 60-180 and 60-270].
 */
export class Rocks {
  readonly standing = new Set<string>();
  /** Tick the last orb of a thrown rock lands: his next orb waits for it. */
  orbsLandAt = 0;
  private firstPieces = new Set<string>();

  constructor(private readonly r: Room) {}

  has(p: Pt): boolean {
    return this.standing.has(key(p));
  }

  throw(): void {
    const { r } = this;
    const boss = r.boss();
    if (!boss) return;
    const style: 'ranged' | 'magic' = r.chance(0.5) ? 'ranged' : 'magic';
    const at = this.burstTile(r.playerPt());
    const flights = [r.rules.rockFlight, r.rules.secondRockFlight].slice(0, r.rules.rocks);
    r.bossSeq(SEQ.rockThrow);
    for (const end of flights) {
      r.c.projectileToTile({
        spotAnimId: SPOT.rockLaunch[style], source: r.bossRef(), sourceTile: tileOf(r.centre()), targetTile: tileOf(at),
        startCycle: 60, endCycle: end, startHeight: 340, endHeight: 500, slope: 50, progress: 124,
      });
    }
    // Its orbs leave as it lands (3 ticks after the burst); the last lands this many ticks later.
    const lastOrb = Math.ceil((r.rules.rockOrbFirst + 30 * (r.rules.rockOrbs - 1)) / 30);
    flights.forEach((end, index) => {
      const burstsIn = r.rules.rockBurstTicks + (end - flights[0]!) / 30;
      this.orbsLandAt = Math.max(this.orbsLandAt, r.now + burstsIn + 3 + lastOrb);
      r.later(burstsIn, () => this.burst(at, style, index));
    });
  }

  /** The tile beside his edge on the line to the player. */
  private burstTile(player: Pt): Pt {
    const centre = this.r.centre();
    const dx = player[0] - centre[0];
    const dy = player[1] - centre[1];
    const far = Math.max(Math.abs(dx), Math.abs(dy));
    const reach = (BOSS_SIZE >> 1) + 1;
    if (far === 0) return [centre[0], centre[1] - reach];
    return [centre[0] + Math.round((dx * reach) / far), centre[1] + Math.round((dy * reach) / far)];
  }

  private burst(at: Pt, style: 'ranged' | 'magic', index: number): void {
    const { r } = this;
    if (!r.boss()) return;
    const here = r.playerPt();
    // Delve 8: the second rock's debris never falls on the first's, its marked tile neither (wiki); a player still on one
    // of the first's shadows gets the rock on a tile near them. UNVERIFIED: how near.
    const avoid = index === 1 ? this.firstPieces : undefined;
    const marked = avoid?.has(key(here)) ? (this.nearestFree(here, avoid) ?? here) : here;
    const pieces = [marked, ...this.debrisTiles(marked, r.rules.rockPieces - 1, avoid)];
    if (r.rules.rocks > 1 && index === 0) this.firstPieces = new Set(pieces.map(key));
    const ends = pieces.map((t) => 60 + 3 * cheb(at, t));
    r.c.mapAnim(tileOf(at), SPOT.rockSplit[style], 244);
    r.c.soundAt(tileOf(at), SOUND.rockBurst, 10);
    pieces.forEach((t, i) => {
      r.c.mapAnim(tileOf(t), SPOT.debrisShadow, 0);
      tileProjectile(r, SPOT.debris[i % SPOT.debris.length]!, at, t, 0, ends[i]!, 500, 0);
    });
    // The protection prayers go off as it bursts, with no chat line, and may be turned on again at once [R: 482 of
    // 482 bursts with one on turned it off that tick; no message in any recording].
    for (const p of PROTECT) r.c.disablePrayer(p, r.now - 1, '');
    r.later(2, () => {
      pieces.forEach((t, i) => {
        r.c.mapAnim(tileOf(t), SPOT.debrisImpact, 0, Math.max(0, ends[i]! - 60));
        r.c.soundAt(tileOf(t), SOUND.rockPiece, 1, Math.max(0, ends[i]! - 60));
      });
    });
    r.later(3, () => this.land(marked, pieces, style));
  }

  /** `picks` tiles within four of the centre; a tile picked twice (or the centre again) makes one piece. */
  private debrisTiles(centre: Pt, picks: number, avoid: ReadonlySet<string> = new Set()): Pt[] {
    const { r } = this;
    const taken = new Set([key(centre), ...avoid]);
    const tiles: Pt[] = [];
    for (let pick = 0; pick < picks; pick++) {
      const tile: Pt = [centre[0] + r.int(-4, 4), centre[1] + r.int(-4, 4)];
      if (taken.has(key(tile)) || !r.onFloor(tile) || this.has(tile)) continue;
      taken.add(key(tile));
      tiles.push(tile);
    }
    return tiles;
  }

  /** A floor tile nearest `centre` (out to four) outside `avoid` with no rock, one of the ring at random. */
  private nearestFree(centre: Pt, avoid: ReadonlySet<string>): Pt | null {
    for (let ring = 1; ring <= 4; ring++) {
      const tiles: Pt[] = [];
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dy = -ring; dy <= ring; dy++) {
          const t: Pt = [centre[0] + dx, centre[1] + dy];
          if (cheb(t, centre) === ring && this.r.onFloor(t) && !avoid.has(key(t)) && !this.has(t)) tiles.push(t);
        }
      }
      if (tiles.length > 0) return tiles[this.r.int(0, tiles.length - 1)]!;
    }
    return null;
  }

  private land(marked: Pt, pieces: readonly Pt[], style: 'ranged' | 'magic'): void {
    const { r } = this;
    const boss = r.boss();
    const here = r.playerPt();
    if (pieces.some((t) => key(t) === key(here))) r.hurtPlayer('Rock debris', ROCK_DAMAGE[0], ROCK_DAMAGE[1]);
    this.place(marked);
    // Shoved to the south-west tile [R: 5 of 6 shoves, seq 1114], else a free one around it [W].
    if (key(here) === key(marked)) {
      const aside = this.freeNeighbours(marked);
      const sw = aside.find(([x, y]) => x === marked[0] - 1 && y === marked[1] - 1);
      const to = sw ?? (aside.length > 0 ? aside[r.int(0, aside.length - 1)]! : null);
      if (to) {
        r.c.placePlayer(tileOf(to));
        r.c.playSeq(PLAYER, PLAYER_SHOVE_SEQ);
      }
    }
    // Delve 8: two rock throws, each sending its own set as a single throw does.
    const sources = pieces.filter((t) => key(t) !== key(marked));
    for (let orb = 0, current: 'ranged' | 'magic' = style; orb < r.rules.rockOrbs && boss; orb++, current = current === 'ranged' ? 'magic' : 'ranged') {
      const from = sources.length > 0 ? sources.splice(r.int(0, sources.length - 1), 1)[0]! : marked;
      const end = r.rules.rockOrbFirst + 30 * orb;
      const impact = Math.ceil(end / 30);
      r.rollOrb(current, impact);
      // The orb follows the player; they all leave together [R: cycles 0-30, 0-60, 0-90 from delve 7].
      r.c.projectile({
        spotAnimId: SPOT.orb[current], source: NO_SOURCE, sourceTile: tileOf(from), target: PLAYER,
        startCycle: 0, endCycle: end, startHeight: 100, endHeight: 100, slope: 0, progress: 0,
      });
      r.orbImpact(current, impact, true);
      this.orbsLandAt = Math.max(this.orbsLandAt, r.now + impact);
    }
  }

  place(tile: Pt): void {
    if (this.has(tile)) return;
    this.r.acid.clear(tile);
    this.standing.add(key(tile));
    this.r.c.setBlocked(tileOf(tile), true);
    this.r.addLoc('rock', tile);
  }

  /** A rock broken by the burrowed Doom. */
  crumble(tile: Pt): void {
    if (!this.has(tile)) return;
    this.standing.delete(key(tile));
    this.r.c.setBlocked(tileOf(tile), false);
    this.r.removeLoc(tile);
    this.r.c.mapAnim(tileOf(tile), SPOT.rockCrumble, 0);
  }

  clear(): void {
    for (const k of [...this.standing]) {
      const t = unkey(k);
      this.r.c.setBlocked(tileOf(t), false);
      this.r.removeLoc(t);
    }
    this.standing.clear();
    this.orbsLandAt = 0;
  }

  freeNeighbours([x, y]: Pt): Pt[] {
    const tiles: Pt[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const t: Pt = [x + dx, y + dy];
        if ((dx !== 0 || dy !== 0) && this.r.onFloor(t) && !this.has(t)) tiles.push(t);
      }
    }
    return tiles;
  }
}

// ---- larvae ----

const overCentre = (npc: NpcState, centre: Pt): boolean =>
  centre[0] >= npc.tile.x && centre[0] < npc.tile.x + npc.spawn.size && centre[1] >= npc.tile.y && centre[1] < npc.tile.y + npc.spawn.size;

/**
 * Larvae drop about four tiles past the player, away from the Doom (during his shield, from his north-west), and crawl
 * a tile every two ticks to his centre. Reaching it, the larva charge goes up by one (a giant's by three): the player
 * takes the charge and the Doom heals 9 (a giant's 27) plus it [W] [R]. They have 2 hitpoints and take 1 a hit, 2 from demonbane [W]; one praying
 * against the attack's style takes nothing. Killed, a larva bursts over its 3x3: up to 21 to the player, or, if the
 * Doom is caught, 5-10 to him (100 to his shield) and not the player [W].
 */
export class Larvae {
  /** Demonic charge: the larvae he has taken in. */
  charge = 0;
  private count = 0;

  constructor(private readonly r: Room) {}

  isLarva(npc: NpcState): boolean {
    return npc.data.role === 'larva';
  }

  spawn(duringShield = false): void {
    const { r } = this;
    const boss = r.boss();
    if (!boss) return;
    const tile = duringShield ? this.northWestTile() : this.pastPlayerTile(r.playerPt());
    if (!tile) return;
    const kind = this.kind(duringShield);
    this.spawnOne(tile, kind);
    if (duringShield || !r.rules.larvaePair) return;
    const beside = this.besideTile(tile);
    if (beside) this.spawnOne(beside, kind);
  }

  private spawnOne(tile: Pt, kind: { larva: LarvaKind; prayer: Style | null; style: Style | null; giant: boolean }): void {
    const { r } = this;
    const larva = kind.larva;
    const npc = r.c.spawnNpc(minionSpawn(larva.npcId, larva.name, larva.size, larva.hp, tileOf(tile), SEQ.larvaCrawl));
    const data: LarvaData = { role: 'larva', prayer: kind.prayer, style: kind.style, giant: kind.giant, movedAt: r.now - 1, bossAt: ptOf(r.boss()!.tile) };
    Object.assign(npc.data, data);
    // A plain larva shows the prayer it uses, a coloured one the two it prays [R: headicons 440 index 6 / 7 / 8 on
    // the melee / magic / ranged larvae, 0-2 on the plain ones].
    const icon = kind.prayer ?? (kind.style ? COLOURED_ICON[kind.style] : null);
    if (icon) r.c.setNpcOverhead(npc, icon);
    r.c.playSeq({ kind: 'npc', index: npc.index }, SEQ.larvaSpawn);
    r.c.mapAnim(tileOf(tile), SPOT.larvaSpawn, 0);
    this.count++;
  }

  /** The second of a pair: beside the first, on a side more often than a corner [R: 57 of 79 recorded pairs on a side]. */
  private besideTile([x, y]: Pt): Pt | null {
    const { r } = this;
    const free = (offsets: readonly Pt[]): Pt[] =>
      offsets.map(([dx, dy]): Pt => [x + dx, y + dy]).filter((t) => r.onFloor(t) && !r.rocks.has(t) && !r.inBoss(t));
    const sides = free([[0, 1], [0, -1], [1, 0], [-1, 0]]);
    const corners = free([[1, 1], [-1, 1], [1, -1], [-1, -1]]);
    const from = sides.length > 0 && (corners.length === 0 || r.chance(LARVA.pairSide)) ? sides : corners;
    return from.length > 0 ? from[r.int(0, from.length - 1)]! : null;
  }

  /** A plain larva with the prayer it uses (delves 1-3, random: none half the time at 1-2), or a coloured one with the style it takes. */
  private kind(duringShield: boolean): { larva: LarvaKind; prayer: Style | null; style: Style | null; giant: boolean } {
    const { r } = this;
    const d = r.rules.delve;
    const styles: Style[] = ['melee', 'ranged', 'magic'];
    if (d <= 2) return { larva: LARVAE.plain, prayer: r.chance(0.5) ? 'melee' : null, style: null, giant: false };
    if (d === 3) return { larva: LARVAE.plain, prayer: styles[r.int(0, 2)]!, style: null, giant: false };
    const pool: Style[] = duringShield ? ['ranged', 'magic', 'melee'] : ['ranged', 'magic'];
    const style = pool[r.int(0, pool.length - 1)]!;
    if (!duringShield && r.rules.giantLarvae) {
      return { larva: style === 'ranged' ? LARVAE.giantRanged : LARVAE.giantMagic, prayer: null, style, giant: true };
    }
    return { larva: style === 'ranged' ? LARVAE.ranged : style === 'magic' ? LARVAE.magic : LARVAE.melee, prayer: null, style, giant: false };
  }

  private pastPlayerTile(player: Pt): Pt | null {
    const { r } = this;
    const centre = r.centre();
    const dx = sign(player[0] - centre[0]);
    const dy = sign(player[1] - centre[1]);
    for (let attempt = 0; attempt < 40; attempt++) {
      const reach = r.int(3, 5);
      const side = r.int(-2, 2);
      const tile: Pt = attempt < 30 && (dx !== 0 || dy !== 0)
        ? [player[0] + dx * reach + (dx === 0 ? side : 0), player[1] + dy * reach + (dy === 0 ? side : 0)]
        : [player[0] + r.int(-4, 4), player[1] + r.int(-4, 4)];
      if (r.onFloor(tile) && !r.rocks.has(tile) && cheb(tile, centre) > 3) return tile;
    }
    return null;
  }

  /** During his shield: from his north-west [W]. */
  private northWestTile(): Pt {
    const { r } = this;
    const centre = r.centre();
    for (let attempt = 0; attempt < 20; attempt++) {
      const reach = r.int(7, 9);
      const tile: Pt = [centre[0] - reach, centre[1] + reach + r.int(-2, 2)];
      if (r.onFloor(tile) && !r.rocks.has(tile)) return tile;
    }
    return [r.base.x + FLOOR.minX + 1, r.base.y + FLOOR.maxY - 1];
  }

  /** One crawl step towards his centre, a tile every two ticks. */
  step(npc: NpcState): void {
    const { r } = this;
    const data = npc.data as unknown as LarvaData;
    if (npc.dead || !r.boss() || r.now - data.movedAt < LARVA.stepTicks) return;
    const centre = r.centre();
    if (overCentre(npc, centre)) return;
    data.movedAt = r.now;
    r.c.moveNpc(npc, { x: npc.tile.x + sign(centre[0] - npc.tile.x), y: npc.tile.y + sign(centre[1] - npc.tile.y), plane: 0 }, 'walk');
  }

  /** Into the Doom: the charge, the player's hit and his heal. */
  reach(npc: NpcState): void {
    const { r } = this;
    const boss = r.boss();
    const data = npc.data as unknown as LarvaData;
    if (npc.dead || !boss) return;
    const moved = boss.tile.x !== data.bossAt[0] || boss.tile.y !== data.bossAt[1];
    if (moved && r.now - npc.spawnTick >= LARVA.lostTicks && !this.touchesBoss(npc)) {
      r.c.despawnNpc(npc);
      return;
    }
    // On his centre since an earlier tick.
    if (!overCentre(npc, r.centre()) || r.now <= data.movedAt) return;
    r.c.despawnNpc(npc);
    this.charge += data.giant ? LARVA.giantCharge : 1;
    r.c.spotAnim(PLAYER, SPOT.larvaImpact, 0);
    r.healBoss((data.giant ? LARVA.giantCharge : 1) * LARVA.healBase + this.charge);
    r.hurtPlayer('Demonic larva', this.charge, this.charge);
  }

  private touchesBoss(npc: NpcState): boolean {
    const boss = this.r.boss()!;
    return npc.tile.x < boss.tile.x + BOSS_SIZE && boss.tile.x < npc.tile.x + npc.spawn.size && npc.tile.y < boss.tile.y + BOSS_SIZE && boss.tile.y < npc.tile.y + npc.spawn.size;
  }

  /** A hit on a larva: nothing through its prayer (a coloured one prays the other two styles), 2 from demonbane, otherwise 1. */
  damage(npc: NpcState, style: string, demonbane: boolean): number {
    const data = npc.data as unknown as LarvaData;
    if ((data.prayer && data.prayer === style) || (data.style && data.style !== style && style !== 'typeless')) return 0;
    return demonbane ? 2 : 1;
  }

  killed(npc: NpcState): void {
    const { r } = this;
    const blast: Pt[] = [];
    // Its own tiles and a ring around them: 3x3, a giant's 4x4.
    for (let dx = -1; dx <= npc.spawn.size; dx++) for (let dy = -1; dy <= npc.spawn.size; dy++) blast.push([npc.tile.x + dx, npc.tile.y + dy]);
    for (const t of blast) r.c.mapAnim(tileOf(t), SPOT.larvaBlast, 0);
    r.c.playSeq({ kind: 'npc', index: npc.index }, SEQ.larvaDeath);
    r.later(2, () => r.c.despawnNpc(npc));
    if (r.boss() && blast.some((t) => r.inBoss(t))) {
      if (r.shield.up) r.hitShield(SHIELD.larvaBlast, false);
      else {
        r.hurtBoss(r.int(5, 10));
        r.acid.spray();
      }
      return;
    }
    if (r.shield.up) r.storeShield();
    const here = r.playerPt();
    if (blast.some((t) => key(t) === key(here))) r.hurtPlayer('Larva blast', 0, LARVA_BLAST_MAX);
  }
}

// ---- volatile earth, the earthen shield and the shockwave ----

/**
 * Volatile earth comes up on 18-29 tiles of its pool when the encounter says: at delves 1-4 on the turn after his 11th
 * attack, from delve 5 as he surfaces. The Doom attacks for 15 ticks more, then charges: a slam at 19, landing at 21
 * and every 2 ticks after for each further shockwave (26-42 each) on anyone outside the earthen shield [R: delve 5,
 * spawn 2390, charge 2405, loop 2407, slam seq 2409 / 2411 / 2413, hits 2411 / 2413 / 2415 of 35 / 27 / 28]. The
 * second earth destroyed brings the shield (3x3) on its tile; it walks to the first, diagonally first, and its centre
 * clears acid [W]. It goes when it arrives or the shockwaves end.
 */
export class Shockwave {
  active: { at: number } | null = null;
  private earth = new Set<number>();
  private destroyed: Pt[] = [];
  private shieldTile: Pt | null = null;
  private count = 0;

  constructor(private readonly r: Room) {}

  isEarth(npc: NpcState): boolean {
    return npc.data.role === 'earth';
  }

  start(): void {
    const { r } = this;
    const boss = r.boss();
    if (!boss) return;
    this.active = { at: r.now };
    const centre = r.centre();
    const atStart = boss.tile.x === r.base.x + BOSS_START.x && boss.tile.y === r.base.y + BOSS_START.y;
    const pool = (atStart ? EARTH_POOL.slice(0, EARTH_POOL_AT_START) : EARTH_POOL).map(([x, y]): Pt => [r.base.x + x, r.base.y + y]);
    const free = pool.filter((t) => r.onFloor(t) && !r.rocks.has(t) && cheb(t, centre) > 3);
    const count = Math.min(free.length, r.int(EARTH_COUNT[0], EARTH_COUNT[1]));
    for (let picked = 0; picked < count; picked++) {
      const tile = free.splice(r.int(0, free.length - 1), 1)[0]!;
      const npc = r.c.spawnNpc(minionSpawn(NPC.earth, 'Volatile earth', 1, 1, tileOf(tile), SEQ.earthIdle));
      npc.data.role = 'earth';
      this.earth.add(npc.index);
      r.c.playSeq({ kind: 'npc', index: npc.index }, SEQ.earthSpawn);
      this.count++;
    }
    const w = SHOCKWAVE;
    const last = w.lands + (r.rules.shockwaves - 1) * w.between;
    r.later(w.charge, () => r.bossSeq(SEQ.areaCharge));
    r.later(w.loop, () => r.bossSeq(SEQ.areaLoop));
    r.later(w.slam, () => {
      r.bossSeq(SEQ.areaSlam);
      r.bossSpot(SPOT.areaSlam);
    });
    for (let index = 0; index < r.rules.shockwaves; index++) r.later(w.lands + index * w.between, () => this.land());
    r.later(last, () => r.bossSeq(SEQ.areaReturn));
    r.later(last + 1, () => {
      this.active = null;
      r.shockwaveEnded();
    });
    r.later(last + 3, () => this.clear());
  }

  /** The Doom keeps attacking until the charge. */
  holdsAttacks(tick: number): boolean {
    return this.active !== null && tick >= this.active.at + SHOCKWAVE.charge;
  }

  private land(): void {
    const { r } = this;
    if (!r.boss()) return;
    r.floorSlam(r.centre(), 12);
    if (this.sheltered()) return;
    r.hurtPlayer('Shockwave', SHOCKWAVE_DAMAGE[0], SHOCKWAVE_DAMAGE[1]);
  }

  private shieldNpc(): NpcState | undefined {
    return this.r.c.world.npcs.find((n) => n.data.role === 'earthenShield' && !n.dead);
  }

  private sheltered(): boolean {
    const shield = this.shieldNpc();
    if (!shield) return false;
    const p = this.r.playerPt();
    return p[0] >= shield.tile.x && p[0] < shield.tile.x + 3 && p[1] >= shield.tile.y && p[1] < shield.tile.y + 3;
  }

  earthDestroyed(npc: NpcState): void {
    const { r } = this;
    this.earth.delete(npc.index);
    r.c.playSeq({ kind: 'npc', index: npc.index }, SEQ.earthDeath);
    r.later(2, () => r.c.despawnNpc(npc));
    if (this.shieldTile || !this.active) return;
    this.destroyed.push(ptOf(npc.tile));
    if (this.destroyed.length < 2) return;
    const [destination, from] = this.destroyed as [Pt, Pt];
    this.shieldTile = destination;
    const shield = r.c.spawnNpc(minionSpawn(NPC.earthenShield, 'Earthen shield', 3, 1, tileOf([from[0] - 1, from[1] - 1]), SEQ.shieldIdle, false));
    shield.data.role = 'earthenShield';
    shield.data.movedAt = r.now;
    r.c.playSeq({ kind: 'npc', index: shield.index }, SEQ.shieldSpawn);
    // The rest of the earth goes with a death anim.
    for (const index of this.earth) {
      const other = r.c.world.npc(index);
      if (!other || other.dead) continue;
      r.c.playSeq({ kind: 'npc', index }, SEQ.earthDeath);
      r.later(2, () => r.c.despawnNpc(other));
    }
    this.earth.clear();
  }

  /** The shield's step toward its destination, diagonally first [W]. */
  walk(shield: NpcState): void {
    const { r } = this;
    if (!this.shieldTile) return;
    const centre: Pt = [shield.tile.x + 1, shield.tile.y + 1];
    r.acid.clear(centre);
    if (key(centre) === key(this.shieldTile)) {
      r.c.despawnNpc(shield);
      this.shieldTile = null;
      return;
    }
    if (r.now - (shield.data.movedAt as number) < r.rules.earthStepTicks) return;
    shield.data.movedAt = r.now;
    r.c.moveNpc(shield, { x: shield.tile.x + sign(this.shieldTile[0] - centre[0]), y: shield.tile.y + sign(this.shieldTile[1] - centre[1]), plane: 0 }, 'walk');
  }

  clear(): void {
    const { r } = this;
    for (const index of this.earth) {
      const npc = r.c.world.npc(index);
      if (npc) r.c.despawnNpc(npc);
    }
    this.earth.clear();
    this.destroyed = [];
    const shield = this.shieldNpc();
    if (shield) r.c.despawnNpc(shield);
    this.shieldTile = null;
  }
}

// ---- acid blood (delve 3+) ----

/**
 * Each delve the acid goes one way from the Doom. Every hit on him sends a blob to the tile just past his edge that
 * way, plus one more at delve 3 (2-6 out, up to 2 to the side), two from delve 4 and three from 8 (1-9 out, up to 4
 * to the side); a pool forms where each lands. Standing in one hurts 3-7 a tick [W]. None while he is shielded or
 * burrowed [W]. Rocks cover acid. The recorded blobs fly 15 + 3 cycles a tile and carry splat 3429-3432 [R: delve 5,
 * 2384-2391].
 */
export class Acid {
  private readonly pools = new Set<string>();
  private direction: Pt = [0, 1];

  constructor(private readonly r: Room) {}

  /** Picks the direction of this delve's acid. */
  reset(): void {
    this.clearAll();
    this.direction = ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const)[this.r.int(0, 3)]!;
  }

  spray(): void {
    const { r } = this;
    const boss = r.boss();
    if (!boss || !r.rules.acid || r.shield.up || r.burrow.burrowed) return;
    const [dx, dy] = this.direction;
    const centre = r.centre();
    const offsets: [number, number][] = [[3, 0]];
    for (let blob = 0; blob < r.rules.acidExtraBlobs; blob++) {
      offsets.push(r.rules.delve === 3 ? [r.int(2, 6), r.int(-2, 2)] : [r.int(1, 9), r.int(-4, 4)]);
    }
    for (const [out, side] of offsets) {
      const tile: Pt = [centre[0] + dx * out + (dx === 0 ? side : 0), centre[1] + dy * out + (dy === 0 ? side : 0)];
      if (!r.onFloor(tile) || r.inBoss(tile)) continue;
      const end = 15 + 3 * cheb(centre, tile);
      tileProjectile(r, SPOT.acidBlob, centre, tile, 0, end, 100, 0);
      r.c.mapAnim(tileOf(tile), SPOT.acidSplat[r.int(0, 3)]!, 0, end);
      r.later(Math.ceil(end / 30), () => {
        if (r.rocks.has(tile)) return;
        if (!this.pools.has(key(tile))) {
          this.pools.add(key(tile));
          r.addLoc('acid', tile);
        }
      });
    }
  }

  /** Every tick: standing in acid hurts as venom and envenoms (an anti-venom keeps the venom off) [W]. */
  hurt(): void {
    const p = this.r.playerPt();
    if (!this.pools.has(key(p))) return;
    this.r.hurtPlayer('Acid blood', ACID_DAMAGE[0], ACID_DAMAGE[1], 'venom');
    this.r.c.venomPlayer();
  }

  clear(tile: Pt): void {
    if (this.pools.delete(key(tile))) this.r.removeLoc(tile);
  }

  clearAround([x, y]: Pt): void {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) this.clear([x + dx, y + dy]);
  }

  private clearAll(): void {
    for (const k of [...this.pools]) this.clear(unkey(k));
  }

  has(tile: Pt): boolean {
    return this.pools.has(key(tile));
  }

  get size(): number {
    return this.pools.size;
  }
}
