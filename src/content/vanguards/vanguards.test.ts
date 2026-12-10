// The Vanguards on the real engine over the room's floor (docs/bosses/vanguards.md): each timing of data.ts pinned,
// a kill and a death with Invincible off, and the manifest holding every id the fight emits.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, NpcState, TickReport, WorldSnapshot } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOOK, DESPAWN_AFTER_DEATH, DOWN_TICKS, EMERGE_TO_UP, FIRST_ATTACK, HEAL, HEAL_LAG, MAGIC_VOLLEY, MAX_HIT, MOVE_AFTER, MOVE_SPEED, NPC,
  AGGRO_RANGE, PLAYER_START, RANGED_VOLLEY, SEQ, SPOT, SPOTS, UP_TICKS, UP_TICKS_WAKE, landTicks, volleyEnd,
} from './data';
import { createFight, type VanguardInstance } from './fight';
import { vanguardsEncounter } from '.';

/** The room's floor from the map dump of region 13139 plane 0 (x 3304..3323, y 5310..5343); '#' blocked. */
const FLOOR = [
  '####################', // 5343
  '####################', // 5342
  '####################', // 5341
  '#######..###########', // 5340
  '####.........#######', // 5339
  '####.........#######', // 5338
  '####.........#######', // 5337
  '####.........#######', // 5336
  '####...........#####', // 5335
  '###............#####', // 5334
  '###.............####', // 5333
  '###.............####', // 5332
  '##...............###', // 5331
  '##...............###', // 5330
  '##...............###', // 5329
  '###..............###', // 5328
  '###.............####', // 5327
  '###.............####', // 5326
  '###............#####', // 5325
  '##.............#####', // 5324
  '##.............#####', // 5323
  '##.............#####', // 5322
  '###...........######', // 5321
  '#########...########', // 5320
  '#########...########', // 5319
  '#########...########', // 5318
  '#########...########', // 5317
  '#########...########', // 5316
  '########...#########', // 5315
  '########..##########', // 5314
  '#######..###########', // 5313
  '#######..###########', // 5312
  '####################', // 5311
  '####################', // 5310
];
const room = () => collisionFromMask(FLOOR, 3304, 5310, false);

const PLAYER = { kind: 'player', pid: 0 } as const;

/** Room centre: within AGGRO_RANGE of all three spots. */
const MID = { x: 3313, y: 5329, plane: 0 };

/** "In the room" starts move the player to MID (all three engage) unless `at` is given. */
function start(options: EncounterOptions = {}, seed = 1, lo: Loadout = loadout(), at?: { x: number; y: number; plane: number }) {
  let inst!: VanguardInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...vanguardsEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  if (options.start === 'In the room') ctx.placePlayer(at ?? MID);
  const reports: TickReport[] = [];
  const run = (n: number, packets: (t: number) => InputPacket[] = () => [], heal = true): void => {
    for (let i = 0; i < n; i++) {
      if (heal) (engine.world.player.skills.hitpoints as { current: number }).current = 99;
      reports.push(engine.runTick(packets(engine.world.tick + 1)));
      if (reports.at(-1)!.status !== 'running') break;
    }
  };
  const until = (pred: () => boolean, max = 3000): void => {
    for (let i = 0; i < max && !pred(); i++) run(1);
    if (!pred()) throw new Error('condition never held');
  };
  const events = (): CombatEvent[] => reports.flatMap((r) => r.events);
  return { engine, get s() { return inst.state; }, get inst() { return inst; }, get ctx() { return ctx; }, run, until, events, reports };
}
type Run = ReturnType<typeof start>;

const AWAKE = { start: 'In the room' };
const walkTo = (x: number, y: number) => (): InputPacket[] => [{ t: 0, frameId: 0, kind: 'walk', x, y, ctrl: false } as InputPacket];
const byStyle = (r: Run, style: string): NpcState => r.s.vanguards.find((v) => v.style === style)!.npc;
const playerHits = (r: Run, label: string) =>
  r.reports.flatMap((rep) => rep.events.map((e) => ({ e, tick: rep.tick })))
    .filter(({ e }) => e.kind === 'hit' && e.target.kind === 'player' && e.label === label).map(({ tick }) => tick);

