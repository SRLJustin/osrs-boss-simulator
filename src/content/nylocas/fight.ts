// The running Nylocas room (docs/bosses/nylocas.md): 31 fixed waves from three lanes walk to the four pillars or at
// the players, flash styles, split and self-destruct; then the Nylocas Vasilias drops in and changes form every 10
// ticks. The party is one player plus virtual teammates who kill nylos and hit the boss in their own styles
// (UNVERIFIED behaviour, nylocas.md 7).

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type HitSpec, type IncomingHit, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  AFTER_CHANGE, AFTER_CHANGE_HIT, ATTACK_SEQ, BIG_HP, BOSS_AFTER_LAST, BOSS_ATTACK_SPEED, BOSS_DESPAWN, BOSS_DROP,
  BOSS_FIRST_ATTACK, BOSS_HP, BOSS_MAGIC_FLIGHT, BOSS_MAX, BOSS_PRAYED_MAX, BOSS_RANGED_FLIGHT, BOSS_SIZE, BOSS_TILE, COLLAPSE_MAX, bossHitDelay,
  DEATH_SEQ, DEATH_SOUND_RANGE, DETONATE_MAX, DETONATE_RANGE, FIRST_FORM_CHANGE, FIRST_WAVE, FLASH_AT, FORM_EVERY, LANE_STEP,
  LANE_STEPS, LANE_TILE, LIFETIME, NYLO_ATTACK_SPEED, NYLO_BLOCKED_BY_PRAYER, NYLO_HIT_DELAY, NYLO_MAGIC_FLIGHT, NYLO_MAX, NYLO_RANGE, NYLO_RANGED_FLIGHT,
  PARTY_LABELS, PILLARS, PILLAR_ATTACK_SEQ, PILLAR_HP, PILLAR_IDS, PILLAR_NPC, PILLAR_SIZE, PLAYER_START, PLANE, ROLE_LABELS, SHORT,
  SMALL_DESPAWN, SMALL_HP, SOUND, SPAWN_SEQ, SPLIT_DELAY, SPOT, STALL_RECHECK, STYLES, TEAM_HIT, WAVES, WAVE_GAP, bossForm, capFor,
  cheb, inRoom, laneTiles, nyloForm, type Lane, type PillarId, type Style,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Source of a virtual teammate's hit. */
