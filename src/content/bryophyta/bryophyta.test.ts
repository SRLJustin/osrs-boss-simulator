// Bryophyta on the real engine over her lair's floor (docs/bosses/bryophyta.md): each number of data.ts pinned, the
// growthlings, a kill with an axe swap and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, InputPacket, Loadout, NpcState, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { HAND_INDEX } from '../../engine/items/table';
import type { CatalogueItem } from '../../engine/items/catalogue';
import {
  ATTACK_SPEED, BRYO_SEQ, BRYO_START, CUT_HINT, CUTTERS, DESPAWN, FIRST_ATTACK, GROWTHLINGS, GROWTHLING_SEQ, LAIR_BASE, LAIR_ROWS, MAX_HIT, NPC,
  LOGS, NO_ROOM, PLAYER_START, POISON, PRUNE, SECATEURS, SOUND, SPAWN_SOUND, SPOT, USE_CUTTERS, flightEnd, flightTicks,
} from './data';
import { bryophytaAchievements } from './achievements';
import { createFight, type BryophytaInstance } from './fight';
import { bryophytaEncounter } from '.';

// Cache rows (item index dump) of the weapons the hand table lacks: [id, name, speed, category, bonuses].
const ROWS: readonly (readonly [number, string, number, number, readonly number[]])[] = [
  [6739, 'Dragon axe', 5, 35, [-2, 38, 32, 0, 0, 0, 1, 0, 0, 0, 42, 0, 0, 0]],
  [1359, 'Rune axe', 5, 35, [-2, 26, 24, 0, 0, 0, 1, 0, 0, 0, 29, 0, 0, 0]],
  [1333, 'Rune scimitar', 4, 21, [7, 45, -2, 0, 0, 0, 1, 0, 0, 0, 44, 0, 0, 0]],
];
const rows = (): CatalogueItem[] => ROWS.map(([id, name, speed, category, bonuses]) => ({
  id, name, kind: 'equip', slot: 3, twoHanded: false, bonuses, speed, range: 1, category, specCost: 0, reqs: [], weight: 0, members: false,
  stackable: false, tradeable: true, ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [],
}));
const items = () => createItemTables({ cacheId: 0, items: [...HAND_INDEX.items, ...rows()] });

const SCYTHE = 22325, DRAGON_AXE = 6739;
const PLAYER = { kind: 'player', pid: 0 } as const;

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: BryophytaInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...bryophytaEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: collisionFromMask(LAIR_ROWS, LAIR_BASE.x, LAIR_BASE.y),
    items: items(), assets: NO_ASSETS, seed,
  });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: () => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.() ?? []));
  }
  return out;
}
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const hitsOnNpc = (rs: readonly TickReport[], index: number) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'npc' && e.target.index === index);

let pt = 0;
const attack = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index, op: 2 });
const wield = (r: Run, id: number): InputPacket[] => {
  const slot = r.engine.world.player.inventory.findIndex((s) => s?.id === id);
  return slot < 0 ? [] : [{ t: pt++, frameId: 0, kind: 'inv', slot, obj: id, op: 1 }];
};
/** Fight script: attack her; while growthlings are up wield the axe and cut them, then the scythe again. */
const fightScript = (r: Run, weapon: number, cutter: number) => (): InputPacket[] => {
  const s = r.s();
  const worn = r.engine.world.player.equipment.weapon?.id;
  const live = s.growthlings.find((g) => !g.dead);
  if (live) return worn === cutter ? [attack(live.index)] : wield(r, cutter);
  if (worn !== weapon) return wield(r, weapon);
  return s.boss && !s.boss.dead ? [attack(s.boss.index)] : [];
};
/** Attack her, putting her hp back to `to` whenever it drops under `below` (keeps her alive for roll counts). */
function topUp(r: Run, boss: NpcState, below: number, to: number): InputPacket[] {
  if (boss.dead) return [];
  if (boss.hp < below) r.ctx().setNpcHp(boss, to);
  return [attack(boss.index)];
}
const scytheLoadout = (extra: Partial<Loadout> = {}) => loadout({ equipment: { weapon: { id: SCYTHE, qty: 1 } }, ...extra }, [{ id: DRAGON_AXE, qty: 1 }]);

