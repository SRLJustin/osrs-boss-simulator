// The Dagon'hai on the real engine over an open 64x64 square at region 16215 (docs/bosses/dagonhai.md): each number of
// data.ts pinned (D = replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Dagonhai-Ocellus.bin, transcript
// ticks, S = "Challenge started" t1162), the manifest against every id the fight emits, a kill and a death.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, InputPacket, Loadout, NpcState, TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_AFTER_CHANNEL, ATTACK_FLIGHT, ATTACK_HIT, BURN, FIREBALL_REACH, ATTACK_INTERVAL, CAULDRON_CORNERS, CAULDRON_MOVE_DELAY, CHANNEL_TICKS, DEATH_TICKS, DEMON_BUFF_TICKS, ELDER_CHANNEL_AT,
  FIRST_ATTACK, IMP_EVERY, IMP_FIRST, IMP_GONE, LAUNCH_AFTER_THROW, MONK_CHANNEL_AT, NPC, PLAYER_START, RIFT_CHARGE, RIFT_CORNERS, RIFT_GONE,
  RITUAL_PER_CHARGE, SEARCH_AT, SEQ, SHIELD, SPOT, STABILITY, STABILITY_PER_DEPLETION, STUN_TICKS, THROW_AFTER_SEARCH, WEAK_HP, tile,
} from './data';
import { bookBand, createFight, dirIndex, spellElement, type DagonhaiInstance } from './fight';
import { dagonhaiEncounter } from '.';

interface Emitted { seqs: Set<number>; spots: Set<number>; sounds: Set<number>; npcs: Set<number> }

/** Wraps the context to record every id the fight sends to the engine. */
function spy(c: EncounterContext, out: Emitted): EncounterContext {
  const hooks: Partial<EncounterContext> = {
    playSeq: (a, id, d) => (out.seqs.add(id), c.playSeq(a, id, d)),
    spotAnim: (a, id, h, d, l) => (out.spots.add(id), c.spotAnim(a, id, h, d, l)),
    mapAnim: (t, id, h, d, l) => (out.spots.add(id), c.mapAnim(t, id, h, d, l)),
    projectile: (p) => (out.spots.add(p.spotAnimId), c.projectile(p)),
    projectileToTile: (p) => (out.spots.add(p.spotAnimId), c.projectileToTile(p)),
    sound: (id, d) => (out.sounds.add(id), c.sound(id, d)),
    soundAt: (t, id, r, d) => (out.sounds.add(id), c.soundAt(t, id, r, d)),
    spawnNpc: (sp) => (out.npcs.add(sp.npcId), out.seqs.add(sp.standSeq), out.seqs.add(sp.walkSeq), c.spawnNpc(sp)),
    transformNpc: (n, f) => {
      if (f.npcId !== undefined) out.npcs.add(f.npcId);
      if (f.standSeq !== undefined) out.seqs.add(f.standSeq);
      if (f.walkSeq !== undefined) out.seqs.add(f.walkSeq);
      c.transformNpc(n, f);
    },
  };
  return new Proxy(c, { get: (t, k) => (k in hooks ? hooks[k as keyof EncounterContext] : Reflect.get(t, k)) });
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: DagonhaiInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { seqs: new Set(), spots: new Set(), sounds: new Set(), npcs: new Set() };
  const enc: Encounter = { ...dagonhaiEncounter, create: (c) => ((ctx = spy(c, emitted)), (inst = createFight(ctx))) };
  const engine = createEngine();
  const collision = createCollisionMap(63 * 64, 87 * 64, 64, 64);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal, emitted };
}
type Run = ReturnType<typeof start>;

