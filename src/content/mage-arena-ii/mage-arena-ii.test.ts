// The Mage Arena II followers on the real engine over open ground: the recorded cadence, rise, magic landing and
// impact gfx, Derwen's ball flight and heal pinned; the UNVERIFIED specials checked as built; a kill with every preset
// and a death with Invincible off; the manifest holds every id the fight emits.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, NpcController, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { createCollisionMap } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AGGRESSIVE, ATTACK_SPEED, BALL, BIND_TICKS, BOSS, BOSS_KEYS, BOUND_MELEE_SPEED, DESPAWN, IMPACT_DELAY, MAX_HIT, NPC, PASSIVE_FIRST_ATTACK, RANGE,
  RISE_TICKS, SEQ, SOUND, SPOT, ballEnd, drainAmount, landTicks, porazdirBallDamage, prayedMax, type BossKey,
} from './data';
import { BARRAGE_OPTION, BOSS_OPTION, createFight, GOD_SPELL_OPTION, LABEL, SPECIAL_OPTION, VARIANT, type MageArenaInstance } from './fight';
import { mageArenaIIEncounter, PRESETS } from '.';

interface Emits { npcs: Set<number>; seqs: [number, number][]; spots: [number, number, number][]; sounds: Set<number>; flights: { id: number; end: number; start: number; at: number }[]; msgs: string[] }

function wrapCtx(c: EncounterContext, e: Emits): EncounterContext {
  return new Proxy(c, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv);
      if (typeof v !== 'function') return v;
      return (...args: unknown[]) => {
        const a0 = args[0] as Record<string, unknown>;
        if (prop === 'spawnNpc') e.npcs.add(a0.npcId as number);
        if (prop === 'transformNpc') e.npcs.add((args[1] as { npcId: number }).npcId);
        if (prop === 'playSeq') e.seqs.push([target.now, args[1] as number]);
        if (prop === 'spotAnim' || prop === 'mapAnim') e.spots.push([target.now, args[1] as number, (args[3] as number | undefined) ?? 0]);
        if (prop === 'projectile' || prop === 'projectileToTile') {
          e.spots.push([target.now, a0.spotAnimId as number, 0]);
          e.flights.push({ id: a0.spotAnimId as number, start: a0.startCycle as number, end: a0.endCycle as number, at: target.now });
        }
        if (prop === 'sound') e.sounds.add(args[0] as number);
        if (prop === 'soundAt') e.sounds.add(args[1] as number);
        if (prop === 'message') e.msgs.push(args[0] as string);
        return (v as (...x: unknown[]) => unknown).apply(target, args);
      };
    },
  });
}

const OPEN = () => createCollisionMap(3080, 3760, 320, 220);
const opts = (k: BossKey, o: EncounterOptions = {}): EncounterOptions => ({ [BOSS_OPTION]: VARIANT[k], ...o });
const PLAIN = { [BARRAGE_OPTION]: false, [SPECIAL_OPTION]: false };

function start(k: BossKey, options: EncounterOptions = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: MageArenaInstance;
  let ctx!: EncounterContext;
  const e: Emits = { npcs: new Set(), seqs: [], spots: [], sounds: new Set(), flights: [], msgs: [] };
  const wrapK = (kk: NpcController | undefined): NpcController | undefined => kk && ({
    tick: (nn, cc) => kk.tick(nn, wrapCtx(cc, e)),
    onHit: kk.onHit && ((nn, d, b, cc, src) => kk.onHit!(nn, d, b, wrapCtx(cc, e), src)),
    modifyIncoming: kk.modifyIncoming && ((nn, h, cc) => kk.modifyIncoming!(nn, h, wrapCtx(cc, e))),
    onDeath: kk.onDeath && ((nn, cc) => kk.onDeath!(nn, wrapCtx(cc, e))),
  });
  const enc: Encounter = {
    ...mageArenaIIEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(wrapCtx(c, e));
      const wrapped: MageArenaInstance = Object.create(inst);
      return Object.assign(wrapped, {
        onTickStart: (cc: EncounterContext) => inst.onTickStart!(wrapCtx(cc, e)),
        onPlayerAttack: (t: Parameters<NonNullable<MageArenaInstance['onPlayerAttack']>>[0], cc: EncounterContext, sp?: number) => inst.onPlayerAttack!(t, wrapCtx(cc, e), sp),
        controller: (n: Parameters<MageArenaInstance['controller']>[0]) => wrapK(inst.controller(n)),
      });
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...opts(k, options) }, loadout: lo, collision: OPEN(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state, e };
}
type Run = ReturnType<typeof start>;

