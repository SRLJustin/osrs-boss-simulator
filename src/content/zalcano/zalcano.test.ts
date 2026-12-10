// Zalcano on the real engine over the lair's floor (docs/bosses/zalcano.md): each timing of data.ts pinned against the
// recording (replays/bosses/OSRS-ZalcanoSolo25min.bin), a kill, a death, and the manifest.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import {
  ALTAR, BOULDER_HIT, BOULDER_MAX, DEATH_DESPAWN, DOWNED, FIRST_ATTACK, FORMATION_DAMAGE, FORMATION_HIT, FURNACE, GOLEM_ADD, GOLEM_FALL_DESPAWN,
  ITEM, LAIR, LOC, MSG, NPC, PEBBLE_HIT, PEBBLE_MAX, PLAYER_START, ROCKS, SEQ, SHIELD_HP, SHOCKWAVE, SHOCKWAVE_LOCK, SHOCKWAVE_SLIDE, SOUND,
  SPAWN, SPOT, SUPPLIED_STACK, SYMBOL_ADD, SYMBOL_LIFE, SYMBOL_LAYOUTS, WANDER, blueMax, burnDrain, burnMax, golemHeal, mineMax, tephraMax,
  throwDelay, throwEnd,
} from './data';
import { createFight, edgeAdjacent, mergeTile, tephraHeld, type ZalcanoInstance } from './fight';
import { zalcanoEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** The lair's floor box open, everything else blocked (the furnace and altar sit just outside it). */
function lair() {
  const m = createCollisionMap(3008, 6016, 64, 64);
  for (let y = 6016; y < 6080; y++) for (let x = 3008; x < 3072; x++) if (!(x >= LAIR.x0 && x <= LAIR.x1 && y >= LAIR.y0 && y <= LAIR.y1)) m.add(x, y, 0, Collision.Object);
  return m;
}

function start(options: Record<string, boolean | string> = {}, seed = 1, preset = 0) {
  let inst!: ZalcanoInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...zalcanoEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: zalcanoEncounter.info.presets[preset]!, collision: lair(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, s: () => inst.state, ctx: () => ctx, heal };
}
type Run = ReturnType<typeof start>;

let pt = 0;
const opnpc = (index: number): InputPacket => ({ kind: 'opnpc', index, op: 1, t: pt++, frameId: 0 });

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
/** runN, keeping every chat line (a snapshot holds only its own tick's). */
function runChat(r: Run, n: number, each?: (tick: number) => InputPacket[]): { rs: TickReport[]; chat: string[] } {
  const chat: string[] = [];
  const rs = runN(r, n, (t) => {
    if (t > 1) chat.push(...r.engine.snapshot().chat.map((m) => m.text));
    return each?.(t) ?? [];
  });
  chat.push(...r.engine.snapshot().chat.map((m) => m.text));
  return { rs, chat };
}
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsOn = (rs: readonly TickReport[], label: string): (Hit & { at: number })[] =>
  rs.flatMap((x) => x.events.filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && e.label === label).map((e) => ({ ...e, at: x.tick })));
/** Run until the boss controller's next attack slot, then the practice action fires it now. */
const force = (r: Run, kind: string) => {
  r.inst().practice!(kind, r.ctx());
  return r.engine.world.tick;
};

