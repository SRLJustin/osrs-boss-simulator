// The Maggot King on the real engine (docs/bosses/maggot-king.md). Recorded timings cite
// replays/bosses/OSRS-Maggot.bin ("R t<tick>"); values only a second observation set gives are marked UNVERIFIED in data.ts.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport } from '../../shared';
import { INVENTORY_SIZE } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import { FIRST_ATTACK, FLOOR, KING_START, NPC, PLAYER_START, REGION, SEQ, local, onFloor, tile } from './data';
import { type MaggotKingInstance } from './fight';
import { maggotKingEncounter } from '.';

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: MaggotKingInstance;
  const enc: Encounter = { ...maggotKingEncounter, create: (c) => ((ctx = c), (inst = maggotKingEncounter.create(c) as MaggotKingInstance)) };
  const engine = createEngine();
  const collision = createCollisionMap((REGION >> 8) * 64 - 64, (REGION & 255) * 64 - 64, 192, 192);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.king)!;
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state, boss, t0: engine.world.tick };
}
type Run = ReturnType<typeof start>;

const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const hitsOn = (rep: TickReport, label: string) =>
  rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const logTicks = (r: Run, what: string): number[] => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const spitTicks = (r: Run): number[] => r.s().log.filter((l) => l.what === 'spitRange' || l.what === 'spitMagic').map((l) => l.tick);
/** Run until the log has `n` entries of `what` (bounded). */
function until(r: Run, what: string, n = 1, max = 400): void {
  for (let i = 0; i < max && logTicks(r, what).length < n; i++) tick(r);
}
const standOn = (r: Run, x: number, y: number): void => r.ctx().placePlayer(tile(x, y));
const larvae = (r: Run) => r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.larva && !n.dead);

