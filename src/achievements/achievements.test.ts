// Combat achievements: the store, the tracker's rules and the Jad judges over hand-built ticks.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, EncounterInfo, TickReport, World } from '../shared';
import type { AchievementRun, RunTick } from '../shared/achievements';
import { JAD_ID } from '../content/jad/data';
import { jadAchievements } from '../content/jad/achievements';
import { ACHIEVEMENTS } from '../content/achievements';
import { jadEncounter } from '../content/jad';
import { resultLines } from '../ui/screens/achievements';
import { ACHIEVEMENTS_KEY, createAchievementStore } from './store';
import { assistReasons, createTracker } from './tracker';
import { ticksIn, withinSeconds } from './judges';

const mem = (): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

const PLAYER = { kind: 'player', pid: 0 } as const;
const JAD = { kind: 'npc', index: 1 } as const;
const HEALER = { kind: 'npc', index: 2 } as const;

const tick = (n: number, events: CombatEvent[] = [], prayerPoints = 80): RunTick => ({
  tick: n, events, hitpoints: 90, prayerPoints,
  npcs: [{ index: 1, id: JAD_ID, name: 'TzTok-Jad', hp: 200, dead: false }, { index: 2, id: 3128, name: 'Yt-HurKot', hp: 60, dead: false }],
});
const hit = (damage: number, prayed: 'protect_from_magic' | null, source: typeof JAD | typeof HEALER = JAD): CombatEvent =>
  ({ kind: 'hit', tick: 1, source, target: PLAYER, style: 'magic', damage, prayed, label: 'x' });
const run = (ticks: RunTick[]): AchievementRun => ({ encounterId: 'jad', options: {}, ticks, durationTicks: ticks.length - 1 });
const task = (id: string) => jadAchievements.tasks.find((t) => t.id === id)!;
const progress = { kills: 1 };

describe('store', () => {
  it('keeps completed tasks and kills across instances', () => {
    const s = mem();
    const a = createAchievementStore(s);
    a.complete('jad', 'x', 5);
    expect(a.addKill('jad')).toBe(1);
    const b = createAchievementStore(s);
    expect(b.isDone('jad', 'x')).toBe(true);
    expect([...b.doneIds('jad')]).toEqual(['x']);
    expect(b.kills('jad')).toBe(1);
  });
  it('survives junk and a refusing storage', () => {
    const s = mem();
    s.data.set(ACHIEVEMENTS_KEY, '{nope');
    expect(createAchievementStore(s).kills('jad')).toBe(0);
    const refusing = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    const a = createAchievementStore(refusing);
    a.addKill('jad');
    expect(a.kills('jad')).toBe(1);
  });
});

describe('Jad judges', () => {
  it('Fight Caves Veteran / Master count clean kills', () => {
    expect(task('fight_caves_veteran').check(run([tick(0)]), { kills: 1 })).toBe(true);
    expect(task('fight_caves_master').check(run([tick(0)]), { kills: 4 })).toBe(false);
    expect(task('fight_caves_master').check(run([tick(0)]), { kills: 5 })).toBe(true);
    expect(task('fight_caves_master').target?.({ kills: 9 })).toEqual({ current: 5, of: 5 });
  });
  it('A Near Miss needs a Jad hit that did damage with no prayer', () => {
    const t = task('a_near_miss');
    expect(t.check(run([tick(0), tick(1, [hit(30, null)])]), progress)).toBe(true);
    expect(t.check(run([tick(0), tick(1, [hit(0, null)])]), progress)).toBe(false);
    expect(t.check(run([tick(0), tick(1, [hit(30, 'protect_from_magic')])]), progress)).toBe(false);
    expect(t.check(run([tick(0), tick(1, [hit(5, null, HEALER)])]), progress)).toBe(false);
  });
  it('Denying the Healers II fails on a heal of Jad, not of a healer', () => {
    const t = task('denying_the_healers_ii');
    const heal = (target: typeof JAD | typeof HEALER, amount: number): CombatEvent => ({ kind: 'heal', tick: 1, target, amount });
    expect(t.check(run([tick(0), tick(1, [heal(HEALER, 5)])]), progress)).toBe(true);
    expect(t.check(run([tick(0), tick(1, [heal(JAD, 0)])]), progress)).toBe(true);
    const r = run([tick(0), tick(1, [heal(JAD, 5)])]);
    expect(t.check(r, progress)).toBe(false);
    expect(t.failed?.(r)).toBeTruthy();
  });
  it('Facing Jad Head-on needs attacks and all melee', () => {
    const t = task('facing_jad_head_on');
    const atk = (style: 'melee' | 'ranged'): CombatEvent => ({ kind: 'attack', tick: 1, source: PLAYER, target: JAD, style, maxHit: 20, expected: 10 });
    expect(t.check(run([tick(0)]), progress)).toBe(false);
    expect(t.check(run([tick(0), tick(1, [atk('melee')])]), progress)).toBe(true);
    const bad = run([tick(0), tick(1, [atk('melee'), atk('ranged')])]);
    expect(t.check(bad, progress)).toBe(false);
    expect(t.failed?.(bad)).toBeTruthy();
  });
  it('No Time for a Drink fails on a prayer point lost, not on a drink', () => {
    const t = task('no_time_for_a_drink');
    expect(t.check(run([tick(0, [], 80), tick(1, [], 80), tick(2, [], 99)]), progress)).toBe(true);
    expect(t.check(run([tick(0, [], 80), tick(1, [], 79)]), progress)).toBe(false);
  });
});

