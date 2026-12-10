// The Shellbane Gryphon on the real engine over the cave floor (docs/bosses/shellbane-gryphon.md): each timing of
// data.ts pinned against the recording or the wiki, a kill with each preset, a death with Invincible off.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport, type WorldSnapshot } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOSS_START, CORRODE_END, CORRODE_TICKS, DESPAWN_AFTER_DEATH, FIRST_ATTACK, MAX_HIT, MESSAGES, NPC_ID, PLANE, PLAYER_START,
  RANGED, ROOM, SEQ, SIZE, SOUND, SPIT, SPOT, STUN_SPOT, WHIRL, WHIRL_TICK, corrodeDamage, spitSplash, whirlLoc,
} from './data';
import { createFight, type GryphonInstance } from './fight';
import { shellbaneGryphonEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const PLAYER = { kind: 'player', pid: 0 } as const;

/** The cave floor as a rectangle (region 12682 plane 0); everything else blocked. */
function cave(walls: readonly Tile[] = []) {
  const m = createCollisionMap(3136, 8832, 64, 64);
  for (let y = 8832; y < 8896; y++) {
    for (let x = 3136; x < 3200; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  for (const w of walls) m.add(w.x, w.y, PLANE, Collision.Object);
  return m;
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout({ quickPrayers: ['protect_from_melee'] }), walls: readonly Tile[] = []) {
  let inst!: GryphonInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...shellbaneGryphonEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, quickPrayersOn: true, ...options }, loadout: lo, collision: cave(walls), items: createItemTables(),
    assets: NO_ASSETS, seed,
  });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsBy = (rs: readonly TickReport[], label: string): Hit[] =>
  rs.flatMap((x) => x.events).filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
const tickOf = (rs: readonly TickReport[], e: CombatEvent) => rs.find((x) => x.events.includes(e))!.tick;

/** Player west of the boss, in melee reach, the boss already there. */
function beside(r: Run, tile: Tile = T(BOSS_START.x - 1, BOSS_START.y + 1)) {
  r.ctx().placePlayer(tile);
}

describe('Shellbane Gryphon: spawn (data.ts)', () => {
  it('the player enters at the west end, the 4x4 gryphon with 400 hp facing west', () => {
    const r = start();
    const boss = r.s().boss;
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(boss.tile).toEqual(BOSS_START);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.combatLevel]).toEqual([SIZE, 400, NPC_ID, 235]);
    expect([boss.spawn.standSeq, boss.spawn.walkSeq]).toEqual([12548, 12550]);
  });

  it('walks into melee reach and attacks first FIRST_ATTACK ticks after the spawn when already there', () => {
    const r = start({ specials: false });
    beside(r);
    runN(r, 20);
    expect(r.s().attacks[0]!.tick).toBe(FIRST_ATTACK);
    const r2 = start({ specials: false });
    runN(r2, 30);
    expect(r2.engine.world.inMeleeRange({ ...r2.s().boss.tile, size: SIZE }, { ...r2.engine.world.player.tile, size: 1 })).toBe(true);
    expect(r2.s().attacks.length).toBeGreaterThan(0);
  });
});

