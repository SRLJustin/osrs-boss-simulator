// The Doom of Mokhaiotl fight: one delve (docs/bosses/doom.md). He stands in the middle of his room; his first attack
// comes 6 ticks in, then every attack is the tongue (beside him), an orb (blue magic, green ranged, from delve 2 red
// melee) or a rock throw, with a melee charge after some throws, larvae with some attacks, the volatile earth and its
// shockwaves, from delve 3 the demonic shield and from delve 5 the burrow. The room's parts are in hazards.ts and
// burrow.ts, every number in data.ts.

import {
  Collision, type ActorRef, type EncounterContext, type EncounterInstance, type NpcController, type NpcState, type PlayerAttackInfo, type PlayerAttackMod,
  type Prayer, type Tile,
} from '../../shared';
import {
  BEAM_SEGMENTS, BOSS_START, CHARGE, DEMONBANE_SPELLS, DEMONBANE_WEAPONS, DESPAWN_TICKS, EYE_OF_AYAK, FIRST_ATTACK, FLOOR, LOC, LOC_SHAPE, PLAYER_START,
  PUNISH_STRENGTH_SHARE, PURGING_STAFFS, SEQ, SHIELD, SOUND, SPOT, TONGUE_MAX, TURNS_BEFORE_SHOCKWAVE, bossSpawn, delveRules, freshRockChance, regionBase,
  regionFor, rockChance, tongueTicks, type DelveRules, type Form,
} from './data';
import { Acid, Larvae, Rocks, Shockwave, holyWater } from './hazards';
import { Burrow } from './burrow';
import { PLAYER, cheb, ptOf, tileOf, type Pt, type Room } from './room';

type Style = 'ranged' | 'magic' | 'melee';
type Phase = 'attacks' | 'raising' | 'shield' | 'burrow';

const PROTECTION: Record<Style, Prayer> = { ranged: 'protect_from_missiles', magic: 'protect_from_magic', melee: 'protect_from_melee' };
const MESSAGE_PURPLE = '<col=a53fff>';

/** A player attack as this room sees it: demonbane (harms the shield, scales on him), a larva one-shot, its factors. */
interface AttackKind {
  readonly demonbane: boolean;
  readonly oneShot: boolean;
  readonly accuracy: number;
  readonly damage: number;
}
const PLAIN: AttackKind = { demonbane: false, oneShot: false, accuracy: 1, damage: 1 };

/** Demonbane weapons and spells by their factors; the Eye of Ayak only takes a larva in one hit [W]. */
export function attackKind(a: PlayerAttackInfo): AttackKind {
  if (a.spell !== undefined) {
    if (!DEMONBANE_SPELLS.has(a.spell)) return PLAIN;
    // The spells' own 20% is the engine's; a purging staff doubles it to 40%.
    const purging = a.weapon !== undefined && PURGING_STAFFS.has(a.weapon);
    return { demonbane: true, oneShot: true, accuracy: purging ? 1.4 / 1.2 : 1, damage: 1 };
  }
  const bane = a.weapon !== undefined ? DEMONBANE_WEAPONS.get(a.weapon) : undefined;
  if (bane) return { demonbane: true, oneShot: true, ...bane };
  return a.weapon === EYE_OF_AYAK ? { ...PLAIN, oneShot: true } : PLAIN;
}

