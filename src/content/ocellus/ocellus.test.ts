// The Ocellus encounter's timings (docs/bosses/ocellus.md), run on the real engine over the room mask.

import { describe, expect, it } from 'vitest';
import { Collision, INVENTORY_SIZE, RUNE_POUCH_IDS, type InputPacket, type NpcState, type OverlayItem, type TickReport, type Tile } from '../../shared';
import {
  ARENA_SPOT, CORNER, DAMAGE, MIDDLE, NPC, P1, P1_PLAYER_START, P1_SPAWN, P4_COMBAT, SEQ, SPOT, chebyshev, cornerLine, crackIds, expendHits,
  expendDelays, expendShout, fromFootprint, inQuadrant, middleLines, p4PlayerStart, riftSpawn, ringTiles, t, volleyHitDelay,
} from './data';
import { COLOUR, ROUTE_LEAD, SPECIAL_ICON, TTA_COLOUR, TTA_IMMINENT, walkable } from './overlay';
import { loadout } from '../../engine/enginetest';
import { createCollisionMap, createItemTables } from '../../engine';
import { explosionTicks, voidKind } from './phase4';
import { p4RoomLocs } from './room';
import { findPath } from '../../engine/pathfind';
import { PLAYER, hits, pray, room, start, walk } from './testutil';
import { ocellusEncounter } from '.';

type S = ReturnType<typeof start>;

/** Run tick by tick to `to`, collecting the seqs the boss starts. */
function run(s: S, to: number, opts: { each?: (next: number) => void; packets?: Record<number, InputPacket[]>; heal?: boolean } = {}) {
  const seqs: { tick: number; seq: number }[] = [];
  const reports: TickReport[] = [];
  while (s.engine.world.tick < to) {
    const next = s.engine.world.tick + 1;
    if (opts.heal !== false) s.heal();
    opts.each?.(next);
    reports.push(s.engine.runTick(opts.packets?.[next] ?? []));
    const b = s.engine.world.npcs.find((n) => n.spawn.boss);
    const a = b && s.view(b.key)?.actionSeq;
    if (a && a.startCycle === next * 30) seqs.push({ tick: next, seq: a.seqId });
  }
  return { seqs, reports };
}

/** Route stops drawn at most (now, next, after). */
const ROUTE_MAX = 3;
const ticksOf =(seqs: { tick: number; seq: number }[], ...ids: number[]) => seqs.filter((x) => ids.includes(x.seq)).map((x) => x.tick);
const setHp = (n: NpcState, hp: number) => ((n as { hp: number }).hp = hp);

describe('encounter info', () => {
  it('fills the lobby pedestal with the P1 npc and offers Phase 1 and Phase 4', () => {
    expect(ocellusEncounter.info.id).toBe('ocellus');
    expect(ocellusEncounter.info.lobbyNpcId).toBe(16674);
    expect(ocellusEncounter.info.variants?.list.map((v) => v.value)).toEqual(['Phase 1', 'Phase 4']);
    expect(ocellusEncounter.regions({})).toEqual([16472]);
    const m = ocellusEncounter.assets({});
    expect(m.npcs).toEqual(expect.arrayContaining([16674, 16677, 16678]));
    expect(m.spotAnims).toEqual(expect.arrayContaining([4236, 4259, 4262, 4265, 4339, 4349, 4372]));
  });

  it('offers the five wiki example setups in both phases, every item modelled by the engine', () => {
    const items = createItemTables();
    const lists = ocellusEncounter.info.variants!.list.map((v) => v.presets);
    expect(lists[0]).toBe(lists[1]);
    expect(lists[0]!.map((p) => p.name)).toEqual(['Tonalztics + Tbow', 'Inquisitor + Tbow', 'Oathplate + ACB', 'Eclipse + ACB', 'Void + DCB']);
    // Tonalztics and Eclipse leave the sanfew out: one free slot for the book / buckler when the 2h melee goes on.
    const full = { 'Tonalztics + Tbow': INVENTORY_SIZE - 1, 'Eclipse + ACB': INVENTORY_SIZE - 1 } as Record<string, number>;
    for (const p of ocellusEncounter.info.presets) {
      expect(p.inventory.filter(Boolean), p.name).toHaveLength(full[p.name] ?? INVENTORY_SIZE);
      for (const s of Object.values(p.equipment)) expect(items.combat(s!.id), `${p.name} ${s!.id}`).toBeDefined();
      for (const s of p.inventory) if (s && !RUNE_POUCH_IDS.has(s.id)) expect(items.combat(s.id) ?? items.consumable(s.id), `${p.name} ${s.id}`).toBeDefined();
      expect(p.runePouch!.length, p.name).toBeGreaterThanOrEqual(3);
    }
    const first = ocellusEncounter.info.presets[0]!;
    // The wiki's first setup: Tonalztics worn with Book of the Dead, the quiver holding ascension bolts.
    expect([first.equipment.weapon!.id, first.equipment.shield!.id, first.equipment.quiver!.id]).toEqual([28922, 25818, 34696]);
    expect(first.runePouch!.map((r) => r.id)).toEqual([565, 554, 560, 30843]);
    // Each worn weapon fights with its own combat interface (no unarmed fallback) except the thrown Tonalztics.
    for (const p of ocellusEncounter.info.presets.slice(1)) expect(items.combat(p.equipment.weapon!.id)?.weapon?.category, p.name).not.toBe('unarmed');
    expect(items.combat(34715)?.weapon?.styles.map((s) => s.speedDelta)).toEqual([0, 0, -2]);
  });

  it('Tonalztics and Eclipse can wield their two-handed melee weapon in both phases', () => {
    const cases: [string, number, number][] = [['Tonalztics + Tbow', 34715, 25818], ['Eclipse + ACB', 13263, 21000]];
    for (const phase of ['Phase 1', 'Phase 4']) {
      for (const [name, melee, shield] of cases) {
        const p = ocellusEncounter.info.presets.find((x) => x.name === name)!;
        expect(p.inventory.includes(null), name).toBe(true);
        const s = start({ phase }, 1, p);
        const slot = s.engine.world.player.inventory.findIndex((x) => x?.id === melee);
        s.engine.runTick([{ kind: 'inv', slot, obj: melee, op: 1, t: 0, frameId: 0 }]);
        const e = s.engine.world.player.equipment;
        expect([e.weapon?.id, e.shield], `${phase} ${name}`).toEqual([melee, undefined]);
        expect(s.engine.world.player.inventory.some((x) => x?.id === shield), `${phase} ${name}`).toBe(true);
      }
    }
  });
});

