// The Tormented Demon on the real engine over open floor (docs/bosses/tormented-demons.md): each recorded timing in
// data.ts pinned, the shield, prayer swap, defenceless and bind rules, and whole fights to a kill and to a death.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, IncomingHit, InputPacket, Loadout, NpcController, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  AFTER_BIND_DELAY, ATTACK_SPEED, BIND_EVERY, BIND_MESSAGE, BOMB, BOMB_MAX, BOMB_MIN, DEFENCELESS_TICKS, DEMON_START, DESPAWN_AFTER_DEATH,
  FIRST_ATTACK_AFTER_DROP, FIRST_ATTACK_MAX, MAGIC_FLIGHT, PRAYER_SWAP_DAMAGE, PROJECTILE_HIT_DELAY, RANGED_FLIGHT, SEQ, SPOT, SOUND,
  SWAP_ATTACK_DELAY, unshieldedBonus,
} from './data';
import { LABEL, createFight, type DemonInstance } from './fight';
import { PRESETS, tormentedDemonsEncounter } from '.';

interface Emitted { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number> }
interface Flight { id: number; start: number; end: number; tick: number }
interface Mod { tick: number; in: number; out: number; style: string }

const WHIP = 4151;
const MAUL = 21003;
const BLADE = 23995;

function start(options: Record<string, boolean | string> = {}, l: Loadout = loadout(), seed = 3) {
  let inst!: DemonInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set() };
  const flights: Flight[] = [];
  const mods: Mod[] = [];
  const messages: string[] = [];
  const spy = (c: EncounterContext): EncounterContext => new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'spawnNpc') emitted.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'playSeq') emitted.seqs.add(a[1] as number);
        if (key === 'spotAnim' || key === 'mapAnim') emitted.spots.add(a[1] as number);
        if (key === 'projectile' || key === 'projectileToTile') {
          const p = a[0] as { spotAnimId: number; startCycle: number; endCycle: number };
          emitted.spots.add(p.spotAnimId);
          flights.push({ id: p.spotAnimId, start: p.startCycle, end: p.endCycle, tick: target.now });
        }
        if (key === 'sound') emitted.sounds.add(a[0] as number);
        if (key === 'soundAt') emitted.sounds.add(a[1] as number);
        if (key === 'message') messages.push(a[0] as string);
        return f.apply(target, a);
      };
    },
  });
  const wrap = (k: NpcController): NpcController => ({
    tick: (n, c) => k.tick(n, spy(c)),
    onHit: k.onHit && ((n, d, b, c, src) => k.onHit!(n, d, b, spy(c), src)),
    modifyIncoming: k.modifyIncoming && ((n, h, c) => {
      const out = k.modifyIncoming!(n, h, spy(c));
      mods.push({ tick: c.now, in: h.damage, out, style: h.style });
      return out;
    }),
    onDeath: k.onDeath && ((n, c) => k.onDeath!(n, spy(c))),
  });
  const enc: Encounter = {
    ...tormentedDemonsEncounter,
    create: (c) => {
      ctx = spy(c);
      inst = createFight(ctx);
      return {
        ...inst,
        controller: (n) => { const k = inst.controller(n); return k && wrap(k); },
        onTickStart: (cc) => inst.onTickStart!(spy(cc)),
        onPlayerAttack: (t, cc, sp) => inst.onPlayerAttack!(t, spy(cc), sp),
      };
    },
  };
  const e = createEngine();
  e.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: createCollisionMap(4032, 4416, 64, 64),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  return { e, inst: () => inst, s: () => inst.state, ctx: () => ctx, emitted, flights, mods, messages };
}
type Run = ReturnType<typeof start>;

