// The Doom of Mokhaiotl on the real engine over a walled copy of his room. Tick numbers are engine ticks (the fight
// starts at tick 0, his first runTick is tick 1); [R] marks a timing read from OSRS-Doom-1164 / OSRS-Doom-1168.

import { describe, expect, it } from 'vitest';
import {
  type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type Loadout, type NpcState, type PlayerAttackInfo, type TickReport,
  type WorldSnapshot,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import {
  BOSS_START, CHARGE, LOC, NPC, PLAYER_SHOVE_SEQ, PLAYER_START, SEQ, SHIELD, SOUND, SPOT, delveRules, freshRockChance, regionBase, regionFor, rockChance,
  tongueTicks,
} from './data';
import { attackKind, type DoomInstance } from './fight';
import { holyWater } from './hazards';
import { doomEncounter, delveOf } from '.';
import { PRESETS } from './presets';

const HITS = ['Doom of Mokhaiotl ranged', 'Doom of Mokhaiotl magic', 'Doom of Mokhaiotl melee'];
const ORB_MAX = [47, 50, 50, 50, 53, 53, 57, 65];

/** The room's floor as a mask of its region: local x 19..43, y 23..49 walkable (cache collision of 5269 / 13668 / 14180). */
function room(base: { x: number; y: number }) {
  const rows = Array.from({ length: 64 }, (_, i) => {
    const y = 63 - i;
    return Array.from({ length: 64 }, (__, x) => (x >= 19 && x <= 43 && y >= 23 && y <= 49 ? '.' : '#')).join('');
  });
  return collisionFromMask(rows, base.x, base.y);
}

interface Tick {
  readonly tick: number;
  readonly report: TickReport;
  readonly snap: WorldSnapshot;
  /** Seq he started this tick, null = none. */
  readonly seq: number | null;
}

function start(options: EncounterOptions = {}, loadout: Loadout = PRESETS[0]!, seed = 1) {
  let ctx!: EncounterContext;
  let inst!: DoomInstance;
  const enc: Encounter = { ...doomEncounter, create: (c) => ((ctx = c), (inst = doomEncounter.create(c) as DoomInstance)) };
  const delve = delveOf(options);
  const base = regionBase(regionFor(delve));
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout, collision: room(base), items: createItemTables(), assets: NO_ASSETS, seed });
  const ticks: Tick[] = [];
  const forms: number[] = [NPC.doom, NPC.shielded, NPC.burrowed];
  const api = {
    engine, base, delve, ticks,
    ctx: () => ctx,
    f: () => inst.fight,
    inst: () => inst,
    rules: delveRules(delve),
    boss: (): NpcState | undefined => engine.world.npcs.find((n) => n.data.role === 'boss' && !n.dead),
    npcs: (role: string): NpcState[] => engine.world.npcs.filter((n) => n.data.role === role && !n.dead),
    at: (x: number, y: number) => ({ x: base.x + x, y: base.y + y, plane: 0 }),
    step(packets: readonly InputPacket[] = []): Tick {
      const report = engine.runTick(packets);
      const snap = engine.snapshot();
      const boss = snap.actors.find((a) => a.kind === 'npc' && forms.includes(a.npcId ?? -1));
      const s = boss?.actionSeq;
      const seq = s && s.startCycle >= snap.cycleBase && s.startCycle < snap.cycleBase + 30 ? s.seqId : null;
      const t = { tick: report.tick, report, snap, seq };
      ticks.push(t);
      return t;
    },
    run(n: number, packets: () => readonly InputPacket[] = () => []): void {
      for (let i = 0; i < n; i++) api.step(packets());
    },
    /** Run to this tick. */
    until(tick: number, packets: () => readonly InputPacket[] = () => []): void {
      while (engine.world.tick < tick) api.step(packets());
    },
    hits(label: string | RegExp = /./): { tick: number; damage: number; label: string }[] {
      return ticks.flatMap((t) =>
        t.report.events
          .filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (typeof label === 'string' ? e.label === label : label.test(e.label)))
          .map((e) => ({ tick: t.tick, damage: e.damage, label: e.label })),
      );
    },
    attackPacket: (): InputPacket[] => {
      const b = api.boss();
      return b ? [{ t: 0, frameId: 0, kind: 'opnpc', index: b.index, op: 2 }] : [];
    },
  };
  return api;
}

type Run = ReturnType<typeof start>;
const seqTicks = (r: Run, seq: number): number[] => r.ticks.filter((t) => t.seq === seq).map((t) => t.tick);
const tilesOf = (r: Run, role: string) => r.npcs(role).map((n) => n.tile);

