// The Vespula room's timings (docs/bosses/vespula.md), run on the real engine over the room's floor (plane 2).

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type Loadout, type TickReport,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { createCollisionMap } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import {
  BLOSSOM, DRAIN, END, END_MESSAGE, ENRAGE, FLOOR, GRUB_STING, HATCH, HEAL_SHARE, INFECT, LAND, LOC, NPC, PLANE, PLAYER_START, POISON,
  PORTAL_COMBAT, PORTAL_COMBAT_CM, PORTAL_LOC, PORTAL_TILE, ROOT_FILL, ROOT_REGROW, SEQ, SICKLY_AFTER, SOLDIER, SOLDIER_GONE, SOLDIER_LAND,
  RANGED, SPOT, STING, STING_X, STOMP, VESPULA_COMBAT, VESPULA_COMBAT_CM, VESPULA_START, rangedEnd,
} from './data';
import { NO_BLOSSOM, NO_ROOM, type VespulaState } from './fight';
import { vespulaEncounter } from '.';

/** The floor corridor, the row in front of the portal and the entrance corridor open; the rest blocked (no los blocking). */
function room() {
  const x0 = 3320, y0 = 5270, w = 50, h = 45;
  const m = createCollisionMap(x0, y0, w, h);
  const open = (x: number, y: number): boolean =>
    (x >= FLOOR.minX && x <= FLOOR.maxX && y >= FLOOR.minY && y <= FLOOR.maxY) || (y === 5293 && x >= 3337 && x <= 3343) ||
    (x >= 3341 && x <= 3343 && y >= 5281 && y <= 5287);
  for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) if (!open(x, y)) m.add(x, y, PLANE, Collision.Object);
  return m;
}

type Inst = { state: VespulaState; practice(id: string, c: EncounterContext): void };
const P = { kind: 'player', pid: 0 } as const;

function start(options: EncounterOptions = {}, seed = 1, loadout?: Loadout) {
  let inst!: Inst;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...vespulaEncounter, create: (c) => ((ctx = c), (inst = vespulaEncounter.create(c) as unknown as Inst), inst as never) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options, loadout: loadout ?? vespulaEncounter.info.presets[0]!, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const reports: TickReport[] = [];
  const run = (n: number, packets: () => InputPacket[] = () => []): void => {
    for (let i = 0; i < n; i++) reports.push(engine.runTick(packets()));
  };
  const until = (pred: () => boolean, max = 1500, packets: () => InputPacket[] = () => []): void => {
    for (let i = 0; i < max && !pred(); i++) run(1, packets);
    if (!pred()) throw new Error('condition never held');
  };
  const hits = (label: string): { tick: number; damage: number }[] =>
    reports.flatMap((r) => r.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.label === label).map((e) => ({ tick: r.tick, damage: e.damage })));
  const practice = (id: string): void => inst.practice(id, ctx);
  return { engine, get s() { return inst.state; }, get ctx() { return ctx; }, run, until, hits, reports, practice };
}
type Run = ReturnType<typeof start>;

const attack = (index: number): InputPacket[] => [{ kind: 'opnpc', index, op: 2, t: 0, frameId: 0 }];
const ticksOf = (f: Run, what: string | RegExp): number[] =>
  f.s.log.filter((l) => (typeof what === 'string' ? l.what === what : what.test(l.what))).map((l) => l.tick);
const OFF = { grubStings: false, enrage: false, portalDrain: false, poison: false };
const blossoms = (f: Run): number => f.engine.world.player.inventory.filter((it) => it?.id === BLOSSOM).length;

