// Zalcano (docs/bosses/zalcano.md): her armour takes only imbued tephra, thrown from the inventory; once it breaks she
// falls and is mined with a pickaxe until she stands back up. Every 10 ticks she stomps (boulders or pebbles), calls the
// demonic symbols, sends a golem to heal her armour or blows up the glowing rock.
//
// The encounter API has no loc ops and no inventory changes (docs/bosses/zalcano.md 9): tephra is counted here, and
// mining the rock, the furnace and the altar happen while the player stands still next to them.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, InputPacket, NpcController, NpcState, Tile } from '../../shared';
import {
  AFTER_STAND, ALTAR, ARMOURED_FORM, ATTACK_TICKS, BLUE_MESSAGE_TICKS, BOULDER_BOX, BOULDER_HIT, BOULDER_MAX, BOULDER_SHADOW_DELAY, BOULDERS,
  CHIP_DELAY, DEATH_DESPAWN, DOWNED, FIRST_ATTACK, FIRST_ROCK, FORMATION_DAMAGE, FORMATION_FLIGHT, FORMATION_HIT, FORMATION_REACH, FURNACE,
  GOLEM_ADD, GOLEM_DROP, GOLEM_FLIGHT, GOLEM_MERGE_HEAL, GOLEM_MERGE_SPOT, GOLEM_SPOT, GOLEM_SPOT_DELAY, GOLEM_TILES, LOC, LOC_SHAPE,
  MSG, PEBBLE_HIT, PEBBLE_MAX, PEBBLE_TILES, PICK, PICKAXES, PLAYER_START, REFINE_TICKS, ROCK_SIZE, ROCKS, SEQ, SHIELD_HP, SHOCKWAVE,
  SHOCKWAVE_MAX, SHOCKWAVE_THROW, SIZE, SUPPLIED_STACK, SOUND, SPOT, STATION_SIZE, SWING_TICKS, SYMBOL_ADD, SYMBOL_LAYOUTS, SYMBOL_LIFE, THROW_FLIGHT,
  THROW_TICKS, UNDERFOOT, WANDER, WANDER_CHANCE, WANDER_FROM, WANDER_TO, WEAK_FORM, blueCount, blueMax, burnMax, golemHeal, golemSpawn,
  mineMax, tephraMax, throwDelay, throwEnd, zalcanoSpawn, type Pickaxe,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Option ids (index.ts lists them). */
export const SUPPLY_OPTION = 'tephra';
export const SUPPLY_CHOICES = ['Gather', 'Supplied'] as const;
export const LEVEL_OPTION = 'skillLevels';
export const LEVEL_CHOICES = ['99', '90', '80', '70'] as const;

export interface ZalcanoOptions {
  /** Gather: mine, refine and imbue the tephra; Supplied: a full stack of imbued tephra at each standing phase. */
  readonly supply: (typeof SUPPLY_CHOICES)[number];
  /** Mining, Smithing and Runecraft level (the setup has no skilling levels). */
  readonly level: number;
}

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): ZalcanoOptions {
  const lv = Number(o[LEVEL_OPTION]);
  return { supply: o[SUPPLY_OPTION] === 'Supplied' ? 'Supplied' : 'Gather', level: LEVEL_CHOICES.includes(String(lv) as '99') ? lv : 99 };
}

export type AttackKind = 'boulders' | 'pebbles' | 'symbols' | 'golem' | 'formation';
export type Phase = 'standing' | 'downed' | 'dead';
type Action =
  | { readonly kind: 'throw'; readonly target: number; next: number }
  | { readonly kind: 'mine'; next: number }
  | { readonly kind: 'rock' | 'furnace' | 'altar'; next: number };

export interface Symbol { readonly tile: Tile; readonly blue: boolean }

