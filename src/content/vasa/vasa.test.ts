// Vasa Nistirio on the real engine over the cache collision of his room (docs/bosses/vasa.md): each recorded timing
// pinned, the four crystal walks, a full fight to the kill and one to the player's death.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, NpcState, TickReport, Tile } from '../../shared';
import { collisionFromMask, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  BACK, BLAST_LEAVES, BOULDER, BROKEN, CENTRE, CORNERS, CRYSTALS, FULL, LOC, NPC, PLAYER_START, PLAYER_TELE_SEQ, SEQ, SIPHON_AFTER_ARRIVAL, SIPHON_TICKS,
  SIZE, SPECIAL, STOMP, WAKE, type Corner,
} from './data';
import { LABEL, type VasaState } from './fight';
import { vasaEncounter } from '.';

/** Region 13138, x 3296..3327, y 5311 (top) .. 5280: cache collision of the room ('#' = blocked). */
const ROOM_MASK = [
  '###############..###############',
  '################################',
  '################################',
  '################################',
  '###############..###############',
  '#########..............#########',
  '#########..............#########',
  '#########...........############',
  '#########...........############',
  '#########...........############',
  '#####...######......###.....####',
  '######..######......###.....####',
  '######..####........###.....####',
  '###.................###.....####',
  '###.........................####',
  '###.........................####',
  '###.........................####',
  '###.........................####',
  '###.....###.................####',
  '###.....####.........###..######',
  '###.....#####.....######..######',
  '###.....####......######..######',
  '###.....####......######..######',
  '############...........#########',
  '#########..............#########',
  '#########..............#########',
  '############...........#########',
  '############...........#########',
  '##############....##############',
  '###############..#.#############',
  '###############..###############',
  '###############..###############',
];

type Inst = ReturnType<typeof vasaEncounter.create> & { readonly state: VasaState; readonly boss: NpcState };
const PLAYER = { kind: 'player', pid: 0 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
/** Two tiles south of the rocks: close enough to wake them. */
const NEAR = T(3311, 5292);

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = loadout()) {
  let ctx!: EncounterContext;
  let inst!: Inst;
  const enc: Encounter = { ...vasaEncounter, create: (c) => ((ctx = c), (inst = vasaEncounter.create(c) as Inst)) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: collisionFromMask(ROOM_MASK, 3296, 5280),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state, boss: () => inst.boss };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (reps: TickReport[], label?: string) =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((e) => ({ ...e, at: rep.tick })));
const logged = (r: Run, what: string): number[] => r.s().log.filter(([, w]) => w.startsWith(what)).map(([t]) => t);
/** Wake him and run to the first special's cast tick S. */
function toSpecial(r: Run): number {
  r.ctx().placePlayer(NEAR);
  for (let i = 0; i < 20 && r.s().special < 0; i++) tick(r);
  return r.s().special;
}
const footDist = (r: Run, p: Tile): number => r.engine.world.distance({ ...p, size: 1 }, { ...r.s().pos, size: SIZE });

describe('Vasa setup', () => {
  it('starts as the rocks in the middle, the four crystals off, the player at the way in', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.boss().spawn.npcId).toBe(NPC.dormant);
    expect(r.boss().tile).toEqual(CENTRE);
    expect(r.boss().maxHp).toBe(300);
    const locs = r.engine.snapshot().locs ?? [];
    for (const k of CORNERS) expect(locs.some((l) => l.id === LOC.crystalOff && l.tile.x === CRYSTALS[k].tile.x && l.tile.y === CRYSTALS[k].tile.y)).toBe(true);
  });

  it('stays rocks while the player keeps away', () => {
    const r = start();
    run(r, 30);
    expect(r.s().phase).toBe('dormant');
    expect(r.engine.world.npcs.length).toBe(1);
  });

  it('every dock fits his 5x5 on open floor, every crystal stands on the blocked 4x4 square of the map', () => {
    const m = collisionFromMask(ROOM_MASK, 3296, 5280);
    for (const k of CORNERS) {
      const c = CRYSTALS[k];
      for (let dx = 0; dx < 4; dx++) for (let dy = 0; dy < 4; dy++) expect(m.flags(c.tile.x + dx, c.tile.y + dy, 0)).not.toBe(0);
      expect(c.path.at(-1)).toEqual(c.dock);
    }
    for (let dx = 0; dx < SIZE; dx++) for (let dy = 0; dy < SIZE; dy++) expect(m.flags(CENTRE.x + dx, CENTRE.y + dy, 0)).toBe(0);
  });
});

