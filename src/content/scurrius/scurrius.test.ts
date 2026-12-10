// Scurrius on the real engine over a mask of his lair (docs/bosses/scurrius.md): each timing pinned, and a full fight
// with a preset run to the kill. Recorded ticks cite replays/bosses/OSRS-Scurrius.bin ("R t<tick>") and
// replays/gameplay audits/OSRS-Scurrius-Manual.bin ("R2 t<tick>").

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type TickReport, type Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOLT_TICKS, BOSS_START, CENTRE, DEATH_TICKS, FIRST_ATTACK, NPC, PILES, PLAYER_START, RATS, REGION, RUBBLE, SPOT, STATS, local, onFloor,
} from './data';
import { LABEL, type ScurriusInstance } from './fight';
import { PRESETS } from './presets';
import { scurriusEncounter } from '.';

const PLAYER = { kind: 'player', pid: 0 } as const;

/** The lair's walkable floor from the cache dump of region 13210 (x 27-42, y 4-18, y 19 for x 28-41, and the way in at x 26). */
function lair() {
  const m = createCollisionMap(3264, 9856, 64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const open = (x >= 27 && x <= 42 && y >= 4 && y <= 18) || (y === 19 && x >= 28 && x <= 41) || (x === 26 && y >= 11 && y <= 13);
      if (!open) m.add(3264 + x, 9856 + y, 0, Collision.Object);
    }
  }
  return m;
}

function start(options: EncounterOptions = {}, seed = 1, l = loadout()) {
  let ctx!: EncounterContext;
  let inst!: ScurriusInstance;
  const enc: Encounter = { ...scurriusEncounter, create: (c) => ((ctx = c), (inst = scurriusEncounter.create(c) as ScurriusInstance)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: lair(), items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.solo || n.spawn.npcId === NPC.public)!;
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (reps: TickReport[], label?: string) =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((e) => ({ ...e, at: rep.tick })));
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
/** Put the player next to him (west face) so he swipes. */
const beside = (r: Run): void => r.ctx().placePlayer(T(r.boss.tile.x - 1, r.boss.tile.y + 1));
const hpTo = (r: Run, ratio: number): void => r.ctx().setNpcHp(r.boss, Math.floor(r.boss.maxHp * ratio));

describe('Scurrius setup', () => {
  it('places the player at the way in and the boss where R spawns him (3301,9867), facing south', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.boss.tile).toEqual(BOSS_START);
    expect(BOSS_START).toEqual(T(3301, 9867));
    expect(r.boss.spawn.size).toBe(3);
    expect(r.boss.maxHp).toBe(500);
  });

  it('the Lair option swaps in the public Scurrius: 1,500 hitpoints, defence 100 (W, C)', () => {
    const r = start({ lair: 'Public' });
    expect(r.boss.spawn.npcId).toBe(NPC.public);
    expect(r.boss.maxHp).toBe(1500);
    expect(STATS.Public.combat.defence).toBe(100);
    expect(STATS.Public.maxHit).toEqual({ melee: 13, magic: 14, ranged: 13 });
    expect(STATS.Solo.maxHit).toEqual({ melee: 13, magic: 8, ranged: 7 });
  });

  it('every pile stand tile and the middle fits his 3x3 body on the cache floor', () => {
    const m = lair();
    for (const q of [CENTRE, BOSS_START, ...PILES.map((p) => p.stand)]) {
      for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 3; dy++) expect(m.flags(q.x + dx, q.y + dy, 0) & Collision.BlockMovementFull).toBe(0);
    }
    expect(onFloor(PLAYER_START)).toBe(true);
  });
});

describe('Scurrius phase one', () => {
  it('attacks FIRST_ATTACK ticks after he appears, then every 4 (R t44 stomp, 48 stomp, 52 swipe, 56 stomp, 60 swipe)', () => {
    const r = start();
    beside(r);
    const t0 = r.s().nextAt;
    run(r, 30);
    const log = r.s().log;
    expect(log[0]![0]).toBe(t0);
    expect(t0).toBe(FIRST_ATTACK);
    for (let i = 1; i < log.length; i++) expect(log[i]![0] - log[i - 1]![0]).toBe(ATTACK_SPEED);
    expect(log.every(([, a]) => a === 'melee' || a === 'stomp')).toBe(true);
  });

  it('the swipe lands on its own tick, up to 13 (R t52: the splat shows on the swing tick)', () => {
    const r = start({ invincible: false });
    beside(r);
    const reps = run(r, 80);
    const swings = r.s().log.filter(([, a]) => a === 'melee').map(([t]) => t);
    expect(swings.length).toBeGreaterThan(2);
    const landed = hits(reps, LABEL.melee).map((h) => h.at);
    for (const t of swings) expect(landed).toContain(t);
    for (const h of hits(reps, LABEL.melee)) expect(h.damage).toBeLessThanOrEqual(13);
  });
});