export class Fight implements Room {
  readonly rules: DelveRules;
  readonly base: { readonly x: number; readonly y: number };
  readonly rocks: Rocks = new Rocks(this);
  readonly acid: Acid = new Acid(this);
  readonly larvae: Larvae = new Larvae(this);
  readonly shockwave: Shockwave = new Shockwave(this);
  readonly burrow: Burrow = new Burrow(this);
  readonly shieldState = { up: false, used: false, points: 0, stored: 0, raisedAt: 0, firesAt: 0, cancelledAt: -1, nextLarvaAt: 0, firedAt: -1 };
  deathTick = -1;
  private bossNpc!: NpcState;
  private form: Form = 'doom';
  private tasks: { tick: number; fn: () => void }[] = [];
  private phase: Phase = 'attacks';
  /** Tick of his next attack. */
  nextAt: number;
  /** Orbs since his last rock throw; null = none yet, or a shield or burrow since. */
  private orbsSinceRock: number | null = null;
  private attacksMade = 0;
  private turnsSinceWave = 0;
  private attacksSinceWave: number | null = null;
  private freeTurn = false;
  private charge: { firesAt: number } | null = null;
  private punish: { tick: number; bonus: number } | null = null;
  /** What the last attack the player made on each npc was. */
  private readonly attackKinds = new Map<number, AttackKind>();
  private resisted = false;
  /**
   * An attack let through on cooldown this tick (a larva, an earth, a melee punish): the player's attack delay before
   * it, and whether the attack keeps that delay (demonbane or the Eye of Ayak on a larva or an earth) [W].
   */
  private cooldown: { tick: number; target: number; saved: number; keeps: boolean; fired: boolean } | null = null;
  private anims: { tick: number; list: { seq?: number; spot?: number; delayCycles: number }[] } = { tick: -1, list: [] };

  constructor(readonly c: EncounterContext) {
    this.rules = delveRules(Number(c.options.delve) || 1);
    this.base = regionBase(regionFor(this.rules.delve));
    this.nextAt = c.now + FIRST_ATTACK;
  }

  // ---- Room ----

  get now(): number {
    return this.c.now;
  }

  get shield(): { readonly up: boolean } {
    return this.shieldState;
  }

  boss(): NpcState | undefined {
    return this.bossNpc && !this.bossNpc.dead ? this.bossNpc : undefined;
  }

  bossRef(): ActorRef {
    return { kind: 'npc', index: this.bossNpc.index };
  }

  centre(): Pt {
    const b = this.bossNpc;
    return [b.tile.x + (b.spawn.size >> 1), b.tile.y + (b.spawn.size >> 1)];
  }

  inBoss([x, y]: Pt): boolean {
    const b = this.bossNpc;
    return x >= b.tile.x && x < b.tile.x + b.spawn.size && y >= b.tile.y && y < b.tile.y + b.spawn.size;
  }

  playerPt(): Pt {
    return ptOf(this.c.world.player.tile);
  }

  later(ticks: number, fn: () => void): void {
    this.tasks.push({ tick: this.now + ticks, fn });
  }

  int(lo: number, hi: number): number {
    return lo + this.c.world.rng.int(hi - lo);
  }

  chance(p: number): boolean {
    return p >= 1 || (p > 0 && this.c.world.rng.next() < p);
  }

  onFloor(p: Pt): boolean {
    const x = p[0] - this.base.x;
    const y = p[1] - this.base.y;
    if (x < FLOOR.minX || x > FLOOR.maxX || y < FLOOR.minY || y > FLOOR.maxY) return false;
    return this.rocks.has(p) || (this.c.world.collision.flags(p[0], p[1], 0) & Collision.BlockMovementFull) === 0;
  }

  hurtPlayer(label: string, min: number, max: number, splat?: 'venom'): void {
    this.c.queueHit({
      source: this.bossRef(), target: PLAYER, style: 'typeless', minHit: min, maxHit: max,
      prayerTick: this.now, applyTick: this.now, accuracy: 'always', blockedByPrayer: false, capped: true, label, ...(splat ? { splat } : {}),
    });
  }

  rollOrb(style: Style, impactTicks: number): void {
    const tick = this.now + impactTicks;
    this.c.queueHit({
      source: this.bossRef(), target: PLAYER, style, ...(style === 'melee' ? { meleeType: 'crush' as const } : {}), maxHit: this.rules.orbMax,
      prayerTick: tick, applyTick: tick, accuracy: 'roll', blockedByPrayer: true, capped: true, label: `Doom of Mokhaiotl ${style}`,
    });
  }

  /**
   * An orb of his own bursts on the player only when it lands unprayed; a rock's orbs burst prayed or not
   * [R: OSRS-Doom-1168 and 1164 graphics 2490-2492 on the player].
   */
  orbImpact(style: Style, ticks: number, evenPrayed: boolean): void {
    this.later(ticks, () => {
      const p = this.c.world.player;
      if (p.dead || (!evenPrayed && p.prayers.has(PROTECTION[style]))) return;
      this.c.spotAnim(PLAYER, SPOT.orbImpact[style], 100);
      this.c.sound(SOUND.orbImpact[style]);
    });
  }

