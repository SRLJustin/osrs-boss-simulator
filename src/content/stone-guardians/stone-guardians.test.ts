// The Guardians room on the real engine over the cache floor of region 13138 plane 2 (docs/bosses/stone-guardians.md):
// each timing pinned, the pickaxe rule, the rock area, a full fight to the kill and one to the player's death.
// [R820] = replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin, [RCM] = the three Challenge Mode raids.

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type IncomingHit, type InputPacket,
  type Loadout, type NpcState, type TickReport, type Tile,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  BLOCKERS, CLEAVE_MAX, GUARDIAN_TILE, NPC, PLANE, PLAYER_START, ROCK, ROCK_HIT, SEQ, SIZE, SOUND, hitpoints, pickaxeDamage,
} from './data';
import { LABEL, type StoneGuardiansInstance } from './fight';
import { stoneGuardiansEncounter } from '.';

/** Cache floor of region 13138 plane 2, x 3290.., y 5276 down to 5254: '.' and '+' (walls) are walkable. */
const BASE_X = 3290;
const TOP = 5276;
const ROWS = [
  '+#oo##oooooooooo#ooo##oo##ooooo##ooooo',
  '.+ooooooooooooooooo####o##oooooooooooo',
  '#.#ooooooooooooooooo##oooooooooooooooo',
  '#.#ooooooooooo##ooo#++#oooooo#oooooooo',
  'o++oo#oooooo#o##oooo..oooooooooooooooo',
  'o++ooooooooooooooooo..ooooooooooo#oooo',
  '#.#oooooooooooooo#......#ooooooooooooo',
  '++ooooooooo#ooo#+.......####ooooo##ooo',
  '++ooooooooooooo+.........###+#ooo##ooo',
  '.#oo#ooooooooo##.............+oooooooo',
  '.#oooooooo#ooo##.......##.....#oooo#oo',
  '+ooooooooooooo##.......#####..#ooooooo',
  '+ooo##oooooooo##+.....######..#ooooooo',
  '.#oo##ooooooooooo##++.######..#ooooooo',
  '.#ooooooooo#ooooooooo######..+oooooooo',
  '.+ooooooooooooooooooooooooo#.+ooo#oooo',
  '.+ooo#oooooo#ooooo##oooooo#o+#oooooooo',
  '.#oooooooooooooo#o##oo#oooo#+ooooooooo',
  '+oooooooooooo##oooooooooo#+.+ooooooooo',
  '#ooo#oooooooo##ooo#ooooo#+..#ooo#ooooo',
  'oooooooooooooooooooo#ooo+..#oooooooooo',
  'ooooooooooooooooo##ooooo+..#ooooo##ooo',
  'oo##ooooooooooooo##oooo##.+#ooooo##ooo',
];

function room() {
  const m = createCollisionMap(BASE_X, TOP - ROWS.length + 1, 38, ROWS.length);
  ROWS.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) if (row[j] !== '.' && row[j] !== '+') m.add(BASE_X + j, TOP - i, PLANE, Collision.Object);
  });
  return m;
}

const PLAYER = { kind: 'player', pid: 0 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
/** Beside the left statue (south face) and between the two (east face of the left). */
const SOUTH_OF_LEFT = T(GUARDIAN_TILE.left.x, GUARDIAN_TILE.left.y - 1);
const PICK = { weapon: { id: 11920, qty: 1 } };

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = loadout({ equipment: PICK, styleIndex: 2 })) {
  let ctx!: EncounterContext;
  let inst!: StoneGuardiansInstance;
  const enc: Encounter = { ...stoneGuardiansEncounter, create: (c) => ((ctx = c), (inst = stoneGuardiansEncounter.create(c) as StoneGuardiansInstance)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const npc = (side: 'left' | 'right'): NpcState => inst.guardians.find((g) => g.side === side)!.npc!;
  return { engine, ctx: () => ctx, inst: () => inst, npc };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
type Hit = Extract<CombatEvent, { kind: 'hit' }> & { at: number };
const hitsOnPlayer = (reps: TickReport[], label?: string): Hit[] =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((e) => ({ ...e, at: rep.tick })));

/** Attack ticks of one statue: its cleave / stomp sound at its tile, as read from the recordings. */
function attacks(r: Run, n: number, side: 'left' | 'right') {
  const out: { tick: number; kind: 'cleave' | 'stomp' }[] = [];
  const at = GUARDIAN_TILE[side];
  for (let i = 0; i < n; i++) {
    const rep = tick(r);
    for (const s of r.engine.snapshot().sounds) {
      if (!s.tile || s.tile.x !== at.x || s.tile.y !== at.y) continue;
      if (s.soundId === SOUND.cleave) out.push({ tick: rep.tick, kind: 'cleave' });
      if (s.soundId === SOUND.stomp) out.push({ tick: rep.tick, kind: 'stomp' });
    }
  }
  return out;
}

describe('Guardians setup', () => {
  it('places the player on the way in and both size-2 statues where the recordings stand them', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.npc('left').tile).toEqual(T(3308, 5271));
    expect(r.npc('right').tile).toEqual(T(3312, 5271));
    expect(r.npc('left').spawn.npcId).toBe(NPC.left);
    expect(r.npc('right').spawn.npcId).toBe(NPC.right);
    expect(r.npc('left').spawn.size).toBe(SIZE);
    expect(BLOCKERS.tiles).toEqual([T(3310, 5273), T(3311, 5273)]);
  });

  it('hitpoints are 151 + Mining solo (250 at 99, wiki), x1.5 in Challenge Mode (375 at 99)', () => {
    expect(start().npc('left').maxHp).toBe(250);
    expect(start({ mining: '70' }).npc('right').maxHp).toBe(221);
    expect(start({ mode: 'Challenge Mode' }).npc('left').maxHp).toBe(375);
    expect(hitpoints('Normal', 1)).toBe(152);
  });
});

