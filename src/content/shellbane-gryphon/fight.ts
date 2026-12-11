// The Shellbane Gryphon in its cave (docs/bosses/shellbane-gryphon.md): melee, the odd ranged attack, and three
// specials - whirlwinds, corrosive spit and the knockback.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  ATTACK_SPEED, BOSS_START, CORRODE_END, CORRODE_TICKS, DESPAWN_AFTER_DEATH, FIRST_ATTACK, KNOCKBACK, KNOCKBACK_ONE_IN,
  MAX_HIT, MESSAGES, PLAYER_START, RANGED, RANGED_ONE_IN, SEQ, SIZE, SOUND, SPECIAL_EVERY, SPIT, SPIT_SOUND_RANGE, SPOT, STUN_SPOT, TORTUGAN_SHIELD,
  WHIRL, WHIRL_BURST, WHIRL_IDLE_AFTER, WHIRL_RADIUS, WHIRL_SEQ, WHIRL_SHAPE, WHIRL_TICK, bossSpawn, corrodeDamage, spitSplash, whirlLoc,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };

/** Option ids (index.ts lists them). */
export const SHIELD_OPTION = 'tortuganShield';
export const HEAVY_OPTION = 'heavyGear';
export const SPECIALS_OPTION = 'specials';

export interface GryphonOptions { readonly shield: boolean; readonly heavy: boolean; readonly specials: boolean }

/** A missing value is the default (all on), so tests start plain. */
export function readOptions(o: EncounterOptions): GryphonOptions {
  return { shield: o[SHIELD_OPTION] !== false, heavy: o[HEAVY_OPTION] !== false, specials: o[SPECIALS_OPTION] !== false };
}

export type AttackKind = 'melee' | 'ranged' | 'spit' | 'whirlwind' | 'knockback';
export interface AttackLog { readonly tick: number; readonly kind: AttackKind }

export interface Whirlwind { readonly tile: Tile; strength: number; active: boolean }

export interface GryphonState {
  boss: NpcState;
  deathTick: number;
  nextAttack: number;
  attacks: AttackLog[];
  /** Attacks since the last special, and the count that brings the next one. */
  sinceSpecial: number;
  specialAt: number;
  /** Practice: the next attack is this one. */
  forced: AttackKind | null;
  whirlwinds: Whirlwind[];
  /** Tick the whirlwinds turn active and burst; -1 = none up. */
  activateAt: number;
  burstAt: number;
  /** Spit in flight: its tile and landing tick. */
  spit: { tile: Tile; land: number } | null;
  /** Corrosion: the tick it started, -1 = none. */
  corrodeFrom: number;
  /** Knockback stun window (heavy player): he strikes on `until` unless attacked first. */
  stun: { until: number; attacked: boolean } | null;
  noShieldWarned: boolean;
}

export interface GryphonInstance extends EncounterInstance { readonly state: GryphonState }

