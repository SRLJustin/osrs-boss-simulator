// The running Vardorvis fight (docs/bosses/vardorvis.md): melee every 5 ticks healing him by half, axe sets from
// the tendrils, darting spikes, head gazes (ranged; awakened also magic and pairs), the strangle, enrage, death.
// He is not aggressive: the fight starts on the player's first attack, when the tendril ring rises.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  AFTER_STRANGLE, AREA_SOUND, ATTACK_SPEED, AXE_EVERY, AXE_FIRST_HIT_STEP, AXE_LAUNCH, AXE_PATH, BAS, BLEED, BOSS_TILE, DASH_FIRST, DASH_GAP, STRANGLE_MIN_SETS,
  DEATH_TICKS, ENRAGE_SHARE, ESCAPE_AFTER, FIRST_ATTACK_DELAY, HEAD_CHANCE, HEAD_DISABLE_TICKS, HEAD_DRAIN, HEAD_IMPACT, HEAD_LAND, HEAD_LIFE,
  HEAD_MIN_GAP, HEAD_MIN_PLAYER, HEAD_PROJ, HEAD_ZONE, MELEE_HIT_DELAY, MESSAGES, NPC, PAIR_SHARE, PLAYER_START, RING_DELAY, RING_SHAPE, SEQ, SIZE, SOUND, SPECIAL_SHARE,
  SPIKE_ERUPT, SPIKES, SPOT, STATS, STRANGLE_CHANCE, STRANGLE_NEXT_SET, STRANGLE_SHARE, SPORES_OPEN, TENDRILS, THIRD_DART_DELAYS, axeCount,
  bossSpawn, dashCount, inRoom, meleeMax, modeOf, prayedMelee, propSpawn, ringDelay, ringLocs, ringSpot, type Mode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: BOSS_TILE.plane });
const inBox = (p: Tile, sw: Tile, size: number): boolean => p.x >= sw.x && p.x < sw.x + size && p.y >= sw.y && p.y < sw.y + size;

/** Blood captcha: the spores are destroyed for you (absent = off: the tendrils tighten). */
export const CAPTCHA_OPTION = 'vardCaptcha';

export interface VardorvisOptions {
  readonly mode: Mode;
  readonly captcha: boolean;
}

export function readOptions(o: EncounterOptions): VardorvisOptions {
  return { mode: modeOf(o), captcha: o[CAPTCHA_OPTION] === true };
}

export type Phase = 'idle' | 'fight' | 'dying' | 'dead';

export interface Tendril { readonly npc: NpcState; readonly lane: number; readonly rise: number }
export interface Axe { readonly npc: NpcState; readonly lane: number; readonly launch: number; hit: boolean }
export interface Head { readonly npc: NpcState; readonly style: 'ranged' | 'magic'; readonly rise: number; readonly land: number }
export interface Spike { readonly tile: Tile; readonly warn: number; readonly erupt: number; readonly delay: number }
export interface Strangle { readonly start: number; readonly open: number; readonly end: number; readonly escaped: boolean }

/** His state, for the tests and an add-on to read. */
export interface VardorvisState {
  phase: Phase;
  boss: NpcState | null;
  startTick: number;
  nextAttack: number;
  nextSet: number;
  enraged: boolean;
  strangleQueued: boolean;
  /** Axe sets thrown since the last strangle (starts satisfied). */
  setsSinceStrangle: number;
  /** First tick a dash may start. */
  dartReady: number;
  strangle: Strangle | null;
  /** Darts still to come this dash, and the side of the first. */
  darts: number;
  dartIndex: number;
  dartAxis: 'ns' | 'ew';
  dartSign: number;
  tendrils: Tendril[];
  axes: Axe[];
  heads: Head[];
  spikes: Spike[];
  /** The axe hit tick and the ticks its splats land on. */
  bleed: { hit: number; due: number[] } | null;
  /** Melees since the last gaze (Infinity: none yet); awakened pairs once he has been below half. */
  meleesSinceGaze: number;
  pairs: boolean;
  /** A slot that is a plain melee (the one after a quick escape). */
  plainAt: number;
  deathTick: number;
  log: { tick: number; what: string; tile?: Tile; n?: number }[];
}

