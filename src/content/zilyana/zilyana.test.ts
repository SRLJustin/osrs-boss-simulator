// Commander Zilyana on the real engine over the room's floor (docs/bosses/zilyana.md 1): each number of data.ts
// pinned, a full kill with each preset, a death with Invincible off and the asset manifest. No recording covers her,
// so the timings are the wiki's and the cache's.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, DESPAWN, GUARD_RANGE, MAGIC_DELAY, MAGIC_MIN_HIT, MAX_HIT, NPC, PLANE, ROOM, SPAWN, STARTS, ZILYANA_SEQ,
  flightTicks, retaliationDelay,
} from './data';
import { createFight, type ZilyanaInstance } from './fight';
import { zilyanaEncounter } from '.';

/** The room's floor (map dump of region 11602 plane 0); everything else blocked. */
function room() {
  const m = createCollisionMap(2880, 5248, 64, 64);
  for (let y = 5248; y < 5312; y++) {
    for (let x = 2880; x < 2944; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout(), invincible = true) {
  let inst!: ZilyanaInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...zilyanaEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
/** The tile east of her spawn footprint: in melee range from the first tick. */
const BESIDE = T(SPAWN.zilyana.tile.x + 2, SPAWN.zilyana.tile.y);

describe('Zilyana: spawn (data.ts)', () => {
  it('door start: the player inside the east doorway, Zilyana 2x2 with 255 hp, the three bodyguards', () => {
    const r = start();
    const boss = r.s().boss!;
    expect(r.engine.world.player.tile).toEqual(STARTS.Door);
    expect(boss.tile).toEqual(SPAWN.zilyana.tile);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId]).toEqual([2, 255, NPC.zilyana]);
    expect(r.engine.world.npcs.map((n) => n.spawn.npcId).sort()).toEqual([NPC.zilyana, NPC.starlight, NPC.growler, NPC.bree]);
    expect(r.s().minions.map((m) => [m.spawn.npcId, m.spawn.size, m.maxHp])).toEqual([[2206, 2, 160], [2207, 3, 146], [2208, 2, 162]]);
  });

  it('the north-east start moves the player; bodyguards can be turned off', () => {
    expect(start({ start: 'North-east' }).engine.world.player.tile).toEqual(STARTS['North-east']);
    expect(start({ bodyguards: false }).engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.zilyana]);
  });
});

describe('Zilyana: attacks (wiki Commander_Zilyana 15410458)', () => {
  it('attacks every 2 ticks from melee range, melee up to 27 and magic 10..20', () => {
    const r = start({ bodyguards: false });
    r.ctx().placePlayer(BESIDE);
    const rs = runN(r, 600);
    const atks = r.s().attacks;
    expect(atks.length).toBeGreaterThan(250);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED.zilyana);
    const magic = atks.filter((a) => a.kind === 'magic').length;
    expect(magic / atks.length).toBeGreaterThan(0.2);
    expect(magic / atks.length).toBeLessThan(0.47);
    const melee = hitsBy(rs, 'Zilyana melee').map((h) => h.damage);
    const mage = hitsBy(rs, 'Zilyana magic').map((h) => h.damage).filter((d) => d > 0);
    expect(Math.max(...melee)).toBeLessThanOrEqual(MAX_HIT.melee);
    expect(Math.max(...melee)).toBeGreaterThan(20);
    expect(Math.max(...mage)).toBeLessThanOrEqual(MAX_HIT.magic);
    expect(Math.min(...mage)).toBeGreaterThanOrEqual(MAGIC_MIN_HIT);
  });

  it('melee lands on the attack tick, magic one tick later; seqs 6967 / 6970', () => {
    const r = start({ bodyguards: false });
    r.ctx().placePlayer(BESIDE);
    const rs = runN(r, 200);
    for (const a of r.s().attacks.filter((x) => x.tick + MAGIC_DELAY < 200)) {
      const label = a.kind === 'melee' ? 'Zilyana melee' : 'Zilyana magic';
      expect(a.land - a.tick).toBe(a.kind === 'melee' ? 0 : MAGIC_DELAY);
      expect(hitsBy([rs[a.land - 1]!], label).length).toBe(1);
    }
    expect([ZILYANA_SEQ.melee, ZILYANA_SEQ.magic]).toEqual([6967, 6970]);
  });

  it('chases the player and does not attack out of melee range or from under her', () => {
    const r = start({ bodyguards: false });
    r.ctx().placePlayer(T(SPAWN.zilyana.tile.x, SPAWN.zilyana.tile.y));
    runN(r, 20);
    expect(r.s().attacks).toEqual([]);
    const far = start({ bodyguards: false });
    runN(far, 3);
    expect(far.s().attacks).toEqual([]);
    runN(far, 20);
    expect(far.s().attacks.length).toBeGreaterThan(0);
  });

  it('the practice action makes her next attack magic', () => {
    const r = start({ bodyguards: false });
    r.ctx().placePlayer(BESIDE);
    runN(r, 1);
    r.inst().practice!('magic', r.ctx());
    runN(r, 2);
    expect(r.s().attacks.at(-1)!.kind).toBe('magic');
  });

  it('a hit while out of combat delays her first attack by half her speed (flinching)', () => {
    expect(retaliationDelay(2)).toBe(1);
    const r = start({ bodyguards: false });
    const boss = r.s().boss!;
    runN(r, 1);
    const t0 = r.engine.world.tick;
    r.ctx().damageNpc(boss, 5, { kind: 'player', pid: 0 });
    expect(r.s().nextAttack).toBeGreaterThanOrEqual(t0 + 1);
  });
});

