// The Yama encounter's recorded timings (docs/bosses/yama.md), run on the real engine over the arena floor. Sources
// are recording file ids: 80 = replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster, 664 =
// OSRS-Yama-800, 252 = OSRS-Yama-799 (contracts).

import { describe, expect, it } from 'vitest';
import { INVENTORY_SIZE, type Encounter, type EncounterContext, type EncounterOptions, type HitSpec, type InputPacket, type OverlayItem } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { FLOOR_ROWS, GLYPHS_A, JUDGE, PLAYER_START, SPOT, STONES, TIMING, crashShadows, onFloor, onPlatform, p3Slot, waveHalfTicks } from './data';
import { NORMAL, readOptions, type YamaInstance, type YamaState } from './fight';
import { yamaEncounter } from '.';

const X0 = 1470;
const Y0 = 10060;
function room() {
  const rows: string[] = [];
  const pocket = (x: number, y: number) => (x === 1479 && y >= 10076 && y <= 10078) || (y === 10077 && x >= 1478 && x <= 1480) || STONES.some((s) => s.tile.x === x && s.tile.y === y);
  for (let y = 10104; y >= Y0; y--) {
    let r = '';
    for (let x = X0; x <= 1522; x++) r += onFloor(x, y) || onPlatform(x, y) || pocket(x, y) ? '.' : '#';
    rows.push(r);
  }
  return collisionFromMask(rows, X0, Y0);
}

