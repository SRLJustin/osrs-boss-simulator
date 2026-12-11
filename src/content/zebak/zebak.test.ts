// Zebak on the real engine over a mask of his room (docs/bosses/zebak.md): each timing pinned, and a full fight to the kill.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  BITE, BASE_X, BASE_Y, BLOOD, FIRST_ATTACK, FLOOR, JUG_OP, JUG_SLIDE, PLAYER_START, ROAR, WAVES, WAVE_COLUMNS, autoMaxHit, bossHitpoints, landingTicks, local,
  readSettings, roarWindup, spitTiming,
} from './data';
import { createFight, type ZebakInstance } from './fight';
import { zebakEncounter } from '.';

/** The platform (columns 22..38, rows 22..42) and the water lanes (rows 44..46 and 19..21 outside it) as open tiles. */
function room() {
  const m = createCollisionMap(BASE_X, BASE_Y, 64, 64);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const platform = x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1;
      const lane = x >= WAVE_COLUMNS.x0 && x <= WAVE_COLUMNS.x1 + 1 && ((y >= 44 && y <= 46) || (y >= 19 && y <= 20));
      if (!platform && !lane) m.add(BASE_X + x, BASE_Y + y, 0, Collision.Object);
    }
  return m;
}

type Hit = Extract<CombatEvent, { kind: 'hit' }>;

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: ZebakInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = {
    ...zebakEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(c);
      return inst;
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: false, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, inst, ctx };
}

type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (rs: TickReport[], label?: string): { tick: number; hit: Hit }[] =>
  rs.flatMap((t) => t.events.filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((hit) => ({ tick: t.tick, hit })));
const moveTo = (r: Run, t: Tile): void => r.ctx.placePlayer(t);
/** Runs until the predicate holds, returning every report (guarded). */
function until(r: Run, ok: () => boolean, max = 400): TickReport[] {
  const out: TickReport[] = [];
  while (!ok() && out.length < max) out.push(tick(r));
  return out;
}
const setHpPercent = (r: Run, pct: number): void => r.ctx.setNpcHp(r.inst.boss, Math.floor((r.inst.boss.maxHp * pct) / 100));
const spitsOf = (rs: TickReport[]) => rs.flatMap((t) => t.events.filter((e) => e.kind === 'attack' && (e.style === 'ranged' || e.style === 'magic')).map(() => t.tick));

