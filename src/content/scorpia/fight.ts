// Scorpia, her guardians and her offspring in the cave under the Scorpion Pit (docs/bosses/scorpia.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  ATTACK_SPEED, DEATH_TICKS, GUARDIAN, GUARDIAN_SHOUT, GUARDIAN_SPAWN_OFFSET, HEAL_FLIGHT, MAX_HIT, NPC, OFFSPRING, OFFSPRING_TILES,
  PLAYER_START, POISON, PRAYER_DRAIN, SCORPIA_START, SEQ, SPOT, guardianSpawn, healEnd, healTicks, offspringSpawn, poisonDamage,
  scorpiaSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const OFFSPRING_OPTION = 'offspring';
export const ANTIPOISON_OPTION = 'antipoison';

export interface ScorpiaOptions { readonly offspring: boolean; readonly antipoison: boolean }

/** A missing value is the default (offspring on, antipoison running), so tests start plain. */
export function readOptions(o: EncounterOptions): ScorpiaOptions {
  return { offspring: o[OFFSPRING_OPTION] !== false, antipoison: o[ANTIPOISON_OPTION] !== false };
}

/** One event for the tests. */
export interface ScorpiaLog {
  readonly tick: number;
  readonly kind: 'attack' | 'offspringAttack' | 'guardians' | 'heal' | 'healLanded' | 'guardianGone' | 'poisoned';
  readonly index?: number;
}

interface Guardian { readonly npc: NpcState; nextHeal: number; lastHeal: number }
interface Offspring { readonly home: Tile; npc: NpcState | null; aggro: boolean; next: number; deadAt: number; respawnAt: number }

export interface ScorpiaState {
  readonly boss: NpcState;
  nextAttack: number;
  /** Guardians came this kill (once per kill). */
  guardiansCalled: boolean;
  guardians: Guardian[];
  offspring: Offspring[];
  /** Heals in flight: the tick each lands. */
  heals: { at: number; amount: number }[];
  poison: { severity: number; next: number } | null;
  deathTick: number;
  log: ScorpiaLog[];
}

export interface ScorpiaInstance extends EncounterInstance { readonly state: ScorpiaState }

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const under = (n: NpcState, p: Tile): boolean =>
  p.x >= n.tile.x && p.x < n.tile.x + n.spawn.size && p.y >= n.tile.y && p.y < n.tile.y + n.spawn.size;

