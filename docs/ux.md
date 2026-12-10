# UX spec: what the player sees and does

Defaults below are `DEFAULT_SETTINGS` in `src/shared/settings.ts`; the rows are `src/ui/settings/schema.ts`.

## 1. Page shell

- One full-window canvas game with HTML chrome over it. The top-left bar has `Menu`, `Plugins`, `Replay`; in a
  fight it also has `Lobby`, `Practice` and `Actions`. An FPS number sits under the minimap. The boss bar is at
  the top centre of a fight.
- `Menu` opens the game menu (section 4). Settings and Plugins open as side drawers: Settings on the left,
  Plugins on the right. Each has a search box that tolerates one typo, and a close button. The Settings drawer
  starts with a `Restart Simulation (Ctrl+R)` button and ends with the keybinds and the build id.
- Overlays that pause the sim: the setup modal, the drawers, the game menu, the All Settings window, and the page
  losing focus when "Pause simulator when unfocused" is on (not in the lobby). The fight timer stops while one is
  open.
- On software rendering a toast names the detected renderer and gives two tips (turn hardware acceleration on;
  lower the 3D render scale). After it is dismissed a small pill stays: "Software rendering, reduced performance".

## 2. Lobby

- The game loads into a 3D lobby: a dark round floor in a black void. The player stands at the spawn. The bosses
  stand ahead in three 2x2 blocks, left to right: raids (Olm, Verzik, Wardens, Xarpus, Ocellus), DT2 (Duke,
  Leviathan, Whisperer, Vardorvis) and the rest (Zuk, Yama, Jad, Sol). Behind them two far rows across the whole
  view hold every other boss. Each stands under a soft spotlight and faces the spawn.
- Hovering a boss shows the game's mouse-over text and a right-click opens the game's "Choose Option" menu:
  `Attack <boss> (level-N)` / `Walk here` / `Examine <boss> (level-N)` / `Cancel`. White verb, yellow NPC name,
  `(level-N)` in the level-difference colour.
- Left-click Attack opens that boss's setup modal at once. There is no separate boss picker screen: clicking the
  model is the picker.
- `Menu` > `Encounters` and Ctrl+K open the same list as a dialog: a boss list (with a search box and
  `Return to Lobby`) and, per boss, `Configure` (opens the setup modal) and `Enter` (starts at once with the last
  setup).
- `Menu` > `Replays` lists saved fights (docs/replay.md).

## 3. Encounter modal (setup screen)

The modal is the "loadout + what to practise" screen; its layout and behaviour are in docs/setup-ui.md.

- Header: boss name, close button (Esc).
- Setup: `Presets` (the boss's gear presets), `Your loadouts` (saved setups), `Import` (a wiki DPS calculator
  loadout or an Inventory Setups export, pasted) and `Export to clipboard`, `Reset to defaults`.
- Equipment and inventory editor: "Click a slot, then search. Drag inventory items to swap. Right-click for more."
  A slot search lists the whole item catalogue (`In presets` / `All items`). The slot menu has Replace, Remove,
  Move to inventory, Equip and Fill empty inventory slots, and a stack quantity field. The toxic blowpipe always
  uses dragon darts.
- Levels: Attack, Strength, Defence, Ranged, Magic, Prayer, Hitpoints and Agility, with `All 70` / `All 90` /
  `All 99`; a boost preview; quick prayers at start; the Deadeye and Mystic Vigour unlock (replaces Eagle Eye and
  Mystic Might in the prayer book).
- Encounter options in three sections: Preparation, Mechanics and Assists. Each is a checkbox or a choice with a
  "?" hover tip. Every encounter lists the setup options Auto-Prepot, Quick prayers on, Invincible (on) and On slayer task (off) in
  Preparation, and Auto pray (off) in Assists. Each boss adds its own; they are in docs/bosses/<boss>.md.
  The Assists section (shown as Helpers), Auto pray and the Prayer Overlay plugin exist only in a build made with
  `VITE_SIM_HELPERS=1`; without it they are not listed and every fight starts with them off.
- Footer: `Wiki` link, `Cancel`, `Start encounter`.

## 4. Fight start, HUD and in-fight menus

Start: a "NOW ENTERING / <BOSS>" title card with a big number and a 3-2-1-GO track. It counts in game ticks
(default 3, range 1-5). The setting is "Countdown" in the Settings drawer. With Auto-Prepot on, the player spawns
boosted.

HUD (layout from the Interface settings, Resizable - Modern by default):
- Minimap top right: compass (click = face north), round map with NPC and player dots, and orbs for Hitpoints,
  Prayer (click toggles quick prayers), Run Energy and Special Attack.
