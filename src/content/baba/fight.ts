// The running Ba-Ba fight (docs/bosses/baba.md): melee, stomp and shockwave, rockfall and debris, the thrown rock and
// its shelters, the rolling boulder phases at two thirds and one third, baboons and the sarcophagi they open.

import type { ActorRef, Area, EncounterContext, EncounterInstance, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  AREA, ARENA, ATTACK, BABOON, BOSS_TILE, BOULDER_END_X, BOULDER_KNOCK, BOULDER_KNOCK_DASH, BOULDER_SPAWN_X, COFFIN, COFFIN_COLUMNS,
  COFFIN_ROWS, COFFIN_SHAPE, DEBRIS, DESPAWN_AFTER_DEATH, FAITH_PER, FIRST_ROCKFALL, KNOCK, LANES, LOC, MAX, NPC, PEEL, PHASE, PLAYER_START,
  ROCKFALL, SCREAM_MESSAGE, SEQ, SHELTER_DAMAGE, SHOCKWAVE, SHOCKWAVE_EVERY, SKULL, SLAM, SOUND, SOUND_DELAY, SPOT, STOMP, THROW,
  THROW_MESSAGE, THROW_SLOT, THROW_TICKS, BASE_X, BASE_Y, baboonSpawn, bossCombat, bossSpawn, boulderSpawn, coffinSpawn, inShockwave, key,
  local, readSettings, rockfallTiming, rubbleSpawn, scaled, shockwaveShape, type Settings,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const areaOf = (n: NpcState): Area => ({ ...n.tile, size: n.spawn.size });
const inFoot = (n: NpcState, t: { readonly x: number; readonly y: number }): boolean =>
  t.x >= n.tile.x && t.x < n.tile.x + n.spawn.size && t.y >= n.tile.y && t.y < n.tile.y + n.spawn.size;
const inArena = (t: { readonly x: number; readonly y: number }): boolean =>
  t.x >= BASE_X + ARENA.x0 && t.x <= BASE_X + ARENA.x1 && t.y >= BASE_Y + ARENA.y0 && t.y <= BASE_Y + ARENA.y1;

export interface Phase {
  readonly jump: number;
  readonly firstSlam: number;
  readonly gap: number;
  readonly end: number;
  slams: number;
  /** Tick a melee hit ends it (the tick after the hit), -1 = none. */
  endAt: number;
  lastLane: number;
}
export interface Rubble { readonly npc: NpcState; readonly tiles: readonly Tile[] }
export interface Boulder { readonly npc: NpcState; readonly weak: boolean; diedAt: number }
export interface Baboon { readonly npc: NpcState; readonly spawned: number; coffin: number; next: number; diedAt: number }
export interface Coffin { readonly npc: NpcState; readonly tile: Tile; readonly north: boolean; open: boolean; nextVolley: number }

export interface BabaInstance extends EncounterInstance {
  readonly settings: Settings;
  readonly boss: NpcState;
  /** Test and practice hooks. */
  readonly state: {
    readonly form: () => 'normal' | 'rolling' | 'last';
    nextAttack: number;
    jumpAt: number;
    phasesStarted: number;
    readonly phase: () => Phase | null;
    readonly rubble: readonly Rubble[];
    readonly boulders: readonly Boulder[];
    readonly baboons: readonly Baboon[];
    readonly coffins: readonly Coffin[];
    readonly peels: ReadonlyMap<string, Tile>;
    attacks: number;
    /** Attacks that were not a thrown rock: every third is a shockwave. */
    rotation: number;
    /** Attacks since the start or the last boulder phase. */
    stretch: number;
    /** Attacks left until the thrown rock (1 = the next), 0 = none due. */
    throwIn: number;
  };
}

export function createFight(c0: EncounterContext): BabaInstance {
  const settings = readSettings(c0.options);
  const { raid, path } = settings;
  let cur = c0;
  const R = (): number => c0.world.rng.next();
  const roll = (n: number): number => Math.floor(R() * n);
  const max = (base: number): number => scaled(base, raid, path);

  c0.placePlayer(PLAYER_START);
  const boss = c0.spawnNpc(bossSpawn(settings));
  const bossRef = refOf(boss);
  c0.setTarget(boss, PLAYER);
  c0.playSeq(bossRef, SEQ.spawn);
  for (const [id, d] of SOUND.spawn) c0.sound(id, d);

  const coffins: Coffin[] = [];
  for (const col of COFFIN_COLUMNS)
    for (const north of [false, true]) {
      const tile = local(col, north ? COFFIN_ROWS.north : COFFIN_ROWS.south);
      coffins.push({ npc: c0.spawnNpc(coffinSpawn(tile)), tile, north, open: false, nextVolley: -1 });
    }

  const s = {
    form: 'normal' as 'normal' | 'rolling' | 'last',
    nextAttack: c0.now + ATTACK.first,
    busyUntil: -1,
    /** Her last attack was a stomp (the next comes on the stomp cycle); a due stomp waits one tick otherwise. */
    lastStomp: false,
    stompArmed: false,
    lastKnock: -10,
    rotation: 0,
    attacks: 0,
    /** Attacks since the fight start or the last boulder phase (the first rockfall follows the 2nd). */
    stretch: 0,
    throwIn: 0,
    /** A thrown rock landed without breaking debris: rockfall 2 ticks after her next swing. */
    rockfallOnSwing: false,
    jumpAt: -1,
    phasesStarted: 0,
    secondDue: false,
    phase: null as Phase | null,
    lastEnd: -1,
    gen: 0,
    rubble: [] as Rubble[],
    boulders: [] as Boulder[],
    baboons: [] as Baboon[],
    peels: new Map<string, Tile>(),
    deathTick: -1,
  };
  const queue: { t: number; g: number; fn: (c: EncounterContext) => void }[] = [];
  /** Runs fn on tick t; `bound` work of her attacks is dropped once she jumps (s.gen moves on). */
  function at(c: EncounterContext, t: number, fn: (c: EncounterContext) => void, bound = false): void {
    if (t <= c.now) fn(c);
    else queue.push({ t, g: bound ? s.gen : -1, fn });
  }

  const player = () => cur.world.player;
  const playerArea = (): Area => ({ ...player().tile, size: 1 });
  const under = (): boolean => inFoot(boss, player().tile);
  const centre = (): Tile => ({ x: boss.tile.x + 2, y: boss.tile.y + 2, plane: boss.tile.plane });
  const period = (): number => (s.form === 'last' ? ATTACK.lastPeriod : ATTACK.period);
  const active = (): boolean => !boss.dead && !player().dead;

  /** A hit no prayer blocks, landing on `tick` unless `miss()` says the player got clear. */
  function hazard(c: EncounterContext, label: string, maxHit: number, tick: number, miss: () => boolean, extra: Partial<HitSpec> = {}): void {
    c.queueHitIf({
      source: bossRef, target: PLAYER, style: 'typeless', maxHit, prayerTick: tick, applyTick: tick,
      accuracy: 'always', blockedByPrayer: false, capped: true, label, ...extra,
    }, miss);
  }

  // ---- rubble ----

  function removeRubble(c: EncounterContext, r: Rubble): void {
    const i = s.rubble.indexOf(r);
    if (i < 0) return;
    s.rubble.splice(i, 1);
    for (const t of r.tiles) c.setBlocked(t, false);
    if (!r.npc.dead) c.damageNpc(r.npc, r.npc.hp, PLAYER);
    c.despawnNpc(r.npc);
  }
  const rubbleAt = (t: { readonly x: number; readonly y: number }): Rubble | undefined => s.rubble.find((r) => inFoot(r.npc, t));
  const between = (r: readonly [number, number] | readonly number[]): number => r[0]! + roll(r[1]! - r[0]! + 1);
  /** A debris centre on the recorded rows and columns whose 3x3 is clear of her, other rubble and the other rocks. */
  function debrisCentre(avoid: readonly Tile[]): Tile | null {
    for (let tries = 0; tries < 40; tries++) {
      const wall = R() < DEBRIS.wallShare;
      const y = wall ? DEBRIS.wallRows[roll(2)]! : between(DEBRIS.midRows);
      const x = wall && R() < DEBRIS.cornerShare ? DEBRIS.cornerCols[roll(2)]! : between(DEBRIS.midCols);
      const t = local(x, y);
      let ok = true;
      for (let dx = -1; dx <= 1 && ok; dx++)
        for (let dy = -1; dy <= 1 && ok; dy++) {
          const u = { x: t.x + dx, y: t.y + dy };
          if (!inArena(u) || inFoot(boss, u) || rubbleAt(u) || avoid.some((a) => Math.abs(a.x - u.x) <= 1 && Math.abs(a.y - u.y) <= 1)) ok = false;
        }
      if (ok) return t;
    }
    return null;
  }

  function landDebris(c: EncounterContext, mid: Tile): void {
    const sw = { x: mid.x - 1, y: mid.y - 1, plane: mid.plane };
    if (rubbleAt(mid) || inFoot(boss, mid)) return;
    const npc = c.spawnNpc(rubbleSpawn(sw));
    const tiles: Tile[] = [];
    for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 3; dy++) tiles.push({ x: sw.x + dx, y: sw.y + dy, plane: sw.plane });
    const r = { npc, tiles };
    s.rubble.push(r);
    const p = player().tile;
    // Only the centre tile hurts; the rest of the 3x3 pushes the player aside [W].
    if (inFoot(npc, p) && !(p.x === mid.x && p.y === mid.y)) c.placePlayer(pushOut(p, mid));
    for (const t of tiles) c.setBlocked(t, true);
  }
  function pushOut(p: Tile, mid: Tile): Tile {
    const dx = Math.sign(p.x - mid.x);
    const dy = Math.sign(p.y - mid.y);
    const t = { x: mid.x + 2 * dx, y: mid.y + 2 * dy, plane: p.plane };
    return inArena(t) ? t : { x: mid.x - 2 * (dx || 1), y: mid.y - 2 * dy, plane: p.plane };
  }

  // ---- her attacks ----

  /** Her swing (melee, shockwave or stomp landing): a rockfall owed by a thrown rock comes 2 ticks after it. */
  function swing(c: EncounterContext): void {
    if (!s.rockfallOnSwing) return;
    s.rockfallOnSwing = false;
    at(c, c.now + ROCKFALL.afterSwing, (cc) => rockfall(cc, true), true);
  }

  function melee(c: EncounterContext): void {
    c.face(boss, PLAYER);
    c.playSeq(bossRef, SEQ.melee);
    swing(c);
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: max(MAX.melee),
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Ba-Ba melee',
    });
  }

  /** `chain`: a rockfall that follows a thrown rock; its throw comes later than a first rockfall's. */
  function rockfall(c: EncounterContext, chain = false): void {
    if (!active() || s.phase) return;
    s.throwIn = chain ? (s.form === 'last' ? THROW_SLOT.chainLast : THROW_SLOT.chain) : THROW_SLOT.first;
    const { spot, ticks } = rockfallTiming(path);
    const land = c.now + ticks;
    const rock = player().tile;
    const mids: Tile[] = [];
    for (let i = 0; i < ROCKFALL.debris; i++) {
      const m = debrisCentre([rock, ...mids]);
      if (m) mids.push(m);
    }
    c.playSeq(bossRef, SEQ.melee);
    for (const t of [rock, ...mids]) c.mapAnim(t, spot, 0, ROCKFALL.graphicDelay);
    c.sound(SOUND.rockfall);
    c.sound(SOUND.rockfallLand, (ticks - 1) * 30);
    hazard(c, 'Falling rock', max(MAX.rock), land, () => player().tile.x !== rock.x || player().tile.y !== rock.y);
    for (const m of mids) {
      at(c, land, (cc) => landDebris(cc, m));
      hazard(c, 'Falling debris', max(MAX.rock), land, () => player().tile.x !== m.x || player().tile.y !== m.y);
    }
  }

  /** The shelter next to the player that takes a thrown rock, applying what it takes; null = none. */
  function shelter(c: EncounterContext): boolean {
    const pa = playerArea();
    const near = (n: NpcState): boolean => !n.dead && c.world.distance(pa, areaOf(n)) <= 1;
    const r = s.rubble.find((x) => near(x.npc));
    if (r) {
      c.spotAnim(refOf(r.npc), SPOT.rubbleBreak, 50);
      at(c, c.now + 1, (cc) => removeRubble(cc, r));
      at(c, c.now + ROCKFALL.afterBreak, (cc) => rockfall(cc, true), true);
      return true;
    }
    s.rockfallOnSwing = true;
    const cf = coffins.find((x) => !x.open && near(x.npc));
    if (cf) {
      c.damageNpc(cf.npc, Math.min(SHELTER_DAMAGE.coffin, cf.npc.hp), bossRef);
      if (cf.npc.hp <= 0) openCoffin(c, cf);
      return true;
    }
    const b = s.baboons.find((x) => x.diedAt < 0 && near(x.npc));
    if (b) {
      c.damageNpc(b.npc, SHELTER_DAMAGE.baboon, bossRef);
      return true;
    }
    return false;
  }

  function throwRock(c: EncounterContext): void {
    const land = c.now + THROW_TICKS;
    c.face(boss, PLAYER);
    c.playSeq(bossRef, SEQ.throw);
    c.sound(SOUND.throw, SOUND_DELAY.throw);
    c.message(THROW_MESSAGE);
    c.projectile({
      spotAnimId: SPOT.thrownRock, source: bossRef, sourceTile: centre(), target: PLAYER, startCycle: THROW.startCycle,
      endCycle: THROW.endCycle, startHeight: THROW.startHeight, endHeight: THROW.endHeight, slope: THROW.slope, progress: THROW.progress,
    });
    at(c, land, (cc) => cc.sound(SOUND.rockLand));
    c.queueHitIf({
      source: bossRef, target: PLAYER, style: 'typeless', maxHit: max(MAX.throw), minHit: Math.floor((max(MAX.throw) * 3) / 4),
      prayerTick: land, applyTick: land, accuracy: 'always', blockedByPrayer: false, capped: true,
      label: 'Ba-Ba thrown rock',
    }, () => shelter(cur));
  }

  function shadows(c: EncounterContext, mid: Tile, ids: readonly number[]): void {
    c.mapAnim(mid, ids[0]!, 0);
    for (let k = 1; k < ids.length; k++)
      for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]] as const) {
        const t = { x: mid.x + dx, y: mid.y + dy, plane: mid.plane };
        if (inArena(t)) c.mapAnim(t, ids[k]!, 0, 30 * k);
      }
    for (let k = 0; k < ids.length; k++) c.soundAt(mid, SOUND.shockwave, AREA.shockwave, 30 * k);
  }
  function impacts(c: EncounterContext, mid: Tile, reach: number): void {
    for (let dx = -reach - 1; dx <= reach + 1; dx++)
      for (let dy = -reach - 1; dy <= reach + 1; dy++) {
        const t = { x: mid.x + dx, y: mid.y + dy, plane: mid.plane };
        if (inShockwave(mid, reach, t) && inArena(t)) c.mapAnim(t, SPOT.impact, 0, 6 * Math.max(Math.abs(dx), Math.abs(dy)));
      }
  }
  function wave(c: EncounterContext, mid: Tile, reach: number, ticks: number, ids: readonly number[], range: number, label: string): number {
    const land = c.now + ticks;
    shadows(c, mid, ids);
    s.busyUntil = land;
    at(c, land, (cc) => {
      cc.faceTile(boss, mid);
      cc.playSeq(bossRef, SEQ.melee);
      swing(cc);
      cc.soundAt(mid, SOUND.waveLand, range);
      impacts(cc, mid, reach);
    }, true);
    hazard(c, label, max(MAX.shockwave), land, () => !inShockwave(mid, reach, player().tile));
    return land;
  }
  function shockwave(c: EncounterContext): number {
    const sh = shockwaveShape(settings.shaking);
    return wave(c, player().tile, sh.reach, sh.ticks, sh.shadows, AREA.waveLand, 'Ba-Ba shockwave');
  }
  function stomp(c: EncounterContext): void {
    wave(c, centre(), STOMP.reach, STOMP.ticks, [SPOT.shadow60, SPOT.shadow60, SPOT.shadow60], AREA.stompLand, 'Ba-Ba stomp');
  }

  function attack(c: EncounterContext): void {
    if (under()) {
      // A stomp after any other attack comes a tick late; then on its own 6-tick cycle in every form.
      if (!s.lastStomp && !s.stompArmed) {
        s.stompArmed = true;
        s.nextAttack = c.now + STOMP.lead;
        return;
      }
      stomp(c);
      s.stompArmed = false;
      s.lastStomp = true;
      s.nextAttack = c.now + STOMP.cycle;
      return;
    }
    s.stompArmed = false;
    const wave = s.rotation % SHOCKWAVE_EVERY === SHOCKWAVE_EVERY - 1;
    const kind = s.throwIn === 1 && !wave ? 'throw' : wave ? 'shockwave' : 'melee';
    if (kind === 'melee' && !c.world.inMeleeRange(areaOf(boss), playerArea())) return;
    s.lastStomp = false;
    s.attacks++;
    s.stretch++;
    if (kind !== 'throw') s.rotation++;
    // A throw due on a shockwave's slot takes the next one.
    if (s.throwIn > 1 || kind === 'throw') s.throwIn--;
    if (kind === 'melee') {
      melee(c);
      s.nextAttack = c.now + period();
    } else if (kind === 'throw') {
      throwRock(c);
      s.nextAttack = c.now + period();
    } else {
      s.nextAttack = shockwave(c) + SHOCKWAVE.afterLanding;
    }
    const first = s.phasesStarted === 0 ? FIRST_ROCKFALL.start : FIRST_ROCKFALL.afterPhase;
    if (s.stretch === first.attack) at(c, c.now + first.ticks, (cc) => rockfall(cc), true);
    if (s.attacks === BABOON.firstAfter || (s.attacks > BABOON.firstAfter && (s.attacks - BABOON.firstAfter) % BABOON.every === 0))
      at(c, c.now + 1, summon, true);
  }

  // ---- boulder phases ----

  function jump(c: EncounterContext): void {
    s.jumpAt = -1;
    s.gen++;
    s.phasesStarted++;
    s.secondDue = false;
    s.lastStomp = false;
    s.stompArmed = false;
    // The phase drops a due rockfall or throw; the next stretch starts its own [REC].
    s.stretch = 0;
    s.throwIn = 0;
    s.rockfallOnSwing = false;
    const gap = settings.dash ? PHASE.dashGap : PHASE.gap;
    s.phase = {
      jump: c.now, firstSlam: c.now + PHASE.firstSlam, gap, end: c.now + PHASE.firstSlam + PHASE.slams * gap,
      slams: 0, endAt: -1, lastLane: -1,
    };
    c.faceAngle(boss, 512);
    c.playSeq(bossRef, SEQ.jump);
    c.forceMoveNpc(boss, BOSS_TILE, 0, 30);
    at(c, c.now + PHASE.screamAfterJump, scream);
  }

  function scream(c: EncounterContext): void {
    if (boss.dead) return;
    c.transformNpc(boss, { npcId: NPC.babaRolling, standSeq: SEQ.rollingStand });
    s.form = 'rolling';
    c.message(SCREAM_MESSAGE);
    c.sound(SOUND.scream);
    for (const r of [...s.rubble]) removeRubble(c, r);
    const p = player().tile;
    const ly = p.y - BASE_Y;
    if (settings.gap && ly >= KNOCK.pitRows[0] && ly <= KNOCK.pitRows[1] && p.x - BASE_X < KNOCK.safeColumn) {
      c.killPlayer('Ba-Ba knocked you into the pit.');
      return;
    }
    c.placePlayer(local(KNOCK.column, ly));
    c.holdPlayer(c.now + PHASE.stunTicks, true);
    c.playSeq(PLAYER, SEQ.playerFlyback);
    c.spotAnim(PLAYER, SPOT.stunned, 124);
  }

  function slam(c: EncounterContext, ph: Phase): void {
    ph.slams++;
    c.playSeq(bossRef, SEQ.slam);
    c.sound(SOUND.slamA);
    c.sound(SOUND.slamB, SOUND_DELAY.slamB);
    // One cracked boulder a row: the first in the middle three lanes, then within two lanes of the last [W].
    const lane = ph.lastLane < 0 ? 1 + roll(3) : Math.max(0, Math.min(LANES.length - 1, ph.lastLane - 2 + roll(5)));
    ph.lastLane = lane;
    const src = local(SLAM.src.x, SLAM.src.y);
    for (const y of LANES)
      c.projectileToTile({
        spotAnimId: SPOT.slamBoulder, source: bossRef, sourceTile: src, targetTile: local(SLAM.dstX, y), startCycle: SLAM.startCycle,
        endCycle: SLAM.endCycle, startHeight: SLAM.startHeight, endHeight: SLAM.endHeight, slope: SLAM.slope, progress: 0,
      });
    at(c, c.now + SLAM.spawnAfter, (cc) => {
      if (boss.dead) return;
      LANES.forEach((y, i) => {
        const npc = cc.spawnNpc(boulderSpawn(local(BOULDER_SPAWN_X, y), i === lane, path));
        s.boulders.push({ npc, weak: i === lane, diedAt: -1 });
      });
    });
  }

  function endPhase(c: EncounterContext, ph: Phase): void {
    const byMelee = ph.endAt === c.now;
    s.phase = null;
    s.lastEnd = c.now;
    c.playSeq(bossRef, SEQ.phaseEnd);
    const last = s.phasesStarted >= 2;
    at(c, c.now + 1, (cc) => {
      if (boss.dead || s.phase) return;
      cc.transformNpc(boss, last
        ? { npcId: NPC.babaLast, standSeq: SEQ.stand, combat: bossCombat(settings, true) }
        : { npcId: NPC.baba, standSeq: SEQ.stand });
      s.form = last ? 'last' : 'normal';
    });
    s.nextAttack = c.now + (byMelee ? PHASE.meleeEndAttack : PHASE.endAttack);
    if (s.phasesStarted === 1 && (s.secondDue || boss.hp * 3 <= boss.maxHp)) s.jumpAt = c.now + PHASE.rejumpAfterEnd;
  }

  function phaseTick(c: EncounterContext, ph: Phase): void {
    if (c.now === ph.endAt || c.now >= ph.end) {
      endPhase(c, ph);
      return;
    }
    if (ph.slams < PHASE.slams && c.now >= ph.firstSlam && (c.now - ph.firstSlam) % ph.gap === 0) slam(c, ph);
  }

  // ---- boulders ----

  function rollBoulder(c: EncounterContext, b: Boulder): void {
    const n = b.npc;
    if (n.dead) {
      if (c.now >= b.diedAt + 1) {
        c.despawnNpc(n);
        s.boulders.splice(s.boulders.indexOf(b), 1);
      }
      return;
    }
    if (c.now === n.spawnTick) return;
    // It knocks from the footprint it stood on last tick, before it rolls; the first roll from the tile it rolls onto.
    knock(c, n, Math.min(n.tile.x, BASE_X + BOULDER_SPAWN_X - 1));
    if (n.tile.x <= BASE_X + BOULDER_END_X) {
      c.despawnNpc(n);
      s.boulders.splice(s.boulders.indexOf(b), 1);
      return;
    }
    const to = { x: n.tile.x - 1, y: n.tile.y, plane: n.tile.plane };
    c.forceMoveNpc(n, to, 0, 30);
    c.playSeq(refOf(n), SEQ.boulderRoll);
    for (const r of [...s.rubble]) if (r.tiles.some((t) => inFoot(n, t))) removeRubble(c, r);
    for (const bb of s.baboons) if (bb.diedAt < 0 && inFoot(n, bb.npc.tile)) c.damageNpc(bb.npc, bb.npc.hp, refOf(n));
  }

  /** Throws the player on a 3x3 boulder footprint at column x0 west, then hits a tick later. */
  function knock(c: EncounterContext, n: NpcState, x0: number): void {
    const p = player().tile;
    if (player().dead || p.x < x0 || p.x > x0 + 2 || p.y < n.tile.y || p.y > n.tile.y + 2) return;
    // Busy through the next tick: a second boulder cannot knock them again meanwhile (UNVERIFIED).
    if (c.now - s.lastKnock < 2) return;
    s.lastKnock = c.now;
    const nx = p.x - (settings.dash ? BOULDER_KNOCK_DASH : BOULDER_KNOCK);
    const ly = p.y - BASE_Y;
    if (settings.gap && nx < BASE_X + KNOCK.column && ly >= KNOCK.pitRows[0] && ly <= KNOCK.pitRows[1]) {
      c.killPlayer('A boulder knocked you into the pit.');
      return;
    }
    c.placePlayer({ x: Math.max(BASE_X + KNOCK.column, nx), y: p.y, plane: p.plane });
    c.playSeq(PLAYER, SEQ.playerKnockdown, 20);
    c.sound(SOUND.knock);
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'typeless', maxHit: max(MAX.boulder), prayerTick: c.now + 1, applyTick: c.now + 1,
      accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Boulder',
    });
  }

  // ---- baboons and sarcophagi ----

  function freeTile(): Tile | null {
    for (let tries = 0; tries < 40; tries++) {
      const th = BABOON.throneTiles[roll(BABOON.throneTiles.length)]!;
      const t = R() < BABOON.throneShare ? local(th[0], th[1]) : local(ARENA.x0 + roll(ARENA.x1 - ARENA.x0 + 1), ARENA.y0 + roll(ARENA.y1 - ARENA.y0 + 1));
      const p = player().tile;
      if (!inFoot(boss, t) && !rubbleAt(t) && !(t.x === p.x && t.y === p.y)) return t;
    }
    return null;
  }

  function summon(c: EncounterContext): void {
    if (!active() || s.phase) return;
    for (let i = 0; i < BABOON.count; i++) {
      const t = freeTile();
      if (!t) continue;
      const npc = c.spawnNpc(baboonSpawn(t));
      c.playSeq(refOf(npc), SEQ.baboonSpawn);
      c.setTarget(npc, PLAYER);
      // The first one goes for the nearest closed sarcophagus [W, REC].
      let coffin = -1;
      if (i === 0) {
        let best = Infinity;
        coffins.forEach((cf, j) => {
          const d = Math.max(Math.abs(cf.tile.x - t.x), Math.abs(cf.tile.y - t.y));
          if (!cf.open && d < best) {
            best = d;
            coffin = j;
          }
        });
      }
      s.baboons.push({ npc, spawned: c.now, coffin, next: c.now + BABOON.firstAttack, diedAt: -1 });
    }
  }

  function baboonTick(c: EncounterContext, b: Baboon): void {
    const n = b.npc;
    if (n.dead) {
      if (c.now >= b.diedAt + BABOON.despawn) {
        c.despawnNpc(n);
        s.baboons.splice(s.baboons.indexOf(b), 1);
      }
      return;
    }
    if (c.now < b.spawned + BABOON.firstAttack || player().dead) return;
    const cf = b.coffin >= 0 ? coffins[b.coffin]! : null;
    if (cf && !cf.open) {
      const front = { x: cf.tile.x, y: cf.tile.y + (cf.north ? -1 : 1), plane: cf.tile.plane };
      if (n.tile.x !== front.x || n.tile.y !== front.y) {
        c.stepToward(n, front);
        return;
      }
      if (c.now < b.next) return;
      c.faceTile(n, cf.tile);
      c.playSeq(refOf(n), SEQ.baboonMelee);
      c.damageNpc(cf.npc, Math.min(BABOON.coffinDamage, cf.npc.hp), refOf(n));
      b.next = c.now + BABOON.coffinPeriod;
      if (cf.npc.hp <= 0) openCoffin(c, cf);
      return;
    }
    const dist = c.world.distance(areaOf(n), playerArea());
    if (dist > BABOON.range || dist === 0) {
      c.stepToward(n, player().tile);
      return;
    }
    if (c.now < b.next) return;
    c.face(n, PLAYER);
    c.playSeq(refOf(n), SEQ.baboonRanged);
    c.soundAt(n.tile, SOUND.baboonShot, AREA.baboonShot);
    const end = BABOON.shot.baseCycle + BABOON.shot.perTile * dist;
    c.projectile({
      spotAnimId: SPOT.baboonShot, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: BABOON.shot.startCycle, endCycle: end,
      startHeight: BABOON.shot.height, endHeight: BABOON.shot.height, slope: BABOON.shot.slope, progress: BABOON.shot.progress,
    });
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'ranged', maxHit: max(MAX.baboon), prayerTick: c.now, applyTick: c.now + Math.ceil(end / 30),
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Baboon',
    });
    b.next = c.now + BABOON.period;
  }

  function openCoffin(c: EncounterContext, cf: Coffin): void {
    if (cf.open) return;
    cf.open = true;
    cf.nextVolley = c.now + COFFIN.firstVolley;
    c.addLoc({ id: LOC.coffinOpen, tile: cf.tile, shape: COFFIN_SHAPE, rotation: cf.north ? 1 : 3 });
    c.soundAt(cf.tile, SOUND.coffinOpen, AREA.coffinOpen);
  }

  function volley(c: EncounterContext, cf: Coffin): void {
    const shots = COFFIN.minShots + roll(COFFIN.maxShots - COFFIN.minShots + 1);
    const dir = cf.north ? -1 : 1;
    const land = c.now + COFFIN.flight / 30;
    for (let i = 0; i < shots; i++) {
      let target: Tile | null = null;
      for (let tries = 0; tries < 20 && !target; tries++) {
        const out = COFFIN.rowsOut[0] + roll(COFFIN.rowsOut[1] - COFFIN.rowsOut[0] + 1);
        const t = { x: cf.tile.x - out + roll(2 * out + 1), y: cf.tile.y + dir * out, plane: cf.tile.plane };
        if (inArena(t)) target = t;
      }
      if (!target) continue;
      const tt = target;
      c.mapAnim(cf.tile, SPOT.coffinLaunch, COFFIN.launchHeight);
      c.projectileToTile({
        spotAnimId: SPOT.skull, source: refOf(cf.npc), sourceTile: cf.tile, targetTile: tt, startCycle: 0, endCycle: COFFIN.flight,
        startHeight: SKULL.startHeight, endHeight: SKULL.endHeight, slope: SKULL.slope, progress: SKULL.progress,
      });
      at(c, land, (cc) => {
        cc.mapAnim(tt, SPOT.skullImpact, 0);
        cc.soundAt(tt, SOUND.skullLand, AREA.skullLand);
      });
      const faith = settings.faith ? Math.floor(Math.max(0, player().skills.prayer.base - player().prayerPoints) / FAITH_PER) : 0;
      c.queueHitIf({
        source: refOf(cf.npc), target: PLAYER, style: 'typeless', maxHit: max(MAX.skull) + faith, prayerTick: land, applyTick: land,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Sarcophagus blast',
      }, () => player().tile.x !== tt.x || player().tile.y !== tt.y);
    }
    c.soundAt(cf.tile, SOUND.skullLaunch, AREA.skullLaunch, 51);
    cf.nextVolley = c.now + COFFIN.volleyEvery;
  }

  function dropPeels(c: EncounterContext, n: NpcState): void {
    const t0 = n.tile;
    const around = [[0, 0], [0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => ({ x: t0.x + dx!, y: t0.y + dy!, plane: t0.plane })).filter(inArena);
    const picks = [around[0]!, around[1 + roll(around.length - 1)]!].filter(Boolean);
    for (const t of picks) {
      if (s.peels.has(key(t))) continue;
      s.peels.set(key(t), t);
      c.addLoc({ id: LOC.banana, tile: t, shape: 10, rotation: roll(4) });
    }
  }

  function clearRoom(c: EncounterContext): void {
    for (const r of [...s.rubble]) removeRubble(c, r);
    for (const b of s.boulders) c.despawnNpc(b.npc);
    s.boulders.length = 0;
    for (const b of s.baboons) c.despawnNpc(b.npc);
    s.baboons.length = 0;
    for (const cf of coffins) cf.nextVolley = -1;
    for (const t of s.peels.values()) c.removeLoc(t, 10);
    s.peels.clear();
  }

  // ---- controllers ----

  const bossController: NpcController = {
    tick(n, c) {
      cur = c;
      if (n.dead) {
        if (c.now === s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      if (player().dead) return;
      if (s.phase) {
        phaseTick(c, s.phase);
        return;
      }
      if (s.jumpAt >= 0) {
        if (c.now >= s.jumpAt) jump(c);
        return;
      }
      const reach = c.world.inMeleeRange(areaOf(n), playerArea());
      if (!under() && !reach && c.now >= s.busyUntil) {
        for (let i = 0; i < ATTACK.stepsPerTick; i++) {
          if (c.world.inMeleeRange(areaOf(n), playerArea()) || under()) break;
          c.stepToward(n, player().tile);
        }
      }
      if (c.now >= s.nextAttack && c.now >= s.busyUntil) attack(c);
    },
    onHit(n, _d, _before, c) {
      cur = c;
      if (n.dead) return;
      if (s.phase || s.jumpAt >= 0) {
        if (s.phasesStarted === 1 && n.hp * 3 <= n.maxHp) s.secondDue = true;
        return;
      }
      if ((s.phasesStarted === 0 && n.hp * 3 <= n.maxHp * 2) || (s.phasesStarted === 1 && n.hp * 3 <= n.maxHp))
        s.jumpAt = c.now + PHASE.jumpDelay;
    },
    modifyIncoming(n, hit, c) {
      let d = hit.damage;
      // She cannot die before her second boulder phase has started [REC 844, 3429, 3431: hitpoints held at 1].
      if (s.phasesStarted < 2) d = Math.min(d, n.hp - 1);
      // A melee hit ends a boulder phase the next tick [W; REC].
      if (s.phase && hit.style === 'melee' && s.phase.endAt < 0) s.phase.endAt = c.now + 1;
      return Math.max(0, d);
    },
    onDeath(_n, c) {
      cur = c;
      s.deathTick = c.now;
      s.phase = null;
      s.jumpAt = -1;
      s.gen++;
      c.playSeq(bossRef, SEQ.death);
      clearRoom(c);
    },
  };

  const boulderController: NpcController = {
    tick(n, c) {
      cur = c;
      const b = s.boulders.find((x) => x.npc.index === n.index);
      if (b) rollBoulder(c, b);
    },
    // The cracked boulder takes a max hit whatever the roll [W]: it breaks on any hit.
    modifyIncoming(n, hit) {
      const b = s.boulders.find((x) => x.npc.index === n.index);
      return b?.weak && hit.source.kind === 'player' ? n.hp : hit.damage;
    },
    onDeath(n, c) {
      const b = s.boulders.find((x) => x.npc.index === n.index);
      if (b) b.diedAt = c.now;
    },
  };

  const baboonController: NpcController = {
    tick(n, c) {
      cur = c;
      const b = s.baboons.find((x) => x.npc.index === n.index);
      if (b) baboonTick(c, b);
    },
    // Player hits on baboons are max hits [W].
    modifyIncoming(n, hit) {
      return hit.source.kind === 'player' ? n.hp : hit.damage;
    },
    onDeath(n, c) {
      cur = c;
      const b = s.baboons.find((x) => x.npc.index === n.index);
      if (!b) return;
      b.diedAt = c.now;
      c.playSeq(refOf(n), SEQ.baboonDeath);
      if (settings.japes) dropPeels(c, n);
    },
  };

  // ---- practice ----

  function practice(id: string, c: EncounterContext): void {
    cur = c;
    if (boss.dead) return;
    const third = (k: number): number => Math.floor((boss.maxHp * k) / 3);
    switch (id) {
      case 'start':
        c.placePlayer(PLAYER_START);
        break;
      case 'rolling1':
        if (s.phase || s.phasesStarted > 0) break;
        c.setNpcHp(boss, third(2));
        s.jumpAt = c.now + PHASE.jumpDelay;
        break;
      case 'rolling2':
        if (s.phase || s.phasesStarted > 1) break;
        s.phasesStarted = 1;
        c.setNpcHp(boss, third(1));
        s.jumpAt = c.now + PHASE.jumpDelay;
        break;
      case 'last':
        if (s.phase) break;
        s.phasesStarted = 2;
        s.jumpAt = -1;
        c.setNpcHp(boss, Math.max(1, third(1) - 1));
        c.transformNpc(boss, { npcId: NPC.babaLast, standSeq: SEQ.stand, combat: bossCombat(settings, true) });
        s.form = 'last';
        break;
      case 'rockfall':
        rockfall(c);
        break;
      case 'throw':
        if (!s.phase) throwRock(c);
        break;
      case 'shockwave':
        if (!s.phase) s.nextAttack = shockwave(c) + SHOCKWAVE.afterLanding;
        break;
      case 'baboons':
        summon(c);
        break;
    }
  }

  return {
    settings,
    boss,
    state: {
      form: () => s.form,
      get nextAttack() { return s.nextAttack; },
      set nextAttack(v: number) { s.nextAttack = v; },
      get jumpAt() { return s.jumpAt; },
      set jumpAt(v: number) { s.jumpAt = v; },
      get phasesStarted() { return s.phasesStarted; },
      set phasesStarted(v: number) { s.phasesStarted = v; },
      phase: () => s.phase,
      rubble: s.rubble,
      boulders: s.boulders,
      baboons: s.baboons,
      coffins,
      peels: s.peels,
      get attacks() { return s.attacks; },
      set attacks(v: number) { s.attacks = v; },
      get rotation() { return s.rotation; },
      set rotation(v: number) { s.rotation = v; },
      get stretch() { return s.stretch; },
      set stretch(v: number) { s.stretch = v; },
      get throwIn() { return s.throwIn; },
      set throwIn(v: number) { s.throwIn = v; },
    },
    onTickStart(c) {
      cur = c;
      const due = queue.filter((q) => q.t <= c.now);
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i]!.t <= c.now) queue.splice(i, 1);
      for (const q of due) if (q.g < 0 || q.g === s.gen) q.fn(c);
      if (s.deathTick < 0) for (const cf of coffins) if (cf.open && cf.nextVolley >= 0 && c.now >= cf.nextVolley) volley(c, cf);
      const p = player().tile;
      const peel = s.peels.get(key(p));
      if (peel && !player().dead) {
        s.peels.delete(key(p));
        c.removeLoc(peel, 10);
        c.holdPlayer(c.now + PEEL.stun, true);
        hazard(c, 'Banana peel', MAX.peel, c.now, () => false, { minHit: 1 });
      }
    },
    controller(n) {
      if (n.index === boss.index) return bossController;
      if (n.spawn.npcId === NPC.boulder || n.spawn.npcId === NPC.boulderWeak) return boulderController;
      if (n.spawn.npcId === NPC.baboon) return baboonController;
      return undefined;
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 ? 'won' : 'running'),
    practice,
  };
}