describe('Shellbane Gryphon: attacks', () => {
  it('attacks every 5 ticks, specials included, with a special every 6..9 attacks', () => {
    const r = start();
    beside(r);
    runN(r, 600);
    const a = r.s().attacks;
    expect(a.length).toBeGreaterThan(100);
    for (let i = 1; i < a.length; i++) {
      // A heavy player's knockback holds his next attack until the stun ends.
      if (a[i - 1]!.kind === 'knockback') continue;
      expect(a[i]!.tick - a[i - 1]!.tick).toBe(ATTACK_SPEED);
    }
    const specials = a.map((x, i) => [x.kind, i] as const).filter(([k]) => k === 'spit' || k === 'whirlwind' || k === 'knockback').map(([, i]) => i);
    expect(specials[0]).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < specials.length; i++) {
      expect(specials[i]! - specials[i - 1]!).toBeGreaterThanOrEqual(6);
      expect(specials[i]! - specials[i - 1]!).toBeLessThanOrEqual(9);
    }
    const normal = a.filter((x) => x.kind === 'melee' || x.kind === 'ranged');
    const share = normal.filter((x) => x.kind === 'ranged').length / normal.length;
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.22);
  });

  it('steps back into reach and swings on that same tick (recorded t49: step north-east + melee)', () => {
    const r = start({ specials: false });
    beside(r);
    runN(r, FIRST_ATTACK + ATTACK_SPEED - 1);
    expect(r.s().attacks.map((x) => x.tick)).toEqual([FIRST_ATTACK]);
    r.ctx().placePlayer(T(BOSS_START.x - 2, BOSS_START.y + 1));
    runN(r, 1);
    expect(r.s().boss.tile.x).toBe(BOSS_START.x - 1);
    expect(r.s().attacks.map((x) => x.tick)).toEqual([FIRST_ATTACK, FIRST_ATTACK + ATTACK_SPEED]);
  });

  it('no attack while the player stands under him (recorded t48, t59)', () => {
    const r = start({ specials: false });
    beside(r);
    runN(r, FIRST_ATTACK);
    r.ctx().placePlayer(T(BOSS_START.x + 1, BOSS_START.y + 1));
    runN(r, 3 * ATTACK_SPEED);
    expect(r.s().attacks.map((x) => x.tick)).toEqual([FIRST_ATTACK]);
  });

  it('blocked from stepping closer, he uses ranged on his 5-tick clock from where he stands', () => {
    const wall = Array.from({ length: ROOM.y1 - ROOM.y0 + 1 }, (_, i) => T(BOSS_START.x - 2, ROOM.y0 + i));
    const r = start({ specials: false }, 1, undefined, wall);
    r.ctx().placePlayer(T(BOSS_START.x - 3, BOSS_START.y + 1));
    const rs = runN(r, 40);
    const a = r.s().attacks;
    expect(a.length).toBeGreaterThan(5);
    expect(a.every((x) => x.kind === 'ranged')).toBe(true);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(ATTACK_SPEED);
    expect(hitsBy(rs, 'Gryphon ranged').length).toBeGreaterThan(4);
  });

  it('melee lands on the attack tick; with the tortugan shield Protect from Melee stops all of it', () => {
    const r = start({ specials: false });
    beside(r);
    const rs = runN(r, 200);
    const melee = r.s().attacks.filter((x) => x.kind === 'melee');
    const hits = hitsBy(rs, 'Gryphon melee');
    expect(hits.length).toBe(melee.length);
    for (const h of hits) expect(melee.some((m) => m.tick === tickOf(rs, h))).toBe(true);
    expect(hits.every((h) => h.damage === 0 && h.prayed === 'protect_from_melee')).toBe(true);
  });

  it('without the shield the melee gets through Protect from Melee, up to 22, with the warning', () => {
    const r = start({ specials: false, tortuganShield: false });
    beside(r);
    const rs = runN(r, 300);
    const d = hitsBy(rs, 'Gryphon melee').map((h) => h.damage);
    expect(Math.max(...d)).toBeGreaterThan(0);
    expect(Math.max(...d)).toBeLessThanOrEqual(MAX_HIT.melee);
    expect(r.s().noShieldWarned).toBe(true);
  });

  it('ranged: projectile 34 -> 60 cycles, the hit 2 ticks after the seq, up to 22, through melee prayer', () => {
    const r = start({ specials: false });
    beside(r);
    let proj: WorldSnapshot['projectiles'][number] | undefined;
    const rs: TickReport[] = [];
    for (let i = 0; i < 400; i++) {
      r.heal();
      rs.push(r.engine.runTick([]));
      proj ??= r.engine.snapshot().projectiles.find((p) => p.spotAnimId === SPOT.rangedProjectile);
    }
    const ranged = r.s().attacks.filter((x) => x.kind === 'ranged');
    const hits = hitsBy(rs, 'Gryphon ranged');
    expect(ranged.length).toBeGreaterThan(3);
    expect(hits.map((h) => tickOf(rs, h)).slice(0, ranged.length - 1)).toEqual(ranged.map((x) => x.tick + RANGED.hitDelay).slice(0, ranged.length - 1));
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.ranged);
    expect(proj).toBeDefined();
    expect(proj!.endCycle - proj!.startCycle).toBe(RANGED.end - RANGED.start);
  });
});

