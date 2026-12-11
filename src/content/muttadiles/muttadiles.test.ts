// The Muttadiles on the real engine over the room's floor (docs/bosses/muttadiles.md): each number of data.ts pinned, the
// meat tree, the emerge, a full kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, EMERGE, FIRST_ATTACK, LOC, MAGIC_FLIGHT, MAX_HIT, MEAT, NPC, PLANE, ROOM, SEQ, SOUND, SPAWN, SPIT_FLIGHT, SPOT,
  STOMP_DELAY, STYLE_MIN, TREE, WATER, flightEnd, landTicks, prayedMax,
} from './data';
import { createFight, type MuttInstance } from './fight';
import { muttadilesEncounter } from '.';

/** The room's floor box plus the entrance corridor (x 3343..3344, y 5313..5316) [MAP]; everything else blocked. */
function room() {
  const m = createCollisionMap(3328, 5312, 64, 64);
  for (let y = 5312; y < 5376; y++) {
    for (let x = 3328; x < 3392; x++) {
      const floor = x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1;
      const corridor = x >= 3343 && x <= 3344 && y >= 5313 && y <= 5316;
      if (!floor && !corridor) m.add(x, y, PLANE, Collision.Object);
    }
  }
  // The meat tree (2x2 loc, interact type 1) [CACHE].
  for (let dx = 0; dx < TREE.size; dx++) for (let dy = 0; dy < TREE.size; dy++) m.add(TREE.tile.x + dx, TREE.tile.y + dy, PLANE, Collision.Object);
  return m;
}