  hurtBoss(amount: number): void {
    const boss = this.boss();
    if (boss && amount > 0) this.c.damageNpc(boss, amount, this.bossRef());
  }

  healBoss(amount: number): void {
    const boss = this.boss();
    if (boss) this.c.heal(boss, amount, true);
  }

  hitShield(amount: number, restartsCharge: boolean): void {
    const s = this.shieldState;
    s.points = Math.max(0, s.points - amount);
    if (!restartsCharge) return;
    s.firesAt = this.now + SHIELD.chargeTicks;
    s.cancelledAt = this.now;
  }

  storeShield(): void {
    const s = this.shieldState;
    s.stored = Math.min(SHIELD.storeCap, s.stored + SHIELD.storePerLarva);
  }

  bossSeq(seq: number, delayCycles = 0): void {
    this.recordAnim({ seq, delayCycles });
    this.c.playSeq(this.bossRef(), seq, delayCycles);
  }

  bossSpot(spot: number, delayCycles = 0): void {
    this.recordAnim({ spot, delayCycles });
    this.c.spotAnim(this.bossRef(), spot, 0, delayCycles);
  }

  /** What he played this tick, so a form swap in the same tick (the shield ending after its beam) keeps it. */
  private recordAnim(a: { seq?: number; spot?: number; delayCycles: number }): void {
    if (this.anims.tick !== this.now) this.anims = { tick: this.now, list: [] };
    this.anims.list.push(a);
  }

  floorSlam(centre: Pt, reach: number): void {
    for (let x = this.base.x + FLOOR.minX; x <= this.base.x + FLOOR.maxX; x++) {
      for (let y = this.base.y + FLOOR.minY; y <= this.base.y + FLOOR.maxY; y++) {
        const ring = cheb([x, y], centre);
        if (ring >= 2 && ring <= reach && this.onFloor([x, y])) this.c.mapAnim(tileOf([x, y]), SPOT.floorSlam[(x * 5 + y * 3 + this.now) % 3]!, 0, ring - 2);
      }
    }
  }

  /** The last shockwave landed; from delve 5 the shield counts its two attacks from here. */
  shockwaveEnded(): void {
    this.nextAt = Math.max(this.nextAt, this.now);
    this.turnsSinceWave = 0;
    if (this.rules.burrows) this.attacksSinceWave = 0;
  }

  /** He is up again after a burrow: he attacks 5 ticks on, the earth comes up a tick after that [R: 74 of 74]. */
  surfaced(): void {
    this.phase = 'attacks';
    this.orbsSinceRock = null;
    this.nextAt = this.now + 5;
    this.bossSeq(SEQ.emerge);
    this.bossSpot(SPOT.emerge);
    this.later(6, () => this.shockwave.start());
  }

  addLoc(kind: 'rock' | 'acid', p: Pt): void {
    this.c.addLoc({ id: kind === 'rock' ? LOC.rock : LOC.acid, tile: tileOf(p), shape: LOC_SHAPE, rotation: this.int(0, 3) });
  }

  removeLoc(p: Pt): void {
    this.c.removeLoc(tileOf(p), LOC_SHAPE);
  }

  /**
   * Swap his form: the game transforms the npc with the shield and the burrow [R: transformation lines, one npc
   * index], so hits in flight still land. The transform drops the action seq: this tick's seqs play again on it.
   */
  setForm(form: Form): void {
    const npc = this.bossNpc;
    if (npc.dead || this.form === form) return;
    const { tile: _tile, orientation: _orientation, hp: _hp, ...fields } = bossSpawn(this.rules, form, npc.tile, npc.hp);
    this.c.transformNpc(npc, fields);
    this.form = form;
    if (this.anims.tick === this.now) {
      for (const a of this.anims.list) {
        if (a.seq !== undefined) this.c.playSeq(this.bossRef(), a.seq, a.delayCycles);
        else if (a.spot !== undefined) this.c.spotAnim(this.bossRef(), a.spot, 0, a.delayCycles);
      }
    }
  }

