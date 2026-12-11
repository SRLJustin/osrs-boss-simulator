// One demonic gorilla in the Crash Site Cavern (docs/bosses/demonic-gorillas.md): three attack styles switched after
// three misses, a protection prayer switched by the player's damage, and the boulder toss.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitRoll, NpcController, NpcState, Tile } from '../../shared';
import {
  ATTACK_RANGE, ATTACK_SPEED, BOULDER, BOULDER_ONE_IN, BOULDER_SOUND_RANGE, DESPAWN_AFTER_DEATH, FIRST_SWITCH, FLIGHT, FORM, GORILLA_START,
  MAX_HIT, MELEE_TYPE, MISSES_TO_SWITCH, OVERHEAD, PLAYER_START, PRAYER_SWITCH_DAMAGE, PRAYER_SWITCH_HITS, SCREAM, SCREAM_DELAY, SCREAM_SOUND_DELAY, SEQ,
  SOUND, SPELL, SPOT, STONE,
  STYLES, SWITCH_ATTACK_DELAY, boulderDamage, flightEnd, gorillaSpawn, hitDelay, styleOf, type GorillaStyle,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const OPT = { style: 'startStyle', prayer: 'startPrayer', boulders: 'boulders' } as const;
export const PICKS = ['Random', 'Melee', 'Ranged', 'Magic'] as const;
export type Pick = (typeof PICKS)[number];

export const LABEL = { melee: 'Demonic gorilla melee', ranged: 'Demonic gorilla ranged', magic: 'Demonic gorilla magic', boulder: 'Demonic gorilla boulder' } as const;

export interface GorillaOptions { readonly style: Pick; readonly prayer: Pick; readonly boulders: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): GorillaOptions {
  const pick = (v: unknown): Pick => (PICKS as readonly unknown[]).includes(v) ? (v as Pick) : 'Random';
  return { style: pick(o[OPT.style]), prayer: pick(o[OPT.prayer]), boulders: o[OPT.boulders] !== false };
}

export interface AttackLog { readonly tick: number; readonly kind: GorillaStyle | 'boulder'; readonly tile?: Tile }
export interface SwitchLog { readonly tick: number; readonly kind: 'style' | 'prayer'; readonly to: GorillaStyle }
export interface Boulder { readonly tile: Tile; readonly lands: number }

export interface GorillaState {
  readonly gorilla: NpcState;
  /** Attack style in use and the protection prayer on. */
  style: GorillaStyle;
  prayer: GorillaStyle;
  /** Attacks of this style that dealt 0 since the last style switch. */
  misses: number;
  /** Unblocked damage taken since the last prayer switch, and the damaging hits that dealt it. */
  damage: number;
  hits: number;
  nextAttack: number;
  /** Tick it says SCREAM, -1 = none due. */
  screamAt: number;
  deathTick: number;
  boulders: Boulder[];
  attacks: AttackLog[];
  switches: SwitchLog[];
}

export interface GorillaInstance extends EncounterInstance { readonly state: GorillaState }

const pickStyle = (c: EncounterContext, p: Pick): GorillaStyle =>
  p === 'Random' ? STYLES[c.world.rng.int(STYLES.length - 1)]! : (p.toLowerCase() as GorillaStyle);

export function createFight(ctx: EncounterContext): GorillaInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  // A respawn stands in its melee form and beats its chest into its first prayer a tick later.
  const gorilla = ctx.spawnNpc(gorillaSpawn(GORILLA_START, 'melee'));
  ctx.setTarget(gorilla, PLAYER);
  ctx.face(gorilla, PLAYER);
  ctx.setNpcOverhead(gorilla, OVERHEAD.melee);
  const firstPrayer = pickStyle(ctx, o.prayer);
  const s: GorillaState = {
    gorilla, style: pickStyle(ctx, o.style), prayer: 'melee', misses: 0, damage: 0, hits: 0,
    nextAttack: ctx.now + FIRST_SWITCH + SWITCH_ATTACK_DELAY, screamAt: -1, deathTick: -1, boulders: [], attacks: [], switches: [],
  };
  const switchAt = ctx.now + FIRST_SWITCH;
  const ref = refOf(gorilla);
  let busyTick = -1;

  function switchPrayer(c: EncounterContext, to: GorillaStyle, endAttack: boolean): void {
    c.transformNpc(gorilla, { npcId: FORM[to] });
    c.playSeq(ref, SEQ.chest);
    c.setNpcOverhead(gorilla, OVERHEAD[to]);
    s.prayer = to;
    s.damage = 0;
    s.hits = 0;
    s.nextAttack = c.now + SWITCH_ATTACK_DELAY;
    s.switches.push({ tick: c.now, kind: 'prayer', to });
    busyTick = c.now;
    // A prayer switch ends the player's attack on it (W Strategies): they click it again.
    if (endAttack) {
      c.setNpcAttackable(gorilla, false);
      c.setNpcAttackable(gorilla, true);
    }
  }

  function switchStyle(c: EncounterContext, at: number, screamAt: number): void {
    const others = STYLES.filter((x) => x !== s.style);
    s.style = others[c.world.rng.int(others.length - 1)]!;
    s.misses = 0;
    s.screamAt = screamAt;
    c.sound(SOUND.scream, SCREAM_SOUND_DELAY);
    s.switches.push({ tick: at, kind: 'style', to: s.style });
  }

  function onRoll(c: EncounterContext, at: number, style: GorillaStyle, r: HitRoll): void {
    if (r.damage > 0 || style !== s.style) return;
    if (++s.misses >= MISSES_TO_SWITCH) switchStyle(c, at, at + SCREAM_DELAY);
  }

  function throwBoulder(c: EncounterContext): void {
    const target = c.world.player.tile;
    // It drops from a tile next to the target (recorded offsets -1..1 on each axis, never 0,0).
    const k = c.world.rng.int(7);
    const off = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]][k]!;
    c.playSeq(ref, SEQ.chest);
    c.projectileToTile({
      spotAnimId: SPOT.boulder, source: { kind: 'npc', index: -1 }, sourceTile: { ...target, x: target.x + off[0]!, y: target.y + off[1]! },
      targetTile: target, startCycle: BOULDER.start, endCycle: BOULDER.end, startHeight: BOULDER.startHeight, endHeight: BOULDER.endHeight,
      slope: BOULDER.slope, progress: BOULDER.progress,
    });
    s.boulders.push({ tile: target, lands: c.now + BOULDER.ticks });
    s.attacks.push({ tick: c.now, kind: 'boulder', tile: target });
    busyTick = c.now;
  }

  function attack(c: EncounterContext, n: NpcState): void {
    const style = s.style;
    const at = c.now;
    c.playSeq(ref, SEQ[style]);
    busyTick = at;
    s.attacks.push({ tick: at, kind: style });
    const roll = (r: HitRoll) => onRoll(c, at, style, r);
    if (style === 'melee') {
      c.sound(SOUND.melee);
      c.queueHit({
        source: ref, target: PLAYER, style: 'melee', meleeType: MELEE_TYPE, maxHit: MAX_HIT, prayerTick: at, applyTick: at,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee, onRoll: roll,
      });
      return;
    }
    const tiles = Math.max(1, c.world.distance({ ...n.tile, size: n.spawn.size }, { ...c.world.player.tile, size: 1 }));
    const end = flightEnd(style, tiles);
    const ranged = style === 'ranged';
    c.projectile({
      spotAnimId: ranged ? SPOT.stone : SPOT.spell, source: ref, sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start, endCycle: end,
      startHeight: FLIGHT.startHeight, endHeight: ranged ? STONE.endHeight : SPELL.endHeight, slope: FLIGHT.slope, progress: FLIGHT.progress,
    });
    c.spotAnim(PLAYER, ranged ? SPOT.stoneSplat : SPOT.spellSplat, ranged ? 0 : SPELL.splatHeight, end);
    if (ranged) c.sound(SOUND.stone, end);
    else {
      c.sound(SOUND.spellCast);
      c.sound(SOUND.spellLand, end);
    }
    c.queueHit({
      source: ref, target: PLAYER, style, maxHit: MAX_HIT, prayerTick: at, applyTick: at + hitDelay(end),
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: ranged ? LABEL.ranged : LABEL.magic, onRoll: roll,
    });
  }

  const under = (n: NpcState, p: Tile): boolean =>
    p.x >= n.tile.x && p.x < n.tile.x + n.spawn.size && p.y >= n.tile.y && p.y < n.tile.y + n.spawn.size;

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      if (c.now === switchAt) switchPrayer(c, firstPrayer, false);
      if (c.now === s.screamAt) c.say(n, SCREAM);
      const p = c.world.player;
      if (p.dead || under(n, p.tile)) return;
      const me = { ...n.tile, size: n.spawn.size };
      const pa = { ...p.tile, size: 1 };
      const inReach = s.style === 'melee'
        ? c.world.inMeleeRange(me, pa)
        : c.world.distance(me, pa) <= ATTACK_RANGE && c.world.collision.hasLineOfSight(me, pa);
      if (!inReach) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      s.nextAttack = c.now + ATTACK_SPEED;
      // The boulder replaces an attack only in the ranged and magic styles.
      if (o.boulders && s.style !== 'melee' && c.world.rng.int(BOULDER_ONE_IN - 1) === 0) throwBoulder(c);
      else attack(c, n);
    },
    modifyIncoming(n, hit, c) {
      const style = styleOf(hit.style);
      if (style === null) return hit.damage;
      if (style === s.prayer) return 0;
      if (hit.damage > 0) s.hits++;
      s.damage += hit.damage;
      // The hit that reaches both thresholds still lands; the hits after it of its style are blocked.
      if (s.damage >= PRAYER_SWITCH_DAMAGE && s.hits >= PRAYER_SWITCH_HITS && hit.damage < n.hp) switchPrayer(c, style, true);
      return hit.damage;
    },
    onHit(n, _damage, _before, c) {
      c.sound(SOUND.hurt);
      if (n.hp > 0 && busyTick !== c.now) c.playSeq(ref, SEQ.defend);
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      c.playSeq(ref, SEQ.death);
      c.sound(SOUND.death);
    },
  };

  return {
    state: s,
    onTickStart(c) {
      // A boulder lands before the player's step this tick (R t351: hit while stepping off).
      const due = s.boulders.filter((b) => b.lands === c.now);
      if (!due.length) return;
      s.boulders = s.boulders.filter((b) => b.lands !== c.now);
      for (const b of due) {
        c.mapAnim(b.tile, SPOT.boulderLand, BOULDER.landHeight);
        c.soundAt(b.tile, SOUND.boulderLand, BOULDER_SOUND_RANGE);
        const p = c.world.player;
        if (p.dead || p.tile.x !== b.tile.x || p.tile.y !== b.tile.y) continue;
        const dmg = boulderDamage(p.skills.hitpoints.current);
        c.queueHit({
          source: ref, target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: LABEL.boulder,
        });
      }
    },
    controller: (n) => (n.index === gorilla.index ? controller : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running'),
    practice(id, c) {
      if (gorilla.dead) return;
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'heal') c.setNpcHp(gorilla, gorilla.maxHp);
      if (id === 'boulder') throwBoulder(c);
      if (id === 'style') switchStyle(c, c.now, c.now + 1);
      if (id === 'prayer') {
        const others = STYLES.filter((x) => x !== s.prayer);
        switchPrayer(c, others[c.world.rng.int(others.length - 1)]!, true);
      }
    },
  };
}