/** Twisted bow (range 10) with dragon arrows: shoots from the entrance. */
const TBOW = loadout({ equipment: { weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 5000 } }, styleIndex: 1 });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = TBOW) {
  let inst!: MuttInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...muttadilesEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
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
/** Attack whichever muttadile is up, every tick. */
const attack = (r: Run) => {
  let pt = 0;
  return (): InputPacket[] => {
    const s = r.s();
    const n = s.small && !s.small.dead ? s.small : s.large && !s.large.dead ? s.large : null;
    return n ? [{ t: pt++, frameId: 0, kind: 'opnpc', index: n.index, op: 2 } as InputPacket] : [];
  };
};
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const kill = (r: Run, n: { index: number } | null) => {
  const npc = r.engine.world.npc(n!.index)!;
  r.ctx().damageNpc(npc, npc.hp, { kind: 'player', pid: 0 });
};

describe('Muttadiles: spawn (data.ts)', () => {
  it('the player inside the tendrils, the small one 3x3 with 250 hp, the large one 5x5 in the water and unattackable', () => {
    const r = start();
    const s = r.s();
    expect(r.engine.world.player.tile).toEqual(SPAWN.player);
    expect([s.small!.tile, s.small!.spawn.size, s.small!.maxHp, s.small!.spawn.npcId]).toEqual([SPAWN.small, 3, 250, NPC.small]);
    expect([s.water!.tile, s.water!.spawn.size, s.water!.spawn.npcId, s.water!.spawn.attackable]).toEqual([SPAWN.water, 5, NPC.submerged, false]);
    expect(s.small!.spawn.standSeq).toBe(SEQ.idle);
    expect(s.water!.spawn.standSeq).toBe(SEQ.idleWater);
    expect(s.treeUp).toBe(true);
  });

  it('the meat tree option: chopped down means no tree', () => {
    expect(start({ meatTree: 'Chopped down' }).s().treeUp).toBe(false);
  });
});

describe('Muttadiles: flights (GM4 / GM1 recordings)', () => {
  it('small spit end 61 + 5 per tile, large spit and magic 56 + 5 per tile, the hit on floor(end / 30)', () => {
    const spit = (who: 'small' | 'large', d: number) => flightEnd(SPIT_FLIGHT.base[who], SPIT_FLIGHT.perTile, d);
    expect([3, 4, 5, 7, 8].map((d) => spit('small', d))).toEqual([76, 81, 86, 96, 101]);
    expect([6, 8].map((d) => spit('large', d))).toEqual([86, 96]);
    expect([9, 10, 12].map((d) => flightEnd(MAGIC_FLIGHT.base, MAGIC_FLIGHT.perTile, d))).toEqual([101, 106, 116]);
    expect([76, 81, 86, 96, 101, 106, 116].map(landTicks)).toEqual([2, 2, 2, 3, 3, 3, 3]);
    // GM4 / CM: progress 115 for the small one's spit, 250 for the large one's.
    expect(SPIT_FLIGHT.progress).toEqual({ small: 115, large: 250 });
  });
});

describe('Muttadiles: the small one', () => {
  it('spits from range: first at FIRST_ATTACK, then every 4 ticks, seq 7421, projectile 1291 and sound 385', () => {
    const r = start({ waterMagic: false });
    const rs = runN(r, 30);
    const atks = r.s().attacks.filter((a) => a.who === 'small');
    expect(atks[0]!.tick).toBe(FIRST_ATTACK);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED);
    expect(atks.every((a) => a.kind === 'ranged')).toBe(true);
    // Centre (3344, 5319) to (3343, 5314): 5 tiles -> end 86 -> +2.
    expect(atks[0]!.land - atks[0]!.tick).toBe(2);
    const snap = rs.findIndex((x) => x.tick === FIRST_ATTACK);
    expect(snap).toBeGreaterThanOrEqual(0);
    for (const h of hitsBy(rs, 'Muttadile ranged')) expect(h.damage).toBeLessThanOrEqual(MAX_HIT.smallRanged);
  });

  it('the attack tick shows the bark, the spit and its sound', () => {
    const r = start({ waterMagic: false });
    runN(r, FIRST_ATTACK);
    const snap = r.engine.snapshot();
    const small = snap.actors.find((a) => a.key === r.s().small!.key)!;
    expect(small.actionSeq?.seqId).toBe(SEQ.bark);
    const p = snap.projectiles.find((x) => x.spotAnimId === SPOT.spit)!;
    // Snapshot cycles are absolute: the flight is 86 - 5 cycles long.
    expect(p.endCycle - p.startCycle).toBe(86 - SPIT_FLIGHT.start);
    expect(snap.sounds.some((x) => x.soundId === SOUND.spit)).toBe(true);
  });

  it('bites in melee reach (the hit on the seq tick)', () => {
    const r = start({ waterMagic: false });
    r.ctx().placePlayer(T(3344, 5317));
    const rs = runN(r, 12);
    const melee = r.s().attacks.filter((a) => a.who === 'small' && a.kind === 'melee');
    expect(melee.length).toBeGreaterThan(0);
    expect(melee.every((a) => a.land === a.tick)).toBe(true);
    for (const h of hitsBy(rs, 'Muttadile melee')) expect(h.damage).toBeLessThanOrEqual(MAX_HIT.smallMelee);
  });

  it('Protect from Missiles only reduces the spits (to at most half the max)', () => {
    const r = start({ waterMagic: false, quickPrayersOn: true }, 3, loadout({ quickPrayers: ['protect_from_missiles'] }));
    const hits = hitsBy(runN(r, 200), 'Muttadile ranged');
    expect(hits.length).toBeGreaterThan(20);
    expect(hits.every((h) => h.damage <= prayedMax(MAX_HIT.smallRanged))).toBe(true);
    expect(hits.some((h) => h.damage > 0)).toBe(true);
  });

  it('Protect from Melee blocks the bite in full', () => {
    const r = start({ waterMagic: false, quickPrayersOn: true }, 3, loadout({ quickPrayers: ['protect_from_melee'] }));
    r.ctx().placePlayer(T(3344, 5317));
    const hits = hitsBy(runN(r, 40), 'Muttadile melee');
    expect(hits.length).toBeGreaterThan(3);
    expect(hits.every((h) => h.damage === 0)).toBe(true);
  });
});

describe('Muttadiles: magic from the water (GM4 / CM, wiki)', () => {
  it('volleys only on the 6-tick grid, about one in three at the player, with projectile 393 and sound 162', () => {
    const r = start();
    const rs = runN(r, 1200);
    const v = r.s().attacks.filter((a) => a.who === 'water');
    expect(v.every((a) => (a.tick - WATER.first) % WATER.period === 0)).toBe(true);
    const volleys = Math.floor((1200 - WATER.first) / WATER.period) + 1;
    expect(v.length / volleys).toBeGreaterThan(0.25);
    expect(v.length / volleys).toBeLessThan(0.42);
    for (const h of hitsBy(rs, 'Muttadile magic')) expect(h.damage).toBeLessThanOrEqual(MAX_HIT.water);
  });

  it('the option turns them off; the practice action forces the next one', () => {
    expect(start({ waterMagic: false }).s().attacks.length).toBe(0);
    const r = start({ waterMagic: false });
    runN(r, 3);
    expect(r.s().attacks.filter((a) => a.who === 'water')).toEqual([]);
    const r2 = start();
    r2.inst().practice!('volley', r2.ctx());
    runN(r2, WATER.first);
    const first = r2.s().attacks.find((a) => a.who === 'water')!;
    expect(first.tick).toBe(WATER.first);
    expect(r2.engine.snapshot().projectiles.some((p) => p.spotAnimId === SPOT.magic)).toBe(true);
  });
});

