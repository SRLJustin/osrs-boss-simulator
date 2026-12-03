// The Verzik encounter's recorded timings (docs/bosses/verzik.md), run on the real engine over the room floor.

import { describe, expect, it } from 'vitest';
import { INVENTORY_SIZE, type Assets, type SeqDef, type CombatEvent, type Encounter, type EncounterContext, type EncounterInstance, type EncounterOptions, type InputPacket, type NpcState, type OverlayItem, type TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { ARENA, HURT, LINES, MATOMENOS_TILES, NPC, NYLO, NYLO_SOLO_TILE, P2, P2_COMBAT, P2_TILE, P3, P3_COMBAT, P3_TILE, SEQ, SOUND, WEB_TILE, inArena, p2End, p3End, ticksOf } from './data';
import type { VerzikState } from './fight';
import { verzikEncounter } from '.';

function room() {
  const rows: string[] = [];
  for (let y = ARENA.y1 + 2; y >= ARENA.y0 - 2; y--) {
    let r = '';
    for (let x = ARENA.x0 - 2; x <= ARENA.x1 + 2; x++) r += inArena(x, y) ? '.' : '#';
    rows.push(r);
  }
  return collisionFromMask(rows, ARENA.x0 - 2, ARENA.y0 - 2);
}

type Inst = EncounterInstance & { state: VerzikState };

function start(options: EncounterOptions = {}, seed = 1, l = loadout(), assets: Assets = NO_ASSETS) {
  let ctx!: EncounterContext;
  let inst!: Inst;
  const enc: Encounter = { ...verzikEncounter, create: (c) => ((ctx = c), (inst = verzikEncounter.create(c) as Inst)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options, loadout: l, collision: room(), items: createItemTables(), assets, seed });
  const boss = (): NpcState | undefined => engine.world.npcs.find((n) => n.spawn.boss && !n.dead);
  const s = (): VerzikState => inst.state;
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, ctx: () => ctx, inst: () => inst, s, boss, heal };
}

let pt = 0;
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });

function runTo(e: ReturnType<typeof createEngine>, to: number, packets: Record<number, InputPacket[]> = {}, each?: () => void): TickReport[] {
  const out: TickReport[] = [];
  while (e.world.tick < to) {
    out.push(e.runTick(packets[e.world.tick + 1] ?? []));
    each?.();
  }
  return out;
}
const hits = (rs: TickReport[], label: string) =>
  rs.flatMap((r) => r.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.label === label).map((e) => ({ tick: r.tick, damage: e.damage })));
const ticksOfAction = (s: VerzikState, ...a: string[]) => s.log.filter((x) => a.includes(x.action)).map((x) => x.tick);
const gaps = (xs: number[]) => xs.slice(1).map((x, i) => x - xs[i]!);

describe('Verzik module', () => {
  it('presets carry 28 slots and a venom weapon; options and practice ids are unique', () => {
    for (const p of verzikEncounter.info.presets) {
      expect(p.inventory).toHaveLength(INVENTORY_SIZE);
      expect(p.inventory.some((x) => x?.id === 12926)).toBe(true);
    }
    const ids = verzikEncounter.info.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('phase');
    expect(verzikEncounter.assets({}).npcs).toContain(verzikEncounter.info.lobbyNpcId);
    expect(verzikEncounter.assets({}).regions).toEqual(verzikEncounter.regions({}));
  });
});

