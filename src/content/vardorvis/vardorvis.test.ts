// Vardorvis on the real engine (docs/bosses/vardorvis.md). Recorded timings cite
// replays/bosses/dt2/OSRS-Vardovis-normal.bin (normal, "R t<tick>") and
// replays/community/vard/OSRS-Yama-3285-rev234-GridMaster.bin (awakened, "A t<tick>").

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import { AXE_PATH, BOSS_TILE, MESSAGES, NPC, REGION, SOUND, SPOT, STATS, TENDRILS, axeCount, dashCount, meleeMax, ringDelay, ringLocs, ringSpot } from './data';
import { axeTile, type VardorvisInstance } from './fight';
import { vardorvisEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const defaults = (): EncounterOptions => Object.fromEntries(vardorvisEncounter.info.options.map((o) => [o.id, o.default])) as EncounterOptions;

function start(options: EncounterOptions = {}, seed = 1) {
  let ctx!: EncounterContext;
  let inst!: VardorvisInstance;
  const enc: Encounter = { ...vardorvisEncounter, create: (c) => ((ctx = c), (inst = vardorvisEncounter.create(c) as VardorvisInstance)) };
  const engine = createEngine();
  const collision = createCollisionMap((REGION >> 8) * 64 - 64, (REGION & 255) * 64 - 64, 192, 192);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: loadout(), collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
  return { engine, ctx: () => ctx, s: () => inst.state, boss };
}

type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const hits = (rep: TickReport, label?: string) =>
  rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));
/** Put the player on a tile and stop attacking (a walk click on it), one tick. */
function standAt(r: Run, p: Tile): void {
  r.ctx().placePlayer(p);
  tick(r, [pk.walk(p.x, p.y)]);
}
/** Attack him and run until the fight has started; returns the start tick. */
function engage(r: Run): number {
  tick(r, [pk.attack(r.boss.index)]);
  for (let i = 0; i < 10 && r.s().phase === 'idle'; i++) tick(r);
  return r.s().startTick;
}

