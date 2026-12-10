// Hespori on the real engine over its cave floor (docs/bosses/hespori.md): each number of data.ts pinned, a full kill
// with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, DESPAWN_AFTER_DEATH, ENTANGLE, FIRST_ATTACK, FLOWER_SEQ, FLOWER_TILES, IMMUNE_MESSAGE, LOC, MAGIC_LAND, MAX_HIT, NPC,
  PATCH_TILE, PLAYER_START, POISON, RANGED_LAND, ROOM, SEQ, SOUND, SPOT, THRESHOLDS, WAKE_MESSAGE, poisonDamage,
} from './data';
import { createFight, type HesporiInstance } from './fight';
import { hesporiEncounter } from '.';

/** The room's floor (x 1241..1253, y 10081..10093) with the 3x3 patch blocked; everything else blocked. */
function room() {
  const m = createCollisionMap(1216, 10048, 64, 64);
  for (let y = 10048; y < 10112; y++) {
    for (let x = 1216; x < 1280; x++) {
      const inRoom = x > ROOM.x0 && x < ROOM.x1 && y > ROOM.y0 && y < ROOM.y1;
      const patch = x >= PATCH_TILE.x && x < PATCH_TILE.x + 3 && y >= PATCH_TILE.y && y < PATCH_TILE.y + 3;
      if (!inRoom || patch) m.add(x, y, 0, Collision.Object);
    }
  }
  return m;
}

const SCYTHE = loadout({ equipment: { weapon: { id: 22325, qty: 1 } } });

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = SCYTHE) {
  let inst!: HesporiInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...hesporiEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal, lines: [] as string[] };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    r.lines.push(...r.engine.snapshot().chat.map((l) => l.text));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
let pt = 0;
const opnpc = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index, op: 2 });
const walk = (p: Tile): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x: p.x, y: p.y, ctrl: false });
/** Attack the first open flower, else Hespori (re-sent each tick only when the target changes). */
function fighter(r: Run) {
  let last = -1;
  return () => {
    const f = r.s().flowers.find((n) => n.spawn.npcId === NPC.flower && !n.dead);
    const target = f ? f.index : r.s().boss.index;
    if (target === last && r.engine.world.player.interaction?.npcIndex === target) return [];
    last = target;
    return [opnpc(target)];
  };
}
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && e.label === label);
/** Chat lines seen so far (the snapshot holds only the tick's own). */
const chat = (r: Run) => r.lines;

describe('Hespori: wake (data.ts)', () => {
  it('the player south of the patch, Hespori 3x3 with 300 hp on it and four open flowers round it', () => {
    const r = start();
    const boss = r.s().boss;
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(boss.tile).toEqual(PATCH_TILE);
    expect([boss.spawn.size, boss.maxHp, boss.spawn.npcId, boss.spawn.combat.attackSpeed]).toEqual([3, 300, NPC.hespori, 6]);
    expect(r.s().flowers.map((f) => [f.spawn.npcId, f.maxHp, f.tile])).toEqual(FLOWER_TILES.map((t) => [NPC.flower, 10, t]));
    expect(r.s().opened).toEqual([0]);
  });

  it('plays the wake seq and sound, the flowers their opening seq', () => {
    const r = start();
    const snap = r.engine.snapshot();
    expect(snap.actors.find((a) => a.npcId === NPC.hespori)!.actionSeq?.seqId).toBe(SEQ.spawn);
    for (const a of snap.actors.filter((x) => x.npcId === NPC.flower)) expect(a.actionSeq?.seqId).toBe(FLOWER_SEQ.open);
    expect(snap.sounds.map((x) => x.soundId)).toContain(SOUND.wake);
  });
});