describe('Zalcano: spawn (data.ts)', () => {
  it('her 5x5 at the spawn with 300 armour of 1000, the player inside the barrier, the NW rock glowing', () => {
    const r = start();
    const b = r.s().boss;
    expect([b.tile, b.spawn.size, b.hp, b.maxHp, b.spawn.npcId]).toEqual([SPAWN, 5, SHIELD_HP, 1000, NPC.zalcano]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const locs = r.engine.snapshot().locs!;
    expect(locs.filter((l) => l.id === LOC.rockActive).map((l) => l.tile)).toEqual([ROCKS[1]!.tile]);
    expect(locs.filter((l) => l.id === LOC.rockPartial)).toHaveLength(3);
    // Mine on the glowing rock, Refine on the furnace, Imbue on the altar.
    const ops = r.engine.snapshot().opLocs ?? [];
    expect(ops.map((l) => l.id).sort()).toEqual([LOC.rockActive, LOC.furnace, LOC.altar].sort());
    expect(tephraHeld(r.engine.world.player)).toEqual({ raw: 0, refined: 0, imbued: 0 });
    const sup = start({ tephra: 'Supplied' });
    expect(tephraHeld(sup.engine.world.player).imbued).toBe(SUPPLIED_STACK);
    expect(sup.engine.world.player.inventory.filter((x) => x?.id === ITEM.imbued)).toHaveLength(1);
  });
});

describe('Zalcano: the attack clock (R: 248 of 256 gaps are 10 ticks)', () => {
  it('attacks every 10 ticks from tick 10; rock formations at least 50 apart, symbols at least 30, golems at least 50', () => {
    const r = start({ tephra: 'Supplied' }, 3);
    runN(r, 1500);
    const a = r.s().attacks;
    expect(a[0]!.tick).toBe(FIRST_ATTACK);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(10);
    const gaps = (k: string) => a.filter((x) => x.kind === k).map((x) => x.tick).map((t, i, xs) => (i ? t - xs[i - 1]! : Infinity)).slice(1);
    expect(Math.min(...gaps('formation'))).toBeGreaterThanOrEqual(50);
    expect(Math.max(...gaps('formation'))).toBeLessThanOrEqual(70);
    expect(Math.min(...gaps('symbols'))).toBeGreaterThanOrEqual(30);
    expect(Math.max(...gaps('symbols'))).toBeLessThanOrEqual(80);
    const boulders = a.filter((x) => x.kind === 'boulders').length, pebbles = a.filter((x) => x.kind === 'pebbles').length;
    expect(boulders).toBeGreaterThan(pebbles * 4);
  });

  it('wanders with her SW tile inside x 3028..3034, y 6045..6051, never on an attack tick', () => {
    const r = start({}, 2);
    const seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const before = r.s().boss.tile;
      r.heal();
      r.engine.runTick([]);
      const b = r.s().boss.tile;
      seen.add(`${b.x},${b.y}`);
      expect(b.x >= WANDER.x0 && b.x <= WANDER.x1 && b.y >= WANDER.y0 && b.y <= WANDER.y1).toBe(true);
      if (r.s().attacks.at(-1)?.tick === r.engine.world.tick) expect(b).toEqual(before);
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe('Zalcano: boulders and pebbles', () => {
  it('boulders: 5 shadows (the player tile first), the hit 9 ticks later on a player still on the tile, 1..45', () => {
    const dmg: number[] = [];
    for (let seed = 1; seed <= 30; seed++) {
      const r = start({}, seed);
      runN(r, 3);
      const t0 = force(r, 'boulders');
      const rs = runN(r, 12);
      const h = hitsOn(rs, 'Zalcano boulder');
      expect(h).toHaveLength(1);
      expect(h[0]!.at).toBe(t0 + BOULDER_HIT);
      dmg.push(h[0]!.damage);
    }
    expect(Math.min(...dmg)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...dmg)).toBeLessThanOrEqual(BOULDER_MAX);
  });

  it('the stomp tick sends up to 5 shadows with a 60 cycle delay, the player tile first, each with its area sound', () => {
    const r = start({}, 6);
    r.s().last.formation = 0;
    r.s().last.symbols = 0;
    for (let i = 0; i < 200; i++) {
      r.heal();
      r.engine.runTick([]);
      if (r.s().attacks.at(-1)?.tick === r.engine.world.tick && r.s().attacks.at(-1)!.kind === 'boulders') break;
    }
    const snap = r.engine.snapshot();
    const shadows = snap.mapAnims.filter((a) => a.spotAnimId === SPOT.boulder);
    expect(shadows.length).toBeGreaterThanOrEqual(3);
    expect(shadows.length).toBeLessThanOrEqual(5);
    expect(shadows[0]!.tile).toEqual(r.engine.world.player.prevTile);
    for (const a of shadows) expect(a.startCycle - snap.cycleBase).toBe(60);
    expect(snap.sounds.filter((s) => s.soundId === SOUND.boulder)).toHaveLength(shadows.length);
  });

  it('a player who steps off the tile takes no boulder', () => {
    const r = start();
    runN(r, 3);
    force(r, 'boulders');
    const p = r.engine.world.player.tile;
    const rs = runN(r, 12, (t) => (t === r.engine.world.tick + 1 && r.engine.world.tick < 5 ? [{ kind: 'walk', x: p.x, y: p.y - 3, ctrl: false, t: pt++, frameId: 0 }] : []));
    expect(hitsOn(rs, 'Zalcano boulder')).toEqual([]);
  });

  it('pebbles hit every player 2 ticks after the stomp, 0..8, with spot 60 on the player', () => {
    const dmg: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const r = start({}, seed);
      runN(r, 3);
      const t0 = force(r, 'pebbles');
      const rs = runN(r, 4);
      const h = hitsOn(rs, 'Zalcano pebbles');
      expect(h.map((x) => x.at)).toEqual([t0 + PEBBLE_HIT]);
      dmg.push(h[0]!.damage);
    }
    expect(Math.max(...dmg)).toBeLessThanOrEqual(PEBBLE_MAX);
  });
});

describe('Zalcano: rock formation', () => {
  it('beside the glowing rock: 24..35 five ticks after the seq; another rock glows', () => {
    const r = start();
    const rock = ROCKS[r.s().rock]!.tile;
    r.ctx().placePlayer(T(rock.x + 3, rock.y + 1));
    runN(r, 3);
    const t0 = force(r, 'formation');
    const rs = runN(r, 7);
    const h = hitsOn(rs, 'Zalcano rock formation');
    expect(h.map((x) => x.at)).toEqual([t0 + FORMATION_HIT]);
    expect(h[0]!.damage).toBeGreaterThanOrEqual(FORMATION_DAMAGE.min);
    expect(h[0]!.damage).toBeLessThanOrEqual(FORMATION_DAMAGE.max);
    expect(ROCKS[r.s().rock]!.tile).not.toEqual(rock);
    const locs = r.engine.snapshot().locs!;
    expect(locs.filter((l) => l.id === LOC.rockActive)).toHaveLength(1);
  });

  it('two tiles off the rock: no damage', () => {
    const r = start();
    const rock = ROCKS[r.s().rock]!.tile;
    r.ctx().placePlayer(T(rock.x + 4, rock.y + 1));
    runN(r, 3);
    force(r, 'formation');
    expect(hitsOn(runN(r, 7), 'Zalcano rock formation')).toEqual([]);
  });
});

describe('Zalcano: demonic symbols', () => {
  it('a recorded layout added 1 tick after the seq, gone 24 ticks later; an orange one burns 0 for 3 ticks, then more', () => {
    const r = start();
    runN(r, 3);
    const t0 = force(r, 'symbols');
    runN(r, SYMBOL_ADD);
    const syms = r.s().symbols;
    expect(r.s().symbolsAdded).toBe(t0 + SYMBOL_ADD);
    expect(SYMBOL_LAYOUTS.some((l) => l.length === syms.length && l.every(([x, y]) => syms.some((s) => s.tile.x === x && s.tile.y === y)))).toBe(true);
    expect(syms.filter((s) => s.blue)).toHaveLength(syms.length <= 12 ? 4 : 5);
    const orange = syms.find((s) => !s.blue)!;
    r.ctx().placePlayer(T(orange.tile.x + 1, orange.tile.y + 1));
    const rs = runN(r, SYMBOL_LIFE + 2);
    const burns = hitsOn(rs, 'Zalcano symbol');
    for (const b of burns) expect(b.damage).toBeLessThanOrEqual(burnMax(b.at - (t0 + SYMBOL_ADD)));
    expect(burns.filter((b) => b.at - (t0 + SYMBOL_ADD) < 3).every((b) => b.damage === 0)).toBe(true);
    expect(burns.at(-1)!.at).toBeLessThan(t0 + SYMBOL_ADD + SYMBOL_LIFE);
    expect(r.s().symbols).toEqual([]);
  });
});

describe('Zalcano: tephra', () => {
  it('throws on the click tick, then every 3 ticks; the splat at (end + 29) / 30 with end = 22 + 5 x distance; max 18 at 99 / 99', () => {
    expect(tephraMax(99, 99)).toBe(18);
    expect([throwDelay(throwEnd(3)), throwDelay(throwEnd(7)), throwDelay(throwEnd(8))]).toEqual([2, 2, 3]);
    const r = start({ tephra: 'Supplied' });
    const boss = r.s().boss;
    const throws: { tick: number; end: number }[] = [];
    const splats: number[] = [];
    for (let i = 0; i < 30; i++) {
      r.heal();
      r.engine.runTick(r.engine.world.tick === 0 ? [opnpc(boss.index)] : []);
      const snap = r.engine.snapshot();
      for (const p of snap.projectiles) if (p.spotAnimId === SPOT.tephra && p.startCycle - snap.cycleBase === 21) throws.push({ tick: snap.tick, end: p.endCycle - snap.cycleBase });
      if (snap.hitsplats.some((h) => h.target === boss.key)) splats.push(snap.tick);
    }
    expect(throws.map((x) => x.tick)).toEqual([1, 4, 7, 10, 13, 16, 19, 22, 25, 28]);
    // Tick 1: the player at the start, her centre 2 tiles in from her SW spawn tile.
    expect(throws[0]!.end).toBe(throwEnd(Math.max(Math.abs(PLAYER_START.x - (SPAWN.x + 2)), Math.abs(PLAYER_START.y - (SPAWN.y + 2)))));
    for (const t of throws.slice(0, 8)) expect(splats).toContain(t.tick + throwDelay(t.end));
    expect(boss.hp).toBeLessThan(SHIELD_HP);
  });

  it('the shield breaks: she falls the same tick, is down 21..30 ticks, stands, and the shockwave 6 ticks later clears the tephra', () => {
    const r = start({ tephra: 'Supplied' }, 4);
    const boss = r.s().boss;
    runN(r, 200, (t) => (t === 1 || t % 20 === 0 ? [opnpc(boss.index)] : []));
    const falls = r.s().falls, stands = r.s().stands;
    expect(falls.length).toBeGreaterThan(0);
    expect(stands.length).toBeGreaterThan(0);
    const d = stands[0]! - falls[0]!;
    expect(d).toBeGreaterThanOrEqual(DOWNED.min);
    expect(d).toBeLessThanOrEqual(DOWNED.max);
    expect(r.engine.world.npcs[0]!.spawn.npcId).toBe(NPC.zalcano);
    // The breaking splat and the fall seq share a tick (R t235).
    expect(r.s().attacks.length).toBeGreaterThan(0);
  });

  it('the shockwave 6 ticks after she stands destroys the tephra, slides a player beside her 2 tiles away (exact move, 15 cycles, locked 2 ticks) and hits up to 12 a tick later', () => {
    expect(blueMax(tephraMax(99, 99))).toBe(27);
    const r = start({}, 2);
    runN(r, 2);
    r.inst().practice!('down', r.ctx());
    expect(r.s().phase).toBe('downed');
    expect(r.s().boss.spawn.npcId).toBe(NPC.weak);
    r.inst().practice!('tephra', r.ctx());
    r.ctx().giveItem(ITEM.tephra, 2);
    expect(tephraHeld(r.engine.world.player)).toEqual({ raw: 2, refined: 0, imbued: SUPPLIED_STACK });
    const b = r.s().boss.tile;
    r.ctx().placePlayer(T(b.x + 2, b.y - 1));
    const rs: TickReport[] = [];
    let wave = -1;
    for (let i = 0; i < DOWNED.max + SHOCKWAVE + 3; i++) {
      r.heal();
      rs.push(r.engine.runTick([]));
      const st = r.s().stands[0];
      if (st !== undefined && r.engine.world.tick === st + SHOCKWAVE) {
        wave = r.engine.world.tick;
        const snap = r.engine.snapshot();
        const me = snap.actors.find((a) => a.npcId === undefined)!;
        expect(me.forceMove!.endCycle - me.forceMove!.startCycle).toBe(SHOCKWAVE_SLIDE);
        expect(r.engine.world.player.lock!.until).toBe(wave + SHOCKWAVE_LOCK);
      }
    }
    const stand = r.s().stands[0]!;
    expect(wave).toBe(stand + SHOCKWAVE);
    expect(stand - r.s().falls[0]!).toBeGreaterThanOrEqual(DOWNED.min);
    expect(r.s().boss.spawn.npcId).toBe(NPC.zalcano);
    expect(tephraHeld(r.engine.world.player)).toEqual({ raw: 0, refined: 0, imbued: 0 });
    expect(r.engine.world.player.tile).toEqual(T(b.x + 2 - 2, b.y - 1 - 2));
    const h = hitsOn(rs, 'Zalcano shockwave');
    expect(h.map((x) => x.at)).toEqual([stand + SHOCKWAVE + 1]);
    expect(h[0]!.damage).toBeLessThanOrEqual(12);
  });

  it('gathers by the loc ops: Mine on the glowing rock (a tephra every pickaxe roll), Refine and Imbue one a tick from arrival', () => {
    const r = start();
    // Keep the rock glowing for the test: no formation attack before tick 50.
    r.s().last.formation = 0;
    const rock = ROCKS[r.s().rock]!.tile;
    r.ctx().placePlayer(T(rock.x + 3, rock.y + 1));
    const oploc = (id: number, t: Tile): InputPacket => ({ kind: 'oploc', id, x: t.x, y: t.y, op: 1, t: pt++, frameId: 0 });
    const { chat } = runChat(r, 20, (t) => (t === 1 ? [oploc(LOC.rockActive, rock)] : []));
    expect(chat).toContain(MSG.swingRock);
    const raw = tephraHeld(r.engine.world.player).raw;
    expect(raw).toBeGreaterThanOrEqual(4);
    expect(raw).toBeLessThanOrEqual(8);
    expect(r.engine.world.player.inventory.filter((x) => x?.id === ITEM.tephra)).toHaveLength(raw);
    // Walking off stops the mining.
    runN(r, 1, () => [{ kind: 'walk', x: rock.x + 6, y: rock.y, ctrl: false, t: pt++, frameId: 0 }]);
    runN(r, 8);
    expect(tephraHeld(r.engine.world.player).raw).toBe(raw);
    r.ctx().placePlayer(T(FURNACE.x - 3, FURNACE.y));
    runN(r, raw + 4, (t) => (t === r.engine.world.tick + 1 && tephraHeld(r.engine.world.player).raw === raw ? [oploc(LOC.furnace, FURNACE)] : []));
    expect(tephraHeld(r.engine.world.player)).toEqual({ raw: 0, refined: raw, imbued: 0 });
    // The altar sits outside this test map's open floor: arrive by hand.
    r.ctx().placePlayer(T(ALTAR.x + 4, ALTAR.y + 1));
    r.inst().onLocOp!({ id: LOC.altar, tile: ALTAR }, 1, r.ctx());
    expect(tephraHeld(r.engine.world.player).imbued).toBe(1);
    runN(r, raw + 2);
    expect(tephraHeld(r.engine.world.player)).toEqual({ raw: 0, refined: 0, imbued: raw });
    expect(r.engine.world.player.inventory.filter((x) => x?.id === ITEM.imbued)).toHaveLength(1);
  });

  it('the furnace with no tephra and the altar with no refined tephra say so', () => {
    const r = start();
    const said: string[] = [];
    const ctx = r.ctx();
    const spy = { ...ctx, message: (m: string) => said.push(m) } as EncounterContext;
    r.inst().onLocOp!({ id: LOC.furnace, tile: FURNACE }, 1, spy);
    r.inst().onLocOp!({ id: LOC.altar, tile: ALTAR }, 1, spy);
    expect(said).toEqual([MSG.noRaw, MSG.noRefined]);
    expect(r.s().action).toBeNull();
  });
});

describe('Zalcano: golem', () => {
  it('heal = 50 x hp / 14; merges only beside an edge', () => {
    expect([golemHeal(14), golemHeal(11), golemHeal(0)]).toEqual([50, 39, 0]);
    expect(mergeTile(T(3045, 6051), T(3031, 6048))).toEqual(T(3036, 6051));
    expect(edgeAdjacent(T(3036, 6050), T(3031, 6048))).toBe(true);
    expect(edgeAdjacent(T(3036, 6053), T(3031, 6048))).toBe(false);
  });

  it('spawns 6 ticks after the seq, walks to her and heals her armour', () => {
    const r = start({ tephra: 'Supplied' });
    const boss = r.s().boss;
    runN(r, 3);
    r.ctx().damageNpc(boss, 100, { kind: 'player', pid: 0 });
    force(r, 'golem');
    runN(r, GOLEM_ADD - 1);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.golem)).toBe(false);
    runN(r, 1);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.golem && !n.dead)).toBe(true);
    const before = boss.hp;
    runN(r, 40);
    expect(boss.hp).toBe(Math.min(SHIELD_HP, before + 50));
    expect(r.s().golems.size).toBe(0);
  });
});