describe('Guardians take pickaxe damage only', () => {
  it('scales a rolled hit by (50 + Mining + pickaxe level) / 150, the level capped at 61', () => {
    expect(pickaxeDamage(30, 11920, 99)).toBe(42); // dragon: 210 / 150
    expect(pickaxeDamage(30, 23680, 99)).toBe(42); // crystal (71) counts as 61
    expect(pickaxeDamage(30, 1275, 99)).toBe(38); // rune: 190 / 150
    expect(pickaxeDamage(30, 1267, 99)).toBe(30); // iron: 150 / 150
    expect(pickaxeDamage(30, 11920, 70)).toBe(36);
    expect(pickaxeDamage(30, 4151, 99)).toBe(0); // abyssal whip
    expect(pickaxeDamage(30, undefined, 99)).toBe(0);
  });

  it('turns magic, ranged and npc hits to 0 and scales the worn pickaxe melee hit', () => {
    const r = start();
    const n = r.npc('left');
    const c = r.inst().controller(n)!;
    const hit = (h: Partial<IncomingHit>): IncomingHit => ({ source: PLAYER, style: 'melee', damage: 30, ...h });
    expect(c.modifyIncoming!(n, hit({}), r.ctx())).toBe(42);
    expect(c.modifyIncoming!(n, hit({ style: 'magic' }), r.ctx())).toBe(0);
    expect(c.modifyIncoming!(n, hit({ style: 'ranged' }), r.ctx())).toBe(0);
    expect(c.modifyIncoming!(n, hit({ source: { kind: 'npc', index: 9 } }), r.ctx())).toBe(0);
    const whip = start({}, 1, loadout({ equipment: { weapon: { id: 4151, qty: 1 } } }));
    const w = whip.npc('left');
    expect(whip.inst().controller(w)!.modifyIncoming!(w, hit({}), whip.ctx())).toBe(0);
  });
});

