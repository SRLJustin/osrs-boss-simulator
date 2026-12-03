// The Zuk wave's numbers (docs/bosses/zuk.md), run on the real engine over the wave-69 floor rectangle.

import { describe, expect, it } from 'vitest';
import type { ActorRef, CombatEvent, Encounter, EncounterContext, HitSpec, InputPacket, NpcController, NpcState, TickReport } from '../../shared';
import { npcDefenceRoll } from '../../engine/combat';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  FLOOR, GLYPH_EAST, GLYPH_ID, GLYPH_WEST, HURKOT_COMBAT, HURKOT_ID, JAD_ID, JAD_SEQ, JAD_TILE, MEJJAK_ID, MEJJAK_SEQ, MEJJAK_TILES, MSG, PLAYER_START,
  SEQ, SET_EVERY, SET_FIRST, SET_PAUSE_BONUS, SPOT, XIL_ID, ZEK_ID, ZUK_CENTRE, ZUK_ID, ZUK_TILE, zukHitDelay,
} from './data';
import { covered, glyphTileAt, ShieldTracker } from './glyph';
import type { ZukInstance } from './fight';
import type { OverlayItem } from '../../shared';
import { zukEncounter } from '.';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };

/** Region 9043 with only the wave-69 floor walkable (zuk.md 9); lava does not block sight. */
function arena() {
  const rows: string[] = [];
  for (let y = 5375; y >= 5312; y--) {
    let r = '';
    for (let x = 2240; x <= 2303; x++) r += x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1 ? '.' : '#';
    rows.push(r);
  }
  return collisionFromMask(rows, 2240, 5312, false);
}

function start(options: Record<string, boolean | string> = {}, seed = 1) {
  let ctx!: EncounterContext;
  let inst!: ZukInstance;
  const enc: Encounter = { ...zukEncounter, create: (c) => ((ctx = c), (inst = zukEncounter.create(c) as ZukInstance)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { glyphStart: 'East', setTimer: 'Off', ...options }, loadout: loadout(), collision: arena(), items: createItemTables(), assets: NO_ASSETS, seed });
  const byId = (id: number): NpcState[] => engine.world.npcs.filter((n) => n.spawn.npcId === id);
  const zuk = (): NpcState => byId(ZUK_ID)[0]!;
  const glyph = (): NpcState | undefined => byId(GLYPH_ID)[0];
  const view = (key: string) => engine.snapshot().actors.find((a) => a.key === key);
  const run = (to: number, packets: Record<number, InputPacket[]> = {}, each?: (r: TickReport) => void): TickReport[] => {
    const out: TickReport[] = [];
    while (engine.world.tick < to) {
      const r = engine.runTick(packets[engine.world.tick + 1] ?? []);
      out.push(r);
      each?.(r);
    }
    return out;
  };
  /** Keep the player alive; only timings matter. */
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 990);
  return { engine, ctx: () => ctx, inst: () => inst, byId, zuk, glyph, view, run, heal };
}