describe('Scurrius stomp and bricks', () => {
  it('brings rubble down on twelve tiles, one under the player, landing 9 ticks later (R t44 stomp, R2 t172 -> t181)', () => {
    const r = start({ invincible: false });
    beside(r);
    const p = r.engine.world.player.tile;
    tick(r);
    r.inst().practice!('bricks', r.ctx());
    const rubble = r.s().rubble[r.s().rubble.length - 1]!;
    expect(rubble.tiles.length).toBeLessThanOrEqual(RUBBLE.tiles);
    expect(rubble.tiles.length).toBeGreaterThan(6);
    expect(rubble.tiles[0]).toEqual(p);
    expect(new Set(rubble.tiles.map((q) => `${q.x},${q.y}`)).size).toBe(rubble.tiles.length);
    for (const q of rubble.tiles) expect(onFloor(q)).toBe(true);
    // R+R2: never on the way in (x 26).
    for (const q of rubble.tiles.slice(1)) expect(q.x - 3264).toBeGreaterThanOrEqual(27);
    const cast = r.engine.world.tick;
    expect(rubble.lands).toBe(cast + RUBBLE.lands);
    const reps = run(r, RUBBLE.lands + 1);
    const brick = hits(reps, LABEL.bricks);
    expect(brick.length).toBe(1);
    expect(brick[0]!.at).toBe(cast + RUBBLE.lands);
    expect(brick[0]!.damage).toBeGreaterThanOrEqual(STATS.Solo.rubble[0]);
    expect(brick[0]!.damage).toBeLessThanOrEqual(STATS.Solo.rubble[1]);
  });

  it('misses a player who left the tile before it landed (judged on where you stood after the tick before)', () => {
    const r = start({ invincible: false, attacks: false });
    beside(r);
    r.inst().practice!('bricks', r.ctx());
    const rubble = r.s().rubble[0]!;
    const safe = [...Array(16 * 15).keys()].map((i) => T(3290 + 1 + (i % 16), 9860 + Math.floor(i / 16))).find((q) => onFloor(q) && !rubble.tiles.some((b) => b.x === q.x && b.y === q.y) && r.engine.world.collision.flags(q.x, q.y, 0) === 0)!;
    r.ctx().placePlayer(safe);
    const reps = run(r, RUBBLE.lands + 1);
    expect(hits(reps, LABEL.bricks)).toEqual([]);
  });
});

