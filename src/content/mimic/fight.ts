// The Mimic (docs/bosses/mimic.md): a casket until the player clicks Challenge; then he walks in on you, swings beside you, throws six candies (three purple that
// hurt where they land, red / green / blue that bring the Third Age Warrior, Ranger and Mage), and sometimes steps
// onto you: standing under him hurts every tick, more the longer you stay.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_SPEED, BESIDE, CANDY, CANDY_MINION, CHALLENGE_OP, CANDY_SPOT, DEATH_TICKS, FIRST_ATTACK, MELEE_MAX, MINION, MINIONS_GO_AFTER, MINION_TIMING, NPC,
  PLAYER_START, SEQ, SIZE, SPOT, bossSpawn, minionSpawn, onFloor, stompDamage, type Action, type MinionKind,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Damage-taken table labels. */
export const LABEL = {
  melee: 'The Mimic melee', candy: 'The Mimic candy', stomp: 'The Mimic stomp',
  warrior: 'Third Age Warrior', ranger: 'Third Age Ranger', mage: 'Third Age Mage',
} as const;

export interface MimicState {
  boss: NpcState;
  /** Tick of the Challenge (the casket woke); -1 while he is still a casket. */
  wokeAt: number;
  nextAt: number;
  /** Ticks in a row the player has stood under him. */
  under: number;
  deathTick: number;
  /** Live minion npc index per kind. */
  minions: Partial<Record<MinionKind, number>>;
  /** Every action in order, for tests: [tick, action]. */
  log: [number, string][];
  tasks: { tick: number; fn: (c: EncounterContext) => void }[];
}

export interface MimicInstance extends EncounterInstance { readonly state: MimicState }

const kindOf = (n: NpcState): MinionKind | undefined =>
  n.spawn.npcId === NPC.warrior ? 'warrior' : n.spawn.npcId === NPC.ranger ? 'ranger' : n.spawn.npcId === NPC.mage ? 'mage' : undefined;