type S = ReturnType<typeof start>;
const hits = (rs: TickReport[]) => rs.flatMap((r) => r.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit');
const setHp = (n: NpcState, hp: number) => ((n as unknown as { hp: number }).hp = hp);

/** Player hits of 0..1 on an npc until its hp drops below `below`; returns the crossing tick. */
function hitUntil(s: S, n: NpcState, below: number): number {
  setHp(n, below);
  for (let i = 0; i < 200; i++) {
    s.ctx().queueHit({ source: PLAYER, target: { kind: 'npc', index: n.index }, style: 'ranged', maxHit: 1, prayerTick: s.ctx().now, applyTick: s.ctx().now + 1, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'test' });
    s.engine.runTick([]);
    s.heal();
    if (n.hp < below) return s.engine.world.tick;
  }
  throw new Error('no hit landed');
}

describe('glyph motion (zuk.md 4.1)', () => {
  it('steps south S+2..S+4, stands to S+8, walks from S+9 and reaches the east corner on S+21', () => {
    expect([0, 1, 2, 3, 4, 8].map((k) => glyphTileAt(k, 1).y)).toEqual([5363, 5363, 5362, 5361, 5360, 5360]);
    expect(glyphTileAt(8, 1).x).toBe(2270);
    expect(glyphTileAt(9, 1).x).toBe(2271);
    expect(glyphTileAt(21, 1).x).toBe(GLYPH_EAST);
    expect(glyphTileAt(20, 1).x).toBe(GLYPH_EAST - 1);
  });

  it('stands the arrival tick + 4, then 30 ticks corner to corner (60-tick cycle)', () => {
    expect([21, 22, 25].map((k) => glyphTileAt(k, 1).x)).toEqual([GLYPH_EAST, GLYPH_EAST, GLYPH_EAST]);
    expect(glyphTileAt(26, 1).x).toBe(GLYPH_EAST - 1);
    expect(glyphTileAt(51, 1).x).toBe(GLYPH_WEST);
    expect(glyphTileAt(55, 1).x).toBe(GLYPH_WEST);
    expect(glyphTileAt(56, 1).x).toBe(GLYPH_WEST + 1);
    expect(glyphTileAt(81, 1).x).toBe(GLYPH_EAST);
    expect(glyphTileAt(51, -1).x).toBe(GLYPH_EAST);
    for (let k = 21; k < 300; k++) expect(glyphTileAt(k + 60, 1)).toEqual(glyphTileAt(k, 1));
  });

  it('pre-enrage attacks see the six recorded phases from either start', () => {
    const at = (dir: 1 | -1) => [0, 1, 2, 3, 4, 5, 6].map((i) => glyphTileAt(21 + 10 * i, dir).x);
    expect(at(1)).toEqual([2283, 2277, 2267, 2257, 2263, 2273, 2283]);
    expect(at(-1)).toEqual([2257, 2263, 2273, 2283, 2277, 2267, 2257]);
  });

  it('cover box is x gx-1..gx+3 on rows 5356..5358 (zuk.md 4.2)', () => {
    const p = (x: number, y = 5358) => ({ x, y, plane: 0 });
    expect([-2, -1, 0, 3, 4].map((o) => covered(2270, p(2270 + o)))).toEqual([false, true, true, true, false]);
    expect(covered(2270, p(2270, 5355))).toBe(false);
    expect(covered(2270, p(2270, 5356))).toBe(true);
  });

  it('the engine moves the glyph on that schedule, over lava, before Zuk in index order', () => {
    const s = start();
    expect(s.glyph()!.index).toBeLessThan(s.zuk().index);
    for (let t = 1; t <= 90; t++) {
      s.run(t);
      expect(s.glyph()!.tile).toEqual(glyphTileAt(t, 1));
    }
  });
});

describe('Zuk attacks (zuk.md 2.2, 3)', () => {
  it('spawns Zuk with seq 7563 and the player on (2271,5356); first attack S+21, then every 10', () => {
    const s = start();
    expect(s.zuk().tile).toEqual(ZUK_TILE);
    expect(s.engine.world.player.tile).toEqual(PLAYER_START);
    const starts: number[] = [];
    s.run(80, {}, (r) => {
      s.heal();
      const a = s.view(s.zuk().key)!.actionSeq;
      if (a?.seqId === SEQ.attack && a.startCycle === r.tick * 30) starts.push(r.tick);
    });
    expect(starts).toEqual([21, 31, 41, 51, 61, 71]);
  });

  it('uncovered: projectile 1375 to the player (end 16 + 10d, progress 128), typeless hit at T + floor(end/30) through prayer', () => {
    const s = start();
    s.run(20);
    const rs = s.run(21, { 21: [{ t: 0, frameId: 0, kind: 'prayer', prayer: 'protect_from_magic' }] });
    const d = Math.max(Math.abs(PLAYER_START.x - ZUK_CENTRE.x), Math.abs(PLAYER_START.y - ZUK_CENTRE.y));
    expect(d).toBe(11);
    const pr = s.engine.snapshot().projectiles.find((p) => p.spotAnimId === SPOT.zukProjectile)!;
    expect([pr.startCycle - 21 * 30, pr.endCycle - 21 * 30, pr.progress, pr.startHeight, pr.endHeight, pr.slope]).toEqual([50, 16 + 10 * d, 128, 390, 124, 0]);
    expect(pr.target).toBe('p0');
    expect(hits(rs)).toHaveLength(0);
    const more = s.run(21 + zukHitDelay(d));
    const h = hits(more).filter((x) => x.label === 'TzKal-Zuk');
    expect(h).toHaveLength(1);
    expect(h[0]!.tick).toBe(25);
    expect(h[0]!.style).toBe('typeless');
    expect(h[0]!.prayed).toBeNull();
  });

  it('hit delay: d 9..10 -> 3, 11..12 -> 4', () => {
    expect([9, 10, 11, 12].map(zukHitDelay)).toEqual([3, 3, 4, 4]);
  });

  it('covered at the start of T: projectile to the glyph (progress 64), glyph seq 7568 delayed to the end, no hit', () => {
    const s = start();
    s.run(20);
    s.ctx().placePlayer({ x: 2282, y: 5358, plane: 0 }); // glyph SW 2283 on T: offset -1
    s.run(21);
    const pr = s.engine.snapshot().projectiles.find((p) => p.spotAnimId === SPOT.zukProjectile)!;
    expect(pr.target).toBe(s.glyph()!.key);
    expect(pr.progress).toBe(64);
    const d = Math.max(Math.abs(2282 - ZUK_CENTRE.x), Math.abs(5358 - ZUK_CENTRE.y));
    const g = s.view(s.glyph()!.key)!.actionSeq!;
    expect(g.seqId).toBe(SEQ.glyphHit);
    expect(g.startCycle).toBe(21 * 30 + 16 + 10 * d);
    expect(hits(s.run(30)).filter((h) => h.label === 'TzKal-Zuk')).toHaveLength(0);
  });

  it('decides on the pre-move player tile: walking into cover on T is still hit, walking out of cover is not', () => {
    const a = start();
    a.run(20);
    a.ctx().placePlayer({ x: 2280, y: 5358, plane: 0 }); // offset -3: uncovered at the start of T
    const rsA = a.run(26, { 21: [pk.walk(2283, 5358)] });
    expect(hits(rsA).filter((h) => h.label === 'TzKal-Zuk')).toHaveLength(1);
    const b = start();
    b.run(20);
    b.ctx().placePlayer({ x: 2283, y: 5358, plane: 0 });
    const rsB = b.run(26, { 21: [pk.walk(2276, 5358)] });
    expect(hits(rsB).filter((h) => h.label === 'TzKal-Zuk')).toHaveLength(0);
  });

  it('the green safespot (2282,5358) is covered on the first attack from the east start', () => {
    expect(covered(glyphTileAt(21, 1).x, { x: 2282, y: 5358, plane: 0 })).toBe(true);
  });
});

describe('phases (zuk.md 5, 6)', () => {
  it('below 480 (strictly): JalTok-Jad at (2270,5347), first attack spawn + 6 at the glyph', () => {
    const s = start({ setTimer: 'Wiki rule' });
    s.run(1);
    const t = hitUntil(s, s.zuk(), 481);
    expect(s.byId(JAD_ID)).toHaveLength(0); // 480 is not below 480
    const t2 = hitUntil(s, s.zuk(), 480);
    expect(t2).toBeGreaterThan(t);
    const jad = s.byId(JAD_ID)[0]!;
    expect(jad.tile).toEqual(JAD_TILE);
    expect(jad.spawnTick).toBe(t2);
    s.run(t2 + 5, {}, s.heal);
    expect([JAD_SEQ.magic, JAD_SEQ.ranged]).not.toContain(s.view(jad.key)!.actionSeq?.seqId);
    s.run(t2 + 6, {}, s.heal);
    expect([JAD_SEQ.magic, JAD_SEQ.ranged]).toContain(s.view(jad.key)!.actionSeq!.seqId);
    const rs = s.run(t2 + 12, {}, s.heal);
    expect(hits(rs).some((h) => h.label.startsWith('JalTok-Jad') && h.target.kind === 'npc')).toBe(true);
    expect(hits(rs).some((h) => h.label.startsWith('JalTok-Jad') && h.target.kind === 'player')).toBe(false);
  });

  it('below 240: enrage message, four MejJak on the recorded tiles with seq 2864, attack speed 7 from the last attack', () => {
    const s = start();
    s.run(21); // first attack at 21
    const t = hitUntil(s, s.zuk(), 240);
    expect(t).toBeLessThan(28);
    const chat = s.engine.snapshot().chat.map((c) => c.text);
    expect(chat).toContain(MSG.enrage);
    const mj = s.byId(MEJJAK_ID);
    expect(mj.map((n) => n.tile)).toEqual(MEJJAK_TILES);
    expect(s.view(mj[0]!.key)!.actionSeq!.seqId).toBe(MEJJAK_SEQ.spawn);
    expect(s.inst().view.nextAttack).toBe(28);
    const starts: number[] = [];
    s.run(50, {}, (r) => {
      s.heal();
      const a = s.view(s.zuk().key)!.actionSeq;
      if (a?.seqId === SEQ.attack && a.startCycle === r.tick * 30) starts.push(r.tick);
    });
    expect(starts.slice(0, 3)).toEqual([28, 35, 42]);
  });

  it('an enrage on a tick an attack is due still attacks that tick (1986 t107)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = start({}, seed);
      s.run(30, {}, s.heal);
      setHp(s.zuk(), 240);
      // A 0..1 hit landing on 31, an attack tick (21 + 10).
      s.ctx().queueHit({ source: PLAYER, target: { kind: 'npc', index: s.zuk().index }, style: 'ranged', maxHit: 1, prayerTick: 30, applyTick: 31, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'test' });
      s.run(31);
      if (s.zuk().hp >= 240) continue;
      expect(s.inst().view.enraged).toBe(true);
      expect(s.view(s.zuk().key)!.actionSeq).toEqual({ seqId: SEQ.attack, startCycle: 31 * 30 });
      expect(s.inst().view.nextAttack).toBe(38);
      return;
    }
    throw new Error('no 1-damage roll in 20 seeds');
  });

  it('thresholds are one-shot: healing back above 480 and falling again spawns no second Jad', () => {
    const s = start();
    s.run(1);
    hitUntil(s, s.zuk(), 480);
    hitUntil(s, s.zuk(), 480);
    expect(s.byId(JAD_ID)).toHaveLength(1);
  });

  it('MejJak heals: throw seq 2868 + projectile 660 to Zuk at spawn + 4, heal 15..24 four ticks later, every 3', () => {
    const s = start({ jad: false });
    s.run(1);
    const t = hitUntil(s, s.zuk(), 240);
    s.run(t + 4, {}, s.heal);
    const mj = s.byId(MEJJAK_ID)[0]!;
    expect(s.view(mj.key)!.actionSeq).toEqual({ seqId: MEJJAK_SEQ.throw, startCycle: (t + 4) * 30 });
    expect(s.engine.snapshot().projectiles.filter((p) => p.spotAnimId === SPOT.meteor && p.target === s.zuk().key)).toHaveLength(4);
    const rs = s.run(t + 11, {}, s.heal);
    const heals = rs.flatMap((r) => r.events.filter((e) => e.kind === 'heal').map(() => r.tick));
    expect(heals.filter((x) => x === t + 8)).toHaveLength(4);
    expect(heals.filter((x) => x === t + 11)).toHaveLength(4);
    expect(heals.filter((x) => x !== t + 8 && x !== t + 11)).toHaveLength(0);
  });

  it('a tagged MejJak stops healing and throws 3 lava tiles from hit + 1; a hit if the player is within 1 of one', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = start({ jad: false }, seed);
      s.run(1);
      const t = hitUntil(s, s.zuk(), 240);
      const mj = s.byId(MEJJAK_ID)[1]!;
      s.ctx().placePlayer({ x: mj.tile.x, y: 5357, plane: 0 });
      s.ctx().queueHit({ source: PLAYER, target: { kind: 'npc', index: mj.index }, style: 'ranged', maxHit: 0, prayerTick: t, applyTick: t + 1, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'test' });
      const rs = s.run(t + 2, {}, s.heal);
      expect(s.view(mj.key)!.actionSeq).toEqual({ seqId: MEJJAK_SEQ.throw, startCycle: (t + 2) * 30 });
      rs.push(...s.run(t + 5, {}, s.heal));
      const blasts = s.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.meteorBlast && m.startCycle === (t + 5) * 30);
      expect(blasts).toHaveLength(3);
      for (const b of blasts) {
        expect(b.tile.y).toBeGreaterThanOrEqual(5355);
        expect(b.tile.y).toBeLessThanOrEqual(5358);
        expect(b.tile.x - mj.tile.x).toBeGreaterThanOrEqual(-4);
        expect(b.tile.x - mj.tile.x).toBeLessThanOrEqual(5);
      }
      const near = blasts.some((b) => Math.max(Math.abs(b.tile.x - mj.tile.x), Math.abs(b.tile.y - 5357)) <= 1);
      const lava = hits(rs).filter((h) => h.label === 'Jal-MejJak lava' && h.tick === t + 5);
      expect(lava.length).toBe(near ? 1 : 0);
      if (near) return;
    }
    throw new Error('no lava near the player in 30 seeds');
  });
});

