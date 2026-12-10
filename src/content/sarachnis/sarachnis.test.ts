// Sarachnis on the real engine over the lair's walk mask (docs/bosses/sarachnis.md): each number of data.ts pinned,
// a full kill with each preset and a death with Invincible off. "R2" = replays/community/bosses/OSRS-Sarachnis-3932-rev236.bin.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport, Tile } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ARANEA_BOOTS, ARANEA_MESSAGE, ATTACK_SPEED, CORNERS, DESPAWN_AFTER_DEATH, HEAL, LEECH_MESSAGE, MAX_HIT, NPC, PLAYER_START, ROOM, SARACHNIS_TILE,
  SEQ, SOUND, SPAWN_AREA, SPAWN_SPEED, SPOT, WEB_BIND_TICKS, WEB_MIN_GAP, flightEnd, landTicks,
} from './data';
import { LABEL, SPAWNS_OPTION, START_OPTION, type SarachnisInstance } from './fight';
import { sarachnisEncounter } from '.';

/** Walk mask of the lair, region 7322 plane 0 (a cache dump of its collision), y 9918 down to 9888, x from 1826. */
const MASK = [
  '####################...########',
  '##################..#..########',
  '##############..##.....########',
  '#############.##..#..#.########',
  '#############.#.......#########',
  '#########...##....##...########',
  '#######..###..#..#..###..######',
  '######.#................#.#####',
  '######....................#####',
  '#####.#..................#.####',
  '#####.#..................#.####',
  '#####.#..................#.####',
  '######....................#####',
  '######....................#####',
  '#####.#..................#.####',
  '#######..................######',
  '#######..................######',
  '#####.#..................#.####',
  '######....................#####',
  '######....................#####',
  '#####.#..................#.####',
  '#####.#..................#.####',
  '#####.#..................#.####',
  '######....................#####',
  '######.#................#.#####',
  '#######..###..####..###..######',
  '#########...##.##.##...########',
  '##############....#############',
  '##############....#############',
  '#############.#..#.############',
  '###############################',
];

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const PLAYER_REF = { kind: 'player', pid: 0 } as const;

function start(options: EncounterOptions = {}, lo: Loadout = loadout(), seed = 1) {
  let ctx!: EncounterContext;
  let inst!: SarachnisInstance;
  const enc: Encounter = { ...sarachnisEncounter, create: (c) => ((ctx = c), (inst = sarachnisEncounter.create(c) as SarachnisInstance)) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: collisionFromMask(MASK, 1826, 9888),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.sarachnis)!;
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss, heal };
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
/** No web for the rest of the run (its timer never reaches WEB_MIN_GAP). */
const noWeb = (r: Run) => (r.s().lastWeb = 1e9);
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const pray = (r: Run, prayer: 'protect_from_melee' | 'protect_from_missiles'): InputPacket => ({ t: r.engine.world.tick, frameId: 0, kind: 'prayer', prayer });
const opnpc = (index: number): InputPacket => ({ t: 0, frameId: 0, kind: 'opnpc', index, op: 2 });
const walk = (x: number, y: number): InputPacket => ({ t: 0, frameId: 0, kind: 'walk', x, y, ctrl: false });

describe('Sarachnis: spawn (data.ts)', () => {
  it('a 5x5 with 400 hp in the middle of the room, the player just inside the web', () => {
    const r = start();
    expect(r.boss.tile).toEqual(SARACHNIS_TILE);
    expect([r.boss.spawn.size, r.boss.maxHp, r.boss.spawn.standSeq, r.boss.spawn.walkSeq]).toEqual([5, 400, SEQ.stand, SEQ.walk]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START.Entrance);
    expect(start({ [START_OPTION]: 'Beside her' }).engine.world.player.tile).toEqual(PLAYER_START['Beside her']);
    for (const c of CORNERS) expect(c.x >= ROOM.x0 && c.x + 4 <= ROOM.x1 && c.y >= ROOM.y0 && c.y + 4 <= ROOM.y1).toBe(true);
  });
});

describe('Sarachnis: flight times (R1/R2 map_projanim + landings)', () => {
  it('barbs and bolts end at 46 + 10 per tile and land 2 + floor(d / 3) ticks later; the web ends at 46 + 5 per tile', () => {
    for (let d = 1; d <= 14; d++) {
      expect(flightEnd('barb', d)).toBe(46 + 10 * d);
      expect(landTicks(flightEnd('barb', d))).toBe(2 + Math.floor(d / 3));
      expect(landTicks(flightEnd('bolt', d))).toBe(2 + Math.floor(d / 3));
      expect(landTicks(flightEnd('web', d))).toBe(d <= 5 ? 2 : d <= 11 ? 3 : 4);
    }
  });
});