describe('geometry (ocellus.md 3.3, 3.5)', () => {
  it('NW corner lines match the recorded crack tiles and rotations', () => {
    // Recorded at the NW corner (4120,5678): column x+2 running south, far (4122,5670), ids 4236/4240/4241.
    const col = cornerLine('NW', 3);
    expect(col.tiles[0]).toEqual(t(4122, 5670));
    expect(col.tiles[7]).toEqual(t(4122, 5677));
    expect(crackIds(col.diagonal, col.rot)).toEqual({ start: 4236, plain: 4240, end: 4241 });
    // Row y+1 running east, far (4130,5679), ids 4239/4246/4247.
    const row = cornerLine('NW', 0);
    expect(row.tiles[0]).toEqual(t(4130, 5679));
    expect(row.tiles[7]).toEqual(t(4123, 5679));
    expect(crackIds(row.diagonal, row.rot)).toEqual({ start: 4239, plain: 4246, end: 4247 });
  });

  it('SW corner lines have the far tiles of the spec and touch his footprint', () => {
    const far = Array.from({ length: 7 }, (_, i) => cornerLine('SW', i).tiles[0]!).map((x) => [x.x - 4120, x.y - 5666]);
    expect(far).toEqual([[10, 1], [10, 2], [1, 10], [2, 10], [10, 10], [9, 10], [10, 9]]);
    for (let i = 0; i < 7; i++) expect(fromFootprint(CORNER.SW, cornerLine('SW', i).tiles[7]!)).toBe(1);
  });

  it('middle line B far tiles turn 90 degrees clockwise per set: (-5,-6), (-6,7), (7,8), (8,-5)', () => {
    const far = [0, 1, 2, 3].map((r) => middleLines(r).b.tiles[0]!).map((x) => [x.x - MIDDLE.x, x.y - MIDDLE.y]);
    expect(far).toEqual([[-5, -6], [-6, 7], [7, 8], [8, -5]]);
    // Recorded set: A from (4133,5666) south-east (4251 / 4258), B from (4121,5666) south-west (4248 / 4252).
    const { a, b } = middleLines(0);
    expect(a.tiles[0]).toEqual(t(4133, 5666));
    expect(a.tiles[5]).toEqual(t(4128, 5671));
    expect(crackIds(a.diagonal, a.rot).start).toBe(4251);
    expect(crackIds(b.diagonal, b.rot)).toMatchObject({ start: 4248, plain: 4252 });
  });

  it('volley hit delay: end 95 (<= 4 tiles) -> T+3, end 125 -> T+4', () => {
    expect([0, 4, 5, 10].map(volleyHitDelay)).toEqual([3, 3, 4, 4]);
  });

  it('expend: max(1, floor(meter / 16)) hits, shout by meter', () => {
    expect([0, 15, 35, 38, 48, 62, 68, 96].map(expendHits)).toEqual([1, 1, 2, 2, 3, 3, 4, 6]);
    expect([0, 38, 48, 68, 96].map(expendShout)).toEqual(['Death... awaits...', 'Death... awaits...', 'Eradicate...', 'Eradicate...', 'Embrace... annihilation...']);
  });
});

describe('Phase 1 start and volleys (ocellus.md 3.1, 3.2)', () => {
  it('spawns 16674 at (4126,5669), volleys at +4 and +9 and charges at +15', () => {
    const s = start({ p1Middle: false });
    expect(s.boss().spawn.npcId).toBe(NPC.p1);
    expect(s.boss().tile).toEqual(P1_SPAWN);
    expect(s.engine.world.player.tile).toEqual(P1_PLAYER_START);
    const { seqs } = run(s, 15);
    expect(ticksOf(seqs, SEQ.charge)).toEqual([15]);
    // Two real volleys; a north first corner adds the empty 14807 on +14, a south one ends on a 14807 at +9.
    const north = ['NW', 'NE'].includes(s.inst().phase1!.state().tour[0]!);
    expect(ticksOf(seqs, SEQ.volley, SEQ.volleyLast)).toEqual(north ? [4, 9, 14] : [4, 9]);
    expect(seqs.find((x) => x.tick === 9)!.seq).toBe(north ? SEQ.volley : SEQ.volleyLast);
    expect(s.queued.filter((x) => x.hit.label.startsWith('Ocellus ') && x.hit.style !== 'typeless').map((x) => x.tick)).toEqual([4, 9]);
  });

  it('walks to a corner one tile a tick and is on it by the first charge', () => {
    const s = start({ p1Middle: false });
    run(s, 15);
    const corner = s.inst().phase1!.state().corner!;
    expect(s.boss().tile).toEqual(CORNER[corner]);
  });

  it('sends one projectile from his centre with end 95 / 125 by distance, and lands on T + floor(end / 30)', () => {
    const s = start({ p1Style: 'Magic', p1Middle: false });
    run(s, 4);
    const p = s.engine.snapshot().projectiles[0]!;
    expect(p.spotAnimId).toBe(SPOT.magicProj);
    expect(p.startCycle - 4 * 30).toBe(30);
    const centre = { x: s.boss().tile.x + 1, y: s.boss().tile.y + 1 };
    const d = Math.max(Math.abs(P1_PLAYER_START.x - centre.x), Math.abs(P1_PLAYER_START.y - centre.y));
    expect(p.endCycle - 4 * 30).toBe(d <= 4 ? 95 : 125);
    const q = s.queued.find((x) => x.tick === 4)!;
    expect(q.hit.prayerTick).toBe(4 + volleyHitDelay(d));
    expect(q.hit.style).toBe('magic');
    expect(q.hit.maxHit).toBe(24);
  });

  it('prayer on the landing tick blocks it; on at launch but off by the landing does not', () => {
    const s = start({ p1Style: 'Magic', p1Middle: false });
    run(s, 4);
    const land = s.queued.find((x) => x.tick === 4)!.hit.prayerTick;
    const on = run(s, land, { packets: { [land]: [pray('protect_from_magic')] } });
    const h = hits(on.reports, 'Ocellus magic')[0]!;
    expect(h.tick).toBe(land);
    expect(h.prayed).toBe('protect_from_magic');
    expect(h.damage).toBe(0);

    const s2 = start({ p1Style: 'Ranged', p1Middle: false });
    run(s2, 4, { packets: { 4: [pray('protect_from_missiles')] } });
    const land2 = s2.queued.find((x) => x.tick === 4)!.hit.prayerTick;
    const off = run(s2, land2, { packets: { [land2]: [pray('protect_from_missiles')] } }); // toggled off on the landing tick
    expect(hits(off.reports, 'Ocellus ranged')[0]!.prayed).toBeNull();
  });
});

