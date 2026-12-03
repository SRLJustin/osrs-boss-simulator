// The running Jad fight: Jad's controller, the Yt-HurKot controllers and the instance (docs/bosses/jad.md 10).

import { attackColor, PRAYER_HELPER_OPTION, type ActorRef, type Area, type CombatStyle, type EncounterContext, type EncounterInstance, type NpcController, type NpcState, type OverlayItem, type Tile, type World } from '../../shared';
import {
  ATTACK_RANGE, ATTACK_SPEED, DESPAWN_AFTER_DEATH, FIRST_ATTACK, HEAL_AMOUNT, HEAL_EVERY, HEAL_SPOT_HEIGHT, HEALER_BOXES,
  HEALER_COUNT, HEALER_DESPAWN_AFTER_DEATH, HEALER_FIRST_ATTACK, HEALER_GIVE_UP, HEALER_HP, HEALER_MAX_HIT, HEALER_SEQ, HEALERS_DESPAWN_AFTER_JAD,
  LAUNCH_HEIGHT, MAGIC_PROJECTILES, MAX_HIT, MELEE_SPEED, PLAYER_START, PRAYER_ICON, PRAYER_ICON_OFFSET, PROJ, RANGED_HIT, RANGED_IMPACT_DELAY, READ_OFFSET,
  SEQ, SMASH_HEIGHT, SOUND, SPAWNS, SPOT, STYLE_COLOUR, healerSpawn, jadSpawn, magicHitDelay,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const areaOf = (n: NpcState): Area => ({ ...n.tile, size: n.spawn.size });
const playerArea = (ctx: EncounterContext): Area => ({ ...ctx.world.player.tile, size: 1 });

type Ranged = 'magic' | 'ranged';

interface JadState {
  nextAttack: number;
  pending: { tick: number; style: Ranged } | null;
  lastAttack: number;
  lastSeq: number;
  healersSpawned: boolean;
  deathTick: number;
  /** Practice "force" for the next attack only. */
  forced: Ranged | null;
}

interface HealerState {
  /** Its spawn box in HEALER_BOXES. */
  box: number;
  fighting: boolean;
  /** Ticks in a row a fighting healer was out of melee reach of the player, counted only once it has reached the player. */
  outOfReach: number;
  /** Reached the player since it was tagged; the walk over never counts toward giving up. */
  reached: boolean;
  nextHeal: number;
  nextAttack: number;
  deathTick: number;
}

/** Option values the fight reads (ids from the encounter info). */
export interface JadFightOptions {
  readonly attacks: boolean;
  readonly healers: boolean;
  readonly spawn: string;
  readonly style: 'Random' | 'Magic' | 'Ranged';
  readonly prayerHelper: boolean;
  readonly ticksJad: boolean;
  readonly prayerJad: boolean;
}

/** The helper tick colour on Jad: white, the coming attack's style colour on 1 and 8. */
export function jadTickColour(style: keyof typeof STYLE_COLOUR | null, ticks: number): string {
  return style && (ticks === 1 || ticks === 8) ? STYLE_COLOUR[style] : '#ffffff';
}

export function readOptions(o: EncounterContext['options']): JadFightOptions {
  const style = o.style === 'Magic' || o.style === 'Ranged' ? o.style : 'Random';
  return {
    attacks: o.jadAttacks !== false, healers: o.healers !== false, spawn: typeof o.spawn === 'string' ? o.spawn : 'Centre', style,
    prayerHelper: o[PRAYER_HELPER_OPTION] !== false, ticksJad: o.ovTicksJad !== false,
    prayerJad: o.ovPrayerJad !== false,
  };
}

/** Length of a seq in whole ticks from its def, or fallback when the def is not loaded. */
function seqTicks(ctx: EncounterContext, seqId: number, fallback: number): number {
  const def = ctx.assets.seq(seqId);
  if (!def || def.frameLengths.length === 0) return fallback;
  let cycles = 0;
  for (const l of def.frameLengths) cycles += l;
  return Math.ceil(cycles / 30);
}

/** Nearest tile of an npc footprint to a point (the step target toward a large npc). */
function nearestTileOf(n: NpcState, p: Tile): Tile {
  const s = n.spawn.size;
  return { x: Math.min(Math.max(p.x, n.tile.x), n.tile.x + s - 1), y: Math.min(Math.max(p.y, n.tile.y), n.tile.y + s - 1), plane: n.tile.plane };
}

export function createFight(ctx: EncounterContext): EncounterInstance {
  const opts = readOptions(ctx.options);
  const names = Object.keys(SPAWNS);
  const spawnName = opts.spawn in SPAWNS ? opts.spawn : names[ctx.world.rng.int(names.length - 1)]!;
  ctx.placePlayer(PLAYER_START);
  const jad = ctx.spawnNpc(jadSpawn(SPAWNS[spawnName]!));
  ctx.setTarget(jad, PLAYER);
  ctx.face(jad, PLAYER);
  const js: JadState = { nextAttack: ctx.now + FIRST_ATTACK, pending: null, lastAttack: -100, lastSeq: SEQ.magic, healersSpawned: false, deathTick: -1, forced: null };
  const healers = new Map<number, HealerState>();
  let killed = false;
  let jadGoneTick = -1;

  // ---- Jad ----

  const chooseStyle = (inReach: boolean): CombatStyle => {
    const forced = js.forced ?? (opts.style === 'Magic' ? 'magic' : opts.style === 'Ranged' ? 'ranged' : null);
    js.forced = null;
    if (forced) return forced;
    // Melee only in reach; its chance there is UNVERIFIED (jad.md 5), so the three are uniform.
    if (inReach) return (['melee', 'magic', 'ranged'] as const)[ctx.world.rng.int(2)]!;
    return ctx.world.rng.int(1) === 0 ? 'magic' : 'ranged';
  };

  /** T+3: send the fireball or rock and queue the hit; the engine reads prayer after this tick's packets. */
  const launch = (n: NpcState, style: Ranged, c: EncounterContext): void => {
    const p = c.world.player;
    if (p.dead) return;
    const jadRef = refOf(n);
    if (style === 'magic') {
      const from: Tile = { x: n.tile.x + 2, y: n.tile.y + 2, plane: n.tile.plane };
      const d = Math.max(Math.abs(p.tile.x - from.x), Math.abs(p.tile.y - from.y));
      c.spotAnim(jadRef, SPOT.magicLaunch, LAUNCH_HEIGHT);
      for (const pr of MAGIC_PROJECTILES) {
        c.projectile({ spotAnimId: pr.id, source: jadRef, sourceTile: from, target: PLAYER, startCycle: pr.start, endCycle: pr.endBase + 8 * d, ...PROJ });
      }
      c.spotAnim(PLAYER, SPOT.impact, 0, 2 + 8 * d); // height UNVERIFIED
      c.sound(SOUND.magicLaunch);
      c.sound(SOUND.rangedLand, 2 + 8 * d);
      c.queueHit(hitSpec(n, 'magic', c.now, c.now + magicHitDelay(d)));
    } else {
      c.mapAnim(p.tile, SPOT.rockSmash, SMASH_HEIGHT);
      c.spotAnim(PLAYER, SPOT.impact, 0, RANGED_IMPACT_DELAY); // height UNVERIFIED
      c.sound(SOUND.rangedLand);
      c.queueHit(hitSpec(n, 'ranged', c.now, c.now - READ_OFFSET + RANGED_HIT));
    }
  };

  const hitSpec = (n: NpcState, style: CombatStyle, prayerTick: number, applyTick: number) => ({
    source: refOf(n),
    target: PLAYER,
    style,
    ...(style === 'melee' ? { meleeType: 'stab' as const } : {}), // wiki: Stab
    maxHit: style === 'melee' ? MAX_HIT.melee : style === 'ranged' ? MAX_HIT.ranged : MAX_HIT.magic,
    prayerTick,
    applyTick,
    accuracy: 'roll' as const,
    blockedByPrayer: true,
    capped: true,
    label: `TzTok-Jad ${style}`,
  });

  const jadController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === js.deathTick + DESPAWN_AFTER_DEATH) {
          c.despawnNpc(n);
          jadGoneTick = c.now;
        }
        return;
      }
      // Healed back to full: the next hit under 150 brings the dead healers back (wiki TzTok-Jad, Yt-HurKot;
      // never recorded).
      if (js.healersSpawned && n.hp >= n.maxHp) js.healersSpawned = false;
      if (js.pending && c.now >= js.pending.tick) {
        launch(n, js.pending.style, c);
        js.pending = null;
      }
      const p = c.world.player;
      if (!opts.attacks || p.dead) return;
      const me = areaOf(n);
      const them = playerArea(c);
      const d = c.world.distance(me, them);
      const canAttack = d > 0 && d <= ATTACK_RANGE && c.world.collision.hasLineOfSight(me, them);
      if (!canAttack) {
        // Relocation rule UNVERIFIED (jad.md 7): the engine's naive step toward the player.
        if (!js.pending) c.stepToward(n, p.tile);
        return;
      }
      if (c.now < js.nextAttack) return;
      const style = chooseStyle(c.world.inMeleeRange(me, them));
      js.lastAttack = c.now;
      js.lastSeq = style === 'melee' ? SEQ.melee : style === 'magic' ? SEQ.magic : SEQ.ranged;
      if (style === 'melee') {
        c.playSeq(refOf(n), SEQ.melee);
        c.sound(SOUND.melee);
        c.queueHit(hitSpec(n, 'melee', c.now, c.now));
        js.nextAttack = c.now + MELEE_SPEED;
        return;
      }
      const ranged = style as Ranged;
      c.playSeq(refOf(n), ranged === 'magic' ? SEQ.magic : SEQ.ranged);
      if (ranged === 'magic') c.sound(SOUND.magicCast);
      js.pending = { tick: c.now + READ_OFFSET, style: ranged };
      js.nextAttack = c.now + ATTACK_SPEED;
    },
    onHit(n, _dmg, hpBefore, c, source) {
      if (source.kind === 'player') c.sound(SOUND.hurt);
      if (opts.healers && !js.healersSpawned && hpBefore < HEALER_HP && n.hp > 0) spawnHealers(c);
      if (n.hp > 0 && c.now >= js.lastAttack + seqTicks(c, js.lastSeq, 4)) c.playSeq(refOf(n), SEQ.block);
    },
    onDeath(n, c) {
      killed = true;
      js.pending = null;
      js.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.death);
      c.sound(SOUND.death);
    },
  };

  // ---- Healers ----

  const spawnHealers = (c: EncounterContext): void => {
    js.healersSpawned = true;
    // A respawn after a full heal tops the healers up to four, one per box that lost its own.
    const alive = new Set<number>();
    for (const [index, hs] of healers) if (hs.deathTick < 0 && c.world.npc(index)) alive.add(hs.box);
    HEALER_BOXES.forEach((b, box) => {
      if (alive.has(box) || alive.size >= HEALER_COUNT) return;
      // Jitter inside each box is UNVERIFIED (jad.md 6.2): uniform.
      const tile: Tile = { x: b.x0 + c.world.rng.int(b.x1 - b.x0), y: b.y0 + c.world.rng.int(b.y1 - b.y0), plane: 0 };
      const h = c.spawnNpc(healerSpawn(tile));
      c.face(h, refOf(jad));
      healers.set(h.index, { box, fighting: false, outOfReach: 0, reached: false, nextHeal: c.now + 1, nextAttack: 0, deathTick: -1 });
    });
  };

  /** A fighting healer's heal: the most hurt live Yt-HurKot touching it, itself included (jad.md 6.3). */
  const hurtHealerNear = (n: NpcState, c: EncounterContext): NpcState | null => {
    let best: NpcState | null = null;
    for (const o of c.world.npcs) {
      if (o.dead || !healers.has(o.index) || o.hp >= o.maxHp || c.world.distance(areaOf(n), areaOf(o)) > 1) continue;
      if (!best || o.maxHp - o.hp > best.maxHp - best.hp) best = o;
    }
    return best;
  };

  const healerController = (hs: HealerState): NpcController => ({
    tick(n, c) {
      if (n.dead) {
        if (c.now === hs.deathTick + HEALER_DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      const j = c.world.npc(jad.index);
      if (hs.fighting && (c.world.player.dead || hs.outOfReach >= HEALER_GIVE_UP)) {
        // Lost interest: back to healing Jad (3276 t18869).
        hs.fighting = false;
        hs.outOfReach = 0;
        hs.reached = false;
        c.setTarget(n, null);
        if (j) c.face(n, refOf(j));
      }
      if (hs.fighting) {
        let attacked = false;
        if (c.world.inMeleeRange(areaOf(n), playerArea(c))) {
          hs.outOfReach = 0;
          hs.reached = true;
          if (c.now >= hs.nextAttack) {
            c.playSeq(refOf(n), HEALER_SEQ.attack);
            c.queueHit({
              source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: HEALER_MAX_HIT,
              prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Yt-HurKot melee',
            });
            hs.nextAttack = c.now + HEAL_EVERY;
            attacked = true;
          }
        } else {
          if (hs.reached) hs.outOfReach++;
          c.stepToward(n, c.world.player.tile);
        }
        // Still on its 4-tick heal cycle, but never on Jad while it fights the player.
        if (c.now >= hs.nextHeal) {
          const o = hurtHealerNear(n, c);
          if (o) {
            if (!attacked) c.playSeq(refOf(n), HEALER_SEQ.heal);
            c.spotAnim(refOf(o), SPOT.heal, HEAL_SPOT_HEIGHT);
            c.heal(o, HEAL_AMOUNT, true);
            hs.nextHeal = c.now + HEAL_EVERY;
          }
        }
        return;
      }
      if (!j || j.dead) return;
      if (c.world.distance(areaOf(n), areaOf(j)) > 1) c.stepToward(n, nearestTileOf(j, n.tile));
      // Heals on the tick it steps onto Jad's edge too (3276 t18872).
      if (c.now >= hs.nextHeal && c.world.distance(areaOf(n), areaOf(j)) <= 1) {
        c.playSeq(refOf(n), HEALER_SEQ.heal);
        c.spotAnim(refOf(j), SPOT.heal, HEAL_SPOT_HEIGHT);
        c.heal(j, HEAL_AMOUNT, false);
        hs.nextHeal = c.now + HEAL_EVERY;
      }
    },
    onHit(n, _dmg, _before, c, source) {
      if (!hs.fighting && source.kind === 'player') {
        hs.fighting = true;
        c.face(n, source);
        c.setTarget(n, source);
        hs.nextAttack = c.now + HEALER_FIRST_ATTACK;
      }
      if (n.hp > 0) c.playSeq(refOf(n), HEALER_SEQ.block);
    },
    onDeath(n, c) {
      hs.deathTick = c.now;
      c.playSeq(refOf(n), HEALER_SEQ.death);
    },
  });
  const healerControllers = new Map<number, NpcController>();

  return {
    onTickStart(c) {
      if (jadGoneTick >= 0 && c.now === jadGoneTick + HEALERS_DESPAWN_AFTER_JAD) {
        for (const n of c.world.npcs) if (healers.has(n.index)) c.despawnNpc(n);
      }
    },
    controller(n) {
      if (n.index === jad.index) return jadController;
      const hs = healers.get(n.index);
      if (!hs) return undefined;
      let ctl = healerControllers.get(n.index);
      if (!ctl) healerControllers.set(n.index, (ctl = healerController(hs)));
      return ctl;
    },
    status: () => (killed ? 'won' : 'running'),
    overlay(w: World): readonly OverlayItem[] {
      // Ticks on Jad and the prayer helper; 1 = the last tick to switch (prayer is read on js.pending.tick).
      if (killed || jad.dead) return [];
      const p = js.pending;
      const ticks = p ? p.tick - w.tick : js.nextAttack - w.tick;
      if (ticks <= 0) return [];
      const out: OverlayItem[] = [];
      if (opts.ticksJad) out.push({ kind: 'actorText', actor: jad.key, text: String(ticks), color: jadTickColour(p ? p.style : null, ticks), dy: 0 });
      // The prayer for the attack he winds up, by his feet.
      if (p && opts.prayerJad) out.push({ kind: 'actorIcon', actor: jad.key, sprite: PRAYER_ICON[p.style], ...PRAYER_ICON_OFFSET });
      if (p && opts.prayerHelper) out.push({ kind: 'prayer', prayer: p.style === 'magic' ? 'protect_from_magic' : 'protect_from_missiles', ticks, color: attackColor(p.style, ticks) });
      return out;
    },
    practice(id, c) {
      if (id === 'spawnHealers' && !killed) spawnHealers(c);
      if (id === 'forceMagic') js.forced = 'magic';
      if (id === 'forceRanged') js.forced = 'ranged';
    },
  };
}