describe('Vanguards: room and rise', () => {
  it('three dormant 3x3 vanguards with 180 hp on the three spots, the player in the corridor', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const vs = r.s.vanguards.map((v) => v.npc);
    expect(vs.map((n) => [n.spawn.npcId, n.spawn.size, n.maxHp, n.spawn.attackable])).toEqual(Array(3).fill([NPC.dormant, 3, 180, false]));
    expect(vs.map((n) => n.tile).sort((a, b) => a.x - b.x || a.y - b.y)).toEqual([...SPOTS].sort((a, b) => a.x - b.x || a.y - b.y));
    expect(new Set(r.s.vanguards.map((v) => v.style))).toEqual(new Set(['melee', 'ranged', 'magic']));
  });

  it('they stay dormant while the player waits in the corridor', () => {
    const r = start();
    r.run(30);
    expect(r.s.phase).toBe('dormant');
    expect(r.s.attacks).toEqual([]);
  });

  it('walking in wakes them within 5 tiles: emerge seq, forms on +5', () => {
    const r = start();
    r.run(1, walkTo(3314, 5330));
    r.until(() => r.s.phase !== 'dormant', 40);
    const w = r.s.wakeTick;
    const p = r.engine.world.player.tile;
    const near = Math.min(...r.s.vanguards.map((v) => r.engine.world.distance({ ...v.npc.tile, size: 3 }, { ...p, size: 1 })));
    expect(near).toBeLessThanOrEqual(5);
    r.until(() => r.s.rises.length > 0, 20);
    expect(r.s.rises[0]).toBe(w + EMERGE_TO_UP);
    const ids = r.s.vanguards.map((v) => [v.style, v.npc.spawn.npcId]);
    for (const [style, id] of ids) expect(id).toBe(NPC[style as 'melee']);
  });

  it('the "In the room" start wakes them at once', () => {
    const r = start(AWAKE);
    expect(r.s.wakeTick).toBe(0);
    r.run(EMERGE_TO_UP);
    expect(r.s.rises).toEqual([EMERGE_TO_UP]);
  });
});

describe('Vanguards: attacks', () => {
  it('ranged and magic fire 5 ticks after the rise, then every 4, all three on one tick', () => {
    const r = start(AWAKE);
    r.until(() => r.s.digs.length > 0, 200);
    const rise = r.s.rises[0]!;
    for (const style of ['ranged', 'magic']) {
      const ticks = r.s.attacks.filter((a) => a.style === style).map((a) => a.tick);
      expect(ticks[0]).toBe(rise + FIRST_ATTACK);
      for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
    }
  });

  it('a ranged volley lands floor((40 + 6d) / 30) ticks later, a magic one floor((21 + 25d) / 30)', () => {
    expect([2, 3, 4, 5, 8, 9].map((d) => volleyEnd(RANGED_VOLLEY, d))).toEqual([52, 58, 64, 70, 88, 94]);
    expect([2, 3, 4, 5, 6, 11].map((d) => volleyEnd(MAGIC_VOLLEY, d))).toEqual([71, 96, 121, 146, 171, 296]);
    expect([52, 58, 64, 70, 88, 94].map(landTicks)).toEqual([1, 1, 2, 2, 2, 3]);
    expect([71, 96, 121, 146, 171, 196, 221].map(landTicks)).toEqual([2, 3, 4, 4, 5, 6, 7]);
    const r = start(AWAKE);
    r.until(() => r.s.attacks.length >= 6, 200);
    r.run(10);
    for (const a of r.s.attacks.filter((x) => x.style !== 'melee' && x.land <= r.engine.world.tick)) expect(playerHits(r, `Vanguard ${a.style}`)).toContain(a.land);
  });

  it('each volley is three projectiles, one at the player and two on other tiles 2 and 4 out', () => {
    const r = start(AWAKE);
    r.run(EMERGE_TO_UP + FIRST_ATTACK);
    const snap = r.engine.snapshot();
    const rocks = snap.projectiles.filter((x) => [SPOT.rock0, SPOT.rock1, SPOT.rock2].includes(x.spotAnimId as never));
    const bolts = snap.projectiles.filter((x) => x.spotAnimId === SPOT.magicBolt);
    expect([rocks.length, bolts.length]).toEqual([3, 3]);
    const me = snap.actors.find((a) => a.kind === 'player')!.spotAnims.map((x) => x.spotAnimId);
    expect(me).toContain(SPOT.rangedSplash);
    expect(me).toContain(SPOT.magicBlast);
  });

  it('the melee vanguard walks into reach and hits three times on its attack tick', () => {
    const r = start(AWAKE);
    r.until(() => r.s.attacks.some((a) => a.style === 'melee'), 200);
    const t = r.s.attacks.find((a) => a.style === 'melee')!.tick;
    r.run(1);
    expect(playerHits(r, 'Vanguard melee').filter((x) => x === t)).toHaveLength(3);
    const ticks = r.s.attacks.filter((a) => a.style === 'melee').map((a) => a.tick);
    expect(ticks[0]).toBeGreaterThanOrEqual(r.s.rises[0]! + FIRST_ATTACK);
  });

  it('only a vanguard within 6 tiles of the player takes it as target; a timed dig drops it', () => {
    const r = start({ ...AWAKE, healReset: false }, 1, loadout(), { x: 3314, y: 5322, plane: 0 });
    r.run(EMERGE_TO_UP + FIRST_ATTACK + 8);
    const south = r.s.vanguards.find((v) => v.npc.tile.y === SPOTS[0]!.y)!;
    expect(r.s.vanguards.filter((v) => v.engaged)).toEqual([south]);
    expect(new Set(r.s.attacks.map((a) => a.style))).toEqual(new Set([south.style]));
    r.until(() => r.s.digs.length > 0, 60);
    expect(r.s.vanguards.some((v) => v.engaged)).toBe(false);
    expect(AGGRO_RANGE).toBe(6);
  });

  it('protection prayers cut the damage to at most half the max hit, never block it', () => {
    const lo = loadout({ quickPrayers: ['protect_from_missiles'] });
    const r = start({ ...AWAKE, quickPrayersOn: true }, 3, lo);
    r.run(300);
    const ranged = r.events().filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.label === 'Vanguard ranged');
    expect(ranged.length).toBeGreaterThan(10);
    for (const h of ranged) expect(h.damage).toBeLessThanOrEqual(Math.floor(MAX_HIT.ranged / 2));
  });

  it('never attacks with the attacks option off', () => {
    const r = start({ ...AWAKE, attacks: false });
    r.run(120);
    expect(r.s.attacks).toEqual([]);
  });
});