describe('Zilyana: bodyguards (wiki Starlight / Growler / Bree)', () => {
  it('each attacks every 5 ticks: Starlight melee, Growler magic, Bree ranged, max hits 15 / 16 / 16', () => {
    const r = start();
    r.ctx().placePlayer(BESIDE);
    const rs = runN(r, 400);
    for (const who of ['starlight', 'growler', 'bree'] as const) {
      const ticks = r.s().attacks.filter((a) => a.who === who).map((a) => a.tick);
      expect(ticks.length).toBeGreaterThan(20);
      for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED.guard);
    }
    expect(r.s().attacks.find((a) => a.who === 'starlight')!.kind).toBe('melee');
    expect(r.s().attacks.find((a) => a.who === 'growler')!.kind).toBe('magic');
    expect(r.s().attacks.find((a) => a.who === 'bree')!.kind).toBe('ranged');
    const max = (l: string) => Math.max(...hitsBy(rs, l).map((h) => h.damage));
    expect(max('Starlight melee')).toBeLessThanOrEqual(MAX_HIT.starlight);
    expect(max('Growler magic')).toBeLessThanOrEqual(MAX_HIT.growler);
    expect(max('Bree ranged')).toBeLessThanOrEqual(MAX_HIT.bree);
    expect(GUARD_RANGE).toBe(16);
  });

  it('ranged and magic shots land flightTicks after the attack', () => {
    const r = start();
    runN(r, 100);
    for (const a of r.s().attacks.filter((x) => x.who === 'growler' || x.who === 'bree')) {
      expect(a.land - a.tick).toBeGreaterThanOrEqual(flightTicks(1));
      expect(a.land - a.tick).toBeLessThanOrEqual(flightTicks(GUARD_RANGE));
    }
    expect([flightTicks(1), flightTicks(8)]).toEqual([2, 3]);
  });

  it('a dead bodyguard is gone when its death seq ends', () => {
    for (const [i, g] of (['starlight', 'growler', 'bree'] as const).entries()) {
      const r = start();
      const m = r.s().minions[i]!;
      runN(r, 2);
      const t0 = r.engine.world.tick;
      r.ctx().damageNpc(m, 999, { kind: 'player', pid: 0 });
      runN(r, DESPAWN[g] - 1);
      expect(r.engine.world.npcs.some((n) => n.index === m.index)).toBe(true);
      runN(r, 1);
      expect(r.engine.world.npcs.find((n) => n.index === m.index)).toBeUndefined();
      expect(r.s().deaths.get(m.index)).toBe(t0);
    }
  });
});

describe('Zilyana: death', () => {
  it('plays 6968, is removed 15 ticks later and the run is won with bodyguards alive', () => {
    const r = start();
    const boss = r.s().boss!;
    runN(r, 3);
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN.zilyana + 2);
    const died = r.s().deaths.get(boss.index)!;
    expect(died).toBeGreaterThan(0);
    expect(ZILYANA_SEQ.death).toBe(6968);
    expect(rs.filter((x) => x.tick < died + DESPAWN.zilyana).every((x) => x.status === 'running')).toBe(true);
    expect(rs.find((x) => x.tick === died + DESPAWN.zilyana)!.status).toBe('won');
    expect(r.s().minions.some((m) => !m.dead)).toBe(true);
  });

  it('with Invincible off and no prayer the player dies and the run is lost', () => {
    const r = start({}, 3, loadout(), false);
    r.ctx().placePlayer(BESIDE);
    const rs = runN(r, 300, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
  });
});

describe('Zilyana: a full kill with each preset', () => {
  for (const preset of zilyanaEncounter.info.presets) {
    it(`${preset.name}: the player attacks until she dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; the cache rows of the other weapons are checked with SIM_NET (items.test.ts).
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const sub = w === 27275 ? 22323 : 4151;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: sub, qty: 1 } } });
      const boss = r.s().boss!;
      let pt = 0;
      const rs = runN(r, 800, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 }]);
      expect(r.s().deaths.has(boss.index)).toBe(true);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Zilyana: asset manifest', () => {
  it('holds every npc, seq and spotanim the fight emits', () => {
    const m = zilyanaEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), npcs = new Set<number>();
    const r = start({}, 5);
    r.ctx().placePlayer(BESIDE);
    for (let i = 0; i < 300; i++) {
      r.heal();
      if (i === 250) for (const n of [...r.engine.world.npcs]) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
      r.engine.runTick([]);
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        for (const s of a.spotAnims) spots.add(s.spotAnimId);
        if (a.kind !== 'npc') continue;
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
      }
      for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
      for (const n of r.engine.world.npcs) npcs.add(n.spawn.npcId);
    }
    expect(seqs.size).toBeGreaterThan(8);
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    expect(m.regions).toEqual([11602]);
  });
});