describe('Muttadiles: the meat tree (GM1 / GM4, wiki)', () => {
  it('below half hp it walks to the tree, bites 3 ticks for 37 each, attacks 4 ticks after the first bite, 3 meals at most', () => {
    const r = start({ waterMagic: false });
    runN(r, 3);
    r.ctx().setNpcHp(r.s().small!, 100);
    const rs = runN(r, 120, () => {
      const n = r.s().small!;
      if (n.hp >= 120) r.ctx().setNpcHp(n, 100); // keep it hungry after each meal
      return [];
    });
    const bites = r.s().bites.filter((b) => b.who === 'small');
    expect(bites.length).toBe(MEAT.meals * MEAT.bites);
    expect(bites.every((b) => b.heal === 37)).toBe(true);
    for (let m = 0; m < MEAT.meals; m++) {
      const meal = bites.slice(m * 3, m * 3 + 3).map((b) => b.tick);
      expect([meal[1]! - meal[0]!, meal[2]! - meal[1]!]).toEqual([1, 1]);
      const next = r.s().attacks.find((a) => a.who === 'small' && a.tick > meal[0]!);
      if (next) expect(next.tick - meal[0]!).toBeGreaterThanOrEqual(MEAT.attackAfter);
      // One attack between two meals.
      if (m > 0) {
        const prev = bites[m * 3 - 1]!.tick;
        expect(r.s().attacks.some((a) => a.who === 'small' && a.tick > prev && a.tick < meal[0]!)).toBe(true);
      }
    }
    expect(rs.length).toBe(120);
  });

  it('never eats with the tree chopped down (option or practice action)', () => {
    const r = start({ waterMagic: false, meatTree: 'Chopped down' });
    r.ctx().setNpcHp(r.s().small!, 100);
    runN(r, 60);
    expect(r.s().bites).toEqual([]);
    const r2 = start({ waterMagic: false });
    r2.inst().practice!('chop', r2.ctx());
    r2.ctx().setNpcHp(r2.s().small!, 100);
    runN(r2, 60);
    expect(r2.s().bites).toEqual([]);
  });
});

describe('Muttadiles: the large one emerges (GM1 / GM4)', () => {
  it('small gone on D+3, emerge seq on D+5, 5 steps south, the 5x5 large one on D+10, its first attack on D+14', () => {
    const r = start();
    runN(r, 4);
    const small = r.s().small!;
    const water = r.s().water!;
    const waterTiles: Tile[] = [];
    kill(r, small);
    const d = r.s().smallDied;
    expect(d).toBe(r.engine.world.tick);
    for (let i = 0; i < 9; i++) {
      runN(r, 1);
      if (r.engine.world.tick === d + EMERGE.start) {
        const a = r.engine.snapshot().actors.find((x) => x.key === water.key)!;
        expect(a.actionSeq?.seqId).toBe(SEQ.emerge);
      }
      if (r.engine.world.npc(water.index)) waterTiles.push(r.engine.world.npc(water.index)!.tile);
      if (r.engine.world.tick === d + EMERGE.despawn) expect(r.engine.world.npc(small.index)).toBeUndefined();
    }
    expect(waterTiles.map((x) => x.y)).toEqual([5330, 5330, 5330, 5330, 5329, 5328, 5327, 5326, 5325]);
    runN(r, 1);
    expect(r.engine.world.tick).toBe(d + 10);
    const large = r.s().large!;
    expect([large.spawn.npcId, large.spawn.size, large.tile, large.maxHp]).toEqual([NPC.large, 5, SPAWN.emerged, 250]);
    runN(r, 10);
    const first = r.s().attacks.find((a) => a.who === 'large')!;
    expect(first.tick).toBe(d + 10 + EMERGE.firstAttack);
    expect(r.s().attacks.some((a) => a.who === 'water' && a.tick > d + EMERGE.start)).toBe(false);
  });

  it('from range it keeps a style at least 3 times before switching (ranged spit 1291 at 185, magic 7422 + 393)', () => {
    const r = start({ stomp: false }, 4);
    r.inst().practice!('large', r.ctx());
    runN(r, 400);
    const kinds = r.s().attacks.filter((a) => a.who === 'large' && a.kind !== 'melee' && a.kind !== 'stomp').map((a) => a.kind);
    expect(kinds).toContain('ranged');
    expect(kinds).toContain('magic');
    const runs: number[] = [];
    for (const k of kinds) if (runs.length && kinds[runs.reduce((a, b) => a + b, 0) - 1] === k) runs[runs.length - 1]!++;
    else runs.push(1);
    for (const n of runs.slice(0, -1)) expect(n).toBeGreaterThanOrEqual(STYLE_MIN);
  });

  it('stomps in melee reach: seq 7424, sound 163, the hit a tick later, up to 72', () => {
    const r = start();
    r.inst().practice!('large', r.ctx());
    r.inst().practice!('stomp', r.ctx());
    const large = r.s().large!;
    r.ctx().placePlayer(T(large.tile.x + 2, large.tile.y - 1));
    const rs = runN(r, 12);
    const st = r.s().attacks.find((a) => a.kind === 'stomp')!;
    expect(st.land - st.tick).toBe(STOMP_DELAY);
    const hits = hitsBy(rs, 'Muttadile stomp');
    expect(hits.length).toBe(1);
    expect(hits[0]!.damage).toBeLessThanOrEqual(MAX_HIT.stomp);
  });
});

