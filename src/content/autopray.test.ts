// Auto pray on every encounter (src/engine/autopray.ts): driven only by the prayer overlay items, it blocks a whole
// fight's prayable hits. A hit is prayable when its style has a protection prayer and the overlay counted that
// prayer to the hit's tick; hits while the game locks protection prayers (a refused click) are not.

import { describe, expect, it } from 'vitest';
import { AUTO_PRAY_OPTION, protectionFor, type Encounter, type EncounterContext, type EncounterInstance, type EncounterOptions, type HitSpec, type InputPacket } from '../shared';
import { createCollisionMap, createEngine, createItemTables } from '../engine';
import { bossAlive, createAutoPray } from '../engine/autopray';
import { createRng } from '../engine/rng';
import { NO_ASSETS } from '../engine/state';
import { loadout } from '../engine/enginetest';
import { jadEncounter } from './jad';
import { ocellusEncounter } from './ocellus';
import { room } from './ocellus/testutil';
import { olmEncounter } from './olm';
import { solEncounter } from './sol';
import { verzikEncounter } from './verzik';
import { wardensEncounter } from './wardens';
import { xarpusEncounter } from './xarpus';
import { zukEncounter } from './zuk';

function defaults(enc: Encounter): EncounterOptions {
  return Object.fromEntries(enc.info.options.map((o) => [o.id, o.default])) as EncounterOptions;
}

function openMap(enc: Encounter) {
  const r = enc.regions({})[0]!;
  return createCollisionMap((r >> 8) * 64 - 64, (r & 255) * 64 - 64, 192, 192);
}

interface Tally {
  /** Prayable hits: protectable style, its prayer shown counted to the hit, no lockout. */
  readonly prayable: number;
  readonly missed: string[];
  /** Protectable hits the overlay never showed a prayer for. */
  readonly unshown: string[];
}

