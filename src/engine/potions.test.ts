// Potions acting over time and the raid / forgotten brew / divine rules (docs/engine.md 9).
import { describe, expect, it } from 'vitest';
import type { ConsumableDef, Skill } from '../shared';
import { consume, enhanceRhythm, prepot, STAMINA_DURATION, staminaActive, SURGE_COOLDOWN, tickTimed, type Consumer } from './consumables';
import { staminaDrain } from './energy';
import { createItemCatalogue, type CatalogueItem } from './items/catalogue';

const item = (id: number, name: string): CatalogueItem => ({
  id, name, kind: 'potion', slot: -1, twoHanded: false, bonuses: [], speed: 0, range: 0, category: -1, specCost: 0, reqs: [], weight: 0,
  members: true, stackable: false, tradeable: true, ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [],
});
const doses = (name: string, ids: readonly number[]): CatalogueItem[] => ids.map((id, i) => item(id, `${name}(${ids.length - i})`));
const tables = createItemCatalogue({
  cacheId: 0,
  items: [
    ...doses('Overload (+)', [20996, 20995, 20994, 20993]),
    ...doses('Overload (-)', [20988, 20987, 20986, 20985]),
    ...doses('Overload', [20992, 20991, 20990, 20989]),
    ...doses("Xeric's aid (+)", [20984, 20983, 20982, 20981]),
    ...doses("Xeric's aid", [20980, 20979, 20978, 20977]),
    ...doses('Revitalisation (+)', [20960, 20959, 20958, 20957]),
    ...doses('Prayer enhance (+)', [20972, 20971, 20970, 20969]),
    ...doses('Forgotten brew', [27629, 27632, 27635, 27638]),
    ...doses('Divine super combat potion', [23685, 23688, 23691, 23694]),
    ...doses('Super restore', [3024, 3026, 3028, 3030]),
    ...doses('Stamina potion', [12625, 12627, 12629, 12631]),
    ...doses('Surge potion', [30875, 30878, 30881, 30884]),
    ...doses('Extended anti-venom+', [29824, 29827, 29830, 29833]),
    // The cache writes this one with a space before the dose.
    ...[23885, 23884, 23883, 23882].map((id, i) => item(id, `Egniol potion (${4 - i})`)),
  ],
});
const def = (id: number): ConsumableDef => tables.consumable(id)!;
const OVERLOAD_PLUS = 20996;
const COMBAT: Skill[] = ['attack', 'strength', 'defence', 'ranged', 'magic'];

const consumer = (): Consumer => ({
  skills: Object.fromEntries(['attack', 'strength', 'defence', 'ranged', 'magic', 'prayer', 'hitpoints', 'agility'].map((s) => [s, { base: 99, current: 99 }])) as Consumer['skills'],
  prayerPoints: 50,
  runEnergy: 0,
  specEnergy: 0,
  attackTimer: 0,
  foodTimer: 0,
  potionTimer: 0,
  comboTimer: 0,
  timed: [],
  selfDamage: 0,
});

/** Runs ticks `from`..`to` inclusive; returns the hitpoints lost per tick (selfDamage drained like the engine does). */
function run(c: Consumer, from: number, to: number, each?: (tick: number) => void): Map<number, number> {
  const lost = new Map<number, number>();
  for (let t = from; t <= to; t++) {
    tickTimed(c, t);
    if (c.selfDamage > 0) lost.set(t, c.selfDamage);
    c.selfDamage = 0;
    each?.(t);
  }
  return lost;
}

