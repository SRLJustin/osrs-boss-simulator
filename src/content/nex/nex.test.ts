// Nex on the real engine over the chamber's floor (docs/bosses/nex.md): the intro, attack cadence, special rotation,
// flights, the mage thresholds and immunity, the Zaros curses and wrath, a kill, a death and the asset manifest.

import { describe, expect, it } from 'vitest';
import {
  Collision, type ActorRef, type CombatEvent, type Encounter, type EncounterContext, type EncounterInstance, type InputPacket,
  type Loadout, type NpcController, type TickReport,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, CENTRE_SW, DASH_ENDS, IMMUNE_MARGIN, INTRO, LOC, MAGE_TILES, MAGES, NEX_HP, NPC, PHASE_FIRST, PLANE, PLAYER_START,
  SACRIFICE, SAY, SEQ, SOUND, SPECIAL_RECOVER, SPOT, THRESHOLD, WRATH, ZAROS_HEAL, failSay, hitTicks, mageFlightEnd, nexFlightEnd,
} from './data';
import { createFight, dashEnd, inDashStrip, type NexInstance } from './fight';
import { nexEncounter } from '.';

/** The chamber floor (C collision of map square 45,81 plane 0, x 2910..2941); '#' blocked. Row 0 is y 5216. */
const ROWS = [
  '#########.............##########', '####.#...................#.#####', '###.........................####',
  '####.......................#####', '###......#####...#####......####', '###.....######...######.....####',
  '###....#######...#######....####', '##....########...########....###', '##....########...########....###',
  '##....########...########....###', '#.....########...########....###', '#.....########...########....###',
  '.............................###', '.............................###', '.............................###',
  '#.....########...########....###', '#.....########...########....###', '##....########...########....###',
  '##....########...########....###', '##....########...########....###', '###....#######...#######....####',
  '###.....######...######.....####', '###......#####...#####......####', '####.......................#####',
  '###.........................####', '####.#...................#.#####', '#########.............##########',
];
function room() {
  const m = createCollisionMap(2880, 5184, 64, 64);
  for (let y = 5184; y < 5248; y++) {
    for (let x = 2880; x < 2944; x++) {
      const r = ROWS[5216 - y];
      const ch = r && x >= 2910 && x < 2942 ? r[x - 2910] : '#';
      if (ch !== '.') m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

/** Scythe in torva with Piety (unit item rows): about 2 damage a tick on her, so a kill fits a test. */
const g = (id: number) => ({ id, qty: 1 });
const MELEE = loadout({
  equipment: { weapon: g(22325), head: g(26382), body: g(26384), legs: g(26386), hands: g(22981), feet: g(13239), amulet: g(19553), cape: g(21295), ring: g(28307) },
  quickPrayers: ['piety', 'protect_from_magic'],
});

/** Every id the fight emits through any ctx the engine hands it (create, controllers, hooks). */
interface Emitted { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; locs: Set<number>; sounds: Set<number> }
function spying(e: Emitted) {
  const cache = new WeakMap<EncounterContext, EncounterContext>();
  const wrap = (c: EncounterContext): EncounterContext => {
    const hit = cache.get(c);
    if (hit) return hit;
    const w = Object.create(c) as EncounterContext;
    Object.assign(w, {
      spawnNpc: (sp: Parameters<EncounterContext['spawnNpc']>[0]) => (e.npcs.add(sp.npcId), c.spawnNpc(sp)),
      transformNpc: (n: Parameters<EncounterContext['transformNpc']>[0], f: Parameters<EncounterContext['transformNpc']>[1]) => {
        if (f.npcId !== undefined) e.npcs.add(f.npcId);
        c.transformNpc(n, f);
      },
      playSeq: (a: ActorRef, id: number, d?: number) => (e.seqs.add(id), c.playSeq(a, id, d)),
      spotAnim: (a: ActorRef, id: number, h: number, d?: number) => (e.spots.add(id), c.spotAnim(a, id, h, d)),
      mapAnim: (t: Parameters<EncounterContext['mapAnim']>[0], id: number, h: number, d?: number) => (e.spots.add(id), c.mapAnim(t, id, h, d)),
      projectile: (p: Parameters<EncounterContext['projectile']>[0]) => (e.spots.add(p.spotAnimId), c.projectile(p)),
      soundAt: (t: Parameters<EncounterContext['soundAt']>[0], id: number, r: number, d?: number) => (e.sounds.add(id), c.soundAt(t, id, r, d)),
      addLoc: (l: Parameters<EncounterContext['addLoc']>[0]) => (e.locs.add(l.id), c.addLoc(l)),
    });
    Object.defineProperty(w, 'now', { get: () => c.now });
    cache.set(c, w);
    return w;
  };
  const wrapController = (k: NpcController): NpcController => ({
    tick: (n, c) => k.tick(n, wrap(c)),
    onHit: k.onHit && ((n, d, b, c, src) => k.onHit!(n, d, b, wrap(c), src)),
    modifyIncoming: k.modifyIncoming && ((n, h, c) => k.modifyIncoming!(n, h, wrap(c))),
    onDeath: k.onDeath && ((n, c) => k.onDeath!(n, wrap(c))),
  });
  return { wrap, wrapController };
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = MELEE) {
  let inst!: NexInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), locs: new Set(), sounds: new Set() };
  const spy = spying(emitted);
  const ctrl = new Map<NpcController, NpcController>();
  const enc: Encounter = {
    ...nexEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(spy.wrap(c));
      const wrapped: EncounterInstance = {
        ...inst,
        controller: (n) => {
          const k = inst.controller(n);
          if (!k) return undefined;
          if (!ctrl.has(k)) ctrl.set(k, spy.wrapController(k));
          return ctrl.get(k);
        },
        onTickStart: (x) => inst.onTickStart?.(spy.wrap(x)),
        onPlayerHit: (d, l, x, h) => inst.onPlayerHit?.(d, l, spy.wrap(x), h),
        status: (x) => inst.status(x),
        practice: (id, x) => inst.practice?.(id, spy.wrap(x)),
      };
      return wrapped;
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, quickPrayersOn: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => {
    (engine.world.player.skills.hitpoints as { current: number }).current = 99;
    (engine.world.player as { prayerPoints: number }).prayerPoints = 99;
  };
  return { engine, s: () => inst.state, heal, emitted, ctx: () => ctx };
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
let pt = 0;
const attack = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index, op: 2 } as InputPacket);
/** Attack a live reaver, else the vulnerable mage, else Nex (not while her siphon heals her). */
const fightOn = (r: Run, strong = false) => () => {
  const s = r.s();
  // A stand-in for a team's damage: every landed hit rolls its max.
  if (strong) r.ctx().boostNextPlayerHit(r.engine.world.tick + 10);
  const m = s.vulnerable ? s.mages.get(s.vulnerable) : undefined;
  const reaver = s.reavers.find((x) => !x.dead);
  const t = reaver ?? (m && !m.dead ? m : s.nex);
  if (t === s.nex && r.engine.world.tick < s.siphonUntil) return [];
  return t.dead ? [] : [attack(t.index)];
};
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));

