// Zulrah on the real engine (docs/bosses/zulrah.md). Recorded timings cite replays/bosses/OSRS-Zulrah.bin
// ("R t<tick>" is the transcript tick); rotation shapes are the wiki's (Zulrah/Strategies oldid 15420398).

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  CAP_REROLL, CLOUD_TICKS, DAMAGE_CAP, FORM_NPC, MAX_HIT, NPC, PLAYER_START, REGIONS, ROTATIONS, SNAKELING_FIRST_ATTACK, SNAKELING_LIFE, SNAKELING_MAGIC_RANGE,
  SNAKELING_MAX_HIT, SOUND, SPOT_TILE, TAIL, TAIL_NEXT, TAIL_SAFE, ZULRAH_COMBAT, mouthTile, type Phase,
} from './data';
import { planPhase, type ZulrahInstance } from './fight';
import { zulrahEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const FORMS: readonly number[] = Object.values(FORM_NPC);

function start(options: EncounterOptions = {}, seed = 1, l = loadout()) {
  let ctx!: EncounterContext;
  let inst!: ZulrahInstance;
  const enc: Encounter = { ...zulrahEncounter, create: (c) => ((ctx = c), (inst = zulrahEncounter.create(c) as ZulrahInstance)) };
  const engine = createEngine();
  const collision = createCollisionMap((REGIONS[0]! >> 8) * 64 - 64, (REGIONS[0]! & 255) * 64 - 64, 192, 192);
  engine.start({ encounter: enc, options: { invincible: true, rotation: '3: Serp', ...options }, loadout: l, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hitsOn = (rs: TickReport[], label?: string) =>
  rs.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)));
const zulrah = (r: Run) => r.engine.world.npcs.find((n) => FORMS.includes(n.spawn.npcId) && !n.dead);
/** Jump to a phase of the running rotation now (the Next phase action) and return its start tick. */
function jumpTo(r: Run, phase: number): number {
  while (r.s().phase < phase - 1) r.inst().practice!('next', r.ctx());
  r.inst().practice!('next', r.ctx());
  return r.s().start;
}
const rng = (int: number) => ({ next: () => 0.5, int: () => int, state: () => 0 });

/** Compact shape of a phase: form letter, spot letter, then runs of shots (S), volleys (V), eggs (E) and tails (T). */
function shape(ph: Phase): string {
  const letters = { shot: 'S', cloud: 'V', egg: 'E', tail: 'T' } as const;
  const runs: string[] = [];
  for (const a of ph.acts) {
    const last = runs[runs.length - 1];
    const l = letters[a.k];
    if (last && last[0] === l) runs[runs.length - 1] = l + (Number(last.slice(1)) + 1);
    else runs.push(l + '1');
  }
  return `${ph.form[0]}${ph.spot[0]} ${runs.join(' ')}`;
}

describe('Zulrah', () => {
  it('spawns serpentine in the middle with the player on the south arm', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const z = zulrah(r)!;
    expect(z.spawn.npcId).toBe(NPC.serpentine);
    expect(z.tile).toEqual(SPOT_TILE.center);
    expect(z.spawn.size).toBe(5);
    expect(z.hp).toBe(500);
    expect(z.spawn.combat.defence).toBe(300);
  });

  it('form defences: serpentine weak to magic, magma strong against ranged, tanzanite strong against magic (W)', () => {
    expect(ZULRAH_COMBAT.serpentine.defenceBonus).toMatchObject({ magic: -45, ranged: 50 });
    expect(ZULRAH_COMBAT.magma.defenceBonus).toMatchObject({ magic: 0, ranged: 300 });
    expect(ZULRAH_COMBAT.tanzanite.defenceBonus).toMatchObject({ magic: 300, ranged: 0 });
  });

  it('opener: four volleys 3 ticks apart from tick 11, no shot, surfaces on tick 27 (R t42 spawn, spits t53-62, rise t69)', () => {
    const r = start();
    const rs = run(r, 28);
    const log = r.s().log;
    expect(log.filter((e) => e.what === 'volley').map((e) => e.tick)).toEqual([11, 14, 17, 20]);
    expect(log.filter((e) => e.what === 'sink').map((e) => e.tick)).toEqual([24]);
    expect(log.filter((e) => e.what === 'rise').map((e) => e.tick)).toEqual([27]);
    // The start tile is under the first cloud (R: the player walked off it on tick 5); only his own attacks are none.
    expect(hitsOn(rs).filter((h) => h.label.startsWith('Zulrah'))).toEqual([]);
  });

  it('clouds land 3 and 4 ticks after the spit; one that would land as he sinks waits until 3 ticks after he surfaces (R t65 / t66 -> t72)', () => {
    const r = start();
    run(r, 31);
    const landed = r.s().log.filter((e) => e.what === 'cloud').map((e) => e.tick);
    expect(landed).toEqual([14, 15, 17, 18, 20, 21, 23, 30]);
  });

  it('a cloud lasts 30 ticks and hurts every tick the player stands in its 3x3', () => {
    const r = start();
    run(r, 15);
    const cloud = r.s().clouds[0]!;
    expect(cloud.expire).toBe(14 + CLOUD_TICKS);
    r.ctx().placePlayer(cloud.tile);
    const rs = run(r, 4);
    const dmg = hitsOn(rs, 'Toxic cloud');
    expect(dmg).toHaveLength(4);
    for (const h of dmg) expect(h.damage).toBeGreaterThanOrEqual(1), expect(h.damage).toBeLessThanOrEqual(4);
    r.ctx().placePlayer(PLAYER_START);
    run(r, 50);
    expect(r.s().clouds.every((c) => c.expire > r.engine.world.tick)).toBe(true);
    expect(r.s().clouds.some((c) => c.tile.x === cloud.tile.x && c.tile.y === cloud.tile.y)).toBe(false);
  });

  it('clouds off: the volleys are spat but nothing lands', () => {
    const r = start({ clouds: false });
    run(r, 30);
    expect(r.s().log.filter((e) => e.what === 'volley')).toHaveLength(4);
    expect(r.s().clouds).toEqual([]);
  });

  it('plan timings match the recording (shots every 3 from +3, rise +6 after a shot, +7 after a spit, +12 / +11 after a left / right tail)', () => {
    // Rotation 3 phase 2: five shots then three eggs; surfaced t69, next surfacing t100 (R).
    const p3 = planPhase(ROTATIONS[2]![1]!, 0, false, rng(0));
    expect(p3.plan.map((p) => p.tick)).toEqual([3, 6, 9, 12, 15, 18, 21, 24]);
    expect(p3.rise).toBe(31);
    // Rotation 2 phase 4: three volleys, a 4-tick switch, four eggs; R t501 -> t530.
    const p2 = planPhase(ROTATIONS[1]![3]!, 0, false, rng(0));
    expect(p2.plan.map((p) => p.tick)).toEqual([3, 6, 9, 13, 16, 19, 22]);
    expect(p2.rise).toBe(29);
    // Rotation 4 phase 2: four eggs, a 4-tick switch, six shots; R t1164 -> t1201.
    const p4 = planPhase(ROTATIONS[3]![1]!, 0, false, rng(0));
    expect(p4.plan.map((p) => p.tick)).toEqual([3, 6, 9, 12, 16, 19, 22, 25, 28, 31]);
    expect(p4.rise).toBe(37);
    // Rotation 4 phase 5: two right tails 7 apart, a volley 8 after them; R t1257 -> t1285 (t1260 / t1267 right, volley t1275).
    const p5 = planPhase(ROTATIONS[3]![4]!, 0, false, rng(1));
    expect(p5.plan.map((p) => p.tick)).toEqual([3, 10, 18, 21]);
    expect(p5.rise).toBe(28);
    // The same with two left tails: 8 apart, the volley 9 after (R t1488: left t1498, volley t1507).
    expect(planPhase(ROTATIONS[3]![4]!, 0, false, rng(0)).plan.map((p) => p.tick)).toEqual([3, 11, 20, 23]);
    // Rotation 3 phase 3: six spits then two left tails 4 and 8 later; R t100 -> t142.
    const p3c = planPhase(ROTATIONS[2]![2]!, 0, false, rng(0));
    expect(p3c.plan.map((p) => p.tick)).toEqual([3, 6, 9, 12, 15, 18, 22, 30]);
    expect(p3c.plan.slice(-2).map((p) => p.side)).toEqual(['left', 'left']);
    expect(p3c.rise).toBe(42);
    // The magma phase alone: right / right surfaces 21 after (R t267 -> t288), left / left 23 (R t1060 -> t1083).
    expect(planPhase(ROTATIONS[0]![1]!, 0, false, rng(1)).rise).toBe(21);
    expect(planPhase(ROTATIONS[0]![1]!, 0, false, rng(0)).rise).toBe(23);
  });

  it('every rotation has the wiki shape, phase by phase', () => {
    const expected = [
      ['sc V4', 'mc T2', 'tc S4', 'ss S5 E2 V2 E2', 'mc T2', 'tw S5', 'ss V3 E4', 'ts S5 E1 V1 E1 V1 E1', 'sw S10 V4', 'mc T2', 'sc S5 V4'],
      ['sc V4', 'mc T2', 'tc S4', 'sw V3 E4', 'ts S5 E2 V2 E2', 'mc T2', 'se S5', 'ts S5 E1 V1 E1 V1 E1', 'sw S10 V4', 'mc T2', 'sc S5 V4'],
      ['sc V4', 'se S5 E3', 'mc V1 E1 V1 E1 V1 E1 T2', 'tw S5', 'ss S5', 'te S5', 'sc V3 E3', 'sw S5', 'tc S5 V2 E3', 'se S10', 'tc E4', 'sc S5 V4'],
      ['sc V4', 'te E4 S6', 'ss S4 V2', 'tw E4 S4', 'mc T2 V2', 'se S4', 'ss E6 V3', 'tw S5 E4', 'sc S4', 'tc S4 V3', 'se S8', 'tc E4', 'sc S5 V4'],
    ];
    ROTATIONS.forEach((rot, i) => expect(rot.map(shape)).toEqual(expected[i]));
  });

  it('Jad phases alternate: ranged first in rotations 1 and 2, magic first in 3 and 4', () => {
    const styles = (ph: Phase) => ph.acts.filter((a) => a.k === 'shot').map((a) => (a.k === 'shot' ? a.style : ''));
    for (const [i, first] of [[0, 'ranged'], [1, 'ranged'], [2, 'magic'], [3, 'magic']] as const) {
      const jad = ROTATIONS[i]!.find((p) => p.jad)!;
      const s = styles(jad);
      expect(s[0]).toBe(first);
      s.forEach((x, k) => expect(x).toBe(k % 2 === 0 ? first : first === 'ranged' ? 'magic' : 'ranged'));
    }
  });

  it('a ranged phase: a shot every 3 ticks from +3, landing 3 ticks later, rolled at the spit and blocked by Protect from Missiles', () => {
    const r = start();
    const t0 = jumpTo(r, 1);
    const rs: TickReport[] = [];
    rs.push(tick(r, [pk.pray('protect_from_missiles')]));
    rs.push(...run(r, 40));
    const shots = r.s().log.filter((e) => e.what === 'shot');
    expect(shots.map((e) => e.tick - t0)).toEqual([3, 6, 9, 12, 15]);
    expect(shots.every((e) => e.style === 'ranged')).toBe(true);
    const hits = hitsOn(rs, 'Zulrah ranged');
    expect(hits).toHaveLength(5);
    expect(hits.every((h) => h.damage === 0 && h.prayed === 'protect_from_missiles')).toBe(true);
    expect(hits.map((h) => h.tick)).toEqual([6, 9, 12, 15, 18].map((n) => t0 + n));
  });

  it('unprotected shots never exceed the max hit (W 41)', () => {
    const r = start();
    jumpTo(r, 1);
    const hits = hitsOn(run(r, 40), 'Zulrah ranged');
    expect(hits).toHaveLength(5);
    for (const h of hits) expect(h.damage).toBeLessThanOrEqual(MAX_HIT);
  });

  it('blue form shots are mostly magic, some ranged (R 54 of 72)', () => {
    let seed = 7;
    const lcg = { next: () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296), int: () => 0, state: () => 0 };
    const styles = Array.from({ length: 60 }, () => planPhase(ROTATIONS[3]![3]!, 0, false, lcg).plan.map((p) => p.style)).flat().filter(Boolean);
    const magic = styles.filter((x) => x === 'magic').length / styles.length;
    expect(styles).toHaveLength(240);
    expect(magic).toBeGreaterThan(0.65);
    expect(magic).toBeLessThan(0.85);
  });

  it('tail swing: 20-30 typeless 6 ticks after it starts on the tile you stood on, and a stun', () => {
    const r = start({ rotation: '1: Crimson A' });
    const t0 = jumpTo(r, 1);
    expect(zulrah(r)!.spawn.npcId).toBe(NPC.magma);
    const rs = run(r, 12);
    const swings = r.s().log.filter((e) => e.what === 'tail').map((e) => e.tick - t0);
    expect(swings[0]).toBe(3);
    const side = r.s().plan[0]!.side!;
    expect(swings[1]! - swings[0]!).toBe(TAIL_NEXT[side]);
    const hits = hitsOn(rs, 'Zulrah tail');
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0]!.tick).toBe(t0 + 3 + TAIL.windup);
    expect(hits[0]!.damage).toBeGreaterThanOrEqual(TAIL.min);
    expect(hits[0]!.damage).toBeLessThanOrEqual(TAIL.max);
    expect(hits[0]!.prayed).toBeNull();
  });

  it('tail swing missed by one step off the tile, even on the fifth tick (R t270: moved t275, no hit)', () => {
    const r = start({ rotation: '1: Crimson A' });
    const t0 = jumpTo(r, 1);
    run(r, 3 + 1);
    expect(r.s().log.some((e) => e.what === 'tail' && e.tick === t0 + 3)).toBe(true);
    run(r, 4);
    r.ctx().placePlayer(T(PLAYER_START.x + 1, PLAYER_START.y));
    const rs = run(r, 3);
    expect(hitsOn(rs, 'Zulrah tail')).toEqual([]);
  });

  it('the tail never hits the safespots beside the pillars (R: 10 swings stood on them)', () => {
    for (const safe of TAIL_SAFE) {
      const r = start({ rotation: '1: Crimson A' });
      jumpTo(r, 1);
      r.ctx().placePlayer(safe);
      expect(hitsOn(run(r, 25), 'Zulrah tail')).toEqual([]);
    }
  });

  it('eggs hatch snakelings 4 ticks later; the last one waits until 3 ticks after he surfaces (R t87 -> t91, t93 -> t103)', () => {
    const r = start();
    const t0 = jumpTo(r, 1);
    run(r, 36);
    const hatches = r.s().log.filter((e) => e.what === 'hatch');
    expect(hatches.map((e) => e.tick - t0)).toEqual([22, 25, 34]);
    expect(hatches.map((e) => e.tile)).toEqual([T(2273, 3078), T(2273, 3075), T(2273, 3072)]);
  });

  it('snakelings off: eggs fly but nothing hatches', () => {
    const r = start({ snakelings: false });
    jumpTo(r, 1);
    run(r, 30);
    expect(r.s().log.filter((e) => e.what === 'egg')).toHaveLength(3);
    expect(r.engine.world.npcs.filter((n) => [NPC.snakelingMelee, NPC.snakelingMagic].includes(n.spawn.npcId as never))).toEqual([]);
  });

  it('a snakeling walks to you, hits up to 15 (magic 13), dies 50 ticks after it hatched and is gone 2 later (R 13 of 13)', () => {
    const r = start();
    jumpTo(r, 1);
    const rs = run(r, 45);
    const hits = hitsOn(rs).filter((h) => h.label.startsWith('Snakeling'));
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect(h.damage).toBeLessThanOrEqual(h.label === 'Snakeling magic' ? SNAKELING_MAX_HIT.magic : SNAKELING_MAX_HIT.melee);
    const sn = r.s().snakelings[0]!;
    while (r.engine.world.tick < sn.spawnTick + SNAKELING_LIFE - 1) tick(r);
    expect(r.engine.world.npc(sn.index)).toBeDefined();
    const died = tick(r);
    expect(died.tick).toBe(sn.spawnTick + SNAKELING_LIFE);
    run(r, 1);
    expect(r.engine.world.npc(sn.index)).toBeDefined();
    run(r, 1);
    expect(r.engine.world.npc(sn.index)).toBeUndefined();
  });

  it('a snakeling first attacks 3 ticks after it hatches; magic ones from up to 3 tiles (R)', () => {
    expect(SNAKELING_FIRST_ATTACK).toBe(3);
    expect(SNAKELING_MAGIC_RANGE).toBe(3);
  });

  it('a landing cloud sounds 1930 on its middle tile; the surfacing splash plays where he dived (R)', () => {
    const r = start();
    run(r, 14);
    const cloud = r.s().clouds[0]!;
    const land = r.engine.snapshot().sounds.find((x) => x.soundId === SOUND.cloudLand[0])!;
    expect(land.range).toBe(4);
    expect(land.tile).toMatchObject({ x: cloud.tile.x + 1, y: cloud.tile.y + 1 });
    run(r, 12);
    tick(r);
    const splash = r.engine.snapshot().sounds.find((x) => x.soundId === SOUND.emerge[0])!;
    expect(splash.tile).toMatchObject(SPOT_TILE.center);
  });

  it('every hit over 50 on him lands as 45-50 (W)', () => {
    const r = start();
    const z = zulrah(r)!;
    const ctl = r.inst().controller(z)!;
    const dmg = (n: number) => ctl.modifyIncoming!(z, { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: n }, r.ctx());
    expect(dmg(DAMAGE_CAP)).toBe(DAMAGE_CAP);
    expect(dmg(12)).toBe(12);
    for (let i = 0; i < 30; i++) {
      const d = dmg(99);
      expect(d).toBeGreaterThanOrEqual(CAP_REROLL.min);
      expect(d).toBeLessThanOrEqual(CAP_REROLL.max);
    }
  });

  it('diving carries his hitpoints to the next phase on a new npc', () => {
    const r = start();
    r.ctx().setNpcHp(zulrah(r)!, 321);
    const before = zulrah(r)!.index;
    run(r, 30);
    const z = zulrah(r)!;
    expect(z.index).not.toBe(before);
    expect(z.hp).toBe(321);
    expect(r.s().phase).toBe(1);
  });

  it('he is gone for the dive and back on the surfacing tick (R sink t66, emerge t69)', () => {
    const r = start();
    run(r, 26);
    expect(zulrah(r)).toBeUndefined();
    tick(r);
    expect(zulrah(r)).toBeDefined();
  });

  it('after the last phase a rotation starts again at its second phase; a fixed rotation repeats', () => {
    const r = start({ rotation: '3: Serp' });
    let guard = 0;
    while (r.s().phase < ROTATIONS[2]!.length - 1 && guard++ < 12) r.inst().practice!('next', r.ctx());
    expect(r.s().phase).toBe(ROTATIONS[2]!.length - 1);
    run(r, 80);
    expect(r.s().rotation).toBe(2);
    expect(r.s().phase).toBeGreaterThanOrEqual(1);
  });

  it('practice: the Jad phase and a restart', () => {
    const r = start({ rotation: '1: Crimson A' });
    r.inst().practice!('jad', r.ctx());
    expect(r.s().phase).toBe(ROTATIONS[0]!.findIndex((p) => p.jad));
    r.inst().practice!('start', r.ctx());
    expect(r.s().phase).toBe(0);
    expect(zulrah(r)!.hp).toBe(500);
  });

  it('shots leave from his mouth', () => {
    expect(mouthTile('center')).toEqual(T(2268, 3074));
    expect(mouthTile('west')).toEqual(T(2259, 3073));
    expect(mouthTile('east')).toEqual(T(2277, 3073));
    expect(mouthTile('south')).toEqual(T(2268, 3065));
  });

  it('every preset runs the fight to a kill', () => {
    zulrahEncounter.info.presets.forEach((p, i) => {
      const r = start({ rotation: '3: Serp' }, 1 + i, p);
      r.ctx().setNpcHp(zulrah(r)!, 40);
      let status: TickReport['status'] = 'running';
      for (let k = 0; k < 900 && status === 'running'; k++) {
        const z = zulrah(r);
        const busy = r.engine.world.player.interaction;
        status = tick(r, z && !busy ? [pk.attack(z.index)] : []).status;
      }
      expect(status, p.name).toBe('won');
      expect(r.s().stage).toBe('dead');
      expect(r.s().log.some((e) => e.what === 'death')).toBe(true);
    });
  });

  it('his death clears the snakelings and the clouds', () => {
    const r = start();
    jumpTo(r, 1);
    run(r, 40);
    expect(r.s().snakelings.length).toBeGreaterThan(0);
    const z = zulrah(r);
    if (z) r.ctx().damageNpc(z, z.hp, { kind: 'player', pid: 0 });
    run(r, 6);
    expect(r.s().clouds).toEqual([]);
    expect(r.engine.world.npcs.filter((n) => !n.dead)).toEqual([]);
  });

  it('registry entry: lobby npc, regions and assets agree', () => {
    expect(zulrahEncounter.info.lobbyNpcId).toBe(NPC.serpentine);
    expect(zulrahEncounter.assets({}).npcs).toContain(NPC.serpentine);
    expect(zulrahEncounter.assets({}).regions).toEqual([...REGIONS]);
    expect(zulrahEncounter.assets({}).locs).toEqual([11700]);
  });
});