const heal = (r: Run) => ((r.engine.world.player.skills.hitpoints as { current: number }).current = 99);
function runN(r: Run, n: number, each?: () => InputPacket[], keepAlive = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (keepAlive) heal(r);
    out.push(r.engine.runTick(each?.() ?? []));
  }
  return out;
}
type Hit = Extract<CombatEvent, { kind: 'hit' }> & { at: number };
const hitsBy = (rs: readonly TickReport[], label: string): Hit[] =>
  rs.flatMap((x) => x.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label).map((e) => ({ ...e, at: x.tick })));
const PRAY_MAGIC = loadout({ quickPrayers: ['protect_from_magic'] });

describe('Mage Arena II: rise and spawn', () => {
  for (const k of BOSS_KEYS) {
    it(`${BOSS[k].name}: rises as ${BOSS[k].rising}, turns into ${BOSS[k].npc} ${RISE_TICKS[k]} ticks later`, () => {
      const r = start(k, PLAIN);
      const b = r.inst().boss!;
      expect([b.spawn.npcId, b.maxHp, b.spawn.size, b.tile]).toEqual([BOSS[k].rising, 320, 3, BOSS[k].bossTile]);
      expect(r.engine.world.player.tile).toEqual(BOSS[k].playerTile);
      runN(r, RISE_TICKS[k] + 1);
      expect(r.inst().boss!.spawn.npcId).toBe(BOSS[k].npc);
      expect(r.e.sounds.has(SOUND.rise)).toBe(true);
    });
  }

  it('recorded rises: Zachariah 2 ticks (7964), Derwen 3 (7844)', () => {
    expect([RISE_TICKS.justiciar, RISE_TICKS.derwen]).toEqual([2, 3]);
    expect([BOSS.justiciar.rise, BOSS.derwen.rise]).toEqual([7964, 7844]);
  });

  it('first attack: Derwen (aggressive) on the turn; Zachariah unattacked 25 ticks after the rise [recorded t5662 -> t5687]', () => {
    expect([AGGRESSIVE.derwen, AGGRESSIVE.justiciar, AGGRESSIVE.porazdir]).toEqual([true, false, false]);
    const d = start('derwen', PLAIN);
    runN(d, 10);
    expect(d.s().log[0]).toEqual([RISE_TICKS.derwen, 'magic']);
    const z = start('justiciar', PLAIN);
    runN(z, 30);
    expect(z.s().log[0]).toEqual([PASSIVE_FIRST_ATTACK, 'magic']);
  });

  it('first attack: a passive one answers the tick after the attack click [recorded Porazdir opnpc t6008, cast t6009]', () => {
    const z = start('justiciar', PLAIN);
    const idx = z.inst().boss!.index;
    runN(z, 8);
    const click = runN(z, 1, () => [{ t: 0, frameId: 0, kind: 'opnpc', index: idx, op: 2 }])[0]!.tick;
    runN(z, 3);
    expect(z.s().log[0]).toEqual([click + 1, 'magic']);
  });
});

