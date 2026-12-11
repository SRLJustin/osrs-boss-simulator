// Lizardman shamans on the real engine over the room's floor (docs/bosses/lizardman-shamans.md): each number of
// data.ts pinned, a full kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, InputPacket, Loadout, Tile, TickReport } from '../../shared';
import { collisionFromMask, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ACID, ACID_DAMAGE, ATTACK_SPEED, BLOCKER, BLOCKER_TILES, COMBAT, DESPAWN, EXPLOSION_DAMAGE, JUMP, JUMP_DAMAGE, MAX_HIT,
  NPC, PLANE, POISON, SEQ, SHAMAN_TILES, SOUND, SPAWN_SEQ, SPIT, SPOT, START, SUMMON, acidEnd, landTicks, spitEnd,
} from './data';
import { createFight, jumpTile, type AttackKind, type ShamanInstance } from './fight';
import { lizardmanShamansEncounter } from '.';

/** The room's floor, template region 13138 plane 0 x 3296..3327, y 5248..5283 (cache collision dump; '.' walkable). */
const ROWS = [
  '##############....##############', // 5283
  '###############..#.#############',
  '###############..###############',
  '###############..###############',
  '###############..###############',
  '################################',
  '#####...########################',
  '##.##.##########################',
  '##...##########..###############',
  '##.###########.....#############',
  '##############......############',
  '#########...............########',
  '#######..................#######',
  '######....................######', // 5270
  '######....................######',
  '######....................######',
  '######......................####',
  '######.....................#####',
  '#######....................#####',
  '#######.....................####',
  '#######....................#####',
  '#######..................#######',
  '#######..................#######',
  '#######..................#######', // 5260
  '#######..................#######',
  '#######..................#######',
  '#######...................####.#',
  '#######.....####..........######',
  '#######....#######........######',
  '##################..##....######',
  '##############......##....######',
  '##############....##############',
  '##############..################',
  '##############..################', // 5250
  '###############.################',
  '###############..###############', // 5248
];
const room = () => collisionFromMask(ROWS, 3296, 5248);

/** Twisted bow (range 10) from the unit item table. */
const TBOW = loadout({ equipment: { weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 1000 } } });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = TBOW) {
  let inst!: ShamanInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...lizardmanShamansEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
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
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
/** Hold the player on a tile in range of the first shaman (it never needs to walk). */
const MID = T(3306, 5262);
/** Against the west wall: no jump (its 3x3 is blocked) and three tiles south of the first shaman, so no melee. */
const WALL = T(3303, 5262);
const hold = (r: Run, tile: Tile = MID) => () => (r.ctx().placePlayer(tile), [] as InputPacket[]);
const kindsOf = (r: Run, k: AttackKind) => r.s().attacks.filter((a) => a.kind === k);
/** Kill every shaman but the first, so one attacker is left. */
const solo = (r: Run) => {
  for (const n of r.s().shamans.slice(1)) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
};

describe('Lizardman shamans: spawn (data.ts)', () => {
  it('solo: two 3x3 shamans with 190 hp on their tiles, the player at the entrance', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(START);
    expect(r.s().shamans.map((n) => [n.spawn.npcId, n.spawn.size, n.maxHp, n.tile])).toEqual([
      [NPC.shamanA, 3, 190, SHAMAN_TILES[0]], [NPC.shamanB, 3, 190, SHAMAN_TILES[1]],
    ]);
  });

  it('party size sets the count (wiki table); Challenge Mode 285 hp', () => {
    expect(start({ party: '15+ (5 shamans)' }).s().shamans.length).toBe(5);
    expect(start({ party: '10-14 (4 shamans)' }).s().shamans.length).toBe(4);
    expect(start({ mode: 'Challenge Mode' }).s().shamans[0]!.maxHp).toBe(285);
    expect([COMBAT.Normal.defence, COMBAT['Challenge Mode'].defence]).toEqual([210, 315]);
  });
});