describe('Bryophyta: spawn (data.ts)', () => {
  it('the player on the Rock Pile tile, her 3x3 on (3220, 9933) with 115 hp, no growthlings', () => {
    const r = start();
    const boss = r.s().boss!;
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect([boss.tile, boss.spawn.size, boss.maxHp, boss.spawn.npcId]).toEqual([BRYO_START, 3, 115, NPC.bryophyta]);
    expect(r.engine.world.npcs.length).toBe(1);
  });
});

describe('Bryophyta: attacks (REC replays/bosses/OSRS-Bryophitabin, W Bryophyta)', () => {
  it('casts the tick after she appears, from range, and the earth blast lands floor((46 + 10 d) / 30) ticks later', () => {
    const r = start();
    const rs = runN(r, 6);
    const a = r.s().attacks[0]!;
    expect([a.tick, a.kind]).toEqual([FIRST_ATTACK, 'magic']);
    // Start tiles are 6 apart edge to edge: end 106, lands 3 ticks after the cast (REC t26 -> t29).
    expect([flightEnd(6), flightTicks(6), flightTicks(1), flightTicks(7)]).toEqual([106, 3, 1, 3]);
    const landed = rs.findIndex((x) => hitsBy([x], 'Bryophyta magic').length > 0);
    expect(rs[landed]!.tick).toBe(a.tick + 3);
  });

  it('attacks every 6 ticks; in reach about half melee (16 max) and half magic (10 max)', () => {
    const r = start();
    r.ctx().placePlayer({ x: 3219, y: 9935, plane: 0 });
    const rs = runN(r, 600);
    const atks = r.s().attacks;
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED.bryophyta);
    const melee = atks.filter((a) => a.kind === 'melee').length / atks.length;
    expect(melee).toBeGreaterThan(0.35);
    expect(melee).toBeLessThan(0.65);
    expect(Math.max(...hitsBy(rs, 'Bryophyta melee').map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.melee);
    expect(Math.max(...hitsBy(rs, 'Bryophyta magic').map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.magic);
    expect(Math.max(...hitsBy(rs, 'Bryophyta melee').map((h) => h.damage))).toBeGreaterThan(MAX_HIT.magic);
  });

  it('never walks and never meleees from range', () => {
    const r = start();
    runN(r, 120);
    expect(r.s().boss!.tile).toEqual(BRYO_START);
    expect(r.s().attacks.every((a) => a.kind === 'magic')).toBe(true);
  });

  it('protect from magic blocks the cast; turning it on after the cast is too late (REC t84 -> 87)', () => {
    const prayed = start({ quickPrayersOn: true }, 3, loadout({ quickPrayers: ['protect_from_magic'] }));
    expect(hitsBy(runN(prayed, 200), 'Bryophyta magic').every((h) => h.damage === 0)).toBe(true);
    // Prayer read at the cast: switch it on the tick after each cast and hits still land.
    // Prayer read at the cast: switched on the tick after each cast and off once it lands, hits still go through.
    const late = start({ quickPrayersOn: false }, 3);
    const toggle = (): InputPacket => ({ t: pt++, frameId: 0, kind: 'prayer', prayer: 'protect_from_magic' });
    const rs: TickReport[] = [];
    for (let i = 0; i < 300; i++) {
      late.heal();
      const w = late.engine.world;
      const on = w.player.prayers.has('protect_from_magic');
      const cast = late.s().attacks.at(-1)?.tick === w.tick;
      const landed = rs.length > 0 && hitsBy([rs.at(-1)!], 'Bryophyta magic').length > 0;
      rs.push(late.engine.runTick((cast && !on) || (landed && on) ? [toggle()] : []));
    }
    expect(hitsBy(rs, 'Bryophyta magic').some((h) => h.damage > 0)).toBe(true);
  });

  it('impact 140 on an accurate cast, splash 85 on a miss, both on the player', () => {
    const r = start();
    const spots = new Set<number>();
    for (let i = 0; i < 200; i++) {
      r.heal();
      r.engine.runTick([]);
      const me = r.engine.snapshot().actors.find((a) => a.kind === 'player');
      for (const s of me?.spotAnims ?? []) spots.add(s.spotAnimId);
    }
    expect(spots.has(SPOT.impact) && spots.has(SPOT.splash)).toBe(true);
  });

  it('under Protect from Magic the cast still rolls: impact or splash, never damage (REC)', () => {
    const r = start({ quickPrayersOn: true }, 2, loadout({ quickPrayers: ['protect_from_magic'], stats: { ...loadout().stats, defence: 1, magic: 1 } }));
    const spots = new Set<number>();
    const rs: TickReport[] = [];
    for (let i = 0; i < 300; i++) {
      r.heal();
      rs.push(r.engine.runTick([]));
      for (const s of r.engine.snapshot().actors.find((a) => a.kind === 'player')?.spotAnims ?? []) spots.add(s.spotAnimId);
    }
    expect(spots.has(SPOT.impact) && spots.has(SPOT.splash)).toBe(true);
    expect(hitsBy(rs, 'Bryophyta magic').every((h) => h.damage === 0 && h.prayed === 'protect_from_magic')).toBe(true);
  });
});

describe('Bryophyta: sounds (REC synth sounds)', () => {
  it('cast 128, impact 129 / splash 227, melee 449, hurt 451 per splat on her, death 450', () => {
    const r = start({}, 2, scytheLoadout());
    r.ctx().placePlayer({ x: 3219, y: 9935, plane: 0 });
    const boss = r.s().boss!;
    const ids = new Set<number>();
    let hurtTicks = 0, splatTicks = 0;
    for (let i = 0; i < 300; i++) {
      r.heal();
      const rep = r.engine.runTick(boss.dead ? [] : [topUp(r, boss, 30, 100)].flat());
      const snap = r.engine.snapshot();
      const now = snap.sounds.filter((s) => s.tile === null);
      for (const s of now) ids.add(s.soundId);
      const splats = hitsOnNpc([rep], boss.index).length;
      if (splats > 0) splatTicks++;
      if (splats > 0 && now.filter((s) => s.soundId === SOUND.hurt).length >= splats) hurtTicks++;
    }
    for (const id of [SOUND.cast, SOUND.melee, SOUND.hurt]) expect(ids.has(id), `sound ${id}`).toBe(true);
    expect(ids.has(SOUND.impact) || ids.has(SOUND.splash)).toBe(true);
    expect(splatTicks).toBeGreaterThan(10);
    expect(hurtTicks).toBe(splatTicks);
    const d = start();
    runN(d, 2);
    let death = false;
    const dBoss = d.s().boss!;
    const inst = d.inst();
    const tickStart = inst.onTickStart?.bind(inst);
    (inst as { onTickStart?: (c: EncounterContext) => void }).onTickStart = (c) => {
      tickStart?.(c);
      if (!dBoss.dead) c.damageNpc(dBoss, 999, PLAYER);
    };
    d.engine.runTick([]);
    death = d.engine.snapshot().sounds.some((s) => s.soundId === SOUND.death);
    expect(death).toBe(true);
  });
});

describe('Bryophyta: growthlings (W Bryophyta Strategy, W Growthling)', () => {
  it('none while she is above 75% hp, nor with the option off', () => {
    const r = start({}, 2, scytheLoadout());
    const boss = r.s().boss!;
    // Topped up to 87 (above 75% of 115) before every tick.
    runN(r, 200, () => {
      r.ctx().setNpcHp(boss, 87);
      return [attack(boss.index)];
    });
    expect(r.s().spawns).toEqual([]);
    const off = start({ growthlings: false }, 2, scytheLoadout());
    const b = off.s().boss!;
    off.ctx().setNpcHp(b, 60);
    runN(off, 200, () => topUp(off, b, 30, 60));
    expect(off.s().spawns).toEqual([]);
  });

  it('a batch of three on a player attack tick once she is down 25%; her damage is nullified while they are up', () => {
    const r = start({}, 4, scytheLoadout());
    const boss = r.s().boss!;
    r.ctx().setNpcHp(boss, 80);
    const rs = runN(r, 300, () => (r.s().spawns.length ? [] : topUp(r, boss, 30, 80)));
    const at = r.s().spawns[0]!;
    expect(at).toBeDefined();
    expect(r.s().growthlings.length).toBe(GROWTHLINGS.count);
    expect(r.s().growthlings.map((g) => g.spawn.npcId)).toEqual([NPC.growthling, NPC.growthling, NPC.growthling]);
    expect(r.s().growthlings.map((g) => g.maxHp)).toEqual([10, 10, 10]);
    // The spawning attack and every later one land as 0 while they live.
    const after = rs.filter((x) => x.tick > at);
    expect(hitsOnNpc(after, boss.index).every((h) => h.damage === 0)).toBe(true);
    expect(r.inst().shielded).toBe(true);
  });

  it('a growthling walks in and slashes every 4 ticks for up to 5', () => {
    const r = start({ quickPrayersOn: true }, 1, loadout({ quickPrayers: ['protect_from_magic'] }));
    r.ctx().setNpcHp(r.s().boss!, 50);
    r.inst().practice!('growthlings', r.ctx());
    const rs = runN(r, 120);
    const g = r.s().attacks.filter((a) => a.who === 'growthling');
    expect(g.length).toBeGreaterThan(10);
    const hits = hitsBy(rs, 'Growthling');
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.growthling);
    expect(hits.some((h) => h.damage > 0)).toBe(true);
    const first = r.s().growthlings[0]!;
    expect(ATTACK_SPEED.growthling).toBe(4);
    expect(first.dead).toBe(false);
  });

  it('only a worn axe or magic secateurs kills one; other hits leave it on 1 hp', () => {
    expect(CUTTERS.has(DRAGON_AXE) && CUTTERS.has(7409) && CUTTERS.has(1351)).toBe(true);
    expect(CUTTERS.has(10491) || CUTTERS.has(28810)).toBe(false);
    const r = start({}, 1, scytheLoadout());
    r.ctx().setNpcHp(r.s().boss!, 50);
    r.inst().practice!('growthlings', r.ctx());
    const g = r.s().growthlings[0]!;
    runN(r, 40, () => (g.dead ? [] : [attack(g.index)]));
    expect([g.dead, g.hp]).toEqual([false, 1]);
    const a = start({}, 1, scytheLoadout());
    a.ctx().setNpcHp(a.s().boss!, 50);
    a.inst().practice!('growthlings', a.ctx());
    const g2 = a.s().growthlings[0]!;
    runN(a, 1, () => wield(a, DRAGON_AXE));
    let splats = 0;
    const rs = runN(a, 30, () => {
      splats += a.engine.snapshot().hitsplats.filter((h) => h.target === `n${g2.index}`).length;
      return g2.dead ? [] : [attack(g2.index)];
    });
    expect(g2.dead).toBe(true);
    const died = a.s().deaths.get(g2.index)!;
    const hits = hitsOnNpc(rs, g2.index);
    expect(hits.length).toBe(1);
    expect(hits[0]!.damage).toBe(10);
    // The prune draws no hitsplat (REC t107, 108, 110).
    expect(splats).toBe(0);
    expect(rs.some((x) => x.tick === died + DESPAWN.growthling && !a.engine.world.npcs.includes(g2))).toBe(true);
    expect(GROWTHLING_SEQ.death).toBe(3263);
  });

  it('a cut is a prune: seq 405, the message and sounds 2497 / 2567, death 826 next tick; the next prune can follow a tick later', () => {
    const a = start({}, 1, scytheLoadout());
    a.ctx().setNpcHp(a.s().boss!, 50);
    a.inst().practice!('growthlings', a.ctx());
    runN(a, 1, () => wield(a, DRAGON_AXE));
    const pruned: number[] = [], ticks: number[] = [];
    let deathSounds = 0;
    for (let i = 0; i < 60 && a.s().growthlings.some((g) => !g.dead); i++) {
      a.heal();
      const live = a.s().growthlings.find((g) => !g.dead && !pruned.includes(g.index));
      a.engine.runTick(live ? [attack(live.index)] : []);
      const snap = a.engine.snapshot();
      const me = snap.actors.find((x) => x.kind === 'player')!;
      if (snap.chat.some((l) => l.text === PRUNE.message && l.tick === snap.tick)) {
        expect(me.actionSeq?.seqId).toBe(PRUNE.seq);
        for (const id of PRUNE.sounds) expect(snap.sounds.some((s) => s.soundId === id)).toBe(true);
        pruned.push(live!.index);
        ticks.push(snap.tick);
      }
      deathSounds += snap.sounds.filter((s) => s.soundId === SOUND.growthlingDeath).length;
    }
    expect(pruned.length).toBe(GROWTHLINGS.count);
    // The dragon axe swings every 5 ticks; prunes do not wait for it.
    expect(Math.min(ticks[1]! - ticks[0]!, ticks[2]! - ticks[1]!)).toBeLessThan(5);
    expect(deathSounds).toBe(GROWTHLINGS.count);
  });

  it('may spawn one under her own footprint (REC t272)', () => {
    let under = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const r = start({}, seed);
      r.inst().practice!('growthlings', r.ctx());
      const b = r.s().boss!.tile;
      under += r.s().growthlings.filter((g) => g.tile.x >= b.x && g.tile.x < b.x + 3 && g.tile.y >= b.y && g.tile.y < b.y + 3).length;
    }
    expect(under).toBeGreaterThan(0);
  });

  it('no new batch for 20 ticks after the last one dies', () => {
    const r = start({}, 4, scytheLoadout());
    const boss = r.s().boss!;
    r.ctx().setNpcHp(boss, 80);
    r.inst().practice!('growthlings', r.ctx());
    for (const g of r.s().growthlings) r.ctx().damageNpc(g, 99, PLAYER);
    const died = r.engine.world.tick;
    expect(r.s().cooldownUntil).toBe(died + GROWTHLINGS.cooldown);
    runN(r, 200, () => topUp(r, boss, 30, 80));
    expect(r.s().spawns.length).toBeGreaterThan(1);
    expect(r.s().spawns[1]!).toBeGreaterThanOrEqual(died + GROWTHLINGS.cooldown);
  });
});