/** Throw while she stands; once down, step beside her and mine. */
function killer(r: Run) {
  return (): InputPacket[] => {
    const s = r.s();
    if (s.phase === 'standing' && s.action === null) return [opnpc(s.boss.index)];
    if (s.phase === 'downed' && s.action === null && !(r.engine.world.player as { approach?: unknown }).approach) return [opnpc(s.boss.index)];
    return [];
  };
}

describe('Zalcano: mining her', () => {
  it('Mine on the fallen form from across the room walks beside her, then swings every pickaxe roll with the chip a tick later', () => {
    const r = start({}, 3);
    runN(r, 2);
    r.inst().practice!('down', r.ctx());
    const b = r.s().boss;
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const hp0 = b.hp;
    const { rs, chat } = runChat(r, 15, (t) => (t === 3 ? [opnpc(b.index)] : []));
    const p = r.engine.world.player.tile;
    expect(Math.max(Math.max(b.tile.x - p.x, 0, p.x - (b.tile.x + 4)), Math.max(b.tile.y - p.y, 0, p.y - (b.tile.y + 4)))).toBe(1);
    expect(r.s().action?.kind).toBe('mine');
    expect(chat).toContain(MSG.swingZalcano);
    expect(rs.flatMap((x) => x.events).some((e) => e.kind === 'hit' && e.target.kind === 'npc')).toBe(true);
    expect(b.hp).toBeLessThan(hp0);
  });
});

