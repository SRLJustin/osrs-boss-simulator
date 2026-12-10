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
  BLOODY_HP, BOSS_START, BURST, DOME_FROM, DOME_HIT, EAR_COVER, EAR_COVER_FACTOR, END_DESPAWN, END_HP, FIRST_ATTACK, FIRST_CHASE,
  HOLDER_LIFE, NPC, PLAYER_START, POOL_LOC, POOL_RING, PUNCH_GAP, PUNCH_AFTER_PUNCH, PUNCH_PRAYED, REGION, ROOM, ROOM_TOP, ROOM_X,
  SCATTER, SCREECH_AFTER_PUNCH, SCREECH_CAST, SEQ, SIZE, SLAM_AFTER, SLAM_SECOND, SOUND, SPOT, TANTRUM_GAP, TANTRUM_MAX, TAUNTS,
  TAUNT_AFTER, TAUNT_POSE, WAVE_DAMAGE, WAVE_FIRST, domeRadius,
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
/** Keep the player `d` tiles east or west of his footprint on row 7459, switching sides every `every` ticks. */
const kite = (r: Run, d: number, every: number) => (tick: number) => {
  const b = bossTile(r);
  const east = Math.floor(tick / every) % 2 === 0;
  const x = east ? Math.min(b.x + SIZE - 1 + d, 2986) : Math.max(b.x - d, 2966);
  r.ctx().placePlayer(T(x, 7459));
};
/** Stand the player on the tile west of his footprint's middle row. */
const besideHim = (r: Run) => {
  const b = bossTile(r);
  r.ctx().placePlayer(T(b.x - 1, b.y + 1));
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
    // His centre before the step was (2970, 7456); the player at (2968, 7455): pushed west, an exact move.
    expect(r.engine.world.player.tile).toEqual(T(2967, 7455));
    expect(r.engine.world.player.lock).toBeDefined();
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
      // Facing north (player north of his centre (2973, 7456)), the right hand smashes the east side.
      r.ctx().placePlayer(T(2973, 7461));
      r.inst().practice!('slams', r.ctx());
      r.s().punches = [side, side];
      const rs = runN(r, SLAM_AFTER + 1, (tick) => {
        if (tick >= 2) r.ctx().placePlayer(T(2975, 7461));
      });
      const s = r.s().attacks.filter((x) => x.kind === 'slam');
      expect(s.length).toBe(1);
      const h = hits(runN(r, 1), 'Wyrd slam').concat(hits(rs, 'Wyrd slam'));
      expect(h.length).toBe(side === 'right' ? 1 : 0);
    }
  });

  it('he faces the player again at each slam: a long dodge turns him and moves the fan', () => {
    const r = start();
    r.ctx().placePlayer(T(2973, 7461));
    r.inst().practice!('slams', r.ctx());
    r.s().punches = ['right', 'right'];
    // North at the screech, then far east before the first slam: he faces east, right = south.
    runN(r, SLAM_AFTER + 1, (tick) => {
      if (tick >= 3) r.ctx().placePlayer(T(2983, 7457));
    });
    expect(r.s().attacks.filter((x) => x.kind === 'slam').length).toBe(1);
    const snap = r.engine.snapshot();
    const shock = snap.mapAnims.filter((m) => m.spotAnimId === SPOT.shockwave);
    expect(shock.length).toBeGreaterThan(20);
    const c = { x: bossTile(r).x + 1, y: bossTile(r).y + 1 };
    for (const m of shock) if (Math.max(Math.abs(m.tile.x - c.x), Math.abs(m.tile.y - c.y)) > 1) expect(m.tile.y).toBeLessThanOrEqual(c.y);
  });
});

