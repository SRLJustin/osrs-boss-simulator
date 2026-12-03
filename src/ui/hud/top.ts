// The top canvas: mouse-over text and the right-click menu drawn above the DOM panels of the ui root
// (the floating Plugins panel and the Practice panel sit over the top left, where the text goes, and hid
// it). It takes no pointer events and covers the game canvas exactly.

/**
 * Inline style of the top canvas (inline beats the "#ui > *" pointer-events rule): above the panels, which
 * set no z-index, and below the game menu and setup backdrops (z-index 15 / 20), which cover it.
 */
export const TOP_LAYER_STYLE = 'position:absolute;display:block;pointer-events:none;z-index:10';

export interface TopLayer {
  /** Size and place the canvas over the game canvas and clear it; null without a 2D context. */
  begin(game: HTMLElement, width: number, height: number): CanvasRenderingContext2D | null;
  dispose(): void;
}

export function createTopLayer(root: HTMLElement): TopLayer {
  const canvas = document.createElement('canvas');
  canvas.className = 'rl-top';
  canvas.style.cssText = TOP_LAYER_STYLE;
  root.append(canvas);
  const ctx = canvas.getContext('2d');
  return {
    begin(game, width, height) {
      if (!ctx) return null;
      const g = game.getBoundingClientRect();
      const r = root.getBoundingClientRect();
      Object.assign(canvas.style, { left: `${g.left - r.left}px`, top: `${g.top - r.top}px`, width: `${g.width}px`, height: `${g.height}px` });
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      return ctx;
    },
    dispose() {
      canvas.remove();
    },
  };
}
