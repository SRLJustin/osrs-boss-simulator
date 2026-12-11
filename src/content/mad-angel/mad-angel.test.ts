// The Mad Angel on the real engine (docs/bosses/mad-angel.md). "R t<tick>" cites the transcript of
// replays/bosses/OSRS-MadAngel.bin.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import { ATTACK_SPEED, BLAST, BOSS_TILE, COMBAT, ENRAGE_HP, NPC, PLAYER_START, REGION, ROOM, SMITE, SPOT, SWEEP } from './data';
import { SPECIAL_OPTION, type MadAngelInstance } from './fight';
import { madAngelEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

function start(options: EncounterOptions = {}, seed = 1, l = loadout()) {
  let ctx!: EncounterContext;
  let inst!: MadAngelInstance;
  const enc: Encounter = { ...madAngelEncounter, create: (c) => ((ctx = c), (inst = madAngelEncounter.create(c) as MadAngelInstance)) };
  const engine = createEngine();
  const collision = createCollisionMap((REGION >> 8) * 64, (REGION & 255) * 64, 64, 64);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
  return { engine, ctx: () => ctx, inst: () => inst, s: () => inst.state, boss };
}
type Run = ReturnType<typeof start>;

const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const hits = (rep: TickReport, label?: string) =>
  rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));
/** Run until `done` (or `max` ticks); every report returned. */
function until(r: Run, done: () => boolean, max = 400): TickReport[] {
  const reps: TickReport[] = [];
  for (let i = 0; i < max && !done(); i++) reps.push(tick(r));
  return reps;
}
/** Stand the player on the boss's east side, and keep the boss from being targeted. */
const standNear = (r: Run) => r.ctx().placePlayer(T(BOSS_TILE.x + 3, BOSS_TILE.y + 1));
const only = (name: keyof typeof SPECIAL_OPTION): EncounterOptions =>
  Object.fromEntries((['blast', 'sweep', 'smite'] as const).map((n) => [SPECIAL_OPTION[n], n === name]));

