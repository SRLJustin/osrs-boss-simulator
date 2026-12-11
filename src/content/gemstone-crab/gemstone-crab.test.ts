// The Gemstone Crab on the real engine over an open floor round the north mine (docs/bosses/gemstone-crab.md): each
// number of data.ts pinned, the recorded timings (replays/bosses/OSRS-GemstoneCrab, replays/community/sailing/main/
// OSRS-Sailing-1098-rev237-LeaguesVI), a full life with each preset, a death with Invincible off and the manifest.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, InputPacket, Loadout, Tile, TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BLOCKER_LOC, BURROW_MESSAGES, FIRST_ATTACK_DELAY, LIFETIME, MAX_HIT, MSG, NPC_ID, SEQ, SHELL_ID, SHELL_SEQ, SHELL_SPAWN,
  SHORT_LIFETIME, SITES, SIZE, SPOT, WAKE, burrowAge, inReach, isUnder, pushOutTile, timerHp,
} from './data';
import { createFight, LABEL, LIFETIME_OPTION, SITE_OPTION, type CrabInstance } from './fight';
import { gemstoneCrabEncounter } from '.';

const NORTH = SITES[0]!;
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: CrabInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...gemstoneCrabEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, quickPrayersOn: false, ...options }, loadout: lo,
    collision: createCollisionMap(1152, 2944, 320, 320), items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const heal = () => {
    (engine.world.player.skills.hitpoints as { current: number }).current = 99;
    (engine.world.player as { prayerPoints: number }).prayerPoints = 99;
  };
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
const hitsOnPlayer = (rs: readonly TickReport[]): Hit[] =>
  rs.flatMap((x) => x.events).filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && e.label === LABEL);

describe('Gemstone Crab: rules (data.ts)', () => {
  it('reach is a side tile or under the crab, never its centre or 2 tiles out', () => {
    const c = NORTH.crab;
    expect(inReach(T(c.x + 2, c.y - 1), c)).toBe(true);
    expect(inReach(T(c.x + 5, c.y + 5), c)).toBe(true);
    expect(inReach(T(c.x, c.y), c)).toBe(true);
    expect(inReach(T(c.x + 2, c.y + 2), c)).toBe(false);
    expect(inReach(T(c.x + 4, c.y - 2), c)).toBe(false);
    expect(isUnder(T(c.x + 4, c.y + 4), c)).toBe(true);
    expect(isUnder(T(c.x + 5, c.y), c)).toBe(false);
    expect(pushOutTile(T(c.x + 1, c.y + 2), c)).toEqual(T(c.x - 1, c.y + 2));
    expect(pushOutTile(T(c.x + 2, c.y + 4), c)).toEqual(T(c.x + 2, c.y + 5));
  });

  it('the bar counts down from the wake, holds 5 for 4 ticks, reads 0 for 4, burrow at base + 3 (R242 t764..t773)', () => {
    const base = 936;
    expect(timerHp(0, base)).toBe(base);
    expect(timerHp(WAKE, base)).toBe(base);
    expect(timerHp(7, base)).toBe(base - 4);
    const nine = base + WAKE - 9;
    expect(timerHp(nine, base)).toBe(9);
    expect([1, 2, 3, 4].map((d) => timerHp(nine + d, base))).toEqual([5, 5, 5, 5]);
    expect([5, 6, 7, 8].map((d) => timerHp(nine + d, base))).toEqual([0, 0, 0, 0]);
    expect(burrowAge(base)).toBe(nine + 9);
    expect(burrowAge(1084)).toBe(1889 - 802);
  });
});

