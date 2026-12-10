// The Dagon'hai room (docs/bosses/dagonhai.md): one shield pool on the Elder and two Monks; each depletion costs the
// cauldron 20% stability and opens demonic rifts of imps; the Elder attacks every 5 ticks and channels the cauldron
// every 50, the Monks channel and throw god tomes on their own 50-tick cycles; the fifth depletion explodes the
// cauldron and leaves the three on 7 hp.

import type {
  ActorRef, EncounterContext, EncounterInstance, HitRoll, IncomingHit, NpcController, NpcState, PlayerAttackInfo, PlayerAttackMod, Tile,
} from '../../shared';
import { spellRow } from '../../shared/spells';
import {
  ARENA, ATTACK_AFTER_CHANNEL, ATTACK_AFTER_STUN, ATTACK_FLIGHT, ATTACK_HIT, ATTACK_INTERVAL, BAND_HALF_WIDTH, BANDOS_BLOCK_MAX, BANDOS_HIT, BLOCK_EFFECT,
  BOOK_FLIGHT, BURN, CAULDRON_CORNERS, COUNTER_SURE_BONUS, CAULDRON_GONE, CAULDRON_MOVE_DELAY, CAULDRON_STEP_TICKS, CHANNEL_CYCLE, CHANNEL_TICKS, DAMAGE_STRIKE_LANDS,
  DAMAGE_STRIKES, DEATH_TICKS, DEMON_BUFF_TICKS, DEPLETIONS, ELDER_CHANNEL_AFTER_ATTACK, ELDER_CHANNEL_AT, ELDER_POST, ELEMENT_LINE,
  ELEMENT_SPELL, EMPOWERED, FIREBALL_ENDS, FIREBALL_HIT, FIREBALL_REACH, FIRST_ATTACK, GOD_LINE, GOD_ORDER,
  HEAL_STRIKE, HEAL_STRIKE_LANDS, HEAL_STRIKES, IMP_BUFF_BONUS, IMP_COMBAT, IMP_EVERY, IMP_FIRST, IMP_GONE, IMP_MAX, IMP_PRAYED, IMP_TOWARD,
  IMPS_PER_RIFT, LAUNCH_AFTER_THROW, MAGE_COMBAT, MAGES, MAGIC_MAX, MONK_CHANNEL_AT, NPC, PLAYER_START, RANGED_MAX, READ_AFTER_STUN,
  RELOCATE_AFTER_THROW, RIFT_CHARGE, RIFT_CORNERS, RIFT_GONE, RIFT_PRAYER_DRAIN, RING_AFTER_UNBLOCKED, RING_RANGE, RITUAL_MAX,
  RITUAL_PER_CHARGE, SARA_HEAL, SAY, SEARCH_AT, SEQ, SHIELD, SHOVE_CYCLES, SHOVE_MAX, SIZE, SOUND, SPOT, STABILITY_PER_DEPLETION, STRIKE_BOX, STRIKE_HIT,
  STUN_SPOT_EVERY, STUN_TICKS, STUNNED_BONUS, SURGE_FLIGHT, THROW_AFTER_SEARCH, UNBLOCKED_SARA_HEAL, WEAK_HP, ZAMORAK_HIT,
  cauldronSpawn, impSpawn, mageSpawn, riftSpawn, riftsPerCorner, tile,
  type Element, type God, type MageDef, type MageKey,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const ref = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const FROM_TILE: ActorRef = { kind: 'npc', index: -1 };
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
export const inArena = (t: Tile): boolean => t.x >= ARENA.minX && t.x <= ARENA.maxX && t.y >= ARENA.minY && t.y <= ARENA.maxY;
/** 8-way steps in dirIndex order: N, NE, E, SE, S, SW, W, NW. */
const DIR_STEPS: readonly (readonly [number, number])[] = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];

/** 8-way index (0 N .. 7 NW) of a vector, rounded to the nearest 45 degrees. */
export function dirIndex(dx: number, dy: number): number {
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return (((Math.round(deg / 45) % 8) + 8) % 8);
}

/** The marked tiles of a throw: within BAND_HALF_WIDTH of the line from the Monk's south-west tile to the cauldron's centre. */
export function bookBand(from: Tile, to: Tile): Tile[] {
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return [to];
  const out: Tile[] = [];
  for (let x = Math.min(from.x, to.x) - 1; x <= Math.max(from.x, to.x) + 1; x++) for (let y = Math.min(from.y, to.y) - 1; y <= Math.max(from.y, to.y) + 1; y++) {
    const px = x - to.x;
    const py = y - to.y;
    const along = (px * dx + py * dy) / len;
    if (along < -0.01 || along > len + 0.01) continue;
    if (Math.abs(px * dy - py * dx) / len < BAND_HALF_WIDTH) out.push(tile(x, y));
  }
  return out;
}

/** The spell family ("Fire", "Water", "Wind", "Earth") of a spell obj id, from its name. */
export function spellElement(spell: number | undefined): Element | null {
  const name = spell === undefined ? undefined : spellRow(spell)?.name;
  if (!name) return null;
  for (const e of ['fire', 'water', 'air', 'earth'] as const) if (name.startsWith(`${ELEMENT_SPELL[e]} `)) return e;
  return null;
}

export type Phase = 'waiting' | 'fight' | 'weak' | 'done';

export interface Mage {
  readonly def: MageDef;
  npc: NpcState;
  channel: { element: Element; endsAt: number } | null;
  stunAt: number;
  desk: number;
  walkTo: Tile | null;
  readsFrom: number;
  lastRead: number;
  deathTick: number;
}

