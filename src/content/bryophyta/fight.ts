// Bryophyta and her growthlings in her lair under the Varrock Sewers (docs/bosses/bryophyta.md).

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_SPEED, BRYO_SEQ, CUTTERS, DESPAWN, FIRST_ATTACK, FLIGHT, GROWTHLINGS, GROWTHLING_SEQ, IMPACT_HEIGHT, LAIR_BOX, MAGIC_RANGE,
  MAX_HIT, MELEE_ONE_IN, NPC, PLAYER_START, PRUNE, SMOKE_HEIGHT, SOUND, SPAWN_SOUND, SPOT, bryophytaSpawn, flightEnd, flightTicks,
  growthlingSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const GROWTHLINGS_OPTION = 'growthlings';

export interface BryophytaOptions { readonly growthlings: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): BryophytaOptions {
  return { growthlings: o[GROWTHLINGS_OPTION] !== false };
}

/** One attack for the tests. */
export interface AttackLog { readonly tick: number; readonly who: 'bryophyta' | 'growthling'; readonly kind: 'melee' | 'magic' }

export interface BryophytaState {
  boss: NpcState | null;
  /** Growthlings not yet removed (dying ones included). */
  growthlings: NpcState[];
  /** Ticks a batch appeared. */
  spawns: number[];
  /** Tick each npc index died. */
  deaths: Map<number, number>;
  attacks: AttackLog[];
  /** Tick she next attacks; no new batch before cooldownUntil. */
  nextAttack: number;
  cooldownUntil: number;
}

export interface BryophytaInstance extends EncounterInstance {
  readonly state: BryophytaState;
  /** She takes no damage while a growthling is up. */
  readonly shielded: boolean;
}

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });

