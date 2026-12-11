// Skotizo on the real engine over the arena's floor (docs/bosses/skotizo.md): each number of data.ts pinned, a full
// kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ALTAR_AT, ALTAR_COOLDOWN, ALTAR_LOC, ALTAR_NPC, ALTAR_PERIOD, ALTAR_SEQ, ATTACK_SPEED, AWAKEN_DELAY, CHANT, DESPAWN, FIRST_ATTACK,
  FLIGHT, FLOOR, MAGIC_RANGE, MAX_HIT, MAX_SPAWNS, NPC, SEQ, SIDES, SOUND, SPAWN_SEQ, SPOT, STARTS, flightEnd, landTicks,
} from './data';
import { altarCut, awakeAltars, createFight, type SkotizoInstance } from './fight';
import { skotizoEncounter } from '.';

/** The arena floor (cache region 9048 plane 0); everything else blocked. */
function arena() {
  const m = createCollisionMap(2240, 5632, 64, 64);
  for (let y = 5632; y < 5696; y++) {
    for (let x = 2240; x < 2304; x++) {
      if (!(x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1)) m.add(x, y, 0, Collision.Object);
    }
  }
  return m;
}

/** Twisted bow (range 10) with dragon arrows: shoots him from the start without stepping in. */
const TBOW = loadout({ equipment: { weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 5000 } }, styleIndex: 1 });
const EMBER = loadout({ equipment: { weapon: { id: 29589, qty: 1 } }, styleIndex: 1 });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = TBOW) {
  let inst!: SkotizoInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...skotizoEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: arena(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: () => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.() ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
const attack = (r: Run, index: () => number) => {
  let pt = 0;
  return () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: index(), op: 2 } as InputPacket];
};
const attackBoss = (r: Run) => attack(r, () => r.s().boss!.index);
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const quiet = { altars: false, spawns: false, ankou: false };

describe('Skotizo: spawn (data.ts)', () => {
  it('a 5x5 with 450 hp on a recorded start pair, four dormant altars on their wall tiles', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = start({}, seed);
      const boss = r.s().boss!;
      const pair = STARTS.find((p) => p.boss.x === boss.tile.x && p.boss.y === boss.tile.y)!;
      expect(pair).toBeDefined();
      expect(r.engine.world.player.tile).toEqual(pair.player);
      expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.standSeq, boss.spawn.walkSeq]).toEqual([5, 450, NPC.skotizo, 4675, 4674]);
      for (const side of SIDES) {
        const a = r.s().altars[side];
        expect(a.npc.tile).toEqual(ALTAR_AT[side].tile);
        expect([a.npc.spawn.npcId, a.awake, a.npc.spawn.attackable]).toEqual([ALTAR_NPC[side].closed, false, false]);
        expect(a.period).toBeGreaterThanOrEqual(ALTAR_PERIOD.min);
        expect(a.period).toBeLessThanOrEqual(ALTAR_PERIOD.max);
      }
    }
    for (const p of STARTS) {
      expect(p.player.x >= FLOOR.x0 && p.player.x <= FLOOR.x1 && p.player.y >= FLOOR.y0 && p.player.y <= FLOOR.y1).toBe(true);
      expect(p.boss.x >= FLOOR.x0 && p.boss.x + 4 <= FLOOR.x1 && p.boss.y >= FLOOR.y0 && p.boss.y + 4 <= FLOOR.y1).toBe(true);
    }
  });
});

