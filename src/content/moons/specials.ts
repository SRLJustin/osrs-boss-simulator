// The six Moons of Peril specials (docs/bosses/moons.md 4-6). Each starts on its anchor tick (data.ts CYCLE) and
// schedules the rest; the fight lights the next block's glyph on its own.

import type { EncounterContext, InputPacket, NpcController, NpcState, Tile } from '../../shared';
import {
  BRAZIERS, CLONES, CLONE_DIRS, CYCLE, FREEZE, GLYPHS_BEFORE_FULL, GLYPHS_BEFORE_NEW, ICE_BLOCKS, ICE_SHATTER_MAX, ICE_WAVES, JAGUAR, JAGUARS, LOC, MESSAGES,
  NPC, RAIN, RAYS, SEQ, SPOT, STORM, STORMS, angleOf, at, cloneSpawn, iceSpawn, jaguarSpawn, shieldSpawn, stormSpawn, type Offset,
} from './data';
import { PLAYER, refOf, type Core } from './fight';

/** Run `fn` on the absolute tick `tick` (now = at once). */
function on(core: Core, c: EncounterContext, tick: number, fn: (c: EncounterContext) => void): void {
  if (tick <= c.now) fn(c);
  else core.later(c, tick - c.now, fn);
}

const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const inBox = (p: Tile, sw: Tile, w: number, h: number): boolean => p.x >= sw.x && p.x < sw.x + w && p.y >= sw.y && p.y < sw.y + h;
const pick = <V>(c: EncounterContext, list: readonly V[]): V => list[c.world.rng.int(list.length - 1)]!;

export function startNewMoon(core: Core, c: EncounterContext): void {
  if (core.m.id === 'blood') jaguars(core, c);
  else if (core.m.id === 'blue') frostStorm(core, c);
  else searingRays(core, c);
}

export function startFullMoon(core: Core, c: EncounterContext): void {
  if (core.m.id === 'blood') bloodRain(core, c);
  else if (core.m.id === 'blue') weaponFreeze(core, c);
  else clones(core, c);
}

// ---- Blood Moon ----

/** The 7x7 ring round the boss the jaguar pools cover (B t24516: x -1..5, y -1..5, border only). */
export function jaguarPoolTiles(core: Core): Tile[] {
  const out: Tile[] = [];
  for (let dx = -1; dx <= 5; dx++) for (let dy = -1; dy <= 5; dy++) if (dx === -1 || dx === 5 || dy === -1 || dy === 5) out.push(at(core.m, [dx, dy]));
  return out;
}

/** The 2x2 two tiles deep in front of a jaguar: the glyph it sits behind. */
export function jaguarFront(core: Core, [off, dir]: readonly [Offset, Offset]): Tile {
  const [dx, dy] = off;
  return at(core.m, [dx + (dir[0] < 0 ? -2 : dir[0] > 0 ? 2 : 0), dy + (dir[1] < 0 ? -2 : dir[1] > 0 ? 2 : 0)]);
}

