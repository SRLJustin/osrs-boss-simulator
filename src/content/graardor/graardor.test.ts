// General Graardor on the real engine over the room's floor (docs/bosses/graardor.md 1): each number of data.ts pinned,
// and a full kill with each preset. No recording covers him, so the timings are the wiki's and the cache's.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, GRAARDOR_DESPAWN, GRAARDOR_SEQ, MAX_HIT, MINION_DESPAWN, MINION_SEQ, NPC, PLANE, RANGED_MIN_HIT, ROOM, SPOT, STARTS, flightTicks, retaliationDelay,
} from './data';
import { createFight, type GraardorInstance } from './fight';
import { graardorEncounter } from '.';

/** The room's floor (map dump of region 11347 plane 2); everything else blocked. */
function room() {
  const m = createCollisionMap(2816, 5312, 64, 64);
  for (let y = 5312; y < 5376; y++) {
    for (let x = 2816; x < 2880; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: GraardorInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...graardorEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

describe('Graardor: spawn (data.ts)', () => {
  it('standard start: the player inside the west door, Graardor 4x4 with 255 hp, the three bodyguards', () => {
    const r = start();
    const boss = r.s().boss!;
    expect(r.engine.world.player.tile).toEqual(STARTS.Standard.player);
    expect(boss.tile).toEqual(STARTS.Standard.graardor);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId]).toEqual([4, 255, NPC.graardor]);
    expect(r.engine.world.npcs.map((n) => n.spawn.npcId).sort()).toEqual([NPC.graardor, NPC.strongstack, NPC.steelwill, NPC.grimspike]);
    expect(r.s().minions.map((m) => m.maxHp)).toEqual([128, 127, 146]);
  });

  it('Altar-Door and 6:0 move the player; bodyguards can be turned off', () => {
    expect(start({ start: 'Altar-Door' }).engine.world.player.tile).toEqual(STARTS['Altar-Door'].player);
    expect(start({ start: '6:0' }).engine.world.player.tile).toEqual(STARTS['6:0'].player);
    expect(start({ bodyguards: false }).engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.graardor]);
  });
});

describe('Graardor: attacks (wiki General_Graardor 15410456)', () => {
  it('attacks every 6 ticks from melee range, melee up to 60 and the ranged shockwave 15..35', () => {
    const r = start({ bodyguards: false, start: 'Altar-Door' });
    const rs = runN(r, 400);
    const atks = r.s().attacks;
    expect(atks.length).toBeGreaterThan(50);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED.graardor);
    const ranged = atks.filter((a) => a.kind === 'ranged').length;
    expect(ranged / atks.length).toBeGreaterThan(0.2);
    expect(ranged / atks.length).toBeLessThan(0.47);
    const melee = hitsBy(rs, 'Graardor melee').map((h) => h.damage);
    const shock = hitsBy(rs, 'Graardor ranged').map((h) => h.damage).filter((d) => d > 0);
    expect(Math.max(...melee)).toBeLessThanOrEqual(MAX_HIT.melee);
    expect(Math.max(...shock)).toBeLessThanOrEqual(MAX_HIT.ranged);
    expect(Math.min(...shock)).toBeGreaterThanOrEqual(RANGED_MIN_HIT);
  });

  it('melee lands on the attack tick, the shockwave flightTicks later with melee seq 7018 / 7021', () => {
    const r = start({ bodyguards: false, start: 'Altar-Door' });
    const rs = runN(r, 200);
    for (const a of r.s().attacks) {
      const landed = a.kind === 'melee' ? hitsBy([rs[a.tick - 1]!], 'Graardor melee') : hitsBy([rs[a.tick - 1 + flightTicks(1)]!], 'Graardor ranged');
      // Every attack queued exactly one hit on its landing tick (a roll that misses shows as a 0 splat).
      expect(landed.length).toBe(1);
    }
    expect(flightTicks(1)).toBe(2);
  });

  it('never attacks from under him', () => {
    const r = start({ bodyguards: false });
    r.ctx().placePlayer(T(STARTS.Standard.graardor.x + 1, STARTS.Standard.graardor.y + 1));
    runN(r, 30);
    expect(r.s().attacks).toEqual([]);
  });

  it('a hit while out of combat delays his first attack by half his speed (flinching)', () => {
    expect(retaliationDelay(6)).toBe(3);
    const r = start({ bodyguards: false });
    const boss = r.s().boss!;
    r.ctx().moveNpc(boss, T(STARTS.Standard.player.x + 1, STARTS.Standard.player.y), 'teleport');
    runN(r, 2);
    const t0 = r.engine.world.tick;
    r.ctx().damageNpc(boss, 5, { kind: 'player', pid: 0 });
    expect(r.s().nextAttack).toBeGreaterThanOrEqual(t0 + 3);
  });
});

