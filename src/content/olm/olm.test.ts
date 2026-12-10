// The Great Olm encounter's timings (docs/bosses/olm.md), run on the real engine over the chamber floor.

import { describe, expect, it } from 'vitest';
import type {
  CombatEvent, Encounter, EncounterInstance, EncounterOptions, InputPacket, MapAnimView, NpcState, ProjectileView, Tile, TickReport,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AUTO_PROJ, BOMB, SOUND_RANGE, SPHERE_FLIGHTS, CHAMBER, CHEST, CLAW_SEQ, EXIT, FALL, FALLING, FIRE_WALL, FIRST_ACTION, FIRST_RISE, HEAD_SEQ, LOC, MSG, NPC, PARTS,
  POWER_MESSAGE, RAIN, RISE, RISES, SIPHON, SOUND, SOURCE, SPOT, SPOT_HEIGHT, START_HEIGHT, SWAP_MSG, cheb, fireSpreadSlope, splatDelay,
  zoneRange,
} from './data';
import type { OlmState } from './fight';
import { olmEncounter } from '.';

/** The chamber floor open, every other tile blocked (no los blocking: the npcs stand in the wall). */
function chamber() {
  const x0 = 3212, x1 = 3250, y0 = 5720, y1 = 5760;
  const rows: string[] = [];
  for (let y = y1; y >= y0; y--) {
    let r = '';
    for (let x = x0; x <= x1; x++) r += x >= CHAMBER.minX && x <= CHAMBER.maxX && y >= CHAMBER.minY && y <= CHAMBER.maxY ? '.' : '#';
    rows.push(r);
  }
  return collisionFromMask(rows, x0, y0, false);
}

type Inst = EncounterInstance & { state: OlmState };
const PLAIN = { spheres: false, phaseSpecials: false, crystalRain: false };

function start(options: EncounterOptions = {}, seed = 1) {
  let inst!: Inst;
  let ctx!: Parameters<Encounter['create']>[0];
  const enc: Encounter = { ...olmEncounter, create: (c) => ((ctx = c), (inst = olmEncounter.create(c) as Inst)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options, loadout: loadout(), collision: chamber(), items: createItemTables(), assets: NO_ASSETS, seed });
  const reports: TickReport[] = [];
  const run = (n: number, packets: (t: number) => InputPacket[] = () => []): void => {
    for (let i = 0; i < n; i++) reports.push(engine.runTick(packets(engine.world.tick + 1)));
  };
  const until = (pred: () => boolean, max = 2000): void => {
    for (let i = 0; i < max && !pred(); i++) run(1);
    if (!pred()) throw new Error('condition never held');
  };
  const events = (): CombatEvent[] => reports.flatMap((r) => r.events);
  const place = (tile: Tile): void => ctx.placePlayer(tile);
  return { engine, get s() { return inst.state; }, inst, get ctx() { return ctx; }, run, until, events, place, reports };
}

const FRONT = { x: 3232, y: 5740, plane: 0 };
const ticksOf = (s: OlmState, what: string | RegExp): number[] =>
  s.log.filter((l) => (typeof what === 'string' ? l.what === what : what.test(l.what))).map((l) => l.tick);

