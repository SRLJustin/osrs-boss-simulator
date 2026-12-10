// The Giant Mole on the real engine over an open map of the lair's two squares (docs/bosses/giant-mole.md): each
// number of data.ts pinned, a kill with each preset and a death. Recorded ticks cite
// replays/bosses/OSRS-GiantMole-1.bin ("R t<tick>").

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, NpcController, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AREA_SOUND, ATTACK_SPEED, BABY_TILES, BURROW_MAX_HP, BURROW_MIN_HP, DARK, DARK_TEXT, DESPAWN_AFTER_DEATH, MAX_HIT, MOLE_START, NPC, PLAYER_START,
  RETALIATION_DELAY, SEQ, SOUND, SPOT, SURFACE_MIN_DISTANCE, SURFACE_SPOTS, burrowWindow,
} from './data';
import { createFight, type MoleInstance } from './fight';
import { giantMoleEncounter } from '.';

const PLAYER = { kind: 'player', pid: 0 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Regions 6992 + 6993 with no walls: every spot and start tile is walkable in the cache map (docs 2). */
const lair = () => createCollisionMap(1728, 5120, 64, 128);

function start(options: EncounterOptions = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: MoleInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...giantMoleEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: lair(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state, mole: inst.state.mole };
}
type Run = ReturnType<typeof start>;

const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const swipes = (rs: readonly TickReport[]) =>
  rs.flatMap((x) => x.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.label === 'Giant Mole swipe').map((e) => ({ ...e, at: x.tick })));
/** A 0 from the player: what any hit does to her rules (damageNpc skips modifyIncoming, like a melee hit). */
const poke = (r: Run, amount = 0) => r.ctx().damageNpc(r.mole, amount, PLAYER);
/** Stand on her west side. */
const beside = (r: Run) => r.ctx().placePlayer(T(r.mole.tile.x - 1, r.mole.tile.y + 1));
const moleSeq = (r: Run) => r.engine.snapshot().actors.find((a) => a.key === r.mole.key)?.actionSeq?.seqId;

describe('Giant Mole: spawn (data.ts)', () => {
  it('stands 3x3 on her recorded spawn with 200 hp, the player 6 tiles south, 15 baby moles', () => {
    const r = start();
    expect(r.mole.tile).toEqual(MOLE_START);
    expect(MOLE_START).toEqual(T(1759, 5189));
    expect([r.mole.spawn.size, r.mole.maxHp, r.mole.spawn.npcId, r.mole.spawn.combatLevel]).toEqual([3, 200, 5779, 230]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.s().babies.length).toBe(BABY_TILES.length);
    expect(BABY_TILES.length).toBe(15);
    expect(start({ babyMoles: false }).engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.mole]);
  });

  it('is not aggressive: stands still and never swipes until a hit lands (W, R t162-169)', () => {
    const r = start({ babyMoles: false });
    beside(r);
    const rs = run(r, 40);
    expect(swipes(rs)).toEqual([]);
    expect(r.mole.tile).toEqual(MOLE_START);
  });
});

