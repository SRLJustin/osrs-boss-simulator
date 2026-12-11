// Sarachnis on the real engine over the lair's walk mask (docs/bosses/sarachnis.md): each number of data.ts pinned,
// a full kill with each preset and a death with Invincible off. R1 = replays/bosses/OSRS-Sarachnis.bin, R2 =
// replays/community/bosses/OSRS-Sarachnis-3932-rev236.bin.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, InputPacket, LandedHit, TickReport, Tile } from '../../shared';
import { createItemTables } from '../../engine';
import { loadout } from '../../engine/enginetest';
import {
  ARANEA_BOOTS, ARANEA_MESSAGE, ATTACK_SPEED, BOLT_GFX, CORNERS, DESPAWN_AFTER_DEATH, FLIGHT, HEAL, LEECH_MESSAGE, MAGE_RANGE, MAX_HIT, NPC,
  PLAYER_START, ROOM, SARACHNIS_TILE, SEQ, SOUND, SPAWN_AREA, SPAWN_DEATH_LAG, SPAWN_SPEED, SPOT, WEB_BIND_TICKS, WEB_LOC, WEB_MIN_GAP, flightEnd,
  landTicks,
} from './data';
import { LABEL, SPAWNS_OPTION, START_OPTION } from './fight';
import { noWeb, runN, start, type Run } from './testutil';
import { sarachnisEncounter } from '.';

const PLAYER_REF = { kind: 'player', pid: 0 } as const;

const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const pray = (r: Run, prayer: 'protect_from_melee' | 'protect_from_missiles'): InputPacket => ({ t: r.engine.world.tick, frameId: 0, kind: 'prayer', prayer });
const opnpc = (index: number): InputPacket => ({ t: 0, frameId: 0, kind: 'opnpc', index, op: 2 });
const walk = (x: number, y: number): InputPacket => ({ t: 0, frameId: 0, kind: 'walk', x, y, ctrl: false });
/** Sound ids started in the snapshot after the last tick. */
const soundsNow = (r: Run) => r.engine.snapshot().sounds.map((s) => s.soundId);

/** Every hit landing on the player, with the roll the engine passed. */
function landed(r: Run): { tick: number; label: string; hit: LandedHit }[] {
  const out: { tick: number; label: string; hit: LandedHit }[] = [];
  const inst = r.inst();
  const orig = inst.onPlayerHit!.bind(inst);
  inst.onPlayerHit = (d, label, c, hit) => {
    out.push({ tick: c.now, label, hit: hit! });
    orig(d, label, c, hit);
  };
  return out;
}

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
  it('ranged from out of melee range every 4 ticks with sound 555, the first 1 tick after she appears, landing per the flight time', () => {
    const r = start();
    noWeb(r);
    const rs: TickReport[] = [];
    const throws: number[] = [];
    for (let i = 0; i < 41; i++) {
      rs.push(...runN(r, 1));
      if (soundsNow(r).includes(SOUND.ranged)) throws.push(r.engine.world.tick);
    }
    const atks = r.s().attacks;
    expect(atks[0]!.tick).toBe(1);
    expect(atks.every((a) => a.kind === 'ranged')).toBe(true);
    expect(throws).toEqual(atks.map((a) => a.tick));
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED);
    // Entrance (1842, 9911) from her SW tile (1840, 9900): d 11, lands 5 ticks after the cast.
    expect(atks[0]!.lands - atks[0]!.tick).toBe(5);
    for (const a of atks.filter((x) => x.lands <= 41)) expect(hitsBy([rs[a.lands - 1]!], LABEL.ranged)).toHaveLength(1);
    expect(Math.max(...hitsBy(rs, LABEL.ranged).map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.ranged);
  });

  it('melee from a side tile lands on the attack tick, up to 31, with sound 541', () => {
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

  it('with the player under her she takes one cardinal step a tick and does not attack (R1/R2, 18 steps)', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    const p = { x: SARACHNIS_TILE.x + 2, y: SARACHNIS_TILE.y + 2, plane: 0 };
    let free = -1;
    for (let i = 0; i < 12 && free < 0; i++) {
      r.ctx().placePlayer(p);
      const from = r.boss.tile;
      runN(r, 1);
      const to = r.boss.tile;
      const under = p.x >= from.x && p.x < from.x + 5 && p.y >= from.y && p.y < from.y + 5;
      if (!under) free = r.engine.world.tick;
      else {
        expect(Math.abs(to.x - from.x) + Math.abs(to.y - from.y)).toBe(1);
        expect(r.s().attacks.filter((a) => a.tick === r.engine.world.tick)).toEqual([]);
      }
    }
    expect(free).toBeGreaterThan(2);
  });

  it('her hurt sound 543 plays with every hitsplat on her', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    let splats = 0;
    let hurts = 0;
    for (let i = 0; i < 40; i++) {
      runN(r, 1, () => [opnpc(r.boss.index)]);
      const snap = r.engine.snapshot();
      const key = snap.actors.find((a) => a.kind === 'npc' && a.npcId === NPC.sarachnis)!.key;
      splats += snap.hitsplats.filter((h) => h.target === key && h.kind !== 'heal').length;
      hurts += snap.sounds.filter((s) => s.soundId === SOUND.hurt).length;
    }
    expect(splats).toBeGreaterThan(5);
    expect(hurts).toBe(splats);
  });
});

