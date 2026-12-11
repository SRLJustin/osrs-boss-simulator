// The Gemstone Crab at one of its mines (docs/bosses/gemstone-crab.md): a stationary crab whose hp bar is a timer,
// a 1-damage crush swing every 7 ticks at a player beside or under it, then the burrow and the shell.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState } from '../../shared';
import {
  ATTACK_SPEED, BLOCKER_LOC, BURROW_MESSAGES, FIRST_ATTACK_DELAY, HIT_DELAY, HOLD_FROM, LIFETIME, MAX_HIT, MSG, RETARGET, SEQ,
  SHELL_SPAWN, SHORT_LIFETIME, SPOT, WAKE, burrowAge, crabSpawn, inReach, isUnder, pushOutTile, shellSpawn, siteOf, timerHp,
  type Site,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export const SITE_OPTION = 'site';
export const LIFETIME_OPTION = 'lifetime';
export const LABEL = 'Gemstone Crab';

export interface CrabOptions { readonly site: Site; readonly short: boolean }
export function readOptions(o: EncounterOptions): CrabOptions {
  return { site: siteOf(o[SITE_OPTION]), short: o[LIFETIME_OPTION] === 'Short' };
}

export interface CrabState {
  boss: NpcState | null;
  shell: NpcState | null;
  readonly site: Site;
  /** Ticks of life (the HUD's base hp). */
  readonly lifetime: number;
  /** Ticks since the spawn seq; practice jumps move it on. */
  age: number;
  /** Swing ticks. */
  attacks: number[];
  /** Ticks of each new face target pick. */
  picks: number[];
  targeted: boolean;
  attackIn: number;
  retargetIn: number;
  burrowTick: number;
  shellTick: number;
  /** Damage the player dealt (W Rewards: the top 16 damage dealers may mine the shell). */
  dealt: number;
}

export interface CrabInstance extends EncounterInstance { readonly state: CrabState }

export function createFight(ctx: EncounterContext): CrabInstance {
  const o = readOptions(ctx.options);
  const lifetime = o.short ? SHORT_LIFETIME : LIFETIME.min + ctx.world.rng.int(LIFETIME.max - LIFETIME.min);
  ctx.placePlayer(o.site.start);
  const boss = ctx.spawnNpc(crabSpawn(o.site, lifetime));
  ctx.playSeq(refOf(boss), SEQ.spawn);
  ctx.spotAnim(refOf(boss), SPOT.burst, 0);
  const s: CrabState = {
    boss, shell: null, site: o.site, lifetime, age: 0, attacks: [], picks: [], targeted: false, attackIn: 0, retargetIn: 0,
    burrowTick: -1, shellTick: -1, dealt: 0,
  };

  function pick(c: EncounterContext) {
    s.retargetIn = c.world.rng.next() < RETARGET.shortChance ? RETARGET.short : RETARGET.long;
    if (!s.targeted) {
      s.targeted = true;
      s.picks.push(c.now);
      c.face(boss, PLAYER);
      c.setTarget(boss, PLAYER);
    }
  }

  function burrow(n: NpcState, c: EncounterContext) {
    s.burrowTick = c.now;
    s.targeted = false;
    c.setNpcAttackable(n, false);
    c.face(n, null);
    c.setTarget(n, null);
    c.playSeq(refOf(n), SEQ.burrow);
    c.spotAnim(refOf(n), SPOT.burst, 0);
    c.setNpcHp(n, 1);
  }

  const controller: NpcController = {
    tick(n, c) {
      if (s.burrowTick >= 0) return;
      if (s.age >= burrowAge(lifetime)) {
        burrow(n, c);
        return;
      }
      // Hp 0 would kill it: the last 4 ticks of the bar read 0 in game but 1 here.
      c.setNpcHp(n, Math.max(1, timerHp(s.age, lifetime)));
      if (s.age < WAKE) return;
      const p = c.world.player;
      if (s.attackIn > 0) s.attackIn--;
      const reach = !p.dead && inReach(p.tile, n.tile);
      if (s.targeted && !reach) s.targeted = false;
      if (!s.targeted) {
        if (!reach) return;
        pick(c);
        s.attackIn = Math.max(s.attackIn, FIRST_ATTACK_DELAY);
      } else if (--s.retargetIn <= 0) {
        pick(c);
      }
      if (s.attackIn > 0) return;
      c.playSeq(refOf(n), SEQ.attack);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT,
        prayerTick: c.now + HIT_DELAY, applyTick: c.now + HIT_DELAY, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL,
      });
      s.attacks.push(c.now);
      s.attackIn = ATTACK_SPEED;
    },
    // The bar is the timer: hits keep their full splat and never lower it (W "not affected by player damage").
    modifyIncoming(n, hit, c) {
      c.setNpcHp(n, n.maxHp);
      return hit.damage;
    },
    onHit(n, damage, _before, c, source) {
      if (source.kind === 'player') s.dealt += damage;
      c.setNpcHp(n, s.burrowTick >= 0 ? 1 : Math.max(1, timerHp(s.age, lifetime)));
    },
  };

  return {
    state: s,
    onTickStart(c) {
      if (c.now > 0 && s.burrowTick < 0) s.age++;
      if (s.burrowTick < 0) return;
      const since = c.now - s.burrowTick;
      if (since === BURROW_MESSAGES) {
        c.message(MSG.burrow);
        const p = c.world.player;
        if (!p.dead && isUnder(p.tile, s.site.crab)) {
          c.placePlayer(pushOutTile(p.tile, s.site.crab));
          c.message(MSG.pushed);
        }
        c.addLoc({ id: BLOCKER_LOC, tile: s.site.crab, shape: 10, rotation: 0 });
      } else if (since === SHELL_SPAWN && s.boss) {
        c.despawnNpc(s.boss);
        s.boss = null;
        const shell = c.spawnNpc(shellSpawn(s.site));
        s.shell = shell;
        s.shellTick = c.now;
        c.spotAnim(refOf(shell), SPOT.shell, 0);
        c.message(s.dealt > 0 ? MSG.eligible : MSG.notEligible);
      }
    },
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      if (s.shellTick >= 0) return s.dealt > 0 ? 'won' : 'lost';
      return 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(s.site.start);
      // To the tick the bar reads HOLD_FROM + 1: the hold, the 0 and the burrow follow.
      if (id === 'burrow' && s.burrowTick < 0) s.age = Math.max(s.age, lifetime + WAKE - HOLD_FROM - 1);
    },
  };
}