describe('Giant Mole: melee (W Giant_Mole, R)', () => {
  it('a hit makes her swipe RETALIATION_DELAY ticks later, then every 4 ticks; each lands on its own tick, max 21 crush', () => {
    const r = start({ babyMoles: false });
    beside(r);
    tick(r);
    const t0 = r.engine.world.tick;
    poke(r);
    const rs = run(r, 200);
    const at = r.s().attacks;
    expect(at[0]).toBe(t0 + RETALIATION_DELAY);
    expect(RETALIATION_DELAY).toBe(2);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBe(ATTACK_SPEED);
    const sw = swipes(rs);
    expect(sw.map((h) => h.at)).toEqual(at);
    expect(Math.max(...sw.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT);
    expect(Math.max(...sw.map((h) => h.damage))).toBeGreaterThan(10);
  });

  it('Protect from Melee blocks every swipe', () => {
    const r = start({ babyMoles: false });
    beside(r);
    tick(r, [{ t: 0, frameId: 0, kind: 'prayer', prayer: 'protect_from_melee' }]);
    poke(r);
    const sw = swipes(run(r, 100));
    expect(sw.length).toBeGreaterThan(10);
    expect(sw.every((h) => h.damage === 0)).toBe(true);
  });

  it('walks to the player and swipes on the tick she steps into reach (R t133, t176)', () => {
    const r = start({ babyMoles: false });
    r.ctx().placePlayer(T(MOLE_START.x + 1, MOLE_START.y - 6));
    tick(r);
    poke(r);
    for (let i = 0; i < 20 && r.s().attacks.length === 0; i++) tick(r);
    // The swipe tick is a step tick: she walked into reach and swung at once.
    expect(r.s().attacks[0]).toBe(r.engine.world.tick);
    expect(r.mole.prevTile).not.toEqual(r.mole.tile);
    expect(r.engine.world.inMeleeRange({ ...r.mole.tile, size: 3 }, { ...r.engine.world.player.tile, size: 1 })).toBe(true);
  });
});

describe('Giant Mole: burrow (W, R 11 burrows)', () => {
  it('the window is 10 < hp <= 100 after the hit', () => {
    expect([burrowWindow(101), burrowWindow(100), burrowWindow(11), burrowWindow(10)]).toEqual([false, true, true, false]);
    expect([BURROW_MAX_HP, BURROW_MIN_HP]).toEqual([100, 10]);
  });

  it('above half health and at 10 or less she never digs', () => {
    for (const hp of [150, 10]) {
      const r = start({ babyMoles: false });
      beside(r);
      r.ctx().setNpcHp(r.mole, hp);
      for (let i = 0; i < 100; i++) {
        poke(r);
        tick(r);
      }
      expect(r.s().burrows).toEqual([]);
    }
  });

  it('in the window about 1 hit in 4 sets it off; she digs the tick after, unattackable, and is up 2 ticks later on a spot 10+ away', () => {
    const r = start({ babyMoles: false });
    r.ctx().setNpcHp(r.mole, 90);
    let tries = 0;
    for (let i = 0; i < 800; i++) {
      const s = r.s();
      if (s.burrowAt < 0 && s.surfaceAt < 0) {
        beside(r);
        tries++;
        const hitTick = r.engine.world.tick + 1;
        poke(r);
        if (s.burrowAt >= 0) {
          expect(s.burrowAt).toBe(r.engine.world.tick + 1);
          const from = r.mole.tile;
          tick(r);
          expect(r.engine.world.tick).toBe(hitTick);
          expect(moleSeq(r)).toBe(SEQ.burrowDown);
          const snap = r.engine.snapshot();
          const now = <T extends { readonly startCycle: number }>(xs: readonly T[]) => xs.filter((x) => x.startCycle >= snap.cycleBase);
          expect(now(snap.mapAnims).filter((a) => a.spotAnimId === SPOT.mudCloud).length).toBe(8);
          expect(now(snap.mapAnims).filter((a) => a.spotAnimId === SPOT.hole).length).toBe(1);
          expect(now(snap.projectiles).filter((p) => p.spotAnimId === SPOT.mudSplat).length).toBe(4);
          expect(now(snap.sounds).some((x) => x.soundId === AREA_SOUND.burrow && x.range === 10)).toBe(true);
          expect(r.s().engaged).toBe(false);
          tick(r);
          expect(r.mole.tile).toEqual(from);
          tick(r);
          const to = r.mole.tile;
          expect(SURFACE_SPOTS).toContainEqual(to);
          expect(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y))).toBeGreaterThanOrEqual(SURFACE_MIN_DISTANCE);
          expect(moleSeq(r)).toBe(SEQ.burrowUp);
          expect(r.engine.snapshot().mapAnims.some((a) => a.spotAnimId === SPOT.holeUp && a.tile.x === to.x + 1 && a.tile.y === to.y + 1)).toBe(true);
          continue;
        }
      }
      tick(r);
    }
    const rate = r.s().burrows.length / tries;
    expect(rate).toBeGreaterThan(0.17);
    expect(rate).toBeLessThan(0.33);
    expect(r.mole.hp).toBe(90);
  });

  it('poison never sets it off; the Burrowing option off keeps her up', () => {
    const r = start({ babyMoles: false });
    r.ctx().setNpcHp(r.mole, 90);
    const c: NpcController = r.inst().controller(r.mole)!;
    for (let i = 0; i < 60; i++) {
      c.modifyIncoming!(r.mole, { source: PLAYER, style: 'typeless', damage: 0 }, r.ctx());
      c.onHit!(r.mole, 0, 90, r.ctx(), PLAYER);
    }
    expect(r.s().burrowAt).toBe(-1);
    const off = start({ babyMoles: false, burrow: false });
    off.ctx().setNpcHp(off.mole, 90);
    for (let i = 0; i < 60; i++) {
      poke(off);
      tick(off);
    }
    expect(off.s().burrows).toEqual([]);
  });

  it('after coming up she wanders until hit, then chases again', () => {
    const r = start({ babyMoles: false });
    r.inst().practice!('burrow', r.ctx());
    run(r, 3);
    const up = r.mole.tile;
    run(r, 40);
    expect(r.mole.tile).not.toEqual(up);
    expect(r.s().attacks).toEqual([]);
    beside(r);
    poke(r);
    run(r, 10);
    expect(r.s().attacks.length).toBeGreaterThan(0);
  });
});