describe('rise', () => {
  it('points the start camera at the first rise\'s head before any npc is up', () => {
    const west = start(PLAIN);
    expect(west.engine.world.npcs.filter(Boolean)).toHaveLength(0);
    expect(west.engine.cameraTarget()).toEqual({ tile: PARTS.W.npc.head, size: 5, height: 680 });
    expect(start({ ...PLAIN, firstSide: 'East' }).engine.cameraTarget()).toEqual({ tile: PARTS.E.npc.head, size: 5, height: 680 });
  });

  it('spawns on the west wall FIRST_RISE ticks in, the fight npcs at S+6, the first action at S+7', () => {
    const f = start(PLAIN);
    f.run(FIRST_RISE);
    expect(f.s.riseTick).toBe(FIRST_RISE);
    expect(f.s.side).toBe('W');
    const ids = f.engine.world.npcs.map((n) => n.spawn.npcId).sort();
    expect(ids).toEqual([NPC.rightSpawning, NPC.headSpawning, NPC.leftSpawning].sort());
    f.run(RISE.anim);
    const head = f.engine.snapshot().locs!.find((l) => l.tile.x === PARTS.W.loc.head.x && l.tile.y === PARTS.W.loc.head.y)!;
    expect(head.id).toBe(LOC.head.spawning);
    expect(head.seq?.seqId).toBe(HEAD_SEQ.normal.spawn);
    f.run(RISE.xform - RISE.anim);
    expect(f.engine.world.npcs.map((n) => n.spawn.npcId).sort()).toEqual([NPC.right, NPC.head, NPC.left].sort());
    expect(f.s.firstAction).toBe(FIRST_RISE + FIRST_ACTION.first);
  });

  it('turns with nobody in its zone and makes the missed attack up on the next slot', () => {
    const f = start(PLAIN);
    f.place({ x: 3232, y: 5731, plane: 0 }); // west head: south = its right zone
    f.until(() => f.s.stage === 'fight');
    f.run(f.s.firstAction - f.engine.world.tick + 4);
    const a0 = f.s.firstAction;
    expect(ticksOf(f.s, 'turn R')).toEqual([a0]);
    expect(ticksOf(f.s, /^auto/)[0]).toBe(a0 + 4);
  });

  it('attacks on the even slots from the facing zone; the splat lands launch + (end - 1) div 30', () => {
    const f = start(PLAIN);
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    f.run(f.s.firstAction - f.engine.world.tick + 40);
    const a0 = f.s.firstAction;
    const autos = ticksOf(f.s, /^auto/).filter((t) => t <= a0 + 40);
    expect(autos).toEqual([0, 1, 2, 3, 4, 5].map((i) => a0 + 8 * i));
    const end = AUTO_PROJ.endBase + AUTO_PROJ.perTile * cheb(SOURCE.W.F, FRONT);
    const hits = f.events().filter((e) => e.kind === 'hit' && e.target.kind === 'player').map((e) => e.tick);
    expect(hits[0]).toBe(a0 + splatDelay(end));
  });

  it('runs the claw specials burst, lightning, swap on every fourth slot', () => {
    const f = start(PLAIN);
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    f.run(f.s.firstAction - f.engine.world.tick + 60);
    const a0 = f.s.firstAction;
    expect(ticksOf(f.s, 'burst')[0]).toBe(a0 + 12);
    expect(ticksOf(f.s, 'lightning')[0]).toBe(a0 + 28);
    expect(ticksOf(f.s, 'swap')[0]).toBe(a0 + 44);
  });
});

describe('module', () => {
  it('meets the content contract (registry.test.ts checks it once registered)', () => {
    const info = olmEncounter.info;
    for (const p of info.presets) expect(p.inventory).toHaveLength(28);
    expect(new Set(info.options.map((o) => o.id)).size).toBe(info.options.length);
    expect(new Set(info.practice.map((o) => o.id)).size).toBe(info.practice.length);
    for (const o of info.options) if (o.kind === 'choice') expect(o.choices).toContain(o.default);
    const m = olmEncounter.assets({});
    expect(m.npcs).toContain(info.lobbyNpcId);
    expect(m.regions).toEqual(olmEncounter.regions({}));
  });
});

describe('zones', () => {
  it('maps left and right by side: east left is south, west left is north', () => {
    expect(zoneRange('E', 'L')).toEqual([5730, 5740]);
    expect(zoneRange('W', 'L')).toEqual([5740, 5748]);
    expect(zoneRange('W', 'F')).toEqual([5735, 5745]);
  });
});