describe('Nex: spawn and intro (R6 12 of 12)', () => {
  it('Nex 3x3 with 3400 hp, not attackable, the player inside the barrier', () => {
    const r = start();
    const n = r.s().nex;
    expect([n.spawn.npcId, n.spawn.size, n.maxHp, n.spawn.attackable]).toEqual([NPC.spawning, 3, NEX_HP, false]);
    expect(n.tile).toEqual(CENTRE_SW);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
  });

  it('mages appear +5, 9, 13, 17 on their corners; at +21 she turns 11278 and opens with Choke at +25', () => {
    const r = start();
    const t0 = r.engine.world.tick;
    const seen = new Map<number, number>();
    runN(r, 30, () => {
      for (const n of r.engine.world.npcs) if (!seen.has(n.spawn.npcId)) seen.set(n.spawn.npcId, r.engine.world.tick - t0);
      return [];
    });
    expect([NPC.fumus, NPC.umbra, NPC.cruor, NPC.glacies].map((id) => seen.get(id))).toEqual([...INTRO.mages]);
    expect(MAGES.map((m) => r.s().mages.get(m)!.tile)).toEqual(MAGES.map((m) => MAGE_TILES[m]));
    expect(r.s().nex.spawn.npcId).toBe(NPC.nex);
    expect(r.s().phaseStarts[0]).toEqual({ phase: 'smoke', tick: t0 + INTRO.fill });
    expect(r.s().actions[0]).toMatchObject({ tick: t0 + INTRO.first, kind: 'choke' });
  });
});

