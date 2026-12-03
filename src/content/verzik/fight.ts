// The running Verzik fight (docs/bosses/verzik.md): P2 from her landing in the centre, P3 from her final form,
// solo. One state object the overlay and the tests read; scheduled events run at the start of their tick.

import { PRAYER_HELPER_OPTION, type ActorRef, type Area, type EncounterContext, type EncounterInstance, type EncounterOptions, type HitSpec, type NpcController, type NpcState, type OverlayItem, type Tile, type World } from '../../shared';
import {
  ARENA, ATHANATOS_COMBAT, BAS, LINES, MATOMENOS_COMBAT, MATOMENOS_TILES, NPC, NYLO, NYLO_COMBAT, P2, P2_SOURCE, P3,
  HURT, NYLO_SOLO_TILE, PLAYER_START, PROJ, SEQ, SOUND, SPECIALS, SPOT, TORNADO_COMBAT, VENOM_WEAPONS, WEB_COMBAT, WEB_LOC, WEB_SOURCE, WEB_TILE, addSpawn, crabEnd,
  inArena, landingSpawn, p2End, p2Spawn, p3End, p3Spawn, ticksOf, webEnd, type Special,
} from './data';
import { verzikOverlay } from './overlay';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const areaOf = (n: NpcState): Area => ({ ...n.tile, size: n.spawn.size });
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const under = (n: NpcState, p: Tile): boolean => p.x >= n.tile.x && p.x < n.tile.x + n.spawn.size && p.y >= n.tile.y && p.y < n.tile.y + n.spawn.size;

export const PHASE_OPTION = 'phase';
export const PHASES = ['Phase 2', 'Phase 3'] as const;

/** Option ids of the Verzik helper overlays, one setup toggle each. */
export const OV = {
  ticks: 'ovTicks', tiles: 'ovVerzikTiles', nextSpec: 'ovNextSpec', bombs: 'ovBombs', nylos: 'ovNylos', red: 'ovRedNylos',
  purple: 'ovPurpleNylos', yellows: 'ovYellows', green: 'ovGreen', tornado: 'ovTornado', webHint: 'ovWebHint',
} as const;

export interface VerzikOptions {
  readonly phase: (typeof PHASES)[number];
  readonly nylos: boolean;
  readonly slam: boolean;
  readonly webs: boolean;
  readonly yellows: boolean;
  readonly green: boolean;
  readonly tornado: boolean;
  /** Helper overlays; absent = off so tests start plain (the setup defaults are on). */
  readonly ov: { readonly [K in keyof typeof OV]: boolean };
  readonly prayerHelper: boolean;
}

export function readOptions(o: EncounterOptions): VerzikOptions {
  return {
    phase: o[PHASE_OPTION] === 'Phase 3' ? 'Phase 3' : 'Phase 2',
    nylos: o.nylos !== false, slam: o.slam !== false, webs: o.webs !== false, yellows: o.yellows !== false,
    green: o.greenBall !== false, tornado: o.tornado !== false,
    ov: Object.fromEntries(Object.entries(OV).map(([k, id]) => [k, o[id] === true])) as unknown as VerzikOptions['ov'],
    prayerHelper: o[PRAYER_HELPER_OPTION] !== false,
  };
}

export type P2Action = 'bomb' | 'lightning' | 'spawn' | 'slam' | 'stomp' | 'blood' | 'heal';
export type P3Action = 'magic' | 'ranged' | 'melee' | Special;

/** A projectile on a tile still in flight: its tile decides it at the end of land - 1. */
export interface Landing { readonly kind: 'bomb' | 'crab' | 'blood'; readonly tile: Tile; readonly land: number }
export interface Nylo { readonly npc: NpcState; readonly spawn: number; det: number }
export interface Healer { readonly npc: NpcState; readonly spawn: number; next: number; poisoned: boolean }
export interface Web { readonly npc: NpcState; readonly tile: Tile; readonly until: number }

export interface VerzikState {
  /** 2 or 3; 2.5 between P2's death and the P3 form. */
  phase: 2 | 2.5 | 3;
  verzik: NpcState | null;
  nextAttack: number;
  // P2
  slots: number;
  bombs: number;
  lightnings: number;
  nextSpawnSlot: number;
  below35: boolean;
  healDue: number;
  summonTick: number;
  landings: Landing[];
  // P3
  autos: number;
  special: number;
  lastStyle: 'magic' | 'ranged' | null;
  enraged: boolean;
  /**
   * Webs: from webWalk (-1 = none) she walks to the centre, 8127 on webAnim (Infinity until she is there, not before
   * webMin), webs until webEnd; no damage taken from the slot-4 auto until the anim.
   */
  webWalk: number;
  webMin: number;
  webAnim: number;
  webEnd: number;
  invulnerableUntil: number;
  pool: { tile: Tile; land: number } | null;
  green: number;
  /** P3 projectiles on the player: style and the tick the prayer is read (their landing). */
  shots: { style: 'magic' | 'ranged'; land: number }[];
  forceSpecial: boolean;
  // adds
  nylos: Nylo[];
  athanatos: Healer | null;
  matomenos: Healer[];
  webs: Web[];
  snare: { web: Web; snap: number } | null;
  tornado: { npc: NpcState | null; back: number } | null;
  deathTick: number;
  gone: boolean;
  log: { tick: number; action: P2Action | P3Action | 'death' | 'form' | 'enrage' }[];
}

