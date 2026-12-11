// Sarachnis and her spawns in the burial crypt lair (docs/bosses/sarachnis.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  ARANEA_BOOTS, ARANEA_MESSAGE, ATTACK_SPEED, BOLT_GFX, CORNERS, DESPAWN_AFTER_DEATH, FIRST_ATTACK, FLIGHT, HEAL, HEAL_DELAY, LEECH_MESSAGE,
  MAGE_FIRST_CAST, MAGE_RANGE, MAX_HIT, MELEE_TYPE, PLAYER_START, PROJ, RUN_TILES, SEQ, SOUND, SPAWN_AREA, SPAWN_AT, SPAWN_DEATH_LAG,
  SPAWN_DEATH_RANGE, SPAWN_SPEED, SPOT, UNDER_STEPS, WEB_BIND_TICKS, WEB_CHANCE, WEB_LOC, WEB_MIN_GAP, WEB_SAY, flightEnd, landTicks,
  sarachnisSpawn,
  spawnOf, type StartMode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const START_OPTION = 'sarachnisStart';
export const SPAWNS_OPTION = 'sarachnisSpawns';

/** Hit labels (damage table, heal rule, tests). */
export const LABEL = {
  melee: 'Sarachnis melee', ranged: 'Sarachnis ranged', spawnMelee: 'Spawn of Sarachnis melee', spawnMagic: 'Spawn of Sarachnis magic',
} as const;

export interface SarachnisOptions { readonly start: StartMode; readonly spawns: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): SarachnisOptions {
  return { start: o[START_OPTION] === 'Beside her' ? 'Beside her' : 'Entrance', spawns: o[SPAWNS_OPTION] !== false };
}

export type AttackKind = 'melee' | 'ranged' | 'web' | 'bite' | 'bolt';
export interface AttackLog { readonly tick: number; readonly who: number; readonly kind: AttackKind; readonly lands: number }

export interface SarachnisState {
  boss: NpcState | null;
  spawns: NpcState[];
  /** Tick each npc index died. */
  deaths: Map<number, number>;
  attacks: AttackLog[];
  /** Tick she next attacks (her 4-tick clock). */
  nextAttack: number;
  /** Tick of her last web (-Infinity before the first). */
  lastWeb: number;
  /** Tick her web in flight lands, or -1. */
  webLands: number;
  /** Corner she runs to after a web, or null. */
  runTo: Tile | null;
  /** Spawn thresholds passed (0..2). */
  waves: number;
  /** Ticks the player was bound by a web (for tests and helpers). */
  binds: number[];
  /** Heals she took from her own hits (tick applied). */
  heals: { tick: number; amount: number }[];
  /** Heals due next tick. */
  pendingHeals: { tick: number; amount: number }[];
  /** The web loc on a bound player's tile and the tick it goes (unset until the first bind). */
  webLoc?: { tile: Tile; until: number } | undefined;
}

export interface SarachnisInstance extends EncounterInstance { readonly state: SarachnisState }

