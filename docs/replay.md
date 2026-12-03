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
  it), the summary's `Watch replay`, or `Watch` in the list. In the lobby both buttons open the list (`Replays`).
- Controls (bar under the top bar): `|<` `<` Play / Pause `>` `>|`, a tick scrubber, tick and time, speed
  0.25x / 0.5x / 1x / 2x / 4x, Free camera (left-drag moves the camera off the player; middle-drag and the wheel
  still rotate and zoom), Export, Replays, Exit (to the lobby). Keys: Space play / pause, Left / Right one tick,
  Home / End (the `replay.*` keybinds). Clicks on the game are ignored while a replay plays.
- The list keeps the last 20 fights in IndexedDB (database `sim.replays`) with boss, date, duration and result
  (Kill, Death, Left); each can be watched, exported or deleted. `Import file` loads an exported file and plays it;
  a file of a fight already kept (same boss, start time, seed, length and final hash) adds no second row.
- Export is one line of JSON (`<boss>-<date>-<time>-<result>.replay.json`), a few KB for a typical fight.