describe('speed helper', () => {
  it('rounds a time down to ticks', () => {
    expect(ticksIn(30)).toBe(50);
    const t = withinSeconds(30);
    expect(t.check(run(Array.from({ length: 51 }, (_, i) => tick(i))), progress)).toBe(true);
    expect(t.check(run(Array.from({ length: 52 }, (_, i) => tick(i))), progress)).toBe(false);
  });
});

/** A world as far as the tracker reads it. */
const world = (t: number, prayerPoints = 80, deathsAvoided = 0): World =>
  ({
    tick: t,
    player: { skills: { hitpoints: { base: 99, current: 90 } }, prayerPoints, deathsAvoided },
    npcs: [{ index: 1, spawn: { npcId: JAD_ID, name: 'TzTok-Jad' }, hp: 200, dead: false }],
  }) as unknown as World;
const report = (t: number, events: CombatEvent[] = []): TickReport => ({ tick: t, applied: [], refused: [], events, status: 'running' });

describe('tracker', () => {
  const info = jadEncounter.info;
  const setup = () => {
    const store = createAchievementStore(mem());
    return { store, tr: createTracker(ACHIEVEMENTS, store) };
  };

  it('completes tasks on a clean kill and saves them once', () => {
    const { store, tr } = setup();
    tr.begin(info, {}, world(0));
    tr.observe(world(1), report(1, [hit(20, null)]));
    const out = tr.finish('won', world(2))!;
    expect(out.counted).toBe(true);
    const done = out.results.filter((r) => r.status === 'done').map((r) => r.id);
    expect(done).toContain('fight_caves_veteran');
    expect(done).toContain('a_near_miss');
    expect(store.isDone('jad', 'fight_caves_veteran')).toBe(true);
    expect(store.kills('jad')).toBe(1);
    // A second kill: already done, five kills unfinished.
    tr.begin(info, {}, world(0));
    const again = tr.finish('won', world(3))!;
    expect(again.results.find((r) => r.id === 'fight_caves_veteran')).toMatchObject({ status: 'done', already: true });
    expect(again.results.find((r) => r.id === 'fight_caves_master')).toMatchObject({ status: 'open', progress: { current: 2, of: 5 } });
  });

  it('reports a failed task with its reason and does not save it', () => {
    const { store, tr } = setup();
    tr.begin(info, {}, world(0));
    const fresh = tr.observe(world(1, 70), report(1));
    expect(fresh.map((f) => f.name)).toEqual(['No Time for a Drink']);
    const out = tr.finish('won', world(2, 70))!;
    expect(out.results.find((r) => r.id === 'no_time_for_a_drink')).toMatchObject({ status: 'failed' });
    expect(store.isDone('jad', 'no_time_for_a_drink')).toBe(false);
  });

  it('counts nothing for a loss, a practice action, a death reset or a changed mechanic', () => {
    const { store, tr } = setup();
    tr.begin(info, {}, world(0));
    expect(tr.finish('lost', world(1))!.counted).toBe(false);
    tr.begin(info, {}, world(0));
    tr.notePractice();
    expect(tr.finish('won', world(1))!.counted).toBe(false);
    tr.begin(info, {}, world(0));
    expect(tr.finish('won', world(1, 80, 1))!.counted).toBe(false);
    tr.begin(info, { healers: false }, world(0));
    const out = tr.finish('won', world(1))!;
    expect(out.counted).toBe(false);
    expect(out.note).toContain('Healers');
    expect(store.kills('jad')).toBe(0);
  });

  it('tracks nothing for a boss with no tasks', () => {
    const { tr } = setup();
    tr.begin({ ...info, id: 'nobody' } as EncounterInfo, {}, world(0));
    expect(tr.observe(world(1), report(1))).toEqual([]);
    expect(tr.finish('won', world(1))).toBeNull();
  });
});

describe('views and rules', () => {
  it('lists results in text', () => {
    const lines = resultLines([{ id: 'a', tier: 'elite', name: 'A', description: 'd', status: 'done', already: false }, { id: 'b', tier: 'master', name: 'B', description: 'd', status: 'open', already: false, progress: { current: 2, of: 5 } }]);
    expect(lines).toEqual(['[Elite] A - COMPLETED', '[Master] B - 2/5']);
  });
  it('only mechanics options changed from default void a run', () => {
    expect(assistReasons(jadEncounter.info, { jadAttacks: false })).toEqual(['Jad Attacks changed']);
    expect(assistReasons(jadEncounter.info, { jadAttacks: false }, ['jadAttacks'])).toEqual([]);
    expect(assistReasons(jadEncounter.info, { invincible: false, ovTicksJad: false })).toEqual([]);
  });
  it('every registered task id is unique within its boss', () => {
    for (const [id, a] of Object.entries(ACHIEVEMENTS)) {
      const ids = a.tasks.map((t) => t.id);
      expect(new Set(ids).size, id).toBe(ids.length);
    }
  });
});
