// Ba-Ba on the real engine over a mask of her room (docs/bosses/baba.md): each timing pinned, a kill and a death.

import { describe, expect, it } from 'vitest';
import { Collision, type ActorRef, type CombatEvent, type Encounter, type EncounterContext, type EncounterInstance, type InputPacket, type Loadout, type NpcController, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ARENA, ATTACK, BABOON, BASE_X, BASE_Y, BOSS_TILE, BOULDER_KNOCK, BOULDER_KNOCK_DASH, BOULDER_SPAWN_X, COFFIN, LANES, NPC, PHASE,
  PLAYER_START, SEQ, SHOCKWAVE, SOUND, SPOT, STOMP, THROW_TICKS, boulderHp, bossHitpoints, inShockwave, local, readSettings,
  rockfallTiming, scaled, shockwaveShape,
} from './data';
import { createFight, type BabaInstance } from './fight';
import { babaEncounter } from '.';

/** The floor (columns 22..42, rows 25..39) open, the rest blocked. */
function room() {
  const m = createCollisionMap(BASE_X, BASE_Y, 64, 64);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++)
      if (x < ARENA.x0 || x > ARENA.x1 || y < ARENA.y0 || y > ARENA.y1) m.add(BASE_X + x, BASE_Y + y, 0, Collision.Object);
  return m;
}

type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const PLAYER: ActorRef = { kind: 'player', pid: 0 };

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: BabaInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = {
    ...babaEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(c);
      return inst;
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, inst, ctx };
}

type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (rs: TickReport[], label?: string): { tick: number; hit: Hit }[] =>
  rs.flatMap((t) => t.events.filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((hit) => ({ tick: t.tick, hit })));
function until(r: Run, ok: () => boolean, max = 600): TickReport[] {
  const out: TickReport[] = [];
  while (!ok() && out.length < max) out.push(tick(r));
  return out;
}
/** West of her body, touching it: melee reach. */
const BESIDE = local(38, 32);
const prayMelee: InputPacket = { kind: 'prayer', prayer: 'protect_from_melee', t: 0, frameId: 0 };
const hitBoss = (r: Run, amount: number): void => r.ctx.damageNpc(r.inst.boss, amount, PLAYER);
const toThird = (r: Run, k: number): void => hitBoss(r, r.inst.boss.hp - Math.floor((r.inst.boss.maxHp * k) / 3));

describe('rules', () => {
  it('scales hitpoints like the recorded solo raids', () => {
    expect(bossHitpoints(0, 0)).toBe(380);
    expect(bossHitpoints(500, 4)).toBe(1400);
    expect(bossHitpoints(500, 6)).toBe(1520);
    expect(bossHitpoints(750, 5)).toBe(1950);
    expect(scaled(24, 0, 0)).toBe(24);
    expect(scaled(24, 600, 0)).toBe(scaled(24, 375, 0));
  });

  it('adds the invocation points', () => {
    expect(readSettings({ other: '300', gap: true, faith: true, japes: true, shaking: true, dash: true }).raid).toBe(345);
  });

  it('drops rocks faster from path 2 and toughens boulders every two levels', () => {
    expect(rockfallTiming(1)).toEqual({ spot: SPOT.rockFall, ticks: 6 });
    expect(rockfallTiming(2)).toEqual({ spot: SPOT.rockFallFaster, ticks: 4 });
    expect([0, 2, 4, 6].map(boulderHp)).toEqual([25, 27, 31, 31]);
  });

  it('shapes the shockwave: 3x3 + 4 tips, 5x5 + 4 tips with Shaking Things Up', () => {
    const count = (reach: number) => {
      let n = 0;
      for (let dx = -5; dx <= 5; dx++) for (let dy = -5; dy <= 5; dy++) if (inShockwave({ x: 0, y: 0 }, reach, { x: dx, y: dy })) n++;
      return n;
    };
    expect(count(shockwaveShape(false).reach)).toBe(13);
    expect(count(shockwaveShape(true).reach)).toBe(29);
    expect(shockwaveShape(true).ticks).toBe(5);
    expect(THROW_TICKS).toBe(7);
  });
});

