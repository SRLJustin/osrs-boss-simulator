// Every encounter offers the setup's Auto-Prepot and quick prayer options, on by default.

import { describe, expect, it } from 'vitest';
import { SETUP_OPTION } from '../shared';
import { ENCOUNTERS } from '.';

describe('setup options', () => {
  it.each(ENCOUNTERS)('$info.id lists Auto-Prepot and quick prayers on', (enc) => {
    for (const id of Object.values(SETUP_OPTION)) expect(enc.info.options.find((o) => o.id === id)?.default).toBe(true);
  });
});
