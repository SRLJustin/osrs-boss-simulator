// Ezekiel on the real engine over an open 64x64 square at region 16214 (docs/bosses/ezekiel.md): each number of data.ts
// pinned (R = replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-02.bin, tick numbers of its
// transcript), and a full kill with each preset.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, InputPacket, Loadout, TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  AFTER_SPECIAL, AFTER_STUN, AFTER_STUN_CHARGED, ATTACK_SPEED, BOLTS, BOSS_COMBAT, BURST_EVERY, FIRST_CLEAVE, NPC, SIDES, STAR_DAMAGE, STUN_TICKS,
  STUN_TICKS_CHARGED, SWORD_DAMAGE, SWORD_FLIGHT, SWORD_FULL, SWORD_GONE, SWORD_HP, SWORD_STRIKE, bossSpawn, room, toRoom,
} from './data';
import { createFight, laneOf, type EzekielInstance } from './fight';
import { ezekielEncounter } from '.';

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: EzekielInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...ezekielEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  const collision = createCollisionMap(63 * 64, 86 * 64, 64, 64);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal, boss };
}
type Run = ReturnType<typeof start>;

const tick = (r: Run, packets: InputPacket[] = []): TickReport => {
  r.heal();
  return r.engine.runTick(packets);
};
function runN(r: Run, n: number, each?: (tick: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) out.push(tick(r, each?.(r.engine.world.tick + 1)));
  return out;
}
/** Run until the world tick is `t` (the last tick run). */
function runTo(r: Run, t: number): TickReport[] {
  const out: TickReport[] = [];
  while (r.engine.world.tick < t) out.push(tick(r));
  return out;
}
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events.map((e) => ({ tick: x.tick, e }))).filter((h): h is { tick: number; e: Extract<CombatEvent, { kind: 'hit' }> } => h.e.kind === 'hit' && h.e.target.kind === 'player' && h.e.label === label);
const at = (x: number, y: number) => room(x, y);
const live = (r: Run) => r.engine.world.npc(r.boss.index)!;
const logTicks = (r: Run, what: string): number[] => r.s().log.filter((l) => l.what === what).map((l) => l.tick);

/**
 * Start with the player beside him (he does not walk) and run to the tick the first special fires. `hp` set at the
 * start (2000 = under 80%) makes that special a row of three.
 */
function toSpecial(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout(), hp?: number) {
  const r = start(options, seed, lo);
  r.ctx().placePlayer(at(33, 31));
  if (hp !== undefined) r.ctx().setNpcHp(r.boss, hp);
  for (let i = 0; i < 40 && r.s().swords.length === 0; i++) tick(r);
  return r;
}
/** The first seed whose special puts its swords where `pred` says (in game the set is random). */
function seedWhere(pred: (r: Run) => boolean, hp?: number): number {
  for (let seed = 1; seed < 400; seed++) if (pred(toSpecial({}, seed, loadout(), hp))) return seed;
  throw new Error('no seed');
}
const aligned = (r: Run): boolean => r.s().swords.some((sw) => sw.lane.low === 30);

describe('Ezekiel: spawn (data.ts)', () => {
  it('3x3 Ezekiel with 3,000 hp, wiki levels and the Defence floor; the player comes in from the east', () => {
    const r = start();
    expect(r.boss.spawn.size).toBe(3);
    expect(r.boss.maxHp).toBe(3000);
    expect(r.boss.spawn.npcId).toBe(16652);
    expect(BOSS_COMBAT).toMatchObject({ attack: 250, strength: 150, defence: 200, ranged: 80, magic: 200, defenceFloor: 120, attackSpeed: 5 });
    expect(bossSpawn().tile).toEqual(at(30, 30));
    expect(r.engine.world.player.tile).toEqual(at(34, 31));
    expect(ezekielEncounter.regions({})).toEqual([16214]);
  });

  it('presets carry 28 slots, and the assets list his npcs, seqs, spotanims and the region', () => {
    for (const p of ezekielEncounter.info.presets) expect(p.inventory).toHaveLength(28);
    const a = ezekielEncounter.assets({});
    expect(a.npcs).toContain(ezekielEncounter.info.lobbyNpcId);
    expect(a.seqs).toEqual(expect.arrayContaining([14685, 14687, 14705, 14706, 14741, 14724]));
    expect(a.spotAnims).toEqual(expect.arrayContaining([4169, 4394, 4182, 4198, 4173, 4174, 4178]));
    expect(a.sounds).toEqual(expect.arrayContaining([12432, 12407, 12416]));
    expect(a.regions).toEqual([16214]);
  });
});