describe('start', () => {
  it('places the player, her on her throne tile and the eight sarcophagi', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.inst.boss.tile).toEqual(BOSS_TILE);
    expect(r.inst.boss.maxHp).toBe(380);
    expect(r.inst.state.coffins.length).toBe(8);
    expect(r.inst.state.coffins.every((c) => c.npc.maxHp === COFFIN.hp)).toBe(true);
  });

  it('runs to the player 2 tiles a tick', () => {
    const r = start();
    const x0 = r.inst.boss.tile.x;
    tick(r);
    expect(x0 - r.inst.boss.tile.x).toBe(ATTACK.stepsPerTick);
  });
});

describe('her attacks', () => {
  it('melees first on tick 8, then every 6, and Protect from Melee blocks it', () => {
    const r = start();
    r.ctx.placePlayer(BESIDE);
    const rs = [tick(r, [prayMelee]), ...run(r, 25)];
    const m = hits(rs, 'Ba-Ba melee');
    // Her third attack, on 20, is the shockwave.
    expect(m.map((h) => h.tick)).toEqual([8, 14]);
    expect(m.every((h) => h.hit.damage === 0)).toBe(true);
    expect(hits(rs, 'Ba-Ba shockwave').map((h) => h.tick)).toEqual([20 + shockwaveShape(false).ticks]);
  });

  it('drops a rockfall 2 ticks after her first melee (3431: spawn 954, melee 962, rocks 964): a rock on the player and two debris piles that block', () => {
    const r = start();
    r.ctx.placePlayer(BESIDE);
    const rs = run(r, 8 + 2 + rockfallTiming(0).ticks);
    expect(hits(rs, 'Falling rock').map((h) => h.tick)).toEqual([8 + 2 + rockfallTiming(0).ticks]);
    expect(r.inst.state.rubble.length).toBe(2);
    const t = r.inst.state.rubble[0]!.tiles[4]!;
    expect(r.engine.world.collision.flags(t.x, t.y, 0) & Collision.Object).toBeTruthy();
  });

  it('throws on the 2nd attack after the first rockfall; a shockwave due there goes first; it lands 7 ticks on', () => {
    const r = start();
    r.ctx.placePlayer(BESIDE);
    // Melee 8, rockfall 10, melee 14, the shockwave (her 3rd attack) at 20 lands 24, the throw on the next slot, 31.
    const before = run(r, 31);
    expect(hits(before, 'Ba-Ba shockwave').length + hits(before, 'Ba-Ba melee').length).toBe(3);
    expect(r.inst.state.throwIn).toBe(0);
    // Keep the player off the debris so nothing shelters them.
    const clear = (t: Tile) => r.inst.state.rubble.every((p) => p.tiles.every((u) => Math.max(Math.abs(u.x - t.x), Math.abs(u.y - t.y)) > 1));
    const spot = [local(38, 32), local(38, 28), local(30, 32), local(26, 30), local(34, 36)].find(clear)!;
    r.ctx.placePlayer(spot);
    const rs = run(r, 8);
    expect(hits(rs, 'Ba-Ba thrown rock').map((h) => h.tick)).toEqual([31 + THROW_TICKS]);
  });

  it('a throw that breaks no debris brings a rockfall 2 ticks after her next swing, its throw due on the 4th attack', () => {
    const r = start();
    r.ctx.placePlayer(BESIDE);
    r.inst.state.nextAttack = 10_000;
    r.inst.practice!('throw', r.ctx);
    run(r, THROW_TICKS + 1);
    expect(r.inst.state.rubble.length).toBe(0);
    // Her next swing, then the rockfall 2 ticks on (past her opening rockfall).
    r.inst.state.stretch = 5;
    r.inst.state.nextAttack = r.engine.world.tick + 1;
    const rs = run(r, 1 + 2 + rockfallTiming(0).ticks);
    expect(hits(rs, 'Falling rock').map((h) => h.tick)).toEqual([rs[0]!.tick + 2 + rockfallTiming(0).ticks]);
    expect(r.inst.state.rubble.length).toBe(2);
    // The swing and one more attack since: 4 - 1.
    expect(r.inst.state.throwIn).toBe(3);
  });
});

