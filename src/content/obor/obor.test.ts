// Obor on the real engine over the pit's floor (docs/bosses/obor.md 1): each number of data.ts pinned, the
// recorded timings (replays/bosses/OSRS-Obor), a kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Prayer, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, DESPAWN_AFTER_DEATH, FIRST_ATTACK, HIT_DELAY, KNOCK_STUN, MAX_HIT, NPC_ID, OBOR_START, PIT, PIT_BLOCKED, PLANE,
  PLAYER_SEQ, PLAYER_START, RANGED_PRAYED_MAX, ROCKFALL_STEP, SEQ, SOUND, SPOT, stampFoot,
} from './data';
import { createFight, flybackTile, LABEL, lineTiles, stampOrigin, type OborInstance } from './fight';
import { oborAchievements } from './achievements';
import { oborEncounter } from '.';

/** The pit floor (map dump of region 12441 plane 0); everything else blocked. */
function pit() {
  const m = createCollisionMap(3072, 9792, 64, 64);
  const blocked = new Set(PIT_BLOCKED.map((t) => `${t.x},${t.y}`));
  for (let y = 9792; y < 9856; y++) {
    for (let x = 3072; x < 3136; x++) {
      const inside = x >= PIT.x0 && x <= PIT.x1 && y >= PIT.y0 && y <= PIT.y1 && !blocked.has(`${x},${y}`);
      if (!inside) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: OborInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...oborEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, quickPrayersOn: true, ...options }, loadout: lo, collision: pit(), items: createItemTables(), assets: NO_ASSETS, seed });
  // Hitpoints and prayer points topped up each tick (long runs would drain the prayer).
  const heal = () => {
    (engine.world.player.skills.hitpoints as { current: number }).current = 99;
    (engine.world.player as { prayerPoints: number }).prayerPoints = 99;
  };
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
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsBy = (rs: readonly TickReport[], label: string): Hit[] =>
  rs.flatMap((x) => x.events).filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const pray = (...ps: Prayer[]) => loadout({ quickPrayers: ps });
/** Tile beside his west side, his SW tile one east of it. */
function besideHim(r: Run) {
  const boss = r.s().boss!;
  r.ctx().moveNpc(boss, T(3092, 9801), 'teleport');
  r.ctx().placePlayer(T(3091, 9801));
}

describe('Obor: spawn (data.ts)', () => {
  it('the player on the climb tile, Obor 2x2 with 120 hp on his spawn tile', () => {
    const r = start();
    const boss = r.s().boss!;
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(boss.tile).toEqual(OBOR_START);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.combatLevel]).toEqual([2, 120, NPC_ID, 106]);
    expect([boss.spawn.standSeq, boss.spawn.walkSeq]).toEqual([4650, 4649]);
  });
});

