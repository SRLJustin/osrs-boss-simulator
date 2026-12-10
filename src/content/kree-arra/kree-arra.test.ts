// Kree'arra on the real engine over the room's floor (docs/bosses/kree-arra.md): each number of data.ts pinned, a full
// kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, FIRST_ATTACK, GUARD_DESPAWN, GUARD_SEQ, KREE_DESPAWN, KREE_FLIGHT, KREE_SEQ, MAX_HIT, NPC, PLANE, ROOM, SOUND, SPAWN, SPOT, STARTS,
  GEERIN_FLIGHT, SKREE_FLIGHT, flightEnd, kreeFlightEnd, landTicks,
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

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
/** Attack Kree'arra every tick (she stays put and throws tornadoes while targeted). */
const attackKree = (r: Run) => {
  let pt = 0;
  return () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: r.s().boss!.index, op: 2 } as InputPacket];
};
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

describe("Kree'arra: spawn (data.ts)", () => {
  it('the player inside the door, Kree 5x5 with 255 hp and the three 2x2 bodyguards on their recorded tiles', () => {
    const r = start();
    const boss = r.s().boss!;
    expect(r.engine.world.player.tile).toEqual(STARTS.Door);
    expect(boss.tile).toEqual(SPAWN.kree.tile);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.combat.attackSpeed]).toEqual([5, 255, NPC.kree, 3]);
    expect(r.s().minions.map((m) => [m.spawn.npcId, m.maxHp, m.spawn.size])).toEqual([[NPC.kilisa, 133, 2], [NPC.skree, 121, 2], [NPC.geerin, 132, 2]]);
    expect(r.s().minions.map((m) => m.tile)).toEqual([SPAWN.kilisa.tile, SPAWN.skree.tile, SPAWN.geerin.tile]);
  });

  it('South-west corner moves the player; bodyguards can be turned off', () => {
    expect(start({ start: 'South-west corner' }).engine.world.player.tile).toEqual(T(2824, 5296));
    expect(start({ bodyguards: false }).engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.kree]);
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

  it('flight end 68 + 8 per tile and the hit on floor(end / 30): 84 -> 2, 92 -> 3, 116 -> 3, 124 -> 4, 132 -> 4', () => {
    expect([2, 3, 6, 7, 8].map(kreeFlightEnd)).toEqual([84, 92, 116, 124, 132]);
    expect([84, 92, 116, 124, 132].map(landTicks)).toEqual([2, 3, 3, 4, 4]);
    expect([KREE_FLIGHT.start, KREE_FLIGHT.startHeight, KREE_FLIGHT.endHeight]).toEqual([51, 172, 124]);
    expect([4, 7, 10].map((d) => flightEnd(SKREE_FLIGHT, d))).toEqual([86, 116, 146]);
    expect([1, 2, 4, 11].map((d) => flightEnd(GEERIN_FLIGHT, d))).toEqual([51, 56, 66, 101]);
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

  it('the attack tick shows seq 6980, a tornado projectile and the attack and landing sounds', () => {
    const r = start({ bodyguards: false, knockback: false });
    runN(r, FIRST_ATTACK.kree, attackKree(r));
    expect(r.s().attacks[0]!.tick).toBe(r.engine.world.tick);
    const snap = r.engine.snapshot();
    const kree = snap.actors.find((a) => a.npcId === NPC.kree)!;
    expect(kree.actionSeq?.seqId).toBe(KREE_SEQ.attack);
    const p = snap.projectiles.find((x) => x.spotAnimId === SPOT.ranged || x.spotAnimId === SPOT.magic)!;
    expect(p.spotAnimId).toBe(r.s().attacks[0]!.kind === 'magic' ? SPOT.magic : SPOT.ranged);
    expect([p.startHeight, p.endHeight, p.slope, p.progress]).toEqual([172, 124, 15, 64]);
    expect(snap.sounds.map((x) => x.soundId)).toEqual(expect.arrayContaining([SOUND.attack, SOUND.land]));
  });

  it('Protect from Missiles blocks the ranged tornado, not the magic one', () => {
    const r = start({ bodyguards: false, knockback: false, quickPrayersOn: true }, 3, { ...BOWFA, quickPrayers: ['protect_from_missiles'] });
    const rs = runN(r, 400, attackKree(r));
    expect(hitsBy(rs, "Kree'arra ranged").every((h) => h.damage === 0)).toBe(true);
    expect(hitsBy(rs, "Kree'arra magic").some((h) => h.damage > 0)).toBe(true);
  });

  it('never attacks with the player under her', () => {
    const r = start({ bodyguards: false });
    r.ctx().placePlayer(T(SPAWN.kree.tile.x + 2, SPAWN.kree.tile.y + 2));
    runN(r, 30);
    expect(r.s().attacks).toEqual([]);
  });
});

describe("Kree'arra: melee when not targeted (wiki)", () => {
  it('flies to the player and claws on her 3-tick clock, up to 25', () => {
    const r = start({ bodyguards: false });
    const rs = runN(r, 200);
    const atks = r.s().attacks.filter((a) => a.who === 'kree');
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

  it('about three landings in eight knock the player back, on the landing tick', () => {
    const r = start({ bodyguards: false });
    runN(r, 900, attackKree(r), true);
    const landed = r.s().attacks.filter((a) => a.who === 'kree' && a.land <= r.engine.world.tick).map((a) => a.land);
    const kb = r.s().knockbacks;
    expect(kb.length).toBeGreaterThan(0);
    for (const k of kb) expect(landed).toContain(k.tick);
    // From the door the pushes run east to the south-east corner, then stop there.
    expect(r.engine.world.player.tile).toEqual(T(2842, 5296));
    for (const k of kb) expect(Math.max(Math.abs(k.to.x - k.from.x), Math.abs(k.to.y - k.from.y))).toBe(1);
  });

  it('the rate off a corner is near 108 / 289', () => {
    let n = 0, k = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const r = start({ bodyguards: false }, seed);
      const atk = attackKree(r);
      // Hold the player on the door tile: every landing is a fresh roll off a corner.
      runN(r, 60, () => (r.ctx().placePlayer(STARTS.Door), atk()));
      n += r.s().attacks.filter((a) => a.who === 'kree' && a.land <= r.engine.world.tick).length;
      k += r.s().knockbacks.length;
    }
    expect(k / n).toBeGreaterThan(0.28);
    expect(k / n).toBeLessThan(0.47);
  });

  it('the practice action forces the next one; the option turns them off', () => {
    const r = start({ bodyguards: false, knockback: false });
    runN(r, 60, attackKree(r));
    expect(r.s().knockbacks).toEqual([]);
    r.inst().practice!('knock', r.ctx());
    runN(r, 6, attackKree(r));
    expect(r.s().knockbacks.length).toBe(1);
  });
});

describe("Kree'arra: bodyguards (OFF recording, wiki pages)", () => {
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

  it('a dead bodyguard plays 6959 and is gone 2 ticks later', () => {
    const r = start();
    const m = r.s().minions[0]!;
    runN(r, 3);
    const t = r.engine.world.tick;
    r.ctx().damageNpc(m, 999, { kind: 'player', pid: 0 });
    runN(r, GUARD_DESPAWN);
    expect(r.engine.world.npcs.find((n) => n.index === m.index)).toBeUndefined();
    expect(r.s().deaths.get(m.index)).toBe(t);
    expect(GUARD_SEQ.death).toBe(6959);
  });
});

describe("Kree'arra: death", () => {
  it('plays 6979, is removed 4 ticks later and the run is won with bodyguards alive', () => {
    const r = start();
    const boss = r.s().boss!;
    runN(r, 3);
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
        r.engine.runTick(each?.() ?? []);
        const snap = r.engine.snapshot();
        for (const a of snap.actors) {
          if (a.kind !== 'npc') continue;
          if (a.actionSeq) seqs.add(a.actionSeq.seqId);
          for (const s of a.spotAnims) spots.add(s.spotAnimId);
        }
        for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
        for (const s of snap.sounds) if (s.tile) sounds.add(s.soundId);
      }
    }
    const r = start();
    for (const n of r.engine.world.npcs) {
      expect(m.npcs).toContain(n.spawn.npcId);
      seqs.add(n.spawn.standSeq);
      seqs.add(n.spawn.walkSeq);
    }
    for (const id of seqs) if (id >= 0 && id !== 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect(m.npcs).toContain(kreeArraEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(kreeArraEncounter.regions({}));
  });
});