describe('Hespori: attacks (OFF / GM recordings)', () => {
  it('first attack 3 ticks after the wake, then every 6, ranged or magic about half each', () => {
    const r = start({ entangle: false });
    runN(r, 600);
    const atks = r.s().attacks;
    expect(atks[0]!.tick).toBe(FIRST_ATTACK);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED);
    const magic = atks.filter((a) => a.kind === 'magic').length / atks.length;
    expect(magic).toBeGreaterThan(0.35);
    expect(magic).toBeLessThan(0.65);
    expect(atks.every((a) => a.kind !== 'entangle')).toBe(true);
  });

  it('ranged: two spores, both hits 2 ticks later, each up to 8; magic: one hit 4 ticks later, up to 14', () => {
    const r = start({ entangle: false, quickPrayersOn: false });
    const rs = runN(r, 600);
    for (const a of r.s().attacks) {
      const rep = rs[a.land - 1];
      if (!rep) continue;
      expect(a.land - a.tick).toBe(a.kind === 'ranged' ? RANGED_LAND : MAGIC_LAND);
      expect(hitsBy([rep], a.kind === 'ranged' ? 'Hespori ranged' : 'Hespori magic').length).toBe(a.kind === 'ranged' ? 2 : 1);
    }
    const ranged = hitsBy(rs, 'Hespori ranged').map((h) => h.damage);
    const magic = hitsBy(rs, 'Hespori magic').map((h) => h.damage);
    expect(Math.max(...ranged)).toBeLessThanOrEqual(MAX_HIT.ranged);
    expect(Math.max(...magic)).toBeLessThanOrEqual(MAX_HIT.magic);
    expect(Math.max(...magic)).toBeGreaterThan(MAX_HIT.magicPrayed);
  });

  it('protection prayers cut them to 2 + 2 and 3', () => {
    const rm = start({ entangle: false, quickPrayersOn: true }, 2, { ...SCYTHE, quickPrayers: ['protect_from_missiles'] });
    const a = runN(rm, 300);
    expect(Math.max(...hitsBy(a, 'Hespori ranged').map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.rangedPrayed);
    const rg = start({ entangle: false, quickPrayersOn: true }, 2, { ...SCYTHE, quickPrayers: ['protect_from_magic'] });
    const b = runN(rg, 300);
    expect(Math.max(...hitsBy(b, 'Hespori magic').map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.magicPrayed);
  });

  it('the attack tick shows its seq and projectiles; the magic one its impact and landing sound', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 8 && seen.size < 2; seed++) {
      const r = start({ entangle: false }, seed);
      runN(r, FIRST_ATTACK);
      const snap = r.engine.snapshot();
      const kind = r.s().attacks[0]!.kind;
      seen.add(kind);
      const seq = snap.actors.find((x) => x.npcId === NPC.hespori)!.actionSeq?.seqId;
      const ps = snap.projectiles.filter((p) => p.spotAnimId === SPOT.ranged || p.spotAnimId === SPOT.magic);
      if (kind === 'ranged') {
        expect(seq).toBe(SEQ.ranged);
        expect(ps.map((p) => [p.spotAnimId, p.startHeight, p.endHeight])).toEqual([[SPOT.ranged, 98, 58], [SPOT.ranged, 98, 58]]);
      } else {
        expect(seq).toBe(SEQ.magic);
        expect(ps.map((p) => [p.spotAnimId, p.startHeight, p.endHeight])).toEqual([[SPOT.magic, 340, 158]]);
        expect(snap.sounds.map((x) => x.soundId)).toContain(SOUND.magicLand);
        expect(snap.actors.find((x) => x.kind === 'player')!.spotAnims.map((x) => x.spotAnimId)).toContain(SPOT.magicImpact);
      }
    }
    expect(seen).toEqual(new Set(['ranged', 'magic']));
  });
});

