// The Alchemical Hydra on the real engine (docs/bosses/hydra.md). Recorded timings cite
// replays/bosses/OSRS-AlchemicalHydra.bin ("R t<tick>", rev 240); the rest are marked UNVERIFIED in data.ts.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  BOSS_START, FIRE, FORM, HITPOINTS, LIGHTNING, LIGHTNING_CENTRE, MESSAGES, NPC, PHASE_BELOW, PLAYER_SHOVE_SEQ, PLAYER_START, POISON, REGION, SEQ, SOUND, SPOT, VENTS,
  flightEnd, hitDelay,
} from './data';
import type { HydraInstance } from './fight';
import { hydraEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const PLAYER = { kind: 'player', pid: 0 } as const;

function start(options: EncounterOptions = {}, seed = 1, lo: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: HydraInstance;
  const enc: Encounter = { ...hydraEncounter, create: (c) => ((ctx = c), (inst = hydraEncounter.create(c) as HydraInstance)) };
  const engine = createEngine();
  const collision = createCollisionMap((REGION >> 8) * 64 - 64, (REGION & 255) * 64 - 64, 192, 192);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, ctx: () => ctx, inst, s: () => inst.state };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const hits = (rep: TickReport) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');
const boss = (r: Run) => r.s().boss!;
/** Run until `pred` holds, at most `max` ticks; returns the tick it held on. */
function until(r: Run, pred: () => boolean, max = 400, each?: (rep: TickReport) => void): number {
  for (let i = 0; i < max; i++) {
    const rep = tick(r);
    each?.(rep);
    if (pred()) return rep.tick;
  }
  throw new Error('condition not reached');
}
/** The attack log entries of a style, with their ticks. */
const attacks = (r: Run) => r.s().log.filter((l) => l.what === 'ranged' || l.what === 'magic');
/** The boss over a vent, the player beside it (it chases a player further than 4 tiles off). */
function over(r: Run, colour: keyof typeof VENTS): void {
  const sw = T(VENTS[colour].x - 2, VENTS[colour].y - 2);
  r.ctx().moveNpc(boss(r), sw, 'teleport');
  r.ctx().placePlayer(T(sw.x - 1, sw.y));
}
/** Practice jump. */
function jump(r: Run, id: string): void {
  r.inst.practice!(id, r.ctx());
}

describe('Alchemical Hydra', () => {
  it('spawns serpentine at 1100 hitpoints, 6x6, shielded, with the vents as runtime locs', () => {
    const r = start();
    expect(boss(r).spawn.npcId).toBe(NPC.serpentine);
    expect(boss(r).spawn.size).toBe(6);
    expect(boss(r).maxHp).toBe(HITPOINTS);
    expect(r.s().shielded).toBe(true);
    expect(r.engine.world.player.tile).toMatchObject(PLAYER_START);
    expect(boss(r).tile).toMatchObject(BOSS_START);
  });

  it('attacks every 6 ticks, three of a style then the other, the heads swaying 3 ticks after the third (R t20 / 26 / 32 -> sway t35; t44 / 50 / 56 -> t59)', () => {
    const r = start();
    r.s().ventOffset = 1000; // no eruptions: the boss stays off the vents anyway
    const sways: number[] = [];
    until(r, () => attacks(r).length >= 9, 120, () => void 0);
    const a = attacks(r);
    expect(a[0]!.tick).toBe(1);
    for (let i = 1; i < a.length; i++) {
      // The fourth attack is the special (no style entry), so the gap there is 12.
      expect([6, 12]).toContain(a[i]!.tick - a[i - 1]!.tick);
    }
    expect(a[0]!.what).toBe(a[1]!.what);
    expect(a[1]!.what).toBe(a[2]!.what);
    expect(a[3]!.what).not.toBe(a[2]!.what);
    expect(a[3]!.tick - a[2]!.tick).toBe(12);
    for (const l of r.s().log) if (l.what === 'sway') sways.push(l.tick);
    expect(sways[0]).toBe(a[2]!.tick + 3);
  });

  it('a phase fourth attack is its special (R t38 poison after t20 / 26 / 32), 6 ticks after the third', () => {
    const r = start();
    until(r, () => r.s().log.some((l) => l.what === 'poison'));
    const poison = r.s().log.find((l) => l.what === 'poison')!;
    expect(poison.tick).toBe(1 + 3 * 6);
    expect(r.s().attacks).toBe(4);
    expect(poison.n).toBe(POISON.blobs);
  });

  it('hits land floor((40 + 5 d) / 30) ticks after the attack (R t20 -> splats t22 at 9 tiles), the second head with the first', () => {
    expect(hitDelay(9)).toBe(2);
    expect(flightEnd(9)).toBe(85);
    expect(hitDelay(0)).toBe(1);
    const r = start();
    r.ctx().placePlayer(T(BOSS_START.x + 8, BOSS_START.y + 3));
    tick(r, [pk.walk(BOSS_START.x + 8, BOSS_START.y + 3)]);
    until(r, () => attacks(r).length >= 1);
    const atk = attacks(r)[0]!.tick;
    const dist = Math.max(Math.abs(r.engine.world.player.tile.x - boss(r).tile.x), Math.abs(r.engine.world.player.tile.y - boss(r).tile.y));
    const landed: number[] = [];
    for (let i = 0; i < 6; i++) for (const h of hits(tick(r))) landed.push(h.tick);
    expect(landed.length).toBe(2);
    expect(landed[0]).toBe(atk + hitDelay(dist));
    expect(landed[1]).toBe(landed[0]);
  });

  it('max hits by form and style, empowered up by half (W 17x2 | 35 / 17x2 | 35 | 55; 26 and 52)', () => {
    const r = start();
    for (let phase = 0; phase < 4; phase++) {
      jump(r, ['start', 'electric', 'flame', 'enraged'][phase]!);
      r.s().attacks = 0;
      const seen = new Set<string>();
      for (let i = 0; i < 80 && seen.size < 2; i++) {
        tick(r);
        for (const l of r.s().log.filter((x) => x.what === 'ranged' || x.what === 'magic')) seen.add(l.what + ':' + l.n);
        r.s().attacks = 0; // keep the special away
      }
      const want = [['ranged:17', 'magic:17'], ['ranged:35', 'magic:17'], ['ranged:35', 'magic:35'], ['ranged:55', 'magic:55']][phase]!;
      for (const w of want) expect([...seen]).toContain(w);
      r.s().log.length = 0;
    }
    jump(r, 'start');
    r.s().empowered = true;
    r.s().log.length = 0;
    until(r, () => attacks(r).length >= 1);
    expect(attacks(r)[0]!.n).toBe(26);
  });

  it('the shield takes 75% of a hit until the vent of the colour that beats the form erupts under it (R t44 weakened; red for green, green for blue, blue for red)', () => {
    const r = start();
    const b = boss(r);
    const ctrl = r.inst.controller(b)!;
    const hit = { source: PLAYER, style: 'ranged' as const, damage: 20 };
    expect(ctrl.modifyIncoming!(b, hit, r.ctx())).toBe(5);
    // Over the red vent: weakened two ticks after an eruption, once.
    over(r, 'red');
    const t = until(r, () => !r.s().shielded, 40);
    expect(t).toBe(r.s().lastEruption! + 2);
    expect(ctrl.modifyIncoming!(boss(r), hit, r.ctx())).toBe(20);
    // Over the wrong vent it is empowered instead.
    jump(r, 'electric');
    expect(r.s().shielded).toBe(true);
    over(r, 'red');
    until(r, () => r.s().empowered, 40);
    expect(r.s().shielded).toBe(true);
    // The green vent weakens the electric form.
    over(r, 'green');
    until(r, () => !r.s().shielded, 40);
    expect(r.s().empowered).toBe(false);
  });

  it('the three vents erupt together every 8 ticks (R t26, 34, 42, 50, 58)', () => {
    const r = start();
    const t: number[] = [];
    let last: number | null = null;
    until(r, () => t.length >= 5, 60, () => {
      if (r.s().lastEruption !== last) {
        last = r.s().lastEruption;
        t.push(last!);
      }
    });
    for (let i = 1; i < t.length; i++) expect(t[i]! - t[i - 1]!).toBe(8);
  });

  it('changes form 2 / 1 / 2 ticks after the sim\'s head fall (3 / 2 / 3 after the crossing hit, R t97 -> 100, t132 -> 134, t196 -> 199) at 825 / 550 / 275, the shield back, no attack on the new form for its first 6 ticks', () => {
    const r = start();
    r.s().ventOffset = 1000;
    const forms = [NPC.toElectric, NPC.toFlame, NPC.toEnraged];
    const change = [2, 1, 2];
    for (let p = 0; p < 3; p++) {
      const b = boss(r);
      r.ctx().damageNpc(b, b.hp - PHASE_BELOW[p]!, PLAYER);
      expect(boss(r).hp).toBe(PHASE_BELOW[p]);
      tick(r); // the change is queued by the hit and starts the next tick
      const t0 = r.engine.world.tick;
      expect(r.s().changing).toBe(true);
      expect(boss(r).spawn.npcId).toBe(forms[p]);
      for (let i = 1; i < change[p]!; i++) {
        tick(r);
        expect(boss(r).spawn.npcId).toBe(forms[p]);
      }
      tick(r);
      expect(r.engine.world.tick).toBe(t0 + change[p]!);
      expect(boss(r).spawn.npcId).toBe(FORM[p + 1]);
      expect(boss(r).hp).toBe(PHASE_BELOW[p]);
      expect(r.s().changing).toBe(false);
      expect(r.s().shielded).toBe(p < 2);
      expect(r.s().nextAttack).toBe(r.engine.world.tick + [6, 6, 4][p]!);
    }
    expect(r.s().phase).toBe(3);
  });

  it('refuses a click on it while it changes form', () => {
    const r = start();
    r.s().ventOffset = 1000;
    const b = boss(r);
    r.ctx().damageNpc(b, b.hp - PHASE_BELOW[0]!, PLAYER);
    tick(r);
    expect(r.s().changing).toBe(true);
    // The serpentine form takes 2 ticks: the click is consumed, not applied.
    tick(r, [pk.attack(boss(r).index)]);
    expect(r.engine.world.player.interaction).toBeNull();
  });

  it('the style count carries over a form change and the enraged form alternates every attack every 4 ticks (R t203 / 207 / 211 ...)', () => {
    const r = start();
    jump(r, 'enraged');
    r.s().attacks = 0;
    until(r, () => attacks(r).length >= 6, 80, () => {
      if (r.s().attacks === 3) r.s().attacks = 0;
    });
    const a = attacks(r);
    for (let i = 1; i < a.length; i++) {
      expect(a[i]!.tick - a[i - 1]!.tick).toBe(4);
      expect(a[i]!.what).not.toBe(a[i - 1]!.what);
    }
  });

  it('poison: five blobs, the first on the player, each landing floor(end / 30) ticks on, a 3x3 splash and a pool that hurts 13 ticks (R t38: ends 100 / 110 / 140 land t41 / t41 / t42)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'special');
    const standing = T(1360, 10262);
    r.ctx().placePlayer(standing);
    tick(r, [pk.walk(standing.x, standing.y)]);
    let proj = r.engine.snapshot().projectiles.filter((p) => p.spotAnimId === SPOT.poison);
    if (!r.s().log.some((l) => l.what === 'poison')) {
      until(r, () => r.s().log.some((l) => l.what === 'poison'));
      proj = r.engine.snapshot().projectiles.filter((p) => p.spotAnimId === SPOT.poison);
    }
    const t = r.s().log.find((l) => l.what === 'poison')!.tick;
    expect(proj).toHaveLength(5);
    expect(proj.every((p) => p.startHeight === POISON.flight.startHeight)).toBe(true);
    const aimed = proj.find((p) => p.targetTile?.x === standing.x && p.targetTile?.y === standing.y)!;
    expect(aimed).toBeDefined();
    const end = (p: (typeof proj)[number]) =>
      POISON.flight.base + POISON.flight.perTile * Math.max(Math.abs(p.sourceTile.x - p.targetTile.x), Math.abs(p.sourceTile.y - p.targetTile.y));
    const landAt = (p: (typeof proj)[number]) => t + Math.floor(end(p) / 30);
    const last = Math.max(...proj.map(landAt));
    let splats = 0;
    while (r.engine.world.tick < last) splats += hits(tick(r)).filter((h) => h.label === 'Poison pool').length;
    expect(r.s().pools).toHaveLength(5);
    const pool = r.s().pools.find((p) => p.tile.x === standing.x && p.tile.y === standing.y)!;
    expect(pool.from).toBe(landAt(aimed) + POISON.poolShowsAfter);
    expect(pool.until - pool.from + 1).toBe(POISON.poolTicks);
    // The player stands on the pool: it hurts on each tick of its life.
    for (let i = 0; i < 20; i++) splats += hits(tick(r)).filter((h) => h.label === 'Poison pool').length;
    expect(splats).toBe(POISON.poolTicks);
  });

  it('lightning: a ball on the middle, four currents 3 ticks on that close in a tile a tick and bind on a hit (R t124 caster, t127 four travels)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'electric');
    jump(r, 'special');
    const t = until(r, () => r.s().log.some((l) => l.what === 'lightning'));
    const caster = r.engine.snapshot().projectiles.filter((p) => p.spotAnimId === SPOT.lightningCaster);
    expect(caster).toHaveLength(1);
    expect(caster[0]!.targetTile).toMatchObject({ x: LIGHTNING_CENTRE.x, y: LIGHTNING_CENTRE.y });
    for (let i = 0; i < LIGHTNING.spreadAfter; i++) tick(r);
    expect(r.engine.world.tick).toBe(t + 3);
    expect(r.s().currents).toHaveLength(4);
    // One per quadrant block.
    const inBlock = (c: Tile, b: (typeof LIGHTNING.blocks)[number]) => c.x >= b.x0 && c.x <= b.x1 && c.y >= b.y0 && c.y <= b.y1;
    for (const b of LIGHTNING.blocks) expect(r.s().currents.filter((c) => inBlock(c.tile, b))).toHaveLength(1);
    // Put the player on one: it hits once.
    const cur = r.s().currents[0]!;
    r.ctx().placePlayer(cur.tile);
    const held = r.engine.world.player.tile;
    let hit = 0;
    for (let i = 0; i < 6 && !hit; i++) hit += hits(tick(r)).filter((h) => h.label === 'Hydra lightning').length;
    expect(hit).toBe(1);
    void held;
  });

  it('fire: it walks back to its start, turns solid, stuns, breathes two walls then the tracking fire and attacks again 12 ticks on', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'flame');
    r.ctx().moveNpc(boss(r), T(BOSS_START.x + 2, BOSS_START.y + 2), 'teleport');
    jump(r, 'special');
    until(r, () => r.s().fire !== null);
    expect(r.s().fire!.stage).toBe('walk');
    until(r, () => r.s().fire?.stage === 'breath', 30);
    const t0 = r.s().fire!.since;
    expect(boss(r).tile).toMatchObject(BOSS_START);
    expect(r.s().blocked).not.toBeNull();
    expect(r.s().blocked!.tiles).toHaveLength(36);
    expect(r.s().blocked!.until).toBe(t0 + FIRE.blockerTicks);
    until(r, () => r.engine.world.tick === t0 + FIRE.breathEvery, 10);
    expect(r.s().log.filter((l) => l.what === 'breath')).toHaveLength(1);
    until(r, () => r.engine.world.tick === t0 + FIRE.breathEvery * 2, 10);
    expect(r.s().log.filter((l) => l.what === 'breath')).toHaveLength(2);
    until(r, () => r.engine.world.tick === t0 + FIRE.breathEvery * 3, 10);
    expect(r.s().log.filter((l) => l.what === 'tracking')).toHaveLength(1);
    expect(r.s().nextAttack).toBe(t0 + FIRE.breathEvery * 3 + FIRE.nextAttackAfter);
    // 4 wide, 8 long: 32 fires a wall.
    expect(r.s().flames.length).toBeGreaterThanOrEqual(32 * 2);
  });

  it('a fire that catches the player scorches and leaves a burn of five hits of 5, 5 ticks apart', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'flame');
    r.s().nextAttack = Infinity;
    const p = T(1360, 10262);
    r.ctx().placePlayer(p);
    r.s().flames.push({ tile: p, activeAt: r.engine.world.tick + 1, until: r.engine.world.tick + 40 });
    const burns: number[] = [];
    let scorched = 0;
    for (let i = 0; i < 40; i++) {
      for (const h of hits(tick(r))) {
        if (h.label === 'Hydra fire') scorched++;
        if (h.label === 'Burn') burns.push(h.tick);
      }
    }
    expect(scorched).toBeGreaterThanOrEqual(1);
    expect(burns).toHaveLength(5);
    for (let i = 1; i < burns.length; i++) expect(burns[i]! - burns[i - 1]!).toBe(5);
  });

  it('dies into its last form 3 ticks later and is gone 10 ticks after the kill (R t259 stage_4_death, t262 hydra_death, del t269)', () => {
    const r = start();
    jump(r, 'enraged');
    const b = boss(r);
    r.ctx().damageNpc(b, b.hp, PLAYER);
    const t0 = r.engine.world.tick;
    let won = -1;
    for (let i = 0; i < 14; i++) {
      const rep = tick(r);
      if (rep.status === 'won' && won < 0) won = rep.tick;
      if (rep.tick === t0 + 3 + 1) expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.dead)).toBe(true);
    }
    expect(r.s().dead).toBe(true);
    expect(won).toBe(r.s().deathTick + 10);
  });

  it('runs to a kill with each preset (twisted bow, dragon hunter lance), luring it over the vents', () => {
    for (const [i, lo] of hydraEncounter.info.presets.entries()) {
      const r = start({}, 7 + i, lo);
      let won = false;
      let tickNo = 0;
      for (; tickNo < 3000 && !won; tickNo++) {
        const s = r.s();
        const want = ['red', 'green', 'blue', null][s.phase] as keyof typeof VENTS | null;
        // The practice trick: put the form over the vent that weakens it.
        if (s.shielded && want && s.boss && !s.boss.dead && !s.changing) over(r, want);
        const packets: InputPacket[] = [];
        if (s.boss && !s.boss.dead && !s.changing) packets.push(pk.attack(s.boss.index));
        won = tick(r, packets).status === 'won';
      }
      expect(won).toBe(true);
      expect(r.s().phase).toBe(3);
    }
  });

  it('reads the protection prayer on the attack tick, not as the hit lands (R t20: off at the cast, on at the landing -> 15 lands)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    r.s().style = 'magic';
    r.s().basics = 0;
    // On at the cast tick (1), off the tick after: the hits landing later are still prayed.
    tick(r, [pk.pray('protect_from_magic')]);
    expect(attacks(r)[0]).toMatchObject({ tick: 1, what: 'magic' });
    const first: (string | null)[] = [];
    tick(r, [pk.pray('protect_from_magic')]);
    expect(r.engine.world.player.prayers.has('protect_from_magic')).toBe(false);
    until(r, () => first.length >= 2, 10, (rep) => first.push(...hits(rep).map((h) => h.prayed)));
    expect(first).toEqual(['protect_from_magic', 'protect_from_magic']);
    // Off at the next cast, on before it lands: not prayed.
    until(r, () => attacks(r).length >= 2, 10);
    const second: (string | null)[] = [];
    tick(r, [pk.pray('protect_from_magic')]);
    until(r, () => second.length >= 2, 10, (rep) => second.push(...hits(rep).map((h) => h.prayed)));
    expect(second).toEqual([null, null]);
  });

  it('a basic attack sends its impact sound to the player tile, delayed to the flight end (R t20 4083 magic, t56 4120 ranged)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    until(r, () => attacks(r).length >= 1, 5);
    const a = attacks(r)[0]!;
    const id = a.what === 'magic' ? SOUND.magicHit : SOUND.rangedHit;
    expect(r.engine.snapshot().sounds.filter((so) => so.soundId === id)).toHaveLength(1);
  });

  it('the enraged form opens with magic whatever came last (R t203 after magic t190, t512, t790)', () => {
    for (const last of ['ranged', 'magic'] as const) {
      const r = start();
      r.s().ventOffset = 1000;
      r.s().style = last;
      jump(r, 'enraged');
      until(r, () => attacks(r).length >= 2, 20);
      expect(attacks(r).map((x) => x.what)).toEqual(['magic', 'ranged']);
    }
  });

  it('the enraged poison starts 140 high (R t215 / t255 / t524 / t802; 160 serpentine)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'enraged');
    jump(r, 'special');
    until(r, () => r.s().log.some((l) => l.what === 'poison'), 10);
    const proj = r.engine.snapshot().projectiles.filter((p) => p.spotAnimId === SPOT.poison);
    expect(proj.length).toBeGreaterThan(0);
    expect(proj.every((p) => p.startHeight === POISON.flight.startHeightEnraged)).toBe(true);
  });

  it('a lightning hit holds the player 3 ticks: walks on the hit tick and the next two are refused (R t419 hit, first step t422)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'electric');
    r.s().nextAttack = Infinity;
    const at = T(1360, 10262);
    r.ctx().placePlayer(at);
    r.s().currents = [{ tile: at, from: r.engine.world.tick + 1, shown: 0 }];
    // The current lands on the player at the next tick's start; the walk that tick and the next two do nothing.
    for (let i = 0; i < 3; i++) {
      const rep = tick(r, [pk.walk(at.x + 3, at.y)]);
      if (i === 0) expect(hits(rep).filter((h) => h.label === 'Hydra lightning')).toHaveLength(1);
      expect(r.engine.world.player.tile).toMatchObject(at);
    }
    tick(r, [pk.walk(at.x + 3, at.y)]);
    expect(r.engine.world.player.tile).not.toMatchObject(at);
  });

  it('fire walls: a player beside its west side gets the north-west band then the south-west band (R t497 / t500, same tiles at t749 / t752)', () => {
    const nw = '1356,10276 1357,10275 1357,10276 1358,10274 1358,10275 1358,10276 1358,10277 1358,10278 1359,10273 1359,10274 1359,10275 1359,10276 1359,10277 1360,10272 1360,10273 1360,10274 1360,10275 1360,10276 1361,10271 1361,10272 1361,10273 1361,10274 1361,10275 1362,10270 1362,10271 1362,10272 1362,10273 1362,10274 1363,10269 1363,10270 1363,10271 1363,10272 1363,10273 1364,10271 1364,10272 1365,10271';
    const sw = '1356,10257 1356,10258 1356,10259 1357,10257 1357,10258 1357,10259 1357,10260 1358,10257 1358,10258 1358,10259 1358,10260 1358,10261 1359,10258 1359,10259 1359,10260 1359,10261 1359,10262 1360,10259 1360,10260 1360,10261 1360,10262 1360,10263 1361,10260 1361,10261 1361,10262 1361,10263 1361,10264 1362,10261 1362,10262 1362,10263 1362,10264 1362,10265 1363,10262 1363,10263 1363,10264 1363,10265 1363,10266 1364,10263 1364,10264 1365,10264';
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'flame');
    r.ctx().placePlayer(T(1361, 10265));
    jump(r, 'special');
    until(r, () => r.s().fire?.stage === 'breath', 20);
    expect(r.s().fire!.diagonal).toBe('W');
    const volleys: string[][] = [];
    let seen = 0;
    until(r, () => volleys.length >= 2, 10, () => {
      const n = r.s().flames.length;
      if (n > seen) volleys.push(r.s().flames.slice(seen).map((f) => f.tile.x + ',' + f.tile.y));
      seen = n;
    });
    // The open test map has no room walls: the recorded tiles are all there (the room's corner cuts the rest).
    for (const t of nw.split(' ')) expect(volleys[0]).toContain(t);
    for (const t of sw.split(' ')) expect(volleys[1]).toContain(t);
    expect(volleys[0]).toHaveLength(40);
  });

  it('fire walls: a player off its north-west corner gets the north wall then the west wall (R t166 / t169)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'flame');
    r.ctx().placePlayer(T(1361, 10271));
    jump(r, 'special');
    until(r, () => r.s().fire?.stage === 'breath', 20);
    expect(r.s().fire!.diagonal).toBe('NW');
    const volleys: string[][] = [];
    let seen = 0;
    until(r, () => volleys.length >= 2, 10, () => {
      const n = r.s().flames.length;
      if (n > seen) volleys.push(r.s().flames.slice(seen).map((f) => f.tile.x + ',' + f.tile.y));
      seen = n;
    });
    const north: string[] = [];
    const west: string[] = [];
    for (let k = 0; k < 8; k++) for (let i = 0; i < 4; i++) {
      north.push(1365 + i + ',' + (10271 + k));
      west.push(1363 - k + ',' + (10266 + i));
    }
    expect(volleys[0]!.sort()).toEqual(north.sort());
    expect(volleys[1]!.sort()).toEqual(west.sort());
  });

  it('the tracking fire starts off the west side and closes two tiles a tick, then stops after its second tick (R t503 / t504)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'flame');
    r.ctx().placePlayer(T(1361, 10265));
    jump(r, 'special');
    until(r, () => r.s().log.some((l) => l.what === 'tracking'), 30);
    // Start (1363, 10268), then (1362, 10267), (1361, 10266) the same tick: R t503.
    expect(r.s().lastTracker).toMatchObject({ x: 1361, y: 10266 });
    tick(r);
    expect(r.s().lastTracker).toMatchObject({ x: 1361, y: 10265 });
    // The player steps off before that fire burns (R t505): no chase.
    r.ctx().placePlayer(T(1375, 10260));
    tick(r);
    tick(r);
    expect(r.s().trackers).toHaveLength(0);
  });

  it('a fire that catches the player scorches up to 25, throws them south-west, burns 5 a tick after each message, and the tracking fire chases 12 ticks (R t541, t757 -> t758-769)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'flame');
    r.ctx().placePlayer(T(1361, 10265));
    jump(r, 'special');
    until(r, () => r.s().log.some((l) => l.what === 'tracking'), 30);
    const p = T(1361, 10269);
    r.ctx().placePlayer(p);
    r.s().flames.push({ tile: p, activeAt: r.engine.world.tick + 1, until: r.engine.world.tick + 40 });
    const rep = tick(r);
    const scorch = hits(rep).filter((h) => h.label === 'Hydra fire');
    expect(scorch).toHaveLength(1);
    expect(scorch[0]!.damage).toBeLessThanOrEqual(25);
    const t0 = rep.tick;
    expect(r.engine.world.player.tile).toMatchObject({ x: p.x - 1, y: p.y - 1 });
    const me = r.engine.snapshot().actors.find((a) => a.key.startsWith('p'))!;
    expect(me.actionSeq?.seqId).toBe(PLAYER_SHOVE_SEQ);
    expect(r.s().trackers).toHaveLength(1);
    expect(r.s().trackers[0]!.until).toBe(t0 + FIRE.chaseTicks);
    r.s().trackers = []; // the player stands still here: keep the chase from scorching again
    const burnMsgs: number[] = [];
    const burns: number[] = [];
    for (let i = 0; i < 30; i++) {
      const rr = tick(r);
      for (const h of hits(rr)) if (h.label === 'Burn') burns.push(h.tick - t0);
      if (r.engine.snapshot().chat.some((l) => l.tick === rr.tick && (l.text === MESSAGES.burning || l.text === MESSAGES.cleared))) burnMsgs.push(rr.tick - t0);
    }
    expect(burnMsgs).toEqual([5, 10, 15, 20, 25]);
    expect(burns).toEqual([6, 11, 16, 21, 26]);
  });

  it('the shield message comes with each of the player\'s attacks while shielded (R t22 / 26 / 31 / 35 / 39)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    const b = boss(r);
    r.inst.onPlayerAttack!(b, r.ctx());
    tick(r);
    expect(r.engine.snapshot().chat.some((l) => l.text === MESSAGES.absorbed)).toBe(true);
  });
});