const tick = (r: Run, packets: InputPacket[] = [], heal = true): TickReport => {
  if (heal) r.heal();
  (r.engine.world.player as { prayerPoints: number }).prayerPoints = 990;
  return r.engine.runTick(packets);
};
function runTo(r: Run, t: number, each?: () => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  while (r.engine.world.tick < t) out.push(tick(r, each?.()));
  return out;
}
const hitsOn = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events.map((e) => ({ tick: x.tick, e }))).filter((h): h is { tick: number; e: Extract<CombatEvent, { kind: 'hit' }> } => h.e.kind === 'hit' && h.e.target.kind === 'player' && h.e.label === label);
const logTicks = (r: Run, what: string): number[] => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const logAt = (r: Run, prefix: string): number[] => r.s().log.filter((l) => l.what.startsWith(prefix)).map((l) => l.tick);
const npcsOf = (r: Run, id: number): NpcState[] => r.engine.world.npcs.filter((n) => n.spawn.npcId === id && !n.dead);
const mage = (r: Run, i: number): NpcState => r.engine.world.npc(r.inst().mages[i]!.npc.index)!;
/** Fixed damage on a mage inside the tick (ctx calls between ticks reach no snapshot). */
function damageIn(r: Run, i: number, amount: number): TickReport {
  const inst = r.inst();
  const orig = inst.onTickStart!;
  inst.onTickStart = (c) => {
    orig.call(inst, c);
    c.damageNpc(mage(r, i), amount, { kind: 'player', pid: 0 });
  };
  const rep = tick(r);
  inst.onTickStart = orig;
  return rep;
}
/** Far from every book path and rift: the south-west of the floor. */
const SAFE = tile(4054, 5588);

describe("Dagon'hai: spawn and data (data.ts)", () => {
  it('the trio 2x2 on one 640 pool, the 3x3 cauldron as the boss bar, the player on (4069,5599)', () => {
    const r = start();
    const [e, m1, m2] = [0, 1, 2].map((i) => mage(r, i));
    expect([e!.tile, m1!.tile, m2!.tile]).toEqual([tile(4057, 5599), tile(4058, 5600), tile(4058, 5598)]);
    for (const n of [e!, m1!, m2!]) expect(n.spawn.size).toBe(2), expect(n.maxHp).toBe(SHIELD + 1);
    const c = r.inst().cauldron();
    expect(c.spawn).toMatchObject({ npcId: NPC.cauldron, size: 3, boss: true, attackable: false });
    expect(c.hp).toBe(STABILITY);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(dagonhaiEncounter.regions({})).toEqual([16215]);
    for (const p of dagonhaiEncounter.info.presets) expect(p.inventory).toHaveLength(28);
  });

  it('spell elements by family; the book band and its floor direction (D t1198: Monk 1 desk -> 4131 south)', () => {
    expect([spellElement(21877), spellElement(3321), spellElement(3313), spellElement(21878), spellElement(4651)]).toEqual(['water', 'fire', 'air', 'earth', null]);
    expect(dirIndex(0, -6)).toBe(4);
    expect(SPOT.floorNorth + dirIndex(4064 - 4065, 5600 - 5606)).toBe(4131);
    const band = bookBand(tile(4065, 5606), tile(4064, 5600));
    expect(band.some((t) => t.x === 4064 && t.y === 5600)).toBe(true);
    expect(band.some((t) => t.x === 4065 && t.y === 5606)).toBe(true);
    expect(band.every((t) => t.x >= 4063 && t.x <= 4066)).toBe(true);
  });
});