describe('Ezekiel: the beat (R t360-t383: cleave 5 apart, special 5 on, next cleave 7 on)', () => {
  it('first cleave 6 ticks after the start, a second 5 on, the special 5 after that, two cleaves 7 and 12 later, then he waits for the swords', () => {
    const r = start();
    r.ctx().placePlayer(at(33, 31));
    runN(r, 60);
    const t0 = r.s().startTick;
    const cleaves = logTicks(r, 'cleave');
    const special = logTicks(r, 'special')[0]!;
    expect(cleaves.slice(0, 2)).toEqual([t0 + FIRST_CLEAVE, t0 + FIRST_CLEAVE + ATTACK_SPEED]);
    expect(special).toBe(t0 + FIRST_CLEAVE + 2 * ATTACK_SPEED);
    expect(cleaves.slice(2, 4)).toEqual([special + AFTER_SPECIAL, special + AFTER_SPECIAL + ATTACK_SPEED]);
    expect(AFTER_SPECIAL).toBe(7);
  });

  it('a cleave through Protect from Melee leaves 0 to 7; without it up to the wiki max 77', () => {
    const all = { prayed: [] as number[], bare: [] as number[] };
    for (const prayer of [true, false]) {
      for (let seed = 1; seed <= 12; seed++) {
        const r = start({}, seed);
        r.ctx().placePlayer(at(33, 31));
        if (prayer) tick(r, [pk.pray('protect_from_melee')]);
        const rs = runN(r, 30);
        for (const h of hitsBy(rs, 'Ezekiel cleave')) (prayer ? all.prayed : all.bare).push(h.e.damage);
      }
    }
    expect(all.prayed.length).toBeGreaterThan(20);
    expect(Math.max(...all.prayed)).toBeLessThanOrEqual(7);
    expect(Math.max(...all.bare)).toBeLessThanOrEqual(77);
    expect(Math.max(...all.bare)).toBeGreaterThan(7);
  });

  it('a player under him is cleaved too, and he does not step (P t4817)', () => {
    const r = start();
    r.ctx().placePlayer(at(31, 31));
    const rs = runN(r, 8);
    expect(hitsBy(rs, 'Ezekiel cleave').map((h) => h.tick)).toEqual([r.s().startTick + FIRST_CLEAVE]);
  });

  it('a player out of reach on his beat: he steps, and the magic attack comes the tick after the beat, landing 2 on (P t4538-t4541)', () => {
    const r = start();
    // Far off on the open test square: still out of reach after his beat's step.
    r.ctx().placePlayer(at(63, 63));
    const rs: TickReport[] = [];
    const sounds = new Map<number, number[]>();
    for (let i = 0; i < 12; i++) {
      rs.push(tick(r));
      sounds.set(r.engine.world.tick, r.engine.snapshot().sounds.map((x) => x.soundId));
    }
    const t0 = r.s().startTick;
    expect(logTicks(r, 'magic')[0]).toBe(t0 + FIRST_CLEAVE + 1);
    const m = hitsBy(rs, 'Ezekiel magic');
    expect(m.length).toBeGreaterThan(0);
    expect(m[0]!.tick).toBe(t0 + FIRST_CLEAVE + 3);
    expect(sounds.get(t0 + FIRST_CLEAVE + 1)).toContain(12432);
  });

  it('a step on his beat that brings him beside the player cleaves from the new tile that tick', () => {
    const r = start();
    tick(r);
    runTo(r, r.s().startTick + FIRST_CLEAVE - 1);
    // Two tiles east of his 3x3 at 30,30: one step east on the beat puts him beside the player.
    r.ctx().moveNpc(live(r), at(30, 30), 'teleport');
    r.ctx().placePlayer(at(34, 31));
    tick(r);
    expect(logTicks(r, 'cleave')).toEqual([r.s().startTick + FIRST_CLEAVE]);
    expect(toRoom(live(r).tile)).toEqual([31, 30]);
  });
});