export function createFight(ctx: EncounterContext): BryophytaInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bryophytaSpawn());
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  const s: BryophytaState = { boss, growthlings: [], spawns: [], deaths: new Map(), attacks: [], nextAttack: ctx.now + FIRST_ATTACK, cooldownUntil: -1 };
  let attackedAt = -1;
  /** Growthling index -> whether the attack on it was made with a cutter worn. */
  const cut = new Map<number, boolean>();
  const nextGrowthling = new Map<number, number>();
  const controllers = new Map<number, NpcController>();

  const playerArea = (c: EncounterContext) => ({ ...c.world.player.tile, size: 1 });

  function freeTile(c: EncounterContext, x: number, y: number, taken: readonly Tile[]): boolean {
    if (x < LAIR_BOX.x0 || x > LAIR_BOX.x1 || y < LAIR_BOX.y0 || y > LAIR_BOX.y1) return false;
    if (c.world.collision.flags(x, y, 0) & Collision.BlockMovementFull) return false;
    // Her own footprint is allowed (REC t272).
    const p = c.world.player.tile;
    if (x === p.x && y === p.y) return false;
    return !taken.some((t) => t.x === x && t.y === y);
  }

  /** Three growthlings on random free tiles within spawnReach of her SW tile (UNVERIFIED spread, docs 4). */
  function spawnGrowthlings(c: EncounterContext): void {
    const r = GROWTHLINGS.spawnReach;
    const cands: Tile[] = [];
    for (let y = boss.tile.y - r; y <= boss.tile.y + r; y++) {
      for (let x = boss.tile.x - r; x <= boss.tile.x + r; x++) if (freeTile(c, x, y, [])) cands.push({ x, y, plane: 0 });
    }
    for (let i = 0; i < GROWTHLINGS.count && cands.length > 0; i++) {
      const tile = cands.splice(c.world.rng.int(cands.length - 1), 1)[0]!;
      const g = c.spawnNpc(growthlingSpawn(tile));
      c.setTarget(g, PLAYER);
      c.face(g, PLAYER);
      c.mapAnim(tile, SPOT.smoke, SMOKE_HEIGHT);
      c.soundAt(boss.tile, SPAWN_SOUND.id, SPAWN_SOUND.range);
      s.growthlings.push(g);
      nextGrowthling.set(g.index, c.now);
      controllers.set(g.index, growthlingController);
    }
    s.spawns.push(c.now);
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= (s.deaths.get(n.index) ?? Infinity) + DESPAWN.bryophyta) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead || c.now < s.nextAttack) return;
      const me = footprint(n);
      const reach = c.world.inMeleeRange(me, playerArea(c));
      const d = c.world.distance(me, playerArea(c));
      // She never walks: out of reach she casts, out of magic range or sight she waits [W Strategy].
      if (!reach && (d > MAGIC_RANGE || !c.world.collision.hasLineOfSight(me, playerArea(c)))) return;
      const melee = reach && c.world.rng.int(MELEE_ONE_IN - 1) === 0;
      c.face(n, PLAYER);
      if (melee) {
        c.playSeq(refOf(n), BRYO_SEQ.melee);
        c.sound(SOUND.melee);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.melee,
          prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Bryophyta melee',
        });
      } else {
        c.playSeq(refOf(n), BRYO_SEQ.magic);
        c.sound(SOUND.cast);
        const end = flightEnd(d);
        c.projectile({
          spotAnimId: SPOT.blast, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start, endCycle: end,
          startHeight: FLIGHT.startHeight, endHeight: FLIGHT.endHeight, slope: FLIGHT.slope, progress: FLIGHT.progress,
        });
        // Prayer is not read on the landing tick (REC t84 -> 87): rolled at the cast, which also picks impact or splash.
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'magic', maxHit: MAX_HIT.magic,
          prayerTick: c.now, applyTick: c.now + flightTicks(d), accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Bryophyta magic',
          onRoll: (roll) => {
            const miss = roll.accuracy === 'miss';
            c.spotAnim(PLAYER, miss ? SPOT.splash : SPOT.impact, IMPACT_HEIGHT, end);
            c.sound(miss ? SOUND.splash : SOUND.impact, end);
          },
        });
      }
      s.attacks.push({ tick: c.now, who: 'bryophyta', kind: melee ? 'melee' : 'magic' });
      s.nextAttack = c.now + ATTACK_SPEED.bryophyta;
      attackedAt = c.now;
    },
    modifyIncoming(_n, hit) {
      return s.growthlings.length > 0 ? 0 : hit.damage;
    },
    onHit(_n, _damage, _hpBefore, c, source) {
      if (source.kind === 'player') c.sound(SOUND.hurt);
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      c.playSeq(refOf(n), BRYO_SEQ.death);
      c.sound(SOUND.death);
    },
  };

  const growthlingController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= (s.deaths.get(n.index) ?? Infinity) + DESPAWN.growthling) {
          c.despawnNpc(n);
          s.growthlings = s.growthlings.filter((g) => g.index !== n.index);
        }
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      // One step a tick, and a swing the tick it arrives [REC t101, t276].
      if (!c.world.inMeleeRange(footprint(n), playerArea(c))) c.stepToward(n, p.tile);
      if (!c.world.inMeleeRange(footprint(n), playerArea(c)) || c.now < (nextGrowthling.get(n.index) ?? 0)) return;
      c.playSeq(refOf(n), GROWTHLING_SEQ.attack);
      c.sound(SOUND.growthlingAttack);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: MAX_HIT.growthling,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Growthling',
      });
      s.attacks.push({ tick: c.now, who: 'growthling', kind: 'melee' });
      nextGrowthling.set(n.index, c.now + ATTACK_SPEED.growthling);
    },
    // A worn axe or magic secateurs finishes it in one hit; anything else leaves it on 1 hp [W Growthling].
    modifyIncoming(n, hit) {
      if (hit.source.kind === 'player' && cut.get(n.index)) return n.hp;
      return Math.min(hit.damage, n.hp - 1);
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      c.playSeq(refOf(n), GROWTHLING_SEQ.death);
      c.sound(SOUND.growthlingDeath);
      if (s.growthlings.every((g) => g.dead)) s.cooldownUntil = c.now + GROWTHLINGS.cooldown;
    },
  };
  controllers.set(boss.index, bossController);

  return {
    state: s,
    get shielded() {
      return s.growthlings.length > 0;
    },
    controller: (n) => controllers.get(n.index),
    onPlayerAttack(target, c) {
      if (target.index === boss.index) {
        // Her defend shows on the attack tick unless she swung herself [REC].
        if (attackedAt !== c.now) c.playSeq(refOf(boss), BRYO_SEQ.defend);
        if (o.growthlings && s.growthlings.length === 0 && c.now >= s.cooldownUntil && boss.hp <= boss.maxHp * GROWTHLINGS.hpFraction
          && c.world.rng.int(GROWTHLINGS.oneIn - 1) === 0) spawnGrowthlings(c);
        return;
      }
      if (target.spawn.npcId !== NPC.growthling) return;
      const w = c.world.player.equipment.weapon?.id;
      const cutter = w !== undefined && CUTTERS.has(w);
      cut.set(target.index, cutter);
      c.playSeq(refOf(target), GROWTHLING_SEQ.block);
      if (!cutter) return;
      // A prune, not a swing: its own seq, message and sounds, and the next action may come next tick (REC t107, t108).
      c.playSeq(PLAYER, PRUNE.seq);
      c.message(PRUNE.message);
      for (const id of PRUNE.sounds) c.sound(id);
      c.readyPlayerAttack();
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + DESPAWN.bryophyta ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
      if (id === 'growthlings' && !boss.dead && s.growthlings.length === 0) spawnGrowthlings(c);
    },
  };
}