export interface ZalcanoState {
  readonly boss: NpcState;
  phase: Phase;
  /** Real hp, 1000 -> 0 across the downed phases; the npc's hp is the armour while she stands. */
  realHp: number;
  nextAttack: number;
  lastAttack: number;
  last: { formation: number; symbols: number; golem: number };
  attacks: { readonly tick: number; readonly kind: AttackKind }[];
  /** Index into ROCKS of the glowing rock. */
  rock: number;
  symbols: Symbol[];
  symbolsAdded: number;
  tephra: { raw: number; refined: number; imbued: number };
  /** Free inventory slots at the start: raw and refined tephra take one each, the imbued stack one. */
  readonly capacity: number;
  action: Action | null;
  downedUntil: number;
  standTick: number;
  deathTick: number;
  falls: number[];
  stands: number[];
  golems: Set<number>;
  wander: Tile | null;
  wanderedSince: number;
  blueMessage: number;
}

export interface ZalcanoInstance extends EncounterInstance { readonly state: ZalcanoState }

interface Area { readonly x: number; readonly y: number; readonly size: number }
/** Chebyshev distance from a tile to an area, 0 inside it. */
const distTo = (p: Tile, a: Area): number =>
  Math.max(Math.max(a.x - p.x, 0, p.x - (a.x + a.size - 1)), Math.max(a.y - p.y, 0, p.y - (a.y + a.size - 1)));
const onSymbol = (p: Tile, s: Symbol): boolean => p.x >= s.tile.x && p.x < s.tile.x + 3 && p.y >= s.tile.y && p.y < s.tile.y + 3;

/** The tile beside one of the boss's edges (never a corner) nearest the golem: it merges only edge-adjacent (R 8 of 9). */
export function mergeTile(golem: Tile, boss: Tile): Tile {
  const x = Math.max(boss.x, Math.min(boss.x + SIZE - 1, golem.x));
  const y = Math.max(boss.y, Math.min(boss.y + SIZE - 1, golem.y));
  const sides = [T(boss.x - 1, y), T(boss.x + SIZE, y), T(x, boss.y - 1), T(x, boss.y + SIZE)];
  const d = (a: Tile) => Math.max(Math.abs(a.x - golem.x), Math.abs(a.y - golem.y));
  return sides.reduce((a, b) => (d(b) < d(a) ? b : a));
}
export function edgeAdjacent(golem: Tile, boss: Tile): boolean {
  const inX = golem.x >= boss.x && golem.x < boss.x + SIZE;
  const inY = golem.y >= boss.y && golem.y < boss.y + SIZE;
  return (inX && (golem.y === boss.y - 1 || golem.y === boss.y + SIZE)) || (inY && (golem.x === boss.x - 1 || golem.x === boss.x + SIZE));
}

