// Stylesheet of the encounter setup modal (docs/setup-ui.md 3.1 tokens). Scoped to .rl-setup.

export const SETUP_CSS = `
.rl-setup-backdrop { position: absolute; inset: 0; background: rgba(8,6,4,.72); display: flex; align-items: center; justify-content: center; z-index: 20; }
.rl-setup { --m-bg:#1c1712; --m-panel:#262019; --m-panel-head:#2e261e; --m-well:#15110d; --m-input:#352c23; --m-line:#3d3328;
  --m-line-hi:#5a4b3a; --m-text:#e2d4b6; --m-dim:#a8977a; --m-input-text:#efe3c8; --m-gold:#c8a25a; --m-gold-hi:#f0d9a8;
  --m-ok:#6fae5c; --m-warn:#e0a040; --m-bad:#e07060; --m-serif: Georgia, "Times New Roman", serif;
  --m-mono: ui-monospace, "Cascadia Mono", Consolas, monospace;
  position: relative; box-sizing: border-box; width: clamp(1248px, calc(100vw - 32px), 1360px); height: min(calc(100vh - 32px), 820px);
  background: var(--m-bg); border: 1px solid var(--m-line); border-radius: 6px; box-shadow: 0 18px 40px rgba(0,0,0,.55);
  display: flex; flex-direction: column; overflow: hidden; color: var(--m-text);
  font: 13px/1.35 "Segoe UI", system-ui, -apple-system, Roboto, sans-serif; }
.rl-setup *, .rl-setup *::before, .rl-setup *::after { box-sizing: border-box; }
.rl-setup button, .rl-setup input { font: inherit; color: var(--m-text); }
.rl-setup :focus-visible { outline: 2px solid var(--m-gold); outline-offset: 1px; }
.rl-setup .btn { height: 30px; padding: 0 12px; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; }
.rl-setup .btn:hover { border-color: var(--m-gold); }
.rl-setup .btn.icon { width: 30px; padding: 0; }
.rl-setup .btn.sm { height: 26px; padding: 0 8px; font-size: 12px; }
.rl-setup .btn.primary { background: var(--m-gold); color: #1c1712; font-weight: bold; border-color: var(--m-gold); }
.rl-setup .btn.primary:hover { background: #d8b46a; }
.rl-setup .btn.text { background: transparent; border-color: transparent; color: var(--m-dim); }
.rl-setup .btn.text:hover { color: var(--m-gold-hi); }
.rl-setup .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--m-dim); }
.rl-setup .dim { color: var(--m-dim); }
.rl-setup .mono { font-family: var(--m-mono); }

.rl-setup > header { flex: 0 0 52px; display: flex; align-items: center; gap: 8px; padding: 0 16px; background: var(--m-panel-head); border-bottom: 1px solid var(--m-line); }
.rl-setup > header h2 { margin: 0; font: bold 20px var(--m-serif); color: var(--m-gold-hi); white-space: nowrap; }
.rl-setup > header .sub { font-size: 12px; color: var(--m-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-setup .chip-tag { font-size: 10px; letter-spacing: .08em; border: 1px solid var(--m-bad); color: var(--m-bad); padding: 1px 8px; border-radius: 14px; white-space: nowrap; }
.rl-setup .chip-tag.ok { border-color: var(--m-ok); color: var(--m-ok); }
.rl-setup > header .wiki { height: 24px; font-size: 12px; text-decoration: none; color: var(--m-gold-hi); }
.rl-setup > header .grow { flex: 1; }
.rl-setup > header .close { width: 32px; height: 32px; font-size: 16px; }

.rl-setup > footer { flex: 0 0 56px; display: flex; align-items: center; gap: 8px; padding: 0 16px; background: var(--m-panel-head); border-top: 1px solid var(--m-line); }
.rl-setup > footer .status { flex: 1; color: var(--m-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-setup > footer .btn { height: 36px; min-width: 96px; }
.rl-setup > footer .btn.primary { min-width: 168px; }

.rl-setup .body { flex: 1; min-height: 0; display: grid; grid-template-columns: 400px 372px minmax(0, 1fr); gap: 12px; padding: 12px; }
.rl-setup .panel { background: var(--m-panel); border: 1px solid var(--m-line); border-radius: 6px; display: flex; flex-direction: column; min-height: 0; min-width: 0; }
.rl-setup .phead { flex: 0 0 44px; display: flex; align-items: center; gap: 6px; padding: 0 12px; background: var(--m-panel-head); border-bottom: 1px solid var(--m-line); border-radius: 6px 6px 0 0; }
.rl-setup .phead h3 { margin: 0; font: bold 15px var(--m-serif); color: var(--m-gold-hi); }
.rl-setup .pbody { flex: 1; min-height: 0; overflow-y: auto; padding: 12px; }

.rl-setup .lname { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.15; }
.rl-setup .phead.gear { flex: 0 0 auto; min-height: 44px; padding-top: 4px; padding-bottom: 4px; }
.rl-setup .lname button { all: unset; cursor: text; font: bold 15px var(--m-serif); color: var(--m-gold-hi); white-space: normal; overflow-wrap: anywhere; }
.rl-setup .lname input { width: 100%; height: 22px; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; padding: 0 4px; color: var(--m-input-text); }
.rl-setup .lname .edited { font: 11px inherit; color: var(--m-dim); }
.rl-setup .lname small { font-size: 11px; color: var(--m-dim); }
.rl-setup .presets-btn { flex: 0 0 auto; }

.rl-setup .search { position: relative; }
.rl-setup .search input { width: 100%; height: 32px; padding: 0 28px 0 28px; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; color: var(--m-input-text); }
.rl-setup .search input::placeholder { color: var(--m-dim); }
.rl-setup .search .mag { position: absolute; left: 9px; top: 7px; width: 12px; height: 12px; border: 2px solid var(--m-dim); border-radius: 50%; pointer-events: none; }
.rl-setup .search .mag::after { content: ''; position: absolute; width: 2px; height: 6px; background: var(--m-dim); right: -4px; bottom: -6px; transform: rotate(-45deg); }
.rl-setup .search .clear { position: absolute; right: 4px; top: 4px; width: 24px; height: 24px; border: 0; background: transparent; color: var(--m-dim); cursor: pointer; }
.rl-setup .search .target { position: absolute; right: 30px; top: 7px; font-size: 11px; color: var(--m-gold-hi); background: #c8a25a33; border-radius: 14px; padding: 1px 8px; pointer-events: none; }
.rl-setup .chips { display: flex; gap: 4px; margin-top: 6px; }
.rl-setup .chips button { width: 32px; height: 28px; padding: 0; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.rl-setup .chips button.on { background: #c8a25a40; border-color: var(--m-gold); }
.rl-setup .chips button .all { font-size: 11px; font-weight: bold; }
.rl-setup .chips canvas { image-rendering: pixelated; max-width: 30px; max-height: 26px; }

.rl-setup .drop { position: absolute; left: 0; right: 0; top: 36px; z-index: 30; background: var(--m-panel-head); border: 1px solid var(--m-line-hi); border-radius: 4px; box-shadow: 0 12px 24px rgba(0,0,0,.5); }
.rl-setup .drop .dhead { height: 24px; display: flex; align-items: center; justify-content: space-between; padding: 0 10px; font-size: 11px; color: var(--m-dim); border-bottom: 1px solid var(--m-line); }
.rl-setup .drop .rows { position: relative; max-height: 288px; overflow-y: auto; }
.rl-setup .drop .opt { position: absolute; left: 0; right: 0; height: 36px; display: flex; align-items: center; gap: 8px; padding: 0 10px 0 8px; cursor: pointer; border-left: 2px solid transparent; }
.rl-setup .drop .opt.hl { background: #3a3026; border-left-color: var(--m-gold); }
.rl-setup .drop .opt canvas { flex: 0 0 36px; image-rendering: pixelated; }
.rl-setup .drop .opt .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; line-height: 15px; }
.rl-setup .drop .opt .nm { display: flex; min-width: 0; white-space: nowrap; }
.rl-setup .drop .opt .nm b { font-weight: normal; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.rl-setup .drop .opt .nm i { flex: 0 0 auto; font-style: normal; font-size: 12px; color: var(--m-dim); margin-left: 4px; }
.rl-setup .drop .opt .det { font-size: 11px; line-height: 13px; color: var(--m-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-setup .drop .opt .det.unk { color: var(--m-warn); }
.rl-setup .drop .grp { position: absolute; left: 0; right: 0; height: 36px; display: flex; align-items: flex-end; padding: 0 10px 4px; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--m-dim); }
.rl-setup .drop .none { padding: 12px; color: var(--m-dim); }

.rl-setup .grids { display: flex; gap: 32px; justify-content: center; margin-top: 12px; }
.rl-setup .grids .lbl { height: 16px; margin-bottom: 4px; }
.rl-setup .doll { display: grid; grid-template-columns: repeat(3, 40px); grid-auto-rows: 40px; gap: 6px; }
.rl-setup .inv { display: grid; grid-template-columns: repeat(4, 40px); grid-auto-rows: 36px; gap: 4px; }
.rl-setup .slot { position: relative; width: 40px; height: 100%; background: var(--m-well); border: 1px solid var(--m-line); border-radius: 4px; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }
.rl-setup .slot:hover { border-color: var(--m-line-hi); }
.rl-setup .slot.sel { outline: 2px solid var(--m-gold); outline-offset: 0; }
.rl-setup .slot canvas { image-rendering: pixelated; pointer-events: none; }
.rl-setup .slot canvas.sil, .rl-setup .chips canvas.sil { filter: brightness(2.2); }
.rl-setup .slot .warn { position: absolute; top: -3px; right: -3px; width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-bottom: 12px solid var(--m-warn); pointer-events: none; }
.rl-setup .slot.drag-over { border-color: var(--m-gold); }
.rl-setup .hint { margin-top: 8px; font-size: 11px; color: var(--m-dim); text-align: center; }

.rl-setup .tabs { display: flex; gap: 6px; }
.rl-setup .tabs button { flex: 1 1 0; min-width: 0; padding: 0 4px; height: 32px; display: flex; align-items: center; justify-content: center; gap: 6px; background: transparent; border: 1px solid transparent; border-radius: 4px; cursor: pointer; color: var(--m-dim); }
.rl-setup .tabs button.on { background: var(--m-input); border-color: var(--m-gold); color: var(--m-gold-hi); }
.rl-setup .tabs canvas { max-width: 22px; max-height: 22px; }

.rl-setup .rowh { display: flex; align-items: center; justify-content: space-between; min-height: 28px; gap: 6px; }
.rl-setup .rowh .qs { display: flex; gap: 4px; }
.rl-setup .skills { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 12px; margin: 6px 0 14px; }
.rl-setup .skill { height: 34px; display: flex; align-items: center; gap: 6px; padding: 0 6px; background: var(--m-well); border: 1px solid var(--m-line); border-radius: 4px; }
.rl-setup .skill .ic { width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; }
.rl-setup .skill .nm { flex: 1; min-width: 0; }
.rl-setup .skill .cur { width: 26px; text-align: right; font-family: var(--m-mono); }
.rl-setup .skill .cur.up { color: var(--m-ok); }
.rl-setup .skill .cur.down { color: var(--m-bad); }
.rl-setup .skill input { width: 44px; height: 26px; text-align: center; font-family: var(--m-mono); background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; color: var(--m-input-text); appearance: textfield; -moz-appearance: textfield; transition: border-color .2s; }
.rl-setup .skill input::-webkit-outer-spin-button, .rl-setup .skill input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.rl-setup .skill input.clamped { border-color: var(--m-warn); }
.rl-setup .pbody.stack { display: flex; flex-direction: column; overflow: hidden; }
.rl-setup .pbody.stack > * { flex: 0 0 auto; }
.rl-setup .pbody.stack > .boosts { flex: 1 1 0; min-height: 68px; overflow-y: auto; }
.rl-setup .boosts { border: 1px solid var(--m-line); border-radius: 4px; background: var(--m-well); margin-top: 6px; }
.rl-setup .boosts button { all: unset; box-sizing: border-box; width: 100%; height: 34px; display: flex; align-items: center; gap: 8px; padding: 0 10px 0 0; cursor: pointer; border-top: 1px solid var(--m-line); }
.rl-setup .boosts button:first-child { border-top: 0; }
.rl-setup .boosts button:hover { background: #221b15; }
.rl-setup .boosts button:focus-visible { outline: 2px solid var(--m-gold); outline-offset: -2px; }
.rl-setup .boosts .ic { width: 36px; height: 32px; flex: 0 0 36px; }
.rl-setup .boosts .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 15px; }
.rl-setup .boosts .nm > span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-setup .boosts .eff { font-size: 11px; line-height: 13px; color: var(--m-dim); }
.rl-setup .check { width: 16px; height: 16px; border-radius: 50%; border: 1px solid var(--m-line-hi); flex: 0 0 16px; position: relative; }
.rl-setup .check.on { background: var(--m-ok); border-color: var(--m-ok); }
.rl-setup .check.on::after { content: ''; position: absolute; left: 5px; top: 2px; width: 4px; height: 8px; border: solid #10200c; border-width: 0 2px 2px 0; transform: rotate(45deg); }

.rl-setup .pray { display: grid; grid-template-columns: repeat(5, 34px); gap: 4px 6px; justify-content: center; margin: 4px 0 8px; }
.rl-setup .pray button { position: relative; width: 34px; height: 34px; padding: 0; background: transparent; border: 1px solid transparent; border-radius: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.rl-setup .pray button:disabled { cursor: not-allowed; }
.rl-setup .pray button .glow { position: absolute; inset: 0; }
.rl-setup .pray canvas { position: relative; }

.rl-setup .styles button { all: unset; box-sizing: border-box; width: 100%; height: 44px; display: flex; align-items: center; gap: 8px; padding: 0 10px; cursor: pointer; border: 1px solid var(--m-line); border-radius: 4px; background: var(--m-well); margin-bottom: 6px; }
.rl-setup .styles button.on { border-color: var(--m-gold); }
.rl-setup .styles button:focus-visible { outline: 2px solid var(--m-gold); }
.rl-setup .styles .nm { flex: 1; display: flex; flex-direction: column; }
.rl-setup .styles .nm b { font-size: 14px; }
.rl-setup .styles .nm span { font-size: 12px; color: var(--m-dim); }

.rl-setup .opts .grp { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 8px; row-gap: 2px; margin-bottom: 6px; }
.rl-setup .opts .grp > .lbl, .rl-setup .opts .choice { grid-column: 1 / -1; }
.rl-setup .opts .grp > .lbl { margin: 2px 0 2px; color: var(--m-gold); }
.rl-setup .phint { flex: 1; font-size: 11px; color: var(--m-dim); text-align: right; white-space: nowrap; }
.rl-setup .reset-opts:disabled { opacity: .45; cursor: default; border-color: var(--m-line-hi); }
.rl-setup .opt { position: relative; min-height: 26px; display: flex; align-items: center; gap: 8px; padding: 1px 6px 1px 12px; border-radius: 4px; }
.rl-setup .opt:hover { background: #2e261e; }
.rl-setup .opt::before { content: ''; position: absolute; left: 3px; top: 50%; width: 5px; height: 5px; margin-top: -2.5px; border-radius: 50%; }
.rl-setup .opt.changed::before { background: var(--m-gold); }
.rl-setup .opt .nm { flex: 1; min-width: 0; }
.rl-setup .opt > .switch { flex: 0 0 34px; display: block; }
.rl-setup .opt.changed .nm { color: var(--m-gold-hi); }
.rl-setup button.opt { width: 100%; background: transparent; border: 0; margin: 0; text-align: left; cursor: pointer; }
.rl-setup .opt[aria-checked=true] .switch { background: var(--m-gold); border-color: var(--m-gold); }
.rl-setup .opt[aria-checked=true] .switch::after { left: 17px; }
.rl-setup .toggle { min-height: 32px; display: flex; align-items: center; gap: 6px; }
.rl-setup .opts .toggle { min-height: 28px; }
.rl-setup .toggle > span { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; }
.rl-setup .switch { width: 34px; height: 18px; flex: 0 0 34px; border-radius: 9px; background: var(--m-input); border: 1px solid var(--m-line-hi); position: relative; cursor: pointer; padding: 0; }
.rl-setup .switch::after { content: ''; position: absolute; top: 1px; left: 1px; width: 14px; height: 14px; border-radius: 50%; background: #f0e6d0; transition: left .12s; }
.rl-setup .switch[aria-checked=true] { background: var(--m-gold); border-color: var(--m-gold); }
.rl-setup .switch[aria-checked=true]::after { left: 17px; }
.rl-setup .choice { margin: 2px 0 8px; }
.rl-setup .choice > div:first-child { min-height: 20px; display: flex; align-items: center; gap: 6px; }
.rl-setup .seg { display: flex; flex-wrap: wrap; row-gap: 4px; margin-top: 4px; padding-left: 1px; }
.rl-setup .seg button { position: relative; height: 28px; min-width: 44px; padding: 0 10px; margin-left: -1px; background: var(--m-input); border: 1px solid var(--m-line-hi); cursor: pointer; white-space: nowrap; }
.rl-setup .seg button:hover { z-index: 1; border-color: var(--m-gold); }
.rl-setup .opts .choice { flex-wrap: wrap; justify-content: space-between; column-gap: 8px; row-gap: 2px; margin: 0; }
.rl-setup .opts .choice .nm { flex: 1 0 auto; }
.rl-setup .opts .choice .seg { margin-top: 0; margin-left: auto; }
.rl-setup .opts .seg button { position: relative; height: 24px; min-width: 36px; padding: 0 8px; }
.rl-setup .opts .seg button.def::after { content: ''; position: absolute; top: 3px; right: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--m-dim); }
.rl-setup .seg button:first-child { border-radius: 4px 0 0 4px; }
.rl-setup .seg button:last-child { border-radius: 0 4px 4px 0; }
.rl-setup .seg button.on { z-index: 2; background: #c8a25a40; color: var(--m-gold-hi); border-color: var(--m-gold); }
.rl-setup .help { width: 16px; height: 16px; flex: 0 0 16px; padding: 0; border-radius: 50%; border: 1px solid var(--m-line-hi); background: transparent; color: var(--m-dim); font-size: 11px; line-height: 14px; cursor: help; }
.rl-setup .tip { position: absolute; z-index: 40; width: max-content; max-width: 280px; pointer-events: none;
  background: #0d0a08; color: var(--m-text); border: 1px solid var(--m-line-hi); border-radius: 4px; padding: 6px 8px; font-size: 12px; line-height: 1.35; text-align: left; white-space: normal; }

.rl-setup .encpanel .pbody { display: flex; flex-direction: column; padding: 0; overflow: hidden; }
.rl-setup .encpanel .opts { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 12px; display: flex; flex-direction: column; }
.rl-setup .encpanel .opts > .grp { flex: 0 0 auto; }
.rl-setup .opts .grp > .choice.half { grid-column: auto; flex-wrap: nowrap; column-gap: 4px; padding-right: 2px; font-size: 12px; }
.rl-setup .opts .choice.half .seg button { min-width: 26px; padding: 0 4px; }
.rl-setup .opts .grp.helpers { flex: 1 1 0; min-height: 92px; display: flex; flex-direction: column; margin-bottom: 0; }
.rl-setup .opts .hbox { position: relative; flex: 1 1 0; min-height: 0; overflow-y: auto; }
.rl-setup .opts .hgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 4px; row-gap: 2px; }
.rl-setup .opts .hgrid .toggle { gap: 4px; padding: 1px 4px 1px 11px; font-size: 12px; line-height: 14px; }
.rl-setup .opts .hgrid .choice { grid-column: 1 / -1; }
.rl-setup .cue { position: sticky; bottom: 0; height: 30px; margin-top: -30px; pointer-events: none; display: flex; align-items: flex-end; justify-content: center; visibility: hidden; }
.rl-setup .cue.on { visibility: visible; background: linear-gradient(to bottom, rgba(38,32,25,0), var(--m-panel) 70%); }
.rl-setup .boosts .cue.on { background: linear-gradient(to bottom, rgba(21,17,13,0), var(--m-well) 70%); }
.rl-setup .cue span { font-size: 11px; line-height: 14px; padding: 0 8px 2px; color: var(--m-gold-hi); }
.rl-setup .summary { flex: 0 0 auto; margin: 0 12px 12px; padding: 8px 10px; background: var(--m-well); border: 1px solid var(--m-line); border-radius: 4px; }
.rl-setup .summary table { width: 100%; border-collapse: collapse; margin-top: 2px; }
.rl-setup .summary th { font-weight: normal; text-align: left; font-size: 11px; color: var(--m-dim); padding: 0 4px 1px 0; }
.rl-setup .summary td { height: 17px; font-size: 12px; padding: 0 4px 0 0; white-space: nowrap; }
.rl-setup .summary td.v { font-family: var(--m-mono); text-align: right; padding-right: 10px; }
.rl-setup .summary td.k { color: var(--m-dim); }
.rl-setup .summary .warns { margin-top: 4px; font-size: 12px; line-height: 16px; color: var(--m-warn); }

.rl-setup .menu { position: absolute; z-index: 35; min-width: 180px; background: var(--m-panel-head); border: 1px solid var(--m-line-hi); border-radius: 4px; box-shadow: 0 12px 24px rgba(0,0,0,.5); padding: 4px 0; }
.rl-setup .menu button { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: 100%; min-height: 30px; padding: 0 10px; cursor: pointer; }
.rl-setup .menu button:hover, .rl-setup .menu button:focus-visible { background: #3a3026; }
.rl-setup .menu .qty { display: flex; gap: 6px; align-items: center; padding: 4px 10px; }
.rl-setup .menu .qty input { width: 96px; height: 26px; font-family: var(--m-mono); background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; color: var(--m-input-text); padding: 0 6px; }
.rl-setup .menu .qty select { width: 120px; height: 26px; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; color: var(--m-input-text); padding: 0 4px; }
.rl-setup .menu .qty select + input { width: 80px; }
.rl-setup select.acast { width: 100%; height: 30px; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; color: var(--m-input-text); padding: 0 6px; }
.rl-setup .menu.presets { width: 300px; }
.rl-setup .menu.presets button { height: 44px; }
.rl-setup .menu.presets canvas { flex: 0 0 36px; image-rendering: pixelated; }
.rl-setup .menu.presets .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.rl-setup .menu.presets .nm span { font-size: 11px; color: var(--m-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-setup .menu.presets .tick { color: var(--m-gold); font-weight: bold; }
.rl-setup .menu.presets { max-height: 440px; overflow-y: auto; }
.rl-setup .menu.presets .mgrp { padding: 6px 10px 2px; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--m-dim); }
.rl-setup .menu.presets .saved { display: flex; align-items: center; }
.rl-setup .menu.presets .saved > button:first-child { flex: 1; min-width: 0; }
.rl-setup .menu.presets .saved > .rm { flex: 0 0 28px; width: 28px; height: 28px; min-height: 0; padding: 0; justify-content: center; color: var(--m-dim); }
.rl-setup .menu.presets .saved > .rm:hover { color: var(--m-gold-hi); }
.rl-setup .menu.import { width: 340px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.rl-setup .menu.import label { font-size: 12px; color: var(--m-dim); }
.rl-setup .menu.import textarea { height: 96px; resize: none; font-family: var(--m-mono); font-size: 11px; background: var(--m-input); border: 1px solid var(--m-line-hi); border-radius: 4px; color: var(--m-input-text); padding: 4px 6px; }
.rl-setup .menu.import .row { display: flex; justify-content: flex-end; align-items: center; gap: 8px; font-size: 11px; color: var(--m-dim); }
.rl-setup .menu.import .row button { width: auto; min-height: 0; height: 26px; padding: 0 12px; background: var(--m-gold); color: #1c1712; font-weight: bold; border-radius: 4px; }

.rl-setup.chooser { width: min(440px, calc(100vw - 32px)); height: auto; }
.rl-setup.chooser .picks { display: flex; flex-direction: column; gap: 8px; padding: 16px; }
.rl-setup.chooser .pick { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 12px; cursor: pointer;
  background: var(--m-panel); border: 1px solid var(--m-line-hi); border-radius: 6px; }
.rl-setup.chooser .pick:hover, .rl-setup.chooser .pick:focus-visible { border-color: var(--m-gold); background: var(--m-panel-head); }
.rl-setup.chooser .pick .key { flex: 0 0 28px; height: 28px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--m-line-hi); border-radius: 4px;
  font: bold 14px var(--m-mono); color: var(--m-gold-hi); background: var(--m-well); }
.rl-setup.chooser .pick .nm { display: flex; flex-direction: column; min-width: 0; }
.rl-setup.chooser .pick .nm b { font: bold 16px var(--m-serif); color: var(--m-gold-hi); }
.rl-setup.chooser .pick .nm span { font-size: 12px; color: var(--m-dim); }
`;
