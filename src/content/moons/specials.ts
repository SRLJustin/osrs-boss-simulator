// The six Moons of Peril specials (docs/bosses/moons.md 4-6). Each starts on its anchor tick (data.ts CYCLE) and
// schedules the rest; the fight lights the next block's glyph on its own.

import type { EncounterContext, InputPacket, ItemStack, NpcController, NpcState, Tile } from '../../shared';
import {
  BRAZIERS, BRAZIER_ROT, CLONES, CLONE_DIRS, CYCLE, ECLIPSE_GLANCE, FREEZE, GLYPHS_BEFORE_FULL, GLYPHS_BEFORE_NEW, ICE_BLOCKS, ICE_SHAPES, ICE_SHATTER_MAX, JAGUAR, JAGUARS, LOC, MESSAGES,
  ICE_RING_ODDS, NPC, RAIN, RAYS, SELF_DAMAGE, SEQ, SOUND, SPOT, STORM, STORMS, angleOf, at, cloneSpawn, iceSpawn, jaguarSpawn, shieldSpawn, stormSpawn, type Offset,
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
/** Obj wearPos1 of the weapon slot (cache). */
const WEAPON_SLOT = 3;
/** Her self damage that scales with her hp (data.ts SELF_DAMAGE). */
const selfBy = (core: Core, c: EncounterContext, div: number, min = 0): void => core.selfHurt(c, Math.max(min, Math.floor(core.s.boss.hp / div)));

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
      for (const id of SOUND.pool) core.sound(c1, id);
      core.later(c1, 4, (c2) => SOUND.poolLate.forEach((id) => core.sound(c2, id)));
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
    core.sound(c1, SOUND.jaguarDeath);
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
  core.shove(c, pick(c, area));
  const centre = at(m, [2, 2]);
  c.soundAt(centre, SOUND.rainStart, 20, 25);
  const h = c.now;
  on(core, c, h + 3, (c1) => {
    for (const id of SOUND.rainOpen) c1.soundAt(centre, id, 20);
    c1.soundAt(centre, SOUND.rainOpen[0]!, 20, 255);
  });
  on(core, c, h + 17, (c1) => SOUND.rainClose.forEach((id) => c1.soundAt(centre, id, 20)));
  for (let t = h + 6; t <= h + 23; t++) on(core, c, t, (c1) => core.sound(c1, SOUND.rainTick));
  for (let k = 0; k < SELF_DAMAGE.rainTimes; k++) on(core, c, h + SELF_DAMAGE.rainFirst + k * SELF_DAMAGE.rainEvery, (c1) => selfBy(core, c1, SELF_DAMAGE.rainDiv));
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

export interface Brazier { readonly sw: Tile; readonly rotation: number; lit: boolean; lighting: boolean }

/** Show a brazier lit or unlit: the map's parent loc has no model, so its two forms are added over it. */
function setBrazier(c: EncounterContext, b: Brazier, lit: boolean): void {
  b.lit = lit;
  if (lit) b.lighting = false;
  c.addLoc({ id: lit ? LOC.brazierLit : LOC.brazierUnlit, tile: b.sw, shape: 10, rotation: b.rotation });
  c.setLocClickable({ id: LOC.brazierUnlit, tile: b.sw, rotation: b.rotation }, !lit);
}

/** Fight start: both braziers burning (A t151 varbit 0 before the storm). */
export function setupBraziers(core: Core, c: EncounterContext): void {
  core.braziers = BRAZIERS.map((off, i) => ({ sw: at(core.m, off), rotation: BRAZIER_ROT[i]!, lit: true, lighting: false }));
  for (const b of core.braziers) {
    c.removeLoc(b.sw, 10);
    setBrazier(c, b, true);
  }
}

export function relightBraziers(core: Core, c: EncounterContext): void {
  for (const b of core.braziers) if (!b.lit) setBrazier(c, b, true);
}

function frostStorm(core: Core, c: EncounterContext): void {
  const { s, m } = core;
  const st = c.now + STORM.fireBefore;
  core.setGlyph(c, null, 0);
  for (const y of STORM.fireRows) for (let x = STORM.fireMin; x <= STORM.fireMax; x++) core.addLoc(c, LOC.blueFire, at(m, [x, y]), 10, 1, STORM.fireLife);
  const braziers = core.braziers;
  /** Tick the player's forced walk ends (one storm touch at a time). */
  let walkUntil = -1;
  on(core, c, st, (c1) => {
    c1.playSeq(refOf(s.boss), SEQ.blue.magic);
    c1.spotAnim(refOf(s.boss), SPOT.blueMagic, 255, 30);
    core.shove(c1, at(m, STORM.shove));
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
      const touch = (n: NpcState, c2: EncounterContext): void => {
        const p = c2.world.player;
        if (p.dead || c2.now <= walkUntil || !sameTile(p.tile, n.tile)) return;
        // A storm on the player: a tick on, a hit with spotanim 502 and synth 520, and run turned off until the
        // player turns it back on (data.ts STORM).
        walkUntil = c2.now + STORM.walkTicks;
        core.hurt(c2, 'Winter storm', 1, STORM.hitMax, c2.now + 1);
        core.later(c2, 1, (c3) => {
          c3.spotAnim(PLAYER, SPOT.stormHit, 60);
          core.sound(c3, SOUND.stormHit, 20);
          c3.setPlayerRun(false);
        });
      };
      const ctl: NpcController = {
        tick(n, c2) {
          if (gone) return;
          // The player stepped onto it last tick, or it walks onto the player now.
          touch(n, c2);
          if (n.tile.y === end) {
            gone = true;
            c2.playSeq(refOf(n), SEQ.stormDespawn);
            core.later(c2, 2, (c3) => core.despawn(c3, n));
            return;
          }
          c2.moveNpc(n, { ...n.tile, y: n.tile.y + dir }, 'walk');
          touch(n, c2);
        },
      };
      const npc = core.spawn(c1, stormSpawn(at(m, [dx, dy])), ctl);
      c1.playSeq(refOf(npc), SEQ.stormSpawn);
      c1.soundAt(npc.tile, SOUND.stormSpawn, 10);
    });
  }
  on(core, c, st + STORM.unlit, (c1) => {
    for (const b of braziers) setBrazier(c1, b, false);
    core.sound(c1, SOUND.braziersOut);
  });
  const healEnd = st + STORM.healFirst + STORM.healEvery * (STORM.heals - 1);
  core.locOp = (loc, op, c1) => {
    const b = braziers.find((x) => sameTile(x.sw, loc.tile));
    if (!b || b.lit || b.lighting || op !== 1 || c1.now > healEnd) return;
    // Arrived beside it: the light seq and its sound next tick, lit the tick after (A t161 -> 162 -> 163).
    b.lighting = true;
    const from = c1.world.player.tile;
    core.later(c1, STORM.lightAfter - 1, (c2) => {
      if (!sameTile(c2.world.player.tile, from)) return void (b.lighting = false);
      c2.playSeq(PLAYER, SEQ.playerLight);
      core.sound(c2, SOUND.brazierLight);
    });
    core.later(c1, STORM.lightAfter, (c2) => {
      if (!b.lighting) return;
      b.lighting = false;
      // Moving off cancels it (UNVERIFIED: the recorded lights all stood still).
      if (!sameTile(c2.world.player.tile, from)) return;
      setBrazier(c2, b, true);
      c2.message(MESSAGES.brazier);
      if (braziers.every((x) => x.lit)) {
        c2.message(MESSAGES.braziers);
        core.addStacks(c2, -core.s.stacks);
      }
    });
  };
  on(core, c, healEnd + 1, (c1) => {
    core.locOp = null;
    for (const b of braziers) setBrazier(c1, b, true);
  });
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
  /** The weapon the freeze took (back on the break, the explosion or a cleanup). */
  let held: ItemStack | null = null;
  const giveBack = (c1: EncounterContext): void => {
    core.packet = null;
    if (held) c1.giveWorn(held, 'weapon');
    held = null;
  };
  const blocks = ICE_BLOCKS.map((off, i) => {
    const ctl: NpcController = {
      tick() {},
      // Every punch on the target deals 8 (B t24219-24235, 9 of 9); the other two take nothing.
      modifyIncoming(n, hit, c1) {
        if (hit.source.kind !== 'player' || i !== target || broken) return 0;
        punched += FREEZE.punch;
        core.sound(c1, SOUND.icePunch);
        if (punched >= FREEZE.blockHp) {
          broken = true;
          c1.transformNpc(n, { npcId: NPC.crackedIce, name: 'Cracked ice', standSeq: SEQ.iceCrackedStand });
          c1.playSeq(refOf(n), SEQ.iceCracking);
          c1.setNpcAttackable(n, false);
          core.sound(c1, SOUND.iceCrack);
          if (held) c1.message(MESSAGES.retrieve);
          giveBack(c1);
          core.note(c1, 'ice broken');
        }
        return Math.min(FREEZE.punch, n.hp - 1);
      },
    };
    const npc = core.spawn(c, iceSpawn(at(m, off)), ctl);
    c.soundAt(npc.tile, SOUND.iceSpawn, 10);
    // UNVERIFIED stand-in for the glow: only the target block has an Attack option.
    if (i !== target) c.setNpcAttackable(npc, false);
    return npc;
  });
  core.onCleanup.push(giveBack);
  on(core, c, c.now + FREEZE.message, (c1) => {
    // The weapon goes into the ice (A t250 worn inventory update with the line); no weapon: 3-15 instead (wiki).
    held = c1.takeWorn('weapon', 'away');
    if (held) {
      c1.message(MESSAGES.freeze);
      // No other weapon goes on until the block breaks (wiki Strategies).
      core.packet = (p, c2) => {
        if (p.kind !== 'inv') return false;
        const def = c2.assets.obj(p.obj);
        return def?.wearPos1 === WEAPON_SLOT && /^(Wield|Wear|Equip)$/.test(def.iops[p.op] ?? '');
      };
    } else {
      c1.message(MESSAGES.bareHands);
      core.hurt(c1, 'Frozen hands', FREEZE.bareMin, FREEZE.bareMax, c1.now);
    }
    c1.projectile({
      spotAnimId: SPOT.freezeProj, source: refOf(s.boss), sourceTile: at(m, [2, 2]), target: PLAYER,
      startCycle: 0, endCycle: 90, startHeight: 70, endHeight: 100, slope: 150, progress: 10,
    });
    c1.spotAnim(PLAYER, SPOT.freezeImpact, 0);
    core.sound(c1, SOUND.freeze);
    core.note(c1, 'freeze');
  });
  on(core, c, f, (c1) => core.hideBoss(c1, SEQ.blue.disappear, 2));
  for (let k = 0; k < FREEZE.waves; k++) {
    on(core, c, c.now + FREEZE.waveFirst + k * FREEZE.waveEvery, (c1) => {
      const tiles = blocks.flatMap((b) => {
        const shape = ICE_SHAPES[c1.world.rng.int(ICE_RING_ODDS[1] - 1) < ICE_RING_ODDS[0] ? 1 : 0]!;
        c1.soundAt(b.tile, SOUND.wave, 8);
        c1.soundAt(b.tile, SOUND.waveShatter, 8, 70);
        return shape.map(([dx, dy]) => ({ ...b.tile, x: b.tile.x + dx, y: b.tile.y + dy }));
      });
      for (const t of tiles) {
        c1.mapAnim(t, SPOT.iceSpawn, 0);
        c1.mapAnim(t, SPOT.iceIdle, 0, 30);
        c1.mapAnim(t, SPOT.iceShatter, 0, 90);
      }
      core.hurt(c1, 'Ice shards', 1, ICE_SHATTER_MAX, c1.now + FREEZE.shatterAfter, () => !tiles.some((t) => sameTile(t, c1.world.player.tile)));
      core.later(c1, FREEZE.shatterAfter, (c2) => selfBy(core, c2, SELF_DAMAGE.waveDiv, 1));
    });
  }
  on(core, c, c.now + FREEZE.explode, (c1) => {
    for (const n of blocks) c1.playSeq(refOf(n), SEQ.iceExplode);
    core.sound(c1, SOUND.iceExplode);
    if (!broken) core.hurt(c1, 'Frozen weapons', 1, FREEZE.failMax, c1.now);
    giveBack(c1);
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
  /** The shield's last step: its tick and the tile it left. */
  let moved: { tick: number; from: Tile } = { tick: -1, from: shield.tile };
  c.playSeq(refOf(shield), SEQ.shieldSpawn);
  c.soundAt(shield.tile, SOUND.shieldSpawn, 15);
  core.note(c, 'rays');
  on(core, c, y + RAYS.shoveAt, (c1) => core.shove(c1, at(m, RAYS.shove)));
  for (const [t0, [dx, dy]] of RAYS.legs) {
    for (let k = 0; k < RAYS.legSteps; k++) {
      on(core, c, y + t0 + k, (c1) => {
        moved = { tick: c1.now, from: { ...shield.tile } };
        c1.moveNpc(shield, { ...shield.tile, x: shield.tile.x + dx, y: shield.tile.y + dy }, 'walk');
      });
    }
  }
  for (let k = 0; k < RAYS.count; k++) {
    on(core, c, y + RAYS.first + k * RAYS.every, (c1) => {
      c1.playSeq(refOf(s.boss), SEQ.eclipse.rays);
      c1.spotAnim(refOf(s.boss), SPOT.eclipseMagic, 0, 5);
      core.sound(c1, SOUND.ray);
      core.later(c1, 1, (c2) => selfBy(core, c2, SELF_DAMAGE.rayDiv));
      const land = c1.now + RAYS.hitAfter;
      // Decided a tick on, with the projectile, the curse and the line; it lands on ray + 3 (B t25516 -> 25517 -> 25519).
      core.later(c1, 1, (c2) => {
        // Both as the last tick left them: the shield's step this tick (same tick task) comes after.
        if (behindShield(core, c2.world.player.tile, moved.tick === c2.now ? moved.from : shield.tile)) return;
        c2.projectile({
          spotAnimId: SPOT.rayProj, source: refOf(s.boss), sourceTile: at(m, [2, 2]), target: PLAYER,
          startCycle: 20, endCycle: 60, startHeight: 610, endHeight: 70, slope: 127, progress: 200,
        });
        c2.message(MESSAGES.eclipse);
        core.addStacks(c2, RAYS.stacks);
        core.hurt(c2, 'Searing ray', 1, RAYS.max, land);
      });
    });
  }
  on(core, c, y + RAYS.shieldEnd, (c1) => {
    c1.playSeq(refOf(shield), SEQ.shieldDespawn);
    c1.soundAt(shield.tile, SOUND.shieldGone, 15);
  });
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
    core.shove(c1, centre);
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
    core.sound(c1, SOUND.cloneSwing);
    core.later(c1, 1, (c2) => core.sound(c2, SOUND.cloneLand));
    core.selfHurt(c1, SELF_DAMAGE.clone);
    const f = facing();
    const parried = !!f && f[0] === want[0] && f[1] === want[1];
    core.note(c1, parried ? 'parry' : 'unprepared');
    if (parried) {
      core.hurt(c1, 'Eclipse clone', 0, 0, c1.now + 1);
      // The parry is the player's own swing at 100% accuracy (wiki Eclipse Moon), melee weapons only, landing with
      // the clone's hit (A t973 / 975 / 977); her clone-phase flat armour 4, a glance takes 8 (wiki Strategies).
      const max = core.meleeMax(c1);
      let dmg = max === null ? 0 : core.rand(c1, 0, max);
      if (dmg > 0 && c1.world.rng.int(ECLIPSE_GLANCE.fullAt - 1) < s.stacks) {
        c1.message(MESSAGES.glance);
        dmg = Math.max(0, dmg - CLONES.glanceCut);
      }
      dmg = Math.max(0, dmg - CLONES.flatArmour);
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
