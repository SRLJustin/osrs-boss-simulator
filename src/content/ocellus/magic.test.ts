// The wiki setups that carry an Ice ancient sceptre cast what they intend: Ice Barrage on autocast, from the
// rune pouch, hitting Void Rifts beside the target; Ocellus himself is never frozen.

import { describe, expect, it } from 'vitest';
import { pk } from '../../engine/enginetest';
import { NPC } from './data';
import { runTo, start } from './testutil';
import { ocellusEncounter } from '.';

const SCEPTRE = 28262;

describe('Ocellus setups with the Ice ancient sceptre', () => {
  const presets = ocellusEncounter.info.presets;

  it('are on the Ancient Magicks with Ice Barrage on autocast; the Book of the Dead setups on Arceuus', () => {
    expect(presets.map((p) => [p.spellbook, p.autocast?.spell])).toEqual([
      ['arceuus', undefined], ['ancient', 4651], ['ancient', 4651], ['ancient', 4651], ['arceuus', undefined],
    ]);
  });

  it('barrage Ocellus and a Void Rift beside him once the sceptre is wielded, never freezing him', () => {
    const lo = presets[1]!;
    const s = start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, p4Rifts: false, p4Wind: false }, 1, lo);
    const slot = s.engine.world.player.inventory.findIndex((it) => it?.id === SCEPTRE);
    runTo(s, 1, { 1: [pk.inv(slot, SCEPTRE, 1)] });
    expect(s.engine.world.player.equipment.weapon?.id).toBe(SCEPTRE);
    s.inst().practice!('spawnRift', s.ctx());
    const rift = s.engine.world.npcs.find((n) => n.spawn.npcId === NPC.rift)!;
    // Stand the rift on Ocellus' south-west tile's neighbour so the 3x3 reaches it.
    s.ctx().moveNpc(rift, { ...s.boss().tile, x: s.boss().tile.x - 1 }, 'teleport');
    const riftSpots = new Set<number>();
    const reports = runTo(s, 12, { 2: [pk.attack(s.boss().index)] }, () => {
      for (const sp of s.view(rift.key)?.spotAnims ?? []) riftSpots.add(sp.spotAnimId);
    });
    const attacks = reports.flatMap((r) => r.events).filter((e) => e.kind === 'attack' && e.source.kind === 'player');
    expect(attacks.length).toBeGreaterThan(0);
    // 30 x 1.1 (the sceptre's 10%): 33.
    expect(attacks[0]).toMatchObject({ style: 'magic', maxHit: 33 });
    // Each cast lands on the rift too: the impact (369) or the splash (85).
    expect([...riftSpots].some((id) => id === 369 || id === 85)).toBe(true);
    const pouch = s.engine.snapshot().hud.runePouch!;
    expect(pouch.find((r) => r.id === 555)!.qty).toBe(16000 - 6 * attacks.length);
    expect((s.boss() as unknown as { frozenUntil: number }).frozenUntil).toBe(-1);
  });
});