export function createFight(ctx: EncounterContext): ScorpiaInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(scorpiaSpawn(SCORPIA_START));
  ctx.setTarget(boss, PLAYER);
  const s: ScorpiaState = {
    boss, nextAttack: ctx.now, guardiansCalled: false, guardians: [], offspring: [], heals: [], poison: null, deathTick: -1, log: [],
  };
  const note = (c: EncounterContext, kind: ScorpiaLog['kind'], index?: number) => s.log.push({ tick: c.now, kind, ...(index === undefined ? {} : { index }) });
  const playerArea = (c: EncounterContext) => ({ ...c.world.player.tile, size: 1 });

  const poisonPlayer = (c: EncounterContext, severity: number): void => {
    if (o.antipoison || c.world.player.dead) return;
    // A weaker poison than the running one does nothing [W Poison].
    if (s.poison && s.poison.severity >= severity) return;
    if (!s.poison) c.message('You have been poisoned!');
    s.poison = { severity, next: s.poison?.next ?? c.now + POISON.interval };
    note(c, 'poisoned');
  };
  const poisonTick = (c: EncounterContext): void => {
    const p = s.poison;
    if (!p || c.now < p.next || c.world.player.dead) return;
    const d = poisonDamage(p.severity);
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'typeless', minHit: d, maxHit: d, prayerTick: c.now, applyTick: c.now, accuracy: 'always',
      blockedByPrayer: false, capped: false, label: 'Poison', splat: 'poison',
    });
    p.severity--;
    p.next = c.now + POISON.interval;
    if (p.severity <= 0) s.poison = null;
  };

  function callGuardians(c: EncounterContext): void {
    s.guardiansCalled = true;
    c.say(boss, GUARDIAN_SHOUT);
    for (let i = 0; i < GUARDIAN.count; i++) {
      const off = () => c.world.rng.int(GUARDIAN_SPAWN_OFFSET * 2) - GUARDIAN_SPAWN_OFFSET;
      const tile = { x: boss.tile.x + off(), y: boss.tile.y + off(), plane: boss.tile.plane };
      const g = c.spawnNpc(guardianSpawn(tile));
      c.face(g, refOf(boss));
      s.guardians.push({ npc: g, nextHeal: c.now + GUARDIAN.interval, lastHeal: c.now });
    }
    note(c, 'guardians');
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === s.deathTick + DEATH_TICKS) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead || under(n, p.tile)) return;
      if (!c.world.inMeleeRange(footprint(n), playerArea(c))) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      s.nextAttack = c.now + ATTACK_SPEED.scorpia;
      c.playSeq(refOf(n), SEQ.attack);
      const poisons = c.world.rng.int(POISON.oneIn - 1) === 0;
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: MAX_HIT.scorpia,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Scorpia melee',
        onRoll: (roll) => {
          if (roll.prayed === 'protect_from_melee') c.drainPrayer(PRAYER_DRAIN);
          if (poisons) poisonPlayer(c, POISON.scorpia);
        },
      });
      note(c, 'attack');
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0 && s.nextAttack - ATTACK_SPEED.scorpia !== c.now) c.playSeq(refOf(n), SEQ.defend);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      s.heals = [];
      c.playSeq(refOf(n), SEQ.death);
      // The guardians go with her (UNVERIFIED: the same tick).
      for (const g of s.guardians) if (!g.npc.dead) c.despawnNpc(g.npc);
      s.guardians = [];
    },
  };

  const guardianController: NpcController = {
    tick(n, c) {
      const g = s.guardians.find((x) => x.npc === n);
      if (n.dead) {
        if (c.now >= ((n.data.deadAt as number | undefined) ?? Infinity) + DEATH_TICKS) c.despawnNpc(n);
        return;
      }
      if (!g || boss.dead) return;
      c.face(n, refOf(boss));
      const d = c.world.distance(footprint(n), footprint(boss));
      if (d > GUARDIAN.range) c.stepToward(n, { x: boss.tile.x + 2, y: boss.tile.y + 2, plane: boss.tile.plane });
      if (c.now >= g.nextHeal) {
        g.nextHeal = c.now + GUARDIAN.interval;
        // Never from under her [W Scorpia/Strategies].
        if (d >= 1 && d <= GUARDIAN.range) {
          c.projectile({
            spotAnimId: SPOT.heal, source: refOf(n), sourceTile: n.tile, target: refOf(boss), startCycle: HEAL_FLIGHT.start,
            endCycle: healEnd(d), startHeight: HEAL_FLIGHT.heights[0], endHeight: HEAL_FLIGHT.heights[1], slope: HEAL_FLIGHT.slope,
            progress: HEAL_FLIGHT.progress,
          });
          s.heals.push({ at: c.now + healTicks(d), amount: GUARDIAN.heal });
          g.lastHeal = c.now;
          note(c, 'heal', n.index);
        }
      }
      if (c.now - g.lastHeal >= GUARDIAN.despawn) {
        c.despawnNpc(n);
        s.guardians = s.guardians.filter((x) => x !== g);
        note(c, 'guardianGone', n.index);
      }
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0) c.playSeq(refOf(n), SEQ.smallDefend);
    },
    onDeath(n, c) {
      n.data.deadAt = c.now;
      s.guardians = s.guardians.filter((x) => x.npc !== n);
      c.playSeq(refOf(n), SEQ.smallDeath);
    },
  };

  const offspringOf = (n: NpcState) => s.offspring.find((x) => x.npc === n);
  const offspringController: NpcController = {
    tick(n, c) {
      const f = offspringOf(n);
      if (!f || n.dead) return;
      const p = c.world.player;
      if (p.dead) return;
      const me = footprint(n);
      const d = c.world.distance(me, playerArea(c));
      if (!f.aggro && d <= OFFSPRING.aggro) f.aggro = true;
      if (!f.aggro) return;
      if (d === 0) return;
      if (d > OFFSPRING.range || !c.world.collision.hasLineOfSight(me, playerArea(c))) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < f.next) return;
      f.next = c.now + ATTACK_SPEED.offspring;
      c.face(n, PLAYER);
      c.playSeq(refOf(n), SEQ.smallAttack);
      const poisons = c.world.rng.int(POISON.oneIn - 1) === 0;
      const at = c.now + OFFSPRING.hitDelay;
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'ranged', maxHit: MAX_HIT.offspring, prayerTick: at, applyTick: at, accuracy: 'roll',
        blockedByPrayer: true, capped: true, label: "Scorpia's offspring",
        onRoll: (roll) => {
          if (poisons && roll.damage > 0) poisonPlayer(c, POISON.offspring);
        },
      });
      note(c, 'offspringAttack', n.index);
    },
    onHit(n, _damage, _before, c) {
      const f = offspringOf(n);
      if (f) f.aggro = true;
      if (n.hp > 0) c.playSeq(refOf(n), SEQ.smallDefend);
    },
    onDeath(n, c) {
      const f = offspringOf(n);
      if (f) {
        f.deadAt = c.now;
        f.respawnAt = c.now + DEATH_TICKS + OFFSPRING.respawn;
      }
      c.playSeq(refOf(n), SEQ.smallDeath);
    },
  };

  const spawnOffspring = (c: EncounterContext, f: Offspring): void => {
    f.npc = c.spawnNpc(offspringSpawn(f.home));
    f.aggro = false;
    f.next = c.now;
    f.deadAt = -1;
    f.respawnAt = -1;
  };
  if (o.offspring) {
    for (const home of OFFSPRING_TILES) {
      const f: Offspring = { home, npc: null, aggro: false, next: ctx.now, deadAt: -1, respawnAt: -1 };
      s.offspring.push(f);
      spawnOffspring(ctx, f);
    }
  }

  return {
    state: s,
    onTickStart(c) {
      for (const h of s.heals) if (h.at === c.now && !boss.dead) {
        c.heal(boss, h.amount, false);
        note(c, 'healLanded');
      }
      s.heals = s.heals.filter((h) => h.at > c.now);
      for (const f of s.offspring) {
        if (f.npc && f.deadAt >= 0 && c.now === f.deadAt + DEATH_TICKS) {
          c.despawnNpc(f.npc);
          f.npc = null;
        }
        if (!f.npc && f.respawnAt >= 0 && c.now >= f.respawnAt) spawnOffspring(c, f);
      }
      poisonTick(c);
    },
    controller(n) {
      if (n === boss) return bossController;
      if (n.spawn.npcId === NPC.guardian) return guardianController;
      if (n.spawn.npcId === NPC.offspring) return offspringController;
      return undefined;
    },
    onPlayerAttack(target, c) {
      // The player's next attack once she is at 99 or lower brings them, a splash too [W Scorpia's guardian].
      if (target === boss && !boss.dead && !s.guardiansCalled && boss.hp <= GUARDIAN.threshold) callGuardians(c);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running';
    },
    practice(id, c) {
      if (boss.dead) return;
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
        c.moveNpc(boss, SCORPIA_START, 'teleport');
        c.setNpcHp(boss, boss.maxHp);
        for (const g of s.guardians) c.despawnNpc(g.npc);
        s.guardians = [];
        s.heals = [];
        s.guardiansCalled = false;
      }
      if (id === 'heal') c.setNpcHp(boss, boss.maxHp);
      if (id === 'guardians' && !s.guardiansCalled) {
        if (boss.hp > GUARDIAN.threshold) c.setNpcHp(boss, GUARDIAN.threshold);
        callGuardians(c);
      }
    },
  };
}