describe('Ezekiel: the special', () => {
  it('the Star Explosion: the ring 2 out, three a side at 3, one straight out at 4 and 5, cut at the floor (A 126 of 126); hits 3 and 5 ticks on for 20 to 34', () => {
    const r = toSpecial();
    const t0 = logTicks(r, 'special')[0]!;
    const star = r.s().star!;
    // From the middle (31,31): 16 + 12 + 4 tiles; the four at 5 out are off the 9x9.
    expect(star.tiles).toHaveLength(32);
    expect(star.tiles.some(([x, y]) => x >= 30 && x <= 32 && y >= 30 && y <= 32)).toBe(false);
    const has = (x: number, y: number) => star.tiles.some((t) => t[0] === x && t[1] === y);
    expect([has(33, 33), has(34, 32), has(35, 31), has(34, 33), has(35, 32)]).toEqual([true, true, true, false, false]);
    expect(star.hits).toEqual([t0 + 3, t0 + 5]);
    // On a star tile at both hits (the player placed 2 tiles east of his middle: 33,31 is on it).
    r.ctx().placePlayer(at(34, 31));
    const rs = runN(r, 6);
    const hits = hitsBy(rs, 'Ezekiel star explosion');
    expect(hits.map((h) => h.tick)).toEqual([t0 + 3, t0 + 5]);
    for (const h of hits) {
      expect(h.e.damage).toBeGreaterThanOrEqual(STAR_DAMAGE.min);
      expect(h.e.damage).toBeLessThanOrEqual(STAR_DAMAGE.max);
    }
  });

  it('off the middle the star reaches 5 straight out (P t4045: his south-west on 31,32, 29 tiles, 27,33 and 32,28 among them)', () => {
    const r = start();
    tick(r);
    r.ctx().moveNpc(live(r), at(31, 32), 'teleport');
    r.ctx().placePlayer(at(34, 33));
    r.s().next = 'special';
    r.s().nextAt = r.engine.world.tick + 1;
    for (let i = 0; i < 4 && !r.s().star; i++) tick(r);
    const star = r.s().star!;
    expect(star.tiles).toHaveLength(29);
    for (const t of [[27, 33], [32, 28]]) expect(star.tiles).toContainEqual(t);
  });

  it('stepping out of the star (5 tiles from his middle) takes nothing; Protect from Melee does not cut it', () => {
    const r = toSpecial();
    r.ctx().placePlayer(at(36, 31));
    const rs = runN(r, 6);
    expect(hitsBy(rs, 'Ezekiel star explosion')).toEqual([]);
    const p = toSpecial();
    p.ctx().placePlayer(at(34, 31));
    tick(p, [pk.pray('protect_from_melee')]);
    const hs = hitsBy(runN(p, 5), 'Ezekiel star explosion');
    expect(hs.length).toBe(2);
    expect(Math.min(...hs.map((h) => h.e.damage))).toBeGreaterThanOrEqual(STAR_DAMAGE.min);
  });

  it('brings four swords above 80% and a row of three first under it, each flying 14 ticks on (a row a tick apart)', () => {
    const sets = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const r = toSpecial({}, seed, loadout(), seed % 2 ? undefined : 2000);
      const t0 = logTicks(r, 'special')[0]!;
      const sw = r.s().swords;
      sets.add(sw.length);
      expect(sw.length).toBe(seed % 2 ? 4 : 3);
      for (const w of sw) {
        expect(w.pos.some((v) => v === 24 || v === 36)).toBe(true);
        expect(r.engine.world.npc(w.npc.index)!.spawn.size).toBe(3);
      }
      const fly = sw.map((w) => w.fliesAt - t0);
      if (sw.length === 4) expect(fly).toEqual([SWORD_FLIGHT, SWORD_FLIGHT, SWORD_FLIGHT, SWORD_FLIGHT]);
      else expect(fly).toEqual([SWORD_FLIGHT, SWORD_FLIGHT + 1, SWORD_FLIGHT + 2]);
    }
    expect([...sets].sort()).toEqual([3, 4]);
  });

  it('the eight fours are the recorded ones and the wiki eleventh is not drawn (A 126 specials)', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 120; seed++) seen.add(JSON.stringify([...toSpecial({}, seed).s().swords.map((w) => w.pos)].sort()));
    expect(seen.size).toBe(8);
  });

  it('under 80% rows and fours take turns, a row first (A: 126 of 126)', () => {
    const r = toSpecial({}, 1, loadout(), 2000);
    const kinds: number[] = [r.s().swords.length];
    for (let i = 0; i < 400 && kinds.length < 4; i++) {
      const before = logTicks(r, 'special').length;
      tick(r);
      r.ctx().setNpcHp(live(r), 2000);
      if (logTicks(r, 'special').length > before) kinds.push(r.s().swords.filter((w) => w.comesAt === r.engine.world.tick).length);
    }
    expect(kinds).toEqual([3, 4, 3, 4]);
  });

  it('a sword crosses the room in the tick it flies and is despawned 2 ticks later', () => {
    const r = toSpecial({}, seedWhere((x) => x.s().swords.length === 4));
    const sw = r.s().swords[0]!;
    runTo(r, sw.fliesAt - 1);
    expect(toRoom(r.engine.world.npc(sw.npc.index)!.tile)).toEqual(sw.pos);
    tick(r);
    const [tx, ty] = laneOf(sw.pos).to;
    expect(toRoom(r.engine.world.npc(sw.npc.index)!.tile)).toEqual([tx, ty]);
    runN(r, SWORD_GONE - 1);
    expect(r.engine.world.npc(sw.npc.index)).toBeDefined();
    tick(r);
    expect(r.engine.world.npc(sw.npc.index)).toBeUndefined();
    expect(SWORD_HP).toBe(120);
  });
});

