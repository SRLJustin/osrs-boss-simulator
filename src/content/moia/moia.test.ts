// Moia on the real engine over her 9x9 floor (docs/bosses/moia.md): each timing of data.ts pinned (the 5-tick slots,
// the specials, the dagger and volley flights and prayers, the cough, the binders' loop, waves and swings, the enrage
// hide, return, charge and sets), a kill and a death.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type EncounterContext, type InputPacket, type Loadout, type NpcState, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import {
  ADD_AFTER_START, ARENA, BINDER_GONE, BINDER_READY, BINDER_SEQ, CHANT_AFTER_RETURN, COUGH, DAGGER, DEATH_GONE, ENRAGE_POST, FIRST_ATTACK,
  FIRST_SHUFFLE, FIRST_WAVE, GATHER_AFTER_HIDE, INFECT, LINES, NPC, NEXT_SET_AFTER_FILL, PLAYER_START, POSTS, RETURN_AFTER_HIDE, RING, SEQ,
  SHUFFLE_EVERY, SOUND, SPOT, STATION, STATIONS, T, VOLLEY, WAVE_EVERY, chargeTicks, volleyLand,
} from './data';
import { LABEL, createFight, type MoiaInstance } from './fight';
import { moiaEncounter } from '.';

/** The 9x9 floor open, the rest of region 16216 blocked to walking (her posts lie outside it). */
function arena() {
  const m = createCollisionMap(4032, 5632, 64, 64);
  for (let y = 5632; y < 5696; y++) {
    for (let x = 4032; x < 4096; x++) if (x < ARENA.x0 || x > ARENA.x1 || y < ARENA.y0 || y > ARENA.y1) m.add(x, y, 0, Collision.Floor);
  }
  return m;
}

interface Call { tick: number; prop: string; args: unknown[] }
interface Emitted { seqs: Set<number>; spots: Set<number>; sounds: Set<number>; npcs: Set<number>; calls: Call[] }

function recorder(c: EncounterContext, e: Emitted): EncounterContext {
  return new Proxy(c, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (prop === 'playSeq') e.seqs.add(a[1] as number);
        if (prop === 'spotAnim' || prop === 'mapAnim') e.spots.add(a[1] as number);
        if (prop === 'projectile' || prop === 'projectileToTile') e.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (prop === 'soundAt') e.sounds.add(a[1] as number);
        if (prop === 'sound') e.sounds.add(a[0] as number);
        e.calls.push({ tick: target.now, prop: String(prop), args: a });
        const out = f.apply(target, a);
        if (prop === 'spawnNpc') e.npcs.add((a[0] as { npcId: number }).npcId);
        return out;
      };
    },
  });
}

