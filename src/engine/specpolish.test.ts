// Spec presentation (recorded seq / spotanim / sound ids, see items/table.ts SPEC_*), expected damage of
// multi-hit attacks, Toxic Siphon heal timing, Healing Blade rounding and the anglerfish overheal.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, NpcCombat } from '../shared';
import { playerAssets } from './assets';
import { clawExpected, clawHits, hitChance, meanHit, sweepExpected, sweepHits } from './combat';
import { consume, type Consumer } from './consumables';
import { JAD_COMBAT, loadout, pk, scripted, spawnAt, startEngine } from './enginetest';
import { anglerfishDetail } from './items/catalogue';
import { anglerfishHeal } from './items/facts';
import { createItemTables } from './items/table';
import { createRng } from './rng';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const one = (id: number) => ({ id, qty: 1 });
const SOFT: NpcCombat = { ...JAD_COMBAT, hitpoints: 1e7, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } };
const spec = { t: 0, frameId: 0, kind: 'spec' } as const;

/** Specs one attack with `weapon` on a size-5 SOFT npc at range `dx` and returns the engine after that tick. */
function specOnce(weapon: number, dx = 1, ammo?: number) {
  const equipment = { weapon: one(weapon), ...(ammo ? { ammo: { id: ammo, qty: 1000 } } : {}) };
  const e = startEngine(scripted({ start: P, npc: spawnAt(T(3010 + dx, 3008), 5, SOFT) }), loadout({ equipment }));
  e.runTick([spec, pk.attack(0)]);
  return e;
}

describe('spec seqs, gfx and sounds (recorded local-player specs)', () => {
  const look = (e: ReturnType<typeof specOnce>) => {
    const s = e.snapshot();
    const me = s.actors[0]!;
    return {
      seq: me.actionSeq && [me.actionSeq.seqId, me.actionSeq.startCycle - s.cycleBase],
      gfx: me.spotAnims.map((g) => [g.spotAnimId, g.height, g.startCycle - s.cycleBase]),
      target: s.actors.slice(1).flatMap((a) => a.spotAnims.map((g) => [g.spotAnimId, g.height])),
      sounds: s.sounds.map((x) => [x.soundId, x.startCycle - s.cycleBase]),
    };
  };

  it('dragon claws: seq 7514 and spot 1171 both 10 cycles in, four claw sounds', () => {
    const l = look(specOnce(13652));
    // Old code: the claws' plain attack seq 393 and the punch sound 2566.
    expect(l.seq).toEqual([7514, 10]);
    expect(l.gfx).toContainEqual([1171, 0, 10]);
    expect(l.sounds).toEqual([[4138, 10], [4140, 30], [4141, 42], [4141, 60]]);
  });

  it('Saradomin godsword: seq 7640, spot 1209, sound 3869', () => {
    const l = look(specOnce(11806));
    expect(l.seq).toEqual([7640, 0]);
    expect(l.gfx).toContainEqual([1209, 0, 0]);
    expect(l.sounds).toEqual([[3869, 0]]);
  });

  it('dragon warhammer: seq 1378, spot 1292, sound 2520', () => {
    const l = look(specOnce(13576));
    expect(l.seq).toEqual([1378, 0]);
    expect(l.gfx).toContainEqual([1292, 0, 0]);
    expect(l.sounds).toEqual([[2520, 0]]);
  });

  it('abyssal whip: its own attack seq, spot 341 at height 96 on the target', () => {
    const l = look(specOnce(4151));
    expect(l.seq).toEqual([1658, 0]);
    expect(l.target).toContainEqual([341, 96]);
  });

  it('blowpipe: synths 2696 and 800; Zaryte crossbow: seq 9168 and synth 5306', () => {
    expect(look(specOnce(12926, 3)).sounds).toEqual([[2696, 0], [800, 0]]);
    const z = look(specOnce(26374, 3, 9243));
    expect(z.seq).toEqual([9168, 0]);
    expect(z.sounds).toEqual([[5306, 0]]);
  });

  it('a plain attack keeps the attack seq and sound', () => {
    const e = startEngine(scripted({ start: P, npc: spawnAt(T(3011, 3008), 5, SOFT) }), loadout({ equipment: { weapon: one(13652) } }));
    e.runTick([pk.attack(0)]);
    expect(look(e).seq).toEqual([393, 0]);
    expect(look(e).sounds).toEqual([[2566, 0]]);
  });

  it('lists the spec seqs, spotanims and sounds for the boot manifest', () => {
    const a = playerAssets();
    expect(a.seqs).toEqual(expect.arrayContaining([7514, 7640, 1378, 9168]));
    expect(a.spotAnims).toEqual(expect.arrayContaining([1171, 1209, 1292, 341]));
    expect(a.sounds).toEqual(expect.arrayContaining([4138, 4140, 4141, 3869, 2520, 800, 5306]));
  });
});

