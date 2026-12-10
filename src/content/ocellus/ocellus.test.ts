// The Ocellus encounter's timings (docs/bosses/ocellus.md), run on the real engine over the room mask.

import { describe, expect, it } from 'vitest';
import { Collision, INVENTORY_SIZE, RUNE_POUCH_IDS, type HitSpec, type InputPacket, type NpcState, type TickReport, type Tile } from '../../shared';
import {
  ARENA_SPOT, CORNER, DAMAGE, DEFLECT_MESSAGE, MIDDLE, NPC, P1, P1_PLAYER_START, P1_SPAWN, P4, P4_COMBAT, SEQ, SOUND, SPOT, chebyshev, cornerLine, crackIds, expendHits,
  expendDelays, expendShout, fromFootprint, inQuadrant, meterAfterExpend, middleLines, p4PlayerStart, riftSpawn, ringTiles, t, volleyHitDelay,
} from './data';
import { loadout } from '../../engine/enginetest';
import { createCollisionMap, createItemTables } from '../../engine';
import { explosionTicks, voidKind } from './phase4';
import { p4RoomLocs, walkable } from './room';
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
    // On the line: synth 6419 with the hit; every line end: one area sound inside his footprint.
    const snd = s.engine.snapshot().sounds.filter((x) => x.startCycle === 20 * 30);
    expect(snd.map((x) => x.soundId)).toContain(SOUND.crackBlocked);
    const area = snd.find((x) => x.soundId === SOUND.crackEnd || x.soundId === SOUND.crackEnd2)!;
    expect(fromFootprint(s.boss().tile, area.tile!)).toBe(0);
    expect(area.range).toBe(20);
    // The next line (charge 17, decide 21) is not stood on: meter +8 and he heals 8 (replays/bosses/tfa/
    // OSRS-TFA-Played-Ocellus-Practice.bin 288: 16570 0 -> 8, heal splat 8).
    setHp(s.boss(), 2000);
    const r2 = run(s, 22, { each: (next) => next === 21 && s.ctx().placePlayer(P1_PLAYER_START) });
    expect(s.inst().phase1!.state().meter).toBe(8);
    expect(r2.reports.at(-1)!.events.filter((e) => e.kind === 'heal' && e.target.kind === 'npc').map((e) => (e as { amount: number }).amount)).toEqual([8]);
    expect(s.boss().hp).toBe(2008);
    expect(s.engine.snapshot().sounds.map((x) => x.soundId)).not.toContain(SOUND.crackBlocked);
  });

  it('magic volleys send synths 12519 and 12520 (delay 30), ranged ones none', () => {
    for (const [style, want] of [['Magic', [SOUND.magicVolley, SOUND.magicVolley2]], ['Ranged', []]] as const) {
      const s = start({ p1Charges: false, p1Middle: false, p1Style: style });
      run(s, 4);
      const snd = s.engine.snapshot().sounds.filter((x) => x.startCycle >= 4 * 30 && (x.soundId === SOUND.magicVolley || x.soundId === SOUND.magicVolley2));
      expect(snd.map((x) => [x.soundId, x.startCycle - 4 * 30])).toEqual(want.map((id, i) => [id, i * 30]));
    }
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
    const meter = 8 * 8; // 8 lines nobody stood on, 8 each
    expect(lines).toContain(expendShout(meter));
    expect(s.inst().phase1!.state().meter).toBe(meterAfterExpend(meter));
    run(s, 46);
    // A 4235 projectile per hit leaving at 2 + 6k and landing at its 4307 delay, 500 -> 124 high.
    const pj = s.engine.snapshot().projectiles.filter((p) => p.spotAnimId === SPOT.expendProj);
    expect(pj.map((p) => [p.startCycle - 46 * 30, p.endCycle - 46 * 30])).toEqual(expendDelays(expendHits(meter), false).map((d, k) => [2 + 6 * k, d]));
    expect(s.engine.snapshot().sounds.find((x) => x.soundId === SOUND.expend)!.startCycle).toBe(46 * 30 + 2);
    run(s, 49);
    const ex = s.queued.filter((x) => x.hit.label === 'Ocellus expend');
    // The player is 9 from his footprint: far delays 54, 60, ... -> 46 + floor((d + 18) / 30).
    expect(ex.map((x) => x.hit.applyTick)).toEqual(expendDelays(expendHits(meter), false).map((d) => 46 + Math.floor((d + 18) / 30)));
    expect(s.engine.snapshot().actors[0]!.spotAnims.filter((x) => x.spotAnimId === SPOT.expendHit).map((x) => x.startCycle - 46 * 30)).toEqual(expendDelays(expendHits(meter), false));
    expect(ex[0]!.hit).toMatchObject({ minHit: 17, maxHit: 19, blockedByPrayer: false });
  });

  it('the expend spends 16 of the meter per hit and leaves the rest [REC 59 of 59 drops]', () => {
    expect([8, 22, 35, 38, 48, 59, 62, 68, 96].map(meterAfterExpend)).toEqual([0, 6, 3, 6, 0, 11, 14, 4, 0]);
  });

  it('middle sets on the whole hp percent: 66.88% triggers (2/3 would not), 67% does not', () => {
    for (const [hp, to] of [[1672, true], [1675, false]] as const) {
      const s = start({ p1Charges: false, p1Volleys: true });
      setHp(s.boss(), hp);
      const r = run(s, 4, { heal: true });
      expect(ticksOf(r.seqs, SEQ.teleportOut).length > 0, String(hp)).toBe(to);
    }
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
    // A detonation hits only a player within 2 tiles of the rift: 20-23, 4306 and synth 7387
    // (replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-04.bin 3179, 2 tiles: 23).
    const s2 = p4({ p4Wind: false, p4Attack: false });
    run(s2, 91);
    const live = s2.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.rift && !n.dead);
    const near = t(live[0]!.tile.x, live[0]!.tile.y + 1);
    const r = run(s2, 92, { each: () => s2.ctx().placePlayer(near) });
    const inReach = live.filter((n) => chebyshev(n.tile, near) <= 2).length;
    expect(hits(r.reports, 'Void Rift').map((x) => x.tick)).toEqual(Array(inReach).fill(92));
    expect(s2.queued.find((x) => x.hit.label === 'Void Rift')!.hit).toMatchObject({ minHit: 20, maxHit: 23 });
    expect(s2.engine.snapshot().sounds.map((x) => x.soundId)).toContain(SOUND.riftDetonate);
    expect(s2.engine.snapshot().actors[0]!.spotAnims.map((x) => x.spotAnimId)).toContain(SPOT.riftBlast);
    const s4 = p4({ p4Wind: false, p4Attack: false });
    run(s4, 91);
    const far = s4.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.rift && !n.dead);
    const away = [p4PlayerStart('SW'), t(CORNER.SW.x + 9, CORNER.SW.y + 9)].find((x) => far.every((n) => chebyshev(n.tile, x) > 2))!;
    expect(hits(run(s4, 92, { each: () => s4.ctx().placePlayer(away) }).reports, 'Void Rift')).toHaveLength(0);
    const s3 = p4({ p4Wind: false, p4Attack: false });
    run(s3, 62);
    const rifts = s3.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.rift);
    for (const rf of rifts) s3.inst().controller(rf)!.onDeath!(rf, s3.ctx());
    expect(hits(run(s3, 92).reports, 'Void Rift')).toHaveLength(0);
  });

  it('deflects by the attack tick: melee o 0-24, ranged o 31-52, magic never; the damage comes back on the player', () => {
    const x0 = 3;
    const cases: [number, 'melee' | 'ranged' | 'magic', boolean][] = [
      [0, 'melee', true], [24, 'melee', true], [25, 'melee', false], [40, 'melee', false],
      [2, 'ranged', false], [31, 'ranged', true], [52, 'ranged', true], [53, 'ranged', false], [5, 'magic', false], [40, 'magic', false],
    ];
    for (const [o, style, out] of cases) {
      const s = p4({ p4Wind: false, p4Attack: false, p4Rifts: false });
      run(s, x0 + o);
      const b = s.boss();
      s.inst().onPlayerAttack!(b, s.ctx());
      const got: HitSpec[] = [];
      const raw = s.ctx();
      const cc = new Proxy(raw, { get: (tg, k) => (k === 'queueHit' ? (h: HitSpec) => got.push(h) : (Reflect.get(tg, k) as unknown)) });
      expect(s.inst().controller(b)!.modifyIncoming!(b, { source: PLAYER, style, damage: 40 }, cc), `${style} o${o}`).toBe(out ? 0 : 40);
      expect(got.map((h) => [h.minHit, h.maxHit, h.style, h.label])).toEqual(out ? [[40, 40, 'typeless', 'Ocellus deflect']] : []);
    }
    expect(DEFLECT_MESSAGE).toBe('Ocellus deflects your damage back at you!');
  });

  it('death: killed while floating he lands first and dies 3 later; grounded at once (14872 with 4274/4275/4276)', () => {
    const s = p4({ p4Wind: false, p4Attack: false, p4Rifts: false });
    run(s, 4);
    const b = s.boss();
    s.inst().controller(b)!.onDeath!(b, s.ctx());
    run(s, 5);
    expect(s.bossView().actionSeq).toMatchObject({ seqId: SEQ.deflectOut, startCycle: 4 * 30 });
    expect(s.inst().status(s.ctx())).toBe('won');
    run(s, 7);
    expect(s.bossView().actionSeq).toMatchObject({ seqId: SEQ.death, startCycle: 7 * 30 });
    expect(s.bossView().spotAnims.map((x) => x.spotAnimId)).toEqual(expect.arrayContaining([SPOT.death, SPOT.deathSkirt, SPOT.deathCrack]));
    const g = p4({ p4Wind: false, p4Attack: false, p4Rifts: false });
    run(g, 3 + 40);
    const gb = g.boss();
    g.inst().controller(gb)!.onDeath!(gb, g.ctx());
    run(g, 44);
    expect(g.bossView().actionSeq).toMatchObject({ seqId: SEQ.death, startCycle: 43 * 30 });
  });

  it('soul split: an unprayed quadrant attack heals him its damage 2 ticks after it lands, a prayed one nothing', () => {
    for (const prayed of [false, true]) {
      const s = p4({ p4Wind: false, p4Rifts: false, p4Deflect: false, p4Style: 'Magic' });
      setHp(s.boss(), 1000);
      const h = 3 + P4.attacks[0]! + P4.hybridHit;
      const r = run(s, h + 2, { packets: prayed ? { [h]: [pray('protect_from_magic')] } : {} });
      const dealt = hits(r.reports, 'Ocellus quadrant magic')[0]!.damage;
      const heals = r.reports.filter((x) => x.tick === h + 2).flatMap((x) => x.events.filter((e) => e.kind === 'heal' && e.target.kind === 'npc'));
      expect(heals.map((e) => (e as { amount: number }).amount), String(prayed)).toEqual(prayed ? [] : [dealt]);
    }
  });

  it('an orb left alone heals him the wind damage the tick after it despawns (o 29)', () => {
    const s = p4({ p4Attack: false, p4Rifts: false, p4Deflect: false });
    run(s, 7, { heal: false });
    setHp(s.boss(), 1000);
    const orb = s.inst().phase4!.view().orb!;
    const r = run(s, orb.until + 2, { heal: false, each: () => s.ctx().placePlayer(p4PlayerStart('SW')) });
    const drained = orb.amount;
    const heals = r.reports.filter((x) => x.tick === orb.until + 2).flatMap((x) => x.events.filter((e) => e.kind === 'heal' && e.target.kind === 'npc'));
    expect(orb.until + 2 - 3).toBe(29);
    expect(heals.map((e) => (e as { amount: number }).amount)).toEqual([drained]);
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