describe('Sarachnis: healing strike (wiki; R2 heal splats 10 / 5 a tick after the message)', () => {
  it('a successful melee roll (0 included) heals her 5 the tick after it lands, with the leech message on landing', () => {
    const r = start({ [START_OPTION]: 'Beside her' }, loadout(), 4);
    noWeb(r);
    const hits = landed(r);
    r.ctx().setNpcHp(r.boss, 200);
    const msgs: number[] = [];
    const N = 2000;
    for (let i = 0; i < N; i++) {
      // Keep her below full so every heal shows.
      if (r.boss.hp > 300) r.ctx().setNpcHp(r.boss, 200);
      runN(r, 1);
      if (r.engine.snapshot().chat.some((c) => c.text === LEECH_MESSAGE)) msgs.push(r.engine.world.tick);
    }
    const ok = hits.filter((h) => h.label === LABEL.melee && h.hit.accuracy === 'hit');
    expect(ok.length).toBeGreaterThan(10);
    expect(ok.some((h) => h.hit.damage === 0)).toBe(true);
    expect(hits.some((h) => h.label === LABEL.melee && h.hit.accuracy === 'miss')).toBe(true);
    expect(msgs).toEqual(ok.map((h) => h.tick));
    expect(r.s().heals).toEqual(ok.filter((h) => h.tick < N).map((h) => ({ tick: h.tick + 1, amount: HEAL.melee })));
  });

  it('a successful ranged roll heals 10; a prayed hit heals nothing; at full hp the message comes with no heal splat', () => {
    const far = start();
    noWeb(far);
    far.ctx().setNpcHp(far.boss, 300);
    runN(far, 200);
    expect(far.s().heals.length).toBeGreaterThan(2);
    expect(far.s().heals.every((h) => h.amount === HEAL.ranged)).toBe(true);

    const prayed = start({ [START_OPTION]: 'Beside her' });
    noWeb(prayed);
    prayed.ctx().setNpcHp(prayed.boss, 300);
    runN(prayed, 100, (t) => (t === 1 ? [pray(prayed, 'protect_from_melee')] : []));
    expect(prayed.s().heals.filter((h) => h.tick > 3)).toEqual([]);

    const full = start({ [START_OPTION]: 'Beside her' });
    noWeb(full);
    const hits = landed(full);
    let healSplats = 0;
    for (let i = 0; i < 80; i++) {
      runN(full, 1);
      const snap = full.engine.snapshot();
      healSplats += snap.hitsplats.filter((h) => h.kind === 'heal').length;
    }
    expect(hits.some((h) => h.hit.accuracy === 'hit')).toBe(true);
    expect(healSplats).toBe(0);
    expect(full.boss.hp).toBe(full.boss.maxHp);
  });
});