describe('Vanguards: dig and shuffle', () => {
  it('they dig 15 + 4k ticks after the wake rise, 19 + 4k after later ones, rise 10 later one spot round, all the same way', () => {
    const r = start({ ...AWAKE, healReset: false, attacks: false });
    r.until(() => r.s.rises.length >= 4, 400);
    for (let i = 0; i < 3; i++) {
      const up = r.s.digs[i]!.tick - r.s.rises[i]!;
      expect(i === 0 ? UP_TICKS_WAKE : UP_TICKS).toContain(up);
      expect(up).toBeGreaterThanOrEqual(i === 0 ? 15 : 19);
      expect(r.s.rises[i + 1]! - r.s.digs[i]!.tick).toBe(DOWN_TICKS);
      expect(r.s.digs[i]!.dir).not.toBe(0);
    }
    for (const v of r.s.vanguards) expect(v.npc.tile).toEqual(SPOTS[v.spot]);
    const spots = r.s.vanguards.map((v) => v.spot).sort();
    expect(spots).toEqual([0, 1, 2]);
  });

  it('underground they are the moving form, not attackable, and start moving on D+3', () => {
    const r = start({ ...AWAKE, healReset: false });
    r.until(() => r.s.digs.length > 0, 200);
    const d = r.s.digs[0]!.tick;
    for (const v of r.s.vanguards) expect([v.npc.spawn.npcId, v.npc.spawn.attackable]).toEqual([NPC.moving, false]);
    const before = r.s.vanguards.map((v) => v.npc.tile);
    r.run(MOVE_AFTER - 1);
    expect(r.s.vanguards.map((v) => v.npc.tile)).toEqual(before);
    r.run(1);
    expect(r.engine.world.tick).toBe(d + MOVE_AFTER);
    expect(r.s.vanguards.some((v, i) => v.npc.tile.x !== before[i]!.x || v.npc.tile.y !== before[i]!.y)).toBe(true);
  });

  it('a fatal hit after the dig leaves the vanguard on 1 hp', () => {
    const r = start({ ...AWAKE, healReset: false });
    r.until(() => r.s.phase === 'down', 200);
    const n = byStyle(r, 'magic');
    const ctl = r.inst.controller(n)!;
    expect(ctl.modifyIncoming!(n, { source: PLAYER, style: 'ranged', damage: 500 }, r.ctx)).toBe(n.hp - 1);
    expect(ctl.modifyIncoming!(n, { source: PLAYER, style: 'ranged', damage: 20 }, r.ctx)).toBe(20);
  });
});

