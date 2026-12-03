// The running Ocellus fight: Phase 1 or Phase 4 practice (setup option "Phase").

import type { EncounterContext, EncounterInstance, OverlayItem, TileMarker, World } from '../../shared';
import { readOptions } from './options';
import { bossMarker, p1Markers, p1Timer, p4Arrow, p4Markers, p4Timer, riftClickboxes } from './overlay';
import { createPhase1, type Phase1 } from './phase1';
import { createPhase4, type Phase4 } from './phase4';

/** The instance plus the helper ground markers (overlay() hands them to the snapshot). */
export interface OcellusInstance extends EncounterInstance {
  markers(world: World): readonly TileMarker[];
  readonly phase1: Phase1 | null;
  readonly phase4: Phase4 | null;
}

export function createFight(ctx: EncounterContext): OcellusInstance {
  const opts = readOptions(ctx.options);
  if (opts.phase === 'Phase 4') {
    const p4 = createPhase4(ctx, opts);
    return {
      phase1: null,
      phase4: p4,
      onTickStart: (c) => p4.onTickStart(c),
      controller: (n) => p4.controller(n),
      status: () => (p4.over() ? 'won' : 'running'),
      practice: (id, c) => p4.practice(id, c),
      markers: (world) => p4Markers(p4.view(), world, opts),
      overlay: (world) => {
        const v = p4.view();
        return [...bossMarker(v.boss, v.style, opts), ...asOverlay(p4Markers(v, world, opts)), ...riftClickboxes(v, world, opts), ...p4Timer(v, world, opts), ...p4Arrow(v, world, opts)];
      },
    };
  }
  const p1 = createPhase1(ctx, opts);
  return {
    phase1: p1,
    phase4: null,
    onTickStart: (c) => p1.onTickStart(c),
    controller: (n) => (n.index === p1.boss.index ? p1.controller : undefined),
    status: () => (p1.over() ? 'won' : 'running'),
    practice: (id, c) => p1.practice(id, c),
    onPlayerHit: (damage, label) => p1.onPlayerHit(damage, label),
    onPlayerAttack: (_target, c) => p1.onPlayerAttack(c),
    markers: (world) => p1Markers(p1.view(), world, opts),
    overlay: (world) => {
      const v = p1.view();
      if (v.ending) return [];
      return [...bossMarker(v.boss, v.style, opts), ...asOverlay(p1Markers(v, world, opts)), ...p1Timer(v, world, opts)];
    },
  };
}

const asOverlay = (ms: readonly TileMarker[]): OverlayItem[] => ms.map((m) => ({ kind: 'marker', ...m }));