/** A fight with the player standing still and auto pray clicking (a click after tick T's snapshot applies on T+1). */
function fight(enc: Encounter, options: EncounterOptions, ticks: number, practice: Record<number, string> = {}, seed = 1, auto = true): Tally {
  let ctx!: EncounterContext;
  let inst!: EncounterInstance;
  /** Prayer tick of each queued hit on the player, by splat tick, label and style (the engine has one ctx). */
  const queued: { key: string; prayerTick: number }[] = [];
  const wrapped: Encounter = {
    ...enc,
    create: (c) => {
      ctx = c;
      const note = (h: HitSpec): void => void (h.target.kind === 'player' && queued.push({ key: `${h.applyTick}|${h.label}|${h.style}`, prayerTick: h.prayerTick }));
      const [q, qIf] = [c.queueHit.bind(c), c.queueHitIf.bind(c)];
      Object.assign(c, { queueHit: (h: HitSpec) => (note(h), q(h)), queueHitIf: (h: HitSpec, f: () => boolean) => (note(h), qIf(h, f)) });
      return (inst = enc.create(c));
    },
  };
  const engine = createEngine();
  const collision = enc === ocellusEncounter ? room() : openMap(enc);
  engine.start({ encounter: wrapped, options: { ...defaults(enc), [AUTO_PRAY_OPTION]: auto, ...options }, loadout: loadout(), collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const ap = createAutoPray(createRng((seed ^ 0x9a7e) >>> 0));
  /** `prayer@tick` the overlay counted to. */
  const shown = new Set<string>();
  /** Last tick a click on each prayer was refused (the game's protection prayer lock). */
  const locked = new Map<string, number>();
  let packets: InputPacket[] = [];
  const out = { prayable: 0, missed: [] as string[], unshown: [] as string[] };
  for (let t = 1; t <= ticks; t++) {
    if (practice[t]) inst.practice?.(practice[t]!, ctx);
    const r = engine.runTick(packets);
    packets = [];
    for (const x of r.refused) if (x.packet.kind === 'prayer') locked.set(x.packet.prayer, r.tick);
    const snap = engine.snapshot();
    const overlay = snap.overlay ?? [];
    for (const o of overlay) if (o.kind === 'prayer') shown.add(`${o.prayer}@${snap.tick + o.ticks}`);
    for (const e of r.events) {
      if (e.kind !== 'hit' || e.target.kind !== 'player') continue;
      const prot = protectionFor(e.style);
      if (!prot) continue;
      const what = `${e.tick} ${e.label}`;
      const i = queued.findIndex((q) => q.key === `${e.tick}|${e.label}|${e.style}`);
      expect(i, what).toBeGreaterThanOrEqual(0);
      const prayerTick = queued.splice(i, 1)[0]!.prayerTick;
      if (!shown.has(`${prot}@${prayerTick}`)) out.unshown.push(what);
      else if ((locked.get(prot) ?? -99) >= prayerTick - 3) continue;
      else {
        out.prayable++;
        if (e.prayed !== prot) out.missed.push(what);
      }
    }
    if (!auto) continue;
    const c = ap.decide(snap.tick, overlay, [...engine.world.player.prayers], bossAlive(engine.world));
    if (c && engine.world.player.prayers.has(c.prayer) !== c.on) packets = [{ kind: 'prayer', prayer: c.prayer, t, frameId: 0 }];
  }
  return out;
}

/** With auto pray every prayable hit is prayed; without it (the same fight, no clicks) some are not. */
function check(enc: Encounter, options: EncounterOptions, ticks: number, practice: Record<number, string> = {}): void {
  for (const seed of [1, 2]) {
    const on = fight(enc, options, ticks, practice, seed);
    expect(on.missed, `seed ${seed}`).toEqual([]);
    expect(on.prayable).toBeGreaterThan(0);
    expect(fight(enc, options, ticks, practice, seed, false).missed.length).toBeGreaterThan(0);
  }
}

describe('auto pray blocks every prayable hit', () => {
  it('Jad', () => check(jadEncounter, {}, 400, { 60: 'spawnHealers' }));
  // The overlay counts one attack at a time: a wave ranger landing beside a mager is never shown.
  it('Zuk', () => check(zukEncounter, {}, 600));
  it('Ocellus P1', () => check(ocellusEncounter, {}, 400, { 30: 'forceMiddle' }));
  it('Ocellus P4', () => check(ocellusEncounter, { phase: 'Phase 4' }, 400));
  // Exact flicks on each triple hit, dropped between them (on early is punished).
  it('Sol', () => check(solEncounter, {}, 460, { 40: 'phase1', 120: 'phase2', 200: 'phase3', 280: 'phase4', 360: 'phase5' }));
  it('Verzik P2', () => check(verzikEncounter, { phase: 'Phase 2' }, 300));
  // Her P3 melee is not in her prayer helper, so it is never shown.
  it('Verzik P3', () => check(verzikEncounter, { phase: 'Phase 3' }, 300));
  // Lightning's protection prayer lock is not prayable (the refused clicks are skipped).
  it('Olm', () => check(olmEncounter, {}, 600));
  // The warden's own attacks are typeless; the phantoms' (Zebak's rock, Akkha's shot) are prayed.
  it('Wardens P4 Tumeken', () => check(wardensEncounter, { stage: 'Phase 4' }, 300));
  it('Wardens P4 Elidinis', () => check(wardensEncounter, { stage: 'Phase 4', warden: 'Elidinis' }, 300));
  it('Wardens whole fight', () => check(wardensEncounter, {}, 400, { 20: 'siphons', 70: 'siphons', 120: 'siphons', 200: 'enrage' }));
  // Every Xarpus hit (acid, splash, poison) is typeless: nothing to pray.
  it('Xarpus', () => {
    for (const seed of [1, 2]) expect(fight(xarpusEncounter, {}, 400, { 120: 'p2', 280: 'p3' }, seed)).toEqual({ prayable: 0, missed: [], unshown: [] });
  });
});
