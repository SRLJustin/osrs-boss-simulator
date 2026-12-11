// The Mimic on the real engine over a mask of his room (docs/bosses/mimic.md): each timing pinned, a full fight to
// the kill with a preset, one to the player's death, and the manifest against every id the fight emits.

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterInstance, type EncounterOptions, type InputPacket,
  type NpcController, type TickReport, type Tile,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOSS_START, CANDY, CHALLENGE_OP, DEATH_TICKS, FIRST_ATTACK, FLOOR, MINION, MINION_TIMING, NPC, PLANE, PLAYER_START, REGION, SEQ, SPOT, stompDamage,
} from './data';
import { LABEL, type MimicInstance } from './fight';
import { PRESETS } from './presets';
import { mimicAchievements } from './achievements';
import { mimicEncounter } from '.';

const PLAYER = { kind: 'player', pid: 0 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Region 10819 plane 1 floor from the cache collision dump: x 2713-2726, y 4314-4323, the rest solid. */
function room() {
  const m = createCollisionMap(2688, 4288, 64, 64);
  for (let y = 4288; y < 4352; y++) {
    for (let x = 2688; x < 2752; x++) {
      if (!(x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

/** Ids the fight sends, collected through every ctx it is handed (create, controllers, tick start). */
interface Emitted { seqs: Set<number>; spots: Set<number>; npcs: Set<number> }
function recording(ctx: EncounterContext, out: Emitted): EncounterContext {
  return new Proxy(ctx, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'playSeq') out.seqs.add(a[1] as number);
        if (key === 'spotAnim' || key === 'mapAnim') out.spots.add(a[1] as number);
        if (key === 'projectile' || key === 'projectileToTile') out.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (key === 'spawnNpc') out.npcs.add((a[0] as { npcId: number }).npcId);
        return f.apply(target, a);
      };
    },
  });
}
function wrapController(c: NpcController, out: Emitted): NpcController {
  return {
    ...c,
    tick: (n, x) => c.tick(n, recording(x, out)),
    ...(c.onDeath ? { onDeath: (n, x) => c.onDeath!(n, recording(x, out)) } : {}),
  };
}

/** A fight already challenged (the casket woken on the first tick), unless `asleep`. */
function start(options: EncounterOptions = {}, seed = 1, l = loadout(), asleep = false) {
  let ctx!: EncounterContext;
  let inst!: MimicInstance;
  const out: Emitted = { seqs: new Set(), spots: new Set(), npcs: new Set() };
  const enc: Encounter = {
    ...mimicEncounter,
    create: (c) => {
      ctx = c;
      inst = mimicEncounter.create(recording(c, out)) as MimicInstance;
      const wrapped: EncounterInstance = {
        ...inst,
        onTickStart: (x) => inst.onTickStart!(recording(x, out)),
        controller: (n) => {
          const k = inst.controller(n);
          return k && wrapController(k, out);
        },
      };
      return wrapped;
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = engine.world.npcs.find((n) => n.spawn.boss)!;
  if (!asleep) inst.practice!('start', ctx);
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss, out };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (reps: TickReport[], label?: string) =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((e) => ({ ...e, at: rep.tick })));
/** The player on his south side, in the middle. */
const southOf = (r: Run): Tile => T(r.boss.tile.x + 2, r.boss.tile.y - 1);
const minions = (r: Run) => r.engine.world.npcs.filter((n) => n.index !== r.boss.index && !n.dead);
/** Kill him at the start of the next tick (a kill between ticks reaches no report). */
function killInsideTick(r: Run): void {
  const inst = r.inst();
  const orig = inst.onTickStart!;
  let done = false;
  (inst as { onTickStart: typeof orig }).onTickStart = (c) => {
    orig(c);
    if (done) return;
    done = true;
    c.damageNpc(r.boss, r.boss.hp, PLAYER);
  };
}
/** Tick of each logged action of one kind. */
const actions = (r: Run, what: string): number[] => r.s().log.filter(([, a]) => a === what).map(([t]) => t);

describe('The Mimic setup', () => {
  it('a 5x5 Mimic of 230 hitpoints against the north wall, the player three tiles south (plane 1)', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.boss.tile).toEqual(BOSS_START);
    expect(r.boss.spawn.size).toBe(5);
    expect(r.boss.maxHp).toBe(230);
    expect(r.boss.spawn.freezable).toBe(true);
    // His footprint and the start tile sit on the cache floor.
    const m = room();
    for (let dx = 0; dx < 5; dx++) for (let dy = 0; dy < 5; dy++) expect(m.flags(BOSS_START.x + dx, BOSS_START.y + dy, PLANE) & Collision.BlockMovementFull).toBe(0);
    expect(m.flags(PLAYER_START.x, PLAYER_START.y, PLANE) & Collision.BlockMovementFull).toBe(0);
  });

  it('opens as the casket (7979, no Attack); Challenge walks to it and turns the same npc into the fighting Mimic', () => {
    const r = start({}, 1, loadout(), true);
    const idx = r.boss.index;
    expect(r.boss.spawn.npcId).toBe(NPC.casket);
    expect(r.boss.spawn.attackable).toBe(false);
    run(r, 6);
    expect(r.s().log).toEqual([]);
    expect(r.boss.tile).toEqual(BOSS_START);
    tick(r, [{ t: 0, frameId: 0, kind: 'opnpc', index: idx, op: CHALLENGE_OP }]);
    let n = 0;
    while (r.s().wokeAt < 0 && n++ < 10) tick(r);
    expect(r.s().wokeAt).toBeGreaterThan(0);
    // He woke when the player stood beside him.
    expect(r.engine.world.inMeleeRange({ ...r.boss.tile, size: 5 }, { ...r.engine.world.player.tile, size: 1 })).toBe(true);
    expect(r.boss.index).toBe(idx);
    expect(r.boss.spawn.npcId).toBe(NPC.mimic);
    expect(r.boss.spawn.attackable).toBe(true);
    expect(r.boss.hp).toBe(230);
    run(r, FIRST_ATTACK);
    expect(r.s().log[0]![0]).toBe(r.s().wokeAt + FIRST_ATTACK);
  });

  it('info: Unfinished, plane 1, a showcase of his own seqs, practice for each special, one achievement', () => {
    const i = mimicEncounter.info;
    expect(i.tags).toContain('Unfinished');
    expect(i.lobbyNpcId).toBe(NPC.mimic);
    expect(i.showcase!.seqs).toEqual([SEQ.melee, SEQ.candy]);
    expect(mimicEncounter.planes!({})).toEqual([PLANE]);
    expect(mimicEncounter.regions({})).toEqual([REGION]);
    expect(i.practice.map((p) => p.id)).toEqual(['start', 'candy', 'stomp']);
    expect(mimicAchievements.tasks.map((t) => t.tier)).toEqual(['elite']);
    for (const p of PRESETS) {
      expect(p.inventory).toHaveLength(28);
      expect(p.quickPrayers).toContain('protect_from_melee');
    }
  });
});

describe('The Mimic attacks', () => {
  it('attacks FIRST_ATTACK ticks in, then every 3 ticks beside the player (W 3 ticks)', () => {
    const r = start();
    r.ctx().placePlayer(southOf(r));
    const t0 = r.engine.world.tick;
    for (let i = 0; i < 30; i++) {
      tick(r);
      // Stay beside him: a stomp step is undone by standing south of him again.
      if (r.engine.world.player.tile.y >= r.boss.tile.y) r.ctx().placePlayer(southOf(r));
    }
    const ticks = r.s().log.map(([t]) => t);
    expect(ticks[0]).toBe(t0 + FIRST_ATTACK);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
    const kinds = new Set(r.s().log.map(([, a]) => a));
    expect(kinds.has('melee')).toBe(true);
    expect(kinds.has('candy')).toBe(true);
  });

  it('melee is a crush hit of max 23 on the swing tick, blocked by Protect from Melee', () => {
    const r = start({ quickPrayersOn: false });
    r.ctx().placePlayer(southOf(r));
    const reps: TickReport[] = [];
    for (let i = 0; i < 60; i++) {
      reps.push(tick(r));
      if (r.engine.world.player.tile.y >= r.boss.tile.y) r.ctx().placePlayer(southOf(r));
    }
    const melee = hits(reps, LABEL.melee);
    expect(melee.length).toBeGreaterThan(0);
    expect(melee.every((h) => h.damage <= 23)).toBe(true);
    expect(melee.map((h) => h.at)).toEqual(actions(r, 'melee').filter((t) => t <= reps[reps.length - 1]!.tick));
  });

  it('out of reach he throws candy every 3 ticks; it lands ceil((30 + 40 x distance) / 30) ticks later', () => {
    const r = start();
    // The far corner: still out of reach when he throws.
    r.ctx().placePlayer(T(FLOOR.x0, FLOOR.y0));
    run(r, FIRST_ATTACK);
    expect(actions(r, 'candy')).toEqual([r.engine.world.tick]);
    // He walks before he throws: the distance is from where he stands now.
    const dist = r.engine.world.distance({ ...r.boss.tile, size: 5 }, { ...T(FLOOR.x0, FLOOR.y0), size: 1 });
    expect(dist).toBeGreaterThan(1);
    const lands = Math.ceil((CANDY.start + dist * CANDY.perTile) / 30);
    const reps = run(r, lands);
    const purple = hits(reps, LABEL.candy);
    // Three purple candies (your tile, east, west) all reach the player's tile.
    expect(purple.map((h) => h.at)).toEqual(Array(3).fill(r.engine.world.tick));
    expect(purple.every((h) => h.damage >= 8 && h.damage <= 12)).toBe(true);
  });

  it('red, green and blue bring one Warrior, Ranger and Mage each where they land; later throws are all purple while they live', () => {
    const r = start();
    // Middle of the floor, so north, south and north-east of the player are floor tiles.
    const p = T(2716, 4316);
    r.ctx().placePlayer(p);
    r.inst().practice!('candy', r.ctx());
    // Three tiles from his footprint: the candies land ceil((30 + 120) / 30) = 5 ticks later.
    run(r, 5);
    const got = minions(r).map((n) => [n.spawn.npcId, n.tile.x - p.x, n.tile.y - p.y]).sort((a, b) => a[0]! - b[0]!);
    expect(got).toEqual([[NPC.warrior, 0, 1], [NPC.ranger, 0, -1], [NPC.mage, 1, 1]]);
    expect(minions(r).map((n) => n.maxHp)).toEqual([40, 40, 40]);
    run(r, 12);
    expect(minions(r).filter((n) => n.spawn.npcId === NPC.warrior)).toHaveLength(1);
    expect(minions(r).filter((n) => n.spawn.npcId === NPC.ranger)).toHaveLength(1);
    expect(minions(r).filter((n) => n.spawn.npcId === NPC.mage)).toHaveLength(1);
  });

  it('the minions attack at 5 / 4 / 4 ticks (W) with their own styles', () => {
    const r = start();
    r.ctx().placePlayer(T(2716, 4316));
    r.inst().practice!('candy', r.ctx());
    const reps = run(r, 40);
    const at = (label: string) => hits(reps, label).map((h) => h.at);
    for (const [label, speed] of [[LABEL.warrior, MINION.warrior.combat.attackSpeed], [LABEL.mage, MINION.mage.combat.attackSpeed]] as const) {
      const ts = at(label);
      expect(ts.length).toBeGreaterThan(2);
      for (let i = 1; i < ts.length; i++) expect(ts[i]! - ts[i - 1]!).toBe(speed);
    }
    expect(MINION.warrior.combat.attackSpeed).toBe(5);
    expect(MINION.ranger.combat.attackSpeed).toBe(4);
    expect(hits(reps, LABEL.ranger).length).toBeGreaterThan(0);
    expect(hits(reps, LABEL.warrior).every((h) => h.style === 'melee' && h.damage <= 18)).toBe(true);
    expect(hits(reps, LABEL.ranger).every((h) => h.style === 'ranged' && h.damage <= 12)).toBe(true);
    expect(hits(reps, LABEL.mage).every((h) => h.style === 'magic' && h.damage <= 16)).toBe(true);
  });

  it("the ranger's arrow lands ceil((10 + 25 x distance) / 30) ticks after the shot", () => {
    const a = MINION_TIMING.arrow;
    expect([1, 2, 4, 8].map((d) => Math.max(1, Math.ceil((a.start + d * a.perTile) / 30)))).toEqual([2, 2, 4, 7]);
  });
});

describe('The Mimic stomp', () => {
  it('under him every tick hurts 1-1-1-2-2-2-3-... capped at 6 (W); stepping out resets it', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 15, 16, 30].map(stompDamage)).toEqual([1, 1, 1, 2, 2, 2, 3, 5, 6, 6]);
    const r = start({ quickPrayersOn: false });
    r.ctx().placePlayer(T(r.boss.tile.x + 2, r.boss.tile.y + 2));
    const reps = run(r, 8);
    expect(hits(reps, LABEL.stomp).map((h) => h.damage)).toEqual([1, 1, 1, 2, 2, 2, 3, 3]);
    r.ctx().placePlayer(T(FLOOR.x0, FLOOR.y0));
    tick(r);
    expect(r.s().under).toBe(0);
  });

  it('the stomp practice steps him one tile onto the player beside him', () => {
    const r = start();
    const before = { ...r.boss.tile };
    r.inst().practice!('stomp', r.ctx());
    const p = r.engine.world.player.tile;
    expect(r.boss.tile).toEqual({ x: before.x, y: before.y - 1, plane: PLANE });
    expect(p.x >= r.boss.tile.x && p.x < r.boss.tile.x + 5 && p.y >= r.boss.tile.y && p.y < r.boss.tile.y + 5).toBe(true);
    expect(hits(run(r, 1), LABEL.stomp).map((h) => h.damage)).toEqual([1]);
  });
});