describe('expected damage of multi-hit attacks', () => {
  /** Monte Carlo mean of a roller. */
  const mean = (roll: (r: ReturnType<typeof createRng>) => number, n = 200_000): number => {
    const r = createRng(7);
    let t = 0;
    for (let i = 0; i < n; i++) t += roll(r);
    return t / n;
  };

  it('claws: matches the mean of clawHits', () => {
    for (const [att, def, max] of [[20_000, 20_000, 48], [30_000, 10_000, 60], [5_000, 40_000, 35]] as const) {
      const p = hitChance(att, def);
      const mc = mean((r) => clawHits(r, att, def, max).reduce((s, x) => s + x, 0));
      expect(Math.abs(clawExpected(p, max) - mc)).toBeLessThan(0.15);
    }
  });

  it('scythe: matches the mean of the first hit plus sweepHits', () => {
    const [att, def, max] = [25_000, 18_000, 50];
    const p = hitChance(att, def);
    const mc = mean((r) => {
      const first = r.int(att) > r.int(def) ? Math.max(1, r.int(max)) : 0;
      return first + sweepHits(r, att, def, max, 3).reduce((s, x) => s + x, 0);
    });
    expect(Math.abs(sweepExpected(p, max, 3) - mc)).toBeLessThan(0.15);
    expect(sweepExpected(p, max, 1)).toBeCloseTo(p * meanHit(max), 9);
  });

  it('the attack event counts every hit of a claw spec and a scythe swing', () => {
    const attackOf = (evs: readonly CombatEvent[]) => evs.find((ev) => ev.kind === 'attack' && ev.source.kind === 'player');
    const claws = startEngine(scripted({ start: P, npc: spawnAt(T(3011, 3008), 5, SOFT) }), loadout({ equipment: { weapon: one(13652) } }));
    const c = attackOf(claws.runTick([spec, pk.attack(0)]).events);
    const scythe = startEngine(scripted({ start: P, npc: spawnAt(T(3011, 3008), 5, SOFT) }), loadout({ equipment: { weapon: one(22325) } }));
    const s = attackOf(scythe.runTick([pk.attack(0)]).events);
    if (c?.kind !== 'attack' || s?.kind !== 'attack') throw new Error('no attack event');
    // SOFT: every roll hits (p ~ 1). Old code: one hit, about max / 2.
    expect(c.expected).toBeCloseTo(clawExpected(1, c.maxHit), 1);
    expect(c.expected).toBeGreaterThan(c.maxHit * 1.2);
    expect(s.expected).toBeCloseTo(sweepExpected(1, s.maxHit, 3), 1);
    expect(s.expected).toBeGreaterThan(s.maxHit * 0.8);
  });
});