describe('Bryophyta: cutting from the inventory and the Logs (W Growthling, W Bryophyta Strategy)', () => {
  const use = (slot: number, obj: number, index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'useonnpc', slot, obj, index });

  it('an axe or plain secateurs used on a growthling prunes it; another item does nothing', () => {
    expect(USE_CUTTERS.has(SECATEURS) && USE_CUTTERS.has(1359) && !CUTTERS.has(SECATEURS)).toBe(true);
    for (const tool of [SECATEURS, 1359]) {
      const r = start({}, 1, loadout({ equipment: { weapon: { id: SCYTHE, qty: 1 } } }, [{ id: tool, qty: 1 }, { id: 385, qty: 1 }]));
      r.ctx().setNpcHp(r.s().boss!, 50);
      r.inst().practice!('growthlings', r.ctx());
      const g = r.s().growthlings[0]!;
      let splats = 0, pruned = false;
      for (let i = 0; i < 20 && !g.dead; i++) {
        r.heal();
        r.engine.runTick(i === 0 ? [use(0, tool, g.index)] : []);
        const snap = r.engine.snapshot();
        splats += snap.hitsplats.filter((h) => h.target === `n${g.index}`).length;
        if (snap.chat.some((l) => l.text === PRUNE.message)) pruned = true;
      }
      expect([g.dead, pruned, splats], `tool ${tool}`).toEqual([true, true, 0]);
    }
    const r = start({}, 1, loadout({}, [{ id: 385, qty: 1 }]));
    r.inst().practice!('growthlings', r.ctx());
    const g = r.s().growthlings[0]!;
    const chat: string[] = [];
    for (let i = 0; i < 15; i++) {
      r.heal();
      r.engine.runTick(i === 0 ? [use(0, 385, g.index)] : []);
      chat.push(...r.engine.snapshot().chat.map((l) => l.text));
    }
    expect(g.dead).toBe(false);
    expect(chat).toContain('Nothing interesting happens.');
  });

  it('Take-axe on the Logs gives a bronze axe; with a full inventory it refuses', () => {
    expect([LOGS.id, LOGS.tile, LOGS.axe]).toEqual([32536, { x: 3228, y: 9932, plane: 0 }, 1351]);
    const take: InputPacket = { t: pt++, frameId: 0, kind: 'oploc', id: LOGS.id, x: LOGS.tile.x, y: LOGS.tile.y, op: LOGS.op };
    const r = start();
    expect((r.engine.snapshot().opLocs ?? []).map((l) => l.id)).toContain(LOGS.id);
    r.engine.runTick([take]);
    runN(r, 20);
    expect(r.engine.world.player.inventory.filter((s) => s?.id === LOGS.axe).length).toBe(1);
    const full = start({}, 1, loadout({}, Array.from({ length: 28 }, () => ({ id: 385, qty: 1 }))));
    const chat: string[] = [];
    full.engine.runTick([{ ...take, t: pt++ }]);
    for (let i = 0; i < 20; i++) {
      full.heal();
      full.engine.runTick([]);
      chat.push(...full.engine.snapshot().chat.map((l) => l.text));
    }
    expect(full.engine.world.player.inventory.some((s) => s?.id === LOGS.axe)).toBe(false);
    expect(chat).toContain(NO_ROOM);
    const has = start({}, 1, loadout({}, [{ id: 1357, qty: 1 }]));
    const said: string[] = [];
    has.engine.runTick([{ ...take, t: pt++ }]);
    for (let i = 0; i < 20; i++) {
      has.heal();
      has.engine.runTick([]);
      said.push(...has.engine.snapshot().chat.map((l) => l.text));
    }
    expect(said).toContain(LOGS.have);
    expect(has.engine.world.player.inventory.filter((s) => s?.id === LOGS.axe).length).toBe(0);
  });

  it('a hit that leaves a growthling on 1 hp gives the cut hint the next tick, once a batch', () => {
    const r = start({}, 1, scytheLoadout());
    r.ctx().setNpcHp(r.s().boss!, 50);
    r.inst().practice!('growthlings', r.ctx());
    const chat: { tick: number; text: string }[] = [];
    for (let i = 0; i < 40; i++) {
      r.heal();
      const live = r.s().growthlings.find((g) => g.hp > 1);
      r.engine.runTick(live ? [attack(live.index)] : []);
      chat.push(...r.engine.snapshot().chat.map((l) => ({ tick: l.tick, text: l.text })));
    }
    expect(r.s().growthlings.every((g) => g.hp === 1)).toBe(true);
    expect(chat.filter((l) => l.text === CUT_HINT).length).toBe(1);
  });
});