describe('the recorded order', () => {
  /** Her attack kinds in order (M melee, W shockwave, T throw), read from her counters, the player kept beside her. */
  function order(n: number, last = false): string {
    const r = start();
    if (last) r.inst.practice!('last', r.ctx);
    const out: string[] = [];
    let attacks = r.inst.state.attacks;
    let rot = r.inst.state.rotation;
    for (let i = 0; out.length < n && i < 600; i++) {
      r.ctx.placePlayer({ x: r.inst.boss.tile.x - 1, y: r.inst.boss.tile.y + 2, plane: 0 });
      r.ctx.setNpcHp(r.inst.boss, last ? Math.floor(r.inst.boss.maxHp / 4) : r.inst.boss.maxHp);
      tick(r);
      const s = r.inst.state;
      if (s.attacks !== attacks) out.push(s.rotation === rot ? 'T' : rot % 3 === 2 ? 'W' : 'M');
      attacks = s.attacks;
      rot = s.rotation;
    }
    return out.join('');
  }

  it('melee, melee, shockwave; the first throw on the 2nd attack after the first rockfall (581: M M r W T)', () => {
    // Rockfall after attack 2: attack 3 is a due shockwave, so the throw takes attack 4.
    expect(order(4)).toBe('MMWT');
  });

  it('every third attack that is not a throw is a shockwave, and throws keep coming after each rockfall', () => {
    const o = order(30);
    expect(o).toBe('MMWTMMWMMWTMMWMMWTMMWMMWTMMWMM');
    // Each throw brings a rockfall, which brings the next throw 4 attacks on [REC: 4 attacks between throws in 4 of
    // 4 six-tick gaps after a broken pile or a shockwave swing]; here no pile breaks and the next swing is the melee
    // after the landing, so 5, and 6 when a shockwave holds the slot.
    const gaps = o.split('T').slice(1, -1).map((g) => g.length);
    expect(gaps).toEqual([6, 6, 6]);
  });

  it('a debris pile next to the player takes the thrown rock and she drops another rockfall', () => {
    const r = start();
    r.ctx.placePlayer(local(26, 27));
    r.inst.state.nextAttack = 10_000;
    r.inst.practice!('rockfall', r.ctx);
    run(r, rockfallTiming(0).ticks + 1);
    const pile = r.inst.state.rubble[0]!;
    // Stand on the tile west of the pile.
    r.ctx.placePlayer({ x: pile.npc.tile.x - 1, y: pile.npc.tile.y + 1, plane: 0 });
    r.inst.practice!('throw', r.ctx);
    const rs = run(r, THROW_TICKS);
    // The pile flashes as it takes the rock and is gone the next tick.
    expect(r.engine.snapshot().actors.some((a) => a.spotAnims.some((sp) => sp.spotAnimId === SPOT.rubbleBreak))).toBe(true);
    expect(r.engine.snapshot().sounds.some((sd) => sd.soundId === SOUND.rockLand)).toBe(true);
    rs.push(tick(r));
    expect(hits(rs, 'Ba-Ba thrown rock')).toEqual([]);
    expect(r.inst.state.rubble.includes(pile)).toBe(false);
    // Another rockfall 2 ticks after the landing brings two more piles.
    const left = r.inst.state.rubble.length;
    run(r, 1 + rockfallTiming(0).ticks);
    expect(r.inst.state.rubble.length).toBe(left + 2);
  });

  it('a closed sarcophagus shelters the player and takes 30', () => {
    const r = start();
    r.inst.state.nextAttack = 10_000;
    const cf = r.inst.state.coffins[0]!;
    r.ctx.placePlayer({ x: cf.tile.x, y: cf.tile.y + 1, plane: 0 });
    r.inst.practice!('throw', r.ctx);
    const rs = run(r, THROW_TICKS + 1);
    expect(hits(rs, 'Ba-Ba thrown rock')).toEqual([]);
    expect(cf.npc.hp).toBe(COFFIN.hp - 30);
  });

  it('lands a shockwave 4 ticks on (5 with Shaking Things Up) on the tile the player stood on', () => {
    for (const [shaking, ticks] of [[false, 4], [true, 5]] as const) {
      const r = start({ shaking });
      r.inst.state.nextAttack = 10_000;
      r.ctx.placePlayer(local(26, 36));
      r.inst.practice!('shockwave', r.ctx);
      const t0 = r.engine.world.tick;
      const rs = run(r, ticks + 1);
      expect(hits(rs, 'Ba-Ba shockwave').map((h) => h.tick)).toEqual([t0 + ticks]);
      expect(r.inst.state.nextAttack).toBe(t0 + ticks + SHOCKWAVE.afterLanding);
    }
  });

  it('misses a player who left the shockwave area', () => {
    const r = start();
    r.inst.state.nextAttack = 10_000;
    r.ctx.placePlayer(local(26, 36));
    r.inst.practice!('shockwave', r.ctx);
    tick(r);
    r.ctx.placePlayer(local(30, 36));
    expect(hits(run(r, 6), 'Ba-Ba shockwave')).toEqual([]);
  });

  it('stomps a player under her a tick after her attack is due, swipes 2 ticks later, and again every 6 in any form', () => {
    for (const last of [false, true]) {
      const r = start();
      if (last) r.inst.practice!('last', r.ctx);
      r.ctx.placePlayer({ x: BOSS_TILE.x + 2, y: BOSS_TILE.y + 2, plane: 0 });
      const rs = run(r, 8 + STOMP.lead + STOMP.ticks + 2 * STOMP.cycle);
      const first = 8 + STOMP.lead + STOMP.ticks;
      expect(hits(rs, 'Ba-Ba stomp').map((h) => h.tick)).toEqual([first, first + STOMP.cycle, first + 2 * STOMP.cycle]);
    }
  });
});

