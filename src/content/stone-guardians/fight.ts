// The Guardians room, solo: two size-2 statues that never move, hurt only by pickaxes, and attack whoever stands
// beside them with a cleave or a stomp that drops a rock on the 3x3 around the target's tile (docs/bosses/stone-guardians.md).

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState, Tile } from '../../shared';
import {
  ATTACK_GAP, BLOCKERS, CLEAVE_MAX, CLEAVE_PRAYABLE, DEAD_FORM_AFTER, GUARDIAN_TILE, PLAYER_START, ROCK, ROCK_DELAY, ROCK_HIT,
  ROCK_RADIUS, SEQ, SIZE, SOUND, SOUND_RANGE, STOMP_CHANCE, guardianSpawn, miningOf, modeOf, pickaxeDamage, rubbleSpawn, type Side,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };

export const LABEL = { cleave: 'Guardian cleave', rock: 'Falling rock' } as const;

export type AttackKind = 'cleave' | 'stomp';

export interface GuardianView {
  readonly side: Side;
  /** The live statue, or the dead one until its rubble replaces it; null once it is rubble. */
  readonly npc: NpcState | null;
  /** First tick it may attack again (it attacks only while the player stands beside it). */
  readonly nextAttack: number;
  /** Tick of its death seq, -1 while alive. */
  readonly deathTick: number;
}

export interface FallingRock {
  readonly tile: Tile;
  /** Tick the rock lands and hits the 3x3 around `tile`. */
  readonly landTick: number;
}

export interface StoneGuardiansInstance extends EncounterInstance {
  readonly guardians: readonly GuardianView[];
  /** Rocks in the air (stomped this tick or last). */
  readonly rocks: readonly FallingRock[];
}

interface Guardian {
  side: Side;
  npc: NpcState | null;
  nextAttack: number;
  deathTick: number;
  forced: AttackKind | null;
}

