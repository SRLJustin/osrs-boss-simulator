// The running Akkha fight (docs/bosses/akkha.md): his three styles and the prayer that matches, the memory blast and
// trailing orbs specials, the shadows at each fifth of his hitpoints and their slam, and the final stand with its
// unstable orbs. Solo only: Detonate needs a second player.

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState, Tile } from '../../shared';
import {
  BLAST_HIT, BLAST_READ, BURN, BURN_SAY, COMBAT_SKILLS, DARKNESS, DESPAWN_DELAY, ELEMENT, ELEMENT_MESSAGE, ELEMENT_SPOT, FINAL, FORM_DELAY, GLOW_LOCS,
  GLOW_SHAPE, GLOW_TILES, ICE, INWARD, LIGHTNING_TICKS, MELEE_DELAY, MEMORY, NPC, ORB_BOX, ORB_HIT, ORB_SPAWNS, PLAYER_START, PRAYED_SHARE, PROJECTILE,
  RETURN_TILES, SEQ, SHADOW_CHARGE, SHADOW_SPAWN_DELAY, SHADOW_TILES, SLAM_DELAY, SOUND, SOUND_RANGE, SPOT, STALL_TICKS, STYLES, THRESHOLDS, TRAIL,
  blastDelay, bossSpawn, firstBlastAfterGlow, flightCycles, flightTicks, inArena, inOrbOctagon, maxHit, orbDirections, orbSpawn,
  quadrantOf, quadrantTiles, readSettings, scaleDamage, pathPercent, shadowSpawn, slamDelay, unstableHit,
  type Element, type Quadrant, type Settings, type Style,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const same = (a: { readonly x: number; readonly y: number }, b: { readonly x: number; readonly y: number }): boolean => a.x === b.x && a.y === b.y;
const QUADRANTS: readonly Quadrant[] = [0, 1, 2, 3];
const PROTECT = { melee: 'protect_from_melee', ranged: 'protect_from_missiles', magic: 'protect_from_magic' } as const;

export const MESSAGES = {
  shadows: 'Shadows appear throughout the room!',
  restored: 'The shadows in the room are restored!',
  immune: 'Akkha is currently immune to your attacks, but his shadows are still disrupted.',
  glow: 'Sections of the room start to glow...',
  // The current wording [REC rev 239 LEFT-JUSTIN t1582 / t1763, RIGHT-JUSTIN t1512]; rev 234-235 said "behind you!".
  trailStart: 'Magical orbs begin to materialise around you!',
  trailEnd: 'The magical orbs stop materialising.',
  finalStand: 'Akkha makes his final stand!',
} as const;

export type Special = 'memory' | 'trail';

interface Memory {
  readonly cast: number;
  readonly glows: readonly Quadrant[];
  readonly blasts: readonly number[];
  readonly reappear: number;
}

interface Orb {
  readonly npc: NpcState;
  readonly element: Element;
  readonly until: number;
}

interface Unstable {
  readonly npc: NpcState;
  readonly dx: number;
  readonly dy: number;
  stopped: number;
}

export interface AkkhaInstance extends EncounterInstance {
  readonly settings: Settings;
  /** The live Akkha npc (null while he is away in a memory blast). */
  readonly boss: NpcState | null;
  readonly state: {
    style: Style;
    autos: number;
    nextSpecial: Special;
    attackTick: number;
    /** Thresholds reached (0..4). */
    phase: number;
    /** Quadrant whose shadow fell this phase: where he can be hurt. */
    open: Quadrant | null;
    readonly spent: ReadonlySet<Quadrant>;
    readonly shadows: ReadonlyMap<Quadrant, NpcState>;
    charge: number;
    memory: Memory | null;
    trailUntil: number;
    readonly orbs: readonly Orb[];
    final: number;
    readonly unstable: readonly Unstable[];
    readonly finalShadows: readonly NpcState[];
    finalHits: number;
    deathTick: number;
    /** The next memory blast's symbol order instead of a random one (recorded-fight checks). */
    glowOrder: readonly Quadrant[] | null;
  };
}

export function createFight(c0: EncounterContext): AkkhaInstance {
  const settings = readSettings(c0.options);
  const { raid, path } = settings;
  const R = (): number => c0.world.rng.next();
  const roll = (n: number): number => Math.floor(R() * n);
  const scaled = (v: number): number => Math.floor((scaleDamage(v, raid) * pathPercent(path)) / 100);

  c0.placePlayer(PLAYER_START);
  let boss: NpcState | null = c0.spawnNpc(bossSpawn(settings));
  c0.setTarget(boss, PLAYER);
  c0.face(boss, PLAYER);
  c0.setNpcOverhead(boss, 'melee');
  const maxHp = boss.maxHp;

  const s = {
    style: 'melee' as Style,
    autos: 0,
    nextSpecial: (R() < 0.5 ? 'memory' : 'trail') as Special,
    attackTick: 0,
    lastAttack: 0,
    phase: 0,
    open: null as Quadrant | null,
    spent: new Set<Quadrant>(),
    shadows: new Map<Quadrant, NpcState>(),
    dying: new Map<NpcState, number>(),
    charge: 0,
    memory: null as Memory | null,
    trailFrom: -1,
    trailUntil: -1,
    orbs: [] as Orb[],
    final: -1,
    corner: 0 as Quadrant,
    unstable: [] as Unstable[],
    finalShadows: [] as NpcState[],
    finalHits: 0,
    deathTick: -1,
    lastTile: PLAYER_START as Tile,
    savedHp: 0,
    backTick: -1,
    burnUntil: -1,
    iceUntil: -1,
    glowOrder: null as readonly Quadrant[] | null,
  };

  // ---- scheduler ----
  const jobs = new Map<number, (() => void)[]>();
  let current: EncounterContext = c0;
  function at(t: number, fn: () => void): void {
    if (t <= current.now) {
      fn();
      return;
    }
    const list = jobs.get(t) ?? [];
    list.push(fn);
    jobs.set(t, list);
  }

  // ---- helpers ----

  const centreOf = (n: NpcState): Tile => ({ x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane });
  const thresholdHp = (phase: number): number => (phase < THRESHOLDS.length ? Math.floor((maxHp * THRESHOLDS[phase]!) / 100) : 0);
  const player = () => current.world.player;

  /** A hit no prayer or roll changes. */
  function hazard(c: EncounterContext, label: string, min: number, max: number, applyIn = 0): void {
    c.queueHit({
      source: boss ? refOf(boss) : { kind: 'npc', index: -1 }, target: PLAYER, style: 'typeless', minHit: min, maxHit: max,
      prayerTick: c.now, applyTick: c.now + applyIn, accuracy: 'always', blockedByPrayer: false, capped: true, label,
    });
  }

  function drainCombat(c: EncounterContext, by: number): void {
    for (const k of COMBAT_SKILLS) c.setPlayerSkill(k, c.world.player.skills[k].current - by);
  }

  /** The quadrant element's after-effect of a blast, slam or trail orb (data.ts BURN / DARKNESS / ICE). */
  function elementEffect(c: EncounterContext, element: Element): void {
    const t = c.now;
    if (element === 'burn') {
      // A burn already running is left to finish (UNVERIFIED: no recorded re-ignite in a solo).
      if (t <= s.burnUntil) return;
      s.burnUntil = t + BURN.out;
      c.message(ELEMENT_MESSAGE.burn);
      c.sayPlayer(BURN_SAY);
      for (let i = 0; i < BURN.hits; i++)
        at(t + BURN.first + i * BURN.every, () => {
          if (player().dead) return;
          current.spotAnim(PLAYER, SPOT.burning, 124, 30);
          current.sound(SOUND.burn, 30);
          hazard(current, 'Akkha burn', BURN.damage, BURN.damage, 1);
        });
      at(t + BURN.out, () => current.message(ELEMENT_MESSAGE.burnOut));
    } else if (element === 'lightning') {
      c.message(ELEMENT_MESSAGE.lightning);
      for (const p of Object.values(PROTECT)) c.disablePrayer(p, t + LIGHTNING_TICKS, ELEMENT_MESSAGE.lightning);
    } else if (element === 'darkness') {
      c.message(ELEMENT_MESSAGE.darkness);
      c.sound(SOUND.darkness);
      drainCombat(c, DARKNESS.drain);
      for (let i = 1; i <= DARKNESS.hits; i++)
        at(t + i, () => {
          if (player().dead) return;
          current.sound(SOUND.darkness);
          hazard(current, 'Akkha darkness', DARKNESS.damage, DARKNESS.damage);
          drainCombat(current, DARKNESS.drainEach);
        });
    } else {
      c.message(ELEMENT_MESSAGE.freeze);
      c.modifyPlayer({ attackSpeedDelta: ICE.slow });
      s.iceUntil = t + ICE.ticks;
      const until = s.iceUntil;
      at(until, () => {
        if (s.iceUntil !== until) return;
        current.modifyPlayer({ attackSpeedDelta: 0 });
        current.message(ELEMENT_MESSAGE.thaw);
      });
    }
  }

  /**
   * A blast or slam over some quadrants: graphics per tile (`delay` from a tile's distance to the centre), then one hit
   * BLAST_READ ticks on if the player ended this tick in one of them (data.ts BLAST_READ).
   */
  function sweep(c: EncounterContext, quads: readonly Quadrant[], delay: (d: number) => number, label: string): void {
    for (const q of quads) for (const { tile, d } of quadrantTiles(q)) c.mapAnim(tile, ELEMENT_SPOT[ELEMENT[q]!], 0, delay(d));
    at(c.now + BLAST_READ, () => {
      const p = player();
      if (p.dead || !inArena(p.tile)) return;
      const q = quadrantOf(p.tile);
      if (!quads.includes(q)) return;
      hazard(current, label, scaled(BLAST_HIT.min), scaled(BLAST_HIT.max));
      elementEffect(current, ELEMENT[q]!);
    });
  }

  // ---- the boss ----

  function switchStyle(c: EncounterContext): void {
    s.style = STYLES[(STYLES.indexOf(s.style) + 1) % STYLES.length]!;
    if (boss) c.setNpcOverhead(boss, s.style);
  }

  function attack(c: EncounterContext, n: NpcState): void {
    const ref = refOf(n);
    const max = maxHit(s.style, raid, path);
    const prayedMax = Math.floor(max * PRAYED_SHARE[s.style]);
    s.lastAttack = c.now;
    s.attackTick = c.now + n.spawn.combat.attackSpeed;
    s.autos++;
    if (s.style === 'melee') {
      c.playSeq(ref, SEQ.melee);
      c.queueHit({
        source: ref, target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: max, prayed: { minHit: 0, maxHit: prayedMax },
        prayerTick: c.now, applyTick: c.now + MELEE_DELAY, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Akkha melee',
      });
      return;
    }
    const ranged = s.style === 'ranged';
    c.playSeq(ref, ranged ? SEQ.ranged : SEQ.magic);
    const p = player();
    // Keep Back: a melee hit with no animation on a player within a tile of him, the tick after [W].
    if (settings.keepBack && c.world.distance({ ...n.tile, size: n.spawn.size }, { ...p.tile, size: 1 }) <= 1) {
      const melee = maxHit('melee', raid, path);
      c.queueHit({
        source: ref, target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: melee, prayed: { minHit: 0, maxHit: Math.floor(melee * PRAYED_SHARE.melee) },
        prayerTick: c.now + 1, applyTick: c.now + 1, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Akkha Keep Back',
      });
    }
    // The flight is fixed from the attack tick's distance, so the hit can be queued now (the game measures at launch,
    // two ticks later: UNVERIFIED difference when the player moves in between).
    const send = c.now + PROJECTILE.delay;
    const centre = centreOf(n);
    const cycles = flightCycles(ranged ? 'ranged' : 'magic', Math.max(Math.abs(p.tile.x - centre.x), Math.abs(p.tile.y - centre.y)));
    at(send, () => {
      const cur = boss;
      if (!cur || cur.dead) return;
      const from = centreOf(cur);
      current.projectile({
        spotAnimId: ranged ? SPOT.rangedTravel : SPOT.magicTravel, source: refOf(cur), sourceTile: from, target: PLAYER,
        startCycle: 0, endCycle: cycles, startHeight: PROJECTILE.startHeight, endHeight: PROJECTILE.endHeight,
        slope: PROJECTILE.slope, progress: PROJECTILE.progress,
      });
      current.sound(ranged ? SOUND.rangedImpact : SOUND.magicImpact, cycles);
      if (!ranged) current.spotAnim(PLAYER, SPOT.magicImpact, PROJECTILE.impactHeight, cycles);
    });
    c.queueHit({
      source: ref, target: PLAYER, style: s.style, maxHit: max, prayed: { minHit: 0, maxHit: prayedMax },
      prayerTick: send, applyTick: send + flightTicks(cycles), accuracy: 'roll', blockedByPrayer: true, capped: true,
      label: ranged ? 'Akkha ranged' : 'Akkha magic',
    });
  }

  function special(c: EncounterContext, n: NpcState): void {
    const kind = s.nextSpecial;
    s.nextSpecial = kind === 'memory' ? 'trail' : 'memory';
    s.autos = 0;
    s.lastAttack = c.now;
    s.attackTick = c.now + n.spawn.combat.attackSpeed;
    c.soundAt(centreOf(n), SOUND.special, SOUND_RANGE.special);
    at(c.now + FORM_DELAY, () => switchStyle(current));
    // Double Trouble in a solo: the memory blast and the trailing orbs together [W]; which seq plays then is UNVERIFIED.
    if (kind === 'trail' || settings.doubleTrouble) beginTrail(c);
    if (kind === 'trail' && !settings.doubleTrouble) {
      c.playSeq(refOf(n), SEQ.trail);
      return;
    }
    c.playSeq(refOf(n), SEQ.memory);
    beginMemory(c);
  }

  function beginTrail(c: EncounterContext): void {
    s.trailFrom = c.now + TRAIL.from;
    s.trailUntil = c.now + TRAIL.until;
    at(c.now + TRAIL.message, () => current.message(MESSAGES.trailStart));
    at(s.trailUntil, () => current.message(MESSAGES.trailEnd));
  }

  function beginMemory(c: EncounterContext): void {
    const cast = c.now;
    const glows: Quadrant[] = s.glowOrder ? [...s.glowOrder] : [QUADRANTS[roll(4)]!];
    s.glowOrder = null;
    // Each next symbol is a neighbouring quadrant, never the one across [W Strategies; REC 5 of 5 sequences].
    while (glows.length < settings.symbols) glows.push((glows[glows.length - 1]! ^ (R() < 0.5 ? 1 : 2)) as Quadrant);
    const firstGlow = cast + MEMORY.firstGlow;
    const lastGlow = firstGlow + MEMORY.glowGap * (glows.length - 1);
    const first = lastGlow + firstBlastAfterGlow(settings);
    const blasts = glows.map((_, i) => first + settings.blastGap * i);
    const reappear = blasts[blasts.length - 1]! + MEMORY.reappear;
    s.memory = { cast, glows, blasts, reappear };
    at(cast + MEMORY.message, () => current.message(MESSAGES.glow));
    at(cast + MEMORY.disappear, () => boss && current.playSeq(refOf(boss), SEQ.disappear));
    at(cast + MEMORY.gone, () => {
      if (!boss || boss.dead) return;
      s.savedHp = boss.hp;
      current.despawnNpc(boss);
      boss = null;
    });
    glows.forEach((q, i) =>
      at(firstGlow + MEMORY.glowGap * i, () => {
        if (i > 0) current.removeLoc(GLOW_TILES[glows[i - 1]!]!, GLOW_SHAPE);
        current.addLoc({ id: GLOW_LOCS[q]!, tile: GLOW_TILES[q]!, shape: GLOW_SHAPE, rotation: 0 });
        current.sound(SOUND.glow);
      }),
    );
    at(Math.max(first, lastGlow + MEMORY.blastAfterGlow), () => current.removeLoc(GLOW_TILES[glows[glows.length - 1]!]!, GLOW_SHAPE));
    blasts.forEach((t, i) =>
      at(t, () => {
        current.sound(SOUND.blast);
        sweep(current, QUADRANTS.filter((q) => q !== glows[i]), blastDelay, 'Akkha memory blast');
      }),
    );
    at(reappear, () => {
      if (s.final >= 0) return;
      const n = current.spawnNpc(bossSpawn(settings, RETURN_TILES[roll(RETURN_TILES.length)]!));
      current.setNpcHp(n, s.savedHp);
      current.playSeq(refOf(n), SEQ.appear);
      current.setTarget(n, PLAYER);
      current.face(n, PLAYER);
      current.setNpcOverhead(n, s.style);
      boss = n;
      s.memory = null;
      s.backTick = current.now;
      s.attackTick = current.now + MEMORY.attackAfter;
      s.lastAttack = current.now;
    });
  }

  function bossTick(n: NpcState, c: EncounterContext): void {
    if (n.dead) {
      if (s.deathTick >= 0 && c.now === s.deathTick + DESPAWN_DELAY) c.despawnNpc(n);
      return;
    }
    if (s.final >= 0) return;
    const p = c.world.player;
    if (p.dead) return;
    const me = { ...n.tile, size: n.spawn.size };
    const you = { ...p.tile, size: 1 };
    const size = n.spawn.size;
    const under = p.tile.x >= n.tile.x && p.tile.x < n.tile.x + size && p.tile.y >= n.tile.y && p.tile.y < n.tile.y + size;
    const reach = c.world.inMeleeRange(me, you) || under;
    if (c.now >= s.attackTick) {
      if (s.autos >= settings.autos) {
        special(c, n);
        return;
      }
      if (s.style !== 'melee' || reach) {
        attack(c, n);
        return;
      }
    }
    // He changes style when he could not attack for a minute [W].
    if (c.now - s.lastAttack >= STALL_TICKS) {
      s.lastAttack = c.now;
      switchStyle(c);
    }
    if (!reach) c.stepToward(n, p.tile);
  }

  /** Damage he takes: none through his prayer, none while his shadows shield him, none past the next threshold. */
  function bossIncoming(n: NpcState, hit: { readonly style: string; readonly damage: number }, c: EncounterContext): number {
    // Nothing lands from the final stand's seq to the heal [REC 3431 t757, 844 t1082: 0 splats].
    if (s.final >= 0) return c.now <= s.final + FINAL.heal || hit.style === 'ranged' || hit.style === 'magic' ? 0 : hit.damage;
    if (hit.style === s.style) return 0;
    if (s.phase > 0 && (s.open === null || quadrantOf(centreOf(n)) !== s.open)) {
      if (hit.damage > 0) c.message(MESSAGES.immune);
      return 0;
    }
    const floor = s.phase < THRESHOLDS.length ? thresholdHp(s.phase) : 1;
    const allowed = Math.max(0, n.hp - floor);
    // A hit cut short on a threshold says so [REC 3431 t634 / t656 / t732, 844 t947 / t971 / t1003 / t1057; the one
    // that landed exactly on it, 3431 t712, did not].
    if (s.phase < THRESHOLDS.length && hit.damage > allowed) c.message(MESSAGES.immune);
    return Math.min(hit.damage, allowed);
  }

  function bossHit(n: NpcState, c: EncounterContext): void {
    if (s.final >= 0) {
      return;
    }
    if (s.phase < THRESHOLDS.length && n.hp <= thresholdHp(s.phase)) {
      s.phase++;
      s.open = null;
      const first = s.phase === 1;
      at(c.now + SHADOW_SPAWN_DELAY, () => spawnShadows(current, first));
    } else if (s.phase === THRESHOLDS.length && n.hp <= 1) {
      startFinalStand(c, n);
    }
  }

  // ---- shadows ----

  function spawnShadows(c: EncounterContext, first: boolean): void {
    if (s.final >= 0) return;
    clearShadows(c);
    c.message(first ? MESSAGES.shadows : MESSAGES.restored);
    for (const q of QUADRANTS) {
      const sh = c.spawnNpc(shadowSpawn(settings, q, false));
      c.playSeq(refOf(sh), SEQ.spawn);
      s.shadows.set(q, sh);
    }
    s.charge = 0;
  }

  function clearShadows(c: EncounterContext): void {
    for (const sh of s.shadows.values()) if (!sh.dead) c.despawnNpc(sh);
    s.shadows.clear();
  }

  function shadowQuadrant(n: NpcState): Quadrant | undefined {
    for (const [q, sh] of s.shadows) if (sh === n) return q;
    return undefined;
  }

  function slam(c: EncounterContext): void {
    const live = [...s.shadows].filter(([, sh]) => !sh.dead);
    for (const [, sh] of live) c.playSeq(refOf(sh), SEQ.memory);
    at(c.now + SLAM_DELAY, () => sweep(current, live.map(([q]) => q), slamDelay, 'Akkha shadow slam'));
  }

  const shadowController: NpcController = {
    tick(n, c) {
      const died = s.dying.get(n);
      if (died !== undefined && c.now >= died + DESPAWN_DELAY) {
        s.dying.delete(n);
        c.despawnNpc(n);
      }
    },
    // A quadrant gives Akkha up once a kill: its shadow cannot be dispelled again [every recorded kill dispels
    // NE, SE, SW, NW, each once; UNVERIFIED how the game refuses a second one].
    modifyIncoming(n, hit) {
      const q = shadowQuadrant(n);
      return q === undefined || s.spent.has(q) ? 0 : hit.damage;
    },
    onDeath(n, c) {
      c.playSeq(refOf(n), SEQ.death);
      s.dying.set(n, c.now);
      const q = shadowQuadrant(n);
      if (q !== undefined && s.final < 0) {
        s.open = q;
        s.spent.add(q);
        s.shadows.delete(q);
      }
    },
  };

  // ---- trailing orbs ----

  function dropOrb(c: EncounterContext, at0: Tile): void {
    if (!inArena(at0) || s.orbs.some((o) => same(o.npc.tile, at0))) return;
    const q = quadrantOf(at0);
    const npc = c.spawnNpc(orbSpawn(NPC.trailOrbs[q]!, at0));
    c.soundAt(at0, SOUND.trailOrb, SOUND_RANGE.trailOrb);
    s.orbs.push({ npc, element: ELEMENT[q]!, until: c.now + TRAIL.life });
  }

  function trailTick(c: EncounterContext): void {
    const p = c.world.player;
    const moved = !same(p.tile, s.lastTile);
    // A step on tick m drops an orb on the tile left, the tick after [REC 844 976 / 977, 979 / 980].
    if (moved && c.now - 1 >= s.trailFrom && c.now - 1 < s.trailUntil) {
      dropOrb(c, s.lastTile);
      // Feeling Special: one more on the tile ahead of the step [W]; "ahead" as one more step the same way is UNVERIFIED.
      if (settings.special) {
        const ahead = { x: p.tile.x + Math.sign(p.tile.x - s.lastTile.x), y: p.tile.y + Math.sign(p.tile.y - s.lastTile.y), plane: p.tile.plane };
        dropOrb(c, ahead);
      }
    }
    s.lastTile = p.tile;
    for (const o of [...s.orbs]) {
      const stepped = same(o.npc.tile, p.tile) && o.npc.spawnTick < c.now;
      if (!stepped && c.now < o.until) continue;
      s.orbs.splice(s.orbs.indexOf(o), 1);
      c.despawnNpc(o.npc);
      if (stepped) {
        c.mapAnim(o.npc.tile, ELEMENT_SPOT[o.element], 0);
        hazard(c, 'Akkha trail orb', scaled(ORB_HIT.min), scaled(ORB_HIT.max), 1);
        elementEffect(c, o.element);
      }
    }
  }

  // ---- final stand ----

  function startFinalStand(c: EncounterContext, n: NpcState): void {
    const t = c.now;
    s.final = t;
    s.memory = null;
    s.trailUntil = -1;
    c.playSeq(refOf(n), SEQ.finalStand);
    c.message(MESSAGES.finalStand);
    c.setNpcOverhead(n, null);
    c.setTarget(n, null);
    c.face(n, null);
    c.setBossBarExtra(null);
    for (const sh of s.shadows.values())
      if (!sh.dead) {
        c.playSeq(refOf(sh), SEQ.death);
        s.dying.set(sh, t);
      }
    s.shadows.clear();
    for (const o of s.orbs) c.despawnNpc(o.npc);
    s.orbs = [];
    // His hitpoints become exactly 20% [REC 3431 t758: 0 -> 308 of 1540; 844 t1083: 410 of 2050].
    at(t + FINAL.heal, () => {
      if (!boss) return;
      const amount = Math.floor((maxHp * FINAL.healPercent) / 100);
      current.heal(boss, amount, true);
      current.setNpcHp(boss, amount);
    });
    at(t + FINAL.disappear, () => boss && current.playSeq(refOf(boss), SEQ.disappear));
    at(t + FINAL.appear, () => {
      if (!boss || boss.dead) return;
      s.corner = QUADRANTS[roll(4)]!;
      current.moveNpc(boss, SHADOW_TILES[s.corner]!, 'teleport');
      current.faceAngle(boss, INWARD[s.corner]!, true);
      current.playSeq(refOf(boss), SEQ.appear);
      for (const q of QUADRANTS) {
        if (q === s.corner) continue;
        const sh = current.spawnNpc(shadowSpawn(settings, q, true));
        current.playSeq(refOf(sh), SEQ.appear);
        s.finalShadows.push(sh);
      }
    });
    for (let k = t + FINAL.orbsFrom; k < t + 2000; k += FINAL.orbEvery) at(k, () => s.deathTick < 0 && orbBurst(current));
  }

  function orbBurst(c: EncounterContext): void {
    const count = FINAL.orbMin + roll(FINAL.orbMax - FINAL.orbMin + 1);
    for (let i = 0; i < count; i++) {
      const at0 = ORB_SPAWNS[roll(ORB_SPAWNS.length)]!;
      const dirs = orbDirections(at0.x, at0.y);
      const [dx, dy] = dirs[roll(dirs.length)]!;
      const npc = c.spawnNpc(orbSpawn(NPC.unstableOrb, at0));
      s.unstable.push({ npc, dx, dy, stopped: -1 });
    }
  }

  function unstableTick(c: EncounterContext): void {
    const p = c.world.player;
    for (const o of [...s.unstable]) {
      const n = o.npc;
      let gone = false;
      if (o.stopped >= 0) {
        gone = c.now >= o.stopped + ORB_BOX.goneAfterStop;
      } else if (n.spawnTick < c.now) {
        const next = { x: n.tile.x + o.dx, y: n.tile.y + o.dy, plane: n.tile.plane };
        if (inOrbOctagon(next.x, next.y, ORB_BOX.flightCut)) c.moveNpc(n, next, 'walk');
        else o.stopped = c.now;
      }
      if (!gone && same(n.tile, p.tile)) {
        const prayed = p.prayers.has('protect_from_magic');
        const dmg = unstableHit(raid, path, prayed);
        hazard(c, 'Akkha unstable orb', dmg, dmg);
        c.spotAnim(PLAYER, SPOT.orbImpact, 0);
        gone = true;
      }
      if (gone) {
        s.unstable.splice(s.unstable.indexOf(o), 1);
        c.despawnNpc(n);
      }
    }
  }

  function swapCorner(c: EncounterContext): void {
    const b = boss;
    if (!b || b.dead) return;
    s.finalHits = 0;
    c.playSeq(refOf(b), SEQ.disappear);
    at(c.now + 1, () => {
      if (!boss || boss.dead) return;
      const others = s.finalShadows.filter((sh) => !sh.dead);
      if (others.length === 0) return;
      const sh = others[roll(others.length)]!;
      const from = boss.tile;
      const to = sh.tile;
      current.moveNpc(boss, to, 'teleport');
      current.moveNpc(sh, from, 'teleport');
      current.faceAngle(boss, INWARD[quadrantOf(to)]!, true);
      current.faceAngle(sh, INWARD[quadrantOf(from)]!, true);
      current.playSeq(refOf(boss), SEQ.appear);
      current.playSeq(refOf(sh), SEQ.appear);
    });
  }

  const bossController: NpcController = {
    tick: bossTick,
    modifyIncoming: (n, hit, c) => bossIncoming(n, hit, c),
    onHit(n, damage, _before, c, source) {
      bossHit(n, c);
      // Three of the player's landed hits move him to another corner [W; REC 844 1092 / 1094 / 1096].
      if (s.final >= 0 && s.deathTick < 0 && damage > 0 && source.kind === 'player' && c.now >= s.final + FINAL.appear && ++s.finalHits >= FINAL.hitsToSwap) swapCorner(c);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.death);
      for (const sh of s.finalShadows) {
        c.playSeq(refOf(sh), SEQ.death);
        s.dying.set(sh, c.now);
      }
      for (const o of s.unstable) c.despawnNpc(o.npc);
      s.unstable = [];
    },
  };

  // ---- the instance ----

  const inst: AkkhaInstance = {
    settings,
    get boss() {
      return boss;
    },
    state: {
      get style() { return s.style; },
      set style(v) { s.style = v; },
      get autos() { return s.autos; },
      set autos(v) { s.autos = v; },
      get nextSpecial() { return s.nextSpecial; },
      set nextSpecial(v) { s.nextSpecial = v; },
      get attackTick() { return s.attackTick; },
      set attackTick(v) { s.attackTick = v; },
      get phase() { return s.phase; },
      set phase(v) { s.phase = v; },
      get open() { return s.open; },
      set open(v) { s.open = v; },
      get spent() { return s.spent; },
      get shadows() { return s.shadows; },
      get charge() { return s.charge; },
      set charge(v) { s.charge = v; },
      get memory() { return s.memory; },
      set memory(v) { s.memory = v; },
      get trailUntil() { return s.trailUntil; },
      set trailUntil(v) { s.trailUntil = v; },
      get orbs() { return s.orbs; },
      get final() { return s.final; },
      set final(v) { s.final = v; },
      get unstable() { return s.unstable; },
      get finalShadows() { return s.finalShadows; },
      get finalHits() { return s.finalHits; },
      set finalHits(v) { s.finalHits = v; },
      get deathTick() { return s.deathTick; },
      get glowOrder() { return s.glowOrder; },
      set glowOrder(v) { s.glowOrder = v; },
      set deathTick(v) { s.deathTick = v; },
    },
    onTickStart(c) {
      current = c;
      const due = jobs.get(c.now);
      if (due) {
        jobs.delete(c.now);
        for (const fn of due) fn();
      }
      trailTick(c);
      if (s.final >= 0) {
        unstableTick(c);
        return;
      }
      // The shadows charge together and hold while he is away, gone tick to reappear tick [REC LEFT-JUSTIN headbars].
      const live = [...s.shadows.values()].some((sh) => !sh.dead);
      const away = (s.memory !== null && c.now >= s.memory.cast + MEMORY.gone) || c.now === s.backTick;
      if (live && !away) {
        s.charge++;
        if (s.charge >= SHADOW_CHARGE) {
          s.charge = 0;
          slam(c);
        }
      }
      c.setBossBarExtra(live ? { value: s.charge, max: SHADOW_CHARGE } : null);
    },
    controller(n) {
      if (boss && n.index === boss.index) return bossController;
      if (n.spawn.npcId === NPC.melee) return bossController;
      if (n.spawn.npcId === NPC.shadow || n.spawn.npcId === NPC.shadowEnrage) return shadowController;
      return undefined;
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 ? 'won' : 'running';
    },
    practice(id, c) {
      current = c;
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
      } else if ((id === 'memory' || id === 'trail') && boss && s.final < 0 && !s.memory) {
        s.nextSpecial = id;
        s.autos = settings.autos;
        s.attackTick = c.now;
      } else if (id === 'shadows' && boss && s.final < 0 && s.phase === 0) {
        c.setNpcHp(boss, thresholdHp(0));
        bossHit(boss, c);
      } else if (id === 'final' && boss && s.final < 0 && !s.memory) {
        s.phase = THRESHOLDS.length;
        c.setNpcHp(boss, 1);
        startFinalStand(c, boss);
      }
    },
  };
  return inst;
}
