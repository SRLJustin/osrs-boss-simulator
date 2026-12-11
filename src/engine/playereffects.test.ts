// Player status effects an encounter gives (docs/engine.md 17): skill levels, poison / venom and their cures, burn,
// bleed, run energy and the run lock, attack speed and delay, forced chat, prayer and spec restores, worn bonuses
// and the max hit on incoming hits.

import { describe, expect, it } from 'vitest';
import { INVENTORY_SIZE, type Encounter, type EncounterContext, type IncomingHit, type ItemStack, type Loadout, type NpcSpawn, type TickReport } from '../shared';
import { createCollisionMap } from './collision';
import { createEngine } from './engine';
import { JAD_COMBAT, loadout, pk, spawnAt, startEngine } from './enginetest';
import type { CatalogueItem } from './items/catalogue';
import { createItemTables, HAND_INDEX } from './items/table';
import { NO_ASSETS } from './state';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const s = (id: number, qty = 1): ItemStack => ({ id, qty });
const WHIP = 4151, SERPENTINE = 12931, SANFEW = 10925;
const SOFT = { ...JAD_COMBAT, hitpoints: 100000, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } };
const adjacent = (): NpcSpawn => ({ ...spawnAt(T(3011, 3010), 1, SOFT), boss: false });

type Step = (ctx: EncounterContext) => void;

/** An encounter that runs `at[tick]` in onTickStart (tick 0 = create); optional npc and modifyIncoming spy. */
function enc(at: Record<number, Step>, opts: { npc?: NpcSpawn; modify?: (h: IncomingHit) => void } = {}): Encounter {
  return {
    info: { id: 'test', name: 'test', subtitle: '', wikiUrl: '', tags: [], lobbyNpcId: 0, options: [], presets: [], practice: [] },
    regions: () => [],
    assets: () => ({}) as never,
    create(ctx) {
      ctx.placePlayer(P);
      if (opts.npc) ctx.spawnNpc(opts.npc);
      at[0]?.(ctx);
      return {
        onTickStart: (c) => at[c.now]?.(c),
        controller: () => ({
          tick: () => {},
          modifyIncoming: (_n, h) => {
            opts.modify?.(h);
            return h.damage;
          },
        }),
        status: () => 'running',
      };
    },
  };
}

const splats = (e: ReturnType<typeof startEngine>) => e.snapshot().hitsplats.filter((h) => h.target === 'p0').map((h) => [h.kind, h.value]);

/** Ticks 1..n; returns [tick, kind, value] of every player splat. */
function runSplats(e: ReturnType<typeof startEngine>, n: number, packets: (t: number) => ReturnType<typeof pk.run>[] = () => []): [number, string, number][] {
  const out: [number, string, number][] = [];
  for (let t = 1; t <= n; t++) {
    e.runTick(packets(t));
    for (const [k, v] of splats(e)) out.push([t, k as string, v as number]);
  }
  return out;
}

const item = (id: number, name: string): CatalogueItem => ({
  id, name, kind: 'potion', slot: -1, twoHanded: false, bonuses: [], speed: 0, range: 0, category: -1, specCost: 0, reqs: [], weight: 0,
  members: true, stackable: false, tradeable: true, ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [],
});
// Made-up ids: the test needs only the names (the cure rows match by base name).
const ANTIPOISON = 990001, ANTIVENOM = 990002;
function startWith(e: Encounter, l: Loadout) {
  const engine = createEngine();
  const items = createItemTables({ cacheId: 0, items: [...HAND_INDEX.items, item(ANTIPOISON, 'Antipoison(4)'), item(ANTIVENOM, 'Anti-venom(4)')] });
  engine.start({ encounter: e, options: { invincible: true }, loadout: l, collision: createCollisionMap(3000, 3000, 64, 64), items, assets: NO_ASSETS, seed: 1 });
  return engine;
}
const inv = (...ids: number[]): Loadout => {
  const l = loadout();
  const inventory = new Array<ItemStack | null>(INVENTORY_SIZE).fill(null);
  ids.forEach((id, i) => (inventory[i] = s(id)));
  return { ...l, inventory };
};

describe('setPlayerSkill', () => {
  it('drains and boosts the current level; it returns 1 toward base every 100 ticks', () => {
    const e = startEngine(enc({ 1: (c) => { c.setPlayerSkill('defence', 80); c.setPlayerSkill('strength', 110); c.setPlayerSkill('magic', -5); } }));
    e.runTick([]);
    const k = e.world.player.skills;
    expect([k.defence.current, k.strength.current, k.magic.current]).toEqual([80, 110, 0]);
    for (let t = 2; t <= 100; t++) e.runTick([]);
    expect([k.defence.current, k.strength.current, k.magic.current]).toEqual([81, 109, 1]);
  });
});

