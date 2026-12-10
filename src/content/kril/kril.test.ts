// K'ril Tsutsaroth on the real engine over the room's floor (docs/bosses/kril.md): each number of data.ts pinned, the
// prayer smash, a full kill with each preset and a death with Invincible off. No recording covers him, so the timings
// are the wiki's and the cache's.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, GUARD_DESPAWN, GUARD_SEQ, KRIL_DESPAWN, KRIL_SEQ, MAX_HIT, MIN_HIT, NPC, PLANE, ROOM, SPAWN, SPECTRAL, SPOT, STARTS,
  flightTicks, retaliationDelay,
} from './data';
import { createFight, type KrilInstance } from './fight';
import { krilEncounter } from '.';

/** The room's floor (map dump of region 11603 plane 2); everything else blocked. */
function room() {
  const m = createCollisionMap(2880, 5312, 64, 64);
  for (let y = 5312; y < 5376; y++) {
    for (let x = 2880; x < 2944; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: KrilInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...krilEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const p = engine.world.player as unknown as { prayerPoints: number; skills: { hitpoints: { current: number } } };
  const heal = () => {
    p.skills.hitpoints.current = 99;
    p.prayerPoints = 99;
  };
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const PRAY_MELEE = { quickPrayersOn: true };
const meleePrayer = loadout({ quickPrayers: ['protect_from_melee'] });

describe("K'ril: spawn (data.ts)", () => {
  it('the player inside the north door, K\'ril 5x5 with 255 hp and the three bodyguards', () => {
    const r = start();
    const boss = r.s().boss!;
    expect(r.engine.world.player.tile).toEqual(STARTS.Door);
    expect(boss.tile).toEqual(SPAWN.kril);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId]).toEqual([5, 255, NPC.kril]);
    expect(r.engine.world.npcs.map((n) => n.spawn.npcId).sort()).toEqual([NPC.kril, NPC.tstanon, NPC.zakln, NPC.balfrug]);
    expect(r.s().minions.map((m) => [m.spawn.size, m.maxHp])).toEqual([[3, 142], [2, 150], [3, 161]]);
    for (const n of r.engine.world.npcs) {
      const s = n.spawn.size;
      expect(n.tile.x >= ROOM.x0 && n.tile.x + s - 1 <= ROOM.x1 && n.tile.y >= ROOM.y0 && n.tile.y + s - 1 <= ROOM.y1).toBe(true);
    }
  });

  it('the corner start moves the player; bodyguards can be turned off', () => {
    expect(start({ start: 'South-east corner' }).engine.world.player.tile).toEqual(STARTS['South-east corner']);
    expect(start({ bodyguards: false }).engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.kril]);
  });
});

describe("K'ril: attacks (wiki K'ril_Tsutsaroth/Strategies)", () => {
  it('attacks every 6 ticks from melee range: 1/3 magic 10..30, the rest melee up to 46', () => {
    const r = start({ bodyguards: false });
    const rs = runN(r, 600);
    const atks = r.s().attacks;
    expect(atks.length).toBeGreaterThan(80);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED.kril);
    const magic = atks.filter((a) => a.kind === 'magic').length / atks.length;
    expect(magic).toBeGreaterThan(0.2);
    expect(magic).toBeLessThan(0.47);
    const melee = hitsBy(rs, "K'ril melee").map((h) => h.damage);
    const mage = hitsBy(rs, "K'ril magic").map((h) => h.damage).filter((d) => d > 0);
    expect(Math.max(...melee)).toBeLessThanOrEqual(MAX_HIT.melee);
    expect(Math.max(...mage)).toBeLessThanOrEqual(MAX_HIT.magic);
    expect(Math.min(...mage)).toBeGreaterThanOrEqual(MIN_HIT.magic);
  });

  it('melee lands on the attack tick, magic flightTicks(1) = 2 later with 6950 and its spotanims', () => {
    const r = start({ bodyguards: false });
    const rs = runN(r, 200);
    for (const a of r.s().attacks) {
      const label = a.kind === 'magic' ? "K'ril magic" : "K'ril melee";
      expect(a.land - a.tick).toBe(a.kind === 'magic' ? flightTicks(1) : 0);
      expect(hitsBy([rs[a.land - 1]!], label).length).toBe(1);
    }
    expect(flightTicks(1)).toBe(2);
    expect([KRIL_SEQ.attack, KRIL_SEQ.magic, SPOT.slam, SPOT.magicProj]).toEqual([6948, 6950, 1191, 1225]);
  });

  it('never attacks with the player under him, and walks to a player out of reach', () => {
    const r = start({ bodyguards: false });
    r.ctx().placePlayer(T(SPAWN.kril.x + 2, SPAWN.kril.y + 2));
    runN(r, 30);
    expect(r.s().attacks).toEqual([]);
    const far = start({ bodyguards: false, start: 'South-east corner' });
    const before = far.s().boss!.tile;
    runN(far, 3);
    expect(far.s().boss!.tile).not.toEqual(before);
  });

  it('a hit while out of combat delays his first attack by half his speed (flinching)', () => {
    expect(retaliationDelay(6)).toBe(3);
    const r = start({ bodyguards: false });
    const boss = r.s().boss!;
    runN(r, 1);
    const t0 = r.engine.world.tick;
    r.ctx().damageNpc(boss, 5, { kind: 'player', pid: 0 });
    expect(r.s().nextAttack).toBeGreaterThanOrEqual(t0 + 3);
  });
});

