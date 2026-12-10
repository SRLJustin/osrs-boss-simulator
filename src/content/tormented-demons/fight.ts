// One Tormented Demon in the Ancient Guthixian Temple (docs/bosses/tormented-demons.md): three attack styles, a
// protection prayer that follows every 150 damage, the fire shield and its unshielded attack, the defenceless timer,
// and the bind with two fire bombs.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  AFTER_BIND_DELAY, ATTACK_RANGE, ATTACK_SPEED, BIND, BIND_CAST_HEIGHT, BIND_EVERY, BIND_MESSAGE, BIND_SOUNDS, BOMB, BOMB_MAX, BOMB_MIN,
  DEFENCELESS_TICKS, DEMON_START, DEMONBANE_SPELLS, DESPAWN_AFTER_DEATH, DROP_SOUNDS, FIRST_ATTACK_AFTER_DROP, FIRST_ATTACK_MAX, HEAVY_RANGED,
  IMPACT_HEIGHT, MAGIC_FLIGHT, MAX_HIT, MELEE_TYPE, OPENING_MELEE_ONE_IN, OVERHEAD, PLAYER_START, PRAYER_SWAP_DAMAGE, PROJECTILE_HIT_DELAY,
  RANGED_FLIGHT, SEQ, SHIELD_PERCENT, SHIELD_PIERCING, SLOW_WEAPON_TICKS, SOUND, SPOT, STYLES, SWAP_ATTACK_DELAY, UNSHIELDED_SPEED,
  demonSpawn, unshieldedBonus, type DemonStyle,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const OPT = { style: 'startStyle', prayer: 'startPrayer', binds: 'binds' } as const;
export const PICKS = ['Random', 'Melee', 'Ranged', 'Magic'] as const;
export type Pick = (typeof PICKS)[number];

export const LABEL = {
  melee: 'Tormented Demon melee', ranged: 'Tormented Demon ranged', magic: 'Tormented Demon magic', bomb: 'Tormented Demon fire bomb',
} as const;

export interface DemonOptions { readonly style: Pick; readonly prayer: Pick; readonly binds: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): DemonOptions {
  const pick = (v: unknown): Pick => (PICKS as readonly unknown[]).includes(v) ? (v as Pick) : 'Random';
  return { style: pick(o[OPT.style]), prayer: pick(o[OPT.prayer]), binds: o[OPT.binds] !== false };
}

export type Shield = 'up' | 'down' | 'spent';
export interface AttackLog { readonly tick: number; readonly kind: DemonStyle | 'bind' }
export interface SwapLog { readonly tick: number; readonly to: DemonStyle }
export interface Bombs { readonly tiles: readonly Tile[]; readonly lands: number }
/** The unshielded attack, from its firing to its hit. */
interface Unshielded { readonly speed: number; readonly weapon: number | undefined; readonly spell: number | undefined }

export interface DemonState {
  readonly demon: NpcState;
  style: DemonStyle;
  prayer: DemonStyle;
  shield: Shield;
  /** The player has attacked: the fight is on. */
  started: boolean;
  /** Tick the shield drops after the first attack, -1 = none due. */
  dropAt: number;
  nextAttack: number;
  /** Tick the next bind is due from, -1 before the fight's drop. */
  bindDue: number;
  /** Damage since the last prayer swap. */
  damage: number;
  defenceless: boolean;
  /** Tick it turns defenceless, -1 = none due. */
  defencelessAt: number;
  /** After a bind: stays defenceless until the player's next hit. */
  defencelessUntilHit: boolean;
  /** A 5+ tick unshielded hit has landed (lifts the weak first attack). */
  slowHitLanded: boolean;
  bombs: Bombs[];
  attacks: AttackLog[];
  swaps: SwapLog[];
  deathTick: number;
}

export interface DemonInstance extends EncounterInstance { readonly state: DemonState }

