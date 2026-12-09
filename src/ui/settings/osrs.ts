// The All Settings window (interface 134) and the Settings tab (116): every schema row and keybind placed in
// the game's category, with the game's label where it has the same setting (wiki "Settings"). Settings the
// game does not have sit in the Simulator and Plugins categories at the end.

import { KEY_ACTIONS, type KeyAction } from '../../shared';
import { AUDIO_ROWS, PLUGIN_GROUPS, SETTINGS_GROUPS, type SettingRow } from './schema';

export type OsrsRow = SettingRow | { readonly kind: 'keybind'; readonly path: string; readonly action: KeyAction; readonly label: string; readonly help?: string };

export interface OsrsSection {
  readonly title: string;
  readonly rows: readonly OsrsRow[];
}

export interface OsrsCategory {
  readonly id: string;
  readonly title: string;
  /** Not a game category (sim or plugin settings). */
  readonly sim?: boolean;
  readonly sections: readonly OsrsSection[];
}

/** Keybind row labels (also the F-key list of the Keyboard shortcuts sheet). */
export const ACTION_LABEL: Readonly<Record<KeyAction, string>> = {
  'tab.combat': 'Combat tab',
  'tab.skills': 'Skills tab',
  'tab.inventory': 'Inventory tab',
  'tab.equipment': 'Equipment tab',
  'tab.prayer': 'Prayer tab',
  'tab.spellbook': 'Spellbook tab',
  'tab.settings': 'Settings tab',
  'camera.left': 'Rotate left',
  'camera.right': 'Rotate right',
  'camera.up': 'Tilt up',
  'camera.down': 'Tilt down',
  'sim.restart': 'Restart fight',
  'sim.quickSearch': 'Quick search',
  'sim.close': 'Close / cancel',
  'replay.playPause': 'Replay play / pause',
  'replay.back': 'Replay step back',
  'replay.forward': 'Replay step forward',
  'replay.start': 'Replay start',
  'replay.end': 'Replay end',
};

const SCHEMA = new Map<string, SettingRow>();
for (const g of [...SETTINGS_GROUPS, ...PLUGIN_GROUPS]) {
  if (g.toggle) SCHEMA.set(g.toggle, { kind: 'toggle', path: g.toggle, label: g.title, help: g.help });
  for (const r of g.rows) SCHEMA.set(r.path, r);
}
for (const r of AUDIO_ROWS) SCHEMA.set(r.path, r);

/** The schema row at `path`, relabelled. */
function row(path: string, label?: string): SettingRow {
  const r = SCHEMA.get(path);
  if (!r) throw new Error(`settings: no schema row ${path}`);
  return label ? { ...r, label } : r;
}

/** A plugin as the game lists options: "<Plugin>" then "<Plugin> - <option>". */
function plugin(key: string, title?: string): SettingRow[] {
  const g = PLUGIN_GROUPS.find((p) => p.toggle === `plugins.${key}.on`);
  if (!g) throw new Error(`settings: no plugin ${key}`);
  const name = title ?? g.title;
  return [row(g.toggle!, name), ...g.rows.map((r) => ({ ...r, label: `${name} - ${r.label}` }))];
}

const tile = (key: 'trueTile' | 'hoverTile' | 'destinationTile', name: string): SettingRow[] => {
  const p = `plugins.tileIndicators.${key}`;
  return [row(`${p}.on`, name), row(`${p}.color`, `${name} - Colour`), row(`${p}.width`, `${name} - Width`), row(`${p}.cornersOnly`, `${name} - Corners only`)];
};

