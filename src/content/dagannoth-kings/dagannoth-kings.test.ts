// The Dagannoth Kings on the real engine over the island's floor (docs/bosses/dagannoth-kings.md): each number of
// data.ts pinned, a full kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcState, type Prayer, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AGGRO_RANGE, ATTACK_SPEED, DESPAWN_AFTER_DEATH, ENTRY, FLIGHT, KINGS, MAX_HIT, NPC, PLANE, SEQ, SOUND, SPAWN, SPIN_FLIGHT,
  SPIN_RESPAWN, SPIN_SEQ, SPIN_TILES, SPOT, flightEnd, landTicks, onFloor, type King,
} from './data';
import { createFight, fromSw, type KingsInstance } from './fight';
import { dagannothKingsEncounter } from '.';

/** The island floor (map dump of region 11589 plane 0); the rest is water (blocked floor, open to projectiles). */
function island() {
  const m = createCollisionMap(2880, 4416, 64, 64);
  for (let y = 4416; y < 4480; y++) for (let x = 2880; x < 2944; x++) if (!onFloor(x, y)) m.add(x, y, PLANE, Collision.Floor);
  return m;
}

/** Bow of Faerdhinen (range 10): reaches every king from where the player stands. */
const BOWFA = loadout({ equipment: { weapon: { id: 25865, qty: 1 } } });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = BOWFA) {
  let inst!: KingsInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...dagannothKingsEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: island(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

/** A tile all three reach: Supreme and Prime 4 tiles from their SW tiles, Rex one step from melee. */
const MID: Tile = { x: 2909, y: 4446, plane: PLANE };
function startMid(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = BOWFA) {
  const r = start(options, seed, lo);
  r.ctx().placePlayer(MID);
  return r;
}

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
let pt = 0;
const attackNpc = (n: NpcState): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index: n.index, op: 2 } as InputPacket);
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const kingAttacks = (r: Run, k: King) => r.s().attacks.filter((a) => a.who === k);
const LABEL: { readonly [K in King]: string } = { rex: 'Dagannoth Rex melee', prime: 'Dagannoth Prime magic', supreme: 'Dagannoth Supreme ranged' };

describe('Dagannoth Kings: spawn (data.ts)', () => {
  it('the player on the ladder tile, three 3x3 kings with 255 hp on their respawn tiles, five spinolyps in the water', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(ENTRY);
    for (const k of KINGS) {
      const n = r.s().kings[k]!;
      expect([n.spawn.npcId, n.spawn.size, n.maxHp, n.spawn.combat.attackSpeed, n.tile]).toEqual([NPC[k], 3, 255, 4, SPAWN[k]]);
      for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 3; dy++) expect(onFloor(n.tile.x + dx, n.tile.y + dy)).toBe(true);
    }
    expect(r.s().spinolyps.map((n) => n.tile)).toEqual(SPIN_TILES);
    for (const t of SPIN_TILES) expect(onFloor(t.x, t.y)).toBe(false);
    expect(onFloor(ENTRY.x, ENTRY.y)).toBe(true);
  });

  it('spinolyps can be turned off', () => {
    expect(start({ spinolyps: false }).engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.rex, NPC.prime, NPC.supreme]);
  });
});