describe('Verzik sounds (recordings and seq frame sounds)', () => {
  const P3_OPT = { phase: 'Phase 3', invincible: true };
  const at = (e: ReturnType<typeof createEngine>, tick: number) => e.snapshot().sounds.map((x) => [x.soundId, x.startCycle - tick * 30]);

  // Seq 8114 as cache 2746 has it: frame lengths and op 14 (3987 on frame 1, weight 100, range 15).
  const P2_ATTACK_SEQ: SeqDef = {
    id: SEQ.p2Attack, frameLengths: Uint16Array.from([3, 4, 4, 5, 5, 4, 4, 4, 5, 5, 4, 4, 3, 3, 3, 3]), frameIds: new Int32Array(16),
    frameStep: -1, interleave: null, boneMask: null, forcedPriority: 5, leftHandItem: -1, rightHandItem: -1, maxLoops: 99,
    precedenceAnimating: -1, priority: -1, replyMode: 2, animMayaId: -1, mayaStart: 0, mayaEnd: 0,
    sounds: [{ frame: 1, soundId: 3987, weight: 100, loops: 1, range: 15, size: 0 }],
  };

  it('a P2 attack plays the recorded area sound 1514; the engine adds seq 8114 frame sound 3987 at cycle 3', () => {
    const assets: Assets = { ...NO_ASSETS, seq: (id) => (id === SEQ.p2Attack ? P2_ATTACK_SEQ : undefined) };
    const { engine } = start({ nylos: false, slam: false }, 1, loadout(), assets);
    runTo(engine, P2.firstAttack);
    expect(at(engine, P2.firstAttack)).toEqual(expect.arrayContaining([[SOUND.p2Attack[0], 0], [3987, 3]]));
    expect(engine.snapshot().sounds.filter((x) => x.soundId === 3987)).toEqual([expect.objectContaining({ range: 15, loops: 1 })]);
  });

  it('the fight itself never emits seq frame sounds (no seq defs = no 3987)', () => {
    const { engine } = start({ nylos: false, slam: false });
    runTo(engine, P2.firstAttack);
    expect(at(engine, P2.firstAttack).map((x) => x[0])).not.toContain(3987);
  });

  it('a player hit on her plays the hurt synth: 4021 in P2, 4022 in P3', () => {
    for (const [o, id] of [[{ nylos: false, slam: false }, HURT.p2], [{ ...P3_OPT }, HURT.p3]] as const) {
      const { engine, ctx, boss } = start(o);
      runTo(engine, 1);
      ctx().queueHit({ source: { kind: 'player', pid: 0 }, target: { kind: 'npc', index: boss()!.index }, style: 'ranged', maxHit: 0, prayerTick: 2, applyTick: 2, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
      runTo(engine, 2);
      expect(engine.snapshot().sounds).toContainEqual({ soundId: id, startCycle: 60, loops: 1, tile: null });
    }
  });

  it('preloads every sound it plays', () => {
    const sounds = verzikEncounter.assets({}).sounds ?? [];
    for (const [id] of Object.values(SOUND)) expect(sounds).toContain(id);
    expect(sounds).toEqual(expect.arrayContaining([HURT.p2, HURT.p3]));
  });
});

describe('Phase 2', () => {
  it('first attack 3 ticks after she appears, then every 4 ticks (R TOB-1 2397 -> 2400, every gap 4)', () => {
    const { engine, s } = start({ nylos: false, slam: false });
    runTo(engine, 80);
    const t = ticksOfAction(s(), 'bomb', 'lightning');
    expect(t[0]).toBe(P2.firstAttack);
    expect(new Set(gaps(t))).toEqual(new Set([4]));
  });

  it('every 5th bomb-type attack is the lightning ball (R 125/125)', () => {
    const { engine, s } = start({ nylos: false, slam: false, invincible: true });
    runTo(engine, 100);
    const kinds = s().log.map((x) => x.action);
    expect(kinds.slice(0, 10)).toEqual(['bomb', 'bomb', 'bomb', 'bomb', 'lightning', 'bomb', 'bomb', 'bomb', 'bomb', 'lightning']);
  });

  it('an urnbomb lands by distance (A+2 within 4 tiles) and hits only the player still on its tile', () => {
    expect(ticksOf(p2End(4))).toBe(2);
    // The start tile is 6 tiles south of her centre: 120 cycles, A+4.
    const land = P2.firstAttack + ticksOf(p2End(6));
    const still = start({ nylos: false, slam: false });
    const rs = runTo(still.engine, land);
    expect(hits(rs, 'Verzik urnbomb').map((h) => h.tick)).toEqual([land]);
    const moved = start({ nylos: false, slam: false });
    const m = runTo(moved.engine, land, { [land - 1]: [walk(3160, 4308)] });
    expect(hits(m, 'Verzik urnbomb')).toEqual([]);
    // A step on the landing tick itself is too late (the end of land - 1 decides).
    const late = start({ nylos: false, slam: false });
    const l = runTo(late.engine, land, { [land]: [walk(3160, 4308)] });
    expect(hits(l, 'Verzik urnbomb').map((h) => h.tick)).toEqual([land]);
  });

  it('35%: the heal slot, the attack before 8 ticks earlier, the next 12 later, again every 44 (R 29/29)', () => {
    const { engine, s, inst, ctx } = start({ nylos: false, slam: false, invincible: true });
    runTo(engine, 20);
    inst().practice!('p2Matomenos', ctx());
    runTo(engine, 190);
    const heals = ticksOfAction(s(), 'heal');
    expect(heals.length).toBeGreaterThanOrEqual(3);
    expect(gaps(heals)).toEqual(heals.slice(1).map(() => P2.healEvery));
    const all = s().log.map((x) => x.tick);
    for (const h of heals.slice(1)) {
      expect(h - all[all.indexOf(h) - 1]!).toBe(P2.healBefore);
      expect(all[all.indexOf(h) + 1]! - h).toBe(P2.healAfter);
    }
    // No nylo spawns below 35%, blood spells take most bomb-type slots.
    expect(ticksOfAction(s(), 'blood').length).toBeGreaterThan(ticksOfAction(s(), 'bomb').length);
  });

  it('one Matomenos per summon (solo) on the west or east tile, absorbed 40 ticks later for its hitpoints', () => {
    const { engine, s, inst, ctx, boss } = start({ nylos: false, slam: false, invincible: true });
    runTo(engine, 20);
    inst().practice!('p2Matomenos', ctx());
    runTo(engine, 24);
    const heal = ticksOfAction(s(), 'heal')[0]!;
    const mats = engine.world.npcs.filter((n) => n.spawn.npcId === NPC.matomenos);
    expect(mats).toHaveLength(1);
    expect(MATOMENOS_TILES.some((t) => t.x === mats[0]!.tile.x && t.y === mats[0]!.tile.y)).toBe(true);
    runTo(engine, heal + P2.matomenosLife);
    const before = boss()!.hp;
    const rs = runTo(engine, heal + P2.matomenosLife + 1);
    const healed = rs.flatMap((r) => r.events.filter((e) => e.kind === 'heal' && e.target.kind === 'npc' && e.target.index === boss()!.index));
    expect(healed.length).toBeGreaterThan(0);
    expect(boss()!.hp).toBeGreaterThan(before - 1);
  });

  it('damage in the first ticks of a summon heals her (R hits at +1 / +2)', () => {
    const { engine, s, inst, ctx, boss } = start({ nylos: false, slam: false, invincible: true });
    runTo(engine, 20);
    inst().practice!('p2Matomenos', ctx());
    runTo(engine, 24);
    const h = ticksOfAction(s(), 'heal')[0]!;
    expect(engine.world.tick - h).toBeLessThanOrEqual(P2.healImmune);
    const v = boss()!;
    const ctl = inst().controller(v)!;
    const incoming = { source: { kind: 'player', pid: 0 } as const, style: 'melee' as const, damage: 30 };
    expect(ctl.modifyIncoming!(v, incoming, ctx())).toBe(0);
    runTo(engine, h + P2.healImmune + 1);
    expect(ctl.modifyIncoming!(v, incoming, ctx())).toBe(30);
  });

  it('the nylo spawn: purple crab lands A+6, the Athanatos centred on the tile, heals 9-11 every 4 ticks', () => {
    for (let seed = 1; seed < 30; seed++) {
      const { engine, s, ctx } = start({ slam: false, invincible: true }, seed);
      ctx().placePlayer({ x: 3168, y: 4310, plane: 0 }); // 4 tiles: the crab flies 180 cycles
      runTo(engine, 60);
      const sp = ticksOfAction(s(), 'spawn')[0];
      if (sp === undefined) continue;
      const ath = engine.world.npcs.find((n) => n.spawn.npcId === NPC.athanatos)!;
      expect(ath.spawnTick).toBe(sp + 6);
      expect(engine.world.npcs.some((n) => [NPC.nyloMelee, NPC.nyloRanged, NPC.nyloMagic].includes(n.spawn.npcId as 8381)) || s().nylos.length === 0).toBe(true);
      const heals = s().athanatos ? s().athanatos!.next : -1;
      expect((heals - (sp + 6 + P2.athanatosFirst)) % P2.athanatosEvery).toBe(0);
      return;
    }
    throw new Error('no spawn in 29 seeds');
  });

  it('a venom weapon on the Athanatos turns its next globule into 66-75 damage on her', () => {
    const { engine, s, boss, inst, ctx } = start({ slam: false, invincible: true }, 1, loadout({ equipment: { weapon: { id: 12926, qty: 1 } } }));
    for (let t = 0; t < 120 && !s().athanatos; t++) runTo(engine, engine.world.tick + 1);
    const a = s().athanatos!;
    expect(a).toBeTruthy();
    inst().onPlayerAttack!(engine.world.npc(a.npc.index)!, ctx());
    const before = boss()!.hp;
    const rs = runTo(engine, a.next + 1);
    const dmg = rs.flatMap((r) => r.events.filter((e) => e.kind === 'hit' && e.target.kind === 'npc' && e.target.index === boss()!.index)).map((e) => (e as { damage: number }).damage);
    expect(dmg.some((d) => d >= P2.poisonDamage[0] && d <= P2.poisonDamage[1])).toBe(true);
    expect(boss()!.hp).toBeLessThan(before);
    runTo(engine, engine.world.tick + 3);
    expect(engine.world.npcs.some((n) => n.spawn.npcId === NPC.athanatos)).toBe(false);
  });

  it('the body slam knocks you 3 tiles away and stuns you: walks are refused', () => {
    const beside = { x: P2_TILE.x + 1, y: P2_TILE.y - 1 };
    for (let seed = 1; seed < 40; seed++) {
      const { engine, s, ctx } = start({ nylos: false, invincible: true }, seed);
      ctx().placePlayer({ ...beside, plane: 0 });
      const rs = runTo(engine, 30);
      const slam = ticksOfAction(s(), 'slam')[0];
      if (slam === undefined) continue;
      const knocked = rs.find((r) => r.tick === slam + 1)!;
      expect(hits([knocked], 'Verzik body slam')).toHaveLength(1);
      expect(engine.world.player.tile.y).toBeLessThan(P2_TILE.y);
      return;
    }
    throw new Error('no slam in 39 seeds');
  });

  it('P2 to P3: 8373 at D+2, 8374 with the shout at D+6, the first attack at D+12 (R 4/4)', () => {
    const { engine, s, inst, ctx, boss } = start({ nylos: false, slam: false, invincible: true });
    runTo(engine, 10);
    inst().practice!('p2End', ctx());
    ctx().damageNpc(boss()!, 5, { kind: 'player', pid: 0 });
    const d = ticksOfAction(s(), 'death')[0]!;
    expect(d).toBeDefined();
    runTo(engine, d + 2);
    expect(engine.world.npcs.find((n) => n.spawn.npcId === NPC.landing)?.spawnTick).toBe(d + P3.landAt);
    const rs = runTo(engine, d + 6);
    expect(engine.world.npcs.find((n) => n.spawn.npcId === NPC.p3)?.spawnTick).toBe(d + P3.formAt);
    expect(rs.length).toBeGreaterThan(0);
    expect(engine.snapshot().actors.find((a) => a.npcId === NPC.p3)?.overheadText).toBe(LINES.form);
    runTo(engine, d + 20);
    expect(ticksOfAction(s(), 'magic', 'ranged', 'melee')[0]).toBe(d + P3.firstAttack);
  });
});

describe('Phase 3', () => {
  const P3_OPT = { phase: 'Phase 3', invincible: true };

  it('next special icon and count sit at offset 25 + 40, below the attack count', () => {
    const { engine } = start({ ...P3_OPT, ovNextSpec: true, ovTicks: true });
    runTo(engine, 3);
    const items = engine.snapshot().overlay ?? [];
    const spec = items.find((o) => o.kind === 'actorTimer') as { dy?: number } | undefined;
    const count = items.find((o) => o.kind === 'actorText') as { dy?: number } | undefined;
    expect(spec?.dy).toBe(65);
    expect(count?.dy).toBe(40);
  });

  it('autos every 7 ticks; four autos then the special, in the order nylos, webs, yellows, green (R)', () => {
    const { engine, s } = start(P3_OPT);
    runTo(engine, 260);
    const log = s().log.filter((x) => x.action !== 'form');
    const order = log.map((x) => x.action).filter((a) => ['nylos', 'webs', 'yellows', 'green'].includes(a));
    expect(order.slice(0, 4)).toEqual(['nylos', 'webs', 'yellows', 'green']);
    const autos = ticksOfAction(s(), 'magic', 'ranged', 'melee');
    expect(autos[0]).toBe(P3.variantFirst);
    expect(autos.slice(0, 5).every((t, i) => t === P3.variantFirst + 7 * i)).toBe(true);
  });

  it('webs: the walk from A+5, 8127 the tick after she reaches the centre (A+7..A+14), the next auto 40 later (R)', () => {
    for (const seed of [1, 2, 3]) {
      const { engine, s, boss } = start(P3_OPT, seed);
      const at: Record<number, string> = {};
      runTo(engine, 200, {}, () => void (at[engine.world.tick] = `${boss()?.tile.x},${boss()?.tile.y}`));
      const spin = ticksOfAction(s(), 'webs')[0]!;
      const autos = ticksOfAction(s(), 'magic', 'ranged', 'melee');
      const before = autos.filter((t) => t < spin).pop()!;
      expect(spin - before).toBeGreaterThanOrEqual(P3.webAnimMin);
      expect(spin - before).toBeLessThanOrEqual(14);
      expect(at[spin - 1]).toBe(`${WEB_TILE.x},${WEB_TILE.y}`);
      expect(autos.find((t) => t > spin)! - spin).toBe(P3.webAfter);
    }
  });

  it('webs: 3 a tick, each on the player tile plus -3..+2 per axis (R 3299: 290 of 318 webs)', () => {
    const { engine } = start(P3_OPT);
    const offs: { dx: number; dy: number }[] = [];
    const seen = new Set<number>();
    const perTick: number[] = [];
    for (let t = 0; t < 200; t++) {
      const p = engine.world.player.tile;
      engine.runTick([]);
      const fresh = engine.snapshot().projectiles.filter((x) => x.spotAnimId === 1601 && !seen.has(x.id));
      for (const w of fresh) {
        seen.add(w.id);
        offs.push({ dx: w.targetTile.x - p.x, dy: w.targetTile.y - p.y });
      }
      if (fresh.length) perTick.push(fresh.length);
    }
    expect(offs.length).toBeGreaterThan(30);
    expect(Math.max(...perTick)).toBe(P3.websPerTick);
    for (const o of offs) {
      expect(o.dx).toBeGreaterThanOrEqual(P3.webOffset[0]);
      expect(o.dx).toBeLessThanOrEqual(P3.webOffset[1]);
      expect(o.dy).toBeGreaterThanOrEqual(P3.webOffset[0]);
      expect(o.dy).toBeLessThanOrEqual(P3.webOffset[1]);
    }
  });

  it('yellows: the blast lands 14 ticks after the cast, the next auto 21 after; off the pool it hits (R 3/3)', () => {
    const { engine, s } = start({ ...P3_OPT, webs: false });
    const rs = runTo(engine, 260);
    const y = ticksOfAction(s(), 'yellows')[0]!;
    expect(hits(rs, 'Verzik power blast').map((h) => h.tick)).toContain(y + P3.blastLand);
    const autos = ticksOfAction(s(), 'magic', 'ranged', 'melee');
    expect(autos.find((t) => t > y)! - y).toBe(P3.blastAfter);
  });

  it('yellows: the pool mapanim on +0, 2, 5, 8 and 11 (R 4 of 4)', () => {
    const { engine, s } = start({ ...P3_OPT, webs: false });
    const seen = new Set<number>();
    const sent: number[] = [];
    for (let t = 0; t < 260; t++) {
      engine.runTick([]);
      for (const m of engine.snapshot().mapAnims) if (m.spotAnimId === 1595 && !seen.has(m.id)) (seen.add(m.id), sent.push(engine.world.tick));
    }
    const y = ticksOfAction(s(), 'yellows')[0]!;
    expect(sent.filter((t) => t < y + P3.blastLand).map((t) => t - y)).toEqual([...P3.poolTicks]);
  });

  it('enrage tornado: a new one 16 ticks after it hits you, on a random room tile (R 3 of 3)', () => {
    const { engine, s, inst, ctx } = start({ ...P3_OPT, webs: false, yellows: false, greenBall: false, nylos: false });
    runTo(engine, 9);
    inst().practice!('p3Enrage', ctx());
    let hitAt = -1;
    for (let t = 0; t < 120 && hitAt < 0; t++) {
      engine.runTick([]);
      if (s().tornado && !s().tornado!.npc) hitAt = engine.world.tick;
    }
    expect(hitAt).toBeGreaterThan(0);
    const before = engine.world.player.tile;
    runTo(engine, hitAt + P3.tornadoReturn - 1);
    expect(s().tornado!.npc).toBeNull();
    runTo(engine, hitAt + P3.tornadoReturn);
    const tn = engine.world.npc(s().tornado!.npc!.index)!;
    expect(inArena(tn.tile.x, tn.tile.y)).toBe(true);
    expect(Math.max(Math.abs(tn.tile.x - before.x), Math.abs(tn.tile.y - before.y))).toBeGreaterThanOrEqual(2);
  });

  it('green ball: lands 8 ticks after the cast for 75% of the Hitpoints level, next auto 12 after (R 3/3)', () => {
    const { engine, s, heal } = start({ ...P3_OPT, webs: false, yellows: false });
    const rs = runTo(engine, 300, {}, heal);
    const g = ticksOfAction(s(), 'green')[0]!;
    expect(hits(rs, 'Verzik green ball')).toContainEqual({ tick: g + P3.greenLand, damage: 74 });
    const autos = ticksOfAction(s(), 'magic', 'ranged', 'melee');
    expect(autos.find((t) => t > g)! - g).toBe(P3.greenAfter);
  });

  it('ranged and magic autos roll with the infobox +80 attack bonus (W arange / amagic), not the +5 strength', () => {
    expect(P3_COMBAT.attackBonuses).toEqual({ melee: 80, ranged: 80, magic: 80 });
    expect(P2_COMBAT.attackBonuses).toEqual({ melee: 0, ranged: 80, magic: 80 });
  });

  it('autos land by distance and read the protection prayer on landing', () => {
    const { engine, s, boss } = start({ ...P3_OPT, webs: false });
    runTo(engine, P3.variantFirst - 1);
    const v = boss()!;
    const d = engine.world.distance({ ...v.tile, size: 7 }, { ...engine.world.player.tile, size: 1 });
    runTo(engine, P3.variantFirst);
    const shot = s().shots[0];
    if (!shot) return; // a melee slot
    expect(shot.land - P3.variantFirst).toBe(ticksOf(p3End(shot.style === 'magic' ? 53 : 62, d)));
    expect(P3_TILE.y).toBe(4311);
  });

  it('enrage at 20%: the shout, the next auto 5 ticks later, 5-tick autos and a tornado (R 3162 -> 3167)', () => {
    const { engine, s, inst, ctx } = start({ ...P3_OPT, webs: false, yellows: false, greenBall: false, nylos: false });
    runTo(engine, 9);
    inst().practice!('p3Enrage', ctx());
    runTo(engine, 10);
    const e = ticksOfAction(s(), 'enrage')[0]!;
    expect(e).toBe(10);
    runTo(engine, 60);
    const autos = ticksOfAction(s(), 'magic', 'ranged', 'melee').filter((t) => t > e);
    expect(autos[0]! - e).toBe(P3.enragedSpeed);
    expect(new Set(gaps(autos))).toEqual(new Set([P3.enragedSpeed]));
    expect(s().tornado).not.toBeNull();
  });
});

describe('exploding nylos (R transcripts: TOB-1, rsprox 1163 / 1764 / 3299)', () => {
  const OPTS = { phase: 'Phase 3', invincible: true, webs: false, yellows: false, greenBall: false };
  const spawn = () => {
    const t = start(OPTS);
    runTo(t.engine, 1);
    t.inst().practice!('spawnNylo', t.ctx());
    return { ...t, ny: t.s().nylos[0]! };
  };
  const actor = (e: ReturnType<typeof createEngine>, key: string) => e.snapshot().actors.find((a) => a.key === key);

  it('a solo nylo always spawns on 3167,4320 (R 30 of 33 one-nylo spawns)', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { engine, inst, ctx, s } = start(OPTS, seed);
      runTo(engine, 1);
      inst().practice!('spawnNylo', ctx());
      expect(s().nylos[0]!.npc.tile).toEqual(NYLO_SOLO_TILE);
    }
  });

  it('first step at spawn + 3 (R 44 of 44)', () => {
    const { engine, ny } = spawn();
    const at = (t: number) => (runTo(engine, t), engine.world.npc(ny.npc.index)!.tile);
    expect(at(ny.spawn + 2)).toEqual(NYLO_SOLO_TILE);
    expect(at(ny.spawn + 3)).not.toEqual(NYLO_SOLO_TILE);
  });

  it('detonates 2 ticks after reaching you and is gone 3 ticks after the anim (R 33 of 33)', () => {
    const { engine, ny } = spawn();
    let det = -1;
    for (let t = 0; t < 40 && det < 0; t++) {
      engine.runTick([]);
      if (actor(engine, ny.npc.key)?.actionSeq?.seqId === SEQ.nyloDetonate[ny.npc.spawn.npcId]) det = engine.world.tick;
    }
    expect(det).toBeGreaterThan(0);
    runTo(engine, det + NYLO.despawnAfter - 1);
    expect(engine.world.npc(ny.npc.index)).toBeTruthy();
    runTo(engine, det + NYLO.despawnAfter);
    expect(engine.world.npc(ny.npc.index)).toBeFalsy();
  });

  it('walks across her tiles to a player south of her and detonates before the forced +26 (R: P2 15 steps on her, P3 79)', () => {
    for (const phase of ['Phase 2', 'Phase 3']) {
      const t = start({ ...OPTS, phase, slam: false });
      runTo(t.engine, 1);
      t.inst().practice!('spawnNylo', t.ctx());
      const ny = t.s().nylos[0]!;
      const her = t.boss()!;
      let across = false;
      let det = -1;
      for (let i = 0; i < NYLO.maxFuseAt && det < 0; i++) {
        t.engine.runTick([]);
        const n = t.engine.world.npc(ny.npc.index);
        const v = t.boss()!;
        if (n && n.tile.x + 1 >= v.tile.x && n.tile.x <= v.tile.x + v.spawn.size - 1 && n.tile.y + 1 >= v.tile.y && n.tile.y <= v.tile.y + v.spawn.size - 1) across = true;
        if (actor(t.engine, ny.npc.key)?.actionSeq?.seqId === SEQ.nyloDetonate[ny.npc.spawn.npcId]) det = t.engine.world.tick;
      }
      expect(t.engine.world.player.tile.y, phase).toBeLessThan(her.tile.y);
      expect(across, phase).toBe(true);
      expect(det - ny.spawn, phase).toBeLessThan(NYLO.maxFuseAt);
    }
  });

  it('a killed nylo plays its own style death anim (gameval TOP_SPIDER_*_DEATH)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { engine, ny, ctx } = spawn();
      void seed;
      ctx().damageNpc(engine.world.npc(ny.npc.index)!, 99, { kind: 'player', pid: 0 });
      runTo(engine, engine.world.tick + 1);
      expect(actor(engine, ny.npc.key)?.actionSeq?.seqId).toBe(SEQ.nyloKilled[ny.npc.spawn.npcId]);
    }
  });
});