type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const run = (r: Run, n: number, packets: InputPacket[] = []): TickReport[] => Array.from({ length: n }, (_, i) => r.e.runTick(i === 0 ? packets : []));
const onPlayer = (rs: TickReport[]): (Hit & { at: number })[] =>
  rs.flatMap((rep) => rep.events.filter((ev): ev is Hit => ev.kind === 'hit' && ev.target.kind === 'player').map((h) => ({ ...h, at: rep.tick })));
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const d = DEMON_START;
/** West of the 3x3, `tiles` out (edge distance), level with its south row. */
const west = (tiles: number): Tile => T(d.x - tiles, d.y);
const attackTicks = (r: Run, kind?: string) => r.s().attacks.filter((a) => (kind ? a.kind === kind : a.kind !== 'bind')).map((a) => a.tick);
const weapon = (id: number) => loadout({ equipment: { weapon: { id, qty: 1 } } });
/** Keep attacking the demon; stops when `until` is true. */
function fight(r: Run, ticks: number, until: () => boolean = () => false): TickReport[] {
  const rs: TickReport[] = [];
  const idx = r.s().demon.index;
  for (let i = 0; i < ticks && !until(); i++) rs.push(r.e.runTick(r.e.world.player.interaction || r.s().demon.dead ? [] : [pk.attack(idx)]));
  return rs;
}
/** Tick the player's first attack fired (the shield drops the tick after). */
const firstAttack = (r: Run) => r.s().dropAt - 1;

describe('tormented demon: setup', () => {
  it('spawns 13599 (3x3) with its first prayer and waits to be attacked', () => {
    const r = start({ startPrayer: 'Ranged' });
    expect(r.s().demon.spawn.npcId).toBe(13599);
    expect(r.s().demon.spawn.size).toBe(3);
    expect(r.s().prayer).toBe('ranged');
    r.ctx().placePlayer(west(1));
    run(r, 30);
    expect(r.s().attacks).toEqual([]);
  });

  it('presets have 28 slots and items the table knows', () => {
    const items = createItemTables();
    for (const p of PRESETS) {
      expect(p.inventory).toHaveLength(28);
      for (const s of [...Object.values(p.equipment), ...p.inventory]) if (s) expect(items.combat(s.id) ?? items.consumable(s.id), `${p.name} ${s.id}`).toBeTruthy();
    }
  });
});

describe('tormented demon: shield drop and attacks', () => {
  it('drops its shield the tick after the first attack, attacks 6 ticks after that, then every 6 ticks', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Magic', binds: false }, weapon(BLADE));
    r.ctx().placePlayer(west(1));
    fight(r, 60);
    const t0 = firstAttack(r);
    expect(r.s().dropAt).toBe(t0 + 1);
    expect(r.emitted.seqs.has(SEQ.explosion)).toBe(true);
    expect(r.emitted.spots.has(SPOT.drop)).toBe(true);
    for (const id of [SOUND.drop1, SOUND.drop2, SOUND.drop3, SOUND.drop4]) expect(r.emitted.sounds.has(id)).toBe(true);
    const ts = attackTicks(r);
    expect(ts[0]).toBe(t0 + 1 + FIRST_ATTACK_AFTER_DROP);
    // A prayer swap resets the clock to 5; between swaps the gap is 6.
    for (let i = 1; i < ts.length; i++) {
      const swap = r.s().swaps.find((s) => s.tick >= ts[i - 1]! && s.tick < ts[i]!);
      expect(ts[i]! - ts[i - 1]!).toBe(swap ? swap.tick + SWAP_ATTACK_DELAY - ts[i - 1]! : ATTACK_SPEED);
    }
  });

  it('melee lands on its attack tick; ranged and magic 4 ticks later on fixed flights', () => {
    const m = start({ startStyle: 'Melee', binds: false }, weapon(BLADE));
    m.ctx().placePlayer(west(1));
    const mh = onPlayer(fight(m, 40)).filter((h) => h.label === LABEL.melee);
    expect(mh.map((h) => h.at)).toEqual(attackTicks(m, 'melee').filter((t) => t < 40 + 1).slice(0, mh.length));
    expect(mh.length).toBeGreaterThan(2);
    for (const [style, flight, label] of [['Ranged', RANGED_FLIGHT, LABEL.ranged], ['Magic', MAGIC_FLIGHT, LABEL.magic]] as const) {
      const r = start({ startStyle: style, binds: false }, weapon(BLADE));
      r.ctx().placePlayer(west(4));
      const hs = onPlayer(fight(r, 40, () => r.e.world.player.interaction !== null && r.s().started)).filter((h) => h.label === label);
      const rest = onPlayer(run(r, 40)).filter((h) => h.label === label);
      const at = [...hs, ...rest].map((h) => h.at);
      const ts = attackTicks(r, style.toLowerCase());
      expect(at.length).toBeGreaterThan(2);
      expect(at).toEqual(ts.slice(0, at.length).map((t) => t + PROJECTILE_HIT_DELAY));
      const f = r.flights.filter((x) => x.id === (style === 'Ranged' ? SPOT.ranged : SPOT.magic));
      expect(f.every((x) => x.start === flight.start && x.end === flight.end)).toBe(true);
    }
  });

  it('its first ranged or magic attack hits at most a quarter', () => {
    for (let seed = 1; seed < 6; seed++) {
      const r = start({ startStyle: 'Magic', binds: false }, weapon(BLADE), seed);
      r.ctx().placePlayer(west(4));
      const hs = onPlayer(fight(r, 20, () => r.s().attacks.length > 0));
      const first = onPlayer(run(r, PROJECTILE_HIT_DELAY + 1)).concat(hs).filter((h) => h.label === LABEL.magic);
      for (const h of first) expect(h.damage).toBeLessThanOrEqual(FIRST_ATTACK_MAX);
    }
  });
});