- Boss bar (Boss Health Bar plugin): name, hitpoints and percentage, each toggleable.
- Infobox row: tick counter box (coloured per tick) and boost boxes.
- Side panel with 7 stone tabs: Combat (F1), Skills (F2), Inventory (F3), Equipment (F4), Prayer (F5),
  Spellbook (F6), Settings (F11).
  - Combat: weapon name, combat level, style buttons, auto retaliate, special attack bar.
  - Skills: boosted / base grid. Equipment: the paper doll. Prayer: the full prayer book with a points footer;
    prayers toggle on the next tick. Spellbook: the spell grid.
  - Settings (F11): the game's settings tab (Controls / Audio / Display pages and an `All Settings` button that
    opens the All Settings window). Audio rows are Master Volume, Mute when unfocused, Sound Effects and
    Area Sounds.
- Chatbox bottom left: the filter stones (All, Game, Public, Private, Channel, Clan, Trade), a `Collapse` button,
  game messages and NPC speech. Transparent by default; clicks go through it by default.
- Context menu in OSRS order; the top entry is the left-click action. NPC: Attack / Walk here / Examine / Cancel.
  Inventory item: its ops, `Use`, `Examine`, `Cancel`. Shift held over a tile: `Mark` / `Unmark` on top, then
  `Label` and `Color` on a marked tile (Ground Markers plugin).
- XP drops on the right: skill icons and the total, then the predicted hit in brackets.
- Tile overlays (Tile Indicators plugin, on by default): true tile, hover tile (corners only) and destination
  tile (corners only).

Top-bar menus in a fight:
- Practice: `Jump to phase`, with the phases the boss defines.
- Actions: the boss's one-shot debug actions (spawns, triggers).
- Lobby: returns to the lobby.
- Replay: plays the fight back (docs/replay.md).

Game menu (`src/ui/screens/gameMenu.ts`): the top bar `Menu`, or Esc with nothing else open (Esc first closes the
right-click menu, then the top drawer or dialog). In a fight: Resume (Esc), Restart encounter (Ctrl+R), Change
setup and Return to lobby as big buttons, then Other encounters (Ctrl+K), Settings, Keyboard shortcuts and
Watch replay. In the lobby: Resume, Encounters, Settings, Keyboard shortcuts, Replays.

End of a fight: the screen dims and a panel shows "DEFEATED / YOU DIED / SLAIN IN COMBAT", or "VICTORY / KILL
COMPLETE" with the time and ticks. A "Damage taken" table follows (columns TICK, SOURCE, HIT, PRAYER; newest first;
prayer is "None" when no prayer was up and "-" for typeless hits). Buttons: `Restart fight` (Ctrl+R),
`Watch replay`, `Return to Lobby`. Ctrl+R restarts at any time.

## 5. Settings drawer: every entry

| Section | Entry | Choices / range | Default |
|---|---|---|---|
| Simulation | Restart Simulation (Ctrl+R) | button | - |
| | Playback speed | 0.5x / 1x / 2x | 1x |
| | Input Lag | slider 0-1000 ms, step 10 | 30 ms |
| Start of fight countdown | Countdown | checkbox | on |
| | Length (ticks) | 1-5 | 3 |
| | Pause simulator when unfocused | checkbox | on |
| Graphics & Performance | Brightness | 0.40-1.20 step 0.05 | 0.60 |
| | Contrast | 0.50-2.00 step 0.05 | 1.00 |
| | Saturation | 0.00-2.00 step 0.05 | 1.00 |
| | 3D render scale | 0.25-1.00 step 0.05 | 1.00 |
| | FPS cap | Uncapped / 144 / 120 / 90 / 60 / 30 | 144 FPS |
| | Anti-aliasing | Auto / On / Off (Auto is off without hardware acceleration; needs a reload) | Auto |
| | Colour banding | Game / Smooth | Game |
| | Smooth animations | checkbox | off |
| | Remove vertex snapping | checkbox | on |
| | Draw distance (tiles, 0 = all) | 0-184 | 0 |
| | Fog depth (0 = off) | 0-100 | 0 |
| Interface | Layout | Fixed / Resizable - Classic / Resizable - Modern | Modern |
| | Interface scaling | 100% to 300% in 1/6 steps | 100% |
| | Infobox text outline | checkbox | on |
| | Always show npc health bars | checkbox | off |
| | Transparent side panel | checkbox | on |
| | Hotkeys close side panel | checkbox | off |
| | Transparent chatbox | checkbox | on |
| | Click through transparent chatbox | checkbox | on |
| | Interface positions | `Reset` button (Alt + drag positions) | - |
| Audio | Master Volume | 0-100% | 50% |
| | Mute when unfocused | checkbox | on |
| | Sound Effects | 0-100% | 100% |
| | Area Sounds | 0-100% | 100% |