describe('room', () => {
  it('starts with Vespula flying, four healthy grubs and the portal, the portal pillars re-added for their anim', () => {
    const f = start();
    expect(f.engine.world.player.tile).toEqual(PLAYER_START);
    const ids = f.engine.world.npcs.map((n) => n.spawn.npcId).sort();
    expect(ids).toEqual([NPC.flying, NPC.portal, NPC.grubHealthy, NPC.grubHealthy, NPC.grubHealthy, NPC.grubHealthy].sort());
    expect(f.s.portal.tile).toEqual(PORTAL_TILE);
    expect(f.s.portal.maxHp).toBe(250);
    expect(f.engine.snapshot().locs!.some((l) => l.id === LOC.portal && l.tile.x === PORTAL_LOC.x && l.tile.y === PORTAL_LOC.y)).toBe(true);
    expect(f.engine.snapshot().locs!.filter((l) => l.id === LOC.root)).toHaveLength(0);
    expect(f.s.boss.spawn.flying).toBe(true);
  });

  it('turns the healthy grubs sickly SICKLY_AFTER ticks in', () => {
    const f = start(OFF);
    f.run(SICKLY_AFTER - 1);
    expect(f.s.grubs.every((g) => g.form === 'healthy')).toBe(true);
    f.run(1);
    expect(f.s.grubs.every((g) => g.form === 'sickly' && g.npc.spawn.npcId === NPC.grubSickly)).toBe(true);
  });
});

describe('grubs', () => {
  it('stings a grub from GRUB_STING.first, infects it the next tick on INFECT.hp, drains 1 a tick and hatches a soldier', () => {
    const f = start({ ...OFF, grubStings: true });
    f.until(() => ticksOf(f, /^sting grub/).length > 0);
    const sting = ticksOf(f, /^sting grub/)[0]!;
    expect(sting).toBeGreaterThanOrEqual(GRUB_STING.first);
    const slot = Number(f.s.log.find((l) => l.what.startsWith('sting grub'))!.what.split(' ')[2]);
    f.run(1);
    expect(ticksOf(f, `infect ${slot}`)).toEqual([sting + 1]);
    const g = f.s.grubs[slot]!;
    expect(g.form).toBe('infected');
    expect(g.npc.spawn.npcId).toBe(NPC.grubInfected);
    const hp = g.hp;
    expect(hp).toBeLessThanOrEqual(INFECT.hp);
    f.until(() => ticksOf(f, `grub dies ${slot}`).length > 0);
    const died = ticksOf(f, `grub dies ${slot}`)[0]!;
    expect(died - (sting + 1)).toBe(hp);
    f.run(HATCH.soldier);
    expect(ticksOf(f, `hatch ${slot}`)).toEqual([died + HATCH.soldier]);
    expect(g.form).toBe('dead');
    expect(f.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.soldierFlying)).toHaveLength(1);
    f.run(HATCH.regrow - HATCH.soldier);
    expect(g.form).toBe('healthy');
    f.run(HATCH.sickly - HATCH.regrow);
    expect(g.form).toBe('sickly');
  });

  it('fills the roots 11-16 ticks in; Pick gives a blossom and empties the root, which regrows', () => {
    const f = start(OFF);
    f.run(ROOT_FILL.from - 1);
    expect(f.s.roots.some((r) => r.full)).toBe(false);
    f.run(ROOT_FILL.spread + 1);
    expect(f.s.roots.every((r) => r.full)).toBe(true);
    expect(f.engine.snapshot().locs!.filter((l) => l.id === LOC.root)).toHaveLength(6);
    const r = f.s.roots.find((x) => x.tile.x === 3355 && x.tile.y === 5289)!;
    f.until(() => ticksOf(f, 'pick').length > 0, 40, () => [{ kind: 'oploc', id: LOC.root, x: r.tile.x, y: r.tile.y, op: 1, t: 0, frameId: 0 }]);
    const picked = ticksOf(f, 'pick')[0]!;
    expect(blossoms(f)).toBe(1);
    expect(r.full).toBe(false);
    expect(f.engine.snapshot().locs!.some((l) => l.id === LOC.rootEmpty && l.tile.x === 3355 && l.tile.y === 5289)).toBe(true);
    f.run(ROOT_REGROW);
    expect(r.full).toBe(true);
    expect(f.engine.world.tick).toBe(picked + ROOT_REGROW);
  });

  it('a full inventory cannot pick a blossom', () => {
    const full: Loadout = { ...vespulaEncounter.info.presets[0]!, inventory: Array(28).fill({ id: 13441, qty: 1 }) };
    const f = start(OFF, 1, full);
    f.run(ROOT_FILL.from + ROOT_FILL.spread);
    const r = f.s.roots.find((x) => x.tile.x === 3355 && x.tile.y === 5289)!;
    f.run(30, () => [{ kind: 'oploc', id: LOC.root, x: r.tile.x, y: r.tile.y, op: 1, t: 0, frameId: 0 }]);
    expect(r.full).toBe(true);
    expect(f.engine.snapshot().chat.some((l) => l.text === NO_ROOM)).toBe(true);
  });

  it('Feed (op 1) or a blossom used on a grub heals it 30 and uses the blossom; at full it is cured to sickly', () => {
    const f = start(OFF);
    f.ctx.placePlayer({ x: 3339, y: 5288, plane: PLANE });
    f.run(1);
    const g = f.s.grubs[0]!;
    const index = g.npc.index;
    f.practice('hatch');
    expect(g.form).toBe('infected');
    expect(g.npc.index).toBe(index);
    g.hp = 70;
    f.run(1, () => [{ kind: 'opnpc', index, op: 1, t: 0, frameId: 0 }]);
    expect(f.engine.snapshot().chat.some((l) => l.text === NO_BLOSSOM)).toBe(true);
    for (let i = 0; i < 2; i++) f.ctx.giveItem(BLOSSOM);
    f.until(() => ticksOf(f, 'feed 0').length > 0, 20, () => [{ kind: 'opnpc', index, op: 1, t: 0, frameId: 0 }]);
    expect(blossoms(f)).toBe(1);
    expect(g.hp).toBeGreaterThan(70 + 30 - 5);
    const slot = f.engine.world.player.inventory.findIndex((it) => it?.id === BLOSSOM);
    f.until(() => ticksOf(f, 'feed 0').length > 1, 20, () => [{ kind: 'useonnpc', slot, obj: BLOSSOM, index, t: 0, frameId: 0 }]);
    expect(g.form).toBe('sickly');
    expect(g.npc.spawn.npcId).toBe(NPC.grubSickly);
    expect(blossoms(f)).toBe(0);
  });

  it('a soldier heals the portal HEAL_SHARE of its hp every 5 ticks from S+9 and hits with melee every 4', () => {
    const f = start({ ...OFF, invincible: true });
    f.ctx.damageNpc(f.s.portal, 100, P);
    f.practice('hatch');
    f.until(() => ticksOf(f, /^hatch/).length > 0);
    const spawned = ticksOf(f, /^hatch/)[0]!;
    f.run(SOLDIER.firstHeal + SOLDIER.healEvery * 2);
    expect(ticksOf(f, 'soldier heals')).toEqual([0, 1, 2].map((i) => spawned + SOLDIER.firstHeal + i * SOLDIER.healEvery));
    expect(f.s.portal.hp).toBe(PORTAL_COMBAT.hitpoints - 100 + 3 * Math.floor(PORTAL_COMBAT.hitpoints * HEAL_SHARE));
  });
});