describe('overload (Chambers of Xeric)', () => {
  it('boosts every combat stat on the drink: 10+4, 13+5, 16+6 percent of 99', () => {
    for (const [id, boost] of [[20988, 13], [20992, 17], [OVERLOAD_PLUS, 21]] as const) {
      const c = consumer();
      expect(consume(c, def(id), 1)).toBeNull();
      for (const k of COMBAT) expect(c.skills[k].current).toBe(99 + boost);
    }
  });

  it('five hits of 10 on drink + 3, 5, 7, 9, 11, 50 hitpoints in all', () => {
    const c = consumer();
    consume(c, def(OVERLOAD_PLUS), 1);
    const lost = run(c, 2, 20);
    expect([...lost]).toEqual([[4, 10], [6, 10], [8, 10], [10, 10], [12, 10]]);
    expect(c.skills.hitpoints.current).toBe(49);
  });

  it('boosts again every 25 ticks from the level the stat is at, and at 500 puts the stats back and heals 50', () => {
    const c = consumer();
    consume(c, def(OVERLOAD_PLUS), 1);
    run(c, 2, 24, (t) => {
      if (t === 20) c.skills.attack.current = 78;
    });
    expect(c.skills.attack.current).toBe(78);
    run(c, 25, 26);
    expect(c.skills.attack.current).toBe(99); // 78 + 21
    run(c, 27, 51);
    expect(c.skills.attack.current).toBe(120);
    c.skills.attack.current = 110; // decayed below the boost
    run(c, 52, 500, (t) => {
      if (t === 300) c.skills.defence.current = 90; // drained before the end stays drained
    });
    expect(c.timed).toHaveLength(1);
    expect(c.skills.strength.current).toBeGreaterThan(99);
    run(c, 501, 501);
    expect(c.timed).toHaveLength(0);
    expect(c.skills.strength.current).toBe(99);
    expect(c.skills.attack.current).toBe(99);
    expect(c.skills.defence.current).toBeLessThanOrEqual(99);
    expect(c.skills.hitpoints.current).toBe(99); // 49 + 50
  });

  it('is refused at 50 hitpoints or fewer with the game line, accepted at 51', () => {
    const c = consumer();
    c.skills.hitpoints.current = 50;
    expect(consume(c, def(OVERLOAD_PLUS), 1)).toBe('You need more than 50 hitpoints to survive the power of overload.');
    expect(c.potionTimer).toBe(0);
    expect(c.skills.attack.current).toBe(99);
    c.skills.hitpoints.current = 51;
    expect(consume(c, def(OVERLOAD_PLUS), 1)).toBeNull();
  });

  it('is not drunk while an overload runs, of any strength; after its end it is', () => {
    const c = consumer();
    consume(c, def(OVERLOAD_PLUS), 1);
    c.potionTimer = 0;
    c.skills.hitpoints.current = 99;
    expect(consume(c, def(20992), 20)).toBe('overload running');
    run(c, 2, 501);
    c.potionTimer = 0;
    c.skills.hitpoints.current = 99;
    expect(consume(c, def(20992), 502)).toBeNull();
  });

  it('a second drink of the same potion starts it over; the last dose leaves nothing', () => {
    expect(def(20993).next).toBe(-1);
    expect(def(OVERLOAD_PLUS).next).toBe(20995);
  });

  it('pre-pot: the boost and the timer, none of the hits, one overload only', () => {
    const c = consumer();
    prepot(c, [{ id: OVERLOAD_PLUS }, { id: 20992 }], (id) => tables.consumable(id));
    for (const k of COMBAT) expect(c.skills[k].current).toBe(120);
    expect(c.timed).toHaveLength(1);
    expect(run(c, 1, 30).size).toBe(0);
    expect(c.skills.hitpoints.current).toBe(99);
  });
});

describe("Xeric's aid and the revitalisation potion", () => {
  it('aid: standard 12%+2 Hitpoints (above the level), 18%+2 Defence, -9%-2 of the others at 99', () => {
    const c = consumer();
    consume(c, def(20980), 1);
    expect(c.skills.hitpoints.current).toBe(99 + 13);
    expect(c.skills.defence.current).toBe(99 + 19);
    for (const k of ['attack', 'strength', 'ranged', 'magic'] as const) expect(c.skills[k].current).toBe(99 - 10);
  });

  it('aid (+) takes an overload-boosted 120 to 104, then 90 (OBS)', () => {
    const c = consumer();
    c.skills.attack.current = 120;
    consume(c, def(20984), 1);
    expect(c.skills.attack.current).toBe(104);
    c.potionTimer = 0;
    consume(c, def(20984), 4);
    expect(c.skills.attack.current).toBe(90);
  });

  it('revitalisation (+): drained stats and Prayer up by 11 + 30% of the level, not above it; Hitpoints untouched', () => {
    const c = consumer();
    c.skills.attack.current = 50;
    c.skills.strength.current = 90;
    c.skills.magic.current = 110;
    c.skills.hitpoints.current = 40;
    c.prayerPoints = 10;
    consume(c, def(20960), 1);
    expect([c.skills.attack.current, c.skills.strength.current, c.skills.magic.current]).toEqual([90, 99, 110]);
    expect(c.prayerPoints).toBe(10 + 40);
    expect(c.skills.hitpoints.current).toBe(40);
  });
});

describe('prayer enhance (+)', () => {
  it('floor(level / 2 + 31) points, a point every floor(500 / points) ticks (wiki: 6 ticks at level 82+)', () => {
    expect(enhanceRhythm(99)).toEqual({ points: 80, every: 6 });
    expect(enhanceRhythm(86)).toEqual({ points: 74, every: 6 });
    expect(enhanceRhythm(50)).toEqual({ points: 56, every: 8 });
  });

  it('restores one point at each interval from the drink, then ends', () => {
    const c = consumer();
    c.prayerPoints = 0;
    consume(c, def(20972), 1);
    const at: number[] = [];
    let last = 0;
    run(c, 2, 520, (t) => {
      if (c.prayerPoints > last) at.push(t);
      last = c.prayerPoints;
    });
    expect(at.slice(0, 3)).toEqual([7, 13, 19]);
    expect(c.prayerPoints).toBe(80);
    expect(at.at(-1)).toBe(1 + 80 * 6);
    expect(c.timed).toHaveLength(0);
  });

  it('never carries Prayer above its level', () => {
    const c = consumer();
    c.prayerPoints = 99;
    consume(c, def(20972), 1);
    run(c, 2, 60);
    expect(c.prayerPoints).toBe(99);
  });
});

