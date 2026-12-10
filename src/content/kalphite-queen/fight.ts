// The Kalphite Queen in her lair (docs/bosses/kalphite-queen.md): the grounded form, the form change and the airborne form.

import type {
  ActorRef, CombatStyle, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile, World,
} from '../../shared';
import {
  AIR_DEATH_SEQ_DELAY, AIR_DESPAWN, AIR_FIRST_ATTACK, AIR_FORM, AIR_SEQ, ATTACK_RANGE, ATTACK_SPEED, CHANGE_DELAY, COMBAT_TICKS,
  CRAWL_DEATH_SEQ_DELAY, CRAWL_DEATH_SEQ_DELAY_MELEE, CRAWL_FORM, CRAWL_SEQ, LEGS, MAGIC_AIR, MAGIC_CRAWL, MAX_HIT, OVERHEAD, QUEEN_FACING,
  QUEEN_TILE, RANGED_AIR, RANGED_CRAWL, RANGED_PRAYER_DRAIN, RETALIATION_DELAY, REVERT_TICKS, SIZE, SOUND, SOUND_RANGE, SPOT, STARTS,
  crawlSpawn, flightEnd, magicAirDelay, magicCrawlDelay, rangedDelay, type Flight, type StartMode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option id (index.ts lists it). */
export const START_OPTION = 'start';

export interface QueenOptions { readonly start: StartMode }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): QueenOptions {
  return { start: o[START_OPTION] === 'In range' ? 'In range' : 'Rope' };
}

export type Form = 'crawling' | 'airborne';
export type AttackKind = 'melee' | 'ranged' | 'magic';

/** One attack for the tests. */
export interface AttackLog {
  readonly tick: number; readonly form: Form; readonly kind: AttackKind; readonly seq: number; readonly distance: number; readonly lands: number;
}

export interface QueenState {
  /** The one Queen npc; both forms are this npc (the game's transformation). */
  boss: NpcState;
  form: Form;
  attacks: AttackLog[];
  nextAttack: number;
  combatUntil: number;
  /** She stands until the player comes within range or hits her (aggressive), then fights and chases. */
  engaged: boolean;
  /** Style of the last hit on her (modifyIncoming): a melee kill delays the grounded death seq a tick. */
  lastHitStyle: CombatStyle | null;
  /** Tick the grounded form died and its death seq tick; the form change; the airborne form's death. */
  crawlDied: number | null;
  crawlSeqAt: number | null;
  changeTick: number | null;
  airDied: number | null;
  /** Prayer drains the spines applied (ranged rolls above 0). */
  drains: number;
  /** The shed legs loc and the tick it is removed. */
  legs: { tile: Tile; until: number } | null;
}

export interface QueenInstance extends EncounterInstance { readonly state: QueenState }

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });

/** Player tile inside her footprint: she cannot attack from under her [W Strategies]. */
function under(n: NpcState, p: Tile): boolean {
  const s = n.spawn.size;
  return p.x >= n.tile.x && p.x < n.tile.x + s && p.y >= n.tile.y && p.y < n.tile.y + s;
}