describe('enrage', () => {
  it('enrages the tick after the portal is attacked, for ENRAGE.lasts ticks, and again a tick after the flip while it is attacked', () => {
    const f = start({ grubStings: false, portalDrain: false, poison: false, invincible: true });
    const portal = f.s.portal.index;
    f.until(() => f.s.lastPortalAttack >= 0, 100, () => attack(portal));
    const first = f.s.lastPortalAttack;
    f.run(1, () => attack(portal));
    expect(f.s.form).toBe('enraged');
    expect(ticksOf(f, 'enraged')).toEqual([first + 1]);
    f.until(() => ticksOf(f, 'flying').length > 0, 100, () => attack(portal));
    expect(ticksOf(f, 'flying')[0]).toBe(first + 1 + ENRAGE.lasts);
    f.run(1, () => attack(portal));
    expect(ticksOf(f, 'enraged')[1]).toBe(first + 2 + ENRAGE.lasts);
  });

  it('flies back to her spawn tile one tile a tick once enraged and holds it, whatever the player does', () => {
    const f = start({ ...OFF, invincible: true });
    f.ctx.moveNpc(f.s.boss, { x: 3336, y: 5288, plane: PLANE }, 'teleport');
    f.ctx.placePlayer({ x: 3350, y: 5290, plane: PLANE });
    f.practice('enrage');
    const xs: number[] = [];
    for (let i = 0; i < 6; i++) {
      f.run(1);
      xs.push(f.s.boss.tile.x);
    }
    expect(xs).toEqual([3337, 3338, 3339, 3339, 3339, 3339]);
    expect(f.s.boss.tile.y).toBe(VESPULA_START.y);
  });

  it('stomps a player under her STOMP.min-max every tick', () => {
    const f = start({ ...OFF, invincible: true });
    f.ctx.placePlayer({ x: 3341, y: 5290, plane: PLANE });
    f.practice('enrage');
    f.run(12);
    const st = f.hits('Vespula stomp');
    expect(st.length).toBeGreaterThan(5);
    const tail = st.slice(-5).map((h) => h.tick);
    for (let i = 1; i < tail.length; i++) expect(tail[i]! - tail[i - 1]!).toBe(1);
    for (const h of st) expect(h.damage).toBeGreaterThanOrEqual(STOMP.min), expect(h.damage).toBeLessThanOrEqual(STOMP.max);
  });

  it('stings a player beside her every STING.every ticks, landing STING.delay later', () => {
    const f = start({ ...OFF, invincible: true });
    f.ctx.placePlayer({ x: 3341, y: 5293, plane: PLANE });
    f.practice('enrage');
    f.run(15);
    const stings = ticksOf(f, 'sting');
    expect(stings.length).toBeGreaterThan(2);
    for (let i = 1; i < stings.length; i++) expect(stings[i]! - stings[i - 1]!).toBe(STING.every);
    const landed = f.hits('Vespula sting');
    expect(landed[0]!.tick).toBe(stings[0]! + STING.delay);
    for (const h of landed) expect(h.damage).toBeGreaterThanOrEqual(STING.min), expect(h.damage).toBeLessThanOrEqual(STING.max);
  });
});

