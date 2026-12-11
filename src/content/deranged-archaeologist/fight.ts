// The Deranged archaeologist (docs/bosses/deranged-archaeologist.md): a book thrown every 3 ticks, a melee hit when you
// stand next to him, and "Learn to Read!": three books that explode 4 ticks after the shout, the centre one bursting
// into two more that explode 4 ticks later.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_SPEED, BOOK, DEATH_SHOUT, DESPAWN, EXPLOSION, EXPLOSION_HIT, FIRST_ATTACK, MAX_HIT, MELEE_CHANCE, PLAYER_START, RANGE, SEQ, SHOUTS,
  SOUND, SOUND_RANGE, SPECIAL, SPECIAL_CHANCE, SPECIAL_COOLDOWN, SPOT, SPREAD, bookEnd, bookTicks, bossSpawn, inRoom,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_NPC: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

/** Option ids (index.ts lists them). */
export const SPECIAL_OPTION = 'learnToRead';
export const MELEE_OPTION = 'melee';

export const LABEL = { ranged: 'Deranged archaeologist ranged', melee: 'Deranged archaeologist melee', book: 'Learn to Read!' } as const;

export interface ArchaeologistOptions { readonly special: boolean; readonly melee: boolean }
export function readOptions(o: EncounterOptions): ArchaeologistOptions {
  return { special: o[SPECIAL_OPTION] !== false, melee: o[MELEE_OPTION] !== false };
}

/** One book of the special waiting to explode. */
export interface PendingBook { readonly tile: Tile; readonly lands: number; readonly centre: boolean }

export interface ArchaeologistState {
  boss: NpcState | null;
  nextAttack: number;
  /** First tick the special may be used again. */
  specialReady: number;
  /** Practice: the next attack is the special. */
  forceSpecial: boolean;
  books: PendingBook[];
  deathTick: number;
  /** Every attack in order, for tests: [tick, kind]. */
  log: [number, 'ranged' | 'melee' | 'special'][];
  tasks: { tick: number; fn: (c: EncounterContext) => void }[];
}

export interface ArchaeologistInstance extends EncounterInstance {
  readonly state: ArchaeologistState;
  /** The boss npc (null once gone). */
  readonly boss: NpcState | null;
  /** Special books in the air: their landing tiles and ticks. */
  readonly pendingBooks: readonly PendingBook[];
  /** Tick of his next attack. */
  readonly nextAttack: number;
}

