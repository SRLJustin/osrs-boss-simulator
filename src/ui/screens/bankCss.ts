// Stylesheet of the setup screen's character column and Items tab (docs/setup-ui.md 3.10), on the setup's tokens
// and slots. Sizes come from the fit model (SETUP in bank.ts).

import { SETUP } from './bank';

const S = SETUP;

export const BANK_CSS = `
.rl-setup .gearpanel .cbody { flex: 1; min-height: 0; overflow: hidden; padding: 12px; display: flex; flex-direction: column; }
.rl-setup .cgrids { display: flex; gap: 20px; justify-content: center; }
.rl-setup .cbody .lbl { height: 16px; margin-bottom: 4px; }
.rl-setup .pouch { margin-top: 10px; display: flex; flex-direction: column; align-items: center; }
.rl-setup .pslots { display: flex; gap: ${S.cellGap}px; }
.rl-setup .pslots .slot { height: ${S.cellH}px; }
.rl-setup .deps { margin-top: 10px; display: flex; gap: 8px; justify-content: center; }
.rl-setup .deps .btn { height: 30px; }
.rl-setup .book { margin-top: 10px; }
.rl-setup .book .lbl { text-align: center; }
.rl-setup .book .seg { margin-top: 0; justify-content: center; }
.rl-setup .slot { touch-action: none; user-select: none; }
.rl-setup .slot.drop-ok { outline: 2px solid var(--m-gold); outline-offset: -1px; }
.rl-setup .slot.drop-no { outline: 2px solid var(--m-bad); outline-offset: -1px; }
.rl-setup .drag-ghost { position: absolute; z-index: 60; width: 36px; height: 32px; pointer-events: none; opacity: .85; }
.rl-setup .drag-ghost canvas { image-rendering: pixelated; }
.rl-setup.dragging, .rl-setup.dragging * { cursor: grabbing !important; }

.rl-setup .pbody.items { display: flex; flex-direction: column; overflow: hidden; }
.rl-setup .itemsTab { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.rl-setup .itemsTab .search { flex: 0 0 32px; }
.rl-setup .btabs { display: flex; flex-wrap: wrap; gap: 2px; margin-top: 6px; }
.rl-setup .btabs button { flex: 1 1 auto; height: 26px; padding: 0 3px; font-size: 11px; white-space: nowrap; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; cursor: pointer; }
.rl-setup .btabs button:hover { border-color: var(--m-gold); }
.rl-setup .btabs button.on { background: #c8a25a40; border-color: var(--m-gold); color: var(--m-gold-hi); }
.rl-setup .bgrid { position: relative; flex: 1 1 0; min-height: 0; margin-top: 6px; overflow-y: auto; overflow-x: hidden; background: var(--m-well); border: 1px solid var(--m-line); border-radius: 4px; }
.rl-setup .bgrid.drop-ok { outline: 2px solid var(--m-gold); outline-offset: -1px; }
.rl-setup .bgrid .slot.bcell { position: absolute; width: ${S.cellW}px; height: ${S.cellH}px; }
.rl-setup .bgrid .bcell.feat::after { content: ''; position: absolute; left: 3px; top: 3px; width: 5px; height: 5px; border-radius: 50%; background: var(--m-gold); pointer-events: none; }
.rl-setup .bgrid .bhead { position: absolute; left: 8px; right: 8px; height: ${S.heading}px; display: flex; align-items: flex-end; padding-bottom: 3px;
  font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--m-dim); white-space: nowrap; overflow: hidden; }
.rl-setup .bgrid .none { position: absolute; top: 0; padding: 12px; color: var(--m-dim); }
.rl-setup .bqty { min-height: 28px; margin-top: 6px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.rl-setup .bqty .seg { margin-top: 0; flex-wrap: nowrap; }
.rl-setup .bqty .seg button { height: 26px; min-width: 0; padding: 0 7px; font-size: 12px; }
.rl-setup .bqty input { width: 64px; height: 26px; font-family: var(--m-mono); background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; color: var(--m-input-text); padding: 0 6px; }
.rl-setup .bcount { flex: 0 0 16px; margin-top: 4px; font-size: 11px; line-height: 16px; color: var(--m-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
`;