export function createFight(ctx: EncounterContext): DemonInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const demon = ctx.spawnNpc(demonSpawn(DEMON_START));
  const ref = refOf(demon);
  const rng = ctx.world.rng;
  const pick = (p: Pick, opening: boolean): DemonStyle => {
    if (p !== 'Random') return p.toLowerCase() as DemonStyle;
    if (!opening) return STYLES[rng.int(STYLES.length - 1)]!;
    return rng.int(OPENING_MELEE_ONE_IN - 1) === 0 ? 'melee' : rng.int(1) === 0 ? 'ranged' : 'magic';
  };
  const s: DemonState = {
    demon, style: pick(o.style, true), prayer: pick(o.prayer, false), shield: 'up', started: false, dropAt: -1, nextAttack: -1,
    bindDue: -1, damage: 0, defenceless: false, defencelessAt: -1, defencelessUntilHit: false, slowHitLanded: false, bombs: [],
    attacks: [], swaps: [], deathTick: -1,
  };
  ctx.setNpcOverhead(demon, OVERHEAD[s.prayer]);
  ctx.face(demon, PLAYER);
  let unshielded: Unshielded | null = null;
  /** The unshielded hit has landed: the next attack restores the shield. */
  let spentLanded = false;
  let lastSpell: number | undefined;
  let lastStyle: DemonStyle = 'melee';
  /** Tick the unshielded attack's 4-tick speed readies the player's next attack, -1 = none. */
  let fastAt = -1;
  let baseDefence = demon.defence;

  function setDefenceless(c: EncounterContext, on: boolean): void {
    s.defenceless = on;
    if (on) {
      s.defencelessAt = -1;
      c.spotAnim(ref, SPOT.defenceless, 0);
      baseDefence = demon.defence;
      // 100% accuracy [W]: the encounter API has no accuracy override, so its Defence level drops to 0 (near-certain hits).
      Object.assign(demon, { defence: 0 });
    } else {
      s.defencelessUntilHit = false;
      Object.assign(demon, { defence: baseDefence });
    }
  }

  function dropShield(c: EncounterContext, withSeq: boolean): void {
    s.shield = 'down';
    spentLanded = false;
    c.spotAnim(ref, SPOT.drop, 0);
    if (!withSeq) return;
    c.playSeq(ref, SEQ.explosion);
    for (const [id, delay] of DROP_SOUNDS) c.sound(id, delay);
    if (s.defencelessAt < 0 && !s.defenceless) s.defencelessAt = c.now + DEFENCELESS_TICKS;
    if (s.bindDue < 0) s.bindDue = c.now + BIND_EVERY;
  }

  function swapPrayer(c: EncounterContext, to: DemonStyle): void {
    s.prayer = to;
    s.damage = 0;
    s.nextAttack = c.now + SWAP_ATTACK_DELAY;
    c.setNpcOverhead(demon, OVERHEAD[to]);
    s.swaps.push({ tick: c.now, to });
  }

  function bombTiles(c: EncounterContext): Tile[] {
    const here = c.world.player.tile;
    const beside: Tile[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if ((dx || dy) && c.world.collision.canStep({ ...here, size: 1 }, dx, dy)) beside.push({ ...here, x: here.x + dx, y: here.y + dy });
      }
    }
    return beside.length ? [here, beside[rng.int(beside.length - 1)]!] : [here];
  }

  function bind(c: EncounterContext, n: NpcState): void {
    s.bindDue = c.now + BIND_EVERY;
    s.nextAttack = c.now + AFTER_BIND_DELAY;
    s.attacks.push({ tick: c.now, kind: 'bind' });
    c.playSeq(ref, SEQ.explosion);
    c.spotAnim(ref, SPOT.bindCast, BIND_CAST_HEIGHT);
    c.projectile({
      spotAnimId: SPOT.bind, source: ref, sourceTile: n.tile, target: PLAYER, startCycle: BIND.start, endCycle: BIND.end,
      startHeight: BIND.startHeight, endHeight: BIND.endHeight, slope: BIND.slope, progress: BIND.progress,
    });
    c.spotAnim(PLAYER, SPOT.bindImpact, IMPACT_HEIGHT);
    for (const [id, delay] of BIND_SOUNDS) c.sound(id, delay);
    c.message(BIND_MESSAGE);
    c.holdPlayer(c.now + BIND.holdTicks, false);
    const tiles = bombTiles(c);
    for (const tile of tiles) {
      c.projectileToTile({
        spotAnimId: SPOT.bomb, source: ref, sourceTile: n.tile, targetTile: tile, startCycle: BOMB.start, endCycle: BOMB.end,
        startHeight: BOMB.startHeight, endHeight: BOMB.endHeight, slope: BOMB.slope, progress: BOMB.progress,
      });
      c.mapAnim(tile, SPOT.bombShadow, 0, BOMB.shadowDelay);
      c.mapAnim(tile, SPOT.bombBlast, 0, BOMB.blastDelay);
    }
    s.bombs.push({ tiles, lands: c.now + BOMB.ticks });
    // The shield drops after every bomb and it always changes style [W].
    dropShield(c, false);
    const others = STYLES.filter((x) => x !== s.style);
    s.style = others[rng.int(others.length - 1)]!;
    if (s.defenceless) s.defencelessUntilHit = true;
    s.defencelessAt = c.now + DEFENCELESS_TICKS;
  }

  function attack(c: EncounterContext, n: NpcState, style: DemonStyle): void {
    const at = c.now;
    s.nextAttack = at + ATTACK_SPEED;
    s.attacks.push({ tick: at, kind: style });
    const first = s.attacks.filter((a) => a.kind !== 'bind').length === 1;
    const maxHit = first && style !== 'melee' && !s.slowHitLanded ? FIRST_ATTACK_MAX : MAX_HIT;
    c.playSeq(ref, SEQ[style]);
    if (style === 'melee') {
      c.spotAnim(ref, SPOT.melee, 0);
      c.sound(SOUND.melee);
      c.queueHit({
        source: ref, target: PLAYER, style: 'melee', meleeType: MELEE_TYPE, maxHit, prayerTick: at, applyTick: at,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee,
      });
      return;
    }
    const f = style === 'ranged' ? RANGED_FLIGHT : MAGIC_FLIGHT;
    if (style === 'ranged') c.spotAnim(ref, SPOT.rangedCast, 0);
    c.projectile({
      spotAnimId: style === 'ranged' ? SPOT.ranged : SPOT.magic, source: ref, sourceTile: n.tile, target: PLAYER, startCycle: f.start,
      endCycle: f.end, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
    });
    if (style === 'magic') c.spotAnim(PLAYER, SPOT.magicImpact, IMPACT_HEIGHT, f.end);
    c.sound(style === 'ranged' ? SOUND.ranged : SOUND.magic, f.end);
    // UNVERIFIED: the protection prayer is read on the attack tick (its impact gfx is sent with the cast).
    c.queueHit({
      source: ref, target: PLAYER, style, maxHit, prayerTick: at, applyTick: at + PROJECTILE_HIT_DELAY,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: style === 'ranged' ? LABEL.ranged : LABEL.magic,
    });
  }

  const under = (n: NpcState, p: Tile): boolean =>
    p.x >= n.tile.x && p.x < n.tile.x + n.spawn.size && p.y >= n.tile.y && p.y < n.tile.y + n.spawn.size;

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      if (c.now === s.dropAt) dropShield(c, true);
      if (!s.defenceless && c.now === s.defencelessAt) setDefenceless(c, true);
      if (!s.started) return;
      const p = c.world.player;
      if (p.dead) return;
      const me = { ...n.tile, size: n.spawn.size };
      const pa = { ...p.tile, size: 1 };
      const inRange = c.world.distance(me, pa) <= ATTACK_RANGE && c.world.collision.hasLineOfSight(me, pa);
      const ready = c.now >= s.nextAttack;
      if (ready && o.binds && s.bindDue >= 0 && c.now >= s.bindDue && inRange) {
        bind(c, n);
        return;
      }
      if (s.style === 'melee') {
        if (c.world.inMeleeRange(me, pa) || under(n, p.tile)) {
          if (ready) attack(c, n, 'melee');
          return;
        }
        // When it cannot reach the player to melee it fires magic or ranged instead [W].
        const moved = c.stepToward(n, p.tile);
        if (!moved && ready && inRange) attack(c, n, rng.int(1) === 0 ? 'ranged' : 'magic');
        return;
      }
      if (!inRange) {
        c.stepToward(n, p.tile);
        return;
      }
      if (ready) attack(c, n, s.style);
    },
    modifyIncoming(n, hit, c) {
      let damage = hit.damage;
      const style = hit.style === 'typeless' ? null : hit.style;
      const u = hit.source.kind === 'player' && style ? unshielded : null;
      let bonus = 0;
      if (u) {
        unshielded = null;
        spentLanded = true;
        const eligible = style === 'melee' ? hit.meleeType === 'crush'
          : style === 'ranged' ? u.weapon !== undefined && (HEAVY_RANGED as readonly number[]).includes(u.weapon)
            : u.spell !== undefined;
        bonus = eligible ? unshieldedBonus(u.speed) : 0;
        if (u.speed >= SLOW_WEAPON_TICKS && damage > 0) s.slowHitLanded = true;
      }
      const weapon = c.world.player.equipment.weapon?.id;
      const pierces = (weapon !== undefined && (SHIELD_PIERCING as readonly number[]).includes(weapon))
        || (style === 'magic' && lastSpell !== undefined && (DEMONBANE_SPELLS as readonly number[]).includes(lastSpell));
      if (style && style === s.prayer) damage = Math.floor(bonus / 3);
      else if (u) damage += bonus;
      else if (!pierces) damage = Math.floor((damage * SHIELD_PERCENT) / 100);
      if (hit.source.kind === 'player' && s.defencelessUntilHit) setDefenceless(c, false);
      if (style) lastStyle = style;
      s.damage += damage;
      if (s.damage >= PRAYER_SWAP_DAMAGE && damage < n.hp) swapPrayer(c, lastStyle);
      return damage;
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      c.playSeq(ref, SEQ.death);
      c.spotAnim(ref, SPOT.death, 0);
      c.setNpcOverhead(demon, null);
      if (s.defenceless) Object.assign(demon, { defence: baseDefence });
    },
  };

  return {
    state: s,
    onTickStart(c) {
      if (c.now === fastAt) {
        fastAt = -1;
        c.readyPlayerAttack();
      }
      // Bombs land before the player's step this tick and still land if the demon died [W].
      const due = s.bombs.filter((b) => b.lands === c.now);
      if (!due.length) return;
      s.bombs = s.bombs.filter((b) => b.lands !== c.now);
      c.sound(SOUND.bombs);
      const p = c.world.player;
      for (const b of due) {
        if (p.dead || !b.tiles.some((t) => t.x === p.tile.x && t.y === p.tile.y)) continue;
        c.queueHit({
          source: ref, target: PLAYER, style: 'typeless', minHit: BOMB_MIN, maxHit: BOMB_MAX, prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: LABEL.bomb,
        });
      }
    },
    onPlayerAttack(target, c, spell) {
      if (target.index !== demon.index || demon.dead) return;
      lastSpell = spell;
      if (!s.started) {
        s.started = true;
        c.spotAnim(ref, SPOT.shield, 0);
        s.dropAt = c.now + 1;
        s.nextAttack = s.dropAt + FIRST_ATTACK_AFTER_DROP;
        return;
      }
      if (s.shield === 'down') {
        const speed = c.world.player.attackTimer;
        unshielded = { speed, weapon: c.world.player.equipment.weapon?.id, spell };
        s.shield = 'spent';
        c.spotAnim(ref, SPOT.shield, 0);
        if (speed > UNSHIELDED_SPEED) fastAt = c.now + UNSHIELDED_SPEED;
      } else if (s.shield === 'spent') {
        if (spentLanded) {
          s.shield = 'up';
          c.spotAnim(ref, SPOT.restore, 0);
        }
      } else c.spotAnim(ref, SPOT.shield, 0);
    },
    controller: (n) => (n.index === demon.index ? controller : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running'),
    practice(id, c) {
      if (demon.dead) return;
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'heal') c.setNpcHp(demon, demon.maxHp);
      if (!s.started && id !== 'start' && id !== 'heal') {
        s.started = true;
        s.nextAttack = c.now + FIRST_ATTACK_AFTER_DROP;
      }
      if (id === 'bind') bind(c, demon);
      if (id === 'drop') dropShield(c, true);
      if (id === 'defenceless' && !s.defenceless) setDefenceless(c, true);
      if (id === 'swap') swapPrayer(c, STYLES.filter((x) => x !== s.prayer)[rng.int(1)]!);
    },
  };
}
