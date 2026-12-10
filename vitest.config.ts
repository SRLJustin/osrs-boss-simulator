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
  },
});