const area = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const sign = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
/** Chebyshev distance from an npc's south-west tile to a tile: what her and the bolt's flight times count. */
const swDistance = (n: NpcState, p: Tile) => Math.max(Math.abs(p.x - n.tile.x), Math.abs(p.y - n.tile.y));
const same = (a: Tile, b: Tile) => a.x === b.x && a.y === b.y;
const overlaps = (a: Tile, sa: number, b: Tile, sb: number) => a.x < b.x + sb && b.x < a.x + sa && a.y < b.y + sb && b.y < a.y + sa;
const under = (n: NpcState, p: Tile) => p.x >= n.tile.x && p.x < n.tile.x + n.spawn.size && p.y >= n.tile.y && p.y < n.tile.y + n.spawn.size;
const cornerDistance = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function createFight(ctx: EncounterContext): SarachnisInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START[o.start]);
  const s: SarachnisState = {
    boss: null, spawns: [], deaths: new Map(), attacks: [], nextAttack: ctx.now + FIRST_ATTACK, lastWeb: -Infinity, webLands: -1, runTo: null,
    waves: 0, binds: [], heals: [], pendingHeals: [],
  };
  /** Spawns killed with her: tick their death seq and sound play. */
  const lateDeaths = new Map<number, number>();
  const boss = ctx.spawnNpc(sarachnisSpawn());
  s.boss = boss;
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  let forceWeb = false;
  const nextSpawn = new Map<number, number>();
  const controllers = new Map<number, NpcController>();

  function web(n: NpcState, c: EncounterContext): void {
    const p = c.world.player.tile;
    const end = flightEnd('web', swDistance(n, p));
    c.playSeq(refOf(n), SEQ.ranged);
    c.say(n, WEB_SAY);
    c.projectile({
      spotAnimId: SPOT.web, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start, endCycle: end,
      startHeight: PROJ.web.startHeight, endHeight: PROJ.web.endHeight, slope: FLIGHT.slope, progress: PROJ.web.progress,
    });
    s.webLands = c.now + landTicks(end);
    s.lastWeb = c.now;
    const near = CORNERS.reduce((a, b) => (cornerDistance(b, n.tile) < cornerDistance(a, n.tile) ? b : a));
    const others = CORNERS.filter((t) => t !== near);
    s.runTo = others[c.world.rng.int(others.length - 1)]!;
    s.attacks.push({ tick: c.now, who: n.index, kind: 'web', lands: s.webLands });
  }

  function attack(n: NpcState, c: EncounterContext): void {
    const p = c.world.player.tile;
    const melee = c.world.inMeleeRange(area(n), { ...p, size: 1 });
    if (melee) {
      c.playSeq(refOf(n), SEQ.melee);
      c.sound(SOUND.melee);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: MELEE_TYPE, maxHit: MAX_HIT.melee,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee,
      });
      s.attacks.push({ tick: c.now, who: n.index, kind: 'melee', lands: c.now });
      return;
    }
    const end = flightEnd('barb', swDistance(n, p));
    const at = c.now + landTicks(end);
    c.playSeq(refOf(n), SEQ.ranged);
    c.sound(SOUND.ranged);
    c.projectile({
      spotAnimId: SPOT.barb, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start, endCycle: end,
      startHeight: PROJ.barb.startHeight, endHeight: PROJ.barb.endHeight, slope: FLIGHT.slope, progress: PROJ.barb.progress,
    });
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'ranged', maxHit: MAX_HIT.ranged,
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.ranged,
    });
    s.attacks.push({ tick: c.now, who: n.index, kind: 'ranged', lands: at });
  }

  /** Up to RUN_TILES naive steps (diagonal first) toward the corner; true once there. */
  function run(n: NpcState, c: EncounterContext, to: Tile): boolean {
    let at = n.tile;
    for (let i = 0; i < RUN_TILES && !same(at, to); i++) at = { ...at, x: at.x + sign(to.x - at.x), y: at.y + sign(to.y - at.y) };
    c.moveNpc(n, at, 'run');
    return same(at, to);
  }

  function summon(c: EncounterContext): void {
    for (const kind of ['melee', 'mage'] as const) {
      const a = SPAWN_AREA[kind];
      const tile = { x: a.x0 + c.world.rng.int(a.x1 - a.x0), y: a.y0 + c.world.rng.int(a.y1 - a.y0), plane: boss.tile.plane };
      const m = c.spawnNpc(spawnOf(kind, tile));
      c.setTarget(m, PLAYER);
      c.face(m, PLAYER);
      s.spawns.push(m);
      nextSpawn.set(m.index, c.now + (kind === 'mage' ? MAGE_FIRST_CAST : 1));
      controllers.set(m.index, kind === 'melee' ? meleeSpawn() : mageSpawn());
    }
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= (s.deaths.get(n.index) ?? Infinity) + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      if (c.world.player.dead) return;
      if (s.runTo) {
        if (run(n, c, s.runTo)) {
          s.runTo = null;
          s.nextAttack = c.now + 1;
          c.face(n, PLAYER);
        }
        return;
      }
      const p = c.world.player.tile;
      if (under(n, p)) {
        stepOff(n, c);
        return;
      }
      const webDue = forceWeb || (c.now - s.lastWeb >= WEB_MIN_GAP && c.world.rng.int(WEB_CHANCE.den - 1) < WEB_CHANCE.num);
      // A web on a tick her attack is due comes with the attack; the web's seq is the one shown.
      if (c.now >= s.nextAttack) {
        attack(n, c);
        s.nextAttack = c.now + ATTACK_SPEED;
      }
      if (webDue) {
        forceWeb = false;
        web(n, c);
      }
    },
    onHit(n, _damage, hpBefore, c) {
      c.sound(SOUND.hurt);
      if (!o.spawns || n.hp <= 0) return;
      while (s.waves < SPAWN_AT.length && hpBefore > SPAWN_AT[s.waves]! && n.hp <= SPAWN_AT[s.waves]!) {
        s.waves++;
        summon(c);
      }
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      s.runTo = null;
      c.playSeq(refOf(n), SEQ.death);
      c.sound(SOUND.death);
      for (const m of s.spawns) if (!m.dead) c.damageNpc(m, m.hp, refOf(n));
    },
  };

  /** Killed by the player: seq and sound now. Killed with her: both a tick later, the sound on its tile. */
  function spawnDeath(m: NpcState, c: EncounterContext): void {
    if (boss.dead) {
      lateDeaths.set(m.index, c.now + SPAWN_DEATH_LAG);
      s.deaths.set(m.index, c.now + SPAWN_DEATH_LAG);
      return;
    }
    s.deaths.set(m.index, c.now);
    c.playSeq(refOf(m), SEQ.death);
    c.sound(SOUND.spawnDeath);
  }
  function spawnHit(m: NpcState, _d: number, _hp: number, c: EncounterContext): void {
    if (boss.dead) c.soundAt(m.tile, SOUND.spawnHurt, SPAWN_DEATH_RANGE);
    else c.sound(SOUND.spawnHurt);
  }
  function gone(m: NpcState, c: EncounterContext): boolean {
    if (!m.dead) return false;
    if (lateDeaths.get(m.index) === c.now) {
      c.playSeq(refOf(m), SEQ.death);
      c.soundAt(m.tile, SOUND.spawnDeath, SPAWN_DEATH_RANGE);
    }
    if (c.now >= (s.deaths.get(m.index) ?? Infinity) + DESPAWN_AFTER_DEATH) c.despawnNpc(m);
    return true;
  }

  /**
   * One step toward the player: diagonal, else the x step, else the y step, skipping a step that would put the
   * footprint over the player (R1 t347: diagonal onto the player refused, x step taken, bite that tick).
   */
  function followStep(m: NpcState, p: Tile, c: EncounterContext): void {
    // Signs from its south-west tile, not its footprint (R2 t2167: (1836, 9899) -> (1837, 9900) toward y 9900).
    const sx = sign(p.x - m.tile.x);
    const sy = sign(p.y - m.tile.y);
    const others = s.spawns.filter((o) => o !== m && !o.dead);
    for (const [dx, dy] of [[sx, sy], [sx, 0], [0, sy]] as const) {
      if (dx === 0 && dy === 0) continue;
      const to = { ...m.tile, x: m.tile.x + dx, y: m.tile.y + dy };
      if (under({ ...m, tile: to }, p) || !c.world.collision.canStep(area(m), dx, dy)) continue;
      if (others.some((o) => overlaps(to, m.spawn.size, o.tile, o.spawn.size))) continue;
      c.stepToward(m, { ...m.tile, x: m.tile.x + dx * 20, y: m.tile.y + dy * 20 });
      return;
    }
  }

  /** A random cardinal step (the player under it); none when that way is blocked. */
  function stepOff(n: NpcState, c: EncounterContext): void {
    const [dx, dy] = UNDER_STEPS[c.world.rng.int(UNDER_STEPS.length - 1)]!;
    c.stepToward(n, { ...n.tile, x: n.tile.x + dx * 20, y: n.tile.y + dy * 20 });
  }

  function meleeSpawn(): NpcController {
    return {
      tick(m, c) {
        if (gone(m, c) || c.world.player.dead) return;
        const p = c.world.player.tile;
        if (!c.world.inMeleeRange(area(m), { ...p, size: 1 })) {
          if (under(m, p)) stepOff(m, c);
          else followStep(m, p, c);
          // It bites on the tick its step brings it beside the player (R1 t341).
          if (!c.world.inMeleeRange(area(m), { ...p, size: 1 })) return;
        }
        if (c.now < (nextSpawn.get(m.index) ?? 0)) return;
        nextSpawn.set(m.index, c.now + SPAWN_SPEED.melee);
        c.playSeq(refOf(m), SEQ.melee);
        c.sound(SOUND.spawnMelee);
        c.queueHit({
          source: refOf(m), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.meleeSpawn,
          prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.spawnMelee,
        });
        s.attacks.push({ tick: c.now, who: m.index, kind: 'bite', lands: c.now });
      },
      onHit: spawnHit,
      onDeath: spawnDeath,
    };
  }

  function mageSpawn(): NpcController {
    return {
      tick(m, c) {
        if (gone(m, c) || c.world.player.dead) return;
        const p = c.world.player.tile;
        const reach = c.world.distance(area(m), { ...p, size: 1 });
        if (reach > MAGE_RANGE || !c.world.collision.hasLineOfSight(area(m), { ...p, size: 1 })) {
          c.stepToward(m, p);
          return;
        }
        if (c.now < (nextSpawn.get(m.index) ?? 0)) return;
        nextSpawn.set(m.index, c.now + SPAWN_SPEED.mage);
        const end = flightEnd('bolt', swDistance(m, p));
        const at = c.now + landTicks(end);
        c.playSeq(refOf(m), SEQ.ranged);
        c.projectile({
          spotAnimId: SPOT.bolt, source: refOf(m), sourceTile: m.tile, target: PLAYER, startCycle: FLIGHT.start, endCycle: end,
          startHeight: PROJ.bolt.startHeight, endHeight: PROJ.bolt.endHeight, slope: FLIGHT.slope, progress: PROJ.bolt.progress,
        });
        c.queueHit({
          source: refOf(m), target: PLAYER, style: 'magic', maxHit: MAX_HIT.mageSpawn,
          // Rolled at the cast like the game, which sends the impact or the splash with the bolt.
          prayerTick: c.now, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.spawnMagic,
          onRoll: (r) => {
            const splash = r.accuracy === 'miss';
            c.spotAnim(PLAYER, splash ? BOLT_GFX.splash : BOLT_GFX.impact, BOLT_GFX.height, end);
            if (splash) c.sound(SOUND.splash, end);
          },
        });
        s.attacks.push({ tick: c.now, who: m.index, kind: 'bolt', lands: at });
      },
      onHit: spawnHit,
      onDeath: spawnDeath,
    };
  }

  controllers.set(boss.index, bossController);

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      for (const h of s.pendingHeals.filter((x) => x.tick === c.now)) {
        if (boss.dead) break;
        c.heal(boss, h.amount, boss.hp < boss.maxHp);
        s.heals.push(h);
      }
      s.pendingHeals = s.pendingHeals.filter((x) => x.tick > c.now);
      if (s.webLoc && c.now >= s.webLoc.until) {
        c.removeLoc(s.webLoc.tile, WEB_LOC.shape);
        s.webLoc = undefined;
      }
      if (s.webLands !== c.now) return;
      s.webLands = -1;
      if (c.world.player.dead) return;
      if (c.world.player.equipment.feet?.id === ARANEA_BOOTS) {
        c.message(ARANEA_MESSAGE);
        return;
      }
      c.holdPlayer(c.now + WEB_BIND_TICKS - 1, false);
      s.binds.push(c.now);
      const tile = c.world.player.tile;
      c.addLoc({ id: WEB_LOC.id, tile, shape: WEB_LOC.shape, rotation: WEB_LOC.rotation });
      s.webLoc = { tile, until: c.now + WEB_BIND_TICKS };
    },
    onPlayerHit(_damage, label, c, hit) {
      // A successful roll heals her, a 0 included; a prayed or missed one does not.
      if (hit?.accuracy !== 'hit' || boss.dead || (label !== LABEL.melee && label !== LABEL.ranged)) return;
      c.message(LEECH_MESSAGE);
      s.pendingHeals.push({ tick: c.now + HEAL_DELAY, amount: label === LABEL.melee ? HEAL.melee : HEAL.ranged });
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START[o.start]);
      if (boss.dead) return;
      if (id === 'heal') c.setNpcHp(boss, boss.maxHp);
      if (id === 'web') forceWeb = true;
      if (id === 'spawns') summon(c);
    },
  };
}
