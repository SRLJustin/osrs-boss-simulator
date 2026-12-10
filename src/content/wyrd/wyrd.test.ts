// The Wyrd on the real engine over the ruin's floor (docs/bosses/wyrd.md): each recorded timing in data.ts pinned
// (opening, punch / tantrum cadence, knockback, screech after the second punch, slams, bloody screech, the end), a
// full fight to the end with each preset, a death with Invincible off and the asset manifest.

import { describe, expect, it } from 'vitest';
import { type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Prayer, type Tile, type TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  BLOODY_HP, BOSS_START, BURST, END_DESPAWN, END_HP, FIRST_ATTACK, FIRST_CHASE, HOLDER_LIFE, NPC, PLAYER_START, POOL_LOC, PUNCH_GAP,
  PUNCH_AFTER_PUNCH, PUNCH_PRAYED, REGION, ROOM, ROOM_TOP, ROOM_X, SCREECH_AFTER_PUNCH, SCREECH_CAST, SEQ, SIZE, SLAM_AFTER, SLAM_SECOND,
  SOUND, SPOT, TANTRUM_GAP, TANTRUM_MAX, WAVE_DAMAGE, WAVE_FIRST,
} from './data';
import { createFight, type WyrdInstance } from './fight';
import { wyrdEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const room = () => collisionFromMask(ROOM, ROOM_X, ROOM_TOP - ROOM.length + 1);

interface Opts { prayers?: Prayer[]; invincible?: boolean; seed?: number; lo?: Loadout }
function start(o: Opts = {}) {
  let inst!: WyrdInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...wyrdEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: o.invincible ?? true, quickPrayersOn: (o.prayers ?? []).length > 0 },
    loadout: o.lo ?? loadout({ quickPrayers: o.prayers ?? [] }), collision: room(), items: createItemTables(), assets: NO_ASSETS,
    seed: o.seed ?? 1,
  });
  const heal = () => {
    (engine.world.player.skills.hitpoints as { current: number }).current = 99;
    (engine.world.player as { prayerPoints: number }).prayerPoints = 99;
  };
  return { engine, s: () => inst.state, inst: () => inst, ctx: () => ctx, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, before?: (tick: number) => InputPacket[] | void, heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    const p = before?.(r.engine.world.tick + 1);
    out.push(r.engine.runTick(p ?? []));
  }
  return out;
}
const hits = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const bossTile = (r: Run) => r.s().boss.tile;
/** Keep the player `d` tiles east or west of his footprint, switching sides every `every` ticks: he never covers them. */
const kite = (r: Run, d: number, every: number) => (tick: number) => {
  const b = bossTile(r);
  const east = Math.floor(tick / every) % 2 === 0;
  const x = east ? Math.min(b.x + SIZE - 1 + d, 2984) : Math.max(b.x - d, 2966);
  r.ctx().placePlayer(T(x, 7455));
};

describe('Wyrd: spawn (data.ts)', () => {
  it('3x3 with 1100 hp on his recorded tile, the player west of him, Veliaf and Vanescula in the ruin', () => {
    const r = start();
    const b = r.s().boss;
    expect([b.spawn.npcId, b.spawn.size, b.maxHp, b.spawn.combatLevel]).toEqual([NPC.wyrd, 3, 1100, 564]);
    expect(b.tile).toEqual(BOSS_START);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const ids = r.engine.world.npcs.map((n) => n.spawn.npcId);
    expect(ids).toContain(NPC.veliaf);
    expect(ids).toContain(NPC.vanescula);
    expect(wyrdEncounter.regions({})).toEqual([REGION]);
  });

  it('stands two ticks, walks from the third and opens with a punch (R: walks t+3, punch t+7)', () => {
    const r = start();
    const tiles: Tile[] = [];
    runN(r, 12, () => void tiles.push(bossTile(r)));
    tiles.push(bossTile(r));
    // tiles[i] = his tile before tick i + 1 ran.
    expect(tiles[FIRST_CHASE - 1]).toEqual(BOSS_START);
    expect(tiles[FIRST_CHASE]!.x).toBe(BOSS_START.x - 1);
    const first = r.s().attacks[0]!;
    expect(first.kind).toBe('punch');
    // The player stands still at (2968, 7455): three steps west, a wait beside them, a step onto them and the punch.
    expect(first.tick).toBe(FIRST_ATTACK);
  });
});