describe('Lizardman shamans: attack clock and spits (CM recordings)', () => {
  it('attacks start every 4 ticks per shaman; after a jump no sooner than 2 ticks after the landing', () => {
    for (const tile of [WALL, MID]) {
      const r = start({ poison: false });
      runN(r, 300, hold(r, tile));
      const a = r.s().attacks.filter((x) => x.npc === r.s().shamans[0]!.index);
      expect(a.length).toBeGreaterThan(20);
      for (let i = 1; i < a.length; i++) {
        const gap = a[i]!.tick - a[i - 1]!.tick;
        if (a[i - 1]!.kind === 'jump') expect(gap).toBeGreaterThanOrEqual(JUMP.land + JUMP.nextAttack);
        else expect(gap).toBe(ATTACK_SPEED);
      }
      if (tile === WALL) expect(kindsOf(r, 'jump')).toEqual([]);
    }
  });

  it('spit end 66 + 5 per tile of edge distance (86 at 4, 106 at 8), acid 60 + 30 per two tiles (90 at 3, 150 at 7, 180 at 8), landing floor(end / 30)', () => {
    expect([1, 4, 5, 8].map(spitEnd)).toEqual([71, 86, 91, 106]);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(acidEnd)).toEqual([60, 90, 90, 120, 120, 150, 150, 180]);
    expect([86, 91, 106, 90, 150, 180].map(landTicks)).toEqual([2, 3, 3, 3, 5, 6]);
    expect([SPIT.start, SPIT.startHeight, SPIT.endHeight, ACID.endHeight]).toEqual([61, 420, 146, 5]);
  });

  it('the projectiles end by the edge distance from the shaman', () => {
    for (const kind of ['spit', 'acid'] as const) {
      const r = start({ poison: false });
      solo(r);
      const n = r.s().shamans[0]!;
      const d = r.engine.world.distance({ ...n.tile, size: 3 }, { ...MID, size: 1 });
      expect(d).toBe(3);
      r.inst().practice!(kind, r.ctx());
      runN(r, 1, hold(r));
      expect(r.s().attacks.at(-1)!.kind).toBe(kind);
      const p = r.engine.snapshot().projectiles.find((x) => x.spotAnimId === (kind === 'spit' ? SPOT.spit : SPOT.acid))!;
      expect(p.endCycle - p.startCycle + SPIT.start).toBe(kind === 'spit' ? spitEnd(d) : acidEnd(d));
    }
  });

  it('a spit lands once on its landing tick, the prayer read on the attack tick', () => {
    const r = start({ poison: false });
    const rs = runN(r, 200, hold(r, WALL));
    const spits = kindsOf(r, 'spit').filter((a) => a.land <= r.engine.world.tick);
    expect(spits.length).toBeGreaterThan(3);
    const hits = hitsBy(rs, 'Lizardman shaman ranged');
    expect(hits.length).toBe(spits.length);
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.Normal.ranged);
    for (const a of spits) expect(rs[a.land - 1]!.events.some((e) => e.kind === 'hit' && e.label === 'Lizardman shaman ranged')).toBe(true);
  });

  it('Protect from Missiles on from the start blocks every spit', () => {
    const lo = { ...TBOW, quickPrayers: ['protect_from_missiles'] as const };
    const r = start({ quickPrayersOn: true, poison: false }, 2, { ...lo, quickPrayers: [...lo.quickPrayers] });
    const rs = runN(r, 200, hold(r, WALL));
    const hits = hitsBy(rs, 'Lizardman shaman ranged');
    expect(hits.length).toBeGreaterThan(3);
    expect(hits.every((h) => h.damage === 0)).toBe(true);
  });

  it('the attack tick shows seq 7193, the spit or acid projectile and sound 385', () => {
    const r = start({ poison: false });
    solo(r);
    r.inst().practice!('acid', r.ctx());
    runN(r, 1, hold(r));
    const a = r.s().attacks[0]!;
    expect(a.kind).toBe('acid');
    expect(a.tick).toBe(r.engine.world.tick);
    const snap = r.engine.snapshot();
    expect(snap.actors.find((x) => x.npcId === NPC.shamanA)!.actionSeq?.seqId).toBe(SEQ.spit);
    expect(snap.projectiles.some((p) => p.spotAnimId === SPOT.acid)).toBe(true);
    expect(snap.sounds.map((s) => s.soundId)).toContain(SOUND.spit);
  });
});