describe('The Mimic death', () => {
  it('plays 8310, his minions go a tick later, he is removed DEATH_TICKS later and the fight is won', () => {
    const r = start();
    r.ctx().placePlayer(T(2716, 4316));
    r.inst().practice!('candy', r.ctx());
    run(r, 5);
    expect(minions(r)).toHaveLength(3);
    killInsideTick(r);
    const reps = run(r, DEATH_TICKS + 1);
    expect(r.out.seqs.has(SEQ.death)).toBe(true);
    expect(minions(r)).toHaveLength(0);
    expect(reps.slice(0, DEATH_TICKS).every((rep) => rep.status === 'running')).toBe(true);
    expect(reps[DEATH_TICKS]!.status).toBe('won');
  });
});

describe('The Mimic full fights', () => {
  it('a melee run to the kill (whip, Piety, Protect from Melee)', () => {
    const preset = PRESETS[1]!;
    const r = start({ invincible: true }, 7, preset);
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 3000 && status === 'running'; n++) {
      status = tick(r, n % 4 === 0 && !r.engine.world.player.interaction && !r.boss.dead ? [pk.attack(r.boss.index)] : []).status;
    }
    expect(status).toBe('won');
    expect(actions(r, 'melee').length + actions(r, 'candy').length).toBeGreaterThan(3);
  }, 60_000);

  it('with Invincible off, a player standing in it unprotected dies', () => {
    const r = start({ invincible: false, quickPrayersOn: false });
    r.ctx().placePlayer(southOf(r));
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 600 && status === 'running'; n++) status = tick(r).status;
    expect(status).toBe('lost');
  });

  it('the manifest holds every npc, seq and spotanim the fight sends', () => {
    const r = start({}, 3, PRESETS[1]!);
    r.ctx().placePlayer(T(2716, 4316));
    run(r, 60);
    r.inst().practice!('stomp', r.ctx());
    run(r, 20);
    killInsideTick(r);
    run(r, DEATH_TICKS + 2);
    const m = mimicEncounter.assets({});
    for (const id of r.out.npcs) expect(m.npcs).toContain(id);
    for (const id of r.out.seqs) expect(m.seqs).toContain(id);
    for (const id of r.out.spots) expect(m.spotAnims).toContain(id);
    expect(r.out.spots.has(SPOT.purple)).toBe(true);
    expect(m.regions).toEqual([REGION]);
  });
});
