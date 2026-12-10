// Skeletal Mystics on the real engine over the room's floor (docs/bosses/skeletal-mystics.md): each number of data.ts
// pinned, a full clear and a death with Invincible off, and the asset manifest against every id the room emits.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_RANGE, ATTACK_SPEED, CAST_HEIGHT, COMBAT, CURSE_CHANCE, CURSE_DRAIN, DESPAWN_AFTER_DEATH, FIRST_ATTACK, FLIGHT, IMPACT_HEIGHT, LOC, MAX_HIT, NPC, PLANE,
  PLAYER_START, PORTAL_DELAY, PRAYED_ACCURACY, PRAYED_FACTOR, REGION, SEQ, SIZE, SOUND, SPAWNS, SPOT, flightEnd, landTicks,
} from './data';
import { createFight, type MysticsInstance } from './fight';
import { skeletalMysticsEncounter } from '.';

/** Room walls on plane 1 (cache dump of region 13138, x 3262.., top row y 5281): '#' and 'o' blocked. */
const MASK = [
  '######o##oo####oo+.######oooo#######',
  '##o############oo++o#####oo#######o#',
  '##oooooooooooooo#ooooooooooooooooooo',
  '###oooooooooooooooooooooooooo#oooooo',
  '##oooo#####oooooooooo#####oooooooooo',
  '##oooo##########oo##########oooooooo',
  '##ooo#############o##########o#ooooo',
  '##ooo########...##o#####...####ooooo',
  '##ooo#######......###.......###ooooo',
  '##ooo######........##.........##ooo#',
  '##oooo#####..##....##....##...##oooo',
  '##oooooo##...##..........##...##oooo',
  '##oooooo###..##..........##..###oooo',
  '##ooo#oo###..######...##.##..###oooo',
  '##oooooo#+...##############..###oooo',
  '##oooo#o#.....###............###oooo',
  '##o#+###+....####............###oooo',
  '##+.+###+....##.......###..####ooooo',
  '##++#o#o#....##....############ooooo',
  '##ooooooo######......###..#####ooooo',
  '##ooooooo######............####ooooo',
  '##oooooo#####..............####oooo#',
  '##o#oo#######.....+++......###oooooo',
  '##oooo####.....###ooo#.....###oooooo',
  '##oooo####...###oooooo+...####oooooo',
  '##oooo####...##ooooooo+..#####oooooo',
  '##oooo####...##oooooo#...#####oooooo',
  '##ooooo#....##o#ooo#+...###ooooooooo',
  '##ooooo#######oooo#+....##oooooo#ooo',
  '##ooooo####ooooo#+....+#oooooooooooo',
  '##oooooooooooooo+...+#oooooooooooooo',
  '##oooooooooooooo+..+#ooooooooooooooo',
  '##oooooo#oooo#oo#..#oooooo#ooooooooo',
  '##ooooooooooooooo++ooooooooooooooooo',
  '####################################',
  '####################################',
];
const X0 = 3262, Y_TOP = 5281;

function room() {
  const m = createCollisionMap(X0, Y_TOP - MASK.length + 1, MASK[0]!.length, MASK.length);
  MASK.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) if (row[j] === '#' || row[j] === 'o') m.add(X0 + j, Y_TOP - i, PLANE, Collision.Object | Collision.LosFull);
  });
  return m;
}

