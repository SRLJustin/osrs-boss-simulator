// The Revenant maledictus (docs/bosses/revenant-maledictus.md): a standard ranged attack every 5 ticks, after 2-4 of
// them a special - the air surge (a blast round the tile it lands on), then the ice spell (a freeze on the tile you
// stood on), alternating; at low hp the blood spell (it heals) takes the ice spell's turn.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  AIR, AIR_BLAST_HEIGHT, AIR_BLASTS, AIR_CENTRE_DELAYS, AIR_DAMAGE, AIR_SEQ_DELAY, AIR_SOUND_DELAY, AWOKEN_MESSAGE, BLOOD, BLOOD_BELOW, DESPAWN,
  FIRST_ATTACK, FROZEN_MESSAGE, HEAL_TICKS, ICE, ICE_SOUND_DELAY, NEXT_AFTER, PLAYER_START, RANGE, SEQ, SIZE, SOUND, SOUND_RANGE, SPELL_TICKS,
  SPOT, STANDARD, STANDARD_IMPACT, STANDARDS, bossSpawn, healFor,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const centre = (n: NpcState): Tile => ({ x: n.tile.x + 2, y: n.tile.y + 2, plane: n.tile.plane });
const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y && a.plane === b.plane;

/** Option ids (index.ts lists them). */
export const OPTION = { air: 'airSurge', ice: 'iceSpell', blood: 'bloodSpell' } as const;

export const LABEL = {
  standard: 'Revenant maledictus ranged',
  airCentre: 'Revenant maledictus air surge',
  airRing: 'Revenant maledictus air surge (edge)',
  ice: 'Revenant maledictus ice spell',
  blood: 'Revenant maledictus blood spell',
} as const;

export type Attack = 'standard' | 'air' | 'ice' | 'blood';
export type Special = Exclude<Attack, 'standard'>;

export interface MaledictusOptions { readonly air: boolean; readonly ice: boolean; readonly blood: boolean }
export function readOptions(o: EncounterOptions): MaledictusOptions {
  return { air: o[OPTION.air] !== false, ice: o[OPTION.ice] !== false, blood: o[OPTION.blood] !== false };
}

/** Standards before the next special for a roll of 0..4: 2, 2, 3, 3, 4 [R weights 2 : 2 : 1]. */
export function standardsFor(roll: number): number {
  if (roll < STANDARDS.two) return 2;
  return roll < STANDARDS.two + STANDARDS.three ? 3 : 4;
}

/** The special on its turn: the air surge, or the ice spell (blood at or below BLOOD_BELOW of its hp); an off one is a standard. */
export function specialFor(airTurn: boolean, hpShare: number, o: MaledictusOptions = { air: true, ice: true, blood: true }): Attack {
  if (airTurn) return o.air ? 'air' : 'standard';
  if (hpShare <= BLOOD_BELOW) return o.blood ? 'blood' : 'standard';
  return o.ice ? 'ice' : 'standard';
}

export interface MaledictusState {
  boss: NpcState | null;
  nextAttack: number;
  /** Standards left before the next special. */
  standardsLeft: number;
  /** The next special is the air surge (else ice / blood). */
  airNext: boolean;
  /** Practice: the next attack. */
  force: Special | null;
  /** Blood heals due: [tick, amount]. */
  heals: [number, number][];
  deathTick: number;
  /** Every attack in order, for tests: [tick, kind]. */
  log: [number, Attack][];
}

export interface MaledictusInstance extends EncounterInstance {
  readonly state: MaledictusState;
  /** The boss npc (null once gone). */
  readonly boss: NpcState | null;
  /** Tick of its next attack. */
  readonly nextAttack: number;
  /** The last attack: kind and cast tick (null before the first). */
  readonly lastAttack: { readonly kind: Attack; readonly cast: number } | null;
}

