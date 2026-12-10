// The Crazy archaeologist (docs/bosses/crazy-archaeologist.md): a book thrown every 3 ticks, a punch when you stand
// next to him, and "Rain of knowledge!": three books that explode in a 3x3 round each landing tile, one splitting into
// two more that explode after a delay.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_SPEED, BOOK, BURST_SPREAD, DEATH_SHOUT, DESPAWN, EXPLOSION, EXPLOSION_HIT, FIRST_ATTACK, L_SHAPES, MAX_HIT, PLAYER_START, RANGE, SEQ,
  SHOUTS, SOUND, SOUND_RANGE, SPECIAL, SPECIAL_CHANCE, SPOT, bookEnd, bookTicks, bossSpawn, inRoom,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_NPC: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Option ids (index.ts lists them). */
export const SPECIAL_OPTION = 'rainOfKnowledge';
export const MELEE_OPTION = 'melee';

export const LABEL = { ranged: 'Crazy archaeologist ranged', melee: 'Crazy archaeologist melee', book: 'Rain of knowledge!' } as const;

export interface ArchaeologistOptions { readonly special: boolean; readonly melee: boolean }
export function readOptions(o: EncounterOptions): ArchaeologistOptions {
  return { special: o[SPECIAL_OPTION] !== false, melee: o[MELEE_OPTION] !== false };
}

/** One book of the special waiting to explode. */
export interface PendingBook { readonly tile: Tile; readonly lands: number; readonly centre: boolean }

export interface CrazyState {
  boss: NpcState | null;
  nextAttack: number;
  /** Practice: the next attack is the special. */
  forceSpecial: boolean;
  books: PendingBook[];
  deathTick: number;
  /** Every attack in order, for tests: [tick, kind]. */
  log: [number, 'ranged' | 'melee' | 'special'][];
  tasks: { tick: number; fn: (c: EncounterContext) => void }[];
}

export interface CrazyInstance extends EncounterInstance {
  readonly state: CrazyState;
  /** The boss npc (null once gone). */
  readonly boss: NpcState | null;
  /** Special books in the air: their landing tiles and ticks. */
  readonly pendingBooks: readonly PendingBook[];
  /** Tick of his next attack. */
  readonly nextAttack: number;
}