describe('rolling boulders', () => {
  it('jumps 2 ticks after a hit takes her to two thirds, screams 2 later and knocks the player to column 22', () => {
    const r = start();
    r.ctx.placePlayer(local(30, 27));
    tick(r);
    toThird(r, 2);
    const t0 = r.engine.world.tick;
    run(r, PHASE.jumpDelay);
    expect(r.inst.state.phase()?.jump).toBe(t0 + PHASE.jumpDelay);
    run(r, PHASE.screamAfterJump);
    expect(r.engine.world.player.tile).toEqual(local(22, 27));
    expect(r.inst.state.form()).toBe('rolling');
    expect(r.inst.boss.spawn.npcId).toBe(NPC.babaRolling);
  });

  it('slams 7 times, 8 ticks apart, each sending one boulder a lane with one cracked; then attacks 8 ticks after the end', () => {
    const r = start();
    r.ctx.placePlayer(local(22, 27));
    tick(r);
    toThird(r, 2);
    until(r, () => r.inst.state.phase() !== null);
    const ph = r.inst.state.phase()!;
    expect(ph.firstSlam).toBe(ph.jump + PHASE.firstSlam);
    expect(ph.end).toBe(ph.jump + PHASE.firstSlam + 7 * PHASE.gap);
    until(r, () => r.inst.state.boulders.length > 0);
    expect(r.engine.world.tick).toBe(ph.firstSlam + 2);
    const row = r.inst.state.boulders;
    expect(row.map((b) => b.npc.tile.y - BASE_Y)).toEqual([...LANES]);
    expect(row.every((b) => b.npc.tile.x - BASE_X === BOULDER_SPAWN_X)).toBe(true);
    expect(row.filter((b) => b.weak).length).toBe(1);
    // They roll a tile a tick.
    const b0 = row[0]!;
    tick(r);
    expect(b0.npc.tile.x - BASE_X).toBe(BOULDER_SPAWN_X - 1);
    until(r, () => r.inst.state.phase() === null);
    expect(r.engine.world.tick).toBe(ph.end);
    expect(r.inst.state.nextAttack).toBe(ph.end + PHASE.endAttack);
    tick(r);
    expect(r.inst.state.form()).toBe('normal');
  });

  it('slams every 6 ticks with Boulderdash', () => {
    const r = start({ dash: true });
    tick(r);
    toThird(r, 2);
    until(r, () => r.inst.state.phase() !== null);
    expect(r.inst.state.phase()!.gap).toBe(6);
  });

  it('a boulder that rolls into the player throws them 6 tiles on and hits a tick later', () => {
    const r = start();
    r.ctx.placePlayer(local(30, 26));
    tick(r);
    toThird(r, 2);
    until(r, () => r.inst.state.phase() !== null && r.engine.world.tick > r.inst.state.phase()!.jump + 2);
    r.ctx.placePlayer(local(32, 26));
    const lane = () => r.inst.state.boulders.find((b) => b.npc.tile.y === local(0, 25).y);
    let westAt = -1;
    const rs = until(r, () => {
      if (westAt < 0 && lane()?.npc.tile.x === local(32, 0).x) westAt = r.engine.world.tick;
      return r.engine.world.player.tile.x !== local(32, 26).x;
    }, 40);
    const knocked = r.engine.world.tick;
    // The lane-25 boulder covers columns x..x+2: it knocks as its west edge leaves column 32, a tick after it got there.
    expect(knocked).toBe(westAt + 1);
    expect(r.engine.world.player.tile).toEqual(local(32 - BOULDER_KNOCK, 26));
    expect(r.engine.snapshot().actors.find((a) => a.kind === 'player')?.actionSeq?.seqId).toBe(SEQ.playerKnockdown);
    expect(hits([...rs, tick(r)], 'Boulder').map((h) => h.tick)).toEqual([knocked + 1]);
  });

  it('a boulder throws the player 5 tiles with Boulderdash', () => {
    const r = start({ dash: true });
    r.ctx.placePlayer(local(30, 26));
    tick(r);
    toThird(r, 2);
    until(r, () => r.inst.state.phase() !== null && r.engine.world.tick > r.inst.state.phase()!.jump + 2);
    r.ctx.placePlayer(local(32, 26));
    until(r, () => r.engine.world.player.tile.x !== local(32, 26).x, 40);
    expect(r.engine.world.player.tile).toEqual(local(32 - BOULDER_KNOCK_DASH, 26));
  });

  it('a melee hit on her ends the phase the next tick; she attacks 5 ticks after', () => {
    const r = start();
    tick(r);
    toThird(r, 2);
    until(r, () => r.inst.state.phase() !== null && r.engine.world.tick >= r.inst.state.phase()!.firstSlam);
    const ctl = r.inst.controller(r.inst.boss) as NpcController;
    ctl.modifyIncoming!(r.inst.boss, { source: PLAYER, style: 'melee', damage: 3 }, r.ctx);
    const t0 = r.engine.world.tick;
    tick(r);
    expect(r.inst.state.phase()).toBeNull();
    expect(r.inst.state.nextAttack).toBe(t0 + 1 + PHASE.meleeEndAttack);
  });

  it('kills the player in the pit rows with Mind the Gap', () => {
    const r = start({ gap: true, invincible: false });
    r.ctx.placePlayer(local(30, 32));
    tick(r);
    toThird(r, 2);
    const rs = run(r, PHASE.jumpDelay + PHASE.screamAfterJump + 1);
    expect(rs.at(-1)!.status).toBe('lost');
  });

  it('cannot die before her second phase, and jumps again 3 ticks after the first ends when already under a third', () => {
    const r = start();
    const ctl = r.inst.controller(r.inst.boss) as NpcController;
    expect(ctl.modifyIncoming!(r.inst.boss, { source: PLAYER, style: 'ranged', damage: 10_000 }, r.ctx)).toBe(r.inst.boss.hp - 1);
    tick(r);
    hitBoss(r, r.inst.boss.hp - 10);
    until(r, () => r.inst.state.phase() !== null);
    until(r, () => r.inst.state.phase() === null);
    const end = r.engine.world.tick;
    expect(r.inst.state.jumpAt).toBe(end + PHASE.rejumpAfterEnd);
    until(r, () => r.inst.state.phase() !== null);
    expect(r.inst.state.phase()!.firstSlam).toBe(end + PHASE.rejumpAfterEnd + PHASE.firstSlam);
    until(r, () => r.inst.state.phase() === null);
    tick(r);
    expect(r.inst.state.form()).toBe('last');
    expect(r.inst.boss.spawn.npcId).toBe(NPC.babaLast);
  });

  it('attacks every 4 ticks in her last form', () => {
    const r = start();
    r.inst.practice!('last', r.ctx);
    r.ctx.placePlayer(BESIDE);
    r.inst.state.nextAttack = 2;
    const m = hits(run(r, 12), 'Ba-Ba melee').map((h) => h.tick);
    // Melee, melee, then the shockwave on 10.
    expect(m.slice(0, 2)).toEqual([2, 6]);
    expect(r.inst.state.rotation).toBe(3);
  });
});

