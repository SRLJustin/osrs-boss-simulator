// Boss select screen styles (bossSelect.ts): the colours and buttons of the app's menus (dom.ts), warm gold on
// near-black; no gradients, glows or accent stripes; every control always visible.

export const SELECT_CSS = `
.rl-sel { position: absolute; inset: 0; }
.rl-sel-rail { position: absolute; pointer-events: auto; background: rgba(11, 9, 7, .78); border-right: 1px solid #2a231b; }
.rl-sel-rail .inner { position: relative; }
.rl-sel-group { position: absolute; width: 176px; }
.rl-sel-group .head { height: 26px; line-height: 30px; font-size: 9.5px; letter-spacing: .12em; text-transform: uppercase;
  color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-ui .rl-sel-group button.row { display: block; position: relative; width: 100%; height: 20px; padding: 0 0 0 14px; border: 0;
  background: none; text-align: left; line-height: 20px; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-ui .rl-sel-group button.row:hover { color: #f0d9a8; }
.rl-ui .rl-sel-group button.row.on { color: var(--gold); }
.rl-ui .rl-sel-group button.row.on::before { content: ''; position: absolute; left: 3px; top: 7px; width: 5px; height: 5px;
  background: var(--gold); transform: rotate(45deg); }
.rl-ui .rl-sel-group button.row:focus-visible { outline: 1px solid var(--gold); outline-offset: -1px; }
.rl-sel-caption { position: absolute; pointer-events: auto; text-align: center; }
.rl-sel-caption .texts { position: relative; height: 104px; }
.rl-sel-caption .text { position: absolute; inset: 0; opacity: 0; transition: opacity .22s ease; pointer-events: none; }
.rl-sel-caption .text.on { opacity: 1; }
.rl-sel-caption .kicker { font-size: 11px; letter-spacing: .32em; text-transform: uppercase; color: var(--gold); }
.rl-sel-caption .name { margin: 6px 0 4px; font: normal clamp(30px, 3.4vw, 52px)/1.05 Georgia, 'Times New Roman', Times, serif;
  font-variant: small-caps; letter-spacing: .02em; color: #ecd6a6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-sel-caption .detail { color: var(--dim); font-size: 13px; }
.rl-sel-caption .actions { display: flex; gap: 8px; justify-content: center; margin-top: 10px; }
.rl-sel-caption button.big { padding: 8px 18px; font-size: 14px; }
.rl-sel-caption .nav { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 12px; }
.rl-sel-caption .cue { min-width: 56px; color: var(--dim); font-size: 12px; letter-spacing: .08em; }
.rl-ui .rl-sel-caption button.chev { position: relative; width: 26px; height: 22px; padding: 0; }
.rl-ui .rl-sel-caption button.chev::before { content: ''; position: absolute; left: 50%; top: 50%; width: 6px; height: 6px;
  border: solid var(--text); border-width: 0 0 1.5px 1.5px; }
.rl-ui .rl-sel-caption button.chev.prev::before { transform: translate(-30%, -50%) rotate(45deg); }
.rl-ui .rl-sel-caption button.chev.next::before { transform: translate(-70%, -50%) rotate(-135deg); }
#game.rl-grab { cursor: grab; }
#game.rl-grab.rl-grabbing { cursor: grabbing; }
`;