describe('Mage Arena II: the god spell (recorded)', () => {
  for (const k of BOSS_KEYS) {
    it(`${BOSS[k].name}: every 6 ticks, no projectile, the hit a tick after the cast, gfx ${BOSS[k].impact.id} or the splash with the cast`, () => {
      const r = start(k, PLAIN, 3);
      const rs = runN(r, 60);
      const casts = r.s().log.map(([t]) => t);
      expect(casts.length).toBeGreaterThan(5);
      for (let i = 1; i < casts.length; i++) expect(casts[i]! - casts[i - 1]!).toBe(ATTACK_SPEED);
      expect(r.e.flights).toEqual([]);
      const hits = hitsBy(rs, LABEL.magic(k));
      expect(hits.map((h) => h.at)).toEqual(casts.map((t) => t + 1).filter((t) => t <= rs.at(-1)!.tick));
      expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT[k].magic);
      for (const t of casts) {
        const g = r.e.spots.filter(([at, id]) => at === t && (id === BOSS[k].impact.id || id === SPOT.splash));
        expect(g.length, `tick ${t}`).toBe(1);
        expect(g[0]![2]).toBe(IMPACT_DELAY);
      }
      expect(r.e.seqs.filter(([, id]) => id === BOSS[k].magic).map(([t]) => t)).toEqual(casts);
    });
  }

  it('Protect from Magic halves the max: Zachariah 13, the others 21', () => {
    expect(prayedMax(MAX_HIT.justiciar.magic)).toBe(13);
    expect(prayedMax(MAX_HIT.derwen.magic)).toBe(21);
    const r = start('justiciar', { ...PLAIN, quickPrayersOn: true }, 5, PRAY_MAGIC);
    const hits = hitsBy(runN(r, 300), LABEL.magic('justiciar'));
    expect(hits.length).toBeGreaterThan(40);
    expect(hits.every((h) => h.prayed === 'protect_from_magic' && h.damage <= 13)).toBe(true);
    expect(hits.some((h) => h.damage > 0)).toBe(true);
  });

  it('a Flames of Zamorak / Claws of Guthix hit says its drain line and drains Magic / Defence by 1 + 5%', () => {
    expect([drainAmount(99), drainAmount(80), drainAmount(19), drainAmount(0)]).toEqual([5, 5, 1, 1]);
    for (const [k, skill, line] of [['porazdir', 'magic', 'You feel your magical powers weaken.'], ['derwen', 'defence', 'You feel weakened.']] as const) {
      const r = start(k, PLAIN, 2);
      const base = r.engine.world.player.skills[skill].current;
      for (let i = 0; i < 120 && !r.e.msgs.includes(line); i++) runN(r, 1);
      expect(r.e.msgs.filter((m) => m === line).length, k).toBe(1);
      expect(r.engine.world.player.skills[skill].current, k).toBe(base - drainAmount(base));
    }
  });
});

describe('Mage Arena II: range and melee', () => {
  it('Porazdir walks in from beyond 10 tiles, then casts', () => {
    // Recorded: he stepped twice from (3146, 3859) and cast from 10 out.
    const r = start('porazdir', PLAIN);
    runN(r, PASSIVE_FIRST_ATTACK + 1);
    const b = r.inst().boss!;
    const p = r.engine.world.player.tile;
    const d = Math.max(Math.max(0, p.x - (b.tile.x + 2), b.tile.x - p.x), Math.max(0, b.tile.y - p.y, p.y - (b.tile.y + 2)));
    expect(d).toBeLessThanOrEqual(RANGE);
    expect(b.tile).not.toEqual(BOSS.porazdir.bossTile);
    expect(r.s().log.length).toBeGreaterThan(0);
  });

  it('beside him the player gets melee too (Zachariah always, the others about half)', () => {
    for (const k of BOSS_KEYS) {
      const r = start(k, PLAIN, 4);
      const b = BOSS[k].bossTile;
      r.ctx().placePlayer({ x: b.x + 1, y: b.y - 1, plane: 0 });
      const rs = runN(r, 200);
      const kinds = r.s().log.map(([, a]) => a);
      if (k === 'justiciar') expect(kinds.every((a) => a === 'melee')).toBe(true);
      else expect(kinds.includes('melee') && kinds.includes('magic')).toBe(true);
      const hits = hitsBy(rs, LABEL.melee(k));
      expect(hits.length).toBeGreaterThan(0);
      expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT[k].melee);
      expect(r.e.seqs.some(([, id]) => id === BOSS[k].melee)).toBe(true);
    }
  });
});

