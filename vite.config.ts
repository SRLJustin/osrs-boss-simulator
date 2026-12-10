import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import { inlineSingleFile } from './build/inline-single-file';
import { addonAliases, addonDir, ROOT } from './build/addon';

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

/** A site that hosts the page under its own icon sets VITE_SIM_ICON to that icon's URL. */
function hostIcon(): Plugin {
  return {
    name: 'host-icon',
    transformIndexHtml(html) {
      const icon = process.env.VITE_SIM_ICON;
      return icon ? html.replace(/(<link rel="icon" href=")[^"]*(")/, `$1${icon}$2`) : html;
    },
  };
}

// Production output is one self-contained dist/index.html (JS and CSS inlined, no other files).
export default defineConfig(({ command }) => {
  // Read by the page as import.meta.env.VITE_SIM_BUILD and written into index.html's sim-build meta.
  process.env.VITE_SIM_BUILD = buildId(command);
  const addon = addonDir();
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
    // `sim:addon` is the add-on SIM_ADDON names, else none (docs/addons.md).
    resolve: { alias: addonAliases() },
    server: addon ? { fs: { allow: [ROOT, addon] } } : {},
    // The page's own budget is 2 MB; an add-on's code comes on top, within half a MB.
    plugins: [hostIcon(), inlineSingleFile({ maxBytes: (addon ? 2.5 : 2) * 1024 * 1024 })],
  };
});