describe('Nex: cadence and specials (R6)', () => {
  it('every 4 ticks; a special then five attacks; each phase alternates its two specials', () => {
    const r = start({ intro: false });
    runN(r, 400, fightOn(r));
    const acts = r.s().actions.filter((a) => a.phase === 'smoke');
    const specials = acts.filter((a) => !['melee', 'magic', 'ranged'].includes(a.kind));
    expect(specials[0]!.kind).toBe('choke');
    expect(specials.slice(0, 4).map((a) => a.kind)).toEqual(['choke', 'dash', 'choke', 'dash'].slice(0, Math.min(4, specials.length)));
    const i0 = acts.indexOf(specials[0]!), i1 = acts.indexOf(specials[1]!);
    expect(i1 - i0).toBe(6);
    // After a special the next action waits its recover time; attacks are ATTACK_SPEED apart.
    expect(acts[i0 + 1]!.tick - acts[i0]!.tick).toBeGreaterThanOrEqual(SPECIAL_RECOVER.choke);
    for (let i = i0 + 1; i < i1 - 1; i++) expect(acts[i + 1]!.tick - acts[i]!.tick).toBeGreaterThanOrEqual(ATTACK_SPEED);
    expect(acts[i0 + 2]!.tick - acts[i0 + 1]!.tick).toBe(ATTACK_SPEED);
  });

  it('a phase opens with a special 4 ticks after its say', () => {
    const r = start({ startPhase: 'Shadow' });
    const t0 = r.engine.world.tick;
    runN(r, 10);
    expect(r.s().actions[0]!.tick).toBe(t0 + PHASE_FIRST);
    expect(['smash', 'darkness']).toContain(r.s().actions[0]!.kind);
  });
});

describe('Nex: flights (R 1297 projectiles)', () => {
  it('end = 36 + 10 per tile from her centre, at least 60; the hit floor((end + 14) / 30) ticks later', () => {
    expect([2, 3, 4, 6, 10, 11].map(nexFlightEnd)).toEqual([60, 66, 76, 96, 136, 146]);
    expect([60, 66, 76, 96, 106, 126, 136, 146].map(hitTicks)).toEqual([2, 2, 3, 3, 4, 4, 5, 5]);
    expect([2, 3, 10].map(mageFlightEnd)).toEqual([66, 76, 146]);
  });

  it('a smoke cast from 10 tiles lands 5 ticks later', () => {
    const r = start({ intro: false });
    runN(r, 40);
    const cast = r.s().actions.find((a) => a.kind === 'magic')!;
    expect(cast.land - cast.tick).toBe(hitTicks(nexFlightEnd(10)));
  });
});

describe('Nex: thresholds and mages (W, R6 headbars)', () => {
  it('mages take no damage before their call; Nex stops 170 under the threshold until the mage dies', () => {
    const r = start({ intro: false });
    const fumus = r.s().mages.get('fumus')!;
    runN(r, 20, () => [attack(fumus.index)]);
    expect(fumus.hp).toBe(fumus.maxHp);
    let called = -1;
    runN(r, 2000, () => {
      if (called < 0 && r.s().vulnerable === 'fumus') called = r.engine.world.tick;
      return [attack(r.s().nex.index)];
    });
    expect(r.s().vulnerable).toBe('fumus');
    expect(r.s().nex.hp).toBe(THRESHOLD[0] - IMMUNE_MARGIN);
    expect(called).toBeGreaterThan(0);
  });

  it('"<mage>, don\'t fail me!"; the mage dies, the next phase starts the tick after and the mage goes 2 after', () => {
    const r = start({ intro: false });
    runN(r, 2000, () => (r.s().vulnerable ? [] : [attack(r.s().nex.index)]));
    const fumus = r.s().mages.get('fumus')!;
    let died = -1;
    runN(r, 2000, () => {
      if (fumus.dead && died < 0) died = r.engine.world.tick;
      return fumus.dead ? [] : [attack(fumus.index)];
    }).length;
    runN(r, 3);
    const shadow = r.s().phaseStarts.find((p) => p.phase === 'shadow')!;
    expect(shadow.tick).toBe(died + 1);
    expect(r.engine.world.npcs.some((n) => n.index === fumus.index)).toBe(false);
    expect(failSay('fumus')).toBe("Fumus, don't fail me!");
  });

  it('Zaros start heals 500 and the curses step every four attacks: soul split, deflect, none', () => {
    const r = start({ startPhase: 'Zaros' });
    expect(r.s().nex.hp).toBe(THRESHOLD[3] + ZAROS_HEAL);
    const forms: number[] = [];
    runN(r, 60, () => {
      forms.push(r.s().nex.spawn.npcId);
      return [];
    });
    const zaros = r.s().actions.filter((a) => a.phase === 'zaros');
    expect(zaros.length).toBeGreaterThanOrEqual(9);
    const steps = forms.filter((f, i) => i === 0 || f !== forms[i - 1]);
    expect(steps.slice(0, 4)).toEqual([NPC.nex, NPC.soulSplit, NPC.deflect, NPC.nex]);
    // Each curse lasts four attacks of 4 ticks.
    const from = forms.indexOf(NPC.soulSplit);
    expect(forms.indexOf(NPC.deflect) - from).toBe(4 * ATTACK_SPEED);
  });
});