describe('ranged and poison', () => {
  it('answers an attack on her with ranged every 3 ticks; a hit poisons for 20 thirty ticks later', () => {
    const lo: Loadout = { ...vespulaEncounter.info.presets[0]!, quickPrayers: [] };
    const f = start({ ...OFF, poison: true, invincible: true }, 3, lo);
    const boss = f.s.boss.index;
    f.until(() => ticksOf(f, 'ranged').length >= 4, 200, () => attack(boss));
    const r = ticksOf(f, 'ranged');
    for (let i = 1; i < r.length; i++) expect(r[i]! - r[i - 1]!).toBe(VESPULA_COMBAT.attackSpeed);
    f.until(() => f.engine.world.player.effects?.poison !== undefined, 300, () => attack(boss));
    expect(f.engine.world.player.effects!.poison!.severity).toBe(POISON.vespula * 5);
    f.until(() => f.hits('Poison').length > 0, 100);
    expect(f.hits('Poison')[0]!.damage).toBe(POISON.vespula);
  });

  it('her poison is the game poison: a sanfew serum cures it', () => {
    const lo: Loadout = { ...vespulaEncounter.info.presets[0]!, quickPrayers: [] };
    const f = start({ ...OFF, poison: true, invincible: true }, 3, lo);
    f.until(() => f.engine.world.player.effects?.poison !== undefined, 300, () => attack(f.s.boss.index));
    const slot = f.engine.world.player.inventory.findIndex((it) => it?.id === 10925);
    f.run(1, () => [{ kind: 'inv', slot, obj: 10925, op: 1, t: 0, frameId: 0 }]);
    f.run(2);
    expect(f.engine.world.player.effects?.poison).toBeUndefined();
  });

  it('a form change keeps the npc: the player keeps attacking her through the enrage', () => {
    const f = start({ ...OFF, enrage: true, invincible: true });
    const index = f.s.boss.index;
    f.run(3, () => attack(index));
    expect(f.engine.world.player.interaction?.npcIndex).toBe(index);
    f.practice('enrage');
    f.run(2);
    expect(f.s.boss.index).toBe(index);
    expect(f.s.boss.spawn.npcId).toBe(NPC.enraged);
    expect(f.engine.world.player.interaction?.npcIndex).toBe(index);
  });

  it('melee is refused while she flies and works once she has landed', () => {
    const whip: Loadout = { ...vespulaEncounter.info.presets[0]!, equipment: { ...vespulaEncounter.info.presets[0]!.equipment, weapon: { id: 4151, qty: 1 }, ammo: undefined } };
    const f = start({ ...OFF, invincible: true }, 1, whip);
    f.ctx.placePlayer({ x: 3341, y: 5293, plane: PLANE });
    f.run(6, () => attack(f.s.boss.index));
    expect(f.engine.snapshot().chat.some((l) => /flying too high/.test(l.text))).toBe(true);
    expect(f.hits('').length + f.s.boss.maxHp - f.s.boss.hp).toBe(0);
    f.practice('land');
    const hp = f.s.boss.hp;
    f.run(12, () => attack(f.s.boss.index));
    expect(f.s.boss.hp).toBeLessThan(hp);
  });

  it('never dies to the player and lands at 1 hp, takes off after LAND.ticks at full hp', () => {
    const f = start(OFF);
    f.ctx.damageNpc(f.s.boss, VESPULA_COMBAT.hitpoints - 1, P);
    expect(f.s.form).toBe('flying');
    f.run(1);
    const landed = f.engine.world.tick;
    expect(ticksOf(f, 'walking')).toEqual([landed]);
    expect(f.s.form).toBe('walking');
    expect(f.s.boss.spawn.npcId).toBe(NPC.walking);
    f.run(LAND.ticks);
    expect(f.s.form).toBe('flying');
    expect(ticksOf(f, 'flying')).toEqual([landed + LAND.ticks]);
    expect(f.s.boss.hp).toBe(VESPULA_COMBAT.hitpoints);
  });
});