describe('Gemstone Crab: spawn', () => {
  it('the 5x5 crab on its mine tile with the spawn seq and burst, the player beside it', () => {
    const r = start();
    const b = r.s().boss!;
    expect([b.spawn.npcId, b.spawn.size, b.spawn.combatLevel, b.tile]).toEqual([NPC_ID, SIZE, 160, NORTH.crab]);
    expect(b.maxHp).toBeGreaterThanOrEqual(LIFETIME.min);
    expect(b.maxHp).toBeLessThanOrEqual(LIFETIME.max);
    expect(r.engine.world.player.tile).toEqual(NORTH.start);
    runN(r, 1);
    const a = r.engine.snapshot().actors.find((x) => x.key === b.key)!;
    expect(a.actionSeq?.seqId).toBe(SEQ.spawn);
    expect(a.spotAnims.map((s) => s.spotAnimId)).toContain(SPOT.burst);
  });

  it('each mine puts the crab and the player on its own tiles', () => {
    for (const site of SITES) {
      const r = start({ [SITE_OPTION]: site.id });
      expect(r.s().boss!.tile).toEqual(site.crab);
      expect(inReach(r.engine.world.player.tile, site.crab)).toBe(true);
      expect(gemstoneCrabEncounter.regions({ [SITE_OPTION]: site.id })).toEqual(site.regions);
    }
  });
});

describe('Gemstone Crab: attacks', () => {
  it('first swing at spawn + 6 (R242 t802 -> t808, t1918 -> t1924), then every 7, the hit on the swing tick', () => {
    const r = start();
    const rs = runN(r, 60);
    const a = r.s().attacks;
    expect(r.s().picks[0]).toBe(WAKE);
    expect(a[0]).toBe(WAKE + FIRST_ATTACK_DELAY);
    for (let i = 1; i < a.length; i++) expect(a[i]! - a[i - 1]!).toBe(ATTACK_SPEED);
    const hits = hitsOnPlayer(rs);
    expect(hits.map((h) => h.tick)).toEqual(a);
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT);
    expect(hits.every((h) => h.style === 'melee')).toBe(true);
  });

  it('no swing at a player 2 tiles out or on the centre tile; a new pick swings 3 ticks later', () => {
    const r = start();
    const c = NORTH.crab;
    r.ctx().placePlayer(T(c.x + 2, c.y - 2));
    runN(r, 30);
    expect(r.s().attacks).toEqual([]);
    r.ctx().placePlayer(T(c.x + 2, c.y + 2));
    runN(r, 20);
    expect(r.s().attacks).toEqual([]);
    r.ctx().placePlayer(T(c.x + 2, c.y - 1));
    const at = r.engine.world.tick + 1;
    runN(r, 5);
    expect(r.s().picks).toEqual([at]);
    expect(r.s().attacks).toEqual([at + FIRST_ATTACK_DELAY]);
  });

  it('player hits keep their splat and never lower the bar', () => {
    const r = start({}, 3);
    const b = r.s().boss!;
    let pt = 0;
    const rs = runN(r, 60, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: b.index, op: 2 }]);
    const mine = rs.flatMap((x) => x.events).filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'npc' && e.damage > 0);
    expect(mine.length).toBeGreaterThan(3);
    expect(r.s().dealt).toBe(mine.reduce((n, h) => n + h.damage, 0));
    expect(b.hp).toBe(timerHp(r.s().age, b.maxHp));
  });
});

