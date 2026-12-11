// Setup options of the Ocellus encounter (ids used by index.ts and read by the fights).

import { SETUP_OPTIONS, type EncounterContext, type EncounterOptionDef } from '../../shared';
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
  { kind: 'toggle', id: 'p4Deflect', section: 'mechanics', label: 'P4 deflects', help: 'Deflect Melee while he floats until his first quadrant attack, Deflect Missiles while the void is around him: the damage hits you instead.', default: true },
];

/** Option id the phase chooser sets (info.variants); not a setup option. */
export const PHASE_OPTION = 'phase';

/** Options of the other phase, left out of the setup once a phase is chosen. */
export const P1_ONLY: readonly string[] = ['p1Volleys', 'p1Style', 'p1Charges', 'p1Middle'];
export const P4_ONLY: readonly string[] = ['quadrant', 'p4Wind', 'p4Attack', 'p4Style', 'p4Rifts', 'p4Void', 'p4Deflect'];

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
  };
}