describe('set timer (zuk.md 7)', () => {
  it('first set at S + 81 (wiki rule), every 350 after; off spawns none', () => {
    const s = start({ setTimer: 'Wiki rule' });
    s.run(SET_FIRST - 1, {}, s.heal);
    expect(s.byId(XIL_ID)).toHaveLength(0);
    s.run(SET_FIRST, {}, s.heal);
    expect(s.byId(XIL_ID)).toHaveLength(1);
    expect(s.byId(ZEK_ID)).toHaveLength(1);
    expect(s.inst().view.setTicks).toBe(SET_EVERY);
    const off = start();
    off.run(SET_FIRST + 5, {}, off.heal);
    expect(off.byId(XIL_ID)).toHaveLength(0);
  });

  it('pauses at the 600 crossing with +175 once, resumes when Jad spawns', () => {
    const s = start({ setTimer: 'Wiki rule', zukAttacks: false });
    s.run(10);
    const t = hitUntil(s, s.zuk(), 600);
    expect(s.inst().view.setPaused).toBe(true);
    const left = s.inst().view.setTicks!;
    expect(left).toBe(SET_FIRST - t + SET_PAUSE_BONUS);
    s.run(t + 20);
    expect(s.inst().view.setTicks).toBe(left);
    hitUntil(s, s.zuk(), 480);
    expect(s.inst().view.setPaused).toBe(false);
  });

  it('spawns behind you: the mager 6 tiles from the west corner, the ranger 5 from the east [WIKI Inferno/Strategies]', () => {
    const s = start({ setTimer: 'Wiki rule' });
    s.run(SET_FIRST, {}, s.heal);
    const xil = s.byId(XIL_ID)[0]!;
    const zek = s.byId(ZEK_ID)[0]!;
    // Measured on the spawn tile (each may take a step toward the glyph on its first tick).
    const d = (n: NpcState, x: number) => s.engine.world.distance({ ...n.spawn.tile, size: n.spawn.size }, { x, y: 5358, plane: 0, size: 1 });
    expect(d(zek, 2260)).toBe(6);
    expect(d(xil, 2282)).toBe(5);
    // South of the player rows, on the floor.
    for (const n of [xil, zek]) {
      expect(n.spawn.tile.y + n.spawn.size - 1).toBeLessThan(5356);
      expect(n.spawn.tile.x).toBeGreaterThanOrEqual(FLOOR.x0);
      expect(n.spawn.tile.x + n.spawn.size - 1).toBeLessThanOrEqual(FLOOR.x1);
    }
  });

  it('the set attacks the glyph until the player attacks it, from any range without walking to it', () => {
    const s = start({ setTimer: 'Wiki rule' });
    s.run(SET_FIRST + 1, {}, s.heal);
    const set = [...s.byId(XIL_ID), ...s.byId(ZEK_ID)];
    const spawned = set.map((n) => ({ ...n.tile }));
    const rs = s.run(SET_FIRST + 30, {}, s.heal);
    const setHits = hits(rs).filter((h) => h.label.startsWith('Jal-Xil') || h.label.startsWith('Jal-Zek'));
    expect(setHits.length).toBeGreaterThan(0);
    expect(setHits.every((h) => h.target.kind === 'npc')).toBe(true);
    expect(set.map((n) => n.tile)).toEqual(spawned);
  });
});