export type VardorvisInstance = EncounterInstance & { readonly state: VardorvisState; readonly opts: VardorvisOptions };

/** The axe's SW tile at a step of its lane. */
export function axeTile(lane: number, step: number): Tile {
  const l = TENDRILS[lane]!;
  return T(l.tile.x + l.dx * (2 + step), l.tile.y + l.dy * (2 + step));
}

export function createFight(ctx: EncounterContext): VardorvisInstance {
  const opts = readOptions(ctx.options);
  const mode = opts.mode;
  const st = STATS[mode];
  const s: VardorvisState = {
    phase: 'idle', boss: null, startTick: -1, nextAttack: Infinity, nextSet: Infinity, enraged: false, strangleQueued: false,
    setsSinceStrangle: STRANGLE_MIN_SETS, dartReady: 0, strangle: null, darts: 0, dartIndex: 0, dartAxis: 'ns', dartSign: 1, tendrils: [], axes: [], heads: [], spikes: [], bleed: null,
    meleesSinceGaze: Infinity, pairs: false, plainAt: -1, deathTick: -1, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const alive = (): boolean => s.phase === 'fight' && !!s.boss && !s.boss.dead;
  const rng = (c: EncounterContext) => c.world.rng;
  const area = (c: EncounterContext, sound: readonly [number, number, number], tile: Tile): void => c.soundAt(tile, sound[0], sound[1], sound[2]);

  ctx.placePlayer(PLAYER_START);
  s.boss = ctx.spawnNpc(bossSpawn(mode));
  ctx.playSeq(refOf(s.boss), SEQ.spawn);

  const hpShare = (): number => (s.boss ? s.boss.hp / st.hp : 1);
  const specialsOn = (): boolean => hpShare() < SPECIAL_SHARE;

  const meleeHit = (c: EncounterContext): void => {
    const max = meleeMax(mode, s.boss!.hp);
    c.queueHit({
      source: refOf(s.boss!), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: max, prayed: { minHit: 0, maxHit: prayedMelee(max) },
      prayerTick: c.now, applyTick: c.now + MELEE_HIT_DELAY, accuracy: 'roll', blockedByPrayer: true, capped: false, label: 'Vardorvis melee',
    });
  };

  const typeless = (c: EncounterContext, label: string, range: readonly [number, number], applyTick: number): void => {
    const spec: HitSpec = {
      source: s.boss ? refOf(s.boss) : PLAYER, target: PLAYER, style: 'typeless', minHit: range[0], maxHit: range[1],
      prayerTick: applyTick, applyTick, accuracy: 'always', blockedByPrayer: false, capped: false, label,
    };
    c.queueHit(spec);
  };

  // ---- start: the first attack on him ----

  const begin = (c: EncounterContext): void => {
    s.phase = 'fight';
    s.startTick = c.now;
    s.nextAttack = c.now + FIRST_ATTACK_DELAY;
    s.dartReady = c.now + DASH_FIRST[mode];
    s.nextSet = s.nextAttack + (mode === 'Awakened' ? AXE_EVERY.fast : AXE_EVERY.calm);
    c.setTarget(s.boss!, PLAYER);
    c.face(s.boss!, PLAYER);
    s.log.push({ tick: c.now, what: 'start' });
    at(c.now + RING_DELAY, (cc) => {
      for (const r of ringLocs()) {
        cc.addLoc({ id: r.id, tile: r.tile, shape: RING_SHAPE, rotation: 0 });
        cc.setBlocked(r.tile, true);
        cc.mapAnim(r.tile, ringSpot(r.id), 0, ringDelay(r.tile));
      }
      cc.sound(SOUND.ringRise);
      cc.sound(SOUND.ringRise2);
    });
  };

  // ---- axes (vardorvis.md 4) ----

  const axeSet = (c: EncounterContext): void => {
    const boss = s.boss!;
    s.setsSinceStrangle++;
    const n = axeCount(mode, boss.hp, rng(c).next());
    const lanes = TENDRILS.map((_, i) => i);
    const picked: number[] = [];
    while (picked.length < n && lanes.length) picked.push(lanes.splice(rng(c).int(lanes.length - 1), 1)[0]!);
    s.log.push({ tick: c.now, what: 'axes', n });
    c.sound(SOUND.tendril);
    for (const lane of picked) {
      const l = TENDRILS[lane]!;
      const npc = c.spawnNpc(propSpawn(NPC.tendril, 'Large Tendril', l.tile, SIZE.tendril, BAS.tendril));
      c.playSeq(refOf(npc), SEQ.tendrilRise);
      const tendril: Tendril = { npc, lane, rise: c.now };
      s.tendrils.push(tendril);
      at(c.now + 1, (cc) => void (alive() && cc.playSeq(refOf(npc), SEQ.tendrilThrow)));
      at(c.now + AXE_LAUNCH, (cc) => {
        cc.despawnNpc(npc);
        s.tendrils = s.tendrils.filter((x) => x !== tendril);
        if (!alive()) return;
        launchAxe(cc, lane);
      });
    }
  };

  const launchAxe = (c: EncounterContext, lane: number): void => {
    const l = TENDRILS[lane]!;
    const angle = Math.round(((Math.atan2(-l.dx, -l.dy) / (2 * Math.PI)) * 2048 + 2048) % 2048);
    const npc = c.spawnNpc(propSpawn(NPC.axe, 'Axe', axeTile(lane, 0), SIZE.axe, BAS.axe, angle));
    const still = c.spawnNpc(propSpawn(NPC.staticAxe, 'Axe', l.tile, SIZE.axe, BAS.staticAxe, angle));
    c.playSeq(refOf(still), SEQ.staticAxeEnd);
    at(c.now + 1, (cc) => cc.despawnNpc(still));
    s.axes.push({ npc, lane, launch: c.now, hit: false });
  };

  /** Each axe: hit the tile it covered at the end of last tick, then fly on (vardorvis.md 4.2). */
  const axeTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    for (const a of [...s.axes]) {
      const prev = c.now - 1 - a.launch;
      if (!a.hit && prev >= AXE_FIRST_HIT_STEP[mode] && prev < AXE_PATH.length && inBox(p, axeTile(a.lane, AXE_PATH[prev]!), SIZE.axe) && !c.world.player.dead) {
        a.hit = true;
        const half = Math.floor(st.axeMax / 2);
        // The awakened launch hit starts no bleed (W-awakened).
        c.queueHit({
          source: refOf(a.npc), target: PLAYER, style: 'melee', meleeType: 'slash', minHit: half, maxHit: st.axeMax,
          prayed: { minHit: Math.floor(half / 2), maxHit: half }, prayerTick: c.now, applyTick: c.now, accuracy: 'always',
          blockedByPrayer: true, capped: false, label: prev === 0 && mode === 'Awakened' ? 'Vardorvis axe (rising)' : 'Vardorvis axe',
        });
        s.log.push({ tick: c.now, what: 'axeHit', tile: p });
      }
      const step = c.now - a.launch;
      if (step >= AXE_PATH.length) {
        c.despawnNpc(a.npc);
        s.axes = s.axes.filter((x) => x !== a);
      } else if (step > 0) {
        c.moveNpc(a.npc, axeTile(a.lane, AXE_PATH[step]!), AXE_PATH[step]! - AXE_PATH[step - 1]! > 1 ? 'run' : 'walk');
        c.playSeq(refOf(a.npc), SEQ.axeFly);
      }
    }
  };

  // ---- bleed ----

  // The player's tile at the last tick start (the engine resets prevTile before onTickStart).
  let lastTile: Tile | null = null;
  const bleedTick = (c: EncounterContext): void => {
    const pl = c.world.player;
    const was = lastTile;
    lastTile = pl.tile;
    const b = s.bleed;
    if (!b || pl.dead) return;
    // A run last tick (2 tiles) adds a splat 2 ticks after it.
    const ran = !!was && Math.max(Math.abs(pl.tile.x - was.x), Math.abs(pl.tile.y - was.y)) === 2;
    const extra = c.now - 1 + BLEED.afterRun;
    if (ran && c.now - 1 >= b.hit && extra <= b.hit + BLEED.last && !b.due.includes(extra)) b.due.push(extra);
    if (b.due.includes(c.now)) typeless(c, 'Bleed', [st.bleed, st.bleed], c.now);
    if (c.now >= b.hit + BLEED.last) s.bleed = null;
  };

  // ---- darting spikes (vardorvis.md 5) ----

  const dartTo = (c: EncounterContext, side: number): void => {
    const boss = s.boss!;
    const p = c.world.player.tile;
    const off = rng(c).int(1);
    let to = s.dartAxis === 'ns' ? T(p.x - off, side > 0 ? p.y + 1 : p.y - SIZE.boss) : T(side > 0 ? p.x + 1 : p.x - SIZE.boss, p.y - off);
    // Keep his 2x2 on the floor (beside the ring he darts in place, W).
    to = T(Math.min(Math.max(to.x, 1124), 1133), Math.min(Math.max(to.y, 3413), 3422));
    c.moveNpc(boss, to, 'run');
    c.playSeq(refOf(boss), SEQ.dash);
    c.face(boss, PLAYER);
    area(c, AREA_SOUND.spikeWarn, p);
    const k = s.dartIndex;
    const cracks: { tile: Tile; delay: number }[] = [];
    if (k < SPIKES.length) {
      const flip = rng(c).int(1) === 0 ? 1 : -1;
      for (const sp of SPIKES[k]!) {
        const [dx, dy] = s.dartAxis === 'ns' ? [sp.dx * flip, sp.dy] : [sp.dy, sp.dx * flip];
        cracks.push({ tile: T(p.x + dx, p.y + dy), delay: sp.delay });
      }
    } else {
      const pool: Tile[] = [];
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) pool.push(T(p.x + dx, p.y + dy));
      for (const d of THIRD_DART_DELAYS) cracks.push({ tile: pool.splice(rng(c).int(pool.length - 1), 1)[0]!, delay: d });
    }
    for (const cr of cracks) {
      if (!inRoom(cr.tile)) continue;
      c.mapAnim(cr.tile, SPOT.spikeWarn, 0, cr.delay);
      s.spikes.push({ tile: cr.tile, warn: c.now, erupt: c.now + SPIKE_ERUPT, delay: cr.delay });
    }
    s.dartIndex++;
    s.log.push({ tick: c.now, what: 'dart', tile: to });
  };

  /** Cracks erupt 3 ticks after the dart on the tile you ended the last tick on (vardorvis.md 5.2). */
  const spikeTick = (c: EncounterContext): void => {
    const due = s.spikes.filter((x) => x.erupt === c.now);
    if (!due.length) return;
    s.spikes = s.spikes.filter((x) => x.erupt > c.now);
    c.sound(SOUND.spikeErupt);
    const p = c.world.player.tile;
    for (const x of due) {
      c.mapAnim(x.tile, SPOT.spikeErupt, 0, x.delay);
      if (x.tile.x === p.x && x.tile.y === p.y && !c.world.player.dead && alive()) {
        area(c, AREA_SOUND.spikeHit, x.tile);
        typeless(c, 'Vardorvis spikes', st.spike, c.now);
        s.log.push({ tick: c.now, what: 'spikeHit', tile: p });
      }
    }
  };

  // ---- head gaze (vardorvis.md 6) ----

  const headTile = (c: EncounterContext): Tile => {
    const p = c.world.player.tile;
    const boss = s.boss!;
    const fits = (q: Tile): boolean => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) >= HEAD_MIN_PLAYER && inRoom(q) && !inBox(q, boss.tile, SIZE.boss);
    const zone: Tile[] = [];
    for (let y = HEAD_ZONE.y0; y <= HEAD_ZONE.y1; y++) for (let x = HEAD_ZONE.x0; x <= HEAD_ZONE.x1; x++) if (fits(T(x, y))) zone.push(T(x, y));
    if (zone.length) return zone[rng(c).int(zone.length - 1)]!;
    const near: Tile[] = [];
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (fits(T(p.x + dx, p.y + dy))) near.push(T(p.x + dx, p.y + dy));
    return near.length ? near[rng(c).int(near.length - 1)]! : p;
  };

  const gaze = (c: EncounterContext, style: 'ranged' | 'magic'): void => {
    if (!alive()) return;
    const tile = headTile(c);
    const npc = c.spawnNpc(propSpawn(NPC.head, "Vardorvis' Head", tile, SIZE.head, BAS.head));
    c.face(npc, PLAYER);
    c.spotAnim(refOf(npc), style === 'magic' ? SPOT.headMagic : SPOT.headRanged, 0);
    c.projectile({
      spotAnimId: style === 'magic' ? SPOT.projMagic : SPOT.projRanged, source: refOf(npc), sourceTile: tile, target: PLAYER,
      startCycle: HEAD_PROJ.start, endCycle: HEAD_PROJ.end, startHeight: HEAD_PROJ.startHeight, endHeight: HEAD_PROJ.endHeight,
      slope: HEAD_PROJ.slope, progress: HEAD_PROJ.progress,
    });
    c.spotAnim(PLAYER, style === 'magic' ? SPOT.impactMagic : SPOT.impactRanged, HEAD_IMPACT.height, HEAD_IMPACT.delay);
    c.sound(SOUND.head);
    const head: Head = { npc, style, rise: c.now, land: c.now + HEAD_LAND };
    s.heads.push(head);
    s.log.push({ tick: c.now, what: style === 'magic' ? 'headMagic' : 'headRanged', tile });
    // The prayer is read as it lands (after that tick's clicks); not prayed: drain and no overheads (W). No splat.
    c.queueHitIf({
      source: refOf(npc), target: PLAYER, style, maxHit: 0, prayerTick: head.land, applyTick: head.land, accuracy: 'always',
      blockedByPrayer: true, capped: false, label: "Vardorvis' head",
    }, () => {
      const w = c.world;
      if (alive() && !w.player.dead && !w.player.prayers.has(style === 'magic' ? 'protect_from_magic' : 'protect_from_missiles')) {
        c.drainPrayer(HEAD_DRAIN);
        for (const pr of ['protect_from_melee', 'protect_from_missiles', 'protect_from_magic'] as const) c.disablePrayer(pr, head.land + HEAD_DISABLE_TICKS - 1, MESSAGES.injured);
        c.message(MESSAGES.injured);
        s.log.push({ tick: head.land, what: 'headLanded' });
      }
      return true;
    });
    at(head.land, (cc) => cc.sound(SOUND.headLand));
    at(c.now + HEAD_LIFE, (cc) => {
      cc.despawnNpc(npc);
      s.heads = s.heads.filter((h) => h !== head);
    });
  };

  const maybeGaze = (c: EncounterContext): void => {
    s.meleesSinceGaze++;
    if (!specialsOn() || s.meleesSinceGaze < HEAD_MIN_GAP || rng(c).next() >= (s.enraged ? HEAD_CHANCE.enraged : HEAD_CHANCE.calm)) return;
    s.meleesSinceGaze = 0;
    c.message(MESSAGES.gaze);
    const first: 'ranged' | 'magic' = mode === 'Normal' || rng(c).int(1) === 0 ? 'ranged' : 'magic';
    gaze(c, first);
    if (mode === 'Awakened' && hpShare() < PAIR_SHARE) s.pairs = true;
    if (s.pairs) at(c.now + 1, (cc) => gaze(cc, first === 'ranged' ? 'magic' : 'ranged'));
  };

  // ---- strangle (vardorvis.md 7) ----

  const strangle = (c: EncounterContext): void => {
    const boss = s.boss!;
    const open = c.now + SPORES_OPEN;
    const escaped = opts.captcha;
    const end = escaped ? open + ESCAPE_AFTER[rng(c).int(ESCAPE_AFTER.length - 1)]! : open + st.sporeTicks;
    s.strangle = { start: c.now, open, end, escaped };
    s.strangleQueued = false;
    c.playSeq(refOf(boss), SEQ.entangleStart);
    c.sound(SOUND.entangle);
    // The cast slot still swings: a melee splat next tick with no melee anim.
    if (c.world.inMeleeRange({ ...boss.tile, size: SIZE.boss }, { ...c.world.player.tile, size: 1 })) meleeHit(c);
    s.log.push({ tick: c.now, what: 'strangle' });
    const quick = end <= c.now + AFTER_STRANGLE.quick - 1;
    s.nextAttack = mode === 'Awakened' ? c.now + AFTER_STRANGLE.awakened : quick ? c.now + AFTER_STRANGLE.quick : c.now + AFTER_STRANGLE.slow;
    if (mode === 'Normal' && quick) s.plainAt = s.nextAttack;
    s.nextSet = end + STRANGLE_NEXT_SET;
    at(open, (cc) => {
      if (!alive()) return;
      cc.message(MESSAGES.entangle);
      cc.playSeq(refOf(boss), SEQ.entangleLoop);
      cc.sound(SOUND.entangleLoop);
      cc.holdPlayer(end - 1, false);
    });
    for (let k = open; k < end; k++) at(k, (cc) => void (alive() && cc.playSeq(PLAYER, SEQ.playerHeld)));
    at(end, (cc) => {
      s.strangle = null;
      if (!alive()) return;
      cc.playSeq(refOf(boss), SEQ.entangleEnd);
      if (escaped) {
        cc.message(MESSAGES.escape);
        cc.sound(SOUND.escape);
      } else {
        typeless(cc, 'Vardorvis strangle', st.strangle, cc.now);
      }
      s.log.push({ tick: cc.now, what: escaped ? 'escape' : 'tighten' });
    });
  };

  // ---- his turn ----

  const attackSlot = (c: EncounterContext): void => {
    const boss = s.boss!;
    const p = c.world.player.tile;
    if (!s.enraged && hpShare() < ENRAGE_SHARE) s.enraged = true;
    if (s.strangleQueued) return strangle(c);
    const plain = c.now === s.plainAt;
    if (!plain && c.now >= s.dartReady) {
      s.darts = dashCount(mode, boss.hp);
      s.dartReady = mode === 'Awakened' ? c.now + DASH_GAP.Awakened : Infinity;
      s.dartIndex = 0;
      s.dartAxis = rng(c).int(1) === 0 ? 'ns' : 'ew';
      s.dartSign = rng(c).int(1) === 0 ? 1 : -1;
      dart(c, s.dartSign);
      return;
    }
    if (!c.world.inMeleeRange({ ...boss.tile, size: SIZE.boss }, { ...p, size: 1 })) return;
    c.playSeq(refOf(boss), SEQ.melee);
    c.face(boss, PLAYER);
    meleeHit(c);
    s.log.push({ tick: c.now, what: 'melee' });
    s.nextAttack = c.now + ATTACK_SPEED;
    if (plain) s.meleesSinceGaze++;
    else maybeGaze(c);
  };

  /** One dart; after a normal dash's last, the next is due DASH_GAP later. */
  const dart = (c: EncounterContext, side: number): void => {
    dartTo(c, side);
    s.darts--;
    s.nextAttack = c.now + 1;
    if (s.darts === 0 && mode === 'Normal') s.dartReady = c.now + DASH_GAP.Normal;
  };

  const bossController: NpcController = {
    tick(boss, c) {
      if (!alive() || c.world.player.dead) return;
      if (s.strangle) return;
      if (s.darts > 0 && c.now >= s.nextAttack) {
        dart(c, s.dartIndex % 2 === 1 ? -s.dartSign : s.dartSign);
        return;
      }
      const p = c.world.player.tile;
      const me = { ...boss.tile, size: SIZE.boss };
      const reach = c.world.inMeleeRange(me, { ...p, size: 1 });
      if (c.now >= s.nextAttack && s.darts === 0) {
        attackSlot(c);
        if (s.nextAttack > c.now) return;
      }
      if (!reach) {
        const under = inBox(p, boss.tile, SIZE.boss);
        c.stepToward(boss, under ? T(p.x, p.y - SIZE.boss) : p);
      }
    },
    onHit(npc, _damage, _before, c) {
      area(c, AREA_SOUND.hurt, npc.tile);
    },
    onDeath(npc, c) {
      if (s.phase !== 'fight') return;
      s.phase = 'dying';
      s.deathTick = c.now;
      c.playSeq(refOf(npc), SEQ.death);
      for (const x of [...s.tendrils, ...s.axes, ...s.heads]) c.despawnNpc(x.npc);
      s.tendrils = [];
      s.axes = [];
      s.heads = [];
      s.spikes = [];
      s.bleed = null;
      s.log.push({ tick: c.now, what: 'death' });
      at(c.now + DEATH_TICKS, (cc) => {
        cc.despawnNpc(npc);
        for (const r of ringLocs()) {
          cc.removeLoc(r.tile, RING_SHAPE);
          cc.setBlocked(r.tile, false);
        }
        cc.sound(SOUND.ringDrop);
        s.phase = 'dead';
      });
    },
  };

  const setHp = (c: EncounterContext, share: number): void => {
    if (s.phase === 'idle') begin(c);
    if (s.boss && !s.boss.dead) c.setNpcHp(s.boss, Math.max(1, Math.floor(st.hp * share)));
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((ev) => ev.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      axeTick(c);
      spikeTick(c);
      bleedTick(c);
      if (!alive() || c.world.player.dead) return;
      if (c.now >= s.nextSet && !s.strangle) {
        if (hpShare() < STRANGLE_SHARE && !s.strangleQueued && s.setsSinceStrangle >= STRANGLE_MIN_SETS && rng(c).next() < STRANGLE_CHANCE) {
          s.setsSinceStrangle = 0;
          s.strangleQueued = true;
          s.nextSet = Infinity;
        } else {
          axeSet(c);
          s.nextSet = c.now + (mode === 'Awakened' || s.enraged ? AXE_EVERY.fast : AXE_EVERY.calm);
        }
      }
    },
    controller(npc) {
      return s.boss && npc.index === s.boss.index ? bossController : undefined;
    },
    status: () => (s.phase === 'dead' ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start' && s.phase === 'idle') begin(c);
      if (id === 'specials') setHp(c, SPECIAL_SHARE - 0.02);
      if (id === 'pairs') setHp(c, PAIR_SHARE - 0.02);
      if (id === 'enrage') setHp(c, ENRAGE_SHARE - 0.02);
      if (id === 'axes' && alive()) axeSet(c);
      if (id === 'strangle' && alive()) s.strangleQueued = true;
    },
    onPlayerAttack(target, c) {
      if (s.phase === 'idle' && s.boss && target.index === s.boss.index) begin(c);
    },
    onPlayerHit(damage, label, c) {
      if (damage >= 2 && s.boss && !s.boss.dead && (label === 'Vardorvis melee' || label === 'Vardorvis spikes')) c.heal(s.boss, Math.floor(damage / 2), true);
      if (damage > 0 && label === 'Vardorvis axe' && !s.bleed) {
        s.bleed = { hit: c.now, due: BLEED.base.map((d) => c.now + d) };
        c.message(MESSAGES.bleed);
        c.sound(SOUND.bleed);
        c.sound(SOUND.bleed2);
      }
    },
  };
}