function jaguars(core: Core, c: EncounterContext): void {
  const { s, m } = core;
  const j = c.now + JAGUAR.spawnBefore;
  // Their glyph: one of the six normal-phase sigils (A t21 (3, 5), B t24511 (5, 0), A t1232 (-2, 0)).
  core.setGlyph(c, pick(c, [...GLYPHS_BEFORE_NEW, ...GLYPHS_BEFORE_FULL]), j + 1);
  let healed = 0;
  const ctl: NpcController = {
    tick() {},
    modifyIncoming(n, hit, c1) {
      if (hit.source.kind !== 'player' || hit.damage <= 0) return hit.damage;
      const heal = Math.min(JAGUAR.healCap - healed, Math.max(1, Math.floor(hit.damage / JAGUAR.healDiv)));
      if (heal > 0) {
        healed += heal;
        c1.healPlayer(heal, true);
      } else c1.message(MESSAGES.noBlood);
      return Math.min(hit.damage, n.hp - 1);
    },
  };
  const cats: NpcState[] = JAGUARS.map(([off, dir]) => {
    const npc = core.spawn(c, jaguarSpawn(at(m, off), angleOf(dir)), ctl);
    c.playSeq(refOf(npc), SEQ.jaguarSpawn);
    return npc;
  });
  const fronts = JAGUARS.map((jg) => jaguarFront(core, jg));
  on(core, c, j, (c1) => {
    c1.message(MESSAGES.jaguar);
    core.hurt(c1, 'Blood Moon drain', JAGUAR.drain, JAGUAR.drain, c1.now);
    core.note(c1, 'jaguars');
  });
  for (let k = 0; k < JAGUAR.bossSeqs; k++) on(core, c, j + k * JAGUAR.bossSeqEvery, (c1) => c1.playSeq(refOf(s.boss), SEQ.blood.magic, 30));
  const ring = jaguarPoolTiles(core);
  for (let k = 0; k < JAGUAR.poolSets; k++) {
    on(core, c, j + JAGUAR.poolFirst + k * JAGUAR.poolEvery, (c1) => {
      for (const t of ring) core.addLoc(c1, LOC.bloodPool, t, 10, 0, JAGUAR.poolLife);
      const hitAt = c1.now + JAGUAR.poolHitAge;
      core.hurt(c1, 'Blood pool', 1, JAGUAR.poolMax, hitAt, () => !ring.some((t) => sameTile(t, c1.world.player.tile)));
    });
  }
  for (let k = 0; k < JAGUAR.attacks; k++) {
    on(core, c, j + JAGUAR.attackFirst + k * JAGUAR.attackEvery, (c1) => {
      for (const n of cats) c1.playSeq(refOf(n), SEQ.jaguarMelee);
      core.hurt(c1, 'Blood jaguar', 1, JAGUAR.attackMax, c1.now + JAGUAR.attackDelay, () => !fronts.some((f) => inBox(c1.world.player.tile, f, 2, 2)));
      core.note(c1, 'jaguar attack');
    });
  }
  on(core, c, j + JAGUAR.glyphEnd, (c1) => core.setGlyph(c1, null, 0));
  on(core, c, j + JAGUAR.death, (c1) => {
    for (const n of cats) {
      c1.setNpcAttackable(n, false);
      c1.playSeq(refOf(n), SEQ.jaguarDeath);
    }
  });
  on(core, c, j + JAGUAR.despawn, (c1) => cats.forEach((n) => core.despawn(c1, n)));
}

/** The 15x15 square round the boss the rain falls on (A t1170-1189). */
export function rainTiles(core: Core): Tile[] {
  const out: Tile[] = [];
  for (let dx = RAIN.area.min; dx <= RAIN.area.max; dx++) for (let dy = RAIN.area.min; dy <= RAIN.area.max; dy++) out.push(at(core.m, [dx, dy]));
  return out;
}

function bloodRain(core: Core, c: EncounterContext): void {
  const { s, m } = core;
  const r = c.now + RAIN.startBefore;
  const area = rainTiles(core);
  core.setGlyph(c, null, 0);
  c.playSeq(refOf(s.boss), SEQ.blood.magic);
  c.placePlayer(pick(c, area));
  c.spotAnim(PLAYER, SPOT.stunned, 124);
  on(core, c, r - RAIN.fireBefore, (c1) => {
    for (let d = RAIN.fireMin + 1; d < RAIN.fireMax; d++) {
      for (const x of [RAIN.fireMin, RAIN.fireMax]) core.addLoc(c1, LOC.bloodFire, at(m, [x, d]), 10, 0, RAIN.fireLife);
      for (const y of [RAIN.fireMin, RAIN.fireMax]) core.addLoc(c1, LOC.bloodFire, at(m, [d, y]), 10, 1, RAIN.fireLife);
    }
  });
  on(core, c, r, (c1) => {
    core.hideBoss(c1, SEQ.blood.disappear, RAIN.hideAfter);
    core.note(c1, 'rain');
  });
  RAIN.counts.forEach((n, i) => {
    if (n === 0) return;
    on(core, c, r + RAIN.firstPool + i, (c1) => {
      const free = [...area];
      const set: Tile[] = [];
      for (let k = 0; k < n && free.length > 0; k++) set.push(free.splice(c1.world.rng.int(free.length - 1), 1)[0]!);
      for (const t of set) core.addLoc(c1, LOC.bloodPool, t, 10, 0, RAIN.life);
      core.hurt(c1, 'Blood rain', 1, RAIN.max, c1.now + RAIN.hitAge, () => !set.some((t) => sameTile(t, c1.world.player.tile)));
    });
  });
  on(core, c, r + RAIN.appear, (c1) => core.showBoss(c1, SEQ.blood.appear));
}

// ---- Blue Moon ----

