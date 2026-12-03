import { defineConfig } from 'vitest/config';

// Unit tests sit next to their module as *.test.ts. Tests that fetch from OpenRS2 skip unless SIM_NET=1.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