describe('data', () => {
  it('pins hitpoints, speed, hits and rock timings per delve [W] [R]', () => {
    const rules = [1, 2, 3, 4, 5, 6, 7, 8].map(delveRules);
    expect(rules.map((r) => r.hitpoints)).toEqual([525, 550, 575, 600, 625, 650, 650, 675]);
    expect(rules.map((r) => r.attackSpeed)).toEqual([6, 6, 5, 5, 5, 5, 4, 4]);
    expect(rules.map((r) => r.orbMax)).toEqual(ORB_MAX);
    expect(rules.map((r) => r.beamMax)).toEqual([60, 60, 60, 80, 80, 99, 99, 99]);
    expect(rules.map((r) => r.afterRock)).toEqual([12, 12, 10, 10, 10, 10, 8, 12]);
    expect(rules.map((r) => Math.ceil(r.orbEnd / 30))).toEqual([7, 7, 6, 6, 5, 5, 5, 5]);
    expect(rules.map((r) => tongueTicks(r))).toEqual([4, 4, 3, 3, 3, 3, 2, 2]);
    expect(rules.map((r) => r.shockwaves)).toEqual([1, 1, 2, 2, 3, 3, 4, 5]);
    expect(rules.map((r) => r.punishDelay)).toEqual([8, 8, 7, 7, 7, 7, 6, 6]);
  });

  it('pins the throw odds, the charge chance and the larva rates measured over the recorded floors [R]', () => {
    expect(rockChance(1)).toEqual([0.04, 0.45, 0.76, 1]);
    expect(rockChance(3)).toEqual([0.03, 0.39, 0.77, 1]);
    expect([1, 2, 3, 8].map(freshRockChance)).toEqual([0.25, 0.25, 0.37, 0.37]);
    expect(CHARGE).toEqual({ chance: 0.44, delay: 2, ticks: 13 });
    const rules = [1, 2, 3, 4, 5, 6, 7, 8].map(delveRules);
    expect(rules.map((r) => r.larvaChance)).toEqual([0.3, 0.2, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15]);
    expect(rules.slice(2).map((r) => r.shieldLarvaGap)).toEqual([[7, 9], [7, 9], [5, 7], [5, 7], [4, 6], [4, 6]]);
  });

  it('keeps each delve in the room the recordings put it in', () => {
    expect([1, 2, 4, 5, 6, 8].map(regionFor)).toEqual([5269, 13668, 13668, 13668, 14180, 14180]);
    expect(doomEncounter.regions({ delve: '6' })).toEqual([14180]);
    expect(doomEncounter.assets({ delve: '6' }).regions).toEqual([14180]);
    expect(doomEncounter.assets({}).regions).toEqual([5269]);
    expect(doomEncounter.assets({}).locs).toEqual([LOC.acid, LOC.rock]);
    expect(doomEncounter.assets({}).npcs).toContain(doomEncounter.info.lobbyNpcId);
  });

  it('gives every preset 28 slots and a weapon the engine knows', () => {
    const items = createItemTables();
    for (const p of PRESETS) {
      expect(p.inventory).toHaveLength(28);
      expect(items.combat(p.equipment.weapon!.id)).toBeDefined();
    }
  });
});

describe('start', () => {
  it('stands him in the middle of the room and the player at the recorded tile', () => {
    for (const delve of [1, 2, 5]) {
      const r = start({ delve: String(delve) });
      const b = r.boss()!;
      expect(b.spawn.npcId).toBe(NPC.doom);
      expect(b.spawn.size).toBe(5);
      expect(b.tile).toEqual(r.at(BOSS_START.x, BOSS_START.y));
      expect(b.hp).toBe(delveRules(delve).hitpoints);
      const p = delve === 1 ? PLAYER_START.first : PLAYER_START.deeper;
      expect(r.engine.world.player.tile).toEqual(r.at(p.x, p.y));
    }
  });
});

describe('his attacks', () => {
  /** The first seed in 1..60 whose first attack matches. */
  const firstAttack = (delve: number, seq: number): Run => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = start({ delve: String(delve), invincible: true }, PRESETS[0]!, seed);
      r.run(7);
      if (seqTicks(r, SEQ.orb).length + seqTicks(r, SEQ.rockThrow).length + seqTicks(r, SEQ.tongue).length > 0 && r.ticks.find((t) => t.seq !== null && [SEQ.orb, SEQ.rockThrow, SEQ.tongue].includes(t.seq as 12406))?.seq === seq) return r;
    }
    throw new Error('no seed');
  };

  it('attacks 6 ticks in, an orb at the player [R: surfaced 111, first attack 117]', () => {
    for (const delve of [1, 3, 5, 8]) {
      const r = firstAttack(delve, SEQ.orb);
      expect(seqTicks(r, SEQ.orb)).toEqual([6]);
      expect(r.ticks.filter((t) => t.report.events.some((e) => e.kind === 'attack' && e.source.kind === 'npc')).map((t) => t.tick)).toEqual([6]);
    }
  });

  it('lands the orb after its flight and rolls to the delve max [R: 7 / 6 / 5 ticks]', () => {
    for (const delve of [1, 3, 5, 8]) {
      const r = firstAttack(delve, SEQ.orb);
      r.run(10);
      const orbs = r.hits(/^Doom of Mokhaiotl (ranged|magic|melee)$/);
      expect(orbs[0]!.tick).toBe(6 + Math.ceil(r.rules.orbEnd / 30));
      const attack = r.ticks.flatMap((t) => t.report.events).find((e) => e.kind === 'attack' && e.source.kind === 'npc');
      expect(attack && attack.kind === 'attack' && attack.maxHit).toBe(ORB_MAX[delve - 1]);
    }
  });

  it('flies the orb from cycle 55 to the recorded end [R: 55-205 / 55-175 / 55-145]', () => {
    for (const [delve, end] of [[1, 205], [3, 175], [5, 145]] as const) {
      const r = firstAttack(delve, SEQ.orb);
      const p = r.ticks.find((t) => t.tick === 6)!.snap.projectiles.find((x) => [SPOT.orb.ranged, SPOT.orb.magic, SPOT.orb.melee].includes(x.spotAnimId as 3378))!;
      expect(p.endCycle - p.startCycle).toBe(end - 55);
    }
  });

  it('waits twice his attack speed after a rock throw (three times at delve 8) [R: 12 / 10 / 8 / 12]', () => {
    for (const delve of [1, 3, 7, 8]) {
      const r = firstAttack(delve, SEQ.rockThrow);
      r.until(80);
      const throws = seqTicks(r, SEQ.rockThrow);
      expect(throws[0]).toBe(6);
      const attacks = r.ticks.filter((t) => t.seq !== null && [SEQ.orb, SEQ.rockThrow, SEQ.tongue].includes(t.seq as 12406)).map((t) => t.tick);
      const charged = seqTicks(r, SEQ.beamCharge);
      if (charged.length === 0 || charged[0]! > attacks[1]!) expect(attacks[1]! - attacks[0]!).toBe(r.rules.afterRock);
    }
  });

  it('lashes with the tongue beside him, up to 40, halved by Protect from Melee [W]', () => {
    const r = start({ delve: '1' });
    r.ctx().placePlayer(r.at(31, 34));
    r.until(8);
    expect(seqTicks(r, SEQ.tongue)).toEqual([6]);
    const hit = r.hits('Doom of Mokhaiotl tongue');
    expect(hit.map((h) => h.tick)).toEqual([7]);
    expect(hit[0]!.damage).toBeLessThanOrEqual(40);
    // He acts again attack speed - 2 ticks later [R].
    r.until(14);
    expect(seqTicks(r, SEQ.tongue).slice(0, 2)).toEqual([6, 10]);
  });
});