describe('Wyrd: punch and knockback', () => {
  it('a punch knocks the player one tile away from his centre and lands a tick later', () => {
    const r = start();
    const rs = runN(r, 8);
    const a = r.s().attacks[0]!;
    expect(a.kind).toBe('punch');
    // His centre before the step was (2970, 7456); the player at (2968, 7455): pushed west.
    expect(r.engine.world.player.tile).toEqual(T(2967, 7455));
    const h = hits(rs, 'Wyrd punch');
    expect(h.map((x) => x.tick)).toEqual([a.tick + 1]);
  });

  it('Protect from Melee leaves 0..5 chip; punches come no sooner than PUNCH_GAP', () => {
    const r = start({ prayers: ['protect_from_melee'], seed: 4 });
    const rs = runN(r, 200);
    const a = r.s().attacks.filter((x) => x.kind === 'punch');
    expect(a.length).toBeGreaterThan(8);
    const d = hits(rs, 'Wyrd punch').map((h) => h.damage);
    expect(Math.max(...d)).toBeLessThanOrEqual(PUNCH_PRAYED.maxHit);
    const all = r.s().attacks;
    for (let i = 1; i < all.length; i++) if (all[i]!.kind === 'punch') expect(all[i]!.tick - all[i - 1]!.tick).toBeGreaterThanOrEqual(PUNCH_GAP);
  });
});

describe('Wyrd: tantrum', () => {
  it('out of his reach: tantrum gfx on him and the player, its sound, a hit a tick later through Protect from Melee', () => {
    const r = start({ prayers: ['protect_from_melee'], seed: 2 });
    const rs: TickReport[] = [];
    const snaps: ReturnType<typeof r.engine.snapshot>[] = [];
    // Let him open (a punch), then keep away.
    rs.push(...runN(r, 8));
    for (let i = 0; i < 150; i++) {
      r.heal();
      kite(r, 4, 6)(r.engine.world.tick + 1);
      rs.push(r.engine.runTick([]));
      snaps.push(r.engine.snapshot());
    }
    const a = r.s().attacks;
    const tantrums = a.filter((x) => x.kind === 'tantrum');
    expect(tantrums.length).toBeGreaterThan(5);
    for (let i = 1; i < a.length; i++) {
      if (a[i]!.kind === 'tantrum' && (a[i - 1]!.kind === 'tantrum' || a[i - 1]!.kind === 'punch')) {
        expect(a[i]!.tick - a[i - 1]!.tick).toBeGreaterThanOrEqual(TANTRUM_GAP);
      }
    }
    const h = hits(rs, 'Wyrd tantrum');
    expect(h.length).toBe(tantrums.length);
    for (const x of tantrums) expect(h.some((y) => y.tick === x.tick + 1)).toBe(true);
    expect(h.some((y) => y.damage > 0)).toBe(true);
    expect(Math.max(...h.map((y) => y.damage))).toBeLessThanOrEqual(TANTRUM_MAX);
    const t0 = tantrums[0]!.tick;
    const snap = snaps.find((x) => x.tick === t0)!;
    const spots = snap.actors.flatMap((x) => x.spotAnims.map((sp) => sp.spotAnimId));
    expect(spots).toContain(SPOT.tantrum);
    expect(spots).toContain(SPOT.tantrumImpact);
    expect(snap.sounds.map((x) => x.soundId)).toContain(SOUND.tantrum);
  });

  it('after a tantrum he stands one tick, then chases (R: idle, idle, walk)', () => {
    const r = start({ seed: 2 });
    runN(r, 8);
    const tiles = new Map<number, Tile>();
    for (let i = 0; i < 120; i++) {
      kite(r, 4, 6)(r.engine.world.tick + 1);
      r.heal();
      r.engine.runTick([]);
      tiles.set(r.engine.world.tick, bossTile(r));
    }
    const t = r.s().attacks.filter((x) => x.kind === 'tantrum').map((x) => x.tick);
    expect(t.length).toBeGreaterThan(3);
    for (const a of t.slice(0, -1)) {
      expect(tiles.get(a + 1)).toEqual(tiles.get(a));
    }
  });
});

