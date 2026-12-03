import { describe, expect, it } from 'vitest';
import html from '../../index.html?raw';

describe('index.html', () => {
  it('carries an inline data: favicon, so the browser never requests /favicon.ico', () => {
    const icon = /<link\s+rel="icon"\s+href="([^"]+)"/.exec(html);
    expect(icon?.[1]).toMatch(/^data:image\/svg\+xml,/);
  });
});
