// The item grid's sections, variant rules and order on the real item index (OpenRS2 cache, SIM_NET=1).

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE } from '../../shared';
import { CacheAssetsImpl } from '../../cache/assets';
import { createItemTables } from '../../engine/items/table';
import { ENCOUNTERS } from '../../content';
import { encounterLoadouts, loadoutItemIds } from './bank';
import { BANK_GROUPS, bankFacts, bankList, buildBankIndex, HIDE_RULES, type BankGroup, type BankIndex } from './bankItems';
import { asExternal, searchExternal, type CatalogueEntry } from './catalogue';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';
if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

describe.skipIf(!NET)('item grid on the real item index', () => {
  let entries: readonly CatalogueEntry[];
  let index: BankIndex;
  let tables: ReturnType<typeof createItemTables>;
  let featured: Set<number>;
  beforeAll(async () => {
    const assets = new CacheAssetsImpl({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false });
    tables = createItemTables(await assets.itemIndex());
    const ext = asExternal(tables)!;
    entries = searchExternal(ext, tables, '', { category: 'all', slot: null }, new Map()).entries;
    featured = new Set([...loadoutItemIds(encounterLoadouts(ENCOUNTERS.map((e) => e.info)))].map((i) => tables.entry(i)?.id ?? i));
    index = buildBankIndex(entries, (e) => bankFacts(tables, e.id), featured);
  }, 300_000);
  const row = (name: string) => index.rows.find((r) => r.e.name === name)!;
  const order = (group: BankGroup, names: string[]): number[] => {
    const list = bankList(index, '', 'all').sections.find((s) => s.group === group)!.rows.map((r) => r.e.name);
    return names.map((n) => list.indexOf(n));
  };

  it('puts every item in exactly one section, and nothing worn in Runes, Potions or Food', () => {
    const counts = new Map<BankGroup, number>();
    for (const r of index.rows) counts.set(r.group, (counts.get(r.group) ?? 0) + 1);
    console.log('groups', JSON.stringify(Object.fromEntries(BANK_GROUPS.map((g) => [g.id, counts.get(g.id) ?? 0]))));
    expect([...counts.values()].reduce((a, b) => a + b, 0)).toBe(entries.length);
    const all = bankList(index, '', 'all');
    const listedIds = all.sections.flatMap((s) => s.rows.map((r) => r.e.id));
    expect(new Set(listedIds).size).toBe(listedIds.length);
    for (const r of index.rows) {
      if (r.group === 'runes' || r.group === 'potions' || r.group === 'food') expect(r.e.slot, r.e.name).toBeNull();
      if (r.e.slot === 'ammo') expect(['arrows', 'bolts', 'thrown', 'javelins', 'chinchompas', 'ammo'], r.e.name).toContain(r.group);
    }
    expect(row('Abyssal whip').group).toBe('melee');
    expect(row('Twisted bow').group).toBe('ranged');
    expect(row("Tumeken's shadow").group).toBe('magic');
    expect(row('Dragon arrow').group).toBe('arrows');
    expect(row('Dragon bolts').group).toBe('bolts');
    expect(row('Dragon dart').group).toBe('thrown');
    expect(row('Red chinchompa').group).toBe('chinchompas');
    expect(row('Dragon javelin').group).toBe('javelins');
    expect(row('Torva platebody').group).toBe('body');
    expect(row('Amulet of fury').group).toBe('neck');
    expect(row('Dragon defender').group).toBe('shield');
  });

  it('hides variants by the listed rules, and finds a hidden one by its full name', () => {
    const by = new Map<string, string[]>();
    for (const r of index.rows) if (r.hidden) by.set(r.hidden, [...(by.get(r.hidden) ?? []), r.e.name]);
    for (const rule of HIDE_RULES) console.log('hide', rule.id, by.get(rule.id)?.length ?? 0, JSON.stringify((by.get(rule.id) ?? []).slice(0, 12)));
    console.log('listed', index.listed, 'hidden', index.hidden, 'total', index.rows.length);
    expect(row('Saradomin brew(3)').hidden).toBe('dose');
    expect(row('Saradomin brew(4)').hidden).toBeNull();
    expect(row('Amulet of glory(6)').hidden).toBeNull();
    expect(row("Ahrim's hood 50").hidden).toBe('degraded');
    expect(row('Scythe of Vitur (uncharged)').hidden).toBe('uncharged');
    expect(row('Dragon defender (l)').hidden).toBe('locked');
    expect(row('Amulet of fury (or)').hidden).toBe('cosmetic');
    expect(row('Opal bolts (e)').hidden).toBeNull(); // enchanted: same stats, another effect
    expect(row('Dragon bolts (p+)').hidden).toBe('poison');
    expect(row('Rune platebody (g)').hidden).toBe('cosmetic');
    expect(bankList(index, 'Saradomin brew(3)', 'all').sections.flatMap((s) => s.rows.map((r) => r.e.name))).toContain('Saradomin brew(3)');
    expect(bankList(index, 'saradomin brew', 'all').sections.flatMap((s) => s.rows.map((r) => r.e.name))).not.toContain('Saradomin brew(3)');
    // A variant a preset uses is never hidden.
    for (const r of index.rows) if (featured.has(r.e.id)) expect(r.hidden, r.e.name).toBeNull();
  });

  it('ranks the best items first in a section', () => {
    const [tbow, msb] = order('ranged', ['Twisted bow', 'Magic shortbow']);
    expect(tbow).toBeLessThan(msb!);
    const [scythe, whip, bronze] = order('melee', ['Scythe of Vitur', 'Abyssal whip', 'Bronze sword']);
    expect(scythe).toBeLessThan(whip!);
    expect(whip).toBeLessThan(bronze!);
    const [dragon, rune, bronzeA] = order('arrows', ['Dragon arrow', 'Rune arrow', 'Bronze arrow']);
    expect(dragon).toBeLessThan(rune!);
    expect(rune).toBeLessThan(bronzeA!);
    const [torva, rune2] = order('body', ['Torva platebody', 'Rune platebody']);
    expect(torva).toBeLessThan(rune2!);
    const [manta, shrimp] = order('food', ['Manta ray', 'Shrimps']);
    expect(manta).toBeLessThan(shrimp!);
    for (const s of bankList(index, '', 'all').sections) console.log('top', s.group, JSON.stringify(s.rows.slice(0, 8).map((r) => `${r.featured ? '*' : ''}${r.e.name}`)));
  });
});