describe('Wyrd: screech', () => {
  it('comes 5 ticks after the second punch; two waves at +3 / +4 hit only with an overhead on, draining half', () => {
    const r = start({ prayers: ['protect_from_melee'], seed: 4 });
    const rs = runN(r, 60);
    const a = r.s().attacks;
    const i = a.findIndex((x) => x.kind === 'screech');
    expect(i).toBeGreaterThan(1);
    const punches = a.slice(0, i).filter((x) => x.kind === 'punch');
    expect(punches.length).toBe(2);
    const sc = a[i]!;
    expect(sc.tick).toBe(punches[1]!.tick + SCREECH_AFTER_PUNCH);
    expect(sc.waves).toBe(2);
    const w = hits(rs, 'Wyrd screech').filter((x) => x.tick > sc.tick && x.tick <= sc.tick + 5);
    expect(w.map((x) => x.tick)).toEqual([sc.tick + WAVE_FIRST, sc.tick + WAVE_FIRST + 1]);
    for (const x of w) {
      expect(x.damage).toBeGreaterThanOrEqual(WAVE_DAMAGE.min);
      expect(x.damage).toBeLessThanOrEqual(WAVE_DAMAGE.max);
    }
    // He stands through the screech; the next attack is no sooner than S + 10.
    const next = a[i + 1]!;
    expect(next.tick).toBeGreaterThanOrEqual(sc.tick + SCREECH_CAST + PUNCH_AFTER_PUNCH);
  });

  it('no overhead, no screech damage', () => {
    const r = start({ seed: 4 });
    const rs = runN(r, 60);
    expect(r.s().attacks.some((x) => x.kind === 'screech')).toBe(true);
    expect(hits(rs, 'Wyrd screech')).toEqual([]);
  });

  it('the roar holder carries a wave per roar and goes 7 ticks later', () => {
    const r = start();
    r.inst().practice!('screech', r.ctx());
    runN(r, 2);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.holder)).toBe(true);
    runN(r, HOLDER_LIFE);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.holder && !n.dead)).toBe(false);
  });
});

describe('Wyrd: slams', () => {
  it('every third screech from the second is the one-wave kind; slams at S + 7 and S + 9 on the punched sides', () => {
    const r = start({ seed: 4 });
    runN(r, 400);
    const a = r.s().attacks;
    const sc = a.filter((x) => x.kind === 'screech');
    expect(sc.length).toBeGreaterThanOrEqual(2);
    expect(sc[0]!.waves).toBe(2);
    expect(sc[1]!.waves).toBe(1);
    const slams = a.filter((x) => x.kind === 'slam');
    expect(slams.slice(0, 2).map((x) => x.tick)).toEqual([sc[1]!.tick + SLAM_AFTER, sc[1]!.tick + SLAM_AFTER + SLAM_SECOND]);
    // The slams' hands are the hands of the two punches before the screech.
    const before = a.filter((x) => x.kind === 'punch' && x.tick < sc[1]!.tick).slice(-2).map((x) => x.hand);
    expect(slams.slice(0, 2).map((x) => x.hand)).toEqual(before);
  });

  it('a slam hits a tick later on its side and misses the other side', () => {
    for (const side of ['right', 'left'] as const) {
      const r = start();
      // Facing east (player due east of his centre), the right hand smashes the south side.
      r.ctx().placePlayer(T(2977, 7456));
      r.inst().practice!('slams', r.ctx());
      r.s().punches = [side, side];
      const rs = runN(r, SLAM_AFTER + 1, (tick) => {
        if (tick >= 2) r.ctx().placePlayer(T(2977, 7452));
      });
      const s = r.s().attacks.filter((x) => x.kind === 'slam');
      expect(s.length).toBe(1);
      const h = hits(runN(r, 1), 'Wyrd slam').concat(hits(rs, 'Wyrd slam'));
      expect(h.length).toBe(side === 'right' ? 1 : 0);
    }
  });
});

