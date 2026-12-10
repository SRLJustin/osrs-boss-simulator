// The Archive Guardian on the real engine over a mask of its room (docs/bosses/archive-guardian.md): each timing
// pinned to the recording in data.ts (flying -> first attack 4, attacks every 5, grounded 35, rise -> attack 5) and a
// whole fight run to a kill with the first preset.

import { describe, expect, it } from 'vitest';
import { Collision, npcStats, type CombatEvent, type EncounterContext, type InputPacket, type Loadout, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import {
  AFTER_RISE, ATTACK_SPEED, BEAM_WALLS, BOSS_START, CHASE_ATTACK_DELAY, CHASE_DISTANCE, DROWSY_TICKS, FALL_TICKS, FIRST_ATTACK, GROUNDED_STEP, GROUNDED_TICKS,
  HEALTH, L, MESSAGES, MUSHROOM_DAMAGE, MUSHROOM_FIRST, MUSHROOM_INTERVAL, MUSHROOM_TRIGGER, NPC, PLAYER_START, ROCK_IMPACT, SHIELD, VINE_LAST_BEFORE_RISE, WAKE_TICK,
  WAKE_TICKS, BATTERIES, batterySpawn, bossCombat, isEnrageHp,
} from './data';
import type { ArchiveGuardianInstance } from './fight';
import { createFight } from './fight';
import { archiveGuardianEncounter } from '.';

/** The open floor of the room (map dump of region 16471: x 23..39, y 15..48 local); everything else blocks. */
function room() {
  const m = createCollisionMap(4096, 5568, 64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) if (x < 23 || x > 39 || y < 15 || y > 48) m.add(4096 + x, 5568 + y, 0, Collision.Object);
  }
  return m;
}

function start(options: Record<string, boolean | string> = { invincible: true }, preset = 0, seed = 7, loadout: Partial<Loadout> = {}) {
  let inst!: ArchiveGuardianInstance;
  let ctx!: EncounterContext;
  const enc = { ...archiveGuardianEncounter, create: (c: EncounterContext) => ((ctx = c), (inst = createFight(c))) };
  const e = createEngine();
  e.start({
    encounter: enc, options, loadout: { ...archiveGuardianEncounter.info.presets[preset]!, ...loadout }, collision: room(), items: createItemTables(),
    assets: NO_ASSETS, seed,
  });
  return { e, inst: () => inst, ctx: () => ctx };
}

const run = (e: ReturnType<typeof createEngine>, n: number, packets: InputPacket[] = []): TickReport[] => Array.from({ length: n }, (_, i) => e.runTick(i === 0 ? packets : []));
const hitsOnPlayer = (rs: TickReport[]) =>
  rs.flatMap((r) => r.events).filter((ev): ev is Extract<CombatEvent, { kind: 'hit' }> => ev.kind === 'hit' && ev.target.kind === 'player');
const ticksOf = (inst: ArchiveGuardianInstance, what: string): number[] => inst.state.log.filter((l) => l.what === what).map((l) => l.tick);
/** A bot that only clicks the boss (no food, no prayer switching) needs this long on the weaker preset. */
const MAX_TICKS = 12000;
const attack = (index: number): InputPacket => ({ kind: 'opnpc', index, op: 2, t: 0, frameId: 0 });
/** Preset 0 without its serpentine helm (the helm keeps poison off). */
const NO_HELM: Partial<Loadout> = (() => {
  const { head: _head, ...equipment } = archiveGuardianEncounter.info.presets[0]!.equipment;
  return { equipment };
})();

