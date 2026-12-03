// The running Zuk wave (docs/bosses/zuk.md 12): glyph, Zuk, the set timer, JalTok-Jad and its healers, the
// Jal-MejJaks and the Jal-Xil / Jal-Zek set, plus the helper overlay (overlay.ts).

import type { ActorRef, Area, EncounterContext, EncounterInstance, NpcController, NpcState, OverlayItem, Tile, World } from '../../shared';
import {
  ADD_DESPAWN_AFTER_ZUK_DEATH, DESPAWN_AFTER_DEATH, ENRAGED_SPEED, HEAL_SPOT_HEIGHT, FIRST_ATTACK, HP_ENRAGE, HP_JAD, HP_SET_PAUSE, HURKOT, HURKOT_SEQ, HURKOT_THIRD, HURKOT_TILES, JAD, JAD_MAGIC,
  JAD_PROJ, JAD_SEQ, LOC_ADD, LOC_ANIMS, LOC_DEL, MEJJAK, MEJJAK_DESPAWN_AFTER_SEQ, MEJJAK_SEQ, MEJJAK_TILES, MSG, PLAYER_START,
  SEQ, SET, SET_EVERY, SET_FIRST, SET_PAUSE_BONUS, SOUND, SPEED, SPOT, WAVE_MESSAGE, XIL_SEQ, XIL_TILE, ZEK_SEQ, ZEK_TILE, ZUK_CENTRE,
  ZUK_MAX_HIT, ZUK_PROJ, glyphSpawn, hurkotSpawn, jadMagicDelay, jadSpawn, mejjakSpawn, setHitDelay, xilSpawn, zekSpawn,
  zukHitDelay, zukSpawn,
} from './data';
import { covered, glyphTileAt, ShieldTracker, type Dir } from './glyph';
import { buildOverlay, readOverlayOptions } from './overlay';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const areaOf = (n: NpcState): Area => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World): Area => ({ ...w.player.tile, size: 1 });
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const centreOf = (n: NpcState): Tile => ({ x: n.tile.x + (n.spawn.size >> 1), y: n.tile.y + (n.spawn.size >> 1), plane: n.tile.plane });

/** Option values the fight reads (ids from the encounter info). */
export interface ZukFightOptions {
  readonly glyphStart: 'Random' | 'East' | 'West';
  readonly zukAttacks: boolean;
  readonly jad: boolean;
  readonly healers: boolean;
  readonly setTimer: boolean;
  readonly cutscene: boolean;
}

export function readOptions(o: EncounterContext['options']): ZukFightOptions {
  const g = o.glyphStart === 'East' || o.glyphStart === 'West' ? o.glyphStart : 'Random';
  return {
    glyphStart: g,
    zukAttacks: o.zukAttacks !== false,
    jad: o.jad !== false,
    healers: o.healers !== false,
    setTimer: o.setTimer !== 'Off',
    cutscene: o.cutscene !== false,
  };
}

/** Kinds of npc the instance runs. */
export type Role = 'zuk' | 'glyph' | 'jad' | 'hurkot' | 'mejjak' | 'xil' | 'zek';

/** Read-only view of the fight state for the overlay and tests. */
export interface ZukView {
  readonly start: number;
  readonly dir: Dir;
  readonly zuk: NpcState;
  readonly glyph: NpcState | null;
  readonly nextAttack: number;
  readonly enraged: boolean;
  readonly jadSpawned: boolean;
  /** Set timer ticks left, null = off; paused while 480 <= hp < 600 after the 600 crossing. */
  readonly setTicks: number | null;
  readonly setPaused: boolean;
  readonly deathTick: number;
  readonly tracker: ShieldTracker;
  role(index: number): Role | undefined;
  /** Jad: tick of the pending magic/ranged read and its style. */
  readonly jadPending: { readonly tick: number; readonly style: 'magic' | 'ranged' } | null;
  readonly jadNextAttack: number;
  /** Per add: next attack tick, whether it targets the player, whether it is still healing (MejJak/HurKot). */
  add(index: number): { readonly nextAttack: number; readonly onPlayer: boolean; readonly healing: boolean } | undefined;
}