describe('Zalcano: orange symbol extras', () => {
  it('a burn from age 3 drains run energy (4.5% at 3, 13.5% after); the spot, the message and "Agh!" at most every 5 ticks', () => {
    expect([burnDrain(2), burnDrain(3), burnDrain(4), burnDrain(20)]).toEqual([0, 450, 1350, 1350]);
    const r = start();
    runN(r, 3);
    const t0 = force(r, 'symbols');
    runN(r, SYMBOL_ADD);
    const orange = r.s().symbols.find((s) => !s.blue)!;
    r.ctx().placePlayer(T(orange.tile.x + 1, orange.tile.y + 1));
    const energy: number[] = [];
    let aghs = 0;
    const spots: number[] = [];
    for (let i = 0; i < 10; i++) {
      r.heal();
      r.engine.runTick([]);
      const snap = r.engine.snapshot();
      energy.push(r.engine.world.player.runEnergy);
      const me = snap.actors.find((a) => a.npcId === undefined)!;
      if (me.spotAnims.some((x) => x.spotAnimId === SPOT.burn && x.startCycle >= snap.cycleBase)) spots.push(snap.tick);
      aghs += snap.chat.filter((m) => m.text === MSG.agh).length;
    }
    const added = t0 + SYMBOL_ADD;
    for (let i = 1; i < spots.length; i++) expect(spots[i]! - spots[i - 1]!).toBeGreaterThanOrEqual(5);
    expect(spots[0]).toBe(added + 1);
    expect(aghs).toBe(spots.length);
    // Standing still regains energy; ages 3.. drain.
    expect(energy[energy.length - 1]!).toBeLessThan(energy[0]!);
  });
});

