import { describe, expect, it } from 'vitest';
import type { EncounterInfo, EncounterOptionDef } from '../../shared';
import { jadEncounter } from '../../content/jad';
import { ENCOUNTERS } from '../../content';
import { ocellusEncounter } from '../../content/ocellus';
import { readOptions } from '../../content/ocellus/options';
import { CSS } from './dom';
import {
  changedOptions, compactChoice, defaultOptions, DOLL, emptyLoadout, optionSections, optionTip, prayerBook, presetItemIds, rowsBelow, setupViews,
  toggleQuickPrayer, variantForKey, variantInfo, withVariant,
} from './encounter';
import { SETUP_CSS } from './setupCss';

describe('setup modal', () => {
  it('lists the preset and loadout items first on an empty search', () => {
    const info = { presets: [{ ...emptyLoadout(), equipment: { weapon: { id: 20997, qty: 1 } } }] } as unknown as EncounterInfo;
    const current = { ...emptyLoadout(), inventory: [{ id: 6685, qty: 1 }] };
    expect([...presetItemIds(info, current)].sort()).toEqual([20997, 6685].sort());
  });

  it('lays the doll out as the game does: legs alone, then hands, feet, ring', () => {
    expect(DOLL.slice(9)).toEqual([null, 'legs', null, 'hands', 'feet', 'ring']);
    expect(DOLL.filter(Boolean)).toHaveLength(12);
  });

  it('puts Deadeye and Mystic Vigour in the cells of Eagle Eye and Mystic Might', () => {
    const plain = prayerBook(false);
    const unlocked = prayerBook(true);
    expect(plain).toHaveLength(29);
    expect(unlocked.indexOf('deadeye')).toBe(plain.indexOf('eagle_eye'));
    expect(unlocked.indexOf('mystic_vigour')).toBe(plain.indexOf('mystic_might'));
  });

  it('keeps one overhead and turns off clashing quick prayers', () => {
    let q = toggleQuickPrayer([], 'protect_from_magic');
    q = toggleQuickPrayer(q, 'protect_from_missiles');
    expect(q).toEqual(['protect_from_missiles']);
    q = toggleQuickPrayer(q, 'piety');
    q = toggleQuickPrayer(q, 'rigour');
    expect(q).toEqual(['protect_from_missiles', 'rigour']);
    q = toggleQuickPrayer(['clarity_of_thought', 'burst_of_strength', 'thick_skin'], 'sharp_eye');
    expect(q).toEqual(['thick_skin', 'sharp_eye']);
    expect(toggleQuickPrayer(['rigour'], 'rigour')).toEqual([]);
  });

  it('fits 1280x720: modal clamps to 1248 wide and the three panels to 400 + 372 + rest', () => {
    expect(SETUP_CSS).toMatch(/width: clamp\(1248px, calc\(100vw - 32px\), 1360px\)/);
    expect(SETUP_CSS).toMatch(/grid-template-columns: 400px 372px minmax\(0, 1fr\)/);
    expect(SETUP_CSS).toMatch(/\.seg \{ display: flex; flex-wrap: wrap;/);
  });

  it('draws every segment of a choice with a full border, the chosen one gold on top of its neighbours', () => {
    // A segment without its left border loses that side when a row wraps; a selected one under its neighbour loses its right side.
    expect(SETUP_CSS).not.toMatch(/\.seg button[^{]*\{[^}]*border-left-width: 0/);
    expect(SETUP_CSS).toMatch(/\.seg button \{[^}]*margin-left: -1px;[^}]*border: 1px solid/);
    expect(SETUP_CSS).toMatch(/\.seg button\.on \{ z-index: 2;[^}]*border-color: var\(--m-gold\)/);
    expect(CSS).toMatch(/\.rl-seg button:hover, \.rl-seg button\.on \{ z-index: 1; \}/);
  });
});

describe('countdown', () => {
  it('lets every click through to the canvas while the fight starts', () => {
    expect(CSS).toMatch(/\.rl-passthrough \* \{ pointer-events: none !important; \}/);
  });
});

describe('setup modal fits its panels', () => {
  it('scrolls the boost preview inside its own box, never the Skills tab', () => {
    expect(SETUP_CSS).toMatch(/\.pbody\.stack \{ display: flex; flex-direction: column; overflow: hidden; \}/);
    expect(SETUP_CSS).toMatch(/\.pbody\.stack > \.boosts \{ flex: 1 1 0; min-height: \d+px; overflow-y: auto; \}/);
  });

  // Row heights measured in Edge at 1280x720, where the options box is 508 px tall (w9 audit: every encounter,
  // three sizes, no control outside its box). Per section: choices first, a row each (two if the buttons wrap),
  // then the toggles two to a row, a row two lines tall when either label passes 23 characters. The
  // helpers are not counted: they scroll in their own box (at least HELPERS_MIN tall) under the other sections.
  const OPTIONS_BOX_720 = 508;
  const HELPERS_MIN = 92;
  const optionsHeight = (opts: readonly EncounterOptionDef[]): number => {
    let h = 20 + HELPERS_MIN;
    for (const s of optionSections(opts)) {
      if (s.id === 'assists') continue;
      h += 23;
      // Compact choices (Sol's tiers) share a row two by two.
      h += Math.ceil(s.choices.filter(compactChoice).length / 2) * 28;
      for (const o of s.choices) {
        if (o.kind !== 'choice' || compactChoice(o)) continue;
        const width = o.label.length * 7 + 8 + o.choices.reduce((w, c) => w + Math.max(36, c.length * 7 + 16), 0);
        // Three or more lines put the label on its own row (Yama's Contract: 101 px at 1280x720).
        const lines = Math.ceil(width / 400);
        h += (lines === 1 ? 26 : lines === 2 ? 46 : 23 + lines * 26) + 2;
      }
      for (let i = 0; i < s.toggles.length; i += 2) h += (s.toggles.slice(i, i + 2).some((o) => o.label.length > 23) ? 37 : 28) + 2;
    }
    return h;
  };
  it.each(ENCOUNTERS)('lists every $info.id option inside the 1280x720 options box', (enc) => {
    expect(optionsHeight(enc.info.options)).toBeLessThanOrEqual(OPTIONS_BOX_720);
    for (const view of setupViews(enc.info)) expect(optionsHeight(view.options)).toBeLessThanOrEqual(OPTIONS_BOX_720);
  });

  it.each(ENCOUNTERS)('turns every $info.id helper on by default', (enc) => {
    const helpers = enc.info.options.filter((o) => o.section === 'assists');
    expect(helpers.length).toBeGreaterThan(0);
    for (const o of helpers) expect(o.default === true || (o.kind === 'choice' && o.default !== 'Off')).toBe(true);
  });

  it('lays the helpers three to a row in their own scroll box, with a scroll cue', () => {
    expect(SETUP_CSS).toMatch(/\.opts \.hgrid \{ display: grid; grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
    expect(SETUP_CSS).toMatch(new RegExp(`\\.opts \\.grp\\.helpers \\{ flex: 1 1 0; min-height: ${HELPERS_MIN}px;`));
    expect(SETUP_CSS).toMatch(/\.opts \.hbox \{[^}]*overflow-y: auto;/);
    expect(SETUP_CSS).toMatch(/\.cue \{ position: sticky; bottom: 0;/);
  });

  it('counts the rows the scroll cue names: those ending below the box', () => {
    expect(rowsBelow(500, [100, 480, 501, 502, 560])).toBe(2);
    expect(rowsBelow(500, [100, 499])).toBe(0);
  });

  it('lists choices before toggles in each section, so no toggle sits alone between two choices', () => {
    const t = (id: string, section: EncounterOptionDef['section']): EncounterOptionDef => ({ kind: 'toggle', id, section, label: id, default: true });
    const c = (id: string, section: EncounterOptionDef['section']): EncounterOptionDef => ({ kind: 'choice', id, section, label: id, choices: ['A', 'B'], default: 'A' });
    const s = optionSections([t('a', 'mechanics'), c('b', 'mechanics'), t('c', 'mechanics'), t('d', 'preparation')]);
    expect(s.map((x) => x.title)).toEqual(['Fight start', 'Boss mechanics']);
    expect(s[1]!.choices.map((o) => o.id)).toEqual(['b']);
    expect(s[1]!.toggles.map((o) => o.id)).toEqual(['a', 'c']);
  });

  it('counts the options changed from their defaults and names the default in the hover text', () => {
    const info = jadEncounter.info;
    const opts = { ...defaultOptions(info) };
    expect(changedOptions(info, opts)).toEqual([]);
    const toggle = info.options.find((o) => o.kind === 'toggle')!;
    opts[toggle.id] = !toggle.default;
    expect(changedOptions(info, opts)).toEqual([toggle.id]);
    expect(optionTip({ kind: 'toggle', id: 'x', section: 'assists', label: 'X', help: 'Does X.', default: false })).toBe('Does X. Default: Off.');
    expect(optionTip({ kind: 'choice', id: 'y', section: 'mechanics', label: 'Y', choices: ['Random', 'Magic'], default: 'Random' })).toBe('Default: Random.');
  });

  it('makes each option row one hover and click target that never resizes when toggled', () => {
    expect(SETUP_CSS).toMatch(/\.rl-setup button\.opt \{ width: 100%;/);
    expect(SETUP_CSS).toMatch(/\.rl-setup \.opt > \.switch \{ flex: 0 0 34px;/);
    expect(SETUP_CSS).toMatch(/\.rl-setup \.opt\.changed::before \{ background:/);
    expect(SETUP_CSS).not.toMatch(/\.opt\.changed[^{]*\{[^}]*(padding|margin|height|font-weight)/);
  });

  it('gives the options the whole third panel: setup totals sit under the player tabs, tips float in the modal', () => {
    expect(SETUP_CSS).toMatch(/\.opts \.grp \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(SETUP_CSS).toMatch(/\.rl-setup \.tip \{ position: absolute;/);
    expect(SETUP_CSS).not.toMatch(/data-tip/);
  });

  it('shows preset names in full: the name wraps, never ellipsis', () => {
    const rule = SETUP_CSS.match(/\.lname button \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/white-space: normal/);
    expect(rule).not.toMatch(/ellipsis|max-width/);
  });

  it('keeps the dose of a search result visible: the base name truncates, the variant never shrinks', () => {
    expect(SETUP_CSS).toMatch(/\.drop \.opt \.nm b \{[^}]*text-overflow: ellipsis/);
    expect(SETUP_CSS).toMatch(/\.drop \.opt \.nm i \{ flex: 0 0 auto;/);
    expect(SETUP_CSS).toMatch(/\.drop \.opt \.txt \{[^}]*flex-direction: column/);
  });
});

describe('variant chooser (Ocellus phases)', () => {
  const info = ocellusEncounter.info;
  const v = (value: string) => info.variants!.list.find((x) => x.value === value)!;

  it('asks Phase 1 or Phase 4 on keys 1 and 4 before the setup; the phase is no setup option', () => {
    expect(info.variants!.list.map((x) => [x.label, x.key])).toEqual([['Phase 1', '1'], ['Phase 4', '4']]);
    expect(variantForKey(info, '4')).toBe(v('Phase 4'));
    expect(variantForKey(info, '2')).toBeUndefined();
    expect(info.options.some((o) => o.id === info.variants!.optionId)).toBe(false);
  });

  it('shows only the chosen phase: the five wiki example setups and its own options', () => {
    const p4 = variantInfo(info, v('Phase 4'));
    const names = ['Tonalztics + Tbow', 'Inquisitor + Tbow', 'Oathplate + ACB', 'Eclipse + ACB', 'Void + DCB'];
    expect(p4.presets.map((p) => p.name)).toEqual(names);
    expect(variantInfo(info, v('Phase 1')).presets.map((p) => p.name)).toEqual(names);
    const ids = p4.options.map((o) => o.id);
    expect(ids).toContain('p4Wind');
    expect(ids).not.toContain('p1Volleys');
    expect(ids).not.toContain('ovCracks');
    expect(variantInfo(info, v('Phase 1')).options.map((o) => o.id)).not.toContain('quadrant');
    expect(p4.variants).toBeUndefined();
  });

  it('starts the chosen phase: the request carries it, so restart and replays keep it', () => {
    expect(withVariant(info, v('Phase 4'), { invincible: true })).toEqual({ invincible: true, phase: 'Phase 4' });
    expect(readOptions(withVariant(info, v('Phase 4'), defaultOptions(variantInfo(info, v('Phase 4'))))).phase).toBe('Phase 4');
    expect(withVariant(jadEncounter.info, v('Phase 4'), { a: true })).toEqual({ a: true });
  });

  it('styles the chooser like the setup screen, small', () => {
    expect(SETUP_CSS).toMatch(/\.rl-setup\.chooser \{ width: min\(440px/);
  });
});