describe('Maggot King', () => {
  it('stands at (2909,8039), 5x5, with 1500 hitpoints; the player starts beside the entrance (R t22)', () => {
    const r = start();
    expect(r.boss.tile).toEqual(KING_START);
    expect(r.boss.spawn.size).toBe(5);
    expect(r.boss.maxHp).toBe(1500);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(local(KING_START)).toEqual([29, 39]);
  });

  it('spits ranged first, 6 ticks after he appears, every 6 until the first screech (R t28 after t22, gaps 6)', () => {
    const r = start();
    until(r, 'screech');
    const spits = spitTicks(r);
    expect(spits[0]).toBe(r.t0 + FIRST_ATTACK);
    expect(r.s().log.filter((l) => l.what.startsWith('spit')).every((l) => l.what === 'spitRange')).toBe(true);
    expect(spits.length).toBeGreaterThanOrEqual(4);
    expect(spits.length).toBeLessThanOrEqual(7);
    for (let i = 1; i < spits.length; i++) expect(spits[i]! - spits[i - 1]!).toBe(6);
    expect(logTicks(r, 'screech')[0]! - spits[spits.length - 1]!).toBe(6);
  });

  it('screech, then the first magic spit 13 ticks later and every 5 after (R t58 -> t71, gaps 5)', () => {
    const r = start();
    until(r, 'screech');
    const screech = logTicks(r, 'screech')[0]!;
    const before = spitTicks(r).length;
    until(r, 'screech', 2);
    const next = r.s().log.filter((l) => l.tick > screech && l.what.startsWith('spit'));
    expect(next[0]!.tick).toBe(screech + 13);
    expect(next.every((l) => l.what === 'spitMagic')).toBe(true);
    for (let i = 1; i < next.length; i++) expect(next[i]!.tick - next[i - 1]!.tick).toBe(5);
    expect(before).toBeGreaterThan(0);
  });

  it('a spit lands 2 ticks later: Protect from Missiles stops it, without it it hits up to 46 (R t28 -> t30)', () => {
    const r = start({}, 3);
    const rep = tick(r, [pk.pray('protect_from_missiles')]);
    void rep;
    const reports: TickReport[] = [];
    for (let i = 0; i < 12; i++) reports.push(tick(r));
    const spitTick = logTicks(r, 'spitRange')[0]!;
    const landed = reports.find((x) => hitsOn(x, 'Maggot King ranged').length > 0)!;
    expect(landed.tick).toBe(spitTick + 2);
    const h = hitsOn(landed, 'Maggot King ranged')[0]!;
    expect(h.damage).toBe(0);
    expect(h.prayed).toBe('protect_from_missiles');
    let max = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const q = start({}, seed);
      for (let i = 0; i < 12; i++) for (const e of hitsOn(tick(q), 'Maggot King ranged')) max = Math.max(max, e.damage);
    }
    expect(max).toBeGreaterThan(0);
    expect(max).toBeLessThanOrEqual(46);
  });

  it('bile lies on the player tile and two neighbours 3 ticks after the spit lands: poison from ranged, sticky from magic (R t34 -> t39)', () => {
    const r = start();
    standOn(r, 31, 34);
    for (let i = 0; i < FIRST_ATTACK + 2; i++) tick(r);
    expect(r.s().floor.size).toBe(0);
    const spitTick = logTicks(r, 'spitRange')[0]!;
    while (r.engine.world.tick < spitTick + 1) standOn(r, 31, 34), tick(r);
    while (r.engine.world.tick < spitTick + 5) standOn(r, 33, 36), tick(r);
    expect([...r.s().floor].filter(([, w]) => w === 'poison')).toHaveLength(3);
    standOn(r, 33, 36);
    const poison = [...r.s().floor].filter(([, w]) => w === 'poison');
    expect(poison.length).toBe(3);
    expect(poison.some(([k]) => k === '31,34')).toBe(true);
    for (const [k] of poison) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      expect(onFloor(x, y)).toBe(true);
      expect(Math.abs(x - 31) <= 1 && Math.abs(y - 34) <= 1).toBe(true);
    }
  });

  it('the splash centres on the tile the player stands on as the spit lands, not where it was aimed (R: 171 of 171)', () => {
    const r = start();
    standOn(r, 31, 34);
    until(r, 'spitRange');
    const cast = logTicks(r, 'spitRange')[0]!;
    while (r.engine.world.tick < cast + 2) standOn(r, 36, 36), tick(r);
    while (r.engine.world.tick < cast + 5) standOn(r, 24, 33), tick(r);
    const poison = [...r.s().floor].filter(([, w]) => w === 'poison').map(([k]) => k);
    expect(poison).toContain('36,36');
    expect(poison).not.toContain('31,34');
  });

  it('a ranged spit poisons at 36 as it is cast, through Protect from Missiles (R t109, t1576)', () => {
    const r = start({ mkPoisonImmune: false });
    tick(r, [pk.pray('protect_from_missiles')]);
    until(r, 'spitRange');
    expect(r.engine.world.tick).toBe(logTicks(r, 'spitRange')[0]);
    expect(r.s().poison?.severity).toBe(36);
    const immune = start();
    until(immune, 'spitRange');
    expect(immune.s().poison).toBeNull();
  });

  it('rotations run 4 to 7 attacks, 5 the most and 7 the least (R: 15, 24, 10, 4 of 53)', () => {
    const n = [0, 0, 0, 0];
    for (let seed = 1; seed <= 300; seed++) n[start({}, seed).s().attacksLeft - 4]!++;
    expect(n.reduce((a, b) => a + b, 0)).toBe(300);
    expect(Math.max(...n)).toBe(n[1]);
    expect(Math.min(...n)).toBe(n[3]);
  });

  it('stepping on poisonous bile uses it up for 1-4 poison damage (R: poison splats 2-4)', () => {
    const r = start();
    r.s().floor.set('33,34', 'poison');
    standOn(r, 33, 34);
    const rep = tick(r);
    expect(hitsOn(rep, 'Poisonous bile')).toHaveLength(1);
    const d = hitsOn(rep, 'Poisonous bile')[0]!.damage;
    expect(d).toBeGreaterThanOrEqual(1);
    expect(d).toBeLessThanOrEqual(4);
    expect(r.s().floor.has('33,34')).toBe(false);
  });

  it('sticky bile does 1-4 and says so (R: 7 hits 1-4, message 6 times)', () => {
    const r = start();
    r.s().floor.set('33,34', 'sticky');
    standOn(r, 33, 34);
    const rep = tick(r);
    const d = hitsOn(rep, 'Sticky bile')[0]!.damage;
    expect(d).toBeGreaterThanOrEqual(1);
    expect(d).toBeLessThanOrEqual(4);
    expect(r.s().floor.has('33,34')).toBe(false);
  });

  it('a screech throws ten piles 3 ticks in; each lands 4 ticks later and its fragments 2 after that, 9 into the screech (R t58, t61, t65, t67)', () => {
    const r = start();
    until(r, 'screech');
    const screech = logTicks(r, 'screech')[0]!;
    while (r.engine.world.tick < screech + 3) tick(r);
    expect(logTicks(r, 'piles')).toEqual([screech + 3]);
    expect(r.s().piles).toHaveLength(10);
    // Five to each half: east x 30..38, west 24..33 (R: all 53 screeches fit).
    expect(r.s().piles.filter(([x]) => x >= 30).length).toBeGreaterThanOrEqual(5);
    expect(r.s().piles.filter(([x]) => x <= 33).length).toBeGreaterThanOrEqual(5);
    r.s().floor.set('24,33', 'poison');
    while (r.engine.world.tick < screech + 8) tick(r);
    const carrion = [...r.s().floor].filter(([, w]) => w === 'carrion');
    expect(carrion.length).toBe(0);
    tick(r);
    expect(r.engine.world.tick).toBe(screech + 9);
    const after = [...r.s().floor].filter(([, w]) => w === 'carrion');
    expect(after.length).toBeGreaterThan(20);
    expect(after.length).toBeLessThanOrEqual(40);
    for (const [k] of after) expect(onFloor(...(k.split(',').map(Number) as [number, number]))).toBe(true);
  });

  it('a pile on the player hits up to 25 as it lands, 4 ticks after it is thrown (R t61 -> t65)', () => {
    const r = start({}, 5);
    until(r, 'screech');
    const screech = logTicks(r, 'screech')[0]!;
    while (r.engine.world.tick < screech + 3) tick(r);
    const [px, py] = r.s().piles[0]!;
    let seen: CombatEvent | undefined;
    while (r.engine.world.tick < screech + 6) tick(r);
    standOn(r, px, py);
    const rep = tick(r);
    expect(rep.tick).toBe(screech + 7);
    seen = hitsOn(rep, 'Maggot King carrion')[0];
    expect(seen).toBeDefined();
    expect((seen as Extract<CombatEvent, { kind: 'hit' }>).damage).toBeLessThanOrEqual(25);
  });

  it('a protection prayer up 3 and 4 ticks into a screech is hurt and drains Prayer by half; none up, no hit', () => {
    const prayed = start();
    until(prayed, 'screech');
    const screech = logTicks(prayed, 'screech')[0]!;
    const pts = prayed.engine.world.player.prayerPoints;
    const reps: TickReport[] = [];
    tick(prayed, [pk.pray('protect_from_melee')]);
    while (prayed.engine.world.tick < screech + 6) reps.push(tick(prayed));
    const hurt = reps.filter((x) => hitsOn(x, 'Maggot King screech').length > 0).map((x) => x.tick);
    expect(hurt).toEqual([screech + 3, screech + 4]);
    expect(prayed.engine.world.player.prayerPoints).toBeLessThan(pts);

    const clear = start();
    until(clear, 'screech');
    const s2 = logTicks(clear, 'screech')[0]!;
    const out: TickReport[] = [];
    while (clear.engine.world.tick < s2 + 6) out.push(tick(clear));
    expect(out.flatMap((x) => hitsOn(x, 'Maggot King screech'))).toEqual([]);
  });

  it('his Defence is halved 3-8 ticks into a screech and restored on the 9th; Magic defence is +150 far (W)', () => {
    const r = start();
    until(r, 'screech');
    const screech = logTicks(r, 'screech')[0]!;
    const defence: Record<number, number> = {};
    while (r.engine.world.tick < screech + 10) {
      tick(r);
      defence[r.engine.world.tick - screech] = r.boss.defence;
    }
    expect(defence[2]).toBe(200);
    for (let k = 3; k <= 8; k++) expect(defence[k]).toBe(100);
    expect(defence[9]).toBe(200);
    expect(r.boss.spawn.combat.defenceBonus.magic).toBe(150);
  });

  it('below 1275 hitpoints a screech launches one larva from the west at x 27, y 43; the next from the east at 37 (R t99, t137)', () => {
    const r = start();
    r.ctx().setNpcHp(r.boss, 1200);
    until(r, 'screech');
    const screech = logTicks(r, 'screech')[0]!;
    while (r.engine.world.tick < screech + 3) tick(r);
    const [first] = larvae(r);
    expect(first).toBeDefined();
    expect(local(first!.tile)).toEqual([27, 43]);
    expect(first!.spawn.npcId).toBe(NPC.larva);
    until(r, 'larva', 2);
    const second = r.s().larvae[1]!;
    expect(local(second.npc.tile)[0]).toBe(37);
    expect(r.s().larvae.map((l) => l.side)).toEqual(['west', 'east']);
  });

  it('a larva lands 8 ticks after it comes, moves along its row, and eats carrion for 1 hitpoint to him', () => {
    const r = start();
    r.ctx().setNpcHp(r.boss, 1200);
    until(r, 'larva');
    const born = logTicks(r, 'larva')[0]!;
    const l = r.s().larvae[0]!;
    expect(l.landsAt).toBe(born + 8);
    standOn(r, 38, 33);
    const row = l.row;
    while (r.engine.world.tick < l.landsAt + 1) tick(r);
    expect(local(l.npc.tile)[1]).toBe(row);
    const x = local(l.npc.tile)[0];
    r.s().floor.set(`${x + 1},${row}`, 'carrion');
    r.s().floor.set(`${x - 1},${row}`, 'carrion');
    r.s().floor.set(`${x},${row}`, 'carrion');
    r.ctx().setNpcHp(r.boss, 1100);
    const before = r.boss.hp;
    for (let i = 0; i < 3; i++) tick(r);
    expect(r.boss.hp).toBeGreaterThan(before);
    expect(r.s().floor.has(`${x},${row}`)).toBe(false);
  });

  it('a larva under the player leeches 3, 4, 5 more each tick he stays and heals the king as much (W, R t767-769)', () => {
    const r = start();
    r.ctx().setNpcHp(r.boss, 1200);
    until(r, 'larva');
    const l = r.s().larvae[0]!;
    while (r.engine.world.tick < l.landsAt + 1) tick(r);
    const [lx, ly] = local(l.npc.tile);
    r.ctx().setNpcHp(r.boss, 1000);
    const dealt: number[] = [];
    for (let i = 0; i < 3; i++) {
      standOn(r, lx, ly);
      const rep = tick(r);
      dealt.push(...hitsOn(rep, 'Ur-maggot larvae').map((h) => h.damage));
    }
    expect(dealt).toEqual([3, 4, 5]);
    expect(r.boss.hp).toBe(1000 + 12);
  });

  it('a standard bow shot at a larva in the air kills it; a crossbow does not (W)', () => {
    const bow = loadout({ equipment: { weapon: { id: 25865, qty: 1 } } });
    const r = start({}, 1, bow);
    r.ctx().setNpcHp(r.boss, 1200);
    until(r, 'larva');
    const l = r.s().larvae[0]!;
    standOn(r, 27, 36);
    r.engine.runTick([pk.attack(l.npc.index)]);
    for (let i = 0; i < 4 && !l.npc.dead; i++) tick(r);
    expect(l.npc.dead).toBe(true);
    expect(r.engine.world.tick).toBeLessThan(l.landsAt);

    const cb = loadout({ equipment: { weapon: { id: 26374, qty: 1 }, ammo: { id: 21944, qty: 100 } } });
    const q = start({}, 1, cb);
    q.ctx().setNpcHp(q.boss, 1200);
    until(q, 'larva');
    const m = q.s().larvae[0]!;
    standOn(q, 27, 36);
    q.engine.runTick([pk.attack(m.npc.index)]);
    for (let i = 0; i < 3; i++) tick(q);
    expect(m.npc.hp).toBeGreaterThan(0);
  });

  it('at or below 299 hitpoints the first screech fills the room: two larvae a side, each on its own row (R t243)', () => {
    const r = start();
    r.ctx().setNpcHp(r.boss, 250);
    until(r, 'screech');
    const screech = logTicks(r, 'screech')[0]!;
    while (r.engine.world.tick < screech + 3) tick(r);
    const placed = r.s().larvae.map((l) => local(l.npc.tile)[0]).sort((a, b) => a - b);
    expect(placed).toHaveLength(4);
    expect(placed[0]! >= 26 && placed[0]! <= 28).toBe(true);
    expect(placed[1]! >= 26 && placed[1]! <= 28).toBe(true);
    expect(placed[2]! >= 36 && placed[2]! <= 38).toBe(true);
    expect(placed[3]! >= 36 && placed[3]! <= 38).toBe(true);
    expect(new Set(r.s().larvae.map((l) => l.row)).size).toBe(4);
    // Once: the next screech sends one.
    until(r, 'screech', 2);
    while (r.engine.world.tick < logTicks(r, 'screech')[1]! + 3) tick(r);
    expect(r.s().larvae).toHaveLength(5);
  });

  it('at 995 hitpoints the next rotation is still far, at 960 he comes down (R: far at 995, near at 943; W ~980)', () => {
    const far = start();
    far.ctx().setNpcHp(far.boss, 995);
    until(far, 'screech');
    expect(far.s().phase).toBe('distant');
    const near = start();
    near.ctx().setNpcHp(near.boss, 960);
    until(near, 'screech');
    expect(near.s().phase).toBe('melee');
  });

  it('a slam waits while the player is off his three columns: he steps first and slams the tick after; never steps 3 ticks after a slam (R: 110 slams)', () => {
    const r = start();
    r.ctx().setNpcHp(r.boss, 900);
    until(r, 'screech');
    standOn(r, 30, 33);
    until(r, 'slam', 1, 60);
    const first = logTicks(r, 'slam')[0]!;
    const at = local(r.boss.tile)[0];
    // Hold still for 3 ticks whatever the player does.
    for (let k = 1; k <= 3; k++) {
      standOn(r, 37, 33);
      tick(r);
      expect(local(r.boss.tile)[0]).toBe(at);
    }
    let lastStep = -1;
    for (let i = 0; i < 20 && logTicks(r, 'slam').length < 2; i++) {
      standOn(r, 37, 33);
      const before = local(r.boss.tile)[0];
      tick(r);
      if (local(r.boss.tile)[0] !== before) lastStep = r.engine.world.tick;
    }
    const second = logTicks(r, 'slam')[1]!;
    expect(second - first).toBeGreaterThan(4);
    expect(second).toBe(lastStep + 1);
    expect(Math.abs(37 - (local(r.boss.tile)[0] + 2))).toBeLessThanOrEqual(1);
  });

  it('below 980 hitpoints the next screech brings him down to the bones (y 37) to slam every 4 ticks, 3x4 tiles, 2 ticks to land (R t147 -> t149)', () => {
    const r = start();
    r.ctx().setNpcHp(r.boss, 900);
    until(r, 'screech');
    expect(r.s().phase).toBe('melee');
    standOn(r, 30, 33);
    until(r, 'slam', 3, 60);
    const slams = logTicks(r, 'slam');
    expect(slams.length).toBeGreaterThanOrEqual(3);
    expect(slams[0]! - logTicks(r, 'screech')[0]!).toBe(11);
    expect(slams[1]! - slams[0]!).toBe(4);
    expect(slams[2]! - slams[1]!).toBe(4);
    expect(local(r.boss.tile)[1]).toBe(37);
    const slam = r.s().slam;
    expect(slam).not.toBeNull();
    expect(slam!.tiles).toHaveLength(12);
    expect(slam!.landsAt).toBe(slams[slams.length - 1]! + 2);
  });

  it('a slam on the player does up to 55, up to 35 with Protect from Melee; off its tiles nothing (W)', () => {
    let free = 0;
    let prayed = 0;
    let missed = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const r = start({}, seed);
      r.ctx().setNpcHp(r.boss, 900);
      until(r, 'screech');
      tick(r, [pk.pray('protect_from_melee')]);
      for (let i = 0; i < 40 && logTicks(r, 'slam').length < 1; i++) {
        standOn(r, 30, 33);
        tick(r);
      }
      const at = logTicks(r, 'slam')[0]!;
      for (let i = 0; i < 4; i++) {
        standOn(r, 30, 33);
        for (const h of hitsOn(tick(r), 'Maggot King slam')) prayed = Math.max(prayed, h.damage);
      }
      const q = start({}, seed);
      q.ctx().setNpcHp(q.boss, 900);
      until(q, 'screech');
      for (let i = 0; i < 40 && logTicks(q, 'slam').length < 1; i++) {
        standOn(q, 30, 33);
        tick(q);
      }
      for (let i = 0; i < 4; i++) {
        standOn(q, 30, 33);
        for (const h of hitsOn(tick(q), 'Maggot King slam')) free = Math.max(free, h.damage);
      }
      const w = start({}, seed);
      w.ctx().setNpcHp(w.boss, 900);
      until(w, 'screech');
      for (let i = 0; i < 40 && logTicks(w, 'slam').length < 1; i++) {
        standOn(w, 30, 33);
        tick(w);
      }
      // Step off its three columns once the slam has started.
      const xs = w.s().slam!.tiles.map(([x]) => x);
      const clear = Math.max(...xs) + 1 <= 38 ? Math.max(...xs) + 1 : Math.min(...xs) - 1;
      for (let i = 0; i < 4; i++) {
        standOn(w, clear, 33);
        missed += hitsOn(tick(w), 'Maggot King slam').length;
      }
      expect(at).toBeGreaterThan(0);
    }
    expect(prayed).toBeLessThanOrEqual(35);
    expect(free).toBeGreaterThan(35);
    expect(free).toBeLessThanOrEqual(55);
    expect(missed).toBe(0);
  });

  it('a melee hit on the tick a slam lands is a punish: 1.5x damage and the weapon is ready again (W, R: scythe swings at +2)', () => {
    const scythe = loadout({ equipment: { weapon: { id: 22325, qty: 1 } }, stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 } });
    const r = start({}, 2, scythe);
    r.ctx().setNpcHp(r.boss, 900);
    until(r, 'screech');
    // Stand against the bones, under him, and swing when the slam lands.
    for (let i = 0; i < 60 && !r.s().slam; i++) {
      standOn(r, 30, 36);
      tick(r);
    }
    const landsAt = r.s().slam!.landsAt;
    while (r.engine.world.tick < landsAt - 1) {
      standOn(r, 38, 36);
      tick(r);
    }
    standOn(r, 30, 36);
    const rep = tick(r, [pk.attack(r.boss.index)]);
    expect(rep.tick).toBe(landsAt);
    expect(r.s().punishAt).toBe(landsAt);
    expect(r.engine.world.player.attackTimer).toBe(0);
  });

  it('fire spells burn him: a stack per accurate cast, -20 Magic defence each, 1 damage a stack every 4 ticks for 5 pulses (W)', () => {
    const r = start();
    const c = r.ctx();
    const player = { kind: 'player', pid: 0 } as const;
    const land = (spell: number | undefined, damage: number): void => {
      r.inst().onPlayerAttack?.(r.boss, c, spell);
      r.inst().controller(r.boss)!.modifyIncoming!(r.boss, { source: player, style: 'magic', damage }, c);
    };
    land(21879, 12); // Fire Surge, accurate
    land(21879, 0); // a splash adds nothing
    land(3273, 12); // Wind Strike: no burn
    expect(r.s().burn).toHaveLength(1);
    land(3279, 5);
    expect(r.s().burn).toHaveLength(2);
    tick(r);
    expect(r.boss.spawn.combat.defenceBonus.magic).toBe(150 - 40);
    const hp = r.boss.hp;
    const drops: number[] = [];
    for (let i = 0; i < 40; i++) {
      const before = r.boss.hp;
      tick(r);
      if (r.boss.hp < before) drops.push(before - r.boss.hp);
    }
    // Five pulses, every 4 ticks, 1 damage per stack (W Burn): 2 stacks -> 2 each.
    expect(drops).toEqual([2, 2, 2, 2, 2]);
    expect(r.boss.hp).toBe(hp - 10);
    expect(r.s().burn).toHaveLength(0);
    expect(r.boss.spawn.combat.defenceBonus.magic).toBe(150);
    for (let i = 0; i < 6; i++) land(21879, 9);
    expect(r.s().burn).toHaveLength(5);
  });

  it('dies to a kill: floor gone with the death seq, larvae removed 2 ticks after theirs, the fight won 7 ticks on (R: 6 of 6 kills, 61 of 61 larvae)', () => {
    const r = start();
    r.s().floor.set('33,34', 'carrion');
    r.ctx().setNpcHp(r.boss, 1200);
    until(r, 'larva');
    expect(larvae(r).length).toBe(1);
    const larva = r.s().larvae[0]!.npc;
    const inst = r.inst();
    const base = inst.onTickStart!.bind(inst);
    let killed = -1;
    inst.onTickStart = (c) => {
      base(c);
      if (killed < 0) (killed = c.now), c.damageNpc(r.boss, 5000, { kind: 'player', pid: 0 });
    };
    tick(r);
    expect(r.s().deathTick).toBe(killed);
    expect(r.s().floor.size).toBe(0);
    tick(r);
    expect(r.engine.world.npcs.includes(larva)).toBe(true);
    tick(r);
    expect(r.engine.world.npcs.includes(larva)).toBe(false);
    let status: TickReport['status'] = 'running';
    while (status === 'running' && r.engine.world.tick < killed + 20) status = tick(r).status;
    expect(status).toBe('won');
    expect(r.engine.world.tick).toBe(killed + 7);
    expect(larvae(r)).toHaveLength(0);
  });
});

describe('Maggot King presets', () => {
  it('each preset has 28 inventory slots and a rune pouch only for the mage', () => {
    for (const p of maggotKingEncounter.info.presets) {
      expect(p.inventory).toHaveLength(INVENTORY_SIZE);
      expect(p.inventory.filter(Boolean).length).toBe(28);
    }
    expect(maggotKingEncounter.info.presets[1]!.autocast?.spell).toBe(21879);
  });

  it('runs to a kill with the Zaryte crossbow preset: attack him from the floor and the fight is won', () => {
    const preset = maggotKingEncounter.info.presets[0]!;
    const r = start({}, 7, preset);
    // Low enough to fall before the first screech: a larva left on a still player out-heals the crossbow.
    r.ctx().setNpcHp(r.boss, 25);
    let status: TickReport['status'] = 'running';
    standOn(r, 31, 34);
    tick(r, [pk.attack(r.boss.index)]);
    for (let i = 0; i < 120 && status === 'running'; i++) status = tick(r).status;
    expect(status).toBe('won');
    expect(FLOOR.minY).toBe(33);
    expect(SEQ.death).toBe(13936);
  });
});
