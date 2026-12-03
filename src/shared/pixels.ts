// Device-pixel size of an element's content box, for canvas backing stores that map 1:1 to screen pixels.
// devicePixelContentBoxSize is the size the browser actually paints: browser zoom, an ancestor's CSS zoom (the
// launcher zooms the page that frames the sim) and fractional CSS sizes included. clientWidth * dpr is off by a
// pixel at fractional sizes, and a one-pixel stretch resamples (blurs) the whole canvas.

export interface DevicePixels {
  readonly w: number;
  readonly h: number;
}

/** A reader of el's device-pixel size; live, so a devicePixelRatio change (zoom, another monitor) is seen. */
export function trackDevicePixels(el: Element): () => DevicePixels {
  let exact: DevicePixels | null = null;
  try {
    new ResizeObserver((entries) => {
      const box = entries[entries.length - 1]?.devicePixelContentBoxSize?.[0];
      exact = box ? { w: box.inlineSize, h: box.blockSize } : null;
    }).observe(el, { box: 'device-pixel-content-box' });
  } catch {
    // no ResizeObserver or no device-pixel box (Safari): the rounded estimate below
  }
  return () => {
    if (exact) return exact;
    const dpr = globalThis.devicePixelRatio || 1;
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width * dpr), h: Math.round(r.height * dpr) };
  };
}