const TEAMMATE: ActorRef = { kind: 'npc', index: -2 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const area = (p: Tile, size: number) => ({ ...p, size });

export interface NylocasOptions {
  /** Players 1..5. */
  readonly party: number;
  /** The player's own style; teammates cover the others. */
  readonly role: Style;
  /** Teammates kill nylos and hit the boss. */
  readonly teamDamage: boolean;
}

export function readOptions(o: EncounterOptions): NylocasOptions {
  const pi = PARTY_LABELS.findIndex((l) => l === o.party);
  const ri = ROLE_LABELS.findIndex((l) => l === o.role);
  return { party: pi >= 0 ? pi + 1 : 3, role: STYLES[ri >= 0 ? ri : 0]!, teamDamage: o.teamDamage !== false };
}

/** Teammates' styles: one per other style, a lone teammate covers both, extras double up (nylocas.md 7). */
export function teamRoles(party: number, role: Style): Style[][] {
  const others = STYLES.filter((s) => s !== role);
  const n = party - 1;
  if (n <= 0) return [];
  if (n === 1) return [others];
  return Array.from({ length: n }, (_, i) => [i < others.length ? others[i]! : STYLES[i % 3]!]);
}

export interface Nylo {
  npc: NpcState;
  readonly big: boolean;
  /** Styles at spawn, +5, +7, +26 (FLASH_AT). */
  readonly styles: readonly Style[];
  readonly wantsAggro: boolean;
  aggro: boolean;
  pillar: PillarId | null;
  readonly born: number;
  /** Self-destruct tick. */
  readonly detonateAt: number;
  lane: Lane | null;
  laneLeft: number;
  style: Style;
  /** The player hit it with the wrong style: no more damage from the player. */
  lockedOut: boolean;
  nextAttack: number;
  /** Tick it was killed or detonated (-1 = alive). */
  ended: number;
  /** Removed from the room (a dying one still counts toward the cap until then). */
  gone: boolean;
  readonly wave: number;
}

export interface Pillar {
  readonly id: PillarId;
  npc: NpcState | null;
  hp: number;
}

export type Phase = 'waves' | 'interlude' | 'boss' | 'dead';

/** The fight's state (tests and add-ons read it). */
export interface NylocasState {
  phase: Phase;
  /** Next wave index (0-based) and the tick it is due. */
  wave: number;
  nextDue: number;
  /** Tick each wave spawned (index = wave - 1). */
  waveTicks: number[];
  nylos: Nylo[];
  pillars: Pillar[];
  collapsed: number;
  boss: NpcState | null;
  bossForm: Style | 'spawning' | null;
  bossAt: number;
  /** Tick the last nylo was removed. */
  lastGone: number;
  nextForm: number;
  nextAttack: number;
  /** Tick of the last form change and of the last hit on the boss (the attack after a change, nylocas.md 5). */
  changeTick: number;
  bossHitTick: number;
  /** The party member the melee form walks to (0 = you, -1 = none). */
  meleeTarget: number;
  deathTick: number;
  mates: Tile[];
  roles: Style[][];
  log: { tick: number; what: string; style?: string; target?: number }[];
}

export type NylocasInstance = EncounterInstance & { readonly state: NylocasState; readonly opts: NylocasOptions };

/** Virtual teammates stand round the boss tile (UNVERIFIED). */
const MATE_TILES: readonly Tile[] = [T(3293, 4251), T(3298, 4251), T(3293, 4246), T(3298, 4246)];

export function createFight(ctx: EncounterContext): NylocasInstance {
  const opts = readOptions(ctx.options);
  const pi = opts.party - 1;
  const s: NylocasState = {
    phase: 'waves', wave: 0, nextDue: ctx.now + FIRST_WAVE, waveTicks: [], nylos: [], pillars: [], collapsed: 0, boss: null,
    bossForm: null, bossAt: -1, lastGone: -1, nextForm: -1, nextAttack: -1, changeTick: -1, bossHitTick: -1, meleeTarget: -1, deathTick: -1, mates: MATE_TILES.slice(0, pi), roles: teamRoles(opts.party, opts.role), log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const byIndex = new Map<number, Nylo>();
  const live = (): Nylo[] => s.nylos.filter((x) => !x.npc.dead && x.ended < 0);
  const remove = (c: EncounterContext, ny: Nylo): void => {
    if (ny.gone) return;
    ny.gone = true;
    s.lastGone = c.now;
    c.despawnNpc(ny.npc);
  };

  ctx.placePlayer(PLAYER_START);
  for (const p of laneTiles()) ctx.setBlocked(p, true);
  for (const id of PILLAR_IDS) {
    const sw = PILLARS[id];
    // Nobody stands on a pillar (0 of 2,786 recorded player steps, nylocas.md 4).
    for (let dx = 0; dx < PILLAR_SIZE; dx++) for (let dy = 0; dy < PILLAR_SIZE; dy++) ctx.setBlocked(T(sw.x + dx, sw.y + dy), true);
    const hp = PILLAR_HP[pi]!;
    const npc = ctx.spawnNpc({
      npcId: PILLAR_NPC, name: 'Support', combatLevel: 0, tile: sw, size: PILLAR_SIZE, standSeq: -1, walkSeq: -1, orientation: 0,
      combat: { hitpoints: hp, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4 },
      attackable: false, freezable: false,
    });
    s.pillars.push({ id, npc, hp });
  }

  // ---- nylos (nylocas.md 2, 3) ----

  const spawnNylo = (c: EncounterContext, o: { tile: Tile; big: boolean; styles: readonly Style[]; aggro: boolean; pillar: PillarId | null; lane: Lane | null; detonateAt: number; wave: number; angle: number }): Nylo => {
    const style = o.styles[0]!;
    const hp = (o.big ? BIG_HP : SMALL_HP)[pi]!;
    const npc = c.spawnNpc({ ...nyloForm(style, o.big, false, hp), tile: o.tile, orientation: o.angle, blocksNpcs: false });
    const ny: Nylo = {
      npc, big: o.big, styles: o.styles, wantsAggro: o.aggro, aggro: false, pillar: o.pillar, born: c.now, detonateAt: o.detonateAt,
      lane: o.lane, laneLeft: o.lane ? LANE_STEPS : 0, style, lockedOut: false, nextAttack: c.now, ended: -1, gone: false, wave: o.wave,
    };
    s.nylos.push(ny);
    byIndex.set(npc.index, ny);
    return ny;
  };

  const spawnWave = (c: EncounterContext): void => {
    const w = s.wave;
    for (const [lane, big, styles, aggro, pillar] of WAVES[w]!) {
      const step = LANE_STEP[lane];
      const angle = step.dx > 0 ? 1536 : step.dx < 0 ? 512 : 1024;
      spawnNylo(c, { tile: LANE_TILE[lane], big, styles: styles.map((x) => SHORT[x]), aggro, pillar, lane, detonateAt: c.now + LIFETIME, wave: w + 1, angle });
    }
    s.waveTicks.push(c.now);
    s.log.push({ tick: c.now, what: 'wave', target: w + 1 });
    s.wave++;
    s.nextDue = s.wave < WAVES.length ? c.now + WAVE_GAP[w]! : -1;
  };

  const setStyle = (c: EncounterContext, ny: Nylo, style: Style, aggro: boolean): void => {
    ny.style = style;
    ny.aggro = aggro;
    const f = nyloForm(style, ny.big, aggro, ny.npc.maxHp);
    c.transformNpc(ny.npc, { npcId: f.npcId, name: f.name, standSeq: f.standSeq, walkSeq: f.walkSeq });
  };

  const livePillar = (id: PillarId | null): Pillar | undefined => s.pillars.find((p) => p.id === id && p.npc && p.hp > 0);
  const nearestPillar = (from: Tile): Pillar | undefined =>
    s.pillars.filter((p) => p.npc && p.hp > 0).sort((a, b) => cheb(from, PILLARS[a.id]) - cheb(from, PILLARS[b.id]))[0];

  /** South-west tiles where a nylo of `size` touches a pillar's side (nylocas.md 3.3). */
  const besidePillar = (c: EncounterContext, id: PillarId, size: number): Tile[] => {
    const p = PILLARS[id];
    const out: Tile[] = [];
    for (let x = p.x - size + 1; x <= p.x + PILLAR_SIZE - 1; x++) out.push(T(x, p.y - size), T(x, p.y + PILLAR_SIZE));
    for (let y = p.y - size + 1; y <= p.y + PILLAR_SIZE - 1; y++) out.push(T(p.x - size, y), T(p.x + PILLAR_SIZE, y));
    const open = (x: number, y: number): boolean => (c.world.collision.flags(x, y, PLANE) & Collision.BlockMovementFull) === 0;
    return out.filter((q) => {
      for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) if (!inRoom(T(q.x + dx, q.y + dy)) || !open(q.x + dx, q.y + dy)) return false;
      return true;
    });
  };

  const nyloAttackPlayer = (c: EncounterContext, ny: Nylo): void => {
    const n = ny.npc;
    const p = c.world.player;
    c.face(n, PLAYER);
    c.playSeq(refOf(n), ATTACK_SEQ[ny.style]);
    const max = ny.big ? NYLO_MAX.big : NYLO_MAX.small;
    const label = `${n.spawn.name} ${ny.style}`;
    if (ny.style === 'melee') {
      c.queueHit({ source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: max, prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label });
    } else {
      const d = Math.max(1, c.world.distance(area(n.tile, n.spawn.size), area(p.tile, 1)));
      const f = ny.style === 'magic' ? NYLO_MAGIC_FLIGHT : NYLO_RANGED_FLIGHT;
      const spot = ny.style === 'magic' ? (ny.big ? SPOT.magicBig : SPOT.magicSmall) : ny.big ? SPOT.rangedBig : SPOT.rangedSmall;
      c.projectile({ spotAnimId: spot, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: f.start, endCycle: f.start + f.perTile * d, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress });
      c.queueHit({ source: refOf(n), target: PLAYER, style: ny.style, maxHit: max, prayerTick: c.now + NYLO_HIT_DELAY, applyTick: c.now + NYLO_HIT_DELAY, accuracy: 'roll', blockedByPrayer: NYLO_BLOCKED_BY_PRAYER[ny.style], capped: true, label });
    }
  };

  const hitPillar = (c: EncounterContext, pl: Pillar): void => {
    if (!pl.npc || pl.hp <= 0) return;
    pl.hp--;
    c.setNpcHp(pl.npc, pl.hp);
    if (pl.hp > 0) return;
    // Collapse (nylocas.md 4): rocks on everyone; all four down kills the team.
    s.collapsed++;
    s.log.push({ tick: c.now, what: 'collapse', style: pl.id });
    c.despawnNpc(pl.npc);
    pl.npc = null;
    if (s.collapsed >= PILLAR_IDS.length) {
      c.killPlayer('The roof collapsed: every pillar fell');
      return;
    }
    c.queueHit({ source: PLAYER, target: PLAYER, style: 'typeless', maxHit: COLLAPSE_MAX, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Falling rocks' });
  };

  const detonate = (c: EncounterContext, ny: Nylo): void => {
    const n = ny.npc;
    ny.ended = c.now;
    s.log.push({ tick: c.now, what: 'detonate', style: ny.style });
    c.mapAnim(n.tile, SPOT.detonate[ny.style], 0);
    const p = c.world.player;
    if (!p.dead && c.world.distance(area(n.tile, n.spawn.size), area(p.tile, 1)) <= DETONATE_RANGE) {
      c.queueHit({ source: refOf(n), target: PLAYER, style: 'typeless', maxHit: ny.big ? DETONATE_MAX.big : DETONATE_MAX.small, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Nylocas explosion' });
    }
    remove(c, ny);
  };

  const nyloController: NpcController = {
    tick(n, c) {
      const ny = byIndex.get(n.index);
      if (!ny || n.dead || ny.ended >= 0) return;
      const age = c.now - ny.born;
      if (c.now >= ny.detonateAt) return detonate(c, ny);
      // Flashers change style at +5, +7 and (if alive) +26 [REC].
      const k = FLASH_AT.indexOf(age);
      if (k > 0 && ny.styles[k]) setStyle(c, ny, ny.styles[k]!, ny.aggro);
      if (ny.lane && ny.laneLeft > 0) {
        if (age >= 1) {
          const st = LANE_STEP[ny.lane];
          c.moveNpc(n, T(n.tile.x + st.dx, n.tile.y + st.dy), 'walk');
          ny.laneLeft--;
        }
        return;
      }
      if (ny.wantsAggro && !ny.aggro) {
        setStyle(c, ny, ny.style, true);
        c.setTarget(n, PLAYER);
        ny.nextAttack = c.now + 1;
      }
      if (ny.aggro) {
        const p = c.world.player;
        if (p.dead) return;
        const me = area(n.tile, n.spawn.size);
        const inReach = ny.style === 'melee' ? c.world.inMeleeRange(me, area(p.tile, 1)) : c.world.distance(me, area(p.tile, 1)) <= NYLO_RANGE;
        if (!inReach) {
          c.stepToward(n, p.tile);
          return;
        }
        if (c.now >= ny.nextAttack) {
          nyloAttackPlayer(c, ny);
          ny.nextAttack = c.now + NYLO_ATTACK_SPEED;
        }
        return;
      }
      let pl = livePillar(ny.pillar);
      if (!pl) {
        pl = nearestPillar(n.tile);
        ny.pillar = pl?.id ?? null;
      }
      if (!pl || !pl.npc) return;
      const me = area(n.tile, n.spawn.size);
      if (c.world.inMeleeRange(me, area(PILLARS[pl.id], PILLAR_SIZE))) {
        c.faceTile(n, T(PILLARS[pl.id].x + 1, PILLARS[pl.id].y + 1));
        if (c.now >= ny.nextAttack) {
          c.playSeq(refOf(n), PILLAR_ATTACK_SEQ[ny.style]);
          hitPillar(c, pl);
          ny.nextAttack = c.now + NYLO_ATTACK_SPEED;
        }
        return;
      }
      const goals = besidePillar(c, pl.id, n.spawn.size).sort((a, b) => cheb(n.tile, a) - cheb(n.tile, b));
      if (goals[0]) c.stepToward(n, goals[0]);
    },
    modifyIncoming(n, hit: IncomingHit, c) {
      const ny = byIndex.get(n.index);
      if (!ny || hit.source.kind !== 'player') return hit.damage;
      if (ny.lockedOut || hit.style !== ny.style) {
        // Wrong style: that player can no longer damage it [W]; the shield map anim is UNVERIFIED here.
        if (!ny.lockedOut) c.mapAnim(n.tile, SPOT.shielded, 0);
        ny.lockedOut = true;
        return 0;
      }
      return hit.damage;
    },
    onDeath(n, c) {
      const ny = byIndex.get(n.index);
      if (!ny) return;
      ny.ended = c.now;
      s.log.push({ tick: c.now, what: 'kill', style: ny.style });
      const tile = n.tile;
      if (!ny.big) {
        at(c.now + SMALL_DESPAWN, (cc) => {
          cc.mapAnim(tile, SPOT.death[ny.style], 0);
          cc.soundAt(tile, SOUND.death, DEATH_SOUND_RANGE);
          remove(cc, ny);
        });
        return;
      }
      c.playSeq(refOf(n), DEATH_SEQ[ny.style]);
      at(c.now + SPLIT_DELAY, (cc) => {
        remove(cc, ny);
        // Two smalls of random styles on the big's south-west tile and the one north-east of it [REC 12/12].
        for (const q of [tile, T(tile.x + 1, tile.y + 1)]) {
          const st = STYLES[cc.world.rng.int(2)]!;
          const target = nearestPillar(q);
          spawnNylo(cc, { tile: q, big: false, styles: [st], aggro: false, pillar: target?.id ?? null, lane: null, detonateAt: ny.detonateAt, wave: ny.wave, angle: 0 });
        }
      });
    },
  };

  // ---- boss (nylocas.md 5) ----

  /** A random party member (0 = you, the target choice is UNVERIFIED); -1 when you are dead and alone. */
  const pickTarget = (c: EncounterContext): number => {
    const party = Array.from({ length: opts.party }, (_, i) => i).filter((i) => i !== 0 || !c.world.player.dead);
    return party.length ? party[c.world.rng.int(party.length - 1)]! : -1;
  };
  const besideBoss = (c: EncounterContext, boss: NpcState): boolean =>
    !c.world.player.dead && c.world.inMeleeRange(area(boss.tile, BOSS_SIZE), area(c.world.player.tile, 1));

  const bossAttack = (c: EncounterContext, boss: NpcState, form: Style, who: number): void => {
    const p = c.world.player;
    const tile = who === 0 ? p.tile : s.mates[who - 1]!;
    const centre = T(boss.tile.x + 2, boss.tile.y + 2);
    c.faceTile(boss, tile);
    c.playSeq(refOf(boss), ATTACK_SEQ[form]);
    s.log.push({ tick: c.now, what: 'boss-attack', style: form, target: who });
    const label = `Nylocas Vasilias ${form}`;
    let delay = 0;
    if (form !== 'melee') {
      const f = form === 'magic' ? BOSS_MAGIC_FLIGHT : BOSS_RANGED_FLIGHT;
      const spot = form === 'magic' ? SPOT.bossMagic : SPOT.bossRanged;
      // Flight length counts from the centre tile, not the footprint (nylocas.md 5).
      const endCycle = f.start + f.perTile * Math.max(1, cheb(centre, tile));
      delay = bossHitDelay(endCycle);
      const flight = { spotAnimId: spot, source: refOf(boss), sourceTile: centre, startCycle: f.start, endCycle, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress };
      if (who === 0) c.projectile({ ...flight, target: PLAYER });
      else c.projectileToTile({ ...flight, targetTile: tile });
    }
    if (who !== 0) return;
    const hit: HitSpec = {
      source: refOf(boss), target: PLAYER, style: form, meleeType: 'stab', maxHit: BOSS_MAX, prayerTick: c.now + delay, applyTick: c.now + delay,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label, ...(form === 'melee' ? {} : { prayed: { minHit: 0, maxHit: BOSS_PRAYED_MAX } }),
    };
    c.queueHit(hit);
  };

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead || s.phase !== 'boss' || !s.bossForm || s.bossForm === 'spawning') return;
      if (c.now === s.nextForm) {
        const others = STYLES.filter((x) => x !== s.bossForm);
        const next = others[c.world.rng.int(1)]!;
        s.bossForm = next;
        const f = bossForm(next, n.maxHp);
        c.transformNpc(n, { npcId: f.npcId, standSeq: f.standSeq, walkSeq: f.walkSeq });
        s.log.push({ tick: c.now, what: 'form', style: next });
        s.nextForm = c.now + FORM_EVERY;
        // A hit on the boss this tick (a teammate's, before the npcs act, or yours in modifyIncoming) brings it to +2.
        s.changeTick = c.now;
        s.meleeTarget = -1;
        s.nextAttack = c.now + (s.bossHitTick === c.now ? AFTER_CHANGE_HIT : AFTER_CHANGE);
        return;
      }
      const form = s.bossForm;
      if (form === 'melee') {
        // The melee form walks to its target until it stands beside it (nylocas.md 5); teammates are always in reach.
        if (s.meleeTarget < 0 && c.now >= s.nextAttack) s.meleeTarget = pickTarget(c);
        if (s.meleeTarget === 0 && c.world.player.dead) s.meleeTarget = -1;
        if (s.meleeTarget === 0 && !besideBoss(c, n)) {
          c.stepToward(n, c.world.player.tile);
          return;
        }
      }
      if (c.now >= s.nextAttack) {
        const who = form === 'melee' ? s.meleeTarget : pickTarget(c);
        s.meleeTarget = -1;
        if (who < 0) return;
        bossAttack(c, n, form, who);
        s.nextAttack = c.now + BOSS_ATTACK_SPEED;
      }
    },
    modifyIncoming(n, hit: IncomingHit, c) {
      if (hit.source.kind === 'player') {
        s.bossHitTick = c.now;
        if (c.now === s.changeTick) s.nextAttack = Math.min(s.nextAttack, c.now + AFTER_CHANGE_HIT);
      }
      if (hit.source.kind !== 'player' || !s.bossForm || s.bossForm === 'spawning' || hit.style === s.bossForm) return hit.damage;
      // Wrong style: the damage comes back on the attacker and heals the boss [W].
      if (hit.damage > 0) {
        c.heal(n, hit.damage, true);
        c.queueHit({ source: refOf(n), target: PLAYER, style: 'typeless', minHit: hit.damage, maxHit: hit.damage, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Nylocas Vasilias reflect' });
      }
      s.log.push({ tick: c.now, what: 'reflect', style: hit.style, target: hit.damage });
      return 0;
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      s.phase = 'dead';
      c.playSeq(refOf(n), DEATH_SEQ[s.bossForm === 'spawning' || !s.bossForm ? 'melee' : s.bossForm]);
      at(c.now + BOSS_DESPAWN, (cc) => cc.despawnNpc(n));
    },
  };

  const spawnBoss = (c: EncounterContext): void => {
    s.phase = 'boss';
    s.bossForm = 'spawning';
    const hp = BOSS_HP[pi]!;
    s.boss = c.spawnNpc({ ...bossForm('spawning', hp), tile: BOSS_TILE, orientation: 0 });
    c.playSeq(refOf(s.boss), SPAWN_SEQ);
    s.log.push({ tick: c.now, what: 'boss-spawn' });
    at(c.now + BOSS_DROP, (cc) => {
      const b = s.boss!;
      const f = bossForm('melee', b.maxHp);
      cc.transformNpc(b, { npcId: f.npcId, standSeq: f.standSeq, walkSeq: f.walkSeq, attackable: true });
      s.bossForm = 'melee';
      s.nextAttack = cc.now + BOSS_FIRST_ATTACK;
      s.nextForm = cc.now + FIRST_FORM_CHANGE;
      cc.setTarget(b, PLAYER);
      s.log.push({ tick: cc.now, what: 'form', style: 'melee' });
    });
  };

  // ---- teammates (nylocas.md 7, UNVERIFIED) ----

  const teamTick = (c: EncounterContext): void => {
    if (!opts.teamDamage) return;
    s.roles.forEach((roles, i) => {
      if (s.phase === 'waves' && c.now % TEAM_HIT.nyloEvery === 0) {
        const pool = live().filter((ny) => !ny.lane || ny.laneLeft === 0).filter((ny) => roles.includes(ny.style) && inRoom(ny.npc.tile));
        if (!pool.length) return;
        const mate = s.mates[i] ?? PLAYER_START;
        pool.sort((a, b) => cheb(mate, a.npc.tile) - cheb(mate, b.npc.tile) || a.npc.index - b.npc.index);
        c.damageNpc(pool[0]!.npc, c.world.rng.int(TEAM_HIT.nyloMax), TEAMMATE);
      } else if (s.phase === 'boss' && c.now % TEAM_HIT.bossEvery === 0 && s.boss && !s.boss.dead && s.bossForm && s.bossForm !== 'spawning') {
        s.bossHitTick = c.now;
        c.damageNpc(s.boss, c.world.rng.int(TEAM_HIT.bossMax), TEAMMATE);
      }
    });
  };

  const clearNylos = (c: EncounterContext): void => {
    for (const ny of s.nylos) {
      if (ny.ended < 0) ny.ended = c.now;
      remove(c, ny);
    }
    schedule.length = 0;
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((x) => x.tick <= c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      if (s.phase === 'waves') {
        if (s.wave < WAVES.length && c.now >= s.nextDue && (c.now - s.nextDue) % STALL_RECHECK === 0) {
          // A due wave waits while the cap is reached [W]: counted are nylos still in the room, dying ones included.
          const present = s.nylos.filter((ny) => !ny.gone).length;
          if (present < capFor(s.wave + 1)) spawnWave(c);
        }
        if (s.wave >= WAVES.length && s.nylos.every((ny) => ny.gone)) {
          s.phase = 'interlude';
          s.bossAt = (s.lastGone >= 0 ? s.lastGone : c.now) + BOSS_AFTER_LAST;
        }
      }
      if (s.phase === 'interlude' && c.now >= s.bossAt) spawnBoss(c);
      teamTick(c);
    },
    controller: (n) => (byIndex.has(n.index) ? nyloController : s.boss && n.index === s.boss.index ? bossController : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.phase === 'dead' ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start' || id === 'wave16' || id === 'wave21') {
        clearNylos(c);
        if (s.boss) { c.despawnNpc(s.boss); s.boss = null; }
        s.phase = 'waves';
        s.wave = id === 'wave16' ? 15 : id === 'wave21' ? 20 : 0;
        s.nextDue = c.now + 1;
        c.placePlayer(PLAYER_START);
      } else if (id === 'boss') {
        clearNylos(c);
        s.wave = WAVES.length;
        s.phase = 'interlude';
        s.bossAt = c.now + 1;
        c.placePlayer(PLAYER_START);
      }
    },
  };
}
