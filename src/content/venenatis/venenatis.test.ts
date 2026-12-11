// Venenatis / Spindel on the real engine over the lair's walk mask (docs/bosses/venenatis.md): each number of data.ts
// pinned, a full kill with each preset and boss and a death with Invincible off. The recordings are the eleven
// replays/community/{bosses,slayer}/OSRS-Venenatis-*-rev235-GridMaster.bin.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, HitSpec, InputPacket, TickReport, Tile } from '../../shared';
import { createItemTables } from '../../engine';
import {
  ATTACK_SPEED, BOSS, DESPAWN_AFTER_DEATH, FIRST_ATTACK, FLIGHT, LING_AREA, LING_DESPAWN, LING_MAX_BONUS, LING_MESSAGE, LING_SPEED,
  MOVE_BOX, SEQ, SOUND, SPOT, WEB, WEB_LOC, WEB_MESSAGE, WEB_RADIUS, flightEnd, moveWait, webFootprint,
} from './data';
import { BOSS_OPTION, LABEL, LINGS_OPTION } from './fight';
import { runN, start, type Run } from './testutil';
import { venenatisEncounter } from '.';

const hitsOn = (rs: readonly TickReport[], f: (label: string) => boolean = () => true) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && f(e.label));
const opnpc = (index: number): InputPacket => ({ t: 0, frameId: 0, kind: 'opnpc', index, op: 2 });
const pray = (r: Run, prayer: 'protect_from_melee' | 'protect_from_missiles' | 'protect_from_magic'): InputPacket => ({ t: r.engine.world.tick, frameId: 0, kind: 'prayer', prayer });
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const noLings = { [LINGS_OPTION]: false };
/** Keep her from moving: a run is never started when the move box has no other tile (tests that pin the clock). */
const bossSeq = (r: Run) => r.engine.snapshot().actors.find((a) => a.kind === 'npc' && a.npcId === r.data.npc)?.actionSeq?.seqId;

describe('Venenatis: spawn (data.ts)', () => {
  it.each(['Venenatis', 'Spindel'] as const)('%s: a 4x4 at her spawn tile on plane 2, the player at the entry, the spawn seq on tick 0', (boss) => {
    const r = start({ [BOSS_OPTION]: boss });
    const b = BOSS[boss];
    expect(r.boss.tile).toEqual(b.spawn);
    expect([r.boss.spawn.size, r.boss.maxHp, r.boss.spawn.standSeq, r.boss.spawn.walkSeq]).toEqual([4, b.combat.hitpoints, SEQ.stand, SEQ.walk]);
    expect(r.engine.world.player.tile).toEqual(b.entry);
    expect(bossSeq(r)).toBe(SEQ.spawn);
    expect(venenatisEncounter.regions({ [BOSS_OPTION]: boss })).toEqual([b.region]);
  });
});

