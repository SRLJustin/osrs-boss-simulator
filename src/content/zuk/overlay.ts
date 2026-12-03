// The wave-69 helper overlay for the sim: the glyph cover box
// live and predicted (separate modes before and after the healers), the tile safespot areas against Jad, the set
// and the Jad healers (safespots.ts), ticks on Zuk / the glyph / Jad / the set, healing MejJak and HurKot outlines
// and the prayer helper. Pure: reads the world and the fight view, returns items.

import type { OverlayItem, Prayer, World } from '../../shared';
import type { ZukView } from './fight';
import { coverTiles } from './glyph';
import { SAFESPOTS } from './data';
import { RANGE, safespotAreas, type SafespotNpc } from './safespots';

/** InfernoZukShieldDisplayMode. */
export const SHIELD_MODES = ['Off', 'Live', 'Predict', 'Live and Predict'] as const;
export type ShieldMode = (typeof SHIELD_MODES)[number];

export interface OverlayOptions {
  readonly shieldBefore: ShieldMode;
  readonly shieldAfter: ShieldMode;
  readonly ticksZuk: boolean;
  readonly ticksShield: boolean;
  readonly ticksJad: boolean;
  readonly ticksSet: boolean;
  readonly activeHealers: boolean;
  readonly prayerHelper: boolean;
  readonly safespots: boolean;
  /** Tile safespots per npc kind, area display. */
  readonly safespotsJad: boolean;
  readonly safespotsRanger: boolean;
  readonly safespotsMager: boolean;
  readonly safespotsHealers: boolean;
  readonly activeHealersJad: boolean;
}

const mode = (v: unknown, d: ShieldMode): ShieldMode => ((SHIELD_MODES as readonly unknown[]).includes(v) ? (v as ShieldMode) : d);

/** Defaults follow InfernoConfig (shield: Predict before healers, Live after). */
export function readOverlayOptions(o: Readonly<Record<string, boolean | string>>): OverlayOptions {
  return {
    shieldBefore: mode(o.ovShieldBefore, 'Predict'),
    shieldAfter: mode(o.ovShieldAfter, 'Live'),
    ticksZuk: o.ovTicksZuk !== false,
    ticksShield: o.ovTicksShield === true,
    ticksJad: o.ovTicksJad !== false,
    ticksSet: o.ovTicksSet !== false,
    activeHealers: o.ovActiveHealers !== false,
    prayerHelper: o.ovPrayer !== false,
    safespots: o.ovSafespots === true,
    safespotsJad: o.ovSafespotsJad !== false,
    safespotsRanger: o.ovSafespotsRanger !== false,
    safespotsMager: o.ovSafespotsMager !== false,
    safespotsHealers: o.ovSafespotsHealers !== false,
    activeHealersJad: o.ovActiveHealersJad !== false,
  };
}

/** Attack colours (normal, critical on the last tick). */
const COLOR = {
  unknown: ['#ffffff', '#808080'],
  melee: ['#ffc800', '#ff0000'],
  ranged: ['#00ff00', '#008000'],
  magic: ['#00ffff', '#0000ff'],
} as const;
const colorOf = (style: keyof typeof COLOR, ticks: number): string => COLOR[style][ticks === 1 ? 1 : 0];
/** Safespot colour ids 0 (live, white) and 2 (predicted, green); wiki spots in yellow (4). */
const LIVE = '#ffffff';
const PREDICTED = '#00ff00';
const WIKI = '#ffff00';
const PROTECT: Record<'melee' | 'ranged' | 'magic', Prayer> = { melee: 'protect_from_melee', ranged: 'protect_from_missiles', magic: 'protect_from_magic' };