  private spawnBoss(form: Form, tile: Tile, hp: number): void {
    const npc = this.c.spawnNpc(bossSpawn(this.rules, form, tile, hp));
    npc.data.role = 'boss';
    this.bossNpc = npc;
    this.form = form;
    this.c.setTarget(npc, PLAYER);
    this.c.face(npc, PLAYER);
  }

  // ---- start ----

  start(): void {
    const { c, rules, base } = this;
    const first = rules.delve === 1 ? PLAYER_START.first : PLAYER_START.deeper;
    c.placePlayer({ x: base.x + first.x, y: base.y + first.y, plane: 0 });
    this.spawnBoss('doom', { x: base.x + BOSS_START.x, y: base.y + BOSS_START.y, plane: 0 }, rules.hitpoints);
    this.acid.reset();
    // He surfaces as the fight starts [R: seq 12418 with graphic 3372] and the game names the delve [R: red message].
    this.bossSeq(SEQ.emerge);
    this.bossSpot(SPOT.emerge);
    c.message(`<col=ff3045>Delve level: ${rules.delve}</col>`);
  }

  // ---- ticks ----

  tickStart(): void {
    for (let i = this.tasks.findIndex((t) => t.tick <= this.now); i >= 0; i = this.tasks.findIndex((t) => t.tick <= this.now)) {
      const [task] = this.tasks.splice(i, 1);
      task!.fn();
    }
    if (this.boss()) this.acid.hurt();
    if (this.resisted) {
      this.resisted = false;
      this.c.message(`${MESSAGE_PURPLE}The demonic shield resists your attack!</col>`);
    }
    this.c.setBossBarExtra(this.chargeMeter());
  }

  /** The charge bar under his health: ticks charged of the ticks to the beam. */
  private chargeMeter(): { value: number; max: number } | null {
    if (!this.boss()) return null;
    if (this.charge) return { value: this.now - (this.charge.firesAt - CHARGE.ticks), max: CHARGE.ticks };
    if (this.shieldState.up) return { value: this.now - (this.shieldState.firesAt - SHIELD.chargeTicks), max: SHIELD.chargeTicks };
    const from = this.burrow.chargeFrom();
    return from === null ? null : { value: this.now - from, max: 20 };
  }

  /** His turn, after the hits that landed on him this tick. */
  bossTurn(): void {
    const { c } = this;
    const player = c.world.player;
    if (!this.boss() || player.dead) return;
    if (this.phase === 'burrow' || this.burrow.inProgress) {
      this.burrow.turn();
      return;
    }
    c.face(this.bossNpc, PLAYER);
    if (this.phase === 'shield' && !this.shieldTurn()) return;
    if (this.phase !== 'attacks' || !this.boss()) return;
    if (this.charge) {
      if (this.now >= this.charge.firesAt) {
        this.endCharge();
        this.fireBeam();
        this.nextAt = this.now + this.rules.attackSpeed;
      } else this.chargeLoop(this.now === this.charge.firesAt - CHARGE.ticks + 1);
      return;
    }
    if (this.now < this.nextAt || this.shockwave.holdsAttacks(this.now)) return;
    if (this.shieldDue()) {
      this.countTurn();
      this.raiseShield();
      return;
    }
    // Delves 1-4: the turn after his 11th brings the earth (the tick after) in place of an attack, and he goes on as after an orb.
    if (!this.rules.burrows && !this.shockwave.active && this.turnsSinceWave >= TURNS_BEFORE_SHOCKWAVE) {
      this.turnsSinceWave = 0;
      this.later(1, () => this.shockwave.start());
      this.nextAt = this.now + this.rules.attackSpeed;
      return;
    }
    const hold = this.orbHold();
    if (hold > 0) {
      this.nextAt = this.now + hold;
      return;
    }
    if (this.freeTurn) this.freeTurn = false;
    else this.countTurn();
    this.attacksMade++;
    if (this.attacksSinceWave !== null) this.attacksSinceWave++;
    this.nextAt = this.now + this.attack();
    if (this.chance(this.rules.larvaChance)) this.larvae.spawn();
  }

  private countTurn(): void {
    if (!this.shockwave.active) this.turnsSinceWave++;
  }