export function createFight(ctx: EncounterContext): MimicInstance {
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = refOf(boss);
  const s: MimicState = { boss, wokeAt: -1, nextAt: Number.MAX_SAFE_INTEGER, under: 0, deathTick: -1, minions: {}, log: [], tasks: [] };

  /** Challenge: the casket becomes the fighting Mimic (same npc) and turns on the player. */
  function wake(c: EncounterContext): void {
    if (s.wokeAt >= 0) return;
    s.wokeAt = c.now;
    c.transformNpc(boss, { npcId: NPC.mimic, attackable: true });
    c.setTarget(boss, PLAYER);
    c.face(boss, PLAYER);
    s.nextAt = c.now + FIRST_ATTACK;
  }

  const later = (c: EncounterContext, ticks: number, fn: (cc: EncounterContext) => void): void => void s.tasks.push({ tick: c.now + ticks, fn });
  const alive = (): boolean => !boss.dead && s.deathTick < 0;
  const area = (n: NpcState) => ({ x: n.tile.x, y: n.tile.y, plane: n.tile.plane, size: n.spawn.size });
  const pArea = (q: Tile) => ({ ...q, size: 1 });
  const isUnder = (n: NpcState, q: Tile): boolean =>
    q.plane === n.tile.plane && q.x >= n.tile.x && q.x < n.tile.x + SIZE && q.y >= n.tile.y && q.y < n.tile.y + SIZE;
  const liveMinion = (c: EncounterContext, k: MinionKind): NpcState | undefined => {
    const i = s.minions[k];
    const n = i === undefined ? undefined : c.world.npc(i);
    return n && !n.dead && kindOf(n) === k ? n : undefined;
  };
  function weighted(c: EncounterContext, list: readonly (readonly [Action, number])[]): Action {
    let roll = c.world.rng.next() * list.reduce((a, [, w]) => a + w, 0);
    for (const [v, w] of list) {
      roll -= w;
      if (roll < 0) return v;
    }
    return list[list.length - 1]![0];
  }

  // ---- attacks ----

  function melee(c: EncounterContext): void {
    c.playSeq(bossRef, SEQ.melee);
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MELEE_MAX, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee,
    });
  }

  /** Six candies round the player's tile; each lands on its own tile and hurts or brings a minion there. */
  function candy(c: EncounterContext): void {
    c.playSeq(bossRef, SEQ.candy);
    const p = c.world.player.tile;
    const dist = c.world.distance(area(boss), pArea(p));
    const end = CANDY.start + dist * CANDY.perTile;
    const lands = Math.max(1, Math.ceil(end / 30));
    const centre: Tile = { x: boss.tile.x + (SIZE >> 1), y: boss.tile.y + (SIZE >> 1), plane: boss.tile.plane };
    CANDY.offsets.forEach(([dx, dy], i) => {
      const kind: MinionKind | 'purple' = i < 3 ? 'purple' : liveMinion(c, CANDY_MINION[i - 3]!) ? 'purple' : CANDY_MINION[i - 3]!;
      const tile: Tile = { x: p.x + dx, y: p.y + dy, plane: p.plane };
      c.projectileToTile({
        spotAnimId: CANDY_SPOT[kind].flight, source: bossRef, sourceTile: centre, targetTile: tile, startCycle: CANDY.start, endCycle: end,
        startHeight: CANDY.startHeight, endHeight: CANDY.endHeight, slope: CANDY.slope, progress: CANDY.progress,
      });
      later(c, lands, (cc) => {
        if (!alive()) return;
        cc.mapAnim(tile, CANDY_SPOT[kind].burst, 0);
        if (kind !== 'purple') return void spawnMinion(cc, kind, tile);
        const me = cc.world.player;
        if (me.dead || me.tile.plane !== tile.plane || Math.abs(me.tile.x - tile.x) > CANDY.reach || Math.abs(me.tile.y - tile.y) > CANDY.reach) return;
        cc.queueHit({
          source: bossRef, target: PLAYER, style: 'typeless', minHit: CANDY.minHit, maxHit: CANDY.maxHit, prayerTick: cc.now, applyTick: cc.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.candy,
        });
      });
    });
  }

  function spawnMinion(c: EncounterContext, kind: MinionKind, tile: Tile): void {
    // UNVERIFIED: a candy off the floor brings nothing (it comes again with the next throw).
    if (liveMinion(c, kind) || !onFloor(tile) || (c.world.collision.flags(tile.x, tile.y, tile.plane) & Collision.BlockMovementFull) !== 0) return;
    const n = c.spawnNpc(minionSpawn(kind, tile));
    n.data.next = c.now + MINION_TIMING.firstAttack;
    s.minions[kind] = n.index;
    c.setTarget(n, PLAYER);
    c.face(n, PLAYER);
  }

  /** One step onto the player beside him (stepToward holds him while frozen). */
  function stomp(c: EncounterContext): boolean {
    return c.stepToward(boss, c.world.player.tile);
  }

  // ---- his turn ----

  /** Walk in to a side of the player; from a diagonal corner step on one axis only, never onto the player. */
  function chase(c: EncounterContext, p: Tile): void {
    const a = area(boss);
    if (c.world.distance(a, pArea(p)) === 1) c.stepToward(boss, { x: p.x, y: boss.tile.y, plane: p.plane });
    else c.stepToward(boss, p);
  }

  const bossController: NpcController = {
    onOp(_n, op, c) {
      if (op === CHALLENGE_OP) wake(c);
    },
    tick(n, c) {
      if (s.wokeAt < 0) return;
      if (n.dead) {
        if (s.deathTick >= 0 && c.now === s.deathTick + DEATH_TICKS) c.despawnNpc(n);
        return;
      }
      const me = c.world.player;
      if (me.dead) return;
      // W: every tick under him hurts, 1-1-1-2-2-2-3... up to 6.
      if (isUnder(n, me.tile)) {
        s.under++;
        c.queueHit({
          source: bossRef, target: PLAYER, style: 'typeless', minHit: stompDamage(s.under), maxHit: stompDamage(s.under), prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.stomp,
        });
      } else s.under = 0;
      const reach = isUnder(n, me.tile) || c.world.inMeleeRange(area(n), pArea(me.tile));
      if (!reach) chase(c, me.tile);
      if (c.now < s.nextAt) return;
      let action: Action = reach ? weighted(c, BESIDE) : 'candy';
      if (action === 'stomp' && (isUnder(n, me.tile) || !stomp(c))) action = 'melee';
      s.log.push([c.now, action]);
      if (action === 'melee') melee(c);
      else if (action === 'candy') candy(c);
      s.nextAt = c.now + ATTACK_SPEED;
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      s.tasks = [];
      c.playSeq(refOf(n), SEQ.death);
      later(c, MINIONS_GO_AFTER, (cc) => {
        for (const k of CANDY_MINION) {
          const m = liveMinion(cc, k);
          if (m) cc.despawnNpc(m);
        }
      });
    },
  };

  const minionController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        const d = n.data.deathTick as number | undefined;
        if (d !== undefined && c.now === d + MINION_TIMING.deathTicks) c.despawnNpc(n);
        return;
      }
      const kind = kindOf(n)!;
      const m = MINION[kind];
      const p = c.world.player;
      if (p.dead) return;
      const dist = c.world.distance(area(n), pArea(p.tile));
      const inRange = kind === 'warrior' ? c.world.inMeleeRange(area(n), pArea(p.tile)) : dist <= MINION_TIMING.range && dist > 0;
      if (!inRange) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < (n.data.next as number)) return;
      n.data.next = c.now + m.combat.attackSpeed;
      const ref = refOf(n);
      if (kind === 'warrior') {
        c.playSeq(ref, SEQ.warriorAttack);
        c.queueHit({
          source: ref, target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: m.maxHit, prayerTick: c.now, applyTick: c.now,
          accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.warrior,
        });
      } else if (kind === 'ranger') {
        const a = MINION_TIMING.arrow;
        const end = a.start + dist * a.perTile;
        const lands = c.now + Math.max(1, Math.ceil(end / 30));
        c.playSeq(ref, SEQ.rangerAttack);
        c.projectile({
          spotAnimId: SPOT.arrow, source: ref, sourceTile: n.tile, target: PLAYER, startCycle: a.start, endCycle: end,
          startHeight: a.startHeight, endHeight: a.endHeight, slope: a.slope, progress: a.progress,
        });
        c.queueHit({
          source: ref, target: PLAYER, style: 'ranged', maxHit: m.maxHit, prayerTick: lands, applyTick: lands,
          accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.ranger,
        });
      } else {
        const lands = c.now + Math.max(1, Math.floor(dist / 2));
        c.playSeq(ref, SEQ.mageAttack);
        c.queueHit({
          source: ref, target: PLAYER, style: 'magic', maxHit: m.maxHit, prayerTick: lands, applyTick: lands,
          accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.mage,
        });
      }
    },
    onDeath(n, c) {
      n.data.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.minionDeath);
    },
  };

  return {
    state: s,
    onTickStart(c) {
      const due = s.tasks.filter((x) => x.tick <= c.now);
      s.tasks = s.tasks.filter((x) => x.tick > c.now);
      for (const task of due) task.fn(c);
    },
    controller: (n) => (n.index === boss.index ? bossController : kindOf(n) ? minionController : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
        wake(c);
      } else if (s.wokeAt < 0) return;
      else if (id === 'candy' && alive()) {
        s.log.push([c.now, 'candy']);
        candy(c);
        s.nextAt = c.now + ATTACK_SPEED;
      } else if (id === 'stomp' && alive()) {
        const p = c.world.player.tile;
        // Stand the player on his south side first, so the step lands on them.
        if (!c.world.inMeleeRange(area(boss), pArea(p))) c.placePlayer({ x: boss.tile.x + (SIZE >> 1), y: boss.tile.y - 1, plane: boss.tile.plane });
        if (stomp(c)) s.log.push([c.now, 'stomp']);
        s.nextAt = c.now + ATTACK_SPEED;
      }
    },
  };
}