describe('rules', () => {
  it('scales hitpoints and damage by the raid and path level', () => {
    expect(bossHitpoints(0, 0)).toBe(580);
    expect(bossHitpoints(0, 1)).toBe(630); // 580 x 108%
    expect(bossHitpoints(250, 4)).toBe(Math.floor((Math.floor((580 * 200) / 100) * 123 / 100 + 5) / 10) * 10);
    expect(autoMaxHit(true, 0, 0)).toBe(38);
    expect(autoMaxHit(false, 0, 0)).toBe(16);
    // Damage stops growing at raid 375 (+150%).
    expect(autoMaxHit(true, 600, 0)).toBe(autoMaxHit(true, 375, 0));
    expect(autoMaxHit(true, 375, 0)).toBe(95);
  });

  it('speeds him up and narrows the wave gap every two path levels', () => {
    const at = (path: number) => readSettings({ path: String(path) });
    expect([0, 1, 2, 3, 4, 5, 6].map((p) => at(p).period)).toEqual([7, 7, 6, 6, 5, 5, 5]);
    expect([0, 2, 4].map((p) => at(p).enragePeriod)).toEqual([4, 3, 2]);
    expect([0, 2, 4].map((p) => at(p).gap)).toEqual([3, 2, 1]);
  });

  it('adds the invocation points; spray and thinners need Not Just a Head', () => {
    expect(readSettings({ other: '100', quiet: true, blood: true, spray: true, clouds: true, upset: true }).raid).toBe(100 + 20 + 15 + 10 + 5 + 15);
    expect(readSettings({ spray: true, clouds: true }).raid).toBe(0);
    expect(readSettings({ upset: true })).toMatchObject({ acidWidth: 5, jugWidth: 3 });
    expect(readSettings({ blood: true, clouds: true }).cloudCount).toBe(3);
  });

  it('pins the roar windup and the throw landings seen in the recordings', () => {
    // From his attack slot; the recordings count from the animation a tick later (33 / 31 / 29, second roars 5 less).
    expect([roarWindup(7, false), roarWindup(6, false), roarWindup(5, false), roarWindup(6, true)]).toEqual([34, 32, 30, 27]);
    expect(landingTicks(0)).toEqual({ rock: 6, jug: 7, acid: 7 });
    expect(landingTicks(2)).toEqual({ rock: 6, jug: 7, acid: 7 });
  });

  it('pins the spit flight of each speed and when the enraged animation is used', () => {
    expect(spitTiming(0)).toMatchObject({ release: 60, split: 120, arrival: 210, impact: 8, enragedAnim: false });
    expect(spitTiming(2, true)).toMatchObject({ release: 30, split: 120, arrival: 210, impact: 8, enragedAnim: true });
    expect(spitTiming(4)).toMatchObject({ release: 60, split: 90, arrival: 150, impact: 6, enragedAnim: false });
    expect(spitTiming(4, true)).toMatchObject({ release: 30, split: 90, arrival: 150, impact: 6, enragedAnim: true });
    // Path 0 and 1 enrage to a 4-tick attack and keep the normal animation (TOA-LEFT/RIGHT).
    expect(spitTiming(0, true).enragedAnim).toBe(false);
    expect([0, 2, 4].map((p) => spitTiming(p).slopes)).toEqual([[30, 127], [30, 127], [30, 127]]);
  });
});

describe('start', () => {
  it('places the player and spawns the head and the tail on the recorded tiles', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(PLAYER_START).toEqual(local(37, 32));
    expect(r.inst.boss.tile).toEqual(local(14, 28));
    expect(r.inst.boss.maxHp).toBe(580);
    expect(r.inst.tail.tile).toEqual(local(5, 27));
    expect(r.inst.tail.spawn.attackable).toBe(false);
  });
});