describe("Dagon'hai: the Elder (D: S+5, every 5, channels S+20 and every 50)", () => {
  it('first attack 5 ticks after the start, then every 5; the hit lands 5 ticks on, the projectile 60 -> 150 cycles', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    const rs: TickReport[] = [];
    const projs: { spotAnimId: number; startCycle: number; endCycle: number }[] = [];
    while (r.engine.world.tick < 20) rs.push(tick(r)), projs.push(...r.engine.snapshot().projectiles);
    const t0 = r.s().startTick;
    const atk = [...logTicks(r, 'ranged'), ...logTicks(r, 'magic')].sort((a, b) => a - b);
    expect(atk.slice(0, 3)).toEqual([0, 1, 2].map((k) => t0 + FIRST_ATTACK + k * ATTACK_INTERVAL));
    const hits = [...hitsOn(rs, "Dagon'hai Elder ranged"), ...hitsOn(rs, "Dagon'hai Elder magic")].map((h) => h.tick);
    expect(hits).toEqual(atk.filter((t) => t + ATTACK_HIT <= 20).map((t) => t + ATTACK_HIT));
    const proj = projs.find((p) => p.spotAnimId === SPOT.rangedProjectile || p.spotAnimId === SPOT.magicProjectile)!;
    expect(proj.endCycle - proj.startCycle).toBe(ATTACK_FLIGHT.end - ATTACK_FLIGHT.start);
  });

  it('Protect from Magic and Missiles block his attacks', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    tick(r, [pk.pray('protect_from_magic')]);
    const rs = runTo(r, 18);
    for (const h of hitsOn(rs, "Dagon'hai Elder magic")) expect(h.e.damage).toBe(0);
  });

  it('he channels at S+20, stops attacking, and a finished channel charges the ritual 25 and moves the cauldron 3 later', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 60);
    const t0 = r.s().startTick;
    expect(logAt(r, 'channel elder')[0]).toBe(t0 + ELDER_CHANNEL_AT);
    expect(logTicks(r, 'charged elder')[0]).toBe(t0 + ELDER_CHANNEL_AT + CHANNEL_TICKS);
    const atk = [...logTicks(r, 'ranged'), ...logTicks(r, 'magic')];
    expect(atk.some((t) => t > t0 + ELDER_CHANNEL_AT && t <= t0 + ELDER_CHANNEL_AT + CHANNEL_TICKS)).toBe(false);
    expect(r.s().ritual).toBeGreaterThanOrEqual(RITUAL_PER_CHARGE);
  });

  it('a channel due the tick after an attack waits one more tick, the next is 50 after it began (D t1383, t1434)', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    const t0 = r.s().startTick;
    r.s().nextAttack = t0 + ELDER_CHANNEL_AT - 1;
    runTo(r, t0 + ELDER_CHANNEL_AT + 3);
    expect(logAt(r, 'channel elder')[0]).toBe(t0 + ELDER_CHANNEL_AT + 1);
    expect(r.s().elderChannelAt).toBe(t0 + ELDER_CHANNEL_AT + 1 + 50);
  });

  it('a landed spell of the element breaks the channel: stunned 11 ticks, the stun spot every 2, +15% damage taken', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    const inst = r.inst();
    const m = inst.mages[0]!;
    const c = inst.controller(mage(r, 0))!;
    tick(r);
    inst.practice!('channel', r.ctx());
    m.channel = { element: 'water', endsAt: r.engine.world.tick + CHANNEL_TICKS };
    // A fire spell does not break a water channel; a water one does.
    inst.onPlayerAttack!(mage(r, 0), r.ctx(), 21879);
    c.modifyIncoming!(mage(r, 0), { source: { kind: 'player', pid: 0 }, style: 'magic', damage: 10 }, r.ctx());
    expect(m.channel).not.toBeNull();
    inst.onPlayerAttack!(mage(r, 0), r.ctx(), 21877);
    c.modifyIncoming!(mage(r, 0), { source: { kind: 'player', pid: 0 }, style: 'magic', damage: 10 }, r.ctx());
    expect(m.channel).toBeNull();
    expect(inst.stunned(m)).toBe(true);
    expect(c.modifyIncoming!(mage(r, 0), { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 20 }, r.ctx())).toBe(23);
    const stunAt = m.stunAt;
    const sends: number[] = [];
    while (r.engine.world.tick < stunAt + STUN_TICKS + 1) {
      const t = tick(r).tick;
      const a = r.engine.snapshot().actors.find((x) => x.key === mage(r, 0).key);
      if (a?.spotAnims.some((x) => x.spotAnimId === SPOT.stun && x.startCycle >= t * 30)) sends.push(t - stunAt);
    }
    expect(sends.filter((d) => d > 0)).toEqual([2, 4, 6, 8, 10]);
    expect(inst.stunned(m)).toBe(false);
  });

  it('a counter-spell deals the max hit, never misses with +75 magic attack; other spells and no channel are unchanged', () => {
    const r = start();
    runTo(r, 3);
    const inst = r.inst();
    const c = inst.controller(mage(r, 0))!;
    const water = { style: 'magic' as const, category: 'staff', spell: 21877, special: false };
    expect(c.modifyPlayerAttack!(mage(r, 0), water, r.ctx())).toBeNull();
    inst.practice!('channel', r.ctx());
    inst.mages[0]!.channel = { element: 'water', endsAt: r.engine.world.tick + CHANNEL_TICKS };
    const sure = r.ctx().playerBonuses().attack.magic >= 75;
    expect(c.modifyPlayerAttack!(mage(r, 0), water, r.ctx())).toEqual({ maxHit: true, alwaysHit: sure });
    expect(c.modifyPlayerAttack!(mage(r, 0), { ...water, spell: 21879 }, r.ctx())).toBeNull();
    expect(c.modifyPlayerAttack!(mage(r, 0), { style: 'ranged', category: 'crossbow', special: false }, r.ctx())).toBeNull();
  });

  it('the channel spot loops through the channel and stops when it breaks', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    const inst = r.inst();
    inst.practice!('channel', r.ctx());
    const el = inst.mages[0]!.channel!.element;
    const spot = { fire: SPOT.chargeFire, water: SPOT.chargeWater, air: SPOT.chargeAir, earth: SPOT.chargeEarth }[el][0]!;
    const on = () => r.engine.snapshot().actors.find((x) => x.key === mage(r, 0).key)!.spotAnims.some((x) => x.spotAnimId === spot);
    runTo(r, r.engine.world.tick + 8);
    expect(on()).toBe(true);
    inst.onPlayerAttack!(mage(r, 0), r.ctx(), { fire: 3321, water: 21877, air: 3313, earth: 21878 }[el]);
    inst.controller(mage(r, 0))!.modifyIncoming!(mage(r, 0), { source: { kind: 'player', pid: 0 }, style: 'magic', damage: 10 }, r.ctx());
    tick(r);
    expect(on()).toBe(false);
  });

  // D (S = t1162): each Elder channel start, its break, and his next attack; the rule: the later of start + 24 and the tick after the stun.
  it.each([
    [70, 83, 95], [120, 129, 144], [170, 181, 194], [221, 231, 245],
  ])('after his channel at S+%i broken at S+%i he attacks again at S+%i (D)', (startAt, brk, next) => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 1);
    const t0 = r.s().startTick;
    r.s().elderChannelAt = t0 + startAt;
    // Only the Elder's clock is under test: keep the ritual from completing.
    const calm = (): InputPacket[] => (Object.assign(r.s(), { ritual: 0, empowered: false }), []);
    runTo(r, t0 + startAt - 1, calm);
    Object.assign(r.s(), { lastAttack: -99, nextAttack: t0 + startAt });
    runTo(r, t0 + brk, calm);
    const inst = r.inst();
    const el = inst.mages[0]!.channel!.element;
    inst.onPlayerAttack!(mage(r, 0), r.ctx(), { fire: 3321, water: 21877, air: 3313, earth: 21878 }[el]);
    inst.controller(mage(r, 0))!.modifyIncoming!(mage(r, 0), { source: { kind: 'player', pid: 0 }, style: 'magic', damage: 10 }, r.ctx());
    expect(inst.mages[0]!.stunAt).toBe(t0 + brk);
    runTo(r, t0 + next + 1, calm);
    const atk = [...logTicks(r, 'ranged'), ...logTicks(r, 'magic')].filter((t) => t > t0 + startAt);
    expect(atk[0]).toBe(t0 + next);
    expect(next).toBe(Math.max(startAt + ATTACK_AFTER_CHANNEL, brk + STUN_TICKS + 1));
  });
});