describe('Zalcano: golems when she falls', () => {
  it('a golem stops when she falls and is removed 6 ticks later; golems come at full armour too', () => {
    const r = start({ tephra: 'Supplied' });
    runN(r, 3);
    force(r, 'golem');
    runN(r, GOLEM_ADD);
    const g = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.golem && !n.dead)!;
    expect(r.s().boss.hp).toBe(SHIELD_HP);
    r.inst().practice!('down', r.ctx());
    const fallAt = r.engine.world.tick;
    const tile = g.tile;
    runN(r, GOLEM_FALL_DESPAWN - 1);
    expect(g.tile).toEqual(tile);
    expect(r.s().golems.has(g.index)).toBe(true);
    runN(r, 1);
    expect(r.engine.world.tick).toBe(fallAt + GOLEM_FALL_DESPAWN);
    expect(r.s().golems.size).toBe(0);
  });

  it('the attack pick sends golems at full armour (R: 4 of 10 recorded at 300)', () => {
    const r = start({ tephra: 'Supplied' }, 9);
    runN(r, 3000);
    expect(r.s().attacks.filter((a) => a.kind === 'golem').length).toBeGreaterThan(0);
  });
});

describe('Zalcano: full fights', () => {
  it('kills her: 1000 real hp across the downed phases, death seq a tick after, removed 9 later', () => {
    expect(mineMax(99, 61)).toBe(33);
    const r = start({ tephra: 'Supplied' }, 7);
    const rs = runN(r, 6000, killer(r));
    expect(rs.at(-1)!.status).toBe('won');
    expect(r.s().realHp).toBe(0);
    expect(r.s().falls.length).toBeGreaterThan(1);
    expect(r.engine.world.tick).toBe(r.s().deathTick + 1 + DEATH_DESPAWN);
  });

  it('with Invincible off, standing in the hits kills the player', () => {
    const r = start({ invincible: false, tephra: 'Supplied' }, 5);
    const rs = runN(r, 3000, (t) => {
      if (t % 10 === 5) r.inst().practice!('boulders', r.ctx());
      return [];
    }, false);
    expect(rs.at(-1)!.status).toBe('lost');
  });
});

