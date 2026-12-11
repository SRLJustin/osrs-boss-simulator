// The Skeletal Mystics room, solo: three mystics that, once attacked, cast Fire Blast or Vulnerability from up to 10
// tiles and walk in to punch a player praying Protect from Magic (docs/bosses/skeletal-mystics.md).

import type { ActorRef, Area, EncounterContext, EncounterInstance, NpcController, NpcState } from '../../shared';
import {
  ATTACK_RANGE, ATTACK_SPEED, CAST_HEIGHT, CURSE_CHANCE, CURSE_DRAIN, DESPAWN_AFTER_DEATH, FIRST_ATTACK, FLIGHT, IMPACT_HEIGHT, LOC, MAX_HIT,
  PLANE, PLAYER_START, PORTAL_DELAY, PRAYED_ACCURACY, PRAYED_FACTOR, SEQ, SIZE, SOLO_COUNT, SOUND, SPAWNS, SPOT, flightEnd, landTicks, mysticSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };

export const CM_OPTION = 'challengeMode';
export const COUNT_OPTION = 'mystics';
export const COUNT_CHOICES = ['3', '2', '1'];
export const MELEE_OPTION = 'meleeSwitch';
export const CURSE_OPTION = 'vulnerability';

/** One mystic's controller state (read by tests and the add-on). */
export interface Mystic {
  readonly npc: NpcState;
  engaged: boolean;
  nextAttack: number;
  deathTick: number;
  gone: boolean;
}

export interface MysticsState {
  readonly mystics: readonly Mystic[];
  /** Tick the portals appear (after the last mystic despawns), -1 before. */
  portalTick: number;
  /** Practice: the next cast is Vulnerability. */
  forceCurse: boolean;
  /** Every attack: tick, mystic, kind, and for casts the flight's end cycle and the hitsplat tick. */
  readonly attacks: { readonly tick: number; readonly npc: number; readonly kind: 'fire' | 'curse' | 'melee'; readonly end: number; readonly land: number }[];
  /** Ticks a Challenge Mode Vulnerability drained the player's Defence. */
  readonly drains: number[];
}

export type MysticsInstance = EncounterInstance & { readonly state: MysticsState };

const areaOf = (n: NpcState): Area => ({ ...n.tile, size: SIZE });
/** applyTick of a hit that must never land (it is only rolled). */
const NEVER = 2 ** 30;

