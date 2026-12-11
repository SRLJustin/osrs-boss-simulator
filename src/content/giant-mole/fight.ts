// The Giant Mole in the Mole Hole (docs/bosses/giant-mole.md): a crush swipe, the burrow (dig away under 50% hp and come
// up elsewhere in the lair, sometimes throwing mud that puts out an open light), the lair's darkness and its baby moles.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  AREA_SOUND, AREA_SOUND_RANGE, ATTACK_SPEED, BABY_TILES, BURROW_AFTER_HIT, BURROW_ONE_IN, DARK, DARK_TEXT, DESPAWN_AFTER_DEATH,
  HIT_DELAY, MAX_HIT, MUD, PLANE, PLAYER_START, RETALIATION_DELAY, SEQ, SOUND, SPLAT_ONE_IN, SPLAT_REACH, SPOT,
  SURFACE_AFTER_BURROW, SURFACE_MIN_DISTANCE, SURFACE_SPOTS, WANDER_ONE_IN, WANDER_RANGE, babySpawn, burrowWindow, moleSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const LIGHT_OPTION = 'light';
export const LIGHTS = ['Covered', 'Open'] as const;
export const BURROW_OPTION = 'burrow';
export const BABIES_OPTION = 'babyMoles';

export interface MoleOptions { readonly openLight: boolean; readonly burrow: boolean; readonly babies: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): MoleOptions {
  return { openLight: o[LIGHT_OPTION] === 'Open', burrow: o[BURROW_OPTION] !== false, babies: o[BABIES_OPTION] !== false };
}

export interface Burrow { readonly tick: number; readonly from: Tile; readonly to: Tile; readonly splat: boolean }

export interface MoleState {
  readonly mole: NpcState;
  readonly babies: NpcState[];
  /** Fighting the player (set by a hit landing, cleared by a burrow). */
  engaged: boolean;
  nextAttack: number;
  /** Ticks of each swipe. */
  readonly attacks: number[];
  readonly burrows: Burrow[];
  /** Tick she digs (the tick after the hit that set it off), -1 = none pending. */
  burrowAt: number;
  /** Tick she comes up, -1 = above ground. */
  surfaceAt: number;
  /** Where she is digging to while underground (a helper may point at it), null above ground. */
  burrowTo: Tile | null;
  deathTick: number;
  /** The player's open light was put out at this tick, -1 = lit (or covered). */
  darkSince: number;
}

export interface MoleInstance extends EncounterInstance { readonly state: MoleState }

const centreOf = (n: NpcState): Tile => ({ x: n.tile.x + 1, y: n.tile.y + 1, plane: PLANE });
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Player tile inside her footprint: she cannot swipe from there. */
function under(n: NpcState, p: Tile): boolean {
  const s = n.spawn.size;
  return p.x >= n.tile.x && p.x < n.tile.x + s && p.y >= n.tile.y && p.y < n.tile.y + s;
}

/** A random-walk controller: a new target within `range` of `anchor()` with chance 1 in `oneIn` per idle tick. */
function wanderer(anchor: () => Tile, range: number, oneIn: number) {
  let to: Tile | null = null;
  return {
    reset() { to = null; },
    step(n: NpcState, c: EncounterContext) {
      if (to && (to.x !== n.tile.x || to.y !== n.tile.y) && c.stepToward(n, to)) return;
      to = null;
      if (c.world.rng.int(oneIn - 1) !== 0) return;
      const a = anchor();
      to = { x: a.x + c.world.rng.int(range * 2) - range, y: a.y + c.world.rng.int(range * 2) - range, plane: PLANE };
    },
  };
}

