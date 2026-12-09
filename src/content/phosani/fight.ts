// The running Phosani's Nightmare fight (docs/bosses/phosani.md): three phases of shield, totems, sleepwalkers and her
// forms' specials, then the desperation. All the fight's logic runs in onTickStart (one ordered pass per tick); the
// npc controllers only answer hits. Her forms are separate npcs, so a form change despawns and respawns her with
// her hitpoints.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, InputPacket, NpcController, NpcState, OverlayItem, Prayer, Tile, World } from '../../shared';
import { protectionFor } from '../../shared';
import {
  ATTACK_GAP, BLAST, BLAST_SHARE, BLAST_TOTEM_FLIGHT, BOSS_SIZE, BOSS_START, CLAW_DAMAGE, CLAW_HIT_TICKS, CLAW_NEAR, CLAW_SHARE, CROSS, CURSE,
  CURSE_STOPS, DEATH_TICKS, DESPERATION, DESPERATION_HP, DROWSY, FIRST_ATTACK, FLOOR, FLOWER_LOC, FLOWER_SEQ, FLOWERS, FORM_SPECIALS, HIT_TICKS,
  HITPOINTS, HUSK, HUSK_FLIGHT, HUSK_SHOT, LOC_SHAPE, MAX_HIT, MELEE_CHANCE, MESSAGES, NPC, PARASITE, PARASITE_CURES, PARASITE_SHOT, PHASES,
  PLAYER_START, PRAYER_DISABLE_PHASE, QUADRANTS, ROOT_AFTER, RUN, SEQ, SHIELD, SHOT, SOUND, SPECIAL_GAP, SPORE_LAYOUTS, SPORE_LOC, SPORE_SEQ, SPORES,
  SPOT, SURGE, SURGE_LANES, TOTEMS, TOTEM_CHARGE, WAKE, WALKER, WALKER_COUNTS, WALKER_RINGS, WALKER_TILES, bossSpawn, blastDamage, huskSpawn,
  isFloor, parasiteSpawn, t, totemSpawn, walkerSpawn, yawnDrain, PLANE,
  type Arm, type Special, type Style,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (x: number, y: number): string => `${x},${y}`;
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Tiles between a tile and a footprint of `size` from its south-west tile: 0 under it, 1 beside it. */
export function gapTo(p: { x: number; y: number }, o: { x: number; y: number }, size = BOSS_SIZE): number {
  const dx = p.x < o.x ? o.x - p.x : p.x > o.x + size - 1 ? p.x - (o.x + size - 1) : 0;
  const dy = p.y < o.y ? o.y - p.y : p.y > o.y + size - 1 ? p.y - (o.y + size - 1) : 0;
  return Math.max(dx, dy);
}
const STYLES: readonly Style[] = ['magic', 'ranged', 'melee'];

/** Assist option ids; absent = off so tests start plain. */
export const OV = { claws: 'ovPhClaws', spores: 'ovPhSpores', flowers: 'ovPhFlowers', ticks: 'ovPhTicks' } as const;
export const WAKE_OPTION = 'wakeCountdown';

export interface PhosaniOptions {
  readonly wake: boolean;
  readonly ov: { readonly [K in keyof typeof OV]: boolean };
}
export function readOptions(o: EncounterOptions): PhosaniOptions {
  return {
    wake: o[WAKE_OPTION] !== false,
    ov: Object.fromEntries(Object.entries(OV).map(([k, id]) => [k, o[id] === true])) as unknown as PhosaniOptions['ov'],
  };
}

export type Stage = 'asleep' | 'shield' | 'totems' | 'blast' | 'desperate' | 'dead';

interface Task { readonly tick: number; readonly epoch: number; readonly run: (c: EncounterContext) => void }
interface ClawSet { readonly at: number; readonly tiles: Set<string> }
interface Flowers { safe: keyof typeof QUADRANTS; safeArms: ReadonlySet<Arm>; stage: 'leaving' | 'segment' | 'planted' | 'ready' | 'opening' | 'active' | 'withering'; tiles: { tile: Tile; arm: Arm | null }[] }
interface Spores { tiles: Tile[]; armed: boolean; start: number }
interface Husk { readonly index: number; readonly style: 'magic' | 'ranged'; next: number }
interface Parasite { readonly index: number; readonly weak: boolean; next: number; ranged: boolean }
interface Walker { readonly index: number; walkAt: number; absorbed: boolean; readonly desperate: boolean }
interface WalkSet { spawned: number; absorbed: number; risen: boolean; readyAt: number; blasted: boolean; done: (c: EncounterContext) => void }

/** Everything the tests and the overlay read. */
export interface PhosaniState {
  now: number;
  stage: Stage;
  phase: number;
  /** Indexes into the form list, one per phase. */
  forms: number[];
  shield: number;
  nextAttack: number;
  untilSpecial: number;
  specialOrder: { list: readonly Special[]; next: number };
  /** A special to use at her next turn instead of the draw (tests). */
  force: Special | null;
  away: boolean;
  bossIndex: number;
  charges: number[];
  charged: boolean[];
  clawSets: ClawSet[];
  run: { left: number; done: number; next: number; endAt: number } | null;
  flowers: Flowers | null;
  spores: Spores | null;
  drowsy: { until: number; nextYawn: number } | null;
  curse: { turns: number; endsAt: number | null } | null;
  surge: { from: Tile; to: Tile; start: number; landsAt: number; nulled: boolean } | null;
  frozen: boolean;
  infection: { at: number; burstAt: number; weak: boolean } | null;
  walk: WalkSet | null;
  deathTick: number;
  /** What she did, for the tests: tick and what. */
  log: { tick: number; what: string }[];
}

export type PhosaniInstance = EncounterInstance & { readonly state: PhosaniState; readonly opts: PhosaniOptions };

export function createFight(ctx: EncounterContext): PhosaniInstance {
  const opts = readOptions(ctx.options);
  const rng = (c: EncounterContext) => c.world.rng;
  const pick = <T>(c: EncounterContext, list: readonly T[]): T => list[rng(c).int(list.length - 1)]!;
  const between = (c: EncounterContext, [a, b]: readonly [number, number] | readonly number[]): number => a! + rng(c).int(b! - a!);

  let epoch = 0;
  let tasks: Task[] = [];
  let stillUntil = 0;
  let facingHeldUntil = 0;
  let pendingRestore = 0;
  const husks: Husk[] = [];
  const parasites: Parasite[] = [];
  const walkers = new Map<number, Walker>();
  let totemNpc: number[] = [];

  ctx.placePlayer(PLAYER_START);
  const startForm = ctx.world.rng.int(3);
  const s: PhosaniState = {
    now: ctx.now, stage: 'asleep', phase: 1, forms: [0, 1, 2].map((n) => (startForm + n) % 4), shield: SHIELD,
    nextAttack: ctx.now + WAKE.form + FIRST_ATTACK.woken, untilSpecial: 0, specialOrder: { list: FORM_SPECIALS[0]!, next: 0 }, force: null, away: false,
    bossIndex: -1, charges: [0, 0, 0, 0], charged: [false, false, false, false], clawSets: [], run: null, flowers: null, spores: null, drowsy: null,
    curse: null, surge: null, frozen: false, infection: null, walk: null, deathTick: -1, log: [],
  };
  const boss0 = ctx.spawnNpc(bossSpawn(NPC.asleep, BOSS_START, HITPOINTS, false));
  s.bossIndex = boss0.index;
  ctx.face(boss0, null);
  totemNpc = TOTEMS.map((_, i) => ctx.spawnNpc(totemSpawn(i, 0, TOTEM_CHARGE + 1)).index);
  startSpecials(ctx);

  const bossNow = (c: EncounterContext): NpcState => c.world.npc(s.bossIndex) ?? boss0;
  const log = (what: string): void => void s.log.push({ tick: s.now, what });
  const say = (c: EncounterContext, text: string): void => c.message(text, 'game');
  const later = (ticks: number, run: (c: EncounterContext) => void): void => void tasks.push({ tick: s.now + ticks, epoch, run });
  const form = (): { form: number; weak: number } => NPC.forms[s.forms[s.phase - 1]!]!;

  // ---- hits ----

  /** The style whose protection prayer stops `real` now: shuffled while cursed. */
  const protectsAs = (real: Style): Style => (s.curse ? (STYLES.find((k) => CURSE_STOPS[k] === real) ?? real) : real);
  const typeless = (c: EncounterContext, label: string, min: number, max: number, tick: number): void =>
    c.queueHit({
      source: NO_ACTOR, target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: tick, applyTick: tick,
      accuracy: 'always', blockedByPrayer: false, capped: false, label,
    });
  const rolled = (c: EncounterContext, src: NpcState, real: Style, max: number, tick: number, label: string): void =>
    c.queueHit({
      source: refOf(src), target: PLAYER, style: protectsAs(real), ...(s.curse ? { accuracyStyles: [real] } : {}), ...(real === 'melee' ? { meleeType: 'slash' as const } : {}),
      maxHit: max, prayerTick: tick, applyTick: tick, accuracy: 'roll', blockedByPrayer: true, capped: true, label,
    });

  // ---- her ----

  function respawn(c: EncounterContext, npcId: number, tile?: Tile, attackable = true): NpcState {
    const old = bossNow(c);
    const at = tile ?? old.tile;
    c.despawnNpc(old);
    const n = c.spawnNpc(bossSpawn(npcId, at, old.hp, attackable));
    s.bossIndex = n.index;
    c.setTarget(n, PLAYER);
    c.faceTile(n, c.world.player.tile, true);
    return n;
  }
  /** She stands, and does not turn to the player, for `ticks` from now. */
  function root(ticks: number): void {
    stillUntil = Math.max(stillUntil, s.now + ticks);
    facingHeldUntil = Math.max(facingHeldUntil, s.now + ticks - 1);
  }
  function leave(c: EncounterContext): void {
    const b = bossNow(c);
    s.away = true;
    facingHeldUntil = Math.max(facingHeldUntil, s.now);
    c.playSeq(refOf(b), SEQ.leave);
    c.fadeNpc(b, 0, 255, 40, 20);
  }
  /** Back at `at`: the centre, or a lane's start facing along it (`free`: the surge is nulled and she goes for the player). */
  function comeBack(c: EncounterContext, at: Tile = BOSS_START, facing: Tile | null = null, free = false): void {
    const b = bossNow(c);
    c.moveNpc(b, at, 'teleport');
    c.fadeNpc(b, 255, 0, 0, 1);
    c.playSeq(refOf(b), SEQ.back);
    if (facing) c.faceTile(b, { x: facing.x + 2, y: facing.y + 2, plane: PLANE }, true);
    s.away = facing !== null && !free;
    if (!facing) root(4);
    else facingHeldUntil = Math.max(facingHeldUntil, s.now);
  }

  /** Under her, or beside her on the side the player was on when she struck. */
  function inMeleeReach(b: Tile, target: Tile, p: Tile): boolean {
    const g = gapTo(p, b);
    if (g > 1) return false;
    if (g === 0) return true;
    const side = (q: Tile): [number, number] => [q.x < b.x ? -1 : q.x > b.x + BOSS_SIZE - 1 ? 1 : 0, q.y < b.y ? -1 : q.y > b.y + BOSS_SIZE - 1 ? 1 : 0];
    const [tx, ty] = side(target);
    const [sx, sy] = side(p);
    return (tx !== 0 && sx === tx) || (ty !== 0 && sy === ty);
  }

  function startSpecials(c: EncounterContext): void {
    const list = FORM_SPECIALS[s.forms[s.phase - 1]!]!;
    s.specialOrder = { list, next: rng(c).int(list.length - 1) };
    s.untilSpecial = between(c, SPECIAL_GAP);
  }
  const blocking = (): boolean => s.flowers !== null || s.surge !== null;
  function nextSpecial(c: EncounterContext): Special | null {
    if (s.force !== null) {
      const f = s.force;
      s.force = null;
      s.untilSpecial = between(c, SPECIAL_GAP) + 1;
      return f;
    }
    if (--s.untilSpecial > 0 || s.frozen || blocking()) return null;
    s.untilSpecial = between(c, SPECIAL_GAP) + 1;
    if (rng(c).next() < CLAW_SHARE) return 'claws';
    const { list, next } = s.specialOrder;
    s.specialOrder = { list, next: (next + 1) % list.length };
    return list[next]!;
  }

  function bossTurn(c: EncounterContext, b: NpcState): void {
    if (s.now < s.nextAttack || s.away) return;
    const p = c.world.player;
    if (p.dead) return;
    s.nextAttack = s.now + ATTACK_GAP;
    c.faceTile(b, p.tile);
    if (s.stage === 'desperate') {
      if (!s.run) startRun(c, Infinity);
      return;
    }
    const sp = nextSpecial(c);
    if (sp) {
      const hold = startSpecial(c, sp) ?? HOLD_AFTER[sp] ?? ATTACK_GAP;
      root(ROOT_AFTER[sp as keyof typeof ROOT_AFTER] ?? 0);
      s.nextAttack = s.now + hold;
      curseTurn();
      log(`special ${sp}`);
      return;
    }
    standardAttack(c, b);
    curseTurn();
  }
  const HOLD_AFTER: Partial<Record<Special, number>> = { claws: 9, husks: 6, curse: 6, parasite: 6 };

  function standardAttack(c: EncounterContext, b: NpcState): void {
    const p = c.world.player;
    const last = s.phase === PHASES;
    const reach = inMeleeReach(b.tile, p.tile, p.tile);
    const style: Style = reach && rng(c).next() < (last ? MELEE_CHANCE.last : MELEE_CHANCE.early) ? 'melee' : rng(c).next() < 0.5 ? 'magic' : 'ranged';
    // Phase 3: the protection that would stop this attack goes off on her animation, any other stays.
    const stops: Prayer | null = protectionFor(protectsAs(style));
    if (s.phase >= PRAYER_DISABLE_PHASE && stops && p.prayers.has(stops)) c.disablePrayer(stops, s.now, MESSAGES.prayerOff);
    root(ROOT_AFTER[style]);
    c.faceTile(b, p.tile);
    c.playSeq(refOf(b), SEQ[style]);
    log(`attack ${style}`);
    if (style === 'melee') {
      const target = { ...p.tile };
      const tick = s.now + HIT_TICKS.melee;
      c.queueHitIf({
        source: refOf(b), target: PLAYER, style: protectsAs('melee'), ...(s.curse ? { accuracyStyles: ['melee' as const] } : {}), meleeType: 'slash',
        maxHit: MAX_HIT.melee, prayerTick: tick, applyTick: tick, accuracy: 'always', blockedByPrayer: true, capped: true, label: "Phosani's Nightmare melee",
      }, () => {
        const now = c.world.npc(s.bossIndex);
        return !now || now.dead || !inMeleeReach(now.tile, target, c.world.player.tile);
      });
      return;
    }
    const mid = { x: b.tile.x + 2, y: b.tile.y + 2 };
    const end = SHOT.leaves + SHOT.land[style] + cheb(mid, p.tile);
    c.projectile({
      spotAnimId: style === 'magic' ? SPOT.magic : SPOT.ranged, source: refOf(b), sourceTile: b.tile, target: PLAYER, startCycle: SHOT.leaves, endCycle: end,
      startHeight: SHOT.startHeight, endHeight: SHOT.endHeight, slope: SHOT.slope, progress: SHOT.progress,
    });
    if (style === 'magic') c.spotAnim(PLAYER, SPOT.magicImpact, 124, end);
    c.sound(style === 'magic' ? SOUND.magicImpact : SOUND.rangeImpact, end);
    rolled(c, b, style, MAX_HIT[style], s.now + HIT_TICKS[style], `Phosani's Nightmare ${style}`);
  }

  function startSpecial(c: EncounterContext, sp: Special): number | null {
    const b = bossNow(c);
    switch (sp) {
      case 'claws':
        c.playSeq(refOf(b), SEQ.claws);
        makeClaws(c);
        return null;
      case 'husks':
        return startHusks(c);
      case 'parasite':
        return startParasite(c);
      case 'flowers':
        return startFlowers(c);
      case 'spores':
        c.playSeq(refOf(b), SEQ.spores);
        return startSpores(c);
      case 'curse':
        return startCurse(c);
      case 'surge':
        return startSurge(c);
    }
  }

  // ---- grasping claws ----

  const floor: Tile[] = [];
  for (let x = FLOOR.minX; x <= FLOOR.maxX; x++) for (let y = FLOOR.minY; y <= FLOOR.maxY; y++) if (isFloor(x, y)) floor.push(t(x, y));
  const isCorner = (p: Tile, o: Tile): boolean => (p.x === o.x || p.x === o.x + BOSS_SIZE - 1) && (p.y === o.y || p.y === o.y + BOSS_SIZE - 1);

  /** One set: portals within two tiles of the player 40%, any other tile 9%, the player's own always; none under her but her corners. */
  function makeClaws(c: EncounterContext): void {
    const p = c.world.player.tile;
    const b = bossNow(c).tile;
    const tiles = floor.filter((q) => {
      if (s.frozen && q.x === p.x && q.y === p.y) return false;
      if (gapTo(q, b) === 0 && !isCorner(q, b)) return false;
      if (q.x === p.x && q.y === p.y) return true;
      return rng(c).next() < (cheb(q, p) <= CLAW_NEAR.range ? CLAW_NEAR.chance : CLAW_NEAR.far);
    });
    s.clawSets.push({ at: s.now + CLAW_HIT_TICKS, tiles: new Set(tiles.map((q) => key(q.x, q.y))) });
    for (const q of tiles) c.mapAnim(q, SPOT.claw, 0, 0);
  }
  function startRun(c: EncounterContext, count: number): void {
    if (s.run) return;
    s.run = { left: count, done: 0, next: s.now, endAt: Infinity };
    stepRun(c);
  }
  function stepRun(c: EncounterContext): void {
    const r = s.run;
    if (!r || s.now < r.next) return;
    const b = bossNow(c);
    const first = r.done === 0;
    // Start animation with the first set, the run animation with each later one (the game holds it between).
    c.playSeq(refOf(b), first ? SEQ.clawStart : SEQ.clawRun, first ? RUN.startDelayCycles : 0);
    makeClaws(c);
    r.done++;
    r.left--;
    r.next = s.now + RUN.every;
    if (r.left > 0) return;
    r.endAt = s.now + RUN.every;
    later(RUN.every, (cc) => {
      if (s.run !== r) return;
      s.run = null;
      cc.playSeq(refOf(bossNow(cc)), SEQ.clawEnd);
      root(RUN.endRoot);
    });
  }
  function clawHits(c: EncounterContext): void {
    const due = s.clawSets.filter((x) => x.at <= s.now);
    if (due.length === 0) return;
    s.clawSets = s.clawSets.filter((x) => x.at > s.now);
    const p = c.world.player.tile;
    const b = bossNow(c).tile;
    const under = gapTo(p, b) === 0 && !s.frozen && !isCorner(p, b);
    for (const set of due) {
      c.sound(SOUND.claws);
      if (set.tiles.has(key(p.x, p.y)) || under) typeless(c, 'Grasping Claws', CLAW_DAMAGE[0], CLAW_DAMAGE[1], s.now);
    }
  }

  // ---- corpse flowers ----

  const ARMS: Record<Arm, [number, number]> = { north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0] };
  function quadrantOf(p: Tile): keyof typeof QUADRANTS | null {
    if (p.x === CROSS.x || p.y === CROSS.y) return null;
    return ((p.y > CROSS.y ? 'n' : 's') + (p.x > CROSS.x ? 'e' : 'w')) as keyof typeof QUADRANTS;
  }
  /** The berry lines beside the quadrant a player stands in, while the flowers are open. */
  function berryArms(p: Tile): readonly Arm[] {
    if (s.flowers?.stage !== 'active') return [];
    const q = quadrantOf(p);
    return q ? QUADRANTS[q].filter((a) => !s.flowers!.safeArms.has(a)) : [];
  }
  function startFlowers(c: EncounterContext): number {
    const safe = pick(c, Object.keys(QUADRANTS) as (keyof typeof QUADRANTS)[]);
    const fl: Flowers = { safe, safeArms: new Set<Arm>(QUADRANTS[safe]), stage: 'leaving', tiles: [] };
    s.flowers = fl;
    const live = (): boolean => s.flowers === fl;
    leave(c);
    const at = FLOWERS.back + FLOWERS.segment;
    later(FLOWERS.back, (cc) => live() && comeBack(cc));
    later(at, (cc) => {
      if (!live()) return;
      fl.stage = 'segment';
      cc.playSeq(refOf(bossNow(cc)), SEQ.flowers);
      root(FLOWERS.clawsAfter);
    });
    later(at + FLOWERS.planted, (cc) => {
      if (!live()) return;
      fl.stage = 'planted';
      plantFlowers(cc, fl);
    });
    later(at + FLOWERS.message, (cc) => live() && say(cc, MESSAGES.flowers));
    later(at + FLOWERS.ready, (cc) => live() && setFlowers(cc, fl, 'ready'));
    later(at + FLOWERS.opening, (cc) => {
      if (!live()) return;
      fl.stage = 'opening';
      cc.sound(SOUND.flowersOpen);
    });
    later(at + FLOWERS.active, (cc) => live() && setFlowers(cc, fl, 'active'));
    later(at + FLOWERS.clawsAfter, (cc) => live() && startRun(cc, RUN.flowers));
    later(at + FLOWERS.end, (cc) => live() && setFlowers(cc, fl, 'withering'));
    later(at + FLOWERS.end + 1, (cc) => {
      if (!live()) return;
      clearFlowers(cc);
    });
    return at + FLOWERS.clawsAfter + RUN.every * RUN.flowers + FLOWERS.nextTurn;
  }
  function plantFlowers(c: EncounterContext, fl: Flowers): void {
    fl.tiles = [{ tile: t(CROSS.x, CROSS.y), arm: null }];
    for (const arm of Object.keys(ARMS) as Arm[]) {
      const [dx, dy] = ARMS[arm];
      for (let x = CROSS.x + dx, y = CROSS.y + dy; x >= FLOOR.minX && x <= FLOOR.maxX && y >= FLOOR.minY && y <= FLOOR.maxY; x += dx, y += dy) {
        if (isFloor(x, y)) fl.tiles.push({ tile: t(x, y), arm });
      }
    }
    for (const f of fl.tiles) {
      const safe = f.arm === null || fl.safeArms.has(f.arm);
      c.addLoc({ id: (safe ? FLOWER_LOC.safe : FLOWER_LOC.berry)[0], tile: f.tile, shape: LOC_SHAPE, rotation: 0 });
      c.locAnim(f.tile, (safe ? FLOWER_SEQ.safe : FLOWER_SEQ.berry).spawn);
    }
  }
  function setFlowers(c: EncounterContext, fl: Flowers, stage: 'ready' | 'active' | 'withering'): void {
    fl.stage = stage;
    for (const f of fl.tiles) {
      const safe = f.arm === null || fl.safeArms.has(f.arm);
      const ids = safe ? FLOWER_LOC.safe : FLOWER_LOC.berry;
      const seq = safe ? FLOWER_SEQ.safe : FLOWER_SEQ.berry;
      if (stage === 'ready') c.addLoc({ id: ids[1], tile: f.tile, shape: LOC_SHAPE, rotation: 0 });
      else if (stage === 'active') {
        c.addLoc({ id: ids[2], tile: f.tile, shape: LOC_SHAPE, rotation: 0 });
        c.locAnim(f.tile, seq.active);
      } else c.locAnim(f.tile, seq.despawn);
    }
  }
  function clearFlowers(c: EncounterContext): void {
    for (const f of s.flowers?.tiles ?? []) c.removeLoc(f.tile, LOC_SHAPE);
    s.flowers = null;
  }
  /** The flies: one from each berry line beside the player, every tick; the boss's shield heals twice what they hurt. */
  function flies(c: EncounterContext): void {
    const p = c.world.player.tile;
    for (const arm of berryArms(p)) {
      const shift = rng(c).int(4) - 2;
      const from: Tile = arm === 'north' || arm === 'south'
        ? t(CROSS.x, arm === 'north' ? Math.max(CROSS.y + 1, Math.min(FLOOR.maxY, p.y + shift)) : Math.min(CROSS.y - 1, Math.max(FLOOR.minY, p.y + shift)))
        : t(arm === 'east' ? Math.max(CROSS.x + 1, Math.min(FLOOR.maxX, p.x + shift)) : Math.min(CROSS.x - 1, Math.max(FLOOR.minX, p.x + shift)), CROSS.y);
      const damage = 1 + rng(c).int(FLOWERS.flyMax - 1);
      c.projectile({
        spotAnimId: SPOT.flies, source: NO_ACTOR, sourceTile: from, target: PLAYER, startCycle: 0, endCycle: 30, startHeight: 0, endHeight: 0, slope: 0, progress: 12,
      });
      typeless(c, 'Corpse flowers', damage, damage, s.now + 1);
      healShield(damage * 2);
    }
  }
  const healShield = (amount: number): void => {
    if (s.stage === 'shield' && amount > 0) s.shield = Math.min(SHIELD, s.shield + amount);
  };

  // ---- spores and drowsiness ----

  function startSpores(c: EncounterContext): number {
    const layout = pick(c, SPORE_LAYOUTS);
    const sp: Spores = { tiles: [], armed: false, start: s.now };
    s.spores = sp;
    const live = (): boolean => s.spores === sp;
    later(SPORES.planted, (cc) => {
      if (!live()) return;
      sp.tiles = layout.map(([x, y]) => t(x, y));
      for (const q of sp.tiles) {
        cc.addLoc({ id: SPORE_LOC.growing, tile: q, shape: LOC_SHAPE, rotation: 0 });
        cc.locAnim(q, SPORE_SEQ.grow);
      }
    });
    later(SPORES.message, (cc) => live() && say(cc, MESSAGES.spores));
    later(SPORES.armed, (cc) => {
      if (!live()) return;
      sp.armed = true;
      for (const q of sp.tiles) cc.addLoc({ id: SPORE_LOC.armed, tile: q, shape: LOC_SHAPE, rotation: 0 });
    });
    later(SPORES.clawsAfter, (cc) => live() && s.stage !== 'blast' && startRun(cc, RUN.spores));
    later(SPORES.end, (cc) => {
      if (!live()) return;
      if (sporesNear(cc.world.player.tile).length > 0) makeDrowsy(cc);
      burstAll(cc);
    });
    return SPORES.clawsAfter + RUN.every * RUN.spores + 6;
  }
  const sporesNear = (p: Tile): Tile[] => (s.spores?.tiles ?? []).filter((q) => cheb(q, p) <= 1);
  function sporeCheck(c: EncounterContext): void {
    const sp = s.spores;
    if (!sp?.armed || s.now <= sp.start + SPORES.armed) return;
    const near = sporesNear(c.world.player.tile);
    if (near.length === 0) return;
    makeDrowsy(c);
    for (const q of near) burst(c, q);
  }
  function burst(c: EncounterContext, q: Tile): void {
    const sp = s.spores;
    if (!sp) return;
    sp.tiles = sp.tiles.filter((x) => x.x !== q.x || x.y !== q.y);
    c.locAnim(q, SPORE_SEQ.burst);
    c.soundAt(q, SOUND.sporeBurst, 5, 12);
    later(2, (cc) => cc.removeLoc(q, LOC_SHAPE));
  }
  function burstAll(c: EncounterContext): void {
    for (const q of [...(s.spores?.tiles ?? [])]) burst(c, q);
    s.spores = null;
  }
  function makeDrowsy(c: EncounterContext): void {
    const again = s.drowsy !== null;
    s.drowsy = { until: s.now + DROWSY.ticks, nextYawn: s.now + DROWSY.firstYawn };
    say(c, again ? MESSAGES.reinfected : MESSAGES.infected);
  }
  /** Every tick while drowsy: the yawns drain prayer. Running and attack speed: docs/bosses/phosani.md 13. */
  function drowse(c: EncounterContext): void {
    const d = s.drowsy;
    if (!d) return;
    if (s.now >= d.until) {
      s.drowsy = null;
      say(c, MESSAGES.worn);
      return;
    }
    if (s.now < d.nextYawn) return;
    d.nextYawn = s.now + DROWSY.every;
    c.drainPrayer(yawnDrain(c.world.player.prayerPoints));
  }

  // ---- curse ----

  function startCurse(c: EncounterContext): number | null {
    c.playSeq(refOf(bossNow(c)), SEQ.curse);
    later(CURSE.messageTicks, (cc) => {
      say(cc, MESSAGES.cursed);
      cc.sound(SOUND.cursed);
      s.curse = { turns: CURSE.turns, endsAt: null };
    });
    return null;
  }
  /** One of her turns: the fifth from the curse ends it 5 ticks later. */
  function curseTurn(): void {
    const k = s.curse;
    if (!k || k.endsAt !== null || --k.turns > 0) return;
    k.endsAt = s.now + CURSE.endTicks;
  }
  function liftCurse(c: EncounterContext): void {
    if (!s.curse) return;
    s.curse = null;
    say(c, MESSAGES.uncursed);
    c.sound(SOUND.curseEnds);
  }

  // ---- surge ----

  function startSurge(c: EncounterContext): number {
    const lane = pick(c, SURGE_LANES);
    const [a, z] = rng(c).next() < 0.5 ? [lane[0], lane[1]] : [lane[1], lane[0]];
    const sg = { from: t(a[0], a[1]), to: t(z[0], z[1]), start: s.now, landsAt: s.now + SURGE.jump, nulled: false };
    s.surge = sg;
    const live = (): boolean => s.surge === sg;
    leave(c);
    later(SURGE.jump, (cc) => {
      if (!live()) return;
      comeBack(cc, sg.from, sg.to, sg.nulled);
      if (sg.nulled) s.surge = null;
    });
    later(SURGE.cross, (cc) => {
      if (!live()) return;
      s.surge = null;
      const b = bossNow(cc);
      cc.moveNpc(b, sg.to, 'run');
      s.away = false;
      root(4);
      cc.playSeq(refOf(b), SEQ.surge);
      cc.sound(SOUND.surge);
      const p = cc.world.player.tile;
      const minX = Math.min(sg.from.x, sg.to.x);
      const maxX = Math.max(sg.from.x, sg.to.x) + BOSS_SIZE - 1;
      const minY = Math.min(sg.from.y, sg.to.y);
      const maxY = Math.max(sg.from.y, sg.to.y) + BOSS_SIZE - 1;
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) return;
      say(cc, MESSAGES.surge);
      typeless(cc, 'Surge', Math.ceil(SURGE.maxHit / 2), SURGE.maxHit, s.now);
    });
    return SURGE.cross + SURGE.next;
  }
  /** Her shield failed before she landed at the lane's start: the surge is nulled and her next attack comes 9 ticks after her leave. */
  function surgeNulled(c: EncounterContext): void {
    const sg = s.surge;
    if (!sg || s.now > sg.landsAt) return;
    sg.nulled = true;
    if (s.now === sg.landsAt) {
      s.surge = null;
      s.away = false;
    }
    s.nextAttack = sg.start + SURGE.nulledNext;
    void c;
  }

  // ---- husks ----

  function startHusks(c: EncounterContext): number | null {
    const b = bossNow(c);
    c.playSeq(refOf(b), SEQ.husks);
    later(HUSK.projectile, (cc) => {
      const bb = bossNow(cc);
      cc.projectile({
        spotAnimId: HUSK_FLIGHT.spot, source: refOf(bb), sourceTile: bb.tile, target: PLAYER, startCycle: HUSK_FLIGHT.start, endCycle: HUSK_FLIGHT.end,
        startHeight: HUSK_FLIGHT.startHeight, endHeight: HUSK_FLIGHT.endHeight, slope: HUSK_FLIGHT.slope, progress: HUSK_FLIGHT.progress,
      });
    });
    later(HUSK.rise, (cc) => raiseHusks(cc));
    return null;
  }
  function raiseHusks(c: EncounterContext): void {
    const p = c.world.player;
    if (p.dead || s.frozen) return;
    const b = bossNow(c).tile;
    const free = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      .map(([dx, dy]) => t(p.tile.x + dx, p.tile.y + dy))
      .filter((q) => isFloor(q.x, q.y) && gapTo(q, b) > 0 && !c.world.npcs.some((n) => !n.dead && n.spawn.size === 1 && n.tile.x === q.x && n.tile.y === q.y));
    for (let n = free.length - 1; n > 0; n--) {
      const m = rng(c).int(n);
      [free[n], free[m]] = [free[m]!, free[n]!];
    }
    if (free.length === 0) return;
    say(c, MESSAGES.trance);
    s.frozen = true;
    husks.length = 0;
    (['magic', 'ranged'] as const).forEach((style, n) => {
      const npc = c.spawnNpc(huskSpawn(style, free[n] ?? free[0]!));
      c.setTarget(npc, PLAYER);
      c.faceTile(npc, p.tile, true);
      c.playSeq(refOf(npc), SEQ.husk.rise);
      husks.push({ index: npc.index, style, next: s.now + HUSK.first[style] });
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
      c.playSeq(refOf(n), h.style === 'magic' ? SEQ.husk.magic : SEQ.husk.ranged);
      c.projectile({
        spotAnimId: shot.spot, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: shot.start, endCycle: shot.end,
        startHeight: shot.startHeight, endHeight: shot.endHeight, slope: shot.slope, progress: shot.progress,
      });
      if (h.style === 'magic') c.spotAnim(PLAYER, HUSK_SHOT.magic.impact, 104, shot.end);
      rolled(c, n, h.style, HUSK.maxHit, s.now + HUSK.flight, `Husk ${h.style}`);
    }
  }
  function huskDied(c: EncounterContext, index: number): void {
    if (!husks.some((h) => h.index === index)) return;
    if (husks.some((h) => h.index !== index && c.world.npc(h.index) && !c.world.npc(h.index)!.dead)) return;
    freePlayer(c, true);
  }
  function freePlayer(c: EncounterContext, announce: boolean): void {
    if (!s.frozen) return;
    s.frozen = false;
    c.holdPlayer(-1, false);
    if (announce) say(c, MESSAGES.free);
  }

  // ---- parasite ----

  function startParasite(c: EncounterContext): number | null {
    c.playSeq(refOf(bossNow(c)), SEQ.parasite);
    later(PARASITE.flight, (cc) => {
      const bb = bossNow(cc);
      const f = PARASITE_SHOT.flight;
      cc.projectile({ spotAnimId: f.spot, source: refOf(bb), sourceTile: bb.tile, target: PLAYER, startCycle: f.start, endCycle: f.end, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress });
    });
    later(PARASITE.infect, (cc) => {
      if (s.infection || cc.world.player.dead) return;
      s.infection = { at: s.now, burstAt: s.now + PARASITE.burst.full, weak: false };
      say(cc, MESSAGES.parasiteInfected);
    });
    return null;
  }
  function weaken(c: EncounterContext): void {
    const inf = s.infection;
    if (!inf || inf.weak) return;
    inf.weak = true;
    inf.burstAt = inf.at + PARASITE.burst.weak;
    say(c, MESSAGES.parasiteWeakened);
  }
  function burstCheck(c: EncounterContext): void {
    const inf = s.infection;
    if (!inf || s.now < inf.burstAt) return;
    s.infection = null;
    const p = c.world.player;
    if (p.dead) return;
    const [lo, hi] = PARASITE.damage[inf.weak ? 'weak' : 'full'];
    const damage = lo + rng(c).int(hi - lo);
    say(c, inf.weak ? MESSAGES.burstWeak : MESSAGES.burstFull);
    typeless(c, 'Parasite', damage, damage, s.now);
    const hp = PARASITE.hp + (inf.weak ? 0 : damage);
    const n = c.spawnNpc(parasiteSpawn(inf.weak, hp, p.tile));
    c.setTarget(n, PLAYER);
    c.playSeq(refOf(n), SEQ.parasiteNpc.rise);
    c.spotAnim(PLAYER, inf.weak ? SPOT.vomitWeak : SPOT.vomit, 0);
    c.sound(SOUND.parasiteBurst, 4);
    parasites.push({ index: n.index, weak: inf.weak, next: s.now + PARASITE.first, ranged: true });
  }
  function parasiteTurns(c: EncounterContext): void {
    const p = c.world.player;
    for (const para of parasites) {
      const n = c.world.npc(para.index);
      if (!n || n.dead || s.now < para.next) continue;
      para.next = s.now + PARASITE.every;
      const amount = between(c, PARASITE.heal);
      const b = bossNow(c);
      const shot = (spec: { spot: number; start: number; end: number; slope: number; progress: number; startHeight: number; endHeight: number }, target: ActorRef): void =>
        c.projectile({ spotAnimId: spec.spot, source: refOf(n), sourceTile: n.tile, target, startCycle: spec.start, endCycle: spec.end, startHeight: spec.startHeight, endHeight: spec.endHeight, slope: spec.slope, progress: spec.progress });
      if (s.stage === 'shield' && s.shield < SHIELD) {
        c.playSeq(refOf(n), SEQ.parasiteNpc.cast);
        shot(PARASITE_SHOT.heal, refOf(b));
        later(2, () => healShield(amount));
        continue;
      }
      const totem = s.stage === 'totems' ? leastCharged() : -1;
      if (totem >= 0) {
        const tn = c.world.npc(totemNpc[totem]!);
        if (tn) {
          c.playSeq(refOf(n), SEQ.parasiteNpc.cast);
          shot(PARASITE_SHOT.drain, refOf(tn));
          later(2, (cc) => drainTotem(cc, totem, amount));
          continue;
        }
      }
      if (p.dead) continue;
      const style: Style = para.ranged ? 'ranged' : 'magic';
      para.ranged = !para.ranged;
      c.faceTile(n, p.tile, true);
      c.playSeq(refOf(n), style === 'magic' ? SEQ.parasiteNpc.cast : SEQ.parasiteNpc.ranged);
      shot(style === 'magic' ? PARASITE_SHOT.magic : PARASITE_SHOT.ranged, PLAYER);
      if (style === 'magic') c.spotAnim(PLAYER, PARASITE_SHOT.magic.impact, 104, PARASITE_SHOT.magic.end);
      rolled(c, n, style, PARASITE.maxHit[para.weak ? 'weak' : 'full'], s.now + 2, 'Parasite');
    }
  }

  // ---- totems ----

  function wakeTotems(c: EncounterContext): void {
    s.charges = [0, 0, 0, 0];
    s.charged = [false, false, false, false];
    TOTEMS.forEach((_, i) => swapTotem(c, i, 1, TOTEM_CHARGE + 1));
  }
  function sleepTotems(c: EncounterContext): void {
    s.charges = [0, 0, 0, 0];
    s.charged = [false, false, false, false];
    TOTEMS.forEach((_, i) => swapTotem(c, i, 0, TOTEM_CHARGE + 1));
  }
  function swapTotem(c: EncounterContext, i: number, stage: 0 | 1 | 2, hp: number): void {
    const old = c.world.npc(totemNpc[i]!);
    if (old) c.despawnNpc(old);
    totemNpc[i] = c.spawnNpc(totemSpawn(i, stage, hp)).index;
  }
  const leastCharged = (): number => {
    let best = -1;
    s.charges.forEach((v, i) => {
      if (!s.charged[i] && v > 0 && (best < 0 || v < s.charges[best]!)) best = i;
    });
    return best;
  };
  function drainTotem(c: EncounterContext, i: number, amount: number): void {
    if (s.stage !== 'totems' || s.charged[i]) return;
    s.charges[i] = Math.max(0, s.charges[i]! - amount);
    const n = c.world.npc(totemNpc[i]!);
    if (n) c.setNpcHp(n, TOTEM_CHARGE + 1 - s.charges[i]!);
  }
  function totemFull(c: EncounterContext, i: number): void {
    s.charged[i] = true;
    swapTotem(c, i, 2, 1);
    if (s.charged.every(Boolean)) {
      say(c, MESSAGES.allTotems);
      totemsCharged(c);
    } else say(c, MESSAGES.totemFull(TOTEMS[i]!.name));
  }

  function shieldBroken(c: EncounterContext): void {
    if (s.stage !== 'shield') return;
    s.stage = 'totems';
    respawn(c, form().weak);
    wakeTotems(c);
    say(c, MESSAGES.shieldFails);
    c.sound(SOUND.shieldFails);
    surgeNulled(c);
    log('shield broken');
  }
  /** All four charged: they blast her for a third; she leaves and comes back in her blast form, then the sleepwalkers. */
  function totemsCharged(c: EncounterContext): void {
    if (s.stage !== 'totems') return;
    s.stage = 'blast';
    epoch++;
    const last = s.phase >= PHASES;
    interrupt(c, { keepSpores: true, keepCurse: true });
    freePlayer(c, false);
    for (const h of husks) {
      const n = c.world.npc(h.index);
      if (n) c.despawnNpc(n);
    }
    husks.length = 0;
    s.away = false;
    const b = bossNow(c);
    const target = refOf(b);
    c.projectile({ spotAnimId: SPOT.totemBolt, source: NO_ACTOR, sourceTile: TOTEMS[0]!.tile, target, startCycle: BLAST_TOTEM_FLIGHT.start, endCycle: BLAST_TOTEM_FLIGHT.end, startHeight: BLAST_TOTEM_FLIGHT.startHeight, endHeight: BLAST_TOTEM_FLIGHT.endHeight, slope: BLAST_TOTEM_FLIGHT.slope, progress: BLAST_TOTEM_FLIGHT.progress });
    for (const tot of TOTEMS.slice(1)) {
      c.projectile({ spotAnimId: SPOT.totemBolt, source: NO_ACTOR, sourceTile: tot.tile, target, startCycle: BLAST_TOTEM_FLIGHT.start, endCycle: BLAST_TOTEM_FLIGHT.end, startHeight: BLAST_TOTEM_FLIGHT.startHeight, endHeight: BLAST_TOTEM_FLIGHT.endHeight, slope: BLAST_TOTEM_FLIGHT.slope, progress: BLAST_TOTEM_FLIGHT.progress });
    }
    c.spotAnim(target, SPOT.totemImpact, 42, 90);
    c.sound(SOUND.totems);
    later(BLAST.hits, (cc) => {
      const her = bossNow(cc);
      const amount = last ? her.hp - 1 : Math.min(her.hp - 1, BLAST_SHARE);
      if (amount > 0) cc.damageNpc(her, amount, NO_ACTOR);
      sleepTotems(cc);
      liftCurse(cc);
      if (last) say(cc, MESSAGES.survives);
    });
    later(BLAST.leaves, (cc) => {
      const bb = bossNow(cc);
      cc.playSeq(refOf(bb), SEQ.leave);
      cc.fadeNpc(bb, 0, 255, 40, 20);
    });
    later(BLAST.form, (cc) => blastForm(cc, last));
  }
  function blastForm(c: EncounterContext, last: boolean): void {
    const b = respawn(c, NPC.blast, BOSS_START, false);
    c.fadeNpc(b, 255, 0, 0, 1);
    burstAll(c);
    s.drowsy = null;
    c.playSeq(refOf(b), SEQ.blastForm);
    summon(c, WALKER_COUNTS[s.phase - 1]!, (cc) => (last ? desperation(cc) : nextPhase(cc)));
  }
  function nextPhase(c: EncounterContext): void {
    say(c, MESSAGES.restores);
    startPhase(c, s.phase + 1, FIRST_ATTACK.afterBlast);
  }
  function startPhase(c: EncounterContext, phase: number, firstAttack: number = FIRST_ATTACK.woken): void {
    epoch++;
    s.phase = phase;
    s.stage = 'shield';
    s.shield = SHIELD;
    s.away = false;
    stillUntil = 0;
    respawn(c, form().form, BOSS_START);
    startSpecials(c);
    s.nextAttack = s.now + firstAttack;
  }
  function desperation(c: EncounterContext): void {
    epoch++;
    s.stage = 'desperate';
    const b = bossNow(c);
    if (b.hp < DESPERATION_HP) c.heal(b, DESPERATION_HP - b.hp, true);
    respawn(c, NPC.desperation, BOSS_START);
    say(c, MESSAGES.lashes);
    interrupt(c);
    s.walk = null;
    const next = (cc: EncounterContext): void => {
      if (s.stage !== 'desperate') return;
      rise(cc, pickTile(cc), true);
      later(DESPERATION.every, next);
    };
    later(DESPERATION.first, next);
    s.nextAttack = s.now + 1;
  }
  const pickTile = (c: EncounterContext): Tile => {
    const [x, y] = pick(c, WALKER_TILES);
    return t(x, y);
  };

  // ---- sleepwalkers ----

  function summon(c: EncounterContext, count: number, done: (c: EncounterContext) => void): void {
    const ws: WalkSet = { spawned: 0, absorbed: 0, risen: false, readyAt: 0, blasted: false, done };
    s.walk = ws;
    later(WALKER.rise, (cc) => {
      if (s.walk !== ws) return;
      say(cc, MESSAGES.charging);
      cc.sound(SOUND.sleepwalkers);
      const ring = pick(cc, WALKER_RINGS);
      const turn = rng(cc).int(ring.length - 1);
      const steps = count === 2 ? [0, 2] : ring.map((_, n) => n).slice(0, count);
      for (const step of steps) {
        const [x, y] = ring[(turn + step) % ring.length]!;
        rise(cc, t(x, y), false);
        ws.spawned++;
      }
      ws.risen = true;
      ws.readyAt = s.now + 1;
      later(WALKER.latestBlast, (late) => {
        if (s.walk !== ws || ws.blasted) return;
        for (const [, w] of walkers) if (!w.desperate && !w.absorbed) absorb(late, w);
      });
    });
  }
  function rise(c: EncounterContext, tile: Tile, desperate: boolean): void {
    const n = c.spawnNpc(walkerSpawn(tile));
    c.playSeq(refOf(n), SEQ.walker.rise);
    const late = desperate || s.phase >= WALKER_COUNTS.length;
    walkers.set(n.index, { index: n.index, walkAt: s.now + (late ? WALKER.walkAfter.last : WALKER.walkAfter.early), absorbed: false, desperate });
  }
  function walkerTurns(c: EncounterContext): void {
    const b = bossNow(c).tile;
    for (const [index, w] of [...walkers]) {
      const n = c.world.npc(index);
      if (!n || n.dead) {
        gone(index, WALKER.blastAfterDeath);
        continue;
      }
      if (w.absorbed || s.now < w.walkAt) continue;
      if (gapTo(n.tile, b) <= 1) absorb(c, w);
      else c.stepToward(n, t(b.x + 2, b.y + 2));
    }
    blastWhenClear(c);
  }
  function absorb(c: EncounterContext, w: Walker): void {
    w.absorbed = true;
    gone(w.index, WALKER.blastAfterAbsorb);
    const n = c.world.npc(w.index);
    if (n) c.playSeq(refOf(n), SEQ.walker.absorb);
    if (w.desperate) later(DESPERATION.hitTicks, (cc) => typeless(cc, 'Sleepwalker', DESPERATION.damage, DESPERATION.damage, s.now));
    else if (s.walk) s.walk.absorbed++;
    later(WALKER.absorbGone, (cc) => {
      const nn = cc.world.npc(w.index);
      if (nn) cc.despawnNpc(nn);
    });
  }
  function gone(index: number, ticks: number): void {
    if (!walkers.delete(index)) return;
    if (s.walk && s.stage !== 'desperate') s.walk.readyAt = Math.max(s.walk.readyAt, s.now + ticks);
  }
  function blastWhenClear(c: EncounterContext): void {
    const ws = s.walk;
    if (!ws || !ws.risen || ws.blasted || walkers.size > 0 || s.now < ws.readyAt) return;
    ws.blasted = true;
    const { absorbed, spawned } = ws;
    c.playSeq(refOf(bossNow(c)), SEQ.blast);
    log(`blast ${absorbed}/${spawned}`);
    later(WALKER.blastImpact, (cc) => {
      cc.spotAnim(PLAYER, SPOT.blastImpact, 0);
      cc.sound(SOUND.blastImpact, 60);
    });
    later(WALKER.blastImpact + WALKER.blastHit, (cc) => {
      const d = blastDamage(absorbed, spawned);
      typeless(cc, "The Nightmare's blast", d, d, s.now);
    });
    later(WALKER.nextForm, (cc) => {
      if (s.walk !== ws) return;
      s.walk = null;
      ws.done(cc);
    });
  }

  // ---- ends ----

  /** Her blast, her death or a practice jump: what is going on ends. The spores stay to the blast form, the curse to the blast. */
  function interrupt(c: EncounterContext, keep: { keepSpores?: boolean; keepCurse?: boolean } = {}): void {
    s.clawSets = [];
    s.run = null;
    if (s.flowers) clearFlowers(c);
    s.surge = null;
    if (!keep.keepSpores) {
      burstAll(c);
      s.drowsy = null;
    }
    if (!keep.keepCurse) s.curse = null;
  }
  function clearMinions(c: EncounterContext): void {
    for (const n of c.world.npcs) {
      if (n.dead) continue;
      const id = n.spawn.npcId;
      if (id === NPC.husk.magic || id === NPC.husk.ranged || id === NPC.parasite || id === NPC.parasiteWeak || id === NPC.sleepwalker) c.despawnNpc(n);
    }
    husks.length = 0;
    parasites.length = 0;
    walkers.clear();
    s.walk = null;
    s.infection = null;
    freePlayer(c, false);
  }

  // ---- the tick ----

  const bossIds = new Set<number>([NPC.asleep, NPC.blast, NPC.desperation, ...NPC.forms.flatMap((f) => [f.form, f.weak])]);
  const totemIds = new Map<number, number>();
  TOTEMS.forEach((tot, i) => NPC.totems[tot.corner].forEach((id) => totemIds.set(id, i)));

  function runTasks(c: EncounterContext): void {
    for (let i = tasks.findIndex((x) => x.tick <= s.now); i >= 0; i = tasks.findIndex((x) => x.tick <= s.now)) {
      const [task] = tasks.splice(i, 1);
      if (task!.epoch === epoch || task!.epoch < 0) task!.run(c);
    }
  }

  function wake(c: EncounterContext): void {
    if (s.stage !== 'asleep') return;
    s.stage = 'shield';
    respawn(c, form().form, BOSS_START);
    s.nextAttack = s.now + FIRST_ATTACK.woken;
    log('woke');
  }

  const WAKE_AT = opts.wake ? WAKE : { tenSeconds: 0, fiveSeconds: 0, awoken: 0, form: 1 };
  if (opts.wake) {
    later(WAKE_AT.tenSeconds, (c) => say(c, MESSAGES.tenSeconds));
    later(WAKE_AT.fiveSeconds, (c) => say(c, MESSAGES.fiveSeconds));
    later(WAKE_AT.awoken, (c) => {
      say(c, MESSAGES.awoken);
      c.playSeq(refOf(bossNow(c)), SEQ.wake);
    });
  }
  later(WAKE_AT.form, (c) => wake(c));
  tasks = tasks.map((x) => ({ ...x, epoch: -1 }));

  const bossController: NpcController = {
    tick() {},
    modifyIncoming(_n, hit, c) {
      if (s.stage === 'desperate') return hit.damage;
      if (s.stage !== 'shield') {
        say(c, MESSAGES.noEffect);
        return 0;
      }
      if (berryArms(c.world.player.tile).length > 0) {
        healShield(hit.damage);
        return 0;
      }
      const amount = Math.min(hit.damage, s.shield);
      s.shield -= amount;
      pendingRestore += amount;
      return amount;
    },
    onHit(n, _damage, _before, c) {
      if (pendingRestore > 0) {
        c.setNpcHp(n, n.hp + pendingRestore);
        pendingRestore = 0;
        if (s.shield <= 0) shieldBroken(c);
      }
    },
    onDeath(n, c) {
      if (s.stage !== 'desperate' || s.deathTick >= 0) return;
      s.deathTick = s.now;
      s.stage = 'dead';
      epoch++;
      tasks = [];
      interrupt(c);
      clearMinions(c);
      c.playSeq(refOf(n), SEQ.death);
      log('died');
    },
  };
  const totemController: NpcController = {
    tick() {},
    modifyIncoming(n, hit) {
      const i = totemIds.get(n.spawn.npcId) ?? -1;
      if (i < 0 || s.stage !== 'totems' || s.charged[i]) return 0;
      const amount = Math.min(TOTEM_CHARGE - s.charges[i]!, hit.damage * (hit.style === 'magic' ? 2 : 1));
      s.charges[i]! += amount;
      return amount;
    },
    onHit(n, _damage, _before, c) {
      const i = totemIds.get(n.spawn.npcId) ?? -1;
      if (i >= 0 && !s.charged[i] && s.charges[i]! >= TOTEM_CHARGE) totemFull(c, i);
    },
  };
  const huskController: NpcController = { tick() {}, onDeath: (n, c) => (c.playSeq(refOf(n), SEQ.husk.death), huskDied(c, n.index)) };
  const parasiteController: NpcController = {
    tick() {},
    onDeath: (n, c) => c.playSeq(refOf(n), SEQ.parasiteNpc.death),
  };
  const walkerController: NpcController = {
    tick() {},
    modifyIncoming: (n) => n.hp,
    onDeath(n, c) {
      c.playSeq(refOf(n), SEQ.walker.death);
      gone(n.index, WALKER.blastAfterDeath);
    },
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      s.now = c.now;
      runTasks(c);
      if (s.stage === 'dead') return;
      const p = c.world.player;
      if (s.frozen) c.holdPlayer(s.now + 1, false);
      if (p.dead) return;
      stepRun(c);
      clawHits(c);
      sporeCheck(c);
      if (s.curse?.endsAt != null && s.curse.endsAt <= s.now) liftCurse(c);
      burstCheck(c);
      const b = bossNow(c);
      // Movement: she walks to stand beside the player; her magic and ranged reach from anywhere.
      const acting = s.stage === 'shield' || s.stage === 'totems' || s.stage === 'desperate';
      const held = s.stage === 'asleep' || s.away || s.surge !== null || s.run !== null || s.now < facingHeldUntil;
      if (acting && !s.away && s.now >= stillUntil && !s.run && gapTo(p.tile, b.tile) > 1) c.stepToward(b, p.tile);
      if (s.stage !== 'asleep' && s.stage !== 'blast') {
        if (held) c.face(b, null);
        else c.faceTile(b, p.tile);
      }
      if (acting) bossTurn(c, b);
      huskTurns(c);
      parasiteTurns(c);
      walkerTurns(c);
      drowse(c);
      if (s.stage === 'shield' || s.stage === 'totems') flies(c);
    },
    controller(n) {
      const id = n.spawn.npcId;
      if (bossIds.has(id)) return bossController;
      if (totemIds.has(id)) return totemController;
      if (id === NPC.husk.magic || id === NPC.husk.ranged) return huskController;
      if (id === NPC.parasite || id === NPC.parasiteWeak) return parasiteController;
      if (id === NPC.sleepwalker) return walkerController;
      return undefined;
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && s.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    onPacket(p: InputPacket, c) {
      if (p.kind === 'run' && s.drowsy && !c.world.player.running) {
        say(c, MESSAGES.tooDrowsy);
        return true;
      }
      if (p.kind === 'inv' && p.op !== 4 && PARASITE_CURES.has(p.obj) && c.world.player.inventory[p.slot]?.id === p.obj) weaken(c);
      return false;
    },
    practice(id, c) {
      s.now = c.now;
      if (s.stage === 'dead') return;
      const start = (phase: number, hp: number): void => {
        tasks = [];
        epoch++;
        interrupt(c);
        clearMinions(c);
        sleepTotems(c);
        const old = bossNow(c);
        c.setNpcHp(old, hp);
        s.stage = 'shield';
        pendingRestore = 0;
        startPhase(c, phase);
        c.placePlayer(PLAYER_START);
      };
      if (id === 'phase1') start(1, HITPOINTS);
      else if (id === 'phase2') start(2, HITPOINTS - BLAST_SHARE);
      else if (id === 'phase3') start(3, HITPOINTS - 2 * BLAST_SHARE);
      else if (id === 'desperation') {
        tasks = [];
        epoch++;
        interrupt(c);
        clearMinions(c);
        sleepTotems(c);
        s.phase = PHASES;
        s.stage = 'desperate';
        c.setNpcHp(bossNow(c), DESPERATION_HP);
        respawn(c, NPC.desperation, BOSS_START);
        const next = (cc: EncounterContext): void => {
          if (s.stage !== 'desperate') return;
          rise(cc, pickTile(cc), true);
          later(DESPERATION.every, next);
        };
        later(DESPERATION.first, next);
        s.nextAttack = s.now + 1;
        c.placePlayer(PLAYER_START);
      }
    },
    overlay(world: World): readonly OverlayItem[] {
      const out: OverlayItem[] = [];
      if (opts.ov.claws) {
        for (const set of s.clawSets) {
          const left = set.at - s.now;
          if (left < 1) continue;
          out.push({ kind: 'tiles', tiles: [...set.tiles].map((k) => { const [x, y] = k.split(',').map(Number); return t(x!, y!); }), color: left === 1 ? '#ff2020' : '#ff9a20', id: `claws-${set.at}`, count: left });
        }
      }
      if (opts.ov.spores && s.spores) out.push({ kind: 'tiles', tiles: s.spores.tiles.flatMap((q) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => t(q.x + dx, q.y + dy)))), color: s.spores.armed ? '#ff4090' : '#a0a0a0', id: 'spores' });
      if (opts.ov.flowers && s.flowers && s.flowers.tiles.length > 0) {
        out.push({ kind: 'tiles', tiles: s.flowers.tiles.filter((f) => f.arm === null || s.flowers!.safeArms.has(f.arm)).map((f) => f.tile), color: '#ffffff', id: 'flowers-safe' });
      }
      if (opts.ov.ticks && s.stage !== 'asleep' && s.stage !== 'dead' && !s.away) {
        const left = s.nextAttack - s.now;
        const b = world.npc(s.bossIndex);
        if (b && left >= 1) out.push({ kind: 'actorText', actor: b.key, text: String(left), color: left === 1 ? '#ff4040' : '#ffffff', dy: 0 });
      }
      return out;
    },
  };
}