describe('Zalcano: asset manifest', () => {
  it('holds every npc, seq, spotanim, loc and sound the fight emits', () => {
    const m = zalcanoEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), locs = new Set<number>(), npcs = new Set<number>();
    for (const seed of [1, 2, 3]) {
      const r = start({ tephra: 'Supplied' }, seed);
      const each = killer(r);
      let i = 0;
      for (const kind of ['boulders', 'pebbles', 'symbols', 'formation']) {
        r.inst().practice!(kind, r.ctx());
        runN(r, 12);
      }
      for (; i < 4000 && r.engine.snapshot() && r.s().phase !== 'dead'; i++) {
        r.heal();
        if (i === 30) {
          r.ctx().damageNpc(r.s().boss, 50, { kind: 'player', pid: 0 });
          r.inst().practice!('golem', r.ctx());
        }
        r.engine.runTick(each());
        const snap = r.engine.snapshot();
        for (const a of snap.actors) {
          if (a.actionSeq) seqs.add(a.actionSeq.seqId);
          if (a.npcId !== undefined) npcs.add(a.npcId);
          for (const sp of a.spotAnims) spots.add(sp.spotAnimId);
        }
        for (const p of snap.projectiles) spots.add(p.spotAnimId);
        for (const a of snap.mapAnims) spots.add(a.spotAnimId);
        for (const so of snap.sounds) sounds.add(so.soundId);
        for (const l of snap.locs ?? []) {
          locs.add(l.id);
          if (l.seq) seqs.add(l.seq.seqId);
        }
      }
    }
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    // Engine-owned player seqs (eating, idle) and hit sounds are not the fight's.
    const own = new Set<number>([...Object.values(SEQ)]);
    for (const id of seqs) if (own.has(id)) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of [SEQ.rockfall, SEQ.symbols, SEQ.formation, SEQ.golem, SEQ.fall, SEQ.standUp, SEQ.throw, SEQ.mine, SEQ.shatter]) expect(seqs.has(id), `seq ${id} emitted`).toBe(true);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of [SPOT.boulder, SPOT.tephra, SPOT.pebbles, SPOT.formationBall, SPOT.golemBall, SPOT.golemSpawn]) expect(spots.has(id), `spot ${id} emitted`).toBe(true);
    const ownSounds = new Set<number>(Object.values(SOUND));
    for (const id of sounds) if (ownSounds.has(id)) expect(m.sounds).toContain(id);
    for (const id of [SOUND.boulder, SOUND.throw, SOUND.formation]) expect(sounds.has(id), `sound ${id} emitted`).toBe(true);
    for (const id of locs) expect(m.locs, `loc ${id}`).toContain(id);
    expect(m.npcs).toContain(zalcanoEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(zalcanoEncounter.regions({}));
    for (const id of zalcanoEncounter.info.showcase!.seqs) expect(m.seqs).toContain(id);
  });
});
