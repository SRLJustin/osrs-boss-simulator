# Architecture

How the sim is cut into modules, what flows between them per tick and per frame, who owns which files, and
the order they are built in. The contracts are the TypeScript files in `src/shared/`; this page explains them.
Specs: `cache.md`, `render.md`, `engine.md`, `ux.md`, `bosses/jad.md`.

## Stack

TypeScript (strict), Vite (dev server and build), Vitest, raw WebGL2. No runtime dependencies. `npm run build`
writes one self-contained `dist/index.html` (JS and CSS inlined by `build/inline-single-file.ts`, which fails
the build over 2.5 MB). Game data comes from OpenRS2 cache 2746 (`DEFAULT_CACHE_ID`) at runtime and is kept in
IndexedDB; nothing from the game is in the repo.

## Modules and what they may import

| Module | Does | Implements (src/shared) | May import |
|---|---|---|---|
| `src/shared` | Contracts, constants, `DEFAULT_SETTINGS`, tiny pure helpers | - | nothing |
| `src/cache` | OpenRS2 fetch pool, CRC32, IndexedDB, containers (gzip + own bzip2), reference tables, config/model/anim/map/sprite/texture decoders | `Assets` (`CreateAssets`), `ArchiveReader`, `CacheSource`, `GroupStore` | shared |
| `src/render` | WebGL2 context, palette, lighting, frame posing, face sort, static scene, dynamic actors, projectiles, spotanims, camera, picking, item icons, frame limiter | `Renderer` (`CreateRenderer`), `Camera`, `FrameLimiter` (`CreateFrameLimiter`) | shared |
| `src/engine` | Tick clock, input queue, world state, collision builder, pathfinding, LoS, combat formulas, prayer, consumables, item tables, snapshot builder | `Engine` (`CreateEngine`), `InputQueue` (`CreateInputQueue`), `TickClock` (`CreateTickClock`), `CollisionMap` (`BuildCollision`), `ItemTables`, `EncounterContext` | shared |
| `src/ui` | Overlay canvas, the one input layer, context menu, side panel tabs, orbs, minimap, chat, boss bar, infoboxes, hitsplats/health bars/overheads, tile indicators, settings and plugins drawers, encounter modal, countdown, death screen | `Ui` (`CreateUi`), `SettingsStore` (`CreateSettingsStore`), `ContextMenu`, `HudPanel` | shared |
| `src/content/jad` | TzTok-Jad / JalTok-Jad encounters and Yt-HurKot controllers | `Encounter` | shared |
| `src/app` | Boot, the two loops, the boss select showcase, wiring factories together | - | everything |

Rules: `engine` has no DOM and no cache access (encounters read defs through `EncounterContext.assets`, which
is `EngineStart.assets`); `render` never changes game state; `ui` turns events into packets and never touches
engine state directly (it pauses through `UiActions.setMenuPause`, gets the item catalogue as
`UiDeps.items`); content code changes the world only through `EncounterContext`. Dev harnesses
(`src/*/dev/**`, not in the shipped page) may import other modules, such as `src/cache`.

## Contract units

- Recolour find/replace are u16 HSL, the same values as `ModelData.faceColors` (a signed read never matches).
- `NpcDef.contrast` raw s8 (op 101), `ObjDef.contrast` op 114 s8 * 5 (pre-scaled, as the client), `SpotAnimDef.contrast` raw u8 (op 8),
  `LocDef.contrast` op 39 s8 * 25 (pre-scaled, as RuneLite ObjectLoader). `SpotAnimDef.rotation` is degrees.
- The camera is driven by the ui input layer through `Camera.rotate`/`zoomBy` (held `camera.*` keybinds per
  frame, drag, wheel); `RenderOptions.antiAliasing` is MSAA applied at runtime, `'auto'` = off on software.
- `TickClock.setSpeed(speed, now)` switches speed at `now`. `NpcController.onHit` gets the hit's source.
- `PlayerHud` carries the weapon's style names, its spec cost and the loadout unlocks;
  `Loadout.quickPrayers` seeds the quick prayer orb.

## Per tick (600 ms, `TickClock`)

```
event (pointerdown/keydown) -> ui input layer -> UI panels first, else renderer.pick(last frame) -> menu/packet
  -> InputQueue.push({t: event time, frameId, ...})            never polled, never dropped
TickClock.due(now) > 0  (checked every rAF and by a 50 ms timer)
  -> boundary = clock.advance()
  -> packets = InputQueue.take(boundary, settings.simulation.inputLagMs)   all with t < boundary, in order
  -> Engine.runTick(packets):
       1 encounter.onTickStart
       2 npcs in index order: due hits on npcs, controller.tick (AI, attacks, steps)
       3 player: packets in order (prayer/inv/equip/spec/run apply each; walk/opnpc last wins),
         hits whose prayerTick == now (prayer read + roll + cap), hits whose applyTick == now, attack,
         move (1 or 2 tiles), attack again, prayer drain, run energy, timers
       4 build WorldSnapshot
  -> TickReport (applied / refused packets, combat events, status)
```