describe('Phase 1 corner charge set (ocellus.md 3.3, 3.4)', () => {
  it('7 charges 2 apart from C0, shout at C0+15, explosion at C0+18, volleys +3 +8 +13, next charge +19', () => {
    const s = start({ p1Middle: false, p1Volleys: true }, 3);
    let shout = -1;
    const { seqs } = run(s, 47, { each: (next) => (next === 31 ? (shout = s.engine.snapshot().chat.length) : undefined) });
    expect(ticksOf(seqs, SEQ.charge).filter((x) => x < 34)).toEqual([15, 17, 19, 21, 23, 25, 27]);
    expect(ticksOf(seqs, SEQ.explode)).toEqual([33]);
    const vol = ticksOf(seqs, SEQ.volley, SEQ.volleyLast).filter((x) => x > 33);
    expect(vol.slice(0, 3)).toEqual([36, 41, 46]);
    // The corner shout is the chat line of tick 30 (C0 + 15), read before tick 31 runs.
    expect(shout).toBe(1);
    // 4th volley at T+18 only sometimes; the next corner's first charge at T+19 (after walking there).
    const s2 = start({ p1Middle: false }, 3);
    const r2 = run(s2, 33 + 19 + 12);
    expect(ticksOf(r2.seqs, SEQ.charge).filter((x) => x > 33)[0]).toBe(52);
  });

  it('reaches every next corner in time: a corner set every 37 ticks over 20 seeds', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = start({ p1Middle: false, p1Volleys: false }, seed);
      const { seqs } = run(s, 15 + 37 * 5);
      const firsts = ticksOf(seqs, SEQ.charge).filter((x, i, a) => i === 0 || x - a[i - 1]! > 2);
      expect(firsts).toEqual([15, 52, 89, 126, 163, 200]);
    }
  });

  it('crack mapanims: far tile start id delay 60, inward 61..67; end ids at charge +5 delays 0..7', () => {
    const s = start({ p1Middle: false });
    run(s, 15);
    const snap = s.engine.snapshot();
    const cracks = snap.mapAnims.filter((m) => m.spotAnimId >= 4236 && m.spotAnimId <= 4259);
    expect(cracks).toHaveLength(8);
    expect(cracks.map((m) => m.startCycle - 15 * 30)).toEqual([60, 61, 62, 63, 64, 65, 66, 67]);
    run(s, 20);
    const ends = s.engine.snapshot().mapAnims.filter((m) => m.startCycle >= 20 * 30 && [4241, 4243, 4245, 4247, 4253, 4255, 4257, 4259].includes(m.spotAnimId));
    expect(ends.map((m) => m.startCycle - 20 * 30)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('a player on the line at charge +4 is hit at +5 for 2-6; off it the meter rises', () => {
    const s = start({ p1Middle: false, p1Volleys: false });
    run(s, 15);
    const line = s.engine.snapshot().mapAnims.filter((m) => m.spotAnimId >= 4236 && m.spotAnimId <= 4259).map((m) => m.tile);
    const r = run(s, 20, { each: (next) => next === 19 && s.ctx().placePlayer(line[7]!) });
    const h = hits(r.reports, 'Ocellus crack');
    expect(h.map((x) => x.tick)).toEqual([20]);
    const q = s.queued.find((x) => x.hit.label === 'Ocellus crack')!;
    expect(q.tick).toBe(20);
    expect([q.hit.minHit, q.hit.maxHit]).toEqual([DAMAGE.crack.min, DAMAGE.crack.max]);
    expect(q.hit.blockedByPrayer).toBe(false);
    expect(s.inst().phase1!.state().meter).toBe(0);
    // The next line (charge 17, decide 21) is not stood on: +2.
    run(s, 22, { each: (next) => next === 21 && s.ctx().placePlayer(P1_PLAYER_START) });
    expect(s.inst().phase1!.state().meter).toBe(2);
  });

  it('explosion: within 2 tiles of his 3x3 on T is hit at T+1 for 25-35; 3 out is not', () => {
    for (const [d, hit] of [[2, true], [3, false]] as const) {
      const s = start({ p1Middle: false, p1Volleys: false });
      run(s, 32);
      const b = s.boss().tile;
      const tile: Tile = t(b.x + 2 + d, b.y + 1);
      const r = run(s, 34, { each: (next) => next === 33 && s.ctx().placePlayer(fromFootprint(b, tile) === d ? tile : t(b.x - d, b.y + 1)) });
      const h = hits(r.reports, 'Ocellus explosion');
      expect(h.map((x) => x.tick)).toEqual(hit ? [34] : []);
      if (hit) expect(s.queued.find((x) => x.hit.label === 'Ocellus explosion')!.hit).toMatchObject({ minHit: 25, maxHit: 35, blockedByPrayer: false });
    }
  });

  it('explosion floor graphics on the 40 ring tiles at T+1, ring 1 delay 0, ring 2 delay 2; only 4261 on him', () => {
    const s = start({ p1Middle: false, p1Volleys: false });
    run(s, 33);
    const spots = s.bossView().spotAnims.filter((x) => x.startCycle === 33 * 30).map((x) => x.spotAnimId);
    expect(spots).toEqual([SPOT.explodeNpc]);
    expect(s.engine.snapshot().mapAnims.filter((m) => m.spotAnimId >= 4262 && m.spotAnimId <= 4265)).toEqual([]);
    run(s, 34);
    const b = s.boss().tile;
    const floor = s.engine.snapshot().mapAnims.filter((m) => m.spotAnimId >= 4262 && m.spotAnimId <= 4265);
    expect(floor.length).toBe(ringTiles(b, 2).filter((x) => walkable(s.engine.world, x)).length);
    for (const m of floor) expect(m.startCycle - 34 * 30).toBe(fromFootprint(b, m.tile) === 1 ? 0 : 2);
  });
});

describe('Phase 1 middle sets and expend (ocellus.md 3.5, 3.6)', () => {
  it('at <= 2/3 hp: no shout, teleport out on the slot, in at +4, charges +4 +8s, explosions +6, expend', () => {
    const s = start({ p1Volleys: true, p1Charges: false });
    // Volley slots 4, 9, 14 ...; drop him under 2/3 before the slot at 4.
    setHp(s.boss(), Math.floor(2500 * 0.66));
    const said: string[] = [];
    const first = run(s, 9, { each: () => said.push(...s.engine.snapshot().chat.map((l) => l.text)) });
    expect(said).not.toContain('You... will disappear...');
    const { seqs: rest } = run(s, 59);
    const seqs = [...first.seqs, ...rest];
    expect(ticksOf(seqs, SEQ.teleportOut)).toEqual([4]);
    expect(ticksOf(seqs, SEQ.teleportIn)).toEqual([8]);
    expect(ticksOf(seqs, SEQ.charge)).toEqual([12, 20, 28, 36]);
    expect(ticksOf(seqs, SEQ.explode)).toEqual([18, 26, 34, 42]);
    expect(ticksOf(seqs, SEQ.expend)).toEqual([46]);
    // Volleys again at expend +7 and +12.
    expect(ticksOf(seqs, SEQ.volley, SEQ.volleyLast).filter((x) => x > 46).slice(0, 2)).toEqual([53, 58]);
  });

  it('teleports in to the middle tile (4126,5672)', () => {
    const s = start({ p1Volleys: true, p1Charges: false });
    setHp(s.boss(), Math.floor(2500 * 0.66));
    run(s, 8);
    expect(s.boss().tile).toEqual(MIDDLE);
    expect(s.bossView().moveMode).toBe('teleport');
  });

  it('line A decides at charge +3 and hits +4, line B decides +5 and hits +6', () => {
    const s = start({ p1Volleys: false, p1Charges: false });
    s.inst().practice!('forceMiddle', s.ctx());
    // No volleys: slots still tick (4), the forced middle goes out at 4, charge at 12.
    run(s, 12);
    const snap = s.engine.snapshot().mapAnims.filter((m) => m.startCycle >= 12 * 30 && m.spotAnimId >= 4248 && m.spotAnimId <= 4259);
    const a = snap.filter((m) => m.startCycle - 12 * 30 < 60).map((m) => m.tile);
    const b = snap.filter((m) => m.startCycle - 12 * 30 >= 60).map((m) => m.tile);
    expect(a).toHaveLength(6);
    expect(b).toHaveLength(6);
    const ra = run(s, 16, { each: (next) => next === 15 && s.ctx().placePlayer(a[0]!) });
    expect(hits(ra.reports, 'Ocellus crack').map((x) => x.tick)).toEqual([16]);
    const rb = run(s, 18, { each: (next) => next === 17 && s.ctx().placePlayer(b[0]!) });
    expect(hits(rb.reports, 'Ocellus crack').map((x) => x.tick)).toEqual([18]);
  });

  it('expend: shout at the 4th explosion +2, hits 17-19 by meter landing by their 4307 delay, no prayer', () => {
    const s = start({ p1Volleys: false, p1Charges: false });
    s.inst().practice!('forceMiddle', s.ctx());
    const lines: string[] = [];
    run(s, 44, { each: () => s.ctx().placePlayer(P1_PLAYER_START) });
    for (const l of s.engine.snapshot().chat) lines.push(l.text);
    const meter = 8 * 3; // 8 lines nobody stood on
    expect(lines).toContain(expendShout(meter));
    run(s, 49);
    const ex = s.queued.filter((x) => x.hit.label === 'Ocellus expend');
    // The player is 9 from his footprint: far delays 54, 60, ... -> 46 + floor((d + 18) / 30).
    expect(ex.map((x) => x.hit.applyTick)).toEqual(expendDelays(expendHits(meter), false).map((d) => 46 + Math.floor((d + 18) / 30)));
    expect(s.engine.snapshot().actors[0]!.spotAnims.filter((x) => x.spotAnimId === SPOT.expendHit).map((x) => x.startCycle - 46 * 30)).toEqual(expendDelays(expendHits(meter), false));
    expect(ex[0]!.hit).toMatchObject({ minHit: 17, maxHit: 19, blockedByPrayer: false });
    expect(s.inst().phase1!.state().meter).toBe(0);
  });

  it('end of P1 off the middle: out D+2, in on the middle D+5, 14814 D+7, 14837 D+14, then won [REC 18 of 18]', () => {
    const s = start({ p1Volleys: false, p1Charges: false, p1Middle: false });
    run(s, 2);
    const b = s.boss();
    expect(b.tile).not.toEqual(MIDDLE);
    s.inst().controller(b)!.onDeath!(b, s.ctx());
    const { seqs, reports } = run(s, 16);
    expect(ticksOf(seqs, SEQ.teleportOut)).toEqual([4]);
    expect(ticksOf(seqs, SEQ.teleportIn)).toEqual([7]);
    expect(ticksOf(seqs, SEQ.p1End)).toEqual([9]);
    expect(ticksOf(seqs, SEQ.p2Start)).toEqual([16]);
    expect(s.boss().tile).toEqual(MIDDLE);
    expect(reports.at(-2)!.status).toBe('running');
    expect(reports.at(-1)!.status).toBe('won');
  });

  it('end of P1 in the middle: no teleport, 14814 at D+3, 14837 at D+10 [REC 17 of 17]', () => {
    const s = start({ p1Volleys: false, p1Charges: false, p1Middle: false });
    run(s, 2);
    const b = s.boss();
    s.ctx().moveNpc(b, MIDDLE, 'teleport');
    s.inst().controller(b)!.onDeath!(b, s.ctx());
    const { seqs } = run(s, 12);
    expect(ticksOf(seqs, SEQ.teleportOut, SEQ.teleportIn)).toEqual([]);
    expect(ticksOf(seqs, SEQ.p1End)).toEqual([5]);
    expect(ticksOf(seqs, SEQ.p2Start)).toEqual([12]);
  });
});

describe('Phase 4 cycle (ocellus.md 4.1, 4.2)', () => {
  const p4 = (extra: Record<string, boolean | string> = {}, seed = 1) => start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, ...extra }, seed);

  it('starts on the corner tile at 25% of the pool with the player in the quadrant; only the quadrant is floor', () => {
    const s = p4();
    expect(s.boss().spawn.npcId).toBe(NPC.p3);
    expect(s.boss().tile).toEqual(CORNER.SW);
    expect(s.boss().hp).toBe(Math.round(P4_COMBAT.hitpoints * 0.25));
    expect(s.engine.world.player.tile).toEqual(p4PlayerStart('SW'));
    expect(inQuadrant('SW', s.engine.world.player.tile.x, s.engine.world.player.tile.y)).toBe(true);
    // The cross is gone.
    expect(s.engine.world.collision.flags(4126, 5668, 1) & 0x100).toBe(0x100);
    expect(s.engine.world.collision.flags(4124, 5669, 1) & 0x100).toBe(0);
    // The run's changes never reach the shared arena map.
    expect(s.collision.flags(4126, 5668, 1) & 0x100).toBe(0);
  });

  it('deflect X = End + 3, loop X+2, wind X+3 and X+34, land X+21, quadrant attacks X+24 and X+52, wind end X+50, next deflect X+60', () => {
    const s = p4({ p4Rifts: false });
    const { seqs } = run(s, 3 + 61);
    const x = 3;
    expect(ticksOf(seqs, SEQ.deflectIn)).toEqual([x, x + 60]);
    expect(ticksOf(seqs, SEQ.deflectLoop)).toEqual([x + 2]);
    expect(ticksOf(seqs, SEQ.windStart)).toEqual([x + 3, x + 34]);
    expect(ticksOf(seqs, SEQ.deflectOut)).toEqual([x + 21]);
    expect(ticksOf(seqs, SEQ.quadrantAttack)).toEqual([x + 24, x + 52]);
    expect(ticksOf(seqs, SEQ.windEnd)).toEqual([x + 50]);
  });

  it('void: under him + 1 from X to X+21, the rest from X+31 to X+50', () => {
    expect([0, 20, 21, 30, 31, 49, 50, 59].map(voidKind)).toEqual(['under', 'under', null, null, 'around', 'around', null, null]);
  });

  it('void floor damage the tick after standing on it', () => {
    const s = p4({ p4Void: true, p4Wind: false, p4Attack: false, p4Rifts: false });
    const r = run(s, 6, { each: (next) => next === 4 && s.ctx().placePlayer(t(CORNER.SW.x + 3, CORNER.SW.y + 1)) });
    // Placed before tick 4 runs = on it at the end of tick 3 (X): hit on 4, 5, 6.
    expect(hits(r.reports, 'Void floor').map((x) => x.tick)).toEqual([4, 5, 6]);
  });

  it('wind: floor(hp / 2) at F+1, telegraph at F+3, explosions on the tile of E-1 at F+6..F+16, hit E+1 if still there', () => {
    const s = p4({ p4Attack: false, p4Rifts: false });
    const f = 6;
    run(s, f + 1, { heal: false });
    const wind = s.queued.find((x) => x.hit.label === 'Ocellus wind')!;
    expect(wind.hit.applyTick).toBe(f + 1);
    expect(wind.hit.minHit).toBe(49);
    expect(wind.hit.maxHit).toBe(49);
    run(s, f + 3);
    expect(s.view('p0')!.spotAnims.some((x) => x.spotAnimId === SPOT.voidTelegraph && x.startCycle === (f + 3) * 30)).toBe(true);
    expect(explosionTicks(f)).toEqual([12, 14, 16, 18, 20, 22]);
    // Stand still through the first: hit at 13. Step during 14 (the second's E): not hit.
    const here = s.engine.world.player.tile;
    const r = run(s, 15, { packets: { 14: [walk(here.x + 1, here.y)] } });
    expect(hits(r.reports, 'Ocellus explosion').map((x) => x.tick)).toEqual([13]);
    expect(s.queued.find((x) => x.hit.label === 'Ocellus explosion')!.hit).toMatchObject({ minHit: 14, maxHit: 16 });
  });

  it('a perfect dodge (one tile off the explosion on E) ends the attack cooldown for E+1; running 2 or staying does not', () => {
    const timerAfter = (dx: number): number => {
      const s = p4({ p4Attack: false, p4Rifts: false });
      run(s, 13);
      const here = s.engine.world.player.tile;
      // As after an attack on 13 with a 5-tick weapon.
      (s.engine.world.player as { attackTimer: number }).attackTimer = 4;
      run(s, 15, { packets: dx ? { 14: [walk(here.x - dx, here.y)] } : {} });
      expect(chebyshev(s.engine.world.player.tile, here)).toBe(dx);
      return s.engine.world.player.attackTimer;
    };
    expect(timerAfter(1)).toBe(0);
    expect(timerAfter(2)).toBe(2);
    expect(timerAfter(0)).toBe(2);
  });

  it('the explosion mapanim lands at E on the tile of E-1', () => {
    const s = p4({ p4Attack: false, p4Rifts: false });
    run(s, 11);
    const tile = s.engine.world.player.tile;
    run(s, 12, { packets: { 12: [walk(tile.x + 1, tile.y)] } });
    expect(s.engine.world.player.tile).not.toEqual(tile);
    const m = s.engine.snapshot().mapAnims.find((x) => x.spotAnimId === SPOT.voidExplosion)!;
    expect(m.startCycle).toBe(12 * 30);
    // The tile the player stood on at the end of 11, not where he went on 12.
    expect(m.tile).toEqual(tile);
  });

  it('soul fragment: idle from F+13 for 12 ticks (F+7 after wind 2), heals the wind damage', () => {
    const s = p4({ p4Attack: false, p4Rifts: false });
    run(s, 7, { heal: false });
    const orb = s.inst().phase4!.view().orb!;
    expect(orb.idleFrom).toBe(6 + 13);
    expect(orb.until).toBe(6 + 13 + 11);
    run(s, orb.idleFrom - 1, { heal: false });
    const before = s.engine.world.player.skills.hitpoints.current;
    run(s, orb.idleFrom + 1, { heal: false, each: (next) => next === orb.idleFrom && s.ctx().placePlayer(orb.tile) });
    expect(s.engine.world.player.skills.hitpoints.current).toBeGreaterThan(before);
    expect(s.inst().phase4!.view().orb).toBeNull();
    const s2 = p4({ p4Attack: false, p4Rifts: false });
    run(s2, 3 + 35);
    expect(s2.inst().phase4!.view().orb!.idleFrom).toBe(3 + 34 + 7);
  });

  it('soul fragment lies on the quadrant floor, never on the map pockets outside the room [REC 113 of 113]', () => {
    // The room mask plus walkable map tiles outside the room box (region 16472 plane 1 collision).
    const pockets = [t(4109, 5662), t(4109, 5663), t(4109, 5664), t(4110, 5662)];
    for (let x = 4116; x <= 4119; x++) for (let y = 5654; y <= 5656; y++) pockets.push(t(x, y));
    const inner = room();
    const map = () => {
      const m = createCollisionMap(4100, 5645, 50, 55);
      for (let x = 4100; x < 4150; x++) for (let y = 5645; y < 5700; y++) {
        const inBox = x >= 4115 && x <= 4139 && y >= 5660 && y <= 5685;
        const f = inBox ? inner.flags(x, y, 1) : pockets.some((p) => p.x === x && p.y === y) ? 0 : Collision.Object;
        if (f) m.add(x, y, 1, f);
      }
      return m;
    };
    let off = 0;
    for (let seed = 1; seed <= 150; seed++) {
      for (const at of [t(4115, 5669), t(4122, 5662)]) {
        const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, p4Attack: false, p4Rifts: false }, seed, loadout(), map());
        run(s, 7, { each: (next) => next === 6 && s.ctx().placePlayer(at) });
        const orb = s.inst().phase4!.view().orb!;
        expect(chebyshev(orb.tile, at)).toBeGreaterThanOrEqual(3);
        if (orb.tile.x < 4115 || orb.tile.y < 5660 || !inQuadrant('SW', orb.tile.x, orb.tile.y)) off++;
      }
    }
    expect(off).toBe(0);
  });

  it('soul fragment heals exactly the wind it came from, also across an Invincible reset [REC 69 of 69 pickups]', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const s = p4({ p4Void: true, p4Rifts: false, invincible: true }, seed);
      const pairs: [number, number][] = [];
      let drained = -1;
      const { reports } = run(s, 130, {
        heal: false,
        each: (next) => {
          const orb = s.inst().phase4!.view().orb;
          if (orb && next === orb.idleFrom) s.ctx().placePlayer(orb.tile);
        },
      });
      for (const r of reports) for (const e of r.events) {
        if (e.kind === 'hit' && e.label === 'Ocellus wind') drained = e.damage;
        if (e.kind === 'heal' && e.target.kind === 'player') pairs.push([drained, e.amount]);
      }
      expect(pairs.length).toBeGreaterThan(2);
      for (const [d, h] of pairs) expect(h).toBe(d);
    }
  });

  const quiet = { p4Attack: false, p4Rifts: false, p4Deflect: false };
  const tbow = loadout({ equipment: { weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 500 } } });
  const healTicks = (rs: readonly TickReport[]) => rs.flatMap((r) => r.events.filter((e) => e.kind === 'heal' && e.target.kind === 'player').map(() => r.tick));

  it('soul fragment: picked up the tick after you reach it, from that tile even if you step off then [REC 80 of 80; replays/bosses/tfa 2raids-01 2373-2374]', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, ...quiet }, 1);
    run(s, 7);
    const orb = s.inst().phase4!.view().orb!;
    const next = ringTiles(orb.tile, 1).find((x) => fromFootprint(s.boss().tile, x) >= 2 && walkable(s.engine.world, x))!;
    const arrive = orb.idleFrom + 2;
    const { reports } = run(s, arrive + 3, {
      each: (n) => n === arrive - 1 && s.ctx().placePlayer(next),
      // Onto it on `arrive`, straight off it again on the next tick.
      packets: { [arrive]: [walk(orb.tile.x, orb.tile.y)], [arrive + 1]: [walk(next.x, next.y)] },
    });
    expect(reports.find((r) => r.tick === arrive)!.events.some((e) => e.kind === 'heal')).toBe(false);
    expect(healTicks(reports)).toEqual([arrive + 1]);
    expect(s.engine.world.player.tile).toEqual(next);
  });

  it('soul fragment: ending the tick before its first idle tick on it and stepping off still picks it up [REC 111 of 113; replays/bosses/tfa ...-Ocellus-02 2358-2359]', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, ...quiet }, 1);
    run(s, 7);
    const orb = s.inst().phase4!.view().orb!;
    const next = ringTiles(orb.tile, 1).find((x) => fromFootprint(s.boss().tile, x) >= 2 && walkable(s.engine.world, x))!;
    const arrive = orb.idleFrom - 1;
    const { reports } = run(s, orb.idleFrom + 3, {
      each: (n) => n === arrive - 1 && s.ctx().placePlayer(next),
      packets: { [arrive]: [walk(orb.tile.x, orb.tile.y)], [orb.idleFrom]: [walk(next.x, next.y)] },
    });
    expect(healTicks(reports)).toEqual([orb.idleFrom]);
    // Taken on its first idle tick: no idle graphic is sent for it.
    expect(s.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.orbIdle)).toEqual([]);
  });

  it('soul fragment: on it only while it is still spawning picks nothing up [REC ...-2raids-01 5027, ...-06 2408]', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, ...quiet }, 1);
    run(s, 7);
    const orb = s.inst().phase4!.view().orb!;
    const next = ringTiles(orb.tile, 1).find((x) => fromFootprint(s.boss().tile, x) >= 2 && walkable(s.engine.world, x))!;
    const arrive = orb.idleFrom - 3;
    const { reports } = run(s, orb.idleFrom + 3, {
      each: (n) => n === arrive - 1 && s.ctx().placePlayer(next),
      packets: { [arrive]: [walk(orb.tile.x, orb.tile.y)], [arrive + 1]: [walk(next.x, next.y)] },
    });
    expect(healTicks(reports)).toEqual([]);
    expect(s.inst().phase4!.view().orb).not.toBeNull();
  });

  it('soul fragment: a pickup leaves your attack running', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, ...quiet }, 1, tbow);
    run(s, 7);
    const orb = s.inst().phase4!.view().orb!;
    const attackTicks: number[] = [];
    const { reports } = run(s, orb.idleFrom + 15, {
      packets: { 8: [{ t: 0, frameId: 0, kind: 'opnpc', index: s.boss().index, op: 2 }] },
      // Moved onto it with the attack kept (no walk click).
      each: (n) => n === orb.idleFrom && s.ctx().placePlayer(orb.tile),
    });
    for (const r of reports) if (r.events.some((e) => e.kind === 'attack' && e.source.kind === 'player')) attackTicks.push(r.tick);
    // Placed before idleFrom runs = on it at the end of idleFrom - 1.
    expect(healTicks(reports)).toEqual([orb.idleFrom]);
    expect(s.engine.world.player.interaction?.npcIndex).toBe(s.boss().index);
    expect(attackTicks.some((t) => t > orb.idleFrom + 1)).toBe(true);
    // Never a gap longer than the bow's 6 ticks on its accurate style (a perfect dodge can shorten one).
    for (let i = 1; i < attackTicks.length; i++) expect(attackTicks[i]! - attackTicks[i - 1]!).toBeLessThanOrEqual(6);
  });

  it('soul fragment tiles: wind 1 two or more from his 3x3, wind 2 on the ring 1 from it [REC 60 of 61, 52 of 52]', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = p4({ p4Attack: false, p4Rifts: false }, seed);
      run(s, 7);
      const o1 = s.inst().phase4!.view().orb;
      if (o1) expect(fromFootprint(s.boss().tile, o1.tile)).toBeGreaterThanOrEqual(2);
      run(s, 3 + 35);
      const o2 = s.inst().phase4!.view().orb!;
      expect(fromFootprint(s.boss().tile, o2.tile)).toBe(1);
      expect(inQuadrant('SW', o2.tile.x, o2.tile.y)).toBe(true);
    }
  });

  it('melee arena loop spotanim at X+32, 35, ..., 47 [REC every cycle]', () => {
    const s = p4({ p4Wind: false, p4Attack: false, p4Rifts: false });
    const loop = ARENA_SPOT.SW + 4;
    const at: number[] = [];
    run(s, 3 + 55, {
      each: (next) => {
        if (next < 2) return;
        const prev = next - 1;
        if (s.bossView().spotAnims.some((x) => x.spotAnimId === loop && x.startCycle === prev * 30)) at.push(prev - 3);
      },
    });
    expect(at).toEqual([32, 35, 38, 41, 44, 47]);
  });

  it('a Void Rift idles on its cache def stand seq, not -1', () => {
    expect(riftSpawn(t(4120, 5670), 808).standSeq).toBe(808);
  });

  it('quadrant attack: style spotanim at H, prayer on at H+5 decides (5-11 prayed, 20-51 not)', () => {
    const s = p4({ p4Wind: false, p4Rifts: false, p4Style: 'Magic' });
    run(s, 27);
    expect(s.bossView().spotAnims.some((x) => x.spotAnimId === SPOT.hybridMagic && x.startCycle === 27 * 30)).toBe(true);
    const q = s.queued.find((x) => x.hit.label === 'Ocellus quadrant magic')!;
    expect(q.tick).toBe(27);
    expect(q.hit).toMatchObject({ prayerTick: 32, applyTick: 32, minHit: 20, maxHit: 51, prayed: { minHit: 5, maxHit: 11 } });
    const r = run(s, 32, { packets: { 32: [pray('protect_from_magic')] } });
    const h = hits(r.reports, 'Ocellus quadrant magic')[0]!;
    expect(h.tick).toBe(32);
    expect(h.prayed).toBe('protect_from_magic');
  });

  it('rifts: 2 before the 2nd deflect, then 3, 4, 5, 5; detonate at spawn +30 unless killed', () => {
    const s = p4({ p4Wind: false, p4Attack: false });
    const counts: number[] = [];
    for (let k = 0; k < 5; k++) {
      run(s, 3 + 59 + 60 * k);
      counts.push(s.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.rift && n.spawnTick === 3 + 59 + 60 * k).length);
    }
    expect(counts).toEqual([2, 3, 4, 5, 5]);
    const s2 = p4({ p4Wind: false, p4Attack: false });
    const r = run(s2, 62 + 30);
    expect(hits(r.reports, 'Void Rift').map((x) => x.tick)).toEqual([92, 92]);
    expect(s2.queued.find((x) => x.hit.label === 'Void Rift')!.hit).toMatchObject({ minHit: 8, maxHit: 23 });
    const s3 = p4({ p4Wind: false, p4Attack: false });
    run(s3, 62);
    const rifts = s3.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.rift);
    for (const rf of rifts) s3.inst().controller(rf)!.onDeath!(rf, s3.ctx());
    expect(hits(run(s3, 92).reports, 'Void Rift')).toHaveLength(0);
  });

  it('deflects: melee while he floats, the other styles while the void is around him', () => {
    const s = p4({ p4Wind: false, p4Attack: false, p4Rifts: false });
    run(s, 5);
    const b = s.boss();
    const ctl = s.inst().controller(b)!;
    expect(ctl.modifyIncoming!(b, { source: PLAYER, style: 'melee', damage: 40 }, s.ctx())).toBe(0);
    expect(ctl.modifyIncoming!(b, { source: PLAYER, style: 'ranged', damage: 40 }, s.ctx())).toBe(40);
  });

  it('death: 14872 with 4274/4275/4276, then won', () => {
    const s = p4({ p4Wind: false, p4Attack: false, p4Rifts: false });
    run(s, 4);
    const b = s.boss();
    s.inst().controller(b)!.onDeath!(b, s.ctx());
    run(s, 5);
    expect(s.bossView().actionSeq).toMatchObject({ seqId: SEQ.death, startCycle: 4 * 30 });
    expect(s.bossView().spotAnims.map((x) => x.spotAnimId)).toEqual(expect.arrayContaining([SPOT.death, SPOT.deathSkirt, SPOT.deathCrack]));
    expect(s.inst().status(s.ctx())).toBe('won');
  });
});

