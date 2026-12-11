// One Barrows brother in his crypt (docs/bosses/barrows.md): he rises by the sarcophagus and fights until one dies.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitRoll, NpcController, NpcState } from '../../shared';
import {
  AHRIM_STRENGTH_DRAIN, AREA_RANGE, BOLT_FLIGHT, BROTHER, BROTHERS, CAST_HEIGHT, DEATH_SEQ, DESPAWN_AFTER_DEATH, EFFECT_HEIGHT, EFFECT_ONE_IN,
  FIRST_ATTACK, IMPACT_HEIGHT, KARIL_SOUND_RANGE, PRAYER_DRAIN, PRAYER_DRAIN_MESSAGE, RANGE, RISE_TEXT, SOUND, SPELL_FLIGHT, SPOT, STAT_SPELL, STAT_SPELL_LAND,
  STAT_SPELL_ONE_IN, TORAG_ENERGY_DRAIN, TORAG_HITS, VERAC_PRAYED_MAX, boltDelay, brotherSpawn, dharokMax, karilAgilityDrain, spellDelay,
  statSpellDrain, type Brother, type BrotherId, type StatSpell,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them; BROTHER_OPTION is the variant chooser's). */
export const BROTHER_OPTION = 'brother';
export const EFFECTS_OPTION = 'setEffects';
export const DRAIN_OPTION = 'cryptDrain';
export const KILLED_OPTION = 'killedBefore';
export const KILLED_CHOICES = ['0', '1', '2', '3', '4', '5'] as const;

export interface BarrowsOptions { readonly brother: BrotherId; readonly effects: boolean; readonly drain: boolean; readonly killed: number }

/** A missing value is the default (Dharok, effects and drain on, no brother killed), so tests start plain. */
export function readOptions(o: EncounterOptions): BarrowsOptions {
  const b = o[BROTHER_OPTION];
  const k = Number(o[KILLED_OPTION]);
  return {
    brother: BROTHERS.includes(b as BrotherId) ? (b as BrotherId) : 'Dharok',
    effects: o[EFFECTS_OPTION] !== false,
    drain: o[DRAIN_OPTION] !== false,
    killed: Number.isInteger(k) && k >= 0 && k <= 5 ? k : 0,
  };
}

/** One attack, for tests and the add-on. */
export interface AttackLog { readonly tick: number; readonly kind: 'melee' | 'ranged' | 'magic' | StatSpell; readonly special: boolean }
/** A set effect or stat spell that went off: `stat` / `amount` = what it lowered (run energy in 0..10000 units). */
export interface EffectLog { readonly tick: number; readonly kind: 'guthan' | 'karil' | 'ahrim' | 'torag' | 'verac' | StatSpell; readonly stat?: string; readonly amount?: number }

export interface BarrowsState {
  readonly brother: Brother;
  npc: NpcState | null;
  nextAttack: number;
  deathTick: number;
  attacks: AttackLog[];
  effects: EffectLog[];
  /** Ticks the crypt drained prayer. */
  drains: number[];
}

export interface BarrowsInstance extends EncounterInstance { readonly state: BarrowsState }

export function createFight(ctx: EncounterContext): BarrowsInstance {
  const o = readOptions(ctx.options);
  const b = BROTHER[o.brother];
  const start = ctx.now;
  ctx.placePlayer(b.player);
  const npc = ctx.spawnNpc(brotherSpawn(b));
  const ref = refOf(npc);
  ctx.setTarget(npc, PLAYER);
  ctx.face(npc, PLAYER);
  ctx.say(npc, RISE_TEXT);
  const s: BarrowsState = { brother: b, npc, nextAttack: ctx.now + FIRST_ATTACK, deathTick: -1, attacks: [], effects: [], drains: [] };

  const area = (c: EncounterContext) => ({ ...c.world.player.tile, size: 1 });
  const me = (n: NpcState) => ({ ...n.tile, size: 1 });
  const chance = (c: EncounterContext, oneIn: number) => o.effects && c.world.rng.int(oneIn - 1) === 0;
  const effectGfx = (c: EncounterContext, id: number, height: number) => c.spotAnim(PLAYER, id, height);

  function lower(c: EncounterContext, stat: 'attack' | 'strength' | 'defence' | 'agility', amount: number, kind: EffectLog['kind']): void {
    c.setPlayerSkill(stat, c.world.player.skills[stat].current - amount);
    s.effects.push({ tick: c.now, kind, stat, amount });
  }

  function inReach(n: NpcState, c: EncounterContext): boolean {
    if (b.style === 'melee') return c.world.inMeleeRange(me(n), area(c));
    const d = c.world.distance(me(n), area(c));
    return d >= 1 && d <= RANGE[b.id as 'Karil' | 'Ahrim'] && c.world.collision.hasLineOfSight(me(n), area(c));
  }

  function melee(n: NpcState, c: EncounterContext): void {
    c.playSeq(ref, b.seq.attack);
    const sound = SOUND[b.id as 'Dharok' | 'Guthan' | 'Torag' | 'Verac'];
    c.sound(sound);
    const base = { source: ref, target: PLAYER, style: 'melee', meleeType: b.meleeType, prayerTick: c.now, applyTick: c.now, capped: true } as const;
    if (b.id === 'Verac') {
      // Defiler: one attack in four ignores armour and protection prayers (max 15 under Protect from Melee).
      const special = chance(c, EFFECT_ONE_IN.Verac);
      if (special) s.effects.push({ tick: c.now, kind: 'verac' });
      c.queueHit({
        ...base, maxHit: b.maxHit, accuracy: special ? 'always' : 'roll', blockedByPrayer: true,
        ...(special ? { prayed: { minHit: 0, maxHit: VERAC_PRAYED_MAX } } : {}), label: special ? 'Verac (Defiler)' : 'Verac melee',
      });
      s.attacks.push({ tick: c.now, kind: 'melee', special });
      return;
    }
    if (b.id === 'Torag') {
      // Two hammer hits on one tick; the first one's roll decides the run energy drain (prayer does not stop it).
      TORAG_HITS.forEach((max, i) => c.queueHit({
        ...base, maxHit: max, accuracy: 'roll', blockedByPrayer: true, prayed: { minHit: 0, maxHit: 0 }, label: 'Torag melee',
        onRoll: i === 0 ? (r) => {
          if (r.accuracy === 'hit' && chance(c, EFFECT_ONE_IN.Torag)) {
            effectGfx(c, SPOT.toragEffect, EFFECT_HEIGHT.torag);
            c.drainRunEnergy(TORAG_ENERGY_DRAIN);
            s.effects.push({ tick: c.now, kind: 'torag', stat: 'runEnergy', amount: TORAG_ENERGY_DRAIN });
          }
        } : undefined,
      }));
      s.attacks.push({ tick: c.now, kind: 'melee', special: false });
      return;
    }
    const max = b.id === 'Dharok' && o.effects ? dharokMax(b.maxHit, n.hp, n.maxHp) : b.maxHit;
    c.queueHit({
      ...base, maxHit: max, accuracy: 'roll', blockedByPrayer: true, label: `${b.id} melee`,
      onRoll: b.id === 'Guthan' ? (r) => guthanHeal(n, r, c) : undefined,
    });
    s.attacks.push({ tick: c.now, kind: 'melee', special: max > b.maxHit });
  }

  /** Infestation: a damaging hit heals him by its damage, one in four (a prayed hit does no damage, so never). */
  function guthanHeal(n: NpcState, r: HitRoll, c: EncounterContext): void {
    if (r.accuracy !== 'hit' || r.damage <= 0 || n.dead || !chance(c, EFFECT_ONE_IN.Guthan)) return;
    effectGfx(c, SPOT.guthanEffect, EFFECT_HEIGHT.guthan);
    c.heal(n, Math.min(r.damage, n.maxHp - n.hp), true);
    s.effects.push({ tick: c.now, kind: 'guthan', amount: r.damage });
  }

  function karil(n: NpcState, c: EncounterContext): void {
    const d = c.world.distance(me(n), area(c));
    c.playSeq(ref, b.seq.attack);
    c.soundAt(n.tile, SOUND.karilShot, KARIL_SOUND_RANGE);
    c.projectile({
      spotAnimId: SPOT.bolt, source: ref, sourceTile: n.tile, target: PLAYER, startCycle: BOLT_FLIGHT.start, endCycle: BOLT_FLIGHT.base + BOLT_FLIGHT.perTile * d,
      startHeight: BOLT_FLIGHT.startHeight, endHeight: BOLT_FLIGHT.endHeight, slope: BOLT_FLIGHT.slope, progress: BOLT_FLIGHT.progress,
    });
    const p = c.world.player;
    c.queueHit({
      source: ref, target: PLAYER, style: 'ranged', maxHit: b.maxHit, prayerTick: c.now, applyTick: c.now + boltDelay(d), accuracy: 'roll',
      blockedByPrayer: true, prayed: { minHit: 0, maxHit: 0 }, capped: true, label: 'Karil ranged',
      onRoll: (r) => {
        if (r.accuracy !== 'hit' || !chance(c, EFFECT_ONE_IN.Karil)) return;
        effectGfx(c, SPOT.karilEffect, EFFECT_HEIGHT.karil);
        lower(c, 'agility', karilAgilityDrain(p.skills.agility.current), 'karil');
      },
    });
    s.attacks.push({ tick: c.now, kind: 'ranged', special: false });
  }

  function ahrim(n: NpcState, c: EncounterContext): void {
    const d = c.world.distance(me(n), area(c));
    const end = SPELL_FLIGHT.base + SPELL_FLIGHT.perTile * d;
    const flight = { source: ref, sourceTile: n.tile, target: PLAYER, startCycle: SPELL_FLIGHT.start, endCycle: end, startHeight: SPELL_FLIGHT.startHeight, endHeight: SPELL_FLIGHT.endHeight, slope: SPELL_FLIGHT.slope, progress: SPELL_FLIGHT.progress };
    const target = c.world.player.tile;
    if (c.world.rng.int(STAT_SPELL_ONE_IN - 1) === 0) {
      // Confuse / Weaken / Curse: no damage, not stopped by prayer; the stat drops on the cast tick.
      const kinds = Object.keys(STAT_SPELL) as StatSpell[];
      const kind = kinds[c.world.rng.int(kinds.length - 1)]!;
      const sp = STAT_SPELL[kind];
      c.playSeq(ref, sp.seq);
      c.spotAnim(ref, sp.cast, CAST_HEIGHT);
      c.soundAt(n.tile, sp.castSound, AREA_RANGE);
      c.projectile({ ...flight, spotAnimId: sp.travel });
      // A stat already below its base level is never lowered again: the spell splashes.
      const lv = c.world.player.skills[sp.stat];
      if (lv.current >= lv.base && c.world.rng.int(STAT_SPELL_LAND.of - 1) < STAT_SPELL_LAND.in) {
        c.spotAnim(PLAYER, sp.impact, IMPACT_HEIGHT, end);
        c.soundAt(target, sp.impactSound, AREA_RANGE, sp.impactDelayed ? end : undefined);
        c.message(sp.message);
        lower(c, sp.stat, statSpellDrain(lv.current), kind);
      } else {
        c.spotAnim(PLAYER, SPOT.splash, IMPACT_HEIGHT, end);
        c.soundAt(target, SOUND.splash, AREA_RANGE, end);
      }
      s.attacks.push({ tick: c.now, kind, special: true });
      return;
    }
    c.playSeq(ref, b.seq.attack);
    c.spotAnim(ref, SPOT.waveCast, CAST_HEIGHT);
    c.soundAt(n.tile, SOUND.waveCast, AREA_RANGE);
    c.projectile({ ...flight, spotAnimId: SPOT.waveTravel });
    c.queueHit({
      source: ref, target: PLAYER, style: 'magic', maxHit: b.maxHit, prayerTick: c.now, applyTick: c.now + spellDelay(d), accuracy: 'roll',
      blockedByPrayer: true, prayed: { minHit: 0, maxHit: 0 }, capped: true, label: 'Ahrim magic',
      onRoll: (r) => {
        const hit = r.accuracy === 'hit';
        c.spotAnim(PLAYER, hit ? SPOT.waveImpact : SPOT.splash, IMPACT_HEIGHT, end);
        c.soundAt(target, hit ? SOUND.waveImpact : SOUND.splash, AREA_RANGE, end);
        if (!hit || !chance(c, EFFECT_ONE_IN.Ahrim)) return;
        effectGfx(c, SPOT.ahrimEffect, EFFECT_HEIGHT.ahrim);
        lower(c, 'strength', AHRIM_STRENGTH_DRAIN, 'ahrim');
      },
    });
    s.attacks.push({ tick: c.now, kind: 'magic', special: false });
  }

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      if (!inReach(n, c)) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      if (b.style === 'melee') melee(n, c);
      else if (b.id === 'Karil') karil(n, c);
      else ahrim(n, c);
      s.nextAttack = c.now + b.combat.attackSpeed;
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0 && s.attacks.at(-1)?.tick !== c.now) c.playSeq(ref, b.seq.block);
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      c.playSeq(ref, DEATH_SEQ);
    },
  };

  return {
    state: s,
    onTickStart(c) {
      // The crypt's prayer drain: 8 points plus one per brother already killed, every 30 ticks.
      if (!o.drain || c.now <= start || (c.now - start) % PRAYER_DRAIN.every !== 0 || s.deathTick >= 0) return;
      c.drainPrayer(PRAYER_DRAIN.base + o.killed);
      c.message(PRAYER_DRAIN_MESSAGE);
      s.drains.push(c.now);
    },
    controller: (n) => (n.index === npc.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') {
        c.placePlayer(b.player);
        if (!npc.dead) c.moveNpc(npc, b.spawn, 'teleport');
      }
      if (id === 'heal' && !npc.dead) c.setNpcHp(npc, npc.maxHp);
      if (id === 'lowHp' && !npc.dead) c.setNpcHp(npc, Math.max(1, Math.floor(npc.maxHp / 10)));
    },
  };
}