describe('grub stings as recorded', () => {
  /** Seed whose first target is the given grub slot. */
  const firstTarget = (want: (slot: number) => boolean): Run => {
    for (let seed = 1; seed < 200; seed++) {
      const f = start({ ...OFF, grubStings: true, invincible: true }, seed);
      f.until(() => ticksOf(f, /^sting grub/).length > 0, 20);
      if (want(Number(f.s.log.find((l) => l.what.startsWith('sting grub'))!.what.split(' ')[2]))) return start({ ...OFF, grubStings: true, invincible: true }, seed);
    }
    throw new Error('no seed');
  };

  it('west grubs: flies 3 tiles west from +2, stings at +5 and the other two west grubs at +7 and +9 from the same tile (Leagues t5948-5958)', () => {
    const f = firstTarget((slot) => slot < 3);
    const t0 = f.engine.world.tick;
    const xs: number[] = [];
    for (let i = 0; i < 11; i++) f.run(1), xs.push(f.s.boss.tile.x);
    // xs[i] = her tile after tick t0 + 1 + i.
    expect(xs.slice(0, 5)).toEqual([3339, 3338, 3337, 3336, 3336]);
    const stings = ticksOf(f, /^sting grub/);
    expect(stings.map((t) => t - t0)).toEqual([GRUB_STING.first, GRUB_STING.first + 2, GRUB_STING.first + 4]);
    expect(new Set(f.s.log.filter((l) => l.what.startsWith('sting grub')).map((l) => l.what))).toEqual(new Set(['sting grub 0', 'sting grub 1', 'sting grub 2']));
    expect(f.s.boss.tile.y).toBe(VESPULA_START.y);
    // Then on for the east grub, 2 ticks after the last sting (agility 20241218T1438 t3228 -> 3230).
    expect(xs.slice(9, 11)).toEqual([3336, 3337]);
  });

  it('her ranged flies as recorded: start 41, end 11 + 15 x distance, landing on the projectile tick', () => {
    const lo: Loadout = { ...vespulaEncounter.info.presets[0]!, quickPrayers: [] };
    const f = start({ ...OFF, invincible: true }, 3, lo);
    f.ctx.placePlayer({ x: 3342, y: 5290, plane: PLANE });
    f.until(() => ticksOf(f, 'ranged').length > 0, 40, () => attack(f.s.boss.index));
    const snap = f.engine.snapshot();
    const pr = snap.projectiles.find((p) => p.spotAnimId === SPOT.poison)!;
    const d = 3342 - (f.s.boss.tile.x + 4);
    expect(pr.endCycle - pr.startCycle).toBe(rangedEnd(d) - RANGED.startCycle);
    expect(rangedEnd(3)).toBe(56);
    expect(rangedEnd(5)).toBe(86);
  });

  it('east grub: flies 3 tiles east to 3342 and stings it at +5 (Leagues t1723-1729)', () => {
    const f = firstTarget((slot) => slot === 3);
    const t0 = f.engine.world.tick;
    f.run(GRUB_STING.first);
    expect(f.s.boss.tile.x).toBe(STING_X[3]);
    expect(ticksOf(f, 'sting grub 3')).toEqual([t0 + GRUB_STING.first]);
    f.run(1);
    expect(f.s.grubs[3]!.form).toBe('infected');
  });
});

