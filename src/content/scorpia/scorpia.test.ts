// Scorpia on the real engine over the cave floor (docs/bosses/scorpia.md): each number of data.ts pinned, the guardians'
// heals and despawn, the offspring, poison, a full kill with each preset and a death with Invincible off. No recording
// covers her, so the timings are the wiki's and the cache's.

import { describe, expect, it } from 'vitest';
import {
  Collision, type ActorRef, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcState, type Tile, type TickReport,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, DEATH_TICKS, GUARDIAN, MAX_HIT, NPC, OFFSPRING, OFFSPRING_TILES, PLANE, PLAYER_START, POISON, PRAYER_DRAIN, ROOM,
  SCORPIA_START, SEQ, SPOT, healTicks, poisonDamage,
} from './data';
import { createFight, type ScorpiaInstance } from './fight';
import { scorpiaEncounter } from '.';

/** The cave floor box; everything else blocked. */
function cave() {
  const m = createCollisionMap(3200, 10304, 64, 64);
  for (let y = 10304; y < 10368; y++) {
    for (let x = 3200; x < 3264; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

interface Emits { seqs: Set<number>; spots: Set<number>; npcs: Set<number>; drains: number[] }

/** Wrap the ctx the fight and its controllers get, to collect every emitted id. */
function wrap(c: EncounterContext, e: Emits): EncounterContext {
  return new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (key === 'playSeq') return (a: unknown, id: number, d?: number) => (e.seqs.add(id), target.playSeq(a as never, id, d));
      if (key === 'spotAnim') return (a: unknown, id: number, h: number, d?: number) => (e.spots.add(id), target.spotAnim(a as never, id, h, d));
      if (key === 'projectile') return (p: { spotAnimId: number }) => (e.spots.add(p.spotAnimId), target.projectile(p as never));
      if (key === 'spawnNpc') return (s: { npcId: number }) => (e.npcs.add(s.npcId), target.spawnNpc(s as never));
      if (key === 'drainPrayer') return (n: number) => (e.drains.push(n), target.drainPrayer(n));
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
  });
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: ScorpiaInstance;
  let ctx!: EncounterContext;
  const emits: Emits = { seqs: new Set(), spots: new Set(), npcs: new Set(), drains: [] };
  const enc: Encounter = {
    ...scorpiaEncounter,
    create: (c) => {
      ctx = wrap(c, emits);
      inst = createFight(ctx);
      const ctl = inst.controller.bind(inst);
      return {
        ...inst,
        onTickStart: (x: EncounterContext) => inst.onTickStart?.(wrap(x, emits)),
        onPlayerAttack: (t: NpcState, x: EncounterContext, sp?: number) => inst.onPlayerAttack?.(t, wrap(x, emits), sp),
        status: (x: EncounterContext) => inst.status(x),
        practice: (id: string, x: EncounterContext) => inst.practice?.(id, wrap(x, emits)),
        controller: (n: NpcState) => {
          const k = ctl(n);
          if (!k) return k;
          return {
            tick: (m: NpcState, x: EncounterContext) => k.tick(m, wrap(x, emits)),
            onHit: (m: NpcState, d: number, b: number, x: EncounterContext, src: ActorRef) => k.onHit?.(m, d, b, wrap(x, emits), src),
            onDeath: (m: NpcState, x: EncounterContext) => k.onDeath?.(m, wrap(x, emits)),
          };
        },
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: cave(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal, emits };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], keepAlive = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (keepAlive) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsBy = (rs: readonly TickReport[], label: string): Hit[] =>
  rs.flatMap((x) => x.events).filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
/** The tile south of her middle, beside her footprint. */
const BESIDE = T(SCORPIA_START.x + 2, SCORPIA_START.y - 1);
const NO_OFF = { offspring: false };

describe('Scorpia: spawn (data.ts)', () => {
  it('the player at the south entrance, Scorpia 5x5 with 200 hp, the 27 offspring on their pins', () => {
    const r = start();
    const b = r.s().boss;
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(b.tile).toEqual(SCORPIA_START);
    expect([b.spawn.size, b.maxHp, b.spawn.npcId, b.spawn.freezable]).toEqual([5, 200, NPC.scorpia, true]);
    const off = r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.offspring);
    expect(off.map((n) => n.tile)).toEqual(OFFSPRING_TILES);
    expect(off.every((n) => n.maxHp === 2)).toBe(true);
    expect(start(NO_OFF).engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.scorpia]);
  });
});

describe('Scorpia: melee (wiki Scorpia 15422273)', () => {
  it('walks to the player, then attacks every 4 ticks with seq 6254, stab up to 16, landing on the attack tick', () => {
    const r = start(NO_OFF);
    const rs = runN(r, 200);
    const atks = r.s().log.filter((l) => l.kind === 'attack').map((l) => l.tick);
    expect(atks.length).toBeGreaterThan(40);
    for (let i = 1; i < atks.length; i++) expect(atks[i]! - atks[i - 1]!).toBe(ATTACK_SPEED.scorpia);
    const hits = hitsBy(rs, 'Scorpia melee');
    expect(hits.map((h) => h.tick)).toEqual(atks);
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.scorpia);
    expect(Math.max(...hits.map((h) => h.damage))).toBeGreaterThan(10);
    expect(r.emits.seqs.has(SEQ.attack)).toBe(true);
  });

  it('Protect from Melee blocks her and each attack drains 2 prayer, hit or not', () => {
    const r = start({ ...NO_OFF, quickPrayersOn: true }, 1, loadout({ quickPrayers: ['protect_from_melee'] }));
    r.ctx().placePlayer(BESIDE);
    const rs = runN(r, 60);
    const hits = hitsBy(rs, 'Scorpia melee');
    expect(hits.length).toBeGreaterThan(10);
    expect(hits.every((h) => h.damage === 0 && h.prayed === 'protect_from_melee')).toBe(true);
    expect(r.emits.drains).toEqual(hits.map(() => PRAYER_DRAIN));
  });

  it('never attacks with the player under her', () => {
    const r = start(NO_OFF);
    r.ctx().placePlayer(T(SCORPIA_START.x + 2, SCORPIA_START.y + 2));
    runN(r, 30);
    expect(r.s().log.filter((l) => l.kind === 'attack')).toEqual([]);
  });
});

describe('Scorpia: poison (wiki Scorpia infobox, Poison)', () => {
  it('poisons at 20 (severity 100): the first poison hit 30 ticks on, then every 30; the Antipoison option stops it', () => {
    expect(poisonDamage(POISON.scorpia)).toBe(20);
    expect(poisonDamage(POISON.offspring)).toBe(6);
    const r = start({ ...NO_OFF, antipoison: false });
    r.ctx().placePlayer(BESIDE);
    const rs = runN(r, 200);
    const first = r.s().log.find((l) => l.kind === 'poisoned')!.tick;
    const ph = hitsBy(rs, 'Poison');
    expect(ph[0]!.tick).toBe(first + POISON.interval);
    expect(ph[0]!.damage).toBe(20);
    for (let i = 1; i < ph.length; i++) expect(ph[i]!.tick - ph[i - 1]!.tick).toBe(POISON.interval);
    const safe = start(NO_OFF);
    safe.ctx().placePlayer(BESIDE);
    expect(hitsBy(runN(safe, 200), 'Poison')).toEqual([]);
  });
});

describe("Scorpia: guardians (wiki Scorpia's guardian 15265728)", () => {
  it('come on the player attack after she is at 99 or lower, once per kill, two of them', () => {
    const r = start(NO_OFF);
    const b = r.s().boss;
    runN(r, 2);
    r.ctx().setNpcHp(b, 100);
    r.inst().onPlayerAttack!(b, r.ctx());
    expect(r.s().guardians).toEqual([]);
    r.ctx().setNpcHp(b, GUARDIAN.threshold);
    r.inst().onPlayerAttack!(b, r.ctx());
    expect(r.s().guardians.length).toBe(2);
    r.inst().onPlayerAttack!(b, r.ctx());
    expect(r.s().guardians.length).toBe(2);
    expect(r.s().log.filter((l) => l.kind === 'guardians').length).toBe(1);
  });

  it('each heals 8 every 3 ticks within 3 tiles (never from under her), landing healTicks later', () => {
    expect([1, 2, 3].map(healTicks)).toEqual([3, 3, 3]);
    const r = start(NO_OFF, 3);
    const b = r.s().boss;
    r.ctx().placePlayer(BESIDE);
    runN(r, 2);
    r.ctx().setNpcHp(b, 60);
    r.inst().onPlayerAttack!(b, r.ctx());
    const g0 = r.s().guardians.map((g) => g.npc.index);
    const rs = runN(r, 40);
    for (const gi of g0) {
      const heals = r.s().log.filter((l) => l.kind === 'heal' && l.index === gi).map((l) => l.tick);
      for (let i = 1; i < heals.length; i++) expect((heals[i]! - heals[i - 1]!) % GUARDIAN.interval).toBe(0);
    }
    const heals = r.s().log.filter((l) => l.kind === 'heal').map((l) => l.tick);
    const landed = r.s().log.filter((l) => l.kind === 'healLanded').map((l) => l.tick);
    expect(heals.length).toBeGreaterThan(5);
    expect(landed).toEqual(heals.map((t) => t + 3).filter((t) => t <= r.engine.world.tick));
    const amounts = rs.flatMap((x) => x.events).filter((e) => e.kind === 'heal').map((e) => (e as { amount: number }).amount);
    expect(amounts.every((a) => a === GUARDIAN.heal)).toBe(true);
    expect(r.emits.spots.has(SPOT.heal)).toBe(true);
  });

  it('a guardian that cannot reach her for 25 ticks despawns', () => {
    const r = start(NO_OFF);
    const b = r.s().boss;
    runN(r, 2);
    r.ctx().setNpcHp(b, 50);
    r.inst().onPlayerAttack!(b, r.ctx());
    // Into the solid rock west of the cave: no step out, never within 3 tiles.
    const g = r.s().guardians[0]!.npc;
    r.ctx().moveNpc(g, T(3205, 10340), 'teleport');
    const t0 = r.engine.world.tick;
    runN(r, GUARDIAN.despawn + 1);
    const gone = r.s().log.find((l) => l.kind === 'guardianGone' && l.index === g.index)!;
    expect(gone.tick).toBe(t0 + GUARDIAN.despawn);
    expect(r.s().guardians.some((x) => x.npc === g)).toBe(false);
  });
});

describe("Scorpia: offspring (wiki Scorpia's offspring (monster) 15301421)", () => {
  it('hunt within 5 tiles, shoot every 4 ticks for up to 2, blocked by Protect from Missiles', () => {
    const r = start({ quickPrayersOn: false });
    // Away from Scorpia, near the west wall pins.
    r.ctx().placePlayer(T(3222, 10342));
    r.ctx().moveNpc(r.s().boss, T(3240, 10340), 'teleport');
    const rs = runN(r, 80);
    const by = new Map<number, number[]>();
    for (const l of r.s().log) if (l.kind === 'offspringAttack') by.set(l.index!, [...(by.get(l.index!) ?? []), l.tick]);
    expect(by.size).toBeGreaterThan(1);
    for (const ticks of by.values()) for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED.offspring);
    const hits = hitsBy(rs, "Scorpia's offspring");
    expect(Math.max(...hits.map((h) => h.damage))).toBe(MAX_HIT.offspring);
    const p = start({ quickPrayersOn: true }, 1, loadout({ quickPrayers: ['protect_from_missiles'] }));
    p.ctx().placePlayer(T(3222, 10342));
    p.ctx().moveNpc(p.s().boss, T(3240, 10340), 'teleport');
    const ph = hitsBy(runN(p, 60), "Scorpia's offspring");
    expect(ph.length).toBeGreaterThan(5);
    expect(ph.every((h) => h.damage === 0)).toBe(true);
    expect(OFFSPRING.hitDelay).toBe(1);
  });

  it('a dead offspring plays 6260, is removed 5 ticks later and respawns on its pin 5 ticks after that', () => {
    const r = start();
    const f = r.s().offspring[0]!;
    const n = f.npc!;
    runN(r, 2);
    const t0 = r.engine.world.tick;
    r.ctx().damageNpc(n, 5, { kind: 'player', pid: 0 });
    runN(r, DEATH_TICKS);
    expect(f.npc).toBeNull();
    runN(r, OFFSPRING.respawn);
    expect(f.npc).not.toBeNull();
    expect(f.npc!.tile).toEqual(f.home);
    expect(r.engine.world.tick).toBe(t0 + DEATH_TICKS + OFFSPRING.respawn);
    expect(r.emits.seqs.has(SEQ.smallDeath)).toBe(true);
  });
});