describe('Dagannoth Kings: aggression (wiki Strategies, OFF / GM)', () => {
  it('from the ladder only Supreme (6 tiles from his SW tile) attacks, on the first tick', () => {
    const r = start({ spinolyps: false });
    expect(fromSw(r.s().kings.supreme!, ENTRY)).toBe(6);
    expect(fromSw(r.s().kings.prime!, ENTRY)).toBeGreaterThan(AGGRO_RANGE.prime);
    expect(fromSw(r.s().kings.rex!, ENTRY)).toBeGreaterThan(AGGRO_RANGE.rex);
    runN(r, 40);
    expect(kingAttacks(r, 'supreme')[0]!.tick).toBe(1);
    expect(kingAttacks(r, 'prime')).toEqual([]);
    expect(kingAttacks(r, 'rex')).toEqual([]);
  });

  it('Rex wakes at 5 tiles from his SW tile, not at 6; Prime at 7, not at 8', () => {
    for (const [k, d, wakes] of [['rex', 5, true], ['rex', 6, false], ['prime', 7, true], ['prime', 8, false]] as const) {
      const r = start({ spinolyps: false });
      r.ctx().placePlayer(T(SPAWN[k].x - d, SPAWN[k].y));
      runN(r, 1);
      expect(r.s().aggressive.has(r.s().kings[k]!.index), `${k} ${d}`).toBe(wakes);
    }
  });

  it('attacking a king out of range wakes it', () => {
    const r = start({ spinolyps: false });
    const prime = r.s().kings.prime!;
    runN(r, 3, () => [attackNpc(prime)]);
    expect(r.s().aggressive.has(prime.index)).toBe(true);
  });

  it('All three: every king attacks from the start', () => {
    const r = startMid({ spinolyps: false, aggression: 'All three' });
    runN(r, 30);
    for (const k of KINGS) expect(kingAttacks(r, k).length, k).toBeGreaterThan(2);
  });
});

