// Bork and the Smorks on the real engine over a mask of the room (docs/bosses/bork.md): each recorded timing in data.ts
// pinned, the stomp shelter scored on recorded slams, and whole fights run to a kill and to the player's death.

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type NpcController, type TickReport, type Tile,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import {
  BEAT2, BEAT_PRAYED, BOMB_LAND, BOMB_SAY, BORK_GONE, BORK_HP, ENRAGE, FIRST_GONG, FIRST_SHOT, FLOOR, MISS, NAPALM_SAY, OIL_AT, OIL_TICKS,
  NAPALM_BLOBS, SHOT_END, SLAMS, SMORKS_DEATH_SPOTS, SMORKS_HP, SPEEDS, START_TICK, STUN, STUN_SMORKS, afterBomb, afterNapalm,
} from './data';
import { beatDelay, createFight, edgeDistance, napalmTiles, onFloor, sheltered, slamFoot, type BorkInstance } from './fight';
import { borkEncounter } from '.';

/** The open floor (cache collision of region 16727 and every recorded slam); everything else blocks. */
function room() {
  const m = createCollisionMap(4160, 5568, 64, 64);
  for (let y = 5568; y < 5632; y++) for (let x = 4160; x < 4224; x++) if (!onFloor({ x, y, plane: 0 })) m.add(x, y, 0, Collision.Object);
  return m;
}

interface Emitted { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; locs: Set<number> }