export type ZukInstance = EncounterInstance & { overlay(world: World): readonly OverlayItem[]; readonly view: ZukView };

interface AddState {
  role: Role;
  nextAttack: number;
  /** Targets the player (set, Jad, HurKot) / tagged (MejJak). */
  onPlayer: boolean;
  deathTick: number;
  /** Tick its death seq plays (the death tick, or the next one when Zuk's death killed it). */
  deathSeqTick: number;
  /** Death without an engine kill (Zuk died, no fixed-damage hook): despawn tick. */
  forcedDespawn: number;
  nextHeal: number;
  /** HurKot: ticks in a row out of melee reach of the player, counted only once it has reached the player. */
  outOfReach: number;
  /** HurKot: reached the player since it was tagged; the walk over never counts toward giving up. */
  reached: boolean;
  pendingHeals: number[];
  pendingLava: { tick: number; tiles: Tile[] }[];
}

export function createFight(ctx: EncounterContext): ZukInstance {
  const opts = readOptions(ctx.options);
  const S = ctx.now;
  const dir: Dir = opts.glyphStart === 'East' ? 1 : opts.glyphStart === 'West' ? -1 : ctx.world.rng.int(1) === 0 ? 1 : -1;
  const overlayOpts = readOverlayOptions(ctx.options);

  ctx.placePlayer(PLAYER_START);
  if (opts.cutscene) {
    ctx.message(MSG.shake);
    ctx.sound(SOUND.cutscenePlace);
  }
  ctx.removeLoc(LOC_DEL.tile, LOC_DEL.shape);
  for (const l of LOC_ADD) ctx.addLoc({ id: l.id, tile: l.tile, shape: l.shape, rotation: l.rot });
  // Spawn order = npc index order: the glyph steps before Zuk decides (zuk.md 12).
  let glyph: NpcState | null = ctx.spawnNpc(glyphSpawn());
  const zuk = ctx.spawnNpc(zukSpawn());
  ctx.playSeq(refOf(zuk), SEQ.spawn);
  ctx.setTarget(zuk, PLAYER);
  if (opts.cutscene) ctx.message(MSG.keh, 'npc', 'TzHaar-Ket-Keh');

  const tracker = new ShieldTracker();
  const z = {
    nextAttack: S + FIRST_ATTACK,
    lastAttack: -1,
    speed: SPEED,
    enraged: false,
    jadSpawned: false,
    pauseDone: false,
    deathTick: -1,
  };
  const timer = { ticks: opts.setTimer ? SET_FIRST : -1, paused: false };
  const adds = new Map<number, AddState>();
  let jad: NpcState | null = null;
  const jadState = { pending: null as { tick: number; style: 'magic' | 'ranged' } | null, nextAttack: 0, lastAttack: -100, healersSpawned: false };
  let killed = false;

  const newAdd = (role: Role, n: NpcState, nextAttack: number): AddState => {
    const s: AddState = { role, nextAttack, onPlayer: false, deathTick: -1, deathSeqTick: -1, forcedDespawn: -1, nextHeal: 0, outOfReach: 0, reached: false, pendingHeals: [], pendingLava: [] };
    adds.set(n.index, s);
    return s;
  };
  const alive = (n: NpcState | null): n is NpcState => !!n && !n.dead && !!ctx.world.npc(n.index);
  const glyphAlive = (): boolean => alive(glyph);

  // ---- Zuk ----

  const zukAttack = (c: EncounterContext): void => {
    const p = c.world.player;
    c.playSeq(refOf(zuk), SEQ.attack);
    c.soundAt(ZUK_CENTRE, SOUND.zukAttack, 15);
    const d = cheb(ZUK_CENTRE, p.tile);
    const end = ZUK_PROJ.endBase + ZUK_PROJ.perTile * d;
    const base = { spotAnimId: SPOT.zukProjectile, source: refOf(zuk), sourceTile: ZUK_CENTRE, startCycle: ZUK_PROJ.start, endCycle: end, startHeight: ZUK_PROJ.startHeight, endHeight: ZUK_PROJ.endHeight, slope: ZUK_PROJ.slope };
    if (glyphAlive() && covered(glyph!.tile.x, p.tile)) {
      c.projectile({ ...base, target: refOf(glyph!), progress: ZUK_PROJ.progressGlyph });
      c.playSeq(refOf(glyph!), SEQ.glyphHit, end);
      c.soundAt(glyph!.tile, SOUND.zukLand, 10, end);
      return;
    }
    c.projectile({ ...base, target: PLAYER, progress: ZUK_PROJ.progressPlayer });
    c.soundAt(p.tile, SOUND.zukLand, 10, end);
    c.queueHit({
      source: refOf(zuk), target: PLAYER, style: 'typeless', accuracyStyles: ['ranged', 'magic'], maxHit: ZUK_MAX_HIT, prayerTick: c.now, applyTick: c.now + zukHitDelay(d),
      accuracy: 'roll', blockedByPrayer: false, capped: false, label: 'TzKal-Zuk',
    });
  };

  const enrage = (c: EncounterContext): void => {
    z.enraged = true;
    c.message(MSG.enrage);
    if (opts.healers) for (const tile of MEJJAK_TILES) spawnMejjak(c, tile);
    z.speed = ENRAGED_SPEED;
    // The timer switches length; nothing resets (zuk.md 3.1). An attack due this tick still goes now.
    if (z.lastAttack >= 0) {
      let next = z.lastAttack + ENRAGED_SPEED;
      if (next < c.now) next = z.nextAttack <= c.now ? c.now : c.now + 1; // UNVERIFIED past case
      z.nextAttack = next;
    }
  };

  const zukController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === z.deathTick + DESPAWN_AFTER_DEATH) {
          c.despawnNpc(n);
          if (glyph && c.world.npc(glyph.index)) c.despawnNpc(glyph);
          if (jad && c.world.npc(jad.index)) c.despawnNpc(jad);
        }
        return;
      }
      if (opts.cutscene) {
        if (c.now === S + 1) {
          for (const a of LOC_ANIMS) c.locAnim(a.tile, a.seq);
          c.sound(SOUND.wallsFall);
        }
        if (c.now === S + 2) c.sound(SOUND.cutsceneEnd);
        if (c.now === S + WAVE_MESSAGE) c.message(MSG.wave);
      }
      if (c.now !== z.nextAttack) return;
      if (opts.zukAttacks && !c.world.player.dead) zukAttack(c);
      z.lastAttack = c.now;
      z.nextAttack = c.now + z.speed;
    },
    onHit(n, _dmg, before, c, source) {
      if (n.hp <= 0) return;
      // Defend seq unless the 3-tick attack seq is still playing.
      if (source.kind === 'player' && (z.lastAttack < 0 || c.now >= z.lastAttack + 3)) c.playSeq(refOf(n), SEQ.defend);
      if (before >= HP_SET_PAUSE && n.hp < HP_SET_PAUSE && timer.ticks >= 0 && !z.pauseDone) {
        z.pauseDone = true;
        timer.paused = true;
        timer.ticks += SET_PAUSE_BONUS;
      }
      if (!z.jadSpawned && n.hp < HP_JAD) {
        z.jadSpawned = true;
        timer.paused = false;
        if (opts.jad) spawnJad(c);
      }
      if (!z.enraged && n.hp < HP_ENRAGE) enrage(c);
    },
    onDeath(n, c) {
      killed = true;
      z.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.death);
      c.sound(SOUND.death);
      // Every other npc dies this tick (zuk.md 8).
      for (const other of c.world.npcs) {
        const s = adds.get(other.index);
        if (!s || other.dead) continue;
        if (s.role === 'mejjak') c.sound(SOUND.mejjakDie);
        c.damageNpc(other, other.hp, refOf(n));
        c.playSeq(refOf(other), deathSeq(s.role), 30);
        s.deathTick = c.now;
        s.deathSeqTick = c.now + 1;
        // Jad goes with Zuk; a MejJak 2 after its seq (its controller); the others at a fixed offset.
        s.forcedDespawn = s.role === 'jad' || s.role === 'mejjak' ? -1 : c.now + ADD_DESPAWN_AFTER_ZUK_DEATH;
      }
    },
  };

  // ---- Glyph ----

  const glyphController: NpcController = {
    tick(n, c) {
      if (n.dead || z.deathTick >= 0) return;
      const to = glyphTileAt(c.now - S, dir);
      if (to.x !== n.tile.x || to.y !== n.tile.y) c.moveNpc(n, to, 'walk');
      tracker.update(to.x);
    },
    onDeath(n, c) {
      c.despawnNpc(n);
      glyph = null;
    },
  };

  // ---- JalTok-Jad (wave 69) ----

  const spawnJad = (c: EncounterContext): void => {
    jad = c.spawnNpc(jadSpawn());
    const s = newAdd('jad', jad, c.now + JAD.firstAttack);
    jadState.nextAttack = s.nextAttack;
    if (glyph) {
      c.setTarget(jad, refOf(glyph));
      c.face(jad, refOf(glyph));
    }
  };

  const jadTarget = (c: EncounterContext, s: AddState): { ref: ActorRef; tile: Tile; area: Area } | null => {
    if (!s.onPlayer && glyphAlive()) return { ref: refOf(glyph!), tile: centreOf(glyph!), area: areaOf(glyph!) };
    if (c.world.player.dead) return null;
    return { ref: PLAYER, tile: c.world.player.tile, area: playerArea(c.world) };
  };

  const jadHit = (n: NpcState, target: ActorRef, style: 'melee' | 'magic' | 'ranged', prayerTick: number, applyTick: number) => ({
    source: refOf(n), target, style, ...(style === 'melee' ? { meleeType: 'stab' as const } : {}), maxHit: JAD.maxHit,
    prayerTick, applyTick, accuracy: 'roll' as const, blockedByPrayer: true, capped: true, label: `JalTok-Jad ${style}`,
  });

  const jadLaunch = (n: NpcState, s: AddState, style: 'magic' | 'ranged', c: EncounterContext): void => {
    const tgt = jadTarget(c, s);
    if (!tgt) return;
    if (style === 'magic') {
      const from: Tile = { x: n.tile.x + 2, y: n.tile.y + 2, plane: n.tile.plane };
      const d = cheb(from, tgt.tile);
      c.spotAnim(refOf(n), SPOT.jadLaunch, JAD_PROJ.startHeight);
      for (const pr of JAD_MAGIC) c.projectile({ spotAnimId: pr.id, source: refOf(n), sourceTile: from, target: tgt.ref, startCycle: pr.start, endCycle: pr.endBase + 8 * d, ...JAD_PROJ });
      c.spotAnim(tgt.ref, SPOT.impact, 0, 2 + 8 * d);
      c.sound(SOUND.jadLaunch);
      c.sound(SOUND.jadLand, 2 + 8 * d);
      c.queueHit(jadHit(n, tgt.ref, 'magic', c.now, c.now + jadMagicDelay(d)));
    } else {
      c.mapAnim(tgt.tile, SPOT.jadRock, 92);
      c.spotAnim(tgt.ref, SPOT.impact, 0, 60);
      c.sound(SOUND.jadLand);
      c.queueHit(jadHit(n, tgt.ref, 'ranged', c.now, c.now - JAD.readOffset + JAD.rangedHit));
    }
  };

  const jadController = (s: AddState): NpcController => ({
    tick(n, c) {
      if (n.dead) {
        if (s.forcedDespawn < 0 && z.deathTick < 0 && c.now === s.deathTick + JAD.despawnAfterDeath) {
          c.despawnNpc(n);
          despawnHurkots(c);
        }
        return;
      }
      if (s.deathTick >= 0) return; // dying with Zuk
      if (jadState.pending && c.now >= jadState.pending.tick) {
        jadLaunch(n, s, jadState.pending.style, c);
        jadState.pending = null;
      }
      const tgt = jadTarget(c, s);
      if (!tgt) return;
      const me = areaOf(n);
      const d = c.world.distance(me, tgt.area);
      const onGlyph = tgt.ref.kind === 'npc';
      const canAttack = onGlyph || d > 0 && d <= JAD.range && c.world.collision.hasLineOfSight(me, tgt.area);
      if (!canAttack) {
        if (!jadState.pending && !onGlyph) c.stepToward(n, tgt.tile);
        return;
      }
      if (c.now < jadState.nextAttack) return;
      const melee = !onGlyph && c.world.inMeleeRange(me, tgt.area) && c.world.rng.int(2) === 0; // odds UNVERIFIED
      jadState.lastAttack = c.now;
      if (melee) {
        c.playSeq(refOf(n), JAD_SEQ.melee);
        c.sound(SOUND.jadMelee);
        c.queueHit(jadHit(n, PLAYER, 'melee', c.now, c.now));
        jadState.nextAttack = c.now + JAD.meleeSpeed;
      } else {
        const style = c.world.rng.int(1) === 0 ? 'magic' : 'ranged';
        c.playSeq(refOf(n), style === 'magic' ? JAD_SEQ.magic : JAD_SEQ.ranged);
        if (style === 'magic') c.sound(SOUND.jadCast);
        jadState.pending = { tick: c.now + JAD.readOffset, style };
        jadState.nextAttack = c.now + JAD.speed;
      }
      s.nextAttack = jadState.nextAttack;
    },
    onHit(n, _dmg, _before, c, source) {
      if (n.hp <= 0) return;
      if (source.kind === 'player' && !s.onPlayer) {
        s.onPlayer = true;
        c.setTarget(n, PLAYER);
        c.face(n, PLAYER);
      }
      if (opts.healers && !jadState.healersSpawned && n.hp < JAD.healersBelow) spawnHurkots(c);
      if (c.now >= jadState.lastAttack + 4) {
        c.playSeq(refOf(n), JAD_SEQ.block);
        c.sound(SOUND.jadBlock);
      }
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      jadState.pending = null;
      c.playSeq(refOf(n), JAD_SEQ.death);
      // One synth 409 when Zuk's death takes Jad with him (3 of 3 recordings): Zuk's onDeath plays it.
      if (z.deathTick !== c.now) c.sound(SOUND.death);
    },
  });

  // ---- Yt-HurKot (Inferno) ----

  const spawnHurkots = (c: EncounterContext): void => {
    jadState.healersSpawned = true;
    for (const tile of [...HURKOT_TILES, HURKOT_THIRD[c.world.rng.int(HURKOT_THIRD.length - 1)]!]) {
      const h = c.spawnNpc(hurkotSpawn(tile));
      const s = newAdd('hurkot', h, 0);
      s.nextHeal = c.now + 1;
      if (jad) c.face(h, refOf(jad));
    }
  };
  const despawnHurkots = (c: EncounterContext): void => {
    for (const n of c.world.npcs) if (adds.get(n.index)?.role === 'hurkot') c.despawnNpc(n);
  };

  const hurkotController = (s: AddState): NpcController => ({
    tick(n, c) {
      if (n.dead) {
        if (c.now === s.deathTick + HURKOT.despawnAfterDeath) c.despawnNpc(n);
        return;
      }
      if (s.deathTick >= 0) return;
      const me = areaOf(n);
      if (s.onPlayer && s.outOfReach >= HURKOT.giveUp) {
        // Lost interest: back to Jad (jad.md 6.3).
        s.onPlayer = false;
        s.outOfReach = 0;
        s.reached = false;
        c.setTarget(n, null);
        if (jad) c.face(n, refOf(jad));
      }
      if (s.onPlayer) {
        if (c.world.player.dead) return;
        if (c.world.inMeleeRange(me, playerArea(c.world))) {
          s.outOfReach = 0;
          s.reached = true;
          if (c.now >= s.nextAttack) {
            c.playSeq(refOf(n), HURKOT_SEQ.attack);
            c.queueHit({
              source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: HURKOT.maxHit, prayerTick: c.now, applyTick: c.now,
              accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Yt-HurKot melee',
            });
            s.nextAttack = c.now + HURKOT.every;
          }
        } else {
          if (s.reached) s.outOfReach++;
          c.stepToward(n, c.world.player.tile);
        }
        return;
      }
      const j = jad && c.world.npc(jad.index);
      if (!j || j.dead) return;
      // Inferno healers heal once adjacent (jad.md 6.3).
      if (c.world.distance(me, areaOf(j)) > 1) {
        c.stepToward(n, nearestTileOf(j, n.tile));
        return;
      }
      if (c.now >= s.nextHeal) {
        c.playSeq(refOf(n), HURKOT_SEQ.heal);
        c.spotAnim(refOf(j), SPOT.heal, HEAL_SPOT_HEIGHT);
        c.heal(j, HURKOT.healMin + c.world.rng.int(HURKOT.healMax - HURKOT.healMin), false);
        s.nextHeal = c.now + HURKOT.every;
      }
    },
    onHit(n, _dmg, _before, c, source) {
      if (!s.onPlayer && source.kind === 'player') {
        s.onPlayer = true;
        c.face(n, source);
        c.setTarget(n, source);
        s.nextAttack = c.now + HURKOT.firstAttack;
      }
      if (n.hp > 0) c.playSeq(refOf(n), HURKOT_SEQ.block);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(refOf(n), HURKOT_SEQ.death);
    },
  });

  // ---- Jal-MejJak ----

  const spawnMejjak = (c: EncounterContext, tile: Tile): void => {
    const h = c.spawnNpc(mejjakSpawn(tile));
    c.playSeq(refOf(h), MEJJAK_SEQ.spawn);
    c.face(h, refOf(zuk));
    newAdd('mejjak', h, c.now + MEJJAK.firstThrow);
  };

  const mejjakController = (s: AddState): NpcController => ({
    tick(n, c) {
      if (n.dead) {
        if (c.now === s.deathSeqTick + MEJJAK_DESPAWN_AFTER_SEQ) c.despawnNpc(n);
        return;
      }
      if (s.deathTick >= 0) return;
      const zukAlive = !zuk.dead;
      const heals = zukAlive ? s.pendingHeals.filter((x) => x === c.now).length : 0;
      for (let i = 0; i < heals; i++) {
        c.heal(zuk, MEJJAK.healMin + c.world.rng.int(MEJJAK.healMax - MEJJAK.healMin), true);
        c.spotAnim(refOf(zuk), SPOT.heal, HEAL_SPOT_HEIGHT);
      }
      s.pendingHeals = s.pendingHeals.filter((x) => x > c.now);
      for (const l of s.pendingLava.filter((x) => x.tick === c.now)) {
        for (const tile of l.tiles) c.mapAnim(tile, SPOT.meteorBlast, 0);
        // The player's tile before moving this tick, within 1 of any landing tile: one hit (zuk.md 6.2).
        const p = c.world.player;
        if (!p.dead && l.tiles.some((tile) => cheb(tile, p.tile) <= 1)) {
          c.queueHit({
            source: refOf(n), target: PLAYER, style: 'typeless', minHit: MEJJAK.lavaMin, maxHit: MEJJAK.lavaMax, prayerTick: c.now, applyTick: c.now,
            accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Jal-MejJak lava',
          });
        }
      }
      s.pendingLava = s.pendingLava.filter((x) => x.tick > c.now);
      if (c.now !== s.nextAttack || !zukAlive) return;
      c.playSeq(refOf(n), MEJJAK_SEQ.throw);
      c.soundAt(n.tile, SOUND.mejjakThrow, 8, 51);
      s.nextAttack = c.now + MEJJAK.every;
      if (!s.onPlayer) {
        const hp = MEJJAK.healProj;
        c.projectile({ spotAnimId: SPOT.meteor, source: refOf(n), sourceTile: n.tile, target: refOf(zuk), startCycle: hp.start, endCycle: hp.end, startHeight: hp.startHeight, endHeight: hp.endHeight, slope: hp.slope, progress: hp.progress });
        s.pendingHeals.push(c.now + MEJJAK.healDelay);
        return;
      }
      const lp = MEJJAK.lavaProj;
      const tiles: Tile[] = [];
      for (let i = 0; i < MEJJAK.lavaCount; i++) {
        const tile: Tile = {
          x: n.tile.x + MEJJAK.lavaDx0 + c.world.rng.int(MEJJAK.lavaDx1 - MEJJAK.lavaDx0),
          y: MEJJAK.lavaY0 + c.world.rng.int(MEJJAK.lavaY1 - MEJJAK.lavaY0),
          plane: 0,
        };
        tiles.push(tile);
        c.projectileToTile({ spotAnimId: SPOT.meteor, source: refOf(n), sourceTile: n.tile, targetTile: tile, startCycle: lp.start, endCycle: lp.end, startHeight: lp.startHeight, endHeight: lp.endHeight, slope: lp.slope0 + c.world.rng.int(lp.slope1 - lp.slope0), progress: lp.progress });
      }
      s.pendingLava.push({ tick: c.now + MEJJAK.lavaDelay, tiles });
    },
    onHit(n, _dmg, _before, c, source) {
      if (n.hp > 0) c.playSeq(refOf(n), MEJJAK_SEQ.block);
      if (source.kind === 'player' && !s.onPlayer) {
        s.onPlayer = true;
        s.nextAttack = c.now + 1;
      }
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      s.deathSeqTick = c.now;
      c.playSeq(refOf(n), MEJJAK_SEQ.death);
      c.sound(SOUND.mejjakDeath, 30);
    },
  });

  // ---- The set (Jal-Xil + Jal-Zek) ----

  const spawnSet = (c: EncounterContext): void => {
    for (const [role, spawn] of [['xil', xilSpawn(XIL_TILE)], ['zek', zekSpawn(ZEK_TILE)]] as const) {
      const n = c.spawnNpc(spawn);
      newAdd(role, n, c.now + SET.firstAttack);
      if (glyph) {
        c.setTarget(n, refOf(glyph));
        c.face(n, refOf(glyph));
      }
    }
  };

  const setController = (s: AddState): NpcController => ({
    tick(n, c) {
      if (n.dead) {
        if (c.now === s.deathTick + SET.despawnAfterDeath) c.despawnNpc(n);
        return;
      }
      if (s.deathTick >= 0) return;
      const xil = s.role === 'xil';
      const me = areaOf(n);
      const onGlyph = !s.onPlayer && glyphAlive();
      if (!onGlyph && c.world.player.dead) return;
      const tgtRef: ActorRef = onGlyph ? refOf(glyph!) : PLAYER;
      const tgtArea = onGlyph ? areaOf(glyph!) : playerArea(c.world);
      const tgtTile = onGlyph ? centreOf(glyph!) : c.world.player.tile;
      const d = c.world.distance(me, tgtArea);
      const reach = !onGlyph && (xil ? d === 1 : c.world.inMeleeRange(me, tgtArea)); // Xil melees diagonally (wiki)
      const canRange = onGlyph || d > 0 && d <= SET.range && c.world.collision.hasLineOfSight(me, tgtArea);
      if (!reach && !canRange) {
        c.stepToward(n, tgtTile);
        return;
      }
      if (c.now < s.nextAttack) return;
      s.nextAttack = c.now + SET.speed;
      if (reach) {
        c.playSeq(refOf(n), xil ? XIL_SEQ.melee : ZEK_SEQ.melee);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'melee', meleeType: xil ? 'crush' : 'stab', maxHit: xil ? SET.xil.meleeMax : SET.zek.meleeMax, prayerTick: c.now, applyTick: c.now,
          accuracy: 'roll', blockedByPrayer: true, capped: true, label: `${n.spawn.name} melee`,
        });
        return;
      }
      const style = xil ? 'ranged' : 'magic';
      const pr = SET.proj;
      const from = centreOf(n);
      const dist = cheb(from, tgtTile);
      c.playSeq(refOf(n), xil ? XIL_SEQ.ranged : ZEK_SEQ.magic);
      c.projectile({ spotAnimId: xil ? SPOT.xilProjectile : SPOT.zekProjectile, source: refOf(n), sourceTile: from, target: tgtRef, startCycle: pr.start, endCycle: pr.endBase + pr.perTile * dist, startHeight: pr.startHeight, endHeight: pr.endHeight, slope: pr.slope, progress: pr.progress });
      c.queueHit({
        source: refOf(n), target: tgtRef, style, maxHit: xil ? SET.xil.rangedMax : SET.zek.magicMax, prayerTick: c.now, applyTick: c.now + setHitDelay(dist),
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: `${n.spawn.name} ${style}`,
      });
    },
    onHit(n, _dmg, _before, c, source) {
      if (source.kind === 'player' && !s.onPlayer) {
        s.onPlayer = true;
        c.setTarget(n, PLAYER);
        c.face(n, PLAYER);
      }
      if (n.hp > 0 && s.role === 'xil') c.playSeq(refOf(n), XIL_SEQ.block);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(refOf(n), s.role === 'xil' ? XIL_SEQ.death : ZEK_SEQ.death);
    },
  });

  const controllers = new Map<number, NpcController>();
  const makeController = (s: AddState): NpcController => {
    switch (s.role) {
      case 'jad': return jadController(s);
      case 'hurkot': return hurkotController(s);
      case 'mejjak': return mejjakController(s);
      default: return setController(s);
    }
  };

  const view: ZukView = {
    start: S,
    dir,
    zuk,
    get glyph() { return glyphAlive() ? glyph : null; },
    get nextAttack() { return z.nextAttack; },
    get enraged() { return z.enraged; },
    get jadSpawned() { return z.jadSpawned; },
    get setTicks() { return timer.ticks >= 0 ? timer.ticks : null; },
    get setPaused() { return timer.paused; },
    get deathTick() { return z.deathTick; },
    tracker,
    role(index) {
      if (index === zuk.index) return 'zuk';
      if (glyph && index === glyph.index) return 'glyph';
      return adds.get(index)?.role;
    },
    get jadPending() { return jadState.pending; },
    get jadNextAttack() { return jadState.nextAttack; },
    add(index) {
      const s = adds.get(index);
      if (!s) return undefined;
      const healing = (s.role === 'mejjak' || s.role === 'hurkot') && !s.onPlayer;
      const onPlayer = s.role === 'mejjak' ? false : s.onPlayer || !glyphAlive();
      return { nextAttack: s.role === 'jad' ? jadState.nextAttack : s.nextAttack, onPlayer, healing };
    },
  };

  return {
    view,
    onTickStart(c) {
      for (const n of c.world.npcs) {
        const s = adds.get(n.index);
        if (s && s.forcedDespawn >= 0 && c.now >= s.forcedDespawn) c.despawnNpc(n);
      }
      if (z.deathTick >= 0) {
        if (c.now === z.deathTick + DESPAWN_AFTER_DEATH) despawnHurkots(c);
        return;
      }
      // Set timer (zuk.md 7.1, 12): runs from S, pauses at the 600 crossing until Jad spawns.
      if (timer.ticks >= 0 && !timer.paused && c.now > S) {
        timer.ticks--;
        if (timer.ticks === 0) {
          spawnSet(c);
          timer.ticks = SET_EVERY;
        }
      }
    },
    controller(n) {
      if (n.index === zuk.index) return zukController;
      if (glyph && n.index === glyph.index) return glyphController;
      const s = adds.get(n.index);
      if (!s) return undefined;
      let ctl = controllers.get(n.index);
      if (!ctl) controllers.set(n.index, (ctl = makeController(s)));
      return ctl;
    },
    status: () => (killed ? 'won' : 'running'),
    practice(id, c) {
      if (killed) return;
      if (id === 'spawnJad' && !jad) {
        z.jadSpawned = true;
        timer.paused = false; // as the 480 crossing does; the 600 crossing may have paused it
        spawnJad(c);
      }
      if (id === 'enrage' && !z.enraged) enrage(c);
      if (id === 'spawnSet') spawnSet(c);
    },
    overlay(w: World): readonly OverlayItem[] {
      return buildOverlay(w, view, overlayOpts);
    },
  };
}

function deathSeq(role: Role): number {
  switch (role) {
    case 'jad': return JAD_SEQ.death;
    case 'hurkot': return HURKOT_SEQ.death;
    case 'mejjak': return MEJJAK_SEQ.death;
    case 'xil': return XIL_SEQ.death;
    case 'zek': return ZEK_SEQ.death;
    default: return -1;
  }
}

/** Nearest tile of an npc footprint to a point (the step target toward a large npc). */
function nearestTileOf(n: NpcState, p: Tile): Tile {
  const s = n.spawn.size;
  return { x: Math.min(Math.max(p.x, n.tile.x), n.tile.x + s - 1), y: Math.min(Math.max(p.y, n.tile.y), n.tile.y + s - 1), plane: n.tile.plane };
}