export function createFight(ctx: EncounterContext): MoleInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const mole = ctx.spawnNpc(moleSpawn());
  const me = refOf(mole);
  const babies = o.babies ? BABY_TILES.map(([id, tile]) => ctx.spawnNpc(babySpawn(id, tile))) : [];
  const s: MoleState = {
    mole, babies, engaged: false, nextAttack: ctx.now, attacks: [], burrows: [], burrowAt: -1, surfaceAt: -1, burrowTo: null,
    deathTick: -1, darkSince: -1,
  };
  /** Where she last came up; she wanders round it until hit (she stands at her spawn). */
  let anchor: Tile | null = null;
  const wander = wanderer(() => anchor ?? mole.tile, WANDER_RANGE, WANDER_ONE_IN);
  /** Style of the hit about to land (modifyIncoming runs just before onHit): poison is typeless. */
  let incomingStyle = '';

  function mud(c: EncounterContext, n: NpcState): void {
    const centre = centreOf(n);
    const sides = [[0, -1], [0, 1], [1, 0], [-1, 0]] as const;
    const [hx, hy] = sides[c.world.rng.int(sides.length - 1)]!;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        c.mapAnim({ x: centre.x + hx + dx, y: centre.y + hy + dy, plane: PLANE }, dx === 0 && dy === 0 ? SPOT.hole : SPOT.mudCloud, 0);
      }
    }
    for (let i = 0; i < MUD.splats; i++) {
      let to: Tile;
      do {
        to = { x: n.tile.x + c.world.rng.int(MUD.reach * 2) - MUD.reach, y: n.tile.y + c.world.rng.int(MUD.reach * 2) - MUD.reach, plane: PLANE };
      } while (to.x === centre.x && to.y === centre.y);
      const start = c.world.rng.int(MUD.startMax);
      // 10 cycles per tile past the first; a 1-tile throw (0 in the game) gets 1 cycle so it still draws.
      const flight = Math.max(1, MUD.cyclesPerTile * (cheb(to, centre) - 1));
      c.projectileToTile({
        spotAnimId: SPOT.mudSplat, source: { kind: 'npc', index: -1 }, sourceTile: centre, targetTile: to,
        startCycle: start, endCycle: start + flight, startHeight: 0, endHeight: 0, slope: c.world.rng.int(MUD.slopeMax), progress: 0,
      });
    }
  }

  function dig(c: EncounterContext, n: NpcState): void {
    s.burrowAt = -1;
    c.playSeq(me, SEQ.burrowDown);
    c.soundAt(n.tile, AREA_SOUND.burrow, AREA_SOUND_RANGE);
    mud(c, n);
    const p = c.world.player;
    const near = c.world.distance({ ...n.tile, size: n.spawn.size }, { ...p.tile, size: 1 }) <= SPLAT_REACH;
    const splat = near && !p.dead && c.world.rng.int(SPLAT_ONE_IN - 1) === 0;
    if (splat) {
      c.sound(SOUND.splat);
      if (o.openLight && s.darkSince < 0) {
        s.darkSince = c.now;
        c.message(DARK_TEXT.out);
      }
    }
    const spots = SURFACE_SPOTS.filter((q) => cheb(q, n.tile) >= SURFACE_MIN_DISTANCE);
    const to = spots[c.world.rng.int(spots.length - 1)]!;
    s.burrows.push({ tick: c.now, from: n.tile, to, splat });
    s.burrowTo = to;
    s.surfaceAt = c.now + SURFACE_AFTER_BURROW;
    s.engaged = false;
    wander.reset();
    c.setTarget(n, null);
    c.face(n, null);
    c.setNpcAttackable(n, false);
  }

  function surface(c: EncounterContext, n: NpcState): void {
    const to = s.burrowTo!;
    s.surfaceAt = -1;
    s.burrowTo = null;
    anchor = to;
    c.moveNpc(n, to, 'teleport');
    c.playSeq(me, SEQ.burrowUp);
    c.mapAnim({ x: to.x + 1, y: to.y + 1, plane: PLANE }, SPOT.holeUp, 0);
    c.soundAt(to, AREA_SOUND.surface, AREA_SOUND_RANGE);
    c.setNpcAttackable(n, true);
  }

  function swipe(c: EncounterContext): void {
    c.playSeq(me, SEQ.attack);
    c.sound(SOUND.attack);
    c.queueHit({
      source: me, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT,
      prayerTick: c.now + HIT_DELAY, applyTick: c.now + HIT_DELAY, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Giant Mole swipe',
    });
    s.attacks.push(c.now);
    s.nextAttack = c.now + ATTACK_SPEED;
  }

  const moleController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      if (s.burrowAt === c.now) {
        dig(c, n);
        return;
      }
      if (s.surfaceAt >= 0) {
        if (c.now >= s.surfaceAt) surface(c, n);
        return;
      }
      if (s.burrowAt >= 0) return;
      const p = c.world.player;
      if (!s.engaged) {
        if (anchor) wander.step(n, c);
        return;
      }
      if (p.dead) return;
      const area = () => ({ ...n.tile, size: n.spawn.size });
      const pa = { ...p.tile, size: 1 };
      if (!c.world.inMeleeRange(area(), pa) && !under(n, p.tile)) c.stepToward(n, p.tile);
      // She swipes on the tick she steps into reach (R t133, t176, t295).
      if (c.world.inMeleeRange(area(), pa) && c.now >= s.nextAttack) swipe(c);
    },
    modifyIncoming(_n, hit) {
      incomingStyle = hit.style;
      return hit.damage;
    },
    onHit(n, _damage, _before, c, source) {
      c.sound(SOUND.hurt);
      if (n.hp <= 0) return;
      if (s.attacks.at(-1) !== c.now) c.playSeq(me, SEQ.block);
      if (source.kind !== 'player' || incomingStyle === 'typeless' || s.burrowAt >= 0 || s.surfaceAt >= 0) return;
      if (o.burrow && burrowWindow(n.hp) && c.world.rng.int(BURROW_ONE_IN - 1) === 0) {
        s.burrowAt = c.now + BURROW_AFTER_HIT;
        s.engaged = false;
        c.face(n, null);
        return;
      }
      if (!s.engaged) {
        s.engaged = true;
        s.nextAttack = Math.max(s.nextAttack, c.now + RETALIATION_DELAY);
        wander.reset();
        c.setTarget(n, PLAYER);
        c.face(n, PLAYER);
      }
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      s.burrowAt = -1;
      c.playSeq(me, SEQ.death);
      c.sound(SOUND.death);
    },
  };

  const controllers = new Map<number, NpcController>([[mole.index, moleController]]);
  for (const b of babies) {
    const home = b.tile;
    const w = wanderer(() => home, 3, 8);
    controllers.set(b.index, { tick: (n, c) => w.step(n, c) });
  }

  function practice(id: string, c: EncounterContext): void {
    if (id === 'start') c.placePlayer(PLAYER_START);
    if (id === 'half' && !mole.dead) c.setNpcHp(mole, Math.min(mole.hp, 100));
    if (id === 'burrow' && !mole.dead && s.surfaceAt < 0) s.burrowAt = c.now + BURROW_AFTER_HIT;
    if (id === 'relight' && s.darkSince >= 0) {
      s.darkSince = -1;
      c.message('You light your light source.');
    }
  }

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      if (s.darkSince < 0 || c.world.player.dead) return;
      const d = c.now - s.darkSince;
      if (d === DARK.warnAfter) c.message(DARK_TEXT.warn);
      if (d === DARK.swarmAfter) c.message(DARK_TEXT.swarm);
      if (d >= DARK.swarmAfter && (d - DARK.swarmAfter) % DARK.insectSpeed === 0) {
        c.queueHit({
          source: { kind: 'npc', index: -1 }, target: PLAYER, style: 'typeless', minHit: DARK.damage, maxHit: DARK.damage, prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Biting insects',
        });
      }
    },
    onPacket(packet, c) {
      if (s.darkSince < 0 || (packet.kind !== 'opnpc' && packet.kind !== 'cast')) return false;
      c.message(DARK_TEXT.noAttack);
      return true;
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice,
  };
}