interface Rift { readonly npc: NpcState; charge: number; impsLeft: number; nextImp: number; closedAt: number }
interface Imp { readonly npc: NpcState; nextAttack: number }

export interface DagonhaiState {
  phase: Phase;
  startTick: number;
  shield: number;
  depletions: number;
  ritual: number;
  empowered: boolean;
  nextAttack: number;
  lastAttack: number;
  elderWasBusy: boolean;
  /** No Elder attack before this tick: his last channel's start + ATTACK_AFTER_CHANNEL. */
  elderResumeAt: number;
  /** The tick the Elder's next channel is due. */
  elderChannelAt: number;
  tomes: number;
  corner: number;
  cauldronSteps: Tile[];
  nextCauldronStep: number;
  riftStart: number;
  rifts: Rift[];
  imps: Imp[];
  /** Demonic energy buffs held (one per imp kill, one spent per attack on a mage) and when they fade. */
  buffs: number;
  buffFadeAt: number;
  /** The tome a Monk is throwing: its band and launch tick (for the add-on). */
  tome: { mage: MageKey; god: God; band: Tile[]; launchAt: number } | null;
  log: { tick: number; what: string }[];
}

export interface DagonhaiInstance extends EncounterInstance {
  readonly state: DagonhaiState;
  readonly mages: readonly Mage[];
  readonly cauldron: () => NpcState;
  stunned(m: Mage): boolean;
}

interface Task { readonly tick: number; readonly run: () => void }