describe('Wyrd: bloody screech', () => {
  it('pools 3..7 tiles out on the attack tick (no hit), screech03 next tick, bursts ramp by 11, lightning clears pools', () => {
    const r = start({ seed: 6 });
    runN(r, 8);
    r.inst().practice!('bloody', r.ctx());
    const s = r.s();
    let fired = -1;
    let poolsAt = 0;
    const rs: TickReport[] = [];
    for (let i = 0; i < 60 && fired < 0; i++) {
      r.heal();
      kite(r, 4, 6)(r.engine.world.tick + 1);
      rs.push(r.engine.runTick([]));
      const b = s.attacks.find((x) => x.kind === 'bloody');
      if (b) {
        fired = b.tick;
        poolsAt = s.pools.size;
      }
    }
    expect(fired).toBeGreaterThan(0);
    expect(poolsAt).toBeGreaterThan(80);
    expect(hits(rs, 'Wyrd tantrum').some((h) => h.tick === fired + 1)).toBe(false);
    const ce = { x: bossTile(r).x + 1, y: bossTile(r).y + 1 };
    for (const t of s.pools.values()) {
      const d = Math.max(Math.abs(t.x - ce.x), Math.abs(t.y - ce.y));
      expect(d).toBeGreaterThanOrEqual(3);
      expect(d).toBeLessThanOrEqual(7);
    }
    // Walk the player over three pools in a row.
    const out: TickReport[] = [];
    for (let i = 0; i < 3; i++) {
      const pool = [...s.pools.values()][0]!;
      r.ctx().placePlayer(pool);
      r.heal();
      out.push(r.engine.runTick([]));
    }
    const b = hits(out, 'Wyrd blood pool').map((h) => h.damage);
    expect(b.length).toBe(3);
    b.forEach((d, i) => {
      expect(d).toBeGreaterThanOrEqual(BURST.base + BURST.ramp * i);
      expect(d).toBeLessThanOrEqual(BURST.base + BURST.ramp * i + BURST.spread);
    });
    const left = s.pools.size;
    runN(r, 3);
    expect(s.pools.size).toBeLessThan(left - 5);
    runN(r, 40);
    expect(s.pools.size).toBe(0);
    expect(BLOODY_HP).toBe(462);
  });
});

describe('Wyrd: the end', () => {
  it('a hit to END_HP ends it: he takes his after-fight form, cannot be attacked, never dies, the run is won 2 ticks later', () => {
    const r = start();
    runN(r, 3);
    const b = r.s().boss;
    r.ctx().setNpcHp(b, END_HP + 5);
    const p = { kind: 'player', pid: 0 } as const;
    const enc = r.inst();
    let ended = -1;
    const wrap = enc.onTickStart!;
    (enc as { onTickStart: (c: EncounterContext) => void }).onTickStart = (c) => {
      wrap(c);
      // damageNpc skips modifyIncoming: a player hit of 10 from END_HP + 5.
      if (c.now === 5) c.damageNpc(b, 10, p);
      if (r.s().endTick >= 0 && ended < 0) ended = r.s().endTick;
    };
    const rs = runN(r, 3);
    expect(r.s().endTick).toBe(5);
    expect(b.dead).toBe(false);
    expect(b.hp).toBeGreaterThan(0);
    expect(b.spawn.npcId).toBe(NPC.post);
    expect(rs.at(-1)!.status).toBe('running');
    const more = runN(r, END_DESPAWN);
    expect(more.at(-1)!.status).toBe('won');
  });
});