  private inTongueRange(): boolean {
    const b = this.bossNpc;
    const p = this.c.world.player.tile;
    return this.c.world.distance({ x: b.tile.x, y: b.tile.y, plane: 0, size: b.spawn.size }, { x: p.x, y: p.y, plane: 0, size: 1 }) <= 1;
  }

  /** The attack he makes now; returns the ticks to his next. */
  private attack(): number {
    const { rules } = this;
    if (this.inTongueRange()) {
      this.bossSeq(SEQ.tongue);
      const tick = this.now + 1;
      this.c.queueHit({
        source: this.bossRef(), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: TONGUE_MAX, prayed: { minHit: 0, maxHit: TONGUE_MAX / 2 },
        prayerTick: tick, applyTick: tick, accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Doom of Mokhaiotl tongue',
      });
      return tongueTicks(rules);
    }
    const odds = this.orbsSinceRock === null ? freshRockChance(rules.delve) : rockChance(rules.delve)[Math.min(this.orbsSinceRock, 3)]!;
    if (!this.chance(odds)) {
      this.orbsSinceRock = (this.orbsSinceRock ?? 0) + 1;
      this.throwOrb();
      return rules.attackSpeed;
    }
    this.orbsSinceRock = 0;
    this.rocks.throw();
    // Never before a shockwave [W].
    if (!this.shockwave.active && this.chance(CHARGE.chance)) this.later(CHARGE.delay, () => this.startCharge());
    return rules.afterRock;
  }

  /** His next orb lands after a rock's orbs, even one still in the air [R: delve 7, the orb after a throw 8 ticks on, the rock lands at 9]. */
  private orbHold(): number {
    if (this.inTongueRange()) return 0;
    return Math.max(0, this.rocks.orbsLandAt + 1 - (this.now + Math.ceil(this.rules.orbEnd / 30)));
  }

  private throwOrb(): void {
    const { rules } = this;
    const style = rules.orbStyles[this.int(0, rules.orbStyles.length - 1)]!;
    const impact = Math.ceil(rules.orbEnd / 30);
    this.rollOrb(style, impact);
    this.orbImpact(style, impact, false);
    this.bossSeq(SEQ.orb);
    // [R: starttime 55, endtime 205 / 175 / 145, angle 30, progress 147, heights 387 -> 100]
    this.c.projectile({
      spotAnimId: SPOT.orb[style], source: this.bossRef(), sourceTile: tileOf(this.centre()), target: PLAYER,
      startCycle: 55, endCycle: rules.orbEnd, startHeight: 387, endHeight: 100, slope: 30, progress: 147,
    });
    this.c.sound(SOUND.orb[style], 55);
  }

  // ---- the melee charge ----

  /** Not while the volatile earth is up (wiki: never with the throws before the shockwaves). */
  startCharge(): void {
    if (this.phase !== 'attacks' || this.charge || this.shockwave.active || !this.boss()) return;
    this.charge = { firesAt: this.now + CHARGE.ticks };
    this.bossSeq(SEQ.beamCharge);
    this.bossSpot(SPOT.beamCharge);
    // He prays ranged and magic [R: headicon 440 index 6 with all 118 melee charge seqs in OSRS-Doom-3, none on the 74 shield raises].
    this.c.setNpcOverhead(this.bossNpc, 'ranged_magic');
  }

  private endCharge(): void {
    this.charge = null;
    const boss = this.boss();
    if (boss) this.c.setNpcOverhead(boss, null);
  }

  /** He charges (melee charge, shield or burrowed): every player hit on him lands [W Strategies: "100% accurate"]. */
  get charging(): boolean {
    return this.charge !== null || this.shieldState.up || this.burrow.burrowed;
  }

  /** The loop (12409) starts once, a tick after the charge, and runs on; the graphic comes every tick [R]. */
  private chargeLoop(startsLoop: boolean): void {
    this.bossSpot(SPOT.beamCharge);
    if (startsLoop) this.bossSeq(SEQ.beamLoop);
  }