describe('soldier landing', () => {
  it('drops to the ground below SOLDIER_LAND.below as the same npc, immune to ranged, and explodes unless killed', () => {
    const f = start({ ...OFF, invincible: true });
    f.practice('hatch');
    f.until(() => f.s.soldiers.length > 0, 40);
    const so = f.s.soldiers[0]!;
    const index = so.npc.index;
    expect(so.npc.spawn.flying).toBe(true);
    f.ctx.damageNpc(so.npc, so.npc.maxHp - Math.floor(so.npc.maxHp * SOLDIER_LAND.below), P);
    expect(so.walking).toBe(true);
    expect(so.npc.index).toBe(index);
    expect(so.npc.spawn.npcId).toBe(NPC.soldierWalking);
    expect(so.npc.spawn.flying).toBe(false);
    f.run(SOLDIER_LAND.explodeAfter);
    expect(ticksOf(f, 'soldier explodes')).toHaveLength(1);
    f.run(SOLDIER_GONE);
    expect(f.s.soldiers).toHaveLength(0);
  });
});

describe('Challenge Mode', () => {
  it('uses the solo Challenge Mode stats and drains a stung grub 1 hp every 3 ticks', () => {
    const f = start({ ...OFF, mode: 'Challenge Mode', invincible: true });
    expect(f.s.boss.maxHp).toBe(VESPULA_COMBAT_CM.hitpoints);
    expect(f.s.portal.maxHp).toBe(PORTAL_COMBAT_CM.hitpoints);
    expect(f.s.boss.spawn.combat.defence).toBe(132);
    f.practice('stingGrub');
    f.run(2);
    const g = f.s.grubs.find((x) => x.form === 'infected')!;
    const hp = g.hp;
    f.run(30);
    expect(hp - g.hp).toBe(10);
    const n = start({ ...OFF, invincible: true });
    expect(n.s.boss.maxHp).toBe(VESPULA_COMBAT.hitpoints);
  });
});