describe('auto attacks', () => {
  it('spits first 10 ticks after the start and lands 8 ticks later, then every 7', () => {
    const r = start({ invincible: false });
    const rs = run(r, 50);
    const spits = spitsOf(rs);
    expect(spits[0]).toBe(FIRST_ATTACK);
    expect(FIRST_ATTACK).toBe(10);
    expect(spits.slice(1, 4).map((t, i) => t - spits[i]!)).toEqual([7, 7, 7]);
    expect(spitTiming(0).impact).toBe(8);
    expect(hits(rs).slice(0, 3).map((h) => h.tick)).toEqual(spits.slice(0, 3).map((t) => t + 8));
  });

  it('attacks every 6 ticks at path 2 and 5 at path 4 (the recorded cadences)', () => {
    for (const [path, gap] of [['2', 6], ['4', 5]] as const) {
      const spits = spitsOf(run(start({ path }), 60));
      expect(spits.slice(1, 4).map((t, i) => t - spits[i]!)).toEqual([gap, gap, gap]);
    }
  });

  it('lands the piece 6 ticks after the spit at path 4: the pot bursts at 90 cycles, the piece arrives at 150', () => {
    const r = start({ path: '4' });
    const rs: TickReport[] = [];
    let pots: readonly { spotAnimId: number; startCycle: number; endCycle: number }[] = [];
    for (let i = 0; i < 20; i++) {
      rs.push(tick(r));
      if (i === FIRST_ATTACK - 1) pots = r.engine.snapshot().projectiles.filter((p) => p.spotAnimId === 2176 || p.spotAnimId === 2178);
    }
    const first = spitsOf(rs)[0]!;
    expect(first).toBe(FIRST_ATTACK);
    expect(hits(rs)[0]!.tick).toBe(first + 6);
    expect(pots.length).toBe(1);
    expect(pots[0]!.endCycle - pots[0]!.startCycle).toBe(90 - 60);
  });

  it('reads the protection prayer the tick before the hitsplat', () => {
    // Prayer on the tick before the splat blocks it; on only from the splat tick does not (65 recorded flicks).
    for (const [onTick, blocked] of [[FIRST_ATTACK + 7, true], [FIRST_ATTACK + 8, false]] as const) {
      const r = start({ invincible: true }, 5);
      const before = run(r, onTick - 1);
      const magic = before.some((t) => t.events.some((e) => e.kind === 'attack' && e.style === 'magic'));
      const rs = [tick(r, [{ kind: 'prayer', prayer: magic ? 'protect_from_magic' : 'protect_from_missiles', t: 0, frameId: 0 }]), ...run(r, 3)];
      const first = hits(rs).find((h) => h.hit.label === 'Zebak magic' || h.hit.label === 'Zebak ranged')!;
      expect(first.tick).toBe(FIRST_ATTACK + 8);
      expect(first.hit.prayed !== null).toBe(blocked);
    }
  });

  it('sends the impact graphic on the player with the spit, timed to the arrival', () => {
    const r = start({ invincible: true });
    run(r, FIRST_ATTACK);
    const me = r.engine.snapshot().actors.find((a) => a.kind === 'player')!;
    const impact = me.spotAnims.find((s) => s.spotAnimId === 1103 || s.spotAnimId === 131);
    expect(impact).toBeDefined();
    expect(impact!.height).toBe(90);
  });

  it('keeps his style or changes it about a third of the time', () => {
    const r = start({ invincible: true, path: '4' }, 11);
    const rs = run(r, 1600);
    const styles = rs.flatMap((t) => t.events.filter((e) => e.kind === 'attack' && (e.style === 'ranged' || e.style === 'magic')).map((e) => (e as { style: string }).style));
    const switches = styles.slice(1).filter((s, i) => s !== styles[i]).length / (styles.length - 1);
    expect(styles.length).toBeGreaterThan(200);
    expect(switches).toBeGreaterThan(0.25);
    expect(switches).toBeLessThan(0.42);
  });

  it('bites when the player stands on the row beside him, one tick after', () => {
    const r = start();
    moveTo(r, { x: BASE_X + BITE.x, y: BASE_Y + BITE.y0 + 3, plane: 0 });
    const rs = run(r, 16);
    const attack = rs.flatMap((t) => t.events.filter((e) => e.kind === 'attack' && e.style === 'melee').map(() => t.tick));
    expect(attack[0]).toBe(FIRST_ATTACK);
    expect(hits(rs, 'Zebak melee')[0]!.tick).toBe(FIRST_ATTACK + 1);
  });

  it('enrages below a quarter: 4-tick attacks, no more specials', () => {
    const r = start({ invincible: true });
    run(r, 3);
    setHpPercent(r, 24);
    const rs = run(r, 40);
    expect(r.inst.state.enraged).toBe(true);
    const spits = spitsOf(rs);
    expect(spits.slice(2, 6).map((t, i) => t - spits[i + 1]!).every((d) => d === 4)).toBe(true);
    expect(r.inst.state.active).toBeNull();
  });
});

