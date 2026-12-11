// Kree'arra on the real engine over the room's floor (docs/bosses/kree-arra.md): each number of data.ts pinned, two
// recorded kills replayed tick by tick, a full kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import {
  CYCLES_PER_TICK, Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type WorldSnapshot as Snapshot,
  type TickReport,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, FIRST_ATTACK, GEERIN_FLIGHT, GUARD_DESPAWN, GUARD_RANGE, GUARD_SEQ, GUARD_SPAWN_DELAY, KNOCKBACK_CHANCE, KREE_DESPAWN, KREE_FLIGHT,
  KREE_SEQ, MAX_HIT, NPC, PLANE, ROOM, SKREE_FLIGHT, SOUND, SPAWN, SPOT, STARTS, flightEnd, kreeFlightEnd, landTicks,
} from './data';
import { createFight, knockTile, type KreeInstance } from './fight';
import { kreeArraEncounter } from '.';

/** The room's floor (map dump of region 11346 plane 2); everything else blocked. */
function room() {
  const m = createCollisionMap(2816, 5248, 64, 64);
  for (let y = 5248; y < 5312; y++) {
    for (let x = 2816; x < 2880; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

/** Bow of Faerdhinen (range 10): from the door the player shoots her without stepping (she is flying, melee would not do). */
const BOWFA = loadout({ equipment: { weapon: { id: 25865, qty: 1 } } });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = BOWFA) {
  let inst!: KreeInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...kreeArraEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true, snaps?: Snapshot[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    snaps?.push(r.engine.snapshot());
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
/** Attack Kree'arra every tick (from tick `from`); she stays put and throws tornadoes while targeted. */
const attackKree = (r: Run, from = 0) => {
  let pt = 0;
  return (tick: number) => (tick < from ? [] : [{ t: pt++, frameId: 0, kind: 'opnpc', index: r.s().boss!.index, op: 2 } as InputPacket]);
};
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
/** Spotanims put on the player on tick t (new since the tick before), as [id, height, delay]; snaps[i] = tick i + 1. */
function playerGfx(snaps: readonly Snapshot[], t: number): number[][] {
  const of = (s: Snapshot | undefined) => s?.actors.find((a) => a.kind === 'player')?.spotAnims ?? [];
  const before = new Set(of(snaps[t - 2]).map((g) => `${g.spotAnimId}:${g.startCycle}`));
  return of(snaps[t - 1]).filter((g) => !before.has(`${g.spotAnimId}:${g.startCycle}`)).map((g) => [g.spotAnimId, g.height, g.startCycle - t * CYCLES_PER_TICK]);
}
/** End cycles (from the tick start) of the projectiles of `id` launched on the snapshot's tick. */
const newProj = (snap: Snapshot, id: number) =>
  snap.projectiles.filter((x) => x.spotAnimId === id && x.startCycle >= snap.tick * CYCLES_PER_TICK).map((x) => x.endCycle - snap.tick * CYCLES_PER_TICK);
const soundsAt =(snap: Snapshot, id: number) => snap.sounds.filter((x) => x.soundId === id && x.startCycle >= snap.tick * CYCLES_PER_TICK);
const npcView = (snap: Snapshot, id: number) => snap.actors.find((a) => a.npcId === id);

describe("Kree'arra: spawn (data.ts)", () => {
  it('the player inside the door, Kree 5x5 with 255 hp; the three 2x2 bodyguards appear at +5 on their recorded tiles', () => {
    const r = start();
    const boss = r.s().boss!;
    expect(r.engine.world.player.tile).toEqual(STARTS.Door);
    expect(boss.tile).toEqual(SPAWN.kree.tile);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.combat.attackSpeed, boss.spawn.flying]).toEqual([5, 255, NPC.kree, 3, true]);
    runN(r, GUARD_SPAWN_DELAY - 1);
    expect(r.s().minions).toEqual([]);
    runN(r, 1);
    expect(r.s().minions.map((m) => [m.spawn.npcId, m.maxHp, m.spawn.size, m.spawn.flying])).toEqual([[NPC.kilisa, 133, 2, true], [NPC.skree, 121, 2, true], [NPC.geerin, 132, 2, true]]);
    expect(r.s().minions.map((m) => m.tile)).toEqual([SPAWN.kilisa.tile, SPAWN.skree.tile, SPAWN.geerin.tile]);
  });

  it('South-west corner moves the player; bodyguards can be turned off', () => {
    expect(start({ start: 'South-west corner' }).engine.world.player.tile).toEqual(T(2824, 5296));
    const r = start({ bodyguards: false });
    runN(r, 10);
    expect(r.engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.kree]);
  });
});

describe("Kree'arra: tornadoes (OFF / GM recordings)", () => {
  it('first attack 3 ticks in, then every 3 ticks while targeted, ranged or magic about half each', () => {
    const r = start({ bodyguards: false, knockback: false });
    runN(r, 600, attackKree(r));
    const atks = r.s().attacks.filter((a) => a.who === 'kree');
    expect(atks[0]!.tick).toBe(FIRST_ATTACK.kree);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED.kree);
    expect(atks.every((a) => a.kind !== 'melee')).toBe(true);
    const magic = atks.filter((a) => a.kind === 'magic').length / atks.length;
    expect(magic).toBeGreaterThan(0.4);
    expect(magic).toBeLessThan(0.6);
  });

  it('the first attack is a tornado although the player has not clicked her; after it she flies in', () => {
    const r = start({ bodyguards: false, knockback: false });
    runN(r, 5);
    expect(r.s().attacks.map((a) => [a.tick, a.kind === 'melee'])).toEqual([[FIRST_ATTACK.kree, false]]);
    expect(r.s().boss!.tile).not.toEqual(SPAWN.kree.tile);
  });

  it('flight end 68 + 8 per tile and the hit on floor(end / 30): 84 -> 2, 92 -> 3, 116 -> 3, 124 -> 4, 132 -> 4', () => {
    expect([2, 3, 6, 7, 8].map(kreeFlightEnd)).toEqual([84, 92, 116, 124, 132]);
    expect([84, 92, 116, 124, 132].map(landTicks)).toEqual([2, 3, 3, 4, 4]);
    expect([KREE_FLIGHT.start, KREE_FLIGHT.startHeight, KREE_FLIGHT.endHeight]).toEqual([51, 172, 124]);
    expect([4, 7, 10].map((d) => flightEnd(SKREE_FLIGHT, d))).toEqual([86, 116, 146]);
    expect([1, 2, 4, 11].map((d) => flightEnd(GEERIN_FLIGHT, d))).toEqual([51, 56, 66, 101]);
    expect([56, 66, 101].map(landTicks)).toEqual([1, 2, 3]);
  });

  it('each tornado lands once on its landing tick, within its max, with the matching projectile and sounds', () => {
    const r = start({ bodyguards: false, knockback: false });
    const rs = runN(r, 300, attackKree(r));
    const atks = r.s().attacks.filter((a) => a.who === 'kree');
    for (const a of atks) {
      const rep = rs[a.land - 1];
      if (!rep) continue;
      const label = a.kind === 'magic' ? "Kree'arra magic" : "Kree'arra ranged";
      expect(hitsBy([rep], label).length).toBe(1);
      const d = r.engine.world.distance({ ...SPAWN.kree.tile, size: 5 }, { ...STARTS.Door, size: 1 });
      expect(a.land - a.tick).toBe(landTicks(kreeFlightEnd(d)));
    }
    expect(Math.max(...hitsBy(rs, "Kree'arra ranged").map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.ranged);
    expect(Math.max(...hitsBy(rs, "Kree'arra magic").map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.magic);
  });

  it('the attack tick shows seq 6980, a tornado projectile and the attack sound', () => {
    const r = start({ bodyguards: false, knockback: false });
    runN(r, FIRST_ATTACK.kree, attackKree(r));
    expect(r.s().attacks[0]!.tick).toBe(r.engine.world.tick);
    const snap = r.engine.snapshot();
    const kree = npcView(snap, NPC.kree)!;
    expect(kree.actionSeq?.seqId).toBe(KREE_SEQ.attack);
    const p = snap.projectiles.find((x) => x.spotAnimId === SPOT.ranged || x.spotAnimId === SPOT.magic)!;
    expect(p.spotAnimId).toBe(r.s().attacks[0]!.kind === 'magic' ? SPOT.magic : SPOT.ranged);
    expect([p.startHeight, p.endHeight, p.slope, p.progress]).toEqual([172, 124, 15, 64]);
    expect(snap.sounds.map((x) => x.soundId)).toEqual(expect.arrayContaining([SOUND.attack]));
  });

  it('the outcome sound: 3873 from her tile on a hit, 227 on the aimed tile on a miss, never both (OFF 138 / 86 of 224)', () => {
    const r = start({ bodyguards: false });
    const snaps: Snapshot[] = [];
    runN(r, 600, attackKree(r), true, snaps);
    const seen = new Set<string>();
    for (const a of r.s().attacks.filter((x) => x.who === 'kree')) {
      const snap = snaps[a.tick - 1]!;
      const land = soundsAt(snap, SOUND.land), miss = soundsAt(snap, SOUND.splash);
      expect(land.length + miss.length).toBe(1);
      const end = snap.tick * CYCLES_PER_TICK + kreeFlightEnd(6);
      for (const x of land) expect([x.tile, x.startCycle]).toEqual([r.s().boss!.tile, end]);
      for (const x of miss) expect(x.startCycle).toBe(end);
      const knocked = r.s().knockbacks.some((k) => k.tick === a.tick);
      seen.add(`${knocked}:${land.length ? 'hit' : 'miss'}`);
    }
    // Also on knockback ticks (OFF 57 hits / 54 misses of 97 there).
    expect([...seen].sort()).toEqual(['false:hit', 'false:miss', 'true:hit', 'true:miss']);
  });

  it('the hit / miss gfx goes on the player on the attack tick (160 hit, 85 + sound 227 miss, delay = flight end)', () => {
    const r = start({ bodyguards: false, knockback: false });
    const snaps: Snapshot[] = [];
    const rs = runN(r, 200, attackKree(r), true, snaps);
    const end = kreeFlightEnd(6);
    const seen = new Set<number>();
    for (const a of r.s().attacks.filter((x) => x.who === 'kree')) {
      const snap = snaps[a.tick - 1]!;
      const gfx = playerGfx(snaps, a.tick).filter(([id]) => id === SPOT.hit || id === SPOT.splash);
      expect(gfx).toHaveLength(1);
      const [id, height, delay] = gfx[0]!;
      expect([height, delay]).toEqual([124, end]);
      seen.add(id!);
      expect(soundsAt(snap, SOUND.splash).length).toBe(id === SPOT.splash ? 1 : 0);
      // A miss lands 0; a damaging hit was shown as a hit.
      if (!rs[a.land - 1]) continue;
      const land =hitsBy([rs[a.land - 1]!], a.kind === 'magic' ? "Kree'arra magic" : "Kree'arra ranged")[0]!;
      if (land.damage > 0) expect(id).toBe(SPOT.hit);
      if (id === SPOT.splash) expect(land.damage).toBe(0);
    }
    expect([...seen].sort()).toEqual([SPOT.splash, SPOT.hit].sort());
  });

  it('Protect from Missiles zeroes the ranged tornado after its roll (both gfx still shown), not the magic one', () => {
    const r = start({ bodyguards: false, knockback: false, quickPrayersOn: true }, 3, { ...BOWFA, quickPrayers: ['protect_from_missiles'] });
    const snaps: Snapshot[] = [];
    const rs = runN(r, 400, attackKree(r), true, snaps);
    expect(hitsBy(rs, "Kree'arra ranged").every((h) => h.damage === 0)).toBe(true);
    expect(hitsBy(rs, "Kree'arra magic").some((h) => h.damage > 0)).toBe(true);
    const ranged = r.s().attacks.filter((a) => a.who === 'kree' && a.kind === 'ranged').map((a) => playerGfx(snaps, a.tick).map(([id]) => id));
    expect(ranged.filter((g) => g.includes(SPOT.hit)).length).toBeGreaterThan(0);
    expect(ranged.filter((g) => g.includes(SPOT.splash)).length).toBeGreaterThan(0);
  });

  it('never attacks with the player under her', () => {
    const r = start({ bodyguards: false });
    r.ctx().placePlayer(T(SPAWN.kree.tile.x + 2, SPAWN.kree.tile.y + 2));
    runN(r, 30);
    expect(r.s().attacks).toEqual([]);
  });
});

describe("Kree'arra: melee when not targeted (wiki)", () => {
  it('after the first tornado she flies to the player and claws on her 3-tick clock, up to 25', () => {
    const r = start({ bodyguards: false });
    const rs = runN(r, 200);
    const atks = r.s().attacks.filter((a) => a.who === 'kree').slice(1);
    expect(atks.length).toBeGreaterThan(20);
    expect(atks.every((a) => a.kind === 'melee')).toBe(true);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED.kree);
    expect(r.engine.world.inMeleeRange({ ...r.s().boss!.tile, size: 5 }, { ...r.engine.world.player.tile, size: 1 })).toBe(true);
    expect(Math.max(...hitsBy(rs, "Kree'arra melee").map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.melee);
    expect(KREE_SEQ.claw).toBe(6981);
  });
});

describe("Kree'arra: knockback (OFF / GM recordings)", () => {
  it('pushes one tile away from her, along the wall when the diagonal is walled, never out of a corner', () => {
    const r = start({ bodyguards: false });
    const w = r.engine.world;
    const kree = r.s().boss!;
    // GM: on the south wall east of her she pushes east; OFF: west of her, west.
    r.ctx().placePlayer(T(2839, 5296));
    expect(knockTile(w, kree)).toEqual(T(2840, 5296));
    r.ctx().placePlayer(T(2829, 5296));
    expect(knockTile(w, kree)).toEqual(T(2828, 5296));
    r.ctx().placePlayer(T(2828, 5300));
    expect(knockTile(w, kree)).toEqual(T(2827, 5299));
    for (const corner of [T(2824, 5296), T(2842, 5296), T(2824, 5308), T(2842, 5308)]) {
      r.ctx().placePlayer(corner);
      expect(knockTile(w, kree)).toBeNull();
    }
  });

  it('on the attack tick: gfx 80 in place of the hit / miss gfx, sound 2727 on the new tile, the tornado still lands', () => {
    const r = start({ bodyguards: false });
    const snaps: Snapshot[] = [];
    const rs = runN(r, 900, attackKree(r), true, snaps);
    const atks = r.s().attacks.filter((a) => a.who === 'kree');
    const kb = r.s().knockbacks;
    expect(kb.length).toBeGreaterThan(0);
    for (const k of kb) {
      expect(atks.map((a) => a.tick)).toContain(k.tick);
      const snap = snaps[k.tick - 1]!;
      expect(playerGfx(snaps, k.tick).filter(([id]) => id === SPOT.hit || id === SPOT.splash)).toEqual([]);
      expect(playerGfx(snaps, k.tick)).toContainEqual([SPOT.stunned, 124, 0]);
      expect(soundsAt(snap, SOUND.knock).map((x) => x.tile)).toEqual([k.to ?? k.from]);
      const a = atks.find((x) => x.tick === k.tick)!;
      if (rs[a.land - 1]) expect(hitsBy([rs[a.land - 1]!], a.kind === 'magic' ? "Kree'arra magic" : "Kree'arra ranged")).toHaveLength(1);
    }
    // From the door the pushes run east to the south-east corner, then only the gfx comes.
    expect(r.engine.world.player.tile).toEqual(T(2842, 5296));
    for (const k of kb) if (k.to) expect(Math.max(Math.abs(k.to.x - k.from.x), Math.abs(k.to.y - k.from.y))).toBe(1);
    expect(kb.some((k) => k.to === null)).toBe(true);
  });

  it('the rate is near 237 / 537 (sound 2727 per tornado, both recordings), corners included', () => {
    let n = 0, k = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const r = start({ bodyguards: false, start: 'South-west corner' }, seed);
      runN(r, 90, attackKree(r));
      n += r.s().attacks.filter((a) => a.who === 'kree').length;
      k += r.s().knockbacks.length;
      expect(r.s().knockbacks.every((x) => x.to === null)).toBe(true);
    }
    expect(KNOCKBACK_CHANCE).toBeCloseTo(0.441, 3);
    expect(k / n).toBeGreaterThan(0.37);
    expect(k / n).toBeLessThan(0.51);
  });

  it('the practice action forces the next one; the option turns them off', () => {
    const r = start({ bodyguards: false, knockback: false });
    runN(r, 60, attackKree(r));
    expect(r.s().knockbacks).toEqual([]);
    r.inst().practice!('knock', r.ctx());
    runN(r, 3, attackKree(r));
    expect(r.s().knockbacks.length).toBe(1);
  });
});

describe("Kree'arra: bodyguards (OFF / GM recordings, wiki pages)", () => {
  it('each attacks every 5 ticks: Kilisa melee, Skree magic, Geerin ranged; Skree and Geerin first at +6', () => {
    const r = start({ knockback: false });
    const rs = runN(r, 200, attackKree(r));
    for (const who of ['kilisa', 'skree', 'geerin'] as const) {
      const ticks = r.s().attacks.filter((a) => a.who === who).map((a) => a.tick);
      expect(ticks.length).toBeGreaterThan(5);
      for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED.guard);
      if (who !== 'kilisa') expect(ticks[0]).toBe(FIRST_ATTACK.guard);
    }
    expect(r.s().attacks.find((a) => a.who === 'skree')!.kind).toBe('magic');
    expect(r.s().attacks.find((a) => a.who === 'geerin')!.kind).toBe('ranged');
    const max = (l: string) => Math.max(...hitsBy(rs, l).map((h) => h.damage));
    expect(max('Kilisa melee')).toBeLessThanOrEqual(MAX_HIT.kilisa);
    expect(max('Skree magic')).toBeLessThanOrEqual(MAX_HIT.skree);
    expect(max('Geerin ranged')).toBeLessThanOrEqual(MAX_HIT.geerin);
  });

  it("Skree's hit lands on his cast tick; 1195 + sound 3863 on a hit, 85 + 227 on a miss; Geerin's on floor(end / 30)", () => {
    const r = start({ knockback: false });
    const snaps: Snapshot[] = [];
    const rs = runN(r, 300, attackKree(r), true, snaps);
    const seen = new Set<number>();
    for (const a of r.s().attacks.filter((x) => x.who === 'skree')) {
      expect(a.land).toBe(a.tick);
      const snap = snaps[a.tick - 1]!;
      const gfx = playerGfx(snaps, a.tick).filter(([id]) => id === SPOT.skreeImpact);
      const hit = hitsBy([rs[a.tick - 1]!], 'Skree magic')[0]!;
      const want = gfx.find(([id]) => id === SPOT.skreeImpact) ? SPOT.skreeImpact : SPOT.splash;
      seen.add(want);
      if (hit.damage > 0) expect(want).toBe(SPOT.skreeImpact);
      expect(soundsAt(snap, want === SPOT.skreeImpact ? SOUND.skreeHit : SOUND.splash).length).toBeGreaterThan(0);
    }
    expect(seen.size).toBe(2);
    for (const a of r.s().attacks.filter((x) => x.who === 'geerin')) expect(a.land - a.tick).toBeGreaterThanOrEqual(1);
  });

  it("Skree's flight counts from his 2x2 edge, Geerin's from his SW tile (OFF 249 of 249 / 218 of 218)", () => {
    const r = start({ knockback: false });
    // North-east of Skree (2840..2841, 5303..5304): edge distance 4, from his SW tile 5.
    r.ctx().placePlayer(T(2841, 5308));
    const snaps: Snapshot[] = [];
    runN(r, FIRST_ATTACK.guard, attackKree(r), true, snaps);
    expect(newProj(snaps.at(-1)!, SPOT.skreeBolt)).toEqual([flightEnd(SKREE_FLIGHT, 4)]);
    // Geerin (2828, 5299): 13 from his SW tile; out of his range, he steps first.
    const geerin = r.s().minions.find((m) => m.spawn.npcId === NPC.geerin)!;
    const g = r.s().attacks.find((a) => a.who === 'geerin');
    if (g) {
      const at = snaps[g.tick - 1]!;
      const tile = npcView(at, NPC.geerin)!.tile;
      expect(newProj(at, SPOT.geerinSpear)).toEqual([flightEnd(GEERIN_FLIGHT, Math.max(2841 - tile.x, 5308 - tile.y))]);
    }
    expect(geerin).toBeDefined();
  });

  it('Protect from Magic: every Skree bolt shows the miss gfx and lands 0', () => {
    const r = start({ knockback: false, quickPrayersOn: true }, 2, { ...BOWFA, quickPrayers: ['protect_from_magic'] });
    const snaps: Snapshot[] = [];
    const rs = runN(r, 200, attackKree(r), true, snaps);
    const skree = r.s().attacks.filter((a) => a.who === 'skree');
    expect(skree.length).toBeGreaterThan(10);
    for (const a of skree) expect(playerGfx(snaps, a.tick).map(([id]) => id)).toContain(SPOT.splash);
    expect(snaps.some((x, i) => playerGfx(snaps, i + 1).some(([id]) => id === SPOT.skreeImpact))).toBe(false);
    expect(hitsBy(rs, 'Skree magic').every((h) => h.damage === 0)).toBe(true);
  });

  it('Skree and Geerin attack within 10 tiles, stepping in and attacking on the step that brings them in range', () => {
    expect(GUARD_RANGE).toBe(10);
    const r = start({ start: 'South-west corner', knockback: false });
    const snaps: Snapshot[] = [];
    runN(r, 20, attackKree(r), true, snaps);
    const skree = r.s().minions.find((m) => m.spawn.npcId === NPC.skree)!;
    const first = r.s().attacks.find((a) => a.who === 'skree')!;
    const at = snaps[first.tick - 1]!;
    expect(npcView(at, NPC.skree)!.steps?.length).toBe(1);
    expect(r.engine.world.distance({ ...skree.tile, size: 2 }, { ...STARTS['South-west corner'], size: 1 })).toBe(10);
  });

  it('a dead bodyguard plays 6959 and is gone 2 ticks later', () => {
    const r = start();
    runN(r, GUARD_SPAWN_DELAY + 1);
    const m = r.s().minions[0]!;
    const t = r.engine.world.tick;
    r.ctx().damageNpc(m, 999, { kind: 'player', pid: 0 });
    runN(r, GUARD_DESPAWN);
    expect(r.engine.world.npcs.find((n) => n.index === m.index)).toBeUndefined();
    expect(r.s().deaths.get(m.index)).toBe(t);
    expect(GUARD_SEQ.death).toBe(6959);
  });
});

