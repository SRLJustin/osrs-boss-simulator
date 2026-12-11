// The running Zulrah fight (docs/bosses/zulrah.md): one rotation of phases, each a form at a spot doing a list of
// actions (ranged / magic shots, venom cloud volleys, snakeling eggs, tail swings), then a dive to the next phase.
// He is replaced by a new npc at every surfacing (the game moves one npc; the sim carries hitpoints and defence over).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile, World } from '../../shared';
import {
  ACT_GAP, AFTER_SPIT_TAIL, AFTER_TAIL, CAP_REROLL, CLOUD_DAMAGE, CLOUD_LOC, CLOUD_SHAPE, CLOUD_TICKS, DAMAGE_CAP, DEATH_TICKS, EGG_TICKS, GONE_BEFORE,
  HATCH_AFTER_RISE, MAX_HIT, OPENER_FIRST, PLAYER_START, PROJ, RISE_AFTER, RISE_FIRST, ROTATIONS, SEQ, SHOT_HIT_DELAY, SINK_BEFORE, SNAKELING_DEATH_TICKS,
  SNAKELING_DIE_AFTER_BOSS, SNAKELING_FIRST_ATTACK, SNAKELING_LIFE, SNAKELING_MAGIC_DELAY, SNAKELING_MAGIC_RANGE, SNAKELING_MAX_HIT, SNAKELING_SPEED, SOUND,
  SPOT_TILE, TAIL, TAIL_NEXT, TAIL_SAFE, TANZANITE_MAGIC_SHARE, ZULRAH_COMBAT, mouthTile, rotationOf, snakelingSpawn, zulrahSpawn, type Act, type Phase,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** The mechanic toggles. */
export const SNAKELINGS_OPTION = 'snakelings';
export const CLOUDS_OPTION = 'clouds';

export interface ZulrahOptions {
  /** Index into ROTATIONS, -1 = a random one at the start and at every wrap. */
  readonly rotation: number;
  readonly snakelings: boolean;
  readonly clouds: boolean;
}

export function readOptions(o: EncounterOptions): ZulrahOptions {
  return { rotation: rotationOf(o), snakelings: o[SNAKELINGS_OPTION] !== false, clouds: o[CLOUDS_OPTION] !== false };
}

/** One action of the current phase with the tick it runs on (a shot's `style` and a tail's `side` are rolled when the plan is made). */
export interface PlannedAct { readonly tick: number; readonly act: Act; readonly style?: 'ranged' | 'magic'; readonly side?: 'left' | 'right' }

export interface Cloud { readonly tile: Tile; readonly expire: number }

export type Stage = 'fight' | 'dying' | 'dead';

/** The fight's state (tests and add-ons read it). */
export interface ZulrahState {
  stage: Stage;
  rotation: number;
  phase: number;
  /** Tick the current phase began (he surfaced, or spawned). */
  start: number;
  plan: PlannedAct[];
  sinkTick: number;
  riseTick: number;
  zulrah: NpcState | null;
  hp: number;
  defence: number;
  clouds: Cloud[];
  snakelings: NpcState[];
  deathTick: number;
  log: { tick: number; what: string; style?: string; tile?: Tile }[];
}

export type ZulrahInstance = EncounterInstance & { readonly state: ZulrahState; readonly opts: ZulrahOptions };

const inCloud = (c: Cloud, p: Tile): boolean => p.x >= c.tile.x && p.x < c.tile.x + 3 && p.y >= c.tile.y && p.y < c.tile.y + 3;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

/** The ticks of a phase's actions and the tick he surfaces again; the rules and their recordings are in data.ts. */
export function planPhase(ph: Phase, start: number, opener: boolean, rng: World['rng']): { plan: PlannedAct[]; rise: number } {
  const plan: PlannedAct[] = [];
  let tick = start + (opener ? OPENER_FIRST : RISE_FIRST);
  ph.acts.forEach((act, i) => {
    if (i > 0) {
      const prev = plan[i - 1]!;
      if (prev.side) tick += act.k === 'tail' ? TAIL_NEXT[prev.side] : AFTER_TAIL[prev.side];
      else if (act.k === 'tail') tick += prev.act.k === 'shot' ? ACT_GAP : AFTER_SPIT_TAIL;
      else tick += act.gap ?? ACT_GAP;
    }
    const style = act.k !== 'shot' ? undefined : act.style === 'mixed' ? (rng.next() < TANZANITE_MAGIC_SHARE ? 'magic' : 'ranged') : act.style;
    const side = act.k === 'tail' ? (rng.int(1) === 0 ? 'left' : 'right') : undefined;
    plan.push({ tick, act, ...(style ? { style } : {}), ...(side ? { side } : {}) });
  });
  const last = plan[plan.length - 1]!;
  const after = last.side ? AFTER_TAIL[last.side] + SINK_BEFORE : last.act.k === 'shot' ? RISE_AFTER.shot : RISE_AFTER.spit;
  return { plan, rise: last.tick + after };
}

export function createFight(ctx: EncounterContext): ZulrahInstance {
  const opts = readOptions(ctx.options);
  const s: ZulrahState = {
    stage: 'fight', rotation: 0, phase: 0, start: ctx.now, plan: [], sinkTick: 0, riseTick: 0, zulrah: null, hp: ZULRAH_COMBAT.serpentine.hitpoints,
    defence: ZULRAH_COMBAT.serpentine.defence, clouds: [], snakelings: [], deathTick: -1, log: [],
  };
  /** Phase-bound entries carry the generation they were made in and are dropped once a jump or the death moved it on. */
  let gen = 0;
  const schedule: { tick: number; gen: number | null; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void, bound = true): void => void schedule.push({ tick, gen: bound ? gen : null, run });
  const runDue = (c: EncounterContext): void => {
    for (let i = schedule.findIndex((e) => e.tick <= c.now); i >= 0; i = schedule.findIndex((e) => e.tick <= c.now)) {
      const [e] = schedule.splice(i, 1);
      if (e!.gen === null || e!.gen === gen) e!.run(c);
    }
  };
  const controllers = new Map<number, NpcController>();
  const rng = (c: EncounterContext) => c.world.rng;
  const logIt = (c: EncounterContext, what: string, extra: { style?: string; tile?: Tile } = {}): void => void s.log.push({ tick: c.now, what, ...extra });
  const pickRotation = (c: EncounterContext): number => (opts.rotation >= 0 ? opts.rotation : rng(c).int(ROTATIONS.length - 1));
  const phaseOf = (): Phase => ROTATIONS[s.rotation]![s.phase]!;

  ctx.placePlayer(PLAYER_START);

  // ---- snakelings ----

  const expiring = new Set<number>();
  /** A snakeling's own end (timed out, or with him): death seq, no longer attackable, gone 2 ticks later. */
  const expire = (c: EncounterContext, n: NpcState): void => {
    if (n.dead || !c.world.npc(n.index)) return;
    c.setNpcAttackable(n, false);
    c.playSeq(refOf(n), SEQ.snakelingDeath);
    expiring.add(n.index);
    at(c.now + SNAKELING_DEATH_TICKS, (cc) => cc.despawnNpc(n), false);
  };

  const snakeling = (kind: 'melee' | 'magic'): NpcController => {
    let next = -1;
    return {
      tick(n, c) {
        if (n.dead || c.world.player.dead || expiring.has(n.index)) return;
        if (c.now >= n.spawnTick + SNAKELING_LIFE) {
          expire(c, n);
          return;
        }
        if (next < 0) next = n.spawnTick + SNAKELING_FIRST_ATTACK;
        const p = c.world.player.tile;
        const me = { ...n.tile, size: 1 };
        const reach = kind === 'melee' ? c.world.inMeleeRange(me, { ...p, size: 1 }) : c.world.distance(me, { ...p, size: 1 }) <= SNAKELING_MAGIC_RANGE;
        if (!reach) {
          c.stepToward(n, p);
          return;
        }
        if (c.now < next) return;
        next = c.now + SNAKELING_SPEED;
        c.face(n, PLAYER);
        c.playSeq(refOf(n), SEQ.snakelingAttack);
        if (kind === 'magic') {
          c.projectile({ ...PROJ.snakeling, source: refOf(n), sourceTile: n.tile, target: PLAYER });
          c.soundAt(n.tile, SOUND.snakelingSpit[0], SOUND.snakelingSpit[1]);
          c.queueHit({
            source: refOf(n), target: PLAYER, style: 'magic', maxHit: SNAKELING_MAX_HIT.magic, prayerTick: c.now, applyTick: c.now + SNAKELING_MAGIC_DELAY,
            accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Snakeling magic',
          });
        } else {
          c.queueHit({
            source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: SNAKELING_MAX_HIT.melee, prayerTick: c.now, applyTick: c.now,
            accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Snakeling melee',
          });
        }
      },
      onDeath(n, c) {
        c.playSeq(refOf(n), SEQ.snakelingDeath);
        at(c.now + 2, (cc) => cc.despawnNpc(n), false);
      },
    };
  };

  const hatch = (c: EncounterContext, tile: Tile): void => {
    if (s.stage !== 'fight') return;
    const kind = rng(c).int(1) === 0 ? 'melee' : 'magic';
    const n = c.spawnNpc(snakelingSpawn(kind, tile));
    controllers.set(n.index, snakeling(kind));
    s.snakelings.push(n);
    c.playSeq(refOf(n), SEQ.snakelingSpawn);
    c.setTarget(n, PLAYER);
    c.soundAt(tile, SOUND.eggLand[0], SOUND.eggLand[1]);
    logIt(c, 'hatch', { style: kind, tile });
  };

  // ---- clouds ----

  const land = (tick: number): number => (tick >= s.sinkTick && s.sinkTick > s.start ? s.riseTick + HATCH_AFTER_RISE : tick);

  const addCloud = (c: EncounterContext, tile: Tile): void => {
    if (s.stage !== 'fight') return;
    c.addLoc({ id: CLOUD_LOC, tile, shape: CLOUD_SHAPE, rotation: rng(c).int(3) });
    c.soundAt({ ...tile, x: tile.x + 1, y: tile.y + 1 }, SOUND.cloudLand[0], SOUND.cloudLand[1]);
    const cloud: Cloud = { tile, expire: c.now + CLOUD_TICKS };
    s.clouds.push(cloud);
    at(cloud.expire, (cc) => dropCloud(cc, cloud), false);
    logIt(c, 'cloud', { tile });
  };
  const dropCloud = (c: EncounterContext, cloud: Cloud): void => {
    const i = s.clouds.indexOf(cloud);
    if (i < 0) return;
    s.clouds.splice(i, 1);
    c.removeLoc(cloud.tile, CLOUD_SHAPE);
  };

  // ---- actions ----

  const spit = (c: EncounterContext, z: NpcState): void => {
    c.playSeq(refOf(z), SEQ.spit);
    c.face(z, PLAYER);
  };

  const doAct = (c: EncounterContext, pa: PlannedAct): void => {
    const z = s.zulrah;
    if (!z || z.dead || s.stage !== 'fight' || c.world.player.dead) return;
    const mouth = mouthTile(phaseOf().spot);
    const act = pa.act;
    if (act.k === 'shot') {
      const style = pa.style!;
      spit(c, z);
      c.projectile({ ...PROJ[style], source: refOf(z), sourceTile: mouth, target: PLAYER });
      const launch = style === 'ranged' ? SOUND.rangedLaunch : SOUND.magicLaunch;
      c.soundAt(mouth, launch[0], launch[1]);
      c.sound(style === 'ranged' ? SOUND.rangedHit : SOUND.magicHit, SOUND.hitDelay);
      c.queueHit({
        source: refOf(z), target: PLAYER, style, maxHit: MAX_HIT, prayerTick: c.now, applyTick: c.now + SHOT_HIT_DELAY,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: style === 'ranged' ? 'Zulrah ranged' : 'Zulrah magic',
      });
      logIt(c, 'shot', { style });
    } else if (act.k === 'cloud') {
      spit(c, z);
      c.projectileToTile({ ...PROJ.cloudFast, source: refOf(z), sourceTile: mouth, targetTile: act.fast });
      c.projectileToTile({ ...PROJ.cloudSlow, source: refOf(z), sourceTile: mouth, targetTile: act.slow });
      c.soundAt(mouth, SOUND.cloudLaunch[0], SOUND.cloudLaunch[1]);
      if (opts.clouds) {
        at(land(c.now + 3), (cc) => addCloud(cc, act.fast), false);
        at(land(c.now + 4), (cc) => addCloud(cc, act.slow), false);
      }
      logIt(c, 'volley', { tile: act.fast });
    } else if (act.k === 'egg') {
      spit(c, z);
      c.projectileToTile({ ...PROJ.egg, source: refOf(z), sourceTile: mouth, targetTile: act.tile });
      c.soundAt(mouth, SOUND.eggLaunch[0], SOUND.eggLaunch[1]);
      if (opts.snakelings) at(land(c.now + EGG_TICKS), (cc) => hatch(cc, act.tile), false);
      logIt(c, 'egg', { tile: act.tile });
    } else {
      const target = { ...c.world.player.tile };
      c.faceTile(z, target);
      c.playSeq(refOf(z), pa.side === 'right' ? SEQ.tailRight : SEQ.tailLeft);
      const when = c.now + TAIL.windup;
      if (!TAIL_SAFE.some((s) => same(s, target))) {
        c.queueHitIf({
          source: refOf(z), target: PLAYER, style: 'typeless', minHit: TAIL.min, maxHit: TAIL.max, prayerTick: when, applyTick: when,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Zulrah tail',
        }, () => !same(c.world.player.tile, target));
      }
      logIt(c, 'tail', { tile: target });
    }
  };

  // ---- phases ----

  const zulrahController: NpcController = {
    tick() {},
    onHit(npc) {
      s.hp = npc.hp;
    },
    modifyIncoming(_npc, hit, c) {
      return hit.damage > DAMAGE_CAP ? CAP_REROLL.min + rng(c).int(CAP_REROLL.max - CAP_REROLL.min) : hit.damage;
    },
    onDeath(npc, c) {
      if (s.stage !== 'fight') return;
      s.stage = 'dying';
      s.deathTick = c.now;
      gen++;
      c.playSeq(refOf(npc), SEQ.death);
      const left = s.snakelings.filter((n) => !n.dead && !expiring.has(n.index));
      at(c.now + SNAKELING_DIE_AFTER_BOSS, (cc) => left.forEach((n) => expire(cc, n)), false);
      s.snakelings = [];
      for (const cl of [...s.clouds]) dropCloud(c, cl);
      logIt(c, 'death');
      at(c.now + DEATH_TICKS, (cc) => {
        cc.despawnNpc(npc);
        s.stage = 'dead';
      }, false);
    },
  };

  const despawn = (c: EncounterContext): void => {
    const z = s.zulrah;
    if (z && !z.dead) {
      s.hp = z.hp;
      s.defence = z.defence;
      c.despawnNpc(z);
    }
    s.zulrah = null;
  };

  const surface = (c: EncounterContext, rotation: number, phase: number, opener: boolean): void => {
    gen++;
    // The surfacing splash plays where he dived (R: 35 of 35 at his tile before the move).
    const from = opener ? null : SPOT_TILE[phaseOf().spot];
    s.rotation = rotation;
    s.phase = phase;
    s.start = c.now;
    const ph = phaseOf();
    const z = c.spawnNpc(zulrahSpawn(ph.form, ph.spot, opener ? undefined : s.hp, opener ? undefined : s.defence));
    s.zulrah = z;
    controllers.set(z.index, zulrahController);
    c.setTarget(z, PLAYER);
    c.face(z, PLAYER);
    if (opener) c.playSeq(refOf(z), SEQ.spawn);
    else {
      c.playSeq(refOf(z), SEQ.emerge);
      c.soundAt(from ?? SPOT_TILE[ph.spot], SOUND.emerge[0], SOUND.emerge[1]);
    }
    const { plan, rise } = planPhase(ph, c.now, opener, rng(c));
    s.plan = plan;
    s.riseTick = rise;
    s.sinkTick = rise - SINK_BEFORE;
    logIt(c, opener ? 'spawn' : 'rise', { style: ph.form });
    for (const pa of plan) at(pa.tick, (cc) => doAct(cc, pa));
    at(s.sinkTick, (cc) => {
      if (s.zulrah && !s.zulrah.dead) cc.playSeq(refOf(s.zulrah), SEQ.sink);
      logIt(cc, 'sink');
    });
    at(rise - GONE_BEFORE, (cc) => despawn(cc));
    at(rise, (cc) => advance(cc));
  };

  const advance = (c: EncounterContext): void => {
    let rotation = s.rotation;
    let phase = s.phase + 1;
    if (phase >= ROTATIONS[rotation]!.length) {
      rotation = pickRotation(c);
      phase = 1;
    }
    surface(c, rotation, phase, false);
  };

  const jumpTo = (c: EncounterContext, phase: number): void => {
    if (s.stage !== 'fight') return;
    despawn(c);
    surface(c, s.rotation, phase, false);
  };

  surface(ctx, pickRotation(ctx), 0, true);

  return {
    state: s,
    opts,
    onTickStart(c) {
      runDue(c);
      if (s.stage === 'dead' || c.world.player.dead) return;
      const p = c.world.player.tile;
      if (s.clouds.some((cl) => inCloud(cl, p))) {
        c.queueHit({
          source: s.zulrah ? refOf(s.zulrah) : PLAYER, target: PLAYER, style: 'typeless', minHit: CLOUD_DAMAGE.min, maxHit: CLOUD_DAMAGE.max,
          prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Toxic cloud', splat: 'poison',
        });
      }
    },
    controller: (n) => controllers.get(n.index),
    status: (c) => (c.world.player.dead ? 'lost' : s.stage === 'dead' ? 'won' : 'running'),
    practice(id, c) {
      if (s.stage !== 'fight') return;
      const jad = ROTATIONS[s.rotation]!.findIndex((ph) => ph.jad);
      if (id === 'start') {
        despawn(c);
        s.hp = ZULRAH_COMBAT.serpentine.hitpoints;
        s.defence = ZULRAH_COMBAT.serpentine.defence;
        surface(c, pickRotation(c), 0, true);
      } else if (id === 'jad') jumpTo(c, jad);
      else if (id === 'next') jumpTo(c, Math.min(s.phase + 1, ROTATIONS[s.rotation]!.length - 1));
    },
    onPlayerHit(damage, label, c) {
      if (label === 'Zulrah tail' && damage > 0) c.holdPlayer(c.now + TAIL.stun, true);
    },
  };
}