const sameTile = (a: Tile, b: Tile) => a.x === b.x && a.y === b.y && a.plane === b.plane;
const ref = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export function createFight(ctx: EncounterContext): GryphonInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn(BOSS_START));
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  ctx.playSeq(ref(boss), SEQ.spawn);
  const rng = ctx.world.rng;
  const nextSpecialAt = () => SPECIAL_EVERY.min + rng.int(SPECIAL_EVERY.max - SPECIAL_EVERY.min);
  const s: GryphonState = {
    boss, deathTick: -1, nextAttack: ctx.now + FIRST_ATTACK, attacks: [], sinceSpecial: 0, specialAt: nextSpecialAt(), forced: null,
    whirlwinds: [], activateAt: -1, burstAt: -1, spit: null, corrodeFrom: -1, stun: null, noShieldWarned: false,
  };

  // Scheduled events run in onTickStart, before the player moves that tick (the recorded spit and whirlwind tiles).
  const timers: { tick: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, fn: (c: EncounterContext) => void) => timers.push({ tick, fn });

  const shieldWorn = (c: EncounterContext) => o.shield || c.world.player.equipment.cape?.id === TORTUGAN_SHIELD;
  const wearsAnything = (c: EncounterContext) => Object.values(c.world.player.equipment).some((x) => x !== undefined);

  function melee(c: EncounterContext) {
    const shield = shieldWorn(c);
    if (!shield && !s.noShieldWarned) {
      s.noShieldWarned = true;
      c.message(MESSAGES.noShield);
    }
    c.playSeq(ref(boss), SEQ.melee);
    // Without the tortugan shield Protect from Melee does not stop it. UNVERIFIED: how much gets through (here all).
    c.queueHit({
      source: ref(boss), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: MAX_HIT.melee,
      prayed: shield ? undefined : { minHit: 0, maxHit: MAX_HIT.melee },
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Gryphon melee',
    });
  }

  function ranged(c: EncounterContext) {
    c.playSeq(ref(boss), SEQ.ranged);
    c.projectile({
      spotAnimId: SPOT.rangedProjectile, source: ref(boss), sourceTile: boss.tile, target: PLAYER, startCycle: RANGED.start,
      endCycle: RANGED.end, startHeight: RANGED.startHeight, endHeight: RANGED.endHeight, slope: RANGED.slope, progress: RANGED.progress,
    });
    c.spotAnim(PLAYER, SPOT.rangedImpact, RANGED.impactHeight, RANGED.impactDelay);
    c.sound(SOUND.rangedImpact, RANGED.impactDelay);
    const land = c.now + RANGED.hitDelay;
    c.queueHit({
      source: ref(boss), target: PLAYER, style: 'ranged', maxHit: MAX_HIT.ranged,
      prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Gryphon ranged',
    });
  }

  function corrodeHit(c: EncounterContext, i: number) {
    if (s.corrodeFrom < 0) return;
    if (!wearsAnything(c)) {
      // Taking everything off clears it [W].
      s.corrodeFrom = -1;
      c.message(MESSAGES.corrodeEnd);
      return;
    }
    // Fixed by the ranged defence worn at each hit (every recorded hit 3 at one defence).
    const dmg = corrodeDamage(c.playerBonuses().defence.ranged);
    c.queueHit({
      source: ref(boss), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg,
      prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Corrosion',
    });
    if (i === CORRODE_TICKS.length - 1) {
      const from = s.corrodeFrom;
      at(from + CORRODE_END, (cc) => {
        if (s.corrodeFrom !== from) return;
        s.corrodeFrom = -1;
        cc.message(MESSAGES.corrodeEnd);
      });
    }
  }

  function spit(c: EncounterContext) {
    c.playSeq(ref(boss), SEQ.spit);
    const t0 = c.now;
    at(t0 + SPIT.launch, (cc) => {
      const tile = cc.world.player.tile;
      s.spit = { tile, land: t0 + SPIT.land };
      cc.projectileToTile({
        spotAnimId: SPOT.spitProjectile, source: ref(boss), sourceTile: boss.tile, targetTile: tile, startCycle: SPIT.start,
        endCycle: SPIT.end, startHeight: SPIT.startHeight, endHeight: SPIT.endHeight, slope: SPIT.slope, progress: SPIT.progress,
      });
    });
    at(t0 + SPIT.land, (cc) => {
      const hit = s.spit;
      s.spit = null;
      if (!hit) return;
      cc.mapAnim(hit.tile, spitSplash(hit.tile, boss.tile), 0);
      cc.soundAt(hit.tile, SOUND.spitLand, SPIT_SOUND_RANGE);
      if (!sameTile(cc.world.player.tile, hit.tile) || !wearsAnything(cc) || s.corrodeFrom >= 0) return;
      const from = cc.now;
      s.corrodeFrom = from;
      cc.message(MESSAGES.corrode);
      CORRODE_TICKS.forEach((d, i) => {
        if (d === 0) corrodeHit(cc, i);
        else at(from + d, (c3) => s.corrodeFrom === from && corrodeHit(c3, i));
      });
    });
  }

  function formWhirlwind(c: EncounterContext) {
    const tile = c.world.player.tile;
    c.sound(SOUND.whirlForm);
    const w = s.whirlwinds.find((x) => sameTile(x.tile, tile));
    if (w) {
      if (w.strength >= WHIRL.maxStrength) return;
      c.removeLoc(tile, WHIRL_SHAPE);
      c.addLoc({ id: whirlLoc(w.strength + 1, false), tile, shape: WHIRL_SHAPE, rotation: 0 });
      c.locAnim(tile, WHIRL_SEQ.grow(w.strength));
      w.strength++;
      const n = w.strength;
      at(c.now + WHIRL_IDLE_AFTER.grow, (cc) => !w.active && w.strength === n && cc.locAnim(tile, WHIRL_SEQ.inactiveIdle(n)));
      return;
    }
    const nw: Whirlwind = { tile, strength: 1, active: false };
    s.whirlwinds.push(nw);
    c.addLoc({ id: whirlLoc(1, false), tile, shape: WHIRL_SHAPE, rotation: 0 });
    c.locAnim(tile, WHIRL_SEQ.spawn);
    at(c.now + WHIRL_IDLE_AFTER.spawn, (cc) => !nw.active && nw.strength === 1 && cc.locAnim(tile, WHIRL_SEQ.inactiveIdle(1)));
  }

  function activate(c: EncounterContext) {
    c.sound(SOUND.whirlActive);
    for (const w of s.whirlwinds) {
      w.active = true;
      c.removeLoc(w.tile, WHIRL_SHAPE);
      c.addLoc({ id: whirlLoc(w.strength, true), tile: w.tile, shape: WHIRL_SHAPE, rotation: 0 });
      c.locAnim(w.tile, WHIRL_SEQ.toActive(w.strength));
      at(c.now + WHIRL_IDLE_AFTER.activate, (cc) => w.active && s.whirlwinds.includes(w) && cc.locAnim(w.tile, WHIRL_SEQ.activeIdle(w.strength)));
    }
  }

  function clearWhirlwinds(c: EncounterContext) {
    for (const w of s.whirlwinds) c.removeLoc(w.tile, WHIRL_SHAPE);
    s.whirlwinds = [];
    s.activateAt = -1;
    s.burstAt = -1;
  }

  function burst(c: EncounterContext) {
    c.message(MESSAGES.burst);
    const p = c.world.player.tile;
    const gone = s.whirlwinds;
    for (const w of gone) {
      c.locAnim(w.tile, WHIRL_SEQ.explode(w.strength));
      const d = Math.max(Math.abs(p.x - w.tile.x), Math.abs(p.y - w.tile.y));
      if (d > WHIRL_RADIUS[w.strength - 1]!) continue;
      const [min, max] = WHIRL_BURST[w.strength - 1]!;
      c.queueHit({
        source: ref(boss), target: PLAYER, style: 'typeless', minHit: min, maxHit: max,
        prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Whirlwind burst',
      });
    }
    s.whirlwinds = [];
    s.activateAt = -1;
    s.burstAt = -1;
    // The explosion seq runs 50 cycles; the loc goes once it ends. UNVERIFIED (no burst recorded).
    at(c.now + 2, (cc) => gone.forEach((w) => !s.whirlwinds.some((x) => sameTile(x.tile, w.tile)) && cc.removeLoc(w.tile, WHIRL_SHAPE)));
  }

  function whirlwind(c: EncounterContext) {
    c.playSeq(ref(boss), SEQ.whirlwind);
    c.message(MESSAGES.whirlwind);
    const t0 = c.now;
    for (let i = 0; i < WHIRL.count; i++) at(t0 + WHIRL.first + i * WHIRL.every, formWhirlwind);
    const last = t0 + WHIRL.first + (WHIRL.count - 1) * WHIRL.every;
    s.activateAt = last + WHIRL.activateAfter;
    s.burstAt = s.activateAt + WHIRL.burstAfter;
    at(s.activateAt, activate);
    at(s.burstAt, burst);
  }

  /** Throw the player up to KNOCKBACK.throwTiles away from his centre, stopping at walls; up to 30, no stun [W]. */
  function throwPlayer(c: EncounterContext) {
    const p = c.world.player.tile;
    // Straight out from the side he stands on (diagonal only from a corner).
    const away = (v: number, lo: number) => (v < lo ? -1 : v > lo + SIZE - 1 ? 1 : 0);
    const dx = away(p.x, boss.tile.x), dy = away(p.y, boss.tile.y);
    let at2 = p;
    for (let i = 0; i < KNOCKBACK.throwTiles; i++) {
      if (!c.world.collision.canStep({ ...at2, size: 1 }, dx, dy)) break;
      at2 = { ...at2, x: at2.x + dx, y: at2.y + dy };
    }
    if (!sameTile(at2, p)) c.forceMovePlayer(at2, 0, KNOCKBACK.throwCycles, { lockUntil: c.now });
    c.queueHit({
      source: ref(boss), target: PLAYER, style: 'typeless', maxHit: MAX_HIT.knockback,
      prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Gryphon knockback',
    });
  }

  function knockback(c: EncounterContext) {
    c.playSeq(ref(boss), SEQ.melee);
    if (!o.heavy) {
      throwPlayer(c);
      return;
    }
    s.stun = { until: c.now + KNOCKBACK.stunTicks, attacked: false };
    c.spotAnim(ref(boss), STUN_SPOT.id, STUN_SPOT.height);
  }

  function pickSpecial(): AttackKind {
    const whirlUp = s.whirlwinds.length > 0 || s.burstAt >= 0;
    const kbOneIn = o.heavy ? KNOCKBACK_ONE_IN.heavy : KNOCKBACK_ONE_IN.light;
    if (rng.int(kbOneIn - 1) === 0) return 'knockback';
    // UNVERIFIED: no second whirlwind while the first is still up (never seen; the recording's specials are 30+ ticks apart).
    if (whirlUp) return 'spit';
    return rng.int(1) === 0 ? 'whirlwind' : 'spit';
  }

  function attack(c: EncounterContext, inMelee = true) {
    let kind: AttackKind;
    if (s.forced) {
      kind = s.forced;
      s.forced = null;
      if (kind !== 'melee' && kind !== 'ranged') s.sinceSpecial = 0;
    } else {
      s.sinceSpecial++;
      if (o.specials && s.sinceSpecial >= s.specialAt) {
        kind = pickSpecial();
        s.sinceSpecial = 0;
        s.specialAt = nextSpecialAt();
      } else {
        kind = rng.int(RANGED_ONE_IN - 1) === 0 ? 'ranged' : 'melee';
      }
    }
    // Out of reach the melee is a ranged attack [REC quest: 13 of 13]; the knockback too (UNVERIFIED).
    if (!inMelee && (kind === 'melee' || kind === 'knockback')) kind = 'ranged';
    if (kind === 'melee') melee(c);
    else if (kind === 'ranged') ranged(c);
    else if (kind === 'spit') spit(c);
    else if (kind === 'whirlwind') whirlwind(c);
    else knockback(c);
    s.attacks.push({ tick: c.now, kind });
    s.nextAttack = c.now + ATTACK_SPEED;
  }

  const under = (p: Tile) => p.x >= boss.tile.x && p.x < boss.tile.x + SIZE && p.y >= boss.tile.y && p.y < boss.tile.y + SIZE;

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === s.deathTick + DESPAWN_AFTER_DEATH) {
          clearWhirlwinds(c);
          c.despawnNpc(n);
        }
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      if (s.stun) {
        if (c.now < s.stun.until) return;
        s.stun = null;
        c.message(MESSAGES.regains);
        c.playSeq(ref(boss), SEQ.melee);
        throwPlayer(c);
        s.nextAttack = c.now + ATTACK_SPEED;
        return;
      }
      // No attack while the player stands under him [REC t58: under, attack held to t60].
      if (under(p.tile)) return;
      const reach = () => c.world.inMeleeRange({ ...n.tile, size: SIZE }, { ...p.tile, size: 1 });
      // He walks into melee reach and swings on the step tick from the new tile [REC t37..t43, t49 step NE + melee].
      if (!reach()) {
        if (c.stepToward(n, p.tile)) {
          if (!reach()) return;
        } else {
          // Blocked from stepping closer: ranged or a special from where he stands, on his clock [REC quest].
          if (c.now >= s.nextAttack) attack(c, false);
          return;
        }
      }
      if (c.now >= s.nextAttack) attack(c);
    },
    onHit(_n, _damage, _before, c) {
      c.sound(SOUND.hurt);
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      s.stun = null;
      c.playSeq(ref(boss), SEQ.death);
    },
  };

  return {
    state: s,
    onTickStart(c) {
      const due = timers.filter((x) => x.tick <= c.now);
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i]!.tick <= c.now) timers.splice(i, 1);
      for (const x of due) x.fn(c);
      // Active whirlwinds hurt every tick the player stands on one [W].
      if (s.activateAt >= 0 && c.now > s.activateAt && c.now < s.burstAt) {
        const w = s.whirlwinds.find((x) => x.active && sameTile(x.tile, c.world.player.tile));
        if (w) {
          const [min, max] = WHIRL_TICK[w.strength - 1]!;
          c.queueHit({
            source: ref(boss), target: PLAYER, style: 'typeless', minHit: min, maxHit: max,
            prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Whirlwind',
          });
        }
      }
    },
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    onPlayerAttack(target, c) {
      // Heavy player answering the knockback in its stun window: he is shoved back a tile and the next attack is ready [W].
      if (!s.stun || target.index !== boss.index || c.now >= s.stun.until) return;
      s.stun = null;
      const p = c.world.player.tile;
      const dx = Math.sign(boss.tile.x + 1.5 - p.x), dy = Math.sign(boss.tile.y + 1.5 - p.y);
      const to = { ...boss.tile, x: boss.tile.x + dx * KNOCKBACK.pushTiles, y: boss.tile.y + dy * KNOCKBACK.pushTiles };
      if (c.world.collision.canStep({ ...boss.tile, size: SIZE }, dx, dy)) c.forceMoveNpc(boss, to, 0, KNOCKBACK.pushCycles);
      c.readyPlayerAttack();
      s.nextAttack = c.now + ATTACK_SPEED;
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
      else if (id === 'whirlwind' || id === 'spit' || id === 'knockback' || id === 'ranged') s.forced = id;
    },
  };
}
