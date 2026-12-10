// Replay check (docs/bosses/xarth.md 8): two recorded fights (recorded.ts) driven through the sim with the recorded
// player's tiles and protection prayer each tick and the recorded corpse kills and freezes; the fight's emits are
// compared tick for tick with the recording: his attack seqs, the projectiles at the player, the player's hitsplat
// ticks, corpse absorbs, the impact spots and the burn after each blast.

import { describe, expect, it } from 'vitest';
import type { ActorRef, Encounter, EncounterContext, InputPacket, Prayer, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import { NPC, SPOT, tile } from './data';
import { createFight, type Corpse, type XarthInstance } from './fight';
import { SOLO_PRACTICE, TEAM_KILL, type Recorded } from './recorded';
import { xarthEncounter } from '.';

const PRAYERS: Record<string, Prayer | null> = { magic: 'protect_from_magic', missiles: 'protect_from_missiles', melee: 'protect_from_melee', none: null };

interface Sim {
  seqs: [number, number][];
  atMe: [number, number][];
  hits: number[];
  burns: [number, number][];
  absorbs: number[];
  spots: [number, number][];
}

/** Runs the fight for `rec` up to offset `until` (offsets from the boss's first turn = the challenge start). */
function replay(rec: Recorded, until: number, noFires = false, seed = 1): Sim {
  const out: Sim = { seqs: [], atMe: [], hits: [], burns: [], absorbs: [], spots: [] };
  let inst!: XarthInstance;
  let ctx!: EncounterContext;
  let start = 0;
  let bossIndex = -1;
  const isBoss = (a: ActorRef): boolean => a.kind === 'npc' && a.index === bossIndex;
  const spy = (c: EncounterContext): EncounterContext => {
    const hooks: Partial<EncounterContext> = {
      playSeq: (a, id, d) => (isBoss(a) && out.seqs.push([c.now - start, id]), c.playSeq(a, id, d)),
      projectile: (p) => (p.target.kind === 'player' && out.atMe.push([c.now - start, p.spotAnimId]), c.projectile(p)),
      spotAnim: (a, id, h, d) => (a.kind === 'player' && out.spots.push([c.now - start, id]), c.spotAnim(a, id, h, d)),
    };
    return new Proxy(c, { get: (t, k) => (k in hooks ? hooks[k as keyof EncounterContext] : Reflect.get(t, k)) });
  };
  const enc: Encounter = { ...xarthEncounter, create: (c) => ((ctx = c), (inst = createFight(spy(c)))) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true }, loadout: loadout(), collision: createCollisionMap(65 * 64, 86 * 64, 64, 64),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  bossIndex = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!.index;
  const tileAt = (o: number): Tile => {
    let t = rec.TILES[0]!;
    for (const x of rec.TILES) if (x[0] <= o) t = x;
    return tile(t[1], t[2]);
  };
  const prayerAt = (o: number): Prayer | null => {
    let p: Prayer | null = null;
    for (const x of rec.PRAYER) if (x[0] <= o) p = PRAYERS[x[1]]!;
    return p;
  };
  // The first tick is the boss's first turn: offset 0.
  engine.runTick([]);
  start = inst.state.startTick;
  const order: Corpse[] = [];
  for (let o = engine.world.tick - start + 1; o <= until; o++) {
    const packets: InputPacket[] = [];
    // A prayer click is on from the next tick: click one tick ahead of the recorded change.
    const want = prayerAt(o + 1);
    const on = [...engine.world.player.prayers].find((x) => x.startsWith('protect_')) ?? null;
    if (on !== want) packets.push(pk.pray((want ?? on)!));
    (engine.world.player.skills.hitpoints as { current: number }).current = 99;
    // The npc phase of tick o sees where the player ended tick o - 1.
    const at = tileAt(o - 1);
    if (engine.world.player.tile.x !== at.x || engine.world.player.tile.y !== at.y) ctx.placePlayer(at);
    // Corpses in rise order, frozen or killed as the recorded ones were.
    for (const k of inst.state.corpses) {
      // By the corpse record: npc indexes are reused.
      if (!order.includes(k)) order.push(k);
      const rc = rec.CORPSES[order.indexOf(k)];
      if (!rc) continue;
      const [, absorbed, died] = rc;
      if (died >= 0) k.frozenUntil = start + died;
      else if (absorbed >= 0) k.frozenUntil = start + absorbed - 2;
      const npc = engine.world.npc(k.npc.index);
      if (died >= 0 && o === died && npc && !npc.dead) ctx.damageNpc(npc, npc.hp, { kind: 'player', pid: 0 });
    }
    if (noFires) inst.state.fires.clear();
    const rep = engine.runTick(packets);
    for (const e of rep.events) {
      if (e.kind !== 'hit' || e.target.kind !== 'player') continue;
      if (e.label === 'Burn') out.burns.push([o, e.damage]);
      else if (e.label.startsWith('Xarth')) out.hits.push(o);
    }
  }
  for (const l of inst.state.log) if (l.what === 'absorb' && l.tick - start <= until) out.absorbs.push(l.tick - start);
  return out;
}

const upTo = <T extends readonly [number, ...unknown[]]>(xs: readonly T[], until: number): T[] => xs.filter((x) => x[0] <= until);

describe('Xarth replay check: the solo practice run (replays/bosses/tfa/OSRS-TFA-Played-Xarth-Practice.bin)', () => {
  const rec = SOLO_PRACTICE;
  const until = rec.end - 4;
  const sim = replay(rec, until);

  it('his attack seqs match the recording tick for tick, phase 1 and all of phase 2', () => {
    expect(sim.seqs).toEqual(upTo(rec.SEQS, until).map((x) => [...x]));
  });

  it('the projectiles at the player match (fireballs, ranged shots)', () => {
    expect(sim.atMe).toEqual(upTo(rec.AT_ME, until).map((x) => [...x]));
  });

  it('the player is hit on the recorded ticks (bind tiles aside: one of them is random)', () => {
    const recorded = rec.HITS.filter((t) => t <= until);
    expect(sim.hits.filter((t) => !recorded.includes(t))).toEqual([]);
    expect(recorded.filter((t) => !sim.hits.includes(t))).toEqual([]);
  });

  it('corpses are absorbed on the recorded ticks', () => {
    expect(sim.absorbs).toEqual(rec.CORPSES.filter((c) => c[1] >= 0 && c[1] <= until).map((c) => c[1]).sort((a, b) => a - b));
  });

  it('the burn after each phase 2 blast matches tick and value (the fires, random tiles, left out)', () => {
    const cold = replay(rec, until, true);
    const blasts = rec.SEQS.filter((s) => s[1] === 14989 && s[0] > rec.phase2 && s[0] + 23 <= until).map((s) => s[0] + 3);
    expect(blasts.length).toBe(5);
    const window = (bs: readonly (readonly [number, number])[], hit: number) => bs.filter((b) => b[0] > hit && b[0] <= hit + 20).map((b) => [...b]);
    for (const hit of blasts) {
      expect(window(rec.BURNS, hit)).toEqual([4, 8, 12, 16, 20].map((d) => [hit + d, 3]));
      expect(window(cold.burns, hit)).toEqual(window(rec.BURNS, hit));
    }
  });

  it('the impact spots land on the hit ticks, never with the cast', () => {
    const fb = sim.spots.filter((s) => s[1] === SPOT.fireballHit).map((s) => s[0]);
    const casts = rec.AT_ME.filter((a) => a[1] === SPOT.fireball).map((a) => a[0]);
    for (const t of fb) expect(casts).toContain(t - 3);
    const rg = sim.spots.filter((s) => s[1] === SPOT.rangedHit).map((s) => s[0]);
    const shots = rec.AT_ME.filter((a) => a[1] === SPOT.ranged).map((a) => a[0]);
    for (const t of rg) expect(shots).toContain(t - 4);
  });
});

describe('Xarth replay check: a team kill (replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-01.bin)', () => {
  const rec = TEAM_KILL;
  // Solo in the sim: phase 2 throws one corpse a cycle where this team of 6 saw three, so the check ends with the
  // opening ranged pair of phase 2.
  const until = rec.phase2 + 11;
  const sim = replay(rec, until);

  it('his attack seqs match through phase 1 and the opening of phase 2', () => {
    expect(sim.seqs).toEqual(upTo(rec.SEQS, until).map((x) => [...x]));
  });

  it('the recorded player is hit by exactly the blasts the recording shows (sheltered from all three)', () => {
    const blastHits = rec.SEQS.filter((s) => s[1] === 14989 && s[0] + 3 <= until).map((s) => s[0] + 3);
    for (const t of blastHits) expect(sim.hits.includes(t)).toBe(rec.HITS.includes(t));
  });
});
