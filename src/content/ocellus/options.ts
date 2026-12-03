// Setup options of the Ocellus encounter (ids used by index.ts and read by the fights).

import { ATTACK_TILES_OPTION, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type EncounterContext, type EncounterOptionDef } from '../../shared';
import { QUADRANTS, type Quadrant } from './data';

export const PHASES = ['Phase 1', 'Phase 4'] as const;
export type Phase = (typeof PHASES)[number];

export const OPTION_DEFS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  {
    kind: 'toggle', id: 'teamDrain', section: 'preparation', label: 'Team Defence drain',
    help: "His Defence starts at the 60% cap (P1 129, P4 150), as a raid team's specs leave it.", default: true,
  },
  { kind: 'choice', id: 'quadrant', section: 'preparation', label: 'Phase 4 quadrant', help: 'The quadrant left for Phase 4.', choices: ['Random', ...QUADRANTS], default: 'Random' },
  { kind: 'toggle', id: 'p1Volleys', section: 'mechanics', label: 'P1 volleys', help: 'Magic and ranged volleys every 5 ticks, decided by your prayer on the tick they land.', default: true },
  { kind: 'choice', id: 'p1Style', section: 'mechanics', label: 'P1 volley style', choices: ['Random', 'Magic', 'Ranged'], default: 'Random' },
  { kind: 'toggle', id: 'p1Charges', section: 'mechanics', label: 'P1 corner charges', help: 'Seven crack lines then the explosion around him.', default: true },
  { kind: 'toggle', id: 'p1Middle', section: 'mechanics', label: 'P1 middle sets', help: 'At 2/3 and 1/4 hp: four middle charge sets and the expend.', default: true },
  { kind: 'toggle', id: 'p4Wind', section: 'mechanics', label: 'P4 wind and explosions', help: 'Half your hitpoints, your soul fragment, then six explosions on your tile. A one-tile step off each on its tick lets your next attack come at once.', default: true },
  { kind: 'toggle', id: 'p4Attack', section: 'mechanics', label: 'P4 quadrant attack', help: 'Decided by the matching protection prayer on the tick it lands.', default: true },
  { kind: 'choice', id: 'p4Style', section: 'mechanics', label: 'P4 attack style', choices: ['Random', 'Melee', 'Magic', 'Ranged'], default: 'Random' },
  { kind: 'toggle', id: 'p4Rifts', section: 'mechanics', label: 'P4 Void Rifts', help: 'Detonate on you 30 ticks after they spawn unless killed.', default: true },
  { kind: 'toggle', id: 'p4Void', section: 'mechanics', label: 'P4 void floor damage', help: 'The void floor hurts each tick you stand on it (amount is our guess).', default: true },
  { kind: 'toggle', id: 'p4Deflect', section: 'mechanics', label: 'P4 deflects', help: 'Melee deflected while he floats, ranged and magic while the void is around him.', default: true },
  { kind: 'toggle', id: 'ovCracks', section: 'assists', label: 'Charge cracks', help: 'The crack tile beside him to stand on, then the tile out of his explosion; each counts to the tick to step off it, from 5 ticks before.', default: true },
  { kind: 'toggle', id: 'ovP4Explosions', section: 'assists', label: 'P4 explosion tiles', help: 'A yellow count to the first explosion, then a red 1 on the tile the next one takes.', default: true },
  { kind: 'toggle', id: 'ovP4Void', section: 'assists', label: 'P4 void coming', help: 'The void floor counted to when it comes.', default: true },
  { kind: 'toggle', id: 'ovP4Orb', section: 'assists', label: 'P4 soul fragment', help: 'Your soul fragment counted to the last tick to pick it up.', default: true },
  { kind: 'toggle', id: 'ovTimer', section: 'assists', label: 'Attack timer', help: 'The ticks to his next attack on him, white, red on 1; in P4 each explosion on your tile.', default: true },
  { kind: 'toggle', id: 'ovSpecial', section: 'assists', label: 'Special counter', help: 'Under his timer, an icon of his next special and the ticks to it: a lunge for a charge set, a blast for the expend, a portal for the P4 quadrant attack.', default: true },
  { kind: 'toggle', id: 'ovBossMarker', section: 'assists', label: 'Boss marker', help: 'His tiles, in the colour of his last attack: red melee, green ranged, cyan magic.', default: true },
  { kind: 'toggle', id: 'ovRifts', section: 'assists', label: 'Void Rifts', help: 'Each P4 Void Rift\'s clickbox, filling up to when it detonates.', default: true },
  { kind: 'toggle', id: 'ovHintArrow', section: 'assists', label: 'Hint arrow', help: 'The game hint arrow over your P4 soul fragment while it can be picked up.', default: true },
  { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under Ocellus to attack him, instead of his clickbox.', default: true },
  { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'The protection prayer for his next volley or quadrant attack and the ticks left to switch; 1 is the last tick.', default: true },
];

