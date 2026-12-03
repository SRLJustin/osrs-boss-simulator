// OpenRS2 transport: one simple GET per group (no custom headers, so the browser never preflights; OpenRS2
// answers OPTIONS with 404), a bounded pool of parallel fetches, 404 = absent group.

import type { CacheSource } from '../shared';

export interface FetchStats {
  requests: number;
  bytes: number;
}

type Fetch = (url: string) => Promise<Response>;

/** Limits how many promises run at once; FIFO. */
export class Pool {
  private active = 0;
  private readonly queue: (() => void)[] = [];
  constructor(private readonly size: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= this.size) await new Promise<void>((resolve) => this.queue.push(resolve));
    this.active++;
    try {
      return await task();
    } finally {
      this.active--;
      this.queue.shift()?.();
    }
  }
}

export class OpenRs2Source implements CacheSource {
  readonly stats: FetchStats = { requests: 0, bytes: 0 };
  private readonly pool: Pool;
  private readonly base: string;

  constructor(
    baseUrl: string,
    cacheId: number,
    concurrency: number,
    private readonly fetchFn: Fetch = (url) => fetch(url),
    private readonly retries = 2,
  ) {
    this.base = `${baseUrl.replace(/\/+$/, '')}/${cacheId}`;
    this.pool = new Pool(Math.max(1, concurrency));
  }

  url(archive: number, group: number): string {
    return `${this.base}/archives/${archive}/groups/${group}.dat`;
  }

  fetchGroup(archive: number, group: number): Promise<Uint8Array | null> {
    return this.pool.run(async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          const res = await this.fetchFn(this.url(archive, group));
          this.stats.requests++;
          if (res.status === 404) return null;
          if (!res.ok) throw new Error(`OpenRS2 ${archive}/${group}: HTTP ${res.status}`);
          const data = new Uint8Array(await res.arrayBuffer());
          this.stats.bytes += data.length;
          return data;
        } catch (e) {
          if (attempt >= this.retries) throw e;
        }
      }
    });
  }
}