describe('Scorpia: death', () => {
  it('plays 6256, takes her guardians, and the run is won 5 ticks later', () => {
    const r = start(NO_OFF);
    const b = r.s().boss;
    runN(r, 2);
    r.ctx().setNpcHp(b, 50);
    r.inst().onPlayerAttack!(b, r.ctx());
    r.ctx().damageNpc(b, 999, { kind: 'player', pid: 0 });
    const died = r.s().deathTick;
    expect(died).toBeGreaterThan(0);
    const rs = runN(r, DEATH_TICKS + 1);
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.guardian && !n.dead)).toEqual([]);
    expect(rs.find((x) => x.tick === died + DEATH_TICKS)!.status).toBe('won');
    expect(r.emits.seqs.has(SEQ.death)).toBe(true);
  });
});

/** Attack the guardians first while they are up, then her (the wiki's way when they cannot be frozen). */
const attackPlan = (r: Run) => {
  let pt = 0;
  return (): InputPacket[] => {
    const g = r.s().guardians.find((x) => !x.npc.dead);
    const target = g ? g.npc : r.s().boss;
    return [{ t: pt++, frameId: 0, kind: 'opnpc', index: target.index, op: 2 }];
  };
};

describe('Scorpia: a full kill with each preset', () => {
  for (const preset of scorpiaEncounter.info.presets) {
    it(`${preset.name}: the guardians come, the player kills them and her, the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      expect(createItemTables().combat(preset.equipment.weapon!.id)).toBeDefined();
      const r = start({ quickPrayersOn: true }, 7, preset);
      const rs = runN(r, 1500, attackPlan(r));
      expect(r.s().log.some((l) => l.kind === 'guardians')).toBe(true);
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Scorpia: the player dies with Invincible off', () => {
  it('standing beside her with no prayer and no food, the run is lost', () => {
    const r = start({ invincible: false });
    r.ctx().placePlayer(BESIDE);
    const rs = runN(r, 600, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Scorpia: asset manifest', () => {
  it('holds every npc, seq and spotanim the fight emits, and the lobby npc and region', () => {
    const m = scorpiaEncounter.assets({});
    const r = start({ antipoison: false, quickPrayersOn: true }, 7, scorpiaEncounter.info.presets[0]!);
    runN(r, 1500, attackPlan(r));
    r.inst().practice!('start', r.ctx());
    r.inst().practice!('guardians', r.ctx());
    expect(r.emits.npcs.size).toBe(3);
    for (const id of r.emits.npcs) expect(m.npcs).toContain(id);
    for (const id of r.emits.seqs) expect(m.seqs).toContain(id);
    for (const id of r.emits.spots) expect(m.spotAnims).toContain(id);
    expect(m.npcs).toContain(scorpiaEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(scorpiaEncounter.regions({}));
    for (const s of scorpiaEncounter.info.showcase!.seqs) expect(Object.values(SEQ)).toContain(s);
  });
});