export function createFight(ctx: EncounterContext): MaledictusInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  ctx.playSeq(bossRef, SEQ.spawn);
  const s: MaledictusState = {
    boss, nextAttack: ctx.now + FIRST_ATTACK, standardsLeft: standardsFor(ctx.world.rng.int(STANDARDS.of - 1)), airNext: true,
    force: null, heals: [], deathTick: -1, log: [],
  };
  const awoken = ctx.now + FIRST_ATTACK;
  const gone = (): boolean => !s.boss || s.boss.dead;

  function next(c: EncounterContext, n: NpcState): Attack {
    if (s.force) {
      const f = s.force;
      s.force = null;
      return f;
    }
    if (s.standardsLeft > 0) {
      s.standardsLeft--;
      return 'standard';
    }
    s.standardsLeft = standardsFor(c.world.rng.int(STANDARDS.of - 1));
    const air = s.airNext;
    s.airNext = !air;
    return specialFor(air, n.hp / n.maxHp, o);
  }

  function standard(c: EncounterContext, n: NpcState): void {
    c.playSeq(bossRef, SEQ.standard);
    c.soundAt(centre(n), SOUND.standard, SOUND_RANGE.cast);
    c.projectile({
      spotAnimId: SPOT.standard, source: bossRef, sourceTile: n.tile, target: PLAYER, startCycle: STANDARD.start, endCycle: STANDARD.end,
      startHeight: STANDARD.startHeight, endHeight: STANDARD.endHeight, slope: STANDARD.slope, progress: STANDARD.progress,
    });
    c.spotAnim(PLAYER, SPOT.standardImpact, STANDARD_IMPACT.height, STANDARD_IMPACT.delay);
    c.queueHitIf({
      source: bossRef, target: PLAYER, style: 'ranged', maxHit: STANDARD.maxHit, prayed: { minHit: 0, maxHit: STANDARD.prayedMax },
      prayerTick: c.now, applyTick: c.now + STANDARD.hitTicks, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.standard,
    }, gone);
  }

  function air(c: EncounterContext, n: NpcState): void {
    const land = { ...c.world.player.tile };
    c.playSeq(bossRef, SEQ.air, AIR_SEQ_DELAY);
    c.soundAt(centre(n), SOUND.air, SOUND_RANGE.cast, AIR_SOUND_DELAY);
    c.projectileToTile({
      spotAnimId: SPOT.air, source: bossRef, sourceTile: n.tile, targetTile: land, startCycle: AIR.start, endCycle: AIR.end,
      startHeight: AIR.startHeight, endHeight: AIR.endHeight, slope: AIR.slope, progress: AIR.progress,
    });
    const centreTick = c.now + AIR.centreTicks;
    let centreHit = false;
    const blast = (at: number, dist: number, label: string) => {
      c.queueHitIf({
        source: bossRef, target: PLAYER, style: 'typeless', minHit: AIR_DAMAGE[dist]!, maxHit: AIR_DAMAGE[dist]!, prayerTick: at, applyTick: at,
        accuracy: 'always', blockedByPrayer: false, capped: true, label,
        onRoll: () => {
          if (dist === 0) centreHit = true;
        },
      }, () => {
        if (gone()) return true;
        if (at === centreTick) blasts(c, land);
        return (dist > 0 && centreHit) || chebyshev(c.world.player.tile, land) !== dist;
      });
    };
    blast(centreTick, 0, LABEL.airCentre);
    blast(c.now + AIR.ringTicks, 1, LABEL.airRing);
    blast(c.now + AIR.ringTicks, 2, LABEL.airRing);
  }

  /** The landing blasts: gfx and sounds on the centre hit's tick, hit or not. */
  function blasts(c: EncounterContext, land: Tile): void {
    for (const d of AIR_CENTRE_DELAYS) c.mapAnim(land, SPOT.airCentre, AIR_BLAST_HEIGHT, d);
    for (const [dx, dy, d] of AIR_BLASTS) c.mapAnim({ x: land.x + dx, y: land.y + dy, plane: land.plane }, SPOT.airRing, AIR_BLAST_HEIGHT, d);
    for (const d of [0, 15, 30]) c.soundAt(land, SOUND.airBlast, SOUND_RANGE.airBlast, d);
  }

  function spell(c: EncounterContext, n: NpcState, kind: 'ice' | 'blood'): void {
    const target = { ...c.world.player.tile };
    const ice = kind === 'ice';
    const k = ice ? ICE : BLOOD;
    c.playSeq(bossRef, ice ? SEQ.ice : SEQ.blood);
    c.soundAt(centre(n), SOUND.spell, SOUND_RANGE.cast);
    c.mapAnim(target, SPOT.telegraph, 0);
    c.soundAt(target, SOUND.telegraph, SOUND_RANGE.telegraph);
    const at = c.now + SPELL_TICKS;
    c.queueHitIf({
      source: bossRef, target: PLAYER, style: 'magic', minHit: k.minHit, maxHit: k.maxHit, prayed: { minHit: k.prayedMin, maxHit: k.prayedMax },
      prayerTick: at, applyTick: at, accuracy: 'always', blockedByPrayer: true, capped: true, label: ice ? LABEL.ice : LABEL.blood,
      onRoll: () => {
        if (ice) {
          c.spotAnim(PLAYER, SPOT.iceImpact, 0);
          c.sound(SOUND.ice, ICE_SOUND_DELAY);
          c.holdPlayer(at + ICE.freeze, false);
          c.message(FROZEN_MESSAGE);
        } else {
          c.spotAnim(PLAYER, SPOT.bloodImpact, 0);
          c.sound(SOUND.blood);
        }
      },
    }, () => gone() || !same(c.world.player.tile, target));
  }

  let blockOk = -1;
  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= s.deathTick + DESPAWN && s.boss) {
          c.despawnNpc(n);
          s.boss = null;
        }
        return;
      }
      const p = c.world.player;
      if (p.dead || c.now < s.nextAttack) return;
      const me = { ...p.tile, size: 1 };
      const area = { ...n.tile, size: SIZE };
      if (chebyshev(n.tile, p.tile) > RANGE || !c.world.collision.hasLineOfSight(area, me)) return;
      const a = next(c, n);
      if (a === 'standard') standard(c, n);
      else if (a === 'air') air(c, n);
      else spell(c, n, a);
      s.nextAttack = c.now + NEXT_AFTER[a];
      s.log.push([c.now, a]);
      blockOk = c.now + 1;
    },
    onHit(n, _damage, _hpBefore, c) {
      // Its block is its stand seq [R]; not over an attack seq of the same tick.
      if (n.hp > 0 && c.now >= blockOk) c.playSeq(bossRef, SEQ.stand);
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      c.playSeq(bossRef, SEQ.death);
    },
  };

  return {
    state: s,
    get boss() { return s.boss; },
    get nextAttack() { return s.nextAttack; },
    get lastAttack() {
      const l = s.log.at(-1);
      return l ? { kind: l[1], cast: l[0] } : null;
    },
    onTickStart(c) {
      if (c.now === awoken) c.message(AWOKEN_MESSAGE);
      const due = s.heals.filter(([at]) => at <= c.now);
      s.heals = s.heals.filter(([at]) => at > c.now);
      for (const [, amount] of due) {
        if (gone()) break;
        c.heal(boss, amount, true);
        c.spotAnim(bossRef, SPOT.heal, 0);
      }
    },
    onPlayerHit(damage, label, c) {
      if (label === LABEL.blood && damage > 0) s.heals.push([c.now + HEAL_TICKS, healFor(damage)]);
    },
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'low' && !boss.dead) c.setNpcHp(boss, Math.floor(boss.maxHp * BLOOD_BELOW));
      if (id === 'air' || id === 'ice' || id === 'blood') s.force = id;
    },
  };
}
