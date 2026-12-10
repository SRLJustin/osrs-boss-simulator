// Replay check (docs/bosses/sarachnis.md 8): two recorded kills re-run on the engine with the recorded player tiles,
// web ticks and corners, and spawn ticks and tiles as inputs; her tiles, attack ticks and kinds, projectile end
// cycles and sounds, the magic spawn's casts and the melee spawns' bites must match the transcript tick for tick.

import { describe, expect, it } from 'vitest';
import type { Tile } from '../../shared';
import { CORNERS, FLIGHT, NPC, SOUND, SPOT } from './data';
import { SPAWNS_OPTION } from './fight';
import { KILLS, type RecordedKill } from './replay.fixture';
import { noWeb, runN, start } from './testutil';

const tiles = (s: string): Tile[] => s.split(';').map((p) => {
  const [x, y] = p.split(',').map(Number);
  return { x: x!, y: y!, plane: 0 };
});
const key = (t: Tile) => `${t.x},${t.y}`;
const KIND = { melee: 'M', ranged: 'R', web: 'W' } as const;

function replay(k: RecordedKill) {
  const player = tiles(k.player);
  const boss = tiles(k.boss);
  const r = start({ [SPAWNS_OPTION]: false });
  noWeb(r);
  const webs = new Set(k.acts.filter((a) => a[1] === 'W').map((a) => a[0]));
  const spawnAt = new Map<number, (readonly [number, number, number, number])[]>();
  for (const s of k.spawns) spawnAt.set(s[0], [...(spawnAt.get(s[0]) ?? []), s]);
  const got = { boss: [] as string[], acts: [] as [number, string, number][], sounds: [] as [number, number][], bolts: [] as [number, number][], bites: [] as number[] };
  for (let i = 1; i < k.death; i++) {
    r.ctx().placePlayer(player[i]!);
    // A spawn the player killed on tick i: dead before that tick's npc turn.
    for (const d of k.kills.filter((x) => x[0] === i)) {
      const m = r.s().spawns.filter((x) => !x.dead && x.spawn.npcId === d[1])
        .sort((a, b) => Math.hypot(a.tile.x - d[2], a.tile.y - d[3]) - Math.hypot(b.tile.x - d[2], b.tile.y - d[3]))[0]!;
      r.ctx().damageNpc(m, m.hp, { kind: 'player', pid: 0 });
    }
    if (webs.has(i)) r.inst().practice!('web', r.ctx());
    runN(r, 1);
    const snap = r.engine.snapshot();
    if (webs.has(i)) {
      // The corner she ran to in the recording (the rng picks one of three in the fight).
      const to = boss.slice(i + 1).find((t) => key(t) !== key(boss[i]!) && CORNERS.some((c) => key(c) === key(t)))!;
      r.s().runTo = { ...to };
      noWeb(r);
    }
    const wave = spawnAt.get(i);
    if (wave) {
      r.inst().practice!('spawns', r.ctx());
      for (const s of wave) {
        const fresh = r.s().spawns.slice(-2).find((m) => m.spawn.npcId === s[1])!;
        r.ctx().moveNpc(fresh, { x: s[2], y: s[3], plane: 0 }, 'teleport');
      }
    }
    got.boss.push(key(r.boss.tile));
    for (const a of r.s().attacks.filter((x) => x.tick === i)) {
      const p = snap.projectiles.find((q) => q.spotAnimId === (a.kind === 'web' ? SPOT.web : a.kind === 'ranged' ? SPOT.barb : SPOT.bolt)
        && q.source === snap.actors.find((x) => x.kind === 'npc' && x.npcId === (a.who === r.boss.index ? NPC.sarachnis : NPC.mageSpawn)
          && x.key === `n${a.who}`)?.key);
      const end = p ? p.endCycle - p.startCycle + FLIGHT.start : 0;
      if (a.who === r.boss.index) got.acts.push([i, KIND[a.kind as keyof typeof KIND], end]);
      else if (a.kind === 'bolt') got.bolts.push([i, end]);
      else got.bites.push(i);
    }
    for (const s of snap.sounds) if (s.soundId === SOUND.melee || s.soundId === SOUND.ranged) got.sounds.push([i, s.soundId]);
  }
  return got;
}

describe('Sarachnis: replay check against two recorded kills', () => {
  for (const k of KILLS) {
    it(`${k.source} from tick ${k.from}: her tiles, attacks, flights and sounds, and the magic spawn's casts`, () => {
      const got = replay(k);
      const want = tiles(k.boss).slice(1, k.death).map(key);
      expect(got.boss).toEqual(want);
      const before = <T extends readonly unknown[]>(xs: readonly T[]) => xs.filter((x) => (x[0] as number) < k.death);
      expect(got.acts).toEqual(before(k.acts));
      expect(got.sounds).toEqual(before(k.sounds));
      expect(got.bolts).toEqual(before(k.bolts).map((b) => [b[0], b[1]]));
      // Bites until a melee spawn stands on the player: its step off is random (UNVERIFIED rule).
      const until = Math.min(k.death, k.spawnUnder);
      expect(got.bites.filter((t) => t < until)).toEqual(k.bites.filter((t) => t < until));
    });
  }
});