describe('Lizardman shamans: melee (surface shamans 4 of 4)', () => {
  it('touching the footprint, the spit is the tail swipe 7158 with sound 2548 (range 6), hitting on its attack tick', () => {
    const r = start({ poison: false });
    solo(r);
    const n = r.s().shamans[0]!;
    const side = T(n.tile.x + 3, n.tile.y + 1);
    r.inst().practice!('spit', r.ctx());
    const rs = runN(r, 1, hold(r, side));
    const a = r.s().attacks.at(-1)!;
    expect(a.kind).toBe('melee');
    expect(a.land).toBe(a.tick);
    const snap = r.engine.snapshot();
    expect(snap.actors.find((x) => x.npcId === n.spawn.npcId)!.actionSeq?.seqId).toBe(7158);
    expect(snap.sounds.find((s) => s.soundId === SOUND.melee)?.range).toBe(6);
    expect(hitsBy(rs, 'Lizardman shaman melee').length).toBe(1);
  });
});

describe('Lizardman shamans: acid (CM recordings, wiki)', () => {
  it('splashes on its landing tick on the target tile; standing in it costs 25-39 through prayer', () => {
    const r = start({ poison: false, quickPrayersOn: true }, 3, { ...TBOW, quickPrayers: ['protect_from_missiles'] });
    r.inst().practice!('acid', r.ctx());
    const rs = runN(r, 12, hold(r));
    const a = kindsOf(r, 'acid')[0]!;
    const rep = rs[a.land - 1]!;
    expect(rep.events.some((e) => e.kind === 'hit' && e.label === 'Lizardman shaman acid')).toBe(true);
    const h = hitsBy(rs, 'Lizardman shaman acid')[0]!;
    expect(h.damage).toBeGreaterThanOrEqual(ACID_DAMAGE.min);
    expect(h.damage).toBeLessThanOrEqual(ACID_DAMAGE.max);
  });

  it('stepping two tiles off the target before it lands takes nothing', () => {
    const r = start({ poison: false });
    solo(r);
    r.inst().practice!('acid', r.ctx());
    runN(r, 1, hold(r));
    const a = kindsOf(r, 'acid')[0]!;
    const off = T(a.tile.x + 2, a.tile.y);
    const rs = runN(r, a.land - r.engine.world.tick, hold(r, off));
    expect(rs.at(-1)!.tick).toBe(a.land);
    expect(hitsBy(rs, 'Lizardman shaman acid')).toEqual([]);
  });
});

describe('Lizardman shamans: poison (CM t1990 -> t2021)', () => {
  it('an acid hit poisons for 12: first splat 31 ticks later, then every 30, one less every 5 hits', () => {
    const r = start({}, 3);
    r.inst().practice!('acid', r.ctx());
    const rs = runN(r, 260, (t) => (t > 12 ? [] : hold(r)()));
    const poisonedAt = hitsBy(rs, 'Lizardman shaman acid')[0]!;
    expect(poisonedAt).toBeDefined();
    const pois = hitsBy(rs, 'Poison');
    expect(pois.length).toBeGreaterThan(5);
    const ticks = rs.filter((x) => x.events.some((e) => e.kind === 'hit' && e.label === 'Poison')).map((x) => x.tick);
    const acidTick = rs.find((x) => x.events.some((e) => e.kind === 'hit' && e.label === 'Lizardman shaman acid'))!.tick;
    expect(ticks[0]! - acidTick).toBe(POISON.first);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(POISON.interval);
    // ceil(counter / 5) from 59: 12 four times, then 11 (only the first 12 is recorded).
    expect(pois.slice(0, 6).map((h) => h.damage)).toEqual([12, 12, 12, 12, 11, 11]);
  });

  it('spits poison on their attack tick by chance, even when Protect from Missiles blocks them', () => {
    let poisoned = 0, clean = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const r = start({ quickPrayersOn: true }, seed, { ...TBOW, quickPrayers: ['protect_from_missiles'] });
      solo(r);
      r.inst().practice!('spit', r.ctx());
      runN(r, 1, hold(r, WALL));
      const a = kindsOf(r, 'spit')[0]!;
      expect(a.tick).toBe(r.engine.world.tick);
      if (r.s().poison === POISON.counter) poisoned++;
      else clean++;
    }
    expect(poisoned).toBeGreaterThan(4);
    expect(clean).toBeGreaterThan(4);
  });

  it('a Sanfew serum cures it and keeps it off for 600 ticks', () => {
    const lo = loadout({ equipment: TBOW.equipment }, [{ id: 10925, qty: 1 }]);
    const r = start({}, 3, lo);
    r.inst().practice!('acid', r.ctx());
    runN(r, 10, hold(r));
    expect(r.s().poison).toBe(POISON.counter);
    runN(r, 1, () => [{ t: 0, frameId: 0, kind: 'inv', slot: 0, obj: 10925, op: 0 } as InputPacket]);
    expect(r.s().poison).toBe(0);
    expect(r.s().immuneUntil).toBeGreaterThan(r.engine.world.tick + POISON.immunity - 2);
  });
});