describe('tormented demon: shield and the unshielded attack', () => {
  it('a shielded hit from a plain weapon deals 80%, a demonbane or abyssal one all of it', () => {
    const r = start({ startPrayer: 'Magic', binds: false }, weapon(BLADE));
    const k = r.inst().controller(r.s().demon)!;
    const hit = (damage: number): IncomingHit => ({ source: { kind: 'player', pid: 0 }, style: 'melee', damage, meleeType: 'slash' });
    expect(k.modifyIncoming!(r.s().demon, hit(50), r.ctx())).toBe(40);
    const w = start({ startPrayer: 'Magic', binds: false }, weapon(WHIP));
    const kw = w.inst().controller(w.s().demon)!;
    expect(kw.modifyIncoming!(w.s().demon, hit(50), w.ctx())).toBe(50);
  });

  it('the attack after the drop is unshielded: a 6-tick crush weapon adds 20 and its next attack comes 4 ticks later', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Magic', binds: false }, weapon(MAUL), 5);
    r.ctx().placePlayer(west(1));
    const rs = fight(r, 40);
    const own = rs.flatMap((rep) => rep.events.filter((ev) => ev.kind === 'attack' && ev.source.kind === 'player').map(() => rep.tick));
    const t0 = firstAttack(r);
    expect(own[0]).toBe(t0);
    expect(own[1]! - own[0]!).toBe(6);
    // own[1] is the unshielded attack (the first after the drop): the next one fires 4 ticks later.
    expect(own[1]!).toBeGreaterThan(r.s().dropAt - 1);
    expect(own[2]! - own[1]!).toBe(4);
    expect(own[3]! - own[2]!).toBe(6);
    const bonus = r.mods.filter((m) => m.out !== Math.floor((m.in * 80) / 100));
    expect(bonus).toHaveLength(1);
    expect(bonus[0]!.out - bonus[0]!.in).toBe(unshieldedBonus(6));
    expect(unshieldedBonus(7)).toBe(33);
    expect(unshieldedBonus(5)).toBe(9);
    expect(unshieldedBonus(4)).toBe(0);
  });

  it('into its prayer the unshielded hit deals only the bonus over 3', () => {
    const r = start({ startStyle: 'Ranged', startPrayer: 'Melee', binds: false }, weapon(MAUL), 5);
    r.ctx().placePlayer(west(1));
    fight(r, 30);
    const outs = r.mods.map((m) => m.out);
    expect(outs).toContain(Math.floor(unshieldedBonus(6) / 3));
    expect(outs.filter((o) => o !== 0)).toEqual([Math.floor(unshieldedBonus(6) / 3)]);
  });

  it('shows 2849 on attacks while shielded and 2850 when it restores', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Magic', binds: false }, weapon(BLADE));
    r.ctx().placePlayer(west(1));
    fight(r, 40);
    expect(r.emitted.spots.has(SPOT.shield)).toBe(true);
    expect(r.emitted.spots.has(SPOT.restore)).toBe(true);
    expect(r.s().shield).toBe('up');
  });
});