describe('baboons and sarcophagi', () => {
  it('summons two baboons the tick after her 6th attack', () => {
    const r = start();
    r.ctx.placePlayer(BESIDE);
    until(r, () => r.inst.state.baboons.length > 0, 80);
    expect(r.inst.state.attacks).toBe(BABOON.firstAfter);
    expect(r.inst.state.baboons.length).toBe(BABOON.count);
  });

  it('summons again after her 25th attack (every 19th after the 6th)', () => {
    const r = start();
    const at: number[] = [];
    let n = 0;
    for (let i = 0; i < 400 && at.length < 2; i++) {
      r.ctx.placePlayer({ x: r.inst.boss.tile.x - 1, y: r.inst.boss.tile.y + 2, plane: 0 });
      r.ctx.setNpcHp(r.inst.boss, r.inst.boss.maxHp);
      tick(r);
      const b = r.inst.state.baboons.length;
      if (b > n) at.push(r.inst.state.attacks);
      n = b;
    }
    expect(at).toEqual([BABOON.firstAfter, BABOON.firstAfter + BABOON.every]);
    expect(BABOON.every).toBe(19);
  });

  it('drops debris on the recorded rows and columns only', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const r = start({}, seed);
      r.inst.state.nextAttack = 10_000;
      r.ctx.placePlayer(local(26, 34));
      for (let k = 0; k < 3; k++) {
        r.inst.practice!('rockfall', r.ctx);
        run(r, rockfallTiming(0).ticks + 1);
      }
      for (const p of r.inst.state.rubble) {
        const x = p.npc.tile.x + 1 - BASE_X;
        const y = p.npc.tile.y + 1 - BASE_Y;
        seen.add(`${x},${y}`);
        const wall = y === 26 || y === 38;
        expect(wall || (y >= 31 && y <= 33)).toBe(true);
        expect(x === 23 || x === 41 ? wall : x >= 28 && x <= 36).toBe(true);
      }
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('a baboon opens the nearest sarcophagus in three hits, which fires skulls every 3 ticks from 5 ticks on', () => {
    const r = start();
    r.inst.state.nextAttack = 10_000;
    r.ctx.placePlayer(local(24, 32));
    r.inst.practice!('baboons', r.ctx);
    const opener = r.inst.state.baboons.find((b) => b.coffin >= 0)!;
    const cf = r.inst.state.coffins[opener.coffin]!;
    until(r, () => cf.open, 80);
    const opened = r.engine.world.tick;
    expect(cf.npc.hp).toBe(0);
    expect(cf.nextVolley).toBe(opened + COFFIN.firstVolley);
  });

  it('baboons die to any player hit and shoot every 3 ticks', () => {
    const r = start();
    r.inst.state.nextAttack = 10_000;
    r.inst.practice!('baboons', r.ctx);
    const b = r.inst.state.baboons.find((x) => x.coffin < 0)!;
    const ctl = r.inst.controller(b.npc) as NpcController;
    expect(ctl.modifyIncoming!(b.npc, { source: PLAYER, style: 'melee', damage: 1 }, r.ctx)).toBe(BABOON.hp);
    r.ctx.placePlayer({ x: Math.min(b.npc.tile.x, local(ARENA.x1, 0).x) - 3, y: b.npc.tile.y, plane: 0 });
    const shots = hits(run(r, 20), 'Baboon').filter((h) => h.hit.source.kind === 'npc' && h.hit.source.index === b.npc.index).map((h) => h.tick);
    expect(shots.length).toBeGreaterThan(4);
    expect(shots.slice(1).map((t, i) => t - shots[i]!)).toEqual(Array(shots.length - 1).fill(BABOON.period));
  });
});

/** Spies on a ctx: records every id the fight emits. */
function spy(c: EncounterContext, ids: { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; locs: Set<number> }): EncounterContext {
  return new Proxy(c, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv);
      if (typeof v !== 'function') return v;
      return (...a: unknown[]) => {
        if (prop === 'spawnNpc') ids.npcs.add((a[0] as { npcId: number }).npcId);
        if (prop === 'transformNpc') {
          const f = a[1] as { npcId?: number; standSeq?: number };
          if (f.npcId !== undefined) ids.npcs.add(f.npcId);
          if (f.standSeq !== undefined && f.standSeq >= 0) ids.seqs.add(f.standSeq);
        }
        if (prop === 'playSeq') ids.seqs.add(a[1] as number);
        if (prop === 'spotAnim' || prop === 'mapAnim') ids.spots.add(a[1] as number);
        if (prop === 'projectile' || prop === 'projectileToTile') ids.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (prop === 'sound') ids.sounds.add(a[0] as number);
        if (prop === 'soundAt') ids.sounds.add(a[1] as number);
        if (prop === 'addLoc') ids.locs.add((a[0] as { id: number }).id);
        return (v as (...x: unknown[]) => unknown).apply(target, a);
      };
    },
  });
}

