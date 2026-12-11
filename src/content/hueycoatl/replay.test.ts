// Replay check (docs/bosses/hueycoatl.md 9): two recorded kills re-run in the sim. The player is put on the tile
// they ended each recorded tick on, and every part dies on its recorded tick; the fight's own output (seqs, form
// changes, feathers, symbols, strikes, tail jumps, slams, wave hits, locs, messages, synths) must then fall on the
// recorded ticks. Rain styles and the symbols' random extras come from the sim's rng, so only their ticks are
// compared.

import { describe, expect, it } from 'vitest';
import type { Encounter, EncounterContext, Tile, WorldSnapshot } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { NPC, SHIELD_AT } from './data';
import type { HueycoatlInstance } from './fight';
import { GRID_KILL, SOLO_KILL, type RecordedKill } from './replay.fixture';
import { hueycoatlEncounter } from '.';

const WAVES = new Set([2977, 2978, 2979, 2980, 2981, 2982, 2983, 2984]);
const LAUNCH_SYNTHS = new Set([9652, 9671, 9607]);
const PHASE_SYNTHS = new Set([9664, 9602, 9609, 9678]);
const SHOTS = new Set([2969, 2972, 2975]);
const CASTS = new Set([2968, 2971, 2974]);
const MESSAGE_KEY: Record<string, string> = { shifts: 'open', 'shields itself': 'up', 'shield falls': 'down' };

interface Seen {
  seqs: [number, string, number][];
  forms: [number, number][];
  rain: number[];
  launches: [number, number, number, number][];
  symbols: [number, number][];
  /** Per cast: the player ended the third tick after it on one of the sim's symbol tiles. */
  symbolOn: [number, number][];
  struck: number[];
  tail: [number, string, number][];
  slams: number[];
  waveHits: [number, number][];
  locs: [number, number][];
  locanims: [number, number][];
  messages: [number, string][];
  launchSynths: number[];
  synths: [number, number][];
}

