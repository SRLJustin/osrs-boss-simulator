// The demonic gorilla on the real engine over open floor (docs/bosses/demonic-gorillas.md): each recorded timing in
// data.ts pinned, the style and prayer switch rules, the boulder, and whole fights to a kill and to the player's death.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, InputPacket, Loadout, NpcController, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOULDER, FORM, GORILLA_START, MISSES_TO_SWITCH, PRAYER_SWITCH_DAMAGE, PRAYER_SWITCH_HITS, SCREAM_DELAY, SCREAM_SOUND_DELAY, SEQ, SOUND,
  SWITCH_ATTACK_DELAY,
  boulderDamage, flightEnd, hitDelay, type GorillaStyle,
} from './data';
import { LABEL, createFight, type GorillaInstance } from './fight';
import { PRESETS, demonicGorillasEncounter } from '.';

interface Emitted { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; soundLog: { id: number; tick: number; delay: number }[] }

function start(options: Record<string, boolean | string> = {}, l: Loadout = loadout(), seed = 3) {
  let inst!: GorillaInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), soundLog: [] };
  const spy = (c: EncounterContext): EncounterContext => new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'spawnNpc') emitted.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'transformNpc') { const id = (a[1] as { npcId?: number }).npcId; if (id !== undefined) emitted.npcs.add(id); }
        if (key === 'playSeq') emitted.seqs.add(a[1] as number);
        if (key === 'spotAnim' || key === 'mapAnim') emitted.spots.add(a[1] as number);
        if (key === 'projectile' || key === 'projectileToTile') emitted.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (key === 'sound') {
          emitted.sounds.add(a[0] as number);
          emitted.soundLog.push({ id: a[0] as number, tick: target.now, delay: (a[1] as number | undefined) ?? 0 });
        }
        if (key === 'soundAt') emitted.sounds.add(a[1] as number);
        return f.apply(target, a);
      };
    },
  });
  const wrap = (k: NpcController): NpcController => ({
    tick: (n, c) => k.tick(n, spy(c)),
    onHit: k.onHit && ((n, d, b, c, src) => k.onHit!(n, d, b, spy(c), src)),
    modifyIncoming: k.modifyIncoming && ((n, h, c) => k.modifyIncoming!(n, h, spy(c))),
    onDeath: k.onDeath && ((n, c) => k.onDeath!(n, spy(c))),
  });
  const enc: Encounter = {
    ...demonicGorillasEncounter,
    create: (c) => {
      ctx = spy(c);
      inst = createFight(ctx);
      return {
        ...inst,
        controller: (n) => { const k = inst.controller(n); return k && wrap(k); },
        onTickStart: (cc) => inst.onTickStart!(spy(cc)),
      };
    },
  };
  const e = createEngine();
  e.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: createCollisionMap(2112, 5632, 64, 64),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  return { e, inst: () => inst, s: () => inst.state, ctx: () => ctx, emitted };
}
type Run = ReturnType<typeof start>;

type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const run = (r: Run, n: number, packets: InputPacket[] = []): TickReport[] => Array.from({ length: n }, (_, i) => r.e.runTick(i === 0 ? packets : []));
const onPlayer = (rs: TickReport[]): (Hit & { at: number })[] =>
  rs.flatMap((rep) => rep.events.filter((ev): ev is Hit => ev.kind === 'hit' && ev.target.kind === 'player').map((h) => ({ ...h, at: rep.tick })));
const onGorilla = (rs: TickReport[]): (Hit & { at: number })[] =>
  rs.flatMap((rep) => rep.events.filter((ev): ev is Hit => ev.kind === 'hit' && ev.target.kind === 'npc').map((h) => ({ ...h, at: rep.tick })));
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const g = GORILLA_START;
/** West of the 2x2, `tiles` out (edge distance). */
const west = (tiles: number): Tile => T(g.x - tiles, g.y);
const attackTicks = (r: Run, kind?: string) => r.s().attacks.filter((a) => !kind || a.kind === kind).map((a) => a.tick);

describe('demonic gorilla: setup', () => {
  it('spawns in its melee form and beats its chest into its first prayer a tick later', () => {
    const r = start({ startPrayer: 'Ranged' });
    expect(r.s().gorilla.spawn.npcId).toBe(FORM.melee);
    run(r, 2);
    expect(r.s().gorilla.spawn.npcId).toBe(FORM.ranged);
    expect(r.s().prayer).toBe('ranged');
    expect(r.s().switches[0]).toEqual({ tick: 1, kind: 'prayer', to: 'ranged' });
    expect(r.emitted.seqs.has(SEQ.chest)).toBe(true);
  });

  it('presets have 28 slots and items the table knows', () => {
    const items = createItemTables();
    for (const p of PRESETS) {
      expect(p.inventory).toHaveLength(28);
      for (const s of [...Object.values(p.equipment), ...p.inventory]) if (s) expect(items.combat(s.id) ?? items.consumable(s.id), `${p.name} ${s.id}`).toBeTruthy();
    }
  });
});