describe('a full fight', () => {
  /** Bow of faerdhinen preset (a hand-row weapon). */
  const bow = babaEncounter.info.presets[1]!;

  function fight(options: Record<string, boolean | string>, seed: number, lo: Loadout, ids?: Parameters<typeof spy>[1]) {
    let inst!: BabaInstance;
    const enc: Encounter = {
      ...babaEncounter,
      create: (c) => {
        inst = createFight(ids ? spy(c, ids) : c);
        if (!ids) return inst;
        const wrap = (ctl: NpcController | undefined): NpcController | undefined => ctl && {
          tick: (n, c) => ctl.tick(n, spy(c, ids)),
          onHit: ctl.onHit && ((n, d, b, c, s) => ctl.onHit!(n, d, b, spy(c, ids), s)),
          modifyIncoming: ctl.modifyIncoming && ((n, h, c) => ctl.modifyIncoming!(n, h, spy(c, ids))),
          onDeath: ctl.onDeath && ((n, c) => ctl.onDeath!(n, spy(c, ids))),
        };
        const out: EncounterInstance = {
          ...inst,
          onTickStart: (c) => inst.onTickStart!(spy(c, ids)),
          controller: (n) => wrap(inst.controller(n)),
          status: (c) => inst.status(c),
          practice: (id, c) => inst.practice!(id, spy(c, ids)),
        };
        return out;
      },
    };
    const engine = createEngine();
    engine.start({ encounter: enc, options, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
    return { engine, inst: () => inst };
  }

  it('runs to a kill with the bow preset, through both boulder phases and her last form, emitting only manifest ids', () => {
    const ids = { npcs: new Set<number>(), seqs: new Set<number>(), spots: new Set<number>(), sounds: new Set<number>(), locs: new Set<number>() };
    const f = fight({ invincible: true, japes: true }, 3, bow, ids);
    const forms = new Set<string>();
    let status: TickReport['status'] = 'running';
    for (let i = 0; i < 4000 && status === 'running'; i++) {
      const boss = f.inst().boss;
      // Walk back into bow range of her after each knock-back, then attack.
      const p = f.engine.world.player.tile;
      const packets: InputPacket[] = [];
      if (i % 8 === 0 && Math.abs(p.x - boss.tile.x) > 8) packets.push({ kind: 'walk', x: boss.tile.x - 6, y: p.y, ctrl: false, t: 0, frameId: 0 });
      else if (i % 8 === 0) packets.push({ kind: 'opnpc', index: boss.index, op: 2, t: 0, frameId: 0 });
      status = tick({ engine: f.engine } as Run, packets).status;
      forms.add(f.inst().state.form());
    }
    expect(status).toBe('won');
    expect(forms).toEqual(new Set(['normal', 'rolling', 'last']));
    const m = babaEncounter.assets({});
    for (const id of ids.npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of ids.seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of ids.spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of ids.sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    for (const id of ids.locs) expect(m.locs, `loc ${id}`).toContain(id);
    expect(ids.seqs.has(SEQ.slam)).toBe(true);
    expect(ids.spots.has(SPOT.thrownRock)).toBe(true);
  });

  it('kills a player who stands in melee reach without praying, Invincible off', () => {
    const f = fight({ invincible: false }, 5, loadout());
    let status: TickReport['status'] = 'running';
    for (let i = 0; i < 1500 && status === 'running'; i++) status = f.engine.runTick([]).status;
    expect(status).toBe('lost');
    expect(f.engine.world.player.dead).toBe(true);
  });
});