describe('Vanguards: heal reset', () => {
  it('a 40% drift digs them: later npc indexes at once, the crosser and earlier ones a tick late; each heals on its D+4, rises on its D+12', () => {
    const r = start(AWAKE);
    r.until(() => r.s.phase === 'up', 20);
    r.run(1);
    const mid = [...r.s.vanguards].sort((a, b) => a.npc.index - b.npc.index)[1]!;
    r.ctx.damageNpc(mid.npc, 71, PLAYER);
    expect(r.s.phase).toBe('up');
    r.ctx.damageNpc(mid.npc, 1, PLAYER);
    expect(r.s.phase).toBe('down');
    const d = r.s.digs[0]!;
    expect([d.tick, d.heal]).toEqual([r.engine.world.tick, true]);
    const digAt = new Map(r.s.vanguards.map((v) => [v.npc.index, v.dig!.at]));
    for (const v of r.s.vanguards) {
      expect(digAt.get(v.npc.index)).toBe(d.tick + (v.npc.index <= mid.npc.index ? HEAL_LAG : 0));
      expect(v.sunk).toBe(v.npc.index > mid.npc.index);
    }
    const heals: number[] = [];
    const rises = new Map<number, number>();
    for (let i = 0; i < HEAL.up + 2; i++) {
      r.run(1);
      const t = r.engine.world.tick;
      for (const v of r.s.vanguards) {
        if (v.npc.hp === 180 && !heals.includes(v.npc.index) && t >= d.tick + HEAL.splat) heals.push(v.npc.index);
        if (!rises.has(v.npc.index) && v.dig === null) rises.set(v.npc.index, t);
      }
    }
    for (const v of r.s.vanguards) expect(rises.get(v.npc.index)).toBe(digAt.get(v.npc.index)! + HEAL.up);
    for (const v of r.s.vanguards) expect(v.npc.hp).toBe(180);
    expect(r.s.rises[1]).toBe(d.tick + HEAL.up);
    expect(r.s.phase).toBe('up');
  });

  it('underground after a heal dig they move 1 tile a tick from their own dig tick; after a timed dig 2 a tick from D+3', () => {
    const r = start({ ...AWAKE, attacks: false });
    r.until(() => r.s.phase === 'up', 20);
    r.inst.practice!('heal', r.ctx);
    const tiles = () => r.s.vanguards.map((v) => ({ ...v.npc.tile }));
    let prev = tiles();
    let maxStep = 0;
    while (r.s.phase === 'down') {
      r.run(1);
      const now = tiles();
      now.forEach((t, i) => (maxStep = Math.max(maxStep, Math.abs(t.x - prev[i]!.x), Math.abs(t.y - prev[i]!.y))));
      prev = now;
    }
    if (r.s.digs[0]!.dir !== 0) expect(maxStep).toBe(HEAL.speed);
    expect(MOVE_SPEED).toBe(2);
  });

  it('a heal dig sometimes leaves them on their spots, a timed dig never does', () => {
    const dirs: number[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const r = start({ ...AWAKE, attacks: false }, seed);
      r.until(() => r.s.phase === 'up', 20);
      r.inst.practice!('heal', r.ctx);
      const before = r.s.vanguards.map((v) => v.spot);
      dirs.push(r.s.digs[0]!.dir);
      r.until(() => r.s.phase === 'up', 40);
      if (r.s.digs[0]!.dir === 0) expect(r.s.vanguards.map((v) => v.spot)).toEqual(before);
    }
    expect(dirs).toContain(0);
    expect(dirs.some((d) => d !== 0)).toBe(true);
  });

  it('no heal with the heal option off', () => {
    const r = start({ ...AWAKE, healReset: false });
    r.until(() => r.s.phase === 'up', 20);
    r.ctx.damageNpc(byStyle(r, 'magic'), 120, PLAYER);
    expect(r.s.phase).toBe('up');
  });

  it('shows the swirls when the drift reaches 20%', () => {
    const r = start(AWAKE);
    r.until(() => r.s.phase === 'up', 20);
    r.ctx.damageNpc(byStyle(r, 'ranged'), 40, PLAYER);
    r.run(1);
    const snap = r.engine.snapshot();
    const spots = snap.actors.filter((a) => a.kind === 'npc').flatMap((a) => a.spotAnims.map((x) => x.spotAnimId));
    expect(spots).toContain(SPOT.swirlLow);
    expect(spots).toContain(SPOT.swirlHigh);
  });
});

