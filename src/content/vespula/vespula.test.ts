// The Vespula room's timings (docs/bosses/vespula.md), run on the real engine over the room's floor (plane 2).

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type Loadout, type TickReport,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { createCollisionMap } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import {
  DRAIN, END, END_MESSAGE, ENRAGE, FLOOR, GRUB_STING, HATCH, HEAL_SHARE, INFECT, LAND, LOC, NPC, PLANE, PLAYER_START, POISON, PORTAL_COMBAT,
  PORTAL_LOC, PORTAL_TILE, SEQ, SICKLY_AFTER, SOLDIER, SPOT, STING, STOMP, VESPULA_COMBAT, VESPULA_START,
} from './data';
import type { VespulaState } from './fight';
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

describe('room', () => {
  it('starts with Vespula flying, four healthy grubs and the portal, the portal pillars re-added for their anim', () => {
    const f = start();
    expect(f.engine.world.player.tile).toEqual(PLAYER_START);
    const ids = f.engine.world.npcs.map((n) => n.spawn.npcId).sort();
    expect(ids).toEqual([NPC.flying, NPC.portal, NPC.grubHealthy, NPC.grubHealthy, NPC.grubHealthy, NPC.grubHealthy].sort());
    expect(f.s.portal.tile).toEqual(PORTAL_TILE);
    expect(f.s.portal.maxHp).toBe(250);
    expect(f.engine.snapshot().locs!.some((l) => l.id === LOC.portal && l.tile.x === PORTAL_LOC.x && l.tile.y === PORTAL_LOC.y)).toBe(true);
    expect(f.engine.snapshot().locs!.filter((l) => l.id === LOC.root)).toHaveLength(6);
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

  it('feeds a grub next to the player 30 hp per blossom, curing it at full', () => {
    const f = start({ ...OFF, blossoms: '4' });
    f.ctx.placePlayer({ x: 3339, y: 5288, plane: PLANE });
    f.run(1);
    f.engine.runTick([]);
    const g = f.s.grubs[0]!;
    f.practice('hatch');
    expect(g.form).toBe('infected');
    g.hp = 70;
    f.engine.runTick([{ kind: 'opnpc', index: g.npc.index, op: 1, t: 0, frameId: 0 }]);
    expect(f.s.blossoms).toBe(3);
    expect(g.hp).toBeGreaterThanOrEqual(99);
    f.engine.runTick([{ kind: 'opnpc', index: g.npc.index, op: 1, t: 0, frameId: 0 }]);
    expect(g.form).toBe('sickly');
    expect(f.s.blossoms).toBe(2);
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
    f.until(() => ticksOf(f, 'poisoned').length > 0, 300, () => attack(boss));
    const poisoned = ticksOf(f, 'poisoned')[0]!;
    f.until(() => f.hits('Poison').length > 0, 100);
    expect(f.hits('Poison')[0]).toEqual({ tick: poisoned + POISON.interval, damage: POISON.vespula });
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