describe("K'ril: prayer smash (wiki K'ril_Tsutsaroth/Strategies \"Prayer Smash\")", () => {
  it('only against Protect from Melee: about 1 in 9 of his melee attacks, 35..49 through the prayer, YARRRRRRR!', () => {
    const r = start({ bodyguards: false, ...PRAY_MELEE }, 3, meleePrayer);
    const rs = runN(r, 3000);
    const atks = r.s().attacks;
    const smashes = atks.filter((a) => a.kind === 'smash').length;
    const meleeish = atks.filter((a) => a.kind !== 'magic').length;
    expect(smashes / meleeish).toBeGreaterThan(0.06);
    expect(smashes / meleeish).toBeLessThan(0.18);
    const dmg = hitsBy(rs, "K'ril prayer smash").map((h) => h.damage);
    expect(dmg.length).toBe(smashes);
    expect(Math.min(...dmg)).toBeGreaterThanOrEqual(MIN_HIT.smash);
    expect(Math.max(...dmg)).toBeLessThanOrEqual(MAX_HIT.smash);
    expect(hitsBy(rs, "K'ril melee").every((h) => h.damage === 0)).toBe(true);
    const plain = start({ bodyguards: false }, 3);
    runN(plain, 3000);
    expect(plain.s().attacks.some((a) => a.kind === 'smash')).toBe(false);
  });

  it('drains half the current prayer points, rounded down; a Spectral spirit shield a quarter', () => {
    for (const [lo, want] of [[meleePrayer, 49], [loadout({ quickPrayers: ['protect_from_melee'], equipment: { shield: { id: SPECTRAL, qty: 1 } } }), 24]] as const) {
      const r = start({ bodyguards: false, ...PRAY_MELEE }, 5, lo);
      r.s().forceSmash = true;
      for (let i = 0; i < 30 && r.s().attacks.length === 0; i++) runN(r, 1);
      expect(r.s().attacks[0]!.kind).toBe('smash');
      expect(r.s().drains).toEqual([want]);
    }
  });
});

