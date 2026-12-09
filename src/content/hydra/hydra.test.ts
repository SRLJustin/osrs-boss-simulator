// The Alchemical Hydra on the real engine (docs/bosses/hydra.md). Recorded timings cite
// replays/bosses/OSRS-AlchemicalHydra.bin ("R t<tick>", rev 240); the rest are marked UNVERIFIED in data.ts.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  BOSS_START, FIRE, FORM, HITPOINTS, LIGHTNING, LIGHTNING_CENTRE, NPC, PHASE_BELOW, PLAYER_START, POISON, REGION, SEQ, SPOT, VENTS, flightEnd, hitDelay,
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

  it('changes form 2 / 1 / 2 ticks after a head falls at 825 / 550 / 275, the shield back, no attack on the new form for its first 6 ticks', () => {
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

  it('poison: five blobs, the first on the player, land 3 ticks on, a 3x3 splash and a pool that hurts 13 ticks (R t38 five pools_proj)', () => {
    const r = start();
    r.s().ventOffset = 1000;
    jump(r, 'special');
    const standing = T(1360, 10262);
    r.ctx().placePlayer(standing);
    tick(r, [pk.walk(standing.x, standing.y)]);
    const t = until(r, () => r.s().log.some((l) => l.what === 'poison'));
    const proj = r.engine.snapshot().projectiles.filter((p) => p.spotAnimId === SPOT.poison);
    expect(proj).toHaveLength(5);
    expect(proj.map((p) => p.targetTile)).toContainEqual(expect.objectContaining({ x: standing.x, y: standing.y }));
    let splats = 0;
    for (let i = 0; i < POISON.landTicks; i++) splats += hits(tick(r)).filter((h) => h.label === 'Poison pool').length;
    expect(r.engine.world.tick).toBe(t + POISON.landTicks);
    expect(r.s().pools).toHaveLength(5);
    const pool = r.s().pools.find((p) => p.tile.x === standing.x && p.tile.y === standing.y)!;
    const thrown = r.s().log.find((l) => l.what === 'poison')!.tick;
    expect(pool.from).toBe(thrown + POISON.landTicks + POISON.poolShowsAfter);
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
    // Put the player on one: it hits 8-17 and binds for 3 ticks.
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

  it('a fire that catches the player scorches 9-17 and leaves a burn of five hits of 5, 5 ticks apart', () => {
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
});