describe('Bryophyta: poison (W infobox, REC t87)', () => {
  const poisonRun = (options: Record<string, boolean | string>, lo: Loadout = loadout()) => {
    const r = start(options, 5, lo);
    const chat: string[] = [];
    let severity = 0, poisonSplats = 0;
    for (let i = 0; i < 400; i++) {
      r.heal();
      r.engine.runTick([]);
      const snap = r.engine.snapshot();
      chat.push(...snap.chat.map((l) => l.text));
      severity = Math.max(severity, r.engine.world.player.effects?.poison?.severity ?? 0);
      poisonSplats += snap.hitsplats.filter((h) => h.kind === 'poison').length;
    }
    return { chat, severity, poisonSplats };
  };

  it('an accurate earth blast can poison for 8 (severity 40) with the game line, under Protect from Magic too', () => {
    expect([POISON.damage, POISON.oneIn]).toEqual([8, 3]);
    const on = poisonRun({});
    expect(on.severity).toBe(40);
    expect(on.chat).toContain(POISON.message);
    expect(on.poisonSplats).toBeGreaterThan(0);
    const prayed = poisonRun({ quickPrayersOn: true }, loadout({ quickPrayers: ['protect_from_magic'] }));
    expect(prayed.severity).toBe(40);
  });

  it('only from an accurate cast: never a miss, melee, a growthling, or with the option off', () => {
    const off = poisonRun({ poison: false });
    expect([off.severity, off.chat.includes(POISON.message)]).toEqual([0, false]);
    const r = start();
    const hit = (accuracy: 'hit' | 'miss') => ({ source: { kind: 'npc', index: 0 } as const, style: 'magic' as const, prayed: null, accuracy, damage: 5 });
    for (let i = 0; i < 200; i++) {
      r.inst().onPlayerHit!(5, 'Growthling', r.ctx(), { ...hit('hit'), style: 'melee' });
      r.inst().onPlayerHit!(5, 'Bryophyta melee', r.ctx(), { ...hit('hit'), style: 'melee' });
      r.inst().onPlayerHit!(0, 'Bryophyta magic', r.ctx(), hit('miss'));
    }
    expect(r.engine.world.player.effects?.poison).toBeUndefined();
  });

  it('poison and venom still hurt her while growthlings are up', () => {
    const r = start({}, 1, scytheLoadout());
    const boss = r.s().boss!;
    r.ctx().setNpcHp(boss, 50);
    r.inst().practice!('growthlings', r.ctx());
    r.ctx().venomNpc(boss);
    runN(r, 31);
    expect(r.inst().shielded).toBe(true);
    expect(boss.hp).toBe(44);
  });
});