describe('Vasa wake and teleport special', () => {
  it('wakes when the player comes within 2 tiles; fire W+4, cast W+5 (3/3)', () => {
    const r = start();
    const S = toSpecial(r);
    const W = r.s().wake;
    expect(S - W).toBe(WAKE.cast);
    expect(r.boss().spawn.npcId).toBe(NPC.walking);
    expect((r.engine.snapshot().locs ?? []).some((l) => l.id === LOC.fire)).toBe(true);
  });

  it('teleports and stuns the player S+3 next to him (1-2 tiles), prayers off; no step before S+14', () => {
    const r = start();
    const S = toSpecial(r);
    tick(r, [pk.pray('protect_from_missiles')]);
    run(r, S + SPECIAL.teleport - r.engine.world.tick);
    const p = r.engine.world.player;
    const d = footDist(r, p.tile);
    expect(d).toBeGreaterThanOrEqual(1);
    expect(d).toBeLessThanOrEqual(2);
    expect(p.prayers.size).toBe(0);
    const at = p.tile;
    tick(r, [pk.walk(PLAYER_START.x, PLAYER_START.y), pk.pray('protect_from_magic')]);
    expect(r.engine.world.player.prayers.size).toBe(0);
    while (r.engine.world.tick < S + SPECIAL.stunUntil) tick(r, [pk.walk(PLAYER_START.x, PLAYER_START.y)]);
    expect(r.engine.world.player.tile).toEqual(at);
    tick(r, [pk.walk(PLAYER_START.x, PLAYER_START.y)]);
    expect(r.engine.world.player.tile).not.toEqual(at);
  });

  it('casts the blast S+8 and it lands S+12 for all but 5 hitpoints', () => {
    const r = start({ invincible: false });
    const S = toSpecial(r);
    const reps = run(r, SPECIAL.land + 2);
    const blast = hits(reps, LABEL.blast);
    expect(blast.map((h) => h.at)).toEqual([S + SPECIAL.land]);
    expect(blast[0]!.damage).toBe(99 - BLAST_LEAVES);
    expect(r.engine.world.player.skills.hitpoints.current).toBe(BLAST_LEAVES);
  });

  it('ignores attacks S..S+11, takes them from S+12 (820 t1774, 843 t1302)', () => {
    const r = start();
    const S = toSpecial(r);
    const c = r.inst().controller(r.boss())!;
    run(r, 5);
    expect(c.modifyIncoming!(r.boss(), { source: PLAYER, style: 'ranged', damage: 40 }, r.ctx())).toBe(0);
    run(r, S + 11 - r.engine.world.tick);
    expect(c.modifyIncoming!(r.boss(), { source: PLAYER, style: 'ranged', damage: 40 }, r.ctx())).toBe(0);
    run(r, 1);
    expect(r.engine.world.tick).toBe(S + 12);
    expect(c.modifyIncoming!(r.boss(), { source: PLAYER, style: 'ranged', damage: 40 }, r.ctx())).toBe(40);
  });
});

/** Seeds until each corner was picked first once. */
function firstCorner(seed: number): Run {
  const r = start({ boulders: false }, seed);
  const S = toSpecial(r);
  run(r, SPECIAL.walk - (r.engine.world.tick - S) + 1);
  return r;
}

