// Greater thralls and Death Charge (src/engine/thrall.ts, docs/combat.md 11).

import { describe, expect, it } from 'vitest';
import { SELF_CAST_SPELLS, spellRow, type ItemStack, type NpcCombat, type TickReport } from '../shared';
import { JAD_COMBAT, loadout, pk, scripted, spawnAt, startEngine } from './enginetest';
import { BOOK_OF_THE_DEAD, DEATH_CHARGE, THRALLS, thrallHitDelay, thrallTicks } from './thrall';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const s = (id: number, qty: number): ItemStack => ({ id, qty });
const GHOST = 25507, ZOMBIE = 25514;
const pkt = { t: 0, frameId: 0 };
const spell = (id: number) => ({ ...pkt, kind: 'spell' as const, spell: id });
const RUNES = [s(565, 1000), s(554, 1000), s(564, 1000), s(560, 1000), s(566, 1000)];
const SOFT: NpcCombat = { ...JAD_COMBAT, hitpoints: 100000 };
const arceuus = (inv: ItemStack[] = [s(BOOK_OF_THE_DEAD, 1)]) => loadout({ spellbook: 'arceuus', runePouch: RUNES }, inv);
const field = (npcId = 3127, combat = SOFT) => scripted({ start: P, npc: { ...spawnAt(T(3014, 3010), 1, combat), npcId, boss: false } });
const thrallHits = (r: TickReport) => r.events.filter((e) => e.kind === 'hit' && e.target.kind === 'npc' && e.label === 'thrall');
/** Chat is per tick: run n ticks and collect every line. */
const said = (e: ReturnType<typeof startEngine>, n: number): string[] => {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    e.runTick([]);
    out.push(...e.snapshot().chat.map((c) => c.text));
  }
  return out;
};

describe('thrall data', () => {
  it('matches the cache rows: Greater spells level 76, 5 blood 10 fire 1 cosmic; every self-cast spell is modelled', () => {
    for (const id of THRALLS.keys()) {
      expect(spellRow(id)).toMatchObject({ level: 76, runes: [s(565, 5), s(554, 10), s(564, 1)] });
      expect(SELF_CAST_SPELLS.has(id)).toBe(true);
    }
    expect([...SELF_CAST_SPELLS].sort()).toEqual([...THRALLS.keys(), DEATH_CHARGE].sort());
    expect(spellRow(DEATH_CHARGE)?.level).toBe(80);
    expect(thrallTicks(99)).toBe(99);
    // Ghost flight 15 + 15 + 5d: 2 ticks at 3 tiles, the zombie's swing 1.
    expect(thrallHitDelay(THRALLS.get(GHOST)!, 3)).toBe(2);
    expect(thrallHitDelay(THRALLS.get(ZOMBIE)!, 1)).toBe(1);
  });
});

describe('Resurrect Greater Ghost', () => {
  it('spawns the thrall beside the player for runes and 6 prayer, attacks the target every 4 ticks for 0..3', () => {
    const e = startEngine(field(), arceuus());
    expect(e.runTick([spell(GHOST)]).refused).toEqual([]);
    const thrall = e.world.npcs.find((n) => n.spawn.npcId === 10880)!;
    expect(thrall.spawn.attackable).toBe(false);
    expect(Math.max(Math.abs(thrall.tile.x - P.x), Math.abs(thrall.tile.y - P.y))).toBe(1);
    expect(e.world.player.prayerPoints).toBe(93);
    expect(e.snapshot().hud.runePouch).toEqual([s(565, 995), s(554, 990), s(564, 999), s(560, 1000), s(566, 1000)]);
    e.runTick([pk.attack(0)]);
    const at: number[] = [];
    const dmg: number[] = [];
    for (let i = 0; i < 40; i++) {
      const r = e.runTick([]);
      for (const h of thrallHits(r)) {
        at.push(r.tick);
        if (h.kind === 'hit') dmg.push(h.damage);
      }
    }
    expect(at.length).toBeGreaterThan(5);
    expect(at.slice(1).map((t, i) => t - at[i]!)).toEqual(at.slice(1).map(() => 4));
    expect(dmg.every((d) => d >= 0 && d <= 3)).toBe(true);
  });

  it('says the thrall rose 3 ticks after the cast', () => {
    const e = startEngine(field(), arceuus());
    e.runTick([spell(GHOST)]);
    expect(said(e, 1)).toEqual([]);
    expect(said(e, 2)).toContain('<col=ef1020>You resurrect a greater ghostly thrall.</col>');
  });

  it('needs the Book of the Dead and waits 16 ticks between casts; a recast replaces the thrall', () => {
    const none = startEngine(field(), arceuus([]));
    expect(none.runTick([spell(GHOST)]).refused[0]?.reason).toBe('You must have a Book of the Dead in your possession to use this spell.');
    const e = startEngine(field(), arceuus());
    e.runTick([spell(GHOST)]);
    for (let i = 0; i < 14; i++) e.runTick([]);
    expect(e.runTick([spell(ZOMBIE)]).refused[0]?.reason).toBe('You can only cast resurrection spells every 10 seconds.');
    expect(e.runTick([spell(ZOMBIE)]).refused).toEqual([]);
    expect(e.world.npcs.filter((n) => n.spawn.npcId === 10880)).toEqual([]);
    expect(e.world.npcs.filter((n) => n.spawn.npcId === 10886)).toHaveLength(1);
  });

  it('returns to the grave after one tick per Magic level', () => {
    const e = startEngine(field(), arceuus());
    e.runTick([spell(GHOST)]);
    for (let i = 0; i < 98; i++) e.runTick([]);
    expect(e.world.npcs.some((n) => n.spawn.npcId === 10880)).toBe(true);
    expect(said(e, 1)).toContain('<col=ef1020>Your greater ghostly thrall returns to the grave.</col>');
    expect(e.world.npcs.some((n) => n.spawn.npcId === 10880)).toBe(false);
  });

  it('deals 0 to Sol Heredit (immune to thralls)', () => {
    const e = startEngine(field(12821), arceuus());
    e.runTick([spell(GHOST)]);
    e.runTick([pk.attack(0)]);
    const dmg: number[] = [];
    for (let i = 0; i < 40; i++) for (const h of thrallHits(e.runTick([]))) if (h.kind === 'hit') dmg.push(h.damage);
    expect(dmg.length).toBeGreaterThan(5);
    expect(dmg.every((d) => d === 0)).toBe(true);
  });
});

describe('Death Charge [W Death_Charge 15384888]', () => {
  it('the next kill within a minute restores 15% spec once', () => {
    const e = startEngine(field(3127, { ...SOFT, hitpoints: 1 }), loadout({ spellbook: 'arceuus', runePouch: RUNES, equipment: { weapon: s(4151, 1) } }));
    (e.world.player as { specEnergy: number }).specEnergy = 500;
    expect(e.runTick([spell(DEATH_CHARGE)]).refused).toEqual([]);
    expect(e.runTick([spell(DEATH_CHARGE)]).refused[0]?.reason).toBe('You can only cast Death Charge every 60 seconds.');
    e.runTick([pk.attack(0)]);
    for (let i = 0; i < 20 && !e.world.npcs[0]!.dead; i++) e.runTick([]);
    expect(e.world.npcs[0]!.dead).toBe(true);
    expect(e.world.player.specEnergy).toBeGreaterThanOrEqual(650);
  });
});