/** Twisted bow (range 10) with dragon arrows: the recommended ranged kill. */
const TBOW = loadout({ equipment: { weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 2000 } }, styleIndex: 1 });
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = TBOW) {
  let inst!: MysticsInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...skeletalMysticsEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => {
    (engine.world.player.skills.hitpoints as { current: number }).current = 99;
    (engine.world.player as { prayerPoints: number }).prayerPoints = 99;
  };
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: () => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.() ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
/** Attack the first live mystic whenever the player is not already on one. */
const attackMystics = (r: Run) => {
  let pt = 0;
  return () => {
    const p = r.engine.world.player;
    const live = r.s().mystics.filter((m) => !m.npc.dead);
    if (!live.length || (p.interaction && live.some((m) => m.npc.index === p.interaction!.npcIndex))) return [];
    return [{ t: pt++, frameId: 0, kind: 'opnpc', index: live[0]!.npc.index, op: 2 } as InputPacket];
  };
};
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));
/** A test spot: mystic 7604 moved to (3275, 5258), a pocket whose west side is a one-tile gap a 2x2 cannot enter. */
const POCKET_A = T(3275, 5258);
/** A floor tile south-west of the pocket, in its line of sight and range (distance 2). */
const NEAR_A = T(3273, 5258);
/** Open floor north-east of the pocket: the mystic can walk up to a side tile. */
const OPEN = T(3280, 5261);

/** Every mystic engaged, as if the player had attacked each (they are not aggressive). */
const wakeAll = (r: Run) => r.inst().practice!('wakeAll', r.ctx());
/** Mystic 7604 moved into the pocket and woken. */
function pocketA(r: Run): void {
  const n = r.s().mystics[0]!.npc;
  r.ctx().moveNpc(n, POCKET_A, 'teleport');
  r.inst().onPlayerAttack!(n, r.ctx());
}

describe('Skeletal Mystics: room and spawns (data.ts)', () => {
  it('the player at the entrance and three 2x2 mystics with 160 hp on the solo room tiles, the exit sigil up', () => {
    const r = start();
    expect(PLAYER_START).toEqual(T(3280, 5249));
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const ns = r.engine.world.npcs;
    expect(ns.map((n) => n.spawn.npcId)).toEqual([NPC.a, NPC.b, NPC.c]);
    expect(SPAWNS.map((s) => s.tile)).toEqual([T(3280, 5265), T(3278, 5272), T(3285, 5271)]);
    expect(ns.map((n) => n.tile)).toEqual(SPAWNS.map((s) => s.tile));
    for (const n of ns) {
      expect([n.spawn.size, n.maxHp, n.spawn.standSeq, n.spawn.walkSeq]).toEqual([SIZE, 160, SEQ.stand, SEQ.walk]);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) expect(r.engine.world.collision.flags(n.tile.x + dx, n.tile.y + dy, PLANE) & Collision.Object).toBe(0);
    }
    expect(LOC.symbol.tile).toEqual(T(3270, 5264));
    expect(r.engine.snapshot().locs?.some((l) => l.id === LOC.symbol.id && l.tile.x === 3270 && l.tile.y === 5264)).toBe(true);
    expect(REGION).toBe((PLAYER_START.x >> 6) * 256 + (PLAYER_START.y >> 6));
  });

  it('Challenge Mode gives 240 hp and the CM levels; the Mystics choice sets how many stand', () => {
    const r = start({ challengeMode: true, mystics: '2' });
    expect(r.engine.world.npcs.map((n) => n.maxHp)).toEqual([240, 240]);
    expect(r.engine.world.npcs[0]!.spawn.combat).toBe(COMBAT.cm);
    expect(start({ mystics: '1' }).engine.world.npcs.length).toBe(1);
  });
});

