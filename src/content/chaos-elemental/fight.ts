// The Chaos Elemental (docs/bosses/chaos-elemental.md): every 4 ticks one of three orbs from up to 15 tiles -
// Discord (magic, ranged or crush damage), Madness (no damage, takes worn items off) or Confusion (teleports you).

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_SPEED, CHOICE, CONFUSION, CONFUSION_RADIUS, DESPAWN, DISCORD, FIRST_ATTACK, FLIGHT, MADNESS, MAX_HIT, PLAYER_START, RANGE, SEQ, SIZE,
  SOUND, SOUND_RANGE, SPOT_HEIGHT, STYLE_CHOICE, bossSpawn, flightEnd, landTicks, type AttackGfx,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const centre = (n: NpcState): Tile => ({ x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane });
const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const under = (n: NpcState, q: Tile): boolean => q.x >= n.tile.x && q.x < n.tile.x + SIZE && q.y >= n.tile.y && q.y < n.tile.y + SIZE;

/** Option ids (index.ts lists them). */
export const MADNESS_OPTION = 'madness';
export const CONFUSION_OPTION = 'confusion';

export const LABEL = { discord: 'Chaos Elemental discord', confusion: 'Chaos Elemental confusion' } as const;

export type Attack = 'discord' | 'madness' | 'confusion';
export type DiscordStyle = 'magic' | 'ranged' | 'melee';

export interface ElementalOptions { readonly madness: boolean; readonly confusion: boolean }
export function readOptions(o: EncounterOptions): ElementalOptions {
  return { madness: o[MADNESS_OPTION] !== false, confusion: o[CONFUSION_OPTION] !== false };
}

/**
 * The attack for a roll of 0..8: 0..5 Discord, 6..7 Madness, 8 Confusion (UNVERIFIED weights). Madness needs a free
 * inventory slot [W]; a turned-off or impossible special is a Discord.
 */
export function pickAttack(roll: number, freeSlot: boolean, o: ElementalOptions = { madness: true, confusion: true }): Attack {
  if (roll < CHOICE.discord) return 'discord';
  if (roll < CHOICE.discord + CHOICE.madness) return o.madness && freeSlot ? 'madness' : 'discord';
  return o.confusion ? 'confusion' : 'discord';
}
/** Discord's style for a roll of 0..3: 0..1 magic, 2 ranged, 3 melee (UNVERIFIED weights). */
export function pickStyle(roll: number): DiscordStyle {
  if (roll < STYLE_CHOICE.magic) return 'magic';
  return roll < STYLE_CHOICE.magic + STYLE_CHOICE.ranged ? 'ranged' : 'melee';
}

/** A Confusion in the air. */
export interface PendingConfusion { readonly lands: number }

export interface ElementalState {
  boss: NpcState | null;
  nextAttack: number;
  /** Practice: the next attack. */
  force: Attack | null;
  confusions: PendingConfusion[];
  deathTick: number;
  /** Every attack in order, for tests: [tick, kind, landing tick]. */
  log: [number, Attack, number][];
}

export interface ElementalInstance extends EncounterInstance {
  readonly state: ElementalState;
  /** The boss npc (null once gone). */
  readonly boss: NpcState | null;
  /** Tick of his next attack. */
  readonly nextAttack: number;
  /** The last attack: kind, cast tick and landing tick (null before the first). */
  readonly lastAttack: { readonly kind: Attack; readonly cast: number; readonly lands: number } | null;
}