describe('Sarachnis: sticky web (R1/R2, 312 webs)', () => {
  it('comes at least 20 ticks after the last one, one tick in three after that (recorded mean gap 22.0)', () => {
    const r = start({ [START_OPTION]: 'Beside her', [SPAWNS_OPTION]: false }, loadout(), 3);
    runN(r, 3000);
    const webs = r.s().attacks.filter((a) => a.kind === 'web').map((a) => a.tick);
    expect(webs.length).toBeGreaterThan(100);
    const gaps = webs.slice(1).map((t, i) => t - webs[i]!);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(WEB_MIN_GAP);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(mean).toBeGreaterThan(21.3);
    expect(mean).toBeLessThan(22.7);
  });

  it('on a tick her attack is due she makes both: the melee lands and the web flies (62 of 62 recorded)', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    const rs = runN(r, 4);
    r.inst().practice!('web', r.ctx());
    rs.push(...runN(r, 1));
    const now = r.s().attacks.filter((a) => a.tick === 5).map((a) => a.kind);
    expect(now).toEqual(['melee', 'web']);
    expect(hitsBy([rs[4]!], LABEL.melee)).toHaveLength(1);
    expect(soundsNow(r)).toContain(SOUND.melee);
    const me = r.engine.snapshot().actors.find((a) => a.kind === 'npc' && a.npcId === NPC.sarachnis)!;
    expect(me.actionSeq?.seqId).toBe(SEQ.ranged);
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
    // From the middle to a corner: diagonal first, 5 tiles in 3 run ticks (R2 (+2,-2) (+2,-2) (0,-1)); attack the tick after.
    expect(arrived - w.tick).toBe(3);
    const stride = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    expect([stride(SARACHNIS_TILE, path[0]!), stride(path[0]!, path[1]!), stride(path[1]!, path[2]!)]).toEqual([2, 2, 1]);
    expect(Math.abs(path[0]!.x - SARACHNIS_TILE.x)).toBe(2);
    expect(Math.abs(path[0]!.y - SARACHNIS_TILE.y)).toBe(2);
    // Never the corner nearest the middle (north-east, 0 of 50 in R2).
    expect(corner).not.toEqual(CORNERS[3]);
    const next = r.s().attacks.find((a) => a.tick > w.tick)!;
    expect(next.tick).toBe(arrived + 1);
  });

  it('the web loc stands on the bound player tile from the landing tick for the bind (R3 t5947, t5970)', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    runN(r, 2);
    r.inst().practice!('web', r.ctx());
    runN(r, 1);
    const w = r.s().attacks.at(-1)!;
    const webAt = () => (r.engine.snapshot().locs ?? []).filter((l) => l.id === WEB_LOC.id);
    const seen: number[] = [];
    for (let t = r.engine.world.tick + 1; t <= w.lands + WEB_BIND_TICKS + 1; t++) {
      runN(r, 1);
      const p = r.engine.world.player.tile;
      const here = webAt();
      if (here.length) {
        expect(here).toHaveLength(1);
        expect([here[0]!.tile.x, here[0]!.tile.y, here[0]!.shape]).toEqual([p.x, p.y, WEB_LOC.shape]);
        seen.push(t);
      }
    }
    expect(seen[0]).toBe(w.lands);
    expect(seen).toHaveLength(WEB_BIND_TICKS);
    expect(sarachnisEncounter.assets({}).locs).toContain(WEB_LOC.id);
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
    expect((r.engine.snapshot().locs ?? []).some((l) => l.id === WEB_LOC.id)).toBe(false);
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

describe('Sarachnis: spawns (wiki, R1/R2 152 spawns)', () => {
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
    // Clear paths (a spawn waits behind the other one, R2 t2171-2179).
    const [melee, mage] = r.s().spawns;
    r.ctx().moveNpc(melee!, { x: 1835, y: 9897, plane: 0 }, 'teleport');
    r.ctx().moveNpc(mage!, { x: 1847, y: 9897, plane: 0 }, 'teleport');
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

  it('the bolt sends 1683 (hit) or 85 (splash, with sound 227) on the player at the cast, delayed to the bolt end', () => {
    const r = start({ [START_OPTION]: 'Beside her' }, loadout(), 2);
    noWeb(r);
    runN(r, 1);
    r.inst().practice!('spawns', r.ctx());
    const mage = r.s().spawns.find((m) => m.spawn.npcId === NPC.mageSpawn)!;
    const seen = new Set<number>();
    for (let i = 0; i < 120; i++) {
      runN(r, 1);
      const snap = r.engine.snapshot();
      const bolt = snap.projectiles.find((p) => p.spotAnimId === SPOT.bolt && p.startCycle - FLIGHT.start >= 0 && snap.sounds !== undefined);
      if (!r.s().attacks.some((a) => a.kind === 'bolt' && a.tick === r.engine.world.tick)) continue;
      const base = bolt!.startCycle - FLIGHT.start;
      const end = bolt!.endCycle - base;
      const me = snap.actors.find((a) => a.kind === 'player')!;
      const gfx = me.spotAnims.filter((s) => (s.spotAnimId === BOLT_GFX.impact || s.spotAnimId === BOLT_GFX.splash) && s.startCycle >= base);
      expect(gfx).toHaveLength(1);
      expect(gfx[0]!.startCycle - base).toBe(end);
      const splash = snap.sounds.filter((s) => s.soundId === SOUND.splash);
      expect(splash.map((s) => s.startCycle - base)).toEqual(gfx[0]!.spotAnimId === BOLT_GFX.splash ? [end] : []);
      seen.add(gfx[0]!.spotAnimId);
    }
    expect([...seen].sort()).toEqual([BOLT_GFX.splash, BOLT_GFX.impact].sort());
    expect(mage.dead).toBe(false);
  });

  it('the magic spawn casts from up to 8 tiles edge to edge and steps in from 9 (R1/R2: 1516 casts at 1..8)', () => {
    for (const [gap, casts] of [[MAGE_RANGE, true], [MAGE_RANGE + 1, false]] as const) {
      const r = start({ [START_OPTION]: 'Beside her' });
      noWeb(r);
      r.inst().practice!('spawns', r.ctx());
      const mage = r.s().spawns.find((m) => m.spawn.npcId === NPC.mageSpawn)!;
      const melee = r.s().spawns.find((m) => m.spawn.npcId === NPC.meleeSpawn)!;
      r.ctx().damageNpc(melee, 30, PLAYER_REF);
      r.ctx().moveNpc(mage, { x: 1840, y: 9896, plane: 0 }, 'teleport');
      // Player due east of the 2x2 on the room's south edge, `gap` tiles from its east column.
      r.ctx().placePlayer({ x: 1841 + gap, y: 9896, plane: 0 });
      const from = mage.tile;
      runN(r, 1);
      expect(r.s().attacks.some((a) => a.kind === 'bolt')).toBe(casts);
      expect(mage.tile.x !== from.x).toBe(!casts);
    }
  });

  it('a hit on a spawn plays its hurt sound 539', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    r.inst().practice!('spawns', r.ctx());
    const melee = r.s().spawns.find((m) => m.spawn.npcId === NPC.meleeSpawn)!;
    let heard = false;
    for (let i = 0; i < 30 && !heard; i++) {
      runN(r, 1, () => (melee.dead ? [] : [opnpc(melee.index)]));
      heard = soundsNow(r).includes(SOUND.spawnHurt);
    }
    expect(heard).toBe(true);
  });
});

describe('Sarachnis: death', () => {
  it('8318 and 542; her spawns take their hp (539 on their tiles) and die a tick later (8318, 538 on their tiles); all removed 7 ticks after', () => {
    const r = start({ [START_OPTION]: 'Beside her' });
    noWeb(r);
    runN(r, 2);
    r.inst().practice!('spawns', r.ctx());
    runN(r, 3);
    let died = -1;
    for (let i = 0; i < 40 && died < 0; i++) {
      r.ctx().setNpcHp(r.boss, 1);
      runN(r, 1, () => [opnpc(r.boss.index)]);
      if (r.boss.dead) died = r.engine.world.tick;
    }
    const at = (s: number) => r.engine.snapshot().sounds.filter((x) => x.soundId === s);
    expect(at(SOUND.death)).toHaveLength(1);
    expect(at(SOUND.spawnHurt).map((x) => x.range)).toEqual([10, 10]);
    expect(r.s().spawns.every((m) => m.dead && r.s().deaths.get(m.index) === died + SPAWN_DEATH_LAG)).toBe(true);
    runN(r, 1);
    expect(at(SOUND.spawnDeath).map((x) => x.tile !== null)).toEqual([true, true]);
    const seqs = r.engine.snapshot().actors.filter((a) => a.kind === 'npc' && a.npcId !== NPC.sarachnis).map((a) => a.actionSeq?.seqId);
    expect(seqs).toEqual([SEQ.death, SEQ.death]);
    const rs = runN(r, DESPAWN_AFTER_DEATH);
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH - 1)!.status).toBe('running');
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH)!.status).toBe('won');
    expect(r.engine.world.npcs.filter((n) => !n.dead)).toHaveLength(0);
  });
});