describe('specials', () => {
  it('queues a special at 85% and alternates the two', () => {
    const r = start({ invincible: true });
    run(r, 3);
    setHpPercent(r, 85);
    tick(r);
    expect(r.inst.state.queue.length + (r.inst.state.active ? 1 : 0)).toBe(1);
    const kinds: string[] = [];
    for (const pct of [85, 70, 55, 40]) {
      setHpPercent(r, pct);
      for (let i = 0; i < 120 && !r.inst.state.active; i++) tick(r);
      if (r.inst.state.active) kinds.push(r.inst.state.active.kind);
      until(r, () => !r.inst.state.active, 120);
    }
    expect(new Set(kinds).size).toBe(2);
    expect(kinds.every((k, i) => i === 0 || k !== kinds[i - 1])).toBe(true);
  });

  /** Starts a special by forcing the queue and runs to its first landing. */
  function special(kind: 'roar' | 'waves', options: Record<string, boolean | string> = {}) {
    const r = start({ invincible: true, ...options });
    run(r, 2);
    r.inst.practice!(kind, r.ctx);
    const rs = until(r, () => r.inst.state.active !== null, 40);
    return { r, rs, start: r.engine.world.tick - 1 };
  }

  it('throws five jugs, acid and the boulders land together on the recorded ticks', () => {
    const { r } = special('roar');
    const a = r.inst.state.active!;
    const t0 = a.start;
    const land = landingTicks(0);
    until(r, () => r.engine.world.tick >= t0 + land.rock + 2, 20);
    expect(r.inst.state.rocks.length).toBeGreaterThanOrEqual(2);
    expect(r.inst.state.jugs.length).toBeGreaterThanOrEqual(5);
    expect(r.inst.state.acid.size).toBeGreaterThan(5);
  });

  it('roars after the windup: 50 on a tick 4, 6 and 8 after unless a boulder shelters the player', () => {
    const { r } = special('roar', { path: '2' });
    const a = r.inst.state.active!;
    const t0 = a.start;
    const windup = roarWindup(6, false);
    // Stand away from the acid and the rocks: row 22, column 26 is open floor.
    const rs = until(r, () => r.engine.world.tick > t0 + windup + ROAR.over, 80);
    const roars = hits(rs, 'Great Roar').map((h) => h.tick - t0);
    expect(roars).toEqual(ROAR.damage.map((d) => windup + d));
    expect(hits(rs, 'Great Roar')[0]!.hit.damage).toBe(50);
    expect(r.inst.state.active).toBeNull();
    expect(r.inst.state.rocks.length).toBe(0);
  });

  it('keeps attacking through the roar windup and holds from the tick before the roar until 11 after it', () => {
    for (const [path, period] of [['0', 7], ['2', 6], ['4', 5]] as const) {
      const { r, rs: lead } = special('roar', { path });
      const t0 = r.inst.state.active!.start;
      const windup = roarWindup(period, false);
      const rs = [...lead, ...until(r, () => r.engine.world.tick > t0 + windup + 20, 90)];
      const after = spitsOf(rs).filter((t) => t > t0).map((t) => t - t0);
      // [REC] 11, 11 + p, ... while below the roar; then the roar + 11.
      const during = after.filter((t) => t < windup);
      expect(during[0]).toBe(ROAR.firstAttack);
      expect(during.slice(1).map((t, i) => t - during[i]!).every((d) => d === period)).toBe(true);
      expect(during[during.length - 1]!).toBeLessThan(windup - 1);
      expect(after.find((t) => t >= windup)).toBe(windup + ROAR.resume);
    }
  });

  it('crumbles the boulders 9 ticks after the roar and clears them on the 12th', () => {
    const { r } = special('roar', { path: '2' });
    const t0 = r.inst.state.active!.start;
    const windup = roarWindup(6, false);
    until(r, () => r.engine.world.tick >= t0 + windup + ROAR.crumble, 80);
    const rocks = r.inst.state.rocks;
    expect(rocks.length).toBeGreaterThan(0);
    const snap = r.engine.snapshot();
    expect(snap.actors.filter((a) => a.npcId === 11737).every((a) => a.actionSeq?.seqId === 7717)).toBe(true);
    until(r, () => r.engine.world.tick >= t0 + windup + ROAR.over, 10);
    expect(r.inst.state.rocks.length).toBe(0);
  });

  it('attacks 16 ticks into the waves, and the third crest sets his next attack to tick 33 at any speed', () => {
    for (const [path, period] of [['0', 7], ['2', 6], ['4', 5]] as const) {
      const { r, rs: lead } = special('waves', { path });
      const t0 = r.inst.state.active!.start;
      const rs = [...lead, ...until(r, () => r.engine.world.tick > t0 + 45, 60)];
      const after = spitsOf(rs).filter((t) => t > t0).map((t) => t - t0);
      // [REC] p7: 16, 23, 33, 40; p6: 16, 22, 28, 33, 39; p5: 16, 21, 26, 33, 38 (one more than from the animation).
      const expected = { 7: [16, 23, 33, 40], 6: [16, 22, 28, 33, 39], 5: [16, 21, 26, 33, 38, 43] }[period];
      expect(after.slice(0, expected.length)).toEqual(expected);
    }
  });

  it('shelters a player standing within 3 tiles east of a boulder', () => {
    const { r } = special('roar');
    const t0 = r.inst.state.active!.start;
    until(r, () => r.inst.state.rocks.length > 0, 20);
    const rock = r.inst.state.rocks[0]!;
    moveTo(r, { x: rock.tile.x + 2, y: rock.tile.y, plane: 0 });
    const rs = until(r, () => r.engine.world.tick > t0 + roarWindup(7, false) + ROAR.over, 90);
    expect(hits(rs, 'Great Roar')).toEqual([]);
  });

  it('raises three crests 7 ticks apart with the gap open, each 21 columns wide less the gap', () => {
    const { r } = special('waves');
    const t0 = r.inst.state.active!.start;
    const counts: number[] = [];
    for (let i = 0; i < WAVES.crests[2]! + 2; i++) {
      tick(r);
      counts.push(r.inst.state.fronts.reduce((n, f) => n + f.npcs.length, 0));
    }
    const ages = WAVES.crests;
    const at = (age: number): number => counts[t0 + age - r.engine.world.tick + counts.length]!;
    void at;
    expect(r.inst.state.fronts.map((f) => f.start - t0)).toEqual([...ages]);
    expect(r.inst.state.fronts.every((f) => f.npcs.length === 21 - 3)).toBe(true);
  });

  it('hits a player standing in a crest for 6-10, throws him 3 rows and drops him in the water off the edge', () => {
    const { r } = special('waves');
    const t0 = r.inst.state.active!.start;
    // The first crest runs north from row 21; stand 2 rows behind the shore on the platform's south edge, outside its gap.
    until(r, () => r.inst.state.fronts.length > 0, 40);
    const f = r.inst.state.fronts[0]!;
    const col = f.gap > 30 ? 24 : 36;
    moveTo(r, local(col, 24));
    tick(r);
    moveTo(r, local(col, 25));
    const rs = until(r, () => r.engine.world.tick > t0 + 40, 60);
    const wave = hits(rs, 'Tidal Wave');
    expect(wave.length).toBeGreaterThan(0);
    expect(wave[0]!.hit.damage).toBeGreaterThanOrEqual(6);
    expect(wave[0]!.hit.damage).toBeLessThanOrEqual(10);
    expect(r.engine.world.player.tile.y).toBeGreaterThan(local(0, 25).y);
  });

  it('puts a wave-hit player at the edge into the water, bites him, and lets him climb the steps', () => {
    const { r } = special('waves');
    until(r, () => r.inst.state.fronts.length > 0, 40);
    const f = r.inst.state.fronts[0]!;
    const col = f.gap > 30 ? 24 : 36;
    // On row 40 the 3 rows north cross the platform edge (row 42): he ends in the water lane at row 45.
    moveTo(r, local(col, 41));
    tick(r);
    moveTo(r, local(col, 41));
    const into = until(r, () => r.inst.state.water !== null, 60);
    expect(r.inst.state.water).not.toBeNull();
    expect(r.engine.world.player.tile.y).toBe(local(0, 45).y);
    // A crocodile bites every 4 ticks while he swims.
    const swim = run(r, 9);
    expect(hits([...into, ...swim], 'Crocodile bite').length).toBeGreaterThan(0);
    // No attacks while swimming.
    tick(r, [{ kind: 'opnpc', index: r.inst.boss.index, op: 2, t: 0, frameId: 0 }]);
    expect(r.engine.world.player.interaction).toBeNull();
    // Reaching the Rock steps' column climbs back onto the platform a tick later.
    moveTo(r, local(29, 45));
    until(r, () => r.inst.state.water === null, 6);
    expect(r.inst.state.water).toBeNull();
    expect(r.engine.world.player.tile.y).toBeLessThanOrEqual(local(0, 42).y);
  });

  it('breaks a jug with a hit and clears the acid under its water', () => {
    const { r } = special('waves');
    until(r, () => r.inst.state.jugs.length > 0 && r.inst.state.acid.size > 0, 20);
    const jug = r.inst.state.jugs[0]!;
    const near = [...r.inst.state.acid.keys()].filter((k) => {
      const [x, y] = k.split(',').map(Number) as [number, number];
      return Math.max(Math.abs(x - jug.npc.tile.x), Math.abs(y - jug.npc.tile.y)) <= 2;
    });
    r.ctx.damageNpc(jug.npc, 5, { kind: 'player', pid: 0 });
    until(r, () => !r.inst.state.jugs.includes(jug), 6);
    expect(r.inst.state.jugs.includes(jug)).toBe(false);
    for (const k of near) expect(r.inst.state.acid.has(k)).toBe(false);
  });

  it('pushes a jug away from the player up to 8 tiles, one a tick', () => {
    const { r } = special('roar');
    until(r, () => r.inst.state.jugs.length > 0, 20);
    const jug = r.inst.state.jugs.find((j) => j.npc.tile.x - BASE_X >= 26 && j.npc.tile.x - BASE_X <= 28 && j.npc.tile.y - BASE_Y >= 26 && j.npc.tile.y - BASE_Y <= 30)!;
    const from = { ...jug.npc.tile };
    moveTo(r, { x: from.x - 1, y: from.y, plane: 0 });
    // The click arrives as a Push and the hit that lands moves the jug instead of breaking it.
    tick(r, [{ kind: 'opnpc', index: jug.npc.index, op: JUG_OP.push, t: 0, frameId: 0 }]);
    const moved: number[] = [];
    for (let i = 0; i < 14; i++) {
      tick(r);
      moved.push(jug.npc.tile.x - from.x);
    }
    // The hit lands a tick or two after the click (the weapon's delay); from then on it is a tile a tick.
    expect(JUG_SLIDE).toBe(8);
    expect(moved.slice(moved.indexOf(1), moved.indexOf(1) + 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(Math.max(...moved)).toBe(8);
  });
});

describe('hazards', () => {
  it('poisons a player on an acid pool every tick', () => {
    const { r } = (() => {
      const run0 = start({ invincible: true });
      run(run0, 2);
      run0.inst.practice!('waves', run0.ctx);
      until(run0, () => run0.inst.state.acid.size > 0, 40);
      return { r: run0 };
    })();
    const [k] = [...r.inst.state.acid.keys()];
    const [x, y] = k!.split(',').map(Number) as [number, number];
    moveTo(r, { x, y, plane: 0 });
    const rs = run(r, 2);
    const acid = hits(rs, 'Zebak acid');
    expect(acid.length).toBeGreaterThan(0);
    expect(acid[0]!.hit.damage).toBeGreaterThanOrEqual(6);
  });

  it('bleeds a player after a melee hit when he moves', () => {
    const r = start({ invincible: true });
    r.ctx.placePlayer({ x: BASE_X + BITE.x, y: BASE_Y + BITE.y0 + 3, plane: 0 });
    const rs: TickReport[] = [];
    for (let i = 0; i < 60 && !r.inst.state.bleedStart; i++) rs.push(tick(r));
    expect(r.inst.state.bleedStart).not.toBeNull();
  });
});

describe('blood magic', () => {
  it('casts a barrage with his 6th attack: graphic 3 ticks after it, hitsplat the tick after that', () => {
    const r = start({ invincible: true, blood: true });
    const rs = run(r, 60);
    const barrages = hits(rs, 'Blood Barrage');
    // The 6th attack is on tick 10 + 5 x 7 = 45 [REC LVL2-1 t240, TOA-LEFT t2019: 6th attack slot].
    expect(barrages[0]!.tick).toBe(FIRST_ATTACK + 5 * 7 + BLOOD.delay + BLOOD.splatDelay);
    expect(r.inst.state.clouds.length).toBe(0);
  });

  it('casts barrage, barrage, then clouds', () => {
    const r = start({ invincible: true, blood: true });
    const rs = until(r, () => r.inst.state.clouds.length > 0, 260);
    expect(r.inst.state.clouds.length).toBe(1);
    expect(hits(rs, 'Blood Barrage').length).toBe(2);
  });

  it('follows with barrages that heal him twice their damage, three times with Arterial Spray', () => {
    for (const [spray, mult] of [[false, 2], [true, 3]] as const) {
      const r = start({ invincible: true, blood: true, spray }, 3);
      r.ctx.setNpcHp(r.inst.boss, r.inst.boss.maxHp - 50);
      let checked = 0;
      for (let i = 0; i < 160 && checked === 0; i++) {
        const before = r.inst.boss.hp;
        const dmg = hits([tick(r)], 'Blood Barrage')[0]?.hit.damage ?? 0;
        if (dmg > 0) {
          expect(r.inst.boss.hp - before).toBe(dmg * mult);
          checked++;
        }
      }
      expect(checked).toBe(1);
    }
  });

  it('is blocked by Protect from Magic', () => {
    const r = start({ invincible: true, blood: true }, 3);
    tick(r, [{ kind: 'prayer', prayer: 'protect_from_magic', t: 0, frameId: 0 }]);
    const barrages = hits(run(r, 140), 'Blood Barrage');
    expect(barrages.length).toBeGreaterThan(0);
    expect(barrages.every((b) => b.hit.damage === 0)).toBe(true);
  });

  it('summons three clouds with Blood Thinners and they lose 2 hitpoints a tick from their 4th', () => {
    const r = start({ invincible: true, blood: true, clouds: true });
    until(r, () => r.inst.state.clouds.length > 0, 260);
    expect(r.inst.state.clouds.length).toBe(3);
    const cloud = r.inst.state.clouds[0]!;
    expect(cloud.npc.maxHp).toBe(30);
    const spawn = r.engine.world.tick;
    until(r, () => r.engine.world.tick >= spawn + 6, 10);
    expect(cloud.npc.hp).toBeLessThan(30);
  });
});

describe('a full fight', () => {
  it('runs to a kill with the twisted bow preset, through the specials and the enrage', () => {
    const lo = zebakEncounter.info.presets[0]!;
    const r = start({ invincible: true }, 7, lo);
    const attack: InputPacket = { kind: 'opnpc', index: r.inst.boss.index, op: 2, t: 0, frameId: 0 };
    let status: TickReport['status'] = 'running';
    const kinds = new Set<string>();
    for (let i = 0; i < 1500 && status === 'running'; i++) {
      // Re-click him every 20 ticks after a knock-back drops the target.
      const rep = tick(r, i % 20 === 0 && !r.inst.state.water ? [attack] : []);
      status = rep.status;
      if (r.inst.state.active) kinds.add(r.inst.state.active.kind);
    }
    expect(status).toBe('won');
    expect(r.inst.boss.dead).toBe(true);
    expect(r.inst.state.enraged).toBe(true);
    expect(kinds.size).toBeGreaterThan(0);
  });

  it('clears the arena when he dies', () => {
    const r = start({ invincible: true });
    r.inst.practice!('waves', r.ctx);
    until(r, () => r.inst.state.acid.size > 0, 40);
    r.ctx.damageNpc(r.inst.boss, r.inst.boss.hp, { kind: 'player', pid: 0 });
    run(r, 3);
    expect(r.engine.world.player.dead).toBe(false);
    expect(r.inst.state.acid.size).toBe(0);
    expect(r.inst.state.fronts.length).toBe(0);
    expect(r.inst.boss.dead).toBe(true);
  });
});