describe('archive guardian', () => {
  it('stands dormant with four batteries, wakes, and flies WAKE_TICKS later', () => {
    const { e, inst } = start();
    expect(e.world.player.tile).toEqual(PLAYER_START);
    const ids = e.world.npcs.map((n) => n.spawn.npcId);
    expect(ids.filter((i) => i === NPC.batteryInactive)).toHaveLength(4);
    expect(inst().state.boss.spawn.npcId).toBe(NPC.dormant);
    expect(inst().state.boss.tile).toEqual(BOSS_START);
    run(e, WAKE_TICK + WAKE_TICKS + 2);
    expect(ticksOf(inst(), 'wake')[0]).toBe(WAKE_TICK);
    expect(inst().state.phase).toBe('flying');
    expect(inst().state.boss.spawn.npcId).toBe(NPC.flying);
    expect(inst().state.boss.hp).toBe(SHIELD);
    expect(e.world.npcs.filter((n) => n.spawn.npcId === NPC.battery)).toHaveLength(4);
    expect(e.world.npcs.filter((n) => n.spawn.attackable !== false && n.spawn.npcId === NPC.battery)).toHaveLength(3);
  });

  it('first attack FIRST_ATTACK ticks after it flies, then every ATTACK_SPEED', () => {
    const { e, inst } = start();
    run(e, 60);
    const flew = WAKE_TICK + WAKE_TICKS;
    const turns = inst().state.log.filter((l) => ['rocks', 'slam', 'mushrooms'].includes(l.what)).map((l) => l.tick);
    expect(turns[0]).toBe(flew + FIRST_ATTACK);
    for (let i = 1; i < turns.length; i++) expect(turns[i]! - turns[i - 1]!).toBeGreaterThanOrEqual(ATTACK_SPEED);
    expect(turns.length).toBeGreaterThan(5);
  });

  it('sows mushrooms on an attack slot from MUSHROOM_FIRST ticks after it flies, then at least MUSHROOM_INTERVAL apart', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { e, inst } = start({ invincible: true }, 0, seed);
      run(e, 200);
      const flew = WAKE_TICK + WAKE_TICKS;
      const waves = ticksOf(inst(), 'mushrooms');
      expect(waves.length).toBeGreaterThan(2);
      expect(waves[0]! - flew).toBeGreaterThanOrEqual(MUSHROOM_FIRST);
      for (let i = 1; i < waves.length; i++) expect(waves[i]! - waves[i - 1]!).toBeGreaterThanOrEqual(MUSHROOM_INTERVAL);
    }
  });

  /** A mushroom grown now beside L(31, 23); the player stands there until it bursts, then at `dist` from it. */
  function burstAt(dist: number, loadout: Partial<Loadout> = NO_HELM, before?: (c: EncounterContext) => void) {
    const s = start({ invincible: true }, 0, 7, loadout);
    const { e, inst, ctx } = s;
    run(e, 10);
    before?.(ctx());
    const m = { tile: L(31, 22), born: e.world.tick, burst: -1 };
    inst().state.mushrooms.push(m);
    // Beside it from the start: it waits for the trigger tick.
    ctx().placePlayer(L(31, 23));
    const rs: TickReport[] = [];
    for (let i = 0; i < MUSHROOM_TRIGGER; i++) rs.push(e.runTick([]));
    expect(m.burst).toBe(m.born + MUSHROOM_TRIGGER);
    ctx().placePlayer(L(31, 22 + dist));
    rs.push(e.runTick([]));
    const splatTick = e.world.tick;
    rs.push(...run(e, 2));
    return { ...s, m, rs, splatTick, hits: hitsOnPlayer(rs).filter((h) => h.label === 'Archive Guardian mushroom') };
  }

  it('a ripe mushroom bursts MUSHROOM_TRIGGER ticks after it grew: 10 and poison beside it, 2-4 two tiles off, nothing farther', () => {
    for (const [dist, lo, hi] of [[1, 10, 10], [2, 2, 4], [3, 0, 0]] as const) {
      const { e, hits } = burstAt(dist);
      if (hi === 0) expect(hits).toHaveLength(0);
      else {
        expect(hits).toHaveLength(1);
        expect(hits[0]!.damage).toBeGreaterThanOrEqual(lo);
        expect(hits[0]!.damage).toBeLessThanOrEqual(hi);
      }
      // Only the burst beside him poisons (severity 50 = starting at 10).
      expect(e.world.player.effects?.poison?.severity ?? 0).toBe(dist === 1 ? 5 * MUSHROOM_DAMAGE : 0);
    }
  });

  it('a burst beside him turns run off and refuses it for DROWSY_TICKS, then turns it back on', () => {
    const { e, splatTick } = burstAt(1, NO_HELM, (c) => c.setPlayerRun(true));
    expect(e.world.player.running).toBe(false);
    expect(e.world.player.effects?.runLockedUntil).toBe(splatTick + DROWSY_TICKS - 1);
    const r = e.runTick([{ kind: 'run', t: 0, frameId: 0 }]);
    expect(e.world.player.running).toBe(false);
    expect(r.refused.length).toBeGreaterThan(0);
    while (e.world.tick < splatTick + DROWSY_TICKS) e.runTick([]);
    expect(e.world.player.running).toBe(true);
  });

  it('with a poison immunity a burst beside him does no damage but still stops his run; a serpentine helm takes the 10 and keeps poison and the lock off', () => {
    const immune = burstAt(1, NO_HELM, (c) => {
      c.setPlayerRun(true);
      (c.world.player as { effects?: object }).effects = { poisonImmuneUntil: 10000 };
    });
    expect(immune.hits).toHaveLength(0);
    expect(immune.e.world.player.effects?.poison).toBeUndefined();
    expect(immune.e.world.player.running).toBe(false);
    expect(immune.e.world.player.effects?.runLockedUntil).toBe(immune.splatTick + DROWSY_TICKS - 1);
    // Preset 0 wears the serpentine helm.
    expect(archiveGuardianEncounter.info.presets[0]!.equipment.head?.id).toBe(12931);
    const helm = burstAt(1, {}, (c) => c.setPlayerRun(true));
    expect(helm.hits.map((h) => h.damage)).toEqual([MUSHROOM_DAMAGE]);
    expect(helm.e.world.player.effects?.poison).toBeUndefined();
    expect(helm.e.world.player.running).toBe(false);
    expect(helm.e.world.player.effects?.runLockedUntil ?? -1).toBeLessThan(helm.splatTick);
    helm.e.runTick([{ kind: 'run', t: 0, frameId: 0 }]);
    expect(helm.e.world.player.running).toBe(true);
  });

  it('slams only a target under it the tick before (1 in 2), never one beside an edge; stepping out dodges it', () => {
    for (const [dy, slams] of [[0, true], [-1, false]] as const) {
      let n = 0;
      let hit = 0;
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const { e, inst, ctx } = start({ invincible: true }, 0, seed);
        run(e, WAKE_TICK + WAKE_TICKS);
        const sw = inst().state.boss.tile;
        const rs: TickReport[] = [];
        for (let i = 0; i < 40; i++) {
          // Under its south-west tile (or beside its south edge) at every tick start, so the slam's landing finds him there too.
          ctx().placePlayer({ ...sw, x: sw.x + 2, y: sw.y + dy });
          rs.push(e.runTick([]));
        }
        n += ticksOf(inst(), 'slam').length;
        hit += hitsOnPlayer(rs).filter((h) => h.label === 'Archive Guardian slam').length;
      }
      if (slams) {
        expect(n).toBeGreaterThan(5);
        expect(hit).toBe(n);
      } else expect(n).toBe(0);
    }
    // Under it before the slam, out on the slam tick: no hit.
    const { e, inst, ctx } = start({ invincible: true }, 0, 2);
    run(e, WAKE_TICK + WAKE_TICKS);
    const sw = inst().state.boss.tile;
    let dodged = 0;
    for (let i = 0; i < 60; i++) {
      const under = { ...sw, x: sw.x + 2, y: sw.y + 1 };
      ctx().placePlayer(under);
      const r = e.runTick([]);
      if (ticksOf(inst(), 'slam').at(-1) === r.tick) {
        ctx().placePlayer({ ...sw, x: sw.x + 2, y: sw.y - 1 });
        const next = e.runTick([]);
        expect(hitsOnPlayer([next]).filter((h) => h.label === 'Archive Guardian slam')).toHaveLength(0);
        dodged++;
      }
    }
    expect(dodged).toBeGreaterThan(0);
  });

  it('charges a target more than 6 tiles off between slots, landing 3 tiles off its west edge; the next attack 3 ticks on', () => {
    const { e, inst, ctx } = start();
    run(e, WAKE_TICK + WAKE_TICKS + FIRST_ATTACK + 1);
    const boss = inst().state.boss;
    // 7 tiles west of its west edge, on its middle row.
    const p = { ...boss.tile, x: boss.tile.x - 7, y: boss.tile.y + 2 };
    ctx().placePlayer(p);
    run(e, 4);
    const charged = ticksOf(inst(), 'chase')[0]!;
    expect(charged).toBeDefined();
    expect(inst().state.boss.tile).toEqual({ x: p.x + 3, y: p.y - 2, plane: 0 });
    run(e, 5);
    const next = inst().state.log.find((l) => l.tick > charged && ['rocks', 'slam', 'mushrooms'].includes(l.what))!;
    expect(next.tick - charged).toBe(CHASE_ATTACK_DELAY);
    expect(CHASE_DISTANCE).toBe(7);
  });

  it('a rock lands ROCK_IMPACT ticks after the throw and Protect from Missiles leaves at most 10', () => {
    const { e, inst } = start({ invincible: true, quickPrayersOn: true });
    const rs = run(e, 60);
    const throws = ticksOf(inst(), 'rocks');
    expect(throws.length).toBeGreaterThan(2);
    const rocks = rs.flatMap((r) => r.events.filter((ev) => ev.kind === 'hit' && ev.label === 'Archive Guardian rocks'));
    expect(rocks.length).toBeGreaterThan(0);
    const landed = rs.find((r) => r.events.some((ev) => ev.kind === 'hit' && ev.label === 'Archive Guardian rocks'))!.tick;
    expect(landed).toBe(throws[0]! + ROCK_IMPACT);
    expect(Math.max(...rocks.map((h) => (h.kind === 'hit' ? h.damage : 0)))).toBeLessThanOrEqual(10);
  });

  it('breaking the shield drops it for FALL_TICKS, lands, grounds it GROUNDED_TICKS, then it rises with lower Defence and higher Magic', () => {
    const { e, inst, ctx } = start();
    run(e, 12);
    const shield0 = inst().state.boss;
    expect(shield0.spawn.npcId).toBe(NPC.flying);
    inst().practice!('ground', ctx());
    run(e, 1);
    const broke = e.world.tick;
    expect(inst().state.phase).toBe('falling');
    run(e, FALL_TICKS);
    expect(inst().state.phase).toBe('grounded');
    expect(inst().state.boss.spawn.npcId).toBe(NPC.grounded);
    expect(inst().state.boss.hp).toBe(HEALTH);
    const landed = ticksOf(inst(), 'land')[0]!;
    expect(landed - broke).toBe(FALL_TICKS - 1);
    // Damage it on the ground to see the formula: 550 of 1,100 taken = Defence 195, Magic 312.
    ctx().setNpcHp(inst().state.boss, 550);
    run(e, GROUNDED_TICKS + 1);
    expect(inst().state.phase).toBe('flying');
    expect(ticksOf(inst(), 'rise')[0]! - landed).toBe(GROUNDED_TICKS);
    const b = inst().state.boss;
    expect(b.hp).toBe(SHIELD);
    expect(b.defence).toBe(195);
    expect(b.spawn.combat.magic).toBe(312);
    expect(inst().state.health).toBe(550);
    expect(inst().state.nextAt).toBe(ticksOf(inst(), 'rise')[0]! + AFTER_RISE);
  });

  it('melee on it while it flies is refused with the game line unless the weapon is a halberd', () => {
    // The unit item table has no halberd row: ask the controller with a halberd's category.
    const { e: e0, inst: i0, ctx: c0 } = start();
    run(e0, 8);
    const b0 = i0().state.boss;
    const ask = (category: string, style: 'melee' | 'ranged') => i0().controller(b0)?.refuseAttack?.(b0, { style, category, special: false }, c0());
    expect(ask('polearm', 'melee')).toBeNull();
    expect(ask('whip', 'melee')).toBe(MESSAGES.melee);
    expect(ask('crossbow', 'ranged')).toBeNull();
    for (const [weapon, hurt] of [[4151, false]] as const) {
      let inst!: ArchiveGuardianInstance;
      const refused: string[] = [];
      const enc = {
        ...archiveGuardianEncounter,
        create: (c: EncounterContext) => {
          const say = c.message.bind(c);
          (c as { message: EncounterContext['message'] }).message = (text, ...rest) => (refused.push(text), say(text, ...rest));
          return (inst = createFight(c));
        },
      };
      const base = archiveGuardianEncounter.info.presets[0]!;
      const e = createEngine();
      e.start({
        encounter: enc, options: { invincible: true }, loadout: { ...base, equipment: { weapon: { id: weapon, qty: 1 } }, styleIndex: 1 }, collision: room(),
        items: createItemTables(), assets: NO_ASSETS, seed: 3,
      });
      run(e, 8);
      const boss = inst.state.boss;
      // Beside its south edge.
      e.runTick([{ kind: 'walk', x: boss.tile.x + 2, y: boss.tile.y - 1, ctrl: false, t: 0, frameId: 0 }]);
      let swings = 0;
      for (let i = 0; i < 120 && inst.state.phase === 'flying'; i++) {
        const r = e.runTick(e.world.player.interaction ? [] : [attack(boss.index)]);
        swings += r.events.filter((ev) => ev.kind === 'attack' && ev.source.kind === 'player').length;
      }
      if (hurt) expect(swings).toBeGreaterThan(10);
      else {
        expect(swings).toBe(0);
        expect(refused).toContain(MESSAGES.melee);
      }
      expect(inst.state.boss.hp < SHIELD || inst.state.phase !== 'flying').toBe(hurt);
    }
  });

  it('grows a vine every 3 ticks beside the player while grounded, three swipes each, gone after 13', () => {
    const { e, inst, ctx } = start();
    run(e, 12);
    inst().practice!('ground', ctx());
    run(e, 1 + FALL_TICKS);
    run(e, 14);
    const vines = ticksOf(inst(), 'vine');
    expect(vines.length).toBeGreaterThanOrEqual(3);
    expect(vines[1]! - vines[0]!).toBe(3);
    const vine = inst().state.vines[0]!;
    run(e, 14);
    expect(inst().state.vines.includes(vine)).toBe(false);
  });

  it('enrages below a third: it rises, then mushrooms, the beam 5 ticks on, mushrooms 15 after that', () => {
    const { e, inst, ctx } = start();
    run(e, 12);
    inst().practice!('enrage', ctx());
    run(e, 50);
    expect(inst().state.enraged).toBe(true);
    const turns = inst().state.log.filter((l) => ['mushrooms', 'beam'].includes(l.what));
    expect(turns.map((l) => l.what).slice(0, 3)).toEqual(['mushrooms', 'beam', 'mushrooms']);
    expect(turns[1]!.tick - turns[0]!.tick).toBe(5);
    expect(turns[2]!.tick - turns[1]!.tick).toBe(15);
  });

  it('a beam through the player destroys the first battery on its line and a wall takes a third off', () => {
    const { e, inst, ctx } = start({ invincible: true });
    run(e, 12);
    inst().practice!('enrage', ctx());
    // Stand on the south-west battery's line from the boss centre.
    ctx().placePlayer(L(25, 28));
    const rs = run(e, 26);
    expect(ticksOf(inst(), 'beam').length).toBe(1);
    expect(inst().state.batteries.find((b) => b.id === 'sw')!.alive).toBe(false);
    const beam = hitsOnPlayer(rs).filter((h) => h.label === 'Archive Guardian hyper beam');
    expect(beam).toHaveLength(1);
    expect(BEAM_WALLS.has('22,22')).toBe(true);
    expect(BATTERIES).toHaveLength(4);
  });

  it('a battery blast takes 40% of the shield; the boss stays flying', () => {
    const { e, inst, ctx } = start();
    run(e, 12);
    const b = inst().state.batteries.find((x) => x.id === 'ne')!;
    ctx().damageNpc(b.npc, b.npc.hp, { kind: 'player', pid: 0 });
    run(e, 3);
    expect(inst().state.boss.hp).toBe(SHIELD);
    run(e, 2);
    expect(inst().state.boss.hp).toBe(SHIELD - Math.floor(SHIELD * 0.4));
    expect(inst().state.phase).toBe('flying');
  });

  it('grounds GROUNDED_TICKS the first time and GROUNDED_STEP more each time after (recorded 35, 41, 47)', () => {
    const { e, inst, ctx } = start();
    run(e, 12);
    const spans: number[] = [];
    for (let i = 0; i < 3; i++) {
      inst().practice!('ground', ctx());
      run(e, 1 + FALL_TICKS);
      const landed = ticksOf(inst(), 'land')[i]!;
      while (inst().state.phase !== 'flying') run(e, 1);
      spans.push(ticksOf(inst(), 'rise')[i]! - landed);
      run(e, 2);
    }
    expect(spans).toEqual([GROUNDED_TICKS, GROUNDED_TICKS + GROUNDED_STEP, GROUNDED_TICKS + 2 * GROUNDED_STEP]);
  });

  it('the landing hits a player under it or beside it for 24-30, not one 2 tiles off', () => {
    for (const [off, hit] of [[1, true], [2, false]] as const) {
      const { e, inst, ctx } = start();
      run(e, 12);
      inst().practice!('ground', ctx());
      run(e, 1);
      const sw = inst().state.boss.tile;
      ctx().placePlayer({ ...sw, y: sw.y - off });
      const rs = run(e, FALL_TICKS + 1);
      const land = hitsOnPlayer(rs).filter((h) => h.label === 'Archive Guardian landing');
      expect(land.length).toBe(hit ? 1 : 0);
      if (hit) expect(land[0]!.damage).toBeGreaterThanOrEqual(24);
      if (hit) expect(land[0]!.damage).toBeLessThanOrEqual(30);
    }
  });

  it('Protect from Missiles counts on the throw tick: switched on after the throw, the rock still lands unprayed', () => {
    const { e, inst } = start({ invincible: true, quickPrayersOn: false });
    const toggle = (t: number): InputPacket => ({ t, frameId: 0, kind: 'prayer', prayer: 'protect_from_missiles' });
    const rs: TickReport[] = [];
    let t = 0;
    for (let i = 0; i < 300; i++) {
      // On the tick after each throw, off once it lands.
      const thrown = ticksOf(inst(), 'rocks').at(-1) === e.world.tick;
      const on = e.world.player.prayers.has('protect_from_missiles');
      const landed = rs.length > 0 && hitsOnPlayer([rs.at(-1)!]).some((h) => h.label === 'Archive Guardian rocks');
      rs.push(e.runTick((thrown && !on) || (landed && on) ? [toggle(t++)] : []));
    }
    const rocks = hitsOnPlayer(rs).filter((h) => h.label === 'Archive Guardian rocks');
    expect(rocks.length).toBeGreaterThan(10);
    expect(rocks.some((h) => h.damage > 10)).toBe(true);
  });

  it('enraged on the ground it grows no more vines and rises VINE_LAST_BEFORE_RISE after the last one; the floored 33% line', () => {
    expect(isEnrageHp(373)).toBe(true);
    expect(isEnrageHp(374)).toBe(false);
    const { e, inst, ctx } = start();
    run(e, 12);
    inst().practice!('ground', ctx());
    run(e, 1 + FALL_TICKS + 9);
    const lastVine = ticksOf(inst(), 'vine').at(-1)!;
    ctx().setNpcHp(inst().state.boss, 300);
    run(e, 1);
    while (inst().state.phase !== 'flying') run(e, 1);
    expect(ticksOf(inst(), 'vine').at(-1)).toBe(lastVine);
    expect(ticksOf(inst(), 'rise')[0]).toBe(lastVine + VINE_LAST_BEFORE_RISE);
    expect(inst().state.enraged).toBe(true);
  });

  it('the breath is 60-71, two thirds of that through Protect from Magic (recorded prayed 40-46)', () => {
    for (const [prayer, lo, hi] of [[false, 60, 71], [true, 40, 47]] as const) {
      const { e, inst, ctx } = start({ invincible: true, quickPrayersOn: prayer }, 0, 11, prayer ? { quickPrayers: ['protect_from_magic'] } : {});
      run(e, 12);
      inst().practice!('enrage', ctx());
      // Away from every battery's line: due south of its centre.
      ctx().placePlayer(L(31, 26));
      // Full hitpoints every tick (a hit is capped at what he has left).
      const rs = Array.from({ length: 26 }, () => ((e.world.player.skills.hitpoints as { current: number }).current = 99, e.runTick([])));
      const beam = hitsOnPlayer(rs).filter((h) => h.label === 'Archive Guardian hyper beam');
      expect(beam).toHaveLength(1);
      expect(beam[0]!.damage).toBeGreaterThanOrEqual(lo);
      expect(beam[0]!.damage).toBeLessThanOrEqual(hi);
    }
  });

  it('a fight with Invincible off and no food ends with the player dead', () => {
    const { e, inst } = start({ invincible: false, quickPrayersOn: false });
    let status: TickReport['status'] = 'running';
    while (status === 'running' && e.world.tick < 3000) {
      const boss = inst().state.boss;
      const packets = !boss.dead && inst().state.phase === 'flying' && e.world.player.interaction?.npcIndex !== boss.index ? [attack(boss.index)] : [];
      status = e.runTick(packets).status;
    }
    expect(status).toBe('lost');
  });

  it('bossCombat is the wiki infobox per form; fire weakness 80% and the Inert Guardian flat armour -4', () => {
    expect(bossCombat(false).defenceBonus.magic).toBe(130);
    expect(bossCombat(true).defenceBonus.magic).toBe(50);
    expect(bossCombat(true).hitpoints).toBe(1100);
    for (const id of [NPC.flying, NPC.grounded]) expect(npcStats(id)?.weakness).toMatchObject({ element: 'fire', percent: 80 });
    expect(batterySpawn(L(18, 24), 'active', true).combat.flatArmour).toBe(-4);
    expect(batterySpawn(L(18, 24), 'wreck', false).combat.flatArmour).toBeUndefined();
  });

  it('a preset fight runs to a kill', () => {
    for (const preset of [0, 1]) {
      const { e, inst } = start({ invincible: true, prepot: true, quickPrayersOn: true }, preset);
      let status: TickReport['status'] = 'running';
      let rounds = 0;
      while (status === 'running' && e.world.tick < MAX_TICKS) {
        const boss = inst().state.boss;
        const targetable = !boss.dead && (inst().state.phase === 'flying' || inst().state.phase === 'grounded');
        const packets = targetable && e.world.player.interaction?.npcIndex !== boss.index ? [attack(boss.index)] : [];
        const r = e.runTick(packets);
        status = r.status;
        rounds++;
      }
      expect(status).toBe('won');
      expect(inst().state.phase).toBe('dead');
      expect(inst().state.enraged).toBe(true);
      expect(rounds).toBeLessThan(MAX_TICKS);
    }
  });
});
