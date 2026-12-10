// Venenatis (or Spindel) and her spiderlings in the lair (docs/bosses/venenatis.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  BOSS, CYCLE, DESPAWN_AFTER_DEATH, FIRST_ATTACK, FLIGHT, HIT_DELAY, IMPACT_HEIGHT, LING_AREA, LING_CAP, LING_COUNT, LING_DESPAWN,
  LING_LEAK_PERCENT, LING_MAX_BONUS, LING_MAX_HIT, LING_MESSAGE, LING_PRAYER, LING_SPEED, MAGIC_FROM, MAX_RANGE, MOVE_BOX, MOVE_EVERY,
  RUN_TILES, SEQ, SOUND, SPOT, WEB, WEB_INDEX, WEB_LOC, WEB_MESSAGE, WEB_MESSAGE_GAP, WEB_PRAYER, WEB_RADIUS, WEB_SOUND_RANGE,
  ATTACK_SPEED, bossSpawn, flightEnd, lingSpawn, moveWait, webFootprint, type Boss, type BossData,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them; the boss is the variant chooser's). */
export const BOSS_OPTION = 'venenatisBoss';
export const LINGS_OPTION = 'venenatisSpiderlings';

/** Hit labels (damage table, tests). */
export const LABEL = { melee: 'melee', ranged: 'ranged', magic: 'magic', web: 'Sticky web', bite: 'Spiderling' } as const;

export interface VenenatisOptions { readonly boss: Boss; readonly lings: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): VenenatisOptions {
  return { boss: o[BOSS_OPTION] === 'Spindel' ? 'Spindel' : 'Venenatis', lings: o[LINGS_OPTION] !== false };
}

export type AttackKind = 'melee' | 'ranged' | 'magic' | 'web' | 'bite';
export interface AttackLog { readonly tick: number; readonly who: number; readonly kind: AttackKind; readonly index: number; readonly lands: number }

export interface Web {
  readonly cast: number;
  readonly lands: number;
  readonly centre: Tile;
  /** Pieces placed when it landed (tiles off the floor get none). */
  pieces: { tile: Tile; id: number; rotation: number }[];
  /** Tiles that hurt ("x,y"). */
  hurt: Set<string>;
  lastMessage: number;
}

export interface VenenatisState {
  readonly data: BossData;
  boss: NpcState;
  lings: NpcState[];
  /** Index of her next attack in the 16-attack cycle. */
  index: number;
  nextAttack: number;
  /** Where she runs to and the tick the run started, or null. */
  run: { to: Tile; started: number } | null;
  attacks: AttackLog[];
  webs: Web[];
  /** Tick each npc index died. */
  deaths: Map<number, number>;
}

export interface VenenatisInstance extends EncounterInstance { readonly state: VenenatisState }

const area = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const sign = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const key = (t: Tile) => `${t.x},${t.y}`;
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const under = (n: NpcState, p: Tile) => p.x >= n.tile.x && p.x < n.tile.x + n.spawn.size && p.y >= n.tile.y && p.y < n.tile.y + n.spawn.size;
/** Her centre as the game sends projectiles from it: south-west tile + size / 2. */
const centre = (n: NpcState): Tile => ({ ...n.tile, x: n.tile.x + (n.spawn.size >> 1), y: n.tile.y + (n.spawn.size >> 1) });