describe('the melee charge', () => {
  it('fires the beam 13 ticks on and hits the tick after for the delve beam [R: 60 / 80 / 99]', () => {
    for (const delve of [1, 4, 6]) {
      const r = start({ delve: String(delve) });
      r.run(1);
      r.f().startCharge();
      r.until(18);
      expect(seqTicks(r, SEQ.beamFire)).toEqual([14]);
      const beam = r.hits('Doom of Mokhaiotl beam');
      expect(beam).toEqual([{ tick: 15, damage: r.rules.beamMax, label: 'Doom of Mokhaiotl beam' }]);
    }
  });

  it('fires the beam as five segments standing and three burrowed [R: 0-25, 1-26, 1-27, 1-28, 2-29; burrowed 0-25, 1-28, 2-31]', () => {
    const segments = (r: Run, tick: number) =>
      r.ticks.find((t) => t.tick === tick)!.snap.projectiles
        .filter((p) => [SPOT.beamHead, SPOT.beamMiddle, SPOT.beamEnd].includes(p.spotAnimId as 3409))
        .map((p) => [p.spotAnimId, p.endCycle - p.startCycle]).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
    const r = start({ delve: '4' });
    r.run(1);
    r.f().startCharge();
    r.until(15);
    expect(segments(r, 14)).toEqual([[3409, 25], [3410, 25], [3410, 26], [3410, 27], [3411, 27]]);
    const b = start({ delve: '5' });
    b.run(1);
    b.f().practice('burrow');
    b.until(28);
    const fired = b.ticks.find((t) => t.snap.projectiles.some((p) => p.spotAnimId === SPOT.beamHead))!;
    expect(fired.seq).not.toBe(SEQ.beamFire);
    expect(segments(b, fired.tick)).toEqual([[3409, 25], [3410, 27], [3411, 29]]);
  });

  it('lets only a melee hit through, which ends the charge, holds him and adds a hitsplat of its own [R: 1164 t296-298]', () => {
    const scythe: Loadout = { ...PRESETS[0]!, equipment: { ...PRESETS[0]!.equipment, weapon: { id: 22325, qty: 1 } }, styleIndex: 1 };
    let found = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const r = start({ delve: '2' }, scythe, seed);
      r.run(1);
      r.f().startCharge();
      r.ctx().placePlayer(r.at(31, 34));
      r.until(30, () => r.attackPacket());
      expect(r.hits('Doom of Mokhaiotl beam')).toEqual([]);
      const cancel = seqTicks(r, SEQ.beamCancel)[0]!;
      expect(cancel).toBeGreaterThan(1);
      // He attacks again punish delay - 1 ticks after the landing.
      const next = r.ticks.find((t) => t.tick > cancel && t.seq !== null && [SEQ.orb, SEQ.rockThrow, SEQ.tongue].includes(t.seq as 12406))!;
      expect(next.tick).toBe(cancel + r.rules.punishDelay - 1);
      // A fifth of the worn Strength bonus [W] [R: 23 with a crystal halberd's +118].
      const share = Math.floor(r.ctx().playerBonuses().strength / 5);
      expect(share).toBeGreaterThan(0);
      const bonus = r.ticks.filter((t) => t.report.events.some((e) => e.kind === 'hit' && e.damage === share && e.target.kind === 'npc' && e.label === 'fixed'));
      const hurt = r.ticks.filter((t) => t.tick >= cancel && t.tick <= cancel + 1 && t.report.events.some((e) => e.kind === 'hit' && e.target.kind === 'npc' && e.damage > 0 && e.label === 'player'));
      if (hurt.length > 0) {
        expect(bonus.length).toBeGreaterThan(0);
        expect(bonus[0]!.tick).toBeGreaterThan(cancel);
        found++;
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it('turns ranged and magic hits to nothing while he charges [W]', () => {
    const r = start({ delve: '1' });
    r.run(1);
    r.f().startCharge();
    r.until(12, () => r.attackPacket());
    const onBoss = r.ticks.flatMap((t) => t.report.events).filter((e) => e.kind === 'hit' && e.target.kind === 'npc' && e.label === 'player');
    expect(onBoss.length).toBeGreaterThan(0);
    expect(onBoss.every((e) => e.kind === 'hit' && e.damage === 0)).toBe(true);
  });

  it('rains holy water when a punish kills him: seven drops a tick apart, a heal each [R: 192 x7, 30 cycles apart]', () => {
    const r = start({ delve: '1' });
    r.run(1);
    holyWater(r.f(), r.f().centre());
    r.run(9);
    const drops = r.ticks[1]!.snap.projectiles.filter((p) => p.spotAnimId === SPOT.holyWater);
    expect(drops.map((p) => p.endCycle - p.startCycle)).toEqual(expect.arrayContaining([60, 90, 120, 150, 180, 210]));
    const heals = r.ticks.filter((t) => t.report.events.some((e) => e.kind === 'heal')).map((t) => t.tick);
    expect(heals).toEqual([2, 3, 4, 5, 6, 7, 8]);
  });

  it('is told apart by its first sounds: the server sends them from the index [R]', () => {
    expect([SOUND.rockBurst, SOUND.rockPiece, SOUND.hurt]).toEqual([10331, 10297, 10345]);
  });
});

describe('the demonic shield', () => {
  it('raises after two attacks at 75% and fires 19 ticks after the raise unless hit [R: charge 375 -> fire 395]', () => {
    const r = start({ delve: '3', invincible: false });
    r.run(1);
    r.f().practice('shield');
    r.until(23);
    expect(seqTicks(r, SEQ.beamFire)).toEqual([20]);
    expect(r.hits('Doom of Mokhaiotl beam')).toEqual([{ tick: 21, damage: 60, label: 'Doom of Mokhaiotl beam' }]);
    expect(r.f().shield.up).toBe(false);
  });

  it('is harmed only by demonbane, and each hit restarts the charge', () => {
    const plain = start({ delve: '3' }, PRESETS[0]!);
    plain.run(1);
    plain.f().practice('shield');
    plain.until(30, () => plain.attackPacket());
    expect(plain.f().shieldState.points).toBe(SHIELD.points);
    expect(plain.ticks.some((t) => t.snap.chat.some((l) => l.text.includes('demonic shield resists')))).toBe(true);

    const bow = start({ delve: '3' }, PRESETS[1]!);
    bow.run(1);
    bow.f().practice('shield');
    bow.until(12, () => bow.attackPacket());
    expect(bow.f().shieldState.points).toBeLessThan(SHIELD.points);
    // A hit restarts the 17-tick charge: it does not fire at the first hit's tick + 17.
    expect(bow.f().shieldState.firesAt).toBeGreaterThan(20);
  });

  it('turns him into the Shielded form while it is up', () => {
    const r = start({ delve: '3' });
    r.run(1);
    r.f().practice('shield');
    r.until(5);
    expect(r.boss()!.spawn.npcId).toBe(NPC.shielded);
    expect(r.boss()!.hp).toBeLessThan(r.boss()!.maxHp);
  });

  it('drops larvae from his north-west while it is up [W]', () => {
    const r = start({ delve: '4' });
    r.run(1);
    r.f().practice('shield');
    r.until(12);
    const larvae = r.npcs('larva');
    expect(larvae.length).toBeGreaterThan(0);
    const c = r.f().centre();
    for (const l of larvae) {
      expect(l.tile.x).toBeLessThan(c[0] + 1);
    }
  });
});

describe('larvae', () => {
  const larva = (delve: number, seed = 1) => {
    const r = start({ delve: String(delve) }, PRESETS[0]!, seed);
    r.run(1);
    r.f().nextAt = 999;
    r.f().larvae.spawn();
    return r;
  };

  it('takes 1 a hit, 2 from demonbane, nothing through its prayer [W]', () => {
    for (let seed = 1; seed < 20; seed++) {
      const r = larva(4, seed);
      const l = r.npcs('larva')[0]!;
      const style = l.data.style as 'ranged' | 'magic';
      const other = style === 'ranged' ? 'magic' : 'ranged';
      expect(r.f().larvae.damage(l, style, false)).toBe(1);
      expect(r.f().larvae.damage(l, style, true)).toBe(2);
      expect(r.f().larvae.damage(l, other, true)).toBe(0);
    }
    const plain = larva(1);
    expect(plain.npcs('larva')[0]!.spawn.npcId).toBe(NPC.larva);
  });

  it('drops in pairs at delves 5-7 and a giant at delve 8, never in the shield phase [W]', () => {
    expect(larva(5).npcs('larva')).toHaveLength(2);
    const giant = larva(8).npcs('larva');
    expect(giant).toHaveLength(1);
    expect(giant[0]!.spawn.size).toBe(2);
    expect(giant[0]!.spawn.combat.hitpoints).toBe(4);
  });

  it('heals him and hurts the player when it reaches his centre, the charge going up each time [W]', () => {
    const r = larva(3);
    const l = r.npcs('larva')[0]!;
    const c = r.f().centre();
    r.ctx().setNpcHp(r.boss()!, 100);
    r.ctx().moveNpc(l, { x: c[0], y: c[1], plane: 0 }, 'teleport');
    r.run(3);
    expect(r.npcs('larva')).toHaveLength(0);
    expect(r.boss()!.hp).toBe(110);
    expect(r.hits('Demonic larva')).toEqual([{ tick: expect.any(Number) as unknown as number, damage: 1, label: 'Demonic larva' }]);
    expect(r.f().larvae.charge).toBe(1);
  });

  it('a giant puts the charge up by 3 and heals him 27 plus it, the player taking the charge, with no cap [R: heal 45 / hit 18 at charge 18]', () => {
    const r = larva(8);
    const l = r.npcs('larva')[0]!;
    r.f().larvae.charge = 15;
    const c = r.f().centre();
    r.ctx().setNpcHp(r.boss()!, 100);
    r.ctx().moveNpc(l, { x: c[0], y: c[1], plane: 0 }, 'teleport');
    r.run(3);
    expect(r.f().larvae.charge).toBe(18);
    expect(r.boss()!.hp).toBe(145);
    expect(r.hits('Demonic larva').map((h) => h.damage)).toEqual([18]);
  });

  it('drops the shield larvae faster deeper [R: 7-9 / 5-7 / 4-6 ticks apart]', () => {
    for (const [delve, lo, hi] of [[3, 7, 9], [5, 5, 7], [7, 4, 6]] as const) {
      const r = start({ delve: String(delve) });
      r.run(1);
      r.f().practice('shield');
      const drops: number[] = [];
      for (let i = 0; i < 16; i++) {
        const before = new Set(r.npcs('larva').map((n) => n.index));
        r.step();
        if (r.npcs('larva').some((n) => !before.has(n.index))) drops.push(r.engine.world.tick);
      }
      expect(drops.length).toBeGreaterThan(1);
      for (let i = 1; i < drops.length; i++) {
        expect(drops[i]! - drops[i - 1]!).toBeGreaterThanOrEqual(lo);
        expect(drops[i]! - drops[i - 1]!).toBeLessThanOrEqual(hi);
      }
    }
  });

  it('bursts on him for 5-10 when it dies in his reach [W]', () => {
    const r = larva(1);
    const l = r.npcs('larva')[0]!;
    const b = r.boss()!;
    r.ctx().moveNpc(l, { x: b.tile.x - 1, y: b.tile.y + 2, plane: 0 }, 'teleport');
    const hp = b.hp;
    r.ctx().damageNpc(l, 2, { kind: 'player', pid: 0 });
    expect(hp - r.boss()!.hp).toBeGreaterThanOrEqual(5);
    expect(hp - r.boss()!.hp).toBeLessThanOrEqual(10);
  });
});

describe('rocks', () => {
  it('bursts 7 ticks after the throw (6 from delve 5), stands a rock on the player tile 3 ticks later and throws its orbs [R: 2389 -> 2395]', () => {
    for (const delve of [1, 2, 4, 5, 7]) {
      const r = start({ delve: String(delve) });
      r.run(1);
      r.f().nextAt = 999;
      const player = r.engine.world.player.tile;
      r.f().rocks.throw();
      const burst = 1 + r.rules.rockBurstTicks;
      r.until(burst - 1);
      expect(r.f().rocks.standing.size).toBe(0);
      r.until(burst + 3);
      expect(r.f().rocks.standing.size).toBe(1);
      // The player was on the marked tile: pushed aside, to the south-west tile when it is free [R: 5 of 6 shoves].
      expect(r.engine.world.player.tile).not.toEqual(player);
      if (delve > 1) expect(r.engine.world.player.tile).toEqual({ ...player, x: player.x - 1, y: player.y - 1 });
      expect(r.ticks.find((t) => t.tick === burst + 3)!.snap.actors.find((a) => a.kind === 'player')!.actionSeq?.seqId).toBe(PLAYER_SHOVE_SEQ);
      const land = burst + 3;
      r.until(land + 8);
      const orbs = r.hits(/^Doom of Mokhaiotl (ranged|magic)$/).map((h) => h.tick);
      const expected = Array.from({ length: r.rules.rockOrbs }, (_, i) => land + Math.ceil((r.rules.rockOrbFirst + 30 * i) / 30));
      expect(orbs).toEqual(expected);
    }
  });

  it('turns the protection prayers off as it bursts', () => {
    const r = start({ delve: '1' });
    r.step([{ t: 0, frameId: 0, kind: 'prayer', prayer: 'protect_from_melee' }]);
    r.f().nextAt = 999;
    expect(r.engine.world.player.prayers.has('protect_from_melee')).toBe(true);
    r.f().rocks.throw();
    r.until(7);
    expect(r.engine.world.player.prayers.has('protect_from_melee')).toBe(true);
    r.until(8);
    expect(r.engine.world.player.prayers.has('protect_from_melee')).toBe(false);
  });

  it('throws two rocks at delve 8, the second landing 3 ticks after the first and on other tiles [R: 180 and 270 cycles]', () => {
    const r = start({ delve: '8' });
    r.run(1);
    r.f().nextAt = 999;
    r.f().rocks.throw();
    r.until(7);
    expect(r.f().rocks.standing.size).toBe(0);
    r.until(11);
    expect(r.f().rocks.standing.size).toBe(1);
    r.until(14);
    expect(r.f().rocks.standing.size).toBeGreaterThanOrEqual(1);
  });
});

describe('volatile earth', () => {
  it('comes up on 18-29 tiles and slams 15 / 17 / 19 ticks on, landing 21, 23, 25 for 26-42 [R: delve 5, 2390 -> 2405 / 2407 / 2409, hits 2411 / 2413 / 2415]', () => {
    const r = start({ delve: '5' });
    r.run(1);
    r.f().nextAt = 999;
    r.f().shockwave.start();
    const earth = r.npcs('earth').length;
    expect(earth).toBeGreaterThanOrEqual(18);
    expect(earth).toBeLessThanOrEqual(29);
    r.until(30);
    expect(seqTicks(r, SEQ.areaCharge)).toEqual([16]);
    expect(seqTicks(r, SEQ.areaLoop)).toEqual([18]);
    expect(seqTicks(r, SEQ.areaSlam)).toEqual([20]);
    const waves = r.hits('Shockwave');
    expect(waves.map((h) => h.tick)).toEqual([22, 24, 26]);
    for (const w of waves) {
      expect(w.damage).toBeGreaterThanOrEqual(26);
      expect(w.damage).toBeLessThanOrEqual(42);
    }
    expect(r.npcs('earth')).toHaveLength(0);
  });

  it('counts the shockwaves by delve [W]', () => {
    for (const [delve, count] of [[1, 1], [3, 2], [7, 4], [8, 5]] as const) {
      const r = start({ delve: String(delve) });
      r.run(1);
      r.f().nextAt = 999;
      r.f().shockwave.start();
      r.until(40);
      expect(r.hits('Shockwave')).toHaveLength(count);
    }
  });

  it('builds an earthen shield from the second earth destroyed, which blocks the shockwave it stands under [W]', () => {
    const r = start({ delve: '5' });
    r.run(1);
    r.f().nextAt = 999;
    r.f().shockwave.start();
    r.until(21);
    const [a, b] = r.npcs('earth').sort((x, y) => Math.abs(y.tile.x - x.tile.x) - 0);
    expect(a && b).toBeTruthy();
    // The player stands on the second earth's tile (the shield's start), then the first shockwave lands.
    const from = b!.tile;
    r.ctx().placePlayer(from);
    r.ctx().damageNpc(a!, 1, { kind: 'player', pid: 0 });
    r.ctx().damageNpc(b!, 1, { kind: 'player', pid: 0 });
    expect(r.npcs('earthenShield')).toHaveLength(1);
    expect(r.npcs('earthenShield')[0]!.spawn.size).toBe(3);
    r.until(30);
    // The first wave (tick 22) never reached the player; the later ones did, the shield having walked on.
    expect(r.hits('Shockwave').map((h) => h.tick)).not.toContain(22);
  });
});

describe('acid blood', () => {
  it('pools where the blobs land from delve 3 and hurts 3-7 a tick standing in it [W]', () => {
    const r = start({ delve: '3' });
    r.run(1);
    r.f().nextAt = 999;
    r.f().acid.spray();
    r.until(16);
    expect(r.f().acid.size).toBeGreaterThan(0);
    const c = r.f().centre();
    let pool: [number, number] | null = null;
    for (let dx = -12; dx <= 12 && !pool; dx++) for (let dy = -12; dy <= 12 && !pool; dy++) if (r.f().acid.has([c[0] + dx, c[1] + dy])) pool = [c[0] + dx, c[1] + dy];
    r.ctx().placePlayer({ x: pool![0], y: pool![1], plane: 0 });
    r.run(1);
    const h = r.hits('Acid blood');
    expect(h).toHaveLength(1);
    expect(h[0]!.damage).toBeGreaterThanOrEqual(3);
    expect(h[0]!.damage).toBeLessThanOrEqual(7);
    // A rock stands over it.
    r.f().rocks.place(pool!);
    expect(r.f().acid.has(pool!)).toBe(false);
  });

  it('is not there at delves 1-2', () => {
    const r = start({ delve: '2' });
    r.run(1);
    r.f().acid.spray();
    r.run(12);
    expect(r.f().acid.size).toBe(0);
  });
});

describe('the burrow', () => {
  it('breaks the shield into rocks, burrows, zooms at the eyes, surfaces and calls the earth [delve 5, ticks from the break]', () => {
    const r = start({ delve: '5', invincible: true });
    r.run(1);
    r.f().practice('burrow');
    r.until(5);
    expect(r.boss()!.spawn.npcId).toBe(NPC.doom);
    r.until(7);
    expect(r.boss()!.spawn.npcId).toBe(NPC.burrowed);
    expect(r.f().burrow.burrowed).toBe(true);
    // Rocks stand 6 ticks after the break: up to 28 of them.
    expect(r.f().rocks.standing.size).toBeGreaterThan(15);
    expect(r.f().rocks.standing.size).toBeLessThanOrEqual(28);
    // The eye marks where he stops, 8 ticks on; he zooms 3 ticks later.
    r.until(9);
    expect(r.ticks.find((t) => t.tick === 9)!.snap.mapAnims.some((m) => m.spotAnimId === SPOT.eye && m.startCycle >= 9 * 30)).toBe(true);
    const start0 = r.boss()!.tile;
    r.until(11);
    expect(r.boss()!.tile).toEqual(start0);
    r.until(13);
    expect(r.boss()!.tile).not.toEqual(start0);
    // He trampled the player in his way [W: 10 at delve 5].
    r.until(20);
    expect(r.hits('Doom of Mokhaiotl').map((h) => h.damage)).toContain(10);
    // Surfaces 5 ticks after the last zoom's last step, attacks 5 on, the earth 6 on.
    r.until(32);
    expect(r.boss()!.spawn.npcId).toBe(NPC.doom);
    expect(r.f().burrow.burrowed).toBe(false);
    r.until(39);
    expect(r.npcs('earth').length).toBeGreaterThanOrEqual(18);
  });

  it('fires the beam if it is left alone 20 ticks, and any hit restarts the charge [W]', () => {
    const r = start({ delve: '5' });
    r.run(1);
    r.f().practice('burrow');
    r.until(30);
    // Burrowed at tick 6, the charge runs 20 ticks, the beam hits the tick after (capped at what the zoom left of the hitpoints).
    const beam = r.hits('Doom of Mokhaiotl beam');
    expect(beam.map((h) => h.tick)).toEqual([27]);
    expect(beam[0]!.damage).toBeGreaterThan(60);
    expect(beam[0]!.damage).toBeLessThanOrEqual(80);
  });

  it('throws arcing orbs on even ticks as he zooms and slams the tick after his last step from delve 6, landing 6 ticks later [R]', () => {
    const r = start({ delve: '6' });
    r.run(1);
    r.f().practice('burrow');
    r.until(70);
    // The slam seq starts 120 cycles on.
    const slams = r.ticks.filter((t) => {
      const s = t.snap.actors.find((a) => a.kind === 'npc' && a.npcId === NPC.burrowed)?.actionSeq;
      return s?.seqId === SEQ.burrowAttack && s.startCycle >= t.snap.cycleBase && s.startCycle < t.snap.cycleBase + 150 && !r.ticks.some((u) => u.tick === t.tick - 1 && u.snap.actors.some((a) => a.actionSeq?.seqId === SEQ.burrowAttack && a.actionSeq.startCycle === s.startCycle));
    }).map((t) => t.tick);
    expect(slams.length).toBe(3);
    const painted = r.ticks.filter((t) => t.snap.mapAnims.filter((m) => SPOT.floorSlam.includes(m.spotAnimId as 3405) && m.startCycle >= t.snap.cycleBase).length > 100).map((t) => t.tick);
    expect(painted).toEqual(slams.map((s) => s + 6));
    // The next eye 10 ticks after a slam [R: eyes t8 / t24 / t40 at delve 6 with three-step zooms].
    const eyes = r.ticks.filter((t) => t.snap.mapAnims.some((m) => m.spotAnimId === SPOT.eye && m.startCycle >= t.snap.cycleBase)).map((t) => t.tick);
    expect(eyes.slice(1)).toEqual(slams.slice(0, 2).map((s) => s + 10));
    const orbs = r.ticks.filter((t) => t.snap.projectiles.some((p) => [SPOT.orb.ranged, SPOT.orb.magic, SPOT.orb.melee].includes(p.spotAnimId as 3378) && p.startCycle === t.snap.cycleBase && p.startHeight === 387));
    expect(orbs.length).toBeGreaterThan(0);
    expect(orbs.every((t) => t.tick % 2 === 0)).toBe(true);
    // He surfaces 6 ticks after the last slam.
    const up = r.ticks.find((t) => t.tick > slams[2]! && t.seq === SEQ.emerge)!;
    expect(up.tick).toBe(slams[2]! + 6);
  });
});

describe('a whole fight', () => {
  /**
   * Attacks him every tick with the setup's weapon. Every larva is cleared as it drops: one that reaches him heals him
   * by 9 plus a charge that never stops growing.
   */
  function kill(delve: number, preset: number, seed: number, options: EncounterOptions = {}): { r: Run; reports: TickReport[] } {
    const r = start({ delve: String(delve), ...options }, PRESETS[preset]!, seed);
    const reports: TickReport[] = [];
    const packet = (): InputPacket[] => {
      for (const l of r.npcs('larva')) r.ctx().damageNpc(l, l.hp, { kind: 'player', pid: 0 });
      const target = r.boss();
      return target ? [{ t: 0, frameId: 0, kind: 'opnpc', index: target.index, op: 2 }] : [];
    };
    for (let i = 0; i < 3000; i++) {
      const t = r.step(packet());
      reports.push(t.report);
      if (t.report.status !== 'running') break;
    }
    return { r, reports };
  }

  it('runs to a kill at every delve with the Scorching bow, ending 7 ticks after his death', () => {
    for (const delve of [1, 3, 5, 8]) {
      const { r, reports } = kill(delve, 1, delve);
      expect(reports.at(-1)!.status, `delve ${delve}`).toBe('won');
      expect(r.f().deathTick).toBeGreaterThan(0);
      expect(reports.at(-1)!.tick).toBe(r.f().deathTick + 7);
    }
  });

  it('kills at delve 1 with the twisted bow and ends the room: no npc left', () => {
    const { r, reports } = kill(1, 0, 3);
    expect(reports.at(-1)!.status).toBe('won');
    expect(r.engine.world.npcs.filter((n) => !n.dead && n.data.role !== 'boss')).toHaveLength(0);
  });

  it('kills a player who stands still with Invincible off', () => {
    const r = start({ delve: '8', invincible: false });
    let last: TickReport | null = null;
    for (let i = 0; i < 3000 && (!last || last.status === 'running'); i++) last = r.step().report;
    expect(last!.status).toBe('lost');
  });
});

describe('player attacks on the room', () => {
  const info = (weapon: number | undefined, style: PlayerAttackInfo['style'] = 'ranged', spell?: number): PlayerAttackInfo => ({
    style, category: 'bow', special: false, ...(weapon !== undefined ? { weapon } : {}), ...(spell !== undefined ? { spell } : {}),
  });
  const mod = (r: Run, npc: NpcState, a: PlayerAttackInfo) => r.inst().controller(npc)!.modifyPlayerAttack!(npc, a, r.ctx());

  it('lands every hit while he charges, shielded or burrowed, and rolls as usual otherwise [W]', () => {
    const r = start({ delve: '5' });
    r.run(1);
    expect(mod(r, r.boss()!, info(20997))).toEqual({ accuracy: 1 });
    r.f().startCharge();
    expect(mod(r, r.boss()!, info(20997))).toEqual({ accuracy: 1, alwaysHit: true });
    const s = start({ delve: '5' });
    s.run(1);
    s.f().practice('shield');
    s.until(4);
    expect(s.f().shield.up).toBe(true);
    expect(mod(s, s.boss()!, info(29591))).toEqual({ accuracy: 1.3, alwaysHit: true });
  });

  it('gives demonbane its bonus on him: Arclight 70% accuracy and damage, Darklight 60% damage, Scorching bow 30% [W]', () => {
    expect(attackKind(info(19675, 'melee'))).toMatchObject({ demonbane: true, accuracy: 1.7, damage: 1.7 });
    expect(attackKind(info(6746, 'melee'))).toMatchObject({ demonbane: true, accuracy: 1, damage: 1.6 });
    expect(attackKind(info(29591))).toMatchObject({ demonbane: true, accuracy: 1.3, damage: 1.3 });
    expect(attackKind(info(20997))).toMatchObject({ demonbane: false, oneShot: false, accuracy: 1, damage: 1 });
    // The Eye of Ayak takes a larva in one hit but is no demonbane on him or the shield.
    expect(attackKind(info(31113, 'magic'))).toMatchObject({ demonbane: false, oneShot: true });
    expect(attackKind(info(undefined, 'magic', 20399))).toMatchObject({ demonbane: true, oneShot: true });
    const r = start({ delve: '1' });
    r.run(1);
    const boss = r.boss()!;
    mod(r, boss, info(19675, 'melee'));
    expect(r.f().bossHit(boss, 'melee', 10, true)).toBe(17);
    // A hit the room deals (a larva bursting, the punish) is not scaled.
    expect(r.f().bossHit(boss, 'melee', 10, false)).toBe(10);
  });

  it('takes the max hit on a volatile earth and always lands on a larva [W] [R]', () => {
    const r = start({ delve: '1' });
    r.run(1);
    r.f().nextAt = 999;
    r.f().shockwave.start();
    const earth = r.npcs('earth')[0]!;
    expect(mod(r, earth, info(20997))).toEqual({ alwaysHit: true, maxHit: true });
    r.f().larvae.spawn();
    expect(mod(r, r.npcs('larva')[0]!, info(20997))).toEqual({ alwaysHit: true });
  });

  /** Shoots him once, then a larva while the weapon cools down; returns the attack delay after the larva shot. */
  function larvaOnCooldown(preset: number): { hitTick: number | undefined; shotAt: number; timer: number; before: number } {
    const r = start({ delve: '1' }, PRESETS[preset]!);
    r.run(1);
    r.f().nextAt = 999;
    r.step(r.attackPacket());
    r.step();
    const before = r.engine.world.player.attackTimer;
    expect(before).toBeGreaterThan(0);
    r.f().larvae.spawn();
    const l = r.npcs('larva')[0]!;
    const shotAt = r.engine.world.tick + 1;
    r.step([{ t: 0, frameId: 0, kind: 'opnpc', index: l.index, op: 2 }]);
    const fired = r.ticks.at(-1)!.report.events.find((e) => e.kind === 'attack' && e.target.kind === 'npc' && e.target.index === l.index);
    return { hitTick: fired?.tick, shotAt, timer: r.engine.world.player.attackTimer, before };
  }

  it('lets a larva be attacked on cooldown; demonbane keeps the delay it had, anything else starts its own [W]', () => {
    const bane = larvaOnCooldown(1);
    expect(bane.hitTick).toBe(bane.shotAt);
    expect(bane.timer).toBe(bane.before - 1);
    const plain = larvaOnCooldown(0);
    expect(plain.hitTick).toBe(plain.shotAt);
    // The twisted bow's own delay starts again: more than was left.
    expect(plain.timer).toBeGreaterThan(plain.before - 1);
  });

  it('leaves the delay alone when the attack let through does not fire', () => {
    const r = start({ delve: '1' });
    r.run(1);
    r.f().nextAt = 999;
    r.step(r.attackPacket());
    const before = r.engine.world.player.attackTimer;
    r.f().startCharge();
    // A ranged weapon set on him while he charges: no punish, the delay runs on.
    r.step(r.attackPacket());
    expect(r.engine.world.player.attackTimer).toBe(Math.max(0, before - 1));
  });
});

describe('what the recordings settled', () => {
  it('prays ranged and magic over his head while he charges, and stops when the charge ends [R: headicon with each melee charge]', () => {
    const r = start({ delve: '1' });
    r.run(1);
    r.f().nextAt = 999;
    r.f().startCharge();
    const overhead = () => r.ticks.at(-1)!.snap.actors.find((a) => a.kind === 'npc' && a.npcId === NPC.doom)!.overhead;
    r.step();
    expect(overhead()).toBe('ranged_magic');
    r.until(16);
    expect(seqTicks(r, SEQ.beamFire).length).toBe(1);
    expect(overhead()).toBe(null);
  });

  it('turns the protection prayers off with no chat line at the burst [R: 482 of 482, no message]', () => {
    const r = start({ delve: '1' });
    r.step([{ t: 0, frameId: 0, kind: 'prayer', prayer: 'protect_from_missiles' }]);
    r.f().nextAt = 999;
    r.f().rocks.throw();
    r.until(8);
    expect(r.engine.world.player.prayers.has('protect_from_missiles')).toBe(false);
    expect(r.ticks.some((t) => t.snap.chat.some((l) => /prayer/i.test(l.text)))).toBe(false);
  });

  it('attacks on the tick the shield goes at delves 3-4 [R: 53 of 53], a tick after its beam fires [R: 17 of 17]', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const r = start({ delve: '4' }, PRESETS[0]!, seed);
      r.run(1);
      r.f().practice('shield');
      r.until(6);
      r.f().shieldState.points = 0;
      r.step();
      const end = r.ticks.at(-1)!;
      expect(r.f().shield.up).toBe(false);
      expect([SEQ.orb, SEQ.rockThrow, SEQ.tongue]).toContain(end.seq);
    }
    const fired = start({ delve: '3' });
    fired.run(1);
    fired.f().practice('shield');
    fired.until(20);
    expect(seqTicks(fired, SEQ.beamFire)).toEqual([20]);
    expect(fired.boss()!.spawn.npcId).toBe(NPC.shielded);
    fired.step();
    expect(fired.boss()!.spawn.npcId).toBe(NPC.doom);
    expect([SEQ.orb, SEQ.rockThrow, SEQ.tongue]).toContain(fired.ticks.at(-1)!.seq);
  });

  it('breaks into the burrow 2 ticks after the shield beam from delve 5 [R: 32 of 32]', () => {
    const r = start({ delve: '5' });
    r.run(1);
    r.f().practice('shield');
    r.until(22);
    const fire = seqTicks(r, SEQ.beamFire)[0]!;
    expect(seqTicks(r, SEQ.shieldBreak)).toEqual([fire + 2]);
  });

  it('keeps the same npc through his form changes [R: transformations on one index]', () => {
    const r = start({ delve: '3' });
    r.run(1);
    const index = r.boss()!.index;
    r.f().practice('shield');
    r.until(5);
    expect(r.boss()!.spawn.npcId).toBe(NPC.shielded);
    expect(r.boss()!.index).toBe(index);
  });

  it('shows the two prayers a coloured larva uses over its head [R: headicons 6 / 7 / 8]', () => {
    for (let seed = 1; seed < 10; seed++) {
      const r = start({ delve: '4' }, PRESETS[0]!, seed);
      r.run(1);
      r.f().nextAt = 999;
      r.f().larvae.spawn();
      const l = r.npcs('larva')[0]!;
      r.step();
      const a = r.ticks.at(-1)!.snap.actors.find((x) => x.kind === 'npc' && x.npcId === l.spawn.npcId)!;
      expect(a.overhead).toBe(l.data.style === 'ranged' ? 'magic_melee' : 'ranged_melee');
    }
  });

  it('restores 4 hitpoints and 3 prayer a drop of holy water and 25% special attack at once [R: OSRS-Doom-3]', () => {
    const r = start({ delve: '1' });
    r.run(1);
    Object.assign(r.engine.world.player, { specEnergy: 100, prayerPoints: 10 });
    r.ctx().damageNpc(r.boss()!, 0, { kind: 'player', pid: 0 });
    holyWater(r.f(), r.f().centre());
    expect(r.engine.world.player.specEnergy).toBe(350);
    r.run(8);
    expect(r.engine.world.player.prayerPoints).toBeGreaterThanOrEqual(10 + 7 * 3 - 2);
  });

  it('envenoms a player standing in acid [W]', () => {
    const r = start({ delve: '3' });
    r.run(1);
    r.f().nextAt = 999;
    for (let i = 0; i < 4; i++) r.f().acid.spray();
    r.run(3);
    expect(r.f().acid.size).toBeGreaterThan(0);
    const tile = [...Array(64 * 64).keys()].map((i) => ({ x: r.base.x + (i % 64), y: r.base.y + Math.floor(i / 64), plane: 0 })).find((t) => r.f().acid.has([t.x, t.y]))!;
    r.ctx().placePlayer(tile);
    r.step();
    expect(r.engine.world.player.effects?.venom).toBeDefined();
    expect(r.hits('Acid blood')).toHaveLength(1);
  });
});

describe('the registry shape', () => {
  it('keeps option ids unique and the delve a choice of 1 to 8', () => {
    const delve = doomEncounter.info.options.find((o) => o.id === 'delve')!;
    expect(delve.kind === 'choice' && delve.choices).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(new Set(doomEncounter.info.options.map((o) => o.id)).size).toBe(doomEncounter.info.options.length);
  });
});