describe('helper overlays', () => {
  it('attack tiles: on by default, the engine marks him in P1 and P4 while he lives', () => {
    expect(ocellusEncounter.info.options.find((o) => o.id === 'ovAttackTiles')?.default).toBe(true);
    for (const phase of ['Phase 1', 'Phase 4']) {
      const s = start({ phase, ovAttackTiles: true, p4Rifts: false });
      run(s, 2);
      expect(s.engine.snapshot().overlay).toContainEqual({ kind: 'attackTiles', actor: s.boss().key });
    }
    const off = start({});
    run(off, 2);
    expect(off.engine.snapshot().overlay?.some((o) => o.kind === 'attackTiles')).toBe(false);
  });

  it('P1 route (Ocellus.markRoute): the line tile beside him, reading 1 on its hit tick (decide + 1), the tick to step off', () => {
    const s = start({ p1Middle: false, p1Volleys: false });
    // Charge 15 decides 19: reads 1 on 20 (a count reads 1 on the tick after it decides), so it reads 6 on 15 and is not drawn.
    run(s, 15);
    expect(s.inst().markers(s.engine.world)).toEqual([]);
    run(s, 16);
    const m = s.inst().markers(s.engine.world);
    const stand = m.find((x) => x.color === COLOUR.stand)!;
    expect(stand.count).toBe(20 - 16 + 1);
    const line = s.engine.snapshot().mapAnims.filter((x) => x.spotAnimId >= 4236 && x.spotAnimId <= 4259).map((x) => x.tile);
    expect(line).toContainEqual(stand.tile);
    expect(fromFootprint(s.boss().tile, stand.tile)).toBe(1);
    // The step out of his explosion (reads 1 the tick before it, 33 - 1) is 17 ahead: not drawn.
    expect(m.map((x) => x.count)).toEqual([20 - 16 + 1]);
    run(s, 17);
    expect(s.inst().markers(s.engine.world).map((x) => x.count)).toEqual([20 - 17 + 1]);
    run(s, 18);
    expect(s.inst().markers(s.engine.world).map((x) => x.count)).toEqual([20 - 18 + 1, 22 - 18 + 1]);
    // Still drawn on 20 reading 1, gone on 21.
    run(s, 20);
    expect(s.inst().markers(s.engine.world).find((x) => x.color === COLOUR.stand)!.count).toBe(1);
    run(s, 21);
    expect(s.inst().markers(s.engine.world).find((x) => x.color === COLOUR.stand)!.count).toBe(22 - 21 + 1);
  });

  it('P1 route: a player clicking only the green stop ends every corner set off his explosion', () => {
    const s = start({ p1Middle: false, p1Volleys: false });
    let followed = 0;
    let explosions = 0;
    while (s.engine.world.tick < 120) {
      s.heal();
      const me = s.engine.world.player.tile;
      const green = s.inst().markers(s.engine.world).find((x) => x.size === 1 && x.color === COLOUR.stand);
      const click = green && (green.tile.x !== me.x || green.tile.y !== me.y) ? [walk(green.tile.x, green.tile.y)] : [];
      followed += click.length;
      s.engine.runTick(click);
      const a = s.bossView().actionSeq;
      if (a && a.seqId === SEQ.explode && a.startCycle === s.engine.world.tick * 30) explosions++;
    }
    expect(followed).toBeGreaterThan(10);
    expect(explosions).toBeGreaterThanOrEqual(2);
    expect(s.queued.filter((q) => q.hit.label === 'Ocellus explosion').map((q) => q.tick)).toEqual([]);
  });

  it('P1 route: on the tick before the explosion the step out is the one green stop, reading 1', () => {
    const s = start({ p1Middle: false, p1Volleys: false });
    run(s, 32);
    const route = s.inst().markers(s.engine.world).filter((x) => x.size === 1 && x.color !== COLOUR.danger);
    const green = route.filter((x) => x.color === COLOUR.stand);
    expect(green).toHaveLength(1);
    expect(green[0]!.count).toBe(1);
    expect(fromFootprint(s.boss().tile, green[0]!.tile)).toBeGreaterThan(P1.explosionReach);
  });

  it('P1 shows only the route stops (cracks, then the step out last), each from 5 ticks before its click', () => {
    // Every assist on, middle sets too; standing in his explosion's reach (the ring would show there).
    const s = start({});
    let shown = 0;
    let stepOuts = 0;
    while (s.engine.world.tick < 400 && s.inst().phase1) {
      const next = s.engine.world.tick + 1;
      s.heal();
      if (next % 3 === 0) s.ctx().placePlayer(t(s.boss().tile.x + 3, s.boss().tile.y));
      s.engine.runTick([]);
      const m = s.inst().markers(s.engine.world);
      expect(m.length).toBeLessThanOrEqual(ROUTE_MAX);
      for (const x of m) {
        expect(x.size).toBe(1);
        expect([COLOUR.stand, COLOUR.warn, COLOUR.after]).toContain(x.color);
        expect(x.count).toBeGreaterThanOrEqual(1);
        expect(x.count).toBeLessThanOrEqual(ROUTE_LEAD);
      }
      // In order: now, next, after, counts never falling.
      const counts = m.map((x) => x.count ?? 0);
      expect(counts).toEqual([...counts].sort((a, b) => a - b));
      // The step out (off his reach) is the last stop.
      const out = m.findIndex((x) => fromFootprint(s.boss().tile, x.tile) > P1.explosionReach);
      if (out >= 0) {
        expect(out).toBe(m.length - 1);
        stepOuts++;
      }
      shown += m.length;
    }
    expect(shown).toBeGreaterThan(20);
    expect(stepOuts).toBeGreaterThan(0);
  });

  it('P4: yellow windup count, then a red 1 on the tile the next explosion takes', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, p4Attack: false, p4Rifts: false });
    run(s, 8);
    const w = s.inst().markers(s.engine.world).find((x) => x.color === COLOUR.warn)!;
    expect(w.tile).toEqual(s.engine.world.player.tile);
    expect(w.count).toBe(12 - 8);
    run(s, 11);
    const red = s.inst().markers(s.engine.world).find((x) => x.color === COLOUR.danger)!;
    expect(red.count).toBe(1);
    expect(red.tile).toEqual(s.engine.world.player.tile);
    expect(s.inst().markers(s.engine.world).some((x) => x.color === COLOUR.warn)).toBe(false);
    // The red 1 lasts its one tick: nothing on the explosion tick itself, the next 1 the tick after.
    run(s, 12);
    expect(s.inst().markers(s.engine.world).filter((x) => x.color === COLOUR.danger)).toEqual([]);
    run(s, 13);
    expect(s.inst().markers(s.engine.world).filter((x) => x.color === COLOUR.danger).map((x) => x.count)).toEqual([1]);
  });

  it('P4: void under him counted to the deflect, soul fragment counted to its last pickup', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, p4Attack: false, p4Rifts: false });
    run(s, 1);
    const v = s.inst().markers(s.engine.world).filter((x) => x.color === COLOUR.danger);
    expect(v.length).toBeGreaterThan(0);
    expect(v[0]!.count).toBe(3 - 1);
    run(s, 8);
    const orb = s.inst().phase4!.view().orb!;
    expect(s.inst().markers(s.engine.world).find((x) => x.color === COLOUR.stand)).toMatchObject({ tile: orb.tile, count: orb.until - 8 });
  });

  const timerOf = (s: S) => s.inst().overlay!(s.engine.world).find((o) => o.kind === 'actorTimer');

  it('P1 attack timer to his next volley, white then red on 1, the charge set lunge counted under it', () => {
    const s = start({ p1Middle: false });
    run(s, 1);
    expect(timerOf(s)).toEqual({ kind: 'actorTimer', actor: s.boss().key, ticks: 3, color: TTA_COLOUR, icons: [SPECIAL_ICON.charge], rowText: '14', rowColor: TTA_COLOUR });
    run(s, 3);
    expect(timerOf(s)).toMatchObject({ ticks: 1, color: TTA_IMMINENT, rowText: '12' });
  });

  it('P4 timer: his quadrant attack, then each explosion on our tile (1 with its 1), the portal counted under it', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, p4Attack: false, p4Rifts: false });
    run(s, 8);
    expect(timerOf(s)).toMatchObject({ ticks: 27 - 8, icons: [SPECIAL_ICON.quadrant], rowText: String(27 - 8) });
    run(s, 10);
    expect(timerOf(s)).toMatchObject({ ticks: 2, color: TTA_COLOUR });
    run(s, 11);
    expect(timerOf(s)).toMatchObject({ ticks: 1, color: TTA_IMMINENT });
    run(s, 12);
    expect(timerOf(s)).toMatchObject({ ticks: 2 });
  });

  it('P4 hint arrow on the soul fragment while it can be picked up', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, p4Attack: false, p4Rifts: false });
    const arrow = () => s.inst().overlay!(s.engine.world).filter((o) => o.kind === 'hintArrow');
    run(s, 8);
    expect(arrow()).toEqual([]);
    const orb = s.inst().phase4!.view().orb!;
    run(s, orb.idleFrom - 1);
    expect(arrow()).toEqual([{ kind: 'hintArrow', tile: orb.tile }]);
    const off = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, p4Attack: false, p4Rifts: false, ovHintArrow: false, ovTimer: false });
    run(off, orb.idleFrom - 1);
    expect(off.inst().overlay!(off.engine.world).filter((o) => o.kind === 'hintArrow' || o.kind === 'actorTimer')).toEqual([]);
  });

  const of = <K extends OverlayItem['kind']>(s: S, kind: K) => s.inst().overlay!(s.engine.world).filter((o): o is Extract<OverlayItem, { kind: K }> => o.kind === kind);

  it('boss marker: his 3x3 filled at the fill cap with a 1 px border, in his last style (cyan before P1\'s first volley, red before P4\'s first attack)', () => {
    const s = start({ p1Middle: false, p1Style: 'Ranged' });
    run(s, 1);
    expect(of(s, 'footprint')).toEqual([{ kind: 'footprint', tile: s.boss().tile, size: 3, fill: 'rgba(0,255,255,0.176)', border: 'rgba(0,255,255,1)' }]);
    run(s, 4);
    expect(of(s, 'footprint')[0]).toMatchObject({ tile: s.boss().tile, border: 'rgba(0,255,0,1)' });
    const p4 = start({ phase: 'Phase 4', quadrant: 'SW', p4Wind: false, p4Rifts: false, p4Style: 'Magic' });
    run(p4, 26);
    expect(of(p4, 'footprint')[0]).toMatchObject({ border: 'rgba(255,0,0,1)', fill: 'rgba(255,0,0,0.176)' });
    run(p4, 27);
    expect(of(p4, 'footprint')[0]).toMatchObject({ border: 'rgba(0,255,255,1)' });
    const off = start({ ovBossMarker: false });
    run(off, 1);
    expect(of(off, 'footprint')).toEqual([]);
  });

  it('Void Rifts: each clickbox, its pie filling over the 30 ticks to its detonation, gone once killed', () => {
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Wind: false, p4Attack: false, p4Rifts: false });
    run(s, 4);
    s.inst().practice!('spawnRift', s.ctx());
    const rift = s.engine.world.npcs.find((n) => n.spawn.npcId === NPC.rift)!;
    expect(of(s, 'actorClickbox')).toEqual([{
      kind: 'actorClickbox', actor: rift.key, border: 'rgba(255,140,0,1)', fill: 'rgba(255,140,0,0.176)', pie: 'rgba(255,140,0,0.176)', progress: 1 / 30,
    }]);
    run(s, 14);
    expect(of(s, 'actorClickbox')[0]!.progress).toBeCloseTo(11 / 30);
    s.inst().controller(rift)!.onDeath!(rift, s.ctx());
    expect(of(s, 'actorClickbox')).toEqual([]);
    const off = start({ phase: 'Phase 4', quadrant: 'SW', p4Wind: false, p4Attack: false, p4Rifts: false, ovRifts: false });
    run(off, 4);
    off.inst().practice!('spawnRift', off.ctx());
    expect(of(off, 'actorClickbox')).toEqual([]);
  });

  it('overlay toggles turn the markers off', () => {
    const s = start({ p1Middle: false, ovCracks: false });
    run(s, 15);
    expect(s.inst().markers(s.engine.world)).toEqual([]);
  });
});