describe('Shellbane Gryphon: corrosive spit', () => {
  it('lands 5 ticks after the seq on the tile the player stood on at +2; standing there corrodes 6 times over 32 ticks', () => {
    const r = start({ specials: false }, 1, loadout({ quickPrayers: ['protect_from_melee'], equipment: { weapon: { id: 4151, qty: 1 } } }));
    beside(r);
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('spit', r.ctx());
    const rs = runN(r, 60);
    const spit = r.s().attacks.find((x) => x.kind === 'spit')!;
    expect(spit.tick).toBe(FIRST_ATTACK);
    const hits = hitsBy(rs, 'Corrosion');
    expect(hits.map((h) => tickOf(rs, h) - spit.tick - SPIT.land)).toEqual([...CORRODE_TICKS]);
    // A whip alone: no ranged defence, the top of the wiki's 3..12.
    expect(hits.map((h) => h.damage)).toEqual(CORRODE_TICKS.map(() => 12));
    expect(r.s().corrodeFrom).toBe(-1);
    expect(CORRODE_END).toBe(32);
  });

  it('corrosion hits fall with ranged defence to 3 from ~125 up (wiki; 24 of 24 recorded hits 3)', () => {
    expect(corrodeDamage(-20)).toBe(12);
    expect(corrodeDamage(0)).toBe(12);
    expect(corrodeDamage(62)).toBe(8);
    expect(corrodeDamage(125)).toBe(3);
    expect(corrodeDamage(260)).toBe(3);
  });

  it('a step off the tile before it lands dodges it', () => {
    const r = start({ specials: false });
    const from = T(BOSS_START.x - 1, BOSS_START.y + 1);
    beside(r, from);
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('spit', r.ctx());
    runN(r, 1 + SPIT.launch);
    r.ctx().placePlayer(T(from.x, from.y + 1));
    const sounds: { tick: number; id: number }[] = [];
    const rs: TickReport[] = [];
    for (let i = 0; i < 40; i++) {
      r.heal();
      rs.push(r.engine.runTick([]));
      for (const so of r.engine.snapshot().sounds) sounds.push({ tick: r.engine.world.tick, id: so.soundId });
    }
    expect(hitsBy(rs, 'Corrosion')).toEqual([]);
    // The landing sound plays on the spit's tile even when dodged [REC 6 of 6].
    expect(sounds.filter((x) => x.id === SOUND.spitLand).map((x) => x.tick)).toEqual([FIRST_ATTACK + SPIT.land]);
  });

  it('nothing worn: the corrosion stops at the next hit', () => {
    const r = start({ specials: false }, 1, loadout({ quickPrayers: ['protect_from_melee'], equipment: { weapon: { id: 4151, qty: 1 } } }));
    beside(r);
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('spit', r.ctx());
    runN(r, 1 + SPIT.land + 1);
    expect(r.s().corrodeFrom).toBeGreaterThan(0);
    // The test strips the gear in place: the engine has no unequip-all packet for a test.
    delete (r.engine.world.player.equipment as Record<string, unknown>).weapon;
    const rs = runN(r, 40);
    expect(hitsBy(rs, 'Corrosion')).toEqual([]);
    expect(r.s().corrodeFrom).toBe(-1);
  });

  it('the splash points from the tile to the boss (recorded 5 of 5)', () => {
    expect(spitSplash(T(3176, 8879), T(3173, 8875))).toBe(SPOT.spitSW);
    expect(spitSplash(T(3177, 8874), T(3178, 8874))).toBe(SPOT.spitNE);
    expect(spitSplash(T(3179, 8874), T(3178, 8875))).toBe(SPOT.spitN);
    expect(spitSplash(T(3176, 8875), T(3177, 8874))).toBe(SPOT.spitE);
    expect(spitSplash(T(3181, 8873), T(3179, 8874))).toBe(SPOT.spitN);
  });
});