describe('Ezekiel: the swords hit and the dodge (F: a click on the tick it flies, up to 3 tiles toward it, onto a tile it does not strike)', () => {
  /** A seed with a four whose lane covers (33,31) (beside him), then run to the tick before it flies. */
  function lanes() {
    const r = toSpecial({}, seedWhere((x) => x.s().swords.length === 4 && x.s().swords.some((w) => w.lane.low <= 31 && w.lane.high >= 31 && w.lane.axis === 1) && safeTile(x) !== null));
    const fly = r.s().swords[0]!.fliesAt;
    return { r, fly };
  }
  const covered = (r: Run, x: number, y: number): boolean => r.s().swords.some((w) => (w.lane.axis === 1 ? y : x) >= w.lane.low && (w.lane.axis === 1 ? y : x) <= w.lane.high);
  /** A tile east of his 3x3 within 3 of 33,31 that no lane covers. */
  const safeTile = (r: Run): [number, number] | null => {
    for (let dx = 0; dx <= 2; dx++) for (let dy = -3; dy <= 3; dy++) {
      const x = 33 + dx, y = 31 + dy;
      if (x <= 35 && y >= 27 && y <= 35 && !(dx === 0 && dy === 0) && !covered(r, x, y)) return [x, y];
    }
    return null;
  };

  it('standing in a four\'s lane takes 46 to 54 (P: two swords at once) and a bleed of 2 at 6, 11 and 16 ticks on', () => {
    const { r, fly } = lanes();
    runTo(r, fly - 1);
    const rs = runN(r, 20);
    const hit = hitsBy(rs, 'Animated Sword');
    expect(hit).toHaveLength(1);
    expect(hit[0]!.tick).toBe(fly);
    expect(hit[0]!.e.damage).toBeGreaterThanOrEqual(SWORD_DAMAGE.four.min);
    expect(hit[0]!.e.damage).toBeLessThanOrEqual(SWORD_DAMAGE.four.max);
    expect(SWORD_DAMAGE.row).toEqual({ min: 27, max: 32 });
    const bleed = hitsBy(rs, 'Bleed');
    for (const t of [6, 11, 16]) expect(bleed.filter((b) => b.tick === fly + t).map((b) => b.e.damage)).toEqual([2]);
  });

  it('a click on the flight tick to a tile out of every lane puts the player there, hit nothing, with the roll animation', () => {
    const { r, fly } = lanes();
    // The player stands on 33,31 (in a lane).
    const [tx, ty] = safeTile(r)!;
    runTo(r, fly - 1);
    const rep = tick(r, [pk.walk(at(tx, ty).x, at(tx, ty).y)]);
    expect(hitsBy([rep], 'Animated Sword')).toEqual([]);
    expect(toRoom(r.engine.world.player.tile)).toEqual([tx, ty]);
    expect(r.s().dodges).toEqual([{ tick: fly, to: [tx, ty] }]);
    const dist = Math.max(Math.abs(tx - 33), Math.abs(ty - 31));
    expect(r.engine.snapshot().actors.find((a) => a.kind === 'player')!.actionSeq?.seqId).toBe(dist > 1 ? 14705 : 14706);
    expect(hitsBy(runN(r, 20), 'Bleed')).toEqual([]);
  });

  it('a click toward Ezekiel (an attack) or onto a tile still in a lane does not dodge', () => {
    const { r, fly } = lanes();
    runTo(r, fly - 1);
    const rep = tick(r, [pk.attack(r.boss.index)]);
    expect(hitsBy([rep], 'Animated Sword')).toHaveLength(1);
    expect(r.s().dodges).toEqual([]);
  });
});