describe('Lizardman shamans: jump (CM, CM2 5 of 5)', () => {
  it('seq 7152, lands 6 ticks later centred on where the player stood, seq 6946; 20-25 to a player still there', () => {
    const r = start({ poison: false });
    solo(r);
    r.inst().practice!('jump', r.ctx());
    const rs = runN(r, 7, hold(r));
    const j = kindsOf(r, 'jump')[0]!;
    expect(j.land - j.tick).toBe(JUMP.land);
    expect(j.tile).toEqual(MID);
    const n = r.s().shamans.find((x) => x.index === j.npc)!;
    expect(n.tile).toEqual(T(MID.x - 1, MID.y - 1));
    const h = hitsBy(rs, 'Lizardman shaman jump');
    expect(h.length).toBe(1);
    expect(h[0]!.damage).toBeGreaterThanOrEqual(JUMP_DAMAGE.min);
    expect(h[0]!.damage).toBeLessThanOrEqual(JUMP_DAMAGE.max);
    expect(rs[j.land - 1]!.tick).toBe(j.land);
  });

  it('not used when the 3x3 round the player is blocked; nothing hits a player who moved off', () => {
    const r = start({ poison: false });
    r.ctx().placePlayer(T(3311, 5253));
    expect(jumpTile(r.engine.world)).toBeNull();
    r.ctx().placePlayer(MID);
    expect(jumpTile(r.engine.world)).toEqual(T(MID.x - 1, MID.y - 1));
    solo(r);
    r.inst().practice!('jump', r.ctx());
    runN(r, 1, hold(r));
    const j = kindsOf(r, 'jump')[0]!;
    const rs = runN(r, j.land - r.engine.world.tick, hold(r, T(MID.x + 3, MID.y)));
    expect(rs.at(-1)!.tick).toBe(j.land);
    expect(hitsBy(rs, 'Lizardman shaman jump')).toEqual([]);
  });
});

describe('Lizardman shamans: spawns (CM, CM2 4 summons)', () => {
  it('three appear 2 ticks after seq 7157 next to the player, wind up on +5/+7/+9 and explode on +8/+10/+12', () => {
    const r = start({ poison: false });
    solo(r);
    r.inst().practice!('summon', r.ctx());
    const rs = runN(r, 16, hold(r));
    const sm = kindsOf(r, 'summon')[0]!;
    const added = sm.tick + SUMMON.appear;
    const ex = r.s().explosions.slice(0, 3).map((e) => e.tick - added);
    expect(ex).toEqual([...SUMMON.explode]);
    expect(r.s().spawns).toEqual([]);
    const hits = hitsBy(rs, 'Spawn explosion');
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) {
      expect(h.damage).toBeGreaterThanOrEqual(EXPLOSION_DAMAGE.min);
      expect(h.damage).toBeLessThanOrEqual(EXPLOSION_DAMAGE.max);
    }
  });

  it('a shaman summons at most once in 20 ticks', () => {
    const r = start({ poison: false }, 4);
    runN(r, 600, hold(r));
    for (const n of r.s().shamans) {
      const t = kindsOf(r, 'summon').filter((a) => a.npc === n.index).map((a) => a.tick);
      for (let i = 1; i < t.length; i++) expect(t[i]! - t[i - 1]!).toBeGreaterThanOrEqual(SUMMON.cooldown);
    }
    expect(kindsOf(r, 'summon').length).toBeGreaterThan(3);
  });
});

