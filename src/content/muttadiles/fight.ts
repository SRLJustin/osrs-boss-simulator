// The Muttadiles, Chambers of Xeric, solo normal mode (docs/bosses/muttadiles.md): the small one on land with the large one
// casting from the water, then the large one emerging; both heal at the meat tree below half hp.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile, World } from '../../shared';
import {
  ATTACK_RANGE, ATTACK_SPEED, CRYSTAL, DESPAWN_AFTER_DEATH, EMERGE, FIRST_ATTACK, LOC, MAGIC_FLIGHT, MAX_HIT, MEAT, MELEE_TYPE, NPC,
  SEQ, SOUND, SOUND_DELAY, SOUND_RANGE, SPAWN, SPIT_FLIGHT, SPOT, STOMP_CHANCE, STOMP_DELAY, STYLE_MIN, STYLE_SWITCH_CHANCE,
  TENDRILS, TREE, WATER, flightEnd, landTicks, largeSpawn, prayedMax, smallSpawn, waterSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const TREE_OPTION = 'meatTree';
export const TREE_CHOICES = ['Standing', 'Chopped down'] as const;
export const WATER_OPTION = 'waterMagic';
export const STOMP_OPTION = 'stomp';

export interface MuttOptions { readonly tree: boolean; readonly water: boolean; readonly stomp: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): MuttOptions {
  return { tree: o[TREE_OPTION] !== 'Chopped down', water: o[WATER_OPTION] !== false, stomp: o[STOMP_OPTION] !== false };
}

export type Who = 'small' | 'large' | 'water';
export type Kind = 'melee' | 'ranged' | 'magic' | 'stomp';
/** One attack: the tick it was made and the tick it lands. */
export interface AttackLog { readonly tick: number; readonly land: number; readonly who: Who; readonly kind: Kind }
/** One bite at the meat tree. */
export interface BiteLog { readonly tick: number; readonly who: 'small' | 'large'; readonly heal: number }

/** Per-muttadile meat tree state. */
interface Hunger {
  meals: number;
  /** An attack since the last meal (it must attack once between meals). */
  attacked: boolean;
  /** Tick it set off for the tree, -1 = not going. */
  walkSince: number;
  /** Tick of the first bite of the meal in progress, -1 = not eating. */
  mealStart: number;
}

export interface MuttState {
  small: NpcState | null;
  water: NpcState | null;
  large: NpcState | null;
  treeUp: boolean;
  /** Tick each npc index died. */
  deaths: Map<number, number>;
  /** Tick the small one died, -1 = alive. */
  smallDied: number;
  attacks: AttackLog[];
  bites: BiteLog[];
  /** Tick the land muttadile next attacks. */
  nextAttack: number;
  /** The large one's distance style and how many in a row. */
  style: 'ranged' | 'magic';
  styleCount: number;
  /** Practice: the next melee-reach attack is a stomp; the next volley targets the player. */
  forceStomp: boolean;
  forceVolley: boolean;
}

export interface MuttInstance extends EncounterInstance { readonly state: MuttState }

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });
const treeArea = { ...TREE.tile, size: TREE.size };
const centre = (n: NpcState): Tile => {
  const h = (n.spawn.size - 1) >> 1;
  return { x: n.tile.x + h, y: n.tile.y + h, plane: n.tile.plane };
};
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function under(n: NpcState, p: Tile): boolean {
  const s = n.spawn.size;
  return p.x >= n.tile.x && p.x < n.tile.x + s && p.y >= n.tile.y && p.y < n.tile.y + s;
}