describe('Bryophyta: achievements (W Combat Achievements)', () => {
  const tick = (t: number, events: CombatEvent[], npcs: { index: number; id: number }[] = []) => ({
    tick: t, events, hitpoints: 99, prayerPoints: 99, npcs: npcs.map((n) => ({ ...n, name: '', hp: 1, dead: false })),
  });
  const run = (ticks: ReturnType<typeof tick>[]) => ({ encounterId: 'bryophyta', options: {}, ticks, durationTicks: ticks.length });
  const task = (id: string) => bryophytaAchievements.tasks.find((t) => t.id === id)!;
  const NPCS = [{ index: 0, id: NPC.bryophyta }, { index: 1, id: NPC.growthling }, { index: 2, id: NPC.growthling }, { index: 3, id: NPC.growthling }];
  const hit = (t: number, target: { kind: 'npc'; index: number } | typeof PLAYER, damage: number, label: string): CombatEvent =>
    ({ kind: 'hit', tick: t, source: PLAYER, target, style: 'typeless', damage, prayed: null, label });
  const death = (t: number, index: number): CombatEvent => ({ kind: 'death', tick: t, actor: { kind: 'npc', index } });
  const P = { kills: 1 };

  it('Preparation Is Key fails on poison damage', () => {
    expect(task('preparation_is_key').check(run([tick(0, [], NPCS)]), P)).toBe(true);
    const bad = run([tick(0, [], NPCS), tick(1, [hit(1, PLAYER, 8, 'Poison')], NPCS)]);
    expect(task('preparation_is_key').check(bad, P)).toBe(false);
    expect(task('preparation_is_key').failed!(bad)).toBeTruthy();
  });

  it('A Slow Death needs her last damage to be poison or venom', () => {
    const her = { kind: 'npc', index: 0 } as const;
    expect(task('a_slow_death').check(run([tick(1, [hit(1, her, 20, 'player'), hit(1, her, 6, 'poison'), death(1, 0)], NPCS)]), P)).toBe(true);
    expect(task('a_slow_death').check(run([tick(1, [hit(1, her, 6, 'poison'), hit(2, her, 20, 'player'), death(2, 0)], NPCS)]), P)).toBe(false);
  });

  it('Quick Cutter: the third growthling of a batch dies within 5 ticks of the first', () => {
    expect(task('quick_cutter').check(run([tick(1, [death(1, 1)], NPCS), tick(4, [death(4, 2), death(6, 3)], NPCS)]), P)).toBe(true);
    expect(task('quick_cutter').check(run([tick(1, [death(1, 1), death(4, 2), death(7, 3)], NPCS)]), P)).toBe(false);
  });
});

