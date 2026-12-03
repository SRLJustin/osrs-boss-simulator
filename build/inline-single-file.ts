import type { Plugin, Rollup } from 'vite';

export interface InlineOptions {
  /** Fail the build when the finished index.html is larger than this. */
  maxBytes: number;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Moves every emitted JS chunk and CSS asset into index.html and drops the separate files. */
export function inlineSingleFile(opts: InlineOptions): Plugin {
  return {
    name: 'sim-inline-single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = Object.values(bundle).find(
        (f): f is Rollup.OutputAsset => f.type === 'asset' && f.fileName.endsWith('.html'),
      );
      if (!html) return;
      let text = typeof html.source === 'string' ? html.source : new TextDecoder().decode(html.source);

      for (const file of Object.values(bundle)) {
        if (file.type === 'chunk') {
          const chunk = file as Rollup.OutputChunk;
          const tag = new RegExp(`<script([^>]*?)\\ssrc="[^"]*${escapeRegExp(chunk.fileName)}"([^>]*)></script>`);
          if (!tag.test(text)) continue;
          // "</script" inside the code would end the tag early.
          const code = chunk.code.replace(/<\/(script)/gi, '<\\/$1');
          // A replacer function, so "$&" etc. in the code are not treated as patterns.
          text = text.replace(tag, () => `<script type="module">${code}</script>`);
          delete bundle[chunk.fileName];
        } else if (file.fileName.endsWith('.css')) {
          const tag = new RegExp(`<link[^>]*?href="[^"]*${escapeRegExp(file.fileName)}"[^>]*>`);
          if (!tag.test(text)) continue;
          const css = typeof file.source === 'string' ? file.source : new TextDecoder().decode(file.source);
          text = text.replace(tag, () => `<style>${css}</style>`);
          delete bundle[file.fileName];
        }
      }

      const left = Object.keys(bundle).filter((k) => k !== html.fileName);
      if (left.length) this.error(`files left outside index.html: ${left.join(', ')}`);
      const bytes = new TextEncoder().encode(text).length;
      if (bytes > opts.maxBytes) this.error(`index.html is ${bytes} bytes, over the ${opts.maxBytes} byte budget`);
      html.source = text;
    },
  };
}
