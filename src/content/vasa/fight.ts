// Vasa Nistirio, solo (docs/bosses/vasa.md): the rocks wake, the teleport special, the walk to a glowing crystal and
// its siphon, boulders on a 3-tick clock and the stomp under him.

import {
  Collision, PRAYERS, type ActorRef, type EncounterContext, type EncounterInstance, type NpcController, type NpcState, type Tile,
} from '../../shared';
import {
  BACK, BLAST_LEAVES, BLAST_PROJ, BLAST_RING, BOOK_TILE, BOULDER, BROKEN, CENTRE, CORNERS, CRYSTALS, CRYSTAL_MAGIC_DIVISOR,
  DEATH_TICKS, FIRE_TILE, FULL, HEALING, LIGHT_AFTER_SPECIAL, LOC, MSG, NPC, PLAYER_START, PLAYER_TELE_SEQ, PULSE, SEQ, SIPHON_AFTER_ARRIVAL,
  SIPHON_TICKS, SIZE, SOUND, SOUND_DELAY, SOUND_RANGE, SPECIAL, SPOT, STEP_ECHO, STOMP, STUN_HEIGHT, TELE_RING, VASA_COMBAT, WAKE, WAKE_RANGE, WALKING,
  crystalSpawn, vasaSpawn, type Corner,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };

export type Phase = 'dormant' | 'waking' | 'special' | 'out' | 'docked' | 'siphon' | 'leaving' | 'back' | 'centre' | 'dead';

export interface VasaState {
  phase: Phase;
  /** Wake seq tick, -1 = still rocks. */
  wake: number;
  /** Tick of the latest special's cast seq (S), -1 = none yet. */
  special: number;
  /** The lit crystal (or the one he walks back from), null = none. */
  corner: Corner | null;
  last: Corner | null;
  /** A special came since the last crystal: the next pick may repeat it (wiki Glowing_crystal). */
  afterSpecial: boolean;
  crystal: NpcState | null;
  /** Waypoints left on the current walk. */
  path: Tile[];
  /** His south-west tile (tracked here so a step this tick is seen at once). */
  pos: Tile;
  arrived: number;
  siphonStart: number;
  pulses: number;
  /** Siphon ticks used since the last finished siphon. */
  used: number;
  /** The last siphon ended finished (true) or by a destroyed crystal (false). */
  full: boolean;
  leaveAt: number;
  specialAt: number;
  lightAt: number;
  walkAt: number;
  /** First boulder slot (the 3-tick clock), -1 = not started. */
  grid0: number;
  resumeAt: number;
  deathTick: number;
  /** Boulders in flight: target tile and landing tick. */
  boulders: { tile: Tile; land: number }[];
  /** [tick, what] for tests and the doc. */
  log: [number, string][];
}

