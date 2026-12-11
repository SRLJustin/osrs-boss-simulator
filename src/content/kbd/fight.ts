// The King Black Dragon fight (docs/bosses/kbd.md): he walks in until the player is within 10 tiles, then every
// 4 ticks either swings (a third of the time, beside him only) or breathes: plain fire half the time, else one
// of the toxic, shocking or icy breaths, which hit through full dragonfire protection and may poison, drain or
// freeze. A player under him is not attacked: he steps off first.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState } from '../../shared';
import {
  ANTIFIRE_CHOICES, ANTIFIRE_OPTION, ANTIPOISON_OPTION, ANTI_DRAGON_SHIELDS, ATTACK_RANGE, ATTACK_SPEED, BREATH_FLIGHT, DEATH_TICKS,
  EFFECT_CHANCE, FIRE_CHANCE, FIRST_ATTACK, FREEZE_TICKS, HEADBUTT_SHARE, LAND, MELEE_CHANCE, MELEE_MAX, MESSAGES, PLAYER_START, POISON_INTERVAL,
  POISON_SEVERITY, SEQ, SOUND, SPOT, STEP_OFF_DELAY, UNPROTECTED, WYVERN_SHIELDS, BOSS_SIZE, besideSide, bossSpawn, breathEnd, breathMax, chebyshev, edgeDistance, headTile,
  poisonDamage, type Antifire, type ShieldKind,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export type Breath = 'fire' | 'toxic' | 'shock' | 'ice';
export type Attack = 'melee' | 'headbutt' | Breath;
const SPECIALS: readonly Breath[] = ['toxic', 'shock', 'ice'];
const LABEL: Readonly<Record<Breath, string>> = { fire: 'Dragonfire', toxic: 'Toxic breath', shock: 'Shocking breath', ice: 'Icy breath' };

export interface KbdOptions {
  readonly antifire: Antifire;
  readonly antipoison: boolean;
}

export function readOptions(o: EncounterOptions): KbdOptions {
  const a = o[ANTIFIRE_OPTION];
  const pick = typeof a === 'string' && (ANTIFIRE_CHOICES as readonly string[]).includes(a) ? a : 'None';
  return { antifire: pick === 'Super antifire' ? 'super' : pick === 'Antifire' ? 'antifire' : 'none', antipoison: o[ANTIPOISON_OPTION] === true };
}

/** Everything the tests read. */
export interface KbdState {
  boss: NpcState;
  nextAt: number;
  poison: { severity: number; next: number } | null;
  /** Practice: the next attack, once. */
  forced: Attack | null;
  deathTick: number;
  log: { tick: number; what: string }[];
}

export type KbdInstance = EncounterInstance & { readonly state: KbdState; readonly opts: KbdOptions };

export function shieldKind(id: number | undefined): ShieldKind {
  if (id === undefined) return 'none';
  return ANTI_DRAGON_SHIELDS.has(id) ? 'shield' : WYVERN_SHIELDS.has(id) ? 'wyvern' : 'none';
}

export function createFight(ctx: EncounterContext): KbdInstance {
  const opts = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const s: KbdState = { boss, nextAt: ctx.now + FIRST_ATTACK, poison: null, forced: null, deathTick: -1, log: [] };
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);

  const note = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });
  const chance = (c: EncounterContext, [n, d]: readonly [number, number]): boolean => c.world.rng.int(d - 1) < n;
  const shield = (c: EncounterContext): ShieldKind => shieldKind(c.world.player.equipment.shield?.id);

  const melee = (c: EncounterContext, kind: 'melee' | 'headbutt'): void => {
    c.playSeq(refOf(s.boss), kind === 'melee' ? SEQ.melee : SEQ.headbutt);
    c.sound(SOUND.melee);
    c.queueHit({
      source: refOf(s.boss), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: MELEE_MAX, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'King Black Dragon melee',
    });
    note(c, kind);
  };

  /** A breath: a magic hit whose cap comes from the dragonfire protection, Protect from Magic (read as it lands) swapping in its row. */
  const breathe = (c: EncounterContext, kind: Breath): void => {
    const p = c.world.player.tile;
    const from = headTile(s.boss.tile, p);
    const seq = { fire: SEQ.fire, toxic: SEQ.toxic, shock: SEQ.shock, ice: SEQ.ice }[kind];
    c.playSeq(refOf(s.boss), seq);
    c.sound(SOUND[kind]);
    c.projectile({
      spotAnimId: SPOT[kind], source: refOf(s.boss), sourceTile: from, target: PLAYER, startCycle: BREATH_FLIGHT.start,
      endCycle: breathEnd(chebyshev(from, p)), startHeight: BREATH_FLIGHT.startHeight, endHeight: BREATH_FLIGHT.endHeight,
      slope: BREATH_FLIGHT.slope, progress: BREATH_FLIGHT.progress,
    });
    const special = kind !== 'fire';
    const sh = shield(c);
    const tick = c.now + (special ? LAND.special : LAND.fire);
    c.queueHit({
      source: refOf(s.boss), target: PLAYER, style: 'magic', maxHit: breathMax(special, sh, false, opts.antifire),
      prayed: { minHit: 0, maxHit: breathMax(special, sh, true, opts.antifire) }, prayerTick: tick, applyTick: tick,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL[kind],
    });
    note(c, kind);
  };

  const choose = (c: EncounterContext): Attack => {
    if (s.forced) {
      const f = s.forced;
      s.forced = null;
      return f;
    }
    if (besideSide(s.boss.tile, c.world.player.tile) && chance(c, MELEE_CHANCE)) return chance(c, HEADBUTT_SHARE) ? 'headbutt' : 'melee';
    if (chance(c, FIRE_CHANCE)) return 'fire';
    return SPECIALS[c.world.rng.int(SPECIALS.length - 1)]!;
  };

  const poisonTick = (c: EncounterContext): void => {
    const p = s.poison;
    if (!p || c.now < p.next || c.world.player.dead) return;
    const d = poisonDamage(p.severity);
    c.queueHit({
      source: refOf(s.boss), target: PLAYER, style: 'typeless', minHit: d, maxHit: d, prayerTick: c.now, applyTick: c.now, accuracy: 'always',
      blockedByPrayer: false, capped: true, label: 'Poison', splat: 'poison',
    });
    p.severity--;
    p.next = c.now + POISON_INTERVAL;
    if (p.severity <= 0) s.poison = null;
  };

  const effect = (c: EncounterContext, kind: Breath): void => {
    if (kind === 'ice') {
      c.holdPlayer(c.now + FREEZE_TICKS, false);
      c.message(MESSAGES.frozen);
    } else if (kind === 'toxic') {
      if (!opts.antipoison && !s.poison) s.poison = { severity: POISON_SEVERITY, next: c.now + POISON_INTERVAL };
    } else if (kind === 'shock') {
      // The two-level drain of every stat needs an engine command (kbd.md "Needs from the engine").
      c.message(MESSAGES.shock);
    }
    note(c, `${kind}Effect`);
  };

  /** One cardinal step in a random order of directions, the first that is open; a target just past one side. */
  const stepOff = (n: NpcState, c: EncounterContext): boolean => {
    const { x, y, plane } = n.tile;
    const dirs = [
      { x: x - 1, y, plane }, { x: x + BOSS_SIZE, y, plane }, { x, y: y - 1, plane }, { x, y: y + BOSS_SIZE, plane },
    ];
    for (let i = dirs.length - 1; i > 0; i--) {
      const j = c.world.rng.int(i);
      [dirs[i], dirs[j]] = [dirs[j]!, dirs[i]!];
    }
    return dirs.some((d) => c.stepToward(n, d));
  };

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) return;
      const p = c.world.player;
      if (p.dead) return;
      c.face(n, PLAYER);
      if (edgeDistance(n.tile, p.tile) === 0) {
        if (stepOff(n, c)) s.nextAt = Math.max(s.nextAt, c.now + STEP_OFF_DELAY);
        return;
      }
      if (edgeDistance(n.tile, p.tile) > ATTACK_RANGE) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAt) return;
      s.nextAt = c.now + ATTACK_SPEED;
      const a = choose(c);
      if (a === 'melee' || a === 'headbutt') {
        // A forced swing with the player out of reach breathes fire instead.
        if (besideSide(n.tile, p.tile)) melee(c, a);
        else breathe(c, 'fire');
      } else breathe(c, a);
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0) c.playSeq(refOf(n), SEQ.block);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      s.poison = null;
      c.playSeq(refOf(n), SEQ.death);
      c.sound(SOUND.death);
      note(c, 'death');
    },
  };

  const breathOf = (label: string): Breath | undefined => (Object.keys(LABEL) as Breath[]).find((k) => LABEL[k] === label);

  return {
    state: s,
    opts,
    onTickStart(c) {
      if (s.deathTick >= 0 && c.now === s.deathTick + DEATH_TICKS) c.despawnNpc(s.boss);
      poisonTick(c);
    },
    controller: (n) => (n.index === boss.index ? bossController : undefined),
    onPlayerHit(damage, label, c, hit) {
      const kind = breathOf(label);
      if (!kind || damage <= 0 || c.world.player.dead) return;
      const prot = shield(c) !== 'none' || hit?.prayed === 'protect_from_magic';
      if (!prot && opts.antifire === 'none') c.message(UNPROTECTED[kind]);
      if (kind === 'fire') return;
      if (chance(c, prot ? EFFECT_CHANCE.protected : EFFECT_CHANCE.open)) effect(c, kind);
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
        return;
      }
      const forced: Record<string, Attack> = { fire: 'fire', toxic: 'toxic', shock: 'shock', ice: 'ice', melee: 'melee' };
      if (forced[id]) {
        s.forced = forced[id]!;
        s.nextAt = Math.min(s.nextAt, c.now + 1);
      }
    },
  };
}
