// The Barrows brothers on the real engine over each crypt's floor (docs/bosses/barrows.md): each number of data.ts
// pinned against the recorded counts, the set effects, the crypt drain, a kill per preset and a death.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  BROTHER, BROTHERS, DEATH_SEQ, DESPAWN_AFTER_DEATH, FIRST_ATTACK, NPC, PLANE, PRAYER_DRAIN, REGION, SOUND, SPOT, STAT_SPELL, TORAG_HITS,
  VERAC_PRAYED_MAX, allSeqs, boltDelay, dharokMax, karilAgilityDrain, spellDelay, statSpellDrain, type BrotherId,
} from './data';
import { createFight, type BarrowsInstance } from './fight';
import { barrowsEncounter } from '.';

/** One crypt's floor box with its sarcophagus blocked; everything else on the plane blocked. */
function crypt(id: BrotherId) {
  const b = BROTHER[id];
  const m = createCollisionMap(3520, 9664, 64, 64);
  for (let y = 9664; y < 9728; y++) {
    for (let x = 3520; x < 3584; x++) {
      const inFloor = x >= b.floor.x0 && x <= b.floor.x1 && y >= b.floor.y0 && y <= b.floor.y1;
      const inSarc = x >= b.sarcophagus.x0 && x <= b.sarcophagus.x1 && y >= b.sarcophagus.y0 && y <= b.sarcophagus.y1;
      if (!inFloor || inSarc) m.add(x, y, PLANE, Collision.Object | Collision.LosFull);
    }
  }
  return m;
}

const NO_PRAYER: Partial<Loadout> = { quickPrayers: [] };