describe('Venenatis: the attack cycle', () => {
  it('first attack 7 ticks after she appears, then every 4; 8 ranged then 8 magic; the hit lands the tick after', () => {
    const r = start(noLings);
    // No moves: pin her clock without the runs (each 4th attack would start one).
    const atks: number[] = [];
    const rs: TickReport[] = [];
    for (let i = 0; i < 80; i++) {
      r.s().run = null;
      rs.push(...runN(r, 1));
      if (r.s().attacks.length && r.s().nextAttack > r.engine.world.tick + ATTACK_SPEED) r.s().nextAttack = r.engine.world.tick + ATTACK_SPEED;
    }
    const a = r.s().attacks.filter((x) => x.kind !== 'web');
    expect(a[0]!.tick).toBe(FIRST_ATTACK);
    expect(a.slice(0, 16).map((x) => x.kind)).toEqual([...Array(8).fill('ranged'), ...Array(8).fill('magic')]);
    for (const x of a) atks.push(x.tick);
    expect(a.map((x) => x.index).slice(0, 18)).toEqual([...Array(16).keys(), 0, 1]);
    for (const x of a.filter((y) => y.lands <= 80)) {
      expect(x.lands).toBe(x.tick + 1);
      expect(hitsOn([rs[x.lands - 1]!], (l) => l === `Venenatis ${x.kind}`)).toHaveLength(1);
    }
  });

  it('projectiles: start 25, end 25 + 2 per tile from her centre, heights 150 -> 90 / 124', () => {
    const r = start(noLings);
    const seen: { spot: number; len: number; h: number }[] = [];
    for (let i = 0; i < 70; i++) {
      r.s().run = null;
      runN(r, 1);
      for (const p of r.engine.snapshot().projectiles) {
        if (p.spotAnimId === SPOT.ranged || p.spotAnimId === SPOT.magic) seen.push({ spot: p.spotAnimId, len: p.endCycle - p.startCycle, h: p.endHeight });
      }
    }
    // The entry tile (3422, 10213) from her centre (3423, 10204): 9 tiles.
    const d = cheb({ x: 3423, y: 10204, plane: 2 }, BOSS.Venenatis.entry);
    expect(flightEnd(d)).toBe(25 + 18);
    const ranged = seen.find((x) => x.spot === SPOT.ranged)!;
    expect(ranged.len).toBe(flightEnd(d) - FLIGHT.start);
    expect(ranged.h).toBe(90);
    expect(seen.find((x) => x.spot === SPOT.magic)!.h).toBe(124);
  });

  it('the impact spot comes with the cast only when the roll damages (2357 height 30, 2359 height 90)', () => {
    let withSpot = 0, without = 0;
    for (const seed of [1, 2, 3, 4]) {
      const r = start(noLings, undefined, seed);
      const mine = () => r.engine.snapshot().actors.find((a) => a.kind === 'player')!.spotAnims
        .filter((s) => s.spotAnimId === SPOT.rangedImpact || s.spotAnimId === SPOT.magicImpact);
      for (let i = 0; i < 80; i++) {
        r.s().run = null;
        const before = new Set(mine().map((s) => s.startCycle));
        const rs = runN(r, 1);
        const cast = r.s().attacks.find((a) => a.tick === r.engine.world.tick);
        const spots = mine().filter((s) => !before.has(s.startCycle));
        if (!cast) continue;
        const next = runN(r, 1);
        const dmg = hitsOn(next, (l) => l === `Venenatis ${cast.kind}`)[0]?.damage ?? 0;
        if (dmg > 0) {
          withSpot++;
          expect(spots.map((s) => [s.spotAnimId, s.height])).toEqual([cast.kind === 'ranged' ? [SPOT.rangedImpact, 30] : [SPOT.magicImpact, 90]]);
        } else {
          without++;
          expect(spots).toHaveLength(0);
        }
        void rs;
      }
    }
    expect(withSpot).toBeGreaterThan(0);
    expect(without).toBeGreaterThan(0);
  });

  it('melee when the player is beside her, and the index still counts', () => {
    const r = start(noLings);
    r.ctx().placePlayer({ x: 3422, y: 10206, plane: 2 });
    // Up to her first move (with attack 3).
    runN(r, FIRST_ATTACK + 3 * ATTACK_SPEED);
    const a = r.s().attacks;
    expect(a.map((x) => [x.kind, x.index])).toEqual([0, 1, 2, 3].map((i) => ['melee', i]));
    expect(r.s().run).not.toBeNull();
  });

  it('every 4th attack starts a run on its own tick, 2 tiles a tick inside the box; the next attack at tick + 2 + floor(path / 2)', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = start(noLings, undefined, seed);
      let from: Tile = r.boss.tile;
      let at = -1;
      let to: Tile | null = null;
      for (let i = 0; i < 60 && at < 0; i++) {
        from = r.boss.tile;
        runN(r, 1);
        if (r.s().run) {
          at = r.engine.world.tick;
          to = r.s().run!.to;
        }
      }
      const run = r.s().attacks.find((x) => x.tick === at)!;
      expect(run.index % 4).toBe(3);
      expect(to!.x - BOSS.Venenatis.spawn.x).toBeGreaterThanOrEqual(MOVE_BOX.dx0);
      expect(to!.x - BOSS.Venenatis.spawn.x).toBeLessThanOrEqual(MOVE_BOX.dx1);
      expect(to!.y - BOSS.Venenatis.spawn.y).toBeGreaterThanOrEqual(MOVE_BOX.dy0);
      expect(to!.y - BOSS.Venenatis.spawn.y).toBeLessThanOrEqual(MOVE_BOX.dy1);
      const path = cheb(from, to!);
      expect(cheb(from, r.boss.tile)).toBe(Math.min(2, path));
      runN(r, 12);
      expect(r.boss.tile).toEqual(to);
      const next = r.s().attacks.find((x) => x.tick > at)!;
      expect(next.tick - at).toBe(moveWait(path));
    }
    expect([1, 2, 3, 4, 5, 6].map(moveWait)).toEqual([2, 3, 3, 4, 4, 5]);
  });
});