describe('tormented demon: prayer swap and defenceless', () => {
  it('every 150 damage it prays the style that dealt it and attacks 5 ticks later', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Ranged', binds: false }, weapon(WHIP), 7);
    r.ctx().placePlayer(west(1));
    fight(r, 400, () => r.s().swaps.length > 0);
    const sw = r.s().swaps[0]!;
    expect(sw.to).toBe('melee');
    const before = r.mods.filter((m) => m.tick <= sw.tick);
    const total = before.reduce((a, m) => a + m.out, 0);
    expect(total).toBeGreaterThanOrEqual(PRAYER_SWAP_DAMAGE);
    expect(total - before.at(-1)!.out).toBeLessThan(PRAYER_SWAP_DAMAGE);
    expect(r.s().nextAttack).toBe(sw.tick + SWAP_ATTACK_DELAY);
    const after = r.mods.length;
    fight(r, 30);
    expect(r.mods.slice(after).every((m) => m.out === 0)).toBe(true);
  });

  it('turns defenceless 30 ticks after the drop (spot 3013, Defence 0)', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Magic', binds: false }, weapon(BLADE));
    r.ctx().placePlayer(west(1));
    fight(r, 5, () => r.s().dropAt >= 0);
    const drop = r.s().dropAt;
    while (r.e.world.tick < drop + DEFENCELESS_TICKS - 1) r.e.runTick([]);
    expect(r.s().defenceless).toBe(false);
    r.e.runTick([]);
    expect(r.s().defenceless).toBe(true);
    expect(r.s().demon.defence).toBe(0);
    expect(r.emitted.spots.has(SPOT.defenceless)).toBe(true);
  });
});

describe('tormented demon: bind and fire bombs', () => {
  it('binds on its first attack turn 60 ticks after the drop and after each bind', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Magic' }, weapon(BLADE));
    r.ctx().placePlayer(west(1));
    fight(r, 200);
    const binds = attackTicks(r, 'bind');
    expect(binds.length).toBeGreaterThanOrEqual(2);
    expect(binds[0]!).toBeGreaterThanOrEqual(r.s().dropAt + BIND_EVERY);
    expect(binds[0]!).toBeLessThan(r.s().dropAt + BIND_EVERY + ATTACK_SPEED);
    for (let i = 1; i < binds.length; i++) {
      expect(binds[i]! - binds[i - 1]!).toBeGreaterThanOrEqual(BIND_EVERY);
      expect(binds[i]! - binds[i - 1]!).toBeLessThan(BIND_EVERY + ATTACK_SPEED);
    }
    const after = attackTicks(r).find((t) => t > binds[0]!)!;
    expect(after - binds[0]!).toBeGreaterThanOrEqual(AFTER_BIND_DELAY);
    expect(r.messages).toContain(BIND_MESSAGE);
  });

  it('roots the player for the bind tick and the next, drops the shield, changes style, and the bombs land 4 ticks later', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Magic' }, weapon(BLADE));
    r.ctx().placePlayer(west(3));
    run(r, 1);
    const style = r.s().style;
    r.inst().practice!('bind', r.ctx());
    const at = r.e.world.tick;
    expect(r.s().shield).toBe('down');
    expect(r.s().style).not.toBe(style);
    const b = r.s().bombs[0]!;
    expect(b.lands - at).toBe(BOMB.ticks);
    expect(b.tiles).toHaveLength(2);
    expect(b.tiles[0]).toEqual(west(3));
    const other = b.tiles[1]!;
    expect(Math.max(Math.abs(other.x - b.tiles[0]!.x), Math.abs(other.y - b.tiles[0]!.y))).toBe(1);
    const hs = onPlayer(run(r, BOMB.ticks + 1)).filter((h) => h.label === LABEL.bomb);
    expect(hs).toHaveLength(1);
    expect(hs[0]!.at).toBe(at + BOMB.ticks);
    expect(hs[0]!.damage).toBeGreaterThanOrEqual(BOMB_MIN);
    expect(hs[0]!.damage).toBeLessThanOrEqual(BOMB_MAX);
    for (const id of [SPOT.bomb, SPOT.bombShadow, SPOT.bombBlast, SPOT.bind, SPOT.bindCast, SPOT.bindImpact]) expect(r.emitted.spots.has(id)).toBe(true);
  });

  it('a player who walks two tiles off on the two free ticks takes no bomb; a click on the root tick is dropped', () => {
    const r = start({ startStyle: 'Melee', startPrayer: 'Magic' }, weapon(BLADE));
    r.ctx().placePlayer(west(3));
    run(r, 1);
    r.inst().practice!('bind', r.ctx());
    const p = r.e.world.player.tile;
    run(r, 1, [pk.walk(p.x - 4, p.y)]);
    expect(r.e.world.player.tile).toEqual(p);
    const hs = onPlayer([...run(r, 1, [pk.walk(p.x - 4, p.y)]), ...run(r, BOMB.ticks)]).filter((h) => h.label === LABEL.bomb);
    expect(hs).toEqual([]);
  });
});