describe('Hespori: flowers (OFF / GM recordings, wiki)', () => {
  it('immune while a flower is open: blocked with the message; open again after the last one dies', () => {
    const r = start({ entangle: false });
    const boss = r.s().boss;
    runN(r, 12, () => [opnpc(boss.index)]);
    expect(boss.hp).toBe(300);
    expect(chat(r)).toContain(IMMUNE_MESSAGE);
    for (const f of [...r.s().flowers]) r.ctx().damageNpc(f, 10, { kind: 'player', pid: 0 });
    runN(r, 20, () => [opnpc(boss.index)]);
    expect(boss.hp).toBeLessThan(300);
  });

  it('one hit of anything kills a flower: closing seq 1 tick later, the closed flower 3 ticks later', () => {
    const r = start({ entangle: false });
    const f = r.s().flowers[0]!;
    runN(r, 20, (t) => (t === 1 ? [opnpc(f.index)] : []));
    const d = r.s().deaths.get(f.index)!;
    expect(d).toBeGreaterThan(0);
    const closed = r.s().flowers[0]!;
    expect(closed.spawn.npcId).toBe(NPC.flowerClosed);
    expect(closed.spawn.attackable).toBe(false);
    expect(closed.spawnTick).toBe(d + 3);
  });

  it('the flower closing seq plays on the tick after the kill', () => {
    const r = start({ entangle: false });
    const f = r.s().flowers[0]!;
    runN(r, 1);
    r.ctx().damageNpc(f, 10, { kind: 'player', pid: 0 });
    const d = r.engine.world.tick;
    runN(r, 1);
    expect(r.engine.world.tick).toBe(d + 1);
    expect(r.engine.snapshot().actors.find((a) => a.npcId === NPC.flower && a.tile?.x === f.tile.x && a.tile?.y === f.tile.y)?.actionSeq?.seqId).toBe(FLOWER_SEQ.close);
  });

  it('they open again on the hit that takes Hespori to 200 hp or less, and to 100 or less', () => {
    const r = start({ entangle: false });
    const boss = r.s().boss;
    for (const f of [...r.s().flowers]) r.ctx().damageNpc(f, 10, { kind: 'player', pid: 0 });
    runN(r, 4);
    expect(r.s().flowers.every((f) => f.spawn.npcId === NPC.flowerClosed)).toBe(true);
    r.ctx().setNpcHp(boss, 202);
    r.ctx().damageNpc(boss, 1, { kind: 'player', pid: 0 });
    expect(r.s().opened.length).toBe(1);
    r.ctx().damageNpc(boss, 1, { kind: 'player', pid: 0 });
    expect(r.s().opened.length).toBe(2);
    expect(r.s().flowers.every((f) => f.spawn.npcId === NPC.flower)).toBe(true);
    for (const f of [...r.s().flowers]) r.ctx().damageNpc(f, 10, { kind: 'player', pid: 0 });
    runN(r, 4);
    r.ctx().damageNpc(boss, 200 - THRESHOLDS[1] + 5, { kind: 'player', pid: 0 });
    expect(r.s().opened.length).toBe(3);
    expect(r.s().phase).toBe(2);
  });

  it('a hit fired before the flowers open still lands; one fired while they are open is blocked', () => {
    const r = start({ entangle: false });
    const boss = r.s().boss;
    const inst = r.inst();
    for (const f of [...r.s().flowers]) r.ctx().damageNpc(f, 10, { kind: 'player', pid: 0 });
    inst.onPlayerAttack!(boss, r.ctx());
    const ctl = inst.controller(boss)!;
    const hit = { source: { kind: 'player', pid: 0 } as const, style: 'melee' as const, damage: 20 };
    r.ctx().setNpcHp(boss, 205);
    r.ctx().damageNpc(boss, 10, { kind: 'player', pid: 0 });
    expect(ctl.modifyIncoming!(boss, hit, r.ctx())).toBe(20);
    inst.onPlayerAttack!(boss, r.ctx());
    expect(ctl.modifyIncoming!(boss, hit, r.ctx())).toBe(0);
  });
});

