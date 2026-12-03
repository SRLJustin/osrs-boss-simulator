import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { inlineSingleFile } from './build/inline-single-file';

/** Commit (+ when the tree has edits) and UTC build time; the dev server says dev. */
function buildId(command: 'build' | 'serve'): string {
  if (command === 'serve') return 'dev';
  let sha = 'nogit';
  try {
    sha = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
    if (execSync('git status --porcelain', { encoding: 'utf8' }).trim()) sha += '+';
  } catch {
    // Built outside a checkout: the time still tells builds apart.
  }
  return `${sha} ${new Date().toISOString().slice(0, 16).replace('T', ' ')}Z`;
}

// Production output is one self-contained dist/index.html (JS and CSS inlined, no other files).
export default defineConfig(({ command }) => {
  // Read by the page as import.meta.env.VITE_SIM_BUILD and written into index.html's sim-build meta.
  process.env.VITE_SIM_BUILD = buildId(command);
  return {
    base: './',
    build: {
      target: 'es2022',
      outDir: 'dist',
      emptyOutDir: true,
      modulePreload: false,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      chunkSizeWarningLimit: 2048,
      rolldownOptions: {
        output: { codeSplitting: false },
      },
    },
    plugins: [inlineSingleFile({ maxBytes: 2 * 1024 * 1024 })],
  };
});
