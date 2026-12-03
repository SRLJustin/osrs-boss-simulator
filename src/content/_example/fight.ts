// The running example fight: one npc walks to the player and hits with melee every ATTACK_SPEED ticks.

import type { ActorRef, EncounterContext, EncounterInstance, NpcController } from '../../shared';
import { ATTACK_SPEED, DESPAWN_AFTER_DEATH, FIRST_ATTACK, MAX_HIT, PLAYER_START, SEQ, npcSpawn } from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };

export function createFight(ctx: EncounterContext): EncounterInstance {
  const attacks = ctx.options.attacks !== false;
  ctx.placePlayer(PLAYER_START);
  const npc = ctx.spawnNpc(npcSpawn());
  const ref: ActorRef = { kind: 'npc', index: npc.index };
  ctx.setTarget(npc, PLAYER);
  ctx.face(npc, PLAYER);
  let nextAttack = ctx.now + FIRST_ATTACK;
  let deathTick = -1;

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (!attacks || p.dead) return;
      const me = { ...n.tile, size: n.spawn.size };
      if (!c.world.inMeleeRange(me, { ...p.tile, size: 1 })) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < nextAttack) return;
      c.playSeq(ref, SEQ.attack);
      c.queueHit({
        source: ref, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Yt-HurKot melee',
      });
      nextAttack = c.now + ATTACK_SPEED;
    },
    onHit(n, _damage, _hpBefore, c) {
      if (n.hp > 0) c.playSeq(ref, SEQ.block);
    },
    onDeath(_n, c) {
      deathTick = c.now;
      c.playSeq(ref, SEQ.death);
    },
  };

  return {
    controller: (n) => (n.index === npc.index ? controller : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : deathTick >= 0 ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
    },
  };
}