describe('Guardians attacks', () => {
  it('never attack a player who is not beside them', () => {
    const r = start();
    const reps = run(r, 40);
    expect(hitsOnPlayer(reps)).toEqual([]);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
  });

  it('attack the player beside one statue at once, then every 4 or 5 ticks in normal mode (R820 110 / 104 gaps)', () => {
    const r = start();
    r.ctx().placePlayer(SOUTH_OF_LEFT);
    const a = attacks(r, 120, 'left');
    expect(a[0]!.tick).toBe(1);
    const gaps = a.slice(1).map((x, i) => x.tick - a[i]!.tick);
    expect(new Set(gaps)).toEqual(new Set([4, 5]));
    // Cleave and stomp both come up (117 / 104 in R820).
    expect(new Set(a.map((x) => x.kind))).toEqual(new Set(['cleave', 'stomp']));
    // The right statue is not beside the player and never attacks.
    const r2 = start();
    r2.ctx().placePlayer(SOUTH_OF_LEFT);
    expect(attacks(r2, 40, 'right')).toEqual([]);
  });

  it('attack every 5 ticks in Challenge Mode (RCM 20 of 24 gaps)', () => {
    const r = start({ mode: 'Challenge Mode' });
    r.ctx().placePlayer(SOUTH_OF_LEFT);
    const a = attacks(r, 60, 'left');
    expect(a.slice(1).map((x, i) => x.tick - a[i]!.tick).every((g) => g === 5)).toBe(true);
  });

  it('the cleave lands on its own tick, max 20 (33 in Challenge Mode), and Protect from Melee does not stop it', () => {
    const r = start({ stomp: false });
    r.ctx().placePlayer(SOUTH_OF_LEFT);
    tick(r, [pk.pray('protect_from_melee')]);
    const reps = run(r, 300);
    const cleaves = hitsOnPlayer(reps, LABEL.cleave);
    expect(cleaves.length).toBeGreaterThan(50);
    expect(Math.max(...cleaves.map((h) => h.damage))).toBeLessThanOrEqual(CLEAVE_MAX.Normal);
    expect(cleaves.some((h) => h.damage > 0)).toBe(true);
    // The splat lands on the tick of the cleave seq (31/31 in R820).
    for (const h of cleaves) expect(h.at).toBe(h.tick);
    expect(CLEAVE_MAX['Challenge Mode']).toBe(33);
  });

  it('a stomp drops a rock on the tile the player stood on; it hits next tick for 1..35 through prayer', () => {
    const r = start({ cleave: false });
    r.ctx().placePlayer(SOUTH_OF_LEFT);
    tick(r, [pk.pray('protect_from_melee')]);
    const snap = r.engine.snapshot();
    expect(snap.projectiles.some((p) => p.spotAnimId === ROCK.projectile && p.targetTile.x === SOUTH_OF_LEFT.x && p.targetTile.y === SOUTH_OF_LEFT.y)).toBe(true);
    expect(snap.mapAnims.some((m) => m.spotAnimId === ROCK.impact && m.tile.x === SOUTH_OF_LEFT.x && m.tile.y === SOUTH_OF_LEFT.y)).toBe(true);
    expect(r.inst().rocks).toEqual([{ tile: SOUTH_OF_LEFT, landTick: 2 }]);
    const impact = () => r.engine.snapshot().sounds.filter((s) => s.soundId === SOUND.rockImpact && s.tile?.x === SOUTH_OF_LEFT.x && s.tile?.y === SOUTH_OF_LEFT.y);
    // [R820] the impact sound comes on the landing tick with no delay, never on the stomp tick.
    expect(impact()).toHaveLength(0);
    const stompCycle = snap.sounds.find((s) => s.soundId === SOUND.stomp)!.startCycle;
    const rep = tick(r);
    expect(impact().map((s) => s.startCycle)).toEqual([stompCycle + 30]);
    const rock = hitsOnPlayer([rep], LABEL.rock);
    expect(rock).toHaveLength(1);
    expect(rock[0]!.damage).toBeGreaterThanOrEqual(ROCK_HIT.min);
    expect(rock[0]!.damage).toBeLessThanOrEqual(ROCK_HIT.max);
  });

  it('the rock hits the 3x3: one tile away is hit, two tiles away dodges it', () => {
    const at = (dx: number) => {
      const r = start({ cleave: false });
      r.ctx().placePlayer(SOUTH_OF_LEFT);
      tick(r);
      r.ctx().placePlayer(T(SOUTH_OF_LEFT.x - dx, SOUTH_OF_LEFT.y));
      return hitsOnPlayer([tick(r)], LABEL.rock).length;
    };
    expect(at(1)).toBe(1);
    expect(at(2)).toBe(0);
  });

  it('practice actions force the next attack', () => {
    const r = start();
    r.ctx().placePlayer(SOUTH_OF_LEFT);
    r.inst().practice!('nextStomp', r.ctx());
    expect(attacks(r, 1, 'left')).toEqual([{ tick: 1, kind: 'stomp' }]);
    const r2 = start();
    r2.ctx().placePlayer(SOUTH_OF_LEFT);
    r2.inst().practice!('nextCleave', r2.ctx());
    expect(attacks(r2, 1, 'left')).toEqual([{ tick: 1, kind: 'cleave' }]);
  });
});

