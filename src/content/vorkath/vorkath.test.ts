// Vorkath on the real engine (docs/bosses/vorkath.md). Recorded timings cite
// replays/community/bosses/OSRS-Vorkath-3279-rev234-GridMaster.bin as "R t<tick>" (45 kills, the first at t5085).

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ACID_NEXT_ATTACK, ACID_SHOTS, BOSS_TILE, PLAYER_START, SPAWN_DISTANCE, centreDistance, chebyshev, edgeDistance, headTile, shotEnd, shotTicks,
} from './data';
import { type VorkathInstance } from './fight';
import { vorkathEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const one = (id: number) => ({ id, qty: 1 });
/** Two tiles south of her footprint: her head is 3 tiles from it, so shots end at 85 cycles and land 2 ticks on (R). */
const NEAR = T(2272, 4060);

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: VorkathInstance;
  const enc: Encounter = { ...vorkathEncounter, create: (c) => ((ctx = c), (inst = vorkathEncounter.create(c) as VorkathInstance)) };
  const engine = createEngine();
  const collision = createCollisionMap(2240, 4032, 64, 64);
  engine.start({ encounter: enc, options: { invincible: true, antifire: 'None', ...options }, loadout: l, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === 8061)!;
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss };
}
type Run = ReturnType<typeof start>;

/** One tick with the player topped up (the damage cap reads hitpoints), so a hit shows its rolled size. */
function tick(r: Run, packets: InputPacket[] = []): TickReport {
  r.ctx().healPlayer(99, false);
  return r.engine.runTick(packets);
}
const hits = (rep: TickReport, label?: string) =>
  rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));
/** Run until a log entry named `what` shows (or max ticks); returns its tick. */
function until(r: Run, what: string, max = 400, packets: () => InputPacket[] = () => []): number {
  for (let i = 0; i < max; i++) {
    tick(r, packets());
    const e = r.s().log.find((l) => l.what === what);
    if (e) return e.tick;
  }
  return -1;
}
/** Skip the rise and force the next turn to be `special`; returns the tick it starts. */
function special(r: Run, which: 'acid' | 'spawn'): number {
  r.ctx().placePlayer(NEAR);
  while (r.s().phase === 'rising') tick(r);
  r.inst().practice!(which, r.ctx());
  return until(r, which === 'acid' ? 'acid' : 'ice', 20);
}