export function createFight(ctx: EncounterContext): CrazyInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  const s: CrazyState = { boss, nextAttack: ctx.now + FIRST_ATTACK, forceSpecial: false, books: [], deathTick: -1, log: [], tasks: [] };

  const later = (c: EncounterContext, ticks: number, fn: (cc: EncounterContext) => void): void => void s.tasks.push({ tick: c.now + ticks, fn });
  const floor = (c: EncounterContext, q: Tile): boolean => inRoom(q) && (c.world.collision.flags(q.x, q.y, q.plane) & Collision.BlockMovementFull) === 0;

  /** Melee reach: a side tile (no diagonals) with no wall between. */
  function inMelee(c: EncounterContext, n: NpcState, p: Tile): boolean {
    const dx = p.x - n.tile.x, dy = p.y - n.tile.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
    return c.world.collision.canStep({ ...n.tile, size: 1 }, dx, dy);
  }

  /** A wave lands: the explosion on each tile, and a hit for each book whose 3x3 holds you. */
  function explode(c: EncounterContext, tiles: readonly Tile[]): void {
    const me = c.world.player;
    for (const q of tiles) {
      c.mapAnim(q, SPOT.explosion, EXPLOSION.height, EXPLOSION.delay);
      c.soundAt(q, SOUND.impact, SOUND_RANGE.explosion, EXPLOSION.delay);
      // The tile you ended the last tick on (the server runs before your move this tick).
      if (me.dead || chebyshev(me.tile, q) > 1) continue;
      c.queueHit({
        source: bossRef, target: PLAYER, style: 'typeless', maxHit: EXPLOSION_HIT,
        prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.book,
      });
    }
    s.books = s.books.filter((b) => b.lands !== c.now);
  }

  /** Two tiles within BURST_SPREAD of the centre, not on it and not on each other. */
  function burstTiles(c: EncounterContext, centre: Tile): Tile[] {
    const out: Tile[] = [];
    const r = BURST_SPREAD;
    for (let tries = 0; out.length < SPECIAL.burst.length && tries < 200; tries++) {
      const q = { x: centre.x + c.world.rng.int(2 * r) - r, y: centre.y + c.world.rng.int(2 * r) - r, plane: centre.plane };
      if (same(q, centre) || !floor(c, q) || out.some((u) => same(u, q))) continue;
      out.push(q);
    }
    return out;
  }

  function special(c: EncounterContext, n: NpcState): void {
    const centre = { ...c.world.player.tile };
    const shape = L_SHAPES[c.world.rng.int(L_SHAPES.length - 1)]!;
    const tiles = [centre, ...shape.map(([dx, dy]) => ({ x: centre.x + dx, y: centre.y + dy, plane: centre.plane }))].filter((q) => floor(c, q));
    c.playSeq(bossRef, SEQ.ranged);
    c.say(n, SPECIAL.shout);
    c.soundAt(n.tile, SOUND.throw, SOUND_RANGE.special);
    for (const q of tiles) {
      c.projectileToTile({
        spotAnimId: SPOT.specialBook, source: bossRef, sourceTile: n.tile, targetTile: q, startCycle: SPECIAL.first.start, endCycle: SPECIAL.first.end,
        startHeight: SPECIAL.heights.throw[0], endHeight: SPECIAL.heights.throw[1], slope: SPECIAL.slope, progress: SPECIAL.progress,
      });
    }
    const lands = c.now + SPECIAL.lands;
    tiles.forEach((q, i) => s.books.push({ tile: q, lands, centre: i === 0 }));
    later(c, SPECIAL.lands, (cc) => {
      explode(cc, tiles);
      const burst = burstTiles(cc, centre);
      burst.forEach((q, i) => {
        const f = SPECIAL.burst[i]!;
        cc.projectileToTile({
          spotAnimId: SPOT.specialBook, source: NO_NPC, sourceTile: centre, targetTile: q, startCycle: f.start, endCycle: f.end,
          startHeight: SPECIAL.heights.burst[0], endHeight: SPECIAL.heights.burst[1], slope: SPECIAL.slope, progress: SPECIAL.progress,
        });
        s.books.push({ tile: q, lands: cc.now + SPECIAL.burstLands, centre: false });
      });
      later(cc, SPECIAL.burstLands, (c3) => explode(c3, burst));
    });
    s.log.push([c.now, 'special']);
  }

  function ranged(c: EncounterContext, n: NpcState, d: number): void {
    c.playSeq(bossRef, SEQ.ranged);
    c.say(n, SHOUTS[c.world.rng.int(SHOUTS.length - 1)]!);
    c.soundAt(n.tile, SOUND.throw, SOUND_RANGE.throw);
    const end = bookEnd(d);
    c.projectile({
      spotAnimId: SPOT.book, source: bossRef, sourceTile: n.tile, target: PLAYER, startCycle: BOOK.start, endCycle: end,
      startHeight: BOOK.startHeight, endHeight: BOOK.endHeight, slope: BOOK.slope, progress: BOOK.progress,
    });
    c.spotAnim(PLAYER, SPOT.bookImpact, 0, end);
    c.soundAt(c.world.player.tile, SOUND.impact, SOUND_RANGE.impact, end);
    const at = c.now + bookTicks(d);
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'ranged', maxHit: MAX_HIT.ranged, prayerTick: at, applyTick: at,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.ranged,
    });
    s.log.push([c.now, 'ranged']);
  }

  function melee(c: EncounterContext, n: NpcState): void {
    c.playSeq(bossRef, SEQ.melee);
    c.say(n, SHOUTS[c.world.rng.int(SHOUTS.length - 1)]!);
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.melee, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee,
    });
    s.log.push([c.now, 'melee']);
  }

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= s.deathTick + DESPAWN && s.boss) {
          c.despawnNpc(n);
          s.boss = null;
        }
        return;
      }
      const p = c.world.player;
      if (p.dead || same(n.tile, p.tile)) return;
      const d = chebyshev(n.tile, p.tile);
      if (d > RANGE || !c.world.collision.hasLineOfSight({ ...n.tile, size: 1 }, { ...p.tile, size: 1 })) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      s.nextAttack = c.now + ATTACK_SPEED;
      // Next to him he always punches and never casts the special; otherwise 1 in 3 is the special (UNVERIFIED).
      if (o.melee && !s.forceSpecial && inMelee(c, n, p.tile)) melee(c, n);
      else if (s.forceSpecial || (o.special && c.world.rng.next() < SPECIAL_CHANCE)) {
        s.forceSpecial = false;
        special(c, n);
      } else ranged(c, n, d);
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0 && s.log.at(-1)?.[0] !== c.now) c.playSeq(bossRef, SEQ.defend);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(bossRef, SEQ.death);
      c.say(n, DEATH_SHOUT);
    },
  };

  return {
    state: s,
    get boss() { return s.boss; },
    get pendingBooks() { return s.books; },
    get nextAttack() { return s.nextAttack; },
    onTickStart(c) {
      const due = s.tasks.filter((q) => q.tick <= c.now);
      s.tasks = s.tasks.filter((q) => q.tick > c.now);
      for (const q of due) q.fn(c);
    },
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'special') s.forceSpecial = true;
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
    },
  };
}
