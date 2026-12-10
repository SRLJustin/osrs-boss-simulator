# Adding a boss

A boss is one folder under `src/content/<id>/` and one line in `src/content/index.ts`. The engine, renderer, ui,
lobby and asset loader read everything they need from the module's `Encounter` export (`src/shared/encounter.ts`);
nothing else in the tree names a boss. `src/content/_example/` is a complete, tested module to copy.

## 1. Copy the template

```
src/content/<id>/
  data.ts        every cache id, tile, stat and timing the fight uses, each with its source
  fight.ts       createFight(ctx): spawns, npc controllers, win/lose status, practice actions
  index.ts       the Encounter export: info (name, options, presets, practice), regions, assets, create
  <id>.test.ts   the fight run on the real engine
  overlay.ts     optional: assist overlay items (tile outlines, tick counters, the prayer helper)
docs/bosses/<id>.md   the research the numbers come from (optional but expected for a real boss)
```

Rename `exampleEncounter` and set `info.id` to a short unique id (it keys saved setups and the lobby).

## 2. data.ts: numbers with sources

Put each value in `data.ts` with the place it came from: the OSRS wiki (page and oldid), the cache (npc, seq and
spotanim ids; check them in the ui harness or the render harness), or a recording. The example's npc is Yt-HurKot
3128 with seqs 2636 / 2634 / 2637 / 2635 / 2638 in the Fight Caves map square 9551.

- `NpcSpawn` (`src/shared/engine.ts`): id, name, combat level, tile, size, stand/walk seqs, orientation (JAU11,
  0 south) and `NpcCombat` (wiki stats; `attackSpeed` in ticks). `boss: true` shows it in the boss bar.
- Map squares: the region id is `(x >> 6) << 8 | (y >> 6)` of any tile in the arena.

## 3. fight.ts: the fight

`createFight(ctx)` runs on tick 0 and returns an `EncounterInstance`:

- `ctx.placePlayer(tile)`, `ctx.spawnNpc(spawn)`, `ctx.setTarget(npc, player)`.
- `controller(npc)` returns the `NpcController` for each npc it spawned. `tick(npc, ctx)` runs once per tick in
  npc index order: move with `ctx.stepToward` / `ctx.moveNpc`, animate with `ctx.playSeq`, attack with
  `ctx.queueHit(HitSpec)`. The engine resolves prayer, accuracy and the cap at `prayerTick` (after that tick's
  clicks) and lands the hitsplat at `applyTick`.
- `onHit`, `onDeath`, `modifyIncoming` for block anims, phase thresholds, deflects.
- `status(ctx)`: `'running' | 'won' | 'lost'`.
- `practice(actionId, ctx)`: the Practice panel jumps and Actions entries listed in `info.practice`.
- `overlay(world)`: assist items drawn after the tick (`OverlayItem` in `src/shared/scene.ts`); gate each on an
  `assists` option.

Projectiles, spotanims, map anims, sounds, runtime locs and tile collision all go through `EncounterContext`; the
engine records them into the snapshot the renderer draws. Never reach into engine state directly.

## 4. index.ts: what the lobby and setup screen show

- `info.options`: start with `...SETUP_OPTIONS` (Auto-Prepot, Quick prayers on, Invincible: on; On slayer task: off), then
  `toggle` / `choice` options in the `preparation`, `mechanics` or `assists` section. The fight reads them from
  `ctx.options` by id; treat a missing value as the default so tests can start plain.
- Prayer helper: when the overlay draws no `prayer` item, the engine draws its own from the queued hits. List
  `{ kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', default: true }` to let
  the player turn it off (only `false` hides it). The ui draws the items as a prayer overlay
  (`src/ui/hud/prayerOverlay.ts`): the soonest `ticks` in the queue box, up to three more above it, and every
  item's prayer outlined on the open prayer book; `color` is not drawn there.