export function createFight(ctx: EncounterContext): MuttInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(SPAWN.player);
  for (const td of TENDRILS) ctx.addLoc({ id: LOC.tendrils, tile: td.tile, shape: 10, rotation: td.rotation });
  ctx.addLoc({ id: LOC.crystal, tile: CRYSTAL, shape: 10, rotation: 0 });
  ctx.addLoc({ id: o.tree ? LOC.treeFull : LOC.treeEmpty, tile: TREE.tile, shape: 10, rotation: 0 });

  const start = ctx.now;
  const s: MuttState = {
    small: null, water: null, large: null, treeUp: o.tree, deaths: new Map(), smallDied: -1, attacks: [], bites: [],
    nextAttack: ctx.now + FIRST_ATTACK, style: 'ranged', styleCount: 0, forceStomp: false, forceVolley: false,
  };
  const hunger = new Map<number, Hunger>();
  const hungerOf = (n: NpcState): Hunger => {
    let h = hunger.get(n.index);
    if (!h) hunger.set(n.index, (h = { meals: 0, attacked: false, walkSince: -1, mealStart: -1 }));
    return h;
  };

  s.small = ctx.spawnNpc(smallSpawn());
  ctx.setTarget(s.small, PLAYER);
  ctx.face(s.small, PLAYER);
  s.water = ctx.spawnNpc(waterSpawn());

  function log(c: EncounterContext, who: Who, kind: Kind, land: number) {
    s.attacks.push({ tick: c.now, land, who, kind });
  }

  function spit(n: NpcState, c: EncounterContext, who: 'small' | 'large') {
    const end = flightEnd(SPIT_FLIGHT.base[who], SPIT_FLIGHT.perTile, cheb(centre(n), c.world.player.tile));
    const at = c.now + landTicks(end);
    const max = who === 'small' ? MAX_HIT.smallRanged : MAX_HIT.largeRanged;
    c.playSeq(refOf(n), SEQ.bark);
    c.soundAt(centre(n), SOUND.spit, SOUND_RANGE.spit);
    c.projectile({
      spotAnimId: SPOT.spit, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: SPIT_FLIGHT.start, endCycle: end,
      startHeight: SPIT_FLIGHT.startHeight[who], endHeight: SPIT_FLIGHT.endHeight, slope: SPIT_FLIGHT.slope, progress: SPIT_FLIGHT.progress[who],
    });
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'ranged', maxHit: max, prayed: { minHit: 0, maxHit: prayedMax(max) },
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Muttadile ranged',
    });
    log(c, who, 'ranged', at);
  }

  /** A magic ball from the large one, on land (seq 7422) or from the water (no seq). */
  function magic(n: NpcState, c: EncounterContext, who: 'large' | 'water') {
    const end = flightEnd(MAGIC_FLIGHT.base, MAGIC_FLIGHT.perTile, cheb(centre(n), c.world.player.tile));
    const at = c.now + landTicks(end);
    const max = who === 'large' ? MAX_HIT.largeMagic : MAX_HIT.water;
    if (who === 'large') c.playSeq(refOf(n), SEQ.lazor);
    c.soundAt(centre(n), SOUND.magic, who === 'large' ? SOUND_RANGE.magicLand : SOUND_RANGE.magicWater, SOUND_DELAY.magic);
    c.projectile({
      spotAnimId: SPOT.magic, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: MAGIC_FLIGHT.start, endCycle: end,
      startHeight: MAGIC_FLIGHT.startHeight, endHeight: MAGIC_FLIGHT.endHeight, slope: MAGIC_FLIGHT.slope, progress: MAGIC_FLIGHT.progress,
    });
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'magic', maxHit: max, prayed: { minHit: 0, maxHit: prayedMax(max) },
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Muttadile magic',
    });
    log(c, who, 'magic', at);
  }

  function bite(n: NpcState, c: EncounterContext, who: 'small' | 'large') {
    c.playSeq(refOf(n), SEQ.bite);
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'melee', meleeType: MELEE_TYPE, maxHit: who === 'small' ? MAX_HIT.smallMelee : MAX_HIT.largeMelee,
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Muttadile melee',
    });
    log(c, who, 'melee', c.now);
  }

  /** The stomp hits whoever is in melee reach on the attack tick, a tick later. In reach is checked once (UNVERIFIED). */
  function stomp(n: NpcState, c: EncounterContext) {
    const at = c.now + STOMP_DELAY;
    c.playSeq(refOf(n), SEQ.slam);
    c.soundAt(centre(n), SOUND.stomp, SOUND_RANGE.stomp, SOUND_DELAY.stomp);
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'melee', meleeType: MELEE_TYPE, maxHit: MAX_HIT.stomp,
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Muttadile stomp',
    });
    log(c, 'large', 'stomp', at);
  }

  /** The large one's distance attack: stay on a style for STYLE_MIN, then maybe switch. */
  function distance(n: NpcState, c: EncounterContext) {
    if (s.styleCount >= STYLE_MIN && c.world.rng.next() < STYLE_SWITCH_CHANCE) {
      s.style = s.style === 'ranged' ? 'magic' : 'ranged';
      s.styleCount = 0;
    }
    s.styleCount++;
    if (s.style === 'ranged') spit(n, c, 'large');
    else magic(n, c, 'large');
  }

  /** Meat tree: true while the muttadile is walking to it or eating (no attacks then). */
  function feed(n: NpcState, c: EncounterContext): boolean {
    const h = hungerOf(n);
    if (h.mealStart >= 0) {
      const k = c.now - h.mealStart;
      if (k < 0) return true;
      if (k < MEAT.bites) {
        const heal = Math.floor(n.maxHp * MEAT.healFraction);
        c.playSeq(refOf(n), SEQ.bite);
        c.heal(n, heal, true);
        s.bites.push({ tick: c.now, who: n.spawn.npcId === NPC.small ? 'small' : 'large', heal });
        return true;
      }
      h.mealStart = -1;
      c.face(n, PLAYER);
      return false;
    }
    const hungry = s.treeUp && h.meals < MEAT.meals && n.hp < n.maxHp * MEAT.below && (h.meals === 0 || h.attacked);
    if (h.walkSince < 0 && !hungry) return false;
    if (h.walkSince < 0) h.walkSince = c.now;
    if (!s.treeUp || c.now - h.walkSince >= MEAT.giveUp) {
      // Chopped down on the way, or it gave up: that meal is spent (UNVERIFIED).
      h.walkSince = -1;
      h.meals++;
      h.attacked = false;
      c.face(n, PLAYER);
      return false;
    }
    c.faceTile(n, { x: TREE.tile.x, y: TREE.tile.y, plane: TREE.tile.plane });
    if (!c.world.inMeleeRange(footprint(n), treeArea)) {
      c.stepToward(n, TREE.tile);
      return true;
    }
    // At the tree: the first bite is the next tick [GM1 arrives 628, bites 629].
    h.walkSince = -1;
    h.mealStart = c.now + 1;
    h.meals++;
    h.attacked = false;
    s.nextAttack = h.mealStart + MEAT.attackAfter;
    return true;
  }

  function landController(who: 'small' | 'large'): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now === (s.deaths.get(n.index) ?? -1) + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
          return;
        }
        const p = c.world.player;
        if (p.dead) return;
        if (feed(n, c)) return;
        if (under(n, p.tile)) return;
        const me = footprint(n);
        const pa = playerArea(c.world);
        const melee = c.world.inMeleeRange(me, pa);
        const reach = melee || (c.world.distance(me, pa) <= ATTACK_RANGE && c.world.collision.hasLineOfSight(me, pa));
        if (!reach) {
          c.stepToward(n, p.tile);
          return;
        }
        if (c.now < s.nextAttack) return;
        s.nextAttack = c.now + ATTACK_SPEED;
        hungerOf(n).attacked = true;
        c.face(n, PLAYER);
        if (who === 'small') {
          if (melee) bite(n, c, 'small');
          else spit(n, c, 'small');
          return;
        }
        if (melee) {
          const stompIt = s.forceStomp || (o.stomp && c.world.rng.next() < STOMP_CHANCE);
          s.forceStomp = false;
          if (stompIt) stomp(n, c);
          else bite(n, c, 'large');
          return;
        }
        distance(n, c);
      },
      onHit(n, _damage, _before, c) {
        if (n.hp <= 0) return;
        const h = hungerOf(n);
        if (h.mealStart >= 0 || s.attacks.at(-1)?.tick === c.now) return;
        c.playSeq(refOf(n), SEQ.defend);
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        c.playSeq(refOf(n), SEQ.death);
        if (who === 'small') s.smallDied = c.now;
      },
    };
  }

  /** The submerged one: magic volleys until it emerges, then the 5 steps south and the form change. */
  const waterController: NpcController = {
    tick(n, c) {
      const d = s.smallDied;
      const emerging = d >= 0 && c.now >= d + EMERGE.start;
      const p = c.world.player;
      const volley = c.now >= start + WATER.first && (c.now - start - WATER.first) % WATER.period === 0;
      if (volley && o.water && !p.dead && (d < 0 || c.now <= d + EMERGE.start)) {
        const forced = s.forceVolley;
        s.forceVolley = false;
        if (forced || c.world.rng.next() < WATER.chance) magic(n, c, 'water');
      }
      if (!emerging) return;
      const step = c.now - (d + EMERGE.start);
      if (step === 0) c.playSeq(refOf(n), SEQ.emerge);
      if (step < EMERGE.steps) {
        c.moveNpc(n, { x: n.tile.x, y: n.tile.y - 1, plane: n.tile.plane }, 'teleport');
        return;
      }
      emerge(n, c);
    },
  };

  function emerge(n: NpcState, c: EncounterContext) {
    const tile = n.tile;
    c.despawnNpc(n);
    s.water = null;
    const l = c.spawnNpc(largeSpawn(tile, 0));
    s.large = l;
    c.setTarget(l, PLAYER);
    c.face(l, PLAYER);
    s.nextAttack = c.now + EMERGE.firstAttack;
    controllers.set(l.index, landController('large'));
  }

  const controllers = new Map<number, NpcController>([
    [s.small.index, landController('small')],
    [s.water.index, waterController],
  ]);

  function chop(c: EncounterContext) {
    if (!s.treeUp) return;
    s.treeUp = false;
    c.addLoc({ id: LOC.treeEmpty, tile: TREE.tile, shape: 10, rotation: 0 });
  }

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.large ? s.deaths.get(s.large.index) : undefined;
      return d !== undefined && c.now >= d + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(SPAWN.player);
      if (id === 'large' && !s.large) {
        if (s.small && !s.small.dead) {
          c.despawnNpc(s.small);
          s.deaths.set(s.small.index, c.now);
        }
        if (s.water) emerge(s.water, c);
        s.smallDied = c.now;
      }
      if (id === 'chop') chop(c);
      if (id === 'hungry') {
        const n = s.large ?? s.small;
        if (n && !n.dead) c.setNpcHp(n, Math.floor(n.maxHp * 0.4));
      }
      if (id === 'stomp') s.forceStomp = true;
      if (id === 'volley') s.forceVolley = true;
    },
  };
}