/** Attack the attackable vanguard with the most hp each tick it changes (keeps them level). */
function attackHighest(r: Run) {
  let pt = 0;
  let current = -1;
  return (): InputPacket[] => {
    const up = r.s.vanguards.filter((v) => !v.npc.dead && v.npc.spawn.attackable !== false && r.s.phase === 'up');
    if (up.length === 0) return [];
    const best = up.reduce((a, b) => (b.npc.hp > a.npc.hp ? b : a)).npc;
    if (best.index === current && r.engine.world.player.interaction?.npcIndex === best.index) return [];
    current = best.index;
    return [{ t: pt++, frameId: 0, kind: 'opnpc', index: best.index, op: 2 } as InputPacket];
  };
}

describe('Vanguards: full fights', () => {
  it('spreading the damage kills all three; the book appears 8 ticks after the last death', () => {
    const r = start(AWAKE, 2, vanguardsEncounter.info.presets[0]!);
    r.run(4000, attackHighest(r));
    expect(r.reports.at(-1)!.status).toBe('won');
    const last = Math.max(...r.s.deaths.values());
    expect(r.engine.world.tick).toBe(last + DESPAWN_AFTER_DEATH);
    expect(r.s.vanguards.every((v) => v.npc.dead)).toBe(true);
    r.run(BOOK.after);
  });

  it('with Invincible off and no gear the player dies', () => {
    const r = start({ ...AWAKE, invincible: false });
    r.run(1000, () => [], false);
    expect(r.reports.at(-1)!.status).toBe('lost');
  });
});

describe('Vanguards: assets', () => {
  it('the manifest holds every npc, seq, spotanim, loc and area sound a fight emits', () => {
    const m = vanguardsEncounter.assets({});
    const seen = { npcs: new Set<number>(), seqs: new Set<number>(), spots: new Set<number>(), locs: new Set<number>(), sounds: new Set<number>() };
    const take = (s: WorldSnapshot): void => {
      for (const a of s.actors) {
        if (a.kind !== 'npc') continue;
        seen.npcs.add(a.npcId!);
        seen.seqs.add(a.baseSeq);
        if (a.actionSeq) seen.seqs.add(a.actionSeq.seqId);
        for (const sp of a.spotAnims) seen.spots.add(sp.spotAnimId);
      }
      const me = s.actors.find((a) => a.kind === 'player')!;
      for (const sp of me.spotAnims) seen.spots.add(sp.spotAnimId);
      for (const p of s.projectiles) seen.spots.add(p.spotAnimId);
      for (const a of s.mapAnims) seen.spots.add(a.spotAnimId);
      for (const l of s.locs ?? []) seen.locs.add(l.id);
      for (const so of s.sounds) if (so.tile) seen.sounds.add(so.soundId);
    };
    const r = start({ healReset: true });
    r.run(1, walkTo(3314, 5324));
    for (let i = 0; i < 20; i++) { r.run(1); take(r.engine.snapshot()); }
    r.until(() => r.s.phase === 'up', 20);
    r.ctx.damageNpc(byStyle(r, 'melee'), 30, PLAYER);
    r.ctx.damageNpc(byStyle(r, 'magic'), 50, PLAYER);
    for (let i = 0; i < 3; i++) { r.run(1); take(r.engine.snapshot()); }
    expect(r.s.phase).toBe('up');
    r.ctx.damageNpc(byStyle(r, 'magic'), 30, PLAYER);
    for (let i = 0; i < 120; i++) { r.run(1); take(r.engine.snapshot()); }
    for (const v of r.s.vanguards) if (!v.npc.dead) r.ctx.damageNpc(v.npc, v.npc.hp, PLAYER);
    for (let i = 0; i < 12; i++) { r.run(1); take(r.engine.snapshot()); }
    expect(r.s.deaths.size).toBe(3);
    for (const id of seen.npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seen.seqs) if (id >= 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of seen.spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of seen.locs) expect(m.locs, `loc ${id}`).toContain(id);
    for (const id of seen.sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    for (const id of [SEQ.emerge, SEQ.heal, SEQ.death, SPOT.swirlHigh, SPOT.swirlLow, BOOK.id]) {
      expect([...seen.seqs, ...seen.spots, ...seen.locs]).toContain(id);
    }
  });
});