describe('Obor: timings (replays/bosses/OSRS-Obor)', () => {
  it('first attack is the stamp on tick FIRST_ATTACK, then one every 6 ticks', () => {
    const r = start({}, 3, pray('protect_from_missiles'));
    runN(r, 300);
    const a = r.s().attacks;
    expect(a[0]!.tick).toBe(FIRST_ATTACK);
    expect(a[0]!.kind).toBe('ranged');
    expect(a.length).toBeGreaterThan(40);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(ATTACK_SPEED);
  });

  it('a stamp lands 2 ticks after its seq, melee 1 tick (2 with a flyback)', () => {
    const r = start({}, 5);
    besideHim(r);
    const rs = runN(r, 240);
    const at = (t: number) => rs.find((x) => x.tick === t);
    for (const a of r.s().attacks.filter((x) => x.tick + 2 < 240)) {
      const delay = a.kind === 'ranged' ? HIT_DELAY.stamp : a.knock === 'flyback' ? HIT_DELAY.flyback : HIT_DELAY.melee;
      expect(hitsBy([at(a.tick + delay)!], a.kind === 'ranged' ? LABEL.ranged : LABEL.melee).length, `attack t${a.tick}`).toBe(1);
    }
    expect([HIT_DELAY.stamp, HIT_DELAY.melee, HIT_DELAY.flyback]).toEqual([2, 1, 2]);
  });

  it('stamp: impact on his footprint at once, the rockfall line to the player a tick later, 6 cycles a tile', () => {
    const r = start();
    runN(r, FIRST_ATTACK);
    const snap = r.engine.snapshot();
    const impact = snap.mapAnims.filter((m) => m.spotAnimId === SPOT.stampImpact);
    expect(impact.length).toBe(1);
    const boss = r.s().boss!;
    expect(impact[0]!.tile.x - boss.tile.x).toBeGreaterThanOrEqual(0);
    expect(impact[0]!.tile.x - boss.tile.x).toBeLessThan(2);
    runN(r, 1);
    const line = r.s().rockfall.get(FIRST_ATTACK)!;
    expect(line.at(-1)).toEqual(r.engine.world.player.tile);
    const rocks = r.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.rockfall);
    expect(rocks.map((m) => `${m.tile.x},${m.tile.y}`)).toEqual(line.map((t) => `${t.x},${t.y}`));
    const starts = rocks.map((m) => m.startCycle);
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBe(ROCKFALL_STEP);
    expect(r.engine.snapshot().sounds.map((x) => x.soundId)).toEqual(expect.arrayContaining([SOUND.rockfallA, SOUND.rockfallB]));
  });

  it('the impact tile is the footprint tile of his leading foot (14 of 14 recorded stamps)', () => {
    // Facing his last wander step: t119 east (1,0), t199 south-west (0,0), t271 / t387 west (0,1), t454 south-east (1,0).
    expect([stampFoot(1, 0), stampFoot(-1, -1), stampFoot(-1, 0), stampFoot(1, -1)]).toEqual([
      { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 },
    ]);
    // Facing the player north of him (t131 ... t466, t327): his NE tile; south -> SW.
    expect([stampFoot(0, 1), stampFoot(0, -1)]).toEqual([{ x: 1, y: 1 }, { x: 0, y: 0 }]);
    const r = start();
    const boss = r.s().boss!;
    // t131: Obor on (3093, 9802), the player on (3094, 9804) -> impact (3094, 9803).
    r.ctx().moveNpc(boss, T(3093, 9802), 'teleport');
    expect(stampOrigin(boss, T(3094, 9804))).toEqual(T(3094, 9803));
    // t327: from his spawn (3092, 9799) with the player north on (3092, 9804) -> (3093, 9800); the fight's opener with
    // the player on (3091, 9804) is north of his centre too.
    const atSpawn = start().s().boss!;
    expect(stampOrigin(atSpawn, T(3092, 9804))).toEqual(T(3093, 9800));
    const f = start();
    runN(f, FIRST_ATTACK);
    expect(f.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.stampImpact).map((m) => m.tile)).toEqual([T(3093, 9800)]);
    // Due east of him: his SE tile.
    expect(stampOrigin(atSpawn, T(3095, 9799))).toEqual(T(3093, 9799));
  });

  it('a player splat on him plays 451, zeros too; his death plays 450', () => {
    const r = start();
    const boss = r.s().boss!;
    runN(r, 2);
    const sounds: number[] = [];
    const inst = r.inst();
    const orig = inst.onTickStart?.bind(inst);
    (inst as { onTickStart?: (c: EncounterContext) => void }).onTickStart = (c) => {
      orig?.(c);
      if (c.now === 4) c.damageNpc(boss, 0, { kind: 'player', pid: 0 });
      if (c.now === 5) c.damageNpc(boss, 999, { kind: 'player', pid: 0 });
    };
    for (let i = 0; i < 3; i++) {
      r.engine.runTick([]);
      sounds.push(...r.engine.snapshot().sounds.filter((x) => x.soundId === SOUND.hurt || x.soundId === SOUND.death).map((x) => x.soundId));
    }
    expect(sounds).toEqual([SOUND.hurt, SOUND.hurt, SOUND.death]);
  });

  it('the rockfall line matches the recorded tiles (t200: impact 3088,9797 to the player on 3091,9804)', () => {
    const line = lineTiles(T(3088, 9797), T(3091, 9804)).map((t) => `${t.x},${t.y}`);
    expect(line).toEqual(['3088,9798', '3088,9799', '3089,9800', '3089,9801', '3090,9802', '3090,9803', '3091,9804']);
    // t120: (3094,9801) is the first rock, one step from the impact on (3095,9801).
    expect(lineTiles(T(3095, 9801), T(3091, 9804)).map((t) => `${t.x},${t.y}`)).toEqual(['3094,9801', '3093,9802', '3092,9803', '3091,9804']);
  });
});