function replay(k: RecordedKill): Seen {
  let ctx!: EncounterContext;
  let inst!: HueycoatlInstance;
  let t0 = 0;
  const deaths = new Map(k.deaths.map(([t, i]) => [t, i]));
  const forms = new Map(k.forms.map(([t, id]) => [t, id]));
  const enc: Encounter = {
    ...hueycoatlEncounter,
    create: (c) => {
      ctx = c;
      inst = hueycoatlEncounter.create(c) as HueycoatlInstance;
      const tickStart = inst.onTickStart!.bind(inst);
      // The recorded kill's killing hits, landed before the boss's own turn of the tick: the game reads an npc's
      // hits first (S t1141: no slam on the knockout tick; G 3399 t791: no symbols on the tail's break tick). The
      // engine lands player hits after onTickStart (docs/bosses/hueycoatl.md "Needs from the engine").
      return Object.assign(inst, {
        onTickStart(c2: EncounterContext) {
          const r = c2.now - t0;
          const s = inst.state;
          const seg = deaths.get(r);
          if (seg !== undefined) c2.damageNpc(s.bodies[seg]!.npc, s.bodies[seg]!.npc.hp, { kind: 'player', pid: 0 });
          const to = forms.get(r);
          if (to === NPC.shielded) c2.damageNpc(s.head, s.head.hp - SHIELD_AT, { kind: 'player', pid: 0 });
          if (to === NPC.tailBroken) c2.damageNpc(s.tail!, s.tail!.hp, { kind: 'player', pid: 0 });
          if (to === NPC.defeated) c2.damageNpc(s.head, s.head.hp, { kind: 'player', pid: 0 });
          tickStart(c2);
        },
      });
    },
  };
  const engine = createEngine();
  const collision = createCollisionMap(1472, 3264, 64, 64);
  engine.start({ encounter: enc, options: { invincible: true }, loadout: loadout(), collision, items: createItemTables(), assets: NO_ASSETS, seed: 11 });
  t0 = ctx.now;
  const tiles = [...k.tiles];
  const tileAt = (r: number): Tile => {
    let cur = tiles[0]!;
    for (const t of tiles) if (t[0] <= r) cur = t;
    return { x: cur[1], y: cur[2], plane: 0 };
  };
  const seen: Seen = { seqs: [], forms: [], rain: [], launches: [], symbols: [], symbolOn: [], struck: [], tail: [], slams: [], waveHits: [], locs: [], locanims: [], messages: [], launchSynths: [], synths: [] };
  const projectiles = new Set<number>();
  const mapAnims = new Set<number>();
  let symbols = new Set<string>();
  let locIds = new Map<string, number>();
  const npcIds = new Map<number, number>();
  const locSeq = new Map<string, number>();
  for (let r = 1; r <= k.end; r++) {
    const placed = tileAt(r - 1);
    ctx.placePlayer(placed);
    ctx.healPlayer(99, false);
    const rep = engine.runTick([]);
    const snap: WorldSnapshot = engine.snapshot();
    const s = inst.state;
    for (const a of snap.actors) {
      if (a.kind !== 'npc' || a.npcId === undefined) continue;
      const idx = Number(String(a.key).replace(/\D/g, ''));
      const who = idx === s.head.index ? 'head' : s.tail && idx === s.tail.index ? 'tail' : null;
      if (!who) continue;
      if (npcIds.has(idx) && npcIds.get(idx) !== a.npcId) seen.forms.push([r, a.npcId]);
      npcIds.set(idx, a.npcId);
      if (a.actionSeq && a.actionSeq.startCycle === snap.cycleBase) seen.seqs.push([r, who, a.actionSeq.seqId]);
      if (who === 'head') for (const sp of a.spotAnims) if (CASTS.has(sp.spotAnimId) && sp.startCycle === snap.cycleBase) seen.rain.push(r);
    }
    for (const p of snap.projectiles) {
      if (projectiles.has(p.id) || !SHOTS.has(p.spotAnimId)) continue;
      projectiles.add(p.id);
      seen.launches.push([r, p.sourceTile.x - placed.x, p.sourceTile.y - placed.y, p.endCycle - p.startCycle]);
    }
    for (const m of snap.mapAnims) {
      if (mapAnims.has(m.id)) continue;
      mapAnims.add(m.id);
      if (WAVES.has(m.spotAnimId) && m.startCycle === snap.cycleBase + 30) seen.slams.push(r);
      if (m.spotAnimId >= 2993 && m.spotAnimId <= 3000) seen.waveHits.push([r, m.spotAnimId]);
    }
    const now = new Set<string>();
    const ids = new Map<string, number>();
    for (const l of snap.locs ?? []) {
      const key = `${l.tile.x},${l.tile.y}`;
      ids.set(key, l.id);
      if (l.id === 55209) now.add(key);
      else if (locIds.get(key) !== l.id && [55242, 55245, 55207].includes(l.id)) seen.locs.push([r, l.id]);
      if (l.seq && l.seq.startCycle === snap.cycleBase && locSeq.get(key) !== l.seq.startCycle) {
        locSeq.set(key, l.seq.startCycle);
        seen.locanims.push([r, l.seq.seqId]);
      }
    }
    const added = [...now].filter((x) => !symbols.has(x));
    if (added.length > 0) {
      seen.symbols.push([r, now.has(`${placed.x},${placed.y}`) ? 1 : 0]);
      const s3 = tileAt(r + 3);
      seen.symbolOn.push([r, now.has(`${s3.x},${s3.y}`) ? 1 : 0]);
    }
    symbols = now;
    locIds = ids;
    for (const e of rep.events) if (e.kind === 'hit' && e.target.kind === 'player' && e.label === 'Hueycoatl lightning') seen.struck.push(r);
    for (const line of snap.chat) {
      for (const [frag, key] of Object.entries(MESSAGE_KEY)) if (line.text.includes(frag)) seen.messages.push([r, key]);
    }
    for (const so of snap.sounds) {
      if (so.tile) continue;
      if (LAUNCH_SYNTHS.has(so.soundId) && !PHASE_SYNTHS.has(so.soundId)) seen.launchSynths.push(r);
      if (PHASE_SYNTHS.has(so.soundId)) seen.synths.push([r, so.soundId]);
    }
    const tail = s.tail;
    if (tail) {
      const last = seen.tail.filter((x) => x[1] !== 'add').at(-1);
      if (!seen.tail.length) seen.tail.push([r, 'add', tail.tile.x]);
      else if ((last ? last[2] : seen.tail[0]![2]) !== tail.tile.x) seen.tail.push([r, 'jump', tail.tile.x]);
    }
    if (rep.status !== 'running') break;
  }
  return seen;
}