describe('Nex: specials', () => {
  it('Smoke Dash runs the bridge the player is on; the strip covers both footprints', () => {
    expect(dashEnd({ x: 2915, y: 5203, plane: 0 })).toEqual(DASH_ENDS.west);
    expect(dashEnd({ x: 2925, y: 5212, plane: 0 })).toEqual(DASH_ENDS.north);
    expect(inDashStrip(DASH_ENDS.east, { x: 2936, y: 5204, plane: 0 })).toBe(true);
    expect(inDashStrip(DASH_ENDS.east, { x: 2930, y: 5205, plane: 0 })).toBe(false);
  });

  it('Blood Sacrifice: hit 10 ticks after the mark when closer than 7 tiles, healing her', () => {
    const r = start({ startPhase: 'Blood' });
    const rs = runN(r, 200, fightOn(r));
    const marks = r.s().actions.filter((x) => x.kind === 'sacrifice').map((a) => a.tick);
    expect(marks.length).toBeGreaterThan(0);
    // Meleeing her the player is in range: every mark lands.
    expect(hits(rs, 'Nex Blood Sacrifice').map((h) => h.tick)).toEqual(marks.map((t) => t + SACRIFICE.hit).filter((t) => t <= r.engine.world.tick));
  });

  it('Shadow Smash puts a shadow under the player and Containment rings her with stalagmites', () => {
    const r = start({ startPhase: 'Shadow' });
    runN(r, 120);
    const r2 = start({ startPhase: 'Ice' }, 3);
    runN(r2, 120);
    expect(r.emitted.locs.has(LOC.shadow) || r.s().actions.every((a) => a.kind !== 'smash')).toBe(true);
    expect(r2.emitted.locs.has(LOC.contain) || r2.emitted.locs.has(LOC.prison)).toBe(true);
  });
});

describe('Nex: full fights', () => {
  it('kill: five phases, four mages, the wrath 7 ticks after 0 hp', () => {
    const r = start({ intro: false });
    const rs = runN(r, 12000, fightOn(r, true));
    expect(rs.at(-1)!.status).toBe('won');
    expect(r.s().phaseStarts.map((p) => p.phase)).toEqual(['smoke', 'shadow', 'blood', 'ice', 'zaros']);
    expect(MAGES.every((m) => r.s().mages.get(m)!.dead)).toBe(true);
    expect(r.s().wonTick! - r.s().wrathTick!).toBe(WRATH.hit);
  }, 60_000);

  it('death with Invincible off', () => {
    const r = start({ intro: false, invincible: false });
    const rs = runN(r, 3000, () => [], false);
    expect(rs.at(-1)!.status).toBe('lost');
  });

  it('the manifest holds every id the fight emits', () => {
    const emitted: Emitted[] = [];
    for (const [phase, seed] of [['Smoke', 1], ['Shadow', 2], ['Blood', 3], ['Ice', 4], ['Zaros', 5]] as const) {
      const r = start({ startPhase: phase, intro: phase === 'Smoke' }, seed);
      runN(r, 12000, fightOn(r, true));
      emitted.push(r.emitted);
    }
    const m = nexEncounter.assets({});
    const all = (k: keyof Emitted) => [...new Set(emitted.flatMap((e) => [...e[k]]))];
    expect(all('npcs').filter((id) => !m.npcs!.includes(id))).toEqual([]);
    expect(all('seqs').filter((id) => !m.seqs!.includes(id))).toEqual([]);
    expect(all('spots').filter((id) => !m.spotAnims!.includes(id))).toEqual([]);
    expect(all('locs').filter((id) => !m.locs!.includes(id))).toEqual([]);
    expect(all('sounds').filter((id) => !m.sounds!.includes(id))).toEqual([]);
    expect(all('seqs')).toContain(SEQ.turmoil);
    expect(all('spots')).toContain(SPOT.wrathCloud);
    expect(all('sounds')).toContain(SOUND.wrath1[0]);
  }, 120_000);
});