  /** The beam hits the next tick, for its full damage [R: fire seq T, hit T + 1: 60 / 80 / 99]. */
  fireBeam(): void {
    const { c } = this;
    const centre = tileOf(this.centre());
    // Burrowed, the beam comes out of the ground: three segments and no seq of his [R].
    const burrowed = this.burrow.burrowed;
    for (const [spot, startCycle, endCycle] of burrowed ? BEAM_SEGMENTS.burrowed : BEAM_SEGMENTS.standing) {
      c.projectile({
        spotAnimId: spot, source: this.bossRef(), sourceTile: centre, target: PLAYER,
        startCycle, endCycle, startHeight: 100, endHeight: 100, slope: 0, progress: 0,
      });
    }
    if (!burrowed) this.bossSeq(SEQ.beamFire);
    this.later(1, () => {
      if (c.world.player.dead) return;
      c.spotAnim(PLAYER, SPOT.beamImpact, 50);
      this.hurtPlayer('Doom of Mokhaiotl beam', this.rules.beamMax, this.rules.beamMax);
    });
  }

  // ---- the demonic shield ----

  private shieldDue(): boolean {
    const boss = this.bossNpc;
    if (!this.rules.shield || this.shockwave.active) return false;
    // From delve 5, again two attacks after the shockwaves that followed a burrow [W].
    if (this.attacksSinceWave !== null) return this.attacksSinceWave >= 2;
    return !this.shieldState.used && this.attacksMade >= 2 && boss.hp <= boss.maxHp * 0.75;
  }

  private raiseShield(): void {
    this.shieldState.used = true;
    this.attacksSinceWave = null;
    this.phase = 'raising';
    this.bossSeq(SEQ.beamCharge);
    this.later(2, () => this.startShield());
  }

  private startShield(): void {
    if (!this.boss()) return;
    const s = this.shieldState;
    s.up = true;
    s.points = SHIELD.points;
    s.stored = 0;
    s.raisedAt = this.now;
    s.firesAt = this.now + SHIELD.chargeTicks;
    s.cancelledAt = -1;
    s.nextLarvaAt = this.now + 5;
    this.phase = 'shield';
    this.setForm('shielded');
  }

  /** His turn while it is up; true when it ends and he may act at once. */
  private shieldTurn(): boolean {
    const s = this.shieldState;
    if (s.points <= 0) return this.endShield();
    // Fired: it goes a tick later at delves 3-4, the burrow's break comes 2 ticks later deeper [R].
    if (s.firedAt >= 0) return this.now >= s.firedAt + (this.rules.burrows ? SHIELD.breakAfterFire : SHIELD.endAfterFire) ? this.endShield() : false;
    if (this.now >= s.firesAt) {
      this.fireBeam();
      s.firedAt = this.now;
      return false;
    }
    if (s.cancelledAt === this.now) this.bossSeq(SEQ.beamCancel);
    else this.chargeLoop(this.now === s.raisedAt + 2 || this.now === s.cancelledAt + 2);
    if (this.now >= s.nextLarvaAt) {
      s.nextLarvaAt = this.now + this.int(...this.rules.shieldLarvaGap);
      this.larvae.spawn(true);
    }
    return false;
  }

  /**
   * At delves 3-4 he attacks on the tick it goes (orb, rock or tongue as ever; 53 of 53 [R]), a turn that does not
   * count towards the shockwave (UNVERIFIED); from delve 5 he burrows.
   */
  private endShield(): boolean {
    const s = this.shieldState;
    s.up = false;
    s.firedAt = -1;
    if (s.stored > 0) {
      this.setForm('doom');
      this.hurtBoss(s.stored);
      s.stored = 0;
      // The stored damage killed him.
      if (!this.boss()) return false;
    }
    this.orbsSinceRock = null;
    if (this.rules.burrows) {
      this.phase = 'burrow';
      this.burrow.start();
      return false;
    }
    this.setForm('doom');
    this.phase = 'attacks';
    this.nextAt = this.now;
    this.freeTurn = true;
    return true;
  }

  // ---- hits on the room's npcs ----

  /** The player's last attack on this npc, as it fired. */
  kindOn(npc: NpcState): AttackKind {
    return this.attackKinds.get(npc.index) ?? PLAIN;
  }