describe('Venenatis: spiderlings', () => {
  it('two on attack 0 in the west strip; first step the tick after; a bite every 4 with 1 prayer and the message', () => {
    const r = start();
    runN(r, FIRST_ATTACK);
    const lings = r.s().lings;
    expect(lings).toHaveLength(2);
    expect(r.s().attacks[0]!.tick).toBe(FIRST_ATTACK);
    for (const m of lings) {
      expect(m.spawn.npcId).toBe(BOSS.Venenatis.ling);
      expect(m.maxHp).toBe(5);
      const dx = m.tile.x - BOSS.Venenatis.spawn.x, dy = m.tile.y - BOSS.Venenatis.spawn.y;
      expect(dx >= LING_AREA.dx0 && dx <= LING_AREA.dx1 && dy >= LING_AREA.dy0 && dy <= LING_AREA.dy1).toBe(true);
    }
    const t0 = lings.map((m) => m.tile);
    runN(r, 1);
    expect(lings.some((m, i) => m.tile.x !== t0[i]!.x || m.tile.y !== t0[i]!.y)).toBe(true);
    const msgs: number[] = [];
    const before = r.engine.world.player.prayerPoints;
    for (let i = 0; i < 40; i++) {
      runN(r, 1);
      if (r.engine.snapshot().chat.some((c) => c.text === LING_MESSAGE)) msgs.push(r.engine.world.tick);
    }
    const bites = r.s().attacks.filter((x) => x.kind === 'bite');
    expect(bites.length).toBeGreaterThan(4);
    for (const m of lings) {
      const ts = bites.filter((x) => x.who === m.index).map((x) => x.tick);
      for (let i = 1; i < ts.length; i++) expect(ts[i]! - ts[i - 1]!).toBe(LING_SPEED);
    }
    expect(msgs).toEqual([...new Set(bites.map((x) => x.tick))]);
    expect(before - r.engine.world.player.prayerPoints).toBeGreaterThanOrEqual(bites.length - 1);
  });

  it('each live one adds 2 to her max and lets a share through prayer; none alive, a prayed hit is 0', () => {
    const blocked = start(noLings);
    const rs0 = runN(blocked, 60, (t) => (t === 1 ? [pray(blocked, 'protect_from_missiles')] : []));
    expect(hitsOn(rs0, (l) => l === 'Venenatis ranged').every((h) => h.damage === 0)).toBe(true);
    for (const [calls, alive, leak] of [[1, 2, 7], [6, 10, 55]] as const) {
      const r = start(noLings);
      runN(r, 1);
      for (let i = 0; i < calls; i++) r.inst().practice!('spiderlings', r.ctx());
      expect(r.s().lings).toHaveLength(alive);
      const specs: HitSpec[] = [];
      const ctx = r.ctx();
      const orig = ctx.queueHit.bind(ctx);
      (ctx as { queueHit: typeof ctx.queueHit }).queueHit = (h) => (h.label === 'Venenatis ranged' && specs.push(h), orig(h));
      runN(r, 10);
      expect(specs[0]!.maxHit).toBe(BOSS.Venenatis.maxHit.ranged + LING_MAX_BONUS * alive);
      expect(specs[0]!.prayed).toEqual({ minHit: 0, maxHit: leak });
    }
  });

  it('they die with her when she goes and are removed 4 ticks later', () => {
    const r = start();
    runN(r, FIRST_ATTACK + 1);
    let died = -1;
    for (let i = 0; i < 20 && died < 0; i++) {
      r.ctx().setNpcHp(r.boss, 1);
      runN(r, 1, () => [opnpc(r.boss.index)]);
      if (r.boss.dead) died = r.engine.world.tick;
    }
    expect(died).toBeGreaterThan(0);
    expect(bossSeq(r)).toBe(SEQ.death);
    const lings = r.s().lings.filter((m) => !m.dead);
    expect(lings.length).toBeGreaterThan(0);
    const rs = runN(r, DESPAWN_AFTER_DEATH);
    expect(rs.at(-2)!.status).toBe('running');
    expect(rs.at(-1)!.status).toBe('won');
    for (const m of lings) expect(r.s().deaths.get(m.index)).toBe(died + DESPAWN_AFTER_DEATH);
    runN(r, LING_DESPAWN);
    expect(r.engine.world.npcs.filter((n) => !n.dead)).toHaveLength(0);
  });
});