describe('Vasa crystals', () => {
  const steps: { [C in Corner]: number } = { SW: 15, SE: 15, NW: 13, NE: 14 };
  it.each(CORNERS)('lights a crystal S+14 and walks to the %s dock one tile a tick on the recorded route; siphon 2 ticks after the last step', (corner) => {
    let r: Run | null = null;
    for (let seed = 1; seed < 200 && !r; seed++) {
      const t = firstCorner(seed);
      if (t.s().corner === corner) r = t;
    }
    expect(r).not.toBeNull();
    const S = r!.s().special;
    expect(logged(r!, `light ${corner}`)).toEqual([S + SPECIAL.walk]);
    const crystal = r!.engine.world.npcs.find((n) => n.spawn.npcId === NPC.crystal)!;
    expect(crystal.tile).toEqual(CRYSTALS[corner].tile);
    run(r!, 30);
    const arrive = logged(r!, 'arrive')[0]!;
    expect(arrive - (S + SPECIAL.walk) + 1).toBe(steps[corner]);
    expect(logged(r!, 'siphon')[0]).toBe(arrive + SIPHON_AFTER_ARRIVAL);
    expect(r!.boss().tile).toEqual(CRYSTALS[corner].dock);
    expect(r!.boss().spawn.npcId).toBe(NPC.healing);
  });

  it('each step sends the step sound twice, the second 5..9 cycles later (843 t1303-1314)', () => {
    const r = firstCorner(3);
    expect(r.s().phase).toBe('out');
    for (let i = 0; i < 6; i++) {
      tick(r);
      const steps = r.engine.snapshot().sounds.filter((x) => x.soundId === 3834).map((x) => x.startCycle).sort((a, b) => a - b);
      expect(steps.length).toBe(2);
      expect(steps[1]! - steps[0]!).toBeGreaterThanOrEqual(5);
      expect(steps[1]! - steps[0]!).toBeLessThanOrEqual(9);
    }
  });

  it(`a full siphon (${SIPHON_TICKS} ticks) heals 1% a pulse (33%), then he walks back and casts the special 2 ticks after reaching the middle`, () => {
    const r = firstCorner(3);
    run(r, 25);
    const sip = logged(r, 'siphon')[0]!;
    r.ctx().setNpcHp(r.boss(), 100);
    run(r, sip + SIPHON_TICKS - r.engine.world.tick + 1);
    expect(logged(r, 'full')).toEqual([`${sip + SIPHON_TICKS}`].map(Number));
    expect(r.boss().hp).toBe(199);
    expect(r.boss().spawn.npcId).toBe(NPC.walking);
    run(r, FULL.leave);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.crystal)).toBe(false);
    run(r, 25);
    const back = logged(r, 'centre')[0]!;
    expect(logged(r, 'special')[1]).toBe(back + BACK.special);
  });

  it('a broken crystal: walking form C+1, first step C+3, then a different crystal lights R+3 and he steps R+4', () => {
    const r = firstCorner(5);
    run(r, 25);
    const first = r.s().corner!;
    expect(r.s().phase).toBe('siphon');
    r.inst().practice!('killCrystal', r.ctx());
    const D = r.engine.world.tick;
    tick(r);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.crystal)).toBe(false);
    const C = D + 1;
    run(r, BROKEN.end);
    expect(r.boss().spawn.npcId).toBe(NPC.walking);
    const before = r.boss().tile;
    run(r, BROKEN.leave - BROKEN.end - 1);
    expect(r.boss().tile).toEqual(before);
    tick(r);
    expect(r.engine.world.tick).toBe(C + BROKEN.leave);
    expect(r.boss().tile).not.toEqual(before);
    run(r, 25);
    const R = logged(r, 'centre')[0]!;
    const lit = r.s().log.filter(([, w]) => w.startsWith('light'));
    expect(lit[1]![0]).toBe(R + BACK.light);
    expect(lit[1]![1]).not.toBe(`light ${first}`);
    expect(logged(r, 'special').length).toBe(1);
  });

  it('crystals take no ranged damage and a third of magic damage', () => {
    const r = firstCorner(1);
    const crystal = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.crystal)!;
    const c = r.inst().controller(crystal)!;
    expect(c.modifyIncoming!(crystal, { source: PLAYER, style: 'ranged', damage: 50 }, r.ctx())).toBe(0);
    expect(c.modifyIncoming!(crystal, { source: PLAYER, style: 'magic', damage: 30 }, r.ctx())).toBe(10);
    expect(c.modifyIncoming!(crystal, { source: PLAYER, style: 'melee', damage: 30 }, r.ctx())).toBe(30);
  });
});

describe('Vasa boulders and stomp', () => {
  it('throws on a 3-tick clock from S+14, at the tile you stood on; it lands 2 ticks later on the 3x3 around it', () => {
    // A seed whose first crystal is a southern one: he walks away from a player standing still north of the middle.
    let r = start();
    for (let seed = 1; seed < 100; seed++) {
      r = start({}, seed);
      toSpecial(r);
      run(r, SPECIAL.walk + 1 - (r.engine.world.tick - r.s().special));
      if (r.s().corner === 'SE' || r.s().corner === 'SW') break;
    }
    const S = r.s().special;
    const reps: TickReport[] = [];
    r.ctx().placePlayer(T(3311, 5303));
    for (let i = 0; i < 30; i++) reps.push(tick(r));
    const thrown = logged(r, 'boulder');
    expect(thrown.length).toBeGreaterThan(1);
    expect(thrown[0]).toBe(S + BOULDER.firstAfterSpecial);
    for (let i = 1; i < thrown.length; i++) expect((thrown[i]! - thrown[0]!) % BOULDER.every).toBe(0);
    const sip = logged(r, 'siphon')[0] ?? Infinity;
    for (const t of thrown) expect(t < sip).toBe(true);
    const placed = S + SPECIAL.walk + 1;
    const landed = hits(reps, LABEL.boulder).map((h) => h.at);
    for (const t of landed) expect(thrown).toContain(t - BOULDER.land);
    expect(landed.length).toBe(thrown.filter((t) => t > placed && t + BOULDER.land <= r.engine.world.tick).length);
  });

  it('misses a player who stood 2 tiles off the target at the start of the landing tick', () => {
    const r = start();
    const S = toSpecial(r);
    run(r, SPECIAL.walk - (r.engine.world.tick - S));
    r.ctx().placePlayer(T(r.s().pos.x + 2, r.s().pos.y + SIZE + 4));
    const reps = [tick(r)];
    const target = r.s().boulders[0]!.tile;
    r.ctx().placePlayer(T(target.x + 2, target.y));
    reps.push(...run(r, BOULDER.land));
    expect(hits(reps, LABEL.boulder)).toEqual([]);
  });

  it(`stomps ${STOMP.min}-${STOMP.max} every tick you stand under him, and throws no boulder at you there`, () => {
    const r = start();
    const S = toSpecial(r);
    run(r, SPECIAL.land + 2 - (r.engine.world.tick - S));
    const reps: TickReport[] = [];
    for (let i = 0; i < 6; i++) {
      r.ctx().placePlayer(T(r.s().pos.x + 2, r.s().pos.y + 2));
      reps.push(tick(r));
    }
    const st = hits(reps, LABEL.stomp);
    expect(st.length).toBe(6);
    for (const h of st) expect(h.damage).toBeLessThanOrEqual(STOMP.max);
    expect(hits(reps, LABEL.boulder)).toEqual([]);
  });
});