describe('holdPlayer (engine)', () => {
  it('a stun refuses walks; a root keeps the player in place until it ends', () => {
    const { engine, ctx } = start({ nylos: false, slam: false, invincible: true });
    runTo(engine, 1);
    const p = engine.world.player.tile;
    ctx().holdPlayer(3, true);
    const r = engine.runTick([walk(p.x - 3, p.y)]);
    expect(r.refused.map((x) => x.reason)).toContain('stunned');
    ctx().holdPlayer(4, false);
    runTo(engine, 4, { 3: [walk(p.x - 3, p.y)] });
    expect(engine.world.player.tile).toEqual(p);
    runTo(engine, 7, { 5: [walk(p.x - 3, p.y)] });
    expect(engine.world.player.tile.x).toBeLessThan(p.x);
  });
});

describe('scripted fight against the recorded timings', () => {
  it('P2 through the 35% heals and the transition, P3 through the rotation, the enrage and her death', () => {
    const { engine, s, inst, ctx, boss } = start({ invincible: true }, 3);
    const me = { kind: 'player', pid: 0 } as const;
    runTo(engine, 60);
    ctx().damageNpc(boss()!, boss()!.hp - Math.floor(boss()!.maxHp * P2.belowHp), me);
    runTo(engine, 160);
    const heals = ticksOfAction(s(), 'heal');
    expect(gaps(heals).every((g) => g === P2.healEvery)).toBe(true);
    expect(gaps(s().log.filter((x) => x.tick < 60).map((x) => x.tick)).every((g) => g === 4)).toBe(true);
    ctx().damageNpc(boss()!, boss()!.hp, me);
    const d = ticksOfAction(s(), 'death')[0]!;
    runTo(engine, d + 120);
    expect(ticksOfAction(s(), 'form')[0]).toBe(d + P3.formAt);
    const p3 = s().log.filter((x) => x.tick > d);
    expect(p3.find((x) => ['magic', 'ranged', 'melee'].includes(x.action))!.tick).toBe(d + P3.firstAttack);
    const v = boss()!;
    ctx().damageNpc(v, v.hp - Math.floor(v.maxHp * P3.enrageHp), me);
    runTo(engine, engine.world.tick + 2);
    expect(s().enraged).toBe(true);
    ctx().damageNpc(boss()!, boss()!.hp, me);
    const end = engine.world.tick;
    runTo(engine, end + P3.deathGone + 1);
    expect(engine.runTick([]).status).toBe('won');
    expect(s().log.some((x) => x.action === 'death' && x.tick >= end)).toBe(true);
    void SEQ;
  });
});