export function createFight(ctx: EncounterContext): ZalcanoInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(zalcanoSpawn());
  const free = ctx.world.player.inventory.filter((x) => x === null).length;
  const s: ZalcanoState = {
    boss, phase: 'standing', realHp: boss.maxHp, nextAttack: ctx.now + FIRST_ATTACK, lastAttack: -Infinity,
    last: { formation: -Infinity, symbols: -Infinity, golem: -Infinity }, attacks: [], rock: FIRST_ROCK, symbols: [], symbolsAdded: -1,
    tephra: { raw: 0, refined: 0, imbued: 0 }, capacity: free, action: null, downedUntil: -1, standTick: -Infinity, deathTick: -1,
    falls: [], stands: [], golems: new Set(), wander: null, wanderedSince: -Infinity, blueMessage: -Infinity,
  };
  ROCKS.forEach((r, i) => ctx.addLoc({ id: i === s.rock ? LOC.rockActive : LOC.rockPartial, tile: r.tile, shape: LOC_SHAPE, rotation: r.rotation }));
  if (o.supply === 'Supplied') s.tephra.imbued = SUPPLIED_STACK;

  const pending: { at: number; run: (c: EncounterContext) => void }[] = [];
  const later = (c: EncounterContext, ticks: number, run: (c: EncounterContext) => void): void => {
    pending.push({ at: c.now + ticks, run });
  };
  const rng = () => ctx.world.rng;
  /** The best pickaxe worn or carried, null = none. */
  const pickaxe = (c: EncounterContext): Pickaxe | null => {
    const p = c.world.player;
    let best: Pickaxe | null = null;
    for (const st of [p.equipment.weapon, ...p.inventory]) {
      const k = st ? PICKAXES.get(st.id) : undefined;
      if (k && (!best || k.level > best.level)) best = k;
    }
    return best;
  };
  const pickaxeLevel = (c: EncounterContext): number => pickaxe(c)?.level ?? -1;
  /** Ticks to the next roll of the pickaxe (W Pickaxe: some roll a tick early). */
  const swing = (c: EncounterContext): number => {
    const k = pickaxe(c);
    if (!k) return SWING_TICKS;
    return k.fast > 0 && rng().next() < k.fast ? k.ticks - 1 : k.ticks;
  };
  const bossArea = (): Area => ({ x: boss.tile.x, y: boss.tile.y, size: SIZE });
  const centre = (): Tile => T(boss.tile.x + (SIZE >> 1), boss.tile.y + (SIZE >> 1));
  let removed = false;
  /** A random tile of the box with no loc on it (Collision.Object). */
  const randomTile = (c: EncounterContext, box: { x0: number; x1: number; y0: number; y1: number }): Tile | null => {
    for (let i = 0; i < 20; i++) {
      const x = box.x0 + rng().int(box.x1 - box.x0), y = box.y0 + rng().int(box.y1 - box.y0);
      if ((c.world.collision.flags(x, y, 0) & 0x100) === 0) return T(x, y);
    }
    return null;
  };
  const held = (): number => s.tephra.raw + s.tephra.refined + (s.tephra.imbued > 0 ? 1 : 0);

  // ---- The armour, the fall and the real hp ----

  function clearSymbols(c: EncounterContext): void {
    for (const sym of s.symbols) c.removeLoc(sym.tile, LOC_SHAPE);
    s.symbols = [];
  }

  function fall(c: EncounterContext): void {
    s.phase = 'downed';
    s.falls.push(c.now);
    c.transformNpc(boss, WEAK_FORM);
    c.playSeq(refOf(boss), SEQ.fall);
    c.setNpcHp(boss, s.realHp);
    c.message(MSG.falls);
    clearSymbols(c);
    for (const g of [...s.golems]) {
      const n = c.world.npc(g);
      if (n) c.despawnNpc(n);
    }
    s.golems.clear();
    s.wander = null;
    if (s.action?.kind === 'throw') s.action = null;
    s.downedUntil = c.now + DOWNED.min + rng().int(DOWNED.max - DOWNED.min);
  }

  function standUp(c: EncounterContext): void {
    s.phase = 'standing';
    s.standTick = c.now;
    s.stands.push(c.now);
    c.transformNpc(boss, ARMOURED_FORM);
    c.playSeq(refOf(boss), SEQ.standUp);
    c.setNpcHp(boss, SHIELD_HP);
    c.message(MSG.stands);
    if (s.action?.kind === 'mine') s.action = null;
    s.nextAttack = c.now + AFTER_STAND;
    later(c, SHOCKWAVE, shockwave);
  }

  function shockwave(c: EncounterContext): void {
    s.tephra = { raw: 0, refined: 0, imbued: o.supply === 'Supplied' ? SUPPLIED_STACK : 0 };
    if (s.action && s.action.kind !== 'rock') s.action = null;
    c.message(MSG.shockwave);
    const p = c.world.player.tile;
    if (c.world.player.dead || distTo(p, bossArea()) > 1) return;
    // Thrown 2 tiles straight away from her centre (R t1230, t1491); the game slides the player (exact move).
    const m = centre();
    const dx = Math.sign(p.x - m.x) || -1, dy = Math.sign(p.y - m.y) || -1;
    c.placePlayer(T(p.x + dx * SHOCKWAVE_THROW, p.y + dy * SHOCKWAVE_THROW));
    c.playSeq(PLAYER, SEQ.flyback);
    c.spotAnim(PLAYER, SPOT.stunned, 124);
    c.sound(SOUND.shockwave);
    c.sound(SOUND.shockwave2, 20);
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'typeless', maxHit: SHOCKWAVE_MAX, prayerTick: c.now + 1, applyTick: c.now + 1,
      accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Zalcano shockwave',
    });
  }

  /** Tephra landing on her armour: the breaking hit drops her the same tick (R t235). */
  function tephraLands(c: EncounterContext, target: number, dmg: number): void {
    if (target !== boss.index) {
      const g = c.world.npc(target);
      if (g && !g.dead) c.damageNpc(g, Math.min(dmg, g.hp), PLAYER);
      return;
    }
    if (s.phase !== 'standing' || boss.dead) return;
    if (dmg >= boss.hp) {
      // Armour never kills: land the splat on 1 hp, then fall.
      c.setNpcHp(boss, dmg + 1);
      c.damageNpc(boss, dmg, PLAYER);
      fall(c);
      return;
    }
    c.damageNpc(boss, dmg, PLAYER);
  }

  function throwTephra(c: EncounterContext, target: NpcState): void {
    const p = c.world.player.tile;
    const golem = target.index !== boss.index;
    const m = golem ? target.tile : centre();
    const end = throwEnd(Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)));
    let max = tephraMax(o.level, o.level);
    let dmg = rng().int(max);
    if (s.symbols.some((sym) => sym.blue && onSymbol(p, sym))) {
      max = blueMax(max);
      dmg = Math.max(rng().int(max), rng().int(max));
      if (c.now >= s.blueMessage + BLUE_MESSAGE_TICKS) {
        s.blueMessage = c.now;
        c.spotAnim(PLAYER, SPOT.empower, 0);
        c.message(MSG.blue);
        c.sound(SOUND.empower);
      }
    }
    c.playSeq(PLAYER, SEQ.throw);
    c.projectile({
      spotAnimId: SPOT.tephra, source: PLAYER, sourceTile: p, target: refOf(target), startCycle: THROW_FLIGHT.start, endCycle: end,
      startHeight: THROW_FLIGHT.startHeight, endHeight: golem ? THROW_FLIGHT.golemEndHeight : THROW_FLIGHT.endHeight,
      slope: THROW_FLIGHT.slope, progress: THROW_FLIGHT.progress,
    });
    c.sound(SOUND.throw);
    c.sound(SOUND.throwLand, end);
    c.sound(SOUND.throwLand2, end);
    s.tephra.imbued--;
    if (s.tephra.imbued === 0) c.message(MSG.last);
    const idx = target.index;
    later(c, throwDelay(end), (c2) => tephraLands(c2, idx, dmg));
  }

  function mineSwing(c: EncounterContext): void {
    const max = mineMax(o.level, pickaxeLevel(c));
    const dmg = rng().int(max);
    c.playSeq(PLAYER, SEQ.mine);
    if (dmg > 0) {
      c.message(MSG.chip);
      c.sound(SOUND.mine);
    }
    later(c, CHIP_DELAY, (c2) => {
      // A chip on the tick she stands has its line but no splat (R t613, t1223, t2499).
      if (s.phase !== 'downed' || boss.dead) return;
      const d = Math.min(dmg, boss.hp);
      s.realHp -= d;
      c2.damageNpc(boss, d, PLAYER);
    });
  }

  // ---- Her attacks ----

  function pickAttack(c: EncounterContext): AttackKind {
    const r = () => rng().next();
    const since = (t: number) => c.now - t;
    const f = since(s.last.formation);
    const y = since(s.last.symbols);
    if (f >= PICK.formationForced) return 'formation';
    if (y >= PICK.symbolsForced) return 'symbols';
    if (f >= 60 && r() < PICK.formationAt60) return 'formation';
    if (f >= PICK.formationMin && f < 60 && r() < PICK.formationAt50) return 'formation';
    if (y >= PICK.symbolsMin && r() < PICK.symbolsChance) return 'symbols';
    // A golem only once the armour is damaged (UNVERIFIED: the recording's first golem came after the first throws).
    if (since(s.last.golem) >= PICK.golemMin && boss.hp < SHIELD_HP && r() < PICK.golemChance) return 'golem';
    return r() < PICK.pebbleChance ? 'pebbles' : 'boulders';
  }

  function attack(c: EncounterContext, kind: AttackKind): void {
    s.attacks.push({ tick: c.now, kind });
    s.lastAttack = c.now;
    s.wander = null;
    if (kind === 'formation' || kind === 'symbols' || kind === 'golem') s.last[kind] = c.now;
    const p = c.world.player.tile;
    if (kind === 'boulders') {
      c.faceTile(boss, p);
      c.playSeq(refOf(boss), SEQ.rockfall);
      const tiles: Tile[] = [p];
      for (let i = 1; i < BOULDERS; i++) {
        const t = randomTile(c, BOULDER_BOX);
        if (t && !tiles.some((x) => x.x === t.x && x.y === t.y)) tiles.push(t);
      }
      for (const t of tiles) {
        c.mapAnim(t, SPOT.boulder, 0, BOULDER_SHADOW_DELAY);
        c.soundAt(t, SOUND.boulder, 10, 240);
      }
      const on = () => tiles.some((t) => t.x === c.world.player.tile.x && t.y === c.world.player.tile.y);
      c.queueHitIf({
        source: refOf(boss), target: PLAYER, style: 'typeless', minHit: 1, maxHit: BOULDER_MAX, prayerTick: c.now + BOULDER_HIT,
        applyTick: c.now + BOULDER_HIT, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Zalcano boulder',
      }, () => !on() || s.phase === 'dead');
    } else if (kind === 'pebbles') {
      c.faceTile(boss, p);
      c.playSeq(refOf(boss), SEQ.rockfall);
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', maxHit: PEBBLE_MAX, prayerTick: c.now + PEBBLE_HIT, applyTick: c.now + PEBBLE_HIT,
        accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Zalcano pebbles',
      });
      later(c, PEBBLE_HIT, (c2) => {
        c2.spotAnim(PLAYER, SPOT.pebbles, 92);
        for (let i = 0; i < PEBBLE_TILES; i++) {
          const t = randomTile(c2, BOULDER_BOX);
          if (t) c2.mapAnim(t, SPOT.pebbles, 92);
        }
        c2.sound(SOUND.pebbles, 15);
      });
    } else if (kind === 'symbols') {
      c.playSeq(refOf(boss), SEQ.symbols);
      later(c, SYMBOL_ADD, (c2) => {
        if (s.phase !== 'standing') return;
        clearSymbols(c2);
        const layout = SYMBOL_LAYOUTS[rng().int(SYMBOL_LAYOUTS.length - 1)]!;
        const blue = new Set<number>();
        while (blue.size < blueCount(layout.length)) blue.add(rng().int(layout.length - 1));
        s.symbols = layout.map(([x, y], i) => ({ tile: T(x, y), blue: blue.has(i) }));
        s.symbolsAdded = c2.now;
        for (const sym of s.symbols) c2.addLoc({ id: sym.blue ? LOC.symbolBlue : LOC.symbolOrange, tile: sym.tile, shape: LOC_SHAPE, rotation: 0 });
        const added = c2.now;
        later(c2, SYMBOL_LIFE, (c3) => {
          if (s.symbolsAdded === added) clearSymbols(c3);
        });
      });
    } else if (kind === 'golem') {
      const tile = GOLEM_TILES[rng().int(GOLEM_TILES.length - 1)]!;
      c.faceTile(boss, tile);
      c.playSeq(refOf(boss), SEQ.golem);
      c.projectileToTile({
        spotAnimId: SPOT.golemBall, source: refOf(boss), sourceTile: centre(), targetTile: tile, startCycle: GOLEM_FLIGHT.start,
        endCycle: GOLEM_FLIGHT.end, startHeight: GOLEM_FLIGHT.startHeight, endHeight: GOLEM_FLIGHT.endHeight, slope: GOLEM_FLIGHT.slope,
        progress: GOLEM_FLIGHT.progress,
      });
      later(c, GOLEM_SPOT, (c2) => {
        c2.mapAnim(tile, SPOT.golemSpawn, 28, GOLEM_SPOT_DELAY);
        c2.soundAt(tile, SOUND.golemSpawn, 10, GOLEM_SPOT_DELAY);
      });
      later(c, GOLEM_ADD, (c2) => {
        if (s.phase !== 'standing') return;
        const g = c2.spawnNpc(golemSpawn(tile));
        c2.face(g, refOf(boss));
        s.golems.add(g.index);
        controllers.set(g.index, golemController());
      });
    } else {
      const r = ROCKS[s.rock]!;
      const mid = T(r.tile.x + 1, r.tile.y + 1);
      c.faceTile(boss, mid);
      c.playSeq(refOf(boss), SEQ.formation);
      c.projectileToTile({
        spotAnimId: SPOT.formationBall, source: refOf(boss), sourceTile: centre(), targetTile: mid, startCycle: FORMATION_FLIGHT.start,
        endCycle: FORMATION_FLIGHT.end, startHeight: FORMATION_FLIGHT.startHeight, endHeight: FORMATION_FLIGHT.endHeight,
        slope: FORMATION_FLIGHT.slope, progress: FORMATION_FLIGHT.progress,
      });
      const near = () => {
        const q = c.world.player.tile;
        return Math.max(Math.abs(q.x - mid.x), Math.abs(q.y - mid.y)) <= FORMATION_REACH;
      };
      c.queueHitIf({
        source: refOf(boss), target: PLAYER, style: 'typeless', minHit: FORMATION_DAMAGE.min, maxHit: FORMATION_DAMAGE.max,
        prayerTick: c.now + FORMATION_HIT, applyTick: c.now + FORMATION_HIT, accuracy: 'always', blockedByPrayer: false, capped: false,
        label: 'Zalcano rock formation',
      }, () => !near() || s.phase === 'dead');
      const old = s.rock;
      later(c, FORMATION_HIT, (c2) => {
        c2.locAnim(r.tile, SEQ.shatter);
        c2.soundAt(mid, SOUND.formation, 16);
        // A different rock glows on the explosion tick, the shattered one dims a tick later (R).
        let next = rng().int(ROCKS.length - 2);
        if (next >= old) next++;
        s.rock = next;
        const n = ROCKS[next]!;
        c2.addLoc({ id: LOC.rockActive, tile: n.tile, shape: LOC_SHAPE, rotation: n.rotation });
        if (s.action?.kind === 'rock') s.action = null;
        later(c2, 1, (c3) => c3.addLoc({ id: LOC.rockPartial, tile: r.tile, shape: LOC_SHAPE, rotation: r.rotation }));
      });
    }
  }

  // ---- Npc controllers ----

  const bossController: NpcController = {
    tick(n, c) {
      if (s.phase === 'dead') return;
      if (s.phase === 'downed') {
        if (c.now >= s.downedUntil) standUp(c);
        return;
      }
      if (c.now >= s.nextAttack) {
        attack(c, pickAttack(c));
        s.nextAttack = c.now + ATTACK_TICKS;
        return;
      }
      // Wander inside her box between attacks (R), never during the shockwave.
      if (c.now <= s.standTick + SHOCKWAVE) return;
      if (!s.wander && c.now - s.lastAttack >= WANDER_FROM && c.now - s.lastAttack <= WANDER_TO && s.wanderedSince < s.lastAttack && rng().next() < WANDER_CHANCE) {
        const t = T(WANDER.x0 + rng().int(WANDER.x1 - WANDER.x0), WANDER.y0 + rng().int(WANDER.y1 - WANDER.y0));
        if (t.x !== n.tile.x || t.y !== n.tile.y) {
          s.wander = t;
          s.wanderedSince = c.now;
        }
      }
      if (s.wander) {
        if (!c.stepToward(n, s.wander) || (n.tile.x === s.wander.x && n.tile.y === s.wander.y)) s.wander = null;
      }
    },
    onDeath(n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      s.action = null;
      c.playSeq(refOf(n), SEQ.death, 30);
    },
  };

  function golemController(): NpcController {
    let merging = false;
    return {
      tick(g, c) {
        if (g.dead || merging) return;
        if (edgeAdjacent(g.tile, boss.tile)) {
          merging = true;
          c.playSeq(refOf(g), SEQ.golemMerge, 25);
          later(c, GOLEM_MERGE_SPOT, (c2) => {
            if (!g.dead && s.golems.has(g.index)) c2.spotAnim(refOf(g), SPOT.golemSpawn, 38);
          });
          later(c, GOLEM_MERGE_HEAL, (c2) => {
            if (g.dead || !s.golems.has(g.index)) return;
            if (s.phase === 'standing') {
              const heal = Math.min(golemHeal(g.hp), SHIELD_HP - boss.hp);
              if (heal > 0) c2.heal(boss, heal, true);
            }
            s.golems.delete(g.index);
            c2.despawnNpc(g);
          });
          return;
        }
        c.stepToward(g, mergeTile(g.tile, boss.tile));
      },
      onDeath(g, c) {
        // Killed, it drops 16..24 imbued tephra (W); counted straight into the stack here.
        if (s.golems.delete(g.index)) s.tephra.imbued += GOLEM_DROP.min + rng().int(GOLEM_DROP.max - GOLEM_DROP.min);
        later(c, 1, (c2) => c2.despawnNpc(g));
      },
    };
  }

  const controllers = new Map<number, NpcController>([[boss.index, bossController]]);

  // ---- The player's actions ----

  const still = (c: EncounterContext) => {
    const p = c.world.player;
    return p.tile.x === p.prevTile.x && p.tile.y === p.prevTile.y && p.route.length === 0;
  };

  function playerActions(c: EncounterContext): void {
    const p = c.world.player;
    if (p.dead) return;
    const a = s.action;
    if (a?.kind === 'throw') {
      if (c.now < a.next) return;
      const t = c.world.npc(a.target);
      if (!t || t.dead || (t.index === boss.index && s.phase !== 'standing')) {
        s.action = null;
        return;
      }
      if (s.tephra.imbued <= 0) {
        c.message(MSG.noTephra);
        s.action = null;
        return;
      }
      throwTephra(c, t);
      a.next = c.now + THROW_TICKS;
      return;
    }
    if (a?.kind === 'mine') {
      if (s.phase !== 'downed' || distTo(p.tile, bossArea()) !== 1) {
        s.action = null;
        return;
      }
      if (c.now >= a.next) {
        mineSwing(c);
        a.next = c.now + swing(c);
      }
      return;
    }
    if (o.supply !== 'Gather' || s.phase === 'dead') return;
    if (!still(c)) {
      s.action = null;
      return;
    }
    // Stand-ins for the loc ops: next to the glowing rock, the furnace or the altar.
    const r = ROCKS[s.rock]!;
    const at = distTo(p.tile, { x: r.tile.x, y: r.tile.y, size: ROCK_SIZE }) === 1 ? 'rock'
      : distTo(p.tile, { x: FURNACE.x, y: FURNACE.y, size: STATION_SIZE }) === 1 ? 'furnace'
        : distTo(p.tile, { x: ALTAR.x, y: ALTAR.y, size: STATION_SIZE }) === 1 ? 'altar' : null;
    if (!at) {
      s.action = null;
      return;
    }
    if (at === 'rock') {
      if (pickaxeLevel(c) < 0 || held() >= s.capacity) return;
      if (s.action?.kind !== 'rock') {
        s.action = { kind: 'rock', next: c.now + swing(c) };
        c.playSeq(PLAYER, SEQ.mine);
        c.message(MSG.swingRock);
        return;
      }
      if (c.now < s.action.next) return;
      s.action.next = c.now + swing(c);
      s.tephra.raw++;
      c.playSeq(PLAYER, SEQ.mine);
      c.message(MSG.mined);
      c.sound(SOUND.mine);
      return;
    }
    const from = at === 'furnace' ? 'raw' : 'refined';
    if (s.tephra[from] <= 0) {
      s.action = null;
      return;
    }
    if (s.action?.kind !== at) s.action = { kind: at, next: c.now };
    if (c.now < s.action.next) return;
    s.action.next = c.now + REFINE_TICKS;
    s.tephra[from]--;
    if (at === 'furnace') s.tephra.refined++;
    else s.tephra.imbued++;
    c.playSeq(PLAYER, at === 'furnace' ? SEQ.furnace : SEQ.imbue);
    c.message(at === 'furnace' ? MSG.smelt : MSG.imbue);
  }

  function hazards(c: EncounterContext): void {
    const p = c.world.player;
    if (p.dead || s.phase === 'dead') return;
    // An orange symbol burns each tick the player stands in it (R), more the older it is.
    if (s.symbols.some((sym) => !sym.blue && onSymbol(p.tile, sym))) {
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', maxHit: burnMax(c.now - s.symbolsAdded), prayerTick: c.now, applyTick: c.now,
        accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Zalcano symbol',
      });
      c.spotAnim(PLAYER, SPOT.burn, 0);
      c.message(MSG.burn);
    }
    if (s.phase === 'downed' && distTo(p.tile, bossArea()) === 0) {
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', minHit: UNDERFOOT.min, maxHit: UNDERFOOT.max, prayerTick: c.now,
        applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Zalcano underfoot',
      });
    }
  }

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      for (;;) {
        const due = pending.filter((e) => e.at <= c.now);
        if (due.length === 0) break;
        for (const e of due) pending.splice(pending.indexOf(e), 1);
        for (const e of due) e.run(c);
      }
      // Removed 9 ticks after the death seq (R).
      if (s.phase === 'dead' && !removed && c.now >= s.deathTick + 1 + DEATH_DESPAWN) {
        removed = true;
        c.despawnNpc(boss);
      }
      hazards(c);
      playerActions(c);
      c.setBossBarExtra(s.phase === 'standing' ? { value: Math.min(s.tephra.imbued, SUPPLIED_STACK), max: SUPPLIED_STACK } : null);
    },
    onPacket(packet: InputPacket, c) {
      if (packet.kind === 'walk') {
        s.action = null;
        return false;
      }
      if (packet.kind !== 'opnpc' && packet.kind !== 'cast') return false;
      const t = c.world.npc(packet.index);
      if (!t || (t.index !== boss.index && !s.golems.has(t.index))) return false;
      if (t.dead) return true;
      if (t.index === boss.index && s.phase === 'downed') {
        if (pickaxeLevel(c) < 0) {
          c.message(MSG.noPickaxe);
          return true;
        }
        // The encounter cannot walk the player (docs/bosses/zalcano.md 9): Mine works from a tile beside her.
        if (distTo(c.world.player.tile, bossArea()) !== 1) {
          c.message("You can't reach that.");
          return true;
        }
        if (s.action?.kind === 'mine') return true;
        s.action = { kind: 'mine', next: c.now + swing(c) };
        c.message(MSG.swingZalcano);
        c.playSeq(PLAYER, SEQ.mine);
        return true;
      }
      if (s.phase !== 'standing') return true;
      if (s.tephra.imbued <= 0) {
        c.message(MSG.noTephra);
        s.action = null;
        return true;
      }
      if (s.action?.kind === 'throw' && s.action.target === t.index) return true;
      // One throw on the click tick, then every 3 ticks until the player acts or runs out (R).
      throwTephra(c, t);
      s.action = { kind: 'throw', target: t.index, next: c.now + THROW_TICKS };
      return true;
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.phase === 'dead' && c.now >= s.deathTick + 1 + DEATH_DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'tephra') s.tephra.imbued = Math.max(s.tephra.imbued, SUPPLIED_STACK);
      else if (id === 'down' && s.phase === 'standing') {
        c.damageNpc(boss, boss.hp - 1, PLAYER);
        fall(c);
      } else if (id === 'boulders' || id === 'pebbles' || id === 'symbols' || id === 'golem' || id === 'formation') {
        if (s.phase === 'standing') {
          attack(c, id);
          s.nextAttack = c.now + ATTACK_TICKS;
        }
      }
    },
  };
}
