// Test helpers (not shipped): the room from the ocellus.md 6 mask on plane 1, and an engine run that records
// every hit the fight queues (the queued spec is what most tests read; the engine rolls minHit..maxHit).

import ocellusMd from '../../../docs/bosses/ocellus.md?raw';
import { Collision, type ActorRef, type CombatEvent, type Encounter, type EncounterContext, type HitSpec, type InputPacket, type Loadout, type NpcController, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { PLANE } from './data';
import { createFight, type OcellusInstance } from './fight';
import { ocellusEncounter } from '.';

/** The mask's rows (top y 5685, first column x 4115). Only runs touching the row ends are walls: the '#'s
 * inside are tiles nobody stood on (ocellus.md 6). */
export function room() {
  const rows = [...ocellusMd.matchAll(/^(\d{4}) ([#.m]{25})$/gm)].map((m) => ({ y: Number(m[1]), row: m[2]! }));
  const y0 = Math.min(...rows.map((r) => r.y));
  const map = createCollisionMap(4115, y0, 25, rows.length);
  for (const { y, row } of rows) {
    // The room is mirror-symmetric (blocks at x 4115-4119 and 4135-4139, ocellus.md 6): the shorter run of each row.
    const lead0 = row.length - row.replace(/^#+/, '').length;
    const trail0 = row.length - row.replace(/#+$/, '').length;
    const lead = Math.min(lead0, trail0);
    const trail = lead;
    for (let i = 0; i < row.length; i++) if (i < lead || i >= row.length - trail) map.add(4115 + i, y, PLANE, Collision.Object);
  }
  return map;
}

export interface Queued {
  readonly tick: number;
  readonly hit: HitSpec;
}

function recording(c: EncounterContext, log: Queued[]): EncounterContext {
  return new Proxy(c, {
    get(target, key) {
      if (key === 'queueHit') return (h: HitSpec) => (log.push({ tick: target.now, hit: h }), target.queueHit(h));
      const v = Reflect.get(target, key) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
  });
}

export const PLAYER: ActorRef = { kind: 'player', pid: 0 };

export function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout(), collision = room()) {
  let ctx!: EncounterContext;
  let inst!: OcellusInstance;
  const queued: Queued[] = [];
  const enc: Encounter = {
    ...ocellusEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(recording(c, queued));
      const wrap = (ctl: NpcController | undefined): NpcController | undefined =>
        ctl && {
          tick: (n, cc) => ctl.tick(n, recording(cc, queued)),
          ...(ctl.onHit ? { onHit: (n, d, b, cc, s) => ctl.onHit!(n, d, b, recording(cc, queued), s) } : {}),
          ...(ctl.onDeath ? { onDeath: (n, cc) => ctl.onDeath!(n, recording(cc, queued)) } : {}),
          ...(ctl.modifyIncoming ? { modifyIncoming: (n, h, cc) => ctl.modifyIncoming!(n, h, recording(cc, queued)) } : {}),
        };
      return {
        onTickStart: (cc) => inst.onTickStart!(recording(cc, queued)),
        controller: (n) => wrap(inst.controller(n)),
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, recording(cc, queued)),
        ...(inst.onPlayerHit ? { onPlayerHit: (d, l, cc) => inst.onPlayerHit!(d, l, recording(cc, queued)) } : {}),
        ...(inst.onPlayerAttack ? { onPlayerAttack: (n, cc) => inst.onPlayerAttack!(n, recording(cc, queued)) } : {}),
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options, loadout: lo, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = () => engine.world.npcs.find((n) => n.spawn.boss)!;
  const view = (key: string) => engine.snapshot().actors.find((a) => a.key === key);
  const bossView = () => view(boss().key)!;
  /** Keeps the player alive so long runs only measure timing. */
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, ctx: () => ctx, inst: () => inst, queued, boss, bossView, view, heal, collision };
}

let pt = 0;
export const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });
export const pray =(prayer: 'protect_from_magic' | 'protect_from_missiles' | 'protect_from_melee'): InputPacket => ({ t: pt++, frameId: 0, kind: 'prayer', prayer });

/** Runs to tick `to` inclusive; `each` runs before each tick (place the player, heal). */
export function runTo(s: ReturnType<typeof start>, to: number, packets: Record<number, InputPacket[]> = {}, each?: (next: number) => void): TickReport[] {
  const out: TickReport[] = [];
  while (s.engine.world.tick < to) {
    const next = s.engine.world.tick + 1;
    each?.(next);
    out.push(s.engine.runTick(packets[next] ?? []));
  }
  return out;
}

export type Hit = Extract<CombatEvent, { kind: 'hit' }>;
export const hits = (rs: readonly TickReport[], label?: string): Hit[] =>
  rs.flatMap((r) => r.events).filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));