function start(options: EncounterOptions = {}, seed = 1) {
  let ctx!: EncounterContext;
  let inst!: YamaInstance;
  const hits: HitSpec[] = [];
  const enc: Encounter = {
    ...yamaEncounter,
    create: (c) => {
      ctx = c;
      const [q, qIf] = [c.queueHit.bind(c), c.queueHitIf.bind(c)];
      Object.assign(c, { queueHit: (h: HitSpec) => (hits.push(h), q(h)), queueHitIf: (h: HitSpec, f: () => boolean) => (hits.push(h), qIf(h, f)) });
      return (inst = yamaEncounter.create(c) as YamaInstance);
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: loadout(), collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const s = (): YamaState => inst.state;
  const run = (to: number, packets: Record<number, InputPacket[]> = {}) => {
    while (engine.world.tick < to) engine.runTick(packets[engine.world.tick + 1] ?? []);
  };
  return { engine, ctx: () => ctx, inst: () => inst, s, run, hits };
}

const ticksOf = (s: YamaState, re: RegExp) => s.log.filter((x) => re.test(x.what)).map((x) => x.tick);

describe('Yama module', () => {
  it('presets carry 28 slots; options and assets are consistent', () => {
    for (const p of yamaEncounter.info.presets) expect(p.inventory).toHaveLength(INVENTORY_SIZE);
    const ids = yamaEncounter.info.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('fight');
    expect(yamaEncounter.assets({}).npcs).toContain(yamaEncounter.info.lobbyNpcId);
    expect(yamaEncounter.assets({}).regions).toEqual(yamaEncounter.regions({}));
  });

  it('opens the setup directly: Normal is the Contract option\'s first and default value', () => {
    expect(yamaEncounter.info.variants).toBeUndefined();
    const c = yamaEncounter.info.options.find((o) => o.id === 'contract')!;
    expect(c.kind === 'choice' && c.choices[0]).toBe(NORMAL);
    expect(c.default).toBe(NORMAL);
    expect(readOptions({ contract: NORMAL }).contract).toBeNull();
    expect(readOptions({ contract: 'Acquisition' }).contract).toBe('Acquisition');
    // A value that no longer exists, and nothing at all, fall back to Normal.
    expect(readOptions({ contract: 'Gone' }).contract).toBeNull();
    expect(readOptions({}).contract).toBeNull();
    // Replays from the old Normal / Contracts chooser.
    expect(readOptions({ fight: 'Normal', contract: 'Forfeit Breath' }).contract).toBeNull();
    expect(readOptions({ fight: 'Contract', contract: 'Divine Severance' }).contract).toBe('Divine Severance');
  });
});

describe('Yama phase 1 (file 80 t4022-4102, every kill in 80 and 664)', () => {
  it('glyphs at summon + 5, attacks every 8 from + 8, the special on the second slot', () => {
    const f = start();
    f.run(60);
    const s = f.s();
    expect(ticksOf(s, /^start p1$/)).toEqual([0]);
    expect(s.glyphs).toHaveLength(5);
    // t4022 summon, t4030 first auto, t4038 first special, t4046 / 4054 autos.
    const attacks = ticksOf(s, /^(auto|melee|special|flares)/);
    expect(attacks.slice(0, 4)).toEqual([8, 16, 24, 32]);
    expect(ticksOf(s, /^special/)[0]).toBe(16);
  });

  it('an auto hits and reads the prayer 3 ticks after its glow on you (478 recorded autos)', () => {
    const f = start();
    f.run(9);
    const h = f.hits.find((x) => x.label.startsWith('Yama ranged') || x.label.startsWith('Yama magic'))!;
    expect(h.prayerTick).toBe(8 + TIMING.autoHit);
    expect(h.applyTick).toBe(8 + TIMING.autoHit);
  });

  it('the first auto is the element opposite the first special, set A holds the special (t4027: fire A, ranged first)', () => {
    for (const seed of [1, 77, 1234, 99991, 424242, 31337, 8, 2024]) {
      const f = start({}, seed);
      f.run(17);
      const s = f.s();
      expect(s.log.find((x) => x.what.startsWith('auto'))!.what).toBe(s.firstSpec === 'fire' ? 'auto ranged' : 'auto magic');
      expect(s.log.find((x) => x.what.startsWith('special'))!.what).toBe(`special ${s.firstSpec}`);
      expect(s.glyphs.filter((g) => GLYPHS_A.some((a) => a.x === g.tile.x && a.y === g.tile.y)).every((g) => g.element === s.firstSpec)).toBe(true);
    }
  });

  it('a special lands 6 ticks after its cast (82 specials, projectile et 180); 5 in a contract (et 150)', () => {
    const f = start();
    f.run(17);
    expect(f.s().specInFlight!.land).toBe(16 + 6);
    const c = start({ contract: 'Glyphic Attenuation' });
    c.run(16);
    // Contract slots every 7 from + 8: the special on slot 1 at 15 (252 t3397 kill: SPEC@15, R@22, R@29, SPEC@36).
    expect(ticksOf(c.s(), /^special/)[0]).toBe(15);
    expect(c.s().specInFlight!.land).toBe(15 + 5);
  });

  it('a glyph absorbed protects 10 ticks and fades (t4035 absorb, t4045 fades)', () => {
    const f = start();
    f.run(6);
    const g = f.s().glyphs[0]!;
    f.engine.world.player; // stand on the centre
    f.ctx().placePlayer({ x: g.tile.x + 1, y: g.tile.y + 1, plane: 0 });
    f.run(8);
    expect(f.s().immune[g.element]).toBe(7 + 10);
  });

  it('a Glyph of Shadow taken 5 tiles or more from Yama drains 1 prayer point (R 49 glyphs in 43 duo kills)', () => {
    const f = start();
    f.run(6);
    const y = f.s().yama!;
    const far = f.s().glyphs[0]!;
    f.ctx().moveNpc(y, { ...far.tile, x: far.tile.x + 12 }, 'teleport');
    expect(f.engine.world.distance({ ...y.tile, size: 5 }, { ...far.tile, size: 3 })).toBeGreaterThanOrEqual(5);
    (far as { element: string }).element = 'shadow';
    const before = f.engine.world.player.prayerPoints;
    f.ctx().placePlayer({ x: far.tile.x + 1, y: far.tile.y + 1, plane: 0 });
    f.run(8);
    expect(before - f.engine.world.player.prayerPoints).toBe(1);
  });
});

describe('Yama hazards', () => {
  it('shadow waves sweep from the south-west (3265) and south-east (3266) at a diagonal a half tick (t4060, t4195)', () => {
    // Recorded delays / 15: 3265 (1490,10070) 8, (1489,10074) 11, (1516,10085) 49; 3266 (1513,10070) 9, (1490,10085) 47.
    expect(waveHalfTicks(SPOT.waveSw, 1490, 10070)).toBe(8);
    expect(waveHalfTicks(SPOT.waveSw, 1489, 10074)).toBe(11);
    expect(waveHalfTicks(SPOT.waveSw, 1516, 10085)).toBe(49);
    expect(waveHalfTicks(SPOT.waveSe, 1513, 10070)).toBe(9);
    expect(waveHalfTicks(SPOT.waveSe, 1490, 10085)).toBe(47);
    // The recorded waves cover 514 tiles: the 479 floor tiles plus 35 on the throne steps (y 10090-10093, not walkable).
    expect(FLOOR_ROWS.reduce((n, [, runs]) => n + runs.reduce((m, [a, b]) => m + b - a + 1, 0), 0)).toBe(514 - 35);
  });

  it('shadow crash shadows close on the centre: cardinal 3 out (8/15/23/30 cycles), diagonal wedges (t5216, t5219)', () => {
    const ew = crashShadows('ew');
    expect(ew.find((d) => d.dx === 3 && d.dy === 3)!.delay).toBe(8);
    expect(ew.find((d) => d.dx === -1 && d.dy === 0)!.delay).toBe(23);
    expect(ew.some((d) => d.dx === 0 && d.dy === 1)).toBe(false);
    const diag = crashShadows('nwse');
    // Recorded (1508,10086) around (1503,10086) at delay 0, (1504,10085) at 18, (1502,10084) not covered.
    expect(diag.find((d) => d.dx === 5 && d.dy === 0)!.delay).toBe(0);
    expect(diag.find((d) => d.dx === 1 && d.dy === -1)!.delay).toBe(18);
    expect(diag.some((d) => d.dx === -1 && d.dy === -2)).toBe(false);
  });
});

describe('Yama phase 3 (80 kills 1-8: cast@6, crash@8/11/14, waves@27)', () => {
  it('slot 0 and 3 are crashes, waves with slot 3, then the 10-slot cycle', () => {
    expect(p3Slot(0, false).crash).toBe('replace');
    expect(p3Slot(3, false)).toEqual({ crash: 'replace', waves: true, flares: false });
    expect(p3Slot(7, false).crash).toBe('replace');
    expect(p3Slot(8, false).flares).toBe(true);
    expect(p3Slot(13, false)).toEqual({ crash: 'with', waves: true, flares: false });
  });

  it('jumping to phase 3: the crash cast at land + 6, fireballs at + 8, + 11, + 14, autos 7 apart', () => {
    const f = start({}, 3);
    f.run(1);
    f.inst().practice!('p3', f.ctx());
    const land = f.engine.world.tick;
    f.ctx().placePlayer({ x: 1496, y: 10086, plane: 0 });
    f.run(land + 30);
    const s = f.s();
    expect(ticksOf(s, /^crash/)[0]).toBe(land + 6);
    expect(s.log.filter((x) => x.what.startsWith('auto')).map((x) => x.tick).slice(0, 2)).toEqual([land + 13, land + 20]);
    expect(ticksOf(s, /^wave/)).toEqual([land + 27, land + 27]);
  });
});

describe('Yama transitions (portal 6-15 ticks after the threshold, 47 phase ends)', () => {
  it('below 2/3 the portal comes on a later slot, the Judge 6 ticks after it, the stones hopped for you', () => {
    const f = start();
    f.run(20);
    const yama = f.s().yama!;
    f.ctx().setNpcHp(yama, 1600);
    f.run(60);
    const portal = ticksOf(f.s(), /^portal$/)[0]!;
    expect(portal - 20).toBeGreaterThanOrEqual(6);
    expect(portal - 20).toBeLessThanOrEqual(16);
    expect(ticksOf(f.s(), /^judge$/)[0]).toBe(portal + TIMING.portalTele);
    f.run(portal + TIMING.portalTele + STONES[STONES.length - 1]!.at);
    expect(f.engine.world.player.tile).toEqual(STONES[STONES.length - 1]!.tile);
  });

  it('the Judge attacks at land + 1, every 4 three times, then every 5 (t4108: 4109, 4113, 4117, 4121, 4126, 4131)', () => {
    const f = start();
    f.run(20);
    f.ctx().setNpcHp(f.s().yama!, 1600);
    f.run(60);
    const land = f.s().judgeLand;
    f.run(land + 24);
    expect(ticksOf(f.s(), /^judge attack/).map((t) => t - land)).toEqual([1, 5, 9, 13, 18, 23]);
  });

  it('the Judge casts spells on his first 3 attacks and throws the fireball from the 3rd-or-later with you on the last stone (R 73 of 73)', () => {
    const f = start();
    f.run(20);
    f.ctx().setNpcHp(f.s().yama!, 1600);
    while (!f.s().log.some((x) => x.what === 'judge')) f.run(f.engine.world.tick + 1);
    const land = f.s().judgeLand;
    f.run(land + 12);
    expect(f.s().spells).toHaveLength(6);
    expect(f.s().bombs).toHaveLength(0);
    f.run(land + 14);
    expect(f.s().spells).toHaveLength(6);
    expect(f.s().bombs).toHaveLength(1);
  });

  it('killing the Judge brings you back to the arena 9 ticks later and phase 2 starts', () => {
    const f = start();
    f.run(20);
    f.ctx().setNpcHp(f.s().yama!, 1600);
    f.run(60);
    const judge = f.s().judge!;
    const t = f.engine.world.tick;
    f.ctx().damageNpc(judge, 400, { kind: 'player', pid: 0 });
    f.run(t + JUDGE.returnAfter + 1);
    expect(f.s().phase).toBe('p2');
    expect(f.engine.world.player.tile).toEqual(PLAYER_START);
  });
});

describe('Yama flares and contracts', () => {
  it('Divine Severance summons flares every 20 ticks (252 t2362 kill: P1 flares at 7, 27)', () => {
    const f = start({ contract: 'Divine Severance' }, 2);
    f.run(45);
    expect(ticksOf(f.s(), /^flares/)).toEqual([7, 27]);
  });

  it('a flare explodes 25 ticks after it spawns (80 t4072 -> t4098), 17 in phase 3 (80 t4335 -> t4352)', () => {
    const f = start({ contract: 'Divine Severance' }, 2);
    f.run(7);
    expect(f.s().flares.map((x) => x.explode)).toEqual([32, 32]);
    const g = start({}, 3);
    g.run(1);
    g.inst().practice!('p3', g.ctx());
    const land = g.engine.world.tick;
    g.run(land + 6 + 7 * 8);
    // Phase 3 slot 8 summons two flares (80 t5267, t4405: FLARES with the auto).
    expect(g.s().flares.map((x) => x.explode)).toEqual([land + 62 + 17, land + 62 + 17]);
  });

  it('the meteor lands 6 ticks after the stomp: 121 within 1 of its centre, 80 at 2, 40 at 3 (80 t4173 / 5099 / 5472)', () => {
    const seed = [1, 77, 1234, 99991, 424242, 31337, 8, 2024].find((sd) => start({}, sd).s().firstSpec === 'fire')!;
    const f = start({}, seed);
    f.run(1);
    f.inst().practice!('p2', f.ctx());
    const land = f.engine.world.tick;
    // Slot 1 (land + 14) is the special; a fire first special is the meteor.
    f.run(land + 14);
    expect(f.s().firstSpec).toBe('fire');
    f.run(land + 16);
    const centre = f.s().meteor!.centre;
    f.ctx().placePlayer({ ...centre, x: centre.x + 2 });
    f.run(land + 14 + TIMING.meteorHit);
    expect(f.hits.filter((h) => h.label === 'Yama meteor').map((h) => [h.applyTick - land, h.maxHit])).toEqual([[20, 80]]);
  });

  it('Forfeit Breath drains 1 every 4 ticks', () => {
    const f = start({ contract: 'Forfeit Breath' });
    f.run(7);
    expect(f.s().breath).toBe(99);
  });
});

/** The markers.test.ts audit on Yama: no counted marker outlives its 1. */
function audit(options: EncounterOptions, ticks: number, practice: Record<number, string> = {}, seed = 1): string[] {
  const defaults = Object.fromEntries(yamaEncounter.info.options.map((o) => [o.id, o.default])) as EncounterOptions;
  const f = start({ ...defaults, ...options }, seed);
  let rnd = seed * 9301 + 49297;
  const next = (n: number): number => ((rnd = (rnd * 9301 + 49297) % 233280), Math.floor((rnd / 233280) * n));
  const out: string[] = [];
  let ones = new Set<string>();
  for (let t = 1; t <= ticks; t++) {
    const p = f.engine.world.player.tile;
    const packets: InputPacket[] = t % 2 === 0 ? [{ t, frameId: 0, kind: 'walk', x: p.x + next(5) - 2, y: p.y + next(5) - 2, ctrl: false }] : [];
    if (practice[t]) f.inst().practice!(practice[t]!, f.ctx());
    f.engine.runTick(packets);
    const tick = f.engine.world.tick;
    const items: readonly OverlayItem[] = f.engine.snapshot().overlay ?? [];
    const nowOnes = new Set<string>();
    for (const o of items) {
      if (o.kind === 'marker') {
        const k = `${o.tile.x},${o.tile.y},${o.size},${o.color}`;
        if (o.count !== null && o.count !== undefined && o.count < 1) out.push(`${tick} marker ${k} reads ${o.count}`);
        if (ones.has(k) && !(typeof o.count === 'number' && o.count >= 1)) out.push(`${tick} marker ${k} after its 1`);
        if (o.count === 1) nowOnes.add(k);
      } else if (o.kind === 'actorText' && /^-?\d+$/.test(o.text) && Number(o.text) < 1) out.push(`${tick} actor text ${o.text}`);
    }
    ones = nowOnes;
  }
  return out;
}

describe('Yama markers never outlive their 1', () => {
  it('normal, phase 2 and phase 3', () => {
    for (const seed of [1, 2]) expect(audit({}, 300, { 150: 'p2', 230: 'p3' }, seed)).toEqual([]);
  });
  it('contracts', () => {
    expect(audit({ contract: 'Acquisition' }, 250, { 120: 'p3' })).toEqual([]);
    expect(audit({ contract: 'Divine Severance' }, 200)).toEqual([]);
  });
});
