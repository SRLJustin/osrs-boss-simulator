// The running sandbox fight: a lineup of monsters on the Fight Caves floor. Each monster has one behaviour: walk
// to its target, attack with whichever of its attacks reaches, wait its speed (docs/bosses/sandbox.md 3).

import {
  Collision, type ActorRef, type Area, type EncounterContext, type EncounterInstance, type NpcController, type NpcState, type Tile,
} from '../../shared';
import {
  COUNTDOWN_TICKS, DESPAWN_AFTER_DEATH, JAD_MAGIC, JAD_PROJ, JAD_RANGED_HIT, MAX_MONSTERS, MIXED, PLAYER_START, SCAN, SET_PROJ, SPOT,
  jadMagicDelay, monsterOf, setHitDelay, spawnOf, type AttackDef, type MonsterDef,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const areaOf = (n: NpcState): Area => ({ ...n.tile, size: n.spawn.size });
const centreOf = (n: NpcState): Tile => ({ x: n.tile.x + Math.floor(n.spawn.size / 2), y: n.tile.y + Math.floor(n.spawn.size / 2), plane: n.tile.plane });
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** What a monster is aiming at: the player or another monster. */
interface Target {
  readonly ref: ActorRef;
  readonly area: Area;
  readonly npc?: NpcState;
}

interface Rec {
  readonly def: MonsterDef;
  nextAttack: number;
  deathTick: number;
}

export interface SandboxOptions {
  readonly monster: string;
  readonly count: number;
  readonly ffa: boolean;
  readonly hitPlayer: boolean;
  readonly attacks: boolean;
  readonly hp: number | undefined;
}

export function readOptions(o: Readonly<Record<string, boolean | string>>): SandboxOptions {
  const num = (v: boolean | string | undefined): number | undefined => {
    const n = typeof v === 'string' ? Number(v) : NaN;
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  return {
    monster: typeof o.monster === 'string' && (monsterOf(o.monster) || o.monster === 'Mixed') ? o.monster : 'Combat dummy',
    count: Math.min(MAX_MONSTERS, num(o.count) ?? 1),
    ffa: o.mode === 'Free for all',
    hitPlayer: o.hitPlayer !== false,
    attacks: o.attacks !== false,
    hp: num(o.hp),
  };
}

export function createFight(ctx: EncounterContext): EncounterInstance {
  const opt = readOptions(ctx.options);
  const startTick = ctx.now;
  const recs = new Map<number, Rec>();
  const timers: { tick: number; run: (c: EncounterContext) => void }[] = [];
  let spawned = 0;
  ctx.placePlayer(PLAYER_START);

  const later = (c: EncounterContext, tick: number, run: (c: EncounterContext) => void): void => {
    if (tick <= c.now) run(c);
    else timers.push({ tick, run });
  };

  const walkable = (c: EncounterContext, x: number, y: number, size: number, plane: number): boolean => {
    for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) {
      if ((c.world.collision.flags(x + dx, y + dy, plane) & Collision.BlockMovementFull) !== 0) return false;
    }
    return true;
  };

  /** Nearest free anchor to the arena centre: walkable, a tile clear of every live monster, away from the player. */
  const findSpot = (c: EncounterContext, size: number): Tile | undefined => {
    const live = c.world.npcs.filter((n) => !n.dead);
    const p = c.world.player.tile;
    let best: Tile | undefined;
    let bestD = Infinity;
    for (let x = SCAN.x0; x <= SCAN.x1; x++) {
      for (let y = SCAN.y0; y <= SCAN.y1; y++) {
        if (!walkable(c, x, y, size, 0)) continue;
        const free = live.every((n) => x > n.tile.x + n.spawn.size || n.tile.x > x + size || y > n.tile.y + n.spawn.size || n.tile.y > y + size);
        if (!free || c.world.distance({ x, y, plane: 0, size }, { ...p, size: 1 }) < SCAN.minFromPlayer) continue;
        const d = cheb({ x, y, plane: 0 }, SCAN.centre) + (x + y) * 1e-4;
        if (d < bestD) { bestD = d; best = { x, y, plane: 0 }; }
      }
    }
    return best;
  };

  const pickDef = (): MonsterDef =>
    opt.monster === 'Mixed' ? MIXED[spawned % MIXED.length]! : monsterOf(opt.monster)!;

  const addMonster = (c: EncounterContext): NpcState | undefined => {
    if (c.world.npcs.filter((n) => !n.dead).length >= MAX_MONSTERS) return undefined;
    const def = pickDef();
    const tile = findSpot(c, def.size);
    if (!tile) return undefined;
    spawned++;
    const npc = c.spawnNpc({ ...spawnOf(def, tile, opt.hp), orientation: 0 });
    recs.set(npc.index, { def, nextAttack: startTick + COUNTDOWN_TICKS + def.firstAttack, deathTick: -1 });
    if (!opt.ffa) c.setTarget(npc, PLAYER);
    c.face(npc, PLAYER);
    return npc;
  };

  for (let i = 0; i < opt.count; i++) addMonster(ctx);

  /** Versus: the player. Free for all: the nearest other monster, or the player when allowed and nearer. */
  const targetOf = (n: NpcState, c: EncounterContext): Target | undefined => {
    const p = c.world.player;
    const player: Target | undefined = p.dead ? undefined : { ref: PLAYER, area: { ...p.tile, size: 1 } };
    if (!opt.ffa) return player;
    const me = areaOf(n);
    let best: Target | undefined = opt.hitPlayer ? player : undefined;
    let bestD = best ? c.world.distance(me, best.area) : Infinity;
    for (const o of c.world.npcs) {
      if (o === n || o.dead || !recs.has(o.index)) continue;
      const d = c.world.distance(me, areaOf(o));
      if (d < bestD) { bestD = d; best = { ref: refOf(o), area: areaOf(o), npc: o }; }
    }
    return best;
  };

  /** Npc-on-npc roll: the OSRS max-roll formula, bonuses of the attacker 0, the defender's defence bonus of the style. */
  const roll = (a: NpcState, d: NpcState, atk: AttackDef, c: EncounterContext): number => {
    const k = a.spawn.combat;
    const level = atk.style === 'melee' ? k.attack : atk.style === 'ranged' ? k.ranged : k.magic;
    const bonus = d.spawn.combat.defenceBonus;
    const defBonus = atk.style === 'melee' ? bonus[atk.meleeType ?? 'stab'] : bonus[atk.style];
    const defLevel = atk.style === 'magic' ? d.spawn.combat.magic : d.defence;
    const attRoll = (level + 9) * 64;
    const defRoll = (defLevel + 9) * (defBonus + 64);
    const chance = attRoll > defRoll ? 1 - (defRoll + 2) / (2 * (attRoll + 1)) : attRoll / (2 * (defRoll + 1));
    if (c.world.rng.int(9999) >= Math.floor(chance * 10000)) return 0;
    return c.world.rng.int(atk.maxHit);
  };

  const strike = (n: NpcState, def: MonsterDef, atk: AttackDef, tgt: Target, launch: number, apply: number, c: EncounterContext): void => {
    if (tgt.npc) {
      const victim = tgt.npc;
      later(c, apply, (cc) => {
        if (victim.dead || n.dead) return;
        cc.damageNpc(victim, roll(n, victim, atk, cc), refOf(n));
      });
      return;
    }
    c.queueHit({
      source: refOf(n), target: tgt.ref, style: atk.style, ...(atk.style === 'melee' ? { meleeType: atk.meleeType ?? 'stab' } : {}), maxHit: atk.maxHit,
      prayerTick: launch, applyTick: apply, accuracy: 'roll', blockedByPrayer: true, capped: true, label: `${def.name} ${atk.style}`,
    });
  };

  /** The launch of a ranged / magic attack: projectile, impact and the hit (jad.md 2-3, zuk.md 6.3). */
  const launch = (n: NpcState, def: MonsterDef, atk: AttackDef, tgt: Target, c: EncounterContext): void => {
    if (n.dead) return;
    const tgtNow = tgt.npc ? (tgt.npc.dead ? undefined : { ...tgt, area: areaOf(tgt.npc) }) : c.world.player.dead ? undefined : { ...tgt, area: { ...c.world.player.tile, size: 1 } };
    if (!tgtNow) return;
    const to: Tile = { x: tgtNow.area.x + Math.floor(tgtNow.area.size / 2), y: tgtNow.area.y + Math.floor(tgtNow.area.size / 2), plane: 0 };
    const from = centreOf(n);
    const d = cheb(from, to);
    if (def.key === 'TzTok-Jad') {
      if (atk.style === 'magic') {
        c.spotAnim(refOf(n), SPOT.jadLaunch, JAD_PROJ.startHeight);
        for (const pr of JAD_MAGIC) c.projectile({ spotAnimId: pr.id, source: refOf(n), sourceTile: from, target: tgtNow.ref, startCycle: pr.start, endCycle: pr.endBase + 8 * d, ...JAD_PROJ });
        c.spotAnim(tgtNow.ref, SPOT.impact, 0, 2 + 8 * d);
        strike(n, def, atk, tgtNow, c.now, c.now + jadMagicDelay(d), c);
      } else {
        c.mapAnim(to, SPOT.rockSmash, 92);
        c.spotAnim(tgtNow.ref, SPOT.impact, 0, 60);
        strike(n, def, atk, tgtNow, c.now, c.now + JAD_RANGED_HIT - def.windup, c);
      }
      return;
    }
    const pr = SET_PROJ;
    if (atk.projectile !== undefined) {
      c.projectile({
        spotAnimId: atk.projectile, source: refOf(n), sourceTile: from, target: tgtNow.ref, startCycle: pr.start, endCycle: pr.endBase + pr.perTile * d,
        startHeight: pr.startHeight, endHeight: pr.endHeight, slope: pr.slope, progress: pr.progress,
      });
    }
    strike(n, def, atk, tgtNow, c.now, c.now + setHitDelay(d), c);
  };

  const meleeReach = (def: MonsterDef, c: EncounterContext, me: Area, to: Area): boolean =>
    def.meleeDiagonal ? c.world.distance(me, to) === 1 : c.world.inMeleeRange(me, to);

  const controllerOf = (rec: Rec): NpcController => ({
    tick(n, c) {
      const def = rec.def;
      if (n.dead) {
        if (c.now === rec.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      if (!opt.attacks || def.attacks.length === 0 || c.now < startTick + COUNTDOWN_TICKS) return;
      const tgt = targetOf(n, c);
      if (!tgt) return;
      const me = areaOf(n);
      const hasMelee = def.attacks.some((a) => a.style === 'melee');
      const distant = def.attacks.filter((a) => a.style !== 'melee');
      const reach = hasMelee && meleeReach(def, c, me, tgt.area);
      const d = c.world.distance(me, tgt.area);
      const canRange = distant.length > 0 && d > 0 && d <= def.range && c.world.collision.hasLineOfSight(me, tgt.area);
      if (!reach && !canRange) {
        c.stepToward(n, { x: tgt.area.x, y: tgt.area.y, plane: tgt.area.plane });
        return;
      }
      c.face(n, tgt.ref);
      if (c.now < rec.nextAttack) return;
      const melee = reach && (distant.length === 0 || c.world.rng.int(99) < def.meleeChance);
      const pool = melee ? def.attacks.filter((a) => a.style === 'melee') : distant;
      const atk = pool[pool.length > 1 ? c.world.rng.int(pool.length - 1) : 0]!;
      c.playSeq(refOf(n), atk.seq);
      if (melee) {
        strike(n, def, atk, tgt, c.now, c.now, c);
        rec.nextAttack = c.now + def.meleeSpeed;
      } else {
        later(c, c.now + def.windup, (cc) => launch(n, def, atk, tgt, cc));
        rec.nextAttack = c.now + def.speed;
      }
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0 && rec.def.block >= 0) c.playSeq(refOf(n), rec.def.block);
    },
    onDeath(n, c) {
      rec.deathTick = c.now;
      if (rec.def.death >= 0) c.playSeq(refOf(n), rec.def.death);
    },
  });

  return {
    onTickStart(c) {
      for (let i = 0; i < timers.length;) {
        if (timers[i]!.tick <= c.now) timers.splice(i, 1)[0]!.run(c);
        else i++;
      }
    },
    controller: (n) => {
      const rec = recs.get(n.index);
      return rec ? controllerOf(rec) : undefined;
    },
    status: (c) => {
      if (c.world.player.dead) return 'lost';
      return recs.size > 0 && [...recs.keys()].every((i) => c.world.npc(i)?.dead !== false) ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'add') {
        const npc = addMonster(c);
        if (!npc) c.message('There is no room for another monster.');
      } else if (id === 'heal') {
        for (const n of c.world.npcs) if (!n.dead && recs.has(n.index)) c.setNpcHp(n, n.maxHp);
      }
    },
  };
}