describe('Obor: hits (wiki Obor 15429458)', () => {
  it('melee up to 22, ranged up to 26, Protect from Missiles halves the ranged hit', () => {
    const r = start({ knockback: false }, 2);
    besideHim(r);
    const rs = runN(r, 900);
    const mel = hitsBy(rs, LABEL.melee).map((h) => h.damage);
    const rng = hitsBy(rs, LABEL.ranged).map((h) => h.damage);
    expect(Math.max(...mel)).toBeLessThanOrEqual(MAX_HIT.melee);
    expect(Math.max(...mel)).toBeGreaterThan(15);
    expect(Math.max(...rng)).toBeLessThanOrEqual(MAX_HIT.ranged);
    expect(Math.max(...rng)).toBeGreaterThan(RANGED_PRAYED_MAX);
    const p = start({ knockback: false }, 2, pray('protect_from_missiles'));
    besideHim(p);
    const prs = runN(p, 900);
    const prayed = hitsBy(prs, LABEL.ranged);
    expect(prayed.length).toBeGreaterThan(20);
    expect(Math.max(...prayed.map((h) => h.damage))).toBeLessThanOrEqual(RANGED_PRAYED_MAX);
  });

  it('beside him: 1/3 ranged with Protect from Missiles, 1/2 with Protect from Melee', () => {
    const share = (pr: Prayer) => {
      const r = start({ knockback: false }, 9, pray(pr));
      besideHim(r);
      runN(r, 1800);
      const a = r.s().attacks.slice(1);
      return a.filter((x) => x.kind === 'ranged').length / a.length;
    };
    expect(share('protect_from_missiles')).toBeGreaterThan(0.24);
    expect(share('protect_from_missiles')).toBeLessThan(0.43);
    expect(share('protect_from_melee')).toBeGreaterThan(0.4);
    expect(share('protect_from_melee')).toBeLessThan(0.6);
  });

  it('from afar he stamps, and with Protect from Missiles walks in until he is beside you', () => {
    const r = start({}, 4, pray('protect_from_missiles'));
    runN(r, 12);
    const boss = r.s().boss!;
    expect(r.engine.world.inMeleeRange({ ...boss.tile, size: 2 }, { ...r.engine.world.player.tile, size: 1 })).toBe(true);
    expect(r.s().attacks[0]!.kind).toBe('ranged');
  });
});

describe('Obor: knockback', () => {
  it('a knockdown plays 7210 with spotanim 98 on the splat tick and stuns until splat + 2', () => {
    const r = start({}, 11, pray('protect_from_missiles'));
    besideHim(r);
    const rs = runN(r, 300);
    const kd = r.s().attacks.find((a) => a.knock === 'knockdown')!;
    expect(kd).toBeDefined();
    // Replay to the splat tick to look at the snapshot.
    const q = start({}, 11, pray('protect_from_missiles'));
    besideHim(q);
    runN(q, kd.tick + 1);
    const me = q.engine.snapshot().actors.find((a) => a.kind === 'player')!;
    expect(me.actionSeq?.seqId).toBe(PLAYER_SEQ.knockdown);
    expect(me.spotAnims.map((s) => s.spotAnimId)).toContain(SPOT.knockdown);
    expect(q.engine.snapshot().sounds.map((x) => x.soundId)).toContain(SOUND.knockdown);
    expect(KNOCK_STUN).toBe(2);
    expect(rs.length).toBe(300);
  });

  it('a flyback pushes the player up to 2 tiles away and stops at a wall', () => {
    const r = start({ knockback: false });
    const boss = r.s().boss!;
    r.ctx().moveNpc(boss, T(3092, 9799), 'teleport');
    r.ctx().placePlayer(T(3092, 9801));
    expect(flybackTile(r.engine.world, boss, 2)).toEqual(T(3092, 9803));
    r.ctx().moveNpc(boss, T(3091, 9802), 'teleport');
    r.ctx().placePlayer(T(3091, 9804));
    // Against the north wall: the recorded flyback (t211) left the player on (3091, 9804).
    expect(flybackTile(r.engine.world, boss, 2)).toEqual(T(3091, 9804));
  });

  it('the practice action makes his next melee a flyback; the option turns knocks off', () => {
    const r = start({}, 1, pray('protect_from_missiles'));
    besideHim(r);
    r.inst().practice!('flyback', r.ctx());
    runN(r, 60);
    expect(r.s().attacks.find((a) => a.kind === 'melee')!.knock).toBe('flyback');
    const off = start({ knockback: false }, 11, pray('protect_from_missiles'));
    besideHim(off);
    runN(off, 400);
    expect(off.s().attacks.every((a) => a.knock === null)).toBe(true);
  });
});

