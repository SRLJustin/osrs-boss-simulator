import { describe, expect, it } from 'vitest';
import { embedCommand, parseEmbed } from './embed';

const KNOWN = ['jad', 'zuk', 'verzik', 'sol'];

describe('stage embed query', () => {
  it('is off without embed=stage', () => {
    expect(parseEmbed('', KNOWN)).toBeNull();
    expect(parseEmbed('?embed=other&bosses=jad', KNOWN)).toBeNull();
  });

  it('keeps the asked ids in order, drops unknown and repeated ones, every boss when none is left', () => {
    expect(parseEmbed('?embed=stage&bosses=zuk,x,jad,zuk&front=jad', KNOWN)).toEqual({ bosses: ['zuk', 'jad'], front: 'jad' });
    expect(parseEmbed('?embed=stage&bosses=', KNOWN)).toEqual({ bosses: null, front: null });
    expect(parseEmbed('?embed=stage&bosses=x,y', KNOWN)).toEqual({ bosses: null, front: null });
    expect(parseEmbed('?embed=stage', KNOWN)).toEqual({ bosses: null, front: null });
  });
});

describe('stage embed messages', () => {
  it('reads sim:select and sim:hold, nothing else', () => {
    expect(embedCommand({ type: 'sim:select', id: 'jad' })).toEqual({ type: 'sim:select', id: 'jad' });
    expect(embedCommand({ type: 'sim:hold', on: true })).toEqual({ type: 'sim:hold', on: true });
    expect(embedCommand({ type: 'sim:hold' })).toEqual({ type: 'sim:hold', on: false });
    expect(embedCommand({ type: 'sim:select', id: 3 })).toBeNull();
    expect(embedCommand({ type: 'sim:ready' })).toBeNull();
    expect(embedCommand(null)).toBeNull();
    expect(embedCommand('sim:select')).toBeNull();
  });
});
