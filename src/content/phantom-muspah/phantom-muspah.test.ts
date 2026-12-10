// The Phantom Muspah on the real engine (docs/bosses/phantom-muspah.md). No tick transcript of a recorded kill yet:
// these tests pin the wiki rules and the UNVERIFIED timings in data.ts.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ARENA_CENTRE, BASE_X, BASE_Y, BOSS_TILE, LOC, NPC, PLAYER_START, SEQ, SHIELD_HP, SOUND, SPOT, TELEPORT, TELEPORT_END, TELEPORT_TILES,
  centreOf, chebyshev, homingStep, key, lineBetween, rangedEnd,
} from './data';
import { START_FORM_OPTION, type MuspahInstance } from './fight';
import { phantomMuspahEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const PLAYER_REF = { kind: 'player' as const, pid: 0 };

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: MuspahInstance;
  const enc: Encounter = { ...phantomMuspahEncounter, create: (c) => ((ctx = c), (inst = phantomMuspahEncounter.create(c) as MuspahInstance)) };
  const engine = createEngine();
  const collision = createCollisionMap(BASE_X, BASE_Y, 64, 64);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = engine.world.npcs.find((n) => n.spawn.boss)!;
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss, t0: engine.world.tick };
}
type Run = ReturnType<typeof start>;

function tick(r: Run, packets: InputPacket[] = [], topUp = true): TickReport {
  if (topUp) r.ctx().healPlayer(99, false);
  return r.engine.runTick(packets);
}
const run = (r: Run, n: number, packets: (i: number) => InputPacket[] = () => []): TickReport[] => Array.from({ length: n }, (_, i) => tick(r, packets(i)));
const hits = (reps: TickReport[], label?: string) =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)));
const attacks = (r: Run) => r.s().log.filter((l) => l.what === 'ranged' || l.what === 'magic' || l.what.startsWith('melee'));
/** Run until a log entry named `what` shows; returns its tick. */
function until(r: Run, what: string, max = 200): number {
  for (let i = 0; i < max; i++) {
    tick(r);
    const e = r.s().log.find((l) => l.what === what);
    if (e) return e.tick;
  }
  return -1;
}
/** Hold the boss still and its attacks off; spikes, clouds and timers run on. */
function freeze(r: Run): void {
  r.s().nextAttack = 1e9;
  r.s().moveAfter = 1e9;
}