describe('Dagannoth Kings: attacks (OFF / GM recordings, wiki)', () => {
  it('each king attacks every 4 ticks', () => {
    const r = startMid({ spinolyps: false, aggression: 'All three' });
    runN(r, 200);
    for (const k of KINGS) {
      const ticks = kingAttacks(r, k).map((a) => a.tick);
      expect(ticks.length).toBeGreaterThan(30);
      for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
    }
  });

  it('flight end 46 + 5 per tile from the SW tile, the hit on floor(end / 30)', () => {
    expect([1, 2, 3, 5, 7, 8].map((d) => flightEnd(FLIGHT.prime, d))).toEqual([51, 56, 61, 71, 81, 86]);
    expect([51, 56, 61, 71, 81, 86, 91].map(landTicks)).toEqual([1, 1, 2, 2, 2, 2, 3]);
    expect([FLIGHT.prime.startHeight, FLIGHT.prime.endHeight, FLIGHT.prime.slope]).toEqual([220, 100, 20]);
    expect([FLIGHT.supreme.startHeight, FLIGHT.supreme.endHeight, FLIGHT.supreme.slope]).toEqual([210, 100, 40]);
    expect([SPIN_FLIGHT.magic.start, SPIN_FLIGHT.ranged.start, flightEnd(SPIN_FLIGHT.magic, 10)]).toEqual([51, 10, 96]);
  });

  it('Prime and Supreme throw from where they stand and land on attack + landTicks, within the max', () => {
    const r = startMid({ spinolyps: false, aggression: 'All three' });
    const rs = runN(r, 200);
    for (const k of ['prime', 'supreme'] as const) {
      expect(r.s().kings[k]!.tile).toEqual(SPAWN[k]);
      for (const a of kingAttacks(r, k)) {
        const rep = rs[a.land - 1];
        if (!rep) continue;
        expect(a.land - a.tick).toBe(landTicks(flightEnd(FLIGHT[k], fromSw(r.s().kings[k]!, MID))));
        expect(hitsBy([rep], LABEL[k]).length).toBe(1);
      }
      expect(Math.max(...hitsBy(rs, LABEL[k]).map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT[k]);
    }
  });

  it('the attack tick shows the seq, projectile and cast sound; Rex sends synth 1075 and hits on his attack tick', () => {
    const r = startMid({ spinolyps: false, aggression: 'All three' });
    let seen = { prime: false, supreme: false, rex: false };
    for (let i = 0; i < 80 && !(seen.prime && seen.supreme && seen.rex); i++) {
      r.heal();
      const rep = r.engine.runTick([]);
      const snap = r.engine.snapshot();
      for (const k of KINGS) {
        if (kingAttacks(r, k).at(-1)?.tick !== r.engine.world.tick) continue;
        const actor = snap.actors.find((a) => a.npcId === NPC[k])!;
        expect(actor.actionSeq?.seqId).toBe(SEQ[k]);
        if (k === 'rex') {
          expect(snap.sounds.map((x) => x.soundId)).toContain(SOUND.rexAttack);
          expect(hitsBy([rep], LABEL.rex).length).toBe(1);
        } else {
          const p = snap.projectiles.find((x) => x.spotAnimId === (k === 'prime' ? SPOT.primeShot : SPOT.supremeShot))!;
          expect([p.startHeight, p.endHeight, p.slope, p.progress]).toEqual([FLIGHT[k].startHeight, FLIGHT[k].endHeight, FLIGHT[k].slope, 50]);
          expect(snap.sounds.map((x) => x.soundId)).toContain(k === 'prime' ? SOUND.primeCast : SOUND.supremeThrow);
        }
        seen = { ...seen, [k]: true };
      }
    }
    expect(seen).toEqual({ prime: true, supreme: true, rex: true });
  });

  it('Rex walks to melee range and hits up to 26', () => {
    const r = startMid({ spinolyps: false, aggression: 'All three' });
    const rs = runN(r, 120);
    const rex = r.s().kings.rex!;
    expect(r.engine.world.inMeleeRange({ ...rex.tile, size: 3 }, { ...r.engine.world.player.tile, size: 1 })).toBe(true);
    expect(Math.max(...hitsBy(rs, LABEL.rex).map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.rex);
    expect(hitsBy(rs, LABEL.rex).some((h) => h.damage > 0)).toBe(true);
  });

  it('each protection prayer blocks its king only', () => {
    for (const [k, prayer] of [['prime', 'protect_from_magic'], ['supreme', 'protect_from_missiles'], ['rex', 'protect_from_melee']] as const) {
      const r = startMid({ spinolyps: false, aggression: 'All three', quickPrayersOn: true }, 3, { ...BOWFA, quickPrayers: [prayer] });
      const rs = runN(r, 300);
      expect(hitsBy(rs, LABEL[k]).every((h) => h.damage === 0), k).toBe(true);
      for (const o of KINGS) if (o !== k) expect(hitsBy(rs, LABEL[o]).some((h) => h.damage > 0), `${k} ${o}`).toBe(true);
    }
  });

  it('Prime and Supreme read the prayer at the cast: on at the cast and off on landing blocks, the reverse does not', () => {
    for (const [k, prayer] of [['prime', 'protect_from_magic'], ['supreme', 'protect_from_missiles']] as const) {
      for (const onAtCast of [true, false]) {
        const r = startMid({ spinolyps: false, aggression: 'All three', quickPrayersOn: false });
        const prayers = r.engine.world.player.prayers as Set<Prayer>;
        const rs: TickReport[] = [];
        let first = -1;
        for (let i = 0; i < 400; i++) {
          r.heal();
          Object.assign(r.engine.world.player, { prayerPoints: 99 });
          const next = r.engine.world.tick + 1;
          // Until the first cast: the prayer as it is at a cast; then flicked so the landing tick has the opposite.
          const on = first < 0 ? onAtCast : ((next - first) % ATTACK_SPEED === 0) === onAtCast;
          if (on) prayers.add(prayer); else prayers.delete(prayer);
          rs.push(r.engine.runTick([]));
          if (first < 0 && kingAttacks(r, k).length) first = kingAttacks(r, k)[0]!.tick;
        }
        const casts = kingAttacks(r, k);
        expect(casts.length).toBeGreaterThan(50);
        expect(casts.every((a) => (a.tick - first) % ATTACK_SPEED === 0 && a.land > a.tick)).toBe(true);
        const dmg = hitsBy(rs, LABEL[k]).map((h) => h.damage);
        if (onAtCast) expect(dmg.every((d) => d === 0), k).toBe(true);
        else expect(dmg.some((d) => d > 0), k).toBe(true);
      }
    }
  });

  it('a prayed cast still rolls: the whirlpool and 1072 or Supreme 214 on a hit, the splash 85 and 227 on a miss', () => {
    for (const [k, prayer, hitSound] of [['prime', 'protect_from_magic', SOUND.primeHit], ['supreme', 'protect_from_missiles', SOUND.supremeHit]] as const) {
      const r = startMid({ spinolyps: false, aggression: 'All three', quickPrayersOn: true }, 2, { ...BOWFA, quickPrayers: [prayer] });
      const spots = new Set<number>(), sounds = new Set<number>();
      const rs: TickReport[] = [];
      for (let i = 0; i < 300; i++) {
        r.heal();
        const before = r.engine.snapshot().actors.find((a) => a.kind === 'player')!.spotAnims.map((s) => s.startCycle);
        rs.push(r.engine.runTick([]));
        const snap = r.engine.snapshot();
        if (kingAttacks(r, k).at(-1)?.tick !== r.engine.world.tick) continue;
        for (const s of snap.actors.find((a) => a.kind === 'player')!.spotAnims) if (!before.includes(s.startCycle)) spots.add(s.spotAnimId);
        for (const s of snap.sounds) sounds.add(s.soundId);
      }
      expect(hitsBy(rs, LABEL[k]).every((h) => h.damage === 0)).toBe(true);
      expect(sounds, k).toContain(hitSound);
      expect(sounds, k).toContain(SOUND.miss);
      expect(spots, k).toContain(SPOT.splash);
      if (k === 'prime') expect(spots).toContain(SPOT.primeHit);
    }
  });

  it('Rex swings on the tick he steps into melee range', () => {
    const r = startMid({ spinolyps: false, aggression: 'All three' });
    let prev = r.s().kings.rex!.tile;
    for (let i = 0; i < 40 && !kingAttacks(r, 'rex').length; i++) {
      prev = r.s().kings.rex!.tile;
      runN(r, 1);
    }
    const rex = r.s().kings.rex!;
    expect(kingAttacks(r, 'rex')[0]!.tick).toBe(r.engine.world.tick);
    expect(rex.tile).not.toEqual(prev);
    expect(r.engine.world.inMeleeRange({ ...prev, size: 3 }, { ...r.engine.world.player.tile, size: 1 })).toBe(false);
  });

  it("Prime's impact is the whirlpool or the splash with the hit or miss sound, on the flight end", () => {
    const r = startMid({ spinolyps: false, aggression: 'All three' });
    const spots = new Set<number>(), sounds = new Set<number>();
    for (let i = 0; i < 300; i++) {
      r.heal();
      r.engine.runTick([]);
      const snap = r.engine.snapshot();
      const me = snap.actors.find((a) => a.kind === 'player')!;
      for (const s of me.spotAnims) spots.add(s.spotAnimId);
      for (const s of snap.sounds) sounds.add(s.soundId);
    }
    expect(spots).toEqual(new Set([SPOT.primeHit, SPOT.splash]));
    for (const id of [SOUND.primeHit, SOUND.supremeHit, SOUND.miss]) expect(sounds).toContain(id);
  });
});

describe('Dagannoth Kings: spinolyps (OFF, wiki)', () => {
  it('each attacks every 4 ticks with spines or water strikes, up to 10; a water strike that hits drains a prayer point', () => {
    const r = start({ aggression: 'Wiki ranges' });
    r.ctx().placePlayer(T(2913, 4458));
    const rs = runN(r, 300);
    const spin = r.s().attacks.filter((a) => a.who === 'spinolyp');
    const by = new Map<number, number[]>();
    for (const a of spin) by.set(a.npc, [...(by.get(a.npc) ?? []), a.tick]);
    expect(by.size).toBeGreaterThan(2);
    for (const ticks of by.values()) for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
    const magic = hitsBy(rs, 'Spinolyp magic'), ranged = hitsBy(rs, 'Spinolyp ranged');
    expect(magic.length).toBeGreaterThan(10);
    expect(ranged.length).toBeGreaterThan(10);
    expect(Math.max(...[...magic, ...ranged].map((h) => h.damage))).toBeLessThanOrEqual(10);
    expect(r.engine.world.player.prayerPoints).toBeLessThan(99);
  });

  it('a dead spinolyp is removed and comes back on its tile 10 ticks after its death', () => {
    const r = start();
    const sp = r.s().spinolyps[0]!;
    runN(r, 2);
    const died = r.engine.world.tick;
    r.ctx().damageNpc(sp, 999, { kind: 'player', pid: 0 });
    runN(r, DESPAWN_AFTER_DEATH);
    expect(r.engine.world.npcs.find((n) => n.index === sp.index)).toBeUndefined();
    runN(r, SPIN_RESPAWN - DESPAWN_AFTER_DEATH);
    const back = r.s().spinolyps.find((n) => n.tile.x === SPIN_TILES[0]!.x && n.tile.y === SPIN_TILES[0]!.y)!;
    expect(back.index).not.toBe(sp.index);
    expect(back.spawnTick).toBe(died + SPIN_RESPAWN);
    expect(SPIN_SEQ.death).toBe(2866);
  });
});

describe('Dagannoth Kings: death', () => {
  it('a king plays 2856, is removed 2 ticks later; the run is won once all three are gone', () => {
    const r = start({ spinolyps: false });
    runN(r, 3);
    const rs: TickReport[] = [];
    for (const k of KINGS) {
      const n = r.s().kings[k]!;
      r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
      rs.push(...runN(r, 1));
      expect(r.engine.snapshot().actors.find((a) => a.npcId === NPC[k])?.actionSeq?.seqId).toBe(SEQ.death);
      rs.push(...runN(r, DESPAWN_AFTER_DEATH - 1));
      expect(r.engine.world.npcs.find((x) => x.index === n.index)).toBeUndefined();
      if (k !== 'supreme') expect(rs.at(-1)!.status).toBe('running');
    }
    expect(rs.at(-1)!.status).toBe('won');
  });

  it('the respawn practice action brings dead kings back on their tiles', () => {
    const r = start({ spinolyps: false });
    runN(r, 2);
    r.ctx().damageNpc(r.s().kings.prime!, 999, { kind: 'player', pid: 0 });
    runN(r, DESPAWN_AFTER_DEATH + 1);
    expect(r.s().kings.prime).toBeNull();
    r.inst().practice!('respawn', r.ctx());
    expect(r.s().kings.prime!.tile).toEqual(SPAWN.prime);
  });

  it('with Invincible off and no prayers the player dies and the run is lost', () => {
    const r = start({ invincible: false, quickPrayersOn: false, aggression: 'All three' });
    const rs = runN(r, 1500, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Dagannoth Kings: a full kill with each preset', () => {
  for (const preset of dagannothKingsEncounter.info.presets) {
    it(`${preset.name}: the player kills the three kings and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const r = start({}, 7, preset);
      const target = () => {
        const p = r.engine.world.player.tile;
        const alive = KINGS.map((k) => r.s().kings[k]).filter((n): n is NpcState => n !== null && !n.dead);
        alive.sort((a, b) => fromSw(a, p) - fromSw(b, p));
        return alive[0] ? [attackNpc(alive[0])] : [];
      };
      const rs = runN(r, 4000, target);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Dagannoth Kings: asset manifest', () => {
  it('holds every npc, seq, spotanim and sound the fight emits', () => {
    const m = dagannothKingsEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>();
    const r = startMid({ aggression: 'All three' }, 5);
    for (let i = 0; i < 300; i++) {
      r.heal();
      if (i === 250) for (const n of [...r.engine.world.npcs]) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
      const alive = r.s().kings.prime;
      r.engine.runTick(alive && !alive.dead && i % 5 === 0 ? [attackNpc(alive)] : []);
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind === 'npc' && a.actionSeq) seqs.add(a.actionSeq.seqId);
        // 1888 is the player's own bow launch.
        for (const s of a.spotAnims) if (s.spotAnimId !== 1888) spots.add(s.spotAnimId);
      }
      for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
      for (const s of snap.sounds) sounds.add(s.soundId);
    }
    for (const n of start().engine.world.npcs) {
      expect(m.npcs).toContain(n.spawn.npcId);
      seqs.add(n.spawn.standSeq);
      seqs.add(n.spawn.walkSeq);
    }
    // The engine's own player hit sounds and the player's bow sound (1352) are not the fight's.
    const ENGINE_SOUNDS = new Set([511, 518, 519, 520, 521, 1352]);
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) if (!ENGINE_SOUNDS.has(id)) expect(m.sounds, `sound ${id}`).toContain(id);
    expect(m.npcs).toContain(dagannothKingsEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(dagannothKingsEncounter.regions({}));
  });
});