describe('P4 melee over the blocker under his 3x3', () => {
  it('a scythe swings at him from a tile beside each of his sides', () => {
    for (const q of ['SW', 'NW', 'NE', 'SE'] as const) {
      const s = start({ phase: 'Phase 4', quadrant: q }, 1, loadout({ equipment: { weapon: { id: 22325, qty: 1 } } }));
      // The room's 26209 under his footprint, as the cache def flags it (tests load no loc defs).
      const under = p4RoomLocs(q).filter((l) => l.id === 26209 && l.shape === 10 && chebyshev(l.tile, CORNER[q]) <= 2);
      expect(under).toHaveLength(9);
      for (const l of under) s.collision.add(l.tile.x, l.tile.y, l.tile.plane, Collision.Object);
      const b = s.boss();
      // Beside the middle of his side facing the room centre's column.
      const side = t(b.tile.x + 1, q === 'SW' || q === 'SE' ? b.tile.y + 3 : b.tile.y - 1);
      (s.engine.world.player as { tile: Tile }).tile = side;
      const r = s.engine.runTick([{ t: 0, frameId: 0, kind: 'opnpc', index: b.index, op: 2 }]);
      expect([q, r.events.some((e) => e.kind === 'attack' && e.source.kind === 'player')]).toEqual([q, true]);
      expect(s.engine.world.player.tile).toEqual(side);
    }
  });

  it('a melee click 2 tiles out steps onto the ring beside him and swings that tick, never from 2 out (ocellus.md 3.10)', () => {
    for (const w of [22325, 24417, 34715]) {
      for (const q of ['SW', 'NW', 'NE', 'SE'] as const) {
        const s = start({ phase: 'Phase 4', quadrant: q }, 1, loadout({ equipment: { weapon: { id: w, qty: 1 } } }));
        for (const l of p4RoomLocs(q).filter((x) => x.id === 26209 && x.shape === 10 && chebyshev(x.tile, CORNER[q]) <= 2)) s.collision.add(l.tile.x, l.tile.y, l.tile.plane, Collision.Object);
        const b = s.boss();
        for (const [dx, dy, sx, sy] of [[1, 4, 1, 3], [1, -2, 1, -1], [4, 1, 3, 1], [-2, 1, -1, 1]] as const) {
          const from = t(b.tile.x + dx, b.tile.y + dy);
          if (s.collision.flags(from.x, from.y, from.plane)) continue;
          (s.engine.world.player as { tile: Tile }).tile = from;
          (s.engine.world.player as { attackTimer: number }).attackTimer = 0;
          const r = s.engine.runTick([{ t: 0, frameId: 0, kind: 'opnpc', index: b.index, op: 2 }]);
          const swung = r.events.some((e) => e.kind === 'attack' && e.source.kind === 'player');
          expect([w, q, dx, dy, s.engine.world.player.tile, swung]).toEqual([w, q, dx, dy, t(b.tile.x + sx, b.tile.y + sy), true]);
        }
      }
    }
  });
});