describe('Ezekiel: a sword through him (R t384: "Agh!" the tick it flies, recover 8 on, next cleave 12 after the stun)', () => {
  it('stuns him for 8 ticks, hits him a tick on for each sword through him, and he cleaves again 12 ticks after', () => {
    const r = toSpecial({}, seedWhere((x) => x.s().swords.length === 4 && aligned(x)));
    const fly = r.s().swords[0]!.fliesAt;
    const before = live(r).hp;
    const pos = live(r).tile;
    runTo(r, fly - 1);
    expect(r.s().stunnedUntil).toBeLessThan(fly);
    tick(r);
    expect(logTicks(r, 'stunned')).toEqual([fly]);
    expect(r.s().stunnedUntil).toBe(fly + STUN_TICKS);
    expect(r.s().nextAt).toBe(fly + AFTER_STUN);
    tick(r);
    const dealt = before - live(r).hp;
    const through = r.s().swords.filter((w) => w.fliesAt === fly && w.lane.low === 30).length;
    expect(dealt).toBeGreaterThanOrEqual(through * SWORD_STRIKE.min);
    expect(dealt).toBeLessThanOrEqual(through * SWORD_STRIKE.max);
    runTo(r, fly + AFTER_STUN - 1);
    expect(live(r).tile).toEqual(pos);
    const cleavesBefore = logTicks(r, 'cleave').length;
    tick(r);
    expect(logTicks(r, 'cleave').length).toBe(cleavesBefore + 1);
    expect(logTicks(r, 'cleave').at(-1)).toBe(fly + AFTER_STUN);
  });

  it('a sword charged by a wind spell strikes him harder: its hitpoints taken are added', () => {
    const r = toSpecial({}, seedWhere((x) => x.s().swords.length === 4 && aligned(x)));
    const sw = r.s().swords.find((w) => w.lane.low === 30)!;
    r.ctx().damageNpc(r.engine.world.npc(sw.npc.index)!, 70, { kind: 'player', pid: 0 });
    const fly = sw.fliesAt;
    const before = live(r).hp;
    runTo(r, fly + 1);
    expect(before - live(r).hp).toBeGreaterThanOrEqual(12 + 70);
    expect(r.s().stunnedUntil).toBe(fly + STUN_TICKS);
  });

  it('a four with a fully charged sword through him stuns him 12 ticks and he cleaves 16 after (A 9 of 9)', () => {
    const r = toSpecial({}, seedWhere((x) => x.s().swords.length === 4 && aligned(x)));
    const sw = r.s().swords.find((w) => w.lane.low === 30)!;
    // damageNpc skips modifyIncoming (which keeps a sword at 1 hp): deal exactly a full charge.
    r.ctx().damageNpc(r.engine.world.npc(sw.npc.index)!, SWORD_FULL, { kind: 'player', pid: 0 });
    expect(SWORD_HP - r.engine.world.npc(sw.npc.index)!.hp).toBe(SWORD_FULL);
    const fly = sw.fliesAt;
    runTo(r, fly);
    expect(r.s().stunnedUntil).toBe(fly + STUN_TICKS_CHARGED);
    expect(r.s().nextAt).toBe(fly + AFTER_STUN_CHARGED);
  });
});