/** Option id the phase chooser sets (info.variants); not a setup option. */
export const PHASE_OPTION = 'phase';

/** Options of the other phase, left out of the setup once a phase is chosen. */
export const P1_ONLY: readonly string[] = ['p1Volleys', 'p1Style', 'p1Charges', 'p1Middle', 'ovCracks'];
export const P4_ONLY: readonly string[] = ['quadrant', 'p4Wind', 'p4Attack', 'p4Style', 'p4Rifts', 'p4Void', 'p4Deflect', 'ovP4Explosions', 'ovP4Void', 'ovP4Orb', 'ovRifts', 'ovHintArrow'];

export interface OcellusOptions {
  readonly teamDrain: boolean;
  readonly phase: Phase;
  readonly quadrant: Quadrant | 'Random';
  readonly p1Volleys: boolean;
  readonly p1Style: 'Random' | 'Magic' | 'Ranged';
  readonly p1Charges: boolean;
  readonly p1Middle: boolean;
  readonly p4Wind: boolean;
  readonly p4Attack: boolean;
  readonly p4Style: 'Random' | 'Melee' | 'Magic' | 'Ranged';
  readonly p4Rifts: boolean;
  readonly p4Void: boolean;
  readonly p4Deflect: boolean;
  readonly ovCracks: boolean;
  readonly ovP4Explosions: boolean;
  readonly ovP4Void: boolean;
  readonly ovP4Orb: boolean;
  readonly ovTimer: boolean;
  readonly ovSpecial: boolean;
  readonly ovHintArrow: boolean;
  readonly ovBossMarker: boolean;
  readonly ovRifts: boolean;
}

export function readOptions(o: EncounterContext['options']): OcellusOptions {
  const on = (id: string): boolean => o[id] !== false;
  const pick = <T extends string>(id: string, allowed: readonly T[], fallback: T): T => (allowed.includes(o[id] as T) ? (o[id] as T) : fallback);
  return {
    teamDrain: on('teamDrain'),
    phase: pick(PHASE_OPTION, PHASES, 'Phase 1'),
    quadrant: pick('quadrant', ['Random', ...QUADRANTS] as const, 'Random'),
    p1Volleys: on('p1Volleys'),
    p1Style: pick('p1Style', ['Random', 'Magic', 'Ranged'] as const, 'Random'),
    p1Charges: on('p1Charges'),
    p1Middle: on('p1Middle'),
    p4Wind: on('p4Wind'),
    p4Attack: on('p4Attack'),
    p4Style: pick('p4Style', ['Random', 'Melee', 'Magic', 'Ranged'] as const, 'Random'),
    p4Rifts: on('p4Rifts'),
    p4Void: on('p4Void'),
    p4Deflect: on('p4Deflect'),
    ovCracks: on('ovCracks'),
    ovP4Explosions: on('ovP4Explosions'),
    ovP4Void: on('ovP4Void'),
    ovP4Orb: on('ovP4Orb'),
    ovTimer: on('ovTimer'),
    ovSpecial: on('ovSpecial'),
    ovHintArrow: on('ovHintArrow'),
    ovBossMarker: on('ovBossMarker'),
    ovRifts: on('ovRifts'),
  };
}