describe('Mage Arena II: specials (UNVERIFIED but Derwen ball flight)', () => {
  it('Ice Barrage: lands on the cast tile 2 ticks later; standing on it freezes, stepping off dodges', () => {
    const r = start('porazdir', PLAIN, 6);
    runN(r, RISE_TICKS.porazdir + 3);
    r.inst().practice!('barrage', r.ctx());
    const t0 = r.inst().nextAttack;
    const rs = runN(r, t0 - r.engine.world.tick + 3);
    const hits = hitsBy(rs, LABEL.barrage('porazdir'));
    expect(hits.map((h) => h.at)).toEqual([t0 + 2]);
    expect(r.e.flights.some((f) => f.id === SPOT.barrage)).toBe(true);
    const dodge = start('porazdir', PLAIN, 6);
    runN(dodge, RISE_TICKS.porazdir + 3);
    dodge.inst().practice!('barrage', dodge.ctx());
    const t1 = dodge.inst().nextAttack;
    runN(dodge, t1 - dodge.engine.world.tick + 1);
    const p = dodge.engine.world.player.tile;
    dodge.ctx().placePlayer({ ...p, x: p.x + 1 });
    expect(hitsBy(runN(dodge, 3), LABEL.barrage('porazdir'))).toEqual([]);
  });

  it('Porazdir energy ball: through prayer, 25 / distance + 0..5, nothing from 12 tiles', () => {
    expect(porazdirBallDamage(1, 5)).toBe(30);
    expect(porazdirBallDamage(5, 0)).toBe(5);
    expect(porazdirBallDamage(11, 5)).toBe(7);
    expect(porazdirBallDamage(12, 5)).toBe(0);
    const r = start('porazdir', { ...PLAIN, quickPrayersOn: true }, 7, PRAY_MAGIC);
    runN(r, RISE_TICKS.porazdir + 3);
    r.inst().practice!('special', r.ctx());
    const rs = runN(r, PASSIVE_FIRST_ATTACK + 6);
    const hits = hitsBy(rs, LABEL.pBall);
    expect(hits.length).toBe(1);
    expect(hits[0]!.prayed).toBeNull();
    expect(r.e.msgs).toContain('Porazdir fires a ball of energy directly linked to his power!');
    expect(r.e.flights.find((f) => f.id === SPOT.pBall)).toBeTruthy();
  });

  it('Derwen ball: flight end 46 + 10 per tile [recorded], the ball appears floor(end / 30) later and heals him 5 every 10 ticks', () => {
    expect([ballEnd(6), ballEnd(4)]).toEqual([106, 86]);
    expect([landTicks(106), landTicks(86)]).toEqual([3, 2]);
    const r = start('derwen', PLAIN, 8);
    runN(r, RISE_TICKS.derwen + 1);
    r.ctx().setNpcHp(r.inst().boss!, 200);
    r.inst().practice!('special', r.ctx());
    const t0 = r.inst().nextAttack;
    runN(r, t0 - r.engine.world.tick + 1);
    const f = r.e.flights.find((x) => x.id === SPOT.dBall)!;
    expect(f.at).toBe(t0);
    runN(r, landTicks(f.end));
    expect(r.inst().balls.length).toBe(1);
    const ball = r.inst().balls[0]!;
    expect([ball.spawn.npcId, ball.maxHp, ball.spawn.size]).toEqual([NPC.ball, 20, 1]);
    const p = r.engine.world.player.tile;
    expect(Math.max(Math.abs(ball.tile.x - p.x), Math.abs(ball.tile.y - p.y))).toBeLessThanOrEqual(BALL.radius);
    runN(r, 25);
    expect(r.s().heals.length).toBeGreaterThanOrEqual(2);
    expect(r.s().heals.every(([, h]) => h === BALL.heal)).toBe(true);
    expect(r.e.flights.some((x) => x.id === SPOT.dHeal)).toBe(true);
    // A destroyed ball stops healing and is gone a tick later [recorded +1].
    r.ctx().damageNpc(ball, 20, { kind: 'player', pid: 0 });
    const n = r.s().heals.length;
    runN(r, 2);
    expect(r.inst().balls).toEqual([]);
    expect(r.engine.world.npcs.some((x) => x.index === ball.index)).toBe(false);
    runN(r, 20);
    expect(r.s().heals.length).toBe(n);
  });

  it('Zachariah shock wave: standing on its tile drags the player beside him, binds and he swings every 3 ticks', () => {
    const r = start('justiciar', PLAIN, 9);
    runN(r, RISE_TICKS.justiciar + 1);
    r.inst().practice!('special', r.ctx());
    const t0 = r.inst().nextAttack;
    runN(r, t0 - r.engine.world.tick + 1);
    expect(r.e.seqs.some(([t, id]) => t === t0 && id === SEQ.zWave)).toBe(true);
    const f = r.e.flights.find((x) => x.id === SPOT.zWave)!;
    runN(r, landTicks(f.end));
    const b = r.inst().boss!;
    expect(r.engine.world.inMeleeRange({ ...b.tile, size: 3 }, { ...r.engine.world.player.tile, size: 1 })).toBe(true);
    expect(r.s().boundUntil).toBe(t0 + landTicks(f.end) + BIND_TICKS - 1);
    runN(r, 12);
    const melee = r.s().log.filter(([, a]) => a === 'melee').map(([t]) => t);
    expect(melee.length).toBeGreaterThan(1);
    expect(melee[1]! - melee[0]!).toBe(BOUND_MELEE_SPEED);
  });

  it('Zachariah shock wave: one step off the tile dodges it', () => {
    const r = start('justiciar', PLAIN, 9);
    runN(r, RISE_TICKS.justiciar + 1);
    r.inst().practice!('special', r.ctx());
    const t0 = r.inst().nextAttack;
    runN(r, t0 - r.engine.world.tick + 1);
    const p = r.engine.world.player.tile;
    r.ctx().placePlayer({ ...p, x: p.x + 1 });
    runN(r, 4);
    expect(r.s().boundUntil).toBe(-1);
  });
});