describe('Hespori: entangle (wiki, OFF / GM recordings)', () => {
  function entangled(seed = 1) {
    const r = start({}, seed);
    r.inst().practice!('entangle', r.ctx());
    runN(r, FIRST_ATTACK);
    const a = r.s().attacks[0]!;
    expect(a.kind).toBe('entangle');
    return { r, a };
  }

  it('casts seq 8223 with the vine projectile and lands 4 ticks later: vines, message, root', () => {
    const { r, a } = entangled();
    const snap = r.engine.snapshot();
    expect(snap.actors.find((x) => x.npcId === NPC.hespori)!.actionSeq?.seqId).toBe(SEQ.magic);
    expect(snap.projectiles.map((p) => p.spotAnimId)).toContain(SPOT.vine);
    expect(snap.sounds.map((x) => x.soundId)).toContain(SOUND.vineCast);
    expect(a.land - a.tick).toBe(ENTANGLE.land);
    runN(r, ENTANGLE.land);
    const land = r.engine.snapshot();
    expect(land.actors.find((x) => x.kind === 'player')!.spotAnims.map((x) => x.spotAnimId)).toContain(SPOT.vineImpact);
    expect(land.sounds.map((x) => x.soundId)).toContain(SOUND.vineLand);
    expect(chat(r)).toContain(ENTANGLE.message);
    const from = { ...r.engine.world.player.tile };
    runN(r, 3, () => [walk({ x: from.x + 3, y: from.y, plane: 0 })]);
    expect(r.engine.world.player.tile).toEqual(from);
  });

  it('left alone it hits 40+ ten ticks after landing, through any prayer', () => {
    const { r, a } = entangled();
    const rs = runN(r, ENTANGLE.land + ENTANGLE.rootTicks + 1);
    const h = hitsBy(rs, 'Hespori entangle');
    expect(h.length).toBe(1);
    expect(h[0]!.tick).toBe(a.land + ENTANGLE.rootTicks);
    expect(h[0]!.damage).toBeGreaterThanOrEqual(ENTANGLE.minHit);
    expect(h[0]!.damage).toBeLessThanOrEqual(ENTANGLE.maxHit);
  });

  it('five clicks loosen the vines, the sixth frees the player and the vines do no damage', () => {
    const { r, a } = entangled();
    runN(r, ENTANGLE.land);
    const from = r.engine.world.player.tile;
    const to: Tile = { x: from.x + 3, y: from.y, plane: 0 };
    let clicks = 0;
    const rs = runN(r, ENTANGLE.rootTicks + 3, () => (clicks++ < ENTANGLE.clicksToFree ? [walk(to)] : []));
    expect(chat(r).filter((x) => x === ENTANGLE.loosen).length).toBe(ENTANGLE.clicksToFree - 1);
    expect(hitsBy(rs, 'Hespori entangle')).toEqual([]);
    expect(r.engine.world.player.tile).not.toEqual(from);
    expect(a.land).toBeGreaterThan(0);
  });

  it('never before 54 ticks into the fight; never with the option off', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = start({}, seed);
      runN(r, 400);
      const first = r.s().attacks.find((x) => x.kind === 'entangle');
      if (first) expect(first.tick).toBeGreaterThanOrEqual(ENTANGLE.from);
    }
    const off = start({ entangle: false });
    runN(off, 600);
    expect(off.s().attacks.some((x) => x.kind === 'entangle')).toBe(false);
  });

  it('comes at about one attack in ten once it can', () => {
    let n = 0, v = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const r = start({}, seed);
      runN(r, 600);
      const late = r.s().attacks.filter((x) => x.tick >= ENTANGLE.from);
      n += late.length;
      v += late.filter((x) => x.kind === 'entangle').length;
    }
    expect(v / n).toBeGreaterThan(0.05);
    expect(v / n).toBeLessThan(0.16);
  });
});

describe('Hespori: poison (OFF / GM recordings)', () => {
  it('a damaging attack poisons at 16 with the message once; 4 a tick after each 30-tick drop; a re-poison keeps the timer', () => {
    const r = start({ entangle: false, quickPrayersOn: false });
    const rs = runN(r, 200);
    const first = rs.flatMap((x) => x.events).find((e) => e.kind === 'hit' && e.target.kind === 'player' && e.damage > 0
      && (e as { label: string }).label !== 'Hespori poison')!;
    const p = hitsBy(rs, 'Hespori poison');
    expect(p.length).toBeGreaterThan(2);
    expect(p[0]!.tick).toBe(first.tick + POISON.interval + 1);
    for (let i = 1; i < p.length; i++) expect(p[i]!.tick - p[i - 1]!.tick).toBe(POISON.interval);
    // 16 -> 4; a drop to 15 not topped up by a hit before the next one rolls 3.
    expect(p[0]!.damage).toBe(poisonDamage(POISON.severity));
    expect(p.every((h) => h.damage === 4 || h.damage === 3)).toBe(true);
    expect(chat(r).filter((x) => x === POISON.message).length).toBe(1);
  });

  it('wakes with the harvest message', () => {
    const r = start();
    expect(r.engine.snapshot().chat.map((l) => l.text)).toContain(WAKE_MESSAGE);
  });
});

