// The Jad encounter's numbers (docs/bosses/jad.md), run on the real engine over the Fight Caves mask.

import { describe, expect, it } from 'vitest';
import type { ActorRef, CombatEvent, Encounter, EncounterContext, EncounterInstance, InputPacket, Loadout, NpcState, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { fightCaves } from '../../engine/testutil';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { HEALER_BOXES, HEALER_ID, JAD_ID, PLAYER_START, SEQ, SOUND, SPAWNS, SPOT, magicHitDelay } from './data';
import { jadEncounter } from '.';
import { jadTickColour } from './fight';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };

function start(options: Record<string, boolean | string> = {}, seed = 1, l: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: EncounterInstance;
  const enc: Encounter = { ...jadEncounter, create: (c) => ((ctx = c), (inst = jadEncounter.create(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { spawn: 'Centre', ...options }, loadout: l, collision: fightCaves(), items: createItemTables(), assets: NO_ASSETS, seed });
  const jad = (): NpcState | undefined => engine.world.npcs.find((n) => n.spawn.npcId === JAD_ID);
  const view = (key: string) => engine.snapshot().actors.find((a) => a.key === key);
  return { engine, ctx: () => ctx, inst: () => inst, jad, view };
}

let pt = 0;
const pray = (prayer: 'protect_from_magic' | 'protect_from_missiles' | 'protect_from_melee'): InputPacket => ({ t: pt++, frameId: 0, kind: 'prayer', prayer });
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });

/** Runs ticks until tick `to` (inclusive), returning each report. */
function runTo(e: ReturnType<typeof createEngine>, to: number, packets: Record<number, InputPacket[]> = {}): TickReport[] {
  const out: TickReport[] = [];
  while (e.world.tick < to) out.push(e.runTick(packets[e.world.tick + 1] ?? []));
  return out;
}

const hitsOnPlayer = (rs: TickReport[]) =>
  rs.flatMap((r) => r.events).filter((ev): ev is Extract<CombatEvent, { kind: 'hit' }> => ev.kind === 'hit' && ev.target.kind === 'player');

describe('Jad spawn and attack cadence (jad.md 3.2, 3.3, 8)', () => {
  it('spawns on the chosen point with the player on the start tile and attacks first at spawn + 4', () => {
    const s = start();
    expect(s.jad()!.tile).toEqual(SPAWNS.Centre);
    expect(s.engine.world.player.tile).toEqual(PLAYER_START);
    runTo(s.engine, 3);
    expect(s.view('n0')!.actionSeq).toBeNull();
    runTo(s.engine, 4);
    const seq = s.view('n0')!.actionSeq!;
    expect([SEQ.magic, SEQ.ranged]).toContain(seq.seqId);
    expect(seq.startCycle).toBe(4 * 30);
  });

  it('attacks every 8 ticks out of melee reach, magic and ranged about 50/50', () => {
    const s = start();
    const starts: number[] = [];
    let magic = 0;
    let last = -1;
    for (let t = 1; t <= 4 + 8 * 40; t++) {
      s.engine.runTick([]);
      // Re-heal the player so the run lasts; only the cadence matters here.
      (s.engine.world.player.skills.hitpoints as { current: number }).current = 99;
      const a = s.view('n0')!.actionSeq;
      if (a && a.startCycle !== last && a.startCycle === t * 30) {
        last = a.startCycle;
        starts.push(t);
        if (a.seqId === SEQ.magic) magic++;
      }
    }
    expect(starts.slice(0, 4)).toEqual([4, 12, 20, 28]);
    expect(starts.every((t, i) => i === 0 || t - starts[i - 1]! === 8)).toBe(true);
    expect(magic).toBeGreaterThan(10);
    expect(magic).toBeLessThan(starts.length - 10);
  });

  it('forces the style when the option says so', () => {
    const s = start({ style: 'Ranged' });
    runTo(s.engine, 4);
    expect(s.view('n0')!.actionSeq!.seqId).toBe(SEQ.ranged);
  });
});