describe('Sarachnis: attacks', () => {
  it('ranged from out of melee range every 4 ticks, the first 1 tick after she appears, landing per the flight time', () => {
    const r = start();
    noWeb(r);
    const rs = runN(r, 41);
    const atks = r.s().attacks;
    expect(atks[0]!.tick).toBe(1);
    expect(atks.every((a) => a.kind === 'ranged')).toBe(true);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED);
    // Entrance (1842, 9911) from her SW tile (1840, 9900): d 11, lands 5 ticks after the cast.
    expect(atks[0]!.lands - atks[0]!.tick).toBe(5);
    for (const a of atks.filter((x) => x.lands <= 41)) expect(hitsBy([rs[a.lands - 1]!], LABEL.ranged)).toHaveLength(1);
    expect(Math.max(...hitsBy(rs, LABEL.ranged).map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.ranged);
  });

  it('melee from a side tile lands on the attack tick, up to 31', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    const rs = runN(r, 200);
    const atks = r.s().attacks;
    expect(atks.length).toBe(50);
    expect(atks.every((a) => a.kind === 'melee' && a.lands === a.tick)).toBe(true);
    for (const a of atks) expect(hitsBy([rs[a.tick - 1]!], LABEL.melee)).toHaveLength(1);
    expect(Math.max(...hitsBy(rs, LABEL.melee).map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.melee);
  });

  it('protection prayer blocks her hits fully', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    const rs = runN(r, 60, (t) => (t === 1 ? [pray(r, 'protect_from_melee')] : []));
    expect(hitsBy(rs.slice(2), LABEL.melee).every((h) => h.damage === 0)).toBe(true);
  });
});

describe('Sarachnis: healing strike (wiki, R2 heal splats 10 / 5)', () => {
  it('a damaging melee heals her 5 with the leech message, a ranged 10; a prayed hit heals nothing', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    r.ctx().setNpcHp(r.boss, 300);
    const rs = runN(r, 120);
    const dealt = hitsBy(rs, LABEL.melee).filter((h) => h.damage > 0);
    expect(dealt.length).toBeGreaterThan(3);
    expect(r.s().heals.map((h) => h.amount)).toEqual(dealt.map(() => HEAL.melee));
    expect(r.boss.hp).toBe(Math.min(400, 300 + HEAL.melee * dealt.length));

    const far = start();
    noWeb(far);
    far.ctx().setNpcHp(far.boss, 300);
    const rs2 = runN(far, 200);
    const shot = hitsBy(rs2, LABEL.ranged).filter((h) => h.damage > 0);
    expect(shot.length).toBeGreaterThan(2);
    expect(far.s().heals.every((h) => h.amount === HEAL.ranged)).toBe(true);

    const prayed = start({ [START_OPTION]: 'Beside her' });
    noWeb(prayed);
    prayed.ctx().setNpcHp(prayed.boss, 300);
    runN(prayed, 100, (t) => (t === 1 ? [pray(prayed, 'protect_from_melee')] : []));
    expect(prayed.s().heals.filter((h) => h.tick > 2)).toEqual([]);
    expect(LEECH_MESSAGE).toMatch(/leeches/);
  });
});

