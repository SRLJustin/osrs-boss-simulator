// The running Vespula room, solo (docs/bosses/vespula.md): Vespula flies and stings the lux grubs, retaliates with
// poisonous ranged, enrages (stings and stomps) while the portal is attacked, lands near 1 hp; a grub left to run
// out of hp hatches a vespine soldier that heals the portal. The abyssal portal is the kill target.

import type { ActorRef, EncounterContext, EncounterInstance, InputPacket, NpcController, NpcState } from '../../shared';
import {
  BOILS, BOOK_TILE, DRAIN, END, END_MESSAGE, ENRAGE, FEED, FLY_BOX, GRUB_COMBAT, GRUB_STING, GRUB_TILES, HATCH, HEAL_SHARE, INFECT, LAND,
  LOC, PLAYER_START, POISON, PORTAL_COMBAT, PORTAL_LOC, RANGED, REGEN, ROOTS, SEQ, SICKLY_AFTER, SOLDIER, SOLDIER_COMBAT, SOLDIER_LAND,
  SOUND, SPOT, STING, STOMP, TENDRILS, VESPULA_COMBAT, VESPULA_START, grubSpawn, inside, portalSpawn, rangedDelay, soldierSpawn,
  vespulaSpawn, type Form, type GrubForm,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const step = (from: number, to: number, max: number): number => from + clamp(to - from, -max, max);

export const BLOSSOM_CHOICES = ['0', '2', '4', '6'] as const;

export interface VespulaOptions {
  readonly grubStings: boolean;
  readonly enrage: boolean;
  readonly portalDrain: boolean;
  readonly poison: boolean;
  readonly blossoms: number;
}

export function readOptions(o: Readonly<Record<string, boolean | string>>): VespulaOptions {
  const b = Number(o.blossoms ?? '4');
  return {
    grubStings: o.grubStings !== false, enrage: o.enrage !== false, portalDrain: o.portalDrain !== false, poison: o.poison !== false,
    blossoms: Number.isFinite(b) ? b : 4,
  };
}

export interface Grub {
  readonly slot: number;
  npc: NpcState;
  form: GrubForm;
  hp: number;
  /** Tick its hp ran out (death seq), -1 while alive. */
  diedAt: number;
}

export interface Soldier {
  npc: NpcState;
  readonly spawned: number;
  walking: boolean;
  landedAt: number;
  nextAttack: number;
  nextHeal: number;
  deadAt: number;
}

export interface VespulaState {
  form: Form;
  boss: NpcState;
  portal: NpcState;
  readonly grubs: Grub[];
  soldiers: Soldier[];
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
  blossoms: number;
  poison: { severity: number; next: number } | null;
  drainFrom: number;
  killTick: number;
  readonly log: { tick: number; what: string }[];
}

export function createFight(ctx: EncounterContext): EncounterInstance & { readonly state: VespulaState } {
  const opt = readOptions(ctx.options);
  const start = ctx.now;
  ctx.placePlayer(PLAYER_START);
  for (const r of ROOTS) ctx.addLoc({ id: LOC.root, tile: r.tile, shape: 10, rotation: r.rotation });
  for (const tt of TENDRILS) ctx.addLoc({ id: LOC.tendrils, tile: tt.tile, shape: 10, rotation: tt.rotation });
  for (const b of BOILS) ctx.addLoc({ id: LOC.boil, tile: b.tile, shape: b.shape, rotation: b.rotation });
  ctx.addLoc({ id: LOC.portal, tile: PORTAL_LOC, shape: 10, rotation: 0 });

  const grubs: Grub[] = GRUB_TILES.map((tile, slot) => ({
    slot, npc: ctx.spawnNpc(grubSpawn('healthy', tile, GRUB_COMBAT.hitpoints)), form: 'healthy', hp: GRUB_COMBAT.hitpoints, diedAt: -1,
  }));
  const s: VespulaState = {
    form: 'flying',
    boss: ctx.spawnNpc(vespulaSpawn('flying', VESPULA_START, VESPULA_COMBAT.hitpoints)),
    portal: ctx.spawnNpc(portalSpawn(PORTAL_COMBAT.hitpoints)),
    grubs, soldiers: [],
    enragedAt: -1, pendingEnrage: -1, lastPortalAttack: -1000, landedAt: -1,
    retaliating: false, nextRanged: 0, nextSting: 0, nextGrubSting: start + GRUB_STING.first, stingTarget: null,
    blossoms: opt.blossoms, poison: null, drainFrom: -1, killTick: -1, log: [],
  };
  ctx.face(s.boss, PLAYER);
  const log = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });

  // ---- scheduler: entries run in onTickStart once their tick comes (always scheduled for a later tick) ----
  const queue: { tick: number; fn: (c: EncounterContext) => void }[] = [];
  const later = (c: EncounterContext, ticks: number, fn: (c: EncounterContext) => void): void => void queue.push({ tick: c.now + Math.max(1, ticks), fn });

  // ---- poison on the player (the engine has no player poison status) ----
  const poisonPlayer = (c: EncounterContext, damage: number): void => {
    if (!opt.poison) return;
    const severity = damage * POISON.hitsPerStep - (POISON.hitsPerStep - 1);
    if (s.poison && s.poison.severity >= severity) return;
    s.poison = { severity, next: s.poison ? s.poison.next : c.now + POISON.interval };
    c.message('You have been poisoned!');
    log(c, 'poisoned');
  };
  const poisonTick = (c: EncounterContext): void => {
    const ps = s.poison;
    if (!ps || c.now < ps.next || c.world.player.dead) return;
    const dmg = Math.floor((ps.severity + POISON.hitsPerStep - 1) / POISON.hitsPerStep);
    c.queueHit({
      source: PLAYER, target: PLAYER, style: 'typeless', maxHit: dmg, minHit: dmg, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Poison', splat: 'poison',
    });
    ps.severity--;
    ps.next = c.now + POISON.interval;
    if (ps.severity <= 0) s.poison = null;
  };

  // ---- form changes: the engine has no npc transform, so the form is a respawn keeping tile and hp ----
  const setForm = (c: EncounterContext, form: Form, hp = s.boss.hp): void => {
    const tile = s.boss.tile;
    c.despawnNpc(s.boss);
    s.boss = c.spawnNpc(vespulaSpawn(form, tile, Math.max(1, hp)));
    s.form = form;
    c.face(s.boss, PLAYER);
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

  // ---- grubs ----
  const setGrub = (c: EncounterContext, g: Grub, form: GrubForm): void => {
    const tile = g.npc.tile;
    c.despawnNpc(g.npc);
    g.npc = c.spawnNpc(grubSpawn(form, tile, Math.max(1, g.hp)));
    g.form = form;
  };
  const infect = (c: EncounterContext, g: Grub): void => {
    g.hp = Math.min(g.hp, INFECT.hp);
    setGrub(c, g, 'infected');
    log(c, `infect ${g.slot}`);
  };
  const stingGrub = (c: EncounterContext, g: Grub): void => {
    c.playSeq(refOf(s.boss), SEQ.sting, 15);
    log(c, `sting grub ${g.slot}`);
    later(c, 1, (cc) => {
      if (g.form !== 'healthy' && g.form !== 'sickly') return;
      const centre = { ...g.npc.tile, x: g.npc.tile.x + 1, y: g.npc.tile.y + 1 };
      cc.soundAt(centre, SOUND.grubSting, 8, 15);
      infect(cc, g);
    });
  };
  const hatch = (c: EncounterContext, g: Grub): void => {
    setGrub(c, g, 'dead');
    const npc = c.spawnNpc(soldierSpawn(false, g.npc.tile, SOLDIER_COMBAT.hitpoints));
    c.playSeq(refOf(npc), SEQ.soldierHatch);
    c.spotAnim(refOf(npc), SPOT.hatch, 0);
    c.setTarget(npc, PLAYER);
    s.soldiers.push({
      npc, spawned: c.now, walking: false, landedAt: -1, nextAttack: c.now + SOLDIER.firstAttack, nextHeal: c.now + SOLDIER.firstHeal, deadAt: -1,
    });
    log(c, `hatch ${g.slot}`);
  };
  const grubTick = (c: EncounterContext): void => {
    for (const g of s.grubs) {
      if (g.form === 'healthy' && g.diedAt < 0 && c.now >= start + SICKLY_AFTER) setGrub(c, g, 'sickly');
      if (g.form === 'infected' && g.diedAt < 0) {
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
    if (g.form !== 'sickly' && g.form !== 'infected') return;
    const area = { ...g.npc.tile, size: 3 };
    if (c.world.distance(area, { ...c.world.player.tile, size: 1 }) > 1) {
      c.message('You need to stand next to the grub to feed it.');
      return;
    }
    if (s.blossoms <= 0) {
      c.message('You have no medivaemia blossoms.');
      return;
    }
    s.blossoms--;
    g.hp = Math.min(GRUB_COMBAT.hitpoints, g.hp + FEED);
    c.setNpcHp(g.npc, g.hp);
    if (g.form === 'infected' && g.hp >= GRUB_COMBAT.hitpoints) setGrub(c, g, 'sickly');
    log(c, `feed ${g.slot}`);
  };

  // ---- Vespula ----
  const rangedAttack = (c: EncounterContext, n: NpcState): void => {
    const p = c.world.player;
    const d = c.world.distance({ ...n.tile, size: 5 }, { ...p.tile, size: 1 });
    const delay = rangedDelay(d);
    c.playSeq(refOf(n), s.form === 'walking' ? SEQ.rangedWalking : SEQ.rangedFlying);
    c.projectile({
      spotAnimId: SPOT.poison, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: RANGED.startCycle, endCycle: delay * 30,
      startHeight: RANGED.startHeight, endHeight: RANGED.endHeight, slope: RANGED.slope, progress: RANGED.progress,
    });
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'ranged', maxHit: RANGED.maxHit, prayerTick: c.now + delay, applyTick: c.now + delay,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Vespula ranged',
    });
    s.nextRanged = c.now + VESPULA_COMBAT.attackSpeed;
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

  const flyingTurn = (c: EncounterContext, n: NpcState): void => {
    if (opt.grubStings && !s.stingTarget && c.now >= s.nextGrubSting) {
      const free = s.grubs.filter((g) => (g.form === 'healthy' || g.form === 'sickly') && g.diedAt < 0);
      s.nextGrubSting = c.now + GRUB_STING.every;
      if (free.length) s.stingTarget = free[c.world.rng.int(free.length - 1)]!;
    }
    const g = s.stingTarget;
    if (g) {
      const want = clamp(g.npc.tile.x, FLY_BOX.minX, FLY_BOX.maxX);
      if (Math.abs(want - n.tile.x) > 1) {
        c.moveNpc(n, { ...n.tile, x: step(n.tile.x, want, 1) }, 'walk');
      } else {
        c.faceTile(n, g.npc.tile);
        stingGrub(c, g);
        s.stingTarget = null;
        return;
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
          setForm(c, 'flying', VESPULA_COMBAT.hitpoints);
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
        enragedTurn(c, s.boss);
        return;
      }
      flyingTurn(c, n);
    },
    modifyIncoming(n, hit) {
      // Flying: melee does not reach her (wiki; the halberd exception is not modelled). She never dies here.
      const dmg = s.form !== 'walking' && hit.style === 'melee' ? 0 : hit.damage;
      return Math.min(dmg, Math.max(0, n.hp - 1));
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
  const portalController: NpcController = {
    tick(n, c) {
      if (s.killTick >= 0 || n.dead) return;
      if ((c.now - start) % REGEN.portal === 0 && n.hp < n.maxHp) c.heal(n, 1, false);
      const p = c.world.player;
      const active = c.now - s.lastPortalAttack <= DRAIN.activeFor;
      if (!opt.portalDrain || !active || p.dead) return;
      if (s.drainFrom < 0) s.drainFrom = c.now;
      if ((c.now - s.drainFrom) % DRAIN.every !== 0) return;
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
        for (const r of ROOTS) cc.addLoc({ id: LOC.rootEmpty, tile: r.tile, shape: 10, rotation: r.rotation });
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
  const soldierOf = (n: NpcState): Soldier | undefined => s.soldiers.find((so) => so.npc.index === n.index);
  const soldierController: NpcController = {
    tick(n, c) {
      const so = soldierOf(n);
      if (!so || s.killTick >= 0) return;
      if (so.deadAt >= 0) {
        if (c.now >= so.deadAt + 3) {
          c.despawnNpc(n);
          s.soldiers = s.soldiers.filter((x) => x !== so);
        }
        return;
      }
      if (c.now >= so.nextHeal) {
        so.nextHeal = c.now + SOLDIER.healEvery;
        if (!s.portal.dead) {
          c.heal(s.portal, Math.floor(PORTAL_COMBAT.hitpoints * HEAL_SHARE), true);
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
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: SOLDIER.maxHit, prayerTick: c.now, applyTick: c.now,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Vespine soldier',
      });
      so.nextAttack = c.now + SOLDIER_COMBAT.attackSpeed;
    },
    modifyIncoming(n, hit) {
      const so = soldierOf(n);
      if (!so) return hit.damage;
      if (!so.walking && hit.style === 'melee') return 0;
      if (so.walking && hit.style === 'ranged') return 0;
      return hit.damage;
    },
    onHit(n, _d, _b, c) {
      const so = soldierOf(n);
      if (!so || so.walking || n.hp <= 0 || n.hp > n.maxHp * SOLDIER_LAND.below) return;
      const tile = n.tile;
      c.despawnNpc(n);
      so.npc = c.spawnNpc(soldierSpawn(true, tile, n.hp));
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

  const isGrub = (n: NpcState): Grub | undefined => s.grubs.find((g) => g.npc.index === n.index);

  return {
    state: s,
    onTickStart(c) {
      for (const e of queue.filter((q) => q.tick <= c.now)) e.fn(c);
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i]!.tick <= c.now) queue.splice(i, 1);
      if (s.killTick >= 0) return;
      grubTick(c);
      poisonTick(c);
    },
    controller(n) {
      if (n.index === s.boss.index) return bossController;
      if (n.index === s.portal.index) return portalController;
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
      if (damage <= 0) return;
      if (label === 'Vespula ranged') poisonPlayer(c, POISON.vespula);
      if (label === 'Vespine soldier') poisonPlayer(c, POISON.soldier);
    },
    onPacket(packet: InputPacket, c) {
      if (packet.kind !== 'opnpc') return false;
      const n = c.world.npc(packet.index);
      const g = n ? isGrub(n) : undefined;
      if (!g) return false;
      if (packet.op === 1) feed(c, g);
      return true;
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
        const g = s.grubs.find((x) => (x.form === 'healthy' || x.form === 'sickly') && x.diedAt < 0);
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