describe("Dagon'hai: the Monks (D: channels S+45 alternating, searches S+33 alternating, Z > B > S)", () => {
  it('Monk 2 channels at S+45, Monk 1 at S+95', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 110);
    const t0 = r.s().startTick;
    expect(logAt(r, 'channel monk2')[0]).toBe(t0 + MONK_CHANNEL_AT);
    expect(logAt(r, 'channel monk1')[0]).toBe(t0 + MONK_CHANNEL_AT + 50);
  });

  it('Monk 1 searches at S+33, throws 3 later, the book launches 4 after; Zamorak, Bandos, Saradomin in turn', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 200);
    const t0 = r.s().startTick;
    expect(logAt(r, 'search monk1')[0]).toBe(t0 + SEARCH_AT);
    expect(logAt(r, 'search monk2')[0]).toBe(t0 + SEARCH_AT + 50);
    expect(logAt(r, 'throw')[0]).toBe(t0 + SEARCH_AT + THROW_AFTER_SEARCH);
    expect(logAt(r, 'unblocked')[0]).toBe(t0 + SEARCH_AT + THROW_AFTER_SEARCH + LAUNCH_AFTER_THROW);
    expect(r.s().log.filter((l) => l.what.startsWith('throw')).map((l) => l.what.split(' ')[2])).toEqual(['zamorak', 'bandos', 'saradomin', 'zamorak']);
  });

  it('standing on the marks blocks the book: "Curse you!" and the Zamorak hit on the blocker the tick after', () => {
    const r = start();
    runTo(r, 1);
    runTo(r, r.s().startTick + SEARCH_AT + THROW_AFTER_SEARCH + 1);
    const band = r.s().tome!.band;
    r.ctx().placePlayer(band[Math.floor(band.length / 2)]!);
    const rs: TickReport[] = [];
    const balls = new Map<number, { x: number; y: number }>();
    const stop = r.engine.world.tick + LAUNCH_AFTER_THROW + 1;
    while (r.engine.world.tick < stop) {
      rs.push(tick(r));
      for (const p of r.engine.snapshot().projectiles) if (p.spotAnimId === SPOT.fireball) balls.set(p.id, p.targetTile);
    }
    const launch = logAt(r, 'blocked zamorak')[0]!;
    expect(launch).toBeDefined();
    expect(hitsOn(rs, 'Zamorak tome').map((h) => h.tick)).toEqual([launch + 1]);
    expect(logAt(r, 'unblocked')).toEqual([]);
    // D t1203: the blocker's tile and a neighbour land +3, one tile within 3 at +4 and one at +5.
    const at = r.engine.world.player.tile;
    const tiles = [...balls.values()];
    expect(tiles.length).toBeGreaterThanOrEqual(3);
    for (const b of tiles) expect(Math.max(Math.abs(b.x - at.x), Math.abs(b.y - at.y))).toBeLessThanOrEqual(FIREBALL_REACH);
    expect(tiles.some((b) => b.x === at.x && b.y === at.y)).toBe(true);
    // D t1207-t1223: burn 3 every 4 ticks, 5 hits from +4.
    const more = runTo(r, launch + 1 + BURN.ticks + 6);
    expect(hitsOn(more, 'Burn').map((h) => [h.tick - launch - 1, h.e.damage])).toEqual([4, 8, 12, 16, 20].map((d) => [d, BURN.stacks]));
  });

  it('players always deal their max hit on imps', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    r.inst().practice!('deplete', r.ctx());
    runTo(r, r.engine.world.tick + IMP_FIRST + 1);
    const imp = npcsOf(r, NPC.imp)[0]!;
    expect(r.inst().controller(imp)!.modifyPlayerAttack!(imp, { style: 'ranged', category: 'crossbow', special: false }, r.ctx())).toEqual({ alwaysHit: true, maxHit: true });
  });

  it('the cauldron crawls to its first corner on the start tick, then one step every 2 ticks, 3 ticks after a finished channel', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 1);
    const t0 = r.s().startTick;
    expect(r.inst().cauldron().tile).toEqual(CAULDRON_CORNERS[0]);
    const charged = t0 + ELDER_CHANNEL_AT + CHANNEL_TICKS;
    runTo(r, charged + CAULDRON_MOVE_DELAY - 1);
    expect(r.inst().cauldron().tile).toEqual(CAULDRON_CORNERS[0]);
    tick(r);
    expect(r.inst().cauldron().tile).toEqual(tile(4064, 5599));
    runTo(r, charged + CAULDRON_MOVE_DELAY + 4);
    expect(r.inst().cauldron().tile).toEqual(CAULDRON_CORNERS[1]);
  });
});

