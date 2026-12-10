// The running Vespula room, solo (docs/bosses/vespula.md): Vespula flies and stings the lux grubs, retaliates with
// poisonous ranged, enrages (stings and stomps) while the portal is attacked, lands near 1 hp; a grub left to run
// out of hp hatches a vespine soldier that heals the portal. The abyssal portal is the kill target. Blossoms are
// picked from the roots and fed to the grubs.

import type { ActorRef, EncounterContext, EncounterInstance, NpcCombat, NpcController, NpcState, Tile } from '../../shared';
import {
  BLOSSOM, BOILS, BOOK_TILE, DRAIN, END, END_MESSAGE, ENRAGE, FEED, GRUB_COMBAT, GRUB_STING, GRUB_TILES, HATCH, HEAL_SHARE, INFECT, LAND,
  LOC, PLAYER_START, POISON, PORTAL_COMBAT, PORTAL_COMBAT_CM, PORTAL_LOC, RANGED, REGEN, ROOTS, ROOT_FILL, ROOT_REGROW, SEQ, SICKLY_AFTER,
  SOLDIER, SOLDIER_COMBAT, SOLDIER_COMBAT_CM, SOLDIER_GONE, SOLDIER_LAND, SOUND, SPOT, STING, STING_X, STOMP, TENDRILS, VESPULA_COMBAT,
  VESPULA_COMBAT_CM, VESPULA_START, grubForm, grubSpawn, inside, portalSpawn, rangedDelay, rangedEnd, soldierForm, soldierSpawn, vespulaForm,
  vespulaSpawn, type Form, type GrubForm,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const step = (from: number, to: number, max: number): number => from + clamp(to - from, -max, max);

export const MODES = ['Normal', 'Challenge Mode'] as const;
export const NO_BLOSSOM = 'You have no medivaemia blossoms.';
export const NO_ROOM = "You don't have enough inventory space.";

export interface VespulaOptions {
  readonly grubStings: boolean;
  readonly enrage: boolean;
  readonly portalDrain: boolean;
  readonly poison: boolean;
  readonly cm: boolean;
}

export function readOptions(o: Readonly<Record<string, boolean | string>>): VespulaOptions {
  return {
    grubStings: o.grubStings !== false, enrage: o.enrage !== false, portalDrain: o.portalDrain !== false, poison: o.poison !== false,
    cm: o.mode === 'Challenge Mode',
  };
}

export interface Grub {
  readonly slot: number;
  readonly npc: NpcState;
  form: GrubForm;
  hp: number;
  /** Tick its hp ran out (death seq), -1 while alive. */
  diedAt: number;
}

export interface Soldier {
  readonly npc: NpcState;
  readonly spawned: number;
  walking: boolean;
  landedAt: number;
  nextAttack: number;
  nextHeal: number;
  deadAt: number;
}

export interface Root {
  readonly tile: Tile;
  readonly rotation: number;
  full: boolean;
  /** Tick it fills next, -1 while full. */
  fillAt: number;
}

export interface VespulaState {
  form: Form;
  readonly boss: NpcState;
  readonly portal: NpcState;
  readonly grubs: Grub[];
  soldiers: Soldier[];
  readonly roots: Root[];
  /** Tick she last turned enraged; -1 never. */
  enragedAt: number;
  pendingEnrage: number;
  lastPortalAttack: number;
  landedAt: number;
  retaliating: boolean;
  nextRanged: number;
  nextSting: number;
  nextGrubSting: number;
  /** Grub she is flying to sting, or null. */
  stingTarget: Grub | null;
  killTick: number;
  readonly log: { tick: number; what: string }[];
}

export function createFight(ctx: EncounterContext): EncounterInstance & { readonly state: VespulaState } {
  const opt = readOptions(ctx.options);
  const VC: NpcCombat = opt.cm ? VESPULA_COMBAT_CM : VESPULA_COMBAT;
  const PC: NpcCombat = opt.cm ? PORTAL_COMBAT_CM : PORTAL_COMBAT;
  const SC: NpcCombat = opt.cm ? SOLDIER_COMBAT_CM : SOLDIER_COMBAT;
  const start = ctx.now;
  ctx.placePlayer(PLAYER_START);
  for (const tt of TENDRILS) ctx.addLoc({ id: LOC.tendrils, tile: tt.tile, shape: 10, rotation: tt.rotation });
  for (const b of BOILS) ctx.addLoc({ id: LOC.boil, tile: b.tile, shape: b.shape, rotation: b.rotation });
  ctx.addLoc({ id: LOC.portal, tile: PORTAL_LOC, shape: 10, rotation: 0 });

  const grubs: Grub[] = GRUB_TILES.map((tile, slot) => ({
    slot, npc: ctx.spawnNpc(grubSpawn('healthy', tile, GRUB_COMBAT.hitpoints)), form: 'healthy', hp: GRUB_COMBAT.hitpoints, diedAt: -1,
  }));
  const s: VespulaState = {
    form: 'flying',
    boss: ctx.spawnNpc(vespulaSpawn('flying', VESPULA_START, VC)),
    portal: ctx.spawnNpc(portalSpawn(PC)),
    grubs, soldiers: [],
    roots: ROOTS.map((r) => ({ tile: r.tile, rotation: r.rotation, full: false, fillAt: start + ROOT_FILL.from + ctx.world.rng.int(ROOT_FILL.spread) })),
    enragedAt: -1, pendingEnrage: -1, lastPortalAttack: -1000, landedAt: -1,
    retaliating: false, nextRanged: 0, nextSting: 0, nextGrubSting: start + GRUB_STING.move, stingTarget: null,
    killTick: -1, log: [],
  };
  ctx.face(s.boss, PLAYER);
  const log = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });

  // ---- scheduler: entries run in onTickStart once their tick comes (always scheduled for a later tick) ----
  const queue: { tick: number; fn: (c: EncounterContext) => void }[] = [];
  const later = (c: EncounterContext, ticks: number, fn: (c: EncounterContext) => void): void => void queue.push({ tick: c.now + Math.max(1, ticks), fn });

  // ---- form changes: one npc, as in the game (index, interaction and hits in flight stay) ----
  const setForm = (c: EncounterContext, form: Form): void => {
    c.transformNpc(s.boss, vespulaForm(form));
    s.form = form;
    log(c, form);
  };
  const enrage = (c: EncounterContext): void => {
    s.stingTarget = null;
    s.pendingEnrage = -1;
    setForm(c, 'enraged');
    s.enragedAt = c.now;
    s.nextSting = c.now;
  };
  const land = (c: EncounterContext): void => {
    s.stingTarget = null;
    s.pendingEnrage = -1;
    setForm(c, 'walking');
    c.playSeq(refOf(s.boss), SEQ.landing);
    s.landedAt = c.now;
  };

  // ---- roots ----
  const rootLoc = (r: Root, id: number) => ({ id, tile: r.tile, shape: 10, rotation: r.rotation });
  const rootTick = (c: EncounterContext): void => {
    for (const r of s.roots) {
      if (r.full || c.now < r.fillAt) continue;
      r.full = true;
      r.fillAt = -1;
      c.addLoc(rootLoc(r, LOC.root));
      c.setLocClickable({ id: LOC.root, tile: r.tile, rotation: r.rotation }, true);
    }
  };
  const pick = (c: EncounterContext, r: Root): void => {
    if (!r.full) return;
    if (!c.giveItem(BLOSSOM)) {
      c.message(NO_ROOM);
      return;
    }
    r.full = false;
    r.fillAt = c.now + ROOT_REGROW;
    c.setLocClickable({ id: LOC.root, tile: r.tile, rotation: r.rotation }, false);
    c.addLoc(rootLoc(r, LOC.rootEmpty));
    log(c, 'pick');
  };

  // ---- grubs ----
  const setGrub = (c: EncounterContext, g: Grub, form: GrubForm): void => {
    c.transformNpc(g.npc, grubForm(form));
    g.form = form;
  };
  const infect = (c: EncounterContext, g: Grub): void => {
    g.hp = Math.min(g.hp, INFECT.hp);
    c.setNpcHp(g.npc, g.hp);
    setGrub(c, g, 'infected');
    log(c, `infect ${g.slot}`);
  };
  const stingable = (g: Grub): boolean => (g.form === 'healthy' || g.form === 'sickly') && g.diedAt < 0;
  const stingGrub = (c: EncounterContext, g: Grub): void => {
    c.faceTile(s.boss, g.npc.tile);
    c.playSeq(refOf(s.boss), SEQ.sting, 15);
    log(c, `sting grub ${g.slot}`);
    later(c, 1, (cc) => {
      if (!stingable(g)) return;
      const centre = { ...g.npc.tile, x: g.npc.tile.x + 1, y: g.npc.tile.y + 1 };
      cc.soundAt(centre, SOUND.grubSting, 8, 15);
      infect(cc, g);
    });
  };
  const hatch = (c: EncounterContext, g: Grub): void => {
    setGrub(c, g, 'dead');
    const npc = c.spawnNpc(soldierSpawn(g.npc.tile, SC));
    c.playSeq(refOf(npc), SEQ.soldierHatch);
    c.spotAnim(refOf(npc), SPOT.hatch, 0);
    c.setTarget(npc, PLAYER);
    s.soldiers.push({
      npc, spawned: c.now, walking: false, landedAt: -1, nextAttack: c.now + SOLDIER.firstAttack, nextHeal: c.now + SOLDIER.firstHeal, deadAt: -1,
    });
    log(c, `hatch ${g.slot}`);
  };
  const drainEvery = opt.cm ? INFECT.everyCm : INFECT.every;
  const grubTick = (c: EncounterContext): void => {
    for (const g of s.grubs) {
      if (g.form === 'healthy' && g.diedAt < 0 && c.now >= start + SICKLY_AFTER) setGrub(c, g, 'sickly');
      if (g.form === 'infected' && g.diedAt < 0 && (c.now - start) % drainEvery === 0) {
        g.hp = Math.max(0, g.hp - INFECT.drain);
        c.setNpcHp(g.npc, Math.max(1, g.hp));
        if (g.hp <= 0) {
          g.diedAt = c.now;
          c.playSeq(refOf(g.npc), SEQ.grubDeath);
          log(c, `grub dies ${g.slot}`);
        }
      }
      if (g.diedAt >= 0) {
        const age = c.now - g.diedAt;
        if (age === HATCH.soldier) hatch(c, g);
        if (age === HATCH.regrow) {
          g.hp = GRUB_COMBAT.hitpoints;
          c.setNpcHp(g.npc, g.hp);
          setGrub(c, g, 'healthy');
        }
        if (age === HATCH.sickly) {
          g.diedAt = -1;
          setGrub(c, g, 'sickly');
        }
      }
    }
  };
  const feed = (c: EncounterContext, g: Grub): void => {
    if (g.diedAt >= 0 || g.form === 'dead') return;
    if (c.takeItem(BLOSSOM) < 1) {
      c.message(NO_BLOSSOM);
      return;
    }
    g.hp = Math.min(GRUB_COMBAT.hitpoints, g.hp + FEED);
    c.setNpcHp(g.npc, g.hp);
    if (g.form === 'infected' && g.hp >= GRUB_COMBAT.hitpoints) setGrub(c, g, 'sickly');
    log(c, `feed ${g.slot}`);
  };
  const grubOf = (n: NpcState): Grub | undefined => s.grubs.find((g) => g.npc.index === n.index);
  const grubController: NpcController = {
    tick() {},
    onOp(n, op, c) {
      const g = grubOf(n);
      if (g && op === 1 && s.killTick < 0) feed(c, g);
    },
    onItemUse(n, item, c) {
      const g = grubOf(n);
      if (!g || s.killTick >= 0) return;
      if (item.id === BLOSSOM) feed(c, g);
      else c.message('Nothing interesting happens.');
    },
  };

  // ---- Vespula ----
  const rangedAttack = (c: EncounterContext, n: NpcState): void => {
    const p = c.world.player;
    const d = c.world.distance({ ...n.tile, size: 5 }, { ...p.tile, size: 1 });
    const delay = rangedDelay(d);
    c.playSeq(refOf(n), s.form === 'walking' ? SEQ.rangedWalking : SEQ.rangedFlying);
    c.projectile({
      spotAnimId: SPOT.poison, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: RANGED.startCycle, endCycle: rangedEnd(d),
      startHeight: RANGED.startHeight, endHeight: RANGED.endHeight, slope: RANGED.slope, progress: RANGED.progress,
    });
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'ranged', maxHit: RANGED.maxHit, prayerTick: c.now + delay, applyTick: c.now + delay,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Vespula ranged',
    });
    s.nextRanged = c.now + VC.attackSpeed;
    log(c, 'ranged');
  };

  const enragedTurn = (c: EncounterContext, n: NpcState): void => {
    // Enraged she flies back to her spawn tile and holds it, wherever the player is.
    const p = c.world.player;
    const sw = { ...n.tile, x: step(n.tile.x, VESPULA_START.x, ENRAGE.speed), y: step(n.tile.y, VESPULA_START.y, ENRAGE.speed) };
    if (sw.x !== n.tile.x || sw.y !== n.tile.y) c.moveNpc(n, sw, 'walk');
    if (p.dead) return;
    if (inside(p.tile, sw, 5)) {
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'typeless', minHit: STOMP.min, maxHit: STOMP.max, prayerTick: c.now, applyTick: c.now,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Vespula stomp',
      });
    } else if (c.now >= s.nextSting && c.world.inMeleeRange({ ...sw, size: 5 }, { ...p.tile, size: 1 })) {
      c.playSeq(refOf(n), SEQ.sting);
      c.soundAt(p.tile, SOUND.sting, 5);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'typeless', minHit: STING.min, maxHit: STING.max,
        prayerTick: c.now + STING.delay, applyTick: c.now + STING.delay, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Vespula sting',
      });
      s.nextSting = c.now + STING.every;
      log(c, 'sting');
    }
  };

  /** Flying: fly to a stingable grub's sting tile and sting it (2 ticks apart), and shoot the player once attacked. */
  const flyingTurn = (c: EncounterContext, n: NpcState): void => {
    // nextGrubSting gates her next step or sting: start + 2, then 2 ticks after each sting.
    if (opt.grubStings && c.now >= s.nextGrubSting) {
      if (s.stingTarget && !stingable(s.stingTarget)) s.stingTarget = null;
      if (!s.stingTarget) {
        const free = s.grubs.filter(stingable);
        const here = free.filter((g) => STING_X[g.slot] === n.tile.x);
        const from = here.length ? here : free;
        if (from.length) s.stingTarget = from[c.world.rng.int(from.length - 1)]!;
      }
      const g = s.stingTarget;
      if (g) {
        const want = { ...n.tile, x: STING_X[g.slot]!, y: VESPULA_START.y };
        // A step is the whole turn, so she stings the tick after she arrives at the earliest.
        if (want.x !== n.tile.x || want.y !== n.tile.y) {
          c.moveNpc(n, { ...n.tile, x: step(n.tile.x, want.x, 1), y: step(n.tile.y, want.y, 1) }, 'walk');
        } else {
          stingGrub(c, g);
          s.nextGrubSting = c.now + GRUB_STING.every;
          s.stingTarget = null;
          return;
        }
      }
    }
    if (s.retaliating && c.now >= s.nextRanged && !c.world.player.dead) rangedAttack(c, n);
  };

  const bossController: NpcController = {
    tick(n, c) {
      if (s.killTick >= 0) return;
      if ((c.now - start) % REGEN.vespula === 0 && n.hp < n.maxHp && s.form !== 'walking') c.heal(n, 1, false);
      if (s.form === 'walking') {
        if (c.now === s.landedAt + LAND.ticks - 1) c.playSeq(refOf(n), SEQ.takeoff);
        if (c.now >= s.landedAt + LAND.ticks) {
          setForm(c, 'flying');
          c.setNpcHp(n, n.maxHp);
          s.landedAt = -1;
          return;
        }
        if (s.retaliating && c.now >= s.nextRanged && !c.world.player.dead) rangedAttack(c, n);
        return;
      }
      if (s.form === 'enraged') {
        if (c.now >= s.enragedAt + ENRAGE.lasts) {
          setForm(c, 'flying');
          if (s.lastPortalAttack >= c.now - ENRAGE.recentAttack) s.pendingEnrage = c.now + 1;
          return;
        }
        enragedTurn(c, n);
        return;
      }
      if (opt.enrage && s.pendingEnrage >= 0 && c.now >= s.pendingEnrage) {
        enrage(c);
        enragedTurn(c, n);
        return;
      }
      flyingTurn(c, n);
    },
    modifyIncoming(n, hit) {
      // She never dies to damage; melee while she flies is refused by the engine (Flying attribute) but for halberds.
      return Math.min(hit.damage, Math.max(0, n.hp - 1));
    },
    onHit(n, _damage, _before, c, source) {
      if (source.kind !== 'player') return;
      if (!s.retaliating) {
        s.retaliating = true;
        s.nextRanged = Math.max(s.nextRanged, c.now + 1);
      }
      if (s.form === 'walking') return;
      if (n.hp <= n.maxHp * LAND.below && (n.hp <= 1 || c.world.rng.next() < LAND.chance)) later(c, 1, (cc) => {
        if (s.form !== 'walking' && s.killTick < 0) land(cc);
      });
    },
  };

  // ---- portal ----
  let drainFrom = -1;
  const portalController: NpcController = {
    tick(n, c) {
      if (s.killTick >= 0 || n.dead) return;
      if ((c.now - start) % REGEN.portal === 0 && n.hp < n.maxHp) c.heal(n, 1, false);
      const p = c.world.player;
      const active = c.now - s.lastPortalAttack <= DRAIN.activeFor;
      if (!opt.portalDrain || !active || p.dead) return;
      if (drainFrom < 0) drainFrom = c.now;
      if ((c.now - drainFrom) % DRAIN.every !== 0) return;
      if (c.world.distance({ ...n.tile, size: 4 }, { ...p.tile, size: 1 }) > DRAIN.range) return;
      c.projectile({
        spotAnimId: SPOT.portalDrain, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: DRAIN.startCycle, endCycle: DRAIN.endCycle,
        startHeight: DRAIN.startHeight, endHeight: DRAIN.endHeight, slope: DRAIN.slope, progress: DRAIN.progress,
      });
      later(c, DRAIN.endCycle / 30, (cc) => {
        const pl = cc.world.player;
        if (pl.dead) return;
        cc.soundAt(pl.tile, SOUND.drain, 3);
        if (pl.prayerPoints > 0) cc.drainPrayer(DRAIN.points);
        else cc.queueHit({
          source: refOf(n), target: PLAYER, style: 'typeless', minHit: DRAIN.damage, maxHit: DRAIN.damage, prayerTick: cc.now, applyTick: cc.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Abyssal portal',
        });
      });
    },
    onDeath(_n, c) {
      s.killTick = c.now;
      log(c, 'portal dies');
      later(c, END.closing, (cc) => {
        cc.locAnim(PORTAL_LOC, SEQ.portalClosing);
        cc.soundAt(s.boss.tile, SOUND.closing, 10);
        for (const r of s.roots) {
          if (r.full) cc.setLocClickable({ id: LOC.root, tile: r.tile, rotation: r.rotation }, false);
          cc.addLoc(rootLoc(r, LOC.rootEmpty));
        }
        for (const g of s.grubs) cc.despawnNpc(g.npc);
        for (const so of s.soldiers) cc.despawnNpc(so.npc);
        cc.despawnNpc(s.portal);
        cc.playSeq(refOf(s.boss), SEQ.deathFlying);
      });
      later(c, END.vespulaGone, (cc) => cc.despawnNpc(s.boss));
      later(c, END.message, (cc) => {
        cc.message(END_MESSAGE);
        for (const tt of TENDRILS) cc.addLoc({ id: LOC.invisible, tile: tt.tile, shape: 10, rotation: 0 });
        for (const b of BOILS) {
          cc.addLoc({ id: LOC.boilBurst, tile: b.tile, shape: b.shape, rotation: b.rotation });
          cc.mapAnim(b.tile, SPOT.burst, 5);
        }
        cc.soundAt(BOILS[0]!.tile, SOUND.burst, 10);
        cc.addLoc({ id: LOC.book, tile: BOOK_TILE, shape: 10, rotation: 0 });
        cc.mapAnim(BOOK_TILE, SPOT.burst, 5);
        cc.soundAt(BOOK_TILE, SOUND.burst, 5);
      });
      later(c, END.closed, (cc) => cc.addLoc({ id: LOC.portalClosed, tile: PORTAL_LOC, shape: 10, rotation: 0 }));
    },
  };

  // ---- soldiers ----
  const soldierMax = opt.cm ? SOLDIER.maxHitCm : SOLDIER.maxHit;
  const soldierOf = (n: NpcState): Soldier | undefined => s.soldiers.find((so) => so.npc.index === n.index);
  const soldierController: NpcController = {
    tick(n, c) {
      const so = soldierOf(n);
      if (!so || s.killTick >= 0) return;
      if (so.deadAt >= 0) {
        if (c.now >= so.deadAt + SOLDIER_GONE) {
          c.despawnNpc(n);
          s.soldiers = s.soldiers.filter((x) => x !== so);
        }
        return;
      }
      if (c.now >= so.nextHeal) {
        so.nextHeal = c.now + SOLDIER.healEvery;
        if (!s.portal.dead) {
          c.heal(s.portal, Math.floor(PC.hitpoints * HEAL_SHARE), true);
          c.spotAnim(refOf(n), SPOT.heal, 200);
          c.soundAt(n.tile, SOUND.heal, 6);
          log(c, 'soldier heals');
        }
      }
      const p = c.world.player;
      if (so.walking) {
        if (c.now >= so.landedAt + SOLDIER_LAND.explodeAfter) {
          c.playSeq(refOf(n), SEQ.soldierExplode);
          c.spotAnim(refOf(n), SPOT.explode, 0);
          if (!p.dead && c.world.distance({ ...n.tile, size: 3 }, { ...p.tile, size: 1 }) <= SOLDIER_LAND.radius) c.queueHit({
            source: refOf(n), target: PLAYER, style: 'typeless', minHit: SOLDIER_LAND.damage[0], maxHit: SOLDIER_LAND.damage[1],
            prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Vespine soldier explosion',
          });
          c.setNpcAttackable(n, false);
          so.deadAt = c.now;
          log(c, 'soldier explodes');
        }
        return;
      }
      if (c.now - so.spawned < SOLDIER.moveAfter || p.dead) return;
      const me = { ...n.tile, size: 3 };
      if (!c.world.inMeleeRange(me, { ...p.tile, size: 1 })) {
        const dx = Math.sign(p.tile.x - (n.tile.x + 1));
        const dy = Math.sign(p.tile.y - (n.tile.y + 1));
        c.moveNpc(n, { ...n.tile, x: n.tile.x + dx, y: n.tile.y + dy }, 'walk');
        return;
      }
      if (c.now < so.nextAttack) return;
      c.playSeq(refOf(n), SEQ.sting);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: soldierMax, prayerTick: c.now, applyTick: c.now,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Vespine soldier',
      });
      so.nextAttack = c.now + SC.attackSpeed;
    },
    modifyIncoming(n, hit) {
      // Grounded it is immune to ranged (wiki); flying, melee is refused by the engine but for halberds.
      const so = soldierOf(n);
      return so?.walking && hit.style === 'ranged' ? 0 : hit.damage;
    },
    onHit(n, _d, _b, c) {
      const so = soldierOf(n);
      if (!so || so.walking || n.hp <= 0 || n.hp > n.maxHp * SOLDIER_LAND.below) return;
      c.transformNpc(n, soldierForm(true));
      c.playSeq(refOf(n), SEQ.landing);
      so.walking = true;
      so.landedAt = c.now;
      log(c, 'soldier lands');
    },
    onDeath(n, c) {
      const so = soldierOf(n);
      if (!so) return;
      so.deadAt = c.now;
      c.playSeq(refOf(n), so.walking ? SEQ.deathWalking : SEQ.deathFlying);
      log(c, 'soldier dies');
    },
  };

  return {
    state: s,
    onTickStart(c) {
      for (const e of queue.filter((q) => q.tick <= c.now)) e.fn(c);
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i]!.tick <= c.now) queue.splice(i, 1);
      if (s.killTick >= 0) return;
      rootTick(c);
      grubTick(c);
    },
    controller(n) {
      if (n.index === s.boss.index) return bossController;
      if (n.index === s.portal.index) return portalController;
      if (grubOf(n)) return grubController;
      if (soldierOf(n)) return soldierController;
      return undefined;
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.killTick >= 0 && c.now >= s.killTick + END.message ? 'won' : 'running';
    },
    onPlayerAttack(target, c) {
      if (target.index === s.portal.index) {
        s.lastPortalAttack = c.now;
        if (opt.enrage && s.form === 'flying' && s.pendingEnrage < 0) s.pendingEnrage = c.now + 1;
      }
    },
    onPlayerHit(damage, label, c) {
      if (damage <= 0 || !opt.poison) return;
      if (label === 'Vespula ranged') c.poisonPlayer(POISON.vespula);
      if (label === 'Vespine soldier') c.poisonPlayer(POISON.soldier);
    },
    onLocOp(loc, op, c) {
      if (loc.id !== LOC.root || op !== 1 || s.killTick >= 0) return;
      const r = s.roots.find((x) => x.tile.x === loc.tile.x && x.tile.y === loc.tile.y);
      if (r) pick(c, r);
    },
    practice(id, c) {
      if (s.killTick >= 0) return;
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'enrage' && s.form === 'flying') enrage(c);
      if (id === 'land' && s.form !== 'walking') {
        c.setNpcHp(s.boss, Math.max(1, Math.floor(s.boss.maxHp * LAND.below)));
        land(c);
      }
      if (id === 'stingGrub' && s.form === 'flying') {
        const g = s.grubs.find(stingable);
        if (g) stingGrub(c, g);
      }
      if (id === 'hatch') {
        const g = s.grubs.find((x) => x.form === 'infected' && x.diedAt < 0) ?? s.grubs.find((x) => x.form !== 'dead' && x.diedAt < 0);
        if (g) {
          if (g.form !== 'infected') infect(c, g);
          g.hp = 1;
        }
      }
    },
  };
}