function start(options: Record<string, boolean | string> = { invincible: true }, preset = 0, seed = 7) {
  let inst!: BorkInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), locs: new Set() };
  const spy = (c: EncounterContext): EncounterContext => new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'spawnNpc') emitted.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'playSeq') emitted.seqs.add(a[1] as number);
        if (key === 'spotAnim' || key === 'mapAnim') emitted.spots.add(a[1] as number);
        if (key === 'projectile' || key === 'projectileToTile') emitted.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (key === 'sound') emitted.sounds.add(a[0] as number);
        if (key === 'soundAt') emitted.sounds.add(a[1] as number);
        if (key === 'addLoc') emitted.locs.add((a[0] as { id: number }).id);
        return f.apply(target, a);
      };
    },
  });
  const wrap = (k: NpcController): NpcController => ({
    tick: (n, c) => k.tick(n, spy(c)),
    onHit: k.onHit && ((n, d, b, c, src) => k.onHit!(n, d, b, spy(c), src)),
    modifyIncoming: k.modifyIncoming && ((n, h, c) => k.modifyIncoming!(n, h, spy(c))),
    onDeath: k.onDeath && ((n, c) => k.onDeath!(n, spy(c))),
  });
  const enc: Encounter = {
    ...borkEncounter,
    create: (c) => {
      ctx = spy(c);
      inst = createFight(ctx);
      return {
        ...inst,
        controller: (n) => { const k = inst.controller(n); return k && wrap(k); },
        onTickStart: (cc) => inst.onTickStart!(spy(cc)),
      };
    },
  };
  const e = createEngine();
  e.start({ encounter: enc, options, loadout: borkEncounter.info.presets[preset]!, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { e, inst: () => inst, ctx: () => ctx, emitted };
}

const run = (e: ReturnType<typeof createEngine>, n: number, packets: InputPacket[] = []): TickReport[] => Array.from({ length: n }, (_, i) => e.runTick(i === 0 ? packets : []));
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsOnPlayer = (rs: TickReport[]): (Hit & { at: number })[] =>
  rs.flatMap((r) => r.events.filter((ev): ev is Hit => ev.kind === 'hit' && ev.target.kind === 'player').map((h) => ({ ...h, at: r.tick })));
const ticksOf = (inst: BorkInstance, what: string): number[] => inst.state.log.filter((l) => l.what === what).map((l) => l.tick);
const shotTicks = (inst: BorkInstance): number[] => inst.state.log.filter((l) => ['ranged', 'magic', 'napalm', 'bomb'].includes(l.what)).map((l) => l.tick);
const attack = (index: number): InputPacket => ({ kind: 'opnpc', index, op: 2, t: 0, frameId: 0 });
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const MAX_TICKS = 12000;

/** Recorded safe (undusted) floor tiles of one slam per Bork position, as offsets from 4184,5591 [REC docs/bosses/bork.md 6]. */
const RECORDED_SAFE: readonly { bork: Tile; safe: string }[] = [
  { bork: T(4186, 5600), safe: '7,6 8,5 8,6 9,3 9,4 9,5 9,6 9,7 9,8 9,9 10,2 10,3 10,4 10,5 10,6 10,7 10,8 11,1 11,2 11,3 11,4 11,5 11,6 11,7 11,8 12,0 12,1 12,2 12,3 12,4 12,5 12,6 12,7 12,8 13,0 13,1 13,2 13,3 13,4 13,5 13,6 13,7 14,1 14,2 14,3 14,4 14,5 14,6 14,7' },
  { bork: T(4193, 5599), safe: '0,1 0,2 0,3 0,4 0,5 0,6 0,7 0,8 1,1 1,2 1,3 1,4 1,5 1,6 1,7 1,8 2,2 2,3 2,4 2,5 2,6 2,7 2,8 2,9 3,3 3,4 3,5 3,6 3,7 3,8 3,9 4,4 4,5 4,6 4,7 4,8 4,9 5,5 5,6 5,7 5,8 5,9 6,5 6,6 7,6' },
  { bork: T(4190, 5594), safe: '1,16 2,14 2,15 2,16 3,12 3,13 3,14 3,15 3,16 4,10 4,11 4,12 4,13 4,14 4,15 4,16 5,8 5,9 5,10 5,11 5,12 5,13 5,14 5,15 5,16 6,10 6,11 6,12 6,13 6,14 6,15 6,16 7,10 7,11 7,12 7,13 7,14 7,15 7,16 8,10 8,11 8,12 8,13 8,14 8,15 8,16 9,11 9,12 9,13 9,14 9,15 9,16' },
];

/** Recorded dust map anims as "dx,dy:delay" from 4184,5591 [REC -01: first beat t784 (Bork on 4190,5603), slams t841 / t844 (Bork on 4186,5600); 20 tiles each]. */
const REC_BEAT = '5,11:6 5,12:5 5,13:4 5,14:3 5,15:4 5,16:5 6,11:5 6,16:4 7,11:4 7,16:3 8,11:3 8,16:2 9,11:4 9,16:3 10,11:5 10,12:4 10,13:3 10,14:2 10,15:3 10,16:4';
const REC_SLAM1 = '0,1:12 0,9:4 1,0:12 2,9:2 3,9:1 4,8:1 4,9:0 4,10:1 5,9:1 6,0:11 6,10:3 7,16:10 9,0:14 10,9:6 11,0:16 13,8:10 13,16:16 14,8:11 14,15:16 3,0:10';
const REC_SLAM2 = '0,1:14 0,10:5 1,0:14 3,10:2 4,10:1 5,9:1 5,10:0 5,11:1 6,10:1 6,0:11 6,11:2 7,16:8 9,0:14 10,9:6 11,0:16 13,8:10 13,16:14 14,8:11 14,15:14 3,0:12';
const fixture = (s: string): [number, number, number][] =>
  s.split(' ').map((p) => { const [xy, d] = p.split(':'); const [x, y] = xy!.split(',').map(Number); return [4184 + x!, 5591 + y!, Number(d)]; });

describe('bork and the smorks', () => {
  it('first beat FIRST_GONG and first shot FIRST_SHOT ticks after the start, then every 7', () => {
    const { e, inst } = start();
    run(e, 40);
    const gongs = ticksOf(inst(), 'gong');
    expect(gongs[0]).toBe(START_TICK + FIRST_GONG);
    expect(gongs[1]! - gongs[0]!).toBe(SPEEDS[0]);
    expect(shotTicks(inst())[0]).toBe(START_TICK + FIRST_SHOT);
  });

  it('beats twice: on the gong and BEAT2 later, 8 at most through Protect from Melee', () => {
    const { e, inst } = start({ invincible: true, quickPrayersOn: true });
    const rs = run(e, 80);
    const gongs = ticksOf(inst(), 'gong');
    const beats = hitsOnPlayer(rs).filter((h) => h.label === 'Bork drum beat' || h.label === 'Bork second beat');
    expect(beats.filter((h) => h.label === 'Bork drum beat').map((h) => h.at)).toEqual(gongs);
    const second = beats.filter((h) => h.label === 'Bork second beat').map((h) => h.at);
    expect(second.length).toBeGreaterThan(0);
    for (const t of second) expect(gongs).toContain(t - BEAT2);
    expect(Math.max(...beats.map((h) => h.damage))).toBeLessThanOrEqual(BEAT_PRAYED);
  });

  it('a player two tiles off at the end of gong + 1 takes no second beat', () => {
    const { e, inst, ctx } = start();
    run(e, START_TICK + FIRST_GONG);
    const g = ticksOf(inst(), 'gong')[0]!;
    expect(e.world.tick).toBe(g);
    const b = inst().state.bork.tile;
    ctx().placePlayer(T(b.x - 3, b.y));
    const rs = run(e, 3);
    expect(hitsOnPlayer(rs).filter((h) => h.label === 'Bork second beat')).toEqual([]);
  });

  it('shot 2 of each 6 is the napalm (said 1 tick before), shot 4 or 5 the big bomb (said 2 before); shots land 5 ticks on at speed 7', () => {
    const { e, inst } = start({ invincible: true, quickPrayersOn: true });
    const rs = run(e, 120);
    const log = inst().state.log.filter((l) => ['ranged', 'magic', 'napalm', 'bomb'].includes(l.what));
    expect(log[1]!.what).toBe('napalm');
    expect(log[1]!.tick - log[0]!.tick).toBe(SPEEDS[0] + NAPALM_SAY);
    expect(log[2]!.tick - log[1]!.tick).toBe(afterNapalm(SPEEDS[0]));
    const bomb = log.findIndex((l) => l.what === 'bomb');
    expect([3, 4]).toContain(bomb);
    expect(log[bomb]!.tick - log[bomb - 1]!.tick).toBe(SPEEDS[0] + BOMB_SAY);
    const first = log[0]!;
    const landed = hitsOnPlayer(rs).find((h) => h.label.startsWith('Smorks ') && h.label !== 'Smorks napalm');
    expect(landed!.at).toBe(first.tick + SHOT_END[7]! / 30);
  });

  it('napalm leaves oil OIL_AT ticks after the shot for OIL_TICKS; standing on it burns 6-7 a tick', () => {
    const { e, inst, ctx } = start();
    run(e, 5);
    inst().practice!('napalm', ctx());
    run(e, 2);
    const shot = ticksOf(inst(), 'napalm')[0]!;
    // Said on the tick after the practice action, shot NAPALM_SAY later.
    expect(shot).toBe(e.world.tick);
    run(e, OIL_AT);
    expect(inst().state.oil.size).toBeGreaterThan(0);
    const [o] = [...inst().state.oil.values()];
    expect(o!.until).toBe(shot + OIL_AT + OIL_TICKS);
    ctx().placePlayer(o!.tile);
    const rs = run(e, 3);
    const burns = hitsOnPlayer(rs).filter((h) => h.label === 'Napalm oil');
    expect(burns.length).toBeGreaterThan(0);
    for (const b of burns) expect(b.damage === 6 || b.damage === 7).toBe(true);
  });

  it('a big bomb on Bork stuns him: angry 14, stomp 16, slams 1/4/7/10 on, beats again 33 after; the Smorks wait 33 + speed', () => {
    const { e, inst, ctx } = start();
    run(e, 3);
    // Under him the target tile is in his 4x4 and he does not move.
    ctx().placePlayer(T(inst().state.bork.tile.x + 1, inst().state.bork.tile.y + 1));
    inst().practice!('bomb', ctx());
    run(e, 4);
    const shot = ticksOf(inst(), 'bomb')[0]!;
    run(e, 60);
    const stun = ticksOf(inst(), 'stun')[0]!;
    expect(stun).toBe(shot + BOMB_LAND);
    const stomp = ticksOf(inst(), 'stomp')[0]!;
    expect(stomp).toBe(stun + STUN.stomp);
    expect(ticksOf(inst(), 'slam').slice(0, 4)).toEqual(SLAMS.map((k) => stomp + k));
    expect(ticksOf(inst(), 'gong').find((t) => t > stun)).toBe(stun + STUN.gong);
    expect(shotTicks(inst()).find((t) => t > shot)).toBe(stun + STUN_SMORKS + SPEEDS[0]);
    expect(inst().state.armourOffUntil).toBe(stun + 32);
  });

  it('a missed big bomb: stomp MISS.stomp after the shot, the Smorks keep shooting', () => {
    const { e, inst, ctx } = start();
    run(e, 3);
    ctx().placePlayer(T(FLOOR.x0 + 1, FLOOR.y0));
    inst().practice!('bomb', ctx());
    run(e, 4);
    const shot = ticksOf(inst(), 'bomb')[0]!;
    run(e, 30);
    expect(ticksOf(inst(), 'stun')).toEqual([]);
    expect(ticksOf(inst(), 'bomb-miss')).toEqual([shot + BOMB_LAND]);
    expect(ticksOf(inst(), 'stomp')[0]).toBe(shot + MISS.stomp);
    expect(shotTicks(inst()).find((t) => t > shot)).toBe(shot + afterBomb(SPEEDS[0]));
    expect(ticksOf(inst(), 'gong').find((t) => t > shot + BOMB_LAND)).toBe(shot + MISS.gong);
  });

  it('a missed big bomb splashes fire within 1 of its tile and leaves oil a tick later', () => {
    const { e, inst, ctx, emitted } = start();
    run(e, 3);
    const target = T(FLOOR.x0 + 1, FLOOR.y0 + 1);
    ctx().placePlayer(target);
    inst().practice!('bomb', ctx());
    run(e, 4);
    const shot = ticksOf(inst(), 'bomb')[0]!;
    ctx().placePlayer(T(FLOOR.x1 - 1, FLOOR.y1 - 1));
    run(e, shot + BOMB_LAND - e.world.tick);
    expect(inst().state.oil.size).toBe(0);
    expect(emitted.spots.has(4046)).toBe(true);
    expect(emitted.sounds.has(12250)).toBe(true);
    run(e, 1);
    const oil = [...inst().state.oil.values()].map((o) => o.tile);
    expect(oil).toContainEqual(target);
    for (const t of oil) expect(Math.max(Math.abs(t.x - target.x), Math.abs(t.y - target.y))).toBeLessThanOrEqual(1);
  });

  it('the stomp shelter never calls a recorded dusted tile safe and finds most recorded safe tiles', () => {
    let found = 0;
    let total = 0;
    for (const c of RECORDED_SAFE) {
      const safe = new Set(c.safe.split(' ').map((p) => p.split(',').map(Number)).map(([x, y]) => `${4184 + x!},${5591 + y!}`));
      for (let x = FLOOR.x0; x <= FLOOR.x1; x++) {
        for (let y = FLOOR.y0; y <= FLOOR.y1; y++) {
          const t = T(x, y);
          if (!onFloor(t) || edgeDistance(c.bork, 4, t) === 0) continue;
          if (sheltered(c.bork, t)) expect(safe.has(`${x},${y}`), `${x},${y} vs bork ${c.bork.x},${c.bork.y}`).toBe(true);
          if (safe.has(`${x},${y}`)) { total++; if (sheltered(c.bork, t)) found++; }
        }
      }
    }
    expect(found / total).toBeGreaterThan(0.8);
  });

  it('a slam hits only off the shelter', () => {
    const { e, inst, ctx } = start({ invincible: true });
    run(e, 3);
    inst().practice!('stomp', ctx());
    const b = inst().state.bork.tile;
    const safe = [...Array(15).keys()].flatMap((dx) => [...Array(17).keys()].map((dy) => T(FLOOR.x0 + dx, FLOOR.y0 + dy)))
      .find((t) => onFloor(t) && edgeDistance(b, 4, t) > 1 && sheltered(b, t))!;
    ctx().placePlayer(safe);
    const rs = run(e, 16);
    expect(ticksOf(inst(), 'slam')).toHaveLength(4);
    expect(hitsOnPlayer(rs).filter((h) => h.label === 'Bork stomp')).toEqual([]);
  });

  it('napalm splashes its tile and 2x2 clumps within 3 of it, on the floor only', () => {
    let seed = 1;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 200; i++) {
      const target = T(4186 + (i % 9), 5594 + (i % 11));
      if (!onFloor(target)) continue;
      const tiles = napalmTiles(target, rnd);
      expect(tiles).toContainEqual(target);
      expect(tiles.length).toBeLessThanOrEqual(1 + 4 * NAPALM_BLOBS.max);
      for (const t of tiles) {
        expect(onFloor(t)).toBe(true);
        expect(Math.max(Math.abs(t.x - target.x), Math.abs(t.y - target.y))).toBeLessThanOrEqual(3);
      }
    }
  });

  it('beat dust delays: Manhattan from his SW + (2, 2), the recorded first beat of -01 (t784)', () => {
    const sw = T(4190, 5603);
    for (const [x, y, d] of fixture(REC_BEAT)) expect(beatDelay(sw, T(x, y)), `${x},${y}`).toBe(d);
  });

  it('slam dust delays: Manhattan from the foot, the recorded first two slams of -01 (t841, t844)', () => {
    const sw = T(4186, 5600);
    expect(slamFoot(sw, 0)).toEqual(T(4188, 5600));
    expect(slamFoot(sw, 1)).toEqual(T(4189, 5601));
    expect(slamFoot(sw, 2)).toEqual(slamFoot(sw, 0));
    for (const [i, rec] of [[0, REC_SLAM1], [1, REC_SLAM2]] as const) {
      const f = slamFoot(sw, i);
      for (const [x, y, d] of fixture(rec)) expect(Math.abs(x - f.x) + Math.abs(y - f.y), `${i} ${x},${y}`).toBe(d);
    }
  });

  it('the fight emits the recorded dust delays, sound 10051 on both beats and every slam, and dust under him', () => {
    const sounds: { tick: number; id: number }[] = [];
    const anims: { tick: number; tile: Tile; delay: number }[] = [];
    const { e, inst, ctx } = start();
    const c0 = ctx();
    const soundAt = c0.soundAt.bind(c0);
    const mapAnim = c0.mapAnim.bind(c0);
    Object.assign(c0, {
      soundAt: (t: Tile, id: number, r: number, d?: number) => { sounds.push({ tick: c0.now, id }); soundAt(t, id, r, d); },
      mapAnim: (t: Tile, id: number, h: number, d?: number) => { if (id === 4395) anims.push({ tick: c0.now, tile: t, delay: d ?? 0 }); mapAnim(t, id, h, d); },
    });
    run(e, START_TICK + FIRST_GONG);
    const g = ticksOf(inst(), 'gong')[0]!;
    run(e, 3);
    expect(sounds.filter((s) => s.id === 10051).map((s) => s.tick)).toEqual([g, g + BEAT2]);
    inst().practice!('stomp', ctx());
    run(e, 20);
    const slams = ticksOf(inst(), 'slam');
    expect(slams).toHaveLength(4);
    for (const t of slams) expect(sounds.some((s) => s.id === 10051 && s.tick === t)).toBe(true);
    const b = inst().state.bork.tile;
    const first = anims.filter((a) => a.tick === slams[0]);
    expect(first.some((a) => edgeDistance(b, 4, a.tile) === 0)).toBe(true);
    const f = slamFoot(b, 0);
    for (const a of first) expect(a.delay).toBe(Math.abs(a.tile.x - f.x) + Math.abs(a.tile.y - f.y));
  });

  // Recorded openings, ticks from "Challenge started" (= the sim's START_TICK) [REC -01 and -03]: Bork's seqs, the
  // Smorks' seqs and says, area sounds. In -01 the big bomb is shot 4 and lands on Bork; in -03 it is shot 5.
  const OPENINGS = [
    {
      name: '-01', bombPos: 4, until: 49,
      gong: [8, 15, 22, 29, 36, 43], shots: '13:14554 21:14554 34:14554 43:14555', says: [20, 41, 48], stun: 48,
      sounds: '8:10051 10:10051 15:10051 17:10051 21:12240 22:10051 24:10051 25:12239 29:10051 31:10051 36:10051 38:10051 43:10051 43:12248 45:10051',
    },
    {
      name: '-03', bombPos: 5, until: 51,
      gong: [8, 15, 22, 29, 36, 43, 50], shots: '13:14554 21:14554 34:14554 41:14554 50:14555', says: [20, 48], stun: -1,
      sounds: '',
    },
  ] as const;
  for (const rec of OPENINGS) {
    it(`replays the opening of ${rec.name} tick by tick: beats, shots, says and sounds`, () => {
      const { e, inst, ctx } = start();
      const c0 = ctx();
      const seqs: string[] = [];
      const sounds: string[] = [];
      const says: number[] = [];
      const orig = { playSeq: c0.playSeq.bind(c0), soundAt: c0.soundAt.bind(c0), say: c0.say.bind(c0) };
      const rel = (): number => c0.now - START_TICK;
      Object.assign(c0, {
        playSeq: (r: never, id: number) => { if (id === 14554 || id === 14555) seqs.push(`${rel()}:${id}`); orig.playSeq(r, id); },
        soundAt: (t: Tile, id: number, r: number, d?: number) => { sounds.push(`${rel()}:${id}`); orig.soundAt(t, id, r, d); },
        say: (n: never, text: string) => { if ((n as { index: number }).index === inst().state.smorks.index) says.push(rel()); orig.say(n, text); },
      });
      let oilAt = -1;
      while (rel() < rec.until) {
        // Force the recorded big bomb slot; for -01 stand under Bork so the bomb lands on him.
        if (rel() === FIRST_SHOT + 1) inst().state.bombPos = rec.bombPos;
        if (rec.stun > 0 && rel() === rec.stun - BOMB_LAND - 2) ctx().placePlayer(T(inst().state.bork.tile.x + 1, inst().state.bork.tile.y + 1));
        e.runTick([]);
        if (oilAt < 0 && inst().state.oil.size > 0) oilAt = rel();
      }
      expect(ticksOf(inst(), 'gong').map((t) => t - START_TICK).filter((t) => t <= rec.until)).toEqual([...rec.gong]);
      expect(seqs.join(' ')).toBe(rec.shots);
      expect(says.filter((t) => t <= rec.until)).toEqual([...rec.says]);
      expect(oilAt).toBe(26);
      if (rec.stun > 0) expect(ticksOf(inst(), 'stun').map((t) => t - START_TICK)).toEqual([rec.stun]);
      // Order within a tick is not recorded meaningfully: compare sorted.
      const sorted = (l: readonly string[]): string => [...l].sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b)).join(' ');
      if (rec.sounds) expect(sorted(sounds.filter((s) => parseInt(s) <= 45))).toBe(sorted(rec.sounds.split(' ')));
    });
  }

  it('Bork steps on a beat tick when the player is 2+ tiles off', () => {
    const { e, inst, ctx } = start();
    run(e, START_TICK + FIRST_GONG - 1);
    ctx().placePlayer(T(FLOOR.x0 + 1, FLOOR.y0 + 1));
    const before = inst().state.bork.tile;
    run(e, 1);
    expect(ticksOf(inst(), 'gong')[0]).toBe(e.world.tick);
    expect(inst().state.bork.tile).not.toEqual(before);
  });

  it('the Smorks death graphics play 2 ticks after "Uh oh."', () => {
    const { e, inst, ctx } = start();
    const c0 = ctx();
    const spotAnim = c0.spotAnim.bind(c0);
    const at: number[] = [];
    Object.assign(c0, { spotAnim: (a: never, id: number, h: number, d?: number) => { if (id === 4060) at.push(c0.now); spotAnim(a, id, h, d); } });
    run(e, 3);
    ctx().damageNpc(inst().state.smorks, inst().state.smorks.hp, { kind: 'player', pid: 0 });
    run(e, 5);
    expect(at).toEqual([inst().state.smorksDeath + SMORKS_DEATH_SPOTS]);
  });

  it('every 25% the Smorks lose: the tier lines and one tick faster', () => {
    const { e, inst, ctx } = start();
    run(e, 3);
    ctx().setNpcHp(inst().state.smorks, Math.floor(SMORKS_HP * 0.74));
    run(e, 30);
    expect(inst().state.tier).toBe(1);
    const gongs = ticksOf(inst(), 'gong');
    expect(gongs[1]! - gongs[0]!).toBe(SPEEDS[1]);
  });

  it('Bork dead: gone BORK_GONE later; the Smorks shout, then shoot every 2 with napalm gaps of 3', () => {
    const { e, inst, ctx } = start();
    run(e, 3);
    ctx().damageNpc(inst().state.bork, inst().state.bork.hp, { kind: 'player', pid: 0 });
    run(e, 1);
    const died = inst().state.borkDeath;
    expect(died).toBeGreaterThan(0);
    run(e, 40);
    expect(e.world.npcs.some((n) => n.index === inst().state.bork.index && !n.dead)).toBe(false);
    expect(inst().state.enraged).toBe(true);
    const shots = shotTicks(inst()).filter((t) => t > died);
    expect(shots[0]).toBe(died + ENRAGE.first);
    const log = inst().state.log.filter((l) => l.tick > died && ['ranged', 'magic', 'napalm'].includes(l.what));
    for (let i = 1; i < log.length; i++) {
      const gap = log[i]!.tick - log[i - 1]!.tick;
      expect(gap).toBe(log[i]!.what === 'napalm' ? ENRAGE.napalmGap : log[i - 1]!.what === 'napalm' ? ENRAGE.afterNapalm : ENRAGE.speed);
    }
    expect(log.some((l) => l.what === 'bomb')).toBe(false);
    expect(BORK_GONE).toBe(7);
  });

  it('the Smorks dead first: Bork stomps without end', () => {
    const { e, inst, ctx } = start();
    run(e, 3);
    ctx().damageNpc(inst().state.smorks, inst().state.smorks.hp, { kind: 'player', pid: 0 });
    run(e, 40);
    expect(ticksOf(inst(), 'stomp').length).toBeGreaterThanOrEqual(3);
    expect(ticksOf(inst(), 'gong').filter((t) => t > inst().state.smorksDeath)).toEqual([]);
  });

  it('the manifest holds every id the fight emits', () => {
    const { e, inst, ctx, emitted } = start({ invincible: true });
    run(e, 3);
    ctx().placePlayer(T(inst().state.bork.tile.x + 1, inst().state.bork.tile.y + 1));
    inst().practice!('bomb', ctx());
    run(e, 60);
    inst().practice!('napalm', ctx());
    run(e, 20);
    ctx().damageNpc(inst().state.bork, inst().state.bork.hp, { kind: 'player', pid: 0 });
    run(e, 30);
    ctx().damageNpc(inst().state.smorks, inst().state.smorks.hp, { kind: 'player', pid: 0 });
    run(e, 15);
    const m = borkEncounter.assets({});
    for (const id of emitted.npcs) expect(m.npcs).toContain(id);
    for (const id of emitted.seqs) expect(m.seqs).toContain(id);
    for (const id of emitted.spots) expect(m.spotAnims).toContain(id);
    for (const id of emitted.sounds) expect(m.sounds).toContain(id);
    for (const id of emitted.locs) expect(m.locs).toContain(id);
    expect(emitted.seqs.size).toBeGreaterThan(5);
    expect(m.npcs).toContain(borkEncounter.info.lobbyNpcId);
  });

  it('a preset fight runs to a kill: the Smorks first, then Bork', () => {
    const { e, inst } = start({ invincible: true, prepot: true, quickPrayersOn: true }, 0);
    let status: TickReport['status'] = 'running';
    while (status === 'running' && e.world.tick < MAX_TICKS) {
      const s = inst().state;
      const target = !s.smorks.dead && s.smorksDeath < 0 ? s.smorks : s.bork;
      const packets = !target.dead && e.world.player.interaction?.npcIndex !== target.index ? [attack(target.index)] : [];
      status = e.runTick(packets).status;
    }
    expect(status).toBe('won');
    expect(inst().state.borkDeath).toBeGreaterThan(inst().state.smorksDeath);
    expect(BORK_HP).toBe(1650);
  });

  it('with Invincible off and no prayers the player dies', () => {
    const { e } = start({ invincible: false, quickPrayersOn: false });
    let status: TickReport['status'] = 'running';
    while (status === 'running' && e.world.tick < 3000) status = e.runTick([]).status;
    expect(status).toBe('lost');
  });
});