describe('poisonPlayer [W Poison "Mechanics"]', () => {
  it('a poison of 6 (severity 30) hits 6 five times 30 ticks apart, then 5', () => {
    const e = startEngine(enc({ 1: (c) => c.poisonPlayer(6) }));
    const got = runSplats(e, 31 + 30 * 5);
    expect(got.slice(0, 6)).toEqual([[31, 'poison', 6], [61, 'poison', 6], [91, 'poison', 6], [121, 'poison', 6], [151, 'poison', 6], [181, 'poison', 5]]);
    expect(e.world.player.effects?.poison?.severity).toBe(24);
  });

  it('a weaker poison does nothing; the serpentine helm keeps it off', () => {
    const e = startEngine(enc({ 1: (c) => c.poisonPlayer(6), 2: (c) => c.poisonPlayer(4) }));
    e.runTick([]);
    e.runTick([]);
    expect(e.world.player.effects?.poison).toEqual({ severity: 30, nextTick: 31 });
    const h = startEngine(enc({ 1: (c) => { c.poisonPlayer(6); c.venomPlayer(); } }), loadout({ equipment: { head: s(SERPENTINE) } }));
    h.runTick([]);
    expect(h.world.player.effects?.poison).toBeUndefined();
    expect(h.world.player.effects?.venom).toBeUndefined();
  });

  it('Sanfew serum cures it and gives 6 minutes of immunity', () => {
    const e = startWith(enc({ 1: (c) => c.poisonPlayer(6), 3: (c) => c.poisonPlayer(6), 603: (c) => c.poisonPlayer(6) }), inv(SANFEW));
    e.runTick([]);
    e.runTick([pk.inv(0, SANFEW)]);
    expect(e.world.player.effects?.poison).toBeUndefined();
    expect(e.world.player.effects?.poisonImmuneUntil).toBe(602);
    for (let t = 3; t <= 602; t++) e.runTick([]);
    expect(e.world.player.effects?.poison).toBeUndefined();
    e.runTick([]);
    expect(e.world.player.effects?.poison?.severity).toBe(30);
  });
});

describe('venomPlayer [W Venom "Venom damage", "Curing venom"]', () => {
  it('6, 8, 10 ... capped at 20, 30 ticks apart', () => {
    const l = loadout();
    const e = startEngine(enc({ 1: (c) => c.venomPlayer() }), { ...l, stats: { ...l.stats, hitpoints: 255 } });
    const got = runSplats(e, 31 + 30 * 9).filter(([, k]) => k === 'venom');
    expect(got.map(([, , v]) => v)).toEqual([6, 8, 10, 12, 14, 16, 18, 20, 20, 20]);
    expect(got.map(([t]) => t).slice(0, 3)).toEqual([31, 61, 91]);
  });

  it('an antipoison turns venom into poison at its next damage; an anti-venom cures it with immunity', () => {
    const e = startWith(enc({ 1: (c) => c.venomPlayer() }), inv(ANTIPOISON, ANTIVENOM));
    for (let t = 1; t <= 31; t++) e.runTick([]);
    expect(e.world.player.effects?.venom).toEqual({ damage: 8, nextTick: 61 });
    e.runTick([pk.inv(0, ANTIPOISON)]);
    expect(e.world.player.effects?.venom).toBeUndefined();
    expect(e.world.player.effects?.poison).toEqual({ severity: 40, nextTick: 61 });
    expect(e.world.player.effects?.poisonImmuneUntil).toBeUndefined();
    const v = startWith(enc({ 1: (c) => c.venomPlayer(), 20: (c) => c.venomPlayer() }), inv(ANTIVENOM));
    v.runTick([]);
    v.runTick([pk.inv(0, ANTIVENOM)]);
    expect(v.world.player.effects).toEqual({ poisonImmuneUntil: 1202, venomImmuneUntil: 62 });
    for (let t = 3; t <= 20; t++) v.runTick([]);
    expect(v.world.player.effects?.venom).toBeUndefined();
  });
});

describe('burnPlayer and bleedPlayer [W Burn, W Bleed]', () => {
  it('a burn stack hits 1 every 4 ticks for 40; stacks add up to 5', () => {
    const e = startEngine(enc({ 1: (c) => c.burnPlayer(1) }));
    const one = runSplats(e, 50);
    expect(one).toEqual([5, 9, 13, 17, 21, 25, 29, 33, 37, 41].map((t) => [t, 'burn', 1]));
    const f = startEngine(enc({ 1: (c) => c.burnPlayer(3), 3: (c) => c.burnPlayer(4) }));
    expect(runSplats(f, 5)).toEqual([[5, 'burn', 5]]);
  });

  it('a bleed of 3 every 3 ticks deals 15 standing and 42 running every tick', () => {
    const e = startEngine(enc({ 1: (c) => c.bleedPlayer(3, 3) }));
    const stand = runSplats(e, 20);
    expect(stand.map(([t]) => t)).toEqual([2, 5, 8, 11, 14]);
    expect(stand.reduce((a, [, , v]) => a + v, 0)).toBe(15);
    const r = startEngine(enc({ 1: (c) => c.bleedPlayer(3, 3) }));
    // Walk far away with run on: every tick of the 14 is a 2-tile step.
    const run = runSplats(r, 20, (t) => (t === 1 ? [pk.walk(3050, 3010)] : []));
    expect(run.reduce((a, [, , v]) => a + v, 0)).toBe(42);
  });
});