describe('claws', () => {
  const claws = (f: ReturnType<typeof start>) => ({ left: f.s.left!, right: f.s.right!, head: f.s.head! });

  it('takes 66% less from the other styles and the head never dies before the final stand', () => {
    const f = start(PLAIN);
    f.until(() => f.s.stage === 'fight');
    const { left, right, head } = claws(f);
    const ctl = (n: NpcState) => f.inst.controller(n)!;
    const src = { kind: 'player', pid: 0 } as const;
    expect(ctl(left).modifyIncoming!(left, { source: src, style: 'melee', damage: 30 }, f.ctx)).toBe(30);
    expect(ctl(left).modifyIncoming!(left, { source: src, style: 'ranged', damage: 30 }, f.ctx)).toBe(10);
    expect(ctl(right).modifyIncoming!(right, { source: src, style: 'magic', damage: 30 }, f.ctx)).toBe(30);
    expect(ctl(head).modifyIncoming!(head, { source: src, style: 'ranged', damage: 900 }, f.ctx)).toBe(head.hp - 1);
  });

  it('clenches the left claw on the slot after 1/20 of its hp lands, and the special waits', () => {
    const f = start(PLAIN);
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    const a0 = f.s.firstAction;
    f.run(a0 + 10 - f.engine.world.tick);
    f.ctx.damageNpc(f.s.left!, 30, { kind: 'player', pid: 0 });
    f.run(2);
    expect(ticksOf(f.s, 'clench')).toEqual([a0 + 12]);
    expect(ticksOf(f.s, 'burst')).toEqual([]);
    f.run(50);
    // Unclenched at +46: the waiting burst fires on the first odd slot after it.
    expect(ticksOf(f.s, 'burst')[0]).toBe(a0 + 60);
  });

  it('falls 3-4 ticks after both claws die and rises on the other wall 34 later with a new power', () => {
    const f = start(PLAIN);
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    f.inst.practice!('killLeft', f.ctx);
    f.inst.practice!('killRight', f.ctx);
    const d = f.engine.world.tick;
    f.until(() => f.s.stage === 'fallen');
    const fall = ticksOf(f.s, 'fall')[0]!;
    expect([d + FALL.after[0], d + FALL.after[1]]).toContain(fall);
    const power = f.s.power!;
    f.until(() => f.s.rise === 1);
    expect(f.s.riseTick).toBe(fall + FALL.nextRise);
    expect(f.s.side).toBe('E');
    expect(f.s.power).not.toBe(power);
    expect(f.s.firstAction).toBe(f.s.riseTick + FIRST_ACTION.later);
    const chat = f.engine.snapshot().chat.map((c) => c.text);
    expect(chat).toContain(POWER_MESSAGE[f.s.power!]);
  });
});

describe('power message', () => {
  it('names the power on the first rise tick too (replays/bosses/cox/OSRS-COX-Solo.bin t1580)', () => {
    const f = start({ ...PLAIN, firstPower: 'Crystal' });
    f.run(FIRST_RISE);
    expect(f.s.riseTick).toBe(FIRST_RISE);
    expect(f.engine.snapshot().chat.map((c) => c.text)).toContain(POWER_MESSAGE.crystal);
  });
});