describe('Shellbane Gryphon: whirlwinds', () => {
  const locsAt = (r: Run) => r.engine.snapshot().locs ?? [];

  it('five form 3 ticks apart from +2 at the player; standing still stacks one to strength 5', () => {
    const r = start({ specials: false });
    const tile = T(BOSS_START.x - 1, BOSS_START.y + 1);
    beside(r, tile);
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('whirlwind', r.ctx());
    const seen: number[][] = [];
    for (let i = 0; i < WHIRL.first + 4 * WHIRL.every + 1; i++) {
      runN(r, 1);
      seen.push(locsAt(r).map((l) => l.id));
    }
    const t0 = r.s().attacks.find((x) => x.kind === 'whirlwind')!.tick;
    expect(t0).toBe(FIRST_ATTACK);
    // Index i is tick FIRST_ATTACK + i.
    expect(seen[WHIRL.first - 1]).toEqual([]);
    expect(seen[WHIRL.first]).toEqual([whirlLoc(1, false)]);
    expect(seen[WHIRL.first + WHIRL.every]).toEqual([whirlLoc(2, false)]);
    expect(seen.at(-1)).toEqual([whirlLoc(5, false)]);
    expect(r.s().whirlwinds.map((w) => w.strength)).toEqual([5]);
  });

  it('moving every form makes five strength-1 whirlwinds; they turn active 6 ticks after the last and hurt each tick', () => {
    const r = start({ specials: false });
    beside(r, T(BOSS_START.x - 1, BOSS_START.y));
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('whirlwind', r.ctx());
    runN(r, 1);
    const t0 = r.engine.world.tick;
    for (let k = 0; k < WHIRL.count; k++) {
      runN(r, WHIRL.first + k * WHIRL.every - (r.engine.world.tick - t0) - 1);
      r.ctx().placePlayer(T(BOSS_START.x - 1, BOSS_START.y + k));
      runN(r, 1);
    }
    expect(r.s().whirlwinds.map((w) => w.strength)).toEqual([1, 1, 1, 1, 1]);
    const last = t0 + WHIRL.first + (WHIRL.count - 1) * WHIRL.every;
    expect(r.s().activateAt).toBe(last + WHIRL.activateAfter);
    runN(r, r.s().activateAt - r.engine.world.tick);
    expect(locsAt(r).every((l) => l.id === whirlLoc(1, true))).toBe(true);
    // Stand on one for 5 ticks: one hit a tick of 2..3.
    const rs = runN(r, 5);
    const h = hitsBy(rs, 'Whirlwind');
    expect(h.length).toBe(5);
    expect(h.every((x) => x.damage >= WHIRL_TICK[0]![0] && x.damage <= WHIRL_TICK[0]![1])).toBe(true);
  });

  it('bursts 25 ticks after turning active; strength 5 reaches the whole cave', () => {
    const r = start({ specials: false });
    beside(r);
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('whirlwind', r.ctx());
    runN(r, 1 + WHIRL.first + 4 * WHIRL.every + 1);
    const burstAt = r.s().burstAt;
    expect(burstAt - r.s().activateAt).toBe(WHIRL.burstAfter);
    r.ctx().placePlayer(T(ROOM.x0, ROOM.y0));
    const rs = runN(r, burstAt - r.engine.world.tick);
    expect(r.engine.world.tick).toBe(burstAt);
    const b = hitsBy(rs, 'Whirlwind burst');
    expect(b.length).toBe(1);
    expect(b[0]!.damage).toBeGreaterThanOrEqual(50);
    expect(b[0]!.damage).toBeLessThanOrEqual(70);
    expect(JSON.stringify(r.engine.snapshot().chat)).toContain(MESSAGES.burst);
    expect(r.s().whirlwinds).toEqual([]);
  });
});

describe('Shellbane Gryphon: knockback (wiki)', () => {
  it('light: thrown back from him and hit for up to 30', () => {
    const r = start({ specials: false, heavyGear: false });
    const from = T(BOSS_START.x - 1, BOSS_START.y + 1);
    beside(r, from);
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('knockback', r.ctx());
    const moves: [Tile, number, number, number | undefined][] = [];
    const real = r.ctx().forceMovePlayer.bind(r.ctx());
    r.ctx().forceMovePlayer = (t, d, dur, o) => (moves.push([t, d, dur, o?.lockUntil]), real(t, d, dur, o));
    const rs = runN(r, 1);
    expect(r.engine.world.player.tile).toEqual(T(from.x - 2, from.y));
    // A slide over one tick, no stun after it (wiki: the player can attack again at once).
    expect(moves).toEqual([[T(from.x - 2, from.y), 0, 30, FIRST_ATTACK]]);
    const h = hitsBy(rs, 'Gryphon knockback');
    expect(h.length).toBe(1);
    expect(h[0]!.damage).toBeLessThanOrEqual(MAX_HIT.knockback);
  });

  it('heavy: the stun birds play over his head as the knockback starts (wiki video)', () => {
    const r = start({ specials: false });
    beside(r);
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('knockback', r.ctx());
    runN(r, 1);
    const me = r.engine.snapshot().actors.find((a) => a.kind === 'npc' && a.npcId === NPC_ID)!;
    expect(me.spotAnims.map((x) => [x.spotAnimId, x.height])).toContainEqual([STUN_SPOT.id, STUN_SPOT.height]);
  });

  it('heavy: an attack inside the 2-tick stun shoves him back and nothing hits; no attack and he strikes anyway', () => {
    const a = start({ specials: false });
    beside(a);
    runN(a, FIRST_ATTACK - 1);
    a.inst().practice!('knockback', a.ctx());
    runN(a, 1);
    expect(a.s().stun).not.toBeNull();
    a.inst().onPlayerAttack!(a.s().boss, a.ctx());
    // Shoved a tile away from the player (he walks back into reach after).
    expect(a.s().boss.tile.x).toBe(BOSS_START.x + 1);
    const ra = runN(a, 4);
    expect(hitsBy(ra, 'Gryphon knockback')).toEqual([]);

    const b = start({ specials: false });
    beside(b);
    runN(b, FIRST_ATTACK - 1);
    b.inst().practice!('knockback', b.ctx());
    const rb = runN(b, 4);
    const h = hitsBy(rb, 'Gryphon knockback');
    expect(h.length).toBe(1);
    expect(tickOf(rb, h[0]!)).toBe(FIRST_ATTACK + 2);
  });
});