export const OSRS_CATEGORIES: readonly OsrsCategory[] = [
  {
    id: 'activities',
    title: 'Activities',
    sections: [
      {
        title: 'General',
        rows: [
          row('plugins.tileIndicators.on', 'Tile highlighting'),
          ...tile('trueTile', 'Highlight current tile'),
          ...tile('hoverTile', 'Highlight hovered tile'),
          ...tile('destinationTile', 'Highlight destination tile'),
          ...plugin('tileGrid'),
          ...plugin('groundMarkers'),
        ],
      },
      { title: 'Combat', rows: [...plugin('bossHealthBar', 'Show boss health overlay'), ...plugin('npcHighlight')] },
    ],
  },
  {
    id: 'audio',
    title: 'Audio',
    sections: [
      {
        title: 'General',
        rows: [
          row('audio.master', 'Master volume'),
          row('audio.soundEffects', 'Sound effect volume'),
          row('audio.areaSounds', 'Area sound volume'),
          row('audio.muteWhenUnfocused', 'Mute when unfocused'),
        ],
      },
    ],
  },
  {
    id: 'controls',
    title: 'Controls',
    sections: [
      { title: 'Control Options', rows: [...plugin('antiDrag'), ...plugin('camera')] },
      {
        title: 'Keybinds',
        rows: [
          row('interface.hotkeysCloseSidePanel', 'Modern Layout - Side panel can be closed by the hotkeys'),
          ...KEY_ACTIONS.map((a): OsrsRow => ({ kind: 'keybind', path: `keybinds.${a}`, action: a, label: ACTION_LABEL[a] })),
        ],
      },
    ],
  },
  {
    id: 'display',
    title: 'Display',
    sections: [
      {
        title: 'Graphics',
        rows: [
          row('graphics.brightness', 'Screen Brightness'),
          row('graphics.contrast'),
          row('graphics.saturation'),
          row('graphics.renderScale'),
          row('graphics.fpsCap', 'Limit framerate'),
          row('graphics.antiAliasing'),
          row('graphics.banding'),
          row('graphics.smoothAnimations'),
          row('graphics.removeVertexSnapping'),
          row('graphics.drawDistance', 'View distance (tiles, 0 = all)'),
          row('graphics.fogDepth'),
        ],
      },
    ],
  },
  {
    id: 'interfaces',
    title: 'Interfaces',
    sections: [
      {
        title: 'General',
        rows: [
          {
            ...row('interface.layout', 'Game client layout'),
            kind: 'choice',
            choices: [
              { value: 'fixed', label: 'Fixed - Classic layout' },
              { value: 'resizable-classic', label: 'Resizable - Classic layout' },
              { value: 'resizable-modern', label: 'Resizable - Modern layout' },
            ],
          },
          row('interface.uiScale'),
          row('interface.infoboxOutline'),
          row('interface.alwaysShowNpcHealth'),
          row('interface.hudPositions'),
        ],
      },
      { title: 'Tooltips', rows: [row('plugins.mouseTooltips.on', 'Show mouseover tooltips')] },
      {
        title: 'Resizable',
        rows: [row('interface.clickThroughChatbox'), row('interface.transparentChatbox'), row('interface.transparentSidePanel')],
      },
    ],
  },
  {
    id: 'simulator',
    title: 'Simulator',
    sim: true,
    sections: [
      { title: 'Simulation', rows: [row('simulation.playbackSpeed'), row('simulation.tickLengthMs'), row('simulation.inputLagMs')] },
      { title: 'Start of fight countdown', rows: [row('countdown.enabled'), row('countdown.lengthTicks'), row('countdown.pauseWhenUnfocused')] },
    ],
  },
  {
    id: 'plugins',
    title: 'Plugins',
    sim: true,
    sections: [
      { title: 'Attack Timer', rows: plugin('attackTimer') },
      { title: 'Defence Tracker', rows: plugin('defenceTracker') },
      { title: 'Prayer Overlay', rows: plugin('prayerOverlay') },
      { title: 'Tick Counter', rows: plugin('tickCounter') },
      { title: 'XP Drops', rows: plugin('xpDrops') },
    ],
  },
];

/** The window's categories: without helpers, no Prayer Overlay section. */
export function osrsCategories(helpers: boolean): readonly OsrsCategory[] {
  if (helpers) return OSRS_CATEGORIES;
  return OSRS_CATEGORIES.map((c) => ({ ...c, sections: c.sections.filter((s) => s.title !== 'Prayer Overlay') }));
}

/** The window's row for a path (the Settings tab shows the same label and choices). */
export function osrsRow(path: string): OsrsRow | undefined {
  for (const c of OSRS_CATEGORIES) for (const s of c.sections) for (const r of s.rows) if (r.path === path) return r;
  return undefined;
}

/** Every row path in the window, in order. */
export function osrsRowPaths(): string[] {
  return OSRS_CATEGORIES.flatMap((c) => c.sections.flatMap((s) => s.rows.map((r) => r.path)));
}

/** The category holding a row. */
export function categoryOf(path: string): OsrsCategory | undefined {
  return OSRS_CATEGORIES.find((c) => c.sections.some((s) => s.rows.some((r) => r.path === path)));
}