export function createFight(ctx: EncounterContext): QueenInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(STARTS[o.start]);
  const first = ctx.spawnNpc(crawlSpawn(QUEEN_TILE, QUEEN_FACING));
  ctx.setTarget(first, PLAYER);
  ctx.setNpcOverhead(first, OVERHEAD.crawling);
  const s: QueenState = {
    boss: first, form: 'crawling', attacks: [], nextAttack: ctx.now, combatUntil: -1, engaged: false, lastHitStyle: null,
    crawlDied: null, crawlSeqAt: null, changeTick: null, airDied: null, drains: 0, legs: null,
  };

  function projectile(c: EncounterContext, n: NpcState, spot: number, f: Flight, d: number): void {
    c.projectile({
      spotAnimId: spot, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: f.start, endCycle: flightEnd(f, d),
      startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
    });
  }

  function attack(n: NpcState, c: EncounterContext, d: number, melee: boolean): void {
    const air = s.form === 'airborne';
    const kinds: AttackKind[] = melee ? ['melee', 'ranged', 'magic'] : ['ranged', 'magic'];
    const kind = kinds[c.world.rng.int(kinds.length - 1)]!;
    const name = `Kalphite Queen ${kind}`;
    let lands = c.now;
    let seq: number;
    if (kind === 'melee') {
      seq = air ? AIR_SEQ.melee : c.world.rng.int(1) === 0 ? CRAWL_SEQ.melee : CRAWL_SEQ.claws;
      c.playSeq(refOf(n), seq);
      c.sound(air ? SOUND.meleeAir : seq === CRAWL_SEQ.claws ? SOUND.meleeClaws : SOUND.meleeCrawl);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: MAX_HIT,
        prayerTick: lands, applyTick: lands, accuracy: 'roll', blockedByPrayer: true, capped: true, label: name,
      });
    } else if (kind === 'ranged') {
      seq = air ? AIR_SEQ.ranged : CRAWL_SEQ.ranged;
      c.playSeq(refOf(n), seq);
      c.sound(SOUND.ranged);
      projectile(c, n, air ? SPOT.spinesAir : SPOT.spinesCrawl, air ? RANGED_AIR : RANGED_CRAWL, d);
      lands = c.now + rangedDelay(d);
      // Always hits; a roll above 0 drains a prayer point even when prayed, so the roll is made here.
      const roll = c.world.rng.int(MAX_HIT);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'ranged', minHit: roll, maxHit: roll,
        prayerTick: lands, applyTick: lands, accuracy: 'always', blockedByPrayer: true, capped: true, label: name,
      });
      if (roll > 0) {
        c.queueHitIf({
          source: refOf(n), target: PLAYER, style: 'ranged', maxHit: 0, prayerTick: lands, applyTick: lands, accuracy: 'always',
          blockedByPrayer: true, capped: false, label: name,
        }, () => {
          if (!c.world.player.dead) {
            c.drainPrayer(RANGED_PRAYER_DRAIN);
            s.drains++;
          }
          return true;
        });
      }
    } else {
      const f = air ? MAGIC_AIR : MAGIC_CRAWL;
      const end = flightEnd(f, d);
      seq = air ? AIR_SEQ.magic : CRAWL_SEQ.magic;
      c.playSeq(refOf(n), seq);
      c.spotAnim(refOf(n), air ? SPOT.castAir : SPOT.castCrawl, 0);
      projectile(c, n, SPOT.orb, f, d);
      c.spotAnim(PLAYER, SPOT.impact, 0, end);
      if (air) {
        c.sound(SOUND.castAir);
        c.sound(SOUND.impact);
      } else {
        c.soundAt(n.tile, SOUND.castCrawl, SOUND_RANGE.cast);
        c.soundAt(c.world.player.tile, SOUND.impact, SOUND_RANGE.impact, end);
      }
      // One player here: the orb that bounces between players has no one to bounce to.
      lands = c.now + (air ? magicAirDelay(d) : magicCrawlDelay(d));
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'magic', maxHit: MAX_HIT,
        prayerTick: lands, applyTick: lands, accuracy: 'always', blockedByPrayer: true, capped: true, label: name,
      });
    }
    s.attacks.push({ tick: c.now, form: s.form, kind, seq, distance: d, lands });
    s.nextAttack = c.now + ATTACK_SPEED;
    s.combatUntil = c.now + ATTACK_SPEED + COMBAT_TICKS;
  }

  /** The grounded form sheds into the airborne one: the same npc transformed, at full hp, drained stats kept [W]. */
  function change(c: EncounterContext): void {
    const n = s.boss;
    // The grounded form really died (no attacks, hits in flight dropped); the game transforms the same npc back to life.
    if (n.dead) Object.assign(n as { dead: boolean }, { dead: false });
    c.transformNpc(n, AIR_FORM);
    c.setNpcHp(n, n.maxHp);
    c.setNpcOverhead(n, OVERHEAD.airborne);
    c.spotAnim(refOf(n), SPOT.shed, 0);
    c.playSeq(refOf(n), AIR_SEQ.emerge);
    c.soundAt(n.tile, SOUND.change, SOUND_RANGE.change);
    c.addLoc({ id: LEGS.id, tile: n.tile, shape: LEGS.shape, rotation: 0 });
    c.locAnim(n.tile, LEGS.seq);
    s.legs = { tile: n.tile, until: c.now + LEGS.ticks };
    // Players and the Queen stand on the legs (R1864 t1942..1956): the loc blocks nothing.
    for (let dx = 0; dx < SIZE; dx++) for (let dy = 0; dy < SIZE; dy++) c.setBlocked({ ...n.tile, x: n.tile.x + dx, y: n.tile.y + dy }, false);
    s.form = 'airborne';
    s.changeTick = c.now;
    s.nextAttack = c.now + AIR_FIRST_ATTACK;
    s.combatUntil = s.nextAttack + COMBAT_TICKS;
  }

  /** The airborne form alive REVERT_TICKS turns back into the grounded one with its hp [W]; no recording shows it. */
  function revert(c: EncounterContext): void {
    const n = s.boss;
    c.transformNpc(n, CRAWL_FORM);
    c.setNpcOverhead(n, OVERHEAD.crawling);
    s.form = 'crawling';
    s.crawlDied = null;
    s.crawlSeqAt = null;
    s.changeTick = null;
  }

  const controller: NpcController = {
    tick(n, c) {
      if (s.legs && c.now >= s.legs.until) {
        c.removeLoc(s.legs.tile, LEGS.shape);
        s.legs = null;
      }
      if (n.dead) {
        if (s.form === 'crawling' && s.crawlSeqAt !== null) {
          if (c.now === s.crawlSeqAt) {
            c.playSeq(refOf(n), CRAWL_SEQ.death);
            c.soundAt(n.tile, SOUND.deathCrawl, SOUND_RANGE.death);
          }
          if (c.now >= s.crawlSeqAt + CHANGE_DELAY) change(c);
        } else if (s.form === 'airborne' && s.airDied !== null) {
          const seqAt = s.airDied + AIR_DEATH_SEQ_DELAY;
          if (c.now === seqAt) {
            c.playSeq(refOf(n), AIR_SEQ.death);
            c.sound(SOUND.deathAir);
          }
          if (c.now >= seqAt + AIR_DESPAWN) c.despawnNpc(n);
        }
        return;
      }
      if (s.form === 'airborne' && s.changeTick !== null && c.now - s.changeTick >= REVERT_TICKS) revert(c);
      const p = c.world.player;
      if (p.dead || under(n, p.tile)) return;
      const reach = () => {
        const me = footprint(n), pa = playerArea(c.world);
        const d = c.world.distance(me, pa);
        const melee = c.world.inMeleeRange(me, pa);
        return { d, melee, inRange: melee || (d <= ATTACK_RANGE && c.world.collision.hasLineOfSight(me, pa)) };
      };
      let r = reach();
      if (r.inRange) s.engaged = true;
      if (!s.engaged) return;
      if (!r.inRange) {
        // A step that brings her in range attacks on the same tick from the new tile (R545 t2606, t2691).
        if (!c.stepToward(n, p.tile)) return;
        r = reach();
        if (!r.inRange) return;
      }
      if (c.now < s.nextAttack) return;
      attack(n, c, Math.max(1, r.d), r.melee);
    },
    modifyIncoming(_n, hit) {
      s.lastHitStyle = hit.style;
      return hit.damage;
    },
    onHit(n, _damage, _before, c) {
      s.engaged = true;
      // Flinching: a hit while she is out of combat holds her next attack for half her attack speed.
      if (c.now > s.combatUntil) {
        s.nextAttack = Math.max(s.nextAttack, c.now + RETALIATION_DELAY);
        s.combatUntil = s.nextAttack + COMBAT_TICKS;
      }
      if (n.hp > 0 && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), s.form === 'airborne' ? AIR_SEQ.block : CRAWL_SEQ.block);
    },
    onDeath(_n, c) {
      if (s.form === 'crawling') {
        s.crawlDied = c.now;
        s.crawlSeqAt = c.now + (s.lastHitStyle === 'melee' ? CRAWL_DEATH_SEQ_DELAY_MELEE : CRAWL_DEATH_SEQ_DELAY);
      } else s.airDied = c.now;
    },
  };

  return {
    state: s,
    controller: (n) => (n.index === s.boss.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.airDied !== null && c.now >= s.airDied + AIR_DEATH_SEQ_DELAY + AIR_DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(STARTS[o.start]);
      if (id === 'heal' && !s.boss.dead) c.setNpcHp(s.boss, s.boss.maxHp);
      if (id === 'airborne' && s.form === 'crawling') change(c);
    },
  };
}