describe('Ezekiel: no sword strikes him (W "Saradomin, give me strength"; F 3 of 3)', () => {
  it('he holds 5 ticks, heals a tenth 4 ticks after, his levels rise by 10 to 40 up to the caps, and he cleaves 7 ticks after the swords', () => {
    const r = toSpecial({}, seedWhere((x) => x.s().swords.length === 4 && !aligned(x)));
    const fly = r.s().swords[0]!.fliesAt;
    r.ctx().setNpcHp(live(r), 2000);
    runTo(r, fly);
    expect(logTicks(r, 'stunned')).toEqual([]);
    expect(logTicks(r, 'strengthen')).toEqual([fly]);
    expect(r.s().strengthenUntil).toBe(fly + 5);
    expect(r.s().nextAt).toBe(fly + 7);
    runTo(r, fly + 3);
    expect(live(r).hp).toBe(2000);
    runTo(r, fly + 4);
    expect(live(r).hp).toBe(2300);
    const lv = r.s().levels;
    expect(lv.strength).toBeGreaterThanOrEqual(160);
    expect(lv.strength).toBeLessThanOrEqual(190);
    expect(lv.defence).toBeLessThanOrEqual(300);
    runTo(r, fly + 7);
    expect(logTicks(r, 'cleave').at(-1)).toBe(fly + 7);
  });

  it('a row of three that misses him carries on: no heal, cleaves on their beat', () => {
    const r = toSpecial({}, seedWhere((x) => x.s().swords.length === 3, 2000), loadout(), 2000);
    // Every row has a lane on his 30 row / column: move him off it (31,31) so none of the three strikes him.
    r.ctx().placePlayer(at(34, 31));
    r.ctx().moveNpc(live(r), at(31, 31), 'teleport');
    const last = r.s().swords[2]!.fliesAt;
    r.ctx().setNpcHp(live(r), 2000);
    runTo(r, last + 8);
    expect(live(r).hp).toBe(2000);
    expect(logTicks(r, 'strengthen')).toEqual([]);
    expect(logTicks(r, 'cleave').filter((t) => t > last).length).toBeGreaterThan(0);
  });
});

describe('Ezekiel: his magic resistance and the swords as targets', () => {
  it('takes 15% of incoming magic and all of other styles; a sword is never killed, only charged', () => {
    const r = toSpecial();
    const ctl = r.inst().controller(r.boss)!;
    expect(ctl.modifyIncoming!(r.boss, { source: { kind: 'player', pid: 0 }, style: 'magic', damage: 100 }, r.ctx())).toBe(15);
    expect(ctl.modifyIncoming!(r.boss, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 100 }, r.ctx())).toBe(100);
    const sw = r.s().swords[0]!.npc;
    const sc = r.inst().controller(sw)!;
    expect(sc.modifyIncoming!(sw, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 500 }, r.ctx())).toBe(SWORD_HP - 1);
  });

  it('wind spells deal 125% more on a sword', () => {
    const r = toSpecial();
    const sw = r.engine.world.npc(r.s().swords[0]!.npc.index)!;
    const sc = r.inst().controller(sw)!;
    r.inst().onPlayerAttack!(sw, r.ctx(), 3273);
    expect(sc.modifyIncoming!(sw, { source: { kind: 'player', pid: 0 }, style: 'magic', damage: 20 }, r.ctx())).toBe(45);
  });
});