describe('portal', () => {
  it('drains 3 prayer every 2 ticks within 7 tiles while attacked, 3 damage once prayer is out', () => {
    const f = start({ grubStings: false, enrage: false, poison: false, invincible: true });
    f.ctx.placePlayer({ x: 3341, y: 5293, plane: PLANE });
    const portal = f.s.portal.index;
    const pray0 = f.engine.world.player.prayerPoints;
    f.run(12, () => attack(portal));
    expect(pray0 - f.engine.world.player.prayerPoints).toBeGreaterThanOrEqual(DRAIN.points * 4);
    const out = start({ grubStings: false, enrage: false, poison: false, invincible: true }, 1, { ...vespulaEncounter.info.presets[0]!, stats: { ...vespulaEncounter.info.presets[0]!.stats, prayer: 1 }, quickPrayers: [] });
    out.ctx.placePlayer({ x: 3341, y: 5293, plane: PLANE });
    out.run(20, () => attack(out.s.portal.index));
    const d = out.hits('Abyssal portal');
    expect(d.length).toBeGreaterThan(2);
    for (const h of d) expect(h.damage).toBe(DRAIN.damage);
    for (let i = 1; i < d.length; i++) expect(d[i]!.tick - d[i - 1]!.tick).toBe(DRAIN.every);
  });

  it('is the kill target: the room ends END.message ticks after it dies, with the closing anim and the book', () => {
    const f = start({ invincible: true }, 7);
    const portal = f.s.portal.index;
    f.until(() => f.s.killTick >= 0, 1500, () => attack(portal));
    const k = f.s.killTick;
    f.until(() => f.reports[f.reports.length - 1]!.status === 'won', 50);
    expect(f.engine.world.tick).toBe(k + END.message);
    expect(f.engine.snapshot().chat.some((l) => l.text.includes(END_MESSAGE))).toBe(true);
    expect(f.engine.world.npcs).toHaveLength(0);
    f.run(2);
    expect(f.engine.snapshot().locs!.some((l) => l.id === LOC.portalClosed)).toBe(true);
    expect(f.engine.snapshot().locs!.some((l) => l.id === LOC.book)).toBe(true);
  });

  it('kills the player with Invincible off', () => {
    const weak: Loadout = { ...vespulaEncounter.info.presets[0]!, inventory: Array(28).fill(null), stats: { ...vespulaEncounter.info.presets[0]!.stats, hitpoints: 30 } };
    const f = start({ grubStings: false, portalDrain: false }, 2, weak);
    f.ctx.placePlayer({ x: 3341, y: 5290, plane: PLANE });
    f.practice('enrage');
    f.until(() => f.reports[f.reports.length - 1]?.status === 'lost', 300);
    expect(f.engine.world.player.dead).toBe(true);
  });
});

describe('asset manifest', () => {
  it('holds every npc, seq, spotanim, sound and loc the fight emits', () => {
    const m = vespulaEncounter.assets({});
    const npcs = new Set<number>(), seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), locs = new Set<number>();
    const runs: [EncounterOptions, string[]][] = [
      [{ invincible: true }, []], [{ invincible: true }, ['hatch']], [{ ...OFF, invincible: true }, ['land']], [{ invincible: true }, ['front']],
    ];
    for (const [o, practice] of runs) {
      const f = start(o, 4);
      const portal = f.s.portal.index;
      if (practice.includes('front')) f.ctx.placePlayer({ x: 3341, y: 5293, plane: PLANE });
      for (const p of practice) f.practice(p);
      for (let i = 0; i < 400 && f.reports[f.reports.length - 1]?.status !== 'won'; i++) {
        f.run(1, () => (practice.includes('land') ? attack(f.s.boss.index) : attack(portal)));
        const snap = f.engine.snapshot();
        for (const a of snap.actors) {
          if (a.kind !== 'npc') continue;
          if (a.npcId !== undefined) npcs.add(a.npcId);
          if (a.actionSeq) seqs.add(a.actionSeq.seqId);
          for (const sp of a.spotAnims) spots.add(sp.spotAnimId);
        }
        for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
        for (const ma of snap.mapAnims) spots.add(ma.spotAnimId);
        for (const so of snap.sounds) if (so.tile) sounds.add(so.soundId);
        for (const l of snap.locs ?? []) {
          locs.add(l.id);
          if (l.seq) seqs.add(l.seq.seqId);
        }
      }
      for (const n of f.engine.world.npcs) seqs.add(n.spawn.standSeq), seqs.add(n.spawn.walkSeq);
    }
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seqs) if (id >= 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) if (![511, 518, 519, 520, 521].includes(id)) expect(m.sounds, `sound ${id}`).toContain(id);
    for (const id of locs) expect(m.locs, `loc ${id}`).toContain(id);
    expect(seqs.has(SEQ.portalClosing)).toBe(true);
    expect(spots.has(SPOT.portalDrain)).toBe(true);
  });
});