const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function createFight(ctx: EncounterContext): StoneGuardiansInstance {
  const mode = modeOf(ctx.options);
  const mining = miningOf(ctx.options);
  const cleaveOn = ctx.options.cleave !== false;
  const stompOn = ctx.options.stomp !== false;
  const gap = ATTACK_GAP[mode];

  ctx.placePlayer(PLAYER_START);
  for (const tile of BLOCKERS.tiles) ctx.addLoc({ id: BLOCKERS.id, tile, shape: 10, rotation: 0 });

  const guardians: Guardian[] = (['left', 'right'] as const).map((side) => {
    const npc = ctx.spawnNpc(guardianSpawn(side, mode, mining));
    ctx.faceAngle(npc, 0, true);
    return { side, npc, nextAttack: ctx.now, deathTick: -1, forced: null };
  });
  let rocks: FallingRock[] = [];

  function attack(g: Guardian, n: NpcState, c: EncounterContext): void {
    const ref: ActorRef = { kind: 'npc', index: n.index };
    const p = c.world.player;
    const kind: AttackKind = g.forced ?? (!stompOn ? 'cleave' : !cleaveOn ? 'stomp' : c.world.rng.next() < STOMP_CHANCE ? 'stomp' : 'cleave');
    g.forced = null;
    c.faceTile(n, p.tile);
    if (kind === 'cleave') {
      c.playSeq(ref, SEQ.cleave);
      c.soundAt(n.tile, SOUND.cleave, SOUND_RANGE);
      c.queueHit({
        source: ref, target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: CLEAVE_MAX[mode],
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: CLEAVE_PRAYABLE, capped: true, label: LABEL.cleave,
      });
    } else {
      // The rock falls on the tile the player stood on when the stomp began (npcs act before the player moves).
      const tile: Tile = { ...p.tile };
      c.playSeq(ref, SEQ.stomp);
      c.soundAt(n.tile, SOUND.stomp, SOUND_RANGE);
      c.projectileToTile({
        spotAnimId: ROCK.projectile, source: { kind: 'npc', index: -1 }, sourceTile: tile, targetTile: tile,
        startCycle: ROCK.startCycle, endCycle: ROCK.endCycle, startHeight: ROCK.startHeight, endHeight: ROCK.endHeight, slope: 0, progress: 0,
      });
      c.mapAnim(tile, ROCK.impact, 0, ROCK.impactDelay);
      const land = c.now + ROCK_DELAY;
      rocks.push({ tile, landTick: land });
      // The hit reads the player's tile after this tick's step: running two tiles out of the 3x3 dodges it.
      c.queueHitIf({
        source: ref, target: PLAYER, style: 'typeless', minHit: ROCK_HIT.min, maxHit: ROCK_HIT.max,
        prayerTick: land, applyTick: land, accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.rock,
      }, () => cheb(c.world.player.tile, tile) > ROCK_RADIUS);
    }
    g.nextAttack = c.now + gap[0] + (gap[1] > gap[0] ? c.world.rng.int(gap[1] - gap[0]) : 0);
  }

  function controllerFor(g: Guardian): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now === g.deathTick + DEAD_FORM_AFTER) {
            c.despawnNpc(n);
            g.npc = null;
            const rubble = c.spawnNpc(rubbleSpawn(g.side, mode));
            c.faceAngle(rubble, 0, true);
          }
          return;
        }
        const p = c.world.player;
        if ((!cleaveOn && !stompOn) || p.dead || c.now < g.nextAttack) return;
        if (!c.world.inMeleeRange({ ...n.tile, size: SIZE }, { ...p.tile, size: 1 })) return;
        attack(g, n, c);
      },
      modifyIncoming(_n, hit, c) {
        if (hit.source.kind !== 'player' || hit.style !== 'melee') return 0;
        return pickaxeDamage(hit.damage, c.world.player.equipment.weapon?.id, mining);
      },
      onHit(n, _damage, _before, c) {
        if (n.hp > 0) c.playSeq({ kind: 'npc', index: n.index }, SEQ.block);
      },
      onDeath(n, c) {
        g.deathTick = c.now;
        c.playSeq({ kind: 'npc', index: n.index }, SEQ.death);
        c.soundAt(n.tile, SOUND.death, SOUND_RANGE);
      },
    };
  }
  const controllers = new Map(guardians.map((g) => [g.npc!.index, controllerFor(g)]));

  return {
    get guardians(): readonly GuardianView[] {
      return guardians;
    },
    get rocks(): readonly FallingRock[] {
      return rocks;
    },
    onTickStart(c) {
      rocks = rocks.filter((r) => r.landTick >= c.now);
      // The impact sound comes on the landing tick itself, not delayed from the stomp tick.
      for (const r of rocks) if (r.landTick === c.now) c.soundAt(r.tile, SOUND.rockImpact, SOUND_RANGE);
    },
    controller: (n) => controllers.get(n.index),
    status: (c) => (c.world.player.dead ? 'lost' : guardians.every((g) => g.deathTick >= 0) ? 'won' : 'running'),
    practice(id, c) {
      const live = guardians.filter((g) => g.npc && !g.npc.dead);
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
        for (const g of live) {
          c.setNpcHp(g.npc!, g.npc!.maxHp);
          g.nextAttack = c.now;
        }
      } else if (id === 'oneLeft') {
        const right = guardians.find((g) => g.side === 'right')!;
        if (right.npc && !right.npc.dead) c.damageNpc(right.npc, right.npc.hp, PLAYER);
        c.placePlayer({ ...GUARDIAN_TILE.left, x: GUARDIAN_TILE.left.x + SIZE, y: GUARDIAN_TILE.left.y });
      } else if (id === 'nextCleave' || id === 'nextStomp') {
        for (const g of live) g.forced = id === 'nextCleave' ? 'cleave' : 'stomp';
      }
    },
  };
}
