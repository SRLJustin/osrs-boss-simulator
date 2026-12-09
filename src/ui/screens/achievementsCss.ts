// Stylesheet of the combat achievements views (achievements.ts), injected with the chrome CSS.

export const ACHIEVEMENT_CSS = `
.rl-ach .rl-ach-row { display: grid; grid-template-columns: 6px 1fr auto; column-gap: 8px; align-items: center; padding: 3px 0; font-size: 12px; border-top: 1px solid #3a322655; }
.rl-ach .rl-ach-row .tier { grid-row: 1 / span 2; align-self: stretch; border-radius: 2px; }
.rl-ach .rl-ach-row .name { font-weight: bold; color: #e2d4b6; }
.rl-ach .rl-ach-row .state { color: #a8977a; text-align: right; }
.rl-ach .rl-ach-row .desc { grid-column: 2 / span 2; color: #a8977a; font-size: 11px; }
.rl-ach .rl-ach-row.new .state { color: #7fc070; font-weight: bold; }
.rl-ach .rl-ach-row.done .state { color: #7fc070; }
.rl-ach .rl-ach-row.failed .state { color: #e07060; }
.rl-death .box.rl-ach { width: 420px; max-height: 170px; box-sizing: border-box; }
.rl-ach .rl-hint { color: #a8977a; font-size: 11px; }
.rl-death .box.short { max-height: 120px; }
.rl-setup .rl-ach-pop { position: absolute; z-index: 30; left: 50%; top: 64px; transform: translateX(-50%); width: 520px; max-height: 520px; display: flex; flex-direction: column; background: #262019; border: 1px solid #5a4b3a; border-radius: 6px; box-shadow: 0 12px 30px rgba(0,0,0,.6); color: #e2d4b6; }
.rl-ach-pop .head { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: #2e261e; border-bottom: 1px solid #3d3328; border-radius: 6px 6px 0 0; }
.rl-ach-pop .head h3 { margin: 0; flex: 1; font: bold 15px Georgia, serif; color: #f0d9a8; }
.rl-ach-pop .list { overflow-y: auto; padding: 6px 12px; min-height: 0; }
.rl-ach-pop .foot { padding: 8px 12px; border-top: 1px solid #3d3328; }
`;
