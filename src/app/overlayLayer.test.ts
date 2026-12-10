import { describe, expect, it } from 'vitest';
import { colourSegments } from './overlayLayer';

describe('overlay text', () => {
  it('splits <col> tags into coloured segments (the Sol grapple call)', () => {
    expect(colourSegments('<col=ff0000>I\'LL BREAK YOUR <col=ffffff>LEGS<col=FF0000>!', '#ffff00')).toEqual([
      { text: "I'LL BREAK YOUR ", color: '#ff0000' }, { text: 'LEGS', color: '#ffffff' }, { text: '!', color: '#ff0000' },
    ]);
    expect(colourSegments('plain', '#ffff00')).toEqual([{ text: 'plain', color: '#ffff00' }]);
  });
});