describe('Sarachnis: sticky web (R2, 265 webs)', () => {
  it('comes at least 20 ticks after the last one, about one tick in four after that', () => {
    const r = start({ [START_OPTION]: 'Beside her', [SPAWNS_OPTION]: false }, loadout(), 3);
    runN(r, 3000);
    const webs = r.s().attacks.filter((a) => a.kind === 'web').map((a) => a.tick);
    expect(webs.length).toBeGreaterThan(80);
    const gaps = webs.slice(1).map((t, i) => t - webs[i]!);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(WEB_MIN_GAP);
    // Run time included (3 to 5 ticks with no roll): recorded median gap 21.
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(mean).toBeGreaterThan(22);
    expect(mean).toBeLessThan(31);
  });

  it('binds the player for 6 ticks where it lands, then she runs 2 tiles a tick to another corner and attacks the tick after', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    runN(r, 2);
    r.inst().practice!('web', r.ctx());
    runN(r, 1);
    const w = r.s().attacks.at(-1)!;
    expect(w.kind).toBe('web');
    expect(w.lands - w.tick).toBe(2);
    const corner = r.s().runTo!;
    expect(CORNERS).toContainEqual(corner);
    expect(corner).not.toEqual(SARACHNIS_TILE);
    // Ask the player to walk every tick: no step while bound.
    const p0 = r.engine.world.player.tile;
    const tiles: Tile[] = [];
    const path: Tile[] = [];
    let arrived = -1;
    for (let i = 0; i < 12; i++) {
      runN(r, 1, () => [walk(1846, 9898)]);
      tiles.push(r.engine.world.player.tile);
      path.push(r.boss.tile);
      if (arrived < 0 && r.boss.tile.x === corner.x && r.boss.tile.y === corner.y) arrived = r.engine.world.tick;
    }
    expect(r.s().binds).toEqual([w.lands]);
    for (let t = w.tick + 1; t < w.lands; t++) expect(tiles[t - w.tick - 1]).not.toEqual(p0);
    const boundFrom = w.lands - w.tick - 1;
    const held = tiles.slice(boundFrom, boundFrom + WEB_BIND_TICKS);
    expect(new Set(held.map((t) => `${t.x},${t.y}`)).size).toBe(1);
    // From the middle to a corner: 5 diagonal tiles in 3 run ticks; the next attack the tick after.
    expect(arrived - w.tick).toBe(3);
    const stride = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    expect([stride(SARACHNIS_TILE, path[0]!), stride(path[0]!, path[1]!), stride(path[1]!, path[2]!)]).toEqual([2, 2, 1]);
    // Never the corner nearest the middle (north-east, 0 of 50 in R2).
    expect(corner).not.toEqual(CORNERS[3]);
    const next = r.s().attacks.find((a) => a.tick > w.tick)!;
    expect(next.tick).toBe(arrived + 1);
  });

  it('from one corner to another she runs 5 ticks and attacks on web + 6 (191 of 199 in R2)', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    r.ctx().moveNpc(r.boss, CORNERS[0]!, 'teleport');
    runN(r, 2);
    r.inst().practice!('web', r.ctx());
    runN(r, 1);
    const w = r.s().attacks.at(-1)!;
    runN(r, 10);
    const next = r.s().attacks.find((a) => a.tick > w.tick)!;
    expect(next.tick - w.tick).toBe(6);
  });

  it('Aranea boots negate the bind with the game message', () => {
    const r = start({ [START_OPTION]: 'Beside her' }, loadout({ equipment: { feet: { id: ARANEA_BOOTS, qty: 1 } } }));
    noWeb(r);
    runN(r, 2);
    r.inst().practice!('web', r.ctx());
    runN(r, 6);
    expect(r.s().binds).toEqual([]);
    const lines: string[] = [];
    const r2 = start({ [START_OPTION]: 'Beside her' }, loadout({ equipment: { feet: { id: ARANEA_BOOTS, qty: 1 } } }));
    noWeb(r2);
    r2.inst().practice!('web', r2.ctx());
    for (let i = 0; i < 6; i++) {
      runN(r2, 1);
      lines.push(...r2.engine.snapshot().chat.map((c) => c.text));
    }
    expect(lines).toContain(ARANEA_MESSAGE);
  });
});