export function createFight(ctx: EncounterContext): ElementalInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  const s: ElementalState = { boss, nextAttack: ctx.now + FIRST_ATTACK, force: null, confusions: [], deathTick: -1, log: [] };

  const free = (c: EncounterContext, q: Tile): boolean => (c.world.collision.flags(q.x, q.y, q.plane) & Collision.BlockMovementFull) === 0;

  /** Cast seq, cast gfx, flight and sounds; returns the landing tick. The impact gfx waits for `impactAtCast`. */
  function launch(c: EncounterContext, n: NpcState, g: AttackGfx, sound: { cast: number; impact: number }, impactAtCast: boolean): number {
    const target = { ...c.world.player.tile };
    const end = flightEnd(chebyshev(centre(n), target));
    c.playSeq(bossRef, SEQ.cast);
    c.spotAnim(bossRef, g.cast, SPOT_HEIGHT.cast);
    c.projectile({
      spotAnimId: g.travel, source: bossRef, sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start, endCycle: end,
      startHeight: FLIGHT.startHeight, endHeight: FLIGHT.endHeight, slope: FLIGHT.slope, progress: FLIGHT.progress,
    });
    // [R] the impact gfx and sound are sent with the cast, delayed to the flight end, hit or miss.
    if (impactAtCast) c.spotAnim(PLAYER, g.impact, SPOT_HEIGHT.impact, end);
    c.soundAt(n.tile, sound.cast, SOUND_RANGE.cast);
    c.soundAt(target, sound.impact, SOUND_RANGE.impact, end);
    return c.now + landTicks(end);
  }

  function damage(c: EncounterContext, at: number, label: string): void {
    const style = pickStyle(c.world.rng.int(STYLE_CHOICE.of - 1));
    c.queueHitIf({
      source: bossRef, target: PLAYER, style, ...(style === 'melee' ? { meleeType: 'crush' as const } : {}), maxHit: MAX_HIT,
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label,
    }, () => !s.boss || s.boss.dead);
  }

  /** Confusion lands: a random free tile near him, off his footprint (UNVERIFIED). */
  function confuse(c: EncounterContext): void {
    const n = s.boss;
    if (!n || n.dead || c.world.player.dead) return;
    for (let i = 0; i < 50; i++) {
      const q = {
        x: n.tile.x + c.world.rng.int(CONFUSION_RADIUS * 2) - CONFUSION_RADIUS,
        y: n.tile.y + c.world.rng.int(CONFUSION_RADIUS * 2) - CONFUSION_RADIUS,
        plane: n.tile.plane,
      };
      if (!free(c, q) || under(n, q)) continue;
      c.placePlayer(q);
      break;
    }
    c.spotAnim(PLAYER, CONFUSION.impact, SPOT_HEIGHT.impact);
  }

  /** The player stands under him: one random free step that keeps his footprint on open ground (UNVERIFIED). */
  function stepOff(c: EncounterContext, n: NpcState): void {
    const steps = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => ({ x: n.tile.x + dx!, y: n.tile.y + dy!, plane: n.tile.plane }))
      .filter((sw) => {
        for (let i = 0; i < SIZE; i++) for (let j = 0; j < SIZE; j++) if (!free(c, { x: sw.x + i, y: sw.y + j, plane: sw.plane })) return false;
        return true;
      });
    if (steps.length) c.moveNpc(n, steps[c.world.rng.int(steps.length - 1)]!, 'walk');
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
      if (p.dead) return;
      if (under(n, p.tile)) return stepOff(c, n);
      const me = { ...p.tile, size: 1 };
      const area = { ...n.tile, size: SIZE };
      if (c.world.distance(area, me) > RANGE || !c.world.collision.hasLineOfSight(area, me)) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      s.nextAttack = c.now + ATTACK_SPEED;
      const freeSlot = p.inventory.some((x) => x === null);
      const roll = c.world.rng.int(CHOICE.of - 1);
      let a = s.force ?? pickAttack(roll, freeSlot, o);
      if (a === 'madness' && !freeSlot) a = 'discord';
      s.force = null;
      let lands: number;
      if (a === 'discord') {
        lands = launch(c, n, DISCORD, SOUND.discord, true);
        damage(c, lands, LABEL.discord);
      } else if (a === 'madness') {
        // No damage [W, R]. The worn items are not taken off: the encounter API has no unequip (doc, Needs from the engine).
        lands = launch(c, n, MADNESS, SOUND.madness, true);
      } else {
        lands = launch(c, n, CONFUSION, SOUND.confusion, false);
        damage(c, lands, LABEL.confusion);
        s.confusions.push({ lands });
      }
      s.log.push([c.now, a, lands]);
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      c.playSeq(bossRef, SEQ.death);
    },
  };

  return {
    state: s,
    get boss() { return s.boss; },
    get nextAttack() { return s.nextAttack; },
    get lastAttack() {
      const l = s.log.at(-1);
      return l ? { kind: l[1], cast: l[0], lands: l[2] } : null;
    },
    onTickStart(c) {
      const due = s.confusions.filter((q) => q.lands <= c.now);
      s.confusions = s.confusions.filter((q) => q.lands > c.now);
      if (due.length) confuse(c);
    },
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'madness') s.force = 'madness';
      if (id === 'confusion') s.force = 'confusion';
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
    },
  };
}