describe('Bryophyta: death', () => {
  it('plays 4659 and is removed 6 ticks later; the run is won', () => {
    const r = start();
    const boss = r.s().boss!;
    runN(r, 2);
    r.ctx().damageNpc(boss, 999, PLAYER);
    const died = r.s().deaths.get(boss.index)!;
    const rs = runN(r, DESPAWN.bryophyta + 1);
    expect(BRYO_SEQ.death).toBe(4659);
    expect(rs.find((x) => x.tick === died + DESPAWN.bryophyta - 1)!.status).toBe('running');
    expect(rs.find((x) => x.tick === died + DESPAWN.bryophyta)!.status).toBe('won');
  });
});

describe('Bryophyta: full fights', () => {
  it('scythe with a dragon axe swap for the growthlings: she dies and the run is won', () => {
    let batches = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = start({}, seed, scytheLoadout({ quickPrayers: ['protect_from_magic'] }));
      const rs = runN(r, 800, fightScript(r, SCYTHE, DRAGON_AXE));
      expect(rs.at(-1)!.status, `seed ${seed}`).toBe('won');
      batches += r.s().spawns.length;
      expect(r.s().growthlings.every((g) => g.dead)).toBe(true);
    }
    // Some seeds summon (1 in 5 per attack below 75%); each batch was cut down with the axe.
    expect(batches).toBeGreaterThan(0);
  });

  it('F2P rune scimitar with a rune axe: won', () => {
    const lo = loadout({ equipment: { weapon: { id: 1333, qty: 1 } }, quickPrayers: ['protect_from_magic'] }, [{ id: 1359, qty: 1 }]);
    const r = start({}, 9, lo);
    const rs = runN(r, 1500, fightScript(r, 1333, 1359));
    expect(rs.at(-1)!.status).toBe('won');
  });

  it('Invincible off, no prayer, no gear: the player dies and the run is lost', () => {
    const lo = loadout({ stats: { attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, prayer: 1, hitpoints: 10, agility: 1 } });
    const r = start({ invincible: false, quickPrayersOn: false }, 1, lo);
    const rs = runN(r, 400, () => [attack(r.s().boss!.index)], false);
    expect(rs.at(-1)!.status).toBe('lost');
  });

  it('every preset has 28 slots and a weapon', () => {
    for (const p of bryophytaEncounter.info.presets) {
      expect(p.inventory.length).toBe(28);
      expect(p.equipment.weapon).toBeDefined();
    }
  });
});