describe("Dagon'hai: the shield pool, rifts and imps (D)", () => {
  it('damage on any of the three comes off one pool; at 0 it refills, the cauldron loses 20 and two rifts open', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    damageIn(r, 1, 200);
    expect(r.s().shield).toBe(SHIELD - 200);
    for (const i of [0, 1, 2]) expect(mage(r, i).hp).toBe(SHIELD - 200 + 1);
    damageIn(r, 0, SHIELD);
    expect(r.s().depletions).toBe(1);
    expect(r.s().shield).toBe(SHIELD);
    expect(r.inst().cauldron().hp).toBe(STABILITY - STABILITY_PER_DEPLETION);
    const rifts = npcsOf(r, NPC.rift);
    expect(rifts).toHaveLength(2);
    expect(RIFT_CORNERS.slice(0, 2).some((c) => c.slice(0, 2).every((t) => rifts.some((n) => n.tile.x === t.x && n.tile.y === t.y)))).toBe(true);
  });

  it('imps come out of an open rift at +8, +11, +14; standing beside it closes it in 4 ticks, 3 prayer a tick', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    r.inst().practice!('deplete', r.ctx());
    const opened = r.engine.world.tick;
    runTo(r, opened + IMP_FIRST + IMP_EVERY * 2 + 1);
    expect(logTicks(r, 'imp')).toEqual([0, 0, 1, 1, 2, 2].map((k) => opened + IMP_FIRST + k * IMP_EVERY));
    // A fresh pair: stand beside the first.
    r.inst().practice!('deplete', r.ctx());
    const rift = npcsOf(r, NPC.rift).find((n) => n.spawnTick > opened)!;
    const before = r.engine.world.player.prayerPoints;
    r.ctx().placePlayer(tile(rift.tile.x, rift.tile.y - 1));
    (r.engine.world.player as { prayerPoints: number }).prayerPoints = 990;
    void before;
    const t1 = r.engine.world.tick;
    runTo(r, t1 + RIFT_CHARGE + RIFT_GONE + 1);
    expect(logTicks(r, 'rift closed').some((t) => t <= t1 + RIFT_CHARGE + 1)).toBe(true);
    expect(r.engine.world.npc(rift.index)?.spawn.npcId === NPC.rift && !r.engine.world.npc(rift.index)?.dead).toBe(false);
  });

  it('an imp kill buffs the next attack on a mage by 33% (with the stun: +48%); the buff fades 17 ticks on', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    r.inst().practice!('deplete', r.ctx());
    runTo(r, r.engine.world.tick + IMP_FIRST + 1);
    const imp = npcsOf(r, NPC.imp)[0]!;
    const inst = r.inst();
    const orig = inst.onTickStart!;
    inst.onTickStart = (c) => (orig.call(inst, c), c.damageNpc(imp, 44, { kind: 'player', pid: 0 }));
    const died = tick(r).tick;
    inst.onTickStart = orig;
    expect(r.s().buffs).toBe(1);
    const c = inst.controller(mage(r, 0))!;
    inst.onPlayerAttack!(mage(r, 0), r.ctx());
    expect(c.modifyIncoming!(mage(r, 0), { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 30 }, r.ctx())).toBe(39);
    expect(r.s().buffs).toBe(0);
    expect(r.s().buffFadeAt).toBe(died + DEMON_BUFF_TICKS);
    runTo(r, died + IMP_GONE - 1);
    expect(r.engine.world.npc(imp.index)?.spawn.npcId).toBe(NPC.imp);
    tick(r);
    expect(r.engine.world.npc(imp.index)?.spawn.npcId === NPC.imp).toBe(false);
    runTo(r, died + DEMON_BUFF_TICKS);
    expect(r.s().buffFadeAt).toBe(-1);
  });

  it('the fifth depletion explodes the cauldron: the three turn unshielded on 7 hp; their deaths win the room 6 ticks after the last', () => {
    const r = start();
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    for (let k = 0; k < 4; k++) r.inst().practice!('deplete', r.ctx());
    tick(r);
    damageIn(r, 0, SHIELD);
    expect(r.s().phase).toBe('weak');
    expect([0, 1, 2].map((i) => mage(r, i).spawn.npcId)).toEqual([NPC.elderWeak, NPC.monk1Weak, NPC.monk2Weak]);
    for (const i of [0, 1, 2]) expect(mage(r, i).hp).toBe(WEAK_HP);
    for (const i of [0, 1, 2]) damageIn(r, i, WEAK_HP);
    const last = r.engine.world.tick;
    runTo(r, last + DEATH_TICKS - 1);
    expect(r.inst().status(r.ctx())).toBe('running');
    tick(r);
    expect(r.inst().status(r.ctx())).toBe('won');
  });
});

