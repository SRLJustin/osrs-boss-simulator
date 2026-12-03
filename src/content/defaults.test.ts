// Every helper overlay is on by default, every encounter has a prayer helper, and Invincible is on.

import { describe, expect, it } from 'vitest';
import { PRAYER_HELPER_OPTION, SETUP_OPTION } from '../shared';
import { jadEncounter } from './jad';
import { ocellusEncounter } from './ocellus';
import { solEncounter } from './sol';
import { zukEncounter } from './zuk';

describe('encounter defaults', () => {
  it.each([jadEncounter, zukEncounter, ocellusEncounter, solEncounter])('$info.id: assists on, Invincible on', (enc) => {
    const opts = enc.info.options;
    for (const o of opts.filter((x) => x.section === 'assists')) expect(o.kind === 'toggle' ? o.default : o.default !== 'Off').toBe(true);
    expect(opts.find((o) => o.id === SETUP_OPTION.invincible)?.default).toBe(true);
  });

  // Ocellus's toggle gates the engine's helper; Sol's covers the triple attack.
  it.each([jadEncounter, zukEncounter, ocellusEncounter, solEncounter])('$info.id lists the prayer helper, on', (enc) => {
    expect(enc.info.options.find((o) => o.id === PRAYER_HELPER_OPTION)?.default).toBe(true);
  });
});
