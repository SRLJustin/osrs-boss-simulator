// Every extra option is on by default and Invincible is on.

import { describe, expect, it } from 'vitest';
import { SETUP_OPTION } from '../shared';
import { ocellusEncounter } from './ocellus';
import { solEncounter } from './sol';
import { zukEncounter } from './zuk';

describe('encounter defaults', () => {
  it.each([zukEncounter, ocellusEncounter, solEncounter])('$info.id: extra options on, Invincible on', (enc) => {
    const opts = enc.info.options;
    for (const o of opts.filter((x) => x.section === 'extra')) expect(o.kind === 'toggle' ? o.default : o.default !== 'Off').toBe(true);
    expect(opts.find((o) => o.id === SETUP_OPTION.invincible)?.default).toBe(true);
  });
});