- Auto pray (`src/engine/autopray.ts`, option `AUTO_PRAY_OPTION`, added to every setup's helpers by the
  ui, off by default) clicks from these items alone: `ticks` counts to the tick the hit reads the
  prayer (a click shown on 1 is up then). Mark the prayers that need other handling: `exact` (an exact-tick prayer, or
  npc-bound: clicked only on 1), `hold` (a standing prayer, no count, clicked 0-2 ticks after it appears),
  `dropBetween` (turned off on ticks none of them reads 1, Sol's triple). `src/content/autopray.test.ts` checks a
  whole fight's prayable hits per boss.
- `info.presets`: at least one `Loadout` with exactly 28 inventory slots (`INVENTORY_SIZE`, `null` = empty).
- `info.variants` (optional, a boss with phases): a chooser asked before the setup screen, from the lobby and
  from Menu > Encounters (Configure and Enter). `optionId` is the option the pick sets (keep it out of
  `info.options`; the fight reads it from `ctx.options` like any option), `title` heads the chooser, and each
  entry gives `value`, `label`, an optional `help` line and setup `subtitle`, the `key` that picks it, its own
  `presets` (also listed in `info.presets`) and `hide`, the option ids the setup leaves out for it. The start
  request carries the value, so Restart and replays keep it; the last loadout is kept per variant. Ocellus
  (`src/content/ocellus/index.ts`) is the example: Phase 1 / Phase 4 on keys 1 / 4. `encounter.test.ts` checks
  each variant's options fit at 1280x720.
- `info.lobbyNpcId`: the npc stood on the lobby floor.
- `regions(options)`: map squares to load and draw; `planes(options)` when not plane 0.
- `assets(options)`: every npc, seq, spotanim, sound, loc and region the fight uses, so the loading screen fetches
  them before the countdown. The lobby npc and the regions must be in it.

## 5. Register it

Add the import and the export to `ENCOUNTERS` in `src/content/index.ts`; give its id a place in `LOBBY_GROUPS` in
`src/app/lobby.ts` or `LOBBY_FAR` (unlisted ids stand at the east end of the front row). The lobby is a round floor
(four code-built map squares, `FLOOR_RADIUS` 62 tiles) in a black void with the player spawning 22 tiles south and
3 east of its centre and the
start camera (`LOBBY_CAMERA`, zoom 128 pitch 2200) facing north. The bosses stand at their def size and scale (the
renderer applies the npc def's scale as in the fight; the lobby scales nothing) in three 2x2 blocks left to right:
raids, DT2, the rest, each `[back pair, front pair]` (`gridLayout`). Each boss gets a room twice the reach of its
posed model across (`standingExtent` in `src/render/bounds.ts`: up to 40 frames of its stand seq plus any lobby loc
over it, drawn faces only; at least its size); the two rooms of a pair are `GAP` (1) apart, blocks `BLOCK_GAP` (4)
apart, the front row `NEAR` (3) free tiles north of the spawn and the back row `ROW_GAP` (4) behind it. Each front
pair is centred on the line from the camera's eye to its block's centre, so on screen it stands in front of its
back pair. Behind the blocks two far rows (`LOBBY_FAR`, `FAR_GAP` 2 deep) spread their rooms with equal gaps
across the start view's width at their depth; a `null` there keeps `FAR_SKIP` tiles empty behind the Duke's ice
sheet, and the tallest (Phosani, the Archive Guardian) stand in the first far row. A new boss needs its place in `LOBBY_GROUPS` or
`LOBBY_FAR` and, in `lobby.test.ts`, its lobby npc's size and posed
extent (`EXTENT`: reach and top, measured with a scratch SIM_NET vitest calling `standingExtent`); the test checks
the blocks, the floor, and that every boss's feet and top are clear of the HUD at 1280x720 and 1920x1080 with the
back row's tops above the front row's. A 13th boss may need the spawn or camera retuned.

## 6. Tests

- `src/content/registry.test.ts` checks every registered module: unique ids, presets with 28 slots, unique option
  and practice ids, choice defaults among their choices, and the lobby npc and regions in the asset manifest.
- `src/app/manifest.test.ts` checks the boot manifest loads every preset weapon and lobby npc, and each fight
  loads its arena once (two bosses may share one).
- `src/ui/screens/encounter.test.ts` checks every registered boss's options fit the setup screen at 1280x720.
- Write `<id>.test.ts` like `src/content/_example/example.test.ts`: start `createEngine()` with the encounter,
  a collision map (`fightCaves()` or `emptySquare` / `collisionFromMask` from `src/engine/testutil.ts` and
  `src/engine/collision.ts`), `NO_ASSETS`, a fixed seed, then `runTick([])` and assert on the tick reports
  (hits, seqs, spawns) and the snapshot. Pin each recorded timing in a test.

Run `npm run typecheck` and `npm test`.

## 7. See it

`npm run dev`, open the page, click the new boss in the lobby. The first start fetches its arena from
OpenRS2; the browser console prints `[sim] <id> assets` when an id in `assets()` failed to load.

## Patching content after a game update

- Ids and timings are only in each module's `data.ts`; change them there and in the matching test.
- The cache version is `DEFAULT_CACHE_ID` in `src/shared/constants.ts` (an OpenRS2 cache id). A newer cache can
  move ids; check the boss's npc, seqs and spotanims in the harnesses after bumping it.