describe('death (zuk.md 8)', () => {
  it('death seq 7562 on the killing tick, status won, the others die, despawn 5 ticks later', () => {
    const s = start({ jad: true });
    s.run(1);
    hitUntil(s, s.zuk(), 240); // spawns Jad and the MejJaks
    const t = hitUntil(s, s.zuk(), 1);
    expect(s.view(s.zuk().key)!.actionSeq).toEqual({ seqId: SEQ.death, startCycle: t * 30 });
    const r = s.engine.runTick([]);
    expect(r.status).toBe('won');
    expect(s.view(s.byId(MEJJAK_ID)[0]!.key)!.actionSeq!.seqId).toBe(MEJJAK_SEQ.death);
    s.run(t + 4);
    expect(s.byId(MEJJAK_ID)).toHaveLength(0);
    expect(s.byId(ZUK_ID)).toHaveLength(1);
    s.run(t + 5);
    expect(s.byId(ZUK_ID)).toHaveLength(0);
    expect(s.byId(GLYPH_ID)).toHaveLength(0);
    expect(s.byId(JAD_ID)).toHaveLength(0);
  });
});

describe('wave-5 audit fixes (recordings)', () => {
  it('a MejJak the player kills is removed 2 ticks after its death seq [REC 1754 4 of 4]', () => {
    const s = start({ jad: false });
    s.run(1);
    hitUntil(s, s.zuk(), 240);
    const mj = s.byId(MEJJAK_ID)[0]!;
    const t = hitUntil(s, mj, 1);
    expect(s.view(mj.key)!.actionSeq).toMatchObject({ seqId: MEJJAK_SEQ.death, startCycle: t * 30 });
    s.run(t + 1, {}, s.heal);
    expect(s.engine.world.npc(mj.index)).toBeDefined();
    s.run(t + 2, {}, s.heal);
    expect(s.engine.world.npc(mj.index)).toBeUndefined();
  });

  it('on Zuk\'s death the MejJaks go 3 ticks after it (seq at +1, removal 2 later) [REC 3299 t13729 -> t13732]', () => {
    const s = start({ jad: false });
    s.run(1);
    hitUntil(s, s.zuk(), 240);
    const t = hitUntil(s, s.zuk(), 1);
    s.run(t + 2);
    expect(s.byId(MEJJAK_ID)).toHaveLength(4);
    s.run(t + 3);
    expect(s.byId(MEJJAK_ID)).toHaveLength(0);
  });

  it('one death synth 409 when Zuk dies with Jad up [REC 3 of 3]', () => {
    const s = start({ jad: true, zukAttacks: false });
    s.run(1);
    hitUntil(s, s.zuk(), 470);
    expect(s.byId(JAD_ID)).toHaveLength(1);
    const t = hitUntil(s, s.zuk(), 1);
    expect(s.engine.snapshot().sounds.filter((x) => x.soundId === 409 && x.startCycle >= t * 30)).toHaveLength(1);
  });

  it('the Spawn Jad practice action after the 600 crossing resumes the set timer', () => {
    const s = start({ setTimer: 'Wiki rule', zukAttacks: false, jad: false });
    s.run(10);
    hitUntil(s, s.zuk(), 600);
    expect(s.inst().view.setPaused).toBe(true);
    s.inst().practice!('spawnJad', s.ctx());
    expect(s.inst().view.setPaused).toBe(false);
  });

  it('MejJak heals show spot 444 on Zuk at height 256 [REC 1468 of 1516]', () => {
    const s = start({ jad: false });
    s.run(1);
    const t = hitUntil(s, s.zuk(), 240);
    s.run(t + 8, {}, s.heal);
    const heal = s.view(s.zuk().key)!.spotAnims.find((x) => x.spotAnimId === SPOT.heal);
    expect(heal?.height).toBe(256);
  });

  it('the wave message is the game one, red by its colour tag', () => {
    expect(MSG.wave).toBe('<col=ef1020>Wave: 69</col>');
  });
});