describe('Sarachnis: spawns (wiki, R2 255 spawns)', () => {
  it('one melee and one magic spawn at 66% and at 33%, in their halves of the room; none with the option off', () => {
    const r = start();
    noWeb(r);
    runN(r, 2);
    r.ctx().damageNpc(r.boss, 130, PLAYER_REF);
    expect(r.s().spawns).toHaveLength(0);
    r.ctx().damageNpc(r.boss, 10, PLAYER_REF);
    expect(r.s().spawns.map((m) => m.spawn.npcId)).toEqual([NPC.meleeSpawn, NPC.mageSpawn]);
    r.ctx().damageNpc(r.boss, 140, PLAYER_REF);
    expect(r.s().spawns).toHaveLength(4);
    for (const m of r.s().spawns) {
      const a = m.spawn.npcId === NPC.meleeSpawn ? SPAWN_AREA.melee : SPAWN_AREA.mage;
      expect(m.tile.x >= a.x0 && m.tile.x <= a.x1 && m.tile.y >= a.y0 && m.tile.y <= a.y1).toBe(true);
      expect([m.spawn.size, m.maxHp]).toEqual([2, 30]);
    }
    const off = start({ [SPAWNS_OPTION]: false });
    off.ctx().damageNpc(off.boss, 300, PLAYER_REF);
    expect(off.s().spawns).toHaveLength(0);
  });

  it('the melee spawn walks in and bites every 3 ticks; the magic spawn casts 1 tick after it appears, then every 4', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    runN(r, 1);
    r.inst().practice!('spawns', r.ctx());
    const t0 = r.engine.world.tick;
    const rs = runN(r, 80);
    const by = (kind: 'bite' | 'bolt') => r.s().attacks.filter((a) => a.kind === kind).map((a) => a.tick);
    const bites = by('bite');
    const bolts = by('bolt');
    expect(bites.length).toBeGreaterThan(15);
    for (let i = 1; i < bites.length; i++) expect(bites[i]! - bites[i - 1]!).toBe(SPAWN_SPEED.melee);
    expect(bolts[0]).toBe(t0 + 1);
    for (let i = 1; i < bolts.length; i++) expect(bolts[i]! - bolts[i - 1]!).toBe(SPAWN_SPEED.mage);
    expect(Math.max(...hitsBy(rs, LABEL.spawnMelee).map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.meleeSpawn);
    expect(Math.max(...hitsBy(rs, LABEL.spawnMagic).map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.mageSpawn);
    for (const b of r.s().attacks.filter((a) => a.kind === 'bolt' && a.lands <= t0 + 80)) expect(hitsBy([rs[b.lands - t0 - 1]!], LABEL.spawnMagic)).toHaveLength(1);
  });
});

describe('Sarachnis: death', () => {
  it('plays 8318, kills her spawns, is removed 7 ticks later and the run is won', () => {
    const r = start();
    noWeb(r);
    runN(r, 2);
    r.inst().practice!('spawns', r.ctx());
    runN(r, 3);
    r.ctx().damageNpc(r.boss, 999, PLAYER_REF);
    const died = r.s().deaths.get(r.boss.index)!;
    expect(r.s().spawns.every((m) => m.dead && r.s().deaths.get(m.index) === died)).toBe(true);
    const rs = runN(r, DESPAWN_AFTER_DEATH + 1);
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH - 1)!.status).toBe('running');
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH)!.status).toBe('won');
    expect(r.engine.world.npcs.filter((n) => !n.dead)).toHaveLength(0);
  });
});

describe('Sarachnis: assets', () => {
  it('the manifest holds every npc, seq, projectile and server sound a fight emits', () => {
    const m = sarachnisEncounter.assets({});
    const r = start({ [START_OPTION]: 'Beside her' }, loadout(), 5);
    const npcs = new Set<number>();
    const seqs = new Set<number>();
    const spots = new Set<number>();
    const sounds = new Set<number>();
    for (let i = 0; i < 600; i++) {
      if (i === 20) r.inst().practice!('spawns', r.ctx());
      // A real kill (a damageNpc outside a tick drops its sounds): hp 1, then the player attacks.
      if (i >= 400 && !r.boss.dead) r.ctx().setNpcHp(r.boss, 1);
      runN(r, 1, () => (i >= 400 && !r.boss.dead ? [opnpc(r.boss.index)] : []));
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind !== 'npc') continue;
        npcs.add(a.npcId!);
        seqs.add(a.baseSeq);
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
      }
      for (const p of snap.projectiles) spots.add(p.spotAnimId);
      for (const s of snap.sounds) sounds.add(s.soundId);
    }
    for (const id of npcs) expect(m.npcs).toContain(id);
    for (const id of seqs) expect(m.seqs).toContain(id);
    for (const id of spots) expect(m.spotAnims).toContain(id);
    for (const id of Object.values(SOUND)) expect(sounds).toContain(id);
    expect([...spots].sort()).toEqual([SPOT.bolt, SPOT.barb, SPOT.web].sort());
    expect(m.npcs).toContain(sarachnisEncounter.info.lobbyNpcId);
    for (const id of sarachnisEncounter.info.showcase!.seqs) expect(m.seqs).toContain(id);
    expect(sarachnisEncounter.regions({})).toEqual(m.regions);
  });
});

describe('Sarachnis: full fights', () => {
  for (const preset of sarachnisEncounter.info.presets) {
    it(`${preset.name}: the player attacks until she dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      expect(createItemTables().combat(preset.equipment.weapon!.id)).toBeDefined();
      const r = start({}, preset, 7);
      const rs = runN(r, 1500, () => (r.boss.dead ? [] : [opnpc(r.boss.index)]));
      expect(r.s().deaths.has(r.boss.index)).toBe(true);
      expect(r.s().attacks.some((a) => a.kind === 'web')).toBe(true);
      expect(r.s().spawns.length).toBe(4);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('with Invincible off and no prayer the player standing at the entrance dies', () => {
    const r = start({ invincible: false });
    const rs = runN(r, 2000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});