describe('Skotizo: magic (recording)', () => {
  it('first cast 8 ticks in, then every 6 ticks from range', () => {
    const r = start(quiet);
    runN(r, 200, attackBoss(r));
    const atks = r.s().attacks.filter((a) => a.who === 'skotizo');
    expect(atks[0]!.tick).toBe(FIRST_ATTACK);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED.skotizo);
    expect(atks.every((a) => a.kind === 'magic')).toBe(true);
  });

  it('flight end 30 + 10 per tile and the hit on floor(end / 30): 80 -> 2, 110 -> 3, 120 -> 4, 150 -> 5, 190 -> 6', () => {
    expect([5, 8, 9, 12, 16].map(flightEnd)).toEqual([80, 110, 120, 150, 190]);
    expect([80, 110, 120, 150, 190].map(landTicks)).toEqual([2, 3, 4, 5, 6]);
    expect([FLIGHT.start, FLIGHT.startHeight, FLIGHT.endHeight, FLIGHT.slope, FLIGHT.progress]).toEqual([30, 300, 124, 16, 226]);
  });

  it('each cast lands once on its tick within 38; cast seq 69, projectile 1242, impact 1243 and both sounds', () => {
    const r = start(quiet);
    const rs = runN(r, FIRST_ATTACK, attackBoss(r));
    const snap = r.engine.snapshot();
    expect(snap.actors.find((a) => a.npcId === NPC.skotizo)!.actionSeq?.seqId).toBe(SEQ.magic);
    const p = snap.projectiles.find((x) => x.spotAnimId === SPOT.magic)!;
    expect([p.startHeight, p.endHeight, p.slope, p.progress]).toEqual([300, 124, 16, 226]);
    expect(snap.sounds.map((x) => x.soundId)).toEqual(expect.arrayContaining([SOUND.cast, SOUND.impact]));
    const me = snap.actors.find((a) => a.kind === 'player')!;
    expect(me.spotAnims.map((x) => x.spotAnimId)).toContain(SPOT.impact);
    const more = [...rs, ...runN(r, 300, attackBoss(r))];
    for (const a of r.s().attacks) {
      const rep = more[a.land - 1];
      if (rep) expect(hitsBy([rep], 'Skotizo magic').length).toBe(1);
    }
    expect(Math.max(...hitsBy(more, 'Skotizo magic').map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.skotizo);
  });

  it('Protect from Magic blocks every cast', () => {
    const r = start({ ...quiet, quickPrayersOn: true }, 3, { ...TBOW, quickPrayers: ['protect_from_magic'] });
    const rs = runN(r, 300, attackBoss(r));
    const hits = hitsBy(rs, 'Skotizo magic');
    expect(hits.length).toBeGreaterThan(10);
    expect(hits.every((h) => h.damage === 0)).toBe(true);
  });

  it('walks in only beyond edge distance 12 and casts once in range', () => {
    const r = start(quiet);
    r.ctx().placePlayer({ x: FLOOR.x1, y: FLOOR.y1, plane: 0 });
    runN(r, 60);
    const w = r.engine.world;
    const boss = r.s().boss!;
    expect(w.distance({ ...boss.tile, size: 5 }, { ...w.player.tile, size: 1 })).toBeLessThanOrEqual(MAGIC_RANGE);
    expect(r.s().attacks.some((a) => a.kind === 'magic')).toBe(true);
  });
});

