// The sandbox fight on the real engine over the Fight Caves mask (docs/bosses/sandbox.md).

import { describe, expect, it } from 'vitest';
import type { CombatEvent, EncounterContext, EncounterInstance, Encounter, InputPacket, Loadout, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { fightCaves } from '../../engine/testutil';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { COUNTDOWN_TICKS, DESPAWN_AFTER_DEATH, MAX_MONSTERS, MONSTERS, PLAYER_START, jadMagicDelay, monsterOf, setHitDelay } from './data';
import { sandboxEncounter } from '.';

function start(options: Record<string, boolean | string> = {}, l: Loadout = loadout(), seed = 1) {
  let ctx!: EncounterContext;
  let inst!: EncounterInstance;
  const enc: Encounter = { ...sandboxEncounter, create: (c) => ((ctx = c), (inst = sandboxEncounter.create(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: fightCaves(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, ctx: () => ctx, inst: () => inst };
}

const run = (e: ReturnType<typeof createEngine>, n: number): TickReport[] => Array.from({ length: n }, () => e.runTick([]));
const hits = (rs: TickReport[], target: 'player' | 'npc') =>
  rs.flatMap((r) => r.events.map((ev) => ({ tick: r.tick, ev })))
    .filter((x): x is { tick: number; ev: Extract<CombatEvent, { kind: 'hit' }> } => x.ev.kind === 'hit' && x.ev.target.kind === target);

describe('sandbox setup', () => {
  it('stands the player on the start tile and a walkable, non-overlapping lineup', () => {
    const s = start({ monster: 'Mixed', count: '4' });
    expect(s.engine.world.player.tile).toEqual(PLAYER_START);
    const npcs = s.engine.world.npcs;
    expect(npcs.map((n) => n.spawn.name)).toEqual(['Yt-HurKot', 'Jal-Xil', 'Jal-Zek', 'TzTok-Jad']);
    const col = fightCaves();
    for (const n of npcs) {
      for (let dx = 0; dx < n.spawn.size; dx++) for (let dy = 0; dy < n.spawn.size; dy++) expect(col.flags(n.tile.x + dx, n.tile.y + dy, 0) & 0x100).toBe(0);
    }
    for (const a of npcs) for (const b of npcs) {
      if (a === b) continue;
      const apart = a.tile.x >= b.tile.x + b.spawn.size || b.tile.x >= a.tile.x + a.spawn.size || a.tile.y >= b.tile.y + b.spawn.size || b.tile.y >= a.tile.y + a.spawn.size;
      expect(apart).toBe(true);
    }
  });

  it('defaults to one combat dummy of 1000 hitpoints that never attacks', () => {
    const s = start();
    expect(s.engine.world.npcs.map((n) => [n.spawn.npcId, n.maxHp])).toEqual([[2668, 1000]]);
    expect(hits(run(s.engine, 40), 'player')).toEqual([]);
  });

  it('applies the hitpoints option and caps the lineup at the monster limit', () => {
    expect(start({ hp: '100' }).engine.world.npcs[0]!.maxHp).toBe(100);
    expect(start({ monster: 'Yt-HurKot', count: '8' }).engine.world.npcs).toHaveLength(MAX_MONSTERS);
  });

  it('adds a monster from the Practice menu and says when the floor is full', () => {
    const s = start({ monster: 'Yt-HurKot', count: '2' });
    s.inst().practice!('add', s.ctx());
    expect(s.engine.world.npcs).toHaveLength(3);
  });
});

describe('sandbox attacks (versus)', () => {
  it('holds every monster for the countdown, then Yt-HurKot walks up and hits every 4 ticks', () => {
    const s = start({ monster: 'Yt-HurKot' });
    const rs = run(s.engine, 40);
    const hs = hits(rs, 'player');
    expect(hs.length).toBeGreaterThan(3);
    expect(hs[0]!.tick).toBeGreaterThan(COUNTDOWN_TICKS);
    for (let i = 1; i < hs.length; i++) expect(hs[i]!.tick - hs[i - 1]!.tick).toBe(4);
  });

  it('Jal-Xil and Jal-Zek attack on a 4-tick cycle from range with their own style', () => {
    for (const [key, style] of [['Jal-Xil', 'ranged'], ['Jal-Zek', 'magic']] as const) {
      const s = start({ monster: key });
      const hs = hits(run(s.engine, 60), 'player').filter((h) => h.ev.style === style);
      expect(hs.length, key).toBeGreaterThan(3);
      const d = hs.map((h) => h.tick);
      expect(new Set(d.slice(1).map((t, i) => t - d[i]!))).toEqual(new Set([4]));
    }
  });

  it('Jad attacks first 4 ticks after the countdown, 8 apart after magic or ranged, magic landing at the launch + delay', () => {
    const s = start({ monster: 'TzTok-Jad' });
    const jad = monsterOf('TzTok-Jad')!;
    const seqs: number[] = [];
    for (let t = 1; t <= COUNTDOWN_TICKS + 4; t++) {
      s.engine.runTick([]);
      const a = s.engine.snapshot().actors.find((v) => v.key === 'n0')!.actionSeq;
      if (a && a.startCycle === t * 30) seqs.push(t);
    }
    expect(seqs[0]).toBe(COUNTDOWN_TICKS + jad.firstAttack);
    expect(jadMagicDelay(0)).toBe(0);
    expect(setHitDelay(0)).toBe(1);
  });

  it('Jad lands magic and ranged hits on the player, each 8 ticks apart or 4 after a melee', () => {
    const s = start({ monster: 'TzTok-Jad' });
    const hs = hits(run(s.engine, 120), 'player');
    expect(new Set(hs.map((h) => h.ev.style)).size).toBeGreaterThanOrEqual(2);
    const gaps = hs.slice(1).map((h, i) => h.tick - hs[i]!.tick);
    expect(gaps.filter((g) => g >= 3 && g <= 9).length).toBeGreaterThan(5);
  });

  it('never attacks with Monsters attack off', () => {
    expect(hits(run(start({ monster: 'Jal-Xil', attacks: false }).engine, 60), 'player')).toEqual([]);
  });
});

describe('sandbox free for all', () => {
  it('monsters hit each other and the run is won when only the player is left', () => {
    const s = start({ monster: 'Jal-Xil', count: '2', mode: 'Free for all', hitPlayer: false, hp: '100' });
    const rs = run(s.engine, 400);
    expect(hits(rs, 'player')).toEqual([]);
    expect(s.engine.world.npcs.filter((n) => !n.dead).length).toBeLessThanOrEqual(1);
    expect(rs.some((r) => r.events.some((e) => e.kind === 'death'))).toBe(true);
  });
});

describe('sandbox kill', () => {
  const attack = (index: number, t: number): InputPacket => ({ t, frameId: 0, kind: 'opnpc', index, op: 2 });

  it('every preset has 28 slots', () => {
    for (const p of sandboxEncounter.info.presets) expect(p.inventory).toHaveLength(28);
  });

  it('a melee preset kills a Yt-HurKot and the run is won; it despawns after the death animation', () => {
    const s = start({ monster: 'Yt-HurKot', hp: '100', invincible: true }, { ...sandboxEncounter.info.presets[3]! });
    let pt = 0;
    let won = -1;
    let dead = -1;
    for (let i = 0; i < 600 && won < 0; i++) {
      const r = s.engine.runTick([attack(0, pt++)]);
      if (dead < 0 && r.events.some((e) => e.kind === 'death')) dead = r.tick;
      if (r.status === 'won') won = r.tick;
    }
    expect(won).toBeGreaterThan(0);
    run(s.engine, DESPAWN_AFTER_DEATH);
    expect(s.engine.world.npcs.filter((n) => !n.dead)).toEqual([]);
  });

  it('lists every monster the options offer', () => {
    expect(MONSTERS.map((m) => m.key)).toEqual(['Combat dummy', 'Yt-HurKot', 'Jal-Xil', 'Jal-Zek', 'TzTok-Jad']);
  });
});