describe('Guardians deaths', () => {
  it('a statue plays its death seq, turns to rubble 2 ticks later (R820 2/2); the fight is won with both down', () => {
    const r = start();
    r.inst().practice!('oneLeft', r.ctx());
    expect(r.engine.world.player.tile).toEqual(T(3310, 5271));
    const right = r.npc('right');
    expect(right.dead).toBe(true);
    const g = () => r.inst().guardians.find((x) => x.side === 'right')!;
    const deathTick = g().deathTick;
    const npcIds = () => r.engine.snapshot().actors.filter((a) => a.kind === 'npc').map((a) => a.npcId);
    tick(r);
    expect(r.engine.snapshot().actors.find((a) => a.key === right.key)?.actionSeq?.seqId).toBe(SEQ.death);
    expect(npcIds()).not.toContain(NPC.rightDead);
    tick(r);
    expect(r.engine.world.tick).toBe(deathTick + 2);
    expect(g().npc).toBeNull();
    expect(npcIds()).toContain(NPC.rightDead);
    expect(npcIds()).not.toContain(NPC.right);
    expect(tick(r).status).toBe('running');
    const left = r.npc('left');
    r.ctx().damageNpc(left, left.hp, PLAYER);
    expect(tick(r).status).toBe('won');
  });

  it('a statue sounds 977 at its tile on the tick it plays its death seq (R820, RCM 8/8)', () => {
    const r = start({}, 3);
    const n = r.npc('left');
    tick(r, [pk.attack(n.index)]);
    for (let i = 0; i < 600 && !n.dead; i++) tick(r);
    expect(n.dead).toBe(true);
    const snap = r.engine.snapshot();
    expect(snap.actors.find((a) => a.key === n.key)?.actionSeq?.seqId).toBe(SEQ.death);
    expect(snap.sounds.filter((s) => s.soundId === SOUND.death).map((s) => s.tile)).toEqual([GUARDIAN_TILE.left]);
  });
});

/** Attack a statue with the dragon pickaxe until it dies; returns the reports. */
function fightTo(r: Run, side: 'left' | 'right', limit: number): TickReport[] {
  const n = r.npc(side);
  const reps: TickReport[] = [tick(r, [pk.attack(n.index)])];
  while (!n.dead && reps.length < limit) reps.push(tick(r));
  return reps;
}

describe('Guardians full fight', () => {
  it('a dragon pickaxe kills both statues with Invincible on', () => {
    const r = start({}, 3);
    const reps = [...fightTo(r, 'left', 600), ...fightTo(r, 'right', 600)];
    expect(r.inst().guardians.every((g) => g.deathTick >= 0)).toBe(true);
    expect([...reps, tick(r)].some((rep) => rep.status === 'won')).toBe(true);
    // They fought back while the player stood beside them.
    expect(hitsOnPlayer(reps).length).toBeGreaterThan(0);
  });

  it('with Invincible off, standing beside a statue at 10 hitpoints ends in death', () => {
    const r = start({ invincible: false }, 2, loadout({ equipment: PICK, stats: { attack: 99, strength: 99, defence: 1, ranged: 99, magic: 99, prayer: 99, hitpoints: 10, agility: 99 } }));
    r.ctx().placePlayer(SOUTH_OF_LEFT);
    let last: TickReport | undefined;
    for (let i = 0; i < 400 && last?.status !== 'lost'; i++) last = tick(r);
    expect(last!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });

  it('every id the fight emits is in the asset manifest', () => {
    const m = stoneGuardiansEncounter.assets({});
    const r = start({}, 5);
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), npcs = new Set<number>();
    const ENGINE_SOUNDS = new Set([511, 518, 519, 520, 521]);
    const watch = (rep: TickReport) => {
      const s = r.engine.snapshot();
      for (const a of s.actors) {
        if (a.kind !== 'npc') continue;
        npcs.add(a.npcId!);
        if (a.actionSeq && a.actionSeq.seqId >= 0) seqs.add(a.actionSeq.seqId);
        for (const sp of a.spotAnims) spots.add(sp.spotAnimId);
      }
      for (const p of s.projectiles) spots.add(p.spotAnimId);
      for (const ma of s.mapAnims) spots.add(ma.spotAnimId);
      for (const so of s.sounds) if (so.tile && !ENGINE_SOUNDS.has(so.soundId)) sounds.add(so.soundId);
      return rep;
    };
    watch(tick(r, [pk.attack(r.npc('left').index)]));
    for (let i = 0; i < 300 && !r.npc('left').dead; i++) watch(tick(r));
    for (let i = 0; i < 4; i++) watch(tick(r));
    expect(seqs).toContain(SEQ.cleave);
    expect(seqs).toContain(SEQ.stomp);
    expect(seqs).toContain(SEQ.death);
    expect(npcs).toContain(NPC.leftDead);
    for (const id of npcs) expect(m.npcs).toContain(id);
    for (const id of seqs) expect(m.seqs).toContain(id);
    for (const id of spots) expect(m.spotAnims).toContain(id);
    for (const id of sounds) expect(m.sounds).toContain(id);
    expect(m.regions).toEqual([13138]);
    expect(m.locs).toContain(BLOCKERS.id);
  });
});