const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function createFight(ctx: EncounterContext): ArchaeologistInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  const s: ArchaeologistState = {
    boss, nextAttack: ctx.now + FIRST_ATTACK, specialReady: ctx.now, forceSpecial: false, books: [], deathTick: -1, log: [], tasks: [],
  };

  const later = (c: EncounterContext, ticks: number, fn: (cc: EncounterContext) => void): void => void s.tasks.push({ tick: c.now + ticks, fn });
  const floor = (c: EncounterContext, q: Tile): boolean => inRoom(q) && (c.world.collision.flags(q.x, q.y, q.plane) & Collision.BlockMovementFull) === 0;

  const spreadTotal = SPREAD.weights.reduce((a, b) => a + b, 0);
  function spreadRadius(c: EncounterContext): number {
    let w = c.world.rng.next() * spreadTotal;
    for (let i = 0; i < SPREAD.radii.length; i++) if ((w -= SPREAD.weights[i]!) < 0) return SPREAD.radii[i]!;
    return SPREAD.radii[SPREAD.radii.length - 1]!;
  }

  /** Landing tiles round `centre`: mostly within 2 tiles each way, now and then 3 or 4; none on `taken`. */
  function spread(c: EncounterContext, centre: Tile, n: number, taken: readonly Tile[]): Tile[] {
    const out: Tile[] = [];
    for (let tries = 0; out.length < n && tries < 200; tries++) {
      const r = spreadRadius(c);
      const q = { x: centre.x + c.world.rng.int(2 * r) - r, y: centre.y + c.world.rng.int(2 * r) - r, plane: centre.plane };
      if (same(q, centre) || !floor(c, q) || [...taken, ...out].some((u) => same(u, q))) continue;
      out.push(q);
    }
    return out;
  }

  /** A wave of books lands: the explosion graphic on each tile, and a hit for each that is on or next to you. */
  function explode(c: EncounterContext, tiles: readonly Tile[]): void {
    const me = c.world.player;
    for (const q of tiles) {
      c.mapAnim(q, SPOT.explosion, EXPLOSION.height, EXPLOSION.delay);
      c.soundAt(q, SOUND.impact, SOUND_RANGE.explosion, EXPLOSION.delay);
      if (me.dead) continue;
      // The tile you ended the last tick on (the server runs before your move this tick).
      const d = chebyshev(me.tile, q);
      if (d > 1) continue;
      c.queueHit({
        source: bossRef, target: PLAYER, style: 'typeless', maxHit: d === 0 ? EXPLOSION_HIT.direct : EXPLOSION_HIT.splash,
        prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.book,
      });
    }
    s.books = s.books.filter((b) => b.lands !== c.now);
  }

  function special(c: EncounterContext, n: NpcState): void {
    const centre = { ...c.world.player.tile };
    const tiles = [centre, ...spread(c, centre, 2, [])];
    c.playSeq(bossRef, SEQ.ranged);
    c.say(n, SPECIAL.shout);
    c.soundAt(n.tile, SOUND.throw, SOUND_RANGE.special);
    tiles.forEach((q, i) => {
      const f = SPECIAL.first[i]!;
      c.projectileToTile({
        spotAnimId: SPOT.specialBook, source: bossRef, sourceTile: n.tile, targetTile: q, startCycle: f.start, endCycle: f.end,
        startHeight: SPECIAL.heights.throw[0], endHeight: SPECIAL.heights.throw[1], slope: SPECIAL.slope, progress: SPECIAL.progress,
      });
    });
    const lands = c.now + SPECIAL.lands;
    tiles.forEach((q, i) => s.books.push({ tile: q, lands, centre: i === 0 }));
    later(c, SPECIAL.lands, (cc) => {
      explode(cc, tiles);
      // The centre book bursts into two more (they may land on the first wave's tiles, never on the centre).
      const burst = spread(cc, centre, SPECIAL.burst.length, []);
      cc.soundAt(centre, SOUND.throw, SOUND_RANGE.special);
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
    const at = c.now + bookTicks(d);
    // Prayer read at the throw; a prayed throw still rolls, and only a hit roll sends the impact.
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'ranged', maxHit: MAX_HIT.ranged, prayerTick: c.now, applyTick: at,
      accuracy: 'roll', blockedByPrayer: true, prayed: { minHit: 0, maxHit: 0 }, capped: true, label: LABEL.ranged,
      onRoll: (roll) => {
        if (roll.accuracy !== 'hit') return;
        c.spotAnim(PLAYER, SPOT.bookImpact, 0, end);
        c.soundAt(c.world.player.tile, SOUND.impact, SOUND_RANGE.impact, end);
      },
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
      const me = { ...n.tile, size: 1 }, you = { ...p.tile, size: 1 };
      if (d > RANGE || !c.world.collision.hasLineOfSight(me, you)) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      s.nextAttack = c.now + ATTACK_SPEED;
      const specialOk = o.special && c.now >= s.specialReady;
      if (s.forceSpecial || (specialOk && c.world.rng.next() < SPECIAL_CHANCE)) {
        s.forceSpecial = false;
        s.specialReady = c.now + SPECIAL_COOLDOWN;
        special(c, n);
      } else if (o.melee && d === 1 && c.world.rng.next() < MELEE_CHANCE) melee(c, n);
      else ranged(c, n, d);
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
      const due = s.tasks.filter((t) => t.tick <= c.now);
      s.tasks = s.tasks.filter((t) => t.tick > c.now);
      for (const t of due) t.fn(c);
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