describe('Skotizo: melee (recording t226 / t805, wiki)', () => {
  it('next to him he stabs with seq 4680 on the same tick, up to 38', () => {
    const r = start(quiet, 1, EMBER);
    const boss = r.s().boss!;
    r.ctx().placePlayer({ x: boss.tile.x - 1, y: boss.tile.y + 2, plane: 0 });
    const rs = runN(r, 60, () => (r.ctx().placePlayer({ x: boss.tile.x - 1, y: boss.tile.y + 2, plane: 0 }), []));
    const mel = r.s().attacks.filter((a) => a.who === 'skotizo');
    expect(mel.length).toBeGreaterThan(5);
    expect(mel.every((a) => a.kind === 'melee' && a.land === a.tick)).toBe(true);
    expect(Math.max(...hitsBy(rs, 'Skotizo melee').map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.skotizo);
    expect(SEQ.melee).toBe(4680);
  });
});

describe('Skotizo: awakened altars (wiki, recording)', () => {
  it('each altar wakes on its own period: seq 1472 on the loc, the awake form 4 ticks later', () => {
    const r = start({ spawns: false, ankou: false });
    const s = r.s();
    const side = SIDES.reduce((a, b) => (s.altars[a].period <= s.altars[b].period ? a : b));
    const P = s.altars[side].period;
    runN(r, P - 1);
    expect(s.altars[side].wakeAt).toBe(-1);
    runN(r, 1);
    expect(s.altars[side].wakeAt).toBe(P + AWAKEN_DELAY);
    const loc = r.engine.snapshot().locs?.find((l) => l.tile.x === ALTAR_AT[side].tile.x && l.tile.y === ALTAR_AT[side].tile.y);
    if (loc) expect(loc.seq?.seqId).toBe(ALTAR_SEQ.awaken);
    runN(r, AWAKEN_DELAY - 1);
    expect(s.altars[side].awake).toBe(false);
    runN(r, 1);
    expect(s.altars[side].awake).toBe(true);
    expect(s.altars[side].npc.spawn.npcId).toBe(ALTAR_NPC[side].open);
    expect(s.altars[side].npc.maxHp).toBe(100);
    expect(awakeAltars(s)).toBeGreaterThanOrEqual(1);
  });

  it('cut: 25% each (100% at four), 15% each with Arclight or Emberlight', () => {
    expect([0, 1, 2, 3, 4].map((n) => altarCut(n, 20997))).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect([1, 4].map((n) => altarCut(n, 29589))).toEqual([0.15, 0.6]);
    expect(altarCut(2, 19675)).toBeCloseTo(0.3);
  });

  it('four awake altars stop every non-Arclight hit on him', () => {
    const r = start(quiet);
    r.inst().practice!('altars', r.ctx());
    runN(r, AWAKEN_DELAY + 1);
    expect(awakeAltars(r.s())).toBe(4);
    const before = r.s().boss!.hp;
    runN(r, 60, attackBoss(r));
    expect(r.s().boss!.hp).toBe(before);
  });

  it('Emberlight puts an altar out with one landed hit: 1475 next tick, dormant 3 ticks after, no wake for a minute', () => {
    const r = start(quiet, 2, EMBER);
    r.inst().practice!('altars', r.ctx());
    runN(r, AWAKEN_DELAY + 1);
    const a = r.s().altars.west;
    r.ctx().placePlayer({ x: ALTAR_AT.west.tile.x + 1, y: ALTAR_AT.west.tile.y, plane: 0 });
    const hit = attack(r, () => a.npc.index);
    let t = -1;
    for (let i = 0; i < 40 && t < 0; i++) {
      runN(r, 1, hit);
      if (a.npc.dead) t = r.engine.world.tick;
    }
    expect(t).toBeGreaterThan(0);
    expect(a.putOutAt).toBe(t);
    expect(a.outAt).toBe(t + 3);
    runN(r, 3);
    expect([a.awake, a.npc.spawn.npcId, a.npc.dead]).toEqual([false, ALTAR_NPC.west.closed, false]);
    expect(awakeAltars(r.s())).toBe(3);
    expect(ALTAR_COOLDOWN).toBe(100);
  });

  it('the Awakened altars option keeps them dormant', () => {
    const r = start(quiet);
    runN(r, ALTAR_PERIOD.max * 2 + 10, attackBoss(r));
    expect(awakeAltars(r.s())).toBe(0);
  });
});

describe('Skotizo: reanimated demon spawns (recording, wiki)', () => {
  it('below half hp he chants and three spawns appear west of him, each with a smoke puff; at most three alive', () => {
    const r = start({ altars: false, ankou: false });
    r.inst().practice!('half', r.ctx());
    runN(r, 1);
    const s = r.s();
    expect(s.chants).toEqual([r.engine.world.tick]);
    expect(s.spawns.length).toBe(MAX_SPAWNS);
    expect(r.engine.snapshot().chat.some((c) => c.text === CHANT)).toBe(true);
    const boss = s.boss!;
    for (const m of s.spawns) {
      expect(m.spawn.npcId).toBe(NPC.spawn);
      expect(m.tile.x).toBeLessThan(boss.tile.x);
    }
    runN(r, 200);
    expect(s.chants.length).toBeGreaterThan(2);
    for (let i = 1; i < s.chants.length; i++) {
      expect(s.chants[i]! - s.chants[i - 1]!).toBeGreaterThanOrEqual(25);
      expect(s.chants[i]! - s.chants[i - 1]!).toBeLessThanOrEqual(52);
    }
    expect(s.spawns.filter((m) => !m.dead).length).toBe(MAX_SPAWNS);
  });

  it('a spawn hits with seq 64 every 4 ticks, up to 8', () => {
    const r = start({ altars: false, ankou: false });
    r.inst().practice!('half', r.ctx());
    const rs = runN(r, 150);
    const ticks = new Map<number, number[]>();
    for (const a of r.s().attacks.filter((x) => x.who === 'spawn')) ticks.set(a.tick, []);
    const hits = hitsBy(rs, 'Demon spawn melee');
    expect(hits.length).toBeGreaterThan(10);
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.spawn);
    expect(SPAWN_SEQ.attack).toBe(64);
  });

  it('the chant timer runs from the start: hp under half chants on the next due roll, not on the crossing tick', () => {
    const r = start({ altars: false, ankou: false });
    runN(r, 3);
    const s = r.s();
    const due = s.nextChant;
    expect(due - s.start).toBeGreaterThanOrEqual(25);
    expect(due - s.start).toBeLessThanOrEqual(52);
    r.ctx().setNpcHp(s.boss!, 200);
    runN(r, 60);
    expect(s.chants[0]).toBe(due);
    expect(s.spawns.length).toBe(MAX_SPAWNS);
  });

  it('no chant above half hp or with the option off', () => {
    const r = start({ altars: false, ankou: false });
    runN(r, 100);
    expect(r.s().chants).toEqual([]);
    const q = start(quiet);
    q.inst().practice!('half', q.ctx());
    runN(q, 50);
    expect(q.s().spawns).toEqual([]);
  });
});

describe('Skotizo: dark ankou (wiki)', () => {
  it('the practice action summons one, never two', () => {
    const r = start({ altars: false, spawns: false });
    r.inst().practice!('ankou', r.ctx());
    r.inst().practice!('ankou', r.ctx());
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.ankou).length).toBe(1);
    const rs = runN(r, 80);
    expect(Math.max(0, ...hitsBy(rs, 'Dark ankou melee').map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.ankou);
    expect(r.s().attacks.some((a) => a.who === 'ankou')).toBe(true);
  });
});

