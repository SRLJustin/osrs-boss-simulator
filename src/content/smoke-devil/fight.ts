// The Thermonuclear smoke devil fight (docs/bosses/smoke-devil.md): it waits until the player attacks it, then
// every 2 ticks throws smoke from up to 8 tiles, walking in while the player is farther or out of sight. The hit
// ignores protection prayers; without a mask in the head slot it is a fixed hit that drains prayer instead. A
// player standing under it is not attacked (the walk-under method).

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState } from '../../shared';
import {
  ATTACK_RANGE, ATTACK_SPEED, DEATH_TICKS, FIRST_ATTACK, IMPACT_HEIGHT, MASKS, MAX_HIT, PLAYER_START, SEQ, SMOKE_FLIGHT, SOUND, SPOT,
  UNMASKED_HIT, UNMASKED_PRAYER_DRAIN, bossSpawn, landTicks, smokeEnd, under,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export const LABEL = { masked: 'Thermonuclear smoke devil ranged', unmasked: 'Smoke (no mask)' } as const;

/** Everything the tests read. */
export interface SmokeDevilState {
  boss: NpcState;
  /** The player has attacked it (it is not aggressive). */
  engaged: boolean;
  nextAt: number;
  /** Practice: the next attack is the no-mask one whatever is worn. */
  forceUnmasked: boolean;
  deathTick: number;
  log: { tick: number; what: 'masked' | 'unmasked'; land: number }[];
}

export type SmokeDevilInstance = EncounterInstance & { readonly state: SmokeDevilState };

export const masked = (headId: number | undefined): boolean => headId !== undefined && MASKS.has(headId);

export function createFight(ctx: EncounterContext): SmokeDevilInstance {
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const s: SmokeDevilState = { boss, engaged: false, nextAt: Infinity, forceUnmasked: false, deathTick: -1, log: [] };

  const engage = (c: EncounterContext): void => {
    if (s.engaged || s.deathTick >= 0) return;
    s.engaged = true;
    s.nextAt = c.now + FIRST_ATTACK;
    c.setTarget(boss, PLAYER);
    c.face(boss, PLAYER);
  };

  const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });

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
      // Magical ranged [W]: a ranged attack roll against the player's magic defence. The engine rolls one style on
      // both sides, so the defence here is the player's ranged one (UNVERIFIED stand-in, smoke-devil.md 6).
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'ranged', maxHit: MAX_HIT, prayerTick: land, applyTick: land, accuracy: 'roll',
        blockedByPrayer: false, capped: true, label: LABEL.masked,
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
      if (!s.engaged || w.player.dead) return;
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
    onHit(n, _damage, _before, c) {
      engage(c);
      if (n.hp > 0 && s.log.at(-1)?.tick !== c.now) c.playSeq(refOf(n), SEQ.defend);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.death);
    },
  };

  return {
    state: s,
    controller: (n) => (n.index === boss.index ? bossController : undefined),
    onPlayerAttack(target, c) {
      if (target.index === boss.index) engage(c);
    },
    onPlayerHit(_damage, label, c) {
      if (label !== LABEL.unmasked || c.world.player.dead) return;
      // The other stat drains need an engine command (smoke-devil.md 7).
      c.drainPrayer(Math.floor(c.world.player.prayerPoints * UNMASKED_PRAYER_DRAIN));
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'unmasked') {
        s.forceUnmasked = true;
        engage(c);
        s.nextAt = Math.min(s.nextAt, c.now + 1);
      }
    },
  };
}