describe('Jad and its healers in wave 69 (jad.md 3, 6)', () => {
  it('turns on the player once attacked; prayer at T+3 blocks; three Yt-HurKot below 175', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = start({ zukAttacks: false }, seed);
      s.run(1);
      s.inst().practice!('spawnJad', s.ctx());
      const jad = s.byId(JAD_ID)[0]!;
      s.ctx().placePlayer({ x: 2271, y: 5340, plane: 0 }); // south of Jad, out of melee reach
      s.ctx().queueHit({ source: PLAYER, target: { kind: 'npc', index: jad.index }, style: 'ranged', maxHit: 0, prayerTick: 1, applyTick: 2, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'test' });
      s.run(7, {}, s.heal); // first attack at spawn (1) + 6
      const seq = s.view(jad.key)!.actionSeq!;
      if (seq.seqId !== JAD_SEQ.magic) continue;
      const rs = s.run(16, { 10: [{ t: 0, frameId: 0, kind: 'prayer', prayer: 'protect_from_magic' }] }, s.heal);
      const h = hits(rs).find((x) => x.label === 'JalTok-Jad magic')!;
      expect(h.target).toEqual(PLAYER);
      expect(h.prayed).toBe('protect_from_magic');
      hitUntil(s, jad, 175);
      const hk = s.byId(HURKOT_ID).map((n) => `${n.tile.x},${n.tile.y}`);
      expect(hk).toHaveLength(3);
      // Recorded: (2270,5352), (2272,5352) and (2271,5352|5355) (rsprox-1754, rsprox-199).
      expect(hk.slice(0, 2)).toEqual(['2270,5352', '2272,5352']);
      expect(['2271,5352', '2271,5355']).toContain(hk[2]);
      return;
    }
    throw new Error('no magic attack in 20 seeds');
  });

  it('a Yt-HurKot tagged from range walks all the way to the player; it goes back to Jad 4 ticks out of reach after that', () => {
    const s = start({ zukAttacks: false });
    s.run(1);
    s.inst().practice!('spawnJad', s.ctx());
    const jad = s.byId(JAD_ID)[0]!;
    hitUntil(s, jad, 175);
    const h = s.byId(HURKOT_ID)[0]!;
    s.ctx().placePlayer({ x: 2260, y: 5334, plane: 0 }); // far south-west, clear of Jad
    s.inst().controller(h)!.onHit!(h, 0, 90, s.ctx(), PLAYER);
    expect(h.target).toEqual(PLAYER);
    const reach = () => s.engine.world.inMeleeRange({ ...h.tile, size: 1 }, { ...s.engine.world.player.tile, size: 1 });
    // The walk over (about 20 tiles) never counts toward giving up.
    const t0 = s.engine.world.tick;
    while (!reach() && s.engine.world.tick < t0 + 40) {
      s.run(s.engine.world.tick + 1, {}, s.heal);
      expect(h.target).toEqual(PLAYER);
    }
    expect(reach()).toBe(true);
    s.run(s.engine.world.tick + 10, {}, s.heal);
    expect(h.target).toEqual(PLAYER);
    // Out of reach after that: back to Jad on the 4th tick (jad.md 6.3, 3276 t18865 -> t18869).
    s.ctx().placePlayer({ x: 2284, y: 5330, plane: 0 });
    const t1 = s.engine.world.tick;
    s.run(t1 + 3, {}, s.heal);
    expect(h.target).toEqual(PLAYER);
    s.run(t1 + 5, {}, s.heal);
    expect(h.target).toBeNull();
  });
});