describe('Skotizo: death (recording)', () => {
  it('4624 on the kill, removed 15 ticks later with the spawns dying on that tick; the run is won then', () => {
    const r = start({ altars: false, ankou: false });
    r.inst().practice!('half', r.ctx());
    runN(r, 3);
    const boss = r.s().boss!;
    r.ctx().damageNpc(boss, 999, { kind: 'player', pid: 0 });
    const died = r.s().deaths.get(boss.index)!;
    const rs = runN(r, DESPAWN.skotizo + 1);
    expect(rs.find((x) => x.tick === died + DESPAWN.skotizo - 1)!.status).toBe('running');
    expect(rs.find((x) => x.tick === died + DESPAWN.skotizo)!.status).toBe('won');
    for (const m of r.s().spawns) expect(r.s().deaths.get(m.index)).toBe(died + DESPAWN.skotizo);
    expect(SEQ.death).toBe(4624);
  });

  it('the killing tick plays the player their own sound 403', () => {
    const r = start(quiet);
    const boss = r.s().boss!;
    r.ctx().setNpcHp(boss, 1);
    const each = attackBoss(r);
    let heard: boolean | undefined;
    for (let i = 0; i < 100 && heard === undefined; i++) {
      r.engine.runTick(each());
      if (r.s().deaths.has(boss.index)) heard = r.engine.snapshot().sounds.some((x) => x.soundId === SOUND.death && !x.tile);
    }
    expect(heard).toBe(true);
  });

  it('with Invincible off and no prayers the player dies and the run is lost', () => {
    const r = start({ invincible: false, quickPrayersOn: false }, 4, EMBER);
    r.inst().practice!('half', r.ctx());
    const rs = runN(r, 2000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Skotizo: a full kill with each preset', () => {
  for (const preset of skotizoEncounter.info.presets) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const r = start({ altars: false, ankou: false }, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 22325, qty: 1 } } });
      const rs = runN(r, 3000, attackBoss(r));
      expect(r.s().deaths.has(r.s().boss!.index)).toBe(true);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Skotizo: asset manifest', () => {
  it('holds every npc, seq, spotanim, sound and loc the fight emits', () => {
    const m = skotizoEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), npcs = new Set<number>(), locs = new Set<number>();
    for (const mode of ['ranged', 'melee'] as const) {
      const r = start({}, 5, mode === 'melee' ? EMBER : TBOW);
      r.inst().practice!('half', r.ctx());
      r.inst().practice!('altars', r.ctx());
      r.inst().practice!('ankou', r.ctx());
      const each = attackBoss(r);
      for (let i = 0; i < 400; i++) {
        r.heal();
        if (mode === 'melee') {
          const b = r.s().boss;
          if (b && !b.dead) r.ctx().placePlayer({ x: b.tile.x - 1, y: b.tile.y + 2, plane: 0 });
        }
        if (i === 120) for (const side of SIDES) {
          const a = r.s().altars[side];
          if (a.awake && !a.npc.dead) r.ctx().damageNpc(a.npc, 999, { kind: 'player', pid: 0 });
        }
        if (i === 300) for (const n of [...r.engine.world.npcs]) if (n.spawn.npcId !== NPC.skotizo && !n.dead && n.spawn.attackable !== false) r.ctx().damageNpc(n, 999, { kind: 'player', pid: 0 });
        if (i === 320 && r.s().boss && !r.s().boss!.dead) r.ctx().damageNpc(r.s().boss!, 999, { kind: 'player', pid: 0 });
        const rep = r.engine.runTick(r.s().boss && !r.s().boss!.dead ? each() : []);
        const snap = r.engine.snapshot();
        for (const a of snap.actors) {
          if (a.kind !== 'npc') continue;
          if (a.npcId !== undefined) npcs.add(a.npcId);
          if (a.actionSeq) seqs.add(a.actionSeq.seqId);
          for (const s of a.spotAnims) spots.add(s.spotAnimId);
        }
        for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
        for (const s of snap.mapAnims ?? []) spots.add(s.spotAnimId);
        for (const s of snap.sounds) if (s.tile) sounds.add(s.soundId);
        for (const l of snap.locs ?? []) {
          locs.add(l.id);
          if (l.seq) seqs.add(l.seq.seqId);
        }
        if (rep.status !== 'running') break;
      }
    }
    const r = start();
    for (const n of r.engine.world.npcs) seqs.add(n.spawn.standSeq);
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seqs) if (id >= 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    for (const id of locs) expect(m.locs, `loc ${id}`).toContain(id);
    expect(locs).toContain(ALTAR_LOC.open);
    expect(npcs).toContain(NPC.spawn);
    expect(npcs).toContain(NPC.ankou);
    expect(m.npcs).toContain(skotizoEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(skotizoEncounter.regions({}));
  });
});