describe('demonic gorilla: attacks', () => {
  it('first attack 5 ticks after its first prayer switch, then every 5 ticks', () => {
    const r = start({ startStyle: 'Melee', boulders: false });
    r.ctx().placePlayer(west(1));
    run(r, 40);
    const ts = attackTicks(r);
    expect(ts[0]).toBe(1 + SWITCH_ATTACK_DELAY);
    for (let i = 1; i < ts.length; i++) expect(ts[i]! - ts[i - 1]!).toBe(ATTACK_SPEED);
  });

  it('the punch lands on its attack tick', () => {
    const r = start({ startStyle: 'Melee', boulders: false });
    r.ctx().placePlayer(west(1));
    const hs = onPlayer(run(r, 30)).filter((h) => h.label === LABEL.melee);
    expect(hs.map((h) => h.at)).toEqual(attackTicks(r, 'melee').filter((t) => t < 30));
  });

  it('stone and spell flight ends and hit delays (recorded 51 / 50 at 1 tile, 66 at 5 tiles)', () => {
    expect(flightEnd('ranged', 1)).toBe(51);
    expect(flightEnd('ranged', 2)).toBe(56);
    expect(flightEnd('magic', 1)).toBe(50);
    expect(flightEnd('magic', 2)).toBe(54);
    expect(flightEnd('magic', 5)).toBe(66);
    expect(hitDelay(51)).toBe(1);
    expect(hitDelay(56)).toBe(1);
    expect(hitDelay(66)).toBe(2);
  });

  it.each([['Ranged', 1, 1], ['Magic', 1, 1], ['Magic', 5, 2]] as const)('%s from %i tiles lands %i ticks after the attack', (style, tiles, delay) => {
    const r = start({ startStyle: style, boulders: false });
    r.ctx().placePlayer(west(tiles));
    const hs = onPlayer(run(r, 30)).filter((h) => h.label !== LABEL.boulder);
    const ts = attackTicks(r).filter((t) => t + delay < 30);
    expect(hs.map((h) => h.at)).toEqual(ts.map((t) => t + delay));
  });

  it('reads the protection prayer on the attack tick, not the hitsplat tick', () => {
    const r = start({ startStyle: 'Ranged', boulders: false });
    r.ctx().placePlayer(west(1));
    run(r, 6); // the attack at tick 6 rolls in this tick
    const late = onPlayer(run(r, 2, [pk.pray('protect_from_missiles')]));
    expect(late).toHaveLength(1);
    expect(late[0]!.prayed).toBeNull();
    const next = onPlayer(run(r, 5)); // prayer on before the next attack
    expect(next[0]!.prayed).toBe('protect_from_missiles');
    expect(next[0]!.damage).toBe(0);
  });

  it('only walks to the player in its melee style', () => {
    const r = start({ startStyle: 'Magic', boulders: false });
    r.ctx().placePlayer(west(6));
    run(r, 3);
    expect(r.s().gorilla.tile).toEqual(g);
    const m = start({ startStyle: 'Melee', boulders: false });
    m.ctx().placePlayer(west(6));
    run(m, 3);
    expect(m.s().gorilla.tile.x).toBeLessThan(g.x);
  });
});

describe('demonic gorilla: style switch', () => {
  it('switches style after three attacks of its style that dealt 0, and screams 2 ticks after the third', () => {
    const r = start({ startStyle: 'Melee', boulders: false });
    r.ctx().placePlayer(west(1));
    const rs = run(r, 22, [pk.pray('protect_from_melee')]);
    const melee = onPlayer(rs).filter((h) => h.label === LABEL.melee);
    expect(melee.slice(0, 3).map((h) => h.damage)).toEqual([0, 0, 0]);
    const sw = r.s().switches.find((x) => x.kind === 'style')!;
    expect(sw.tick).toBe(melee[MISSES_TO_SWITCH - 1]!.at);
    expect(sw.to).not.toBe('melee');
    expect(r.s().screamAt).toBe(sw.tick + SCREAM_DELAY);
    expect(r.s().attacks.find((a) => a.tick > sw.tick)!.kind).toBe(sw.to);
    // The scream synth comes on the third miss's attack tick, 30 cycles in (replays/bosses/OSRS-DemonicGorillas t73, t58 ...).
    expect(r.emitted.soundLog.filter((x) => x.id === SOUND.scream)).toEqual([{ id: SOUND.scream, tick: sw.tick, delay: SCREAM_SOUND_DELAY }]);
  });

  it('a damaging hit neither counts nor resets the count (long run, no prayer)', () => {
    const r = start({ startStyle: 'Ranged', boulders: false }, loadout(), 11);
    r.ctx().placePlayer(west(1));
    const hs = onPlayer(run(r, 400)).filter((h) => h.label !== LABEL.boulder);
    let style: GorillaStyle = 'ranged';
    let misses = 0;
    const expected: { tick: number }[] = [];
    // hits land 1 tick after ranged / magic attacks at 1 tile, on the tick for melee: map back to the attack tick
    for (const h of hs) {
      const s = h.label === LABEL.melee ? 'melee' : h.label === LABEL.ranged ? 'ranged' : 'magic';
      expect(s).toBe(style);
      if (h.damage === 0 && ++misses === MISSES_TO_SWITCH) {
        expected.push({ tick: s === 'melee' ? h.at : h.at - 1 });
        misses = 0;
        style = r.s().switches.filter((x) => x.kind === 'style')[expected.length - 1]!.to;
      }
    }
    expect(expected.length).toBeGreaterThan(3);
    expect(r.s().switches.filter((x) => x.kind === 'style').map((x) => ({ tick: x.tick }))).toEqual(expected);
  });
});