describe('attack routes against the recorded server route flags (ocellus.md 3.10)', () => {
  // [his SW tile, start offset, flag offset, recorded count]: the most common attack clicks on a still Ocellus.
  const cases = [
    [MIDDLE, [-2, -3], [0, -1], 48],
    [MIDDLE, [-3, 4], [-1, 2], 39],
    [MIDDLE, [4, 5], [2, 3], 32],
    [MIDDLE, [5, -2], [3, 0], 30],
    [CORNER.SW, [3, 3], [2, 3], 27],
    [CORNER.NW, [3, -1], [2, -1], 24],
    [CORNER.NE, [-1, -1], [0, -1], 22],
    [CORNER.SE, [-1, 3], [0, 3], 17],
    [CORNER.SW, [1, 5], [1, 3], 10],
    [CORNER.NE, [1, -3], [1, -1], 10],
  ] as const;
  it.each(cases)('from %o + %o the route ends on + %o (%i clicks)', (sw, from, to) => {
    const r = findPath(room(), t(sw.x + from[0], sw.y + from[1]), { kind: 'area', area: { ...t(sw.x, sw.y), size: 3 } });
    expect(r.reached).toBe(true);
    expect(r.checkpoints.at(-1)).toEqual(t(sw.x + to[0], sw.y + to[1]));
  });
});
