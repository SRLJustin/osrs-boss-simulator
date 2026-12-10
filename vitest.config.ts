import { defineConfig } from 'vitest/config';
import { addonAliases, addonDir, ROOT, testGlobs } from './build/addon';

// Unit tests sit next to their module as *.test.ts. Tests that fetch from OpenRS2 skip unless SIM_NET=1.
// With SIM_ADDON set the add-on's own *.test.ts run too (docs/addons.md).
const dir = addonDir();
export default defineConfig({
  resolve: { alias: addonAliases() },
  server: dir ? { fs: { allow: [ROOT, dir] } } : {},
  test: {
    include: testGlobs(),
    environment: 'node',
    // The on-disk transform cache keys a module by its own source, so an import.meta.glob result goes stale when a
    // file it matches is added or removed.
    fsModuleCache: false,
  },
});