describe('Hespori: death', () => {
  it('plays 8225 with its sound, is gone 4 ticks later, the dead plant loc takes the patch and the run is won', () => {
    const r = start({ entangle: false });
    const boss = r.s().boss;
    for (const f of [...r.s().flowers]) r.ctx().damageNpc(f, 10, { kind: 'player', pid: 0 });
    runN(r, 4);
    r.ctx().setNpcHp(boss, 1);
    let deathSeq = false, deathSound = false;
    const rs = runN(r, 30, () => {
      const snap = r.engine.snapshot();
      if (snap.actors.find((a) => a.npcId === NPC.hespori)?.actionSeq?.seqId === SEQ.death) deathSeq = true;
      if (snap.sounds.some((x) => x.soundId === SOUND.death)) deathSound = true;
      return boss.dead ? [] : [opnpc(boss.index)];
    });
    expect([deathSeq, deathSound]).toEqual([true, true]);
    const died = r.s().deaths.get(boss.index)!;
    expect(rs.find((x) => x.tick < died + DESPAWN_AFTER_DEATH)?.status).toBe('running');
    expect(rs.find((x) => x.tick === died + DESPAWN_AFTER_DEATH)!.status).toBe('won');
    expect(r.engine.world.npcs.find((n) => n.index === boss.index)).toBeUndefined();
    expect(r.engine.snapshot().locs!.some((l) => l.id === LOC.dead && l.tile.x === PATCH_TILE.x && l.tile.y === PATCH_TILE.y)).toBe(true);
  });

  it('with Invincible off and no prayers the player dies and the run is lost', () => {
    const r = start({ invincible: false, quickPrayersOn: false });
    const rs = runN(r, 3000, undefined, false);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Hespori: a full kill with each preset', () => {
  for (const preset of hesporiEncounter.info.presets) {
    it(`${preset.name}: flowers first each time, then Hespori, until it dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows: a weapon without one is swapped for the scythe.
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const r = start({}, 7, covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 22325, qty: 1 } } });
      const rs = runN(r, 3000, fighter(r));
      expect(r.s().deaths.has(r.s().boss.index)).toBe(true);
      expect(r.s().opened.length).toBe(3);
      expect(rs.at(-1)!.status).toBe('won');
    });
  }
});

describe('Hespori: asset manifest', () => {
  it('holds every npc, seq, spotanim and sound the fight emits', () => {
    const m = hesporiEncounter.assets({});
    const seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>(), npcs = new Set<number>();
    for (const seed of [3, 5]) {
      const r = start({}, seed);
      r.inst().practice!('entangle', r.ctx());
      const fight = fighter(r);
      for (let i = 0; i < 900; i++) {
        r.heal();
        if (r.engine.runTick(i > 40 ? fight() : []).status !== 'running') break;
        const snap = r.engine.snapshot();
        for (const a of snap.actors) {
          if (a.kind === 'npc' && a.npcId !== undefined) npcs.add(a.npcId);
          if (a.kind === 'npc' && a.actionSeq) seqs.add(a.actionSeq.seqId);
          for (const s of a.spotAnims) if (a.kind === 'npc' || s.spotAnimId === SPOT.magicImpact || s.spotAnimId === SPOT.vineImpact) spots.add(s.spotAnimId);
        }
        for (const p of snap.projectiles) if (p.source !== snap.localPlayer) spots.add(p.spotAnimId);
        for (const s of snap.sounds) if (Object.values(SOUND).includes(s.soundId as never)) sounds.add(s.soundId);
      }
      for (const n of r.engine.world.npcs) {
        seqs.add(n.spawn.standSeq);
        seqs.add(n.spawn.walkSeq);
      }
    }
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seqs) if (id > 0) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect([...sounds]).toEqual(expect.arrayContaining([SOUND.wake, SOUND.hurt, SOUND.death]));
    expect(m.npcs).toContain(hesporiEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(hesporiEncounter.regions({}));
    expect(m.locs).toEqual(expect.arrayContaining(Object.values(LOC)));
  });
});