describe('Vorkath', () => {
  it('is untouchable for 7 ticks of her rise and attacks 8 ticks after the wake seq (R t5085 wake, t5093 first shot)', () => {
    const r = start();
    const phases: string[] = [];
    for (let i = 0; i < 9; i++) {
      tick(r);
      phases.push(r.s().phase);
    }
    expect(phases.slice(0, 7)).toEqual(Array(7).fill('rising'));
    expect(phases[7]).not.toBe('rising');
    const ctl = r.inst().controller(r.boss)!;
    const hit = { source: { kind: 'player' as const, pid: 0 }, style: 'ranged' as const, damage: 40 };
    expect(ctl.modifyIncoming!(r.boss, hit, r.ctx())).toBe(40);
    r.s().phase = 'rising';
    expect(ctl.modifyIncoming!(r.boss, hit, r.ctx())).toBe(0);
    r.s().phase = 'spawn';
    expect(ctl.modifyIncoming!(r.boss, hit, r.ctx())).toBe(0);
    r.s().phase = 'acid';
    expect(ctl.modifyIncoming!(r.boss, hit, r.ctx())).toBe(20);
    const r2 = start();
    for (let i = 0; i < 12; i++) tick(r2);
    expect(r2.s().log[0]!.tick - r2.s().riseAt).toBe(8);
  });

  it('attacks every 5 ticks, six standard attacks and then a special, the two in turn (R t5093-5118 -> ice t5123; t5139-5164 -> acid t5169)', () => {
    const r = start();
    r.ctx().placePlayer(NEAR);
    for (let i = 0; i < 330; i++) tick(r);
    const log = r.s().log.filter((l) => !/Hit$|^spawn$|^explode$|^spawnKilled$/.test(l.what));
    const isSpecial = (w: string) => w === 'acid' || w === 'ice';
    const specials = log.filter((l) => isSpecial(l.what));
    expect(specials.length).toBeGreaterThanOrEqual(3);
    expect(specials.map((x) => x.what).slice(0, 3)).toEqual(specials[0]!.what === 'acid' ? ['acid', 'ice', 'acid'] : ['ice', 'acid', 'ice']);
    let standards = 0;
    for (let i = 0; i < log.length; i++) {
      if (isSpecial(log[i]!.what)) {
        expect(standards).toBe(6);
        standards = 0;
      } else standards++;
      if (i > 0 && !isSpecial(log[i - 1]!.what)) expect(log[i]!.tick - log[i - 1]!.tick).toBe(5);
    }
  });

  it('shoots with the recorded flight: 60 + 5 a tile from her middle, splat 2 ticks on at 80-85 and 3 at 90 (R)', () => {
    expect([4, 5].map((d) => shotEnd(d))).toEqual([80, 85]);
    expect([80, 85, 90, 95].map(shotTicks)).toEqual([2, 2, 3, 3]);
    // R t17587: a player at (2266,4071), diagonal from her middle (2272,4065), got an end of 90.
    expect(shotEnd(centreDistance(BOSS_TILE, T(2266, 4071)))).toBe(90);
    // Her head is two tiles from her middle toward the player (R: 1,043 of 1,181 shots, breaths and bombs).
    expect(headTile(BOSS_TILE, T(2272, 4054))).toEqual(T(2272, 4063));
    expect(headTile(BOSS_TILE, T(2273, 4069))).toEqual(T(2272, 4067));
    const r = start();
    r.ctx().placePlayer(NEAR);
    let seen = 0;
    for (let i = 0; i < 200; i++) {
      const rep = tick(r);
      const t0 = r.s().log.at(-1);
      if (t0 && t0.tick === rep.tick && (t0.what === 'ranged' || t0.what === 'magic')) {
        seen++;
        const landed: number[] = [];
        for (let k = 0; k < 3; k++) {
          const next = tick(r);
          if (hits(next, `Vorkath ${t0.what}`).length) landed.push(next.tick - t0.tick);
        }
        expect(landed).toEqual([2]);
      }
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('melees only beside her, on the swing tick, and never from range', () => {
    const far = start();
    far.ctx().placePlayer(NEAR);
    for (let i = 0; i < 300; i++) tick(far);
    expect(far.s().log.some((l) => l.what === 'melee')).toBe(false);

    const near = start();
    near.ctx().placePlayer(T(BOSS_TILE.x - 1, BOSS_TILE.y));
    expect(edgeDistance(BOSS_TILE, T(BOSS_TILE.x - 1, BOSS_TILE.y))).toBe(1);
    let melee = 0;
    for (let i = 0; i < 400; i++) {
      const rep = tick(near);
      const last = near.s().log.at(-1);
      if (last?.what === 'melee' && last.tick === rep.tick) {
        melee++;
        expect(hits(rep, 'Vorkath melee')).toHaveLength(1);
      }
      for (const h of hits(rep, 'Vorkath melee')) expect(h.damage).toBeLessThanOrEqual(32);
    }
    expect(melee).toBeGreaterThan(3);
  });

  it('caps a breath by shield, prayer and antifire (W 80 open, 30 with Protect from Magic, 20 with a shield, minus 20 / 10 for the potion)', () => {
    const run = (options: EncounterOptions, l: Loadout, pray: boolean) => {
      const r = start(options, 3, l);
      r.ctx().placePlayer(NEAR);
      const maxima: Record<string, number> = {};
      let repray = pray;
      // Protect from Magic drains a point every 3 ticks: 99 points last 290 ticks.
      for (let i = 0; i < (pray ? 250 : 700); i++) {
        const rep = tick(r, repray ? [pk.pray('protect_from_magic')] : []);
        // The corrupting breath switches the prayer off: put it back the next tick.
        repray = pray && r.engine.world.player.prayers.size === 0;
        for (const h of hits(rep)) if (/fire$/.test(h.label)) maxima[h.label] = Math.max(maxima[h.label] ?? 0, h.damage);
      }
      return { maxima, r };
    };
    const open = run({}, loadout(), false).maxima;
    expect(open.Dragonfire).toBeLessThanOrEqual(80);
    expect(open['Venomous dragonfire']).toBeLessThanOrEqual(75);
    expect(open['Corrupting dragonfire']).toBeLessThanOrEqual(75);
    expect(Math.max(...Object.values(open))).toBeGreaterThan(30);
    const sup = run({ antifire: 'Super antifire' }, loadout(), false).maxima;
    expect(sup.Dragonfire).toBeLessThanOrEqual(60);
    expect(sup['Venomous dragonfire']).toBeLessThanOrEqual(55);
    const plain = run({ antifire: 'Antifire' }, loadout(), false).maxima;
    expect(plain.Dragonfire).toBeLessThanOrEqual(70);
    const shield = run({}, loadout({ equipment: { shield: one(22002) } }), false).maxima;
    expect(shield.Dragonfire).toBeLessThanOrEqual(20);
    const prayer = run({}, loadout({ stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 } }), true).maxima;
    expect(prayer.Dragonfire).toBeDefined();
    expect(prayer.Dragonfire).toBeLessThanOrEqual(30);
  });

  it('the corrupting breath switches every prayer off as it lands, after its damage reads the prayer (W)', () => {
    const r = start({}, 3);
    r.ctx().placePlayer(NEAR);
    tick(r, [pk.pray('protect_from_magic')]);
    let checked = 0;
    for (let i = 0; i < 700 && checked < 2; i++) {
      const rep = tick(r);
      if (hits(rep, 'Corrupting dragonfire').length) {
        expect(r.engine.world.player.prayers.size).toBe(0);
        checked++;
        tick(r, [pk.pray('protect_from_magic')]);
      }
    }
    expect(checked).toBe(2);
  });

  it('reads the protect prayer on her attack tick, not as the shot lands (R: shots hit through a prayer raised in flight, a prayer dropped in flight still blocks)', () => {
    const PRAY = { ranged: 'protect_from_missiles', magic: 'protect_from_magic' } as const;
    const run = (prayAtCast: boolean) => {
      const r = start({}, 7);
      r.ctx().placePlayer(NEAR);
      const dmg: number[] = [];
      const pl = r.engine.world.player as unknown as { prayerPoints: number; prayers: Set<string> };
      for (let i = 0; i < 600; i++) {
        pl.prayerPoints = 99;
        // Both protections up through her attack tick (set directly), or none.
        if (prayAtCast) for (const p of Object.values(PRAY)) pl.prayers.add(p);
        const rep = tick(r);
        const last = r.s().log.at(-1);
        if (!last || last.tick !== rep.tick || (last.what !== 'ranged' && last.what !== 'magic')) continue;
        // In flight: dropped, or raised the tick after the cast.
        pl.prayers.clear();
        const flight = [tick(r, prayAtCast ? [] : [pk.pray(PRAY[last.what])]), tick(r), tick(r)];
        for (const rp of flight) for (const h of hits(rp, `Vorkath ${last.what}`)) dmg.push(h.damage);
        pl.prayers.clear();
      }
      return dmg;
    };
    const blocked = run(true);
    expect(blocked.length).toBeGreaterThan(10);
    expect(Math.max(...blocked)).toBe(0);
    const through = run(false);
    expect(through.length).toBeGreaterThan(10);
    expect(Math.max(...through)).toBeGreaterThan(0);
  });

  it('the corrupting breath says the prayers are disabled when one was on (R t5100)', () => {
    const r = start({}, 3);
    r.ctx().placePlayer(NEAR);
    tick(r, [pk.pray('protect_from_magic')]);
    let seen = false;
    for (let i = 0; i < 700 && !seen; i++) {
      const rep = tick(r);
      if (hits(rep, 'Corrupting dragonfire').length) {
        seen = r.engine.snapshot().chat.some((l) => l.text === '<col=ff3045>Your prayers have been disabled!</col>');
        expect(seen).toBe(true);
      }
    }
    expect(seen).toBe(true);
  });

  it('the bomb leaves a tick after she rears up and lands 4 ticks on: all of it under the player, half beside, nothing further (R t seq, +1 flight, +5 splat)', () => {
    for (const [dx, expectation] of [[0, 'full'], [1, 'half'], [2, 'none']] as const) {
      const r = start({}, 5);
      r.ctx().placePlayer(NEAR);
      const f = until(r, 'fireball', 600);
      expect(f).toBeGreaterThan(0);
      // The tile is read on f + 1; the player steps off it before the bomb lands.
      tick(r);
      const aim = r.engine.world.player.tile;
      r.ctx().placePlayer(T(aim.x + dx, aim.y));
      let dmg: number | null = null;
      for (let k = 0; k < 5; k++) {
        const rep = tick(r);
        const hit = hits(rep, 'Fireball')[0];
        if (hit) {
          expect(rep.tick).toBe(f + 5);
          dmg = hit.damage;
        }
      }
      if (expectation === 'none') expect(dmg).toBeNull();
      else {
        expect(dmg).not.toBeNull();
        expect(dmg!).toBeLessThanOrEqual(expectation === 'full' ? 120 : 60);
      }
    }
  });

  it('acid: 56-57 pools 3 ticks on, 25 shots of rapid fire from tick 4, pools gone on the last shot, next attack 33 ticks on, her damage halved (R t5169-5202)', () => {
    const r = start();
    const a = special(r, 'acid');
    expect(r.s().phase).toBe('acid');
    expect(r.s().nextAt).toBe(a + ACID_NEXT_ATTACK);
    const rapid: number[] = [];
    let poolsAt3 = -1;
    let poolHit = 0;
    for (let i = 0; i < 40; i++) {
      const rep = tick(r);
      if (rep.tick === a + 3) poolsAt3 = r.s().pools.length;
      for (const h of hits(rep, 'Rapid fire')) {
        rapid.push(rep.tick - a);
        expect(h.damage).toBeGreaterThanOrEqual(25);
        expect(h.damage).toBeLessThanOrEqual(41);
      }
      poolHit += hits(rep, 'Acid').length;
      if (rep.tick === a + ACID_SHOTS + 3) expect(r.s().pools).toHaveLength(0);
    }
    expect(poolsAt3).toBeGreaterThanOrEqual(56);
    expect(poolsAt3).toBeLessThanOrEqual(57);
    // The player never moves: shot k at a + 3 + k lands next tick.
    expect(rapid).toEqual(Array.from({ length: ACID_SHOTS }, (_, k) => 5 + k));
    expect(poolHit).toBeGreaterThan(20);
    expect(r.s().log.filter((l) => l.what === 'rapidHit')).toHaveLength(ACID_SHOTS);
    const next = r.s().log.find((l) => l.tick > a && !/Hit$/.test(l.what));
    expect(next!.tick).toBe(a + ACID_NEXT_ATTACK);
  });

  it('acid pools hurt 1-10 a tick on them and heal her as much (W)', () => {
    const r = start();
    const a = special(r, 'acid');
    r.s().nextAt = Infinity;
    r.ctx().setNpcHp(r.boss, 400);
    const dmg: number[] = [];
    const heals: number[] = [];
    for (let i = 0; i < 28; i++) {
      const rep = tick(r);
      for (const h of hits(rep, 'Acid')) dmg.push(h.damage);
      for (const e of rep.events) if (e.kind === 'heal' && e.target.kind === 'npc') heals.push(e.amount);
    }
    expect(r.s().log.some((l) => l.tick > a && l.what === 'poolHit')).toBe(true);
    expect(dmg.length).toBeGreaterThan(15);
    expect(Math.min(...dmg)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...dmg)).toBeLessThanOrEqual(10);
    expect(heals).toEqual(dmg);
  });

  it('the icy breath freezes on landing, the spawn lands 4 ticks on, 8 tiles from the player (R t5123 ice, t5125 frozen, t5129 spawn)', () => {
    const r = start();
    const ice = special(r, 'spawn');
    const p = r.engine.world.player.tile;
    const ticks = shotTicks(shotEnd(centreDistance(BOSS_TILE, p)));
    expect(ticks).toBe(2);
    expect(r.s().phase).toBe('spawn');
    let spawnAt = -1;
    const xs: number[] = [];
    for (let i = 0; i < 12; i++) {
      const rep = tick(r, [pk.walk(p.x + 8, p.y)]);
      xs.push(r.engine.world.player.tile.x);
      if (r.s().spawn && spawnAt < 0) {
        spawnAt = rep.tick;
        expect(chebyshev(r.s().spawn!.npc.tile, r.engine.world.player.tile)).toBe(SPAWN_DISTANCE);
      }
    }
    expect(spawnAt).toBe(ice + ticks + 4);
    // The walk east moves until the breath lands, then the player stands.
    const frozenFrom = xs.findIndex((x, i) => i > 0 && x === xs[i - 1]);
    expect(frozenFrom).toBeGreaterThan(0);
    expect(new Set(xs.slice(frozenFrom)).size).toBe(1);
    expect(xs[xs.length - 1]).toBeLessThan(p.x + 8);
  });

  it('while frozen the player cannot walk; killing the spawn unfreezes 3 ticks on, she attacks the tick after and it is gone at 5 (R t5136 unfreeze, t5138 del, t5139 attack)', () => {
    const r = start();
    const ice = special(r, 'spawn');
    for (let i = 0; i < 8; i++) tick(r);
    expect(r.s().spawn).not.toBeNull();
    const frozenAt = r.engine.world.player.tile;
    tick(r, [pk.walk(frozenAt.x + 3, frozenAt.y)]);
    tick(r);
    expect(r.engine.world.player.tile).toEqual(frozenAt);
    const sp = r.s().spawn!.npc;
    expect(chebyshev(sp.tile, frozenAt)).toBeGreaterThan(1);
    // Kill it with a hit: the spawn dies at K.
    r.ctx().damageNpc(sp, 38, { kind: 'player', pid: 0 });
    expect(sp.dead).toBe(true);
    const k = r.s().log.find((l) => l.what === 'spawnKilled')!.tick;
    const msgs: number[] = [];
    let attackAt = -1;
    let goneAt = -1;
    let moved = -1;
    for (let i = 0; i < 12; i++) {
      const rep = tick(r, [pk.walk(frozenAt.x + 3, frozenAt.y)]);
      if (r.engine.world.player.tile.x !== frozenAt.x && moved < 0) moved = rep.tick;
      if (!r.engine.world.npcs.includes(sp) && goneAt < 0 && !r.engine.world.npc(sp.index)) goneAt = rep.tick;
      const last = r.s().log.at(-1)!;
      if (attackAt < 0 && r.s().phase === 'active' && !/Hit$|^spawn|^explode$/.test(last.what) && last.tick > ice + 2 && last.tick === rep.tick) attackAt = rep.tick;
      msgs.push(rep.tick);
    }
    expect(r.s().phase).toBe('active');
    expect(moved).toBe(k + 3);
    expect(attackAt).toBe(k + 4);
    expect(goneAt).toBe(k + 5);
  });

  it('Crumble Undead always hits the spawn and kills it; other hits do not (W)', () => {
    const r = start();
    special(r, 'spawn');
    for (let i = 0; i < 8; i++) tick(r);
    const sp = r.s().spawn!.npc;
    const ctl = r.inst().controller(sp)!;
    const magic = { source: { kind: 'player' as const, pid: 0 }, style: 'magic' as const, damage: 0 };
    expect(ctl.modifyIncoming!(sp, magic, r.ctx())).toBe(0);
    r.inst().onPlayerAttack!(sp, r.ctx(), 3293);
    expect(ctl.modifyIncoming!(sp, { ...magic, style: 'ranged' }, r.ctx())).toBe(0);
    expect(ctl.modifyIncoming!(sp, magic, r.ctx())).toBe(sp.hp);
    expect(ctl.modifyIncoming!(sp, magic, r.ctx())).toBe(0);
  });

  it('an unkilled spawn walks in and explodes beside the player for 60 at full hitpoints, less as it is hurt, and she resumes (W)', () => {
    const full = start();
    special(full, 'spawn');
    let boom = -1;
    let dmg = -1;
    for (let i = 0; i < 40 && dmg < 0; i++) {
      const rep = tick(full);
      for (const h of hits(rep, 'Zombified spawn')) {
        boom = rep.tick;
        dmg = h.damage;
      }
    }
    expect(dmg).toBe(60);
    expect(full.s().phase).toBe('active');
    expect(full.s().spawn).toBeNull();
    // R 8 of 8: the explosion seq on the tick of the step beside the player, the hit and her next attack a tick on.
    const ex = full.s().log.find((l) => l.what === 'explode')!.tick;
    expect(boom).toBe(ex + 1);
    expect(full.s().nextAt).toBe(ex + 1 + 5);

    const hurt = start();
    special(hurt, 'spawn');
    for (let i = 0; i < 8; i++) tick(hurt);
    hurt.ctx().setNpcHp(hurt.s().spawn!.npc, 19);
    let d2 = -1;
    for (let i = 0; i < 40 && d2 < 0; i++) for (const h of hits(tick(hurt), 'Zombified spawn')) d2 = h.damage;
    expect(d2).toBe(30);
  });

  it('she is removed 6 ticks after her death seq and the fight is won (R, 45 kills)', () => {
    const r = start();
    while (r.s().phase === 'rising') tick(r);
    r.ctx().damageNpc(r.boss, 750, { kind: 'player', pid: 0 });
    const d = r.s().deathTick;
    expect(d).toBeGreaterThan(0);
    let status = 'running';
    let when = -1;
    for (let i = 0; i < 10 && status !== 'won'; i++) {
      const rep = tick(r);
      status = rep.status;
      when = rep.tick;
    }
    expect(status).toBe('won');
    expect(when).toBe(d + 6);
  });

  it('has three presets of 28 slots', () => {
    expect(vorkathEncounter.info.presets).toHaveLength(3);
    for (const p of vorkathEncounter.info.presets) expect(p.inventory).toHaveLength(28);
  });

  // The other presets wear items that only the cache-built item index (SIM_NET) knows; the unit item table has the crossbow.
  it('runs to a kill with the Ascension crossbows preset, specials and all', () => {
    const r = start({}, 11, vorkathEncounter.info.presets[0]);
    let status = 'running';
    r.ctx().setNpcHp(r.boss, 120);
    for (let i = 0; i < 900 && status === 'running'; i++) {
      const packets = i === 10 || (i > 10 && i % 40 === 0) ? [pk.attack(r.boss.index)] : [];
      status = tick(r, packets).status;
    }
    expect(status).toBe('won');
    expect(r.s().log.some((l) => l.what === 'acid' || l.what === 'ice')).toBe(true);
  });
});