describe('Bryophyta: asset manifest', () => {
  it('holds every npc, seq, spotanim and sound the fight emits', () => {
    const m = bryophytaEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), npcs = new Set<number>();
    const r = start({}, 4, scytheLoadout());
    const script = fightScript(r, SCYTHE, DRAGON_AXE);
    r.inst().practice!('growthlings', r.ctx());
    for (let i = 0; i < 800 && r.engine.world.npcs.length > 0; i++) {
      r.heal();
      r.engine.runTick(script());
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind === 'npc') {
          if (a.actionSeq) seqs.add(a.actionSeq.seqId);
          for (const s of a.spotAnims) spots.add(s.spotAnimId);
        } else for (const s of a.spotAnims) spots.add(s.spotAnimId);
      }
      for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
      for (const a of snap.mapAnims) spots.add(a.spotAnimId);
      for (const s of snap.sounds) if (s.tile && s.tile.x === BRYO_START.x && s.tile.y === BRYO_START.y) sounds.add(s.soundId);
      for (const n of r.engine.world.npcs) {
        npcs.add(n.spawn.npcId);
        seqs.add(n.spawn.standSeq);
        seqs.add(n.spawn.walkSeq);
      }
    }
    expect(seqs.has(BRYO_SEQ.death) && seqs.has(GROWTHLING_SEQ.attack) && spots.has(SPOT.smoke)).toBe(true);
    expect(sounds.has(SPAWN_SOUND.id)).toBe(true);
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect(m.npcs).toContain(bryophytaEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(bryophytaEncounter.regions({}));
    for (const id of bryophytaEncounter.info.showcase!.seqs) expect(Object.values(BRYO_SEQ)).toContain(id);
  });
});