describe('Shellbane Gryphon: death and assets', () => {
  it('plays 12557 and is gone 5 ticks later; the run is won and the whirlwinds go with him', () => {
    const r = start({ specials: false });
    beside(r);
    runN(r, FIRST_ATTACK - 1);
    r.inst().practice!('whirlwind', r.ctx());
    runN(r, 4);
    r.ctx().damageNpc(r.s().boss, 999, PLAYER);
    const rs = runN(r, DESPAWN_AFTER_DEATH + 1);
    const died = r.s().deathTick;
    expect(died).toBeGreaterThan(0);
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH)!.status).toBe('won');
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH - 1)!.status).toBe('running');
    expect(r.s().whirlwinds).toEqual([]);
    expect(SEQ.death).toBe(12557);
  });

  it('Invincible off: a strength-5 burst and the whirlwind ticks kill a player who stands still', () => {
    const r = start({ specials: false, invincible: false });
    beside(r);
    runN(r, FIRST_ATTACK - 1, undefined, false);
    r.inst().practice!('whirlwind', r.ctx());
    const rs = runN(r, 80, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });

  it('is listed as finished', () => {
    expect(shellbaneGryphonEncounter.info.tags).toContain('Available');
    expect(shellbaneGryphonEncounter.info.tags).not.toContain('Unfinished');
  });

  it('the manifest holds every npc, seq, spotanim, loc and encounter sound a fight emits', () => {
    const m = shellbaneGryphonEncounter.assets({});
    const seen = { npcs: new Set<number>(), seqs: new Set<number>(), spots: new Set<number>(), locs: new Set<number>(), sounds: new Set<number>() };
    const take = (s: WorldSnapshot): void => {
      for (const a of s.actors) {
        for (const sp of a.spotAnims) seen.spots.add(sp.spotAnimId);
        if (a.kind !== 'npc') continue;
        seen.npcs.add(a.npcId!);
        seen.seqs.add(a.baseSeq);
        if (a.actionSeq) seen.seqs.add(a.actionSeq.seqId);
      }
      for (const p of s.projectiles) seen.spots.add(p.spotAnimId);
      for (const a of s.mapAnims) seen.spots.add(a.spotAnimId);
      for (const l of s.locs ?? []) {
        seen.locs.add(l.id);
        if (l.seq) seen.seqs.add(l.seq.seqId);
      }
      for (const so of s.sounds) seen.sounds.add(so.soundId);
    };
    for (const special of ['whirlwind', 'spit', 'knockback', 'ranged'] as const) {
      const r = start({ heavyGear: special !== 'knockback' });
      beside(r);
      runN(r, FIRST_ATTACK - 1);
      r.inst().practice!(special, r.ctx());
      for (let i = 0; i < 80; i++) {
        runN(r, 1);
        take(r.engine.snapshot());
      }
      r.ctx().damageNpc(r.s().boss, r.s().boss.hp, PLAYER);
      for (let i = 0; i < DESPAWN_AFTER_DEATH + 1; i++) {
        runN(r, 1);
        take(r.engine.snapshot());
      }
    }
    const has = (list: readonly number[] | undefined, id: number) => (list ?? []).includes(id);
    for (const id of seen.npcs) expect(has(m.npcs, id), `npc ${id}`).toBe(true);
    for (const id of seen.seqs) if (id >= 0 && id !== 808 && id !== 819 && id !== 824) expect(has(m.seqs, id) || id < 12000, `seq ${id}`).toBe(true);
    for (const id of seen.spots) expect(has(m.spotAnims, id), `spot ${id}`).toBe(true);
    for (const id of seen.locs) expect(has(m.locs, id), `loc ${id}`).toBe(true);
    // The engine's own hit sounds (511, 518..521) and the player's weapon sounds are not the encounter's.
    for (const id of seen.sounds) if (id > 3000) expect(has(m.sounds, id), `sound ${id}`).toBe(true);
    expect(seen.locs.size).toBeGreaterThan(1);
    expect(seen.spots.has(SPOT.spitProjectile)).toBe(true);
  });
});

describe('Shellbane Gryphon: a full kill with each preset', () => {
  for (const preset of shellbaneGryphonEncounter.info.presets) {
    it(`${preset.name}: the player attacks until it dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 4151, qty: 1 } } });
      const boss = r.s().boss;
      let pt = 0;
      const rs = runN(r, 900, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: boss.index, op: 2 }]);
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});