describe("K'ril: bodyguards (wiki 2026-12-10)", () => {
  it('each attacks every 5 ticks: Tstanon melee, Zakl\'n ranged, Balfrug magic', () => {
    const r = start();
    runN(r, 150);
    for (const who of ['tstanon', 'zakln', 'balfrug'] as const) {
      const ticks = r.s().attacks.filter((a) => a.who === who).map((a) => a.tick);
      expect(ticks.length).toBeGreaterThan(5);
      for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED.guard);
    }
    expect(r.s().attacks.find((a) => a.who === 'zakln')!.kind).toBe('ranged');
    expect(r.s().attacks.find((a) => a.who === 'balfrug')!.kind).toBe('magic');
    expect([GUARD_SEQ.tstanon, GUARD_SEQ.zakln, GUARD_SEQ.balfrug]).toEqual([64, 7077, 4630]);
  });

  it("Balfrug's damage lands on his attack tick, Zakl'n's after the snowball's flight", () => {
    const r = start();
    const rs = runN(r, 150);
    for (const a of r.s().attacks.filter((x) => x.who === 'balfrug')) {
      expect(a.land).toBe(a.tick);
      expect(hitsBy([rs[a.tick - 1]!], 'Balfrug magic').length).toBe(1);
    }
    expect(r.s().attacks.filter((x) => x.who === 'zakln').every((a) => a.land > a.tick)).toBe(true);
  });

  it('max hits 15 / 21 / 16', () => {
    const r = start();
    const rs = runN(r, 600);
    const max = (l: string) => Math.max(...hitsBy(rs, l).map((h) => h.damage));
    expect(max('Tstanon melee')).toBeLessThanOrEqual(MAX_HIT.tstanon);
    expect(max("Zakl'n ranged")).toBeLessThanOrEqual(MAX_HIT.zakln);
    expect(max('Balfrug magic')).toBeLessThanOrEqual(MAX_HIT.balfrug);
    expect(max("Zakl'n ranged")).toBeGreaterThan(MAX_HIT.balfrug);
  });

  it('a dead bodyguard plays 67 and is gone GUARD_DESPAWN ticks later', () => {
    const r = start();
    const m = r.s().minions[0]!;
    runN(r, 3);
    const t0 = r.engine.world.tick;
    r.ctx().damageNpc(m, 999, { kind: 'player', pid: 0 });
    runN(r, GUARD_DESPAWN);
    expect(r.engine.world.npcs.find((n) => n.index === m.index)).toBeUndefined();
    expect(r.s().deaths.get(m.index)).toBe(t0);
    expect(GUARD_SEQ.death).toBe(67);
  });
});

describe("K'ril: death", () => {
  it('plays 6949, is removed KRIL_DESPAWN ticks later and the run is won with bodyguards alive', () => {
    const r = start();
    const boss = r.s().boss!;
    runN(r, 3);
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const rs = runN(r, KRIL_DESPAWN + 2);
    const died = r.s().deaths.get(boss.index)!;
    expect(died).toBeGreaterThan(0);
    expect(KRIL_SEQ.death).toBe(6949);
    expect(rs.find((x) => x.tick < died + KRIL_DESPAWN)?.status).toBe('running');
    expect(rs.find((x) => x.tick === died + KRIL_DESPAWN)!.status).toBe('won');
    expect(r.s().minions.some((m) => !m.dead)).toBe(true);
  });

  it('with Invincible off and no prayers the player dies and the run is lost', () => {
    const r = start({ invincible: false, quickPrayersOn: false });
    const rs = runN(r, 1500, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe("K'ril: a full kill with each preset", () => {
  for (const preset of krilEncounter.info.presets) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; the cache rows of the other weapons are checked with SIM_NET (items.test.ts).
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const sub = w === 27275 ? 22323 : 4151;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: sub, qty: 1 } } });
      const boss = r.s().boss!;
      let pt = 0;
      const rs = runN(r, 800, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 }]);
      expect(r.s().deaths.has(boss.index)).toBe(true);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe("K'ril: asset manifest", () => {
  it('holds every npc, seq and spotanim the fight emits', () => {
    const m = krilEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>();
    for (const prayed of [false, true]) {
      const r = prayed ? start(PRAY_MELEE, 5, meleePrayer) : start({}, 5);
      for (let i = 0; i < 300; i++) {
        r.heal();
        if (i === 250) for (const n of [...r.engine.world.npcs]) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
        r.engine.runTick([]);
        const snap = r.engine.snapshot();
        for (const a of snap.actors) {
          if (a.kind === 'npc' && a.actionSeq) seqs.add(a.actionSeq.seqId);
          for (const s of a.spotAnims) spots.add(s.spotAnimId);
        }
        for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
      }
      if (prayed) expect(r.s().attacks.some((a) => a.kind === 'smash')).toBe(true);
    }
    const r = start();
    for (const n of r.engine.world.npcs) {
      expect(m.npcs).toContain(n.spawn.npcId);
      seqs.add(n.spawn.standSeq);
      seqs.add(n.spawn.walkSeq);
    }
    for (const id of seqs) if (id > 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    expect(spots).toEqual(new Set(Object.values(SPOT)));
    expect(m.npcs).toContain(krilEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(krilEncounter.regions({}));
  });
});
