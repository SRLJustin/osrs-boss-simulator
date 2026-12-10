// The game menu (top bar Menu, or Esc with nothing open): one big button per action with its shortcut. In a
// fight it leads with Resume, Restart, Change setup and Return to boss select; the sim is paused while it is open.

import { h } from './dom';

export interface GameMenuHandlers {
  resume(): void;
  restart(): void;
  setup(): void;
  lobby(): void;
  encounters(): void;
  settings(): void;
  shortcuts(): void;
  /** Absent = the Replay row is greyed "Coming soon". */
  replay?(): void;
}

export interface GameMenuState {
  /** In a fight (or its countdown); false on boss select. */
  readonly inFight: boolean;
  /** Name of the current encounter, shown as the title in a fight. */
  readonly encounter: string | null;
  /** Shortcut labels (chordLabel) for Resume, Restart and Encounters. */
  readonly keys: { readonly close: string; readonly restart: string; readonly quickSearch: string };
}

/** What Esc does: close the right-click menu, then the top layer, else open the game menu. */
export function escapeTarget(contextMenuOpen: boolean, topLayer: string | undefined): 'context' | 'layer' | 'menu' {
  if (contextMenuOpen) return 'context';
  return topLayer ? 'layer' : 'menu';
}

/** The rows of the menu in order; `primary` rows are the big ones. */
export function gameMenuRows(s: GameMenuState): { id: keyof GameMenuHandlers | 'replay'; label: string; key: string; primary: boolean }[] {
  const fight = s.inFight
    ? [
        { id: 'restart' as const, label: 'Restart encounter', key: s.keys.restart, primary: true },
        { id: 'setup' as const, label: 'Change setup', key: '', primary: true },
        { id: 'lobby' as const, label: 'Return to boss select', key: '', primary: true },
      ]
    : [];
  return [
    { id: 'resume', label: 'Resume', key: s.keys.close, primary: true },
    ...fight,
    { id: 'encounters', label: s.inFight ? 'Other encounters' : 'Encounters', key: s.keys.quickSearch, primary: false },
    { id: 'settings', label: 'Settings', key: '', primary: false },
    { id: 'shortcuts', label: 'Keyboard shortcuts', key: '', primary: false },
    { id: 'replay', label: s.inFight ? 'Watch replay' : 'Replays', key: '', primary: false },
  ];
}

let styled = false;
const CSS = `
.rl-menu-backdrop { position: absolute; inset: 0; background: rgba(8,6,4,.6); display: flex; align-items: center; justify-content: center; z-index: 15; }
.rl-menu { width: 320px; max-width: calc(100vw - 32px); background: #1f1a14; border: 1px solid #5a4b3a; border-radius: 6px; box-shadow: 0 18px 40px rgba(0,0,0,.55);
  padding: 14px; display: flex; flex-direction: column; gap: 6px; font: 13px "Segoe UI", system-ui, sans-serif; color: #e2d4b6; }
.rl-menu h2 { margin: 0; font: bold 20px Georgia, "Times New Roman", serif; color: #f0d9a8; }
.rl-menu .sub { font-size: 12px; color: #a8977a; margin: -2px 0 6px; }
.rl-menu button { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; box-sizing: border-box; font: inherit; color: inherit;
  background: #2a231b; border: 1px solid #3d3328; border-radius: 4px; padding: 0 12px; height: 34px; cursor: pointer; text-align: left; }
.rl-menu button.big { height: 44px; font-size: 15px; font-weight: bold; background: #352c23; border-color: #5a4b3a; color: #f0d9a8; }
.rl-menu button.big.lobby { border-color: #c8a25a; }
.rl-menu button:hover:not(:disabled), .rl-menu button:focus-visible { border-color: #c8a25a; background: #3a3026; outline: none; }
.rl-menu button:disabled { opacity: .5; cursor: default; }
.rl-menu kbd { font: 11px ui-monospace, Consolas, monospace; color: #a8977a; border: 1px solid #5a4b3a; border-radius: 3px; padding: 1px 5px; }
.rl-menu hr { border: 0; border-top: 1px solid #3d3328; margin: 4px 0; width: 100%; }
`;

/** The menu; a click outside it resumes. */
export function createGameMenu(s: GameMenuState, handlers: GameMenuHandlers): HTMLElement {
  if (!styled && typeof document !== 'undefined') {
    styled = true;
    document.head.append(h('style', { text: CSS }));
  }
  const rows = gameMenuRows(s);
  const button = (r: (typeof rows)[number]): HTMLElement => {
    const replay = r.id === 'replay' && !handlers.replay;
    return h(
      'button',
      {
        type: 'button',
        class: r.primary ? `big${r.id === 'lobby' ? ' lobby' : ''}` : '',
        disabled: replay,
        title: replay ? 'Replays are not built yet' : undefined,
        onclick: replay ? undefined : () => handlers[r.id as keyof GameMenuHandlers]?.(),
      },
      h('span', { text: r.label }),
      r.key ? h('kbd', { text: r.key }) : replay ? h('span', { class: 'sub', text: 'Coming soon' }) : null,
    );
  };
  const card = h(
    'div',
    { class: 'rl-menu', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu' },
    h('h2', { text: s.inFight && s.encounter ? s.encounter : 'Menu' }),
    h('div', { class: 'sub', text: s.inFight ? 'Paused' : 'Boss select' }),
    ...rows.filter((r) => r.primary).map(button),
    h('hr'),
    ...rows.filter((r) => !r.primary).map(button),
  );
  const backdrop = h('div', { class: 'rl-menu-backdrop', onclick: (e: Event) => e.target === e.currentTarget && handlers.resume() }, card);
  setTimeout(() => card.isConnected && (card.querySelector('button') as HTMLElement | null)?.focus(), 0);
  return backdrop;
}