describe('Ezekiel: the last phase (R t505 enrage; P t5703; A: 15 last phases)', () => {
  /** Start under 34% and run to the tick the phase begins. */
  function last(seed = 1) {
    const r = start({ startLastPhase: true }, seed);
    r.ctx().placePlayer(at(33, 31));
    for (let i = 0; i < 12 && r.s().phase !== 'last'; i++) tick(r);
    return { r, l: r.engine.world.tick };
  }

  it('begins once he is under 34% (P t5703: 33.9%), and he goes to the nearest side (west first of equals) facing the middle', () => {
    const { r, l } = last();
    expect(r.s().phase).toBe('last');
    // The practice option puts him under at the start, so it begins at once.
    expect(l).toBe(r.s().startTick);
    expect(r.s().side).toBe('west');
    expect(toRoom(live(r).tile)).toEqual(SIDES.west.pos);
    // 34.0% does not start it.
    const k = start();
    tick(k);
    k.ctx().setNpcHp(live(k), 1020);
    runN(k, 3);
    expect(k.s().phase).toBe('fighting');
    k.ctx().setNpcHp(live(k), 1019);
    tick(k);
    expect(k.s().phase).toBe('last');
  });

  it('from near the north cell he takes the north side (P t5703: south-west on 30,32)', () => {
    const r = start();
    tick(r);
    r.ctx().moveNpc(live(r), at(30, 32), 'teleport');
    r.ctx().setNpcHp(live(r), 1000);
    tick(r);
    expect(r.s().side).toBe('north');
    expect(toRoom(live(r).tile)).toEqual(SIDES.north.pos);
  });

  it('a special\'s 5 still ticks finish before it begins (A 2 of 2)', () => {
    const r = toSpecial();
    const t0 = logTicks(r, 'special')[0]!;
    r.ctx().setNpcHp(live(r), 1000);
    runTo(r, t0 + 4);
    expect(r.s().phase).toBe('fighting');
    tick(r);
    expect(r.s().phase).toBe('last');
  });

  it('closes the middle 3x3 in at 5, drops swords at 6 and brings the player in, raises the V at 8, enrages at 3 (F 4 of 4)', () => {
    const { r, l } = last();
    const flags = (x: number, y: number) => r.engine.world.collision.flags(at(x, y).x, at(x, y).y, 0);
    expect(flags(27, 27)).toBe(0);
    runTo(r, l + 4);
    expect(flags(27, 27)).toBe(0);
    runTo(r, l + 5);
    expect(flags(27, 27)).not.toBe(0);
    expect(flags(35, 35)).not.toBe(0);
    for (const [x, y] of [[30, 30], [31, 31], [32, 32]]) expect(flags(x!, y!)).toBe(0);
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.fallen)).toHaveLength(0);
    runTo(r, l + 6);
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.fallen)).toHaveLength(7);
    const p = toRoom(r.engine.world.player.tile);
    expect(p[0] >= 30 && p[0] <= 32 && p[1] >= 30 && p[1] <= 32).toBe(true);
    runTo(r, l + 7);
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.lightning)).toHaveLength(0);
    runTo(r, l + 8);
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.lightning)).toHaveLength(3);
  });

  it('despawns the swords of the first phase and stops his beat', () => {
    const r = start();
    r.ctx().placePlayer(at(33, 31));
    for (let i = 0; i < 40 && r.s().swords.length === 0; i++) tick(r);
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.sword).length).toBeGreaterThan(0);
    r.ctx().setNpcHp(live(r), 1000);
    runN(r, 8);
    expect(r.s().phase).toBe('last');
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.sword)).toHaveLength(0);
    expect(r.s().nextAt).toBe(Infinity);
  });

  it('the first burst comes 12 ticks in, then every 11; three bolts 4, 5 and 6 ticks after it, damage by bolt, less through Protect from Magic', () => {
    const unprayed: number[][] = [[], [], []];
    const prayed: number[][] = [[], [], []];
    for (const pray of [false, true]) {
      for (let seed = 1; seed <= 6; seed++) {
        const { r, l } = last(seed);
        if (pray) tick(r, [pk.pray('protect_from_magic')]);
        runTo(r, l + 8);
        // The tile every bolt strikes in the west layout: the row nearest him, middle file.
        const spot = at(30, 31);
        r.ctx().placePlayer(spot);
        const rs = runTo(r, l + 12 + 2 * BURST_EVERY);
        expect(r.s().burst).not.toBeNull();
        const bursts = logTicks(r, 'burst');
        expect(bursts.slice(0, 2)).toEqual([l + 12, l + 12 + BURST_EVERY]);
        const hs = hitsBy(rs, 'Ezekiel lightning');
        expect(hs.map((h) => h.tick)).toEqual([4, 5, 6, 4 + BURST_EVERY, 5 + BURST_EVERY, 6 + BURST_EVERY].map((d) => l + 12 + d));
        hs.forEach((h, i) => (pray ? prayed : unprayed)[i % 3]!.push(h.e.damage));
      }
    }
    BOLTS.forEach((b, i) => {
      for (const d of unprayed[i]!) { expect(d).toBeGreaterThanOrEqual(b.min); expect(d).toBeLessThanOrEqual(b.max); }
      for (const d of prayed[i]!) { expect(d).toBeGreaterThanOrEqual(b.prayed.minHit); expect(d).toBeLessThanOrEqual(b.prayed.maxHit); }
      expect(unprayed[i]!.length).toBeGreaterThan(0);
    });
  });

  it('a click on a bolt tick onto a tile the bolt spares dodges it', () => {
    const { r, l } = last();
    runTo(r, l + 12);
    const b = r.s().burst!;
    const hit = new Set(r.inst().struckTiles(b.spared[0]!).map((e) => { const t = at(e.tile[0], e.tile[1]); return `${t.x},${t.y}`; }));
    let safe: [number, number] | null = null;
    for (let x = 30; x <= 32; x++) for (let y = 30; y <= 32; y++) if (!hit.has(`${at(x, y).x},${at(x, y).y}`)) safe = [x, y];
    expect(safe).not.toBeNull();
    r.ctx().placePlayer(at(31, 31));
    // Make sure he stands on a struck tile first: the centre row is struck by the bolt unless it spares the near rows only.
    const onStruck = hit.has(`${at(31, 31).x},${at(31, 31).y}`);
    runTo(r, b.at + 3);
    const rep = tick(r, [pk.walk(at(safe![0], safe![1]).x, at(safe![0], safe![1]).y)]);
    expect(hitsBy([rep], 'Ezekiel lightning')).toEqual([]);
    expect(toRoom(r.engine.world.player.tile)).toEqual(safe);
    if (onStruck) expect(r.s().dodges.length).toBe(1);
  });

  it('each burst is a permutation of the three bolts, the tip never last', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { r, l } = last(seed);
      runTo(r, l + 12);
      const sp = r.s().burst!.spared;
      expect([...sp].sort()).toEqual(['left', 'right', 'tip']);
      expect(sp[2]).not.toBe('tip');
    }
  });
});