describe('run energy and the run lock', () => {
  it('drainRunEnergy lowers energy and turns run off at 0', () => {
    const e = startEngine(enc({ 1: (c) => c.drainRunEnergy(2500), 2: (c) => c.drainRunEnergy(99999) }));
    e.runTick([]);
    expect(e.world.player.runEnergy).toBe(10000 - 2500 + 24);
    e.runTick([]);
    expect(e.world.player.running).toBe(false);
  });

  it('setPlayerRun off with a lock refuses the toggle and walks one tile a tick, then frees it', () => {
    const e = startEngine(enc({ 1: (c) => c.setPlayerRun(false, 4) }));
    let r: TickReport = e.runTick([pk.run()]);
    expect(r.refused[0]?.reason).toBe('run is locked');
    r = e.runTick([pk.walk(3020, 3010, true)]);
    expect(e.world.player.tile.x).toBe(3011);
    e.runTick([]);
    e.runTick([]);
    e.runTick([pk.run()]);
    expect(e.world.player.running).toBe(true);
  });
});

describe('player attack timing', () => {
  const attackTicks = (e: ReturnType<typeof startEngine>, n: number): number[] => {
    const out: number[] = [];
    for (let t = 1; t <= n; t++) if (e.runTick(t === 1 ? [pk.attack(0)] : []).events.some((x) => x.kind === 'attack')) out.push(t);
    return out;
  };
  const whip = loadout({ equipment: { weapon: s(WHIP) } });

  it('attackSpeedDelta slows every attack; delayPlayerAttack pushes the next one back', () => {
    expect(attackTicks(startEngine(enc({}, { npc: adjacent() }), whip), 9)).toEqual([1, 5, 9]);
    expect(attackTicks(startEngine(enc({ 0: (c) => c.modifyPlayer({ attackSpeedDelta: 2 }) }, { npc: adjacent() }), whip), 13)).toEqual([1, 7, 13]);
    expect(attackTicks(startEngine(enc({ 2: (c) => c.delayPlayerAttack(3) }, { npc: adjacent() }), whip), 12)).toEqual([1, 8, 12]);
  });

  it('modifyIncoming sees the max hit; playerBonuses reads the worn gear', () => {
    const seen: IncomingHit[] = [];
    let strength = -1;
    const e = startEngine(enc({ 1: (c) => (strength = c.playerBonuses().strength) }, { npc: adjacent(), modify: (h) => seen.push(h) }), whip);
    const r = e.runTick([pk.attack(0)]);
    e.runTick([]);
    const max = (r.events.find((x) => x.kind === 'attack') as { maxHit: number }).maxHit;
    expect(seen[0]?.maxHit).toBe(max);
    expect(strength).toBe(82);
  });
});

describe('sayPlayer, restorePrayer, restoreSpecEnergy', () => {
  it('overhead text for 5 ticks plus a public chat line; prayer and spec capped', () => {
    const e = startEngine(enc({
      1: (c) => { c.sayPlayer('Agh!'); c.drainPrayer(50); c.restorePrayer(20); },
      2: (c) => { c.restorePrayer(500); c.restoreSpecEnergy(500); },
    }));
    e.runTick([]);
    const me = () => e.snapshot().actors.find((a) => a.key === 'p0')!;
    expect(me().overheadText).toBe('Agh!');
    expect(e.snapshot().chat).toContainEqual({ kind: 'npc', text: 'Agh!', tick: 1, speaker: 'You' });
    expect(e.world.player.prayerPoints).toBe(69);
    e.runTick([]);
    expect(e.world.player.prayerPoints).toBe(99);
    expect(e.world.player.specEnergy).toBe(1000);
    for (let t = 3; t <= 6; t++) e.runTick([]);
    expect(me().overheadText).toBe('Agh!');
    e.runTick([]);
    expect(me().overheadText).toBeUndefined();
  });

  it('a fight that uses none of it keeps the player record free of effect keys (replay hashes unchanged)', () => {
    const e = startEngine(enc({}, { npc: adjacent() }), loadout({ equipment: { weapon: s(WHIP) } }));
    for (let t = 1; t <= 40; t++) e.runTick(t === 1 ? [pk.attack(0)] : []);
    expect(Object.keys(e.world.player)).not.toContain('effects');
    expect(Object.keys(e.world.player)).not.toContain('overheadText');
  });
});