describe('Giant Mole: the light (W Giant_Mole, Darkness, Light_source)', () => {
  /** Burrow beside her until the mud reaches the screen. */
  function splatted(options: EncounterOptions): Run {
    for (let seed = 1; seed < 60; seed++) {
      const r = start({ babyMoles: false, ...options }, seed);
      beside(r);
      r.inst().practice!('burrow', r.ctx());
      tick(r);
      if (r.s().burrows[0]?.splat) {
        expect(r.engine.snapshot().sounds.some((x) => x.soundId === SOUND.splat)).toBe(true);
        return r;
      }
    }
    throw new Error('no splat in 60 seeds');
  }

  it('a covered light stays lit through the mud', () => {
    const r = splatted({});
    expect(r.s().darkSince).toBe(-1);
  });

  it('an open light goes out: no attacks, the warning at 15 ticks, then the insects bite 1 a tick unblocked', () => {
    const r = splatted({ light: 'Open' });
    const out = r.s().darkSince;
    expect(out).toBe(r.engine.world.tick);
    expect(r.engine.snapshot().chat.some((l) => l.text === DARK_TEXT.out)).toBe(true);
    run(r, 3);
    tick(r, [{ t: 0, frameId: 0, kind: 'opnpc', index: r.mole.index, op: 2 }]);
    expect(r.engine.world.player.interaction).toBeNull();
    expect(r.engine.snapshot().chat.some((l) => l.text === DARK_TEXT.noAttack)).toBe(true);
    const chat: string[] = [];
    const rs = Array.from({ length: DARK.swarmAfter + 5 }, () => {
      const rep = tick(r);
      chat.push(...r.engine.snapshot().chat.filter((l) => l.tick === rep.tick).map((l) => l.text));
      return rep;
    });
    expect(chat).toContain(DARK_TEXT.warn);
    expect(chat).toContain(DARK_TEXT.swarm);
    const bites = rs.flatMap((x) => x.events.filter((e) => e.kind === 'hit' && e.label === 'Biting insects').map(() => x.tick));
    expect(bites[0]).toBe(out + DARK.swarmAfter);
    expect(bites.length).toBe(rs.at(-1)!.tick - (out + DARK.swarmAfter) + 1);
    r.inst().practice!('relight', r.ctx());
    const after = run(r, 5).flatMap((x) => x.events.filter((e) => e.kind === 'hit' && e.label === 'Biting insects'));
    expect(after).toEqual([]);
  });

  it('the mud reaches only a player within 1 tile of her', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = start({ babyMoles: false, light: 'Open' }, seed);
      r.ctx().placePlayer(T(r.mole.tile.x - 2, r.mole.tile.y));
      r.inst().practice!('burrow', r.ctx());
      tick(r);
      expect(r.s().burrows[0]!.splat).toBe(false);
    }
  });
});

