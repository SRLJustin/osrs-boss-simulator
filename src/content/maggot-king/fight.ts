// The running Maggot King fight (docs/bosses/maggot-king.md). He fights in rotations ended by a screech: far (y 39) he
// spits ranged or magic (bile on the floor), near (y 37, from 1000 hp) he head-slams; every screech throws carrion onto
// the floor and, from 1275 hp, a larva that heals him. Coordinates here are local to the map square (data.ts local()).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState } from '../../shared';
import {
  AFTER_SCREECH, BILE_TICKS, BURN_PERIOD, BURN_PULSES, BURN_STACKS, DEATH_TICKS, DEFENCE_RESTORED, DISTANT_SPEED, FAR_REACH, FAR_X, FAR_Y,
  FILL_HP, FINAL_HP, FIRE_SPELLS, FIRST_ATTACK, FIRST_SPEED, FLOOR, FRAGMENTS_PER_PILE, FRAGMENT_DAMAGE, FRAGMENT_TICKS, HALVES, KING_SIZE,
  LARVA_DEATH_TICKS, LARVA_EAST_X, LARVA_FLIGHT_TICKS, LARVA_HP, LARVA_LEECH_START, LARVA_SPAWN_Y, LARVA_WEST_X, LOC, LOC_SHAPE,
  MELEE_HP, MESSAGES, NEAR_X, NEAR_Y, PILES_PER_HALF, PILE_FROM_Y, PILE_MAX, PILE_TICKS, PLAYER_START, POISON_CONTACT, POISON_INTERVAL,
  PUNISH_BONUS, ROAR_WINDOW, ROTATION, ROTATION_WEIGHTS, SCREECH_DAMAGE, SCREECH_HURTS, SEQ, SLAM_BILES, SLAM_HOLD, SLAM_MAX, SLAM_PRAYED_MAX,
  SLAM_REACH, SLAM_SPEED, SLAM_TICKS,
  SLOW_SCREECH_HP, SOUND, SPIT_MAX, SPIT_POISON, SPIT_TICKS, SPOT, STANDARD_BOWS, STICKY_DAMAGE, THROW_TICK, kingCombat, kingSpawn,
  larvaSpawn, local, onFloor, tile, type Version,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_SOURCE: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (x: number, y: number): string => `${x},${y}`;

/** Option ids; absent = default so tests start plain. */
export const POISON_IMMUNE_OPTION = 'mkPoisonImmune';

export interface MaggotOptions {
  /** Serpentine helm and anti-venom+: spits and bile do not poison you (default on: every recorded player had it). */
  readonly poisonImmune: boolean;
}

export function readOptions(o: EncounterOptions): MaggotOptions {
  return { poisonImmune: o[POISON_IMMUNE_OPTION] !== false };
}

export type Floor = 'poison' | 'sticky' | 'carrion';
export type Phase = 'distant' | 'melee' | 'dead';
export type Movement = 'far' | 'near' | 'ascend';

export interface Larva {
  readonly npc: NpcState;
  readonly side: 'west' | 'east';
  readonly landsAt: number;
  readonly row: number;
  direction: number;
  tally: number;
  leechedAt: number | null;
  /** Shot with a standard bow while in the air: it dies when the shot lands. */
  shot: boolean;
  dying: boolean;
}

export interface MaggotState {
  phase: Phase;
  style: 'range' | 'magic';
  speed: number;
  attacksLeft: number;
  nextAt: number;
  final: boolean;
  filled: boolean;
  movement: Movement;
  screechAt: number | null;
  slam: { readonly tiles: readonly (readonly [number, number])[]; readonly landsAt: number } | null;
  /** A far rotation has been fought: the next far one takes the other style. */
  wentFar: boolean;
  nextSide: 'west' | 'east';
  larvaCount: number;
  boss: NpcState | null;
  floor: Map<string, Floor>;
  larvae: Larva[];
  /** Tick of the player's last attack on him. */
  lastHitAt: number | null;
  /** Tick of a melee attack on the slam's landing tick: the next melee hit that lands is boosted. */
  punishAt: number | null;
  /** Ticks of fire casts not yet landed. */
  fireCasts: number[];
  /** The last piles thrown (local tiles). */
  piles: [number, number][];
  burn: { pulses: number }[];
  burnNext: number;
  poison: { severity: number; next: number } | null;
  deathTick: number;
  finished: boolean;
  log: { tick: number; what: string; n?: number }[];
}

export type MaggotKingInstance = EncounterInstance & { readonly state: MaggotState; readonly opts: MaggotOptions };

const clamp = (v: number, r: { readonly min: number; readonly max: number }): number => Math.max(r.min, Math.min(r.max, v));
const poisonDamage = (severity: number): number => Math.floor((severity + 4) / 5);
const PROTECTIONS = ['protect_from_melee', 'protect_from_missiles', 'protect_from_magic'] as const;
const neighbours = (x: number, y: number): [number, number][] =>
  [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([dx, dy]) => [x + dx!, y + dy!] as [number, number]);

/** Standard ranged weapon (a bow with arrows): by id, else by the cache name when loaded. */
function standardBow(c: EncounterContext): boolean {
  const id = c.world.player.equipment.weapon?.id;
  if (id === undefined) return false;
  if (STANDARD_BOWS.has(id)) return true;
  const name = c.assets.obj(id)?.name ?? '';
  return /bow/i.test(name) && !/crossbow|c'bow/i.test(name);
}

export function createFight(ctx: EncounterContext): MaggotKingInstance {
  const opts = readOptions(ctx.options);
  const s: MaggotState = {
    phase: 'distant', style: 'range', speed: FIRST_SPEED, attacksLeft: 0, nextAt: ctx.now + FIRST_ATTACK, final: false, filled: false,
    movement: 'far', screechAt: null, slam: null, wentFar: true, nextSide: 'west', larvaCount: 0, boss: null, floor: new Map(), larvae: [],
    lastHitAt: null, punishAt: null, fireCasts: [], piles: [], burn: [], burnNext: Infinity, poison: null, deathTick: -1, finished: false, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (t: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick: t, run });
  const rng = (c: EncounterContext) => c.world.rng;
  const randInt = (c: EncounterContext, lo: number, hi: number): number => lo + rng(c).int(hi - lo);
  const takeRandom = <T>(c: EncounterContext, list: T[]): T => list.splice(rng(c).int(list.length - 1), 1)[0]!;
  const alive = (): boolean => s.phase !== 'dead' && !!s.boss && !s.boss.dead;
  const pos = (c: EncounterContext): [number, number] => local(c.world.player.tile);
  const bossMid = (b: NpcState): number => local(b.tile)[0] + (KING_SIZE >> 1);
  /** 4..7 attacks, weighted as recorded (data.ts ROTATION_WEIGHTS). */
  const rotationLength = (c: EncounterContext): number => {
    let roll = rng(c).int(ROTATION_WEIGHTS.reduce((a, b) => a + b, 0) - 1);
    for (let i = 0; i < ROTATION_WEIGHTS.length; i++) {
      if (roll < ROTATION_WEIGHTS[i]!) return ROTATION.min + i;
      roll -= ROTATION_WEIGHTS[i]!;
    }
    return ROTATION.max;
  };
  const log = (c: EncounterContext, what: string, n?: number): void => void s.log.push({ tick: c.now, what, ...(n !== undefined ? { n } : {}) });

  ctx.placePlayer(PLAYER_START);
  s.boss = ctx.spawnNpc(kingSpawn());
  ctx.faceAngle(s.boss, 0, true);
  s.attacksLeft = rotationLength(ctx);

  /** A hit on the player that is not prayed or rolled: exact range, damage taken at the tick it is read. */
  const flat = (c: EncounterContext, label: string, range: readonly [number, number], splat: 'damage' | 'poison' = 'damage', source: ActorRef = s.boss ? refOf(s.boss) : NO_SOURCE): void => {
    c.queueHit({
      source, target: PLAYER, style: 'typeless', minHit: range[0], maxHit: range[1], prayerTick: c.now, applyTick: c.now, accuracy: 'always',
      blockedByPrayer: false, capped: true, label, splat,
    });
  };

  // ---- floor ----

  const lay = (c: EncounterContext, x: number, y: number, what: Floor): void => {
    s.floor.set(key(x, y), what);
    const id = what === 'poison' ? LOC.poisonBile : what === 'sticky' ? LOC.stickyBile : LOC.carrion;
    c.addLoc({ id, tile: tile(x, y), shape: LOC_SHAPE, rotation: (x * 7 + y) % 4 });
  };
  const clearTile = (c: EncounterContext, x: number, y: number): void => {
    if (s.floor.delete(key(x, y))) c.removeLoc(tile(x, y), LOC_SHAPE);
  };
  const clearFloor = (c: EncounterContext): void => {
    for (const k of [...s.floor.keys()]) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      clearTile(c, x, y);
    }
  };

  // ---- poison (the spit's, and the bile's when not immune) ----

  const poisonPlayer = (c: EncounterContext, severity: number): void => {
    if (opts.poisonImmune) return;
    if (s.poison && poisonDamage(s.poison.severity) > poisonDamage(severity)) return;
    s.poison = { severity, next: s.poison ? s.poison.next : c.now + POISON_INTERVAL };
  };
  const poisonTick = (c: EncounterContext): void => {
    const p = s.poison;
    if (!p || c.now < p.next || c.world.player.dead) return;
    const d = poisonDamage(p.severity);
    flat(c, 'Poison', [d, d], 'poison');
    p.severity--;
    p.next = c.now + POISON_INTERVAL;
    if (p.severity <= 0) s.poison = null;
  };

  /** After the player has moved (seen at the next tick's start): bile underfoot is used up. */
  const stepFloor = (c: EncounterContext): void => {
    const p = c.world.player;
    if (p.dead || !alive()) return;
    const [x, y] = pos(c);
    const what = s.floor.get(key(x, y));
    if (what !== 'poison' && what !== 'sticky') return;
    clearTile(c, x, y);
    if (what === 'poison') {
      flat(c, 'Poisonous bile', POISON_CONTACT, 'poison');
      if (opts.poisonImmune) c.message(MESSAGES.poisonErodes);
      else poisonPlayer(c, SPIT_POISON);
    } else {
      flat(c, 'Sticky bile', STICKY_DAMAGE);
      c.message(MESSAGES.sticky);
    }
  };

  // ---- his stats: Far / Nearby / Roaring, burn and the crush punish ----

  const screeching = (c: EncounterContext, w: readonly [number, number] = ROAR_WINDOW): boolean =>
    s.screechAt !== null && c.now >= s.screechAt + w[0] && c.now <= s.screechAt + w[1];
  const isSlamTick = (t: number): boolean => s.slam !== null && s.slam.landsAt === t;

  const updateStats = (c: EncounterContext): void => {
    const boss = s.boss!;
    const version: Version = screeching(c) ? 'Roaring' : local(boss.tile)[1] === NEAR_Y ? 'Nearby' : 'Far';
    const next = kingCombat(version, { burnStacks: s.burn.length, crushPunish: isSlamTick(c.now) });
    // The engine has no command for an npc's stats: its own copy of the spawn is swapped (docs/bosses/maggot-king.md 12).
    Object.assign(boss.spawn, { combat: next });
    if (version === 'Roaring') Object.assign(boss, { defence: Math.min(boss.defence, next.defence) });
  };

  // ---- burn from fire spells ----

  const burnTick = (c: EncounterContext): void => {
    if (s.burn.length === 0 || c.now < s.burnNext || !alive()) return;
    c.damageNpc(s.boss!, s.burn.length, PLAYER);
    s.burn = s.burn.map((b) => ({ pulses: b.pulses - 1 })).filter((b) => b.pulses > 0);
    s.burnNext = c.now + BURN_PERIOD;
  };
  const addBurn = (c: EncounterContext): void => {
    if (s.burn.length >= BURN_STACKS) return;
    if (s.burn.length === 0) s.burnNext = c.now + BURN_PERIOD;
    s.burn.push({ pulses: BURN_PULSES });
  };

  // ---- his movement ----

  /** The player stands in his slam's three columns. */
  const covered = (boss: NpcState, c: EncounterContext): boolean => Math.abs(pos(c)[0] - bossMid(boss)) <= SLAM_REACH;

  const moveBoss = (boss: NpcState, c: EncounterContext): void => {
    const p = pos(c);
    const [x, y] = local(boss.tile);
    // Between slams he holds still, then steps only while the player is off his three columns (R: 110 slams).
    if (s.movement === 'near' && s.slam) {
      if (c.now - (s.slam.landsAt - SLAM_TICKS) <= SLAM_HOLD) return;
      if (covered(boss, c)) return;
    }
    let target: [number, number];
    if (s.movement === 'near') target = [clamp(p[0] - (KING_SIZE >> 1), NEAR_X), NEAR_Y];
    else if (s.movement === 'ascend') target = [clamp(x, FAR_X), FAR_Y];
    else {
      const middle = x + (KING_SIZE >> 1);
      let wanted = x;
      if (p[0] > middle + FAR_REACH) wanted = p[0] - FAR_REACH - (KING_SIZE >> 1);
      else if (p[0] < middle - FAR_REACH) wanted = p[0] + FAR_REACH - (KING_SIZE >> 1);
      target = [clamp(wanted, FAR_X), FAR_Y];
    }
    if (s.movement === 'ascend' && y === FAR_Y) s.movement = 'far';
    const step: [number, number] = [x + Math.sign(target[0] - x), y + Math.sign(target[1] - y)];
    if (step[0] === x && step[1] === y) return;
    c.moveNpc(boss, tile(step[0], step[1]), 'walk');
    c.faceAngle(boss, 0, true);
  };

  // ---- spits ----

  const spit = (c: EncounterContext, boss: NpcState): void => {
    const style = s.style;
    const p = c.world.player;
    const spot = style === 'range' ? SPOT.rangedSpit : SPOT.magicSpit;
    c.playSeq(refOf(boss), style === 'range' ? SEQ.ranged : SEQ.magic);
    // R t28: starts 45 cycles in, 60 to land, 260 -> 100 high, slope 5, start offset 370.
    c.projectile({
      spotAnimId: spot, source: refOf(boss), sourceTile: boss.tile, target: PLAYER, startCycle: 45, endCycle: 60, startHeight: 260, endHeight: 100,
      slope: 5, progress: 370,
    });
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: style === 'range' ? 'ranged' : 'magic', maxHit: SPIT_MAX, prayerTick: c.now + SPIT_TICKS,
      applyTick: c.now + SPIT_TICKS, accuracy: 'roll', blockedByPrayer: true, capped: true, label: style === 'range' ? 'Maggot King ranged' : 'Maggot King magic',
    });
    c.soundAt(p.tile, style === 'range' ? SOUND.spitRange : SOUND.spitMagic, 1, 60);
    c.spotAnim(PLAYER, SPOT.spitImpact, 0, 60);
    // R t109, t1576: poisoned on the cast tick, through Protect from Missiles.
    if (style === 'range') poisonPlayer(c, SPIT_POISON);
    log(c, style === 'range' ? 'spitRange' : 'spitMagic');
    // The splash centres on the tile the player stands on as it lands (R: 171 of 171), not the one it was aimed at.
    at(c.now + SPIT_TICKS, (cc) => {
      const [x, y] = pos(cc);
      if (onFloor(x, y)) splash(cc, x, y, style === 'range' ? 'poison' : 'sticky', spot);
    });
  };

  /** The tile and two of its neighbours on the floor get bile BILE_TICKS later (O). */
  const splash = (c: EncounterContext, x: number, y: number, kind: 'poison' | 'sticky', spot: number): void => {
    const around = neighbours(x, y).filter(([nx, ny]) => onFloor(nx, ny));
    const tiles: [number, number][] = [[x, y]];
    while (tiles.length < 3 && around.length) tiles.push(takeRandom(c, around));
    for (const [tx, ty] of tiles) {
      c.mapAnim(tile(tx, ty), SPOT.splat, 12);
      // R t30: the drops fall 100 high to the floor over 90 cycles, slope 50.
      c.projectileToTile({
        spotAnimId: spot, source: NO_SOURCE, sourceTile: tile(x, y), targetTile: tile(tx, ty), startCycle: 0, endCycle: 90, startHeight: 100, endHeight: 0,
        slope: 50, progress: 0,
      });
    }
    at(c.now + BILE_TICKS, (cc) => {
      for (const [tx, ty] of tiles) {
        lay(cc, tx, ty, kind);
        cc.soundAt(tile(tx, ty), SOUND.lands, 2, 3 + ((tx + 2 * ty) % 3));
      }
    });
  };

  // ---- head slam ----

  const headSlam = (c: EncounterContext, boss: NpcState): void => {
    const mid = bossMid(boss);
    const tiles: [number, number][] = [];
    for (let x = mid - 1; x <= mid + 1; x++) for (let y = FLOOR.minY; y <= FLOOR.maxY; y++) if (onFloor(x, y)) tiles.push([x, y]);
    const landsAt = c.now + SLAM_TICKS;
    s.slam = { tiles, landsAt };
    c.playSeq(refOf(boss), SEQ.slam);
    const pool = [...tiles];
    const chosen: [number, number][] = [];
    while (chosen.length < SLAM_BILES && pool.length) chosen.push(takeRandom(c, pool));
    // O 152 of 152: the three biles of a slam are of one kind.
    const kind: 'poison' | 'sticky' = rng(c).next() < 0.5 ? 'poison' : 'sticky';
    for (const [tx, ty] of tiles) c.mapAnim(tile(tx, ty), SPOT.debris, 12);
    for (const [tx, ty] of chosen) {
      // O: the biles fly from him, 50 high to the floor in 60 cycles, slope 10.
      c.projectileToTile({
        spotAnimId: kind === 'poison' ? SPOT.rangedSpit : SPOT.magicSpit, source: refOf(boss), sourceTile: tile(mid, local(boss.tile)[1] + (KING_SIZE >> 1)),
        targetTile: tile(tx, ty), startCycle: 0, endCycle: 60, startHeight: 50, endHeight: 0, slope: 10, progress: 0,
      });
    }
    log(c, 'slam');
    // The prayer is read as it lands: Protect from Melee caps it at 35 (W).
    c.queueHitIf({
      source: refOf(boss), target: PLAYER, style: 'melee', maxHit: SLAM_MAX, prayed: { minHit: 0, maxHit: SLAM_PRAYED_MAX }, prayerTick: landsAt, applyTick: landsAt,
      accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Maggot King slam',
    }, () => {
      const [x, y] = pos(c);
      return c.world.player.dead || !tiles.some(([tx, ty]) => tx === x && ty === y);
    });
    at(landsAt, (cc) => {
      for (const [tx, ty] of tiles) cc.mapAnim(tile(tx, ty), SPOT.slamImpact, 0);
      for (const [tx, ty] of chosen) lay(cc, tx, ty, kind === 'poison' ? 'poison' : 'sticky');
    });
  };

  // ---- screech, carrion, larvae ----

  const screech = (c: EncounterContext, boss: NpcState): void => {
    const hp = boss.hp;
    const wasMelee = s.phase === 'melee';
    let next: Phase = 'distant';
    // Once below a fifth he stays near; W: he "stops retreating" (O: whatever larvae heal him).
    if (s.final || hp <= FINAL_HP) {
      next = 'melee';
      s.final = true;
    } else if (hp <= MELEE_HP && !wasMelee) next = 'melee';
    const fill = !s.filled && hp <= FILL_HP;
    if (fill) s.filled = true;
    const larva = !fill && hp <= LARVA_HP;
    // O 59 of 59: far rotations take turns, ranged first, whatever near ones come between.
    if (next === 'distant') {
      if (s.wentFar) s.style = s.style === 'range' ? 'magic' : 'range';
      s.wentFar = true;
    }
    s.screechAt = c.now;
    s.phase = next;
    s.speed = next === 'melee' ? SLAM_SPEED : DISTANT_SPEED;
    s.attacksLeft = rotationLength(c);
    s.nextAt = c.now + (hp >= SLOW_SCREECH_HP ? AFTER_SCREECH.high : AFTER_SCREECH.low);
    s.slam = null;
    if (wasMelee) s.movement = 'near';
    c.playSeq(refOf(boss), SEQ.screech);
    c.spotAnim(refOf(boss), SPOT.screech, 0, 10);
    log(c, 'screech', hp);
    // A protection prayer up on these ticks is hurt (O), and half the damage drains Prayer (onPlayerHit).
    for (const k of SCREECH_HURTS) {
      c.queueHitIf({
        source: refOf(boss), target: PLAYER, style: 'typeless', minHit: SCREECH_DAMAGE[0], maxHit: SCREECH_DAMAGE[1], prayerTick: c.now + k, applyTick: c.now + k,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Maggot King screech',
      }, () => !alive() || !PROTECTIONS.some((p) => c.world.player.prayers.has(p)));
    }
    at(c.now + THROW_TICK, (cc) => {
      s.movement = next === 'melee' ? 'near' : wasMelee ? 'ascend' : 'far';
      if (!alive()) return;
      cc.spotAnim(refOf(s.boss!), SPOT.roar, 0, 15);
      throwCarrion(cc);
      if (fill) fillLarvae(cc);
      else if (larva) launchOne(cc);
    });
    // W: drained Defence is restored after a screech; the halved level goes with it.
    at(c.now + DEFENCE_RESTORED, () => {
      if (s.boss && !s.boss.dead) Object.assign(s.boss, { defence: kingCombat('Far').defence });
    });
  };

  /** Ten piles, five to a half: a shadow as each is thrown, 4 ticks later it lands (up to 25) and breaks into fragments (O). */
  const throwCarrion = (c: EncounterContext): void => {
    const taken = new Set<string>();
    const piles: [number, number][] = [];
    for (const [from, to] of HALVES) {
      for (let n = 0; n < PILES_PER_HALF; n++) {
        let x: number;
        let y: number;
        do {
          x = randInt(c, from, to);
          y = randInt(c, FLOOR.minY, FLOOR.maxY);
        } while (taken.has(key(x, y)));
        taken.add(key(x, y));
        piles.push([x, y]);
      }
    }
    for (const [x, y] of piles) {
      c.mapAnim(tile(x, y), SPOT.shadow, 12);
      c.projectileToTile({
        spotAnimId: SPOT.carrion, source: NO_SOURCE, sourceTile: tile(x + randInt(c, -1, 1), randInt(c, PILE_FROM_Y[0], PILE_FROM_Y[1])), targetTile: tile(x, y),
        startCycle: 0, endCycle: PILE_TICKS * 30, startHeight: 0, endHeight: 0, slope: 35, progress: 0,
      });
    }
    s.piles = piles;
    log(c, 'piles', piles.length);
    at(c.now + PILE_TICKS, (cc) => pilesLand(cc, piles));
  };

  const pilesLand = (c: EncounterContext, piles: readonly [number, number][]): void => {
    if (!alive()) return;
    const [px, py] = pos(c);
    if (!c.world.player.dead && piles.some(([x, y]) => x === px && y === py)) flat(c, 'Maggot King carrion', [0, PILE_MAX]);
    const taken = new Set<string>();
    const fragments: [number, number][] = [];
    for (const [x, y] of piles) {
      const around = neighbours(x, y).filter(([nx, ny]) => onFloor(nx, ny) && !taken.has(key(nx, ny)));
      for (let n = 0; n < FRAGMENTS_PER_PILE && around.length; n++) {
        const t = takeRandom(c, around);
        taken.add(key(t[0], t[1]));
        fragments.push(t);
        c.mapAnim(tile(t[0], t[1]), SPOT.debris, 12);
        c.projectileToTile({
          spotAnimId: SPOT.fragment, source: NO_SOURCE, sourceTile: tile(x, y), targetTile: tile(t[0], t[1]), startCycle: 0, endCycle: FRAGMENT_TICKS * 30,
          startHeight: 0, endHeight: 0, slope: 35, progress: 0,
        });
      }
      c.soundAt(tile(x, y), SOUND.pileBreaks, 2);
    }
    at(c.now + FRAGMENT_TICKS, (cc) => {
      const [qx, qy] = pos(cc);
      let struck = false;
      for (const [x, y] of fragments) {
        lay(cc, x, y, 'carrion');
        cc.soundAt(tile(x, y), SOUND.lands, 2, 3 + ((x + 2 * y) % 3));
        if (x === qx && y === qy) struck = true;
      }
      if (struck && !cc.world.player.dead && alive()) flat(cc, 'Maggot King carrion fragment', FRAGMENT_DAMAGE);
    });
  };

  const living = (): Larva[] => s.larvae.filter((l) => !l.npc.dead && !l.dying);
  const flying = (l: Larva, now: number): boolean => now < l.landsAt;

  const launch = (c: EncounterContext, x: number, side: 'west' | 'east', row: number): void => {
    const npc = c.spawnNpc(larvaSpawn(tile(x, LARVA_SPAWN_Y)));
    c.playSeq(refOf(npc), SEQ.larvaFlight);
    s.larvae.push({ npc, side, landsAt: c.now + LARVA_FLIGHT_TICKS, row, direction: 0, tally: 0, leechedAt: null, shot: false, dying: false });
    s.larvaCount++;
    log(c, 'larva', x);
  };
  /** One larva, west and east in turn, the first in the west (W, R t99: x 27, then 37). */
  const launchOne = (c: EncounterContext): void => {
    const side = s.nextSide;
    s.nextSide = side === 'west' ? 'east' : 'west';
    launch(c, side === 'west' ? LARVA_WEST_X : LARVA_EAST_X, side, FLOOR.minY + rng(c).int(FLOOR.maxY - FLOOR.minY));
  };
  /** Up to four in the room, two a side, each to a row of its own (W, R t243: four at x 26, 27, 37, 38). */
  const fillLarvae = (c: EncounterContext): void => {
    const here = living();
    const rows: number[] = [];
    for (let y = FLOOR.minY; y <= FLOOR.maxY; y++) rows.splice(rng(c).int(rows.length), 0, y);
    for (const [side, columns] of [['west', [LARVA_WEST_X, rng(c).next() < 0.5 ? 26 : 28]], ['east', [LARVA_EAST_X, rng(c).next() < 0.5 ? 36 : 38]]] as const) {
      const there = here.filter((l) => l.side === side).length;
      for (const x of columns.slice(0, Math.max(0, 2 - there))) launch(c, x, side, rows.shift()!);
    }
  };

  /** A larva's turn: south to its row, then along it, eating carrion (heals him 1) and stopping over the player. */
  const larvaTurn = (l: Larva, c: EncounterContext): void => {
    if (c.now <= l.npc.spawnTick) return; // R t99 -> t100: it first steps the tick after it appears
    const [x, y] = local(l.npc.tile);
    if (y > l.row) {
      c.moveNpc(l.npc, tile(x, y - 1), 'walk');
      return;
    }
    if (flying(l, c.now)) return;
    const [px, py] = pos(c);
    if (!c.world.player.dead && px === x && py === y) return;
    if (s.floor.get(key(x, y)) === 'carrion') {
      clearTile(c, x, y);
      if (alive()) c.heal(s.boss!, 1, true);
      c.mapAnim(tile(x, y), SPOT.eat, 0);
      return;
    }
    if (l.direction === 0) {
      // Towards the nearest carrion of its row, else the middle (O: 9 of 10 turned to the middle). UNVERIFIED.
      const row = [...s.floor].filter(([k, w]) => w === 'carrion' && k.split(',')[1] === String(y)).map(([k]) => Number(k.split(',')[0])).filter((cx) => cx !== x);
      l.direction = row.length
        ? Math.sign(row.reduce((best, cx) => (Math.abs(cx - x) < Math.abs(best - x) ? cx : best)) - x)
        : x <= (FLOOR.minX + FLOOR.maxX) >> 1 ? 1 : -1;
    }
    let next = x + l.direction;
    if (!onFloor(next, y)) {
      l.direction = -l.direction;
      next = x + l.direction;
    }
    c.moveNpc(l.npc, tile(next, y), 'walk');
  };

  /** Who stands under a landed larva: it leeches more each tick he stays, and he heals as much (W). */
  const leech = (c: EncounterContext): void => {
    const p = c.world.player;
    const [px, py] = pos(c);
    for (const l of living()) {
      const [x, y] = local(l.npc.tile);
      if (p.dead || flying(l, c.now) || px !== x || py !== y) {
        l.tally = 0;
        continue;
      }
      l.tally = l.leechedAt === c.now - 1 ? l.tally + 1 : LARVA_LEECH_START;
      l.leechedAt = c.now;
      flat(c, 'Ur-maggot larvae', [l.tally, l.tally], 'damage', refOf(l.npc));
      if (alive()) c.heal(s.boss!, l.tally, true);
    }
  };

  const killLarva = (l: Larva, c: EncounterContext): void => {
    if (l.dying) return;
    l.dying = true;
    c.sound(SOUND.larvaDies);
    c.playSeq(refOf(l.npc), SEQ.larvaDeath);
    at(c.now + LARVA_DEATH_TICKS, (cc) => cc.despawnNpc(l.npc));
  };

  // ---- his turn ----

  /** His attack this tick; true for a slam. A slam waits until the player is in its columns (he steps meanwhile). */
  const turn = (boss: NpcState, c: EncounterContext): boolean => {
    const p = c.world.player;
    if (!alive() || p.dead || c.now < s.nextAt) return false;
    if (s.attacksLeft <= 0) {
      screech(c, boss);
      return false;
    }
    if (s.phase === 'melee') {
      if (local(boss.tile)[1] !== NEAR_Y || !covered(boss, c)) return false;
      s.attacksLeft--;
      headSlam(c, boss);
      s.nextAt = c.now + SLAM_SPEED;
      return true;
    }
    s.attacksLeft--;
    spit(c, boss);
    s.nextAt = c.now + s.speed;
    return false;
  };

  const bossController: NpcController = {
    tick(boss, c) {
      if (!alive()) return;
      // Near he slams or steps, never both in one tick (R: a late slam comes the tick after his last step).
      if (s.phase === 'melee') {
        if (!turn(boss, c)) moveBoss(boss, c);
        return;
      }
      moveBoss(boss, c);
      turn(boss, c);
    },
    onHit(npc, _damage, _before, c) {
      c.sound(SOUND.hurt);
      void npc;
    },
    modifyIncoming(_npc, hit, c) {
      if (hit.source.kind !== 'player') return hit.damage;
      let dmg = hit.damage;
      if (hit.style === 'melee' && s.punishAt !== null && c.now <= s.punishAt + 2) {
        s.punishAt = null;
        dmg = Math.floor(dmg * PUNISH_BONUS);
      }
      if (hit.style === 'magic') {
        const cast = s.fireCasts.findIndex((t) => t >= c.now - 6);
        if (cast >= 0) {
          s.fireCasts.splice(0, cast + 1);
          if (dmg > 0) addBurn(c);
        }
      }
      return dmg;
    },
    onDeath(npc, c) {
      if (s.phase === 'dead') return;
      s.phase = 'dead';
      s.deathTick = c.now;
      schedule.length = 0;
      s.slam = null;
      s.burn = [];
      s.poison = null;
      c.playSeq(refOf(npc), SEQ.death);
      c.spotAnim(refOf(npc), SPOT.death, 0, 0);
      for (const l of living()) killLarva(l, c);
      log(c, 'death');
      // R: the floor goes with the death seq (4 of 6 kills; the other 2 a tick or two before it).
      clearFloor(c);
      at(c.now + DEATH_TICKS, (cc) => {
        cc.despawnNpc(npc);
        s.finished = true;
      });
    },
  };

  const larvaController: NpcController = {
    tick(npc, c) {
      const l = s.larvae.find((x) => x.npc === npc);
      if (!l || l.dying || npc.dead || !alive()) return;
      larvaTurn(l, c);
    },
    onHit(npc, _damage, _before, c) {
      c.sound(SOUND.larvaHit);
      void npc;
    },
    modifyIncoming(npc, hit) {
      const l = s.larvae.find((x) => x.npc === npc);
      // A standard ranged shot at a larva still in the air kills it, hit or miss (W).
      return l?.shot && hit.style === 'ranged' ? npc.hp : hit.damage;
    },
    onDeath(npc, c) {
      const l = s.larvae.find((x) => x.npc === npc);
      if (l) killLarva(l, c);
    },
  };

  /** Practice: set his hitpoints and take the next screech now (it picks the phase from them). */
  const jump = (c: EncounterContext, hp: number): void => {
    if (!alive()) return;
    c.setNpcHp(s.boss!, hp);
    s.attacksLeft = 0;
    s.nextAt = c.now;
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((ev) => ev.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      if (s.punishAt !== null && c.now > s.punishAt + 2) s.punishAt = null;
      if (!alive()) return;
      updateStats(c);
      burnTick(c);
      poisonTick(c);
      stepFloor(c);
      leech(c);
    },
    controller(npc) {
      if (s.boss && npc.index === s.boss.index) return bossController;
      return s.larvae.some((l) => l.npc === npc) ? larvaController : undefined;
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.finished ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'larvae') jump(c, LARVA_HP - 30);
      if (id === 'melee') jump(c, MELEE_HP - 20);
      if (id === 'fill') jump(c, FILL_HP - 10);
      if (id === 'final') jump(c, FINAL_HP - 5);
      if (id === 'screech' && alive()) {
        s.attacksLeft = 0;
        s.nextAt = c.now;
      }
    },
    onPlayerAttack(target, c, spell) {
      if (s.boss && target.index === s.boss.index) {
        s.lastHitAt = c.now;
        if (spell !== undefined && FIRE_SPELLS.has(spell)) s.fireCasts.push(c.now);
        // A weapon attack (not a cast) on the tick a slam lands: punished, and it costs the weapon no time (W, R: 24 swings at +2).
        if (spell === undefined && isSlamTick(c.now) && c.world.inMeleeRange({ ...c.world.player.tile, size: 1 }, { ...target.tile, size: KING_SIZE })) {
          s.punishAt = c.now;
          c.readyPlayerAttack();
        }
        return;
      }
      const l = s.larvae.find((x) => x.npc === target);
      if (l && flying(l, c.now) && standardBow(c)) l.shot = true;
    },
    onPlayerHit(damage, label, c) {
      // O: the screech drains Prayer by half the damage (9 of 18).
      if (label === 'Maggot King screech') {
        c.message(MESSAGES.screech);
        c.drainPrayer(Math.floor(damage / 2));
      }
      // R t1142, t2466: a slam that hits wears an immune player's poison immunity (the message); else it poisons.
      if (label === 'Maggot King slam' && damage > 0) {
        if (opts.poisonImmune) c.message(MESSAGES.poisonErodes);
        else poisonPlayer(c, SPIT_POISON);
      }
    },
  };
}
