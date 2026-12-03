// Duke Sucellus on the real engine over a mask of the asylum floor (docs/bosses/duke.md 1): each recorded timing
// pinned to its recording (replays/bosses/dt2/OSRS-Duke-normal.bin = rq file bosses_dt2_OSRS-Duke-normal, its first
// kill t271..411; the awakened kills in replays/community/duke/OSRS-Leviathan-555-rev227-LeaguesV.bin t14958..15065
// and t15334..15469), and the assist markers' count rule.

import { describe, expect, it } from 'vitest';
import { Collision, PRAYER_HELPER_OPTION, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type OverlayItem, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { DUKE_SIZE, DUKE_TILE, ENRAGE_HP, FLOOR, ORB_ROW, SEQ, SPIKE_TILES, VENT, VENTS, gazeSafe, nearestVent, ventCentre } from './data';
import { createFight, OV, orbX, type DukeInstance } from './fight';
import { dukeEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** The floor in front of him (map dump of region 12132: x 3034..3044, y 6436..6451); his 7x7 is the npc's. */
function room() {
  const m = createCollisionMap(3008, 6400, 64, 64);
  for (let y = 6400; y < 6464; y++) {
    for (let x = 3008; x < 3072; x++) {
      if (!(x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1)) m.add(x, y, 0, Collision.Object);
    }
  }
  return m;
}

function start(options: Record<string, boolean | string> = {}, seed = 1) {
  let inst!: DukeInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...dukeEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: loadout(), collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

let pt = 0;
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });

function runN(r: Run, n: number, each?: (next: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const hits = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
/** Attack letters with the gap to the previous attack (first: from the wake), as cad.py prints the recordings. */
function cadence(r: Run): string[] {
  const L = { melee: 'M', magic: 'G', gaze: 'E', spit: 'F', bile: 'B' } as const;
  let last = 0;
  return r.s().attacks.map((a) => {
    const s = `${L[a.kind]}${a.tick - last}`;
    last = a.tick;
    return s;
  });
}
const setHp = (r: Run, hp: number) => r.ctx().setNpcHp(r.s().boss!, hp);

describe('Duke Sucellus: start and attack cycle (duke.md 2)', () => {
  it('starts awake on his recorded tile, you on the east end of the spike row', () => {
    const r = start();
    const boss = r.s().boss!;
    expect(boss.tile).toEqual(DUKE_TILE);
    expect(boss.spawn.size).toBe(DUKE_SIZE);
    expect(boss.maxHp).toBe(1697);
    expect(r.engine.world.player.tile).toEqual(T(3042, 6451));
    expect(start({ mode: 'Normal' }).s().boss!.maxHp).toBe(485);
  });

  it('normal: five melees 5 apart from the wake, the gaze, 6 to the next, three more, the flare (OSRS-Duke-normal t271..322)', () => {
    const r = start({ mode: 'Normal' });
    runN(r, 56);
    // Recorded: M5 M5 M5 M5 M5 E5 M6 M5 M5 F5 (then F3 M4 under 50%; full hp here: one spit, M4).
    expect(cadence(r).slice(0, 11)).toEqual(['M5', 'M5', 'M5', 'M5', 'M5', 'E5', 'M6', 'M5', 'M5', 'F5', 'M4']);
  });

  it('normal under 50%: two spits 3 apart, the next attack 4 after (t322 F5 F3 M4)', () => {
    const r = start({ mode: 'Normal' });
    runN(r, 46);
    setHp(r, 238);
    runN(r, 20);
    expect(cadence(r).slice(9, 12)).toEqual(['F5', 'F3', 'M4']);
  });

  it('after a volley under 75%, four standard attacks to the next, the gaze between them (t329..355: M4 M5 E5 M6 M5 F5)', () => {
    const r = start({ mode: 'Normal' });
    runN(r, 46);
    setHp(r, 238);
    runN(r, 70);
    expect(cadence(r).slice(11, 18)).toEqual(['M4', 'M5', 'E5', 'M6', 'M5', 'F5', 'F3']);
  });

  it('enraged at 121: 4-tick attacks, still 6 after a gaze, 3 after a volley, flares every 3 standard attacks (t377..411)', () => {
    const r = start({ mode: 'Normal' });
    runN(r, 4);
    setHp(r, ENRAGE_HP.Normal);
    runN(r, 120);
    const c = cadence(r);
    // M5 first (the wake gap), then 4s; E4 M6; first volley F4 F3 M3.
    expect(c.slice(0, 7)).toEqual(['M5', 'M4', 'M4', 'M4', 'M4', 'E4', 'M6']);
    expect(c.slice(7, 12)).toEqual(['M4', 'M4', 'F4', 'F3', 'M3']);
    // Three standard attacks to the next volley, the due gaze first (t393..405 M3 M4 M4 F4).
    expect(c.slice(11, 17)).toEqual(['M3', 'M4', 'E4', 'M6', 'F4', 'F3']);
  });

  it('awakened under 76%: four spits 3, 2, 2 apart, then 4 to the next attack (555-rev227 t15009..15020)', () => {
    const r = start({ bile: false });
    runN(r, 46);
    setHp(r, 1000);
    runN(r, 24);
    expect(cadence(r).slice(9, 14)).toEqual(['F5', 'F3', 'F2', 'F2', 'M4']);
  });

  it('awakened bile: 3 after the last spit, the next attack 4 after it (t15441..15460: F2 B3 M4)', () => {
    let found = false;
    for (let seed = 1; seed <= 6 && !found; seed++) {
      const r = start({}, seed);
      runN(r, 46);
      setHp(r, 1000);
      runN(r, 20);
      const c = cadence(r);
      if (c[13] === 'B3') {
        expect(c[14]).toBe('M4');
        found = true;
      }
    }
    expect(found).toBe(true);
  });
});

describe('Duke Sucellus: melee, magic, gaze (duke.md 3)', () => {
  it('icicles hit on the seq tick; the slam 2 ticks later only on the spike tile of the tick before (148/148 melees)', () => {
    const r = start({ mode: 'Normal', gaze: false, flares: false });
    const rs = runN(r, 5);
    expect(r.s().attacks[0]).toEqual({ tick: 5, kind: 'melee' });
    expect(hits(rs, 'Duke Sucellus icicles').map((h) => h.tick)).toEqual([5]);
    // Stay: the slam lands at 7. Next melee at 10: step east to 3043 on 11 (diagonal), no slam at 12.
    const rs2 = runN(r, 10, (t) => (t === 11 ? [walk(3043, 6451)] : []));
    expect(hits(rs2, 'Duke Sucellus slam').map((h) => h.tick)).toEqual([7]);
  });

  it('melee on the front row x 3035..3043, magic off it with the hit 4 ticks after the seq (proj et 120)', () => {
    const r = start({ mode: 'Normal', gaze: false, flares: false });
    const rs = runN(r, 12, (t) => (t === 1 ? [walk(3039, 6446)] : []));
    expect(r.s().attacks.map((a) => a.kind)).toEqual(['magic', 'magic']);
    expect(hits(rs, 'Duke Sucellus magic').map((h) => h.tick)).toEqual([9]);
  });

  it('the gaze: the safe tile at +3 avoids it, anywhere else takes the hit at +5 (27/27 recorded gazes)', () => {
    const run = (to: Tile) => {
      const r = start({ mode: 'Normal', flares: false });
      const rs = runN(r, 36, (t) => (t === 27 ? [walk(to.x, to.y)] : []));
      const e = r.s().attacks.find((a) => a.kind === 'gaze')!;
      return { e, hits: hits(rs, 'Duke Sucellus gaze') };
    };
    const safe = run(T(3043, 6451));
    expect(safe.e.tick).toBe(30);
    expect(safe.hits).toEqual([]);
    const bad = run(T(3041, 6451));
    expect(bad.hits.map((h) => h.tick)).toEqual([35]);
    expect(bad.hits[0]!.damage).toBeGreaterThanOrEqual(80);
    expect([3034, 3035, 3043, 3044, 3036, 3042].map((x) => gazeSafe(T(x, 6451)))).toEqual([true, true, true, true, false, false]);
  });
});

describe('Duke Sucellus: flares and vents (duke.md 4)', () => {
  it('the spit aims at the vent nearest you; it rises 2 ticks later (t322 -> vent t324)', () => {
    expect(nearestVent(T(3043, 6451))).toEqual(T(3041, 6449));
    expect(nearestVent(T(3039, 6451))).toEqual(T(3038, 6449));
    expect(nearestVent(T(3036, 6451))).toEqual(T(3035, 6449));
    expect(VENTS.map(ventCentre).map((c) => `${c.x},${c.y}`)).toContain('3042,6450');
    const r = start({ mode: 'Normal', gaze: false });
    runN(r, 60);
    const f = r.s().attacks.find((a) => a.kind === 'spit')!;
    const v = r.s().vents[0] ?? null;
    expect(v && v.rise - f.tick).toBe(2);
  });

  it('gas every 2 ticks from rise + 2 to rise + 14 while you stand in the 3x3; gone at rise + 20 (t324..344)', () => {
    const r = start({ mode: 'Normal', gaze: false });
    const rs = runN(r, 80);
    const f = r.s().attacks.find((a) => a.kind === 'spit')!;
    const rise = f.tick + 2;
    const gas = hits(rs, 'Duke Sucellus gas').map((h) => h.tick - rise);
    // You stand on (3042,6451), inside the vent at (3041,6449).
    expect(gas.filter((d) => d < 20)).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect(VENT.gone).toBe(20);
    expect(r.s().vents.every((v) => v.rise > rise)).toBe(true);
  });
});

describe('Duke Sucellus: awakened bile and orb (duke.md 6, 7)', () => {
  it('the orb starts 3 ticks after the warning on the east end, walks a tile a tick, the next pass starts west (t15038..15064)', () => {
    const r = start({ gaze: false, flares: false });
    runN(r, 2);
    setHp(r, 500);
    runN(r, 1);
    const warn = r.s().orbWarn;
    runN(r, 3);
    const orb = r.s().orb!;
    expect(r.engine.world.tick - warn).toBe(3);
    expect(orb.tile).toEqual(T(ORB_ROW.east, ORB_ROW.y));
    expect([0, 1, 2, 10, 11].map((a) => orbX({ orbWest: true }, a))).toEqual([3044, 3044, 3043, 3035, 3034]);
    runN(r, 11);
    expect(r.s().orb).toBeNull();
    runN(r, 1);
    expect(r.s().orb!.tile).toEqual(T(ORB_ROW.west, ORB_ROW.y));
  });

  it('bile pools hurt from the tick after you stand on one, and clear 9 ticks after the bile (555 t15449..15454; 3285 t20259..20268)', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const r = start({}, seed);
      runN(r, 46);
      setHp(r, 1000);
      const rs = runN(r, 30);
      const b = r.s().attacks.find((a) => a.kind === 'bile');
      if (!b) continue;
      const pool = hits(rs, 'Duke Sucellus bile').map((h) => h.tick - b.tick);
      expect(pool[0]).toBe(2);
      expect(Math.max(...pool)).toBeLessThanOrEqual(9);
      expect(r.s().pools.size).toBe(0);
      return;
    }
    throw new Error('no bile in 6 seeds');
  });
});

describe('Duke Sucellus: assists', () => {
  it('prayer helper: magic counted to the landing while a shot flies, else melee', () => {
    const r = start({ mode: 'Normal', gaze: false, flares: false, [PRAYER_HELPER_OPTION]: true });
    runN(r, 6, (t) => (t === 1 ? [walk(3039, 6446)] : []));
    const pr = (r.engine.snapshot().overlay ?? []).filter((o): o is Extract<OverlayItem, { kind: 'prayer' }> => o.kind === 'prayer');
    expect(pr).toEqual([expect.objectContaining({ prayer: 'protect_from_magic', ticks: 3 })]);
  });

  it('every counted marker reads 1 last on its deciding tick, never 0, never after', () => {
    for (const mode of ['Awakened', 'Normal']) {
      for (const seed of [1, 2, 3]) {
        const opts: Record<string, boolean | string> = Object.fromEntries(dukeEncounter.info.options.map((o) => [o.id, o.default]));
        const r = start({ ...opts, mode }, seed);
        let rnd = seed * 9301 + 49297;
        const next = (n: number): number => ((rnd = (rnd * 9301 + 49297) % 233280), Math.floor((rnd / 233280) * n));
        let ones = new Set<string>();
        const bad: string[] = [];
        for (let t = 1; t <= 400; t++) {
          if (t === 150) setHp(r, Math.floor(r.s().boss!.maxHp * 0.3));
          const p = r.engine.world.player.tile;
          runN(r, 1, () => (t % 3 === 0 ? [walk(p.x + next(5) - 2, p.y + next(5) - 2)] : []));
          const now = new Set<string>();
          for (const o of r.engine.snapshot().overlay ?? []) {
            if (o.kind === 'marker') {
              const k = `${o.tile.x},${o.tile.y},${o.size}`;
              if (typeof o.count === 'number' && o.count < 1) bad.push(`${t} ${k} reads ${o.count}`);
              if (ones.has(k) && !(typeof o.count === 'number' && o.count >= 1)) bad.push(`${t} ${k} after 1`);
              if (o.count === 1) now.add(k);
            } else if (o.kind === 'actorText' && /^-?\d+$/.test(o.text) && Number(o.text) < 1) bad.push(`${t} text ${o.text}`);
          }
          ones = now;
          if (!r.s().boss) break;
        }
        expect(bad).toEqual([]);
      }
    }
  });

  it('assets: every seq and the spike row', () => {
    expect(SPIKE_TILES.length).toBe(7);
    expect(dukeEncounter.assets({}).seqs).toContain(SEQ.gaze);
    expect(dukeEncounter.info.options.some((o) => o.id === OV.vents)).toBe(true);
  });
});