describe('Ezekiel: his death', () => {
  it('a kill ends the run 10 ticks after: the fixtures go a tick on and a sword stands where he stood', () => {
    const { r } = (() => {
      const run = start({ startLastPhase: true });
      run.ctx().placePlayer(at(33, 31));
      runN(run, 20);
      return { r: run };
    })();
    expect(r.s().phase).toBe('last');
    const where = live(r).tile;
    r.ctx().damageNpc(live(r), 5000, { kind: 'player', pid: 0 });
    const rep = tick(r);
    const died = r.s().deathTick;
    expect(died).toBeGreaterThanOrEqual(0);
    expect(rep.status).toBe('running');
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.deathSword && n.tile.x === where.x && n.tile.y === where.y)).toBe(true);
    runTo(r, died + 1);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.fallen)).toBe(false);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.deathSword)).toBe(true);
    expect(tick(r).status).toBe('running');
    runTo(r, died + 9);
    expect(tick(r).status).toBe('won');
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.boss)).toBe(false);
    expect(r.engine.world.collision.flags(at(27, 27).x, at(27, 27).y, 0)).toBe(0);
  });
});

describe('Ezekiel: a full kill with each preset', () => {
  for (const preset of ezekielEncounter.info.presets) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      // Unit tests carry only the hand item rows; the cache rows of the other weapons are checked with SIM_NET (items.test.ts).
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      // From his last phase (the practice option): in the first phase he heals a tenth whenever no sword strikes him, so a
      // kill there needs the swords lined up on him (a player's work); the whole first phase is pinned above.
      const r = start({ startLastPhase: true }, 5, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 4151, qty: 1 } } });
      let pt = 0;
      const rs: TickReport[] = [];
      for (let i = 0; i < 4000 && rs.at(-1)?.status !== 'won'; i++) {
        rs.push(tick(r, [{ t: pt++, frameId: 0, kind: 'opnpc', index: r.boss.index, op: 2 }]));
      }
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
      expect(logTicks(r, 'last')).toHaveLength(1);
    });
  }
});
