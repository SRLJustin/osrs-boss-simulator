// Stylesheet of the setup screen's bank mode (docs/setup-ui.md 3.10), on top of the setup's tokens and slots.

import { BANK } from './bank';

const B = BANK;

export const BANK_CSS = `
.rl-setup-backdrop.bank-layer { z-index: 25; background: rgba(8,6,4,.55); }
.rl-setup.bank { width: min(calc(100vw - 32px), ${B.maxW}px); height: min(calc(100vh - 32px), ${B.maxH}px); }
.rl-setup.bank > header { flex: 0 0 ${B.header}px; }
.rl-setup.bank .bbody { flex: 1; min-height: 0; display: grid; grid-template-columns: ${B.side}px minmax(0, 1fr) ${B.side}px; gap: ${B.gap}px; padding: ${B.pad}px; }
.rl-setup.bank .bcol { min-height: 0; min-width: 0; overflow: hidden; display: flex; flex-direction: column; padding: 12px; background: var(--m-panel); border: 1px solid var(--m-line); border-radius: 6px; }
.rl-setup.bank .bcol.side { align-items: center; }
.rl-setup.bank .bcol.side > .lbl { align-self: stretch; height: 20px; text-align: center; }
.rl-setup.bank .bcol.side > .btn { margin-top: 12px; }
.rl-setup.bank .bhint { margin-top: 8px; font-size: 11px; line-height: 15px; color: var(--m-dim); text-align: center; }
.rl-setup.bank .bbook { align-self: stretch; margin-top: 12px; }
.rl-setup.bank .bbook .seg { justify-content: center; }
.rl-setup.bank .bcol.side .grow { flex: 1; }
.rl-setup.bank .bcol.side .done { min-width: 120px; height: 36px; }

.rl-setup.bank .btabs { display: flex; gap: 6px; margin-top: 8px; }
.rl-setup.bank .btabs button { flex: 1 1 0; min-width: 0; height: 30px; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; cursor: pointer; }
.rl-setup.bank .btabs button:hover { border-color: var(--m-gold); }
.rl-setup.bank .btabs button.on { background: #c8a25a40; border-color: var(--m-gold); color: var(--m-gold-hi); }
.rl-setup.bank .bgrid { position: relative; flex: 1 1 0; min-height: 0; margin-top: 8px; overflow-y: auto; overflow-x: hidden; background: var(--m-well); border: 1px solid var(--m-line); border-radius: 4px; }
.rl-setup.bank .bgrid .slot.bcell { position: absolute; width: ${B.cellW}px; height: ${B.cellH}px; }
.rl-setup.bank .bgrid .bhead { position: absolute; left: 8px; right: 8px; height: ${B.cellH + B.cellGap}px; display: flex; align-items: flex-end; padding-bottom: 4px;
  font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--m-dim); }
.rl-setup.bank .bgrid .none { padding: 12px; color: var(--m-dim); }
.rl-setup.bank .bstatus { flex: 0 0 18px; margin-top: 6px; font-size: 12px; line-height: 18px; color: var(--m-warn); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-setup.bank .bqty { flex: 0 0 30px; display: flex; align-items: center; gap: 8px; }
.rl-setup.bank .bqty .seg { margin-top: 0; flex-wrap: nowrap; }
.rl-setup.bank .bqty input { width: 80px; height: 28px; font-family: var(--m-mono); background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; color: var(--m-input-text); padding: 0 6px; }
.rl-setup.bank .bcount { flex: 0 0 16px; margin-top: 6px; font-size: 11px; line-height: 16px; color: var(--m-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-setup .lblrow { display: flex; align-items: center; gap: 8px; height: 16px; margin-bottom: 4px; }
.rl-setup .lblrow .lbl { height: auto; margin: 0; }
.rl-setup .lblrow .btn.bank-btn { height: 18px; padding: 0 6px; font-size: 11px; line-height: 16px; }
`;
