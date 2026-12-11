// The Nylocas room on the real engine over the room's walk mask (docs/bosses/nylocas.md 1): each recorded timing
// pinned, a full room to the kill with a 5-man virtual team, and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import { Collision, type ActorRef, type Encounter, type EncounterContext, type HitSpec, type InputPacket, type Loadout, type NpcController, type Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AFTER_CHANGE, AFTER_CHANGE_HIT, ATTACK_SEQ, BIG_HP, BOSS, BOSS_AFTER_LAST, NYLO_BLOCKED_BY_PRAYER, bossHitDelay, BOSS_DESPAWN, BOSS_HP, BOSS_MAX, BOSS_PRAYED_MAX, BOSS_TILE, FIRST_FORM_CHANGE,
  FIRST_WAVE, FORM_EVERY, LANE_TILE, LIFETIME, NYLO, NYLO_ATTACK_SPEED, PILLARS, PILLAR_ATTACK_SEQ, PILLAR_HP, PILLAR_NPC, PLANE,
  PLAYER_START, SMALL_DESPAWN, SMALL_HP, SPAWN_SEQ, SPLIT_DELAY, SPOT, WAVES, WAVE_GAP, capFor,
} from './data';
import { createFight, teamRoles, type NylocasInstance, type Nylo } from './fight';
import { nylocasEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const ME: ActorRef = { kind: 'player', pid: 0 };

/** Plane 1 walk mask of region 13122, y 4256 down to 4232, x from 3272 (a SIM_NET dump of buildCollision). */
const MASK = [
  '######################....#######################',
  '#################...###..###...##################',
  '#################..............##################',
  '#################..............##################',
  '##################............###################',
  '##################............###################',
  '##################............###################',
  '########................................#########',
  '########................................#########',
  '##################............###################',
  '##################............###################',
  '##################............###################',
  '#################..............##################',
  '#################..............##################',
  '#################...###..###...##################',
  '#######################..########################',
  '#######################..########################',
  '#######################..########################',
  '#######################..########################',
  '#######################..########################',
  '#######################..########################',
  '#######################..########################',
  '#######################..########################',
  '#######################..########################',
  '#################################################',
];

function room() {
  const m = createCollisionMap(3264, 4224, 64, 64);
  for (let y = 4224; y < 4288; y++) {
    for (let x = 3264; x < 3328; x++) {
      const row = MASK[4256 - y];
      const open = row !== undefined && x >= 3272 && row[x - 3272] === '.';
      if (!open) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'mapAnim', 'projectile', 'projectileToTile', 'queueHit', 'spawnNpc', 'despawnNpc', 'transformNpc', 'soundAt', 'heal', 'spotAnim', 'addLoc']);

function recording(c: EncounterContext, log: Call[]): EncounterContext {
  return new Proxy(c, {
    get(target, k) {
      const v = Reflect.get(target, k) as unknown;
      if (typeof v !== 'function') return v;
      const f = (v as (...a: unknown[]) => unknown).bind(target);
      return LOGGED.has(String(k)) ? (...a: unknown[]) => (log.push({ tick: target.now, fn: String(k), args: a }), f(...a)) : f;
    },
  });
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: NylocasInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...nylocasEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(recording(c, calls));
      const wrap = (ctl: NpcController | undefined): NpcController | undefined =>
        ctl && {
          tick: (n, cc) => ctl.tick(n, recording(cc, calls)),
          modifyIncoming: ctl.modifyIncoming && ((n, h, cc) => ctl.modifyIncoming!(n, h, recording(cc, calls))),
          onHit: ctl.onHit && ((n, d, b, cc, s) => ctl.onHit!(n, d, b, recording(cc, calls), s)),
          onDeath: (n, cc) => ctl.onDeath?.(n, recording(cc, calls)),
        };
      return {
        onTickStart: (cc) => inst.onTickStart!(recording(cc, calls)),
        controller: (n) => wrap(inst.controller(n)),
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, recording(cc, calls)),
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { teamDamage: false, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, inst: () => inst, ctx: () => recording(ctx, calls), calls, s: () => inst.state };
}
type Run = ReturnType<typeof start>;

const run = (r: Run, n: number, input: (t: number) => InputPacket[] = () => []): void => {
  for (let i = 0; i < n; i++) r.engine.runTick(input(r.engine.world.tick));
};
const runUntil = (r: Run, done: () => boolean, max: number, input: (t: number) => InputPacket[] = () => []): void => {
  for (let i = 0; i < max && !done(); i++) r.engine.runTick(input(r.engine.world.tick));
};
const of = (r: Run, fn: string): Call[] => r.calls.filter((c) => c.fn === fn);
const seqsOn = (r: Run, index: number, seq: number): number[] =>
  of(r, 'playSeq').filter((c) => (c.args[0] as ActorRef).kind === 'npc' && (c.args[0] as { index: number }).index === index && c.args[1] === seq).map((c) => c.tick);
const killAll = (r: Run): void => {
  for (const ny of r.s().nylos) if (!ny.npc.dead && ny.ended < 0) r.ctx().damageNpc(ny.npc, ny.npc.hp, ME);
};
const practice = (r: Run, id: string): void => r.inst().practice!(id, r.ctx());
const waveNylos = (r: Run, wave: number): Nylo[] => r.s().nylos.filter((n) => n.wave === wave && n.born === r.s().waveTicks[wave - 1]);

describe('Nylocas room start (nylocas.md 1, 4)', () => {
  it('places you in the room, four size-3 pillars with the party hp, lanes closed to you', () => {
    const r = start({ party: '4-man' });
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const pillars = r.engine.world.npcs.filter((n) => n.spawn.npcId === PILLAR_NPC);
    expect(pillars.map((p) => p.tile)).toEqual(Object.values(PILLARS));
    expect(pillars.every((p) => p.spawn.size === 3 && p.hp === PILLAR_HP[3] && p.spawn.attackable === false)).toBe(true);
    expect(r.engine.world.collision.canStep({ ...T(3290, 4248), size: 1 }, -1, 0)).toBe(false);
    expect(r.engine.world.collision.canStep({ ...T(3301, 4249), size: 1 }, 1, 0)).toBe(false);
    expect(r.engine.world.collision.canStep({ ...T(3295, 4243), size: 1 }, 0, -1)).toBe(false);
    expect(r.engine.world.collision.canStep({ ...T(3295, 4243), size: 1 }, 0, 1)).toBe(true);
  });

  it('scales nylo, pillar and boss hp by party', () => {
    expect([SMALL_HP[2], BIG_HP[2], PILLAR_HP[2], BOSS_HP[2]]).toEqual([8, 16, 236, 1875]);
    expect([SMALL_HP[4], BIG_HP[4], PILLAR_HP[4], BOSS_HP[4]]).toEqual([11, 22, 130, 2500]);
  });

  it('teammates take the other styles', () => {
    expect(teamRoles(1, 'melee')).toEqual([]);
    expect(teamRoles(2, 'melee')).toEqual([['ranged', 'magic']]);
    expect(teamRoles(3, 'ranged')).toEqual([['melee'], ['magic']]);
  });
});

describe('Nylocas waves (nylocas.md 2)', () => {
  it('wave 1 at start + 7 from the recorded lanes: melee east, magic south, ranged west', () => {
    const r = start();
    run(r, FIRST_WAVE + 1);
    expect(r.s().waveTicks[0]).toBe(FIRST_WAVE);
    const w = waveNylos(r, 1);
    expect(w.map((n) => [n.npc.spawn.npcId, n.npc.spawn.tile])).toEqual([
      [NYLO.incoming.small.melee, LANE_TILE.EN], [NYLO.incoming.small.magic, LANE_TILE.SE], [NYLO.incoming.small.ranged, LANE_TILE.WS],
    ]);
  });

  it('31 waves at the recorded gaps when the room is kept clear', () => {
    const r = start();
    runUntil(r, () => r.s().wave >= WAVES.length, 600, () => (killAll(r), []));
    const t = r.s().waveTicks;
    expect(t.length).toBe(31);
    for (let i = 1; i < t.length; i++) expect(t[i]! - t[i - 1]!).toBe(WAVE_GAP[i - 1]);
  });

  it('a due wave waits in 4-tick steps while the cap is reached', () => {
    const r = start();
    let stalled = 0;
    runUntil(r, () => r.s().wave >= 12, 800);
    const t = r.s().waveTicks;
    for (let i = 1; i < t.length; i++) {
      const late = t[i]! - t[i - 1]! - WAVE_GAP[i - 1]!;
      expect(late % 4).toBe(0);
      if (late > 0) stalled++;
    }
    expect(stalled).toBeGreaterThan(0);
    expect(capFor(20)).toBe(12);
    expect(capFor(21)).toBe(24);
  });

  it('a lane nylo walks 9 tiles in from spawn + 1; an aggressive one turns at spawn + 10', () => {
    const r = start();
    run(r, FIRST_WAVE + 9);
    const [melee, , ranged] = waveNylos(r, 1);
    expect(melee!.npc.tile).toEqual(T(3301, 4249));
    expect(ranged!.npc.tile).toEqual(T(3290, 4248));
    expect(ranged!.npc.spawn.npcId).toBe(NYLO.incoming.small.ranged);
    run(r, 1);
    // Recorded (OSRS-TOB-1 t892): the melee steps diagonally off the lane end, the ranged one turns aggressive.
    expect(melee!.npc.tile).toEqual(T(3300, 4250));
    expect(ranged!.npc.spawn.npcId).toBe(NYLO.fighting.small.ranged);
    expect(melee!.npc.spawn.npcId).toBe(NYLO.incoming.small.melee);
  });

  it('aggressive nylos: big ranged shoots 1560, magic hits through Protect from Magic', () => {
    expect(SPOT.rangedBig).toBe(1560);
    expect(NYLO_BLOCKED_BY_PRAYER).toEqual({ melee: true, ranged: true, magic: false });
    const r = start({ party: 'Solo', invincible: true }, 2);
    const bigRanged: number[] = [];
    for (let i = 0; i < 400; i++) {
      const before = of(r, 'projectile').length;
      run(r, 1);
      for (const c of of(r, 'projectile').slice(before)) {
        const p = c.args[0] as { spotAnimId: number; source: ActorRef };
        const ny = r.s().nylos.find((n) => n.ended < 0 && n.npc.index === (p.source as { index: number }).index);
        if (ny?.big && ny.style === 'ranged') bigRanged.push(p.spotAnimId);
      }
    }
    expect(bigRanged.length).toBeGreaterThan(0);
    for (const id of bigRanged) expect(id).toBe(SPOT.rangedBig);
    const hits = of(r, 'queueHit').map((c) => c.args[0] as HitSpec).filter((h) => h.label.startsWith('Nylocas') && !h.label.startsWith('Nylocas explosion'));
    expect(hits.some((h) => h.style === 'magic')).toBe(true);
    for (const h of hits) expect(h.blockedByPrayer).toBe(NYLO_BLOCKED_BY_PRAYER[h.style as 'melee' | 'ranged' | 'magic']);
  });

  it('wave 16 flashers change style at +5 and +7', () => {
    const r = start();
    run(r, 2);
    practice(r, 'wave16');
    run(r, 2);
    const t0 = r.s().waveTicks[0]!;
    const es = r.s().nylos.find((n) => n.born === t0 && n.npc.spawn.tile.x === LANE_TILE.ES.x && n.npc.spawn.tile.y === LANE_TILE.ES.y)!;
    expect(es.npc.spawn.npcId).toBe(NYLO.incoming.small.magic);
    run(r, 4);
    expect(es.npc.spawn.npcId).toBe(NYLO.incoming.small.melee);
    run(r, 2);
    expect(es.npc.spawn.npcId).toBe(NYLO.incoming.small.ranged);
  });
});

describe('Nylocas on the pillars (nylocas.md 3, 4)', () => {
  it('swings at its pillar every 3 ticks, 1 hp a swing', () => {
    const r = start();
    run(r, FIRST_WAVE + 40);
    const melee = waveNylos(r, 1)[0]!;
    const swings = seqsOn(r, melee.npc.index, PILLAR_ATTACK_SEQ.melee);
    expect(swings.length).toBeGreaterThan(3);
    for (let i = 1; i < swings.length; i++) expect(swings[i]! - swings[i - 1]!).toBe(NYLO_ATTACK_SPEED);
    expect(r.s().pillars.find((p) => p.id === 'NW')!.hp).toBeLessThan(PILLAR_HP[2]!);
  });

  it('self-destructs 52 ticks after its spawn', () => {
    const r = start();
    run(r, FIRST_WAVE + LIFETIME + 2);
    const det = r.s().log.filter((l) => l.what === 'detonate').map((l) => l.tick);
    expect(det[0]).toBe(FIRST_WAVE + LIFETIME);
    expect(of(r, 'mapAnim').some((c) => c.tick === FIRST_WAVE + LIFETIME && Object.values(SPOT.detonate).includes(c.args[1] as never))).toBe(true);
  });

  it('a small one leaves 2 ticks after the kill with its death map anim', () => {
    const r = start();
    run(r, FIRST_WAVE + 12);
    const ny = waveNylos(r, 1)[1]!;
    r.ctx().damageNpc(ny.npc, ny.npc.hp, ME);
    const k = r.engine.world.tick;
    run(r, 4);
    expect(of(r, 'mapAnim').find((c) => c.args[1] === SPOT.death.magic)!.tick).toBe(k + SMALL_DESPAWN);
    expect(ny.gone).toBe(true);
  });

  it('a big one splits into two smalls 5 ticks after its death, on its tile and the one north-east', () => {
    const r = start();
    runUntil(r, () => r.s().wave >= 4, 200, () => (killAll(r), []));
    run(r, 12);
    const big = waveNylos(r, 4).find((n) => n.big)!;
    const tile = big.npc.tile;
    r.ctx().damageNpc(big.npc, big.npc.hp, ME);
    const k = r.engine.world.tick;
    run(r, SPLIT_DELAY + 1);
    const kids = r.s().nylos.filter((n) => n.born === k + SPLIT_DELAY && !n.lane);
    expect(kids.map((n) => n.npc.spawn.tile)).toEqual([tile, T(tile.x + 1, tile.y + 1)]);
    expect(kids.every((n) => n.detonateAt === big.detonateAt && !n.big)).toBe(true);
  });

  it('the wrong style does no damage and locks you out of that nylo', () => {
    const r = start();
    run(r, FIRST_WAVE + 12);
    const ny = waveNylos(r, 1)[0]!;
    const ctl = r.inst().controller(ny.npc)!;
    expect(ctl.modifyIncoming!(ny.npc, { source: ME, style: 'magic', damage: 5 }, r.ctx())).toBe(0);
    expect(ctl.modifyIncoming!(ny.npc, { source: ME, style: 'melee', damage: 5 }, r.ctx())).toBe(0);
    expect(ny.lockedOut).toBe(true);
  });
});

describe('Nylocas Vasilias (nylocas.md 5)', () => {
  const toBoss = (r: Run): number => {
    run(r, 2);
    practice(r, 'boss');
    runUntil(r, () => r.s().bossForm === 'melee', 10);
    return r.s().log.find((l) => l.what === 'form')!.tick;
  };

  it('drops in as 8354 with seq 8075, takes the melee form 2 ticks later', () => {
    const r = start();
    const t = toBoss(r);
    const sp = r.s().log.find((l) => l.what === 'boss-spawn')!.tick;
    expect(t - sp).toBe(2);
    expect(seqsOn(r, r.s().boss!.index, SPAWN_SEQ)).toEqual([sp]);
    expect(r.s().boss!.tile).toEqual(BOSS_TILE);
    expect(r.s().boss!.spawn.npcId).toBe(BOSS.melee);
  });

  it('spawns 17 ticks after the last nylo is gone', () => {
    const r = start();
    runUntil(r, () => r.s().phase === 'boss', 2000, () => (killAll(r), []));
    expect(r.s().log.find((l) => l.what === 'boss-spawn')!.tick - r.s().lastGone).toBe(BOSS_AFTER_LAST);
  });

  it('changes to another form every 10 ticks from +9; attacks 3 ticks after a change, then every 4', () => {
    const r = start({ party: '5-man' });
    const t0 = toBoss(r);
    run(r, 75);
    const forms = r.s().log.filter((l) => l.what === 'form' && l.tick > t0);
    forms.forEach((f, i) => expect(f.tick - t0).toBe(FIRST_FORM_CHANGE + FORM_EVERY * i));
    for (let i = 1; i < forms.length; i++) expect(forms[i]!.style).not.toBe(forms[i - 1]!.style);
    const attacks = r.s().log.filter((l) => l.what === 'boss-attack');
    let seen = 0;
    for (const f of forms) {
      const after = attacks.filter((a) => a.tick > f.tick && a.tick < f.tick + FORM_EVERY).map((a) => a.tick - f.tick);
      if (!after.length) continue;
      seen++;
      expect(after[0]).toBe(AFTER_CHANGE);
      if (after[1] !== undefined) expect(after[1] - after[0]!).toBe(4);
    }
    expect(seen).toBeGreaterThan(3);
  });

  it('attacks 2 ticks after a change when a hit lands on it that tick', () => {
    const r = start({ party: '5-man' });
    const t0 = toBoss(r);
    const boss = r.s().boss!;
    const change = t0 + FIRST_FORM_CHANGE;
    run(r, change - r.engine.world.tick);
    // A hit landing on the change tick (the player phase, after the change).
    r.inst().controller(boss)!.modifyIncoming!(boss, { source: ME, style: r.s().bossForm as 'melee', damage: 5 }, r.ctx());
    run(r, FORM_EVERY);
    const first = r.s().log.find((l) => l.what === 'boss-attack' && l.tick > change)!;
    expect(first.tick - change).toBe(AFTER_CHANGE_HIT);
  });

  it('shoots from its centre tile and the hit lands floor(end / 30) ticks later', () => {
    expect([45, 55, 59].map(bossHitDelay)).toEqual([1, 1, 1]);
    expect([65, 69, 89].map(bossHitDelay)).toEqual([2, 2, 2]);
    const r = start({ party: 'Solo' });
    toBoss(r);
    r.ctx().placePlayer(T(3296, 4253)); // 4 tiles north of the centre tile (3296, 4249)
    // Hold the magic form so the melee form never walks the boss off its tile.
    r.s().bossForm = 'magic';
    r.s().nextForm = Number.MAX_SAFE_INTEGER;
    run(r, 30);
    const shots = of(r, 'projectile').map((c) => [c.tick, c.args[0] as { spotAnimId: number; sourceTile: Tile; startCycle: number; endCycle: number }] as const)
      .filter(([, p]) => p.spotAnimId === SPOT.bossMagic || p.spotAnimId === SPOT.bossRanged);
    expect(shots.length).toBeGreaterThan(4);
    const hits = of(r, 'queueHit').map((c) => [c.tick, c.args[0] as HitSpec] as const).filter(([, h]) => h.label.startsWith('Nylocas Vasilias') && h.style !== 'melee');
    for (const [t, p] of shots) {
      expect(p.sourceTile).toEqual(T(BOSS_TILE.x + 2, BOSS_TILE.y + 2));
      expect([p.startCycle, p.endCycle]).toEqual([25, 65]);
      expect(hits.find(([ht]) => ht === t)![1].applyTick).toBe(t + 2);
    }
  });

  it('the melee form walks to you when it picks you and you are not beside it', () => {
    const r = start({ party: 'Solo' });
    toBoss(r);
    r.ctx().placePlayer(T(3301, 4252));
    run(r, 6);
    const boss = r.s().boss!;
    expect(boss.tile).not.toEqual(BOSS_TILE);
    const melee = r.s().log.filter((l) => l.what === 'boss-attack' && l.style === 'melee');
    expect(melee.length).toBeGreaterThan(0);
  });

  it('melee is blocked by its prayer; ranged and magic land a tick later, 17 max through prayer, 70 off it', () => {
    const r = start({ party: 'Solo' });
    toBoss(r);
    r.engine.world.player; // solo: every attack is at you
    run(r, 120);
    const specs = of(r, 'queueHit').map((c) => [c.tick, c.args[0] as HitSpec] as const).filter(([, h]) => h.label.startsWith('Nylocas Vasilias') && !h.label.endsWith('reflect'));
    expect(specs.length).toBeGreaterThan(3);
    for (const [t, h] of specs) {
      expect(h.maxHit).toBe(BOSS_MAX);
      expect(h.blockedByPrayer).toBe(true);
      if (h.style === 'melee') { expect(h.prayed).toBeUndefined(); expect(h.applyTick).toBe(t); }
      else { expect(h.prayed).toEqual({ minHit: 0, maxHit: BOSS_PRAYED_MAX }); expect(h.applyTick).toBe(t + 1); }
    }
  });

  it('a hit of the wrong style heals it and comes back on you', () => {
    const r = start();
    toBoss(r);
    const boss = r.s().boss!;
    r.ctx().damageNpc(boss, 100, ME);
    const ctl = r.inst().controller(boss)!;
    const hp = boss.hp;
    expect(ctl.modifyIncoming!(boss, { source: ME, style: 'ranged', damage: 30 }, r.ctx())).toBe(0);
    expect(boss.hp).toBe(hp + 30);
    const back = of(r, 'queueHit').map((c) => c.args[0] as HitSpec).find((h) => h.label.endsWith('reflect'))!;
    expect([back.minHit, back.maxHit, back.style]).toEqual([30, 30, 'typeless']);
    expect(ctl.modifyIncoming!(boss, { source: ME, style: 'melee', damage: 30 }, r.ctx())).toBe(30);
  });

  it('dies with its form death seq and is removed 5 ticks later', () => {
    const r = start();
    toBoss(r);
    const boss = r.s().boss!;
    r.ctx().damageNpc(boss, boss.hp, ME);
    const k = r.engine.world.tick;
    run(r, BOSS_DESPAWN + 1);
    expect(r.s().deathTick).toBe(k);
    expect(of(r, 'despawnNpc').some((c) => c.tick === k + BOSS_DESPAWN)).toBe(true);
    expect(r.engine.runTick([]).status).toBe('won');
  });
});

describe('Nylocas full room', () => {
  it('a 5-man virtual team clears 31 waves and kills the boss', () => {
    const r = start({ party: '5-man', teamDamage: true, invincible: true }, 3);
    runUntil(r, () => r.s().phase === 'dead', 4000);
    expect(r.s().waveTicks.length).toBe(31);
    expect(r.s().phase).toBe('dead');
    expect(r.engine.runTick([]).status).toBe('won');
  });

  it('you die beside the boss with Invincible off and no prayers', () => {
    const r = start({ party: 'Solo', invincible: false, quickPrayersOn: false }, 5);
    run(r, 2);
    practice(r, 'boss');
    r.ctx().placePlayer(T(3298, 4248));
    runUntil(r, () => r.engine.world.player.dead, 3000);
    expect(r.engine.world.player.dead).toBe(true);
    expect(r.engine.runTick([]).status).toBe('lost');
  });
});

describe('Nylocas asset manifest', () => {
  it('holds every npc, seq, spotanim and sound the fight emits', () => {
    const r = start({ party: '5-man', teamDamage: true, invincible: true }, 3);
    runUntil(r, () => r.s().phase === 'dead', 4000);
    run(r, BOSS_DESPAWN + 2);
    const m = nylocasEncounter.assets({});
    const npcs = new Set([...of(r, 'spawnNpc').map((c) => (c.args[0] as { npcId: number }).npcId), ...of(r, 'transformNpc').map((c) => (c.args[1] as { npcId: number }).npcId)]);
    const seqs = new Set([...of(r, 'playSeq').map((c) => c.args[1] as number), ...r.engine.world.npcs.flatMap((n) => [n.spawn.standSeq, n.spawn.walkSeq]).filter((x) => x >= 0)]);
    const spots = new Set([...of(r, 'mapAnim').map((c) => c.args[1] as number), ...of(r, 'projectile').concat(of(r, 'projectileToTile')).map((c) => (c.args[0] as { spotAnimId: number }).spotAnimId)]);
    const sounds = new Set(of(r, 'soundAt').map((c) => c.args[1] as number));
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect(m.npcs).toContain(nylocasEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(nylocasEncounter.regions({}));
    for (const s of nylocasEncounter.info.showcase!.seqs) expect([ATTACK_SEQ.melee, SPAWN_SEQ]).toContain(s);
  });
});