describe('Jad magic and ranged at T+3 (jad.md 2, 3.1, 4)', () => {
  it('launches spotanim 447 and projectiles 448/449/450 at T+3 with end = base + 8d, and lands at T+3+floor((2+8d)/30)', () => {
    const s = start({ style: 'Magic' });
    runTo(s.engine, 6);
    expect(s.engine.snapshot().projectiles).toHaveLength(0);
    runTo(s.engine, 7); // T = 4
    const snap = s.engine.snapshot();
    const from = { x: SPAWNS.Centre!.x + 2, y: SPAWNS.Centre!.y + 2 };
    const d = Math.max(Math.abs(PLAYER_START.x - from.x), Math.abs(PLAYER_START.y - from.y));
    const proj = snap.projectiles.map((p) => [p.spotAnimId, p.startCycle - 7 * 30, p.endCycle - 7 * 30]);
    expect(proj).toEqual([[448, 2, 2 + 8 * d], [449, 6, 6 + 8 * d], [450, 10, 12 + 8 * d]]);
    expect(s.view('n0')!.spotAnims.map((x) => x.spotAnimId)).toContain(SPOT.magicLaunch);
    expect(s.view('p0')!.spotAnims.find((x) => x.spotAnimId === SPOT.impact)!.startCycle).toBe(7 * 30 + 2 + 8 * d);
    const land = 7 + magicHitDelay(d);
    const rs = runTo(s.engine, land);
    const hits = hitsOnPlayer(rs);
    expect(hits).toHaveLength(1);
    expect(rs.findIndex((r) => r.events.some((e) => e.kind === 'hit')) + 8).toBe(land);
  });

  it('magic hit delay: d 0-3 -> 0, 4-7 -> 1, 8-10 -> 2, 11-14 -> 3', () => {
    expect([0, 3, 4, 7, 8, 10, 11, 14].map(magicHitDelay)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('blocks magic with the prayer on at T+3, not when it comes on at T+4', () => {
    const on = start({ style: 'Magic' });
    const r1 = hitsOnPlayer(runTo(on.engine, 12, { 7: [pray('protect_from_magic')] }));
    expect(r1[0]!.prayed).toBe('protect_from_magic');
    expect(r1[0]!.damage).toBe(0);
    const late = start({ style: 'Magic' });
    const r2 = hitsOnPlayer(runTo(late.engine, 12, { 8: [pray('protect_from_magic')] }));
    expect(r2[0]!.prayed).toBeNull();
  });

  it('ranged: mapanim 451 on the player tile at T+3, splat at T+5, prayer read at T+3', () => {
    const s = start({ style: 'Ranged' });
    runTo(s.engine, 7);
    const m = s.engine.snapshot().mapAnims.find((x) => x.spotAnimId === SPOT.rockSmash)!;
    expect(m.tile).toEqual(PLAYER_START);
    expect(m.startCycle).toBe(7 * 30);
    expect(s.engine.snapshot().projectiles).toHaveLength(0);
    const rs = runTo(s.engine, 9, { 8: [pray('protect_from_missiles')] }); // on from T+4: too late
    expect(rs[0]!.events.some((e) => e.kind === 'hit')).toBe(false);
    const hit = hitsOnPlayer(rs)[0]!;
    expect(rs[1]!.tick).toBe(9);
    expect(hit.prayed).toBeNull();
    const ok = start({ style: 'Ranged' });
    const h2 = hitsOnPlayer(runTo(ok.engine, 9, { 7: [pray('protect_from_missiles')] }))[0]!;
    expect(h2.prayed).toBe('protect_from_missiles');
    expect(h2.damage).toBe(0);
  });

  it('melee in reach lands on the anim tick and the next attack is 4 ticks later', () => {
    // Stand on the tile east of Jad's footprint (2403, 5088), side-touching.
    for (let seed = 1; seed <= 40; seed++) {
      const s = start({}, seed);
      s.ctx().placePlayer({ x: 2403, y: 5088, plane: 0 });
      const rs = runTo(s.engine, 4);
      if (s.view('n0')!.actionSeq?.seqId !== SEQ.melee) continue;
      const hit = hitsOnPlayer(rs)[0]!;
      expect(hit.tick).toBe(4);
      expect(hit.label).toBe('TzTok-Jad melee');
      runTo(s.engine, 8);
      expect(s.view('n0')!.actionSeq!.startCycle).toBe(8 * 30);
      return;
    }
    throw new Error('no melee in 40 seeds');
  });

  it('steps toward a player out of range or sight and does not step while it can attack', () => {
    const s = start();
    runTo(s.engine, 2);
    expect(s.jad()!.tile).toEqual(SPAWNS.Centre);
    const far = start({ spawn: 'NW' }); // (2378,5106) vs player (2396,5083): 18 tiles
    runTo(far.engine, 2);
    expect(far.jad()!.tile).not.toEqual(SPAWNS.NW);
  });
});

describe('Yt-HurKot (jad.md 6)', () => {
  const hitJad = (s: ReturnType<typeof start>, hpBefore: number, dmg = 0) =>
    s.inst().controller(s.jad()!)!.onHit!(s.jad()!, dmg, hpBefore, s.ctx(), PLAYER);
  const healers = (s: ReturnType<typeof start>) => s.engine.world.npcs.filter((n) => n.spawn.npcId === HEALER_ID);

  it('spawns 4 in the four boxes on a hit landing while hp before it is below 150, not at 150', () => {
    const s = start();
    runTo(s.engine, 1);
    hitJad(s, 150, 13);
    expect(healers(s)).toHaveLength(0);
    hitJad(s, 149);
    const hs = healers(s);
    expect(hs).toHaveLength(4);
    hs.forEach((h, i) => {
      const b = HEALER_BOXES[i]!;
      expect(h.tile.x).toBeGreaterThanOrEqual(b.x0);
      expect(h.tile.x).toBeLessThanOrEqual(b.x1);
      expect(h.tile.y).toBeGreaterThanOrEqual(b.y0);
      expect(h.tile.y).toBeLessThanOrEqual(b.y1);
    });
    hitJad(s, 120);
    expect(healers(s)).toHaveLength(4); // once per Jad
  });

  it('honours the healers option', () => {
    const s = start({ healers: false });
    runTo(s.engine, 1);
    hitJad(s, 100);
    expect(healers(s)).toHaveLength(0);
  });

  it('walk 1 tile per tick toward Jad and heal 5 every 4 ticks from his edge, with seq 2639 and spotanim 444', () => {
    const s = start({ jadAttacks: false });
    runTo(s.engine, 1);
    s.ctx().queueHit({ source: PLAYER, target: { kind: 'npc', index: 0 }, style: 'ranged', maxHit: 0, prayerTick: 1, applyTick: 2, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
    hitJad(s, 149);
    const h = healers(s)[3]!; // SE box, closest to the centre spawn
    const before = h.tile;
    runTo(s.engine, 2);
    expect(Math.max(Math.abs(h.tile.x - before.x), Math.abs(h.tile.y - before.y))).toBe(1);
    const mine: number[] = [];
    let healed = 0;
    for (let t = 3; t <= 40; t++) {
      const r = s.engine.runTick([]);
      for (const e of r.events) if (e.kind === 'heal') healed++;
      const a = s.view(h.key)!.actionSeq;
      if (a && a.seqId === 2639 && a.startCycle === t * 30) {
        mine.push(t);
        expect(s.engine.world.distance({ ...h.tile, size: 1 }, { ...s.jad()!.tile, size: 5 })).toBe(1); // 3276: 14 of 14
        // Height 256 [REC 1468 of 1516 spot 444].
        expect(s.view('n0')!.spotAnims.some((x) => x.spotAnimId === SPOT.heal && x.startCycle === t * 30 && x.height === 256)).toBe(true);
      }
    }
    expect(mine.length).toBeGreaterThan(2);
    expect(healed).toBeGreaterThan(2);
    expect(s.jad()!.hp).toBeLessThanOrEqual(s.jad()!.maxHp);
    expect(mine.slice(1).map((t, i) => t - mine[i]!).every((g) => g === 4)).toBe(true);
  });

  it('turns on the player when hit and attacks 2 ticks later, then every 4', () => {
    const s = start({ jadAttacks: false });
    runTo(s.engine, 1);
    hitJad(s, 149);
    const h = healers(s)[3]!;
    s.ctx().placePlayer({ x: h.tile.x - 1, y: h.tile.y, plane: 0 });
    const ctl = s.inst().controller(h)!;
    ctl.onHit!(h, 1, 60, s.ctx(), PLAYER);
    expect(h.target).toEqual(PLAYER);
    const attacks: number[] = [];
    for (let t = 2; t <= 12; t++) {
      s.engine.runTick([]);
      const a = s.view(h.key)?.actionSeq;
      if (a && a.seqId === 2637 && a.startCycle === t * 30) attacks.push(t);
    }
    expect(attacks.slice(0, 3)).toEqual([3, 7, 11]);
  });

  it('chasing the player together they never share a tile (engine.md 4.1)', () => {
    const s = start({ jadAttacks: false });
    runTo(s.engine, 1);
    hitJad(s, 149);
    const p = { x: 2410, y: 5076, plane: 0 };
    s.ctx().placePlayer(p);
    // A column north of the player: without blocking the back ones walk onto the front one's tile.
    healers(s).forEach((h, i) => s.ctx().moveNpc(h, { x: p.x, y: p.y + 2 + i, plane: 0 }, 'teleport'));
    for (const h of healers(s)) s.inst().controller(h)!.onHit!(h, 0, 60, s.ctx(), PLAYER);
    for (let t = 2; t <= 20; t++) {
      s.engine.runTick([]);
      const tiles = healers(s).map((h) => `${h.tile.x},${h.tile.y}`);
      expect(new Set(tiles).size).toBe(tiles.length);
    }
  });

  /** Healer 0 parked on Jad's west edge, the player beside it, Jad hurt. */
  const besideJad = () => {
    const s = start({ jadAttacks: false });
    runTo(s.engine, 1);
    hitJad(s, 149);
    const j = s.jad()!;
    const [h, ...rest] = healers(s) as [NpcState, ...NpcState[]];
    for (const o of rest) s.ctx().despawnNpc(o);
    s.ctx().moveNpc(h, { x: j.tile.x - 1, y: j.tile.y + 2, plane: 0 }, 'teleport');
    s.ctx().placePlayer({ x: j.tile.x - 2, y: j.tile.y + 2, plane: 0 });
    (j as { hp: number }).hp = 100;
    return { s, j, h, ctl: s.inst().controller(h)! };
  };
  const jadHeals = (r: TickReport) => r.events.filter((e) => e.kind === 'heal' && e.target.kind === 'npc' && e.target.index === 0);

  it('never heals Jad while it fights the player, even touching him (3276, 83)', () => {
    const { s, h, ctl } = besideJad();
    ctl.onHit!(h, 1, 60, s.ctx(), PLAYER);
    const rs = runTo(s.engine, 20);
    expect(rs.flatMap(jadHeals)).toHaveLength(0);
    expect(rs.flatMap((r) => r.events).some((e) => e.kind === 'hit' && e.target.kind === 'player')).toBe(true);
  });

  it('heals itself (+5, with a splat) on its heal cycle while fighting when hurt', () => {
    const { s, h, ctl } = besideJad();
    ctl.onHit!(h, 20, 60, s.ctx(), PLAYER);
    (h as { hp: number }).hp = 40;
    const rs = runTo(s.engine, 6);
    const own = rs.flatMap((r) => r.events).filter((e) => e.kind === 'heal' && e.target.kind === 'npc' && e.target.index === h.index);
    expect(own.length).toBeGreaterThan(0);
    expect(rs.flatMap(jadHeals)).toHaveLength(0);
  });

  it('goes back to healing Jad after 4 ticks out of the player\'s reach', () => {
    const { s, j, h, ctl } = besideJad();
    ctl.onHit!(h, 1, 60, s.ctx(), PLAYER);
    runTo(s.engine, s.engine.world.tick + 1); // in reach once; only then does out of reach count
    s.ctx().placePlayer({ x: j.tile.x - 15, y: j.tile.y + 2, plane: 0 });
    const rs = runTo(s.engine, 30);
    expect(h.target).toBeNull();
    expect(rs.flatMap(jadHeals).length).toBeGreaterThan(0);
  });

  it('tagged from range, it walks all the way to the player instead of giving up on the way', () => {
    const { s, j, h, ctl } = besideJad();
    s.ctx().placePlayer({ x: j.tile.x - 12, y: j.tile.y + 2, plane: 0 }); // walkable; x - 15 is the cave wall
    ctl.onHit!(h, 1, 60, s.ctx(), PLAYER);
    runTo(s.engine, s.engine.world.tick + 20);
    expect(h.target).toEqual(PLAYER);
    expect(s.engine.world.inMeleeRange({ ...h.tile, size: 1 }, { ...s.engine.world.player.tile, size: 1 })).toBe(true);
  });

  it('come again on a hit under 150 after healing Jad back to full (wiki)', () => {
    const s = start({ jadAttacks: false });
    runTo(s.engine, 1);
    hitJad(s, 149);
    const first = healers(s).map((n) => n.index);
    expect(first).toHaveLength(4);
    hitJad(s, 140);
    expect(healers(s)).toHaveLength(4); // not while he is hurt
    for (const n of healers(s).slice(0, 2)) s.ctx().despawnNpc(n);
    s.ctx().heal(s.jad()!, 500, false);
    runTo(s.engine, 2);
    hitJad(s, 149);
    expect(healers(s)).toHaveLength(4); // the two lost ones back, never more than four
    expect(healers(s).filter((n) => !first.includes(n.index))).toHaveLength(2);
  });
});

describe('Jad death (jad.md 3.4)', () => {
  it('plays 2654 on the killing tick, despawns 6 ticks later and healers 3 after that; the run is won', () => {
    const s = start({ jadAttacks: false });
    runTo(s.engine, 1);
    s.inst().controller(s.jad()!)!.onHit!(s.jad()!, 0, 149, s.ctx(), PLAYER);
    // Kill Jad with one huge npc-on-npc hit (no prayer, rolled now: maxHit 100000 >= 250 almost surely).
    let dead = -1;
    for (let k = 0; k < 20 && dead < 0; k++) {
      s.ctx().queueHit({ source: PLAYER, target: { kind: 'npc', index: 0 }, style: 'ranged', maxHit: 100000, prayerTick: s.engine.world.tick, applyTick: s.engine.world.tick + 1, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
      const r = s.engine.runTick([]);
      if (r.events.some((e) => e.kind === 'death')) {
        dead = r.tick;
        expect(r.status).toBe('won');
      }
    }
    expect(s.view('n0')!.actionSeq).toEqual({ seqId: SEQ.death, startCycle: dead * 30 });
    runTo(s.engine, dead + 5);
    expect(s.jad()).toBeDefined();
    runTo(s.engine, dead + 6);
    expect(s.jad()).toBeUndefined();
    runTo(s.engine, dead + 8);
    expect(s.engine.world.npcs.filter((n) => n.spawn.npcId === HEALER_ID).length).toBe(4);
    runTo(s.engine, dead + 9);
    expect(s.engine.world.npcs).toHaveLength(0);
  });

  it('a walk in the same tick as the T+3 read does not change the read', () => {
    const s = start({ style: 'Magic' });
    const hits = hitsOnPlayer(runTo(s.engine, 12, { 7: [pray('protect_from_magic'), walk(2390, 5083)] }));
    expect(hits[0]!.prayed).toBe('protect_from_magic');
  });
});

describe('Jad sounds and presets (recordings)', () => {
  it('magic plays 162 at T+3 and 163 delayed to the head projectile end (2 + 8d)', () => {
    const s = start({ style: 'Magic' });
    runTo(s.engine, 7);
    const from = { x: SPAWNS.Centre!.x + 2, y: SPAWNS.Centre!.y + 2 };
    const d = Math.max(Math.abs(PLAYER_START.x - from.x), Math.abs(PLAYER_START.y - from.y));
    const sounds = s.engine.snapshot().sounds.map((x) => [x.soundId, x.startCycle - 7 * 30]);
    expect(sounds).toEqual([[SOUND.magicLaunch, 0], [SOUND.rangedLand, 2 + 8 * d]]);
  });

  it('a player hit on Jad plays the hurt sound 410 on the splat tick', () => {
    const s = start({ jadAttacks: false });
    s.ctx().queueHit({ source: PLAYER, target: { kind: 'npc', index: 0 }, style: 'ranged', maxHit: 0, prayerTick: 1, applyTick: 2, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
    runTo(s.engine, 1);
    expect(s.engine.snapshot().sounds.map((x) => x.soundId)).not.toContain(SOUND.hurt);
    runTo(s.engine, 2);
    expect(s.engine.snapshot().sounds).toContainEqual({ soundId: SOUND.hurt, startCycle: 60, loops: 1, tile: null });
  });

  it('preloads its sounds and starts the ranged presets on Rapid, with no shield beside the two-handed blowpipe', () => {
    expect(jadEncounter.assets({}).sounds).toEqual(expect.arrayContaining([159, 162, 163, 408, 409, 410]));
    const by = (n: string) => jadEncounter.info.presets.find((p) => p.name.startsWith(n))!;
    expect(by('Ranged').styleIndex).toBe(1);
    expect(by('Twisted').styleIndex).toBe(1);
    expect(by('Budget').styleIndex).toBe(1);
    expect(by('Budget').equipment.shield).toBeUndefined();
    expect(by('Mage').styleIndex).toBe(0);
  });
});

describe('helper overlay on Jad', () => {
  const at = (s: ReturnType<typeof start>, t: number) => {
    runTo(s.engine, t);
    return s.inst().overlay!(s.engine.world);
  };

  it('draws the prayer icon by Jad while he winds up, ticks white with the style colour on 1', () => {
    const s = start({ style: 'Magic' });
    let o = at(s, 4);
    expect(o).toContainEqual({ kind: 'actorIcon', actor: 'n0', sprite: 127, dx: -6, dy: -48 });
    // At his feet, clear of his hitsplats.
    expect(o).toContainEqual({ kind: 'actorText', actor: 'n0', text: '3', color: '#ffffff', dy: 0 });
    o = at(s, 6);
    expect(o).toContainEqual({ kind: 'actorText', actor: 'n0', text: '1', color: '#00ffff', dy: 0 });
    // After the read: no wind-up, no icon, a white count to the next attack.
    o = at(s, 7);
    expect(o.some((x) => x.kind === 'actorIcon')).toBe(false);
    expect(o.filter((x) => x.kind === 'actorText').map((x) => x.kind === 'actorText' && x.color)).toEqual(['#ffffff']);
  });

  it('keeps the icon and the ticks on their own toggles', () => {
    const s = start({ style: 'Ranged', ovPrayerJad: false });
    const o = at(s, 4);
    expect(o.some((x) => x.kind === 'actorIcon')).toBe(false);
    expect(o.some((x) => x.kind === 'actorText')).toBe(true);
    expect(jadTickColour('ranged', 8)).toBe('#00ff00');
    expect(jadTickColour('ranged', 2)).toBe('#ffffff');
    expect(jadTickColour(null, 1)).toBe('#ffffff');
  });
});