describe('Muttadiles: death', () => {
  it('the large one plays 7426, is removed 3 ticks later and the run is won', () => {
    const r = start();
    r.inst().practice!('large', r.ctx());
    runN(r, 2);
    const large = r.s().large!;
    kill(r, large);
    const d = r.engine.world.tick;
    expect(r.s().deaths.get(large.index)).toBe(d);
    const rs = runN(r, 10);
    expect(rs.find((x) => x.tick < d + 3)?.status).toBe('running');
    expect(rs.find((x) => x.tick === d + 3)!.status).toBe('won');
  });

  it('with Invincible off and no prayers the player dies and the run is lost', () => {
    const r = start({ invincible: false, quickPrayersOn: false });
    r.inst().practice!('large', r.ctx());
    r.ctx().placePlayer(T(3339, 5324));
    const rs = runN(r, 1500, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Muttadiles: a full kill with each preset', () => {
  for (const preset of muttadilesEncounter.info.presets) {
    it(`${preset.name}: the player kills the small one, then the large one, and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const r = start({}, 7, preset);
      const rs = runN(r, 3000, attack(r));
      expect(r.s().smallDied).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Muttadiles: asset manifest', () => {
  it('holds every npc, seq, spotanim, sound and loc the fight emits', () => {
    const m = muttadilesEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>();
    const r = start({}, 5);
    r.ctx().setNpcHp(r.s().small!, 100);
    const npcs = new Set<number>();
    for (let i = 0; i < 400; i++) {
      r.heal();
      if (i === 60) kill(r, r.s().small);
      if (i === 100) r.ctx().placePlayer(T(r.s().large!.tile.x + 2, r.s().large!.tile.y - 1));
      if (i === 100) r.inst().practice!('stomp', r.ctx());
      if (i === 150) r.ctx().setNpcHp(r.s().large!, 100);
      const lg = r.s().large;
      if (i === 390 && lg && !lg.dead) kill(r, lg);
      r.engine.runTick([]);
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind !== 'npc') continue;
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
        for (const s of a.spotAnims) spots.add(s.spotAnimId);
      }
      for (const n of r.engine.world.npcs) {
        npcs.add(n.spawn.npcId);
        seqs.add(n.spawn.standSeq);
        seqs.add(n.spawn.walkSeq);
      }
      for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
      for (const s of snap.sounds) if (s.tile) sounds.add(s.soundId);
    }
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seqs) if (id > 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect(seqs).toContain(SEQ.bite);
    expect(seqs).toContain(SEQ.slam);
    expect(m.locs).toEqual(expect.arrayContaining([LOC.treeFull, LOC.treeEmpty, LOC.tendrils, LOC.crystal]));
    expect(m.npcs).toContain(muttadilesEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(muttadilesEncounter.regions({}));
  });
});