## Per frame (rAF, `FrameLimiter`, default 144)

```
limiter.shouldRender(now) ->
  snapshot = engine.snapshot(); cycle = clock.cycle(now); alpha = clock.alpha(now)
  renderer.render({snapshot, now, cycle, alpha}) -> FrameResult {frameId, anchors}
    actors lerp prevTile -> tile by alpha; seqs evaluated at cycle from SeqPlay.startCycle;
    projectiles evaluated at cycle from start/endCycle; pick data kept for this frame
  ui.update({snapshot, frame, now, cycle, fps})
    hitsplats / health bars / overheads at anchors, tile quads via renderer.projectTile, HUD panels
```

The snapshot is plain data with absolute cycles, so a frame is a pure function of (snapshot, now) and a
replay can feed old snapshots to the same renderer.

## Spec conflicts and how the contracts settle them

- Jad prayer tick: `engine.md` 6 says Jad ranged reads prayer "at IMPACT or the tick before" and magic is
  undecided; `bosses/jad.md` 4 measures `T+3` for both and says it replaces the older note. Contracts follow
  `jad.md`.
- Order inside a tick: `jad.md` 10 rolls Jad's attack inside the npc phase but needs the prayer "after this
  tick's packets", which `engine.md` 2 applies in the later player phase. `HitSpec.prayerTick` settles it: the
  controller queues the hit at `T+3` with `prayerTick = T+3`, and the engine reads prayer and rolls in the
  player phase after the packets.
- Map XTEA: `render.md` 13 says loc files `l<x>_<y>` need keys; `cache.md` 6 shows maps are group = region id
  with no key since rev 237 (verified). Contracts follow `cache.md` (`MapSquare`, no keys).
- FPS caps: the original spec lists 30/60/120/144/unlimited, `ux.md` 5 also has 90. `FpsCap` includes 90.
- Input lag default: `engine.md` 3.2 applies clicks on the tick they precede with an
  optional simulated ping. Default `inputLagMs: 30` (settings version 5 moves a saved 0 to 30; `ux.md` 5).
- Frame posing: `cache.md` 16 puts `animate` in the cache module; it runs per frame, so `render` owns posing
  and `cache` only decodes `FrameData` / `Framemap`.
- Hitsplat and health bar configs (archive 2 groups 32/33, `ux.md`) are not in `cache.md`'s decoder list or
  download budget; `ConfigGroup` lists them, decoders are cache's job when ui needs them.

## Module ownership

Nobody edits `src/shared/**`, `package.json`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`,
`build/**`, `index.html` or `docs/architecture.md` except the maintainers. A module that needs a contract
change is raised with the maintainers, who change `src/shared` between build steps. Tests sit next to the code as
`*.test.ts` inside the module's own directory; tests that fetch from OpenRS2 skip unless `SIM_NET=1`.

| Module | Owns | Exports from its `index.ts` |
|---|---|---|
| cache | `src/cache/**` | `createAssets` |
| render | `src/render/**` (shaders as TS strings in `src/render/shaders/`) | `createRenderer`, `createFrameLimiter` |
| engine | `src/engine/**` (item and consumable tables in `src/engine/items/`) | `createEngine`, `createInputQueue`, `createTickClock`, `buildCollision`, `createItemTables` |
| ui | `src/ui/**` | `createUi`, `createSettingsStore` |
| jad | `src/content/jad/**`, `src/app/**` (replace `stubs.ts` with the real factories, lobby) | `jadEncounter` (content), boot (app) |

Every ported RuneLite file is credited in
`THIRD-PARTY-NOTICES.md` with that file's copyright lines.

## Build order

1. Scaffold (done): contracts, stub app; `npm run typecheck` and `npm test` pass.
2. Cache, render, engine, ui, in parallel. Each builds against `src/shared` and its own tests
   (render and ui test their pure parts: palette, lighting, sort, limiter, menu building, settings).
3. Jad content + app wiring: real factories in `main.ts`, Fight Caves region 9551 scene, Jad and
   healers from `bosses/jad.md` 10, lobby with the Jad model.
4. `npm run build`, size check, browser run against OpenRS2, then the golden-data checks in
   `render.md` 11.

## Not covered yet

- Sound: snapshots carry `SoundView`, `Assets.soundBytes` returns raw synth bytes; synthesis is blocked
  (`cache.md` 11) and no module owns audio playback.
- Skeletal animation bodies (Sol, Ocellus): blocked (`cache.md` open question 1); only `SkeletalAnimHeader`.
- Item combat stats: `ItemCombatStats` is engine-owned; whether the cache params carry them is UNVERIFIED.
- Replays and the practice panel's stats: the input log plus seed reproduce a run (`engine.md` 13); no
  contract beyond `TickReport` yet.