describe('full fight', () => {
  it('three rises, the last with the heal sign, the final stand and the chest', () => {
    const f = start({ ...PLAIN, invincible: true });
    f.place(FRONT);
    for (let r = 0; r < RISES; r++) {
      f.until(() => f.s.rise === r && f.s.stage === 'fight');
      expect(f.s.side).toBe(r % 2 === 0 ? 'W' : 'E');
      if (r === RISES - 1) {
        expect(f.s.power).toBeNull();
        // The last rise: enraged idle, rotation with the heal sign, no clench.
        f.run(f.s.firstAction - f.engine.world.tick + 16 * 3 + 13);
        const signs = f.s.log.filter((l) => /^(burst|lightning|swap|heal)$/.test(l.what)).map((l) => l.what);
        expect(signs).toEqual(['burst', 'lightning', 'swap', 'heal']);
      }
      f.inst.practice!('killLeft', f.ctx);
      if (r === RISES - 1) {
        // The first claw down in the last rise is swapped for the dying npc.
        f.run(3);
        expect(f.engine.world.npcs.some((n) => n.spawn.npcId === NPC.leftDying)).toBe(true);
      }
      f.inst.practice!('killRight', f.ctx);
    }
    const second = f.engine.world.tick;
    f.until(() => f.s.stage === 'final');
    expect(f.engine.world.tick).toBe(second + 3);
    expect(f.engine.snapshot().chat.map((c) => c.text)).toContain(MSG.finalStand);
    expect(f.s.head!.spawn.attackable).not.toBe(false);
    f.run(20);
    f.ctx.damageNpc(f.s.head!, f.s.head!.hp, { kind: 'player', pid: 0 });
    const k = f.engine.world.tick;
    f.run(2);
    expect(f.s.wonTick).toBe(k + 2);
    expect(f.reports.at(-1)!.status).toBe('won');
    expect(f.engine.snapshot().chat.map((c) => c.text)).toContain(MSG.collapse);
    // The exit crystal shatters on the message; the chest shows 4 ticks later (5/5).
    expect(f.engine.snapshot().mapAnims.some((m) => m.spotAnimId === SPOT.exitShatter && m.tile.x === EXIT.tile.x && m.tile.y === EXIT.tile.y)).toBe(true);
    f.run(EXIT.chestAfter - 1);
    expect(f.engine.snapshot().locs!.some((l) => l.id === CHEST.id)).toBe(false);
    f.run(1);
    expect(f.engine.snapshot().locs!.some((l) => l.id === CHEST.id)).toBe(true);
  });

  it('plays the claw idle and death seqs on their locs', () => {
    const f = start(PLAIN);
    f.until(() => f.s.stage === 'fight');
    f.inst.practice!('killRight', f.ctx);
    const loc = (t: Tile) => f.engine.snapshot().locs!.find((l) => l.tile.x === t.x && l.tile.y === t.y)!;
    f.run(1);
    expect(loc(PARTS.W.loc.right).seq?.seqId).toBe(CLAW_SEQ.right.death);
    f.run(3);
    expect(loc(PARTS.W.loc.right).id).toBe(LOC.right.cave);
    // The right claw dead: the left grips.
    expect(loc(PARTS.W.loc.left).seq?.seqId).toBe(CLAW_SEQ.left.gripSpawn);
  });
});

describe('hazards', () => {
  it('a crystal burst hits only a player still on its tile the tick before the large crystal', () => {
    for (const stay of [true, false]) {
      const f = start({ ...PLAIN, olmAutos: false });
      f.place(FRONT);
      f.until(() => f.s.stage === 'fight');
      f.until(() => f.s.bursts.length > 0);
      const b = f.s.bursts[0]!;
      if (!stay) f.run(1, (t) => [{ t, frameId: 0, kind: 'walk', x: FRONT.x + 2, y: FRONT.y, ctrl: false }]);
      f.until(() => f.engine.world.tick >= b.large);
      const hit = f.events().some((e) => e.kind === 'hit' && e.label === 'Great Olm crystal burst');
      expect(hit).toBe(stay);
    }
  });
});

