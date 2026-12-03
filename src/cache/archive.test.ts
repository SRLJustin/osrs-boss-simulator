// ArchiveReader and transport against a fake OpenRS2: CRC/size checks, 404s, store reuse, the fetch pool.

import { describe, expect, it } from 'vitest';
import type { CacheSource } from '../shared';
import { CacheArchiveReader } from './archive';
import { crc32 } from './crc32';
import { OpenRs2Source, Pool } from './net';
import { MemoryStore, createStore } from './store';

const be32 = (v: number): number[] => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const container = (payload: number[]): Uint8Array => Uint8Array.from([0, ...be32(payload.length), ...payload]);

/** A one-archive cache: archive 2 with group 5 = two files (0: [1,2], 3: [9]). */
function fakeCache(): { groups: Map<string, Uint8Array>; source: CacheSource & { calls: string[] } } {
  const group = container([1, 2, 9, ...be32(2), ...be32(-1 >>> 0), 1]);
  // proto 6, revision, flags 4 (sized), u16 count 1, id 5, crc, csize, usize, version, files 2: 0, +3
  const table = container([
    6, ...be32(1), 4, 0, 1, 0, 5,
    ...be32(crc32(group)),
    ...be32(group.length), ...be32(group.length - 5),
    ...be32(1),
    0, 2, 0, 0, 0, 3,
  ]);
  const master = container([...be32(0), ...be32(0), ...be32(0), ...be32(0), ...be32(crc32(table)), ...be32(1)]);
  const groups = new Map([
    ['255/255', master],
    ['255/2', table],
    ['2/5', group],
  ]);
  const calls: string[] = [];
  return {
    groups,
    source: {
      calls,
      async fetchGroup(a, g) {
        calls.push(`${a}/${g}`);
        return groups.get(`${a}/${g}`) ?? null;
      },
    },
  };
}

describe('CacheArchiveReader', () => {
  it('loads tables, splits groups and returns null for absent groups', async () => {
    const { source } = fakeCache();
    const r = new CacheArchiveReader(1, source, new MemoryStore(), [2]);
    await r.init();
    expect([...r.table(2)!.groups.keys()]).toEqual([5]);
    const files = (await r.files(2, 5))!;
    expect([...files.get(0)!]).toEqual([1, 2]);
    expect([...files.get(3)!]).toEqual([9]);
    expect(await r.group(2, 6)).toBeNull();
    expect(r.table(7)).toBeNull();
  });

  it('rejects a group whose CRC does not match the table', async () => {
    const { source, groups } = fakeCache();
    const r = new CacheArchiveReader(1, source, new MemoryStore(), [2]);
    await r.init();
    const bad = groups.get('2/5')!.slice();
    bad[5] = 7;
    groups.set('2/5', bad);
    await expect(r.group(2, 5)).rejects.toThrow(/CRC/);
  });

  it('serves a second reader from the store without fetching', async () => {
    const store = new MemoryStore();
    const first = fakeCache();
    const a = new CacheArchiveReader(1, first.source, store, [2]);
    await a.init();
    await a.group(2, 5);
    const second = fakeCache();
    const b = new CacheArchiveReader(1, second.source, store, [2]);
    await b.init();
    expect(await b.file(2, 5, 3)).toEqual(Uint8Array.of(9));
    expect(second.source.calls).toEqual([]);
  });

  it('a new cache id sweeps entries it cannot use, once', async () => {
    const store = new MemoryStore();
    const { source } = fakeCache();
    const old = new CacheArchiveReader(1, source, store, [2]);
    await old.init();
    await old.group(2, 5);
    await old.group(7, 9); // no table: keyed by cache id
    await store.put('2/5/12345', Uint8Array.of(0)); // a group crc no longer in the table
    await store.put('255/2/999', Uint8Array.of(0)); // an old reference table
    const before = await store.keys();
    const next = new CacheArchiveReader(2, source, store, [2]);
    await next.init();
    const after = await store.keys();
    expect(after).not.toContain('2/5/12345');
    expect(after).not.toContain('255/2/999');
    expect(after).not.toContain('255/255/c1');
    expect(after.filter((k) => before.includes(k) && k.startsWith('2/5/'))).toHaveLength(1); // current crc kept
    expect(after).toContain('meta/cacheId');
    // Marker set: a second init of the same id does not sweep.
    await store.put('2/5/777', Uint8Array.of(0));
    await new CacheArchiveReader(2, source, store, [2]).init();
    expect(await store.keys()).toContain('2/5/777');
  });

  it('shares one fetch between concurrent requests for a group', async () => {
    const { source } = fakeCache();
    const r = new CacheArchiveReader(1, source, new MemoryStore(), [2]);
    await r.init();
    await Promise.all([r.group(2, 5), r.group(2, 5), r.group(2, 5)]);
    expect(source.calls.filter((c) => c === '2/5').length).toBe(1);
  });
});

describe('OpenRs2Source', () => {
  it('sends plain GETs to the group URL, maps 404 to null and counts bytes', async () => {
    const urls: string[] = [];
    const src = new OpenRs2Source('https://x.test/caches/runescape/', 2746, 4, async (url) => {
      urls.push(url);
      return url.endsWith('/9.dat') ? new Response(null, { status: 404 }) : new Response(Uint8Array.of(1, 2, 3));
    });
    expect(await src.fetchGroup(7, 9319)).toEqual(Uint8Array.of(1, 2, 3));
    expect(await src.fetchGroup(2, 9)).toBeNull();
    expect(urls[0]).toBe('https://x.test/caches/runescape/2746/archives/7/groups/9319.dat');
    expect(src.stats).toEqual({ requests: 2, bytes: 3 });
  });

  it('retries a failed fetch, then gives up', async () => {
    let n = 0;
    const flaky = new OpenRs2Source('b', 1, 1, async () => {
      if (n++ === 0) throw new TypeError('network');
      return new Response(Uint8Array.of(5));
    });
    expect(await flaky.fetchGroup(0, 0)).toEqual(Uint8Array.of(5));
    const dead = new OpenRs2Source('b', 1, 1, async () => new Response(null, { status: 500 }), 1);
    await expect(dead.fetchGroup(0, 0)).rejects.toThrow(/500/);
  });
});

describe('Pool', () => {
  it('never runs more than its size at once', async () => {
    const pool = new Pool(3);
    let running = 0;
    let peak = 0;
    await Promise.all(
      Array.from({ length: 10 }, () =>
        pool.run(async () => {
          running++;
          peak = Math.max(peak, running);
          await new Promise((r) => setTimeout(r, 2));
          running--;
        }),
      ),
    );
    expect(peak).toBe(3);
  });
});

describe('createStore', () => {
  it('falls back to memory without IndexedDB', async () => {
    const s = createStore(true);
    await s.put('k', Uint8Array.of(1));
    expect(await s.get('k')).toEqual(Uint8Array.of(1));
    expect(await s.get('missing')).toBeNull();
  });
});