describe('Toxic Siphon heals when the hit lands (wiki Toxic_blowpipe)', () => {
  it('heals half the damage, rounded down, on the hit tick, not the attack tick', () => {
    let e = startEngine(scripted({ start: P }));
    let dmg = 0;
    for (let seed = 1; seed < 20 && dmg < 2; seed++) {
      e = startEngine(scripted({ start: P, npc: spawnAt(T(3013, 3010), 5, SOFT) }), loadout({ equipment: { weapon: one(12926) } }), seed);
      (e.world.player.skills.hitpoints as { current: number }).current = 40;
      e.runTick([spec]);
      e.runTick([pk.attack(0)]);
      dmg = (e.snapshot().hud.predictedHit ?? 0);
    }
    expect(dmg).toBeGreaterThan(1);
    // Old code: healed on the attack tick.
    expect(e.world.player.skills.hitpoints.current).toBe(40);
    let landed = false;
    for (let i = 0; i < 6 && !landed; i++) {
      for (const ev of e.runTick([]).events) if (ev.kind === 'hit' && ev.source.kind === 'player') landed = true;
    }
    expect(landed).toBe(true);
    expect(e.world.player.skills.hitpoints.current).toBe(Math.min(99, 40 + Math.floor(dmg / 2)));
  });
});

describe('Healing Blade rounds up (wiki Saradomin_godsword "rounded up in even intervals")', () => {
  it('an odd hit heals ceil(d / 2) and restores ceil(d / 4) prayer', () => {
    let checked = 0;
    for (let seed = 1; seed < 80 && checked < 3; seed++) {
      const e = startEngine(
        scripted({
          start: P,
          npc: spawnAt(T(3011, 3008), 5, SOFT),
          onCreate: (c) => {
            c.queueHit({ source: { kind: 'player', pid: 0 }, target: { kind: 'player', pid: 0 }, style: 'typeless', maxHit: 70, minHit: 70, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
            c.drainPrayer(90);
          },
        }),
        loadout({ equipment: { weapon: one(11806) } }),
        seed,
      );
      e.runTick([]);
      const hp0 = e.world.player.skills.hitpoints.current;
      const pr0 = e.world.player.prayerPoints;
      e.runTick([spec, pk.attack(0)]);
      const d = (e.snapshot().hud.predictedHit ?? 0);
      if (d < 21 || d % 4 === 0) continue;
      // Old code floored: 21 healed 10, 23 restored 5.
      expect(e.world.player.skills.hitpoints.current - hp0).toBe(Math.ceil(d / 2));
      expect(e.world.player.prayerPoints - pr0).toBe(Math.ceil(d / 4));
      checked++;
    }
    expect(checked).toBe(3);
  });
});

describe('anglerfish (wiki Anglerfish "Healing")', () => {
  const consumer = (base: number, current: number): Consumer => {
    const lv = { base: 99, current: 99 };
    return {
      skills: { attack: { ...lv }, strength: { ...lv }, defence: { ...lv }, ranged: { ...lv }, magic: { ...lv }, prayer: { ...lv }, agility: { ...lv }, hitpoints: { base, current } },
      prayerPoints: 99, runEnergy: 0, specEnergy: 0, attackTimer: 0, foodTimer: 0, potionTimer: 0, comboTimer: 0, timed: [], selfDamage: 0,
    };
  };
  const angler = () => createItemTables().consumable(13441)!;

  it('heals by the wiki table', () => {
    const table: [number, number][] = [[10, 3], [24, 4], [25, 6], [30, 7], [40, 8], [50, 11], [60, 12], [70, 13], [75, 15], [80, 16], [92, 17], [93, 22], [99, 22]];
    for (const [x, h] of table) expect(anglerfishHeal(x)).toBe(h);
  });

  it('overheals to level + heal, by the live Hitpoints level', () => {
    expect(angler().overheal).toBe(true);
    const full = consumer(99, 99);
    consume(full, angler());
    // Old code: capped at 99.
    expect(full.skills.hitpoints.current).toBe(121);
    const again = consumer(99, 115);
    consume(again, angler());
    expect(again.skills.hitpoints.current).toBe(121);
    const low = consumer(70, 60);
    consume(low, angler());
    // 70 Hitpoints heals 13, not the 99-level 22.
    expect(low.skills.hitpoints.current).toBe(73);
  });

  it('search detail states what consume does', () => {
    expect(anglerfishDetail()).toBe('Heals 22 at 99 Hitpoints (by level), up to 121');
    // Old code: "Heals 22 (overheals)", capped at 99 by consume.
    expect(createItemTables().search('anglerfish', { group: 'food' })[0]?.detail).toBe(anglerfishDetail());
  });
});