Every row has a per-row "Reset to default" button, shown only when the value has been changed. Settings are kept
in the browser's local storage.

## 6. Plugins drawer: every plugin (on/off default, options with defaults)

- Anti Drag [on]: Require Shift to drag [off]; Ctrl to drag immediately [on]; Drag delay 300 ms.
- Attack Timer Metronome [on]: Show Attack Bar [on]; Show Attack Cooldown Ticks [off].
- Boss Health Bar [on]: Show boss name / hitpoints / percentage [all on].
- Camera [on]: Expand pitch limit [on]; Invert yaw, Invert pitch, Right-click moves camera [all off]; Keyboard
  speed 1; Middle-mouse drag speed 1x; Expand inner zoom limit [on]; Expand outer zoom limit 400; Zoom speed 25.
- Defence Tracker [on]: Show over the npc [on]; Show infobox [on]. The npc's Defence level as current/spawn (-drain)
  above its health bar, and an infobox, only while a drain (Dragon warhammer, Bandos godsword, Arclight...) holds it down.
- Ground Markers [on]: Tile color yellow; Border width 2; Fill opacity 50. Shift+Right-click a tile to mark it.
- Mouse Tooltips [on]: what a left click does, in a box under the cursor.
- Prayer Overlay [on]: Show queue overlay [on]; Upcoming prayers 2; Show tick count [on]; Show on the prayer book
  [on]; Colour on 1 [on].
- Tick Counter [on]: Show Infobox [on]; Show Above Head [off]; Cycle Length 4; Colors: all #d2bea0, 1 #d2bea0,
  2 #d4a84b, 3 #dc8c33, 4 #d67c7c.
- Tile Grid [off]: Color #ffffff, Opacity 30%, Line width 1.
- Tile Indicators [on]: True Tile #0e8fdb width 1.5 corners-only off; Hover Tile #ed2420 width 1.5 corners-only
  on; Destination Tile #14d60a width 1.5 corners-only on.
- NPC Highlights [on]: True Tile [on].
- XP Drops [on]: Show predicted hit [on]; Group XP drops [on]; Show skill icons [on]; Speed 44 px/s.

The Camera defaults are RuneLite's Camera plugin with the pitch limit expanded and both zoom limits at their
widest.

## 7. Keybinds

Defaults are `DEFAULT_SETTINGS.keybinds`; every one can be rebound in the Settings drawer or the All Settings
window (click a key, press the new one; Backspace clears, Escape cancels). Binding a key that another action holds
unbinds that action.
- General: Ctrl+K encounter list; Ctrl+R restart; Esc close / cancel.
- Tabs: F1 Combat, F2 Skills, F3 Inventory, F4 Equipment, F5 Prayer, F6 Spellbook, F11 Settings.
- Camera: A/D rotate, W/S tilt. The arrow keys turn the camera too, except in a replay, where they step.
- Replay: Space play/pause, Left/Right step, Home/End start/end.
- Mouse: Ctrl+Click inverts walk/run; middle-drag rotates the camera; scroll zooms; clicking the compass faces
  north; Alt+Drag moves the minimap, chatbox, side panel and plugin panels; Alt+Right-click resets one.
- F-keys, Ctrl+R and Ctrl+K never reach the browser; in a text field only Esc acts.

## 8. Timing aids

Tick counter infobox (cycle length and colours configurable), Attack Timer Metronome, Prayer Overlay (the prayer to
use with the ticks left), XP-drop predicted hit, playback speed 0.5x/2x, and Input Lag (default 30 ms).

---

# Design notes

- Every UI sprite comes from the cache (archive 8 = SPRITES); fonts from archive 13; hitsplat and health-bar looks
  from config archive 2 groups 32 (HITSPLAT) and 33 (HEALTHBAR). Item icons are rendered from the item model.
- Input: a click is queued at the moment of the event and resolved on the next game tick in OSRS order. No click
  is dropped: a click during a tick boundary, while the menu is open or during a frame hitch still lands. The
  Input Lag setting is a deliberate delay on top.
- The Settings tab (F11) and the All Settings window use the same store as the Settings drawer, so every setting
  and keybind is in the window (`src/ui/settings/osrs.ts`); settings the game lacks are in its Simulator and
  Plugins categories. Code: `src/ui/hud/settingsTab.ts`, `settingsWindow.ts`.
- Settings are saved in localStorage, every access in try/catch.