describe('demonic gorilla: prayer switch', () => {
  it('70 unblocked damage switches its prayer to that style: the hit lands, the next ones of its style are blocked', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Ranged', boulders: false }, loadout({ equipment: { weapon: { id: 4151, qty: 1 } } }));
    r.ctx().placePlayer(west(1));
    run(r, 2);
    const idx = r.s().gorilla.index;
    const rs: TickReport[] = [];
    for (let i = 0; i < 200 && !r.s().switches.some((x) => x.kind === 'prayer' && x.tick > 1); i++) {
      rs.push(r.e.runTick(r.e.world.player.interaction ? [] : [pk.attack(idx)]));
    }
    const sw = r.s().switches.find((x) => x.kind === 'prayer' && x.tick > 1)!;
    expect(sw.to).toBe('melee');
    const before = onGorilla(rs).filter((h) => h.at <= sw.tick);
    const total = before.reduce((a, h) => a + h.damage, 0);
    expect(total).toBeGreaterThanOrEqual(PRAYER_SWITCH_DAMAGE);
    const dealt = before.filter((h) => h.damage > 0).length;
    expect(dealt).toBeGreaterThanOrEqual(PRAYER_SWITCH_HITS);
    // The switching hit is the first that meets both the damage and the hit count.
    expect(total - before.at(-1)!.damage < PRAYER_SWITCH_DAMAGE || dealt === PRAYER_SWITCH_HITS).toBe(true);
    expect(before.at(-1)!.damage).toBeGreaterThan(0);
    expect(r.s().gorilla.spawn.npcId).toBe(FORM.melee);
    expect(r.s().nextAttack).toBe(sw.tick + SWITCH_ATTACK_DELAY);
    expect(r.e.world.player.interaction).toBeNull();
    const after: TickReport[] = [];
    for (let i = 0; i < 30; i++) after.push(r.e.runTick(r.e.world.player.interaction ? [] : [pk.attack(idx)]));
    const later = onGorilla(after);
    expect(later.length).toBeGreaterThan(3);
    expect(later.every((h) => h.damage === 0)).toBe(true);
  });
});

describe('demonic gorilla: prayer switch hit count', () => {
  it('needs four damaging hits as well as 70 damage (wiki update of 22 July 2026)', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Ranged', boulders: false });
    run(r, 2);
    const n = r.s().gorilla;
    const k = r.inst().controller(n)!;
    const hit = (damage: number) => k.modifyIncoming!(n, { source: { kind: 'player', pid: 0 }, style: 'melee', damage }, r.ctx());
    hit(45);
    hit(0);
    hit(40);
    expect(r.s().prayer).toBe('ranged');
    hit(1);
    expect(r.s().prayer).toBe('ranged');
    expect(hit(1)).toBe(1);
    expect(r.s().prayer).toBe('melee');
    expect(r.s().hits).toBe(0);
    expect(r.s().damage).toBe(0);
  });
});