function frostStorm(core: Core, c: EncounterContext): void {
  const { s, m } = core;
  const st = c.now + STORM.fireBefore;
  core.setGlyph(c, null, 0);
  for (const y of STORM.fireRows) for (let x = STORM.fireMin; x <= STORM.fireMax; x++) core.addLoc(c, LOC.blueFire, at(m, [x, y]), 10, 1, STORM.fireLife);
  const braziers = BRAZIERS.map((off) => ({ sw: at(m, off), lit: true, near: 0 }));
  on(core, c, st, (c1) => {
    c1.playSeq(refOf(s.boss), SEQ.blue.magic);
    c1.spotAnim(refOf(s.boss), SPOT.blueMagic, 255, 30);
    c1.placePlayer(at(m, STORM.shove));
    c1.spotAnim(PLAYER, SPOT.stunned, 124);
    for (const b of braziers) {
      c1.projectileToTile({
        spotAnimId: SPOT.stormProj, source: { kind: 'npc', index: -1 }, sourceTile: at(m, [2, 2]), targetTile: { ...b.sw, x: b.sw.x + 1, y: b.sw.y + 1 },
        startCycle: 80, endCycle: 150, startHeight: 830, endHeight: 50, slope: 140, progress: 60,
      });
    }
    core.note(c1, 'storm');
  });
  for (const [dt, dx, dy, dir] of STORMS) {
    on(core, c, st + dt, (c1) => {
      const end = m.sw.y + (dir > 0 ? STORM.northEnd : STORM.southEnd);
      let gone = false;
      const ctl: NpcController = {
        tick(n, c2) {
          if (gone) return;
          if (n.tile.y === end) {
            gone = true;
            c2.playSeq(refOf(n), SEQ.stormDespawn);
            core.later(c2, 2, (c3) => core.despawn(c3, n));
            return;
          }
          c2.moveNpc(n, { ...n.tile, y: n.tile.y + dir }, 'walk');
        },
      };
      const npc = core.spawn(c1, stormSpawn(at(m, [dx, dy])), ctl);
      c1.playSeq(refOf(npc), SEQ.stormSpawn);
    });
  }
  on(core, c, st + STORM.unlit, () => braziers.forEach((b) => (b.lit = false)));
  for (let t = st + STORM.unlit; t < st + STORM.healFirst + STORM.healEvery * STORM.heals; t++) {
    on(core, c, t, (c1) => {
      const p = c1.world.player.tile;
      for (const b of braziers) {
        if (b.lit) continue;
        const beside = c1.world.distance({ ...b.sw, size: 3 }, { ...p, size: 1 }) <= 1 && !inBox(p, b.sw, 3, 3);
        b.near = beside ? b.near + 1 : 0;
        if (b.near < STORM.lightTicks) continue;
        b.lit = true;
        c1.message(MESSAGES.brazier);
        if (braziers.every((x) => x.lit)) {
          c1.message(MESSAGES.braziers);
          core.addStacks(c1, -core.s.stacks);
        }
      }
    });
  }
  for (let k = 0; k < STORM.heals; k++) {
    on(core, c, st + STORM.healFirst + k * STORM.healEvery, (c1) => {
      const unlit = braziers.filter((b) => !b.lit).length;
      core.healBoss(c1, unlit * STORM.healPer, 0);
      core.note(c1, `storm heal ${unlit * STORM.healPer}`);
    });
  }
}