describe('Venenatis: sticky web', () => {
  it('webFootprint: 69 pieces for radius 4, 37 for radius 3, edges one tile outside the sheet', () => {
    const c = { x: 0, y: 0, plane: 2 };
    expect(webFootprint(c, WEB_RADIUS.Venenatis)).toHaveLength(69);
    expect(webFootprint(c, WEB_RADIUS.Spindel)).toHaveLength(37);
    const f = webFootprint(c, 3);
    expect(f.filter((p) => p.id === WEB_LOC.corner).map((p) => [p.tile.x, p.tile.y])).toEqual([[-2, -2], [-2, 2], [2, -2], [2, 2]]);
    expect(f.filter((p) => p.id === WEB_LOC.edge)).toHaveLength(12);
  });

  it.each(['Venenatis', 'Spindel'] as const)('%s: with attack 10 at the player tile; lands 4 later (6898); 3 a tick from the next tick to its last; edges harmless', (boss) => {
    const r = start({ [BOSS_OPTION]: boss, [LINGS_OPTION]: false });
    const sp = BOSS[boss].spawn;
    const mid = { x: sp.x + 2, y: sp.y + 9, plane: 2 };
    r.ctx().placePlayer(mid);
    runN(r, 2);
    r.s().index = 10;
    let cast = -1;
    for (let i = 0; i < 20 && cast < 0; i++) {
      r.s().run = null;
      runN(r, 1);
      if (r.s().attacks.some((a) => a.kind === 'web')) cast = r.engine.world.tick;
    }
    const snap = r.engine.snapshot();
    const proj = snap.projectiles.find((p) => p.spotAnimId === SPOT.web)!;
    expect(proj.targetTile).toEqual(mid);
    expect(proj.endCycle - proj.startCycle).toBe(WEB.endCycle);
    expect(snap.mapAnims.some((m) => m.spotAnimId === SPOT.webLand && m.tile.x === mid.x && m.tile.y === mid.y)).toBe(true);
    runN(r, WEB.land - 1);
    expect(r.engine.snapshot().locs?.filter((l) => l.id === WEB_LOC.centre) ?? []).toHaveLength(0);
    const land = runN(r, 1);
    expect(r.engine.world.tick).toBe(cast + WEB.land);
    const locs = r.engine.snapshot().locs!.filter((l) => l.id >= WEB_LOC.centre && l.id <= WEB_LOC.corner);
    expect(locs).toHaveLength(boss === 'Venenatis' ? 69 : 37);
    expect(r.engine.snapshot().sounds.some((s) => s.soundId === SOUND.webLand && s.range === 15)).toBe(true);
    expect(hitsOn(land, (l) => l === LABEL.web)).toHaveLength(0);
    // Stop her attacks: only web hits from here.
    r.s().nextAttack = 1e9;
    const rs = runN(r, WEB.life);
    const webTicks = rs.filter((x) => hitsOn([x], (l) => l === LABEL.web).length === 1).map((x) => x.tick);
    expect(webTicks).toEqual(Array.from({ length: WEB.life }, (_, i) => cast + WEB.land + 1 + i));
    expect(hitsOn(rs, (l) => l === LABEL.web).every((h) => h.damage === WEB.damage)).toBe(true);
    expect(r.engine.snapshot().locs?.filter((l) => l.id === WEB_LOC.centre) ?? []).toHaveLength(0);
    expect(rs.filter((x) => x.tick % 4 === (cast + WEB.land + 1) % 4).length).toBeGreaterThan(0);
    // On an edge piece: no hits.
    const e = start({ [BOSS_OPTION]: boss, [LINGS_OPTION]: false });
    e.ctx().placePlayer(mid);
    runN(e, 2);
    e.s().index = 10;
    for (let i = 0; i < 20 && !e.s().attacks.some((a) => a.kind === 'web'); i++) {
      e.s().run = null;
      runN(e, 1);
    }
    e.s().nextAttack = 1e9;
    e.ctx().placePlayer({ ...mid, x: mid.x + WEB_RADIUS[boss] });
    expect(hitsOn(runN(e, 20), (l) => l === LABEL.web)).toHaveLength(0);
  });

  it('the web message at most every 4 ticks', () => {
    const r = start(noLings);
    const mid = { x: 3423, y: 10211, plane: 2 };
    r.ctx().placePlayer(mid);
    runN(r, 2);
    r.s().index = 10;
    const msgs: number[] = [];
    for (let i = 0; i < 40; i++) {
      r.s().run = null;
      if (r.s().webs.length) r.s().nextAttack = 1e9;
      runN(r, 1);
      if (r.engine.snapshot().chat.some((c) => c.text === WEB_MESSAGE)) msgs.push(r.engine.world.tick);
    }
    expect(msgs.length).toBeGreaterThan(3);
    for (let i = 1; i < msgs.length; i++) expect(msgs[i]! - msgs[i - 1]!).toBe(4);
  });
});