export function createFight(ctx: EncounterContext): MysticsInstance {
  const o = ctx.options;
  const cm = o[CM_OPTION] === true;
  const attacks = o.attacks !== false;
  const meleeSwitch = o[MELEE_OPTION] !== false;
  const curses = o[CURSE_OPTION] !== false;
  const count = Math.max(1, Math.min(SOLO_COUNT, Number(o[COUNT_OPTION] ?? SOLO_COUNT) || SOLO_COUNT));
  const max = cm ? MAX_HIT.cm : MAX_HIT.normal;

  ctx.placePlayer(PLAYER_START);
  ctx.addLoc({ id: LOC.symbol.id, tile: LOC.symbol.tile, shape: 10, rotation: 0 });
  const mystics: Mystic[] = SPAWNS.slice(0, count).map((s) => ({
    npc: ctx.spawnNpc(mysticSpawn(s.id, s.tile, cm)), engaged: false, nextAttack: 0, deathTick: -1, gone: false,
  }));
  const state: MysticsState = { mystics, portalTick: -1, forceCurse: false, attacks: [], drains: [] };
  const byIndex = new Map(mystics.map((m) => [m.npc.index, m]));

  const engage = (m: Mystic, c: EncounterContext): void => {
    if (m.engaged || m.npc.dead) return;
    m.engaged = true;
    m.nextAttack = c.now + FIRST_ATTACK;
    c.setTarget(m.npc, PLAYER);
    c.face(m.npc, PLAYER);
  };

  const cast = (n: NpcState, c: EncounterContext): void => {
    const p = c.world.player;
    const ref: ActorRef = { kind: 'npc', index: n.index };
    const curse = state.forceCurse || (curses && c.world.rng.next() < CURSE_CHANCE);
    state.forceCurse = false;
    const end = flightEnd(c.world.distance(areaOf(n), { ...p.tile, size: 1 }));
    c.playSeq(ref, SEQ.cast);
    c.spotAnim(ref, curse ? SPOT.castCurse : SPOT.castFire, CAST_HEIGHT);
    c.sound(curse ? SOUND.curseCast : SOUND.fireCast);
    c.projectile({
      spotAnimId: curse ? SPOT.curseProj : SPOT.fireProj, source: ref, sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start,
      endCycle: end, startHeight: FLIGHT.startHeight, endHeight: FLIGHT.endHeight, slope: FLIGHT.slope, progress: FLIGHT.progress,
    });
    state.attacks.push({ tick: c.now, npc: n.index, kind: curse ? 'curse' : 'fire', end, land: c.now + landTicks(end) });
    // Challenge Mode Vulnerability deals nothing and shows no hitsplat: its hit is rolled at the cast and never lands.
    const drainOnly = curse && cm;
    const magicMax = drainOnly ? 0 : max.magic;
    c.queueHit({
      source: ref, target: PLAYER, style: 'magic', maxHit: magicMax, prayed: { minHit: 0, maxHit: Math.floor(magicMax * PRAYED_FACTOR) },
      prayedAccuracy: PRAYED_ACCURACY, hideMiss: true,
      prayerTick: c.now, applyTick: drainOnly ? NEVER : c.now + landTicks(end), accuracy: 'roll', blockedByPrayer: true, capped: true,
      label: curse ? 'Skeletal Mystic Vulnerability' : 'Skeletal Mystic Fire Blast',
      // The impact or the splash and its sound go out at the cast, delayed to the flight's end.
      onRoll: (roll) => {
        const hit = roll.accuracy === 'hit';
        c.spotAnim(PLAYER, hit ? (curse ? SPOT.curseImpact : SPOT.fireImpact) : SPOT.splash, IMPACT_HEIGHT, end);
        c.sound(hit ? (curse ? SOUND.curseHit : SOUND.fireHit) : SOUND.splash, end);
        if (hit && drainOnly) {
          const d = c.world.player.skills.defence;
          c.setPlayerSkill('defence', d.current - CURSE_DRAIN);
          state.drains.push(c.now);
        }
      },
    });
  };

  const punch = (n: NpcState, c: EncounterContext): void => {
    const ref: ActorRef = { kind: 'npc', index: n.index };
    c.playSeq(ref, SEQ.melee);
    state.attacks.push({ tick: c.now, npc: n.index, kind: 'melee', end: 0, land: c.now });
    c.queueHit({
      source: ref, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: max.melee,
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Skeletal Mystic melee',
    });
  };

  const controller: NpcController = {
    tick(n, c) {
      const m = byIndex.get(n.index)!;
      if (n.dead) {
        if (!m.gone && c.now >= m.deathTick + DESPAWN_AFTER_DEATH) {
          m.gone = true;
          c.despawnNpc(n);
          if (mystics.every((x) => x.gone)) state.portalTick = c.now + PORTAL_DELAY;
        }
        return;
      }
      const p = c.world.player;
      if (!attacks || p.dead) return;
      const me = areaOf(n);
      const you: Area = { ...p.tile, size: 1 };
      const dist = c.world.distance(me, you);
      // Not aggressive: a mystic waits until the player attacks or hits it (engage).
      if (!m.engaged) return;
      const los = c.world.collision.hasLineOfSight(me, you);
      const inMelee = c.world.inMeleeRange(me, you);
      // Protect from Magic makes a mystic that can reach you walk in and punch; one that cannot keeps casting.
      const wantMelee = meleeSwitch && p.prayers.has('protect_from_magic');
      if (wantMelee && !inMelee && c.stepToward(n, p.tile)) return;
      const canCast = dist <= ATTACK_RANGE && los;
      if (!inMelee && !canCast) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < m.nextAttack) return;
      if (wantMelee && inMelee) punch(n, c);
      else if (canCast) cast(n, c);
      else return;
      m.nextAttack = c.now + ATTACK_SPEED;
    },
    onHit(n, _damage, _hpBefore, c) {
      const m = byIndex.get(n.index);
      if (m) engage(m, c);
      if (n.hp > 0) c.playSeq({ kind: 'npc', index: n.index }, SEQ.block);
    },
    onDeath(n, c) {
      const m = byIndex.get(n.index);
      if (!m) return;
      m.deathTick = c.now;
      c.playSeq({ kind: 'npc', index: n.index }, SEQ.death);
      c.face(n, null);
    },
  };

  const openExit = (c: EncounterContext): void => {
    c.removeLoc(LOC.symbol.tile, 10);
    for (const p of LOC.portals) c.addLoc({ id: p.id, tile: p.tile, shape: 10, rotation: 0 });
  };

  return {
    state,
    controller: (n) => (byIndex.has(n.index) ? controller : undefined),
    onTickStart(c) {
      if (state.portalTick >= 0 && c.now === state.portalTick) openExit(c);
    },
    onPlayerAttack(target, c) {
      const m = byIndex.get(target.index);
      if (m) engage(m, c);
    },
    status: (c) => (c.world.player.dead ? 'lost' : mystics.every((m) => m.deathTick >= 0) ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'curse') state.forceCurse = true;
      if (id === 'leaveOne') {
        const alive = mystics.filter((m) => !m.npc.dead);
        for (const m of alive.slice(1)) c.damageNpc(m.npc, m.npc.hp, PLAYER);
      }
      if (id === 'wakeAll') for (const m of mystics) engage(m, c);
    },
    cameraTarget: () => {
      const n = mystics.find((m) => !m.npc.dead)?.npc;
      return n ? { tile: { ...n.tile, plane: PLANE }, size: SIZE } : null;
    },
  };
}