describe('Phantom Muspah', () => {
  it('spawns in the chosen form with its spawn seq and attacks 7 ticks later', () => {
    for (const [form, id] of [['Ranged', NPC.ranged], ['Melee', NPC.melee]] as const) {
      const r = start({ [START_FORM_OPTION]: form });
      expect(r.boss.spawn.npcId).toBe(id);
      expect(r.boss.tile).toEqual(BOSS_TILE);
      const first = tick(r);
      const view = r.engine.snapshot().actors.find((a) => a.npcId === id)!;
      expect(view.actionSeq?.seqId).toBe(SEQ.spawn);
      if (form === 'Melee') r.ctx().placePlayer(T(BOSS_TILE.x + 5, BOSS_TILE.y + 2));
      run(r, 12);
      expect(attacks(r)[0]!.tick - first.tick).toBe(7);
    }
  });

  it('raises two of the spawn spikes: warning, rising loc a tick on, the spike two ticks on', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    const first = tick(r);
    const warn = r.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.spikeWarning);
    expect(warn).toHaveLength(2);
    tick(r);
    expect(r.engine.snapshot().locs!.filter((l) => l.id === LOC.rising)).toHaveLength(2);
    tick(r);
    expect(r.engine.snapshot().locs!.filter((l) => l.id === LOC.spike)).toHaveLength(2);
    expect(r.s().spikes.size).toBe(2);
    expect(r.engine.world.tick - first.tick).toBe(2);
  });

  it('Ranged form: an attack every 6 ticks, magic never twice running, ranged splat 2 ticks on and magic 4', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' }, 3);
    const reps = run(r, 200);
    const a = attacks(r);
    expect(a.length).toBeGreaterThan(25);
    for (let i = 1; i < a.length; i++) {
      expect(a[i]!.tick - a[i - 1]!.tick).toBe(6);
      expect(a[i]!.what === 'magic' && a[i - 1]!.what === 'magic').toBe(false);
    }
    const last = reps.at(-1)!.tick;
    const magic = a.filter((x) => x.what === 'magic' && x.tick + 4 <= last);
    expect(magic.length).toBeGreaterThan(2);
    const tickOf = (h: { tick: number }) => h.tick;
    for (const m of magic) expect(hits(reps, 'Phantom Muspah magic').map(tickOf)).toContain(m.tick + 4);
    for (const x of a.filter((y) => y.what === 'ranged' && y.tick + 2 <= last)) expect(hits(reps, 'Phantom Muspah ranged').map(tickOf)).toContain(x.tick + 2);
  });

  it('the spit flies max(60, 42 + 2 a tile) cycles from its centre', () => {
    expect(rangedEnd(5)).toBe(60);
    expect(rangedEnd(13)).toBe(68);
    const r = start({ [START_FORM_OPTION]: 'Ranged' }, 3);
    for (let i = 0; i < 60; i++) {
      const rep = tick(r);
      const p = r.engine.snapshot().projectiles.find((x) => x.spotAnimId === SPOT.rangedShot);
      if (!p) continue;
      expect(p.endCycle - rep.tick * 30).toBe(rangedEnd(chebyshev(centreOf(BOSS_TILE), PLAYER_START)));
      return;
    }
    throw new Error('no spit');
  });

  it('Protect from Missiles cuts a spit to a fifth of its max; Protect from Magic read 3 ticks on blocks the orb', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' }, 5);
    const reps = run(r, 150, (i) => (i === 0 ? [pk.pray('protect_from_missiles')] : []));
    const ranged = hits(reps, 'Phantom Muspah ranged');
    expect(ranged.length).toBeGreaterThan(10);
    for (const h of ranged) expect(h.damage).toBeLessThanOrEqual(12);
    const r2 = start({ [START_FORM_OPTION]: 'Ranged' }, 5);
    const reps2 = run(r2, 150, (i) => (i === 0 ? [pk.pray('protect_from_magic')] : []));
    const magic = hits(reps2, 'Phantom Muspah magic');
    expect(magic.length).toBeGreaterThan(0);
    for (const h of magic) expect(h.damage).toBe(0);
  });

  it('Melee form: first step 6 ticks after the spawn, a swing every 5 ticks beside it, splat a tick on', () => {
    const r = start({ [START_FORM_OPTION]: 'Melee' });
    const first = tick(r);
    const moves: number[] = [];
    for (let i = 0; i < 40; i++) {
      const before = r.boss.tile;
      const rep = tick(r);
      if (before.x !== r.boss.tile.x || before.y !== r.boss.tile.y) moves.push(rep.tick);
    }
    expect(moves[0]! - first.tick).toBe(6);
    const a = attacks(r);
    expect(a.length).toBeGreaterThan(2);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(5);
  });

  it('Protect from Melee blocks a swing only after it chased a step (W step-back), not one from standing', () => {
    const r = start({ [START_FORM_OPTION]: 'Melee' });
    const east = T(BOSS_TILE.x + 5, BOSS_TILE.y + 2);
    r.ctx().placePlayer(east);
    const reps = run(r, 9, (i) => (i === 0 ? [pk.pray('protect_from_melee')] : []));
    const still = attacks(r);
    expect(still[0]!.what).toBe('melee');
    // Standing still the swing rolls through the prayer.
    expect(hits(reps, 'Phantom Muspah melee')[0]!.prayed).toBe(null);
    // Step a tile away the tick before its next swing: it chases and swings for nothing.
    const next = still[0]!.tick + 5;
    while (r.engine.world.tick < next - 2) tick(r);
    const reps2 = run(r, 4, (i) => (i === 0 ? [pk.walk(east.x + 1, east.y)] : []));
    const chased = r.s().log.filter((l) => l.what === 'meleeChased');
    expect(chased).toHaveLength(1);
    expect(chased[0]!.tick).toBe(next);
    expect(hits(reps2, 'Phantom Muspah melee').every((h) => h.damage === 0)).toBe(true);
  });

  it('swaps form after 100 damage in Ranged form (9936, the new form a tick on, spikes rising), 80 in Melee and 4 hits after the first swap', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 3);
    const P = PLAYER_REF;
    r.ctx().damageNpc(r.boss, 99, P);
    tick(r);
    expect(r.s().swapAt).toBe(-1);
    r.ctx().damageNpc(r.boss, 1, P);
    const at = r.s().swapAt;
    expect(at).toBe(r.engine.world.tick + 1);
    tick(r);
    expect(r.s().form).toBe('melee');
    expect(r.boss.spawn.npcId).toBe(NPC.melee);
    expect(r.s().log.find((l) => l.what === 'swap:melee')!.tick).toBe(at);
    expect(r.s().log.filter((l) => l.what === 'spikes').at(-1)!.tick).toBe(at);
    // Melee: 80 in one hit is not enough after the first swap, the fourth hit swaps.
    r.ctx().damageNpc(r.boss, 80, P);
    expect(r.s().swapAt).toBe(-1);
    r.ctx().damageNpc(r.boss, 1, P);
    r.ctx().damageNpc(r.boss, 1, P);
    expect(r.s().swapAt).toBe(-1);
    r.ctx().damageNpc(r.boss, 1, P);
    expect(r.s().swapAt).toBe(r.engine.world.tick + 1);
  });

  it('lightning clouds at 650 for a Ranged spawn: form 12082 3 ticks on, 19 jumps from tick 4, back at 23; its damage does not count to a swap', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 3);
    r.ctx().setNpcHp(r.boss, 650);
    const t0 = until(r, 'teleport', 5);
    expect(t0).toBeGreaterThan(0);
    const at = (n: number) => {
      while (r.engine.world.tick < t0 + n) tick(r);
    };
    at(TELEPORT.transform);
    expect(r.boss.spawn.npcId).toBe(NPC.teleporting);
    at(TELEPORT.firstJump);
    expect(r.boss.tile).toEqual(TELEPORT_TILES[0]);
    at(TELEPORT.firstJump + 1);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.orb && !n.dead)).toBe(true);
    r.ctx().damageNpc(r.boss, 150, PLAYER_REF);
    expect(r.s().formDamage).toBe(0);
    at(TELEPORT.firstJump + 18);
    expect(r.boss.tile).toEqual(TELEPORT_TILES[18]);
    at(TELEPORT.back);
    expect(r.boss.tile).toEqual(TELEPORT_END);
    expect(r.boss.spawn.npcId).toBe(NPC.ranged);
    at(TELEPORT.over);
    expect(r.s().phase).toBe('fight');
    // The attacks ran on through the jumps.
    expect(attacks(r).some((a) => a.tick > t0 + TELEPORT.firstJump && a.tick < t0 + TELEPORT.back)).toBe(true);
  });

  it('a lightning cloud on the player hits 12-20 and drains as much prayer', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 3);
    r.ctx().setNpcHp(r.boss, 650);
    const t0 = until(r, 'teleport', 5);
    while (r.engine.world.tick < t0 + TELEPORT.firstJump + 1) tick(r);
    const cloud = r.s().clouds[0]!;
    r.ctx().placePlayer({ ...cloud.npc.tile, x: cloud.npc.tile.x + cloud.dir[0] * 3, y: cloud.npc.tile.y + cloud.dir[1] * 3 });
    const prayer = r.engine.world.player.prayerPoints;
    const reps = run(r, 6);
    const h = hits(reps, 'Lightning cloud');
    expect(h.length).toBeGreaterThan(0);
    for (const x of h) {
      expect(x.damage).toBeGreaterThanOrEqual(12);
      expect(x.damage).toBeLessThanOrEqual(20);
    }
    expect(prayer - r.engine.world.player.prayerPoints).toBeGreaterThanOrEqual(h.reduce((n, x) => n + x.damage, 0));
  });

  it('homing spikes at 650 for a Melee spawn: a tile every 2 ticks, never diagonally, until they reach the player', () => {
    expect(homingStep(T(0, 0), T(3, 2))).toEqual(T(1, 0));
    expect(homingStep(T(0, 0), T(1, 3))).toEqual(T(0, 1));
    const r = start({ [START_FORM_OPTION]: 'Melee' });
    run(r, 3);
    r.s().spikes.clear();
    const p = T(BASE_X + 12, BASE_Y + 50);
    r.ctx().placePlayer(p);
    const from = T(p.x + 6, p.y - 3);
    r.s().spikes.set(key(from), from);
    r.ctx().setNpcHp(r.boss, 650);
    const t0 = until(r, 'homing', 3);
    expect(t0).toBeGreaterThan(0);
    // The boss must not walk the player off the tile: freeze it.
    freeze(r);
    const path: Tile[] = [];
    let hitAt = -1;
    for (let i = 0; i < 30 && hitAt < 0; i++) {
      r.ctx().placePlayer(p);
      tick(r);
      const h = r.s().homing[0];
      if (h && (!path.length || key(path.at(-1)!) !== key(h.tile))) path.push(h.tile);
      const e = r.s().log.find((l) => l.what === 'spikeHit');
      if (e) hitAt = e.tick;
    }
    for (let i = 1; i < path.length; i++) expect(chebyshev(path[i]!, path[i - 1]!) + Math.abs(path[i]!.x - path[i - 1]!.x) * Math.abs(path[i]!.y - path[i - 1]!.y)).toBe(1);
    // 9 tiles away along the axes: the 9th step lands on the player, 18 ticks on.
    expect(hitAt - t0).toBe(18);
  });

  it('an idle spike stops a homing spike', () => {
    const r = start({ [START_FORM_OPTION]: 'Melee' });
    run(r, 3);
    r.s().spikes.clear();
    const p = T(BASE_X + 12, BASE_Y + 50);
    r.ctx().placePlayer(p);
    const from = T(p.x + 6, p.y);
    const wall = T(p.x + 3, p.y);
    r.s().spikes.set(key(from), from);
    r.ctx().setNpcHp(r.boss, 650);
    until(r, 'homing', 3);
    r.s().spikes.set(key(wall), wall);
    freeze(r);
    for (let i = 0; i < 36; i++) {
      r.ctx().placePlayer(p);
      tick(r);
    }
    expect(r.s().log.some((l) => l.what === 'spikeHit')).toBe(false);
    expect(r.s().spikes.has(key(T(p.x + 4, p.y)))).toBe(true);
  });

  it('a spike underfoot knocks the player south-west, hits 10-15 a tick on and heals the boss (4d + 4) / 5', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 3);
    freeze(r);
    const p = T(BASE_X + 20, BASE_Y + 50);
    r.ctx().placePlayer(p);
    r.s().spikes.set(key(p), p);
    r.ctx().setNpcHp(r.boss, 500);
    const reps = run(r, 3);
    expect(r.engine.world.player.tile).toEqual(T(p.x - 1, p.y - 1));
    const h = hits(reps, 'Spike');
    expect(h).toHaveLength(1);
    expect(h[0]!.damage).toBeGreaterThanOrEqual(10);
    expect(h[0]!.damage).toBeLessThanOrEqual(15);
    expect(r.boss.hp).toBe(500 + Math.floor((h[0]!.damage * 4 + 4) / 5));
  });

  it('under 128 hp: the jump to the middle, the shockwave 9 ticks on (blocked by a spike in the way), the 75 hp shield at 12', () => {
    for (const blocked of [false, true]) {
      const r = start({ [START_FORM_OPTION]: 'Ranged' });
      run(r, 3);
      r.s().specials = 2;
      r.ctx().setNpcHp(r.boss, 127);
      const t0 = until(r, 'shockwave', 3);
      while (r.engine.world.tick < t0 + 2) tick(r);
      expect(r.boss.tile).toEqual(ARENA_CENTRE);
      if (blocked) {
        const line = lineBetween(centreOf(ARENA_CENTRE), r.engine.world.player.tile);
        const t = line[line.length >> 1]!;
        r.s().spikes.set(key(t), t);
      }
      const reps: TickReport[] = [];
      while (r.engine.world.tick < t0 + 12) reps.push(tick(r));
      expect(r.s().log.find((l) => l.what === (blocked ? 'waveBlocked' : 'wave'))!.tick).toBe(t0 + 9);
      const wave = hits(reps, 'Shockwave');
      if (blocked) expect(wave).toHaveLength(0);
      else {
        expect(wave).toHaveLength(1);
        expect(wave[0]!.damage).toBeGreaterThanOrEqual(40);
        expect(wave[0]!.damage).toBeLessThanOrEqual(80);
      }
      expect(r.s().phase).toBe('shield');
      expect(r.boss.spawn.npcId).toBe(NPC.shielded);
      expect(r.s().log.find((l) => l.what === 'shield')!.tick).toBe(t0 + 12);
      // It attacks as the shield goes up: 2 off it.
      expect(r.s().shield).toBe(SHIELD_HP - 2 * attacks(r).filter((x) => x.tick >= t0 + 12).length);
    }
  });

  it('the shield: no regular damage, Smite drains a quarter of a hit, 2 per attack, Soul Split heals half; then 12080 with spikes', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 3);
    r.s().specials = 2;
    r.ctx().setNpcHp(r.boss, 120);
    const t0 = until(r, 'shockwave', 3);
    while (r.engine.world.tick < t0 + 12) tick(r);
    const ctl = r.inst().controller(r.boss)!;
    const hit = { source: PLAYER_REF, style: 'ranged' as const, damage: 40 };
    const before = r.s().shield;
    expect(ctl.modifyIncoming!(r.boss, hit, r.ctx())).toBe(0);
    expect(r.s().shield).toBe(before);
    r.engine.runTick([pk.pray('smite')]);
    const s1 = r.s().shield;
    expect(ctl.modifyIncoming!(r.boss, hit, r.ctx())).toBe(0);
    expect(r.s().shield).toBe(s1 - 10);
    // Two boss attacks drain 4.
    const s2 = r.s().shield;
    const n0 = attacks(r).length;
    while (attacks(r).length < n0 + 2) tick(r);
    expect(s2 - r.s().shield).toBe(4);
    const hp = r.boss.hp;
    r.inst().onPlayerHit!(31, 'Phantom Muspah ranged', r.ctx());
    expect(r.boss.hp).toBe(hp + 15);
    ctl.modifyIncoming!(r.boss, { ...hit, damage: 400 }, r.ctx());
    expect(r.s().phase).toBe('postShield');
    expect(r.boss.spawn.npcId).toBe(NPC.postShield);
    expect(r.s().log.at(-1)!.what).toBe('spikes');
  });

  it('shield skip: hp reaching 0 before the shield leaves it at 1 hp in the post-shield form', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 3);
    r.s().specials = 2;
    r.ctx().setNpcHp(r.boss, 100);
    const t0 = until(r, 'shockwave', 3);
    const ctl = r.inst().controller(r.boss)!;
    expect(ctl.modifyIncoming!(r.boss, { source: PLAYER_REF, style: 'ranged', damage: 150 }, r.ctx())).toBe(99);
    expect(r.s().skip).toBe(true);
    r.ctx().setNpcHp(r.boss, 1);
    while (r.engine.world.tick < t0 + 12) tick(r);
    expect(r.s().phase).toBe('postShield');
    expect(r.boss.hp).toBe(1);
  });

  it('after the shield: an attack every 5 ticks and spikes with every fourth', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 3);
    r.s().specials = 2;
    r.ctx().setNpcHp(r.boss, 120);
    const t0 = until(r, 'shockwave', 3);
    while (r.engine.world.tick < t0 + 13) tick(r);
    r.inst().controller(r.boss)!.modifyIncoming!(r.boss, { source: PLAYER_REF, style: 'ranged', damage: 1000 }, r.ctx());
    r.engine.runTick([pk.pray('smite')]);
    r.inst().controller(r.boss)!.modifyIncoming!(r.boss, { source: PLAYER_REF, style: 'ranged', damage: 1000 }, r.ctx());
    expect(r.s().phase).toBe('postShield');
    const n0 = attacks(r).length;
    run(r, 41);
    const a = attacks(r).slice(n0);
    expect(a.length).toBe(8);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(5);
    const spikes = r.s().log.filter((l) => l.what === 'spikes' && l.tick >= a[0]!.tick).map((l) => l.tick);
    expect(spikes).toEqual([a[3]!.tick, a[7]!.tick]);
  });

  it('a damaging magic hit corrupts: 3, 6 and 9 prayer points 10, 20 and 30 ticks on', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 2);
    freeze(r);
    r.inst().onPlayerHit!(20, 'Phantom Muspah magic', r.ctx());
    const p0 = r.engine.world.player.prayerPoints;
    const seen: number[] = [];
    for (let i = 0; i < 31; i++) {
      tick(r);
      seen.push(p0 - r.engine.world.player.prayerPoints);
    }
    expect(seen[8]).toBe(0);
    expect(seen[9]).toBe(3);
    expect(seen[19]).toBe(9);
    expect(seen[29]).toBe(18);
  });

  it('dies with its death seq and is removed 5 ticks on: the fight is won', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged' });
    run(r, 3);
    r.s().specials = 3;
    r.s().phase = 'postShield';
    r.ctx().damageNpc(r.boss, 2000, PLAYER_REF);
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    let status = 'running';
    let when = -1;
    for (let i = 0; i < 10 && status !== 'won'; i++) {
      const rep = tick(r);
      status = rep.status;
      when = rep.tick;
    }
    expect(status).toBe('won');
    expect(when).toBe(d + 5);
  });

  it('has two presets of 28 slots', () => {
    expect(phantomMuspahEncounter.info.presets.length).toBeGreaterThanOrEqual(2);
    for (const p of phantomMuspahEncounter.info.presets) expect(p.inventory).toHaveLength(28);
  });

  it('runs to a kill with the Zaryte crossbow preset, both specials, the shockwave and the shield, and the manifest holds every id it shows', () => {
    const m = phantomMuspahEncounter.assets({});
    const r = start({ [START_FORM_OPTION]: 'Ranged' }, 7, phantomMuspahEncounter.info.presets[1]);
    const npcs = new Set<number>();
    const seqs = new Set<number>();
    const spots = new Set<number>();
    const locs = new Set<number>();
    let status = 'running';
    for (let i = 0; i < 4000 && status === 'running'; i++) {
      const packets = i % 5 === 0 ? [pk.attack(r.boss.index)] : [];
      if (r.s().phase === 'shield' && !r.engine.world.player.prayers.has('smite')) packets.push(pk.pray('smite'));
      status = tick(r, packets).status;
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        // The player's own gfx are the weapon's (bolt specs) beside the fight's impacts (all 2000+ but the splash).
        for (const sp of a.spotAnims) if (a.kind === 'npc' || sp.spotAnimId >= 2000) spots.add(sp.spotAnimId);
        if (a.kind === 'player') continue;
        npcs.add(a.npcId!);
        seqs.add(a.baseSeq);
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
      }
      for (const p of snap.projectiles) if (p.source !== snap.localPlayer || p.spotAnimId === SPOT.soulSplit) spots.add(p.spotAnimId);
      for (const p of snap.mapAnims) spots.add(p.spotAnimId);
      for (const l of snap.locs ?? []) locs.add(l.id);
    }
    expect(status).toBe('won');
    for (const w of ['teleport', 'homing', 'shockwave', 'shield', 'postShield', 'death']) expect(r.s().log.some((l) => l.what === w), w).toBe(true);
    for (const id of npcs) expect(m.npcs).toContain(id);
    for (const id of seqs) expect(m.seqs).toContain(id);
    for (const id of locs) expect(m.locs).toContain(id);
    // Player spot anims of the weapon (its bolt specs) are the loadout's, not the fight's.
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const v of Object.values(SOUND)) {
      const ids = typeof v === 'number' ? [v] : typeof v[0] === 'number' ? [v[0] as number] : (v as readonly (readonly number[])[]).map((e) => e[0]!);
      for (const id of ids) expect(m.sounds).toContain(id);
    }
  });

  it('kills a player who stands there with Invincible off', () => {
    const r = start({ [START_FORM_OPTION]: 'Ranged', invincible: false }, 2);
    let status = 'running';
    for (let i = 0; i < 1500 && status === 'running'; i++) status = tick(r, [], false).status;
    expect(status).toBe('lost');
  });
});