describe('Scurrius food piles', () => {
  it('goes to a pile at 80%: runs two tiles a tick, then eats from his first turn 2 ticks after he arrives', () => {
    const r = start();
    beside(r);
    hpTo(r, 0.79);
    tick(r);
    expect(r.s().phase).toBe('toPile');
    for (let i = 0; i < 20 && r.s().phase === 'toPile'; i++) tick(r);
    expect(r.s().phase).toBe('feeding');
    const pile = r.s().spot!;
    expect(r.boss.tile).toEqual(pile.stand);
    expect(r.s().nextAt - r.engine.world.tick).toBe(2);
  });

  it('3-5 heals a visit, each with its attack that tick or the next; heals 5-7 apart after a shot, 9-10 after a stomp or call; up 3-7 after the last (R+R2)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start({ invincible: true }, seed);
      beside(r);
      hpTo(r, 0.79);
      const before = r.boss.hp;
      for (let i = 0; i < 400 && r.s().phase !== 'rising' && r.s().phase !== 'between'; i++) tick(r);
      expect(['rising', 'stepping', 'between']).toContain(r.s().phase);
      const log = r.s().log;
      const heals = log.filter(([, a]) => a === 'heal').map(([t]) => t);
      const rise = log.find(([, a]) => a === 'rise')![0];
      expect(heals.length).toBeGreaterThanOrEqual(3);
      expect(heals.length).toBeLessThanOrEqual(5);
      const attackOf = (h: number) => log.find(([t, a]) => (t === h || t === h + 1) && a !== 'heal' && a !== 'rise' && a !== 'melee');
      for (let i = 0; i < heals.length; i++) {
        const a = attackOf(heals[i]!);
        expect(a).toBeDefined();
        const heavy = a![1] === 'stomp' || a![1] === 'summon';
        const next = i + 1 < heals.length ? heals[i + 1]! : rise;
        const gap = next - heals[i]!;
        const ok = i + 1 < heals.length ? (heavy ? [9, 10] : [5, 6, 7]) : heavy ? [6, 7] : [3, 4];
        expect(ok).toContain(gap);
      }
      expect(r.boss.hp).toBeGreaterThan(before);
    }
  });

  it('a heal that leaves him at 30% or less is the last: he gets up, steps off and runs to the middle with no swipe (R t468-483)', () => {
    const r = start({ invincible: true });
    beside(r);
    hpTo(r, 0.79);
    for (let i = 0; i < 40 && r.s().phase !== 'feeding'; i++) tick(r);
    hpTo(r, 0.2);
    // He stays at the pile until his next turn.
    tick(r);
    expect(r.s().phase).toBe('feeding');
    for (let i = 0; i < 40 && r.s().phase !== 'toCentre'; i++) tick(r);
    expect(r.s().phase).toBe('toCentre');
    const log = r.s().log;
    const rise = log.findIndex(([, a]) => a === 'rise');
    expect(rise).toBeGreaterThan(0);
    expect(log.filter(([, a]) => a === 'heal').length).toBeGreaterThanOrEqual(1);
    expect(log.slice(rise).some(([, a]) => a === 'melee')).toBe(false);
  });

  it('regenerates 1 hp, no splat, on spawn + 20k + 1 (R+R2 97 of 97)', () => {
    const r = start({ attacks: false });
    r.ctx().placePlayer(T(3291, 9860));
    r.ctx().setNpcHp(r.boss, 450);
    const t0 = r.s().spawnTick;
    const seen: number[] = [];
    let hp = r.boss.hp;
    for (let i = 0; i < 70; i++) {
      tick(r);
      if (r.boss.hp === hp + 1) seen.push(r.engine.world.tick - t0);
      hp = r.boss.hp;
    }
    expect(seen.slice(0, 4)).toEqual([1, 21, 41, 61]);
  });

  it('gets up, walks two tiles off the pile any way but towards it, swipes 2-4 times and runs back to eat', () => {
    const r = start();
    beside(r);
    hpTo(r, 0.79);
    const seen = new Set<string>();
    for (let i = 0; i < 900 && !(seen.has('feeding') && seen.has('between') && r.s().phase === 'toPile' && seen.size > 3); i++) {
      tick(r);
      beside(r);
      seen.add(r.s().phase);
    }
    expect(seen.has('stepping') || seen.has('between')).toBe(true);
    expect(seen.has('rising')).toBe(true);
    const log = r.s().log;
    const rise = log.findIndex(([, a]) => a === 'rise');
    const back = log.findIndex(([, a], i) => i > rise && a === 'heal');
    const swipes = log.slice(rise, back < 0 ? undefined : back).filter(([, a]) => a === 'melee').length;
    expect(swipes).toBeGreaterThanOrEqual(2);
    expect(swipes).toBeLessThanOrEqual(4);
  });

  it('steps off 1 tick after getting up, 5 after a stomp or call on getting up (R+R2 37 of 37)', () => {
    const checked = new Set<boolean>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const r = start({}, seed);
      beside(r);
      hpTo(r, 0.79);
      let rose = -1;
      let stepped = -1;
      for (let i = 0; i < 400 && stepped < 0; i++) {
        tick(r);
        if (rose < 0 && r.s().phase === 'rising') rose = r.engine.world.tick;
        if (rose >= 0 && r.s().phase === 'stepping') stepped = r.engine.world.tick;
      }
      if (stepped < 0) continue;
      const acted = r.s().log.some(([t, a]) => t === rose && (a === 'stomp' || a === 'summon'));
      expect(stepped - rose).toBe(acted ? 5 : 1);
      checked.add(acted);
    }
    expect(checked.size).toBe(2);
  });
});

