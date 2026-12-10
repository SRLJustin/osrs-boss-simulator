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

  // Boss select showcase seqs (docs/adding-a-boss.md): every boss lists some unless its lobby npc has no seq to play.
  const NO_SHOWCASE = ['sandbox'];
  const data = import.meta.glob<string>('./*/data.ts', { query: '?raw', import: 'default', eager: true });
  it.each(ENCOUNTERS.map((e) => [e.info.id, e] as const))('%s lists showcase seqs from its own data module', (id, e) => {
    const s = e.info.showcase;
    if (NO_SHOWCASE.includes(id)) return void expect(s).toBeUndefined();
    expect(s, `${id} has a showcase block`).toBeDefined();
    expect(s!.seqs.length).toBeGreaterThanOrEqual(1);
    expect(s!.seqs.length).toBeLessThanOrEqual(5);
    expect(unique(s!.seqs.map(String))).toBe(true);
    const src = data[`./${id}/data.ts`];
    expect(src, `${id}/data.ts`).toBeDefined();
    for (const seq of s!.seqs) {
      expect(Number.isInteger(seq) && seq >= 0, `${id} seq ${seq}`).toBe(true);
      expect(src, `${id} seq ${seq} is in its data.ts`).toMatch(new RegExp(`\\b${seq}\\b`));
    }
  });
});