describe('Wyrd: bloody screech', () => {
  /** Arm it, keep the player away (tantrums only), then step beside him: it fires on that attack. Returns its tick. */
  function fire(r: Run, away = 30): { tick: number; rs: TickReport[] } {
    runN(r, 8);
    r.inst().practice!('bloody', r.ctx());
    const s = r.s();
    const rs: TickReport[] = [];
    for (let i = 0; i < away + 60; i++) {
      r.heal();
      if (i < away) kite(r, 4, 6)(r.engine.world.tick + 1);
      else besideHim(r);
      rs.push(r.engine.runTick([]));
      const b = s.attacks.find((x) => x.kind === 'bloody');
      if (b) return { tick: b.tick, rs };
    }
    return { tick: -1, rs };
  }

  it('armed, it waits through tantrums and fires standing on the first attack with the player in reach', () => {
    const r = start({ seed: 6 });
    const { tick, rs } = fire(r);
    expect(tick).toBeGreaterThan(0);
    const a = r.s().attacks;
    expect(a.filter((x) => x.kind === 'tantrum' && x.tick < tick).length).toBeGreaterThan(1);
    expect(a.some((x) => x.kind === 'punch' && x.tick > 8 && x.tick < tick)).toBe(false);
    expect(hits(rs, 'Wyrd tantrum').some((h) => h.tick === tick + 1)).toBe(false);
  });

  it('pools 3..7 tiles out, screech03 next tick, bursts ramp by 11, scattered strikes from +3, the dome from +7, gone by +14', () => {
    const r = start({ seed: 6 });
    const { tick: fired } = fire(r);
    const s = r.s();
    expect(s.pools.size).toBeGreaterThan(80);
    const ce = { x: bossTile(r).x + 1, y: bossTile(r).y + 1 };
    for (const t of s.pools.values()) {
      const d = Math.max(Math.abs(t.x - ce.x), Math.abs(t.y - ce.y));
      expect(d).toBeGreaterThanOrEqual(POOL_RING.inner);
      expect(d).toBeLessThanOrEqual(POOL_RING.outer);
    }
    // Walk the player over three pools in a row (ages 1..3), then out of the ruin's middle.
    const out: TickReport[] = [];
    const sizes: number[] = [];
    for (let i = 0; i < 3; i++) {
      const pool = [...s.pools.values()].find((t) => Math.abs(t.x - ce.x) + Math.abs(t.y - ce.y) >= 9)!;
      r.ctx().placePlayer(pool);
      r.heal();
      out.push(r.engine.runTick([]));
      sizes.push(s.pools.size);
    }
    expect(r.s().attacks.some((x) => x.kind === 'bloody' && x.tick === fired)).toBe(true);
    const b = hits(out, 'Wyrd blood pool').map((h) => h.damage);
    expect(b.length).toBe(3);
    b.forEach((d, i) => {
      expect(d).toBeGreaterThanOrEqual(BURST.base + BURST.ramp * i);
      expect(d).toBeLessThanOrEqual(BURST.base + BURST.ramp * i + BURST.spread);
    });
    // Age 1 and 2: only the bursts; age 3: the first scattered strikes.
    expect(sizes[1]).toBe(sizes[0]! - 1);
    expect(sizes[2]).toBeLessThan(sizes[1]! - 1 - SCATTER[0] + 1);
    r.ctx().placePlayer(T(2986, 7459));
    for (let age = 4; age <= 14 && s.rainFrom >= 0; age++) {
      r.heal();
      r.engine.runTick([]);
      if (age >= DOME_FROM) for (const t of s.pools.values()) expect(Math.hypot(t.x - ce.x, t.y - ce.y)).toBeGreaterThan(domeRadius(age));
    }
    expect(s.pools.size).toBe(0);
    expect(s.rainFrom).toBe(-1);
  });

  it('the dome hits a player inside it, 6 and then 6 more each tick', () => {
    const r = start({ seed: 6 });
    fire(r);
    const rs: TickReport[] = [];
    for (let i = 0; i < 12; i++) {
      r.heal();
      besideHim(r);
      rs.push(r.engine.runTick([]));
    }
    const d = hits(rs, 'Wyrd lightning dome').map((h) => h.damage);
    expect(d.slice(0, 3)).toEqual([DOME_HIT.base, DOME_HIT.base + DOME_HIT.ramp, DOME_HIT.base + 2 * DOME_HIT.ramp]);
  });

  it('a punch pair begun below BLOODY_HP arms it at its slot; one begun above keeps its screech', () => {
    for (const [hp, bloody] of [[BLOODY_HP - 1, true], [BLOODY_HP, false]] as const) {
      const r = start({ seed: 4, prayers: ['protect_from_melee'] });
      r.ctx().setNpcHp(r.s().boss, hp);
      let slot = -1;
      for (let i = 0; i < 80 && slot < 0; i++) {
        runN(r, 1);
        if (r.s().bloodyArmed || r.s().attacks.some((x) => x.kind === 'screech')) slot = r.engine.world.tick;
      }
      expect(slot).toBeGreaterThan(0);
      expect(r.s().bloodyArmed).toBe(bloody);
      expect(r.s().attacks.some((x) => x.kind === 'screech')).toBe(!bloody);
    }
  });
});