describe('tormented demon: whole fights', () => {
  const BOW = 25865;
  it('a preset fight with gear switches runs to the kill', () => {
    const r = start({ quickPrayersOn: true }, PRESETS[0]!, 9);
    const idx = r.s().demon.index;
    let status: TickReport['status'] = 'running';
    while (status === 'running' && r.e.world.tick < 4000) {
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
      if (!r.s().demon.dead && (packets.length || !p.interaction)) packets.push(pk.attack(idx));
      status = r.e.runTick(packets).status;
    }
    expect(status).toBe('won');
    expect(r.e.world.tick - r.s().deathTick).toBe(DESPAWN_AFTER_DEATH);
    expect(r.emitted.seqs.has(SEQ.death)).toBe(true);
  });

  it('with Invincible off a player who stands and fights with no prayer dies', () => {
    const r = start({ invincible: false, startStyle: 'Melee', startPrayer: 'Melee' }, weapon(BLADE));
    r.ctx().placePlayer(west(1));
    let status: TickReport['status'] = 'running';
    const idx = r.s().demon.index;
    while (status === 'running' && r.e.world.tick < 3000) status = r.e.runTick(r.e.world.player.interaction ? [] : [pk.attack(idx)]).status;
    expect(status).toBe('lost');
  });

  it('the manifest holds every id the fight emits', () => {
    const r = start({ startStyle: 'Ranged' }, weapon(WHIP), 4);
    r.ctx().placePlayer(west(1));
    fight(r, 150);
    for (const id of ['swap', 'bind', 'drop', 'defenceless']) r.inst().practice!(id, r.ctx());
    run(r, 10);
    r.s().style = 'magic';
    fight(r, 20);
    r.s().style = 'melee';
    fight(r, 20);
    r.ctx().damageNpc(r.s().demon, r.s().demon.hp, { kind: 'player', pid: 0 });
    run(r, 8);
    const m = tormentedDemonsEncounter.assets({});
    for (const id of r.emitted.npcs) expect(m.npcs).toContain(id);
    for (const id of r.emitted.seqs) expect(m.seqs).toContain(id);
    for (const id of r.emitted.spots) expect(m.spotAnims).toContain(id);
    for (const id of r.emitted.sounds) expect(m.sounds).toContain(id);
    expect(r.emitted.seqs.size).toBeGreaterThanOrEqual(5);
    expect(r.emitted.spots.size).toBeGreaterThanOrEqual(14);
    expect(m.npcs).toContain(tormentedDemonsEncounter.info.lobbyNpcId);
    for (const id of tormentedDemonsEncounter.info.showcase!.seqs) expect(m.seqs).toContain(id);
  });
});