export function createFight(ctx: EncounterContext): EncounterInstance & { readonly state: VerzikState } {
  const o = readOptions(ctx.options);
  const s: VerzikState = {
    phase: 2, verzik: null, nextAttack: Infinity, slots: 0, bombs: 0, lightnings: 0, nextSpawnSlot: -1, below35: false,
    healDue: Infinity, summonTick: -Infinity, landings: [], autos: 0, special: 0, lastStyle: null, enraged: false,
    webWalk: -1, webMin: -1, webAnim: -1, webEnd: -1, invulnerableUntil: -1, pool: null, green: -1, shots: [], forceSpecial: false, nylos: [], athanatos: null,
    matomenos: [], webs: [], snare: null, tornado: null, deathTick: -1, gone: false, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const alive = (): boolean => !!s.verzik && !s.verzik.dead;
  const live = (c: EncounterContext, n: NpcState): NpcState | undefined => {
    const x = c.world.npc(n.index);
    return x && !x.dead ? x : undefined;
  };
  const rng = (c: EncounterContext) => c.world.rng;
  const roll = (c: EncounterContext, [a, b]: readonly [number, number]): number => a + rng(c).int(b - a);

  const hit = (c: EncounterContext, label: string, max: number, over: Partial<HitSpec> = {}): void => {
    c.queueHit({
      source: s.verzik ? refOf(s.verzik) : PLAYER, target: PLAYER, style: 'typeless', maxHit: max, minHit: 0, prayerTick: c.now,
      applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label, ...over,
    });
  };

  const centreOf = (n: NpcState): Tile => ({ x: n.tile.x + (n.spawn.size >> 1), y: n.tile.y + (n.spawn.size >> 1), plane: n.tile.plane });
  const sfx = (c: EncounterContext, tile: Tile, [id, range, delay]: readonly [number, number, number]): void => c.soundAt(tile, id, range, delay);
  /** A seq on an npc (the engine plays its frame sounds). */
  const play = (c: EncounterContext, n: NpcState, seq: number): void => c.playSeq(refOf(n), seq);

  const toTile = (c: EncounterContext, spot: number, from: NpcState, src: Tile, tile: Tile, p: { start: number; sh: number; eh: number; slope: number }, end: number): void =>
    c.projectileToTile({ spotAnimId: spot, source: refOf(from), sourceTile: src, targetTile: tile, startCycle: p.start, endCycle: end, startHeight: p.sh, endHeight: p.eh, slope: p.slope, progress: 0 });
  const toActor = (c: EncounterContext, spot: number, from: NpcState, src: Tile, target: ActorRef, p: { start: number; sh: number; eh: number; slope: number }, end: number): void =>
    c.projectile({ spotAnimId: spot, source: refOf(from), sourceTile: src, target, startCycle: p.start, endCycle: end, startHeight: p.sh, endHeight: p.eh, slope: p.slope, progress: 0 });

  // ---- adds shared by both phases ----

  const nyloSpawn = (c: EncounterContext): void => {
    if (!o.nylos) return;
    const ids = [NPC.nyloMelee, NPC.nyloRanged, NPC.nyloMagic];
    const id = ids[rng(c).int(2)]!;
    const tile = NYLO_SOLO_TILE;
    const names: Record<number, string> = { [NPC.nyloMelee]: 'Nylocas Ischyros', [NPC.nyloRanged]: 'Nylocas Toxobolos', [NPC.nyloMagic]: 'Nylocas Hagios' };
    const [stand, walk] = BAS.nylo[id]!;
    const npc = c.spawnNpc(addSpawn(id, names[id]!, tile, 2, stand, walk, NYLO_COMBAT, 162, { blocksNpcs: NYLO.blocksNpcs }));
    c.setTarget(npc, PLAYER);
    s.nylos.push({ npc, spawn: c.now, det: -1 });
  };

  const nyloController: NpcController = {
    tick(n, c) {
      const ny = s.nylos.find((x) => x.npc.index === n.index);
      if (!ny || n.dead) return;
      const age = c.now - ny.spawn;
      if (ny.det >= 0) {
        if (c.now === ny.det) detonate(c, n);
        if (c.now >= ny.det + NYLO.despawnAfter) {
          c.despawnNpc(n);
          s.nylos = s.nylos.filter((x) => x !== ny);
        }
        return;
      }
      if (age === NYLO.faceFrom) c.face(n, PLAYER);
      if (age >= NYLO.maxFuseAt) {
        ny.det = c.now;
        detonate(c, n);
        return;
      }
      if (age >= NYLO.moveFrom && !c.world.player.dead) c.stepToward(n, c.world.player.tile);
      const now = live(c, n) ?? n;
      if (c.world.distance(areaOf(now), { ...c.world.player.tile, size: 1 }) <= NYLO.reach) ny.det = c.now + NYLO.fuse;
    },
    onDeath(n, c) {
      play(c, n, SEQ.nyloKilled[n.spawn.npcId] ?? SEQ.nyloKilled[NPC.nyloMelee]!);
      at(c.now + NYLO.deathDespawn, (cc) => cc.despawnNpc(n));
      s.nylos = s.nylos.filter((x) => x.npc.index !== n.index);
    },
  };

  const detonate = (c: EncounterContext, n: NpcState): void => {
    play(c, n, SEQ.nyloDetonate[n.spawn.npcId] ?? SEQ.nyloDetonate[NPC.nyloMelee]!);
    if (c.world.player.dead) return;
    const d = c.world.distance(areaOf(live(c, n) ?? n), { ...c.world.player.tile, size: 1 });
    if (d <= NYLO.reach) hit(c, 'Nylocas explosion', NYLO.innerMax, { source: refOf(n) });
    else if (d <= NYLO.outer) hit(c, 'Nylocas explosion', NYLO.outerMax, { source: refOf(n) });
  };

  const despawnAdds = (c: EncounterContext): void => {
    for (const ny of s.nylos) c.despawnNpc(ny.npc);
    if (s.athanatos) c.despawnNpc(s.athanatos.npc);
    for (const m of s.matomenos) c.despawnNpc(m.npc);
    s.nylos = [];
    s.athanatos = null;
    s.matomenos = [];
  };

  // ---- Phase 2 ----

  const pickFirstSpawn = (c: EncounterContext): number => {
    const w = P2.firstSpawnWeights;
    let r = rng(c).next() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) if ((r -= w[i]!) < 0) return i + 1;
    return w.length;
  };

  const startP2 = (c: EncounterContext): void => {
    c.placePlayer(PLAYER_START.p2);
    const v = c.spawnNpc(p2Spawn());
    s.verzik = v;
    c.setTarget(v, PLAYER);
    c.face(v, PLAYER);
    s.nextAttack = c.now + P2.firstAttack;
    s.nextSpawnSlot = o.nylos ? pickFirstSpawn(c) : -1;
  };

  const p2Next = (a: number): number => (s.below35 && a + P2.healBefore >= s.healDue ? s.healDue : a + P2.speed);

  const p2Slot = (c: EncounterContext, v: NpcState): void => {
    const a = c.now;
    const p = c.world.player.tile;
    s.slots++;
    const log = (action: P2Action): void => void s.log.push({ tick: a, action });
    if ((s.below35 && a >= s.healDue) || (!s.below35 && v.hp <= Math.floor(v.maxHp * P2.belowHp))) {
      s.below35 = true;
      log('heal');
      heal(c, v);
      return;
    }
    s.nextAttack = p2Next(a);
    if (!s.below35 && s.nextSpawnSlot > 0 && s.slots >= s.nextSpawnSlot) {
      s.nextSpawnSlot = -1;
      s.lightnings = 0;
      // None while an Athanatos lives (W): the roll is spent and a bomb-type attack goes instead.
      if (!s.athanatos) {
        log('spawn');
        spawnCrab(c, v, p);
        nyloSpawn(c);
        return;
      }
    }
    const v2: Area = areaOf(v);
    if (under(v, p)) {
      log('stomp');
      stomp(c, v);
      return;
    }
    if (o.slam && c.world.inMeleeRange(v2, { ...p, size: 1 }) && rng(c).next() < P2.slamChance) {
      log('slam');
      slam(c, v);
      return;
    }
    if (s.below35 && rng(c).next() < P2.bloodChance) {
      log('blood');
      blood(c, v, p);
      return;
    }
    if (s.bombs >= P2.bombsPerLightning) {
      s.bombs = 0;
      log('lightning');
      lightning(c, v, p);
      if (!s.below35 && o.nylos && ++s.lightnings >= P2.lightningsPerSpawn && s.nextSpawnSlot < 0) s.nextSpawnSlot = s.slots + 1 + rng(c).int(P2.spawnSlack);
      return;
    }
    s.bombs++;
    log('bomb');
    bomb(c, v, p);
  };

  const bomb = (c: EncounterContext, v: NpcState, p: Tile): void => {
    play(c, v, SEQ.p2Attack);
    sfx(c, centreOf(v), SOUND.p2Attack);
    const end = p2End(cheb(P2_SOURCE, p));
    toTile(c, SPOT.bomb, v, P2_SOURCE, p, PROJ.bomb, end);
    const land = c.now + ticksOf(end);
    const l: Landing = { kind: 'bomb', tile: p, land };
    s.landings.push(l);
    at(land, (cc) => {
      cc.mapAnim(p, SPOT.bombImpact, 0);
      sfx(cc, p, SOUND.bombLand);
      // The tile the player ended the tick before on decides it (R 4/4); damage is rolled on impact (W).
      if (!cc.world.player.dead && same(cc.world.player.tile, p)) {
        hit(cc, 'Verzik urnbomb', P2.bombMax, { style: 'ranged', blockedByPrayer: true, prayed: { minHit: 0, maxHit: P2.bombPrayed } });
      }
    });
  };

  const lightning = (c: EncounterContext, v: NpcState, p: Tile): void => {
    play(c, v, SEQ.p2Attack);
    sfx(c, centreOf(v), SOUND.p2Attack);
    const end = p2End(cheb(P2_SOURCE, p));
    toActor(c, SPOT.lightning, v, P2_SOURCE, PLAYER, PROJ.lightning, end);
    sfx(c, centreOf(v), SOUND.lightning);
    at(c.now + ticksOf(end), (cc) => {
      if (cc.world.player.dead) return;
      // Solo: no teammate to bounce to, so it hits for the "too far" damage (W).
      const boots = cc.world.player.equipment.feet?.id === P2.insulatedBoots;
      hit(cc, 'Verzik lightning', boots ? P2.lightningBoots : P2.lightningMax);
    });
  };

  const blood = (c: EncounterContext, v: NpcState, p: Tile): void => {
    play(c, v, SEQ.p2Attack);
    sfx(c, centreOf(v), SOUND.p2Attack);
    const end = p2End(cheb(P2_SOURCE, p));
    toTile(c, SPOT.bloodSpell, v, P2_SOURCE, p, PROJ.bloodSpell, end);
    sfx(c, centreOf(v), SOUND.blood);
    const land = c.now + ticksOf(end);
    s.landings.push({ kind: 'blood', tile: p, land });
    // Protect from Magic is read on the attack (W): the prayer after this tick's clicks.
    let prayed = false;
    at(c.now + 1, (cc) => void (prayed = cc.world.player.prayers.has('protect_from_magic')));
    at(land, (cc) => {
      if (cc.world.player.dead || cheb(cc.world.player.tile, p) > 1 || prayed) return;
      cc.spotAnim(PLAYER, SPOT.bloodImpact, 0);
      hit(cc, 'Verzik blood spell', P2.bloodMax, { style: 'magic', accuracy: 'roll' });
    });
  };

  /** Push the player `tiles` straight away from her footprint, stopping at the first blocked step. */
  const knock = (c: EncounterContext, v: NpcState, tiles: number): void => {
    const p = c.world.player.tile;
    const cx = v.tile.x + (v.spawn.size - 1) / 2;
    const cy = v.tile.y + (v.spawn.size - 1) / 2;
    const dx = Math.sign(p.x - cx);
    let dy = Math.sign(p.y - cy);
    if (dx === 0 && dy === 0) dy = -1;
    let to = p;
    // Out from under her first (the stomp), then the rest of the way.
    while (under(v, to) && inArena(to.x + dx, to.y + dy)) to = { ...to, x: to.x + dx, y: to.y + dy };
    for (let i = 0; i < tiles; i++) {
      const next = { x: to.x + dx, y: to.y + dy, plane: to.plane };
      if (!inArena(next.x, next.y) || !c.world.collision.canStep({ ...to, size: 1 }, dx, dy)) break;
      to = next;
    }
    c.placePlayer(to);
    c.playSeq(PLAYER, SEQ.flyback);
    c.spotAnim(PLAYER, SPOT.stun, 0);
    c.holdPlayer(c.now + P2.stunTicks, true);
  };

  const slam = (c: EncounterContext, v: NpcState): void => {
    play(c, v, SEQ.p2Slam);
    sfx(c, centreOf(v), SOUND.slam);
    sfx(c, centreOf(v), SOUND.slamThud);
    at(c.now + 1, (cc) => {
      if (!alive() || cc.world.player.dead) return;
      sfx(cc, centreOf(v), SOUND.slamHit);
      hit(cc, 'Verzik body slam', P2.slamMax, { style: 'melee', meleeType: 'crush', accuracy: 'roll' });
      knock(cc, v, P2.knock);
    });
  };

  const stomp = (c: EncounterContext, v: NpcState): void => {
    play(c, v, SEQ.p2Slam);
    c.say(v, LINES.stomp);
    at(c.now + 1, (cc) => {
      if (!alive() || cc.world.player.dead) return;
      hit(cc, 'Verzik stomp', P2.stompMax);
      knock(cc, v, P2.knock);
    });
  };

  const spawnCrab = (c: EncounterContext, v: NpcState, p: Tile): void => {
    play(c, v, SEQ.p2Attack);
    sfx(c, centreOf(v), SOUND.p2Attack);
    const end = crabEnd(cheb(P2_SOURCE, p));
    toTile(c, SPOT.crab, v, P2_SOURCE, p, PROJ.crab, end);
    sfx(c, centreOf(v), SOUND.crab);
    const land = c.now + ticksOf(end);
    s.landings.push({ kind: 'crab', tile: p, land });
    at(land, (cc) => {
      if (!alive() || s.phase !== 2) return;
      if (!cc.world.player.dead && same(cc.world.player.tile, p)) hit(cc, 'Nylocas Athanatos', P2.crabMax);
      cc.mapAnim(p, SPOT.crabLand, 0);
      const sw = { x: Math.min(Math.max(p.x - 1, ARENA.x0), ARENA.x1 - 2), y: Math.min(Math.max(p.y - 1, ARENA.y0), ARENA.y1 - 2), plane: p.plane };
      const npc = cc.spawnNpc(addSpawn(NPC.athanatos, 'Nylocas Athanatos', sw, 3, BAS.athanatos[0], BAS.athanatos[1], ATHANATOS_COMBAT, 350));
      play(cc, npc, SEQ.athanatosSpawn);
      sfx(cc, centreOf(npc), SOUND.athanatos);
      sfx(cc, centreOf(npc), SOUND.summon);
      s.athanatos = { npc, spawn: cc.now, next: cc.now + P2.athanatosFirst, poisoned: false };
    });
  };

  const heal = (c: EncounterContext, v: NpcState): void => {
    play(c, v, SEQ.p2Heal);
    s.summonTick = c.now;
    s.nextAttack = c.now + P2.healAfter;
    s.healDue = c.now + P2.healEvery;
    const tile = MATOMENOS_TILES[rng(c).int(MATOMENOS_TILES.length - 1)]!;
    const npc = c.spawnNpc(addSpawn(NPC.matomenos, 'Nylocas Matomenos', tile, 2, BAS.matomenos[0], BAS.matomenos[1], MATOMENOS_COMBAT, 115));
    play(c, npc, SEQ.matomenosSpawn);
    sfx(c, centreOf(npc), SOUND.summon);
    s.matomenos.push({ npc, spawn: c.now, next: c.now + P2.matomenosLife, poisoned: false });
  };

  /** Athanatos globules and the Matomenos absorb (npc phase, after Verzik). */
  const healerController: NpcController = {
    tick(n, c) {
      if (n.dead || !alive()) return;
      const v = s.verzik!;
      const a = s.athanatos;
      if (a && a.npc.index === n.index && c.now >= a.next) {
        a.next = c.now + P2.athanatosEvery;
        const poisoned = a.poisoned;
        toActor(c, poisoned ? SPOT.poison : SPOT.blood, n, n.tile, refOf(v), PROJ.globule, PROJ.globule.end);
        if (poisoned) {
          sfx(c, centreOf(n), SOUND.poison);
          sfx(c, centreOf(n), SOUND.poisonHit);
        } else sfx(c, centreOf(n), SOUND.globule);
        at(c.now + 1, (cc) => {
          if (!alive()) return;
          if (poisoned) {
            cc.damageNpc(s.verzik!, roll(cc, P2.poisonDamage), refOf(n));
            if (live(cc, n)) {
              play(cc, n, SEQ.athanatosDeath);
              at(cc.now + 2, (c3) => c3.despawnNpc(n));
            }
            s.athanatos = null;
          } else if (live(cc, n)) cc.heal(s.verzik!, roll(cc, P2.athanatosHeal), true);
        });
        return;
      }
      const m = s.matomenos.find((x) => x.npc.index === n.index);
      if (m && c.now === m.next) {
        play(c, n, SEQ.matomenosDeath);
        toActor(c, SPOT.blood, n, n.tile, refOf(v), PROJ.globule, PROJ.globule.end);
        const left = n.hp;
        at(c.now + 1, (cc) => alive() && cc.heal(s.verzik!, left, true));
        at(c.now + 2, (cc) => cc.despawnNpc(n));
        s.matomenos = s.matomenos.filter((x) => x !== m);
      }
    },
    onDeath(n, c) {
      const isAth = s.athanatos?.npc.index === n.index;
      play(c, n, isAth ? SEQ.athanatosDeath : SEQ.matomenosDeath);
      at(c.now + 2, (cc) => cc.despawnNpc(n));
      if (isAth) s.athanatos = null;
      s.matomenos = s.matomenos.filter((x) => x.npc.index !== n.index);
    },
  };

  const p2Death = (c: EncounterContext, v: NpcState): void => {
    s.phase = 2.5;
    s.nextAttack = Infinity;
    s.log.push({ tick: c.now, action: 'death' });
    play(c, v, SEQ.p2Death);
    const d = c.now;
    at(d + P3.landAt, (cc) => {
      cc.despawnNpc(v);
      despawnAdds(cc);
      const land = cc.spawnNpc(landingSpawn());
      s.verzik = land;
      play(cc, land, SEQ.landing);
    });
    at(d + P3.formAt, (cc) => {
      if (s.verzik) cc.despawnNpc(s.verzik);
      form(cc, d + P3.firstAttack);
    });
  };

  // ---- Phase 3 ----

  const form = (c: EncounterContext, first: number): void => {
    const v = c.spawnNpc(p3Spawn());
    s.verzik = v;
    s.phase = 3;
    c.setTarget(v, PLAYER);
    c.face(v, PLAYER);
    c.say(v, LINES.form);
    s.log.push({ tick: c.now, action: 'form' });
    s.nextAttack = first;
  };

  const speed = (): number => (s.enraged ? P3.enragedSpeed : P3.speed);
  const nextSpecial = (): Special => SPECIALS[s.special % SPECIALS.length]!;

  const p3Slot = (c: EncounterContext, v: NpcState): void => {
    const a = c.now;
    const log = (action: P3Action): void => void s.log.push({ tick: a, action });
    if (s.autos < P3.autosPerSpecial && !s.forceSpecial) {
      s.autos++;
      log(auto(c, v));
      s.nextAttack = a + speed();
      // The slot after the 4th auto is the webs: she walks to the centre now (R).
      if (s.autos === P3.autosPerSpecial && nextSpecial() === 'webs' && o.webs) startWebs(c, a);
      return;
    }
    s.forceSpecial = false;
    const sp = nextSpecial();
    s.special++;
    s.autos = 0;
    if (sp === 'nylos') {
      log(auto(c, v));
      s.log.push({ tick: a, action: 'nylos' });
      nyloSpawn(c);
      s.nextAttack = a + speed();
    } else if (sp === 'yellows' && o.yellows) {
      log('yellows');
      yellows(c, v);
    } else if (sp === 'green' && o.green) {
      log('green');
      greenBall(c, v);
    } else if (sp === 'webs' && o.webs) {
      // Forced from the Actions menu: walk and spin from now.
      s.special--;
      s.autos = P3.autosPerSpecial;
      startWebs(c, a);
    } else {
      log(auto(c, v));
      s.nextAttack = a + speed();
    }
  };

  /** A magic / ranged auto on the player, or melee with them beside her. */
  const auto = (c: EncounterContext, v: NpcState): P3Action => {
    const p = c.world.player.tile;
    const area = areaOf(v);
    if (c.world.inMeleeRange(area, { ...p, size: 1 }) && rng(c).next() < P3.meleeChance) {
      play(c, v, SEQ.p3Melee);
      hit(c, 'Verzik melee', P3.meleeMax, { style: 'melee', meleeType: 'crush', accuracy: 'roll' });
      return 'melee';
    }
    const style: 'magic' | 'ranged' = s.lastStyle && rng(c).next() < P3.sameStyle ? s.lastStyle : rng(c).int(1) === 0 ? 'magic' : 'ranged';
    s.lastStyle = style;
    const pr = style === 'magic' ? PROJ.p3Magic : PROJ.p3Ranged;
    const end = p3End(pr.base, c.world.distance(area, { ...p, size: 1 }));
    play(c, v, style === 'magic' ? SEQ.p3Magic : SEQ.p3Ranged);
    const src = { x: v.tile.x + 3, y: v.tile.y + 3, plane: v.tile.plane };
    toActor(c, style === 'magic' ? SPOT.p3Magic : SPOT.p3Ranged, v, src, PLAYER, pr, end);
    const land = c.now + ticksOf(end);
    const max = s.enraged ? P3.autoMaxEnraged : P3.autoMax;
    // Damage is worked out as it lands (W 2018-08-02): the prayer on that tick.
    hit(c, style === 'magic' ? 'Verzik magic' : 'Verzik ranged', max, {
      style, accuracy: 'roll', blockedByPrayer: true, prayed: { minHit: 0, maxHit: Math.floor(max / 2) }, prayerTick: land, applyTick: land,
    });
    s.shots.push({ style, land });
    return style;
  };

  /** After the slot-4 auto A: she walks to the centre from A + webWalkFrom; the anim waits for her arrival. */
  const startWebs = (_c: EncounterContext, a: number): void => {
    s.webWalk = a + P3.webWalkFrom;
    s.webMin = a + P3.webAnimMin;
    s.webAnim = Infinity;
    s.webEnd = Infinity;
    s.invulnerableUntil = Infinity;
    s.nextAttack = Infinity;
  };

  const animWebs = (c: EncounterContext, v: NpcState): void => {
    s.webWalk = -1;
    s.webAnim = c.now;
    s.webEnd = c.now + P3.webStart + P3.webTicks;
    s.invulnerableUntil = c.now;
    s.nextAttack = c.now + P3.webAfter;
    s.special++;
    s.autos = 0;
    s.log.push({ tick: c.now, action: 'webs' });
    play(c, v, SEQ.p3Webs);
  };

  const spinWebs = (c: EncounterContext, v: NpcState): void => {
    const p = c.world.player.tile;
    const [lo, hi] = P3.webOffset;
    for (let i = 0; i < P3.websPerTick; i++) {
      const tile = { x: p.x + lo + rng(c).int(hi - lo), y: p.y + lo + rng(c).int(hi - lo), plane: p.plane };
      if (!inArena(tile.x, tile.y) || under(v, tile)) continue;
      const end = webEnd(cheb(WEB_SOURCE, tile));
      c.projectileToTile({ spotAnimId: SPOT.web, source: refOf(v), sourceTile: WEB_SOURCE, targetTile: tile, startCycle: rng(c).int(10), endCycle: end, startHeight: PROJ.web.sh, endHeight: PROJ.web.eh, slope: PROJ.web.slope, progress: 0 });
      at(c.now + ticksOf(end), (cc) => landWeb(cc, tile));
    }
  };

  const landWeb = (c: EncounterContext, tile: Tile): void => {
    if (!alive() || s.webs.some((w) => same(w.tile, tile))) return;
    c.addLoc({ id: WEB_LOC, tile, shape: 10, rotation: rng(c).int(3) });
    const npc = c.spawnNpc(addSpawn(NPC.web, 'Web', tile, 1, -1, -1, WEB_COMBAT, 0, { blocksNpcs: false }));
    s.webs.push({ npc, tile, until: c.now + P3.webLife });
  };

  const removeWeb = (c: EncounterContext, w: Web): void => {
    c.removeLoc(w.tile, 10);
    c.despawnNpc(w.npc);
    s.webs = s.webs.filter((x) => x !== w);
    if (s.snare?.web === w) {
      s.snare = null;
      c.holdPlayer(-1, false);
    }
  };

  /** Start of the tick: grip on a web tile, snap, web expiry (the tile the player ended the last tick on). */
  const websTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    if (s.snare && c.now >= s.snare.snap) {
      const w = s.snare.web;
      s.snare = null;
      c.message(LINES.snap);
      if (!c.world.player.dead) hit(c, 'Verzik web', P3.snapMax);
      removeWeb(c, w);
    }
    for (const w of [...s.webs]) if (c.now >= w.until && s.snare?.web !== w) removeWeb(c, w);
    if (!s.snare && !c.world.player.dead) {
      const w = s.webs.find((x) => same(x.tile, p));
      if (w) {
        s.snare = { web: w, snap: c.now + P3.snareTicks };
        c.message(LINES.grip);
        c.holdPlayer(c.now + P3.snareTicks - 1, false);
      }
    }
  };

  const yellows = (c: EncounterContext, v: NpcState): void => {
    play(c, v, SEQ.p3Blast);
    const land = c.now + P3.blastLand;
    s.invulnerableUntil = land;
    s.nextAttack = c.now + P3.blastAfter;
    // One pool solo, on a random tile away from her (R pools sat near the walls).
    const tiles: Tile[] = [];
    for (let x = ARENA.x0; x <= ARENA.x1; x++) for (let y = ARENA.y0; y <= ARENA.y1; y++) {
      const t = { x, y, plane: v.tile.plane };
      if (c.world.distance(areaOf(v), { ...t, size: 1 }) >= P3.poolMinDistance) tiles.push(t);
    }
    const tile = tiles[rng(c).int(tiles.length - 1)]!;
    s.pool = { tile, land };
    for (const k of P3.poolTicks) {
      if (k === 0) c.mapAnim(tile, SPOT.pool, 0);
      else at(c.now + k, (cc) => cc.mapAnim(tile, SPOT.pool, 0));
    }
    toActor(c, SPOT.blast, v, { x: v.tile.x + 3, y: v.tile.y + 3, plane: v.tile.plane }, PLAYER, PROJ.blast, PROJ.blast.end);
    at(land, (cc) => {
      s.pool = null;
      if (cc.world.player.dead || !alive()) return;
      if (same(cc.world.player.tile, tile)) cc.spotAnim(PLAYER, SPOT.blastSafe, 0);
      else hit(cc, 'Verzik power blast', P3.blastMax);
    });
  };

  const greenBall = (c: EncounterContext, v: NpcState): void => {
    play(c, v, SEQ.p3Ranged);
    c.message(LINES.green);
    const land = c.now + P3.greenLand;
    s.green = land;
    s.nextAttack = c.now + P3.greenAfter;
    toActor(c, SPOT.green, v, { x: v.tile.x + 3, y: v.tile.y + 3, plane: v.tile.plane }, PLAYER, PROJ.green, PROJ.green.end);
    at(land, (cc) => {
      s.green = -1;
      if (cc.world.player.dead || !alive()) return;
      cc.spotAnim(PLAYER, SPOT.greenHit, 0);
      // Solo there is no one to bounce it to (W: 75% of the Hitpoints level).
      const dmg = Math.floor(cc.world.player.skills.hitpoints.base * P3.greenShare);
      hit(cc, 'Verzik green ball', dmg, { minHit: dmg });
    });
  };

  const enrage = (c: EncounterContext, v: NpcState): void => {
    s.enraged = true;
    s.log.push({ tick: c.now, action: 'enrage' });
    c.say(v, LINES.enrage);
    // The next auto comes 5 ticks after the shout (R TOB-1 3162 -> 3167) unless a special is running.
    if (c.now >= s.webEnd && !s.pool && s.green < 0) s.nextAttack = c.now + P3.enragedSpeed;
    if (o.tornado) spawnTornado(c);
  };

  /** On a random room tile clear of her and the player (R: spawns 2-16 tiles from the player). */
  const spawnTornado = (c: EncounterContext): void => {
    const v = s.verzik!;
    const p = c.world.player.tile;
    const tiles: Tile[] = [];
    for (let x = ARENA.x0; x <= ARENA.x1; x++) for (let y = ARENA.y0; y <= ARENA.y1; y++) {
      const tt = { x, y, plane: v.tile.plane };
      if (!under(v, tt) && cheb(tt, p) >= 2) tiles.push(tt);
    }
    const t0 = tiles[rng(c).int(tiles.length - 1)]!;
    const npc = c.spawnNpc(addSpawn(NPC.tornado, 'Tornado', t0, 1, BAS.tornado, BAS.tornado, TORNADO_COMBAT, 1, { attackable: false, blocksNpcs: false }));
    c.setTarget(npc, PLAYER);
    s.tornado = { npc, back: -1 };
  };

  const tornadoController: NpcController = {
    tick(n, c) {
      const tn = s.tornado;
      if (!tn || tn.npc?.index !== n.index || !alive() || c.world.player.dead) return;
      const p = c.world.player.tile;
      if (!same(n.tile, p)) c.moveNpc(n, { x: n.tile.x + Math.sign(p.x - n.tile.x), y: n.tile.y + Math.sign(p.y - n.tile.y), plane: p.plane }, 'walk');
      const now = live(c, n) ?? n;
      if (same(now.tile, p)) {
        c.spotAnim(PLAYER, SPOT.tornadoHit, 0);
        const hp = c.world.player.skills.hitpoints.current;
        const dmg = Math.max(P3.tornadoMin, Math.floor(hp / 2));
        hit(c, 'Verzik tornado', dmg, { minHit: dmg, source: refOf(n) });
        c.heal(s.verzik!, dmg * P3.tornadoHeal, true);
        c.despawnNpc(n);
        s.tornado = { npc: null, back: c.now + P3.tornadoReturn };
      }
    },
  };

  const p3Tick = (c: EncounterContext, v: NpcState): void => {
    if (!s.enraged && v.hp <= Math.floor(v.maxHp * P3.enrageHp)) enrage(c, v);
    if (s.webAnim >= 0 && c.now >= s.webAnim + P3.webStart && c.now < s.webEnd) {
      spinWebs(c, v);
      return;
    }
    if (s.webWalk >= 0 && c.now >= s.webWalk) {
      // 8127 the tick after she reaches the centre (R: her walk ends on the tick before every one).
      // Her SW tile steps to WEB_TILE (R: straight and diagonal steps); stepToward stops once the tile is under her.
      if (!same(v.tile, WEB_TILE)) c.moveNpc(v, { ...v.tile, x: v.tile.x + Math.sign(WEB_TILE.x - v.tile.x), y: v.tile.y + Math.sign(WEB_TILE.y - v.tile.y) }, 'walk');
      else if (c.now >= s.webMin) animWebs(c, v);
      return;
    }
    if (c.now >= s.webAnim && c.now < s.webEnd) return;
    if (c.now === s.nextAttack) {
      p3Slot(c, v);
      return;
    }
    if (s.pool || s.green >= 0) return;
    const p = c.world.player.tile;
    const d = c.world.distance(areaOf(v), { ...p, size: 1 });
    if (d > 1 || (d === 1 && !c.world.inMeleeRange(areaOf(v), { ...p, size: 1 }))) c.stepToward(v, p);
  };

  const verzikController: NpcController = {
    tick(n, c) {
      if (n.dead || c.world.player.dead) return;
      if (s.phase === 2 && c.now === s.nextAttack) p2Slot(c, n);
      else if (s.phase === 3) p3Tick(c, n);
    },
    modifyIncoming(n, h, c) {
      if (s.phase === 2.5 || c.now < s.invulnerableUntil) return 0;
      if (s.phase === 2 && c.now - s.summonTick <= P2.healImmune && h.damage > 0) {
        c.heal(n, h.damage, true);
        return 0;
      }
      return h.damage;
    },
    onHit(_n, _dmg, _before, c, source) {
      if (source.kind === 'player' && s.phase !== 2.5) c.sound(s.phase === 2 ? HURT.p2 : HURT.p3);
    },
    onDeath(n, c) {
      if (s.phase === 2) {
        p2Death(c, n);
        return;
      }
      s.deathTick = c.now;
      s.log.push({ tick: c.now, action: 'death' });
      play(c, n, SEQ.p3Death);
      sfx(c, centreOf(n), SOUND.p3Death);
      c.message('Your completed Theatre of Blood count is: 1.');
      at(c.now + P3.deathGone, (cc) => {
        despawnAdds(cc);
        for (const w of [...s.webs]) removeWeb(cc, w);
        if (s.tornado?.npc) cc.despawnNpc(s.tornado.npc);
        s.tornado = null;
        s.gone = true;
      });
    },
  };

  /** Webs: breaking one frees the player it holds. */
  const webController: NpcController = {
    tick() {},
    onDeath(n, c) {
      const w = s.webs.find((x) => x.npc.index === n.index);
      if (w) removeWeb(c, w);
    },
  };

  // ---- start ----

  if (o.phase === 'Phase 3') {
    ctx.placePlayer(PLAYER_START.p3);
    form(ctx, ctx.now + P3.variantFirst);
  } else startP2(ctx);

  return {
    state: s,
    onTickStart(c) {
      for (const e of schedule.filter((x) => x.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      s.landings = s.landings.filter((l) => l.land > c.now);
      s.shots = s.shots.filter((x) => x.land > c.now);
      if (s.phase === 3) websTick(c);
      const tn = s.tornado;
      if (tn && !tn.npc && tn.back >= 0 && c.now >= tn.back && alive()) spawnTornado(c);
    },
    controller(n) {
      if (s.verzik && n.index === s.verzik.index) return verzikController;
      if (s.nylos.some((x) => x.npc.index === n.index)) return nyloController;
      if (s.athanatos?.npc.index === n.index || s.matomenos.some((x) => x.npc.index === n.index)) return healerController;
      if (s.tornado?.npc?.index === n.index) return tornadoController;
      if (n.spawn.npcId === NPC.web) return webController;
      return undefined;
    },
    status: () => (s.gone ? 'won' : 'running'),
    overlay: (w: World): readonly OverlayItem[] => verzikOverlay(s, w, o),
    onPlayerAttack(target) {
      const a = s.athanatos;
      const weapon = ctx.world.player.equipment.weapon?.id;
      if (a && target.index === a.npc.index && weapon !== undefined && VENOM_WEAPONS.has(weapon)) a.poisoned = true;
    },
    practice(id, c) {
      const v = s.verzik;
      if (!v || v.dead) return;
      if (id === 'p2Matomenos' && s.phase === 2) c.setNpcHp(v, Math.floor(v.maxHp * P2.belowHp));
      if (id === 'p2End' && s.phase === 2) c.setNpcHp(v, 1);
      if (id === 'p3Enrage' && s.phase === 3) c.setNpcHp(v, Math.floor(v.maxHp * P3.enrageHp));
      if (id === 'nextSpecial' && s.phase === 3) s.forceSpecial = true;
      if (id === 'spawnNylo' && s.phase !== 2.5) nyloSpawn(c);
    },
  };
}
