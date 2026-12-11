// The Thermonuclear smoke devil fight (docs/bosses/smoke-devil.md): it wanders by its spawn until the player's first
// hit lands, then every 2 ticks throws smoke from up to 8 tiles, walking in while the player is farther or out of
// sight. The hit is magical ranged (its Ranged roll against the player's Magic defence) and ignores protection
// prayers. Without a mask in the head slot its hit is a fixed one that drains stats, and the dungeon's smoke hurts
// every 20 ticks. A player standing under it is not attacked (the walk-under method).

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState, PlayerLaunch, Tile } from '../../shared';
import {
  ATTACK_RANGE, ATTACK_SPEED, BOSS_TILE, DEATH_TICKS, FIRST_ATTACK, IMPACT_HEIGHT, MASKS, MAX_HIT, PLAYER_START, SEQ, SMOKE_DAMAGE,
  SMOKE_EVERY, SMOKE_FLIGHT, SOUND, SPOT, UNMASKED_DRAIN_SKILLS, UNMASKED_DRAIN_TO, UNMASKED_HIT, UNMASKED_PRAYER_DRAIN, WANDER_ONE_IN,
  WANDER_RANGE, bossSpawn, landTicks, smokeEnd, under,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export const LABEL = { masked: 'Thermonuclear smoke devil ranged', unmasked: 'Smoke (no mask)', smoke: 'Dungeon smoke' } as const;

/** Everything the tests read. */
export interface SmokeDevilState {
  boss: NpcState;
  /** The player's first hit has landed (it is not aggressive). */
  engaged: boolean;
  nextAt: number;
  /** Practice: the next attack is the no-mask one whatever is worn. */
  forceUnmasked: boolean;
  deathTick: number;
  /** Next tick the dungeon smoke hurts a player with no mask. */
  smokeAt: number;
  log: { tick: number; what: 'masked' | 'unmasked'; land: number }[];
}

export type SmokeDevilInstance = EncounterInstance & { readonly state: SmokeDevilState };

export const masked = (headId: number | undefined): boolean => headId !== undefined && MASKS.has(headId);

export function createFight(ctx: EncounterContext): SmokeDevilInstance {
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const s: SmokeDevilState = {
    boss, engaged: false, nextAt: Infinity, forceUnmasked: false, deathTick: -1, smokeAt: ctx.now + SMOKE_EVERY, log: [],
  };
  let wanderTo: Tile | null = null;

  /** Its first attack is FIRST_ATTACK ticks after the player's first hit lands on tick `land`. */
  const engage = (c: EncounterContext, land: number): void => {
    if (s.deathTick >= 0) return;
    if (!s.engaged) {
      s.engaged = true;
      wanderTo = null;
      c.setTarget(boss, PLAYER);
      c.face(boss, PLAYER);
    }
    s.nextAt = Math.min(s.nextAt, land + FIRST_ATTACK);
  };

  const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });

  const wander = (n: NpcState, c: EncounterContext): void => {
    if (wanderTo && (wanderTo.x !== n.tile.x || wanderTo.y !== n.tile.y) && c.stepToward(n, wanderTo)) return;
    wanderTo = null;
    if (c.world.rng.int(WANDER_ONE_IN - 1) !== 0) return;
    const d = (): number => c.world.rng.int(WANDER_RANGE * 2) - WANDER_RANGE;
    wanderTo = { x: BOSS_TILE.x + d(), y: BOSS_TILE.y + d(), plane: BOSS_TILE.plane };
  };

  const attack = (n: NpcState, c: EncounterContext): void => {
    const w = c.world;
    const plain = s.forceUnmasked || !masked(w.player.equipment.head?.id);
    s.forceUnmasked = false;
    const end = smokeEnd(w.distance(footprint(n), { ...w.player.tile, size: 1 }));
    const land = c.now + landTicks(end);
    c.playSeq(refOf(n), SEQ.attack);
    c.sound(SOUND.attack);
    c.spotAnim(PLAYER, SPOT.impact, IMPACT_HEIGHT, end);
    c.projectile({
      spotAnimId: SPOT.smoke, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: SMOKE_FLIGHT.start, endCycle: end,
      startHeight: SMOKE_FLIGHT.startHeight, endHeight: SMOKE_FLIGHT.endHeight, slope: SMOKE_FLIGHT.slope, progress: SMOKE_FLIGHT.progress,
    });
    if (plain) {
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'typeless', minHit: UNMASKED_HIT, maxHit: UNMASKED_HIT, prayerTick: land, applyTick: land,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.unmasked,
      });
    } else {
      // Magical ranged [W]: its Ranged attack roll against the player's Magic defence.
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'ranged', defenceStyle: 'magic', maxHit: MAX_HIT, prayerTick: land, applyTick: land,
        accuracy: 'roll', blockedByPrayer: false, capped: true, label: LABEL.masked,
      });
    }
    s.log.push({ tick: c.now, what: plain ? 'unmasked' : 'masked', land });
  };

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === s.deathTick + DEATH_TICKS) c.despawnNpc(n);
        return;
      }
      const w = c.world;
      if (!s.engaged) {
        wander(n, c);
        return;
      }
      if (w.player.dead) return;
      c.face(n, PLAYER);
      if (under(n.tile, w.player.tile)) return;
      const me = footprint(n);
      const p = { ...w.player.tile, size: 1 };
      if (w.distance(me, p) > ATTACK_RANGE || !w.collision.hasLineOfSight(me, p)) {
        c.stepToward(n, w.player.tile);
        return;
      }
      if (c.now < s.nextAt) return;
      s.nextAt = c.now + ATTACK_SPEED;
      attack(n, c);
    },
    onHit(_n, _damage, _before, c) {
      engage(c, c.now);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.death);
    },
  };

  return {
    state: s,
    controller: (n) => (n.index === boss.index ? bossController : undefined),
    onTickStart(c) {
      // The dungeon smoke, never below 1 hp [W Smoke_Devil_Dungeon].
      if (c.now < s.smokeAt) return;
      s.smokeAt = c.now + SMOKE_EVERY;
      const p = c.world.player;
      const dmg = Math.min(SMOKE_DAMAGE, p.skills.hitpoints.current - 1);
      if (p.dead || masked(p.equipment.head?.id) || dmg <= 0) return;
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.smoke,
      });
    },
    onPlayerAttack(target, c, _spell, launch?: PlayerLaunch) {
      if (target.index !== boss.index || boss.dead) return;
      // [K] the defend seq plays as the player's attack launches, unless it attacked this tick.
      if (s.log.at(-1)?.tick !== c.now) c.playSeq(refOf(boss), SEQ.defend);
      // A splash still wakes it; it answers as if the hit had landed.
      engage(c, launch?.applyTick ?? c.now + 1);
    },
    onPlayerHit(_damage, label, c) {
      if (label !== LABEL.unmasked || c.world.player.dead) return;
      for (const k of UNMASKED_DRAIN_SKILLS) c.setPlayerSkill(k, Math.min(c.world.player.skills[k].current, UNMASKED_DRAIN_TO));
      c.drainPrayer(Math.floor(c.world.player.prayerPoints * UNMASKED_PRAYER_DRAIN));
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'unmasked') {
        s.forceUnmasked = true;
        engage(c, c.now);
      }
    },
  };
}