function weaponFreeze(core: Core, c: EncounterContext): void {
  const { s, m } = core;
  const f = c.now + FREEZE.disappear;
  core.setGlyph(c, null, 0);
  const target = c.world.rng.int(ICE_BLOCKS.length - 1);
  let punched = 0;
  let broken = false;
  const blocks = ICE_BLOCKS.map((off, i) => {
    const ctl: NpcController = {
      tick() {},
      // The game takes the weapon and the player punches; here any hit on the target counts as one punch.
      modifyIncoming(n, hit, c1) {
        if (hit.source.kind !== 'player' || i !== target || broken) return 0;
        punched += FREEZE.punch;
        if (punched >= FREEZE.blockHp) {
          broken = true;
          c1.transformNpc(n, { npcId: NPC.crackedIce, name: 'Cracked ice', standSeq: SEQ.iceCrackedStand });
          c1.playSeq(refOf(n), SEQ.iceCracking);
          c1.setNpcAttackable(n, false);
          c1.message(MESSAGES.retrieve);
          core.note(c1, 'ice broken');
        }
        return Math.min(FREEZE.punch, n.hp - 1);
      },
    };
    const npc = core.spawn(c, iceSpawn(at(m, off)), ctl);
    // UNVERIFIED stand-in for the glow: only the target block has an Attack option.
    if (i !== target) c.setNpcAttackable(npc, false);
    return npc;
  });
  on(core, c, c.now + FREEZE.message, (c1) => {
    c1.message(MESSAGES.freeze);
    c1.projectile({
      spotAnimId: SPOT.freezeProj, source: refOf(s.boss), sourceTile: at(m, [2, 2]), target: PLAYER,
      startCycle: 0, endCycle: 90, startHeight: 70, endHeight: 100, slope: 150, progress: 10,
    });
    c1.spotAnim(PLAYER, SPOT.freezeImpact, 0);
    core.note(c1, 'freeze');
  });
  on(core, c, f, (c1) => core.hideBoss(c1, SEQ.blue.disappear, 2));
  for (let k = 0; k < FREEZE.waves; k++) {
    on(core, c, c.now + FREEZE.waveFirst + k * FREEZE.waveEvery, (c1) => {
      const tiles = ICE_WAVES[k % ICE_WAVES.length]!.map((o) => at(m, o));
      for (const t of tiles) {
        c1.mapAnim(t, SPOT.iceSpawn, 0);
        c1.mapAnim(t, SPOT.iceIdle, 0, 30);
        c1.mapAnim(t, SPOT.iceShatter, 0, 90);
      }
      core.hurt(c1, 'Ice shards', 1, ICE_SHATTER_MAX, c1.now + FREEZE.shatterAfter, () => !tiles.some((t) => sameTile(t, c1.world.player.tile)));
    });
  }
  on(core, c, c.now + FREEZE.explode, (c1) => {
    for (const n of blocks) c1.playSeq(refOf(n), SEQ.iceExplode);
    if (!broken) core.hurt(c1, 'Frozen weapons', 1, FREEZE.failMax, c1.now);
    core.later(c1, 1, (c2) => blocks.forEach((n) => core.despawn(c2, n)));
  });
  // The boss appears 3 ticks after the next glyph (B t24266 / 24269).
  on(core, c, c.now + CYCLE.blue.fullMoon.toBlock + FREEZE.appearAfterGlyph, (c1) => core.showBoss(c1, SEQ.blue.appear));
}

// ---- Eclipse Moon ----

/** Behind the shield: within a tile of its 2x2 and farther from the boss's centre than it (UNVERIFIED rule). */
export function behindShield(core: Core, p: Tile, shield: Tile): boolean {
  const cx = core.m.sw.x + 2, cy = core.m.sw.y + 2;
  if (!inBox(p, { ...shield, x: shield.x - 1, y: shield.y - 1 }, 4, 4)) return false;
  const far = Math.max(Math.abs(p.x - cx), Math.abs(p.y - cy));
  const sh = Math.max(Math.abs(shield.x + 0.5 - cx), Math.abs(shield.y + 0.5 - cy));
  return far > sh;
}

function searingRays(core: Core, c: EncounterContext): void {
  const { s, m } = core;
  const y = c.now;
  core.setGlyph(c, null, 0);
  c.playSeq(refOf(s.boss), SEQ.eclipse.magic);
  const shield = core.spawn(c, shieldSpawn(at(m, RAYS.shieldStart)));
  c.playSeq(refOf(shield), SEQ.shieldSpawn);
  core.note(c, 'rays');
  on(core, c, y + RAYS.shoveAt, (c1) => {
    c1.placePlayer(at(m, RAYS.shove));
    c1.spotAnim(PLAYER, SPOT.stunned, 124);
  });
  for (const [t0, [dx, dy]] of RAYS.legs) {
    for (let k = 0; k < RAYS.legSteps; k++) on(core, c, y + t0 + k, (c1) => c1.moveNpc(shield, { ...shield.tile, x: shield.tile.x + dx, y: shield.tile.y + dy }, 'walk'));
  }
  for (let k = 0; k < RAYS.count; k++) {
    on(core, c, y + RAYS.first + k * RAYS.every, (c1) => {
      c1.playSeq(refOf(s.boss), SEQ.eclipse.rays);
      c1.spotAnim(refOf(s.boss), SPOT.eclipseMagic, 0, 5);
      const land = c1.now + RAYS.hitAfter;
      const exposed = (): boolean => !behindShield(core, c1.world.player.tile, shield.tile);
      core.hurt(c1, 'Searing ray', 1, RAYS.max, land, () => !exposed());
      core.later(c1, 1, (c2) => {
        if (!exposed()) return;
        c2.projectile({
          spotAnimId: SPOT.rayProj, source: refOf(s.boss), sourceTile: at(m, [2, 2]), target: PLAYER,
          startCycle: 20, endCycle: 60, startHeight: 610, endHeight: 70, slope: 127, progress: 200,
        });
      });
    });
  }
  on(core, c, y + RAYS.shieldEnd, (c1) => c1.playSeq(refOf(shield), SEQ.shieldDespawn));
  on(core, c, y + RAYS.shieldEnd + 2, (c1) => core.despawn(c1, shield));
}