export function createFight(ctx: EncounterContext): VenenatisInstance {
  const o = readOptions(ctx.options);
  const b = BOSS[o.boss];
  ctx.placePlayer(b.entry);
  const boss = ctx.spawnNpc(bossSpawn(b));
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  ctx.playSeq(refOf(boss), SEQ.spawn);
  const s: VenenatisState = {
    data: b, boss, lings: [], index: 0, nextAttack: ctx.now + FIRST_ATTACK, run: null, attacks: [], webs: [], deaths: new Map(),
  };
  let forceWeb = false;
  const lingNext = new Map<number, number>();
  const controllers = new Map<number, NpcController>();

  const open = (c: EncounterContext, x: number, y: number): boolean => {
    const a = { x, y, plane: b.spawn.plane, size: 1 };
    const m = c.world.collision;
    return m.canStep(a, 1, 0) || m.canStep(a, -1, 0) || m.canStep(a, 0, 1) || m.canStep(a, 0, -1);
  };
  const live = () => s.lings.filter((m) => !m.dead);

  function summon(c: EncounterContext): void {
    for (let i = 0; i < LING_COUNT && live().length < LING_CAP; i++) {
      const tile = {
        x: b.spawn.x + LING_AREA.dx0 + c.world.rng.int(LING_AREA.dx1 - LING_AREA.dx0),
        y: b.spawn.y + LING_AREA.dy0 + c.world.rng.int(LING_AREA.dy1 - LING_AREA.dy0),
        plane: b.spawn.plane,
      };
      const m = c.spawnNpc(lingSpawn(b, tile));
      c.setTarget(m, PLAYER);
      c.face(m, PLAYER);
      s.lings.push(m);
      lingNext.set(m.index, c.now + 1);
      controllers.set(m.index, lingController());
    }
  }

  /** Her hit: the max and the prayed leak scale with the spiderlings alive at the cast. */
  function bossHit(n: NpcState, c: EncounterContext, style: 'melee' | 'ranged' | 'magic', alive: number, applyTick: number, end: number): HitSpec {
    const maxHit = b.maxHit[style] + LING_MAX_BONUS * alive;
    const leak = Math.floor((maxHit * Math.min(100, alive * LING_LEAK_PERCENT)) / 100);
    return {
      source: refOf(n), target: PLAYER, style, maxHit, ...(style === 'melee' ? { meleeType: 'stab' as const } : {}),
      ...(alive > 0 ? { prayed: { minHit: 0, maxHit: leak } } : {}),
      prayerTick: c.now, applyTick, accuracy: 'roll', blockedByPrayer: true, capped: true, label: `${b.name} ${LABEL[style]}`,
      ...(style === 'melee' ? {} : {
        onRoll: (r) => {
          if (r.damage > 0) c.spotAnim(PLAYER, style === 'ranged' ? SPOT.rangedImpact : SPOT.magicImpact, IMPACT_HEIGHT[style], end);
        },
      }),
    };
  }

  function web(n: NpcState, c: EncounterContext): void {
    const tile = c.world.player.tile;
    c.projectileToTile({
      spotAnimId: SPOT.web, source: refOf(n), sourceTile: n.tile, targetTile: tile, startCycle: 0, endCycle: WEB.endCycle,
      startHeight: WEB.startHeight, endHeight: 0, slope: WEB.slope, progress: 0,
    });
    c.mapAnim(tile, SPOT.webLand, 0, WEB.endCycle);
    s.webs.push({ cast: c.now, lands: c.now + WEB.land, centre: tile, pieces: [], hurt: new Set(), lastMessage: -Infinity });
    s.attacks.push({ tick: c.now, who: n.index, kind: 'web', index: s.index, lands: c.now + WEB.land });
  }

  /** A random end tile in the box round her spawn with her whole footprint on the floor, not where she stands. */
  function pickMove(n: NpcState, c: EncounterContext): Tile | null {
    for (let i = 0; i < 20; i++) {
      const to = {
        x: b.spawn.x + MOVE_BOX.dx0 + c.world.rng.int(MOVE_BOX.dx1 - MOVE_BOX.dx0),
        y: b.spawn.y + MOVE_BOX.dy0 + c.world.rng.int(MOVE_BOX.dy1 - MOVE_BOX.dy0),
        plane: n.tile.plane,
      };
      if (to.x === n.tile.x && to.y === n.tile.y) continue;
      let ok = true;
      for (let dx = 0; dx < n.spawn.size && ok; dx++) for (let dy = 0; dy < n.spawn.size && ok; dy++) ok = open(c, to.x + dx, to.y + dy);
      if (ok) return to;
    }
    return null;
  }

  /** Up to RUN_TILES naive steps (diagonal first) toward the end tile; the run ends there. */
  function runStep(n: NpcState, c: EncounterContext): void {
    const to = s.run!.to;
    let at = n.tile;
    let steps = 0;
    while (steps < RUN_TILES && (at.x !== to.x || at.y !== to.y)) {
      at = { ...at, x: at.x + sign(to.x - at.x), y: at.y + sign(to.y - at.y) };
      steps++;
    }
    c.moveNpc(n, at, steps === RUN_TILES ? 'run' : 'walk');
    if (at.x === to.x && at.y === to.y) s.run = null;
  }

  function attack(n: NpcState, c: EncounterContext, melee: boolean): void {
    const idx = s.index;
    // Counted before this cycle's pair comes (UNVERIFIED, see docs).
    const alive = live().length;
    if (idx === 0 && o.lings) summon(c);
    const p = c.world.player.tile;
    if (melee) {
      c.playSeq(refOf(n), SEQ.melee);
      c.queueHit(bossHit(n, c, 'melee', alive, c.now, 0));
      s.attacks.push({ tick: c.now, who: n.index, kind: 'melee', index: idx, lands: c.now });
    } else {
      const style = idx < MAGIC_FROM ? 'ranged' : 'magic';
      const end = flightEnd(cheb(centre(n), p));
      c.playSeq(refOf(n), style === 'ranged' ? SEQ.ranged : SEQ.magic);
      c.projectile({
        spotAnimId: style === 'ranged' ? SPOT.ranged : SPOT.magic, source: refOf(n), sourceTile: n.tile, target: PLAYER,
        startCycle: FLIGHT.start, endCycle: end, startHeight: FLIGHT.startHeight, endHeight: FLIGHT.endHeight[style],
        slope: FLIGHT.slope, progress: FLIGHT.progress,
      });
      c.queueHit(bossHit(n, c, style, alive, c.now + HIT_DELAY, end));
      s.attacks.push({ tick: c.now, who: n.index, kind: style, index: idx, lands: c.now + HIT_DELAY });
    }
    if (idx === WEB_INDEX || forceWeb) {
      forceWeb = false;
      web(n, c);
    }
    s.nextAttack = c.now + ATTACK_SPEED;
    if (idx % MOVE_EVERY === MOVE_EVERY - 1) {
      const to = pickMove(n, c);
      if (to) {
        s.run = { to, started: c.now };
        s.nextAttack = c.now + moveWait(cheb(n.tile, to));
        runStep(n, c);
      }
    }
    s.index = (idx + 1) % CYCLE;
  }

  /** With the player under her she steps one tile off (UNVERIFIED: the first open side, north, east, south, west). */
  function stepOff(n: NpcState, c: EncounterContext): void {
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      if (c.stepToward(n, { ...n.tile, x: n.tile.x + dx * 20, y: n.tile.y + dy * 20 })) return;
    }
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === (s.deaths.get(n.index) ?? Infinity) + DESPAWN_AFTER_DEATH) {
          for (const m of live()) c.damageNpc(m, m.hp, refOf(n));
          c.despawnNpc(n);
        }
        return;
      }
      if (c.world.player.dead) return;
      if (s.run && s.run.started < c.now) runStep(n, c);
      const p = c.world.player.tile;
      if (!s.run && under(n, p)) {
        stepOff(n, c);
        return;
      }
      if (c.now < s.nextAttack || s.run) return;
      const me = area(n);
      const pa = { ...p, size: 1 };
      const melee = c.world.inMeleeRange(me, pa);
      if (!melee && (cheb(centre(n), p) > MAX_RANGE || !c.world.collision.hasLineOfSight(me, pa))) return;
      attack(n, c, melee);
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      s.run = null;
      c.playSeq(refOf(n), SEQ.death);
      // The webs go with her (UNVERIFIED: 4 recorded webs went 3 to 21 ticks after landing).
      for (const w of s.webs) for (const pc of w.pieces) c.removeLoc(pc.tile, WEB_LOC.shape);
      s.webs = [];
    },
  };

  function lingController(): NpcController {
    return {
      tick(m, c) {
        if (m.dead) {
          if (c.now >= (s.deaths.get(m.index) ?? Infinity) + LING_DESPAWN) c.despawnNpc(m);
          return;
        }
        if (c.world.player.dead || c.now === m.spawnTick) return;
        const p = c.world.player.tile;
        const pa = { ...p, size: 1 };
        if (!c.world.inMeleeRange(area(m), pa)) {
          c.stepToward(m, p);
          if (!c.world.inMeleeRange(area(m), pa)) return;
        }
        if (c.now < (lingNext.get(m.index) ?? 0)) return;
        lingNext.set(m.index, c.now + LING_SPEED);
        c.playSeq(refOf(m), SEQ.lingAttack);
        c.queueHit({
          source: refOf(m), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: LING_MAX_HIT,
          prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: b.lingName,
        });
        // The drain and the message come with every bite, hit, miss or prayed.
        c.drainPrayer(LING_PRAYER);
        c.message(LING_MESSAGE);
        s.attacks.push({ tick: c.now, who: m.index, kind: 'bite', index: -1, lands: c.now });
      },
      onDeath(m, c) {
        s.deaths.set(m.index, c.now);
        c.playSeq(refOf(m), SEQ.lingDeath);
      },
    };
  }

  controllers.set(boss.index, bossController);

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      const p = c.world.player.tile;
      for (const w of s.webs) {
        if (c.now === w.lands) {
          w.pieces = webFootprint(w.centre, WEB_RADIUS[o.boss]).filter((pc) => open(c, pc.tile.x, pc.tile.y));
          for (const pc of w.pieces) {
            c.addLoc({ id: pc.id, tile: pc.tile, shape: WEB_LOC.shape, rotation: pc.rotation });
            if (pc.id !== WEB_LOC.edge) w.hurt.add(key(pc.tile));
          }
          c.soundAt(w.centre, SOUND.webLand, WEB_SOUND_RANGE);
          continue;
        }
        if (c.now <= w.lands || c.now > w.lands + WEB.life) continue;
        if (!c.world.player.dead && w.hurt.has(key(p))) {
          c.queueHit({
            source: refOf(boss), target: PLAYER, style: 'typeless', minHit: WEB.damage, maxHit: WEB.damage,
            prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: LABEL.web,
          });
          c.drainPrayer(WEB_PRAYER);
          if (c.now - w.lastMessage >= WEB_MESSAGE_GAP) {
            c.message(WEB_MESSAGE);
            w.lastMessage = c.now;
          }
        }
        if (c.now === w.lands + WEB.life) for (const pc of w.pieces) c.removeLoc(pc.tile, WEB_LOC.shape);
      }
      s.webs = s.webs.filter((w) => c.now < w.lands + WEB.life);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(b.entry);
      if (boss.dead) return;
      if (id === 'magic') s.index = MAGIC_FROM;
      if (id === 'web') forceWeb = true;
      if (id === 'spiderlings') summon(c);
    },
  };
}