const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function createFight(ctx: EncounterContext): EncounterInstance & { readonly state: VasaState; readonly boss: NpcState } {
  const opt = (id: string): boolean => ctx.options[id] !== false;
  const boulders = opt('boulders');
  const blastOn = opt('blast');
  const stompOn = opt('stomp');

  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(vasaSpawn());
  const ref: ActorRef = { kind: 'npc', index: boss.index };
  for (const k of CORNERS) ctx.addLoc({ id: LOC.crystalOff, tile: CRYSTALS[k].tile, shape: 10, rotation: CRYSTALS[k].rotation });

  const s: VasaState = {
    phase: 'dormant', wake: -1, special: -1, corner: null, last: null, afterSpecial: true, crystal: null, path: [], pos: CENTRE,
    arrived: -1, siphonStart: -1, pulses: 0, used: 0, full: false, leaveAt: -1, specialAt: -1, lightAt: -1, walkAt: -1,
    grid0: -1, resumeAt: -1, deathTick: -1, boulders: [], log: [],
  };
  const due: { at: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, fn: (c: EncounterContext) => void): void => void due.push({ at: tick, fn });
  const middle = (): Tile => ({ x: s.pos.x + 2, y: s.pos.y + 2, plane: 0 });
  const foot = () => ({ ...s.pos, size: SIZE });
  const log = (c: EncounterContext, what: string): void => void s.log.push([c.now, what]);

  // ---- walking ----

  /** One tile toward the next waypoint (diagonal while both axes differ). True when the last waypoint is reached. */
  const step = (c: EncounterContext): boolean => {
    const to = s.path[0];
    if (!to) return true;
    s.pos = { x: s.pos.x + sign(to.x - s.pos.x), y: s.pos.y + sign(to.y - s.pos.y), plane: 0 };
    c.moveNpc(boss, s.pos, 'walk');
    c.soundAt(middle(), SOUND.step, SOUND_RANGE.step);
    c.soundAt(middle(), SOUND.step, SOUND_RANGE.step, STEP_ECHO.min + c.world.rng.int(STEP_ECHO.max - STEP_ECHO.min));
    if (same(s.pos, to)) s.path.shift();
    return s.path.length === 0;
  };
  /** The route back to the middle from wherever he is on the way out (or at the crystal). */
  const routeBack = (corner: Corner): Tile[] => {
    const full = CRYSTALS[corner].path;
    const passed = full.slice(0, full.length - s.path.length);
    const back = (s.path.length === 0 ? passed.slice(0, -1) : passed).reverse();
    return [...back, CENTRE];
  };

  // ---- crystals ----

  const lightCrystal = (c: EncounterContext): void => {
    const pool = s.last && !s.afterSpecial ? CORNERS.filter((k) => k !== s.last) : CORNERS;
    const k = pool[c.world.rng.int(pool.length - 1)]!;
    s.corner = k;
    s.last = k;
    s.afterSpecial = false;
    s.crystal = c.spawnNpc(crystalSpawn(k));
    c.addLoc({ id: LOC.crystalOn, tile: CRYSTALS[k].tile, shape: 10, rotation: CRYSTALS[k].rotation });
    log(c, `light ${k}`);
  };
  const crystalOff = (c: EncounterContext): void => {
    if (s.crystal) c.despawnNpc(s.crystal);
    s.crystal = null;
    if (s.corner) c.addLoc({ id: LOC.crystalOff, tile: CRYSTALS[s.corner].tile, shape: 10, rotation: CRYSTALS[s.corner].rotation });
  };
  const beginOut = (c: EncounterContext): void => {
    s.phase = 'out';
    s.path = [...CRYSTALS[s.corner!].path];
    if (step(c)) arrive(c);
  };
  const arrive = (c: EncounterContext): void => {
    s.phase = 'docked';
    s.arrived = c.now;
    log(c, 'arrive');
  };

  // ---- the special ----

  const teleportTile = (c: EncounterContext): Tile => {
    const out: Tile[] = [];
    for (let x = CENTRE.x - TELE_RING.max; x < CENTRE.x + SIZE + TELE_RING.max; x++) {
      for (let y = CENTRE.y - TELE_RING.max; y < CENTRE.y + SIZE + TELE_RING.max; y++) {
        const d = c.world.distance({ x, y, plane: 0, size: 1 }, { ...CENTRE, size: SIZE });
        if (d < TELE_RING.min || d > TELE_RING.max) continue;
        if (c.world.collision.flags(x, y, 0) & Collision.BlockMovementFull) continue;
        out.push({ x, y, plane: 0 });
      }
    }
    return out[c.world.rng.int(out.length - 1)] ?? { x: CENTRE.x + 2, y: CENTRE.y - 1, plane: 0 };
  };

  const startSpecial = (c: EncounterContext): void => {
    const S = c.now;
    s.phase = 'special';
    s.special = S;
    s.afterSpecial = true;
    if (boss.spawn.npcId !== NPC.walking) {
      c.transformNpc(boss, WALKING);
      c.setNpcAttackable(boss, true);
    }
    c.playSeq(ref, SEQ.cast);
    c.playSeq(PLAYER, PLAYER_TELE_SEQ);
    c.spotAnim(PLAYER, SPOT.teleCast, 0);
    c.sound(SOUND.teleCast);
    if (s.grid0 < 0) s.grid0 = S + BOULDER.firstAfterSpecial;
    log(c, 'special');
    at(S + SPECIAL.teleport, (cc) => {
      if (cc.world.player.dead) return;
      cc.placePlayer(teleportTile(cc));
      cc.spotAnim(PLAYER, SPOT.stunned, STUN_HEIGHT);
      cc.sound(SOUND.teleport);
      cc.holdPlayer(S + SPECIAL.stunUntil, true);
      for (const p of PRAYERS) cc.disablePrayer(p, S + SPECIAL.prayerUntil, MSG.prayers);
    });
    at(S + SPECIAL.cast, (cc) => {
      cc.playSeq(ref, SEQ.blast);
      const from = middle();
      BLAST_RING.forEach(([dx, dy], i) => cc.projectileToTile({
        spotAnimId: SPOT.blast, source: ref, sourceTile: from, targetTile: { x: from.x + dx, y: from.y + dy, plane: 0 },
        startCycle: BLAST_PROJ.gap * i, endCycle: BLAST_PROJ.end, startHeight: BLAST_PROJ.startHeight, endHeight: BLAST_PROJ.endHeight,
        slope: BLAST_PROJ.slope, progress: BLAST_PROJ.progress,
      }));
      cc.soundAt(from, SOUND.blastCast, SOUND_RANGE.blast);
    });
    at(S + SPECIAL.land, (cc) => {
      const from = middle();
      BLAST_RING.forEach(([dx, dy], i) => cc.mapAnim({ x: from.x + dx, y: from.y + dy, plane: 0 }, SPOT.blastImpact, 0, BLAST_PROJ.impactGap * i));
      cc.soundAt(from, SOUND.blastLand, SOUND_RANGE.blast, SOUND_DELAY.blastLand);
      const pl = cc.world.player;
      const near = cc.world.distance({ ...pl.tile, size: 1 }, foot()) <= TELE_RING.max;
      const dmg = Math.max(0, pl.skills.hitpoints.current - BLAST_LEAVES);
      if (blastOn && near && !pl.dead) {
        cc.queueHit({
          source: ref, target: PLAYER, style: 'magic', maxHit: dmg, minHit: dmg, prayerTick: cc.now, applyTick: cc.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: LABEL.blast,
        });
      }
    });
  };
  /** S..S+11: attacks on him are refused (recorded message). */
  const immune = (now: number): boolean => s.special >= 0 && now >= s.special && now <= s.special + SPECIAL.immuneUntil;

  // ---- siphon ----

  const finishSiphon = (c: EncounterContext): void => {
    const heal = Math.round((boss.maxHp * s.pulses * PULSE.percent) / 100);
    if (heal > 0) c.heal(boss, heal, true);
    Object.assign(boss, { defence: VASA_COMBAT.defence });
    c.transformNpc(boss, WALKING);
    c.playSeq(ref, SEQ.siphonEnd);
    s.full = true;
    s.used = 0;
    s.phase = 'leaving';
    s.leaveAt = c.now + FULL.leave;
    s.resumeAt = c.now + BOULDER.resumeAfterFull;
    at(c.now + FULL.leave, (cc) => crystalOff(cc));
    log(c, `full ${heal}`);
  };

  /** The lit crystal died: it goes at C, he stops and turns back (vasa.md 4). */
  const crystalBroken = (c: EncounterContext): void => {
    const C = c.now + 1;
    const siphoning = s.phase === 'siphon';
    if (siphoning) s.used += C - s.siphonStart;
    s.full = false;
    s.phase = 'leaving';
    s.leaveAt = C + BROKEN.leave;
    at(C, (cc) => crystalOff(cc));
    if (siphoning) {
      at(C + BROKEN.end, (cc) => {
        if (boss.dead) return;
        cc.transformNpc(boss, WALKING);
        cc.playSeq(ref, SEQ.siphonEnd);
      });
    }
    log(c, 'broken');
  };

  // ---- attacks ----

  const throwBoulder = (c: EncounterContext): void => {
    const pl = c.world.player;
    const target = pl.tile;
    const from = middle();
    c.projectileToTile({
      spotAnimId: SPOT.boulder, source: ref, sourceTile: from, targetTile: target, startCycle: BOULDER.proj.start, endCycle: BOULDER.proj.end,
      startHeight: BOULDER.proj.startHeight, endHeight: BOULDER.proj.endHeight, slope: BOULDER.proj.slope, progress: BOULDER.proj.progress,
    });
    c.soundAt(from, SOUND.boulder, SOUND_RANGE.boulder);
    const land = c.now + BOULDER.land;
    s.boulders.push({ tile: target, land });
    c.queueHitIf({
      source: ref, target: PLAYER, style: 'ranged', maxHit: BOULDER.maxHit, prayed: { minHit: 0, maxHit: BOULDER.prayedMax },
      prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: false, capped: true, label: LABEL.boulder,
    }, () => cheb(c.world.player.tile, target) > BOULDER.radius);
    at(land, (cc) => {
      cc.mapAnim(target, SPOT.boulderImpact, 0);
      cc.soundAt(target, SOUND.boulderLand, SOUND_RANGE.boulderLand);
      s.boulders = s.boulders.filter((b) => b.land !== land || !same(b.tile, target));
    });
    log(c, 'boulder');
  };

  const attacks = (c: EncounterContext): void => {
    const pl = c.world.player;
    if (pl.dead) return;
    const d = c.world.distance({ ...pl.tile, size: 1 }, foot());
    if (stompOn && d === 0) {
      c.queueHit({
        source: ref, target: PLAYER, style: 'typeless', maxHit: STOMP.max, minHit: STOMP.min, prayerTick: c.now, applyTick: c.now,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.stomp,
      });
    }
    if (!boulders || s.grid0 < 0 || c.now < s.grid0 || (c.now - s.grid0) % BOULDER.every !== 0) return;
    if (s.phase === 'siphon' || immune(c.now) || s.phase === 'special' || c.now < s.resumeAt) return;
    if (d === 0 || d > BOULDER.range) return;
    throwBoulder(c);
  };

  // ---- the boss ----

  const controller: NpcController = {
    tick(n, c) {
      if (s.phase === 'dead') return;
      const pl = c.world.player;
      switch (s.phase) {
        case 'dormant':
          if (!pl.dead && c.world.distance({ ...pl.tile, size: 1 }, foot()) <= WAKE_RANGE) wake(c);
          return;
        case 'waking':
          if (c.now === s.wake + WAKE.fire) c.addLoc({ id: LOC.fire, tile: FIRE_TILE, shape: 10, rotation: 0 });
          if (c.now >= s.wake + WAKE.cast) startSpecial(c);
          return;
        case 'special':
          if (c.now >= s.special + LIGHT_AFTER_SPECIAL) {
            lightCrystal(c);
            beginOut(c);
          }
          break;
        case 'out':
          if (step(c)) arrive(c);
          break;
        case 'docked':
          if (c.now >= s.arrived + SIPHON_AFTER_ARRIVAL) {
            c.transformNpc(n, HEALING);
            c.playSeq(ref, SEQ.siphon);
            s.phase = 'siphon';
            s.siphonStart = c.now;
            s.pulses = 0;
            log(c, 'siphon');
          }
          break;
        case 'siphon': {
          const since = c.now - s.siphonStart;
          if (since >= PULSE.first && (since - PULSE.first) % PULSE.every === 0) {
            s.pulses++;
            c.soundAt(middle(), SOUND.siphon, SOUND_RANGE.siphon);
          }
          if (s.used + since >= SIPHON_TICKS) finishSiphon(c);
          break;
        }
        case 'leaving':
          if (c.now >= s.leaveAt) {
            s.path = routeBack(s.corner!);
            s.phase = 'back';
            if (step(c)) atCentre(c);
          }
          break;
        case 'back':
          if (step(c)) atCentre(c);
          break;
        case 'centre':
          if (s.specialAt >= 0 && c.now >= s.specialAt) {
            s.specialAt = -1;
            startSpecial(c);
          } else {
            if (s.lightAt >= 0 && c.now >= s.lightAt) {
              s.lightAt = -1;
              lightCrystal(c);
            }
            if (s.walkAt >= 0 && c.now >= s.walkAt && s.corner) {
              s.walkAt = -1;
              beginOut(c);
            }
          }
          break;
      }
      attacks(c);
    },
    modifyIncoming(_n, hit, c) {
      return immune(c.now) ? 0 : hit.damage;
    },
    onDeath(_n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      c.playSeq(ref, SEQ.death);
      s.boulders = [];
      at(c.now + DEATH_TICKS, (cc) => {
        crystalOff(cc);
        cc.despawnNpc(boss);
        cc.addLoc({ id: LOC.book, tile: BOOK_TILE, shape: 10, rotation: 0 });
        cc.removeLoc(FIRE_TILE, 10);
      });
      log(c, 'death');
    },
  };

  const atCentre = (c: EncounterContext): void => {
    s.phase = 'centre';
    if (s.full) s.specialAt = c.now + BACK.special;
    else {
      s.lightAt = c.now + BACK.light;
      s.walkAt = c.now + BACK.walk;
    }
    log(c, 'centre');
  };

  const wake = (c: EncounterContext): void => {
    s.phase = 'waking';
    s.wake = c.now;
    c.playSeq(ref, SEQ.wake);
    c.soundAt(middle(), SOUND.wake, SOUND_RANGE.wake);
    c.soundAt(middle(), SOUND.wakeLate, SOUND_RANGE.wake, SOUND_DELAY.wakeLate);
    log(c, 'wake');
  };

  const crystalController: NpcController = {
    tick() {},
    modifyIncoming(_n, hit) {
      if (hit.style === 'ranged') return 0;
      if (hit.style === 'magic') return Math.floor(hit.damage / CRYSTAL_MAGIC_DIVISOR);
      return hit.damage;
    },
    onDeath(n, c) {
      if (s.crystal !== n || (s.phase !== 'out' && s.phase !== 'docked' && s.phase !== 'siphon')) return;
      crystalBroken(c);
    },
  };

  /** Practice jumps: reset him to the middle in his walking form, crystal off. */
  const resetToCentre = (c: EncounterContext): void => {
    if (s.phase === 'dead') return;
    due.length = 0;
    if (s.crystal) crystalOff(c);
    if (boss.spawn.npcId !== NPC.walking) {
      c.transformNpc(boss, WALKING);
      c.setNpcAttackable(boss, true);
    }
    s.pos = CENTRE;
    c.moveNpc(boss, CENTRE, 'teleport');
    s.path = [];
    s.specialAt = s.lightAt = s.walkAt = -1;
    if (s.wake < 0) {
      s.wake = c.now;
      c.addLoc({ id: LOC.fire, tile: FIRE_TILE, shape: 10, rotation: 0 });
    }
  };

  return {
    state: s,
    boss,
    onTickStart(c) {
      const run = due.filter((d) => d.at <= c.now);
      if (run.length === 0) return;
      for (const d of run) due.splice(due.indexOf(d), 1);
      for (const d of run) d.fn(c);
    },
    controller: (n) => (n.index === boss.index ? controller : n.spawn.npcId === NPC.crystal ? crystalController : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    onPacket(p, c) {
      if (p.kind === 'opnpc' && p.index === boss.index && immune(c.now)) {
        c.message(MSG.immune);
        return true;
      }
      return false;
    },
    practice(id, c) {
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
        return;
      }
      if (id === 'killCrystal') {
        if (s.crystal && !s.crystal.dead) c.damageNpc(s.crystal, s.crystal.hp, PLAYER);
        return;
      }
      if (id === 'special') {
        resetToCentre(c);
        startSpecial(c);
        return;
      }
      if (id === 'crystal') {
        resetToCentre(c);
        if (s.grid0 < 0) s.grid0 = c.now + 1;
        s.phase = 'centre';
        lightCrystal(c);
        beginOut(c);
      }
    },
    cameraTarget: () => ({ tile: CENTRE, size: SIZE }),
  };
}

export const LABEL = { blast: 'Vasa Nistirio teleport blast', boulder: 'Vasa Nistirio boulder', stomp: 'Vasa Nistirio stomp' } as const;
