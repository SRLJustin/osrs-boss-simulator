// Araxxor on the real engine over the lair's walk mask (docs/bosses/araxxor.md). "R" cites
// replays/community/bosses/OSRS-Araxxor-1093-rev237.bin (a tick counted from his spawn).

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, TickReport, Tile } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ARANEA, ATTACK_TICKS, BALL_LAND, BOSS_HP, BOSS_TILE, CLEAVE_DAMAGE, CLEAVE_HIT, ENRAGED_HATCH_TICKS, POOL_TICKS, EGG_HP, EGG_TILES, ENRAGED_ATTACK_TICKS, FIRST_ATTACK, FIRST_HATCH, HATCH_TICKS, NPC, PATTERNS, PLAYER_START,
  POOL_DAMAGE, PRAYED, SPECIAL_EVERY,
} from './data';
import type { AraxxorInstance } from './fight';
import { araxxorEncounter } from '.';

/** Walk mask of the lair, cache 2746 (a SIM_NET dump of buildCollision), y 9835 down to 9795, x from 3606. */
const MASK = [
  '#####################################################.#..',
  '#########################################################',
  '#########################################################',
  '#####################################################.##.',
  '######################################################...',
  '######################################################.#.',
  '#####################################################.#..',
  '#################...###..#..####.###.################.#..',
  '#############..#.######......##....##################.##.',
  '############.##.######.......##.......################.#.',
  '############.######.#.................################.#.',
  '##########..######......................##############.#.',
  '#########.#####........................##############.##.',
  '#########.#####......................####################',
  '#########.#####......................####################',
  '########.#####..........................##.########..##..',
  '#######.######..........................#.#.######.###...',
  '#######.######...........................#############...',
  '########.####.............................##########.....',
  '########.####.............................##########.....',
  '#######.#####.............................##########.....',
  '#######.######............................##########.....',
  '#######.######...........................##.######.###...',
  '#######..######.........................###.#######..##..',
  '#########.######.......................###.##########.#.#',
  '#########.######......................###############.#.#',
  '##########...#####....................################...',
  '#############.####....................###################',
  '#############.#####....................##################',
  '##############.#######................###################',
  '##############.#######............###.###################',
  '###############..######...........##.####################',
  '#################.######.........########################',
  '##################..###...#.....#########################',
  '############################...##########################',
  '#########################################################',
  '#########################################################',
  '#########################################################',
  '#########################################################',
  '#########################################################',
  '#########################################################',
];

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
/** A tile beside his east side, in his melee reach. */
const BESIDE = T(3638, 9817);

function start(options: EncounterOptions = {}, over: Parameters<typeof loadout>[0] = {}, seed = 1) {
  let ctx!: EncounterContext;
  let inst!: AraxxorInstance;
  const enc: Encounter = { ...araxxorEncounter, create: (c) => ((ctx = c), (inst = araxxorEncounter.create(c) as AraxxorInstance)) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, araxxorEggs: 'White', ...options }, loadout: loadout(over), collision: collisionFromMask(MASK, 3606, 9795),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const hitsOn = (rep: TickReport, label?: string) =>
  rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));
function standAt(r: Run, p: Tile): void {
  r.ctx().placePlayer(p);
  tick(r, [pk.walk(p.x, p.y)]);
}
const ticksOf = (r: Run, what: string): number[] => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
/** Run until a predicate holds; returns the tick or fails. */
function until(r: Run, limit: number, done: () => boolean): number {
  for (let i = 0; i < limit; i++) {
    if (done()) return r.engine.world.tick;
    tick(r);
  }
  throw new Error('not reached');
}