describe('forgotten brew', () => {
  it('Magic +3+8%, Attack / Strength / Defence -2-10% of current at 99', () => {
    const c = consumer();
    consume(c, def(27629), 1);
    expect(c.skills.magic.current).toBe(99 + 10);
    for (const k of ['attack', 'strength', 'defence'] as const) expect(c.skills[k].current).toBe(99 - 11);
  });

  it('restores 2 + 10% Prayer, up to 5% over the base level (103 at 99)', () => {
    const at = (points: number): number => {
      const c = consumer();
      c.prayerPoints = points;
      consume(c, def(27629), 1);
      return c.prayerPoints;
    };
    expect(at(50)).toBe(61);
    expect(at(90)).toBe(101);
    expect(at(99)).toBe(103);
    expect(at(103)).toBe(103);
  });

  it('other restores still stop at the base level', () => {
    const c = consumer();
    c.prayerPoints = 90;
    consume(c, def(3024), 1);
    expect(c.prayerPoints).toBe(99);
  });
});

describe('divine potion', () => {
  it('costs 10 hitpoints (shown as damage) and keeps its boost', () => {
    const c = consumer();
    expect(consume(c, def(23685), 1)).toBeNull();
    expect(c.skills.hitpoints.current).toBe(89);
    expect(c.selfDamage).toBe(10);
    expect(c.skills.attack.current).toBe(118);
  });

  it('is refused at 10 hitpoints or fewer, saying why, without using a dose or the potion timer', () => {
    const c = consumer();
    c.skills.hitpoints.current = 10;
    expect(consume(c, def(23685), 1)).toBe('You need more than 10 hitpoints to survive the power of a divine potion.');
    expect(c.skills.hitpoints.current).toBe(10);
    expect(c.skills.attack.current).toBe(99);
    expect(c.potionTimer).toBe(0);
    c.skills.hitpoints.current = 11;
    expect(consume(c, def(23685), 1)).toBeNull();
    expect(c.skills.hitpoints.current).toBe(1);
  });
});

describe('stamina, Egniol, surge and anti-venom potions', () => {
  it('stamina: +20% run energy and a 200-tick stamina effect, started over by the next dose; drain 70% less', () => {
    const c = consumer();
    c.runEnergy = 1000;
    expect(consume(c, def(12625), 1)).toBeNull();
    expect(c.runEnergy).toBe(3000);
    expect(def(12625).next).toBe(12627);
    tickTimed(c, 1 + STAMINA_DURATION - 1);
    expect(staminaActive(c)).toBe(true);
    tickTimed(c, 1 + STAMINA_DURATION);
    expect(staminaActive(c)).toBe(false);
    expect(staminaDrain(67)).toBe(20);
  });

  it('Egniol: Prayer 7 + 25%, +40% run energy, a stamina effect; doses chain through the spaced names', () => {
    const c = consumer();
    c.runEnergy = 9000;
    consume(c, def(23884), 1);
    expect(c.prayerPoints).toBe(50 + 7 + 24);
    expect(c.runEnergy).toBe(10000);
    expect(staminaActive(c)).toBe(true);
    expect([def(23885).next, def(23884).next, def(23882).next]).toEqual([23884, 23883, -1]);
  });

  it('surge: +25% special attack energy, refused for 500 ticks, never pre-potted', () => {
    const c = consumer();
    c.specEnergy = 900;
    expect(consume(c, def(30875), 1)).toBeNull();
    expect(c.specEnergy).toBe(1000);
    c.potionTimer = 0;
    expect(consume(c, def(30878), 2)).not.toBeNull();
    tickTimed(c, 1 + SURGE_COOLDOWN);
    expect(consume(c, def(30878), 1 + SURGE_COOLDOWN)).toBeNull();
    const p = consumer();
    prepot(p, [{ id: 30875 }, { id: 12625 }], def);
    expect(p.timed).toEqual([]);
  });

  it('extended anti-venom+: cures venom and poison with 17.7 / 6.3 minutes of immunity (applied by the engine)', () => {
    const c = consumer();
    expect(consume(c, def(29824), 1)).toBeNull();
    expect(def(29824).next).toBe(29827);
    expect(def(29824).cure).toEqual({ venom: true, poisonImmunity: 1770, venomImmunity: 630 });
  });
});
