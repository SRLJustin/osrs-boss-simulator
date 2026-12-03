// Default practice rules: Invincible turns a death into a reset to full hitpoints, and the engine's prayer
// helper shows the prayer for a hit queued ahead.

import { describe, expect, it } from 'vitest';
import { PRAYER_HELPER_OPTION, SETUP_OPTION, type EncounterOptions, type HitSpec, type Loadout } from '../shared';
import { createEngine } from './engine';
import { loadout, scripted, spawnAt, type Script } from './enginetest';
import { createCollisionMap } from './collision';
import { createItemTables } from './items/table';
import { NO_ASSETS } from './state';

const P = { x: 3010, y: 3010, plane: 0 };
const NPC = spawnAt({ x: 3015, y: 3010, plane: 0 });

/** A hit of exactly `dmg` on the player every tick from tick 1, prayer read `ahead` ticks later. */
const hitter = (dmg: number, ahead = 0): Script => (npc, ctx) => {
  if (ctx.now < 1) return;
  const h: HitSpec = {
    source: { kind: 'npc', index: npc.index }, target: { kind: 'player', pid: 0 }, style: 'magic', maxHit: dmg, minHit: dmg,
    prayerTick: ctx.now + ahead, applyTick: ctx.now + ahead, accuracy: 'always', blockedByPrayer: true, capped: false, label: 'x',
  };
  ctx.queueHit(h);
};

function start(script: Script, options: EncounterOptions, l: Loadout = loadout()) {
  const e = createEngine();
  e.start({ encounter: scripted({ start: P, npc: NPC, script }), options, loadout: l, collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables(), assets: NO_ASSETS, seed: 1 });
  return e;
}

describe('Invincible', () => {
  it('lands the killing hit, then resets to full hitpoints and the fight goes on', () => {
    const e = start(hitter(60), { [SETUP_OPTION.invincible]: true });
    e.runTick([]); // tick 1: hit queued and lands, 99 -> 39
    expect(e.world.player.skills.hitpoints.current).toBe(39);
    const r = e.runTick([]); // tick 2: 39 - 60 would kill
    expect(r.status).toBe('running');
    expect(r.events.some((ev) => ev.kind === 'death')).toBe(false);
    expect(r.events.find((ev) => ev.kind === 'hit')).toMatchObject({ damage: 39 });
    const p = e.world.player;
    expect(p.dead).toBe(false);
    expect(p.skills.hitpoints.current).toBe(99);
    expect(p.deathsAvoided).toBe(1);
    const snap = e.snapshot();
    expect(snap.hud.deathsAvoided).toBe(1);
    expect(snap.chat.some((c) => c.text.includes('1 death avoided'))).toBe(true);
    expect(snap.hitsplats.some((s) => s.kind === 'damage' && s.value === 39)).toBe(true);
  });

  it('dies as before when the option is off or absent', () => {
    for (const options of [{}, { [SETUP_OPTION.invincible]: false }] as EncounterOptions[]) {
      const e = start(hitter(60), options);
      e.runTick([]);
      const r = e.runTick([]);
      expect(r.status).toBe('lost');
      expect(e.world.player.dead).toBe(true);
      expect(e.world.player.deathsAvoided).toBe(0);
    }
  });

  it('turns killPlayer into a reset too', () => {
    const kill: Script = (_n, ctx) => {
      if (ctx.now === 1) ctx.killPlayer('Doom');
    };
    const e = start(kill, { [SETUP_OPTION.invincible]: true });
    const r = e.runTick([]);
    expect(r.status).toBe('running');
    expect(e.world.player.skills.hitpoints.current).toBe(99);
    expect(e.world.player.deathsAvoided).toBe(1);
  });
});

describe('engine prayer helper', () => {
  it('shows the prayer and ticks for a hit queued ahead unless the option is off', () => {
    const on = start(hitter(1, 3), {});
    on.runTick([]); // tick 1 queues a hit read on tick 4
    expect(on.snapshot().overlay).toContainEqual(expect.objectContaining({ kind: 'prayer', prayer: 'protect_from_magic', ticks: 3 }));
    const off = start(hitter(1, 3), { [PRAYER_HELPER_OPTION]: false });
    off.runTick([]);
    expect((off.snapshot().overlay ?? []).some((o) => o.kind === 'prayer')).toBe(false);
  });
});