  /** Notes what the attack is as it fires; its accuracy change (demonbane) and whether it always lands (his charges). */
  attackOn(npc: NpcState, a: PlayerAttackInfo): PlayerAttackMod {
    const kind = attackKind(a);
    this.attackKinds.set(npc.index, kind);
    const role = npc.data.role;
    // Hits on larvae always land [R]; an earth takes the attack's max hit [W Strategies: volatile earth].
    if (role === 'earth') return { alwaysHit: true, maxHit: true };
    if (role !== 'boss') return { alwaysHit: true };
    return { accuracy: kind.accuracy, ...(this.charging ? { alwaysHit: true } : {}) };
  }

  /**
   * Asked every tick the player is set to attack `npc`: a larva or an earth may be attacked on cooldown, and so may
   * he with melee while he charges; a demonbane attack (or the Eye of Ayak) on a larva or an earth leaves the attack
   * delay as it was [W Strategies: larvae, volatile earth, melee punish].
   */
  allowOnCooldown(npc: NpcState, a: PlayerAttackInfo): void {
    const role = npc.data.role;
    const punish = role === 'boss' && this.charge !== null && a.style === 'melee';
    if (role !== 'larva' && role !== 'earth' && !punish) return;
    if (this.cooldown?.tick === this.now) return;
    const keeps = role !== 'boss' && attackKind(a).oneShot;
    const saved = this.c.world.player.attackTimer;
    if (saved <= 0 && !keeps) return;
    this.cooldown = { tick: this.now, target: npc.index, saved, keeps, fired: false };
    this.c.readyPlayerAttack();
  }

  /** An attack fired: one that keeps the delay puts it back. */
  attacked(target: NpcState): void {
    const cd = this.cooldown;
    if (!cd || cd.tick !== this.now) return;
    cd.fired = true;
    if (cd.target === target.index && cd.keeps) {
      this.c.readyPlayerAttack();
      this.c.delayPlayerAttack(cd.saved);
    }
  }

  /** After the player's turn: an attack let through that did not fire leaves the delay running as before. */
  afterPlayer(): void {
    const cd = this.cooldown;
    if (!cd || cd.tick !== this.now) return;
    this.cooldown = null;
    if (cd.fired) return;
    this.c.readyPlayerAttack();
    this.c.delayPlayerAttack(Math.max(0, cd.saved - 1));
  }

  /** A hit of the player's on the Doom; `weaponHit` = a weapon or spell hit (one the demonbane bonus scales). */
  bossHit(npc: NpcState, style: string, rolled: number, weaponHit: boolean): number {
    const s = this.shieldState;
    const kind = this.kindOn(npc);
    const damage = weaponHit ? Math.floor(rolled * kind.damage) : rolled;
    this.burrow.hit();
    if (s.up) {
      // Demonbane always lands and takes at least 1 off the shield, restarting its charge; anything else is told so [W].
      if (kind.demonbane) this.hitShield(Math.max(1, damage), true);
      else this.resisted = true;
      return 0;
    }
    if (this.charge) {
      // He prays ranged and magic while he charges: only a melee hit gets through, and it ends the charge [W].
      if (style !== 'melee') return 0;
      this.endCharge();
      this.punish = { tick: this.now, bonus: Math.floor(this.c.playerBonuses().strength / PUNISH_STRENGTH_SHARE) };
      this.nextAt = this.now + this.rules.punishDelay - 1;
      this.acid.clearAround(this.playerPt());
      this.bossSeq(SEQ.beamCancel);
    }
    // The bonus is a hitsplat of its own a tick later, one for each of the attack's hitsplats that hurt [R: OSRS-Doom-1164 t298].
    if (damage > 0 && this.punish && this.now - this.punish.tick <= 1 && style === 'melee') {
      const bonus = this.punish.bonus;
      this.later(1, () => this.hurtBoss(bonus));
    }
    return damage;
  }

  /** The Doom died: the room goes with him. */
  bossDied(npc: NpcState): void {
    this.tasks = [];
    this.charge = null;
    this.c.setNpcOverhead(npc, null);
    this.shieldState.up = false;
    this.burrow.reset();
    this.deathTick = this.now;
    for (const other of this.c.world.npcs) if (other !== npc && !other.dead && other.data.role !== undefined) this.c.despawnNpc(other);
    this.c.playSeq({ kind: 'npc', index: npc.index }, SEQ.despawn);
    this.c.spotAnim({ kind: 'npc', index: npc.index }, SPOT.despawn, 0);
    // Killed by a punish (within a tick of it): holy water.
    if (this.punish && this.now - this.punish.tick <= 1) holyWater(this, [npc.tile.x + 2, npc.tile.y + 2]);
  }