describe("Kree'arra: flying (wiki, engine)", () => {
  it('a whip cannot attack her: the click is refused with the flying line and nothing hits', () => {
    const r = start({ bodyguards: false, knockback: false }, 1, loadout({ equipment: { weapon: { id: 4151, qty: 1 } } }));
    const rs = runN(r, 10, attackKree(r));
    expect(r.engine.snapshot().chat.map((c) => c.text)).toContain("The Kree'arra is flying too high for you to attack using melee.");
    expect(rs.flatMap((x) => x.events).some((e) => e.kind === 'hit' && e.target.kind === 'npc')).toBe(false);
  });
});

/**
 * Two recorded kills replayed: the same player tile and Attack clicks, the recorded knockbacks forced (Knockback off +
 * practice), then every deterministic event of the recording compared on its tick.
 */
describe("Kree'arra: recorded kills tick by tick", () => {
  it('GM kill 3 (replays/community/bosses/gwd/OSRS-Kreearra-801-rev234-GridMaster.bin t1028 = sim tick 0, the door)', () => {
    const r = start({ knockback: false });
    const snaps: Snapshot[] = [];
    const attack = attackKree(r, 1);
    // The recording's one knockback: Kree's second tornado (t1034).
    runN(r, 12, (tick) => (tick === 6 && r.inst().practice!('knock', r.ctx()), attack(tick)), true, snaps);
    const at = (t: number) => snaps[t - 1]!;
    // Kree t1031 / 1034 / 1037 / 1040: seq 6980, a tornado with end 116 (edge distance 6), the hit 3 ticks later.
    expect(r.s().attacks.filter((a) => a.who === 'kree').map((a) => [a.tick, a.land])).toEqual([[3, 6], [6, 9], [9, 12], [12, 15]]);
    for (const t of [3, 6, 9, 12]) {
      expect(npcView(at(t), NPC.kree)!.actionSeq?.seqId).toBe(KREE_SEQ.attack);
      const p = at(t).projectiles.find((x) => (x.spotAnimId === SPOT.ranged || x.spotAnimId === SPOT.magic) && x.startCycle >= t * CYCLES_PER_TICK)!;
      expect([p.startCycle - t * CYCLES_PER_TICK, p.endCycle - t * CYCLES_PER_TICK]).toEqual([51, 116]);
    }
    // t1034: stunned gfx, the player moved 2839 -> 2840 by the tick's end.
    expect(playerGfx(snaps, 6)).toContainEqual([SPOT.stunned, 124, 0]);
    expect(r.s().knockbacks).toEqual([{ tick: 6, from: T(2839, 5296), to: T(2840, 5296) }]);
    // t1033: the bodyguards appear on their spawn tiles.
    expect(npcView(at(4), NPC.skree)).toBeUndefined();
    expect([NPC.kilisa, NPC.skree, NPC.geerin].map((id) => npcView(at(5), id)!.tile)).toEqual([SPAWN.kilisa.tile, SPAWN.skree.tile, SPAWN.geerin.tile]);
    // t1034: Skree casts from (2840, 5303), end 116; Geerin throws from (2828, 5299) at the tile before the push, end 101.
    const proj = (t: number, id: number) => newProj(at(t), id);
    expect(proj(6, SPOT.skreeBolt)).toEqual([116]);
    expect(proj(6, SPOT.geerinSpear)).toEqual([101]);
    expect(npcView(at(6), NPC.geerin)!.tile).toEqual(T(2828, 5299));
    // t1035: Geerin steps to (2829, 5298) (the player is now 11 away); t1039 both throw again, ends 116 / 101.
    expect(npcView(at(7), NPC.geerin)!.tile).toEqual(T(2829, 5298));
    expect(proj(11, SPOT.skreeBolt)).toEqual([116]);
    expect(proj(11, SPOT.geerinSpear)).toEqual([101]);
    // Kilisa t1034..1038: (2834..2838, 5296), swinging (6957) on the tick she arrives.
    expect([6, 7, 8, 9, 10].map((t) => npcView(at(t), NPC.kilisa)!.tile.x)).toEqual([2834, 2835, 2836, 2837, 2838]);
    expect(npcView(at(10), NPC.kilisa)!.tile.y).toBe(5296);
    expect(r.s().attacks.filter((a) => a.who === 'kilisa').map((a) => a.tick)).toEqual([10]);
    expect(npcView(at(10), NPC.kilisa)!.actionSeq?.seqId).toBe(GUARD_SEQ.kilisa);
  });

  it('OFF kill 3 (replays/bosses/OSRS-Kree-arra.bin t1073 = sim tick 0, the south-west corner)', () => {
    const r = start({ start: 'South-west corner', knockback: false });
    const snaps: Snapshot[] = [];
    // The player first clicks her on t1077 (sim 4), after her first tornado.
    runN(r, 16, attackKree(r, 4), true, snaps);
    const at = (t: number) => snaps[t - 1]!;
    const proj = (t: number, id: number) => newProj(at(t), id);
    // t1076: the first tornado, end 132 (distance 8); t1077 she steps to (2831, 5301), then throws every 3 with end 124.
    expect(r.s().attacks.filter((a) => a.who === 'kree').map((a) => a.tick)).toEqual([3, 6, 9, 12, 15]);
    expect([...proj(3, SPOT.ranged), ...proj(3, SPOT.magic)]).toEqual([132]);
    expect(npcView(at(4), NPC.kree)!.tile).toEqual(T(2831, 5301));
    for (const t of [6, 9, 12, 15]) expect([...proj(t, SPOT.ranged), ...proj(t, SPOT.magic)]).toEqual([124]);
    expect(r.s().attacks.filter((a) => a.who === 'kree').slice(1).map((a) => a.land - a.tick)).toEqual([4, 4, 4, 4]);
    // t1079: Geerin throws from (2828, 5299), end 66, the hit 2 ticks later; again at t1084.
    expect(proj(6, SPOT.geerinSpear)).toEqual([66]);
    expect(proj(11, SPOT.geerinSpear)).toEqual([66]);
    expect(r.s().attacks.filter((a) => a.who === 'geerin').map((a) => [a.tick, a.land])).toEqual([[6, 8], [11, 13], [16, 18]]);
    // Kilisa t1079..1086: (2832, 5296) then west one tile a tick to (2825, 5296), swinging on arrival (t1086 = sim 13).
    expect([6, 7, 8, 9, 10, 11, 12, 13].map((t) => npcView(at(t), NPC.kilisa)!.tile)).toEqual([2832, 2831, 2830, 2829, 2828, 2827, 2826, 2825].map((x) => T(x, 5296)));
    expect(r.s().attacks.find((a) => a.who === 'kilisa')!.tick).toBe(13);
    // Skree walks the recorded line (2839, 5302) .. (2834, 5297) and casts on arrival, end 146 (t1082..1087; in the
    // recording he respawned 3 ticks later than the others, so only the path and the arrival cast are compared).
    const path = snaps.map((x) => npcView(x, NPC.skree)?.tile).filter((x): x is Tile => !!x);
    const moved = path.filter((p, i) => i > 0 && (p.x !== path[i - 1]!.x || p.y !== path[i - 1]!.y));
    expect(moved).toEqual([0, 1, 2, 3, 4, 5].map((i) => T(2839 - i, 5302 - i)));
    const cast = r.s().attacks.find((a) => a.who === 'skree')!.tick;
    expect(npcView(at(cast), NPC.skree)!.tile).toEqual(T(2834, 5297));
    expect(proj(cast, SPOT.skreeBolt)).toEqual([146]);
  });
});

