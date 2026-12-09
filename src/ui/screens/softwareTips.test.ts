import { describe, expect, it } from 'vitest';
import { softwareTips } from './softwareTips';

const LINUX_FF = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';
const LINUX_CR = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36';
const WIN_CR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36';

describe('softwareTips', () => {
  it('names the sandboxed-driver fix first for llvmpipe on Linux', () => {
    const t = softwareTips('llvmpipe, or similar', LINUX_FF);
    expect(t[0]).toMatch(/could not reach your graphics driver/);
    expect(t[1]).toMatch(/GL\.nvidia-<version>/);
    expect(t).toContain('Check about:support (Graphics) and turn hardware acceleration on in the browser settings.');
  });

  it('points Chromium browsers at chrome://gpu', () => {
    expect(softwareTips('llvmpipe (LLVM 19.1.7, 256 bits)', LINUX_CR).some((s) => s.includes('chrome://gpu'))).toBe(true);
  });

  it('gives no Linux driver tip elsewhere', () => {
    const t = softwareTips('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))', WIN_CR);
    expect(t.some((s) => s.startsWith('Linux'))).toBe(false);
    expect(t[t.length - 1]).toBe('Lower the 3D render scale in Settings.');
  });
});