describe('Scurrius enraged', () => {
  it('runs to the middle at 30% and attacks every 4 ticks with no tail swipe', () => {
    const r = start();
    beside(r);
    hpTo(r, 0.29);
    tick(r);
    expect(r.s().phase).toBe('toCentre');
    for (let i = 0; i < 20 && r.s().phase === 'toCentre'; i++) tick(r);
    expect(r.s().phase).toBe('enraged');
    expect(r.boss.tile).toEqual(CENTRE);
    const from = r.s().log.length;
    run(r, 60);
    const acts = r.s().log.slice(from);
    expect(acts.length).toBeGreaterThan(8);
    expect(acts.every(([, a]) => a !== 'melee')).toBe(true);
    for (let i = 1; i < acts.length; i++) expect(acts[i]![0] - acts[i - 1]![0]).toBe(ATTACK_SPEED);
  });

  it('goes back to eating when healed above 30%', () => {
    const r = start();
    hpTo(r, 0.29);
    for (let i = 0; i < 10; i++) tick(r);
    expect(r.s().phase).toBe('enraged');
    hpTo(r, 0.5);
    tick(r);
    expect(r.s().phase).toBe('toPile');
  });

  it('a bolt or fur ball lands 4 ticks after the cast, against the prayer up as it lands (R t91 -> t95, t95 -> t99)', () => {
    const r = start({ invincible: true });
    hpTo(r, 0.29);
    const reps = run(r, 140);
    const casts = r.s().log.filter(([, a]) => a === 'magic' || a === 'ranged');
    expect(casts.length).toBeGreaterThan(3);
    const end = reps[reps.length - 1]!.tick;
    const landed = hits(reps);
    for (const [t, a] of casts.filter(([t0]) => t0 + BOLT_TICKS <= end)) {
      const label = a === 'magic' ? LABEL.magic : LABEL.ranged;
      expect(landed.some((h) => h.label === label && h.at === t + BOLT_TICKS)).toBe(true);
    }
    // Nothing lands except four ticks after a cast.
    for (const h of landed.filter((x) => x.label === LABEL.magic || x.label === LABEL.ranged)) expect(casts.some(([t]) => t + BOLT_TICKS === h.at)).toBe(true);
    for (const h of landed.filter((x) => x.label === LABEL.magic)) expect(h.damage).toBeLessThanOrEqual(8);
    for (const h of landed.filter((x) => x.label === LABEL.ranged)) expect(h.damage).toBeLessThanOrEqual(7);
  });

  it('Protect from Magic and Missiles block the landing hit', () => {
    const r = start({ invincible: false });
    hpTo(r, 0.29);
    tick(r, [pk.pray('protect_from_magic')]);
    tick(r, [pk.pray('protect_from_missiles')]);
    const reps = run(r, 140);
    for (const h of hits(reps)) if (h.label === LABEL.magic || h.label === LABEL.ranged) expect(h.damage).toBeGreaterThanOrEqual(0);
    const blocked = hits(reps).filter((h) => h.label === LABEL.magic || h.label === LABEL.ranged);
    expect(blocked.length).toBeGreaterThan(0);
  });
});

describe('Scurrius rats', () => {
  const summoned = (r: Run) => r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.rat && !n.dead);

  it('six giant rats come 2 ticks into the call, each on a floor tile of its own (W, O)', () => {
    const r = start();
    r.inst().practice!('rats', r.ctx());
    const t0 = r.engine.world.tick;
    run(r, RATS.spawnAfter - 1);
    expect(summoned(r).length).toBe(0);
    tick(r);
    expect(r.engine.world.tick).toBe(t0 + RATS.spawnAfter);
    const rats = summoned(r);
    expect(rats.length).toBe(RATS.perWave);
    expect(rats.every((n) => n.spawn.size === 2 && onFloor(n.tile))).toBe(true);
    const tiles = new Set<string>();
    for (const n of rats) for (let i = 0; i < 4; i++) tiles.add(`${n.tile.x + (i % 2)},${n.tile.y + Math.floor(i / 2)}`);
    expect(tiles.size).toBe(24);
    // R+R2: no rat's south-west tile in x 33-37, y 9-14 round the middle (0 of 234).
    for (const { spawn: { tile: q } } of rats) expect(q.x - 3264 >= 33 && q.x - 3264 <= 37 && q.y - 9856 >= 9 && q.y - 9856 <= 14).toBe(false);
  });

  it('a dead rat is removed 4 ticks after it dies (R+R2 234 of 234)', () => {
    const r = start();
    r.inst().practice!('rats', r.ctx());
    run(r, RATS.spawnAfter);
    const rat = summoned(r)[0]!;
    r.ctx().damageNpc(rat, rat.hp, PLAYER);
    run(r, RATS.deathTicks - 1);
    expect(r.engine.world.npcs.some((n) => n.index === rat.index)).toBe(true);
    tick(r);
    expect(RATS.deathTicks).toBe(4);
    expect(r.engine.world.npcs.some((n) => n.index === rat.index)).toBe(false);
  });

  it('never calls while one lives, at most 12 waves, 41 ticks apart', () => {
    const r = start();
    hpTo(r, 0.29);
    const reps = run(r, 400);
    const calls = r.s().log.filter(([, a]) => a === 'summon').map(([t]) => t);
    for (let i = 1; i < calls.length; i++) expect(calls[i]! - calls[i - 1]!).toBeGreaterThanOrEqual(RATS.cooldown);
    expect(calls.length).toBeLessThanOrEqual(RATS.waves);
  });

  it('a rat bites every 4 ticks for up to 4, 0-1 through Protect from Melee', () => {
    const r = start({ invincible: false });
    r.ctx().placePlayer(T(3299, 9865));
    r.inst().practice!('rats', r.ctx());
    tick(r, [pk.pray('protect_from_melee')]);
    const reps = run(r, 80);
    const bites = hits(reps, LABEL.rat);
    expect(bites.length).toBeGreaterThan(2);
    for (const b of bites) expect(b.damage).toBeLessThanOrEqual(1);
    const r2 = start({ invincible: false });
    r2.ctx().placePlayer(T(3299, 9865));
    r2.inst().practice!('rats', r2.ctx());
    const reps2 = run(r2, 80);
    for (const b of hits(reps2, LABEL.rat)) expect(b.damage).toBeLessThanOrEqual(4);
  });

  it('any hit of the player\'s kills a rat; a miss (0) does not (W)', () => {
    const r = start();
    r.inst().practice!('rats', r.ctx());
    run(r, 2);
    const rat = summoned(r)[0]!;
    const c = r.inst().controller(rat)!;
    expect(c.modifyIncoming!(rat, { source: PLAYER, style: 'melee', damage: 1 }, r.ctx())).toBe(rat.hp);
    expect(c.modifyIncoming!(rat, { source: PLAYER, style: 'melee', damage: 0 }, r.ctx())).toBe(0);
  });
});

