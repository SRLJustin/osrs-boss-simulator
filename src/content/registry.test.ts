// The contract every content module meets (docs/adding-a-boss.md); a boss added to ENCOUNTERS is checked here.

import { describe, expect, it } from 'vitest';
import { INVENTORY_SIZE, type Encounter, type EncounterOptions } from '../shared';
import { exampleEncounter } from './_example';
import { ENCOUNTERS } from '.';

const defaults = (e: Encounter): EncounterOptions => Object.fromEntries(e.info.options.map((o) => [o.id, o.default]));
const unique = (xs: readonly string[]): boolean => new Set(xs).size === xs.length;

describe('encounter registry', () => {
  it('has unique encounter ids', () => {
    expect(unique(ENCOUNTERS.map((e) => e.info.id))).toBe(true);
  });

  it.each([...ENCOUNTERS, exampleEncounter])('$info.id meets the content contract', (e) => {
    const o = defaults(e);
    expect(e.info.presets.length).toBeGreaterThan(0);
    for (const p of e.info.presets) expect(p.inventory).toHaveLength(INVENTORY_SIZE);
    expect(unique(e.info.options.map((x) => x.id))).toBe(true);
    for (const x of e.info.options) if (x.kind === 'choice') expect(x.choices).toContain(x.default);
    expect(unique(e.info.practice.map((x) => x.id))).toBe(true);
    const m = e.assets(o);
    expect(m.npcs).toContain(e.info.lobbyNpcId);
    for (const r of e.regions(o)) expect(m.regions).toContain(r);
  });
});