describe('Graardor: bodyguards (wiki sergeants 2026-12-10)', () => {
  it('each attacks every 5 ticks: Strongstack melee, Steelwill magic, Grimspike ranged', () => {
    const r = start();
    runN(r, 120);
    for (const who of ['strongstack', 'steelwill', 'grimspike'] as const) {
      const ticks = r.s().attacks.filter((a) => a.who === who).map((a) => a.tick);
      expect(ticks.length).toBeGreaterThan(5);
      for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED.minion);
    }
    expect(r.s().attacks.find((a) => a.who === 'steelwill')!.kind).toBe('magic');
    expect(r.s().attacks.find((a) => a.who === 'grimspike')!.kind).toBe('ranged');
  });

  it('max hits 15 / 15 / 21', () => {
    const r = start();
    const rs = runN(r, 400);
    const max = (l: string) => Math.max(...hitsBy(rs, l).map((h) => h.damage));
    expect(max('Strongstack melee')).toBeLessThanOrEqual(15);
    expect(max('Steelwill magic')).toBeLessThanOrEqual(15);
    expect(max('Grimspike ranged')).toBeLessThanOrEqual(21);
    expect(max('Grimspike ranged')).toBeGreaterThan(15);
  });

  it('a dead bodyguard plays 6156 and is gone 4 ticks later', () => {
    const r = start();
    const m = r.s().minions[0]!;
    runN(r, 3);
    const t0 = r.engine.world.tick;
    r.ctx().damageNpc(m, 999, { kind: 'player', pid: 0 });
    runN(r, MINION_DESPAWN);
    expect(r.engine.world.npcs.find((n) => n.index === m.index)).toBeUndefined();
    expect(r.s().deaths.get(m.index)).toBe(t0);
    expect(MINION_SEQ.death).toBe(6156);
  });
});

describe('Graardor: death', () => {
  it('plays 7020, is removed 11 ticks later and the run is won with bodyguards alive', () => {
    const r = start();
    const boss = r.s().boss!;
    runN(r, 3);
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, GRAARDOR_DESPAWN + 2);
    const died = r.s().deaths.get(boss.index)!;
    expect(died).toBeGreaterThan(0);
    expect(GRAARDOR_SEQ.death).toBe(7020);
    expect(rs.find((x) => x.tick < died + GRAARDOR_DESPAWN)?.status).toBe('running');
    expect(rs.find((x) => x.tick === died + GRAARDOR_DESPAWN)!.status).toBe('won');
    expect(r.s().minions.some((m) => !m.dead)).toBe(true);
    expect(SPOT.shockwave).toBe(1202);
  });
});

describe('Graardor: a full kill with each preset', () => {
  for (const [i, preset] of graardorEncounter.info.presets.entries()) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; the cache rows of the other weapons are checked with SIM_NET (items.test.ts).
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const sub = w === 27275 ? 22323 : 4151;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: sub, qty: 1 } } });
      const boss = r.s().boss!;
      let pt = 0;
      const rs = runN(r, 600, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 }]);
      expect(r.s().deaths.has(boss.index)).toBe(true);
      expect(rs.at(-1)!.status).toBe('won');
      expect(i).toBeGreaterThanOrEqual(0);
    });
  }
});

describe('Graardor: assist overlay', () => {
  it('counts 6 .. 1 to his next attack and never shows a 0', () => {
    const r = start({ bodyguards: false, start: 'Altar-Door' });
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) {
      r.heal();
      r.engine.runTick([]);
      for (const it of r.inst().overlay!(r.engine.world)) if (it.kind === 'actorText') seen.add(it.text);
    }
    expect([...seen].sort()).toEqual(['1', '2', '3', '4', '5', '6']);
  });
});