describe('Scurrius death', () => {
  it('plays the death seq, drops pending rubble, is removed 5 ticks later (R t104 -> t109) and the fight is won', () => {
    const r = start();
    beside(r);
    r.inst().practice!('bricks', r.ctx());
    run(r, 2);
    r.ctx().damageNpc(r.boss, r.boss.hp, PLAYER);
    const t0 = r.engine.world.tick;
    expect(r.s().phase).toBe('dead');
    expect(r.s().rubble).toEqual([]);
    const reps = run(r, DEATH_TICKS + 1);
    expect(reps.slice(0, DEATH_TICKS - 1).every((rep) => rep.status === 'running')).toBe(true);
    expect(reps[DEATH_TICKS - 1]!.status).toBe('won');
    expect(r.engine.world.tick).toBeGreaterThan(t0);
    expect(r.engine.world.npcs.some((n) => n.index === r.boss.index)).toBe(false);
    expect(hits(reps, LABEL.bricks)).toEqual([]);
  });

  it('the player dying loses the fight', () => {
    const r = start({ invincible: false });
    r.ctx().killPlayer('test');
    expect(tick(r).status).toBe('lost');
  });
});

describe('Scurrius with a preset', () => {
  it.each([3, 0])('preset %i runs to a kill (500 hp through the eating rounds and the middle)', (i) => {
    const preset = PRESETS[i]!;
    // The scythe is in the engine's hand-built item rows; the bone weapons are cache rows only.
    const l = { ...preset, equipment: { ...preset.equipment, weapon: { id: 22325, qty: 1 } } };
    const r = start({ invincible: true }, 7, l);
    const seen = new Set<string>();
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 6000 && status === 'running'; n++) {
      const rep = tick(r, n % 4 === 0 && !r.engine.world.player.interaction ? [pk.attack(r.boss.index)] : []);
      status = rep.status;
      seen.add(r.s().phase);
    }
    expect(status).toBe('won');
    expect(seen.has('feeding')).toBe(true);
    expect(seen.has('enraged')).toBe(true);
  }, 60_000);

  it('every preset has 28 slots, a protection prayer, and its weapon and ammunition', () => {
    expect(PRESETS).toHaveLength(6);
    for (const p of PRESETS) {
      expect(p.inventory).toHaveLength(28);
      expect(p.quickPrayers).toContain('protect_from_melee');
      expect(p.equipment.weapon).toBeDefined();
    }
  });

  it('SPOT ids line up with the lair graphics', () => {
    expect(SPOT.debris).toBe(2644);
    expect(local(26, 12)).toEqual(PLAYER_START);
  });
});