/** 8-way step from a to b (sign of each axis). */
const dirOf = (a: Tile, b: { x: number; y: number }): Offset => [Math.sign(b.x - a.x), Math.sign(b.y - a.y)];

function clones(core: Core, c: EncounterContext): void {
  const { s, m } = core;
  const x = c.now + CLONES.disappear;
  // The root and the clones' facing hook last until the next block's glyph.
  const end = c.now + CYCLE.eclipse.fullMoon.toBlock;
  core.setGlyph(c, null, 0);
  c.playSeq(refOf(s.boss), SEQ.eclipse.magic);
  /** The direction the player last clicked toward while rooted; null = never. */
  let facing: Offset | null = null;
  const centre = at(m, CLONES.shove);
  core.packet = (p: InputPacket) => {
    if (p.kind === 'walk') {
      const d = dirOf(centre, p);
      if (d[0] !== 0 || d[1] !== 0) facing = d;
    }
    return false;
  };
  on(core, c, c.now + CLONES.shoveAt, (c1) => {
    c1.placePlayer(centre);
    c1.spotAnim(PLAYER, SPOT.stunned, 124);
    c1.holdPlayer(end - 1, false);
  });
  on(core, c, x, (c1) => {
    core.hideBoss(c1, SEQ.eclipse.disappear, 2);
    core.note(c1, 'clones');
  });
  for (let cy = 0; cy < CLONES.cycles; cy++) {
    on(core, c, x + CLONES.first + cy * CLONES.cycleEvery, (c1) => {
      const dirs = [...CLONE_DIRS];
      for (let i = 0; i < CLONES.perCycle; i++) {
        const dir = dirs.splice(c1.world.rng.int(dirs.length - 1), 1)[0]!;
        on(core, c1, c1.now + i * CLONES.between, (c2) => clone(core, c2, centre, dir, () => facing));
      }
    });
  }
  on(core, c, end, (c1) => {
    core.packet = null;
    c1.holdPlayer(c1.now - 1, false);
  });
  on(core, c, end + 1, (c1) => core.showBoss(c1, SEQ.eclipse.appear));
}

function clone(core: Core, c: EncounterContext, centre: Tile, dir: Offset, facing: () => Offset | null): void {
  const { s } = core;
  const sw = { ...centre, x: centre.x + dir[0] - 2, y: centre.y + dir[1] - 2 };
  const npc = core.spawn(c, cloneSpawn(sw));
  c.playSeq(refOf(npc), SEQ.eclipse.spawn);
  c.face(npc, PLAYER);
  const want: Offset = [Math.sign(dir[0]), Math.sign(dir[1])];
  on(core, c, c.now + CLONES.melee, (c1) => {
    c1.playSeq(refOf(npc), SEQ.eclipse.melee);
    const f = facing();
    const parried = !!f && f[0] === want[0] && f[1] === want[1];
    core.note(c1, parried ? 'parry' : 'unprepared');
    if (parried) {
      core.hurt(c1, 'Eclipse clone', 0, 0, c1.now + 1);
      const dmg = core.rand(c1, 0, CLONES.parryMax);
      core.later(c1, 1, (c2) => {
        if (!s.boss.dead) c2.damageNpc(s.boss, Math.min(dmg, s.boss.hp), PLAYER);
      });
    } else {
      c1.message(MESSAGES.unprepared);
      core.hurt(c1, 'Eclipse clone', 1, CLONES.max, c1.now + 1);
    }
  });
  on(core, c, c.now + CLONES.vanish, (c1) => c1.playSeq(refOf(npc), SEQ.eclipse.disappear));
  on(core, c, c.now + CLONES.despawn, (c1) => core.despawn(c1, npc));
}
