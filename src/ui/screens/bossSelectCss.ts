// Boss select screen styles (bossSelect.ts): the colours and buttons of the app's menus (dom.ts), warm gold on
// near-black; no gradients, glows or accent stripes; every control always visible.

export const SELECT_CSS = `
.rl-sel { position: absolute; inset: 0; }
.rl-sel-hero { position: absolute; pointer-events: auto; }
.rl-sel-hero .kicker { font-size: 11px; letter-spacing: .32em; text-transform: uppercase; color: var(--gold); }
.rl-sel-hero .name { margin: 6px 0 4px; font: normal clamp(34px, 3.8vw, 60px)/1.05 Georgia, 'Times New Roman', Times, serif;
  font-variant: small-caps; letter-spacing: .02em; color: #ecd6a6; overflow-wrap: break-word; }
.rl-sel-hero .detail { color: var(--dim); font-size: 13px; }
.rl-sel-hero .actions { display: flex; gap: 8px; margin-top: 18px; flex-wrap: wrap; }
.rl-sel-hero button.big { padding: 8px 18px; font-size: 14px; }
.rl-sel-dock { position: absolute; left: 0; right: 0; bottom: 0; pointer-events: auto; background: #0b0907; border-top: 1px solid #2a231b; }
.rl-sel-dock .inner { position: relative; }
.rl-sel-group { position: absolute; font-size: 10px; letter-spacing: .2em; text-transform: uppercase; color: var(--dim);
  white-space: nowrap; line-height: 14px; }
.rl-ui button.rl-sel-card { position: absolute; padding: 0; border: 1px solid #4a3d2b; border-radius: 6px; background: #000; overflow: hidden; }
.rl-ui button.rl-sel-card:hover { border-color: var(--gold); }
.rl-ui button.rl-sel-card.on { border-color: #f0d9a8; outline: 1px solid #f0d9a8; }
.rl-ui button.rl-sel-card:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.rl-ui button.rl-sel-card.on:focus-visible { outline: 2px solid #f0d9a8; }
#game.rl-grab { cursor: grab; }
#game.rl-grab.rl-grabbing { cursor: grabbing; }
.rl-sel-card .portrait { display: block; width: 100%; height: 100%; }
`;