describe('Lizardman shamans: death and the fight', () => {
  it('a dead shaman plays 7196 and is gone 3 ticks later; the exit blockers show on +4 and blow 3 ticks after, winning the room', () => {
    const r = start({ poison: false });
    runN(r, 2);
    for (const n of r.s().shamans) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
    const t = r.engine.world.tick;
    const rs = runN(r, 12);
    expect(r.s().shamans.every((n) => r.s().deaths.get(n.index) === t)).toBe(true);
    expect(r.engine.world.npcs.some((n) => r.s().shamans.includes(n))).toBe(false);
    const shown = t + BLOCKER.show;
    expect(r.s().blockers.map((b) => b.tile)).toEqual([...BLOCKER_TILES]);
    expect(r.s().blockersGone).toBe(shown + BLOCKER.explode);
    expect(rs.find((x) => x.tick === shown + BLOCKER.explode - 1)?.status).toBe('running');
    expect(rs.find((x) => x.tick === shown + BLOCKER.explode)?.status).toBe('won');
    expect(SEQ.death).toBe(7196);
    expect(DESPAWN).toBe(3);
  });

  it('spawns outlive the last shaman and still explode (CM2 t1871 -> t1879 .. t1883)', () => {
    const r = start({ poison: false });
    solo(r);
    r.inst().practice!('summon', r.ctx());
    runN(r, 4, hold(r));
    expect(r.s().spawns.length).toBe(3);
    for (const n of r.s().shamans) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, 14, hold(r));
    expect(r.s().explosions.length).toBe(3);
    expect(rs.at(-1)!.status).toBe('won');
  });

  it('with Invincible off and no prayers the player dies and the run is lost', () => {
    const r = start({ invincible: false, quickPrayersOn: false }, 5);
    const rs = runN(r, 3000, hold(r), false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Lizardman shamans: a full kill with each preset', () => {
  for (const preset of lizardmanShamansEncounter.info.presets) {
    it(`${preset.name}: the player shoots each shaman until the room is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 1000 } } });
      let pt = 0;
      const rs = runN(r, 3000, () => {
        r.ctx().placePlayer(MID);
        const target = r.s().shamans.find((n) => !n.dead);
        return target ? [{ t: pt++, frameId: 0, kind: 'opnpc', index: target.index, op: 2 } as InputPacket] : [];
      });
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Lizardman shamans: asset manifest', () => {
  it('holds every npc, seq, spotanim and sound the fight emits', () => {
    const m = lizardmanShamansEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), npcs = new Set<number>();
    const r = start({}, 6);
    for (let i = 0; i < 400; i++) {
      r.heal();
      if (i === 350) for (const n of [...r.s().shamans]) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
      r.engine.runTick(hold(r)());
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind !== 'npc') continue;
        if (a.npcId !== undefined) npcs.add(a.npcId);
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
        for (const s of a.spotAnims) spots.add(s.spotAnimId);
      }
      for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
      for (const a of snap.mapAnims) spots.add(a.spotAnimId);
      for (const s of snap.sounds) if (s.tile) sounds.add(s.soundId);
    }
    for (const id of npcs) expect(m.npcs).toContain(id);
    for (const n of r.engine.world.npcs) { seqs.add(n.spawn.standSeq); seqs.add(n.spawn.walkSeq); }
    for (const id of [...seqs].filter((x) => x > 0)) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect([...seqs]).toEqual(expect.arrayContaining([SEQ.spit, SPAWN_SEQ.rise, SPAWN_SEQ.windup]));
    expect(m.npcs).toContain(lizardmanShamansEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(lizardmanShamansEncounter.regions({}));
  });
});