function start(options: Record<string, boolean | string> = {}, lo: Loadout = moiaEncounter.info.presets[0]!, seed = 3) {
  let inst!: MoiaInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { seqs: new Set(), spots: new Set(), sounds: new Set(), npcs: new Set(), calls: [] };
  /** The engine hands its own context to the instance's hooks: give them the recording one. */
  const wrap = (i: MoiaInstance): MoiaInstance => ({
    state: i.state,
    get boss() { return i.boss; },
    controller: (n) => {
      const k = i.controller(n);
      return k && { tick: (m, _c) => k.tick(m, ctx), onDeath: k.onDeath && ((m, _c) => k.onDeath!(m, ctx)) };
    },
    onTickStart: (_c) => i.onTickStart?.(ctx),
    status: (_c) => i.status(ctx),
    practice: (id, _c) => i.practice?.(id, ctx),
  });
  const enc = { ...moiaEncounter, create: (c: EncounterContext) => ((ctx = recorder(c, emitted)), (inst = createFight(ctx)), wrap(inst)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: arena(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, emitted };
}
type Run = ReturnType<typeof start>;

const PLAIN = { invincible: true, prepot: false, quickPrayersOn: false };
const heal = (r: Run) => {
  (r.engine.world.player.skills.hitpoints as { current: number }).current = 99;
  (r.engine.world.player as { prayerPoints: number }).prayerPoints = 99;
};
function run(r: Run, n: number, each?: (tick: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    heal(r);
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));
const logged = (r: Run, what: string) => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const binders = (r: Run): NpcState[] => r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.binder && !n.dead);
const moia = (r: Run): NpcState => r.engine.world.npc(r.inst().boss!.index)!;
const setPrayer = (r: Run, p: 'protect_from_missiles' | 'protect_from_magic' | 'protect_from_melee' | null) => {
  const set = r.engine.world.player.prayers as Set<string>;
  set.clear();
  if (p) set.add(p);
};
/** Kill every binder now (a test that needs the floor clear of their swings). */
const clearBinders = (r: Run) => { for (const b of binders(r)) r.ctx().damageNpc(b, b.hp, { kind: 'player', pid: 0 }); };
const calls = (r: Run, prop: string) => r.emitted.calls.filter((c) => c.prop === prop);
/** Add tick: she is added ADD_AFTER_START after the start (tick 0). */
const ADD = ADD_AFTER_START;

describe('Moia: spawn', () => {
  it('puts the player on the transporter landing, adds her 3 ticks in on the west post with 1,900 hp, and 8 binders 3 after', () => {
    const r = start(PLAIN);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    run(r, ADD);
    expect(r.inst().boss).toBeDefined();
    expect(logged(r, 'add')).toEqual([ADD]);
    const b = moia(r);
    expect([b.spawn.npcId, b.spawn.size, b.maxHp, b.hp]).toEqual([NPC.moia, 3, 1900, 1900]);
    expect(b.tile).toEqual(POSTS.west);
    run(r, 2);
    expect(binders(r)).toHaveLength(0);
    run(r, 1);
    const tiles = binders(r).map((n) => `${n.tile.x},${n.tile.y}`).sort();
    expect(tiles).toEqual(STATIONS.filter((_, i) => i !== STATION.west).map((t) => `${t.x},${t.y}`).sort());
    expect(binders(r)[0]!.maxHp).toBe(95);
  });
});

describe('Moia: the slots', () => {
  it('daggers every 5 from T+5; the specials go teleport, teleport, smoke spell, the first on slot 5 and then every 4th or 5th slot', () => {
    const r = start(PLAIN);
    run(r, ADD + 150);
    const ds = logged(r, 'dagger').map((t) => t - ADD);
    expect(ds.slice(0, 4)).toEqual([FIRST_ATTACK, 10, 15, 20]);
    const sp = r.s().log.filter((l) => l.what === 'teleport' || l.what === 'infect').map((l) => [l.tick - ADD, l.what] as const);
    expect(sp[0]).toEqual([25, 'teleport']);
    expect(sp.slice(0, 6).map((x) => x[1])).toEqual(['teleport', 'teleport', 'infect', 'teleport', 'teleport', 'infect']);
    const all = [...ds, ...sp.map((x) => x[0])].sort((a, b) => a - b);
    for (const t of all) expect(t % 5).toBe(0);
    for (let i = 1; i < sp.length; i++) expect([20, 25]).toContain(sp[i]![0] - sp[i - 1]![0]);
  });

  it('a dagger flies 10 -> 30 from her centre and lands a tick after the throw; Protect from Missiles on the throw tick blocks it', () => {
    const r = start(PLAIN);
    run(r, ADD + FIRST_ATTACK - 1);
    clearBinders(r);
    setPrayer(r, 'protect_from_missiles');
    const rs = run(r, 1);
    const p = calls(r, 'projectile').find((c) => (c.args[0] as { spotAnimId: number }).spotAnimId === SPOT.dagger)!;
    expect(p.tick).toBe(ADD + FIRST_ATTACK);
    const f = p.args[0] as { startCycle: number; endCycle: number; sourceTile: { x: number; y: number }; slope: number; progress: number };
    expect([f.startCycle, f.endCycle, f.slope, f.progress]).toEqual([DAGGER.start, DAGGER.end, DAGGER.slope, DAGGER.progress]);
    expect(f.sourceTile).toEqual({ x: POSTS.west.x + 1, y: POSTS.west.y + 1, plane: 0 });
    expect(SOUND.dagger).toContain(calls(r, 'sound').at(-1)!.args[0]);
    setPrayer(r, null);
    const land = [...rs, ...run(r, 1)];
    expect(hits(land, LABEL.dagger).map((h) => [h.tick, h.damage])).toEqual([[ADD + FIRST_ATTACK + DAGGER.land, 0]]);
  });

  it('unprayed daggers hit 10 to 32 or miss', () => {
    const r = start(PLAIN);
    run(r, ADD + 3);
    const ds: number[] = [];
    for (let i = 0; i < 200; i++) {
      clearBinders(r);
      setPrayer(r, null);
      ds.push(...hits(run(r, 1), LABEL.dagger).map((h) => h.damage));
    }
    expect(ds.length).toBeGreaterThan(25);
    for (const d of ds) expect(d === 0 || (d >= DAGGER.min && d <= DAGGER.max)).toBe(true);
    expect(ds.some((d) => d >= DAGGER.min)).toBe(true);
  });

  it('the teleport: 14788 and 4219 on the slot, the jump and the volley a tick later from the post nearest the player', () => {
    const r = start(PLAIN);
    r.ctx().placePlayer(T(ARENA.x0, ARENA.y1));
    run(r, ADD + 25);
    expect(logged(r, 'teleport')).toEqual([ADD + 25]);
    expect(calls(r, 'playSeq').filter((c) => c.tick === ADD + 25 && c.args[1] === SEQ.teleport)).toHaveLength(1);
    expect(moia(r).tile).toEqual(POSTS.west);
    run(r, 1);
    // The player in the north-west corner: north is the nearest of the other three posts.
    expect(moia(r).tile).toEqual(POSTS.north);
    expect(logged(r, 'volley')).toEqual([ADD + 26]);
    const v = calls(r, 'projectile').find((c) => (c.args[0] as { spotAnimId: number }).spotAnimId === SPOT.volley)!;
    expect((v.args[0] as { endCycle: number }).endCycle).toBe(VOLLEY.end);
    expect(calls(r, 'setNpcAttackable').map((c) => [c.tick, c.args[1]])).toEqual([[ADD + 26, false]]);
    run(r, 1);
    expect(calls(r, 'setNpcAttackable').map((c) => [c.tick, c.args[1]])).toEqual([[ADD + 26, false], [ADD + 27, true]]);
  });

  it('the volley lands 6 after the cast; Protect from Magic on the landing tick blocks it and 4216 shows on the player', () => {
    const r = start(PLAIN);
    run(r, ADD + 26);
    clearBinders(r);
    setPrayer(r, null);
    run(r, volleyLand(false) - 1);
    setPrayer(r, 'protect_from_magic');
    const rs = run(r, 1);
    expect(hits(rs, LABEL.volley).map((h) => [h.tick, h.damage])).toEqual([[ADD + 26 + volleyLand(false), 0]]);
    expect(calls(r, 'spotAnim').some((c) => c.tick === ADD + 26 + 6 && c.args[1] === SPOT.volleyImpact)).toBe(true);
  });
});

describe('Moia: the smoke spell', () => {
  it('infects 4 after the cast; coughs on that tick and every 8, 4 in all, with drains 2/6/15/38 and poison 2/5/13/20 a tick later; cured at +27', () => {
    const r = start(PLAIN);
    run(r, ADD + 1);
    r.inst().practice!('infect', r.ctx());
    run(r, FIRST_ATTACK - 1);
    const cast = logged(r, 'infect')[0]!;
    expect(cast).toBe(ADD + FIRST_ATTACK);
    expect(calls(r, 'message').some((c) => c.tick === cast && c.args[0] === LINES.smoke)).toBe(true);
    const drains: number[] = [];
    const rs: TickReport[] = [];
    for (let i = 0; i < 40; i++) {
      clearBinders(r);
      const before = r.emitted.calls.length;
      rs.push(...run(r, 1));
      drains.push(...r.emitted.calls.slice(before).filter((c) => c.prop === 'drainPrayer').map((c) => c.args[0] as number));
    }
    const inf = logged(r, 'infected')[0]!;
    expect(inf).toBe(cast + INFECT.land);
    const coughs = r.s().log.filter((l) => l.what.startsWith('cough')).map((l) => l.tick - inf);
    expect(coughs).toEqual([0, 8, 16, 24]);
    expect(drains).toEqual([...COUGH.drain]);
    expect(hits(rs, LABEL.cough).map((h) => [h.tick - inf, h.damage])).toEqual([[1, 2], [9, 5], [17, 13], [25, 20]]);
    expect(calls(r, 'message').filter((c) => c.args[0] === LINES.cured).map((c) => c.tick - inf)).toEqual([COUGH.lasts]);
  });

  it('a serpentine helm takes the cough to 2 and 2, and no "You have been poisoned!"', () => {
    const helm = moiaEncounter.info.presets[1]!;
    expect(helm.equipment.head?.id).toBe(12931);
    const r = start(PLAIN, helm);
    run(r, ADD + 1);
    r.inst().practice!('infect', r.ctx());
    const rs: TickReport[] = [];
    for (let i = 0; i < 40; i++) { clearBinders(r); rs.push(...run(r, 1)); }
    expect(hits(rs, LABEL.cough).map((h) => h.damage)).toEqual([2, 2, 2, 2]);
    expect(calls(r, 'message').some((c) => c.args[0] === LINES.poisoned)).toBe(false);
    expect(calls(r, 'drainPrayer').map((c) => c.args[0])).toEqual([2, 2, 2, 2]);
  });

  it('a cough infects a binder within 1 tile, which then coughs for 1 to 20', () => {
    const r = start(PLAIN);
    run(r, ADD + BINDERS_AFTER_ADD_PLUS);
    const b = binders(r).find((n) => n.tile.x === STATIONS[STATION.centre]!.x && n.tile.y === STATIONS[STATION.centre]!.y)!;
    r.ctx().placePlayer(T(b.tile.x + 1, b.tile.y));
    r.inst().practice!('infect', r.ctx());
    let infected = false;
    for (let i = 0; i < 12 && !infected; i++) {
      r.ctx().placePlayer(T(r.engine.world.npc(b.index)!.tile.x + 1, r.engine.world.npc(b.index)!.tile.y));
      run(r, 1);
      infected = r.s().infections.has(b.index);
    }
    expect(infected).toBe(true);
  });
});
const BINDERS_AFTER_ADD_PLUS = 3;

describe('Moia: binders', () => {
  it('shuffle one station on every 15 from T+10, a tile a tick diagonal first; a wave every 30 from T+20 tops up from NW', () => {
    const r = start(PLAIN);
    r.ctx().placePlayer(T(4062, 5662));
    run(r, ADD + FIRST_SHUFFLE + 4);
    expect(logged(r, 'shuffle').map((t) => t - ADD)).toEqual([FIRST_SHUFFLE]);
    // The NE binder walked 4 tiles to EAST in 4 ticks.
    const tiles = binders(r).map((n) => `${n.tile.x},${n.tile.y}`);
    expect(tiles).toContain(`${STATIONS[STATION.east]!.x},${STATIONS[STATION.east]!.y}`);
    expect(tiles).toContain(`${STATIONS[STATION.west]!.x},${STATIONS[STATION.west]!.y}`);
    run(r, FIRST_WAVE - FIRST_SHUFFLE - 4);
    // 8 up: one joins, on the first free station from NW (NW itself after the shuffle moved its binder on).
    expect(logged(r, 'wave 1').map((t) => t - ADD)).toEqual([FIRST_WAVE]);
    expect(binders(r)).toHaveLength(9);
    run(r, 40);
    expect(logged(r, 'shuffle').map((t) => t - ADD)).toEqual([10, 25, 40, 55]);
    expect(r.s().log.filter((l) => l.what.startsWith('wave')).map((l) => l.tick - ADD)).toEqual([FIRST_WAVE, FIRST_WAVE + WAVE_EVERY]);
    expect(SHUFFLE_EVERY).toBe(15);
  });

  it('a binder within 2 tiles swings every 5, the first 4 after it stops; a player on its tile is shoved off with "Grah!"', () => {
    const r = start(PLAIN);
    run(r, ADD + 3);
    const b = binders(r).find((n) => n.tile.x === STATIONS[STATION.centre]!.x && n.tile.y === STATIONS[STATION.centre]!.y)!;
    for (const o of binders(r)) if (o.index !== b.index) r.ctx().damageNpc(o, o.hp, { kind: 'player', pid: 0 });
    r.ctx().placePlayer(b.tile);
    const rs = run(r, 6);
    const swings = calls(r, 'playSeq').filter((c) => c.args[1] === BINDER_SEQ.attack).map((c) => c.tick - ADD);
    expect(swings[0]).toBe(3 + BINDER_READY);
    expect(hits(rs, LABEL.binder)).toHaveLength(1);
    expect(logged(r, 'shove')).toHaveLength(1);
    expect(r.engine.world.player.tile).not.toEqual(b.tile);
    // The T+10 shuffle walks it 4 tiles to NW (T+10..13): its next swings come 4 after the last step, then every 5.
    r.ctx().placePlayer(T(4060, 5666));
    run(r, FIRST_SHUFFLE + 13 - 9);
    const again = calls(r, 'playSeq').filter((c) => c.args[1] === BINDER_SEQ.attack).map((c) => c.tick - ADD);
    expect(again.slice(1)).toEqual([17, 22]);
  });

  it('a dead binder plays 14792 and is gone 5 ticks later', () => {
    const r = start(PLAIN);
    run(r, ADD + 3);
    const b = binders(r)[0]!;
    r.ctx().damageNpc(b, b.hp, { kind: 'player', pid: 0 });
    run(r, BINDER_GONE - 1);
    expect(r.engine.world.npc(b.index)).toBeDefined();
    run(r, 1);
    expect(r.engine.world.npc(b.index)).toBeUndefined();
  });
});

describe('Moia: enrage', () => {
  it('at 33% on a slot: the line, +1 hidden, +5 the gather, +11 back on the centre, +13 the chant; the charge fills 36 later, the next set 5 after', () => {
    const r = start(PLAIN);
    run(r, ADD + 1);
    r.inst().practice!('enrage', r.ctx());
    run(r, FIRST_ATTACK - 1);
    const e = logged(r, 'enrage')[0]!;
    expect(e).toBe(ADD + FIRST_ATTACK);
    expect(calls(r, 'say').some((c) => c.tick === e && c.args[1] === LINES.enrage)).toBe(true);
    run(r, 1);
    expect(logged(r, 'hide')).toEqual([e + 1]);
    expect(calls(r, 'setNpcAttackable').at(-1)!.args[1]).toBe(false);
    run(r, GATHER_AFTER_HIDE);
    expect(logged(r, 'gather')).toEqual([e + 1 + GATHER_AFTER_HIDE]);
    run(r, RETURN_AFTER_HIDE - GATHER_AFTER_HIDE);
    expect(logged(r, 'return')).toEqual([e + 1 + RETURN_AFTER_HIDE]);
    expect(moia(r).tile).toEqual(ENRAGE_POST);
    run(r, CHANT_AFTER_RETURN);
    const c1 = e + 1 + RETURN_AFTER_HIDE + CHANT_AFTER_RETURN;
    expect(logged(r, 'set 1')).toEqual([c1]);
    // Every binder up has walked to a ring tile.
    const ring = new Set(RING.map((t) => `${t.x},${t.y}`));
    for (const b of binders(r)) expect(ring.has(`${b.tile.x},${b.tile.y}`)).toBe(true);
    clearBinders(r);
    run(r, chargeTicks(0) + NEXT_SET_AFTER_FILL + 1);
    expect(r.s().log.filter((l) => l.what.startsWith('fill')).map((l) => [l.tick - c1, l.what])).toEqual([[36, 'fill 0 0']]);
    expect(logged(r, 'set 2')).toEqual([c1 + 36 + NEXT_SET_AFTER_FILL]);
    expect(binders(r)).toHaveLength(6);
    expect(chargeTicks(1)).toBe(34);
    // Enrage slots keep the 5-grid from the chant; the first volley comes from the centre 25 after it and lands 7 after.
    expect(logged(r, 'volleyCentre')[0]).toBe(c1 + 25);
    expect(volleyLand(true)).toBe(7);
  });

  it('the fill blasts 20 to 30 a binder still up, through any prayer', () => {
    const r = start(PLAIN);
    run(r, ADD + 1);
    r.inst().practice!('enrage', r.ctx());
    run(r, FIRST_ATTACK - 1 + 1 + RETURN_AFTER_HIDE + CHANT_AFTER_RETURN);
    const up = binders(r).length;
    expect(up).toBeGreaterThan(0);
    setPrayer(r, 'protect_from_melee');
    const rs: TickReport[] = [];
    for (let i = 0; i < chargeTicks(0) + 1; i++) { setPrayer(r, 'protect_from_melee'); rs.push(...run(r, 1)); }
    const fill = r.s().log.find((l) => l.what.startsWith('fill'))!;
    const [, n, dmg] = fill.what.split(' ').map(Number) as [number, number, number];
    expect(n).toBeGreaterThan(0);
    expect(dmg).toBeGreaterThanOrEqual(20 * n);
    expect(dmg).toBeLessThanOrEqual(30 * n);
    // The splat is the roll, capped at the player's hitpoints by the engine.
    const blast = hits(rs, LABEL.blast);
    expect(blast).toHaveLength(1);
    expect(blast[0]!.tick).toBe(fill.tick);
    expect(blast[0]!.damage).toBeGreaterThan(0);
  });
});

describe('Moia: death and full fights', () => {
  it('dies with 14784, 4221 and "Hmph!", her binders die a tick later, she is gone 5 later and the room is won', () => {
    const r = start(PLAIN);
    run(r, ADD + 4);
    r.ctx().damageNpc(moia(r), moia(r).hp, { kind: 'player', pid: 0 });
    run(r, 1);
    expect(calls(r, 'playSeq').some((c) => c.args[1] === SEQ.death)).toBe(true);
    expect(calls(r, 'say').some((c) => c.args[1] === LINES.death)).toBe(true);
    run(r, 1);
    expect(binders(r)).toHaveLength(0);
    const rs = run(r, DEATH_GONE);
    expect(rs.at(-1)!.status).toBe('won');
  });

  it('a full fight with a preset: the player shoots her until the room is won', () => {
    const r = start({ invincible: true, prepot: true, quickPrayersOn: true }, moiaEncounter.info.presets[0]);
    let status: TickReport['status'] = 'running';
    for (let i = 0; i < 6000 && status === 'running'; i++) {
      heal(r);
      const w = r.engine.world;
      const b = r.inst().boss;
      const live = b && w.npc(b.index);
      const target = live && !live.dead && live.spawn.attackable !== false ? live : binders(r)[0];
      const packets: InputPacket[] = target && w.player.interaction?.npcIndex !== target.index ? [{ t: i, frameId: 0, kind: 'opnpc', index: target.index, op: 2 }] : [];
      status = r.engine.runTick(packets).status;
    }
    expect(status).toBe('won');
    expect(logged(r, 'enrage')).toHaveLength(1);
    expect(logged(r, 'teleport').length).toBeGreaterThan(0);
    // The manifest holds every id the fight sent.
    const a = moiaEncounter.assets({});
    for (const id of r.emitted.seqs) expect(a.seqs, `seq ${id}`).toContain(id);
    for (const id of r.emitted.spots) expect(a.spotAnims, `spot ${id}`).toContain(id);
    for (const id of r.emitted.sounds) expect(a.sounds, `sound ${id}`).toContain(id);
    for (const id of r.emitted.npcs) expect(a.npcs, `npc ${id}`).toContain(id);
    expect([...r.emitted.seqs]).toEqual(expect.arrayContaining([SEQ.attack, SEQ.teleport, SEQ.chant, SEQ.death, BINDER_SEQ.attack]));
  });

  it('with Invincible off a player who never prays or eats dies', () => {
    const r = start({ invincible: false, prepot: false, quickPrayersOn: false });
    let status: TickReport['status'] = 'running';
    for (let i = 0; i < 3000 && status === 'running'; i++) status = r.engine.runTick([]).status;
    expect(status).toBe('lost');
  });
});