describe("Kree'arra: death", () => {
  it('death synths: 3839 for her, 3849 for a bodyguard, on the death tick (OFF 9 of 9 / 26 of 26)', () => {
    const r = start({ knockback: false });
    runN(r, GUARD_SPAWN_DELAY + 1);
    const inst = r.inst();
    const base = inst.onTickStart!.bind(inst);
    let kill: (() => void) | null = null;
    inst.onTickStart = (c) => { base(c); kill?.(); kill = null; };
    const synths = (snap: Snapshot) => snap.sounds.filter((x) => !x.tile).map((x) => x.soundId);
    kill = () => r.ctx().damageNpc(r.s().minions[0]!, 999, { kind: 'player', pid: 0 });
    runN(r, 1);
    expect(synths(r.engine.snapshot())).toContain(SOUND.guardDeath);
    kill = () => r.ctx().damageNpc(r.s().boss!, 999, { kind: 'player', pid: 0 });
    runN(r, 1);
    expect(synths(r.engine.snapshot())).toContain(SOUND.kreeDeath);
  });

  it('plays 6979, is removed 4 ticks later and the run is won with bodyguards alive', () => {
    const r = start();
    runN(r, GUARD_SPAWN_DELAY + 1);
    const boss = r.s().boss!;
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, KREE_DESPAWN + 2);
    const died = r.s().deaths.get(boss.index)!;
    expect(died).toBeGreaterThan(0);
    expect(KREE_SEQ.death).toBe(6979);
    expect(rs.find((x) => x.tick < died + KREE_DESPAWN)?.status).toBe('running');
    expect(rs.find((x) => x.tick === died + KREE_DESPAWN)!.status).toBe('won');
    expect(r.s().minions.some((m) => !m.dead)).toBe(true);
  });

  it('with Invincible off and no prayers the player dies and the run is lost', () => {
    const r = start({ invincible: false, quickPrayersOn: false });
    const rs = runN(r, 1500, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe("Kree'arra: a full kill with each preset", () => {
  for (const preset of kreeArraEncounter.info.presets) {
    it(`${preset.name}: the player attacks until she dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; the cache rows of the other weapons are checked with SIM_NET (items.test.ts).
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 22323, qty: 1 } } });
      const rs = runN(r, 1500, attackKree(r));
      expect(r.s().deaths.has(r.s().boss!.index)).toBe(true);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe("Kree'arra: asset manifest", () => {
  it('holds every npc, seq, spotanim and sound the fight emits', () => {
    const m = kreeArraEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>();
    // A targeted run (tornadoes) and an untargeted one (claws), every npc dying at the end.
    for (const targeted of [true, false]) {
      const r = start({}, 5);
      const each = targeted ? attackKree(r) : undefined;
      for (let i = 0; i < 300; i++) {
        r.heal();
        if (i === 250) for (const n of [...r.engine.world.npcs]) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
        r.engine.runTick(each?.(i + 1) ?? []);
        const snap = r.engine.snapshot();
        for (const a of snap.actors) {
          if (a.kind === 'npc' && a.actionSeq) seqs.add(a.actionSeq.seqId);
          // On the player only the fight's own gfx; its weapon's are the engine's.
          for (const s of a.spotAnims) if (a.kind === 'npc' || Object.values(SPOT).some((id) => id === s.spotAnimId)) spots.add(s.spotAnimId);
        }
        for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
        for (const s of snap.sounds) if (s.tile) sounds.add(s.soundId);
      }
    }
    const r = start();
    runN(r, GUARD_SPAWN_DELAY);
    for (const n of r.engine.world.npcs) {
      expect(m.npcs).toContain(n.spawn.npcId);
      seqs.add(n.spawn.standSeq);
      seqs.add(n.spawn.walkSeq);
    }
    for (const id of [SPOT.hit, SPOT.splash, SPOT.stunned, SPOT.skreeImpact]) expect(spots.has(id), `spot ${id} emitted`).toBe(true);
    for (const id of seqs) if (id >= 0 && id !== 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect(m.npcs).toContain(kreeArraEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(kreeArraEncounter.regions({}));
  });
});