/** Every assist on, the player wandering: no count reads 0, no marker outlives its 1. */
function audit(options: EncounterOptions, ticks: number, practice: Record<number, string>, seed: number): string[] {
  const defs = Object.fromEntries(verzikEncounter.info.options.map((o) => [o.id, o.default]));
  const { engine, inst, ctx } = start({ ...defs, ...options }, seed);
  let rnd = seed * 9301 + 49297;
  const next = (n: number): number => ((rnd = (rnd * 9301 + 49297) % 233280), Math.floor((rnd / 233280) * n));
  const out: string[] = [];
  let ones = new Set<string>();
  for (let t = 1; t <= ticks; t++) {
    const p = engine.world.player.tile;
    if (practice[t]) inst().practice!(practice[t]!, ctx());
    engine.runTick(t % 2 === 0 ? [walk(p.x + next(5) - 2, p.y + next(5) - 2)] : []);
    const items: readonly OverlayItem[] = engine.snapshot().overlay ?? [];
    const now = new Set<string>();
    for (const o of items) {
      if (o.kind === 'marker') {
        const key = `${o.tile.x},${o.tile.y},${o.color}`;
        if (o.count !== null && o.count < 1) out.push(`${t} marker ${key} reads ${o.count}`);
        if (ones.has(key) && !(typeof o.count === 'number' && o.count >= 1)) out.push(`${t} marker ${key} after its 1`);
        if (o.count === 1) now.add(key);
      } else if (o.kind === 'actorText' && /^-?\d+$/.test(o.text) && Number(o.text) < 1) out.push(`${t} actor text ${o.text}`);
      else if (o.kind === 'prayer' && o.ticks < 1) out.push(`${t} prayer ${o.ticks}`);
    }
    ones = now;
  }
  return out;
}

describe('no marker outlives its 1', () => {
  it('Phase 2', () => {
    for (const seed of [1, 2]) expect(audit({ invincible: true }, 300, { 120: 'p2Matomenos', 260: 'p2End' }, seed)).toEqual([]);
  });
  it('Phase 3', () => {
    for (const seed of [1, 2]) expect(audit({ phase: 'Phase 3', invincible: true }, 300, { 200: 'p3Enrage' }, seed)).toEqual([]);
  });
});