function start(brother: BrotherId, options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout(NO_PRAYER)) {
  let inst!: BarrowsInstance;
  let ctx!: EncounterContext;
  const emitted = { spots: new Set<number>(), sounds: new Set<number>(), seqs: new Set<number>(), projs: new Set<number>(), areaSounds: [] as { id: number; range: number; delay?: number; tick: number }[] };
  const wrap = (c: EncounterContext): EncounterContext => new Proxy(c, {
    get(target, key) {
      const v = Reflect.get(target, key);
      if (typeof v !== 'function') return v;
      return (...a: unknown[]) => {
        if (key === 'spotAnim') emitted.spots.add(a[1] as number);
        if (key === 'sound') emitted.sounds.add(a[0] as number);
        if (key === 'soundAt') {
          emitted.sounds.add(a[1] as number);
          emitted.areaSounds.push({ id: a[1] as number, range: a[2] as number, delay: a[3] as number | undefined, tick: target.now });
        }
        if (key === 'playSeq') emitted.seqs.add(a[1] as number);
        if (key === 'projectile') emitted.projs.add((a[0] as { spotAnimId: number }).spotAnimId);
        return (v as (...x: unknown[]) => unknown).apply(target, a);
      };
    },
  });
  const enc: Encounter = {
    ...barrowsEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(wrap(c));
      const ctl = inst.controller.bind(inst);
      const tickStart = inst.onTickStart?.bind(inst);
      return {
        ...inst,
        onTickStart: tickStart && ((cc: EncounterContext) => tickStart(wrap(cc))),
        controller: (n) => {
          const k = ctl(n);
          return k && {
            tick: (nn, cc) => k.tick(nn, wrap(cc)),
            onHit: k.onHit && ((nn, d, h, cc, src) => k.onHit!(nn, d, h, wrap(cc), src)),
            onDeath: k.onDeath && ((nn, cc) => k.onDeath!(nn, wrap(cc))),
          };
        },
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { brother, invincible: true, ...options }, loadout: lo, collision: crypt(brother), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  const fillPrayer = () => ((engine.world.player as { prayerPoints: number }).prayerPoints = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal, fillPrayer, emitted };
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
const hitsOn = (rs: readonly TickReport[]) => rs.flatMap((x) => x.events).filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player');

describe('Barrows: data (wiki + recordings)', () => {
  it('six brothers with their recorded ids, wiki speeds and max hits, 100 hp each', () => {
    expect(BROTHERS.map((b) => BROTHER[b].npcId)).toEqual([1672, 1673, 1674, 1675, 1676, 1677]);
    expect(BROTHERS.map((b) => BROTHER[b].combat.attackSpeed)).toEqual([6, 7, 5, 4, 5, 5]);
    expect(BROTHERS.map((b) => BROTHER[b].maxHit)).toEqual([20, 29, 24, 20, 23, 23]);
    expect(BROTHERS.every((b) => BROTHER[b].combat.hitpoints === 100)).toBe(true);
    expect(REGION).toBe(14231);
  });

  it('flight delays: Karil 1 + floor((3 + d) / 6), Ahrim 1 + floor((1 + d) / 3)', () => {
    expect([1, 2, 3, 8, 9].map(boltDelay)).toEqual([1, 1, 2, 2, 3]);
    expect([1, 2, 3, 4, 5].map(spellDelay)).toEqual([1, 2, 2, 2, 3]);
  });

  it('drain formulas match the recorded level changes', () => {
    expect([[99, 94], [80, 75], [66, 62], [75, 71], [84, 79], [70, 66]].every(([a, b]) => a! - statSpellDrain(a!) === b)).toBe(true);
    expect([[68, 55], [99, 80], [55, 44], [52, 42], [32, 26]].every(([a, b]) => a! - karilAgilityDrain(a!) === b)).toBe(true);
    expect([dharokMax(29, 100, 100), dharokMax(29, 50, 100), dharokMax(29, 1, 100)]).toEqual([29, 43, 57]);
  });
});

describe('Barrows: spawn', () => {
  for (const b of BROTHERS) {
    it(`${b}: the player on the search tile, the brother risen beside the sarcophagus, saying his line`, () => {
      const r = start(b);
      expect(r.engine.world.player.tile).toEqual(BROTHER[b].player);
      const n = r.s().npc!;
      expect([n.spawn.npcId, n.tile, n.maxHp]).toEqual([NPC[b], BROTHER[b].spawn, 100]);
    });
  }
});

describe('Barrows: attack cadence', () => {
  for (const b of BROTHERS) {
    it(`${b}: first attack ${FIRST_ATTACK} ticks after he rises, then every ${BROTHER[b].combat.attackSpeed}`, () => {
      const r = start(b, { setEffects: false, cryptDrain: false });
      runN(r, 80);
      const ticks = r.s().attacks.map((a) => a.tick);
      expect(ticks[0]).toBe(FIRST_ATTACK);
      expect(ticks.length).toBeGreaterThan(8);
      for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(BROTHER[b].combat.attackSpeed);
    });
  }

  it('melee lands on the attack tick; the bolt boltDelay(d) and the wave spellDelay(d) later', () => {
    for (const [b, delay] of [['Dharok', 0], ['Karil', boltDelay(1)], ['Ahrim', spellDelay(1)]] as const) {
      const r = start(b, { setEffects: false, cryptDrain: false });
      const rs = runN(r, 40);
      const first = r.s().attacks.find((a) => a.kind === 'melee' || a.kind === 'ranged' || a.kind === 'magic')!;
      expect(hitsOn([rs[first.tick - 1 + delay]!]).length, b).toBeGreaterThan(0);
    }
  });

  it('max hits hold: Guthan 24, Karil 20, Ahrim 20, Verac 23, Torag two hits of 11 + 12', () => {
    for (const [b, max] of [['Guthan', 24], ['Karil', 20], ['Ahrim', 20], ['Verac', 23]] as const) {
      const rs = runN(start(b, { setEffects: false, cryptDrain: false }, 3), 400);
      const d = hitsOn(rs).map((h) => h.damage);
      expect(Math.max(...d), b).toBeLessThanOrEqual(max);
      expect(Math.max(...d), b).toBeGreaterThan(max / 2);
    }
    const r = start('Torag', { setEffects: false, cryptDrain: false });
    const rs = runN(r, 60);
    for (const a of r.s().attacks) expect(hitsOn([rs[a.tick - 1]!]).length).toBe(TORAG_HITS.length);
  });
});

describe('Barrows: set effects', () => {
  it('Dharok hits harder the lower his hitpoints, never above 57', () => {
    const r = start('Dharok', { cryptDrain: false }, 2);
    r.ctx().setNpcHp(r.s().npc!, 1);
    const rs = runN(r, 700);
    const d = hitsOn(rs).map((h) => h.damage);
    expect(Math.max(...d)).toBeGreaterThan(29);
    expect(Math.max(...d)).toBeLessThanOrEqual(57);
  });

  it('Protect from Melee blocks Dharok, Guthan and Torag fully; Verac still hits through it up to 15', () => {
    for (const b of ['Dharok', 'Guthan', 'Torag'] as const) {
      const r = start(b, { cryptDrain: false, quickPrayersOn: true }, 4, loadout({ quickPrayers: ['protect_from_melee'] }));
      const rs: TickReport[] = [];
      for (let i = 0; i < 300; i++) { r.fillPrayer(); rs.push(...runN(r, 1)); }
      expect(hitsOn(rs).every((h) => h.damage === 0), b).toBe(true);
    }
    const r = start('Verac', { cryptDrain: false, quickPrayersOn: true }, 4, loadout({ quickPrayers: ['protect_from_melee'] }));
    const rs: TickReport[] = [];
    for (let i = 0; i < 600; i++) { r.fillPrayer(); rs.push(...runN(r, 1)); }
    const through = hitsOn(rs).filter((h) => h.damage > 0);
    expect(through.length).toBeGreaterThan(5);
    expect(Math.max(...through.map((h) => h.damage))).toBeLessThanOrEqual(VERAC_PRAYED_MAX);
    expect(through.every((h) => h.label === 'Verac (Defiler)')).toBe(true);
    const specials = r.s().attacks.filter((a) => a.special).length / r.s().attacks.length;
    expect(specials).toBeGreaterThan(0.15);
    expect(specials).toBeLessThan(0.35);
  });

  it('Guthan heals by the damage of some of his hits and shows 398', () => {
    const r = start('Guthan', { cryptDrain: false }, 5);
    r.ctx().setNpcHp(r.s().npc!, 50);
    runN(r, 400);
    const heals = r.s().effects.filter((e) => e.kind === 'guthan');
    expect(heals.length).toBeGreaterThan(0);
    expect(r.emitted.spots.has(SPOT.guthanEffect)).toBe(true);
  });

  it('Karil, Ahrim and Torag roll their effect through protection prayer, with their gfx on the attack tick', () => {
    for (const [b, kind, spot, pray] of [
      ['Karil', 'karil', SPOT.karilEffect, 'protect_from_missiles'], ['Ahrim', 'ahrim', SPOT.ahrimEffect, 'protect_from_magic'], ['Torag', 'torag', SPOT.toragEffect, 'protect_from_melee'],
    ] as const) {
      const r = start(b, { cryptDrain: false, quickPrayersOn: true }, 6, loadout({ quickPrayers: [pray] }));
      const rs: TickReport[] = [];
      for (let i = 0; i < 800; i++) { r.fillPrayer(); rs.push(...runN(r, 1)); }
      const fx = r.s().effects.filter((e) => e.kind === kind);
      expect(fx.length, b).toBeGreaterThan(3);
      expect(fx.every((e) => r.s().attacks.some((a) => a.tick === e.tick)), b).toBe(true);
      expect(r.emitted.spots.has(spot), b).toBe(true);
      expect(hitsOn(rs).every((h) => h.damage === 0), b).toBe(true);
    }
  });

  it('Ahrim casts Confuse, Weaken and Curse about one cast in four, lowering by 5% + 1', () => {
    const r = start('Ahrim', { cryptDrain: false }, 7);
    runN(r, 1200);
    const a = r.s().attacks;
    const stat = a.filter((x) => x.kind in STAT_SPELL).length / a.length;
    expect(stat).toBeGreaterThan(0.15);
    expect(stat).toBeLessThan(0.35);
    const drains = r.s().effects.filter((e) => e.kind in STAT_SPELL);
    expect(drains.length).toBeGreaterThan(0);
    expect(drains.every((e) => e.amount === statSpellDrain(99))).toBe(true);
  });

  it('the effects lower the player: Karil Agility by a fifth, Ahrim Strength by 5, Torag run energy by 500', () => {
    for (const [b, kind, seed] of [['Karil', 'karil', 13], ['Ahrim', 'ahrim', 14], ['Torag', 'torag', 15]] as const) {
      const r = start(b, { cryptDrain: false }, seed);
      const p = r.engine.world.player;
      let seen = 0;
      for (let i = 0; i < 800 && seen < 3; i++) {
        const before = { agility: p.skills.agility.current, strength: p.skills.strength.current, energy: p.runEnergy };
        runN(r, 1);
        const fx = r.s().effects.filter((e) => e.kind === kind && e.tick === r.engine.world.tick);
        if (!fx.length) continue;
        seen++;
        if (b === 'Karil') expect(p.skills.agility.current).toBe(before.agility - karilAgilityDrain(before.agility));
        if (b === 'Ahrim') expect(p.skills.strength.current).toBe(Math.max(0, before.strength - 5));
        if (b === 'Torag') {
          expect(fx[0]!.amount).toBe(500);
          expect(before.energy - p.runEnergy).toBeGreaterThanOrEqual(Math.min(before.energy, 500) - 100);
        }
      }
      expect(seen, b).toBe(3);
    }
  });

  it('a stat spell lowers only a stat at or above its base level, else it splashes', () => {
    const r = start('Ahrim', { setEffects: false, cryptDrain: false }, 16);
    const p = r.engine.world.player;
    for (const s of ['attack', 'strength', 'defence'] as const) r.ctx().setPlayerSkill(s, p.skills[s].base - 1);
    for (let i = 0; i < 1200; i++) {
      for (const s of ['attack', 'strength', 'defence'] as const) if (p.skills[s].current >= p.skills[s].base) r.ctx().setPlayerSkill(s, p.skills[s].base - 1);
      runN(r, 1);
    }
    expect(r.s().attacks.filter((a) => a.kind in STAT_SPELL).length).toBeGreaterThan(20);
    expect(r.s().effects.filter((e) => e.kind in STAT_SPELL)).toEqual([]);
    expect(r.emitted.spots.has(SPOT.splash)).toBe(true);
    // At base the spell lands about 4 casts in 7 and the level drops by 5% + 1.
    const q = start('Ahrim', { setEffects: false, cryptDrain: false }, 17);
    const qp = q.engine.world.player;
    let cast = 0;
    let landed = 0;
    for (let i = 0; i < 3000; i++) {
      for (const s of ['attack', 'strength', 'defence'] as const) q.ctx().setPlayerSkill(s, qp.skills[s].base);
      runN(q, 1);
      const t = q.engine.world.tick;
      if (q.s().attacks.some((a) => a.tick === t && a.kind in STAT_SPELL)) cast++;
      const fx = q.s().effects.find((e) => e.tick === t && e.kind in STAT_SPELL);
      if (fx) {
        landed++;
        expect(qp.skills[fx.stat as 'attack'].current).toBe(qp.skills[fx.stat as 'attack'].base - statSpellDrain(qp.skills[fx.stat as 'attack'].base));
      }
    }
    expect(cast).toBeGreaterThan(40);
    expect(landed / cast).toBeGreaterThan(0.4);
    expect(landed / cast).toBeLessThan(0.75);
  });

  it('sounds: Karil 2695 range 5 on every shot; Weaken impact 3010 at once, Confuse / Curse impacts at the flight end', () => {
    const k = start('Karil', { setEffects: false, cryptDrain: false });
    runN(k, 40);
    const shots = k.emitted.areaSounds.filter((x) => x.id === SOUND.karilShot);
    expect(shots.map((x) => x.tick)).toEqual(k.s().attacks.map((a) => a.tick));
    expect(shots.every((x) => x.range === 5 && x.delay === undefined)).toBe(true);
    const r = start('Ahrim', { cryptDrain: false }, 7);
    const p = r.engine.world.player;
    for (let i = 0; i < 1200; i++) {
      // Back to base each tick, or the lowered stats make every later stat spell splash.
      for (const s of ['attack', 'strength', 'defence'] as const) r.ctx().setPlayerSkill(s, p.skills[s].base);
      runN(r, 1);
    }
    const at =(id: number) => r.emitted.areaSounds.filter((x) => x.id === id);
    expect(at(SOUND.weakenImpact).length).toBeGreaterThan(0);
    expect(at(SOUND.weakenImpact).every((x) => x.delay === undefined)).toBe(true);
    for (const id of [SOUND.confuseImpact, SOUND.curseImpact]) expect(at(id).every((x) => (x.delay ?? 0) > 0), `${id}`).toBe(true);
  });

  it('Set effects off: no effect rolls', () => {
    for (const b of ['Guthan', 'Karil', 'Verac'] as const) {
      const r = start(b, { setEffects: false, cryptDrain: false }, 8);
      runN(r, 400);
      expect(r.s().effects, b).toEqual([]);
    }
  });
});

describe('Barrows: crypt prayer drain', () => {
  it(`drains ${PRAYER_DRAIN.base} + brothers killed every ${PRAYER_DRAIN.every} ticks`, () => {
    const r = start('Dharok', { killedBefore: '3' });
    runN(r, 95);
    expect(r.s().drains).toEqual([30, 60, 90]);
    expect(r.engine.world.player.prayerPoints).toBe(99 - 3 * (PRAYER_DRAIN.base + 3));
    expect(start('Dharok', { cryptDrain: false }).engine.world.player.prayerPoints).toBe(99);
  });
});

describe('Barrows: death and the manifest', () => {
  it('plays 836 and is gone 2 ticks later: the run is won', () => {
    const r = start('Verac', { cryptDrain: false });
    runN(r, 4);
    r.ctx().damageNpc(r.s().npc!, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, DESPAWN_AFTER_DEATH + 1);
    expect(r.emitted.seqs.has(DEATH_SEQ)).toBe(true);
    const died = r.s().deathTick;
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH)!.status).toBe('won');
  });

  it('the manifest holds every id the fight emits', () => {
    const m = barrowsEncounter.assets({});
    for (const b of BROTHERS) {
      const r = start(b, {}, 9);
      runN(r, 600);
      r.ctx().damageNpc(r.s().npc!, 999, { kind: 'player', pid: 0 });
      runN(r, 3);
      for (const id of r.emitted.seqs) expect(m.seqs, `${b} seq ${id}`).toContain(id);
      for (const id of [...r.emitted.spots, ...r.emitted.projs]) expect(m.spotAnims, `${b} spot ${id}`).toContain(id);
      for (const id of r.emitted.sounds) expect(m.sounds, `${b} sound ${id}`).toContain(id);
    }
    expect(m.npcs).toContain(barrowsEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual([REGION]);
    expect(allSeqs()).toContain(BROTHER.Dharok.seq.attack);
    expect(Object.values(SOUND).length).toBeGreaterThan(5);
  });

  it('a variant per brother, each with its own presets listed in info.presets', () => {
    const v = barrowsEncounter.info.variants!;
    expect(v.list.map((x) => x.value)).toEqual([...BROTHERS]);
    for (const x of v.list) for (const p of x.presets) expect(barrowsEncounter.info.presets).toContain(p);
    expect(barrowsEncounter.info.presets.every((p) => p.inventory.length === 28)).toBe(true);
  });
});

describe('Barrows: full fights', () => {
  for (const b of BROTHERS) {
    for (const preset of barrowsEncounter.info.variants!.list.find((x) => x.value === b)!.presets) {
      it(`${b}, ${preset.name}: attacks until he dies and the run is won`, () => {
        const w = preset.equipment.weapon!.id;
        const lo = createItemTables().combat(w) ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 4151, qty: 1 } } };
        const r = start(b, { cryptDrain: false }, 11, lo);
        const n = r.s().npc!;
        let pt = 0;
        const rs = runN(r, 900, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: n.index, op: 2 }]);
        expect(r.s().deathTick).toBeGreaterThan(0);
        expect(rs.at(-1)!.status).toBe('won');
      });
    }
  }

  it('with Invincible off and no prayer, Dharok at low hitpoints kills the player: the run is lost', () => {
    const r = start('Dharok', { invincible: false, cryptDrain: false }, 12);
    r.ctx().setNpcHp(r.s().npc!, 5);
    const rs = runN(r, 400, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});