describe('Giant Mole: death', () => {
  it('plays 3310 with synth 1645 and is gone 2 ticks later: the run is won', () => {
    const r = start({ babyMoles: false });
    beside(r);
    tick(r);
    poke(r, 999);
    const died = r.s().deathTick;
    expect(died).toBe(r.engine.world.tick);
    const rs = run(r, DESPAWN_AFTER_DEATH + 1);
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH)!.status).toBe('won');
    expect(rs.find((x) => x.tick < died + DESPAWN_AFTER_DEATH)!.status).toBe('running');
    expect(r.engine.world.npcs.find((n) => n.index === r.mole.index)).toBeUndefined();
  });
});

describe('Giant Mole: full fights', () => {
  for (const preset of giantMoleEncounter.info.presets) {
    it(`${preset.name}: attacks her down through her burrows to the kill`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; the cache rows of the other weapons are checked with SIM_NET (items.test.ts).
      const w = preset.equipment.weapon!.id;
      const lo = createItemTables().combat(w) !== undefined ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 4151, qty: 1 } } };
      const seen = { seqs: new Set<number>(), spots: new Set<number>(), sounds: new Set<number>() };
      let burrows = 0;
      // A fast setup can kill her before a burrow comes up: run seeds until one fight has dug at least twice.
      for (let seed = 1; seed <= 12 && burrows < 2; seed++) {
        const r = start({ quickPrayersOn: true }, seed, lo);
        let pt = 0;
        let won = false;
        for (let i = 0; i < 3000 && !won; i++) {
          const rep = tick(r, r.mole.dead ? [] : [{ t: pt++, frameId: 0, kind: 'opnpc', index: r.mole.index, op: 2 }]);
          const snap = r.engine.snapshot();
          for (const a of snap.actors) if (a.kind === 'npc' && a.actionSeq) seen.seqs.add(a.actionSeq.seqId);
          for (const a of snap.mapAnims) seen.spots.add(a.spotAnimId);
          for (const p of snap.projectiles) seen.spots.add(p.spotAnimId);
          for (const x of snap.sounds) seen.sounds.add(x.soundId);
          won = rep.status === 'won';
        }
        expect(won).toBe(true);
        burrows += r.s().burrows.length;
      }
      expect(burrows).toBeGreaterThanOrEqual(2);
      // The manifest holds every npc seq the fight played; every boss spotanim and sound was emitted.
      const m = giantMoleEncounter.assets({});
      for (const id of seen.seqs) expect(m.seqs).toContain(id);
      for (const id of Object.values(SPOT)) expect(seen.spots.has(id)).toBe(true);
      for (const id of [SOUND.attack, SOUND.hurt, SOUND.death, AREA_SOUND.burrow, AREA_SOUND.surface]) expect(seen.sounds.has(id)).toBe(true);
    });
  }

  it('Invincible off, no prayer and 10 hp: she kills the player and the run is lost', () => {
    const weak = loadout({ stats: { attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, prayer: 1, hitpoints: 10, agility: 1 } });
    const r = start({ babyMoles: false, invincible: false }, 5, weak);
    beside(r);
    tick(r);
    poke(r);
    const rs = run(r, 300);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(swipes(rs).some((h) => h.damage > 0)).toBe(true);
  });
});

describe('Giant Mole: encounter info', () => {
  it('lists every npc, seq, spotanim, sound and both regions; the showcase seqs are her own', () => {
    const m = giantMoleEncounter.assets({});
    expect(m.npcs).toEqual([5779, 5780, 5781, 5782]);
    expect(m.regions).toEqual([6992, 6993]);
    expect(m.seqs).toEqual(expect.arrayContaining(Object.values(SEQ)));
    expect(m.spotAnims).toEqual(expect.arrayContaining(Object.values(SPOT)));
    expect(m.sounds).toEqual(expect.arrayContaining([...Object.values(SOUND), ...Object.values(AREA_SOUND)]));
    for (const s of giantMoleEncounter.info.showcase!.seqs) expect(Object.values(SEQ)).toContain(s);
    expect(giantMoleEncounter.info.presets.length).toBeGreaterThanOrEqual(2);
  });
});