export function buildOverlay(w: World, v: ZukView, o: OverlayOptions): OverlayItem[] {
  const out: OverlayItem[] = [];
  const now = w.tick;
  if (v.deathTick >= 0 || v.zuk.dead) return out;
  const zukTicks = v.nextAttack - now;
  const glyph = v.glyph;

  // Shield safespots: live box on the glyph now, predicted box where it will be on Zuk's next decision.
  const m = v.enraged ? o.shieldAfter : o.shieldBefore;
  if (glyph && m !== 'Off') {
    if (m === 'Live' || m === 'Live and Predict') out.push({ kind: 'tiles', id: 'shieldLive', tiles: coverTiles(glyph.tile.x), color: LIVE });
    if (m === 'Predict' || m === 'Live and Predict') {
      const x = v.tracker.predict(glyph.tile.x, zukTicks);
      if (x !== null) out.push({ kind: 'tiles', id: 'shieldPredicted', tiles: coverTiles(x), color: PREDICTED });
    }
  }
  if (o.safespots && !v.enraged) out.push({ kind: 'tiles', id: 'wikiSafespots', tiles: SAFESPOTS, color: WIKI });

  // Tile safespots around the player against JalTok-Jad, the ranger, the mager and the Jad healers.
  const counted: SafespotNpc[] = [];
  for (const n of w.npcs) {
    if (n.dead) continue;
    const role = v.role(n.index);
    const area = { ...n.tile, size: n.spawn.size };
    if (role === 'jad' && o.safespotsJad) counted.push({ area, attack: 'unknown', range: RANGE.jad, jad: true });
    if (role === 'xil' && o.safespotsRanger) counted.push({ area, attack: 'ranged', range: RANGE.ranger, jad: false });
    if (role === 'zek' && o.safespotsMager) counted.push({ area, attack: 'magic', range: RANGE.mager, jad: false });
    if (role === 'hurkot' && o.safespotsHealers) counted.push({ area, attack: 'unknown', range: RANGE.healer, jad: false });
  }
  if (!w.player.dead) out.push(...safespotAreas(w, counted));

  if (zukTicks > 0) {
    if (o.ticksZuk) out.push({ kind: 'actorText', actor: v.zuk.key, text: String(zukTicks), color: colorOf('unknown', zukTicks), dy: 0 });
    if (o.ticksShield && glyph) out.push({ kind: 'actorText', actor: glyph.key, text: String(zukTicks), color: colorOf('unknown', zukTicks), dy: 0 });
  }

  // Prayer helper candidates: [ticks, priority (Jad 0, mager 1, ranger 2), style].
  const next: { ticks: number; prio: number; style: 'melee' | 'ranged' | 'magic' }[] = [];
  for (const n of w.npcs) {
    if (n.dead) continue;
    const role = v.role(n.index);
    const a = v.add(n.index);
    if (!role || !a) continue;
    if (role === 'jad') {
      const p = v.jadPending;
      const ticks = p ? p.tick - now : a.nextAttack - now;
      if (o.ticksJad && ticks > 0) out.push({ kind: 'actorText', actor: n.key, text: String(ticks), color: p ? colorOf(p.style, ticks) : colorOf('unknown', ticks), dy: 0 });
      if (p && a.onPlayer && ticks > 0) next.push({ ticks, prio: 0, style: p.style });
    } else if (role === 'xil' || role === 'zek') {
      const ticks = a.nextAttack - now;
      const inReach = role === 'xil' ? w.distance({ ...n.tile, size: n.spawn.size }, { ...w.player.tile, size: 1 }) === 1 : w.inMeleeRange({ ...n.tile, size: n.spawn.size }, { ...w.player.tile, size: 1 });
      const style = a.onPlayer && inReach ? 'melee' : role === 'xil' ? 'ranged' : 'magic';
      if (o.ticksSet && ticks > 0) out.push({ kind: 'actorText', actor: n.key, text: String(ticks), color: colorOf(style, ticks), dy: 0 });
      if (a.onPlayer && ticks > 0) next.push({ ticks, prio: role === 'zek' ? 1 : 2, style });
    } else if (role === 'mejjak' && a.healing && o.activeHealers) {
      out.push({ kind: 'actorOutline', actor: n.key, color: '#00ffff' });
    } else if (role === 'hurkot' && a.healing && o.activeHealersJad) {
      // indicateActiveHealerJad: a Jad healer not on the player is still healing him.
      out.push({ kind: 'actorOutline', actor: n.key, color: '#00ffff' });
    }
  }
  if (o.prayerHelper && next.length > 0) {
    next.sort((a, b) => a.ticks - b.ticks || a.prio - b.prio);
    const first = next[0]!;
    out.push({ kind: 'prayer', prayer: PROTECT[first.style], ticks: first.ticks, color: colorOf(first.style, first.ticks) });
  }
  return out;
}