describe('Sarachnis: assets', () => {
  it('the manifest holds every npc, seq, projectile, spotanim and server sound a fight emits', () => {
    const m = sarachnisEncounter.assets({});
    const r = start({ [START_OPTION]: 'Beside her' }, loadout(), 5);
    const npcs = new Set<number>();
    const seqs = new Set<number>();
    const spots = new Set<number>();
    const gfx = new Set<number>();
    const sounds = new Set<number>();
    for (let i = 0; i < 600; i++) {
      if (i === 20) r.inst().practice!('spawns', r.ctx());
      // A real kill (a damageNpc outside a tick drops its sounds): hp 1, then the player attacks.
      if (i >= 400 && !r.boss.dead) r.ctx().setNpcHp(r.boss, 1);
      runN(r, 1, () => (i >= 400 && !r.boss.dead ? [opnpc(r.boss.index)] : []));
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind === 'player') {
          for (const s of a.spotAnims) gfx.add(s.spotAnimId);
          continue;
        }
        npcs.add(a.npcId!);
        seqs.add(a.baseSeq);
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
      }
      for (const p of snap.projectiles) spots.add(p.spotAnimId);
      for (const s of snap.sounds) sounds.add(s.soundId);
    }
    for (const id of npcs) expect(m.npcs).toContain(id);
    for (const id of seqs) expect(m.seqs).toContain(id);
    for (const id of [...spots, ...gfx]) expect(m.spotAnims).toContain(id);
    for (const id of Object.values(SOUND)) expect(sounds).toContain(id);
    expect([...spots].sort()).toEqual([SPOT.bolt, SPOT.barb, SPOT.web].sort());
    expect(gfx).toContain(BOLT_GFX.impact);
    expect(gfx).toContain(BOLT_GFX.splash);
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