describe('inferno helper overlay', () => {
  const items = (s: S) => s.inst().overlay(s.engine.world);
  const tilesOf = (o: readonly OverlayItem[], id: string) => o.find((i): i is Extract<OverlayItem, { kind: 'tiles' }> => i.kind === 'tiles' && i.id === id);

  it('predicts the glyph box at Zuk\'s next decision once both corners are learned', () => {
    const s = start({ ovShieldBefore: 'Live and Predict' });
    let checked = 0;
    s.run(200, {}, (r) => {
      s.heal();
      const o = items(s);
      const live = tilesOf(o, 'shieldLive')!;
      expect(live.tiles[0]!.x).toBe(s.glyph()!.tile.x - 1);
      const pred = tilesOf(o, 'shieldPredicted');
      if (r.tick < 52) expect(pred).toBeUndefined();
      if (!pred) return;
      const next = s.inst().view.nextAttack;
      expect(pred.tiles[0]!.x + 1).toBe(glyphTileAt(next - s.inst().view.start, 1).x);
      checked++;
    });
    expect(checked).toBeGreaterThan(100);
  });

  it('ShieldTracker reflects at a corner minus the stand ticks left', () => {
    const t = new ShieldTracker();
    for (let k = 9; k <= 60; k++) t.update(glyphTileAt(k, 1).x);
    expect([t.posX, t.negX]).toEqual([GLYPH_EAST, GLYPH_WEST]);
    // k = 60: moving east from the west corner; 23 ticks on = 2283 corner then 2 ticks of stand left.
    expect(t.predict(glyphTileAt(60, 1).x, 23)).toBe(glyphTileAt(83, 1).x);
    expect(t.predict(glyphTileAt(60, 1).x, 30)).toBe(glyphTileAt(90, 1).x);
  });

  it('ticks on Zuk count down to its attack; healing MejJaks are outlined; shield modes switch after the enrage', () => {
    const s = start({ jad: false });
    s.run(15);
    const zt = items(s).find((i) => i.kind === 'actorText' && i.actor === s.zuk().key);
    // At his feet, clear of his hitsplats.
    expect(zt).toMatchObject({ text: '6', dy: 0 });
    hitUntil(s, s.zuk(), 240);
    const o = items(s);
    expect(o.filter((i) => i.kind === 'actorOutline')).toHaveLength(4);
    expect(tilesOf(o, 'shieldLive')).toBeDefined();
    expect(tilesOf(o, 'shieldPredicted')).toBeUndefined();
  });

  it('draws the tile safespot areas round the player once Jad is up, and outlines the Jad healers still healing', () => {
    const s = start({ zukAttacks: false });
    s.run(1);
    expect(items(s).some((i) => i.kind === 'safeArea')).toBe(false);
    s.inst().practice!('spawnJad', s.ctx());
    const jad = s.byId(JAD_ID)[0]!;
    s.run(2, {}, s.heal);
    const areas = items(s).filter((i): i is Extract<OverlayItem, { kind: 'safeArea' }> => i.kind === 'safeArea');
    expect(areas.length).toBeGreaterThan(0);
    expect(areas.reduce((n, a) => n + a.tiles.length, 0)).toBeLessThanOrEqual(49);
    hitUntil(s, jad, 175);
    const hurkots = s.byId(HURKOT_ID).map((n) => n.key);
    expect(hurkots).toHaveLength(3);
    const outlined = items(s).filter((i) => i.kind === 'actorOutline').map((i) => i.kind === 'actorOutline' && i.actor);
    expect(outlined).toEqual(expect.arrayContaining(hurkots));
    const off = start({ zukAttacks: false, ovSafespotsJad: false, ovSafespotsRanger: false, ovSafespotsMager: false, ovSafespotsHealers: false });
    off.run(1);
    off.inst().practice!('spawnJad', off.ctx());
    off.run(2, {}, off.heal);
    expect(off.inst().overlay(off.engine.world).some((i) => i.kind === 'safeArea')).toBe(false);
  });

  it('prayer helper names Jad\'s style until the T+3 read', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = start({ zukAttacks: false, ovShieldBefore: 'Off' }, seed);
      s.run(1);
      s.inst().practice!('spawnJad', s.ctx());
      const jad = s.byId(JAD_ID)[0]!;
      s.ctx().placePlayer({ x: 2271, y: 5340, plane: 0 });
      s.ctx().queueHit({ source: PLAYER, target: { kind: 'npc', index: jad.index }, style: 'ranged', maxHit: 0, prayerTick: 1, applyTick: 2, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'test' });
      s.run(7, {}, s.heal);
      const seq = s.view(jad.key)!.actionSeq!.seqId;
      const want = seq === JAD_SEQ.magic ? 'protect_from_magic' : 'protect_from_missiles';
      expect(items(s).find((i) => i.kind === 'prayer')).toMatchObject({ prayer: want, ticks: 3 });
      s.run(9, {}, s.heal);
      expect(items(s).find((i) => i.kind === 'prayer')).toMatchObject({ prayer: want, ticks: 1 });
      return;
    }
  });
});