describe('Obor: death', () => {
  it('plays 4653, is removed 4 ticks later and the run is won', () => {
    const r = start();
    const boss = r.s().boss!;
    runN(r, 3);
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const died = r.s().deathTick;
    const rs = runN(r, DESPAWN_AFTER_DEATH + 1);
    expect(SEQ.death).toBe(4653);
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH - 1)!.status).toBe('running');
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH)!.status).toBe('won');
  });

  it('with Invincible off and no prayer the player dies and the run is lost', () => {
    const r = start({ invincible: false }, 6, loadout({ stats: { attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, prayer: 1, hitpoints: 10, agility: 1 } }));
    const rs = runN(r, 400, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Obor: a full kill with each preset', () => {
  for (const preset of oborEncounter.info.presets) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; a cache-only weapon is swapped for the whip here.
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 4151, qty: 1 }, ammo: undefined } });
      const boss = r.s().boss!;
      let pt = 0;
      const rs = runN(r, 800, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 }]);
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Obor: asset manifest and achievements', () => {
  it('holds every npc, seq, spotanim and server sound the fight emits', () => {
    const m = oborEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>();
    const r = start({}, 11, pray('protect_from_missiles'));
    besideHim(r);
    r.inst().practice!('flyback', r.ctx());
    for (let i = 0; i < 400; i++) {
      r.heal();
      if (i === 380) r.ctx().damageNpc(r.s().boss!, 999, { kind: 'player', pid: 0 });
      r.engine.runTick([]);
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        // The player's own seqs (block, eat) are the engine's; only the ones this fight plays are counted.
        if (a.actionSeq && (a.kind === 'npc' || Object.values(PLAYER_SEQ).includes(a.actionSeq.seqId as never))) seqs.add(a.actionSeq.seqId);
        for (const s of a.spotAnims) spots.add(s.spotAnimId);
      }
      for (const ma of snap.mapAnims) spots.add(ma.spotAnimId);
    }
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of Object.values(SOUND)) expect(m.sounds).toContain(id);
    expect(seqs).toEqual(new Set([SEQ.melee, SEQ.stamp, SEQ.death, PLAYER_SEQ.rockfall, PLAYER_SEQ.knockdown, PLAYER_SEQ.flyback]));
    expect(m.npcs).toContain(oborEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual([12441]);
    for (const id of oborEncounter.info.showcase!.seqs) expect(Object.values(SEQ)).toContain(id);
  });

  it('Squashing the Giant fails on a hit off prayer', () => {
    const task = oborAchievements.tasks[0]!;
    const hit = (prayed: Prayer | null) => ({ kind: 'hit' as const, tick: 1, source: { kind: 'npc' as const, index: 0 }, target: { kind: 'player' as const, pid: 0 }, style: 'melee' as const, damage: 5, prayed, label: LABEL.melee });
    const run = (prayed: Prayer | null) => ({ encounterId: 'obor', options: {}, durationTicks: 1, ticks: [{ tick: 1, events: [hit(prayed)] }] }) as unknown as Parameters<typeof task.check>[0];
    expect(task.check(run(null), { kills: 1 })).toBe(false);
    expect(task.check(run('protect_from_missiles'), { kills: 1 })).toBe(true);
  });
});