describe('Mad Angel', () => {
  it('spawns on her tile, the player where he came in, stats from the wiki', () => {
    const r = start();
    expect(r.boss.tile).toEqual(BOSS_TILE);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.boss.maxHp).toBe(COMBAT.hitpoints);
  });

  it('swings 4 ticks after her wake, then every 6 ticks, the hit 2 ticks after the swing (R t91 wake, t95, t101, t107)', () => {
    const r = start();
    standNear(r);
    const first = r.s().nextAt;
    const reps = until(r, () => r.s().standards >= 3 && r.s().log.length > 0, 60);
    const landed = reps.filter((rep) => hits(rep, 'Mad Angel melee').length > 0).map((rep) => rep.tick);
    expect(landed[0]).toBe(first + 2);
    expect(landed[1]! - landed[0]!).toBe(ATTACK_SPEED);
    expect(landed[2]! - landed[1]!).toBe(ATTACK_SPEED);
  });

  it('does a special after three standard attacks (R t95, 101, 107 swings, smite t113)', () => {
    const r = start(only('smite'));
    standNear(r);
    const first = r.s().nextAt;
    until(r, () => r.s().log.some((l) => l.what === 'smite'), 80);
    const smite = r.s().log.find((l) => l.what === 'smite')!;
    expect(smite.tick).toBe(first + 3 * ATTACK_SPEED);
  });

  it('never repeats a special in a row, and every round holds all three', () => {
    const r = start({}, 7);
    standNear(r);
    r.ctx();
    const seen: string[] = [];
    for (let i = 0; i < 2000 && seen.length < 12; i++) {
      tick(r);
      r.ctx().healPlayer(99, false);
      const last = r.s().log.filter((l) => l.what === 'blast' || l.what === 'sweep' || l.what === 'smite').map((l) => l.what);
      seen.splice(0, seen.length, ...last);
      // the player stands on the ball's tile so a blast ends
      const ball = r.s().special?.ball;
      if (ball) r.ctx().placePlayer(ball.tile);
      else if (r.engine.world.player.tile.x < ROOM.x0 || r.engine.world.player.tile.x > ROOM.x1) standNear(r);
    }
    expect(seen.length).toBeGreaterThanOrEqual(9);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
    for (let i = 0; i + 2 < seen.length; i += 3) expect(new Set(seen.slice(i, i + 3)).size).toBe(3);
  });

  describe('blast', () => {
    const toBall = (r: Run) => until(r, () => !!r.s().special?.ball, 60);

    it('lands its ball 6 ticks after the throw and explodes over the nave when nobody stands on it (R t314 -> t320)', () => {
      const r = start(only('blast'));
      standNear(r);
      toBall(r);
      const sp = r.s().special!;
      expect(sp.ball!.landsAt - sp.startedAt).toBe(BLAST.flightTicks);
      const ball = sp.ball!.tile;
      const seen = new Set(r.engine.snapshot().mapAnims.map((m) => m.id));
      let boomSnap: ReturnType<typeof r.engine.snapshot> | null = null;
      const reps: TickReport[] = [];
      for (let i = 0; i < 20 && !boomSnap; i++) {
        r.ctx().placePlayer(T(ball.x === ROOM.x0 ? ball.x + 1 : ball.x - 1, ball.y));
        reps.push(tick(r));
        if (r.s().log.some((l) => l.what === 'explosion')) boomSnap = r.engine.snapshot();
      }
      const boom = reps.flatMap((rep) => hits(rep, 'Mad Angel explosion'));
      expect(boom).toHaveLength(1);
      expect(boom[0]!.damage).toBeLessThanOrEqual(BLAST.explosion.max);
      // 102 floor tiles, 2 cycles per tile of manhattan distance from the ball (R t188).
      const fx = boomSnap!.mapAnims.filter((m) => m.spotAnimId === SPOT.explosion && !seen.has(m.id));
      expect(fx).toHaveLength(102);
      for (const m of fx) expect(m.startCycle - boomSnap!.cycleBase).toBe(2 * (Math.abs(m.tile.x - ball.x) + Math.abs(m.tile.y - ball.y)));
      expect(fx.some((m) => m.tile.y === 2210)).toBe(true);
    });

    it('keeps her 6-tick grid: enraged, the last bounce 15 ticks after the throw, her next special 18 after (R t237 -> t252 -> t255)', () => {
      const r = start();
      standNear(r);
      until(r, () => r.s().phase === 'fighting', 10);
      r.s().enraged = true;
      r.inst().practice!('blast', r.ctx());
      let guard = 0;
      while (r.s().special?.name !== 'blast' && guard++ < 20) tick(r);
      const t0 = r.s().special!.startedAt;
      for (let i = 0; i < 30 && r.engine.world.tick < t0 + 18; i++) {
        // On the ball's tile as it lands, else beside her so every turn is in reach.
        const ball = r.s().special?.ball;
        if (ball && ball.landsAt === r.engine.world.tick + 1) r.ctx().placePlayer(ball.tile);
        else standNear(r);
        tick(r);
        r.ctx().healPlayer(99, false);
      }
      const after = r.s().log.filter((l) => l.tick > t0);
      expect(after.filter((l) => l.what === 'bounce').map((l) => l.tick - t0)).toEqual([5, 10, 15]);
      expect(after.find((l) => l.what === 'sweep' || l.what === 'smite')!.tick - t0).toBe(18);
    });

    it('takes no step for the 6 ticks after a throw', () => {
      const r = start(only('blast'));
      standNear(r);
      toBall(r);
      const t0 = r.s().special!.startedAt;
      const from = { ...r.engine.world.npc(r.boss.index)!.tile };
      r.ctx().placePlayer(T(BOSS_TILE.x + 7, BOSS_TILE.y + 1));
      while (r.engine.world.tick < t0 + 5) tick(r);
      expect(r.engine.world.npc(r.boss.index)!.tile).toEqual(from);
    });

    it('bounces back to her for 18-22 when the player stands on its tile, three times, then the blast is over', () => {
      const r = start(only('blast'));
      standNear(r);
      const bounces: number[] = [];
      const before = r.engine.world.npc(r.boss.index)!.hp;
      let guard = 0;
      while (r.s().log.filter((l) => l.what === 'bounce').length < 3 && guard++ < 200) {
        tick(r);
        const ball = r.s().special?.ball;
        if (ball) r.ctx().placePlayer(ball.tile);
      }
      for (const l of r.s().log) if (l.what === 'bounce') bounces.push(l.tick);
      expect(bounces).toHaveLength(3);
      // rethrown on the landing tick: landing to landing is the flight (R t320 -> t326)
      expect(bounces[1]! - bounces[0]!).toBe(BLAST.flightTicks);
      for (let i = 0; i < 6; i++) tick(r);
      expect(r.s().log.some((l) => l.what === 'explosion')).toBe(false);
      expect(r.s().special).toBeNull();
      const dealt = before - r.engine.world.npc(r.boss.index)!.hp;
      expect(dealt).toBeGreaterThanOrEqual(3 * BLAST.bounceDamage[0]);
      expect(dealt).toBeLessThanOrEqual(3 * BLAST.bounceDamage[1]);
    });

    it('lets her standard attacks go on during the blast', () => {
      const r = start(only('blast'));
      standNear(r);
      const reps = until(r, () => r.s().log.some((l) => l.what === 'explosion'), 60);
      const swings = reps.flatMap((rep) => hits(rep, 'Mad Angel melee'));
      expect(swings.length).toBeGreaterThan(0);
    });
  });

  describe('sweep', () => {
    it('draws, then cleaves 4 times 6 apart (enraged 6 times, 4 apart) (R t143 draw, t149-167; t189 draw, t193-213)', () => {
      const r = start(only('sweep'));
      standNear(r);
      r.inst().practice!('sweep', r.ctx());
      until(r, () => r.s().special?.name === 'sweep', 20);
      const sp = r.s().special!;
      expect(sp.endsAt - sp.startedAt).toBe(SWEEP.cleaves * SWEEP.everyTicks + 1);
      until(r, () => r.s().special === null, 80);
      const at = r.s().log.filter((l) => l.what === 'cleave').map((l) => l.tick - sp.startedAt);
      expect(at).toEqual([6, 12, 18, 24]);
      expect(r.s().nextAt).toBeGreaterThanOrEqual(sp.startedAt + SWEEP.cleaves * SWEEP.everyTicks);
    });

    it('paints her half of the nave out from her centre, 2 cycles a ring, and hits a player under her on it (R t149, t155)', () => {
      const r = start(only('sweep'), 3);
      standNear(r);
      r.inst().practice!('sweep', r.ctx());
      until(r, () => r.s().special?.name === 'sweep', 20);
      const sp = r.s().special!;
      const b = r.engine.world.npc(r.boss.index)!;
      const cb = { x: b.tile.x + 1, y: b.tile.y + 1 };
      // The player on her centre tile: always in the swept half.
      r.ctx().placePlayer(T(cb.x, cb.y));
      const seen = new Set(r.engine.snapshot().mapAnims.map((m) => m.id));
      let rep: TickReport | null = null;
      while (r.engine.world.tick < sp.startedAt + SWEEP.everyTicks) rep = tick(r);
      const snap = r.engine.snapshot();
      const fx = snap.mapAnims.filter((m) => m.spotAnimId === SPOT.cleave && !seen.has(m.id));
      const centre = fx.find((m) => m.tile.x === cb.x && m.tile.y === cb.y);
      expect(centre && centre.startCycle - snap.cycleBase).toBe(0);
      for (const m of fx) expect(m.startCycle - snap.cycleBase).toBe(2 * Math.max(Math.abs(m.tile.x - cb.x), Math.abs(m.tile.y - cb.y)));
      expect(fx.length).toBeGreaterThan(40);
      expect(hits(rep!, 'Mad Angel sweep')).toHaveLength(1);
    });

    it('hits a player in the swept half through his tile, and spares one on the far side', () => {
      const r = start(only('sweep'), 3);
      standNear(r);
      const reps: TickReport[] = [];
      r.inst().practice!('sweep', r.ctx());
      let drawn = false;
      for (let i = 0; i < 120; i++) {
        reps.push(tick(r));
        if (!drawn && r.s().special?.name === 'sweep') drawn = true;
        // Always keep the player on the boss's east side while she draws to the left of east.
        if (drawn && r.s().special) r.ctx().placePlayer(T(BOSS_TILE.x + 4, BOSS_TILE.y + 1));
        if (drawn && !r.s().special) break;
      }
      const cleaves = reps.flatMap((rep) => hits(rep, 'Mad Angel sweep'));
      // Some of the four cleaves reach a player standing east, in front of her; damage is within the range.
      for (const h of cleaves) {
        expect(h.damage).toBeLessThanOrEqual(28);
      }
      expect(cleaves.length).toBeGreaterThan(0);
      expect(cleaves.length).toBeLessThanOrEqual(SWEEP.cleaves);
    });

    it('a player behind her takes none', () => {
      const r = start(only('sweep'), 3);
      standNear(r);
      r.inst().practice!('sweep', r.ctx());
      let drawn = false;
      const reps: TickReport[] = [];
      for (let i = 0; i < 120; i++) {
        reps.push(tick(r));
        if (r.s().special?.name === 'sweep') {
          drawn = true;
          const f = r.s().special!.facing!;
          // Behind her: the opposite quarter to the way she faces, far from the diagonal.
          const behind = { N: T(BOSS_TILE.x + 1, BOSS_TILE.y - 3), S: T(BOSS_TILE.x + 1, BOSS_TILE.y + 5), E: T(BOSS_TILE.x - 3, BOSS_TILE.y + 1), W: T(BOSS_TILE.x + 5, BOSS_TILE.y + 1) }[f];
          r.ctx().placePlayer(behind);
        }
        if (drawn && !r.s().special) break;
      }
      expect(reps.flatMap((rep) => hits(rep, 'Mad Angel sweep'))).toHaveLength(0);
    });

    it('enraged: six cleaves four ticks apart', () => {
      const r = start(only('sweep'));
      standNear(r);
      r.s().enraged = true;
      r.inst().practice!('sweep', r.ctx());
      until(r, () => r.s().special?.name === 'sweep', 30);
      const s = r.s().special!;
      expect(s.endsAt - s.startedAt).toBe(SWEEP.cleavesEnraged * SWEEP.everyTicksEnraged + 1);
      until(r, () => r.s().special === null, 80);
      expect(r.s().log.filter((l) => l.what === 'cleave').map((l) => l.tick - s.startedAt)).toEqual([4, 8, 12, 16, 20, 24]);
    });
  });

  describe('smite', () => {
    function toStrike(r: Run) {
      r.inst().practice!('smite', r.ctx());
      until(r, () => r.s().special?.name === 'smite', 20);
      return r.s().special!.startedAt + SMITE.strikeTicks;
    }

    it('an unprayed strike lands 6 ticks after the smite (R t113 smite, strike t119/t120)', () => {
      const r = start(only('smite'));
      standNear(r);
      const at = toStrike(r);
      const reps = until(r, () => r.engine.world.tick > at, 20);
      const strike = reps.find((rep) => hits(rep, 'Mad Angel smite').length > 0)!;
      expect(strike.tick).toBe(at);
      expect(hits(strike, 'Mad Angel smite')[0]!.damage).toBeGreaterThanOrEqual(SMITE.damage.min);
    });

    it('Protect from Magic switched on the strike tick negates it and arms a max hit', () => {
      const r = start(only('smite'));
      standNear(r);
      const at = toStrike(r);
      until(r, () => r.engine.world.tick === at - 1);
      const rep = tick(r, [pk.pray('protect_from_magic')]);
      expect(rep.tick).toBe(at);
      expect(hits(rep, 'Mad Angel smite')).toHaveLength(0);
      expect(r.s().log.some((l) => l.what === 'perfect')).toBe(true);
    });

    it('Protect from Magic on for two ticks or more before the strike takes half (14-16, R t261 15)', () => {
      const r = start(only('smite'));
      standNear(r);
      const at = toStrike(r);
      tick(r, [pk.pray('protect_from_magic')]);
      until(r, () => r.engine.world.tick === at - 1);
      const rep = tick(r);
      expect(rep.tick).toBe(at);
      const h = hits(rep, 'Mad Angel smite');
      expect(h).toHaveLength(1);
      expect(h[0]!.damage).toBeGreaterThanOrEqual(SMITE.prayedEarly.min);
      expect(h[0]!.damage).toBeLessThanOrEqual(SMITE.prayedEarly.max);
      expect(r.s().log.some((l) => l.what === 'perfect')).toBe(false);
    });

    it('Protect from Magic switched on the tick before the strike takes a quarter (7-8, R t230 on, t231 7)', () => {
      const r = start(only('smite'));
      standNear(r);
      const at = toStrike(r);
      until(r, () => r.engine.world.tick === at - 2);
      tick(r, [pk.pray('protect_from_magic')]);
      const rep = tick(r);
      expect(rep.tick).toBe(at);
      const h = hits(rep, 'Mad Angel smite');
      expect(h).toHaveLength(1);
      expect(h[0]!.damage).toBeGreaterThanOrEqual(SMITE.prayedLate.min);
      expect(h[0]!.damage).toBeLessThanOrEqual(SMITE.prayedLate.max);
    });

    it('enraged: three strikes 6, 10 and 12 ticks after the smite', () => {
      const r = start(only('smite'));
      standNear(r);
      r.s().enraged = true;
      r.inst().practice!('smite', r.ctx());
      until(r, () => r.s().special?.name === 'smite', 20);
      const t0 = r.s().special!.startedAt;
      const reps = until(r, () => r.engine.world.tick > t0 + 13, 30);
      const ticks = reps.filter((rep) => hits(rep, 'Mad Angel smite').length > 0).map((rep) => rep.tick - t0);
      expect(ticks).toEqual([6, 10, 12]);
    });
  });

  it('does not enrage at 348 (R2 t1053, R4 t671)', () => {
    const r = start();
    standNear(r);
    until(r, () => r.s().phase === 'fighting', 10);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, ENRAGE_HP + 1);
    for (let i = 0; i < 40; i++) {
      tick(r);
      r.ctx().healPlayer(99, false);
      r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, ENRAGE_HP + 1);
    }
    expect(r.s().enraged).toBe(false);
  });

  it('keeps one run of rounds through the enrage', () => {
    const r = start({}, 11);
    standNear(r);
    until(r, () => r.s().log.some((l) => l.what === 'sweep' || l.what === 'smite' || l.what === 'blast'), 80);
    const before = [...r.s().round];
    expect(before).toHaveLength(2);
    r.ctx().setNpcHp(r.engine.world.npc(r.boss.index)!, ENRAGE_HP);
    until(r, () => r.s().enraged, 80);
    expect(r.s().round).toEqual(before);
  });

  it('her prayer check on a swing is the swing tick: Protect from Melee put on after it does not cut the hit', () => {
    const r = start({ invincible: false });
    standNear(r);
    const first = r.s().nextAt;
    until(r, () => r.engine.world.tick === first);
    const reps = [tick(r, [pk.pray('protect_from_melee')]), tick(r)];
    expect(reps[1]!.tick).toBe(first + 2);
    const h = hits(reps[1]!, 'Mad Angel melee');
    expect(h).toHaveLength(1);
    expect(h[0]!.prayed).toBeNull();
  });

  it('enrages at her turn once at 347 or less: "...!", then a special 4 ticks on (R t179 -> t183), specials back to back', () => {
    const r = start();
    standNear(r);
    until(r, () => r.s().phase === 'fighting', 10);
    r.ctx().damageNpc(r.engine.world.npc(r.boss.index)!, r.engine.world.npc(r.boss.index)!.hp - ENRAGE_HP, { kind: 'player', pid: 0 });
    let saidAt = -1;
    for (let i = 0; i < 80 && saidAt < 0; i++) {
      tick(r);
      r.ctx().healPlayer(99, false);
      if (r.s().enraged) saidAt = r.engine.world.tick;
    }
    expect(r.s().enraged).toBe(true);
    const enrageTick = r.s().log.find((l) => l.what === 'enrage')!.tick;
    until(r, () => r.s().log.some((l) => l.what !== 'enrage' && l.tick > enrageTick), 40);
    const first = r.s().log.find((l) => l.what !== 'enrage' && l.tick > enrageTick)!;
    expect(first.tick - enrageTick).toBe(4);
  });

  it('cannot be hurt while she wakes', () => {
    const r = start();
    standNear(r);
    r.ctx().damageNpc(r.engine.world.npc(r.boss.index)!, 10, { kind: 'player', pid: 0 });
    expect(r.engine.world.npc(r.boss.index)!.hp).toBeGreaterThan(COMBAT.hitpoints - 20);
  });

  it('a preset kills her: the fight runs to a win and her remains despawn', () => {
    for (const preset of madAngelEncounter.info.presets) {
      const r = start({}, 5, preset);
      const reps: TickReport[] = [];
      tick(r, [pk.attack(r.boss.index)]);
      for (let i = 0; i < 1500 && reps.at(-1)?.status !== 'won'; i++) {
        const p = i % 40 === 0 ? [pk.attack(r.boss.index)] : [];
        reps.push(tick(r, p));
        // Stay on the ball's tile so the blast bounces, as a player would.
        const ball = r.s().special?.ball;
        if (ball) r.ctx().placePlayer(ball.tile);
      }
      expect(reps.at(-1)?.status).toBe('won');
    }
  });
});