describe('attack and defence numbers (wiki infoboxes)', () => {
  it('Jal-Xil melees with crush, Jal-Zek with stab [W Jal-Xil, Jal-Zek]', () => {
    const specs: HitSpec[] = [];
    let ctx!: EncounterContext;
    let inst!: ZukInstance;
    // Records every HitSpec the encounter and its npc controllers queue; everything else is the real context.
    const spy = (c: EncounterContext): EncounterContext =>
      new Proxy(c, { get: (o, k) => (k === 'queueHit' ? (h: HitSpec) => (specs.push(h), o.queueHit(h)) : Reflect.get(o, k, o)) });
    const spyCtl = (ctl: NpcController | undefined): NpcController | undefined =>
      ctl && new Proxy(ctl, { get: (o, k) => (k === 'tick' ? (n: NpcState, c: EncounterContext) => o.tick(n, spy(c)) : Reflect.get(o, k, o)) });
    const enc: Encounter = {
      ...zukEncounter,
      create: (c) => {
        inst = zukEncounter.create((ctx = spy(c))) as ZukInstance;
        return new Proxy(inst, { get: (o, k) => (k === 'controller' ? (n: NpcState) => spyCtl(o.controller(n)) : Reflect.get(o, k, o)) });
      },
    };
    const engine = createEngine();
    engine.start({ encounter: enc, options: { glyphStart: 'East', setTimer: 'Off', zukAttacks: false }, loadout: loadout(), collision: arena(), items: createItemTables(), assets: NO_ASSETS, seed: 1 });
    engine.runTick([]);
    inst.practice!('spawnSet', ctx);
    const set = (id: number) => engine.world.npcs.find((n) => n.spawn.npcId === id)!;
    const xil = set(XIL_ID);
    const zek = set(ZEK_ID);
    // Tag each, then keep the player on the tile west of it (every tile of its footprint row is in reach).
    for (const n of [xil, zek]) {
      const west = () => ({ x: n.tile.x - 1, y: n.tile.y, plane: 0 });
      ctx.placePlayer(west());
      ctx.queueHit({ source: PLAYER, target: { kind: 'npc', index: n.index }, style: 'ranged', maxHit: 0, prayerTick: ctx.now, applyTick: ctx.now + 1, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'test' });
      for (let i = 0; i < 16 && !specs.some((h) => h.label === `${n.spawn.name} melee`); i++) {
        engine.runTick([]);
        (engine.world.player.skills.hitpoints as { current: number }).current = 990;
        ctx.placePlayer(west());
      }
    }
    const xm = specs.find((h) => h.label === 'Jal-Xil melee');
    const zm = specs.find((h) => h.label === 'Jal-Zek melee');
    expect(xm && zm).toBeDefined();
    expect(xm!.meleeType).toBe('crush');
    expect(zm!.meleeType ?? 'stab').toBe('stab'); // the engine's default melee type
  });

  it('the wave-69 Yt-HurKot has +130 magic and ranged defence [W Yt-HurKot, level 141]', () => {
    expect(HURKOT_COMBAT.defenceBonus).toEqual({ stab: 0, slash: 0, crush: 0, magic: 130, ranged: 130 });
    expect(npcDefenceRoll(HURKOT_COMBAT, 'magic')).toBe((150 + 9) * (130 + 64));
  });
});

describe('encounter info', () => {
  it('fills its lobby pedestal with Zuk and loads region 9043', () => {
    expect(zukEncounter.info.lobbyNpcId).toBe(ZUK_ID);
    expect(zukEncounter.regions({})).toEqual([9043]);
    const m = zukEncounter.assets({});
    expect(m.npcs).toContain(ZUK_ID);
    expect(m.seqs).toContain(SEQ.attack);
    expect(m.spotAnims).toContain(SPOT.zukProjectile);
    expect(zukEncounter.info.presets.every((p) => p.inventory.length === 28)).toBe(true);
  });
});
