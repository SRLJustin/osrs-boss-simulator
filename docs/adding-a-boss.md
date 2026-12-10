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
- No overlay of its own: what an add-on draws comes from the add-on (docs/addons.md). Expose the state it needs
  (an attack's wind-up tick, the boss npc) as plain readonly fields or getters on the instance.

Projectiles, spotanims, map anims, sounds, runtime locs and tile collision all go through `EncounterContext`; the
engine records them into the snapshot the renderer draws. Never reach into engine state directly.

## 4. index.ts: what the lobby and setup screen show

- `info.options`: start with `...SETUP_OPTIONS` (Auto-Prepot, Quick prayers on, Invincible: on; On slayer task: off), then
  `toggle` / `choice` options in the `preparation` or `mechanics` section. The fight reads them from
  `ctx.options` by id; treat a missing value as the default so tests can start plain.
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

Add the import and the export to `ENCOUNTERS` in `src/content/index.ts`; give its id a place in one of the named
groups of `LOBBY_GROUPS` in `src/app/lobby.ts`, in its front or back row (rows run left to right as seen from the
spawn; an id in no group gets a wedge of its own after the last). The lobby is a round floor (four code-built map
squares, `FLOOR_RADIUS` 62 tiles) in a black void with the player spawning on its centre and the start camera
(`LOBBY_CAMERA`) facing north. The bosses stand at their def size and scale (the renderer applies the npc def's
scale as in the fight; the lobby scales nothing) in a ring of wedges round the spawn, one per group, clockwise in
table order with the second (Chambers of Xeric) due north (`lobbyRing`). Each boss gets a room twice the reach of
its posed model across (`standingExtent` in `src/render/bounds.ts`: up to 40 frames of its stand seq plus any
lobby loc over it, drawn faces only; at least its size), taken as a circle. Every front row's inner edge is the
same radius r0, the smallest whole number of tiles (at least `NEAR`) at which the wedges fit in the turn, each
neighbour turned just far enough that its rooms stay `WEDGE_GAP` clear; a back row stands `ROW_GAP` behind its
deepest front room, rooms of a row `GAP` apart along the arc (all on the exact layout, before rooms snap to whole
tiles). Put the taller bosses of a group in its back row: from the start pitch a back boss must show its top over
the front row. Each wedge's name is drawn on the ground on its bisector, just inside r0 (`lobbyLabels`). A new boss
needs its group place and, in `lobby.test.ts`, its lobby npc's size and posed extent (`EXTENT`: reach and top,
measured with a scratch SIM_NET vitest calling `standingExtent`); the test checks the ring, the floor, that every
boss stays on the disc, and that from the start camera at 1280x720 and 1920x1080 the three north wedges' bosses
(feet and top) and labels are clear of the HUD with each back boss's top 20 px (at 720 high) above its front
row's tops. A boss added to a north wedge may need the camera retuned.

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
