import { describe, expect, it } from 'vitest';
import { embedCommand, npcSlotId, npcSlotInfo, parseEmbed } from './embed';

const KNOWN = ['jad', 'zuk', 'verzik', 'sol'];

describe('stage embed query', () => {
  it('is off without embed=stage', () => {
    expect(parseEmbed('', KNOWN)).toBeNull();
    expect(parseEmbed('?embed=other&bosses=jad', KNOWN)).toBeNull();
  });

  it('keeps the asked ids in order, drops unknown and repeated ones, every boss when none is left', () => {
    expect(parseEmbed('?embed=stage&bosses=zuk,x,jad,zuk&front=jad', KNOWN)).toMatchObject({ bosses: ['zuk', 'jad'], front: 'jad' });
    expect(parseEmbed('?embed=stage&bosses=', KNOWN)).toMatchObject({ bosses: null, front: null });
    expect(parseEmbed('?embed=stage&bosses=x,y', KNOWN)).toMatchObject({ bosses: null, front: null });
    expect(parseEmbed('?embed=stage', KNOWN)).toMatchObject({ bosses: null, front: null });
  });

  it('fits one camera on every slot unless fit=front asks for the front slot\'s own fit', () => {
    expect(parseEmbed('?embed=stage', KNOWN)?.fit).toBe('ring');
    expect(parseEmbed('?embed=stage&fit=other', KNOWN)?.fit).toBe('ring');
    expect(parseEmbed('?embed=stage&bosses=jad&fit=front', KNOWN)?.fit).toBe('front');
  });
});

describe('stage embed npc slots', () => {
  it('reads npc:<id> keys in bosses and npcs ids after them, in order, without repeats', () => {
    expect(parseEmbed('?embed=stage&bosses=zuk,npc:2215,jad&npcs=12345,2215&front=npc:2215', KNOWN)).toMatchObject({
      bosses: ['zuk', 'npc:2215', 'jad', 'npc:12345'], front: 'npc:2215',
    });
    expect(parseEmbed('?embed=stage&npcs=7,8', KNOWN)).toMatchObject({ bosses: ['npc:7', 'npc:8'], front: null });
  });

  it('drops keys that are neither a known boss nor npc:<digits>', () => {
    expect(parseEmbed('?embed=stage&bosses=npc:,npc:x,npc:-1,npc:1.5&npcs=a,,3', KNOWN)).toMatchObject({ bosses: ['npc:3'], front: null });
  });

  it('npcSlotId reads only npc keys', () => {
    expect(npcSlotId('npc:2215')).toBe(2215);
    expect(npcSlotId('jad')).toBeNull();
    expect(npcSlotId('npc:2215x')).toBeNull();
  });

  it('a slot info has the slot key as its id and the npc as its lobby npc', () => {
    expect(npcSlotInfo(2215, 'General Graardor')).toMatchObject({ id: 'npc:2215', name: 'General Graardor', lobbyNpcId: 2215, tags: [] });
    expect(npcSlotInfo(5, '').name).toBe('Npc 5');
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