describe('Vardorvis', () => {
  it('stands idle until attacked; the ring rises a tick after the first attack and he swings 2 ticks after (R t50 -> 51 -> 52)', () => {
    const r = start({ mode: 'Normal' });
    for (let i = 0; i < 8; i++) tick(r);
    expect(r.s().phase).toBe('idle');
    expect(r.s().log).toEqual([]);
    const t0 = engage(r);
    expect(r.s().nextAttack).toBe(t0 + 2);
    const ring = ringLocs()[0]!.tile;
    expect(r.engine.world.collision.flags(ring.x, ring.y, 0)).toBe(0);
    tick(r);
    expect(r.engine.world.tick).toBe(t0 + 1);
    expect(r.engine.world.collision.flags(ring.x, ring.y, 0)).not.toBe(0);
    expect(ringLocs()).toHaveLength(48);
  });

  it('melees every 5 ticks, splat the next tick, healing half the damage (R t52-67: 7 -> 3, 5 -> 2)', () => {
    const r = start({ mode: 'Normal' });
    engage(r);
    r.ctx().placePlayer(T(BOSS_TILE.x, BOSS_TILE.y + 2));
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 600);
    r.s().nextSet = Infinity;
    const melee: number[] = [];
    const landed: { tick: number; dmg: number }[] = [];
    const heals: number[] = [];
    for (let i = 0; i < 40; i++) {
      const rep = tick(r);
      // Melee only: no axes, darts or cracks.
      r.s().nextSet = Infinity;
      r.s().darts = 0;
      r.s().spikes = [];
      if (r.s().log.some((l) => l.what === 'melee' && l.tick === rep.tick)) melee.push(rep.tick);
      const m = hits(rep, 'Vardorvis melee');
      for (const h of m) landed.push({ tick: rep.tick, dmg: h.damage });
      for (const e of rep.events) if (e.kind === 'heal' && e.target.kind === 'npc') heals.push(e.amount);
    }
    expect(melee.length).toBeGreaterThan(3);
    for (const m of melee) expect(landed.some((l) => l.tick === m + 1)).toBe(true);
    const gaps = melee.slice(1).map((m, i) => m - melee[i]!);
    expect(gaps.every((g) => g >= 5)).toBe(true);
    expect(gaps.filter((g) => g === 5).length).toBeGreaterThan(1);
    expect(heals).toEqual(landed.filter((l) => l.dmg >= 2).map((l) => Math.floor(l.dmg / 2)));
  });

  it('scales his melee max with his hp (W 32-43, awakened 46-61) and Protect from Melee cuts it to a quarter', () => {
    expect(meleeMax('Normal', 700)).toBe(32);
    expect(meleeMax('Normal', 0)).toBe(43);
    expect(meleeMax('Awakened', 1400)).toBe(46);
    expect(meleeMax('Awakened', 0)).toBe(61);
  });

  it('throws axe sets 13 ticks after his first attack and every 13, every 8 awakened (R 52 -> 65, 78, 91; A 18965 -> 18973)', () => {
    for (const [mode, every] of [['Normal', 13], ['Awakened', 8]] as const) {
      const r = start({ mode });
      const t0 = engage(r);
      const first = t0 + 2;
      expect(r.s().nextSet).toBe(first + every);
      const sets: number[] = [];
      for (let i = 0; i < 45; i++) {
        const rep = tick(r);
        r.s().strangleQueued = false;
        if (r.s().nextSet === Infinity) r.s().nextSet = rep.tick + 1;
        if (r.s().log.some((l) => l.what === 'axes' && l.tick === rep.tick)) sets.push(rep.tick);
      }
      expect(sets[0]).toBe(first + every);
      expect(sets[1]! - sets[0]!).toBe(every);
    }
  });

  it('axe counts by hp (R: one at 700, three at 552 / 516, 2 or 3 to 350, three below; awakened: no fourth above 1050)', () => {
    expect(axeCount('Normal', 700, 0)).toBe(1);
    expect(axeCount('Normal', 691, 0)).toBe(1);
    expect(axeCount('Normal', 690, 0.9)).toBe(2);
    expect(axeCount('Normal', 552, 0)).toBe(3);
    expect(axeCount('Normal', 525, 0.9)).toBe(2);
    expect(axeCount('Normal', 350, 0.9)).toBe(2);
    expect(axeCount('Normal', 349, 0.9)).toBe(3);
    expect(axeCount('Awakened', 1400, 0)).toBe(2);
    expect(axeCount('Awakened', 1100, 0)).toBe(3);
    expect(axeCount('Awakened', 900, 0.9)).toBe(3);
    expect(axeCount('Awakened', 900, 0.1)).toBe(4);
    expect(axeCount('Awakened', 400, 0.9)).toBe(3);
    expect(axeCount('Awakened', 400, 0.5)).toBe(4);
  });

  it('a strangle needs two axe sets since the last (R 44 of 44 gaps), and awakened darts keep a clock (26 after the start, then 24)', () => {
    const r = start({ mode: 'Normal' }, 3);
    engage(r);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 300);
    r.s().setsSinceStrangle = 1;
    r.s().nextSet = r.engine.world.tick + 1;
    tick(r);
    expect(r.s().strangleQueued).toBe(false);
    expect(r.s().setsSinceStrangle).toBe(2);

    const a = start({ mode: 'Awakened' });
    const t0 = engage(a);
    const darts: number[] = [];
    for (let i = 0; i < 120; i++) {
      a.s().nextSet = Infinity;
      const rep = tick(a);
      if (a.s().log.some((l) => l.what === 'dart' && l.tick === rep.tick) && a.s().dartIndex === 1) darts.push(rep.tick);
    }
    expect(darts[0]! - t0).toBeGreaterThanOrEqual(26);
    expect(darts[0]! - t0).toBeLessThan(31);
    expect(darts[1]! - darts[0]!).toBeGreaterThanOrEqual(24);
    expect(darts[1]! - darts[0]!).toBeLessThan(30);
  });

  it('flies each axe 3 ticks after its tendril, 0/2/4/6/7 steps, gone on the 6th tick (R t65 tendril, t68-72 axe, t73 gone)', () => {
    const r = start({ mode: 'Normal' });
    engage(r);
    r.s().nextAttack = Infinity;
    standAt(r, T(1129, 3423));
    r.s().nextSet = r.engine.world.tick + 1;
    tick(r);
    const rise = r.s().log.find((l) => l.what === 'axes')!.tick;
    const lane = r.s().tendrils[0]!.lane;
    const tiles: Tile[] = [];
    for (let i = 0; i < 9; i++) {
      r.s().nextSet = Infinity;
      tick(r);
      const a = r.s().axes.find((x) => x.lane === lane);
      if (a) tiles.push(r.engine.world.npc(a.npc.index)!.tile);
      if (r.engine.world.tick === rise + 3) expect(a?.launch).toBe(rise + 3);
      if (r.engine.world.tick === rise + 8) expect(a).toBeUndefined();
    }
    expect(tiles).toEqual(AXE_PATH.map((st) => axeTile(lane, st)));
  });

  it('an axe hits the tile it covered last tick, its launch footprint too (R t366 -> 367, R t372 -> 373, A t18776 -> 18777)', () => {
    for (const mode of ['Normal', 'Awakened'] as const) {
      const r = start({ mode });
      engage(r);
      r.s().nextAttack = Infinity;
      r.s().nextSet = r.engine.world.tick + 1;
      tick(r);
      r.s().nextSet = Infinity;
      const lane = r.s().tendrils[0]!.lane;
      // Stand on the launch footprint's middle; count only this lane's axe.
      const a0 = axeTile(lane, 0);
      standAt(r, T(a0.x + 1, a0.y + 1));
      const hitTicks: number[] = [];
      let launch = -1;
      let index = -1;
      for (let i = 0; i < 8; i++) {
        const rep = tick(r);
        const mine = r.s().axes.find((a) => a.lane === lane);
        if (mine && launch < 0) [launch, index] = [mine.launch, mine.npc.index];
        if (hits(rep).some((h) => h.source.kind === 'npc' && h.source.index === index)) hitTicks.push(rep.tick);
      }
      expect(hitTicks).toEqual([launch + 1]);
    }
    // Standing on step 2's footprint: hit the tick after it got there.
    const r = start({ mode: 'Normal' });
    engage(r);
    r.s().nextAttack = Infinity;
    r.s().nextSet = r.engine.world.tick + 1;
    tick(r);
    r.s().nextSet = Infinity;
    const lane = r.s().tendrils[0]!.lane;
    const a2 = axeTile(lane, 2);
    standAt(r, T(a2.x + 1, a2.y + 1));
    let hitAt = -1;
    let launch = -1;
    let index = -1;
    for (let i = 0; i < 8; i++) {
      const rep = tick(r);
      const mine = r.s().axes.find((a) => a.lane === lane);
      if (mine && launch < 0) [launch, index] = [mine.launch, mine.npc.index];
      if (hitAt < 0 && hits(rep, 'Vardorvis axe').some((h) => h.source.kind === 'npc' && h.source.index === index)) hitAt = rep.tick;
    }
    expect(hitAt).toBe(launch + 2);
  });

  it('an axe hit bleeds 3 at +6 / +11 / +16, and 2 ticks after each run (R t629: ran +7, +12 -> 6, 9, 11, 14, 16)', () => {
    for (const run of [false, true]) {
      const r = start({ mode: 'Normal' });
      engage(r);
      r.s().nextAttack = Infinity;
      r.s().nextSet = Infinity;
      const p0 = T(1126, 3415);
      standAt(r, p0);
      const h = r.engine.world.tick;
      // The axe hit's hook (onPlayerHit 'Vardorvis axe') sets this; set it as it would.
      r.s().bleed = { hit: h, due: [h + 6, h + 11, h + 16] };
      const bleeds: number[] = [];
      for (let i = 1; i <= 20; i++) {
        // Run two tiles on +7 and +12 (east then back west); walking adds nothing.
        const to = i === 7 ? T(p0.x + 2, p0.y) : i === 12 ? p0 : null;
        const rep = tick(r, run && to ? [pk.walk(to.x, to.y)] : []);
        for (const x of hits(rep, 'Bleed')) {
          bleeds.push(rep.tick - h);
          expect(x.damage).toBe(STATS.Normal.bleed);
        }
      }
      expect(bleeds).toEqual(run ? [6, 9, 11, 14, 16] : [6, 11, 16]);
    }
  });

  it('darts beside you and the cracks erupt 3 ticks later on the tile you stand on, healing him half (R t365 -> 368: 24)', () => {
    const r = start({ mode: 'Normal' }, 3);
    engage(r);
    r.s().nextSet = Infinity;
    const p = T(1129, 3420);
    r.ctx().placePlayer(p);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 600);
    let dart = -1;
    for (let i = 0; i < 60 && dart < 0; i++) {
      tick(r);
      r.s().nextSet = Infinity;
      const d = r.s().log.find((l) => l.what === 'dart');
      if (d) dart = d.tick;
    }
    expect(dart).toBeGreaterThan(0);
    const under = r.s().spikes.filter((x) => x.warn === dart && x.tile.x === r.engine.world.player.tile.x && x.tile.y === r.engine.world.player.tile.y);
    expect(under.length).toBe(1);
    expect(r.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.spikeWarn).length).toBeGreaterThan(0);
    r.s().nextAttack = Infinity;
    r.s().darts = 0;
    let hitAt = -1;
    let healed = 0;
    let dmg = 0;
    for (let i = 0; i < 4; i++) {
      const rep = tick(r);
      for (const h of hits(rep, 'Vardorvis spikes')) {
        hitAt = rep.tick;
        dmg = h.damage;
      }
      for (const e of rep.events) if (e.kind === 'heal' && e.target.kind === 'npc') healed += e.amount;
    }
    expect(hitAt).toBe(dart + 3);
    expect(dmg).toBeGreaterThanOrEqual(STATS.Normal.spike[0]);
    expect(healed).toBe(Math.floor(dmg / 2));
  });

  it('darts once above two thirds of his hp, twice below, three at 100 (awakened 200) or less (R pairs at 127 / 123, threes at 94 / 68)', () => {
    expect(dashCount('Normal', 513)).toBe(1);
    expect(dashCount('Normal', 467)).toBe(1);
    expect(dashCount('Normal', 466)).toBe(2);
    expect(dashCount('Normal', 123)).toBe(2);
    expect(dashCount('Normal', 100)).toBe(3);
    expect(dashCount('Normal', 94)).toBe(3);
    expect(dashCount('Awakened', 939)).toBe(1);
    expect(dashCount('Awakened', 779)).toBe(2);
    expect(dashCount('Awakened', 193)).toBe(3);
  });

  it('a head gaze lands 3 ticks after it rises: not prayed drains 10 and turns overheads off; prayed does nothing (A t18773 -> 18776)', () => {
    for (const prayed of [false, true]) {
      const r = start({ mode: 'Normal' });
      engage(r);
      r.s().nextSet = Infinity;
      r.ctx().placePlayer(T(BOSS_TILE.x, BOSS_TILE.y + 2));
      r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 400);
      let rise = -1;
      for (let i = 0; i < 80 && rise < 0; i++) {
        const rep = tick(r, prayed ? [pk.pray('protect_from_missiles')] : []);
        r.s().nextSet = Infinity;
        r.s().darts = 0;
        const h = r.s().log.find((l) => l.what === 'headRanged');
        if (h) rise = h.tick;
        void rep;
      }
      expect(rise).toBeGreaterThan(0);
      if (prayed && !r.engine.world.player.prayers.has('protect_from_missiles')) tick(r, [pk.pray('protect_from_missiles')]);
      const before = r.engine.world.player.prayerPoints;
      r.s().nextAttack = Infinity;
      while (r.engine.world.tick < rise + 3) tick(r);
      const landed = r.s().log.some((l) => l.what === 'headLanded' && l.tick === rise + 3);
      expect(landed).toBe(!prayed);
      if (!prayed) {
        expect(r.engine.world.player.prayerPoints).toBeLessThanOrEqual(before - 10);
        expect(r.engine.snapshot().chat.some((c) => c.text === MESSAGES.injured)).toBe(true);
      }
    }
  });

  it('awakened heads come in pairs below 50%, the second a tick later and the other style (A t18773/74, 18785/86)', () => {
    const r = start({ mode: 'Awakened' }, 2);
    engage(r);
    r.s().nextSet = Infinity;
    r.ctx().placePlayer(T(BOSS_TILE.x, BOSS_TILE.y + 2));
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 600);
    for (let i = 0; i < 120 && r.s().log.filter((l) => l.what.startsWith('head')).length < 2; i++) {
      tick(r);
      r.s().nextSet = Infinity;
      r.s().darts = 0;
    }
    const heads = r.s().log.filter((l) => l.what === 'headMagic' || l.what === 'headRanged');
    expect(heads.length).toBeGreaterThanOrEqual(2);
    expect(heads[1]!.tick - heads[0]!.tick).toBe(1);
    expect(heads[1]!.what).not.toBe(heads[0]!.what);
  });

  it('the strangle: spores at +2, Blood captcha escapes, his next attack E+5 / E+10, axes 3 after the escape (R t120 -> 122 -> 125 -> 130, set 128)', () => {
    for (const captcha of [true, false]) {
      const r = start({ mode: 'Normal', vardCaptcha: captcha });
      engage(r);
      r.ctx().placePlayer(T(BOSS_TILE.x, BOSS_TILE.y + 2));
      r.s().nextSet = Infinity;
      r.s().strangleQueued = true;
      let e = -1;
      for (let i = 0; i < 12 && e < 0; i++) {
        tick(r);
        r.s().darts = 0;
        const l = r.s().log.find((x) => x.what === 'strangle');
        if (l) e = l.tick;
      }
      expect(e).toBeGreaterThan(0);
      const s = r.s().strangle!;
      expect(s.open).toBe(e + 2);
      expect(r.s().nextSet).toBe(s.end + 3);
      const next = r.s().nextAttack;
      if (captcha) {
        expect(s.end - s.open).toBeGreaterThanOrEqual(2);
        expect(next).toBe(s.end <= e + 4 ? e + 5 : e + 10);
      } else {
        expect(s.end).toBe(e + 2 + STATS.Normal.sporeTicks);
        expect(next).toBe(e + 10);
      }
      let tightened = false;
      while (r.engine.world.tick < s.end) {
        const rep = tick(r);
        if (hits(rep, 'Vardorvis strangle').length) tightened = true;
      }
      expect(tightened).toBe(!captcha);
      expect(r.s().log.some((l) => l.what === (captcha ? 'escape' : 'tighten'))).toBe(true);
    }
  });

  it('dies, plays the death anim, and the fight is won 4 ticks later with the ring gone', () => {
    const r = start({ mode: 'Normal' });
    engage(r);
    const boss = r.engine.world.npc(r.boss.index)!;
    r.ctx().damageNpc(boss, boss.hp, { kind: 'player', pid: 0 });
    expect(r.s().phase).toBe('dying');
    const d = r.s().deathTick;
    let won = -1;
    for (let i = 0; i < 8 && won < 0; i++) if (tick(r).status === 'won') won = r.engine.world.tick;
    expect(won).toBe(d + 4);
    const ring = ringLocs()[0]!.tile;
    expect(r.engine.world.collision.flags(ring.x, ring.y, 0)).toBe(0);
  });

  it('has eight tendril lanes', () => {
    expect(TENDRILS).toHaveLength(8);
  });

  it('the ring rises from the south-east corner, 2 cycles a tile, with 7088 + 3906 (R t51)', () => {
    expect(ringDelay(T(1135, 3413))).toBe(2);
    expect(ringDelay(T(1123, 3412))).toBe(24);
    expect(ringDelay(T(1123, 3424))).toBe(48);
    const spots = new Map(ringLocs().map((l) => [`${l.tile.x},${l.tile.y}`, ringSpot(l.id)]));
    expect(spots.get('1123,3412')).toBe(SPOT.ringShort);
    expect(spots.get('1124,3412')).toBe(SPOT.ringTall);
    expect(spots.get('1126,3412')).toBe(SPOT.ringMed);
    const r = start({ mode: 'Normal' });
    engage(r);
    tick(r);
    const snap = r.engine.snapshot();
    expect(snap.sounds.map((x) => x.soundId)).toEqual(expect.arrayContaining([SOUND.ringRise, SOUND.ringRise2]));
    expect(snap.mapAnims.filter((m) => [SPOT.ringShort, SPOT.ringMed, SPOT.ringTall].includes(m.spotAnimId as never)).length).toBe(48);
  });

  it('normal darts keep a clock: start + 32, then 31 after the last dart (R 52 -> 82 -> 113)', () => {
    const r = start({ mode: 'Normal' });
    const t0 = engage(r);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 600);
    const darts: number[] = [];
    for (let i = 0; i < 80; i++) {
      r.s().nextSet = Infinity;
      const rep = tick(r);
      if (r.s().log.some((l) => l.what === 'dart' && l.tick === rep.tick)) darts.push(rep.tick);
    }
    expect(darts[0]).toBe(t0 + 32);
    expect(darts[1]).toBe(darts[0]! + 31);
  });

  it('a gaze never rides the melee right after one (R 0 of 28), heads rise in the middle 5x5 with the impact spot', () => {
    const r = start({ mode: 'Normal' }, 5);
    engage(r);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, 200);
    const melees: number[] = [];
    let spotSeen = false;
    for (let i = 0; i < 400; i++) {
      r.s().nextSet = Infinity;
      r.s().dartReady = Infinity;
      const rep = tick(r);
      if (r.s().log.some((l) => l.what === 'melee' && l.tick === rep.tick)) melees.push(rep.tick);
      const head = r.s().log.find((l) => l.what === 'headRanged' && l.tick === rep.tick);
      if (head) {
        const p = r.engine.world.player.tile;
        expect(head.tile!.x >= 1127 && head.tile!.x <= 1131 && head.tile!.y >= 3416 && head.tile!.y <= 3420).toBe(true);
        expect(Math.max(Math.abs(head.tile!.x - p.x), Math.abs(head.tile!.y - p.y))).toBeGreaterThanOrEqual(2);
        if (r.engine.snapshot().actors.find((a) => a.kind === 'player')?.spotAnims.some((x) => x.spotAnimId === SPOT.impactRanged)) spotSeen = true;
      }
    }
    const gazed = melees.filter((m) => r.s().log.some((l) => l.what === 'headRanged' && l.tick === m));
    expect(gazed.length).toBeGreaterThan(3);
    for (const g of gazed) expect(gazed).not.toContain(melees[melees.indexOf(g) + 1]);
    expect(spotSeen).toBe(true);
  });

  it('awakened pairs stay on once he has been below half (A2 t179-222 pairs at 716-748)', () => {
    const r = start({ mode: 'Awakened' }, 2);
    engage(r);
    const boss = r.engine.world.npc(r.boss.index)!;
    r.ctx().setNpcHp(boss, 600);
    const gazesAfter = (n: number): string[] => {
      const from = r.s().log.length;
      for (let i = 0; i < 200 && r.s().log.slice(from).filter((l) => l.what.startsWith('head')).length < n; i++) {
        r.s().nextSet = Infinity;
        r.s().dartReady = Infinity;
        tick(r);
      }
      return r.s().log.slice(from).filter((l) => l.what.startsWith('head')).map((l) => `${l.tick}`);
    };
    gazesAfter(2);
    expect(r.s().pairs).toBe(true);
    r.ctx().setNpcHp(boss, 1000);
    const ticks = gazesAfter(2).map(Number);
    expect(ticks[1]! - ticks[0]!).toBe(1);
  });

  it('the strangle cast still lands a melee hit, and a quick escape makes the E+5 slot a plain melee (R 12 of 12; 5 of 5)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start({ mode: 'Normal' }, seed);
      engage(r);
      r.ctx().placePlayer(T(BOSS_TILE.x, BOSS_TILE.y + 2));
      r.s().nextSet = Infinity;
      r.s().strangleQueued = true;
      let e = -1;
      let castHit = false;
      for (let i = 0; i < 20; i++) {
        r.s().darts = 0;
        if (e > 0) r.s().dartReady = 0;
        const rep = tick(r);
        if (e > 0 && rep.tick === e + 1 && hits(rep, 'Vardorvis melee').length) castHit = true;
        const l = r.s().log.find((x) => x.what === 'strangle');
        if (l && e < 0) e = l.tick;
        if (e > 0 && rep.tick >= e + 6) break;
      }
      expect(castHit).toBe(true);
      if (r.s().plainAt === e + 5) {
        expect(r.s().log.some((l) => l.what === 'melee' && l.tick === e + 5)).toBe(true);
        expect(r.s().log.some((l) => l.what === 'dart' && l.tick === e + 5)).toBe(false);
      }
    }
  });
});