describe('demonic gorilla: boulder', () => {
  it('lands 5 ticks later on the tile and takes a third of the hitpoints of a player still on it', () => {
    const r = start({ startStyle: 'Ranged', startPrayer: 'Magic', boulders: false });
    r.ctx().placePlayer(west(3));
    run(r, 1);
    r.inst().practice!('boulder', r.ctx());
    const b = r.s().boulders[0]!;
    expect(b.tile).toEqual(west(3));
    expect(b.lands - r.e.world.tick).toBe(BOULDER.ticks);
    const hp = r.e.world.player.skills.hitpoints.current;
    const hs = onPlayer(run(r, BOULDER.ticks + 1)).filter((h) => h.label === LABEL.boulder);
    expect(hs).toHaveLength(1);
    expect(hs[0]!.damage).toBe(boulderDamage(hp));
    expect(r.emitted.spots.has(856) && r.emitted.spots.has(305)).toBe(true);
  });

  it('misses a player who stepped off the tile', () => {
    const r = start({ startStyle: 'Ranged', startPrayer: 'Magic', boulders: false });
    r.ctx().placePlayer(west(3));
    run(r, 1);
    r.inst().practice!('boulder', r.ctx());
    const p = r.e.world.player.tile;
    const hs = onPlayer(run(r, BOULDER.ticks + 1, [pk.walk(p.x - 1, p.y)])).filter((h) => h.label === LABEL.boulder);
    expect(hs).toEqual([]);
  });

  it('is thrown only in the ranged and magic styles, on an attack turn, and never counts as a miss', () => {
    const r = start({ startStyle: 'Ranged' }, loadout(), 5);
    r.ctx().placePlayer(west(1));
    run(r, 600, [pk.pray('protect_from_melee')]);
    const s = r.s();
    const styleAt = (t: number): GorillaStyle => {
      let st: GorillaStyle = 'ranged';
      for (const x of s.switches) if (x.kind === 'style' && x.tick < t) st = x.to;
      return st;
    };
    const boulders = s.attacks.filter((a) => a.kind === 'boulder');
    expect(boulders.length).toBeGreaterThan(5);
    for (const b of boulders) expect(styleAt(b.tick)).not.toBe('melee');
    const ts = s.attacks.map((a) => a.tick);
    for (let i = 1; i < ts.length; i++) expect(ts[i]! - ts[i - 1]!).toBe(ATTACK_SPEED);
  });
});

describe('demonic gorilla: whole fights', () => {
  const BOW = 25865;
  it('a preset fight with gear switches runs to the kill', () => {
    const r = start({ boulders: true, quickPrayersOn: true }, PRESETS[0]!, 9);
    const idx = r.s().gorilla.index;
    let status: TickReport['status'] = 'running';
    while (status === 'running' && r.e.world.tick < 3000) {
      const p = r.e.world.player;
      const packets: InputPacket[] = [];
      const bow = p.equipment.weapon?.id === BOW;
      const wantBow = r.s().prayer === 'melee';
      if (bow !== wantBow) {
        const ids = wantBow ? [BOW] : [29589, 22322];
        for (const id of ids) {
          const slot = p.inventory.findIndex((x) => x?.id === id);
          if (slot >= 0) packets.push(pk.inv(slot, id, 1));
        }
      }
      if (!r.s().gorilla.dead && (packets.length || !p.interaction)) packets.push(pk.attack(idx));
      status = r.e.runTick(packets).status;
    }
    expect(status).toBe('won');
    expect(r.s().switches.filter((x) => x.kind === 'prayer').length).toBeGreaterThan(2);
  });

  it('with Invincible off a player who does nothing dies', () => {
    const r = start({ invincible: false, startStyle: 'Melee' });
    r.ctx().placePlayer(west(1));
    let status: TickReport['status'] = 'running';
    while (status === 'running' && r.e.world.tick < 2000) status = r.e.runTick([]).status;
    expect(status).toBe('lost');
  });

  it('the manifest holds every id the fight emits', () => {
    const r = start({ startStyle: 'Ranged' }, loadout({ equipment: { weapon: { id: 4151, qty: 1 } } }), 4);
    r.ctx().placePlayer(west(1));
    const idx = r.s().gorilla.index;
    for (let i = 0; i < 300; i++) {
      if (i % 25 === 24) r.inst().practice!('style', r.ctx());
      r.e.runTick(r.e.world.player.interaction ? [] : [pk.attack(idx)]);
    }
    r.inst().practice!('boulder', r.ctx());
    r.inst().practice!('prayer', r.ctx());
    run(r, 10);
    r.ctx().damageNpc(r.s().gorilla, r.s().gorilla.hp, { kind: 'player', pid: 0 });
    run(r, 5);
    const m = demonicGorillasEncounter.assets({});
    for (const id of r.emitted.npcs) expect(m.npcs).toContain(id);
    for (const id of r.emitted.seqs) expect(m.seqs).toContain(id);
    for (const id of r.emitted.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.emitted.sounds) expect(m.sounds).toContain(id);
    expect(r.emitted.seqs.size).toBeGreaterThanOrEqual(5);
    expect(r.emitted.spots.size).toBe(6);
    expect(m.npcs).toContain(demonicGorillasEncounter.info.lobbyNpcId);
    for (const id of demonicGorillasEncounter.info.showcase!.seqs) expect(m.seqs).toContain(id);
  });
});