describe('Skeletal Mystics: attacks', () => {
  it('not aggressive: a mystic in range and sight waits; attacked, it casts 5 ticks later, then every 4 ticks', () => {
    const r = start();
    r.ctx().placePlayer(T(3279, 5261));
    runN(r, 30);
    expect(r.s().attacks.length).toBe(0);
    const n = r.s().mystics[0]!.npc;
    const t0 = r.engine.world.tick;
    r.inst().onPlayerAttack!(n, r.ctx());
    expect(FIRST_ATTACK).toBe(5);
    runN(r, 40);
    const a = r.s().attacks.filter((x) => x.npc === n.index);
    expect(a[0]!.tick).toBe(t0 + FIRST_ATTACK);
    expect(a.length).toBeGreaterThan(5);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(ATTACK_SPEED);
    expect(a.every((x) => x.kind !== 'melee')).toBe(true);
    // The others were never attacked.
    expect(r.s().attacks.every((x) => x.npc === n.index)).toBe(true);
  });

  it('the player attacking a mystic wakes it (twisted bow from the entrance side)', () => {
    const r = start({ mystics: '1' });
    r.ctx().placePlayer(T(3279, 5261));
    const n = r.s().mystics[0]!.npc;
    runN(r, 20, () => (r.engine.world.player.interaction ? [] : [{ t: 0, frameId: 0, kind: 'opnpc', index: n.index, op: 2 } as InputPacket]));
    expect(r.s().mystics[0]!.engaged).toBe(true);
    expect(r.s().attacks.length).toBeGreaterThan(0);
  });

  it('flight end = 46 + 10 per tile of footprint distance, hitsplat on floor(end / 30)', () => {
    expect([1, 2, 5, 10].map(flightEnd)).toEqual([56, 66, 96, 146]);
    expect([56, 86, 96, 106].map(landTicks)).toEqual([1, 2, 3, 3]);
    // Recorded casts (CM t3657, t3669, t3673), mystic south-west tile = recorded tile - 1: end 56, 96, 146.
    const world = start().engine.world;
    const rec: [Tile, Tile, number][] = [[T(3275, 5258), T(3274, 5257), 56], [T(3273, 5267), T(3278, 5262), 96], [T(3273, 5264), T(3284, 5265), 146]];
    for (const [sw, to, end] of rec) expect(flightEnd(world.distance({ ...sw, size: SIZE }, { ...to, size: 1 }))).toBe(end);
    const r = start({ mystics: '1' });
    r.ctx().placePlayer(NEAR_A);
    pocketA(r);
    const rs = runN(r, 30);
    const d = r.engine.world.distance({ ...POCKET_A, size: SIZE }, { ...NEAR_A, size: 1 });
    expect(d).toBe(2);
    expect(r.s().attacks.length).toBeGreaterThan(3);
    for (const a of r.s().attacks.filter((x) => x.land <= rs.at(-1)!.tick)) {
      expect(a.end).toBe(flightEnd(d));
      expect(a.land - a.tick).toBe(landTicks(flightEnd(d)));
      expect(hits(rs.filter((x) => x.tick === a.land)).length).toBe(1);
    }
    // Recorded solo-room cast (GM 3285 t15484): mystic (3281, 5265) to the player on (3284, 5257), end 126.
    expect(flightEnd(start().engine.world.distance({ ...T(3281, 5265), size: SIZE }, { ...T(3284, 5257), size: 1 }))).toBe(126);
  });

  it('the cast shows seq 5528, the cast glow, the projectile and the delayed impact', () => {
    const r = start({ mystics: '1' });
    r.ctx().placePlayer(NEAR_A);
    pocketA(r);
    for (let i = 0; i < 20 && !r.s().attacks.length; i++) runN(r, 1);
    const a = r.s().attacks[0]!;
    const snap = r.engine.snapshot();
    const npc = snap.actors.find((x) => x.npcId === NPC.a)!;
    expect(npc.actionSeq?.seqId).toBe(SEQ.cast);
    const fire = a.kind === 'fire';
    expect(npc.spotAnims.some((s) => s.spotAnimId === (fire ? SPOT.castFire : SPOT.castCurse) && s.height === CAST_HEIGHT)).toBe(true);
    const p = snap.projectiles.find((x) => x.spotAnimId === (fire ? SPOT.fireProj : SPOT.curseProj))!;
    expect([p.startHeight, p.endHeight, p.slope, p.progress, p.endCycle - p.startCycle]).toEqual([FLIGHT.startHeight, FLIGHT.endHeight, FLIGHT.slope, FLIGHT.progress, a.end - FLIGHT.start]);
    const me = snap.actors.find((x) => x.key === snap.localPlayer)!;
    const landed = me.spotAnims.find((s) => [SPOT.fireImpact, SPOT.curseImpact, SPOT.splash].includes(s.spotAnimId as never))!;
    expect(landed.height).toBe(IMPACT_HEIGHT);
    expect([fire ? SPOT.fireImpact : SPOT.curseImpact, SPOT.splash]).toContain(landed.spotAnimId);
  });

  it('each cast sends its cast synth, then the impact synth on a hit or the splash 227 on a miss, at the end cycle', () => {
    const r = start({ mystics: '1' }, 3);
    r.ctx().placePlayer(NEAR_A);
    pocketA(r);
    let hitSeen = false, missSeen = false;
    for (let i = 0; i < 400 && !(hitSeen && missSeen); i++) {
      const before = r.s().attacks.length;
      runN(r, 1);
      const a = r.s().attacks[before];
      if (!a || a.kind === 'melee') continue;
      const snap = r.engine.snapshot();
      const ids = snap.sounds.map((s) => s.soundId);
      const fire = a.kind === 'fire';
      expect(ids).toContain(fire ? SOUND.fireCast : SOUND.curseCast);
      const me = snap.actors.find((x) => x.key === snap.localPlayer)!;
      const spot = me.spotAnims
        .filter((s) => [SPOT.fireImpact, SPOT.curseImpact, SPOT.splash].includes(s.spotAnimId as never))
        .sort((x, y) => y.startCycle - x.startCycle)[0]!;
      const late = snap.sounds.find((s) => [SOUND.fireHit, SOUND.curseHit, SOUND.splash].includes(s.soundId as never))!;
      const cast = snap.sounds.find((s) => s.soundId === (fire ? SOUND.fireCast : SOUND.curseCast))!;
      expect(late.startCycle - cast.startCycle).toBe(a.end);
      if (spot.spotAnimId === SPOT.splash) {
        missSeen = true;
        expect(late.soundId).toBe(SOUND.splash);
      } else {
        hitSeen = true;
        expect(late.soundId).toBe(fire ? SOUND.fireHit : SOUND.curseHit);
      }
    }
    expect([hitSeen, missSeen]).toEqual([true, true]);
  });

  it('about one cast in three is Vulnerability; none with the option off', () => {
    const r = start({ mystics: '1' }, 7);
    r.ctx().placePlayer(NEAR_A);
    pocketA(r);
    runN(r, 1600);
    const casts = r.s().attacks;
    const share = casts.filter((a) => a.kind === 'curse').length / casts.length;
    expect(Math.abs(share - CURSE_CHANCE)).toBeLessThan(0.08);
    const off = start({ mystics: '1', vulnerability: false }, 7);
    off.ctx().placePlayer(NEAR_A);
    pocketA(off);
    runN(off, 200);
    expect(off.s().attacks.every((a) => a.kind === 'fire')).toBe(true);
  });

  it('magic hits stay within the max; Protect from Magic halves the max and the accuracy', () => {
    const r = start({ mystics: '1' });
    r.ctx().placePlayer(NEAR_A);
    pocketA(r);
    const rs = runN(r, 800);
    const all = hits(rs);
    expect(all.some((h) => h.damage > MAX_HIT.normal.magic * PRAYED_FACTOR)).toBe(true);
    expect(Math.max(...all.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.normal.magic);
    // Prayed in the one-tile gap west of it, the 2x2 mystic cannot step closer and keeps casting at half the max.
    const p = start({ mystics: '1', quickPrayersOn: true }, 1, { ...TBOW, quickPrayers: ['protect_from_magic'] });
    p.ctx().placePlayer(NEAR_A);
    pocketA(p);
    const ps = hits(runN(p, 800));
    expect(p.s().attacks.some((a) => a.kind === 'melee')).toBe(false);
    expect(ps.length).toBeGreaterThan(20);
    expect(Math.max(...ps.map((h) => h.damage))).toBeLessThanOrEqual(Math.floor(MAX_HIT.normal.magic * PRAYED_FACTOR));
    // Halved attack roll: a smaller share of prayed casts land than unprayed ones.
    const share = (xs: typeof all) => xs.filter((h) => h.damage > 0).length / xs.length;
    expect(PRAYED_ACCURACY).toBe(0.5);
    expect(share(ps)).toBeLessThan(share(all));
  });

  it('a missed spell shows only the splash, no hitsplat', () => {
    const r = start({ mystics: '1' }, 5);
    r.ctx().placePlayer(NEAR_A);
    pocketA(r);
    let splashes = 0, zeros = 0, blocks = 0;
    for (let i = 0; i < 400; i++) {
      r.heal();
      const rep = r.engine.runTick([]);
      const snap = r.engine.snapshot();
      splashes += snap.sounds.filter((s) => s.soundId === SOUND.splash).length;
      zeros += hits([rep]).filter((h) => h.damage === 0).length;
      blocks += snap.hitsplats.filter((h) => h.target === snap.localPlayer && h.kind === 'block').length;
    }
    // Every 0 is a miss (splash, no splat) or a landed roll of 0 (a 0 splat).
    expect(splashes).toBeGreaterThan(3);
    expect(blocks).toBe(zeros - splashes);
  });

  it('Challenge Mode Vulnerability: no hit, Defence -7 on the cast tick; normal mode it is a damaging hit', () => {
    const r = start({ mystics: '1', challengeMode: true }, 2);
    r.ctx().placePlayer(NEAR_A);
    pocketA(r);
    expect(CURSE_DRAIN).toBe(7);
    const p = r.engine.world.player;
    let checked = 0;
    for (let i = 0; i < 2000 && checked < 3; i++) {
      r.heal();
      Object.assign(p.skills.defence, { current: 118 });
      r.s().forceCurse = true;
      const before = r.s().drains.length;
      const rep = r.engine.runTick([]);
      if (r.s().drains.length > before) {
        expect(r.s().drains.at(-1)).toBe(rep.tick);
        expect(p.skills.defence.current).toBe(118 - CURSE_DRAIN);
        checked++;
      }
      expect(hits([rep], 'Skeletal Mystic Vulnerability')).toEqual([]);
    }
    expect(checked).toBe(3);
    const n = start({ mystics: '1' }, 2);
    n.ctx().placePlayer(NEAR_A);
    pocketA(n);
    const rs = runN(n, 1200, () => ((n.s().forceCurse = true), []));
    expect(hits(rs, 'Skeletal Mystic Vulnerability').some((h) => h.damage > 0)).toBe(true);
    expect(n.s().drains).toEqual([]);
  });

  it('Protect from Magic brings a mystic in to punch (seq 5487, crush, blocked by Protect from Melee)', () => {
    const r = start({ mystics: '1', quickPrayersOn: true }, 1, { ...TBOW, quickPrayers: ['protect_from_magic'] });
    r.ctx().placePlayer(OPEN);
    pocketA(r);
    const rs = runN(r, 60);
    const melee = r.s().attacks.filter((a) => a.kind === 'melee');
    expect(melee.length).toBeGreaterThan(3);
    for (let i = 1; i < melee.length; i++) expect(melee[i]!.tick - melee[i - 1]!.tick).toBe(ATTACK_SPEED);
    expect(hits(rs, 'Skeletal Mystic melee').length).toBe(melee.length);
    const n = r.s().mystics[0]!.npc;
    expect(r.engine.world.inMeleeRange({ ...n.tile, size: SIZE }, { ...r.engine.world.player.tile, size: 1 })).toBe(true);
  });

  it('never attacks with the Attacks option off', () => {
    const r = start({ attacks: false });
    r.ctx().placePlayer(NEAR_A);
    pocketA(r);
    expect(hits(runN(r, 60))).toEqual([]);
  });

  it('a woken mystic out of range walks toward the player, then casts from range 10 or less', () => {
    const r = start({ mystics: '1' });
    pocketA(r);
    r.ctx().placePlayer(T(3280, 5250));
    runN(r, 40);
    const n = r.s().mystics[0]!.npc;
    expect(r.engine.world.distance({ ...n.tile, size: SIZE }, { ...r.engine.world.player.tile, size: 1 })).toBeLessThanOrEqual(ATTACK_RANGE);
  });
});

describe('Skeletal Mystics: full room', () => {
  it('clears the room with a twisted bow: each death seq, despawn after 5 ticks, then the portals', () => {
    const r = start();
    const rs = runN(r, 4000, attackMystics(r));
    expect(rs.at(-1)!.status).toBe('won');
    const ms = r.s().mystics;
    expect(ms.every((m) => m.npc.dead && m.deathTick >= 0)).toBe(true);
    for (let i = 0; i < 20; i++) r.engine.runTick([]);
    for (const m of ms) expect(m.gone).toBe(true);
    const lastGone = Math.max(...ms.map((m) => m.deathTick)) + DESPAWN_AFTER_DEATH;
    expect(r.s().portalTick).toBe(lastGone + PORTAL_DELAY);
    const locs = r.engine.snapshot().locs ?? [];
    for (const p of LOC.portals) expect(locs.some((l) => l.id === p.id && l.tile.x === p.tile.x && l.tile.y === p.tile.y)).toBe(true);
    expect(locs.some((l) => l.id === LOC.symbol.id)).toBe(false);
  });

  it('kills the player with Invincible off', () => {
    const r = start({ invincible: false, challengeMode: true });
    r.ctx().placePlayer(T(3280, 5262));
    wakeAll(r);
    const rs = runN(r, 2000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
  });
});

describe('Skeletal Mystics: info and assets', () => {
  it('the manifest holds every npc, seq, spotanim and loc the room emits', () => {
    const m = skeletalMysticsEncounter.assets({});
    const r = start();
    r.ctx().placePlayer(T(3280, 5262));
    wakeAll(r);
    const seqs = new Set<number>(), spots = new Set<number>(), locs = new Set<number>(), npcs = new Set<number>();
    const tick = () => {
      const s = r.engine.snapshot();
      for (const a of s.actors) {
        if (a.kind !== 'npc') { for (const x of a.spotAnims) spots.add(x.spotAnimId); continue; }
        npcs.add(a.npcId!);
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
        for (const x of a.spotAnims) spots.add(x.spotAnimId);
      }
      for (const p of s.projectiles) if (p.source !== s.localPlayer) spots.add(p.spotAnimId);
      for (const l of s.locs ?? []) locs.add(l.id);
    };
    const attack = attackMystics(r);
    for (let i = 0; i < 4000; i++) {
      r.heal();
      const rep = r.engine.runTick(attack());
      tick();
      if (rep.status !== 'running') break;
    }
    for (let i = 0; i < 20; i++) r.engine.runTick([]);
    tick();
    for (const id of npcs) expect(m.npcs).toContain(id);
    for (const id of seqs) expect(m.seqs).toContain(id);
    const own = new Set<number>(Object.values(SPOT));
    for (const id of spots) if (own.has(id)) expect(m.spotAnims).toContain(id);
    for (const id of locs) expect(m.locs).toContain(id);
    for (const id of Object.values(SOUND)) expect(m.sounds).toContain(id);
    expect(m.regions).toContain(REGION);
    expect(m.npcs).toContain(skeletalMysticsEncounter.info.lobbyNpcId);
  });

  it('showcase seqs come from data.ts; presets carry 28 slots', () => {
    const info = skeletalMysticsEncounter.info;
    for (const id of info.showcase!.seqs) expect(Object.values(SEQ)).toContain(id);
    for (const p of info.presets) expect(p.inventory.length).toBe(28);
    expect(info.tags).toContain('Available');
    expect(info.tags).not.toContain('Unfinished');
  });
});
