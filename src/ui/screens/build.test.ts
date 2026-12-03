import { describe, expect, it } from 'vitest';
import { buildOf, newerBuild } from './build';

const page = (id: string): string => `<html><head><meta charset="utf-8" /><meta name="sim-build" content="${id}" /></head></html>`;
const fakeFetch = (body: string, ok = true, seen: RequestInit[] = []): typeof fetch =>
  (async (_url: unknown, init?: RequestInit) => (seen.push(init ?? {}), { ok, text: async () => body })) as unknown as typeof fetch;

describe('build id', () => {
  it('reads the sim-build meta, not an unreplaced placeholder', () => {
    expect(buildOf(page('abc1234 2026-10-29 03:00Z'))).toBe('abc1234 2026-10-29 03:00Z');
    expect(buildOf(page('%VITE_SIM_BUILD%'))).toBeNull();
    expect(buildOf('<html></html>')).toBeNull();
  });

  it('reports a newer build the server has, fetched past the cache', async () => {
    const seen: RequestInit[] = [];
    expect(await newerBuild('old 1', 'https://x/', fakeFetch(page('new 2'), true, seen))).toBe('new 2');
    expect(seen[0]?.cache).toBe('reload');
    expect(await newerBuild('same', 'https://x/', fakeFetch(page('same')))).toBeNull();
  });

  it('leaves the dev server, failed fetches and pages without an id alone', async () => {
    expect(await newerBuild('dev', 'https://x/', fakeFetch(page('new 2')))).toBeNull();
    expect(await newerBuild('old', 'https://x/', fakeFetch(page('new'), false))).toBeNull();
    expect(await newerBuild('old', 'https://x/', fakeFetch('<html></html>'))).toBeNull();
    expect(await newerBuild('old', 'file:///x', (async () => { throw new TypeError('no'); }) as unknown as typeof fetch)).toBeNull();
  });
});