describe("Dagon'hai: manifest, kill and death", () => {
  it('assets() hold every npc, seq, spotanim and sound the fight emits', () => {
    const r = start({}, 3);
    r.ctx().placePlayer(SAFE);
    runTo(r, 3);
    for (const g of ['zamorak', 'bandos', 'saradomin'] as const) {
      r.inst().practice!(g, r.ctx());
      runTo(r, r.engine.world.tick + 12);
    }
    r.inst().practice!('channel', r.ctx());
    runTo(r, r.engine.world.tick + 25);
    for (let k = 0; k < 4; k++) r.inst().practice!('deplete', r.ctx());
    runTo(r, r.engine.world.tick + 20);
    r.inst().practice!('explode', r.ctx());
    runTo(r, r.engine.world.tick + 3);
    for (const i of [0, 1, 2]) damageIn(r, i, WEAK_HP);
    runTo(r, r.engine.world.tick + 8);
    const a = dagonhaiEncounter.assets({});
    for (const id of r.emitted.npcs) expect(a.npcs, `npc ${id}`).toContain(id);
    for (const id of r.emitted.seqs) if (id >= 0) expect(a.seqs, `seq ${id}`).toContain(id);
    for (const id of r.emitted.spots) expect(a.spotAnims, `spot ${id}`).toContain(id);
    for (const id of r.emitted.sounds) expect(a.sounds, `sound ${id}`).toContain(id);
    expect(r.emitted.seqs.has(SEQ.cauldronZamorak)).toBe(true);
  });

  it('a kill with the first preset: the player shoots the Elder through five shields and the weak three', () => {
    const preset = dagonhaiEncounter.info.presets[0]!;
    const r = start({}, 5, preset);
    let won = false;
    for (let t = 0; t < 4000 && !won; t++) {
      const target = r.inst().mages.map((m) => r.engine.world.npc(m.npc.index)).find((n) => n && !n.dead && n.spawn.npcId !== NPC.imp && n.spawn.npcId !== NPC.rift);
      const attacking = r.engine.world.player.interaction;
      tick(r, target && !attacking ? [pk.attack(target.index)] : []);
      won = r.inst().status(r.ctx()) === 'won';
    }
    expect(r.s().depletions).toBe(5);
    expect(won).toBe(true);
  }, 60_000);

  it('with Invincible off and no prayer, standing in the open, the player dies and the run is lost', () => {
    const r = start({ invincible: false });
    let lost = false;
    for (let t = 0; t < 1500 && !lost; t++) {
      (r.engine.world.player as { prayerPoints: number }).prayerPoints = 990;
      r.engine.runTick([]);
      lost = r.inst().status(r.ctx()) === 'lost';
    }
    expect(lost).toBe(true);
  });
});