describe('Venenatis: assets', () => {
  it.each(['Venenatis', 'Spindel'] as const)('%s: the manifest holds every npc, seq, projectile, spotanim, loc and sound a fight emits', (boss) => {
    const o = { [BOSS_OPTION]: boss };
    const m = venenatisEncounter.assets(o);
    const r = start(o, undefined, 5);
    const ids = { npcs: new Set<number>(), seqs: new Set<number>(), spots: new Set<number>(), locs: new Set<number>(), sounds: new Set<number>() };
    for (let i = 0; i < 400; i++) {
      if (i >= 300 && !r.boss.dead) r.ctx().setNpcHp(r.boss, 1);
      runN(r, 1, () => (i >= 300 && !r.boss.dead ? [opnpc(r.boss.index)] : []));
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        for (const s of a.spotAnims) ids.spots.add(s.spotAnimId);
        if (a.kind === 'player') continue;
        ids.npcs.add(a.npcId!);
        ids.seqs.add(a.baseSeq);
        if (a.actionSeq) ids.seqs.add(a.actionSeq.seqId);
      }
      for (const p of snap.projectiles) ids.spots.add(p.spotAnimId);
      for (const p of snap.mapAnims) ids.spots.add(p.spotAnimId);
      for (const l of snap.locs ?? []) ids.locs.add(l.id);
      // The engine's own hit sounds (511, 518-521) and seq frame sounds are not the encounter's.
      for (const s of snap.sounds) if (s.tile) ids.sounds.add(s.soundId);
    }
    for (const id of ids.npcs) expect(m.npcs).toContain(id);
    for (const id of ids.seqs) expect(m.seqs).toContain(id);
    for (const id of ids.spots) expect(m.spotAnims).toContain(id);
    for (const id of ids.locs) expect(m.locs).toContain(id);
    expect(ids.sounds).toContain(SOUND.webLand);
    expect([...ids.spots]).toEqual(expect.arrayContaining([SPOT.ranged, SPOT.magic, SPOT.web, SPOT.webLand]));
    expect(m.npcs).toContain(venenatisEncounter.info.lobbyNpcId);
    for (const id of venenatisEncounter.info.showcase!.seqs) expect(m.seqs).toContain(id);
    expect(venenatisEncounter.regions(o)).toEqual(m.regions);
  });
});

describe('Venenatis: full fights', () => {
  for (const boss of ['Venenatis', 'Spindel'] as const) {
    for (const preset of venenatisEncounter.info.presets) {
      it(`${boss}, ${preset.name}: the player attacks until she dies and the run is won`, () => {
        expect(preset.inventory.length).toBe(28);
        expect(createItemTables().combat(preset.equipment.weapon!.id)).toBeDefined();
        const r = start({ [BOSS_OPTION]: boss }, preset, 7);
        const rs = runN(r, 2500, () => {
          const ling = r.s().lings.find((m) => !m.dead);
          return r.boss.dead ? [] : [opnpc(ling ? ling.index : r.boss.index)];
        });
        expect(r.s().deaths.has(r.boss.index)).toBe(true);
        expect(r.s().attacks.some((a) => a.kind === 'web')).toBe(true);
        expect(rs.at(-1)!.status).toBe('won');
      });
    }
  }

  it('with Invincible off and no prayer the player standing at the entry dies', () => {
    const r = start({ invincible: false });
    const rs = runN(r, 3000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});