export function createFight(ctx: EncounterContext): DagonhaiInstance {
  ctx.placePlayer(PLAYER_START);
  const mages: Mage[] = MAGES.map((def) => ({
    def, npc: ctx.spawnNpc(mageSpawn(def)), channel: null, stunAt: -1, desk: 0, walkTo: null, readsFrom: Infinity, lastRead: -99, deathTick: -1,
  }));
  const cauldron = ctx.spawnNpc(cauldronSpawn());
  const [elder, monk1, monk2] = mages as [Mage, Mage, Mage];
  ctx.setTarget(elder.npc, PLAYER);
  ctx.face(elder.npc, PLAYER);

  const s: DagonhaiState = {
    phase: 'waiting', startTick: -1, shield: SHIELD, depletions: 0, ritual: 0, empowered: false, nextAttack: Infinity, lastAttack: -99,
    elderWasBusy: false, elderResumeAt: -1, elderChannelAt: Infinity, tomes: 0, corner: -1, cauldronSteps: [], nextCauldronStep: 0,
    // W: the first rifts are at the north-east or south-east corner.
    riftStart: ctx.world.rng.int(1), rifts: [], imps: [], buffs: 0, buffFadeAt: -1, tome: null, log: [],
  };
  let tasks: Task[] = [];
  /** Spells cast at a mage that have not landed: element (null = no element) and cast tick, oldest first. */
  const casts = new Map<number, { element: Element | null; tick: number }[]>();
  /** Imp buffs spent on an attack at a mage that has not landed. */
  const boosted = new Map<number, number>();

  const between = (lo: number, hi: number): number => lo + ctx.world.rng.int(hi - lo);
  const later = (ticks: number, run: () => void): void => {
    if (ticks <= 0) run();
    else tasks.push({ tick: ctx.now + ticks, run });
  };
  const note = (what: string): void => void s.log.push({ tick: ctx.now, what });
  const live = (n: NpcState): NpcState | undefined => {
    const o = ctx.world.npc(n.index);
    return o && !o.dead && o.spawn.npcId === n.spawn.npcId ? o : undefined;
  };
  const alive = (m: Mage): boolean => m.deathTick < 0 && !!ctx.world.npc(m.npc.index) && !ctx.world.npc(m.npc.index)!.dead;
  const playerTile = (): Tile => ctx.world.player.tile;
  const stunned = (m: Mage): boolean => m.stunAt >= 0 && ctx.now < m.stunAt + STUN_TICKS;
  const busy = (m: Mage): boolean => m.channel !== null || stunned(m);
  const cauldronTile = (): Tile => ctx.world.npc(cauldron.index)?.tile ?? cauldron.tile;
  const cauldronCentre = (): Tile => {
    const t = cauldronTile();
    return tile(t.x + 1, t.y + 1);
  };
  const mageOf = (n: NpcState): Mage | undefined => mages.find((m) => m.npc.index === n.index);

  function hitPlayer(source: ActorRef, label: string, min: number, max: number, delay = 0): void {
    ctx.queueHit({
      source, target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: ctx.now + delay, applyTick: ctx.now + delay,
      accuracy: 'always', blockedByPrayer: false, capped: true, label,
    });
  }

  // ---- the start ----
  function begin(): void {
    s.phase = 'fight';
    s.startTick = ctx.now;
    s.nextAttack = ctx.now + FIRST_ATTACK;
    s.elderChannelAt = ctx.now + ELDER_CHANNEL_AT;
    // D t1162: the cauldron crawls to its first corner on the start tick; the three walk from S+1.
    moveCauldron();
    later(1, () => {
      ctx.say(elder.npc, SAY.company);
      elder.walkTo = ELDER_POST;
      for (const m of [monk1, monk2]) goToDesk(m);
    });
    later(9, () => alive(monk2) && s.phase === 'fight' && ctx.say(monk2.npc, SAY.monk2Start));
    later(10, () => alive(monk1) && s.phase === 'fight' && ctx.say(monk1.npc, SAY.monk1Start));
    note('start');
  }

  // ---- the Elder ----
  function elderTurn(): void {
    if (!alive(elder)) return;
    // D: his channels start 50 ticks apart (S+20 first), never on the tick after an attack (t1383, t1434), and before an attack due that tick (t1182).
    if (s.phase === 'fight' && ctx.now >= s.elderChannelAt && !busy(elder) && ctx.now - s.lastAttack >= ELDER_CHANNEL_AFTER_ATTACK) {
      s.elderChannelAt = ctx.now + CHANNEL_CYCLE;
      startChannel(elder);
    }
    if (s.phase === 'fight' && busy(elder)) {
      s.elderWasBusy = true;
      return;
    }
    if (s.elderWasBusy) {
      s.elderWasBusy = false;
      s.nextAttack = Math.max(s.nextAttack, ctx.now + ATTACK_AFTER_STUN, s.elderResumeAt);
    }
    if (ctx.now < s.nextAttack || ctx.world.player.dead) return;
    s.nextAttack = ctx.now + ATTACK_INTERVAL;
    s.lastAttack = ctx.now;
    if (s.empowered) {
      volley();
      return;
    }
    if (ctx.now - s.startTick === FIRST_ATTACK) ctx.say(elder.npc, SAY.order);
    const e = ref(elder.npc);
    ctx.face(elder.npc, PLAYER);
    const ranged = ctx.world.rng.int(1) === 0;
    ctx.playSeq(e, ranged ? SEQ.ranged : SEQ.magic);
    ctx.spotAnim(e, ranged ? SPOT.rangedCast : SPOT.magicCast, 0);
    const n = ctx.world.npc(elder.npc.index)!;
    ctx.projectile({
      spotAnimId: ranged ? SPOT.rangedProjectile : SPOT.magicProjectile, source: e, sourceTile: tile(n.tile.x + 1, n.tile.y + 1), target: PLAYER,
      startCycle: ATTACK_FLIGHT.start, endCycle: ATTACK_FLIGHT.end, startHeight: ATTACK_FLIGHT.startHeight, endHeight: ATTACK_FLIGHT.endHeight,
      slope: ATTACK_FLIGHT.slope, progress: ATTACK_FLIGHT.progress,
    });
    const impact = ranged ? SPOT.rangedHit : SPOT.magicHit;
    ctx.queueHit({
      source: e, target: PLAYER, style: ranged ? 'ranged' : 'magic', maxHit: ranged ? RANGED_MAX : MAGIC_MAX, prayerTick: ctx.now + ATTACK_HIT,
      applyTick: ctx.now + ATTACK_HIT, accuracy: 'roll', blockedByPrayer: true, capped: true, label: ranged ? "Dagon'hai Elder ranged" : "Dagon'hai Elder magic",
      onRoll: (r: HitRoll) => {
        if (r.accuracy !== 'miss') ctx.spotAnim(PLAYER, impact, 0);
      },
    });
    note(ranged ? 'ranged' : 'magic');
  }

  /** W: the ritual completed - every standing mage hits the player through prayer (UNVERIFIED numbers). */
  function volley(): void {
    const seqs = [SEQ.magic, SEQ.magic2, SEQ.magic3];
    const spots = [SPOT.magicCast, SPOT.magicCast2, SPOT.magicCast3];
    for (const m of mages) {
      if (!alive(m)) continue;
      ctx.playSeq(ref(m.npc), seqs[m.def.n]!);
      ctx.spotAnim(ref(m.npc), spots[m.def.n]!, 0);
      for (let i = 0; i < EMPOWERED.hits; i++) hitPlayer(ref(m.npc), 'Empowered surge', EMPOWERED.min, EMPOWERED.max, ATTACK_HIT);
    }
    note('volley');
  }

  // ---- channels ----
  function schedules(): void {
    const r = ctx.now - s.startTick;
    if (r >= MONK_CHANNEL_AT && (r - MONK_CHANNEL_AT) % CHANNEL_CYCLE === 0) {
      startChannel(((r - MONK_CHANNEL_AT) / CHANNEL_CYCLE) % 2 === 0 ? monk2 : monk1);
    }
    if (r >= SEARCH_AT && (r - SEARCH_AT) % CHANNEL_CYCLE === 0) search(((r - SEARCH_AT) / CHANNEL_CYCLE) % 2 === 0 ? monk1 : monk2);
  }

  const chargeSpot = (e: Element, m: Mage): number =>
    ({ fire: SPOT.chargeFire, water: SPOT.chargeWater, air: SPOT.chargeAir, earth: SPOT.chargeEarth })[e][m.def.n]!;
  const surgeOf = (e: Element): number => ({ fire: SPOT.surgeFire, water: SPOT.surgeWater, air: SPOT.surgeAir, earth: SPOT.surgeEarth })[e];

  function startChannel(m: Mage, element?: Element): void {
    if (!alive(m) || busy(m) || s.phase !== 'fight') return;
    const el = element ?? m.def.elements[ctx.world.rng.int(m.def.elements.length - 1)]!;
    m.walkTo = null;
    ctx.say(m.npc, ELEMENT_LINE[el]);
    ctx.playSeq(ref(m.npc), SEQ.chargeIdle[m.def.n]!);
    // D: the channel spot is sent once with its loop flag on; it ends with the channel.
    ctx.spotAnim(ref(m.npc), chargeSpot(el, m), 0, 0, CHANNEL_TICKS * 30);
    m.channel = { element: el, endsAt: ctx.now + CHANNEL_TICKS };
    m.readsFrom = Infinity;
    if (m === elder) s.elderResumeAt = ctx.now + ATTACK_AFTER_CHANNEL;
    note(`channel ${m.def.key} ${el}`);
  }

  function finishChannel(m: Mage): void {
    const c = m.channel!;
    m.channel = null;
    const n = ctx.world.npc(m.npc.index)!;
    ctx.stopSpotAnim(ref(n), chargeSpot(c.element, m));
    ctx.playSeq(ref(n), SEQ.chargeEnd[m.def.n]!);
    ctx.spotAnim(ref(n), chargeSpot(c.element, m) + 1, 0);
    ctx.say(n, SAY.charged);
    ctx.projectile({
      spotAnimId: surgeOf(c.element), source: ref(n), sourceTile: tile(n.tile.x + 1, n.tile.y + 1), target: ref(cauldron),
      startCycle: SURGE_FLIGHT.start, endCycle: SURGE_FLIGHT.end, startHeight: SURGE_FLIGHT.startHeight, endHeight: SURGE_FLIGHT.endHeight,
      slope: SURGE_FLIGHT.slope, progress: SURGE_FLIGHT.progress,
    });
    charge();
    later(CAULDRON_MOVE_DELAY, moveCauldron);
    if (m !== elder) m.readsFrom = ctx.now + 2;
    note(`charged ${m.def.key}`);
  }

  /** W: a landed spell of the channel's element breaks it; D: 11 ticks stunned. */
  function breakChannel(m: Mage): void {
    if (m.channel) ctx.stopSpotAnim(ref(m.npc), chargeSpot(m.channel.element, m));
    m.channel = null;
    m.stunAt = ctx.now;
    ctx.playSeq(ref(m.npc), SEQ.chargeBroken[m.def.n]!);
    ctx.say(m.npc, SAY.interrupted);
    ctx.spotAnim(ref(m.npc), SPOT.stun, m.def.stunHeight);
    if (m !== elder) m.readsFrom = ctx.now + READ_AFTER_STUN;
    note(`broken ${m.def.key}`);
  }

  function stunSpots(): void {
    for (const m of mages) {
      const d = ctx.now - m.stunAt;
      if (m.stunAt < 0 || d <= 0 || d >= STUN_TICKS || d % STUN_SPOT_EVERY !== 0 || !alive(m)) continue;
      ctx.spotAnim(ref(m.npc), SPOT.stun, m.def.stunHeight);
    }
  }

  function charge(): void {
    if (s.empowered || s.phase !== 'fight') return;
    s.ritual = Math.min(RITUAL_MAX, s.ritual + RITUAL_PER_CHARGE);
    ctx.setBossBarExtra({ value: s.ritual, max: RITUAL_MAX });
    if (s.ritual >= RITUAL_MAX) {
      s.empowered = true;
      note('empowered');
    }
  }

  // ---- Monks: desks, searches, tomes ----
  function goToDesk(m: Mage): void {
    if (!alive(m)) return;
    m.walkTo = m.def.desks[m.desk]!.tile;
    m.readsFrom = Infinity;
  }

  function monkTurn(m: Mage): void {
    if (!alive(m) || s.phase !== 'fight') return;
    const n = ctx.world.npc(m.npc.index)!;
    if (m.walkTo) {
      if (same(n.tile, m.walkTo)) {
        m.walkTo = null;
        if (m !== elder) {
          ctx.faceAngle(n, m.def.desks[m.desk]!.angle);
          m.readsFrom = ctx.now + 1;
        }
      } else ctx.stepToward(n, m.walkTo);
      return;
    }
    // D: the search idle is sent each tick at a desk; the sim replays it once per play (90 cycles).
    if (m !== elder && !busy(m) && ctx.now >= m.readsFrom && ctx.now - m.lastRead >= 3) {
      ctx.playSeq(ref(n), SEQ.searchIdle[m.def.n - 1]!);
      m.lastRead = ctx.now;
    }
  }

  function search(m: Mage, god?: God): void {
    if (!alive(m) || busy(m) || s.phase !== 'fight') return;
    const i = m.def.n - 1;
    m.walkTo = null;
    ctx.say(m.npc, SAY.search);
    ctx.playSeq(ref(m.npc), SEQ.searchEnd[i]!);
    m.readsFrom = Infinity;
    note(`search ${m.def.key}`);
    later(THROW_AFTER_SEARCH, () => {
      if (!alive(m) || s.phase !== 'fight') return;
      const g = god ?? GOD_ORDER[s.tomes % GOD_ORDER.length]!;
      s.tomes++;
      const n = ctx.world.npc(m.npc.index)!;
      ctx.say(n, GOD_LINE[g]);
      ctx.playSeq(ref(n), { zamorak: SEQ.throwZamorak, bandos: SEQ.throwBandos, saradomin: SEQ.throwSaradomin }[g][i]!);
      ctx.spotAnim(ref(n), { zamorak: SPOT.throwZamorak, bandos: SPOT.throwBandos, saradomin: SPOT.throwSaradomin }[g][i]!, 0);
      const from = n.tile;
      const c = cauldronCentre();
      const band = bookBand(from, c);
      const floor = SPOT.floorNorth + dirIndex(c.x - from.x, c.y - from.y);
      for (const t of band) ctx.mapAnim(t, floor, 0);
      s.tome = { mage: m.def.key, god: g, band, launchAt: ctx.now + LAUNCH_AFTER_THROW };
      note(`throw ${m.def.key} ${g}`);
      later(LAUNCH_AFTER_THROW, () => launch(m, g, band));
      later(RELOCATE_AFTER_THROW, () => {
        if (!alive(m) || s.phase !== 'fight') return;
        m.desk = (m.desk + 1) % m.def.desks.length;
        goToDesk(m);
      });
    });
  }

  /** The book goes to the player if they stand on the marks (the Monk says "Curse you!"), else into the cauldron. */
  function launch(m: Mage, god: God, band: readonly Tile[]): void {
    s.tome = null;
    if (!alive(m) || s.phase !== 'fight') return;
    const n = ctx.world.npc(m.npc.index)!;
    const src = ref(n);
    const from = tile(n.tile.x + 1, n.tile.y + 1);
    const book = { zamorak: SPOT.bookZamorak, bandos: SPOT.bookBandos, saradomin: SPOT.bookSaradomin }[god];
    later(CAULDRON_MOVE_DELAY, moveCauldron);
    const at = playerTile();
    const flight = { startCycle: BOOK_FLIGHT.start, endCycle: BOOK_FLIGHT.end, startHeight: BOOK_FLIGHT.startHeight, slope: BOOK_FLIGHT.slope, progress: BOOK_FLIGHT.progress };
    if (!ctx.world.player.dead && band.some((t) => same(t, at))) {
      ctx.projectile({ ...flight, spotAnimId: book, source: src, sourceTile: from, target: PLAYER, endHeight: BOOK_FLIGHT.endHeight });
      ctx.say(n, SAY.blocked);
      ctx.spotAnim(PLAYER, { zamorak: SPOT.impactZamorak, bandos: SPOT.impactBandos, saradomin: SPOT.impactSaradomin }[god], 0, BOOK_FLIGHT.end);
      note(`blocked ${god}`);
      later(BLOCK_EFFECT, () => s.phase === 'fight' && blocked(god, src));
      return;
    }
    ctx.projectile({ ...flight, spotAnimId: book, source: src, sourceTile: from, target: ref(cauldron), endHeight: BOOK_FLIGHT.cauldronHeight });
    note(`unblocked ${god}`);
    const c = ref(cauldron);
    if (god === 'bandos') {
      ctx.playSeq(c, SEQ.cauldronBandos, 30);
      ctx.spotAnim(c, SPOT.cauldronBandos, 0, 30);
      later(RING_AFTER_UNBLOCKED, () => {
        if (s.phase !== 'fight') return;
        const centre = cauldronCentre();
        ring(centre);
        if (cheb(playerTile(), centre) <= RING_RANGE) hitPlayer(src, 'Bandos tome', BANDOS_HIT.min, BANDOS_HIT.max);
      });
    } else if (god === 'zamorak') {
      ctx.playSeq(c, SEQ.cauldronZamorak);
      ctx.spotAnim(c, SPOT.cauldronZamorak, 0);
      // W: unblocked, the blocker's effect (hit and burn) lands on the whole team.
      alight(src);
      fireballs(cauldronCentre(), src);
    } else {
      ctx.playSeq(c, SEQ.cauldronSaradomin);
      ctx.spotAnim(c, SPOT.cauldronSaradomin, 0);
      strikes(src);
      ctx.healPlayer(between(UNBLOCKED_SARA_HEAL.min, UNBLOCKED_SARA_HEAL.max), true);
    }
    charge();
  }

  function alight(src: ActorRef): void {
    ctx.message(SAY.alight);
    ctx.spotAnim(PLAYER, SPOT.fireballHit, 0);
    hitPlayer(src, 'Zamorak tome', ZAMORAK_HIT.min, ZAMORAK_HIT.max);
    ctx.burnPlayer(BURN.stacks, BURN.ticks);
  }

  function blocked(god: God, src: ActorRef): void {
    const at = playerTile();
    if (god === 'zamorak') {
      alight(src);
      fireballs(at, src);
    } else if (god === 'saradomin') {
      ctx.spotAnim(PLAYER, SPOT.healLightning, 0);
      ctx.healPlayer(between(SARA_HEAL.min, SARA_HEAL.max), true);
      strikes(src);
    } else {
      hitPlayer(src, 'Bandos tome', 1, BANDOS_BLOCK_MAX);
      // W: the ring hits the others it passes, never the blocker (solo: no one).
      ring(at);
    }
  }

  /** The Bandos ring: map anims 4156 + (dx + dy) mod 4 out to 8 tiles, ring d at 30 x d cycles (D t1253, t1404). */
  function ring(c: Tile): void {
    for (let dx = -RING_RANGE; dx <= RING_RANGE; dx++) for (let dy = -RING_RANGE; dy <= RING_RANGE; dy++) {
      const t = tile(c.x + dx, c.y + dy);
      if (!inArena(t)) continue;
      ctx.mapAnim(t, SPOT.ringFirst + ((((dx + dy) % 4) + 4) % 4), 0, 30 * Math.max(Math.abs(dx), Math.abs(dy)));
    }
  }

  /** Zamorak fireballs from `from`: the player's tile and a neighbour (+3), then one tile within 3 of them at +4 and one at +5 (D t1203). */
  function fireballs(from: Tile, src: ActorRef): void {
    const at = playerTile();
    const near = (r: number): Tile => tile(at.x + between(-r, r), at.y + between(-r, r));
    const waves: Tile[][] = [[at, near(1)], [near(FIREBALL_REACH)], [near(FIREBALL_REACH)]];
    waves.forEach((list, w) => {
      const tiles = list.filter((t, i) => inArena(t) && list.findIndex((o) => same(o, t)) === i);
      const end = FIREBALL_ENDS[w]!;
      for (const t of tiles) {
        ctx.mapAnim(t, SPOT.fireballMark[w]!, 0);
        ctx.projectileToTile({
          spotAnimId: SPOT.fireball, source: FROM_TILE, sourceTile: from, targetTile: t, startCycle: 0, endCycle: end, startHeight: 140, endHeight: 0,
          slope: 45, progress: 0,
        });
      }
      later(end / 30, () => {
        if (s.phase === 'done') return;
        for (const t of tiles) {
          ctx.mapAnim(t, SPOT.fireballHit, 0);
          ctx.soundAt(t, SOUND.fireball, 3);
        }
        if (tiles.some((t) => same(t, playerTile()))) hitPlayer(src, 'Fireball', FIREBALL_HIT.min, FIREBALL_HIT.max);
      });
    });
  }

  /** Saradomin's strikes over the room: 28 damage tiles land at +4, 6 heal tiles at +5 (D t1303). */
  function strikes(src: ActorRef): void {
    const all: Tile[] = [];
    for (let x = STRIKE_BOX.minX; x <= STRIKE_BOX.maxX; x++) for (let y = STRIKE_BOX.minY; y <= STRIKE_BOX.maxY; y++) all.push(tile(x, y));
    for (let i = all.length - 1; i > 0; i--) {
      const j = ctx.world.rng.int(i);
      [all[i], all[j]] = [all[j]!, all[i]!];
    }
    const hurt = all.slice(0, DAMAGE_STRIKES);
    const heal = all.slice(DAMAGE_STRIKES, DAMAGE_STRIKES + HEAL_STRIKES);
    for (const t of hurt) {
      ctx.mapAnim(t, SPOT.strikeTelegraph, 0);
      ctx.mapAnim(t, SPOT.strikeLightning, 0, 121 + ctx.world.rng.int(4));
    }
    for (const t of heal) {
      ctx.mapAnim(t, SPOT.healTelegraph, 0);
      ctx.mapAnim(t, SPOT.healLightning, 0, 150 + ctx.world.rng.int(5));
    }
    later(DAMAGE_STRIKE_LANDS, () => {
      if (s.phase === 'fight' && hurt.some((t) => same(t, playerTile()))) hitPlayer(src, 'Saradomin strike', STRIKE_HIT.min, STRIKE_HIT.max);
    });
    later(HEAL_STRIKE_LANDS, () => {
      if (s.phase !== 'done' && heal.some((t) => same(t, playerTile()))) for (let i = 0; i < 2; i++) ctx.healPlayer(HEAL_STRIKE, true);
    });
  }

  // ---- the cauldron ----
  function moveCauldron(): void {
    if (s.phase !== 'fight') return;
    s.corner = (s.corner + 1) % CAULDRON_CORNERS.length;
    const to = CAULDRON_CORNERS[s.corner]!;
    let { x, y } = s.cauldronSteps[s.cauldronSteps.length - 1] ?? cauldronTile();
    while (x !== to.x || y !== to.y) {
      x += Math.sign(to.x - x);
      y += Math.sign(to.y - y);
      s.cauldronSteps.push(tile(x, y));
    }
  }

  function cauldronTurn(): void {
    if (s.phase === 'fight' && s.cauldronSteps.length > 0 && ctx.now >= s.nextCauldronStep) {
      ctx.moveNpc(cauldron, s.cauldronSteps.shift()!, 'walk');
      s.nextCauldronStep = ctx.now + CAULDRON_STEP_TICKS;
    }
    // W: running into it shoves the player out for up to 9 (2 tiles from its centre, away from it: UNVERIFIED).
    if (s.phase !== 'fight' || ctx.world.player.dead) return;
    const sw = cauldronTile();
    const p = playerTile();
    if (p.x < sw.x || p.x >= sw.x + SIZE.cauldron || p.y < sw.y || p.y >= sw.y + SIZE.cauldron) return;
    const c = tile(sw.x + 1, sw.y + 1);
    const dx = Math.sign(p.x - c.x);
    const dy = p.x === c.x && p.y === c.y ? 1 : Math.sign(p.y - c.y);
    const to = tile(c.x + 2 * dx, c.y + 2 * dy);
    if (!inArena(to)) return;
    ctx.forceMovePlayer(to, 0, SHOVE_CYCLES);
    hitPlayer(ref(cauldron), 'Cauldron', 1, SHOVE_MAX);
    note('shove');
  }

  // ---- the shield pool and depletions ----
  function syncPool(): void {
    for (const m of mages) if (alive(m)) ctx.setNpcHp(ctx.world.npc(m.npc.index)!, s.shield + 1);
  }

  function deplete(): void {
    s.depletions++;
    note(`depletion ${s.depletions}`);
    // The sim's stability bar is 100 = the HUD's 1000 (D splat 20 a depletion).
    ctx.damageNpc(cauldron, STABILITY_PER_DEPLETION, PLAYER);
    if (s.depletions >= DEPLETIONS) {
      explode();
      return;
    }
    s.shield = SHIELD;
    syncPool();
    const standing = mages.filter(alive);
    for (const m of standing) ctx.spotAnim(ref(m.npc), SPOT.heal, 120);
    if (standing.length > 0) ctx.say(standing[ctx.world.rng.int(standing.length - 1)]!.npc, SAY.refill);
    // Solo: one corner a depletion, clockwise from the first (W: two corners only in teams of 5+).
    const corner = (s.riftStart + s.depletions - 1) % RIFT_CORNERS.length;
    for (const t of RIFT_CORNERS[corner]!.slice(0, riftsPerCorner(s.depletions))) {
      s.rifts.push({ npc: ctx.spawnNpc(riftSpawn(t)), charge: RIFT_CHARGE, impsLeft: IMPS_PER_RIFT, nextImp: ctx.now + IMP_FIRST, closedAt: -1 });
    }
  }

  /** D t1451: the cauldron bursts and fades; the three turn to their unshielded forms on 7 hp. */
  function explode(): void {
    s.phase = 'weak';
    s.tome = null;
    s.cauldronSteps = [];
    const c = ref(cauldron);
    ctx.playSeq(c, SEQ.cauldronZamorak);
    ctx.spotAnim(c, SPOT.cauldronZamorak, 0);
    ctx.spotAnim(c, SPOT.explosion, 0, 25);
    ctx.fadeNpc(cauldron, 0, 255, 30, 20);
    later(CAULDRON_GONE, () => ctx.world.npc(cauldron.index)?.spawn.npcId === NPC.cauldron && ctx.despawnNpc(ctx.world.npc(cauldron.index)!));
    ctx.setBossBarExtra(null);
    for (const m of mages) {
      if (m.channel) ctx.stopSpotAnim(ref(m.npc), chargeSpot(m.channel.element, m));
      m.channel = null;
      m.stunAt = -1;
      m.walkTo = null;
      if (!alive(m)) continue;
      const n = ctx.world.npc(m.npc.index)!;
      ctx.transformNpc(n, { npcId: m.def.weak, standSeq: m.def.weakStand, walkSeq: m.def.weakWalk, combat: { ...MAGE_COMBAT, hitpoints: WEAK_HP } });
      ctx.setNpcHp(n, WEAK_HP);
      ctx.spotAnim(ref(n), SPOT.heal, 120);
      ctx.say(n, m === elder ? SAY.explodeElder : SAY.explodeMonk);
    }
    later(1, () => alive(elder) && ctx.spotAnim(ref(elder.npc), SPOT.stun, elder.def.stunHeight));
    s.nextAttack = ctx.now + ATTACK_INTERVAL;
    note('explode');
  }

  // ---- rifts and imps ----
  function riftTurn(): void {
    for (const r of [...s.rifts]) {
      if (r.closedAt >= 0) {
        if (ctx.now >= r.closedAt + RIFT_GONE) {
          if (live(r.npc)) ctx.despawnNpc(r.npc);
          s.rifts = s.rifts.filter((o) => o !== r);
        }
        continue;
      }
      if (!ctx.world.player.dead && cheb(playerTile(), r.npc.tile) <= 1) {
        ctx.drainPrayer(RIFT_PRAYER_DRAIN);
        if (--r.charge <= 0) {
          r.closedAt = ctx.now;
          note('rift closed');
          continue;
        }
      }
      if (r.impsLeft > 0 && ctx.now >= r.nextImp) {
        r.impsLeft--;
        r.nextImp = ctx.now + IMP_EVERY;
        ctx.soundAt(r.npc.tile, SOUND.imp, 10);
        const [sx, sy] = DIR_STEPS[dirIndex(IMP_TOWARD.x - r.npc.tile.x, IMP_TOWARD.y - r.npc.tile.y)]!;
        const imp = ctx.spawnNpc(impSpawn(tile(r.npc.tile.x + sx, r.npc.tile.y + sy)));
        // D: 11 of 16 imps spoke as they came out, either line.
        const line = ctx.world.rng.int(2);
        if (line < 2) ctx.say(imp, SAY.imp[line]!);
        ctx.setTarget(imp, PLAYER);
        s.imps.push({ npc: imp, nextAttack: ctx.now + 1 });
        note('imp');
      }
    }
  }

  function impTurn(n: NpcState, c: EncounterContext): void {
    const imp = s.imps.find((i) => i.npc.index === n.index);
    if (!imp || n.dead || c.world.player.dead || s.phase === 'done') return;
    const me = { ...n.tile, size: SIZE.imp };
    if (!c.world.inMeleeRange(me, { ...playerTile(), size: 1 })) {
      if (c.now > n.spawnTick) c.stepToward(n, playerTile());
      return;
    }
    if (c.now < imp.nextAttack) return;
    imp.nextAttack = c.now + IMP_COMBAT.attackSpeed;
    c.face(n, PLAYER);
    c.playSeq(ref(n), SEQ.impAttack);
    c.queueHit({
      source: ref(n), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: IMP_MAX, prayed: IMP_PRAYED, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Imp',
    });
  }

  function impDeath(n: NpcState, c: EncounterContext): void {
    s.imps = s.imps.filter((i) => i.npc.index !== n.index);
    c.playSeq(ref(n), SEQ.impDeath);
    c.spotAnim(ref(n), SPOT.impDeath, 0);
    later(IMP_GONE, () => {
      const o = c.world.npc(n.index);
      if (o && o.spawn.npcId === NPC.imp) c.despawnNpc(o);
    });
    if (s.phase === 'done') return;
    // W: the kill buffs the player's next attack on a mage by 33%; buffs stack (one per kill) and fade together.
    c.message(SAY.buff);
    c.spotAnim(PLAYER, SPOT.demonBuff, 0);
    s.buffs++;
    s.buffFadeAt = c.now + DEMON_BUFF_TICKS;
  }

  function buffTurn(): void {
    if (s.buffFadeAt >= 0 && ctx.now >= s.buffFadeAt) {
      s.buffFadeAt = -1;
      s.buffs = 0;
      ctx.message(SAY.fade);
    }
  }

  // ---- damage on the trio ----
  function modifyIncoming(n: NpcState, hit: IncomingHit, c: EncounterContext): number {
    const m = mageOf(n);
    if (!m || s.phase === 'done') return hit.damage;
    let pct = stunned(m) ? STUNNED_BONUS : 0;
    if (hit.source.kind === 'player') {
      const b = boosted.get(n.index) ?? 0;
      if (b > 0) {
        boosted.set(n.index, b - 1);
        pct += IMP_BUFF_BONUS;
      }
    }
    const damage = Math.floor((hit.damage * (100 + pct)) / 100);
    if (hit.source.kind === 'player' && hit.style === 'magic') {
      const list = (casts.get(n.index) ?? []).filter((k) => k.tick >= c.now - 10);
      const k = list.shift();
      casts.set(n.index, list);
      if (k && m.channel && k.element === m.channel.element) breakChannel(m);
    }
    if (s.phase !== 'fight') return damage;
    return Math.min(damage, s.shield);
  }

  function mageHit(n: NpcState, damage: number): void {
    if (s.phase !== 'fight' || damage <= 0) return;
    s.shield = Math.max(0, s.shield - damage);
    if (s.shield <= 0) deplete();
    else syncPool();
  }

  function mageDeath(n: NpcState, c: EncounterContext): void {
    const m = mageOf(n);
    if (!m) return;
    m.deathTick = c.now;
    if (m.channel) c.stopSpotAnim(ref(n), chargeSpot(m.channel.element, m));
    m.channel = null;
    c.playSeq(ref(n), SEQ.death[m.def.n]!);
    if (m === monk2) c.spotAnim(ref(n), SPOT.monk2Death, 0);
    later(DEATH_TICKS, () => {
      const o = c.world.npc(n.index);
      if (o && o.spawn.npcId === m.def.weak) c.despawnNpc(o);
    });
    if (mages.every((o) => o.deathTick >= 0)) {
      s.phase = 'done';
      for (const r of s.rifts) if (live(r.npc)) c.despawnNpc(r.npc);
      s.rifts = [];
      // W: imps left over despawn as the encounter ends.
      for (const i of s.imps) if (live(i.npc)) c.despawnNpc(i.npc);
      s.imps = [];
      tasks = tasks.filter((t) => t.tick <= c.now + DEATH_TICKS);
      note('won');
    }
  }

  /** W: a spell of the channel's element deals the player's max hit when it hits; +75 magic attack never misses it. */
  function counterSpell(n: NpcState, attack: PlayerAttackInfo, c: EncounterContext): PlayerAttackMod | null {
    const m = mageOf(n);
    if (!m?.channel || attack.spell === undefined || spellElement(attack.spell) !== m.channel.element) return null;
    return { maxHit: true, alwaysHit: c.playerBonuses().attack.magic >= COUNTER_SURE_BONUS };
  }

  const mageController: NpcController = {
    tick: () => {},
    modifyIncoming,
    modifyPlayerAttack: counterSpell,
    onHit: (n, damage) => mageHit(n, damage),
    onDeath: mageDeath,
  };
  // W: players always deal their max hit on imps (D: every weapon hit of the recorder on one was a max-hit splat).
  const impController: NpcController = { tick: impTurn, onDeath: impDeath, modifyPlayerAttack: () => ({ alwaysHit: true, maxHit: true }) };
  const idle: NpcController = { tick() {} };

  const lastDeath = (): number => Math.max(...mages.map((m) => m.deathTick));

  return {
    state: s,
    mages,
    cauldron: () => ctx.world.npc(cauldron.index) ?? cauldron,
    stunned,
    controller(n) {
      if (mageOf(n)) return mageController;
      if (n.spawn.npcId === NPC.imp) return impController;
      return idle;
    },
    onTickStart(c) {
      for (let guard = 0; guard < 256; guard++) {
        const i = tasks.findIndex((t) => t.tick <= c.now);
        if (i < 0) break;
        const [due] = tasks.splice(i, 1);
        due!.run();
      }
      if (s.phase === 'waiting') begin();
      if (s.phase === 'done') return;
      elderTurn();
      if (s.phase === 'fight') {
        schedules();
        for (const m of mages) if (m.channel && c.now >= m.channel.endsAt && alive(m)) finishChannel(m);
      }
      stunSpots();
      for (const m of mages) monkTurn(m);
      cauldronTurn();
      riftTurn();
      buffTurn();
    },
    onPlayerAttack(target, c, spell) {
      const m = mageOf(target);
      if (!m || s.phase === 'done') return;
      if (spell !== undefined) {
        const list = casts.get(target.index) ?? [];
        list.push({ element: spellElement(spell), tick: c.now });
        casts.set(target.index, list);
      }
      if (s.buffs > 0) {
        s.buffs--;
        boosted.set(target.index, (boosted.get(target.index) ?? 0) + 1);
      }
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.phase === 'done' && c.now >= lastDeath() + DEATH_TICKS ? 'won' : 'running';
    },
    practice(id, c) {
      if (s.phase === 'waiting') begin();
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
      } else if (id === 'channel') {
        startChannel(elder);
      } else if (id === 'monkChannel') {
        startChannel(monk1.channel || stunned(monk1) ? monk2 : monk1);
      } else if (id === 'zamorak' || id === 'bandos' || id === 'saradomin') {
        search(busy(monk1) ? monk2 : monk1, id);
      } else if (id === 'deplete') {
        if (s.phase === 'fight') {
          s.shield = 0;
          deplete();
        }
      } else if (id === 'explode') {
        if (s.phase === 'fight') {
          s.depletions = DEPLETIONS - 1;
          c.setNpcHp(ctx.world.npc(cauldron.index)!, STABILITY_PER_DEPLETION);
          s.shield = 0;
          deplete();
        }
      }
    },
  };
}
