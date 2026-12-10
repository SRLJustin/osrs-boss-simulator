// The running Nightmare fight, solo (docs/bosses/nightmare.md): three phases of shield, totems and a sleepwalker blast,
// the third totem blast kills her. One boss npc changes form (transformNpc); all timing runs in onTickStart, the
// controllers answer hits.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, InputPacket, NpcController, NpcState, Tile } from '../../shared';
import {
  ATTACK_GAP, BLAST, BLAST_DAMAGE, BOSS_SIZE, BOSS_START, BURST, CHARGED, CLAW_BLOCK, CLAW_HIT_TICKS, CLAW_MAX, CLAWS, CROSS, CURSE, CURSE_STOPS,
  DEATH, DROWSY_SLOW, DROWSY_TICKS, FIRST_SPECIAL, FIRST_TURN, FLOOR, FLOWER_LOC, FLOWER_SEQ, FLOWERS, FLY_MAX, HIT_TICKS, HITPOINTS, HUSK, HUSK_BOLT,
  HUSK_SHOT, LOC_SHAPE, MAX_HIT, MELEE_CHANCE, MESSAGES, NEXT_SPECIAL, NEXT_TURN, NO_EFFECT_GAP, NPC, PARASITE, PARASITE_CURES, PARASITE_MAX,
  PARASITE_SHOT, PHASE_SPECIALS, PHASES, PLANE, PLAYER_START, PRAYED_SHARE, QUADRANTS, ROOT_TICKS, SEQ, SHIELD, SHOT, SOUND, SPORE_LAYOUTS,
  SPORE_LOC, SPORE_SEQ, SPORES, SPOT, SURGE, SURGE_LANES, TOTEM_CHARGE, TOTEM_FLIGHT, TOTEMS, WAKE, WALKER, WALKER_TILES, WRONG_PRAYER,
  blastDamage, bossSpawn, huskSpawn, onFloor, parasiteSpawn, t, totemSpawn, walkerSpawn,
  type Arm, type Special, type Style,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NOBODY: ActorRef = { kind: 'npc', index: -1 };
const ref = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Tiles from a tile to a footprint (south-west tile `o`): 0 under it, 1 beside it. */
export function gap(p: { x: number; y: number }, o: { x: number; y: number }, size = BOSS_SIZE): number {
  const dx = Math.max(o.x - p.x, p.x - (o.x + size - 1), 0);
  const dy = Math.max(o.y - p.y, p.y - (o.y + size - 1), 0);
  return Math.max(dx, dy);
}
const STYLES: readonly Style[] = ['magic', 'ranged', 'melee'];

export const WAKE_OPTION = 'wakeCountdown';
export function readOptions(o: EncounterOptions): { readonly wake: boolean } {
  return { wake: o[WAKE_OPTION] !== false };
}

export type Stage = 'asleep' | 'shield' | 'weak' | 'charged' | 'blast' | 'dying' | 'dead';

interface Job { readonly tick: number; readonly gen: number; readonly run: (c: EncounterContext) => void }
interface Flowers { readonly safe: keyof typeof QUADRANTS; readonly start: number; tiles: { tile: Tile; safe: boolean }[]; active: boolean }
interface Walker { readonly index: number; readonly walkAt: number; reached: boolean }

/** Her state, read by the tests and an add-on. */
export interface NightmareState {
  now: number;
  stage: Stage;
  phase: number;
  shield: number;
  bossIndex: number;
  nextTurn: number;
  /** Her phase specials: which of the two is next, turns since the last and turns until the next. */
  rotation: { pair: number; turns: number; due: number; sinceClaws: number; noClaws: number };
  /** A special to use at her next turn instead of the rotation (tests). */
  force: Special | null;
  away: boolean;
  rootUntil: number;
  /** Charge on each totem (0..TOTEM_CHARGE) and which are full. */
  charges: number[];
  charged: boolean[];
  clawSets: { at: number; tiles: Set<string> }[];
  flowers: Flowers | null;
  spores: { tiles: Tile[]; start: number } | null;
  drowsyUntil: number;
  curseUntil: number;
  frozen: boolean;
  infection: { at: number; weak: boolean } | null;
  walkers: Map<number, Walker>;
  /** The blast's sleepwalkers: how many rose and reached her, and when the last one died or reached her. */
  blast: { spawned: number; reached: number; lastGone: number; risen: boolean; fired: boolean; riseTick: number } | null;
  deathTick: number;
  lastNoEffect: number;
  log: { tick: number; what: string }[];
}

export type NightmareInstance = EncounterInstance & { readonly state: NightmareState };

export function createFight(ctx: EncounterContext): NightmareInstance {
  const opts = readOptions(ctx.options);
  const roll = (c: EncounterContext, n: number): number => c.world.rng.int(n);
  const pick = <T>(c: EncounterContext, list: readonly T[]): T => list[roll(c, list.length - 1)]!;
  const draw = (c: EncounterContext, weights: readonly (readonly [number, number])[]): number => {
    let r = roll(c, weights.reduce((a, [, w]) => a + w, 0) - 1);
    for (const [v, w] of weights) {
      if (r < w) return v;
      r -= w;
    }
    return weights[weights.length - 1]![0];
  };

  ctx.placePlayer(PLAYER_START);
  const boss0 = ctx.spawnNpc(bossSpawn(NPC.asleep, BOSS_START));
  ctx.face(boss0, null);
  const totemNpc = TOTEMS.map((_, i) => ctx.spawnNpc(totemSpawn(i, 0)).index);
  const s: NightmareState = {
    now: ctx.now, stage: 'asleep', phase: 1, shield: SHIELD, bossIndex: boss0.index, nextTurn: Infinity,
    rotation: { pair: 0, turns: 0, due: 0, sinceClaws: CLAWS.spacing, noClaws: 1 }, force: null, away: false, rootUntil: 0,
    charges: [0, 0, 0, 0], charged: [false, false, false, false], clawSets: [], flowers: null, spores: null, drowsyUntil: -1,
    curseUntil: -1, frozen: false, infection: null, walkers: new Map(), blast: null, deathTick: -1, lastNoEffect: -Infinity, log: [],
  };

  let gen = 0;
  let jobs: Job[] = [];
  const later = (ticks: number, run: (c: EncounterContext) => void): void => void jobs.push({ tick: s.now + ticks, gen, run });
  const her = (c: EncounterContext): NpcState => c.world.npc(s.bossIndex) ?? boss0;
  const say = (c: EncounterContext, text: string): void => c.message(text, 'game');
  const log = (what: string): void => void s.log.push({ tick: s.now, what });
  const cursed = (): boolean => s.now < s.curseUntil;
  const husks: { index: number; style: 'magic' | 'ranged'; next: number }[] = [];
  const parasites: { index: number; weak: boolean; next: number; ranged: boolean }[] = [];

  // ---- hits ----

  /** The style whose protection stops `real` now: shuffled while cursed. */
  const prayedAs = (real: Style): Style => (cursed() ? (STYLES.find((k) => CURSE_STOPS[k] === real) ?? real) : real);
  const typeless = (c: EncounterContext, label: string, min: number, max: number, tick: number): void =>
    c.queueHit({ source: NOBODY, target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: tick, applyTick: tick, accuracy: 'always', blockedByPrayer: false, capped: false, label });
  /** A standard style hit; the right protection keeps a fifth (`share`), else it is blocked. */
  const styled = (c: EncounterContext, src: NpcState, real: Style, max: number, tick: number, label: string, share: number | null): void =>
    c.queueHit({
      source: ref(src), target: PLAYER, style: prayedAs(real), ...(cursed() ? { accuracyStyles: [real] } : {}), ...(real === 'melee' ? { meleeType: 'slash' as const } : {}),
      maxHit: max, ...(share !== null ? { prayed: { minHit: 0, maxHit: Math.floor(max * share) } } : {}),
      prayerTick: tick, applyTick: tick, accuracy: real === 'melee' ? 'always' : 'roll', blockedByPrayer: true, capped: true, label,
    });

  // ---- her movement and forms ----

  function form(c: EncounterContext, npcId: number, attackable = true): NpcState {
    const b = her(c);
    const sp = bossSpawn(npcId, b.tile);
    c.transformNpc(b, { npcId, standSeq: sp.standSeq, walkSeq: sp.walkSeq, attackable });
    return b;
  }
  function leave(c: EncounterContext): void {
    const b = her(c);
    s.away = true;
    c.face(b, null);
    c.playSeq(ref(b), SEQ.leave);
    c.fadeNpc(b, 0, 255, 40, 20);
  }
  function arrive(c: EncounterContext, at: Tile, facing: Tile): void {
    const b = her(c);
    c.moveNpc(b, at, 'teleport');
    c.fadeNpc(b, 255, 0, 0, 1);
    c.faceTile(b, facing, true);
    c.playSeq(ref(b), SEQ.back);
  }

  // ---- her turn ----

  function startPhase(c: EncounterContext, phase: number, first: number): void {
    gen++;
    s.phase = phase;
    s.stage = 'shield';
    s.shield = SHIELD;
    s.away = false;
    s.rotation = { pair: roll(c, 1), turns: 0, due: draw(c, FIRST_SPECIAL), sinceClaws: CLAWS.spacing, noClaws: 1 };
    const b = form(c, NPC.shield[phase - 1]!);
    c.setTarget(b, PLAYER);
    c.setBossBarExtra({ value: s.shield, max: SHIELD });
    s.nextTurn = s.now + first;
    log(`phase ${phase}`);
  }
  /** The rotation's pick for this turn: a phase special on its count, else claws on a roll, else null. */
  function nextSpecial(c: EncounterContext): Special | null {
    const r = s.rotation;
    if (s.force) {
      const f = s.force;
      s.force = null;
      return f;
    }
    if (r.turns >= r.due) {
      const sp = PHASE_SPECIALS[s.phase - 1]![r.pair]!;
      r.pair = 1 - r.pair;
      r.turns = 0;
      r.due = draw(c, NEXT_SPECIAL);
      r.sinceClaws++;
      r.noClaws = sp === 'curse' ? CLAWS.afterCurse : 1;
      return sp;
    }
    r.turns++;
    const blocked = r.noClaws > 0;
    if (blocked) r.noClaws--;
    if (!blocked && r.sinceClaws >= CLAWS.spacing && c.world.rng.next() < (s.stage === 'weak' ? CLAWS.weak : CLAWS.shield)) {
      r.sinceClaws = 0;
      return 'claws';
    }
    r.sinceClaws++;
    return null;
  }
  function turn(c: EncounterContext, b: NpcState): void {
    if (s.now < s.nextTurn || s.away || c.world.player.dead) return;
    const sp = nextSpecial(c);
    s.rootUntil = s.now + ROOT_TICKS;
    if (!sp) {
      standard(c, b);
      s.nextTurn = s.now + ATTACK_GAP;
      return;
    }
    log(`special ${sp}`);
    const lead = sp === 'flowers' ? flowers(c) : sp === 'surge' ? surge(c) : (special(c, b, sp), 0);
    s.nextTurn = s.now + lead + NEXT_TURN[sp];
  }

  /** Her melee lands on the player under her or beside her on the side she struck at. */
  function meleeReach(b: Tile, struck: Tile, p: Tile): boolean {
    const g = gap(p, b);
    if (g === 0) return true;
    if (g > 1) return false;
    const side = (q: Tile): [number, number] => [q.x < b.x ? -1 : q.x > b.x + BOSS_SIZE - 1 ? 1 : 0, q.y < b.y ? -1 : q.y > b.y + BOSS_SIZE - 1 ? 1 : 0];
    const [tx, ty] = side(struck);
    const [px, py] = side(p);
    return (tx !== 0 && px === tx) || (ty !== 0 && py === ty);
  }
  function standard(c: EncounterContext, b: NpcState): void {
    const p = c.world.player;
    const style: Style = gap(p.tile, b.tile) <= 1 && c.world.rng.next() < MELEE_CHANCE ? 'melee' : c.world.rng.next() < 0.5 ? 'magic' : 'ranged';
    c.faceTile(b, p.tile);
    c.playSeq(ref(b), SEQ[style]);
    log(`attack ${style}`);
    const tick = s.now + HIT_TICKS[style];
    if (style === 'melee') {
      const struck = { ...p.tile };
      const hit = {
        source: ref(b), target: PLAYER, style: prayedAs('melee'), ...(cursed() ? { accuracyStyles: ['melee' as const] } : {}), meleeType: 'slash' as const,
        maxHit: MAX_HIT.melee, prayed: { minHit: 0, maxHit: Math.floor(MAX_HIT.melee * PRAYED_SHARE) }, wrongPrayer: WRONG_PRAYER,
        prayerTick: tick, applyTick: tick, accuracy: 'always' as const, blockedByPrayer: true, capped: true, label: 'The Nightmare melee',
      };
      c.queueHitIf(hit, () => {
        const now = c.world.npc(s.bossIndex);
        return !now || now.dead || !meleeReach(now.tile, struck, c.world.player.tile);
      });
      return;
    }
    const end = SHOT.leaves + SHOT.land[style] + gap(p.tile, b.tile);
    c.projectile({
      spotAnimId: style === 'magic' ? SPOT.magic : SPOT.ranged, source: ref(b), sourceTile: b.tile, target: PLAYER, startCycle: SHOT.leaves, endCycle: end,
      startHeight: SHOT.startHeight, endHeight: SHOT.endHeight, slope: SHOT.slope, progress: SHOT.progress,
    });
    if (style === 'magic') {
      c.spotAnim(PLAYER, SPOT.magicImpact, 124, end);
      c.sound(SOUND.magicImpact, end);
    }
    styled(c, b, style, MAX_HIT[style], tick, `The Nightmare ${style}`, PRAYED_SHARE);
  }

  function special(c: EncounterContext, b: NpcState, sp: Special): void {
    switch (sp) {
      case 'claws':
        c.playSeq(ref(b), SEQ.claws);
        claws(c);
        return;
      case 'husks':
        c.playSeq(ref(b), SEQ.husks);
        later(HUSK.bolt, (cc) => {
          const bb = her(cc);
          cc.projectile({ spotAnimId: HUSK_BOLT.spot, source: ref(bb), sourceTile: bb.tile, target: PLAYER, startCycle: HUSK_BOLT.start, endCycle: HUSK_BOLT.end, startHeight: HUSK_BOLT.startHeight, endHeight: HUSK_BOLT.endHeight, slope: HUSK_BOLT.slope, progress: HUSK_BOLT.progress });
        });
        later(HUSK.rise, raiseHusks);
        return;
      case 'parasite':
        c.playSeq(ref(b), SEQ.parasite);
        later(PARASITE.flight, (cc) => {
          const bb = her(cc);
          const f = PARASITE_SHOT.flight;
          cc.projectile({ spotAnimId: f.spot, source: ref(bb), sourceTile: bb.tile, target: PLAYER, startCycle: f.start, endCycle: f.end, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress });
        });
        later(PARASITE.infect, (cc) => {
          if (s.infection || cc.world.player.dead) return;
          s.infection = { at: s.now, weak: false };
          say(cc, MESSAGES.impregnated);
        });
        return;
      case 'curse':
        c.playSeq(ref(b), SEQ.curse);
        later(CURSE.start, (cc) => {
          s.curseUntil = s.now + CURSE.lasts;
          say(cc, MESSAGES.cursed);
          cc.sound(SOUND.cursed);
        });
        return;
      case 'spores':
        c.playSeq(ref(b), SEQ.spores);
        spores(c);
        return;
      default:
        return;
    }
  }

  // ---- grasping claws ----

  const key = (x: number, y: number): string => `${x},${y}`;
  function claws(c: EncounterContext): void {
    const p = c.world.player.tile;
    const b = her(c).tile;
    const tiles = new Set<string>();
    for (let bx = CLAW_BLOCK.x; bx <= FLOOR.maxX; bx += CLAW_BLOCK.size) {
      for (let by = CLAW_BLOCK.y; by <= FLOOR.maxY; by += CLAW_BLOCK.size) {
        const inBlock = p.x >= bx && p.x < bx + CLAW_BLOCK.size && p.y >= by && p.y < by + CLAW_BLOCK.size && onFloor(p.x, p.y);
        let q: { x: number; y: number } | null = null;
        if (inBlock) {
          // A player held by husks never gets one on his own tile, one beside it instead.
          if (!s.frozen) q = p;
          else {
            const [dx, dy] = pick(c, [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const);
            q = { x: p.x + dx, y: p.y + dy };
          }
        } else {
          const floor: { x: number; y: number }[] = [];
          for (let x = bx; x < bx + CLAW_BLOCK.size; x++) for (let y = by; y < by + CLAW_BLOCK.size; y++) if (onFloor(x, y)) floor.push({ x, y });
          if (floor.length > 0) q = pick(c, floor);
        }
        if (q && onFloor(q.x, q.y) && gap(q, b) > 0) tiles.add(key(q.x, q.y));
      }
    }
    for (const k of tiles) {
      const [x, y] = k.split(',').map(Number);
      c.mapAnim(t(x!, y!), SPOT.claw, 0, 0);
    }
    s.clawSets.push({ at: s.now + CLAW_HIT_TICKS, tiles });
  }
  function clawHits(c: EncounterContext): void {
    const due = s.clawSets.filter((x) => x.at <= s.now);
    if (due.length === 0) return;
    s.clawSets = s.clawSets.filter((x) => x.at > s.now);
    const p = c.world.player.tile;
    for (const set of due) {
      c.sound(SOUND.claws);
      if (set.tiles.has(key(p.x, p.y))) typeless(c, 'Grasping claws', 0, CLAW_MAX, s.now);
    }
  }

  // ---- husks ----

  function raiseHusks(c: EncounterContext): void {
    const p = c.world.player;
    if (p.dead || s.frozen) return;
    const b = her(c).tile;
    const free = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      .map(([dx, dy]) => t(p.tile.x + dx, p.tile.y + dy))
      .filter((q) => onFloor(q.x, q.y) && gap(q, b) > 0 && !c.world.npcs.some((n) => !n.dead && n.spawn.size === 1 && n.tile.x === q.x && n.tile.y === q.y));
    for (let i = free.length - 1; i > 0; i--) {
      const j = roll(c, i);
      [free[i], free[j]] = [free[j]!, free[i]!];
    }
    if (free.length === 0) return;
    say(c, MESSAGES.trance);
    s.frozen = true;
    husks.length = 0;
    (['magic', 'ranged'] as const).forEach((style, i) => {
      const n = c.spawnNpc(huskSpawn(style, free[i] ?? free[0]!));
      c.setTarget(n, PLAYER);
      c.faceTile(n, p.tile, true);
      c.playSeq(ref(n), SEQ.husk.rise);
      husks.push({ index: n.index, style, next: s.now + HUSK.first[style] });
    });
    c.sound(SOUND.huskRise);
  }
  function huskTurns(c: EncounterContext): void {
    const p = c.world.player;
    for (const h of husks) {
      const n = c.world.npc(h.index);
      if (!n || n.dead || p.dead || s.now < h.next) continue;
      h.next = s.now + HUSK.every;
      const shot = HUSK_SHOT[h.style];
      c.faceTile(n, p.tile, true);
      c.playSeq(ref(n), h.style === 'magic' ? SEQ.husk.magic : SEQ.husk.ranged);
      c.projectile({ spotAnimId: shot.spot, source: ref(n), sourceTile: n.tile, target: PLAYER, startCycle: shot.start, endCycle: shot.end, startHeight: shot.startHeight, endHeight: shot.endHeight, slope: shot.slope, progress: shot.progress });
      if (h.style === 'magic') c.spotAnim(PLAYER, HUSK_SHOT.magic.impact, 104, shot.end);
      styled(c, n, h.style, HUSK.maxHit, s.now + HUSK.hit, `Husk ${h.style}`, null);
    }
  }
  function huskDied(c: EncounterContext, index: number): void {
    if (!husks.some((h) => h.index === index)) return;
    later(HUSK.gone, (cc) => {
      const n = cc.world.npc(index);
      if (n) cc.despawnNpc(n);
      if (husks.every((h) => !cc.world.npc(h.index) || cc.world.npc(h.index)!.dead)) free(cc, true);
    });
  }
  function free(c: EncounterContext, announce: boolean): void {
    if (!s.frozen) return;
    s.frozen = false;
    c.holdPlayer(-1, false);
    if (announce) say(c, MESSAGES.free);
  }

  // ---- corpse flowers ----

  const ARMS: Record<Arm, [number, number]> = { north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0] };
  /** Safe: the quadrant whose two half-lines are white, and those lines with the centre. */
  function isSafe(fl: Flowers, p: Tile): boolean {
    const [ns, ew] = QUADRANTS[fl.safe];
    const qx = ew === 'east' ? 1 : -1;
    const qy = ns === 'north' ? 1 : -1;
    return (p.x - CROSS.x) * qx >= 0 && (p.y - CROSS.y) * qy >= 0;
  }
  /** Berry lines beside the player: one or two flies a tick. */
  function berriesBeside(fl: Flowers, p: Tile): number {
    if (isSafe(fl, p)) return 0;
    const safeArms = new Set<Arm>(QUADRANTS[fl.safe]);
    const near: Arm[] = [];
    if (p.x !== CROSS.x) near.push(p.x > CROSS.x ? 'east' : 'west');
    if (p.y !== CROSS.y) near.push(p.y > CROSS.y ? 'north' : 'south');
    return Math.max(1, near.filter((a) => !safeArms.has(a)).length);
  }
  function flowers(c: EncounterContext): number {
    const fl: Flowers = { safe: pick(c, Object.keys(QUADRANTS) as (keyof typeof QUADRANTS)[]), start: s.now + FLOWERS.segment, tiles: [], active: false };
    s.flowers = fl;
    const live = (): boolean => s.flowers === fl;
    leave(c);
    later(FLOWERS.back, (cc) => live() && (arrive(cc, BOSS_START, t(BOSS_START.x, BOSS_START.y - 10)), (s.away = false)));
    later(FLOWERS.segment, (cc) => live() && cc.playSeq(ref(her(cc)), SEQ.flowers));
    later(FLOWERS.segment + FLOWERS.message, (cc) => live() && say(cc, MESSAGES.splits));
    later(FLOWERS.segment + FLOWERS.planted, (cc) => live() && plant(cc, fl, 0));
    later(FLOWERS.segment + FLOWERS.ready, (cc) => live() && plant(cc, fl, 1));
    later(FLOWERS.segment + FLOWERS.active, (cc) => {
      if (!live()) return;
      plant(cc, fl, 2);
      fl.active = true;
    });
    later(FLOWERS.segment + FLOWERS.withering, (cc) => {
      if (!live()) return;
      fl.active = false;
      for (const f of fl.tiles) cc.locAnim(f.tile, (f.safe ? FLOWER_SEQ.safe : FLOWER_SEQ.berry).despawn);
    });
    later(FLOWERS.segment + FLOWERS.clear, (cc) => live() && clearFlowers(cc));
    return FLOWERS.segment;
  }
  function plant(c: EncounterContext, fl: Flowers, stage: 0 | 1 | 2): void {
    if (stage === 0) {
      fl.tiles = [{ tile: t(CROSS.x, CROSS.y), safe: true }];
      const safeArms = new Set<Arm>(QUADRANTS[fl.safe]);
      for (const arm of Object.keys(ARMS) as Arm[]) {
        const [dx, dy] = ARMS[arm];
        for (let x = CROSS.x + dx, y = CROSS.y + dy; onFloor(x, y); x += dx, y += dy) fl.tiles.push({ tile: t(x, y), safe: safeArms.has(arm) });
      }
    }
    for (const f of fl.tiles) {
      c.addLoc({ id: (f.safe ? FLOWER_LOC.safe : FLOWER_LOC.berry)[stage], tile: f.tile, shape: LOC_SHAPE, rotation: 0 });
      const seq = f.safe ? FLOWER_SEQ.safe : FLOWER_SEQ.berry;
      if (stage === 0) c.locAnim(f.tile, seq.spawn);
      if (stage === 2) c.locAnim(f.tile, seq.active);
    }
  }
  function clearFlowers(c: EncounterContext): void {
    for (const f of s.flowers?.tiles ?? []) c.removeLoc(f.tile, LOC_SHAPE);
    s.flowers = null;
  }
  function flies(c: EncounterContext): void {
    const fl = s.flowers;
    if (!fl?.active) return;
    const p = c.world.player.tile;
    const n = berriesBeside(fl, p);
    for (let i = 0; i < n; i++) {
      const damage = roll(c, FLY_MAX);
      const from = i === 0 && p.y !== CROSS.y ? t(p.x, CROSS.y) : t(CROSS.x, p.y);
      c.projectile({ spotAnimId: SPOT.flies, source: NOBODY, sourceTile: from, target: PLAYER, startCycle: 0, endCycle: 30, startHeight: 0, endHeight: 0, slope: 0, progress: 12 });
      typeless(c, 'Corpse flowers', damage, damage, s.now + 1);
      healShield(damage * 2);
    }
  }
  const healShield = (amount: number): void => {
    if (s.stage === 'shield' && amount > 0) s.shield = Math.min(SHIELD, s.shield + amount);
  };

  // ---- spores ----

  function spores(c: EncounterContext): void {
    const layout = pick(c, SPORE_LAYOUTS);
    const sp = { tiles: [] as Tile[], start: s.now };
    s.spores = sp;
    const live = (): boolean => s.spores === sp;
    later(SPORES.planted, (cc) => {
      if (!live()) return;
      sp.tiles = layout.map(([x, y]) => t(x, y));
      for (const q of sp.tiles) cc.addLoc({ id: SPORE_LOC.growing, tile: q, shape: LOC_SHAPE, rotation: 0 });
    });
    later(SPORES.message, (cc) => {
      if (!live()) return;
      for (const q of sp.tiles) cc.locAnim(q, SPORE_SEQ.grow);
      say(cc, MESSAGES.spores);
    });
    later(SPORES.armed, (cc) => {
      if (!live()) return;
      for (const q of sp.tiles) cc.addLoc({ id: SPORE_LOC.armed, tile: q, shape: LOC_SHAPE, rotation: 0 });
    });
    later(SPORES.end, (cc) => {
      if (!live()) return;
      if (sp.tiles.some((q) => cheb(q, cc.world.player.tile) <= 1)) drowsy(cc);
      popAll(cc);
    });
  }
  function sporeCheck(c: EncounterContext): void {
    const sp = s.spores;
    if (!sp || s.now <= sp.start + SPORES.armed) return;
    const near = sp.tiles.filter((q) => cheb(q, c.world.player.tile) <= 1);
    if (near.length === 0) return;
    drowsy(c);
    for (const q of near) pop(c, q);
  }
  function pop(c: EncounterContext, q: Tile): void {
    if (s.spores) s.spores.tiles = s.spores.tiles.filter((x) => x.x !== q.x || x.y !== q.y);
    c.locAnim(q, SPORE_SEQ.burst);
    later(2, (cc) => cc.removeLoc(q, LOC_SHAPE));
  }
  function popAll(c: EncounterContext): void {
    for (const q of [...(s.spores?.tiles ?? [])]) pop(c, q);
    s.spores = null;
  }
  function drowsy(c: EncounterContext): void {
    say(c, s.now < s.drowsyUntil ? MESSAGES.reinfected : MESSAGES.infected);
    s.drowsyUntil = s.now + DROWSY_TICKS;
    c.setPlayerRun(false, s.drowsyUntil - 1);
    c.modifyPlayer({ attackSpeedDelta: DROWSY_SLOW });
  }
  /** Drowsiness ends: normal attack speed, run free (worn off, or cleared by a blast / phase jump). */
  function undrowsy(c: EncounterContext): void {
    if (s.drowsyUntil < 0) return;
    s.drowsyUntil = -1;
    c.modifyPlayer({ attackSpeedDelta: 0 });
    c.setPlayerRun(c.world.player.running, s.now - 1);
  }

  // ---- surge ----

  function surge(c: EncounterContext): number {
    const lane = pick(c, SURGE_LANES);
    const [a, z] = roll(c, 1) === 0 ? [lane[0], lane[1]] : [lane[1], lane[0]];
    const from = t(a[0], a[1]);
    const to = t(z[0], z[1]);
    leave(c);
    later(SURGE.jump, (cc) => arrive(cc, from, t(from.x + 2 + Math.sign(to.x - from.x) * 10, from.y + 2 + Math.sign(to.y - from.y) * 10)));
    later(SURGE.cross, (cc) => {
      const b = her(cc);
      s.away = false;
      cc.playSeq(ref(b), SEQ.surge);
      cc.forceMoveNpc(b, to, 0, SURGE.cycles);
      const p = cc.world.player.tile;
      const inX = p.x >= Math.min(from.x, to.x) && p.x <= Math.max(from.x, to.x) + BOSS_SIZE - 1;
      const inY = p.y >= Math.min(from.y, to.y) && p.y <= Math.max(from.y, to.y) + BOSS_SIZE - 1;
      if (!inX || !inY) return;
      say(cc, MESSAGES.surge);
      typeless(cc, 'Surge', 0, SURGE.maxHit, s.now);
    });
    return SURGE.cross;
  }

  // ---- parasite ----

  function burstCheck(c: EncounterContext): void {
    const inf = s.infection;
    if (!inf || s.now < inf.at + PARASITE.burst[inf.weak ? 'weak' : 'full']) return;
    s.infection = null;
    const p = c.world.player;
    if (p.dead) return;
    const [lo, hi] = BURST[inf.weak ? 'weak' : 'full'];
    const damage = lo + roll(c, hi - lo);
    say(c, inf.weak ? MESSAGES.burstWeak : MESSAGES.burstFull);
    typeless(c, 'Parasite', damage, damage, s.now);
    c.spotAnim(PLAYER, inf.weak ? SPOT.vomitWeak : SPOT.vomit, 124);
    const [dx, dy] = [roll(c, 2) - 1, roll(c, 2) - 1];
    const tile = onFloor(p.tile.x + dx, p.tile.y + dy) ? t(p.tile.x + dx, p.tile.y + dy) : p.tile;
    const n = c.spawnNpc(parasiteSpawn(inf.weak, tile));
    c.playSeq(ref(n), SEQ.parasiteNpc.rise);
    parasites.push({ index: n.index, weak: inf.weak, next: s.now + PARASITE.first, ranged: true });
  }
  function leastCharged(): number {
    let best = -1;
    s.charges.forEach((v, i) => {
      if (!s.charged[i] && v > 0 && (best < 0 || v < s.charges[best]!)) best = i;
    });
    return best;
  }
  function parasiteTurns(c: EncounterContext): void {
    const b = her(c);
    for (const para of parasites) {
      const n = c.world.npc(para.index);
      if (!n || n.dead) continue;
      // Under her it wanders a random cardinal step a tick until it is out, then casts the next tick (REC 1148 t3604:
      // N N S N N E W W N E W S N W, out on t3618, cast t3619).
      if (gap(n.tile, b.tile) === 0) {
        const [dx, dy] = pick(c, [[0, 1], [0, -1], [1, 0], [-1, 0]] as const);
        const step = t(n.tile.x + dx, n.tile.y + dy);
        if (onFloor(step.x, step.y)) c.moveNpc(n, step, 'walk');
        para.next = Math.max(para.next, s.now + 1);
        continue;
      }
      if (s.now < para.next) continue;
      para.next = s.now + PARASITE.every;
      const amount = PARASITE.heal[0] + roll(c, PARASITE.heal[1] - PARASITE.heal[0]);
      const shot = (spec: { spot: number; start: number; end: number; slope: number; progress: number; startHeight: number; endHeight: number }, target: ActorRef): void =>
        c.projectile({ spotAnimId: spec.spot, source: ref(n), sourceTile: n.tile, target, startCycle: spec.start, endCycle: spec.end, startHeight: spec.startHeight, endHeight: spec.endHeight, slope: spec.slope, progress: spec.progress });
      if (s.stage === 'shield' && s.shield < SHIELD) {
        c.playSeq(ref(n), SEQ.parasiteNpc.cast);
        shot(PARASITE_SHOT.heal, ref(b));
        later(PARASITE.hit, () => healShield(amount));
        continue;
      }
      const totem = s.stage === 'weak' ? leastCharged() : -1;
      const tn = totem >= 0 ? c.world.npc(totemNpc[totem]!) : undefined;
      if (tn) {
        c.playSeq(ref(n), SEQ.parasiteNpc.cast);
        shot(PARASITE_SHOT.drain, ref(tn));
        later(PARASITE.hit, (cc) => drainTotem(cc, totem, amount));
        continue;
      }
      if (c.world.player.dead) continue;
      const style: Style = para.ranged ? 'ranged' : 'magic';
      para.ranged = !para.ranged;
      c.faceTile(n, c.world.player.tile, true);
      c.playSeq(ref(n), style === 'magic' ? SEQ.parasiteNpc.cast : SEQ.parasiteNpc.ranged);
      shot(style === 'magic' ? PARASITE_SHOT.magic : PARASITE_SHOT.ranged, PLAYER);
      if (style === 'magic') c.spotAnim(PLAYER, PARASITE_SHOT.magic.impact, 104, PARASITE_SHOT.magic.end);
      styled(c, n, style, PARASITE_MAX[para.weak ? 'weak' : 'full'], s.now + PARASITE.hit, 'Parasite', null);
    }
  }

  // ---- totems ----

  function setTotems(c: EncounterContext, stage: 0 | 1): void {
    s.charges = [0, 0, 0, 0];
    s.charged = [false, false, false, false];
    TOTEMS.forEach((_, i) => {
      const n = c.world.npc(totemNpc[i]!);
      if (!n) return;
      const sp = totemSpawn(i, stage);
      c.transformNpc(n, { npcId: sp.npcId, standSeq: sp.standSeq, attackable: sp.attackable });
      c.setNpcHp(n, TOTEM_CHARGE + 1);
    });
  }
  function drainTotem(c: EncounterContext, i: number, amount: number): void {
    if (s.stage !== 'weak' || s.charged[i]) return;
    s.charges[i] = Math.max(0, s.charges[i]! - amount);
    const n = c.world.npc(totemNpc[i]!);
    if (n) c.setNpcHp(n, TOTEM_CHARGE + 1 - s.charges[i]!);
  }
  function totemFull(c: EncounterContext, i: number): void {
    s.charged[i] = true;
    const n = c.world.npc(totemNpc[i]!);
    if (n) {
      const sp = totemSpawn(i, 2);
      c.transformNpc(n, { npcId: sp.npcId, standSeq: sp.standSeq, attackable: false });
    }
    if (s.charged.every(Boolean)) allCharged(c);
    else say(c, MESSAGES.totemFull(TOTEMS[i]!.name));
  }
  function shieldBroken(c: EncounterContext): void {
    if (s.stage !== 'shield') return;
    s.stage = 'weak';
    form(c, NPC.weak[s.phase - 1]!);
    c.setBossBarExtra(null);
    setTotems(c, 1);
    say(c, MESSAGES.shieldFails);
    c.sound(SOUND.shieldFails);
    log('shield broken');
  }
  /** All four charged: the bolts hit her for a third 3 ticks later; she leaves, comes back in her blast form and sends a sleepwalker. */
  function allCharged(c: EncounterContext): void {
    if (s.stage !== 'weak') return;
    s.stage = 'charged';
    gen++;
    const last = s.phase >= PHASES;
    say(c, MESSAGES.allTotems);
    c.sound(SOUND.totems);
    s.away = false;
    s.nextTurn = Infinity;
    if (s.flowers) clearFlowers(c);
    s.clawSets = [];
    const b = her(c);
    for (const tot of TOTEMS) {
      c.projectile({ spotAnimId: TOTEM_FLIGHT.spot, source: NOBODY, sourceTile: t(tot.tile.x + 1, tot.tile.y + 1), target: ref(b), startCycle: TOTEM_FLIGHT.start, endCycle: TOTEM_FLIGHT.end, startHeight: TOTEM_FLIGHT.startHeight, endHeight: TOTEM_FLIGHT.endHeight, slope: TOTEM_FLIGHT.slope, progress: TOTEM_FLIGHT.progress });
    }
    c.spotAnim(ref(b), TOTEM_FLIGHT.impact, 42, 90);
    log('totems charged');
    later(CHARGED.hits, (cc) => {
      const bb = her(cc);
      setTotems(cc, 0);
      cc.damageNpc(bb, last ? bb.hp : Math.min(BLAST_DAMAGE, bb.hp - 1), NOBODY);
    });
    if (last) return;
    later(CHARGED.leaves, (cc) => leave(cc));
    later(CHARGED.form, (cc) => {
      s.stage = 'blast';
      const bb = form(cc, NPC.blast);
      cc.moveNpc(bb, BOSS_START, 'teleport');
      cc.fadeNpc(bb, 255, 0, 0, 1);
      cc.face(bb, null);
      cc.playSeq(ref(bb), SEQ.blastForm);
      s.away = false;
      popAll(cc);
      undrowsy(cc);
    });
    later(CHARGED.walkers, (cc) => sleepwalkers(cc));
  }

  // ---- sleepwalkers and the blast ----

  function sleepwalkers(c: EncounterContext): void {
    say(c, MESSAGES.charging);
    c.sound(SOUND.sleepwalkers);
    s.blast = { spawned: 0, reached: 0, lastGone: -1, risen: true, fired: false, riseTick: s.now };
    for (let i = 0; i < WALKER.count; i++) {
      const [x, y] = pick(c, WALKER_TILES);
      const n = c.spawnNpc(walkerSpawn(pick(c, NPC.sleepwalkers), t(x, y)));
      c.playSeq(ref(n), SEQ.walker.rise);
      s.walkers.set(n.index, { index: n.index, walkAt: s.now + WALKER.walkAfter, reached: false });
      s.blast.spawned++;
    }
  }
  function walkerTurns(c: EncounterContext): void {
    const bl = s.blast;
    if (!bl) return;
    const b = her(c).tile;
    for (const w of s.walkers.values()) {
      const n = c.world.npc(w.index);
      if (!n || n.dead || w.reached || s.now < w.walkAt) continue;
      if (gap(n.tile, b) <= 1) {
        w.reached = true;
        bl.reached++;
        bl.lastGone = s.now;
        c.playSeq(ref(n), SEQ.walker.absorb);
        later(WALKER.absorbGone, (cc) => {
          const nn = cc.world.npc(w.index);
          if (nn && !nn.dead) cc.despawnNpc(nn);
        });
      } else c.stepToward(n, t(b.x + 2, b.y + 2));
    }
    const walking = [...s.walkers.values()].some((w) => !w.reached && !!c.world.npc(w.index) && !c.world.npc(w.index)!.dead);
    if (walking || bl.fired || s.now < bl.lastGone + BLAST.after) return;
    bl.fired = true;
    s.walkers.clear();
    const { reached, spawned } = bl;
    c.playSeq(ref(her(c)), SEQ.blast);
    log(`blast ${reached}/${spawned}`);
    later(BLAST.hit, (cc) => {
      if (reached > 0) cc.spotAnim(PLAYER, SPOT.blastImpact, 124);
      const d = blastDamage(reached, spawned);
      typeless(cc, "The Nightmare's blast", d, d, s.now);
    });
    later(BLAST.next, (cc) => {
      s.blast = null;
      say(cc, MESSAGES.restores);
      startPhase(cc, s.phase + 1, FIRST_TURN.afterBlast);
    });
  }

  // ---- the tick ----

  function runJobs(c: EncounterContext): void {
    for (let i = jobs.findIndex((j) => j.tick <= s.now); i >= 0; i = jobs.findIndex((j) => j.tick <= s.now)) {
      const [job] = jobs.splice(i, 1);
      if (job!.gen === gen || job!.gen < 0) job!.run(c);
    }
  }
  // The fight's first tick is ctx.now + 1: the countdown counts from there.
  const W = opts.wake
    ? { thirty: WAKE.thirty + 1, twenty: WAKE.twenty + 1, ten: WAKE.ten + 1, five: WAKE.five + 1, awoken: WAKE.awoken + 1, form: WAKE.form + 1 }
    : { thirty: -1, twenty: -1, ten: -1, five: -1, awoken: 0, form: 1 };
  if (opts.wake) {
    later(W.thirty, (c) => say(c, MESSAGES.thirty));
    later(W.twenty, (c) => say(c, MESSAGES.twenty));
    later(W.ten, (c) => say(c, MESSAGES.ten));
    later(W.five, (c) => say(c, MESSAGES.five));
    later(W.awoken, (c) => {
      say(c, MESSAGES.awoken);
      c.playSeq(ref(her(c)), SEQ.wake);
    });
  }
  later(W.form, (c) => startPhase(c, 1, FIRST_TURN.woken));
  jobs = jobs.map((j) => ({ ...j, gen: -1 }));

  const bossIds = new Set<number>([NPC.asleep, NPC.blast, NPC.dying, ...NPC.shield, ...NPC.weak]);
  const totemIds = new Map<number, number>();
  TOTEMS.forEach((tot, i) => NPC.totems[tot.corner].forEach((id) => totemIds.set(id, i)));
  let restore = 0;

  const bossController: NpcController = {
    tick() {},
    modifyIncoming(_n, hit, c) {
      if (s.stage !== 'shield') {
        if (s.now - s.lastNoEffect >= NO_EFFECT_GAP) {
          s.lastNoEffect = s.now;
          say(c, MESSAGES.noEffect);
        }
        return 0;
      }
      // A hit from a berry quadrant heals her shield (WIKI).
      if (s.flowers?.active && !isSafe(s.flowers, c.world.player.tile)) {
        healShield(hit.damage);
        return 0;
      }
      const amount = Math.min(hit.damage, s.shield);
      s.shield -= amount;
      restore += amount;
      return amount;
    },
    onHit(n, _d, _before, c) {
      if (restore > 0) {
        c.setNpcHp(n, n.hp + restore);
        restore = 0;
      }
      if (s.stage === 'shield') {
        c.setBossBarExtra({ value: s.shield, max: SHIELD });
        if (s.shield <= 0) shieldBroken(c);
      }
    },
    onDeath(n, c) {
      if (s.deathTick >= 0) return;
      s.deathTick = s.now;
      s.stage = 'dying';
      gen++;
      jobs = [];
      clearAll(c);
      log('died');
      later(DEATH.anim, (cc) => {
        cc.transformNpc(n, { npcId: NPC.dying, standSeq: SEQ.asleep, walkSeq: SEQ.asleep, attackable: false });
        cc.playSeq(ref(n), SEQ.death);
      });
      later(DEATH.anim + DEATH.kill, () => void (s.stage = 'dead'));
    },
  };
  const totemController: NpcController = {
    tick() {},
    modifyIncoming(n, hit) {
      const i = totemIds.get(n.spawn.npcId) ?? -1;
      if (i < 0 || s.stage !== 'weak' || s.charged[i]) return 0;
      // Magic charges twice its damage (WIKI).
      const amount = Math.min(TOTEM_CHARGE - s.charges[i]!, hit.damage * (hit.style === 'magic' ? 2 : 1));
      s.charges[i]! += amount;
      return amount;
    },
    onHit(n, _d, _before, c) {
      const i = totemIds.get(n.spawn.npcId) ?? -1;
      if (i >= 0 && !s.charged[i] && s.charges[i]! >= TOTEM_CHARGE) totemFull(c, i);
    },
  };
  const huskController: NpcController = {
    tick() {},
    onDeath(n, c) {
      c.playSeq(ref(n), SEQ.husk.death);
      huskDied(c, n.index);
    },
  };
  const parasiteController: NpcController = {
    tick() {},
    onDeath(n, c) {
      c.playSeq(ref(n), SEQ.parasiteNpc.death);
      later(2, (cc) => cc.world.npc(n.index) && cc.despawnNpc(cc.world.npc(n.index)!));
    },
  };
  const walkerController: NpcController = {
    tick() {},
    // Any damage kills a sleepwalker (WIKI).
    modifyIncoming: (n) => n.hp,
    onDeath(n, c) {
      // Killed while it is being taken in: the kill wins and it does not count.
      const w = s.walkers.get(n.index);
      if (w && s.blast) {
        s.blast.lastGone = Math.max(s.blast.lastGone, s.now);
        if (w.reached) s.blast.reached--;
      }
      s.walkers.delete(n.index);
      later(WALKER.deathAnim, (cc) => cc.world.npc(n.index) && cc.playSeq(ref(n), SEQ.walker.death));
      later(WALKER.gone, (cc) => cc.world.npc(n.index) && cc.despawnNpc(cc.world.npc(n.index)!));
    },
  };

  /** The fight's end or a practice jump: everything going on stops and the adds go. */
  function clearAll(c: EncounterContext): void {
    s.clawSets = [];
    if (s.flowers) clearFlowers(c);
    popAll(c);
    undrowsy(c);
    s.curseUntil = -1;
    s.infection = null;
    for (const n of c.world.npcs) {
      const id = n.spawn.npcId;
      if (id === NPC.husk.magic || id === NPC.husk.ranged || id === NPC.parasite || id === NPC.parasiteWeak || (NPC.sleepwalkers as readonly number[]).includes(id)) c.despawnNpc(n);
    }
    husks.length = 0;
    parasites.length = 0;
    s.walkers.clear();
    s.blast = null;
    free(c, false);
    c.setBossBarExtra(null);
  }

  return {
    state: s,
    onTickStart(c) {
      s.now = c.now;
      runJobs(c);
      if (s.stage === 'dying' || s.stage === 'dead') return;
      const p = c.world.player;
      if (s.frozen) c.holdPlayer(s.now + 1, false);
      if (p.dead) return;
      clawHits(c);
      sporeCheck(c);
      if (s.curseUntil >= 0 && s.now === s.curseUntil) say(c, MESSAGES.uncursed);
      if (s.drowsyUntil >= 0 && s.now === s.drowsyUntil) {
        say(c, MESSAGES.worn);
        undrowsy(c);
      }
      burstCheck(c);
      const b = her(c);
      const fighting = s.stage === 'shield' || s.stage === 'weak';
      if (fighting && !s.away && s.now > s.rootUntil && s.now < s.nextTurn && gap(p.tile, b.tile) > 1) c.stepToward(b, p.tile);
      if (fighting) turn(c, b);
      huskTurns(c);
      parasiteTurns(c);
      walkerTurns(c);
      if (s.stage === 'shield' || s.stage === 'weak') flies(c);
    },
    controller(n) {
      const id = n.spawn.npcId;
      if (n.index === s.bossIndex || bossIds.has(id)) return bossController;
      if (totemIds.has(id)) return totemController;
      if (id === NPC.husk.magic || id === NPC.husk.ranged) return huskController;
      if (id === NPC.parasite || id === NPC.parasiteWeak) return parasiteController;
      if ((NPC.sleepwalkers as readonly number[]).includes(id)) return walkerController;
      return undefined;
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.stage === 'dead' ? 'won' : 'running'),
    onPacket(p: InputPacket, c) {
      if (p.kind === 'run' && s.now < s.drowsyUntil && !c.world.player.running) {
        say(c, MESSAGES.tooDrowsy);
        return true;
      }
      if (p.kind === 'inv' && p.op !== 4 && PARASITE_CURES.has(p.obj) && c.world.player.inventory[p.slot]?.id === p.obj && s.infection && !s.infection.weak) {
        s.infection.weak = true;
        say(c, MESSAGES.weakened);
      }
      return false;
    },
    practice(id, c) {
      s.now = c.now;
      if (s.stage === 'dying' || s.stage === 'dead') return;
      const phase = id === 'phase1' ? 1 : id === 'phase2' ? 2 : id === 'phase3' ? 3 : 0;
      if (phase === 0) return;
      jobs = [];
      clearAll(c);
      setTotems(c, 0);
      restore = 0;
      const b = her(c);
      c.moveNpc(b, BOSS_START, 'teleport');
      c.fadeNpc(b, 255, 0, 0, 1);
      c.setNpcHp(b, HITPOINTS - (phase - 1) * (HITPOINTS / PHASES));
      startPhase(c, phase, FIRST_TURN.afterBlast);
      c.placePlayer(PLAYER_START);
    },
  };
}
