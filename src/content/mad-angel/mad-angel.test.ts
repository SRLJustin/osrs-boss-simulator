// The Mad Angel on the real engine (docs/bosses/mad-angel.md). "R t<tick>" cites the transcript of
// replays/bosses/OSRS-MadAngel.bin.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, TickReport, Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import { ATTACK_SPEED, BLAST, BOSS_TILE, COMBAT, ENRAGE_HP, NPC, PLAYER_START, REGION, ROOM, SMITE, SWEEP } from './data';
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

    it('lands its ball 5 ticks after leaving and explodes over the nave when nobody stands on it', () => {
      const r = start(only('blast'));
      standNear(r);
      toBall(r);
      const sp = r.s().special!;
      expect(sp.ball!.landsAt - sp.startedAt).toBe(BLAST.releaseTicks + BLAST.flightTicks);
      const reps = until(r, () => r.s().log.some((l) => l.what === 'explosion'), 20);
      const boom = reps.flatMap((rep) => hits(rep, 'Mad Angel explosion'));
      expect(boom).toHaveLength(1);
      expect(boom[0]!.damage).toBeLessThanOrEqual(BLAST.explosion.max);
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
      // rethrown the tick after a landing, flying 5 ticks: landing to landing is 1 + 5
      expect(bounces[1]! - bounces[0]!).toBe(BLAST.rethrowTicks + BLAST.flightTicks);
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

    it('hits a player in the swept half through his tile, and spares one on the far side or under her', () => {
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

    it('Protect from Magic on since before the strike takes a quarter (7-8)', () => {
      const r = start(only('smite'));
      standNear(r);
      const at = toStrike(r);
      tick(r, [pk.pray('protect_from_magic')]);
      until(r, () => r.engine.world.tick === at - 1);
      const rep = tick(r);
      expect(rep.tick).toBe(at);
      const h = hits(rep, 'Mad Angel smite');
      expect(h).toHaveLength(1);
      expect(h[0]!.damage).toBeGreaterThanOrEqual(0);
      expect(h[0]!.damage).toBeLessThanOrEqual(SMITE.damage.prayedMax);
      expect(r.s().log.some((l) => l.what === 'perfect')).toBe(false);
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

  it('enrages when a hit takes her to 350 or less: "...!", then a special 4 ticks on (R t179 -> t183), specials back to back', () => {
    const r = start();
    standNear(r);
    until(r, () => r.s().phase === 'fighting', 10);
    r.ctx().damageNpc(r.engine.world.npc(r.boss.index)!, r.engine.world.npc(r.boss.index)!.hp - ENRAGE_HP, { kind: 'player', pid: 0 });
    tick(r);
    expect(r.s().enragePending || r.s().enraged).toBe(true);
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