/** Things the recording has before the first tick the sim runs (its tick 0 is the fight start). */
const from1 = <T extends readonly unknown[]>(xs: readonly T[]): T[] => xs.filter((x) => (x[0] as number) >= 1);

describe.each([SOLO_KILL, GRID_KILL])('The Hueycoatl replay check: $recording', (k) => {
  const got = replay(k);
  const recordedSymbols = k.symbols.map(([t, , onPlayer]) => [t, onPlayer]);

  it('head and tail seqs, by tick (rain seqs by tick only: their style is the rng)', () => {
    const attack = new Set([11669, 11670, 11671, 11673, 11674, 11675]);
    const norm = (xs: readonly (readonly [number, string, number])[]) => xs.map(([t, w, id]) => `${t} ${w} ${attack.has(id) ? 'attack' : id}`).sort();
    expect(norm(got.seqs)).toEqual(norm(from1(k.seqs)));
  });

  it('form changes keep the same npcs and fall on the recorded ticks', () => {
    expect(got.forms).toEqual(from1(k.forms));
  });

  it('rain fire: attack ticks, launch ticks, flights and the body phase start tile', () => {
    expect(got.rain).toEqual(k.rain.map(([t]) => t));
    const open = Math.max(...k.deaths.map(([t]) => t));
    const norm = (xs: readonly (readonly number[])[]) => xs.map(([t, dx, dy, et]) => (t! < open ? [t, dx, dy, et] : [t, et]));
    expect(norm(got.launches)).toEqual(norm(k.launches.map(([t, , dx, dy, et]) => [t, dx, dy, et])));
    expect(got.launchSynths).toEqual(k.launches.map(([t]) => t));
  });

  it('glowing symbols: cast ticks, the player tile in each, and who gets struck', () => {
    expect(got.symbols).toEqual(recordedSymbols);
    // Recorded: struck exactly when the player ended the third tick on a symbol.
    expect(k.symbols.every(([, , , on, struck]) => on === struck)).toBe(true);
    // Sim: the same rule on its own symbol tiles (its random extras differ from the recording's).
    const on = new Map(got.symbolOn);
    expect(got.struck).toEqual(got.symbols.filter(([t]) => on.get(t) === 1).map(([t]) => t + 4));
  });

  it('the tail: where and when it comes up, its slams and the wave hits on the player', () => {
    expect(got.tail).toEqual(k.tail);
    expect(got.slams).toEqual(k.slams.map(([t]) => t));
    expect(got.waveHits).toEqual(k.waveHits);
  });

  it('locs, loc anims, messages and the phase synths', () => {
    expect(got.locs).toEqual(k.locs);
    // G's first segment dies while the barrier is still its respawn loc 55208 (t1479-1488), which takes no anim.
    const respawning = k.name === 'grid' ? k.deaths[0]![0] : -1;
    const kept = got.locanims.filter(([t, id]) => !(t === respawning && id === 11706));
    expect(kept.map(String).sort()).toEqual(k.locanims.map(String).sort());
    // G (rev 235) logs the path and shield-up messages a tick after their tick of effect; S (rev 239) on it.
    const late = k.name === 'grid' ? new Set(['open', 'up']) : new Set<string>();
    expect(got.messages).toEqual(k.messages.map(([t, m]) => [late.has(m) ? t - 1 : t, m]));
    expect(got.synths).toEqual(k.synths.filter(([, id]) => PHASE_SYNTHS.has(id)));
  });
});
