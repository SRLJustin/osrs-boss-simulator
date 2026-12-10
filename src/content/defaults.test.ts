// Invincible is on by default.

import { describe, expect, it } from 'vitest';
import { SETUP_OPTION } from '../shared';
import { ocellusEncounter } from './ocellus';
import { solEncounter } from './sol';
import { zukEncounter } from './zuk';

describe('encounter defaults', () => {
  it.each([zukEncounter, ocellusEncounter, solEncounter])('$info.id: Invincible on', (enc) => {
    expect(enc.info.options.find((o) => o.id === SETUP_OPTION.invincible)?.default).toBe(true);
  });
});