describe('Wyrd: a full fight with each preset', () => {
  for (const preset of wyrdEncounter.info.presets) {
    it(`${preset.name}: the player attacks until the fight ends and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; the cache rows are checked with SIM_NET (items.test.ts).
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const lo = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 22325, qty: 1 }, shield: undefined } };
      const r = start({ lo, seed: 7 });
      const boss = r.s().boss;
      let pt = 0;
      const rs = runN(r, 3000, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 }]);
      expect(r.s().endTick).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
      const a = r.s().attacks;
      expect(a.some((x) => x.kind === 'screech')).toBe(true);
      expect(a.some((x) => x.kind === 'slam')).toBe(true);
      expect(a.some((x) => x.kind === 'bloody')).toBe(true);
      // Basic attacks keep their cadence through the whole fight.
      for (let i = 1; i < a.length; i++) {
        const gap = a[i]!.tick - a[i - 1]!.tick;
        if (a[i]!.kind === 'tantrum' && ['tantrum', 'punch'].includes(a[i - 1]!.kind)) expect(gap).toBeGreaterThanOrEqual(TANTRUM_GAP);
        if (a[i]!.kind === 'punch' && a[i - 1]!.kind === 'punch') expect(gap).toBeGreaterThanOrEqual(PUNCH_AFTER_PUNCH);
      }
    });
  }
});

describe('Wyrd: death', () => {
  it('with Invincible off and no food, the player dies', () => {
    const r = start({ invincible: false, seed: 3 });
    const rs = runN(r, 600, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
  });
});

describe('Wyrd: asset manifest', () => {
  it('holds every npc, seq, spotanim, sound and loc the fight emits', () => {
    const m = wyrdEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), locs = new Set<number>();
    const r = start({ seed: 5, prayers: ['protect_from_melee'] });
    for (let i = 0; i < 500; i++) {
      r.heal();
      if (i === 100) r.inst().practice!('slams', r.ctx());
      if (i === 200) r.inst().practice!('bloody', r.ctx());
      if (i > 200 && i < 260 && r.s().pools.size) r.ctx().placePlayer([...r.s().pools.values()][0]!);
      if (i === 490) r.ctx().damageNpc(r.s().boss, 2000, { kind: 'player', pid: 0 });
      r.engine.runTick([]);
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        // On the player only the fight's own seq and gfx; its weapon's and block seqs are the engine's.
        if (a.actionSeq && (a.kind === 'npc' || a.actionSeq.seqId === SEQ.playerImpact)) seqs.add(a.actionSeq.seqId);
        for (const s of a.spotAnims) if (a.kind === 'npc' || Object.values(SPOT).some((id) => id === s.spotAnimId)) spots.add(s.spotAnimId);
      }
      for (const a of snap.mapAnims) spots.add(a.spotAnimId);
      for (const s of snap.sounds) if (![511, 518, 519, 520, 521].includes(s.soundId)) sounds.add(s.soundId);
      for (const l of snap.locs ?? []) {
        locs.add(l.id);
        if (l.seq) seqs.add(l.seq.seqId);
      }
    }
    for (const n of r.engine.world.npcs) expect(m.npcs).toContain(n.spawn.npcId);
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    for (const id of locs) expect(m.locs, `loc ${id}`).toContain(id);
    expect(m.npcs).toContain(wyrdEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(wyrdEncounter.regions({}));
    for (const id of [SPOT.roar, SPOT.shockwave, SPOT.shield, SPOT.poolBurst, SPOT.lightning, SPOT.tantrum]) expect(spots.has(id), `spot ${id}`).toBe(true);
    expect(locs.has(POOL_LOC)).toBe(true);
    for (const id of wyrdEncounter.info.showcase!.seqs) expect(m.seqs).toContain(id);
  });
});
