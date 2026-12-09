// Every encounter offers the setup's Auto-Prepot and quick prayer options on by default, and "On slayer task" off.

import { describe, expect, it } from 'vitest';
import { SETUP_OPTION } from '../shared';
import { ENCOUNTERS } from '.';

describe('setup options', () => {
  it.each(ENCOUNTERS)('$info.id lists Auto-Prepot and quick prayers on, the slayer task off', (enc) => {
    for (const [name, id] of Object.entries(SETUP_OPTION)) expect(enc.info.options.find((o) => o.id === id)?.default).toBe(name !== 'onTask');
  });
});