describe('Vasa full fights', () => {
  it('the twisted bow preset kills him', () => {
    const preset = vasaEncounter.info.presets[0]!;
    const r = start({}, 7, preset);
    r.ctx().placePlayer(NEAR);
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 3000 && status === 'running'; n++) {
      const attack = n % 3 === 0 && !r.engine.world.player.interaction && r.s().phase !== 'dormant' && r.s().phase !== 'waking';
      status = tick(r, attack ? [pk.attack(r.boss().index)] : []).status;
    }
    expect(status).toBe('won');
    expect(r.s().log.some(([, w]) => w === 'death')).toBe(true);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.walking || n.spawn.npcId === NPC.healing)).toBe(false);
  }, 60_000);

  it('standing in the boulders with Invincible off kills the player', () => {
    const r = start({ invincible: false });
    r.ctx().placePlayer(NEAR);
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 600 && status === 'running'; n++) status = tick(r).status;
    expect(status).toBe('lost');
  });
});

describe('Vasa asset manifest', () => {
  it('holds every npc, seq, spotanim, loc and sound the fight emits', () => {
    const m = vasaEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), locs = new Set<number>(), npcs = new Set<number>();
    for (const seed of [1, 2]) {
      const r = start({}, seed);
      r.ctx().placePlayer(NEAR);
      for (let i = 0; i < 400; i++) {
        if (i === 60) r.inst().practice!('killCrystal', r.ctx());
        if (i === 390) r.ctx().damageNpc(r.boss(), r.boss().hp, PLAYER);
        if (i > 20 && i < 300) r.ctx().placePlayer(T(r.s().pos.x + 2, r.s().pos.y + SIZE + 3));
        tick(r);
        const snap = r.engine.snapshot();
        for (const a of snap.actors) {
          // The player's own seqs (eat, block) are the engine's; the teleport seq is the fight's.
          if (a.actionSeq && (a.kind === 'npc' || a.actionSeq.seqId === PLAYER_TELE_SEQ)) seqs.add(a.actionSeq.seqId);
          for (const s of a.spotAnims) spots.add(s.spotAnimId);
        }
        for (const p of snap.projectiles) spots.add(p.spotAnimId);
        for (const a of snap.mapAnims) spots.add(a.spotAnimId);
        for (const s of snap.sounds) sounds.add(s.soundId);
        for (const l of snap.locs ?? []) locs.add(l.id);
        for (const n of r.engine.world.npcs) npcs.add(n.spawn.npcId);
      }
    }
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seqs) if (id > 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    // The engine's own hit sounds (511, 518-521) and seq frame sounds are not the encounter's.
    for (const id of sounds) if (![511, 518, 519, 520, 521].includes(id)) expect(m.sounds, `sound ${id}`).toContain(id);
    for (const id of locs) expect(m.locs, `loc ${id}`).toContain(id);
    expect(seqs.has(SEQ.cast) && seqs.has(SEQ.blast) && seqs.has(SEQ.siphon)).toBe(true);
    expect(spots.size).toBeGreaterThanOrEqual(4);
    for (const id of vasaEncounter.info.showcase!.seqs) expect(Object.values(SEQ)).toContain(id);
  });
});