describe('Mage Arena II: god spell rule, death and the manifest', () => {
  it('God spell only: weapon hits do nothing; off (default) they land', () => {
    const on = start('derwen', { ...PLAIN, [GOD_SPELL_OPTION]: true }, 1, loadout({ equipment: { weapon: { id: 12899, qty: 1 } } }));
    const idx = on.inst().boss!.index;
    let pt = 0;
    runN(on, 100, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: idx, op: 2 }]);
    expect(on.inst().boss!.hp).toBe(320);
    expect(mageArenaIIEncounter.info.options.find((x) => x.id === GOD_SPELL_OPTION)!.default).toBe(false);
  });

  for (const k of BOSS_KEYS) {
    it(`${BOSS[k].name}: death seq, gone ${DESPAWN[k]} ticks later with the puff, the run is won`, () => {
      const r = start(k, PLAIN);
      runN(r, RISE_TICKS[k] + 1);
      r.ctx().damageNpc(r.inst().boss!, 999, { kind: 'player', pid: 0 });
      const rs = runN(r, DESPAWN[k] + 2);
      const d = r.s().deathTick;
      expect(rs.find((x) => x.tick === d + DESPAWN[k])!.status).toBe('won');
      expect(r.inst().boss).toBeNull();
      expect(r.e.seqs.some(([, id]) => id === BOSS[k].death)).toBe(true);
      expect(r.e.spots.some(([, id]) => id === SPOT.smoke)).toBe(true);
    });

    it(`${BOSS[k].name}: every id the fight emits is in assets()`, () => {
      const r = start(k, {}, 11);
      let pt = 0;
      const b = BOSS[k].bossTile;
      runN(r, 300, () => {
        if (pt === 150) r.ctx().placePlayer({ x: b.x + 1, y: b.y - 1, plane: 0 });
        if (pt % 40 === 0) r.inst().practice!(pt % 80 === 0 ? 'special' : 'barrage', r.ctx());
        return pt++ % 3 === 0 ? [{ t: pt, frameId: 0, kind: 'opnpc', index: r.inst().state.boss?.index ?? 0, op: 2 }] : [];
      });
      r.ctx().damageNpc(r.inst().boss!, 999, { kind: 'player', pid: 0 });
      runN(r, 8);
      const m = mageArenaIIEncounter.assets(opts(k));
      for (const id of r.e.npcs) expect(m.npcs).toContain(id);
      for (const [, id] of r.e.seqs) expect(m.seqs, `seq ${id}`).toContain(id);
      for (const [, id] of r.e.spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
      for (const id of r.e.sounds) expect(m.sounds, `sound ${id}`).toContain(id);
      expect(m.regions).toEqual([BOSS[k].region]);
    });
  }

  it('showcase seqs are the lobby npc\'s (Zachariah) and in data.ts', () => {
    expect(mageArenaIIEncounter.info.lobbyNpcId).toBe(NPC.justiciar);
    expect(mageArenaIIEncounter.info.showcase!.seqs).toEqual([SEQ.zMagic, SEQ.zSlash, SEQ.zWave]);
    expect(mageArenaIIEncounter.info.variants!.list.map((v) => v.value)).toEqual(BOSS_KEYS.map((k) => VARIANT[k]));
  });
});

describe('Mage Arena II: whole fights', () => {
  for (const preset of PRESETS) {
    it(`${preset.name}: the player attacks until it dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const k = BOSS_KEYS.find((x) => preset.name.startsWith(BOSS[x].name))!;
      // Unit tests carry only the hand item rows: a god staff has none, so the trident stands in.
      const items = createItemTables();
      const w = preset.equipment.weapon;
      const lo = w && items.combat(w.id) ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 12899, qty: 1 } }, autocast: undefined };
      const r = start(k, { quickPrayersOn: true }, 7, lo);
      let pt = 0;
      const rs = runN(r, 1500, () => {
        const ball = r.inst().balls[0];
        const idx = ball ? ball.index : r.inst().state.boss?.index ?? 0;
        return [{ t: pt++, frameId: 0, kind: 'opnpc', index: idx, op: 2 }];
      });
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('Invincible off, no prayer, standing still: Zachariah kills the player', () => {
    const r = start('justiciar', { invincible: false }, 9);
    const rs = runN(r, 1500, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});