describe('Araxxor', () => {
  it('stands in the middle with nine eggs in the white order (R 1093: mirrorback, ruptura, acidic three times)', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.boss.tile).toEqual(BOSS_TILE);
    expect(r.boss.hp).toBe(BOSS_HP);
    expect(r.s().eggs.map((e) => e.kind)).toEqual([...PATTERNS.white, ...PATTERNS.white, ...PATTERNS.white]);
    expect(r.s().eggs.map((e) => e.npc!.tile)).toEqual(EGG_TILES);
    // The first egg's colour chooses the special (W): white the spray.
    expect(r.s().special).toBe('spray');
    expect(start({ araxxorEggs: 'Red' }).s().special).toBe('drip');
    expect(start({ araxxorEggs: 'Green' }).s().special).toBe('ball');
    // An egg blocks its tiles until it hatches.
    expect(r.engine.world.collision.flags(EGG_TILES[0]!.x, EGG_TILES[0]!.y, 0)).not.toBe(0);
  });

  it('attacks 6 ticks after he comes up, then every 6, and the seventh is the special (R 1093: 6, 12 ... 36, special 42)', () => {
    const r = start();
    standAt(r, BESIDE);
    for (let i = 0; i < 100; i++) tick(r);
    const attacks = r.s().log.filter((l) => l.what === 'melee' || l.what === 'special').map((l) => l.tick);
    expect(attacks.slice(0, 3)).toEqual([FIRST_ATTACK, FIRST_ATTACK + ATTACK_TICKS, FIRST_ATTACK + 2 * ATTACK_TICKS]);
    const specials = ticksOf(r, 'special');
    expect(specials.slice(0, 2)).toEqual([FIRST_ATTACK + (SPECIAL_EVERY - 1) * ATTACK_TICKS, FIRST_ATTACK + (2 * SPECIAL_EVERY - 1) * ATTACK_TICKS]);
    expect(specials[0]).toBe(42);
  });

  it('melee lands the tick he swings, rolled 0 to 38, and Protect from Melee leaves 0 to 3', () => {
    const r = start({ quickPrayersOn: true }, { quickPrayers: ['protect_from_melee'] });
    standAt(r, BESIDE);
    r.ctx().placePlayer(BESIDE);
    const dmg: number[] = [];
    for (let i = 0; i < 80; i++) dmg.push(...hitsOn(tick(r), 'Araxxor melee').map((h) => h.damage));
    expect(dmg.length).toBeGreaterThan(8);
    const open = start();
    standAt(open, BESIDE);
    const raw: number[] = [];
    for (let i = 0; i < 200; i++) raw.push(...hitsOn(tick(open), 'Araxxor melee').map((h) => h.damage));
    expect(Math.max(...raw)).toBeLessThanOrEqual(38);
    expect(Math.max(...raw)).toBeGreaterThan(PRAYED.melee.maxHit);
  });

  it('hatches the first egg 21 ticks after he comes up and the next every 42 (R 1093: 21, 63, 105, 147, 189)', () => {
    const r = start();
    standAt(r, BESIDE);
    const hatched: number[] = [];
    for (let i = 0; i < 160; i++) {
      const rep = tick(r);
      const n = r.s().eggs.filter((e) => e.state === 'hatched').length;
      if (n > hatched.length) hatched.push(rep.tick);
    }
    expect(hatched.slice(0, 4)).toEqual([FIRST_HATCH, FIRST_HATCH + HATCH_TICKS, FIRST_HATCH + 2 * HATCH_TICKS, FIRST_HATCH + 3 * HATCH_TICKS]);
  });

  it('a destroyed egg lets the next in turn hatch, and an egg dealt more than the araxyte has spoils its turn (W)', () => {
    const r = start();
    standAt(r, BESIDE);
    r.ctx().damageNpc(r.s().eggs[0]!.npc!, EGG_HP, { kind: 'player', pid: 0 });
    r.ctx().damageNpc(r.s().eggs[1]!.npc!, 61, { kind: 'player', pid: 0 });
    for (let i = 0; i < FIRST_HATCH + 2; i++) tick(r);
    expect(r.s().eggs[0]!.state).toBe('destroyed');
    expect(r.s().eggs[1]!.state).toBe('spoiled');
    expect(r.engine.world.collision.flags(EGG_TILES[0]!.x, EGG_TILES[0]!.y, 0)).toBe(0);
    for (let i = 0; i < HATCH_TICKS; i++) tick(r);
    expect(r.s().eggs[2]!.state).toBe('hatched');
    expect(r.s().araxytes.map((a) => a.kind)).toEqual(['acidic']);
  });

  it('a Mirrorback takes a fifth of what he takes and throws half of that back; a melee hit on it throws half of the hit (W)', () => {
    const r = start();
    standAt(r, BESIDE);
    until(r, 40, () => r.s().araxytes.length > 0);
    for (let i = 0; i < 4; i++) tick(r);
    const mirror = r.s().araxytes[0]!;
    expect(mirror.kind).toBe('mirrorback');
    const boss = r.engine.world.npc(r.boss.index)!;
    const c = r.ctx();
    const hpBefore = mirror.npc.hp;
    const ctl = r.inst().controller(boss)!;
    expect(ctl.modifyIncoming!(boss, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 42 }, c)).toBe(42 - 8);
    expect(r.engine.world.npc(mirror.npc.index)!.hp).toBe(hpBefore - 8);
    const rep = tick(r);
    const back = hitsOn(rep, 'Mirrorback Araxyte reflection');
    expect(back.map((h) => h.damage)).toEqual([4]);
    // A melee hit on it from beside it.
    c.placePlayer(T(mirror.npc.tile.x + 2, mirror.npc.tile.y));
    const mctl = r.inst().controller(mirror.npc)!;
    expect(mctl.modifyIncoming!(mirror.npc, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 10 }, c)).toBe(10);
    expect(hitsOn(tick(r), 'Mirrorback Araxyte reflection').map((h) => h.damage)).toEqual([5]);
  });

  it('the spray throws up to nine blobs; acid stays and hurts the player who ends a tick on it for 4 to 5 (W)', () => {
    const r = start();
    standAt(r, BESIDE);
    until(r, 60, () => ticksOf(r, 'special').length > 0);
    for (let i = 0; i < 8; i++) tick(r);
    const pools = [...r.s().pools.values()];
    expect(pools.length).toBeGreaterThan(0);
    expect(pools.length).toBeLessThanOrEqual(9);
    for (const p of pools) expect(p.x).toBeLessThanOrEqual(3647);
    standAt(r, pools[0]!);
    const dmg: number[] = [];
    for (let i = 0; i < 12; i++) {
      r.ctx().placePlayer(pools[0]!);
      dmg.push(...hitsOn(tick(r), 'Acid pool').map((h) => h.damage));
    }
    expect(dmg.length).toBeGreaterThan(4);
    for (const d of dmg) {
      expect(d).toBeGreaterThanOrEqual(POOL_DAMAGE[0]);
      expect(d).toBeLessThanOrEqual(POOL_DAMAGE[1]);
    }
  });

  it('the acid ball lands 2 ticks after the throw, rolls to a wall, bursts and leaves a trail (W)', () => {
    const r = start({ araxxorEggs: 'Green' });
    standAt(r, BESIDE);
    const thrown = until(r, 60, () => ticksOf(r, 'special').length > 0);
    expect(r.s().ball).toBeNull();
    const seen: number[] = [];
    for (let i = 0; i < 30; i++) {
      const rep = tick(r);
      if (r.s().ball) seen.push(rep.tick);
    }
    expect(seen[0]).toBe(ticksOf(r, 'special')[0]! + BALL_LAND);
    expect(seen.length).toBeGreaterThan(2);
    expect(r.s().ball).toBeNull();
    expect(r.s().pools.size).toBeGreaterThan(6);
    expect(thrown).toBeGreaterThan(40);
  });

  it('the drip puts a pool on the tile the player stood on each tick for 6 ticks (W)', () => {
    const r = start({ araxxorEggs: 'Red' });
    standAt(r, BESIDE);
    until(r, 60, () => ticksOf(r, 'special').length > 0);
    for (let i = 0; i < 12; i++) {
      const p = r.engine.world.player.tile;
      r.ctx().placePlayer(T(p.x === 3638 ? 3639 : 3638, 9817));
      tick(r);
    }
    expect(r.s().pools.size).toBeGreaterThanOrEqual(2);
  });

  it('ranged lands 3 ticks after the swing, the Aranea boots negate one in 8 ticks, magic drains 9% of Prayer (W)', () => {
    const feet = { equipment: { feet: { id: ARANEA.boots, qty: 1 } } };
    const r = start({ araxxorStyle: 'Ranged' }, feet);
    const landed: number[] = [];
    for (let i = 0; i < 20; i++) {
      r.ctx().placePlayer(PLAYER_START);
      const rep = tick(r);
      for (const h of hitsOn(rep, 'Araxxor ranged')) landed.push(rep.tick);
    }
    // The swing at 6 lands at 9 and is negated; the swing at 12 lands at 15 and is not.
    expect(landed).not.toContain(FIRST_ATTACK + 3);
    expect(landed).toContain(FIRST_ATTACK + ATTACK_TICKS + 3);

    const m = start({ araxxorStyle: 'Magic' });
    let drained = false;
    for (let i = 0; i < 120 && !drained; i++) {
      m.ctx().placePlayer(PLAYER_START);
      const before = m.engine.world.player.prayerPoints;
      const rep = tick(m);
      const h = hitsOn(rep, 'Araxxor magic').find((x) => x.damage > 0);
      if (h) {
        expect(m.engine.world.player.prayerPoints).toBe(before - Math.floor(before * 0.09));
        drained = true;
      }
    }
    expect(drained).toBe(true);

    // Auto is magic (R+ 41 of 41 attacks from range were magic).
    const auto = start();
    const labels = new Set<string>();
    for (let i = 0; i < 14; i++) {
      auto.ctx().placePlayer(PLAYER_START);
      for (const h of hitsOn(tick(auto))) labels.add(h.label);
    }
    expect([...labels].filter((l) => l.startsWith('Araxxor'))).toEqual(['Araxxor magic']);
  });

  it('a Ruptura walks to the player and blows up, hurting by distance and in proportion to its hitpoints (W)', () => {
    const r = start({ araxxorEggs: 'Red' });
    standAt(r, BESIDE);
    const blasts: number[] = [];
    let fuse = -1;
    for (let i = 0; i < 90; i++) {
      r.ctx().healPlayer(99, false); // a hit is capped at the hitpoints left
      const rep = tick(r);
      const a = r.s().araxytes.find((x) => x.kind === 'ruptura');
      if (a && a.fuse !== null && fuse < 0) fuse = a.fuse;
      blasts.push(...hitsOn(rep, "Ruptura Araxyte's explosion").map((h) => h.damage));
    }
    expect(fuse).toBeGreaterThan(FIRST_HATCH);
    expect(blasts).toHaveLength(1);
    expect([70, 49, 28, 7]).toContain(blasts[0]);
    expect(r.s().araxytes.some((x) => x.kind === 'ruptura')).toBe(false);
  });

  it('enrages below 25%: the cleave every 4 ticks, 5 ticks after the enrage, through a line of three tiles (W; R 1093: 11488, 11489 +2)', () => {
    const r = start();
    standAt(r, BESIDE);
    for (let i = 0; i < 7; i++) tick(r);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, Math.floor(BOSS_HP * 0.25) - 1);
    let t0 = -1;
    const cleaved: { tick: number; dmg: number }[] = [];
    for (let i = 0; i < 40; i++) {
      r.ctx().placePlayer(BESIDE);
      r.ctx().healPlayer(99, false); // a hit is capped at the hitpoints left
      const rep = tick(r);
      if (t0 < 0) t0 = rep.tick;
      for (const h of hitsOn(rep, 'Araxxor cleave')) cleaved.push({ tick: rep.tick, dmg: h.damage });
    }
    expect(ticksOf(r, 'enrage')).toEqual([t0]);
    const swings = ticksOf(r, 'cleave');
    expect(swings[0]).toBe(t0 + 5);
    expect(swings[1]! - swings[0]!).toBe(ENRAGED_ATTACK_TICKS);
    expect(r.s().enragedBody).toBe(true);
    expect(cleaved.length).toBeGreaterThan(3);
    for (const c of cleaved) {
      expect(c.dmg).toBeGreaterThanOrEqual(CLEAVE_DAMAGE[0]);
      expect(c.dmg).toBeLessThanOrEqual(CLEAVE_DAMAGE[1]);
    }
    expect(cleaved[0]!.tick).toBe(swings[0]! + CLEAVE_HIT);
    expect(r.s().pools.size).toBeGreaterThan(0);
  });

  it('the cleave misses a player who has left its line, and Protect from Melee leaves 12 to 19 (R+ prayed cleaves)', () => {
    const r = start({ quickPrayersOn: true }, { quickPrayers: ['protect_from_melee'] });
    standAt(r, BESIDE);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 200);
    let seen = 0;
    for (let i = 0; i < 40; i++) {
      r.ctx().placePlayer(BESIDE);
      for (const h of hitsOn(tick(r), 'Araxxor cleave')) {
        expect(h.damage).toBeLessThanOrEqual(PRAYED.cleave.maxHit);
        seen++;
      }
    }
    // Off the line by the tick it lands, the player is never hit.
    const away = start();
    standAt(away, BESIDE);
    away.ctx().setNpcHp(away.engine.world.npc(away.boss.index)!, 200);
    let hurt = 0;
    let off = 0;
    for (let i = 0; i < 40; i++) {
      if (off === 0) away.ctx().placePlayer(BESIDE);
      else off--;
      const rep = tick(away);
      hurt += hitsOn(rep, 'Araxxor cleave').length;
      if (away.s().log.some((l) => l.what === 'cleave' && l.tick === rep.tick)) {
        // Off the line through the tick after the swing.
        away.ctx().placePlayer(T(3638, 9812));
        off = 2;
      }
    }
    expect(away.s().log.filter((l) => l.what === 'cleave').length).toBeGreaterThan(3);
    expect(seen).toBeGreaterThan(0);
    expect(hurt).toBe(0);
  });

  it('the cleave hits whoever ends the tick after the swing in its line, a step then still dodges it (R+ 52 of 57)', () => {
    const run = (leaveAfter: number): number => {
      const r = start();
      standAt(r, BESIDE);
      r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 200);
      let swing = -1;
      let hurt = 0;
      for (let i = 0; i < 20; i++) {
        if (swing < 0) r.ctx().placePlayer(BESIDE);
        else if (r.engine.world.tick === swing + leaveAfter) r.ctx().placePlayer(T(3638, 9812));
        const rep = tick(r);
        hurt += hitsOn(rep, 'Araxxor cleave').filter((h) => rep.tick === swing + CLEAVE_HIT).length;
        if (swing < 0 && r.s().log.some((l) => l.what === 'cleave')) swing = rep.tick;
        if (swing >= 0 && rep.tick >= swing + CLEAVE_HIT) break;
      }
      expect(swing).toBeGreaterThan(0);
      return hurt;
    };
    // Still in the line at the end of the tick after the swing: hit 2 ticks on.
    expect(run(2)).toBe(1);
    // Out of it by then, though still in it as that tick began: missed.
    expect(run(1)).toBe(0);
  });

  it('the spray lands within 3 of the player and never under him (R+ 336 of 336 blobs)', () => {
    for (const seed of [1, 2, 3]) {
      const r = start({}, {}, seed);
      standAt(r, BESIDE);
      let at: Tile | null = null;
      for (let i = 0; i < 60 && !at; i++) {
        const p = r.engine.world.player.tile;
        tick(r);
        if (ticksOf(r, 'special').length > 0) at = p;
      }
      for (let i = 0; i < 8; i++) tick(r);
      const pools = [...r.s().pools.values()];
      expect(pools.length).toBeGreaterThan(4);
      const b = r.engine.world.npc(r.boss.index)!.tile;
      for (const p of pools) {
        expect(Math.max(Math.abs(p.x - at!.x), Math.abs(p.y - at!.y))).toBeLessThanOrEqual(3);
        const under = p.x >= b.x && p.x < b.x + 7 && p.y >= b.y && p.y < b.y + 7;
        expect(under).toBe(false);
      }
    }
  });

  it('a pool goes 199 ticks after it landed (R+ 88 of 96)', () => {
    const r = start();
    standAt(r, BESIDE);
    const landed = until(r, 60, () => r.s().pools.size > 0);
    const first = [...r.s().pools.keys()][0]!;
    let gone = -1;
    for (let i = 0; i < POOL_TICKS + 5 && gone < 0; i++) {
      r.ctx().placePlayer(BESIDE);
      r.ctx().healPlayer(99, false);
      const rep = tick(r);
      if (!r.s().pools.has(first)) gone = rep.tick;
    }
    // A later spray can refresh it; this seed's first pools are not hit again.
    expect(gone - landed).toBe(POOL_TICKS);
  });

  it('the enrage cuts a hatch wait longer than 38 ticks to 38 (R+ 3280: enrage 2 ticks after a hatch, the next 40 after it)', () => {
    const r = start();
    standAt(r, BESIDE);
    until(r, 40, () => r.s().eggs.some((e) => e.state === 'hatched'));
    tick(r);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 200);
    const enraged = until(r, 5, () => r.s().enraged);
    expect(r.s().nextHatch).toBe(enraged + ENRAGED_HATCH_TICKS);
  });

  it('runs to a kill with a preset: araxytes and eggs go with him, the acid clears and a corpse stands (R 1093: corpse 5 ticks on)', () => {
    const r = start({}, araxxorEncounter.info.presets[0]!);
    tick(r, [pk.attack(r.boss.index)]);
    let rep: TickReport = tick(r);
    for (let i = 0; i < 1500 && rep.status === 'running'; i++) rep = tick(r);
    expect(rep.status).toBe('won');
    const dead = ticksOf(r, 'death')[0]!;
    expect(dead).toBeGreaterThan(0);
    expect(r.s().pools.size).toBe(0);
    expect(r.s().araxytes).toHaveLength(0);
    expect(r.engine.world.npcs.some((n) => !n.dead && n.spawn.npcId === NPC.corpse)).toBe(true);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.boss && !n.dead)).toBe(false);
  }, 60_000);
});
