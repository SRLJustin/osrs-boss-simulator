# Replays

Every fight is recorded and can be watched again, scrubbed tick by tick, saved and shared as a file.
Code: `src/replay/` (wired in `src/app/main.ts`).

## How a replay works
- The engine is deterministic for a seed + packet log (`engine.md` 13, `src/engine/rng.ts`). A recording holds the
  setup (encounter id, options, loadout), the seed and, per engine tick, the packets that tick ran with and the
  practice action ids applied at its start (`src/replay/recording.ts`). Ticks with no input are left out.
- Packets are stored without `t` and `frameId`: the engine never reads them, and input lag was already applied
  when the live tick took them from the queue. Countdown ticks are not recorded (the engine does not run them).
- Watching re-runs the recording on the app's own engine (`src/replay/runner.ts`), so the renderer, HUD, overlays
  and audio show it exactly as the fight was drawn. Seeking forward steps on; seeking back restarts at tick 0
  and re-simulates up to the tick (no periodic snapshots).
- `stateHash` (FNV-1a over tick, rng state, the player and every npc) is saved with the last tick. A replay that
  ends on another hash is shown as desynced: a build whose engine or boss code changed plays the fight differently.
  `src/replay/replay.test.ts` records a Jad fight with random clicks and practice actions and checks the replay
  matches the live hash on every tick, through the file codec and through seeks.

## What the player gets
- Watch: the top bar `Replay` and the Esc menu's `Watch replay` (in a fight: ends the fight, saves it and plays
  it), the summary's `Watch replay`, or `Watch` in the list. On boss select the game menu's `Replays` opens the list.
- Controls (bar under the top bar): `|<` `<` Play / Pause `>` `>|`, a tick scrubber, tick and time, speed
  0.25x / 0.5x / 1x / 2x / 4x, Free camera (left-drag moves the camera off the player; middle-drag and the wheel
  still rotate and zoom), Export, Replays, Exit (to boss select). Keys: Space play / pause, Left / Right one tick,
  Home / End (the `replay.*` keybinds). Clicks on the game are ignored while a replay plays.
- Tick log (`Log` button, `src/replay/tracelog.ts`, `trace.ts`): a list beside the bar (left of it; under it on
  windows narrower than 1100 px) with a line per tick that had something: npcs appearing and dying, npc attacks on
  you, hits on you (with the protection prayer that was on, or "no protection"), your hits and heals, your special,
  prayers switched, and your clicks (attacks, spells, items). Filter chips hide kinds, `Copy` puts the log on the
  clipboard as text, a click on a line goes to its tick; the line the playhead is on is lit. Open state and filters
  are kept in localStorage (`sim.replayLog`).
- Trace strip (under the buttons): the whole fight at a glance, damage to the npcs above the middle line and to you
  below (bar height = square root of the damage), npc attacks and your specials along the top, prayers switched
  along the bottom, a red column where something died, the playhead; hover names the tick, click or drag seeks.
- Marks: `Mark` toggles a bookmark on the tick on screen, `<M` / `M>` jump between marks. The strip and log also
  carry automatic marks (an npc appears or dies, the end of the fight). Your marks are kept per recording in
  localStorage (`sim.replayMarks`, the newest 40 recordings).
- The log is built by `runner.log()` from the engine's own reports (events, applied packets, prayer set) while the
  recording re-runs; nothing extra is recorded, so every old file has one, and it never touches the run's state.
  The first call runs the fight through once and returns to the tick on screen. Item and spell lines show ids, not names
  (the replay has no name table).
- The list keeps the last 20 fights in IndexedDB (database `sim.replays`) with boss, date, duration and result
  (Kill, Death, Left); each can be watched, exported or deleted. `Import file` loads an exported file and plays it;
  a file of a fight already kept (same boss, start time, seed, length and final hash) adds no second row.
- Export is one line of JSON (`<boss>-<date>-<time>-<result>.replay.json`), a few KB for a typical fight.