describe('Gemstone Crab: burrow', () => {
  it('burrow seq at base + 3, messages and the blocker at +2, the shell at +4 and the run is won', () => {
    const r = start({ [LIFETIME_OPTION]: 'Short' }, 5);
    const b = r.s().boss!;
    expect(b.maxHp).toBe(SHORT_LIFETIME);
    let pt = 0;
    const rs = runN(r, burrowAge(SHORT_LIFETIME) + SHELL_SPAWN + 1, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: b.index, op: 2 }]);
    const burrow = r.s().burrowTick;
    expect(burrow).toBe(burrowAge(SHORT_LIFETIME));
    expect(r.s().attacks.at(-1)!).toBeLessThan(burrow);
    expect(r.s().shellTick).toBe(burrow + SHELL_SPAWN);
    expect(r.s().shell!.spawn.npcId).toBe(SHELL_ID);
    expect(r.s().shell!.tile).toEqual(NORTH.crab);
    expect(r.s().shell!.spawn.orientation).toBe(NORTH.shellFace);
    expect(rs.find((x) => x.tick === burrow + SHELL_SPAWN - 1)!.status).toBe('running');
    expect(rs.find((x) => x.tick === burrow + SHELL_SPAWN)!.status).toBe('won');
    expect(BURROW_MESSAGES).toBe(2);
  });

  it('the player under it is shoved out; no damage dealt means no shell to mine and the run is lost', () => {
    const r = start({ [LIFETIME_OPTION]: 'Short' }, 2);
    const c = NORTH.crab;
    r.ctx().placePlayer(T(c.x + 1, c.y + 1));
    const msgs: string[] = [];
    const wrap = r.ctx();
    const orig = wrap.message.bind(wrap);
    (wrap as { message: typeof wrap.message }).message = (t, k, s) => (msgs.push(t), orig(t, k, s));
    const rs = runN(r, burrowAge(SHORT_LIFETIME) + SHELL_SPAWN + 1);
    expect(isUnder(r.engine.world.player.tile, c)).toBe(false);
    expect(r.engine.world.player.tile).toEqual(T(c.x - 1, c.y + 1));
    expect(msgs).toEqual([MSG.burrow, MSG.pushed, MSG.notEligible]);
    expect(rs.at(-1)!.status).toBe('lost');
  });

  it('practice "burrow" skips to the hold', () => {
    const r = start({}, 4);
    runN(r, 10);
    r.inst().practice!('burrow', r.ctx());
    runN(r, 20);
    expect(r.s().burrowTick).toBeGreaterThan(0);
  });
});

describe('Gemstone Crab: whole fights', () => {
  for (const preset of gemstoneCrabEncounter.info.presets) {
    it(`${preset.name}: the player attacks through a short life, the crab burrows and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const r = start({ [LIFETIME_OPTION]: 'Short' }, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 4151, qty: 1 }, ammo: undefined } });
      const b = r.s().boss!;
      let pt = 0;
      const rs = runN(r, 200, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: b.index, op: 2 }]);
      expect(r.s().dealt).toBeGreaterThan(0);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('with Invincible off a weak player beside it dies and the run is lost', () => {
    const weak = loadout({ stats: { attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, prayer: 1, hitpoints: 3, agility: 1 } });
    const r = start({ invincible: false }, 6, weak);
    const rs = runN(r, 800, undefined, false);
    expect(r.engine.world.player.dead).toBe(true);
    expect(rs.at(-1)!.status).toBe('lost');
  });
});

describe('Gemstone Crab: asset manifest', () => {
  it('holds every npc, seq, spotanim and loc the fight emits', () => {
    const m = gemstoneCrabEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), npcs = new Set<number>();
    const r = start({ [LIFETIME_OPTION]: 'Short' }, 11);
    const b = r.s().boss!;
    let pt = 0;
    for (let i = 0; i < burrowAge(SHORT_LIFETIME) + SHELL_SPAWN + 1; i++) {
      r.heal();
      r.engine.runTick([{ t: pt++, frameId: 0, kind: 'opnpc', index: b.index, op: 2 }]);
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind !== 'npc') continue;
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
        for (const s of a.spotAnims) spots.add(s.spotAnimId);
      }
      for (const n of r.engine.world.npcs) npcs.add(n.spawn.npcId);
    }
    expect(seqs).toEqual(new Set([SEQ.spawn, SEQ.attack, SEQ.burrow]));
    for (const id of seqs) expect(m.seqs).toContain(id);
    for (const id of spots) expect(m.spotAnims).toContain(id);
    for (const id of npcs) expect(m.npcs).toContain(id);
    expect(m.seqs).toContain(SHELL_SEQ.stand);
    expect(m.locs).toEqual([BLOCKER_LOC]);
    expect(m.regions).toEqual(NORTH.regions);
    expect(m.npcs).toContain(gemstoneCrabEncounter.info.lobbyNpcId);
    for (const id of gemstoneCrabEncounter.info.showcase!.seqs) expect(Object.values(SEQ)).toContain(id);
  });
});