  // ---- practice ----

  practice(id: string): void {
    const { c, rules } = this;
    if (!this.boss() || this.phase !== 'attacks') return;
    if (id === 'shockwave') {
      if (!this.shockwave.active) this.shockwave.start();
    } else if (id === 'shield') {
      if (!rules.shield) c.message('The demonic shield starts at delve 3.');
      else {
        c.setNpcHp(this.bossNpc, Math.floor(this.bossNpc.maxHp * 0.7));
        this.endCharge();
        this.raiseShield();
      }
    } else if (id === 'burrow') {
      if (!rules.burrows) c.message('The burrow starts at delve 5.');
      else {
        this.endCharge();
        this.shieldState.used = true;
        this.phase = 'burrow';
        this.burrow.start();
      }
    }
  }
}

/** The running fight with its state, for tests. */
export interface DoomInstance extends EncounterInstance {
  readonly fight: Fight;
}

/** Controllers: the Doom, and the room's npcs by the role in their data bag. */
export function createFight(ctx: EncounterContext): DoomInstance {
  const f = new Fight(ctx);
  f.start();

  const bossController: NpcController = {
    tick() {
      f.bossTurn();
    },
    refuseAttack(npc, attack) {
      f.allowOnCooldown(npc, attack);
      return null;
    },
    modifyPlayerAttack: (npc, attack) => f.attackOn(npc, attack),
    modifyIncoming(npc, hit) {
      return hit.source.kind === 'player' ? f.bossHit(npc, hit.style, hit.damage, hit.maxHit !== undefined) : hit.damage;
    },
    onHit(_npc, damage, _before, _c, source) {
      // Every hit that hurts him sprays acid.
      if (source.kind === 'player' && damage > 0) f.acid.spray();
    },
    onDeath(npc) {
      f.bossDied(npc);
    },
  };
  const larvaController: NpcController = {
    tick(npc) {
      f.larvae.step(npc);
      f.larvae.reach(npc);
    },
    refuseAttack(npc, attack) {
      f.allowOnCooldown(npc, attack);
      return null;
    },
    modifyPlayerAttack: (npc, attack) => f.attackOn(npc, attack),
    modifyIncoming(npc, hit) {
      if (hit.source.kind !== 'player') return hit.damage;
      const damage = f.larvae.damage(npc, hit.style, f.kindOn(npc).oneShot);
      if (damage === 0) ctx.message(`${MESSAGE_PURPLE}The demonic larva seems resistant to your attack.</col>`);
      return damage;
    },
    onDeath(npc) {
      f.larvae.killed(npc);
    },
  };
  // Volatile earth: every hit that reaches it lands, for at least its 1 hitpoint [W: the earth takes a player's maximum hit].
  const earthController: NpcController = {
    tick() {},
    refuseAttack(npc, attack) {
      f.allowOnCooldown(npc, attack);
      return null;
    },
    modifyPlayerAttack: (npc, attack) => f.attackOn(npc, attack),
    modifyIncoming: (_npc, hit) => (hit.source.kind === 'player' ? Math.max(1, hit.damage) : hit.damage),
    onDeath(npc) {
      f.shockwave.earthDestroyed(npc);
    },
  };
  const shieldController: NpcController = {
    tick(npc) {
      f.shockwave.walk(npc);
    },
  };
  const byRole: Record<string, NpcController> = { boss: bossController, larva: larvaController, earth: earthController, earthenShield: shieldController };

  return {
    fight: f,
    onTickStart: () => f.tickStart(),
    controller: (npc) => byRole[npc.data.role as string],
    onPlayerAttack: (target) => f.attacked(target),
    afterPlayer: () => f.afterPlayer(),
    status: (c) => (c.world.player.dead ? 'lost' : f.deathTick >= 0 && c.now >= f.deathTick + DESPAWN_TICKS ? 'won' : 'running'),
    practice: (id) => f.practice(id),
  };
}
