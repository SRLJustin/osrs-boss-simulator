import { describe, expect, it } from 'vitest';
import { buildCastMenu } from '../menu/entries';
import { SPELLBOOK_ROWS, type ActorView, type InputPacket, type ItemStack, type MenuContext, type PlayerHud } from '../../shared';
import type { HudEnv } from './env';
import { activeAutocast, autocastEntries, autocastList, autocastPick, autocastRects } from './autocast';
import { HOME_TELE_NAME, homeTeleRect, spellbookEntries, spellRect, spellUsable } from './spellbook';

const content = { x: 550, y: 210, w: 190, h: 261 };
const lvl = (n: number) => ({ base: n, current: n });
const hud = (over: Partial<PlayerHud> = {}): PlayerHud =>
  ({
    skills: { attack: lvl(99), strength: lvl(99), defence: lvl(99), ranged: lvl(99), magic: lvl(99), prayer: lvl(99), hitpoints: lvl(99), agility: lvl(99) },
    inventory: [], equipment: {}, spellbook: 'ancient', ...over,
  }) as unknown as PlayerHud;
const center = (r: { x: number; y: number; w: number; h: number }) => [r.x + r.w / 2, r.y + r.h / 2] as const;
const fakeEnv = () => {
  const sent: InputPacket[] = [];
  const said: string[] = [];
  let homes = 0;
  const env = {
    input: { push: (p: InputPacket) => sent.push(p) }, menuDeps: { frameId: () => 7 }, homeTeleport: () => homes++,
    clientMessage: (t: string) => said.push(t), spellTarget: { selected: null as number | null },
  } as unknown as HudEnv;
  return { env, sent, said, homes: () => homes };
};

describe('spellbook tab', () => {
  it('Lumbridge Home Teleport goes to the boss select screen at once, with no cast, and a green target as in game', () => {
    const f = fakeEnv();
    const [x, y] = center(homeTeleRect(content));
    const entries = spellbookEntries(f.env, content, x, y);
    expect(entries.map((e) => e.option)).toEqual(['Cast', 'Cancel']);
    expect(entries[0]).toMatchObject({ target: HOME_TELE_NAME, targetColor: 'spell' });
    entries[0]!.select(123);
    expect(f.homes()).toBe(1);
    expect(f.sent).toEqual([]);
    // Between two icons: nothing.
    expect(spellbookEntries(f.env, content, content.x + 1, content.y + 1)).toEqual([]);
  });

  it('lays the whole book out in the tab, in the cache order', () => {
    for (const book of ['standard', 'ancient', 'lunar', 'arceuus'] as const) {
      const n = SPELLBOOK_ROWS[book].length;
      const last = spellRect(content, book, n - 1);
      expect(last.y + last.h).toBeLessThanOrEqual(content.y + content.h);
      expect(last.x + last.w).toBeLessThanOrEqual(content.x + content.w);
    }
    expect(SPELLBOOK_ROWS.ancient.map((r) => r.name).slice(-2)).toEqual(['Ice Barrage', 'Ghorrock Teleport']);
  });

  it('shows a spell on only with the level and the runes (pouch included)', () => {
    const ib = SPELLBOOK_ROWS.ancient.find((r) => r.name === 'Ice Barrage')!;
    const pouch: ItemStack[] = [{ id: 560, qty: 4 }, { id: 565, qty: 2 }, { id: 555, qty: 6 }];
    expect(spellUsable(hud({ runePouch: pouch }), ib)).toBe(true);
    expect(spellUsable(hud({ runePouch: pouch.slice(0, 2) }), ib)).toBe(false);
  });

  it('selects a combat spell, and the world menu then casts it on an npc', () => {
    const f = fakeEnv();
    const i = SPELLBOOK_ROWS.ancient.findIndex((r) => r.name === 'Ice Barrage');
    const [x, y] = center(spellRect(content, 'ancient', i));
    spellbookEntries(f.env, content, x, y, hud())[0]!.select(1);
    expect(f.env.spellTarget!.selected).toBe(4651);
    const actor = { key: 'n3', kind: 'npc', name: 'Ocellus', combatLevel: 900, dead: false } as unknown as ActorView;
    const ctx = { actors: ['n3'], tile: null, snapshot: { actors: [actor] }, shift: false, t: 0, frameId: 0 } as unknown as MenuContext;
    const deps = { ...f.env.menuDeps, input: f.env.input, npcDef: () => undefined } as never;
    const menu = buildCastMenu(ctx, deps, f.env.spellTarget!);
    expect(menu.map((e) => e.option)).toEqual(['Cast', 'Cancel']);
    expect(menu[0]!.target).toBe('Ice Barrage<col=ffffff> -> <col=ffff00>Ocellus');
    menu[0]!.select(5);
    expect(f.sent).toMatchObject([{ kind: 'cast', spell: 4651, index: 3 }]);
    expect(f.env.spellTarget!.selected).toBeNull();
  });

  it('casts a Greater thrall or Death Charge at once, with no target', () => {
    const f = fakeEnv();
    for (const name of ['Resurrect Greater Ghost', 'Death Charge']) {
      const i = SPELLBOOK_ROWS.arceuus.findIndex((r) => r.name === name);
      const [x, y] = center(spellRect(content, 'arceuus', i));
      spellbookEntries(f.env, content, x, y, hud({ spellbook: 'arceuus' }))[0]!.select(4);
    }
    expect(f.sent).toMatchObject([{ kind: 'spell', spell: 25507, t: 4 }, { kind: 'spell', spell: 15309 }]);
    expect(f.said).toEqual([]);
  });

  it('says a spell the sim does not cast is not in the sim', () => {
    const f = fakeEnv();
    const i = SPELLBOOK_ROWS.ancient.findIndex((r) => r.name === 'Paddewwa Teleport');
    const [x, y] = center(spellRect(content, 'ancient', i));
    spellbookEntries(f.env, content, x, y, hud())[0]!.select(1);
    expect(f.said).toEqual(['That spell is not in the sim.']);
  });
});

describe('combat tab autocast', () => {
  const sceptre = hud({ equipment: { weapon: { id: 28262, qty: 1 } } });

  it('offers the Ancient Magicks on the Ice ancient sceptre, nothing on a powered staff', () => {
    expect(autocastList(sceptre, 'staff')).toHaveLength(16);
    expect(autocastList(hud({ equipment: { weapon: { id: 12899, qty: 1 } } }), 'powered_staff')).toEqual([]);
    expect(activeAutocast({ ...sceptre, autocast: { spell: 4651, defensive: false } }, 'staff')).toEqual({ spell: 4651, defensive: false });
  });

  it('opens the choice from a Spell button and sends the pick', () => {
    const f = fakeEnv();
    const [x, y] = center(autocastRects(content).defensive);
    autocastEntries(f.env, sceptre, content, x, y, 'staff')![0]!.select(1);
    expect(autocastPick.defensive).toBe(true);
    // Ice Barrage is the 16th: row 3, column 0 of the five-wide choice.
    const pick = autocastEntries(f.env, sceptre, content, content.x + 12 + 12, content.y + 30 + 3 * 30 + 12, 'staff')!;
    expect(pick[0]).toMatchObject({ option: 'Choose', target: 'Ice Barrage' });
    pick[0]!.select(2);
    expect(f.sent).toMatchObject([{ kind: 'autocast', spell: 4651, defensive: true }]);
    expect(autocastPick.defensive).toBeNull();
  });
});