describe('Wyrd: taunts', () => {
  it('a hit below 80% makes "Leave!" due; said on a chase tick 4+ after an attack, the player answers at the pose', () => {
    const r = start({ seed: 4 });
    // Stand until the first screech closes the opening punch pair, then keep away (tantrums only).
    for (let i = 0; i < 80 && !r.s().attacks.some((x) => x.kind === 'screech'); i++) runN(r, 1);
    const b = r.s().boss;
    let said = -1;
    for (let i = 0; i < 120 && said < 0; i++) {
      r.heal();
      kite(r, 4, 6)(r.engine.world.tick + 1);
      if (i === 15) r.ctx().damageNpc(b, b.hp - 870, { kind: 'player', pid: 0 });
      r.engine.runTick([]);
      const t = r.s().attacks.find((x) => x.kind === 'taunt');
      if (t) said = t.tick;
    }
    expect(said).toBeGreaterThan(0);
    const a = r.s().attacks;
    const before = a.filter((x) => x.tick < said).at(-1)!;
    expect(said - before.tick).toBeGreaterThanOrEqual(TAUNT_AFTER);
    expect(r.engine.snapshot().actors.find((x) => x.kind === 'npc' && x.overheadText !== undefined)?.overheadText).toBe(TAUNTS[0].text);
    runN(r, TAUNT_POSE);
    expect(r.engine.snapshot().chat.some((l) => l.text.includes(TAUNTS[0].answer))).toBe(true);
  });

  it('due while a punch pair is open it waits for the screech; a newer due line replaces it', () => {
    const r = start({ seed: 4, prayers: ['protect_from_melee'] });
    const b = r.s().boss;
    let crossed = false;
    for (let i = 0; i < 200; i++) {
      r.heal();
      r.engine.runTick([]);
      // Both lines cross on the tick after the first punch of a pair.
      if (!crossed && r.s().punches.length === 1) {
        r.ctx().damageNpc(b, b.hp - 590, { kind: 'player', pid: 0 });
        crossed = true;
      }
      if (crossed && r.s().attacks.some((x) => x.kind === 'taunt')) break;
    }
    const a = r.s().attacks;
    const t = a.filter((x) => x.kind === 'taunt');
    expect(t.length).toBe(1);
    const sc = a.find((x) => x.kind === 'screech')!;
    expect(t[0]!.tick).toBeGreaterThan(sc.tick);
    expect(r.engine.snapshot().chat.some((l) => l.text.includes(TAUNTS[1].text))).toBe(true);
    expect(r.engine.snapshot().chat.some((l) => l.text.includes(TAUNTS[0].text))).toBe(false);
  });
});

describe('Wyrd: screech and the head slot', () => {
  it('earmuffs halve a screech wave', () => {
    const lo = loadout({ quickPrayers: ['protect_from_melee'], equipment: { head: { id: 4166, qty: 1 } } });
    const r = start({ prayers: ['protect_from_melee'], seed: 4, lo });
    const rs = runN(r, 60);
    const w = hits(rs, 'Wyrd screech');
    expect(w.length).toBeGreaterThan(0);
    for (const x of w) expect(x.damage).toBeLessThanOrEqual(Math.floor(WAVE_DAMAGE.max * EAR_COVER_FACTOR));
    expect(EAR_COVER.has(4166)).toBe(true);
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
      if (i >= 140 && i < 200) kite(r, 4, 6)(r.engine.world.tick + 1);
      if (i === 200) r.inst().practice!('bloody', r.ctx());
      if (i > 200 && i < 300 && r.s().bloodyArmed) besideHim(r);
      if (i > 200 && i < 300 && r.s().pools.size) r.ctx().placePlayer([...r.s().pools.values()][0]!);
      if (i === 300) r.ctx().damageNpc(r.s().boss, r.s().boss.hp - 600, { kind: 'player', pid: 0 });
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