describe('recorded looks and timings', () => {
  type Seen = { tick: number; p: ProjectileView };
  /** Runs until pred, collecting every projectile, mapanim and sound with the tick it first showed. */
  const collect = (f: ReturnType<typeof start>, ticks: number) => {
    const proj: Seen[] = [], maps: { tick: number; m: MapAnimView }[] = [], sounds: { tick: number; id: number; at: number; range?: number; tile: Tile | null }[] = [];
    const ids = new Set<number>();
    for (let i = 0; i < ticks; i++) {
      f.run(1);
      const snap = f.engine.snapshot();
      for (const p of snap.projectiles) if (!ids.has(p.id)) { ids.add(p.id); proj.push({ tick: snap.tick, p }); }
      for (const m of snap.mapAnims) if (m.startCycle >= snap.cycleBase) maps.push({ tick: snap.tick, m });
      for (const s of snap.sounds) sounds.push({ tick: snap.tick, id: s.soundId, at: s.startCycle - snap.cycleBase, range: s.range, tile: s.tile });
    }
    return { proj, maps, sounds };
  };
  /** Forces phase specials until `which` has run (the fight's own pick decides; seeds vary it). */
  const untilSpecial = (f: ReturnType<typeof start>, which: string) => {
    f.until(() => f.s.stage === 'fight');
    for (let i = 0; i < 40 && !ticksOf(f.s, which).length; i++) {
      f.inst.practice!('phaseSpecial', f.ctx);
      f.until(() => f.s.forced === null);
    }
    expect(ticksOf(f.s, which)).toHaveLength(1);
    return ticksOf(f.s, which)[0]!;
  };

  it('fires every head projectile from the facing\'s height (front 340, left 355, right 360), progress 0, sound 12 cycles in', () => {
    const f = start(PLAIN);
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    const front = collect(f, 12);
    const auto = front.proj.find((x) => x.p.spotAnimId === SPOT.magic || x.p.spotAnimId === SPOT.ranged)!;
    expect(auto.p.startHeight).toBe(START_HEIGHT.F);
    expect(auto.p.progress).toBe(0);
    expect(front.sounds.some((s) => s.tick === auto.tick && (s.id === SOUND.magic || s.id === SOUND.ranged) && s.at === 12)).toBe(true);
    // West head, player south: its right zone.
    f.place({ x: 3232, y: 5731, plane: 0 });
    const right = collect(f, 16);
    expect(f.s.facing).toBe('R');
    expect(right.proj.filter((x) => x.p.spotAnimId === SPOT.magic || x.p.spotAnimId === SPOT.ranged).at(-1)!.p.startHeight).toBe(START_HEIGHT.R);
  });

  it('drops the rain from height 1000 off a tile beside its target, exploding 3 ticks later at height 20; 1 aimed then 3 random', () => {
    const f = start({ ...PLAIN, crystalRain: true, invincible: true });
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    f.inst.practice!('final', f.ctx);
    f.until(() => f.s.stage === 'final');
    const r = collect(f, 12);
    const rocks = r.proj.filter((x) => x.p.spotAnimId === SPOT.crystalRock);
    expect(rocks.length).toBeGreaterThan(4);
    for (const { p } of rocks) {
      expect([p.startHeight, p.endHeight, p.slope, p.progress]).toEqual([RAIN.startHeight, 0, RAIN.slope, RAIN.progress]);
      expect(cheb(p.sourceTile, p.targetTile)).toBe(1);
    }
    const perTick = [...new Set(rocks.map((x) => x.tick))].map((t) => rocks.filter((x) => x.tick === t).length);
    expect(new Set(perTick)).toEqual(new Set([1, RAIN.random]));
    // Rain rocks start on their launch cycle (start 0): launch tick = startCycle / 30.
    const first = rocks[1]!;
    const launch = first.p.startCycle / 30;
    const boom = r.maps.find((m) => m.m.spotAnimId === SPOT.rainExplode && m.tick > launch && m.m.tile.x === first.p.targetTile.x && m.m.tile.y === first.p.targetTile.y)!;
    expect(boom.tick - launch).toBe(RAIN.land);
    expect(boom.m.height).toBe(SPOT_HEIGHT.rainExplode);
  });

  it('drops each falling crystal off a tile beside you at angle 10, progress 64; the shatter at height 10', () => {
    const f = start({ ...PLAIN, phaseSpecials: true, firstPower: 'Crystal', invincible: true });
    f.place(FRONT);
    untilSpecial(f, 'fallingCrystals');
    const r = collect(f, 26);
    const drops = r.proj.filter((x) => x.p.spotAnimId === SPOT.fallingCrystal);
    expect(drops).toHaveLength(FALLING.drops);
    for (const { p } of drops) {
      expect([p.slope, p.progress, p.startHeight]).toEqual([FALLING.slope, FALLING.progress, FALLING.startHeight]);
      expect(cheb(p.sourceTile, p.targetTile)).toBe(1);
    }
    expect(r.maps.filter((m) => m.m.spotAnimId === SPOT.fallingShatter).every((m) => m.m.height === SPOT_HEIGHT.fallingShatter)).toBe(true);
    // replays/bosses/cox/OSRS-COX-CM.bin t4512..4535: shatter sound 3821 range 3 on each landing (22/22).
    const shatters = r.sounds.filter((s) => s.id === SOUND.shatter && drops.some((d) => d.tick + FALLING.land === s.tick && s.tile !== null && cheb(d.p.targetTile, s.tile) === 0));
    expect(shatters.length).toBe(FALLING.drops);
    expect(shatters.every((s) => s.range === SOUND_RANGE.fallingShatter && s.range === 3)).toBe(true);
  });

  it('cries with sound 324 12 cycles into the falling-crystal cast (CM t4512, 22/22)', () => {
    const f = start({ ...PLAIN, phaseSpecials: true, firstPower: 'Crystal', invincible: true });
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    let cast = -1;
    const cries: { tick: number; at: number }[] = [];
    for (let i = 0; i < 40 && cast < 0; i++) {
      f.inst.practice!('phaseSpecial', f.ctx);
      for (let j = 0; j < 12 && cast < 0; j++) {
        f.run(1);
        const snap = f.engine.snapshot();
        for (const s of snap.sounds) if (s.soundId === SOUND.cry) cries.push({ tick: snap.tick, at: s.startCycle - snap.cycleBase });
        if (ticksOf(f.s, 'fallingCrystals').length) cast = ticksOf(f.s, 'fallingCrystals')[0]!;
      }
    }
    expect(cast).toBeGreaterThan(0);
    expect(cries).toEqual([{ tick: cast, at: 12 }]);
  });

  it('crystal bombs: tick sound 3120 at each bomb tile delayed to its landing, range 10 (87/87)', () => {
    const f = start({ ...PLAIN, phaseSpecials: true, firstPower: 'Crystal', invincible: true });
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    let ticks: { tick: number; at: number; range?: number; tile: Tile | null }[] = [];
    let bombs: { tile: Tile }[] = [];
    for (let i = 0; i < 40 && !bombs.length; i++) {
      f.inst.practice!('phaseSpecial', f.ctx);
      for (let j = 0; j < 12 && !bombs.length; j++) {
        f.run(1);
        const snap = f.engine.snapshot();
        ticks = ticks.concat(snap.sounds.filter((s) => s.soundId === SOUND.bombTick).map((s) => ({ tick: snap.tick, at: s.startCycle - snap.cycleBase, range: s.range, tile: s.tile })));
        if (ticksOf(f.s, 'crystalBombs').length) bombs = [...f.s.bombs];
      }
    }
    const cast = ticksOf(f.s, 'crystalBombs')[0]!;
    expect(bombs.length).toBeGreaterThan(0);
    expect(ticks.map((s) => s.tile)).toEqual(bombs.map((b) => b.tile));
    for (const s of ticks) {
      expect(s.tick).toBe(cast);
      expect(s.range).toBe(SOUND_RANGE.bomb);
      expect(s.at).toBe(BOMB.endBase + BOMB.perTile * cheb(SOURCE.W.F, s.tile!));
    }
  });

  it('a solo sphere always flies 180 (impact +6): 120 is only a second target\'s', () => {
    for (const seed of [1, 2, 3, 4]) {
      const f = start({ ...PLAIN, spheres: true, invincible: true }, seed);
      f.place(FRONT);
      f.until(() => f.s.stage === 'fight');
      const r = collect(f, 400);
      const spheres = r.proj.filter((x) => [SPOT.sphereMagic, SPOT.sphereRanged, SPOT.sphereMelee].includes(x.p.spotAnimId as never));
      for (const { p } of spheres) expect(p.endCycle - p.startCycle + AUTO_PROJ.start).toBe(SPHERE_FLIGHTS[0].end);
    }
  });

  it('fire wall: walls block on T+1 or T+2 with the leap, fires 2 later, gone 9 after the walls; the spread arcs by distance', () => {
    const seen = new Set<number>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const f = start({ ...PLAIN, phaseSpecials: true, firstPower: 'Flame', invincible: true, olmAutos: false }, seed);
      f.place(FRONT);
      const t = untilSpecial(f, 'fireWall');
      const p = f.engine.world.player.tile;
      // Stand on a wall row: the leap moves you out a row on the wall tick.
      const row = { x: p.x, y: p.y + 1, plane: 0 };
      f.place(row);
      let wall = -1;
      for (let i = 0; i < 12 && wall < 0; i++) {
        f.run(1);
        if (f.s.walls.length > 0) wall = f.engine.world.tick;
      }
      seen.add(wall - t);
      expect(FIRE_WALL.wall).toContain(wall - t);
      expect(f.engine.world.player.tile.y).toBe(row.y + 1);
      expect(f.engine.snapshot().chat.map((c) => c.text).some((x) => x.startsWith('You leap away'))).toBe(true);
      expect(f.s.fires).toHaveLength(0);
      f.run(FIRE_WALL.fires);
      expect(f.s.fires.length).toBeGreaterThan(0);
      f.run(FIRE_WALL.end - FIRE_WALL.fires);
      expect(f.s.fires).toHaveLength(0);
      expect(f.s.walls).toHaveLength(0);
    }
    expect(seen).toEqual(new Set(FIRE_WALL.wall));
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => fireSpreadSlope(d, 9))).toEqual([50, 44, 38, 33, 27, 22, 16, 11, 5]);
  });

  it('shows acid pool damage as poison splats', () => {
    const f = start({ ...PLAIN, phaseSpecials: true, firstPower: 'Acid', invincible: true, olmAutos: false });
    f.place(FRONT);
    untilSpecial(f, 'acidDrip');
    const kinds: string[] = [];
    for (let i = 0; i < 10; i++) {
      f.run(1);
      for (const h of f.engine.snapshot().hitsplats) if (h.target === f.engine.world.player.key && h.value > 0) kinds.push(h.kind);
    }
    expect(kinds.length).toBeGreaterThan(0);
    expect(new Set(kinds)).toEqual(new Set(['poison']));
  });

  it('phase specials come no sooner than the third head attack after the last, and often exactly then', () => {
    const gaps: number[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const f = start({ ...PLAIN, phaseSpecials: true, spheres: true, invincible: true }, seed);
      f.place(FRONT);
      f.until(() => f.s.stage === 'fight');
      f.run(600);
      const kinds = f.s.log.filter((l) => /^(auto|sphere|acid|fire|deep|falling|crystal)/.test(l.what) && f.s.rise === 0).map((l) => (/^(auto|sphere)/.test(l.what) ? 'A' : 'P'));
      let last = -1;
      kinds.forEach((k, i) => { if (k === 'P') { if (last >= 0) gaps.push(i - last); last = i; } });
    }
    expect(gaps.length).toBeGreaterThan(5);
    expect(Math.min(...gaps)).toBe(3);
  });

  it('siphon projectiles fly 46 + 10 per tile; the swap tells you with the game\'s line', () => {
    expect(SWAP_MSG.moved).toBe('As you had no pairing... you are taken to a random spot.');
    const f = start({ ...PLAIN, phaseSpecials: true, invincible: true });
    f.place(FRONT);
    f.until(() => f.s.stage === 'fight');
    f.inst.practice!('final', f.ctx);
    f.until(() => f.s.stage === 'final');
    for (let i = 0; i < 60 && !ticksOf(f.s, 'siphon').length; i++) {
      f.inst.practice!('phaseSpecial', f.ctx);
      const r = collect(f, 4);
      for (const x of r.proj.filter((y) => y.p.spotAnimId === SPOT.siphon)) {
        expect(x.p.endCycle - x.p.startCycle + AUTO_PROJ.start).toBe(SIPHON.endBase + SIPHON.perTile * cheb(x.p.sourceTile, x.p.targetTile));
      }
    }
    expect(ticksOf(f.s, 'siphon').length).toBeGreaterThan(0);
  });
});
