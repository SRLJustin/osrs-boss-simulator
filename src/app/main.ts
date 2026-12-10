// Boot: load the cache, build every module from its factory and run the two loops - the 600 ms tick (engine)
// and the rAF render loop (renderer + ui). Rendering never advances the game (docs/architecture.md).
// Flow: loading -> lobby -> encounter modal -> countdown -> fight -> summary -> restart / lobby.

import {
  DEFAULT_CACHE_ID, clockSpeed, DEFAULT_FETCH_CONCURRENCY, DEFAULT_OPENRS2_BASE, REGION_SIZE, fightOptions, startOptions, trackDevicePixels,
  type CollisionMap, type CombatEvent, type Encounter, type EncounterOptions, type InputPacket, type LoadProgress, type Loadout,
  type AddonFight, type RenderOptions, type RunSummary, type Settings, type StartRequest, type TickReport, type Tile, type WorldSnapshot,
} from '../shared';
// The build's add-on, or null (docs/addons.md): the one place it is imported; everything else gets it passed in.
import addon from 'sim:addon';
import { createAssets, loadItemIndex, synthesizeSound } from '../cache';
import { createAudio } from '../audio';
import { buildCollision, createCollisionMap, createEngine, createInputQueue, createItemTables, createTickClock, playerAssets } from '../engine';
import { createFrameLimiter, createRenderer, NO_WEBGL, standingExtent, yawToward, type SimSceneSpec } from '../render';
import { createSettingsStore, createUi } from '../ui';
import { ENCOUNTERS } from '../content';
import { ACHIEVEMENTS } from '../content/achievements';
import { achievementStore, createTracker } from '../achievements';
import type { AchievementOutcome } from '../shared/achievements';
import { createLoadingScreen } from './loading';
import { LOBBY_CAMERA, LOBBY_LOADOUT, lobbyCollision, lobbyEncounter, lobbyLabels, lobbyLayout, lobbyScene, lobbySquares } from './lobby';
import { createOverlayLayer, type GroundMark } from './overlayLayer';
import { argbOf, cssOf, groundMarkerStore, visibleMarkers } from '../ui/settings/groundMarkers';
import { bootManifest, fightManifest } from './manifest';
import { frameTime } from './timeline';
import {
  createRecorder, createReplayBar, createReplayList, createReplayRunner, createReplayStore, decodeRecording, encodeRecording, freeCameraDrag,
  replayFileName, stateHash, withPractice, type Recorder, type Recording, type ReplayBar, type ReplayRunner,
} from '../replay';
import { SIM_BUILD, setGraphicsInfo } from '../ui/screens/build';
import { createSpriteCache } from '../ui/draw/sprites';

type Hit = Extract<CombatEvent, { kind: 'hit' }>;

/** Ticks between the fight's result and the summary panel (lets the death animation play). */
const SUMMARY_DELAY = 3;
/** Fight camera zoom (clientscript value, fov 300) and pitch (JAU14): zoomed out, looking down across the arena (our choice). */
const FIGHT_ZOOM = 315;
const FIGHT_PITCH = 2200;

function renderOptions(s: Settings): RenderOptions {
  const g = s.graphics;
  return {
    renderScale: g.renderScale, fpsCap: g.fpsCap, antiAliasing: g.antiAliasing, banding: g.banding,
    smoothAnimations: g.smoothAnimations, removeVertexSnapping: g.removeVertexSnapping, brightness: g.brightness,
    contrast: g.contrast, saturation: g.saturation, drawDistance: g.drawDistance, fogDepth: g.fogDepth,
  };
}

async function boot(): Promise<void> {
  const gameCanvas = document.getElementById('game') as HTMLCanvasElement;
  const overlay = document.getElementById('overlay') as HTMLCanvasElement;
  const root = document.getElementById('ui') as HTMLElement;
  const loading = createLoadingScreen(document.body);

  const settings = createSettingsStore('sim.settings', addon);
  const assets = createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: DEFAULT_FETCH_CONCURRENCY, useIndexedDb: true });
  // Offline preset tables until the cache item index loads (they cover every preset's ids).
  let items = createItemTables();
  const engine = createEngine({ addon });
  const input = createInputQueue();
  const clock = createTickClock({ maxCatchUp: 5 });
  const limiter = createFrameLimiter(settings.get().graphics.fpsCap);

  // The player's kits and movement seqs come from the engine's appearance; a throwaway start reads them.
  engine.start({ encounter: lobbyEncounter([]), options: {}, loadout: LOBBY_LOADOUT, collision: createCollisionMap(0, 0, 0, 0), items, assets, seed: 1 });
  const me = engine.snapshot().actors.find((a) => a.kind === 'player')!.appearance!;
  const manifest = bootManifest({ encounters: ENCOUNTERS, player: me, playerAssets: playerAssets(), itemIds: items.ids() });
  try {
    await assets.require(manifest, (p) => loading.progress('Loading game data', p));
    // Lobby bosses idle on their def's stand seq.
    const idle = ENCOUNTERS.map((e) => assets.npc(e.info.lobbyNpcId)?.standSeq ?? -1).filter((s) => s >= 0);
    await assets.require({ seqs: idle });
  } catch (e) {
    loading.error(String(e instanceof Error ? e.message : e));
    return;
  }
  // Every item from the cache (search, stats, names), kept in IndexedDB after the first build; on a failure
  // the offline preset tables stay.
  try {
    loading.progress('Building item list', { done: 0, total: 1, bytes: 0 });
    items = createItemTables(await loadItemIndex(assets));
  } catch (e) {
    console.warn('[sim] item index', e);
  }

  // Lobby: a round floor on its own code-built map squares (its floor config and texture load here; a failure
  // leaves the floor untextured, the lobby still starts); one boss per encounter's lobbyNpcId, in a ring round the spawn.
  const lobbyFloor = lobbySquares();
  await assets.require({ squares: lobbyFloor }, (p) => loading.progress('Loading the lobby', p)).catch((e) => console.warn('[sim] lobby', e));
  // Rooms by how big each boss looks posed (its stand seq, and the lobby loc drawn over it); a name per wedge.
  const lobbyModels = lobbyLayout(ENCOUNTERS.map((e) => e.info), (id) => assets.npc(id), (info) => standingExtent(assets, info.lobbyNpcId, info.lobbyLocId));
  const lobby = lobbyEncounter(lobbyModels);
  const lobbyMap = lobbyCollision(buildCollision(lobbyFloor, (id) => assets.loc(id)), lobbyModels);
  const lobbySpec = lobbyScene(lobbyModels);
  const lobbyNames = lobbyLabels(lobbyModels);

  // Arenas by region list and planes: the scene spec (base = SW corner of the regions) and collision, built
  // once. The collision is shared by every run of the arena; the engine layers each run's changes over it.
  const arenas = new Map<string, { key: string; spec: SimSceneSpec; collision: CollisionMap }>();
  const arenaFor = (regions: readonly number[], planes: readonly number[]): { key: string; spec: SimSceneSpec; collision: CollisionMap } => {
    const key = `arena:${regions.join(',')}:${planes.join(',')}`;
    let a = arenas.get(key);
    if (!a) {
      const squares = regions.flatMap((r) => assets.mapSquare(r) ?? []);
      const baseX = Math.min(...regions.map((r) => (r >> 8) * REGION_SIZE));
      const baseY = Math.min(...regions.map((r) => (r & 255) * REGION_SIZE));
      a = { key, spec: { regions, planes, baseX, baseY, terrainPaint: null }, collision: buildCollision(squares, (id) => assets.loc(id)) };
      arenas.set(key, a);
    }
    return a;
  };
  // Encounters whose own assets finished loading (each fight loads its arena on its first start).
  const loaded = new Set<string>();

  let renderer: ReturnType<typeof createRenderer>;
  try {
    renderer = createRenderer(gameCanvas, assets, renderOptions(settings.get()));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    loading.error(msg === NO_WEBGL
      ? `${NO_WEBGL}, and the sim needs one of them to draw. Things to check: chrome://gpu (about:support in Firefox) shows whether WebGL is enabled or blocklisted for your GPU driver; the browser's hardware acceleration setting; an extension or privacy setting that blocks WebGL; another browser on the same machine.`
      : `The renderer failed to start: ${msg}`);
    return;
  }
  setGraphicsInfo(`${renderer.context}, ${renderer.software.renderer}${renderer.software.detected ? ' (software)' : ''}`);
  const overlaySprites = createSpriteCache(assets);
  const overlayLayer = createOverlayLayer(gameCanvas, renderer, (id, frame) => overlaySprites.frame(id, frame), addon);
  const audio = createAudio({ pcm: (id) => synthesizeSound(assets.soundBytes(id)) }, settings.get());
  let sceneKey = '';
  let sceneRegions: ReadonlySet<number> = new Set();
  const showScene = (key: string, spec: SimSceneSpec): void => {
    if (sceneKey === key) return;
    sceneKey = key;
    sceneRegions = new Set(spec.regions);
    renderer.setScene(spec);
  };
  // Ground markers: render only, never in the snapshot or the engine (replays stay deterministic).
  const markers = groundMarkerStore();
  const groundMarks = (snapshot: WorldSnapshot): GroundMark[] => {
    const gm = settings.get().plugins.groundMarkers;
    if (!gm.on || markers.list().length === 0) return [];
    const me = snapshot.actors.find((a) => a.key === snapshot.localPlayer)?.tile ?? null;
    const fallback = argbOf(gm.color);
    return visibleMarkers(markers.list(), sceneRegions, me).map(({ tile, point }) => {
      const c = point.color ?? fallback;
      // Fill: the marker's rgb at fillOpacity (GroundMarkerOverlay.drawTile).
      return { tile, stroke: cssOf(c), fill: cssOf(c, gm.fillOpacity / 255), width: gm.borderWidth, label: point.label };
    });
  };
  const frameCamera = (zoom: number, pitch: number): void => {
    renderer.camera.faceNorth();
    renderer.camera.zoomBy(zoom - renderer.camera.zoom);
    renderer.camera.rotate(0, pitch - renderer.camera.pitch);
  };
  /** Fight start: the camera looks from the player toward the boss (its footprint centre). */
  let fitBoss = false;
  // The boss-flagged npc, else the biggest (Sol's landing form, Zuk), else the encounter's target (the Olm
  // before it rises).
  const startBoss = (): { tile: Tile; size: number; height?: number } | undefined => {
    const live = engine.world.npcs.filter((n) => n && !n.dead);
    const n = live.find((x) => x.spawn.boss) ?? live.reduce<(typeof live)[number] | undefined>((a, x) => (!a || x.spawn.size > a.spawn.size ? x : a), undefined);
    return n ? { tile: n.tile, size: n.spawn.size } : engine.cameraTarget() ?? undefined;
  };
  const faceBoss = (): void => {
    const w = engine.world;
    const boss = startBoss();
    if (!boss) return;
    const h = (boss.size - 1) / 2;
    const yaw = yawToward(w.player.tile.x, w.player.tile.y, boss.tile.x + h, boss.tile.y + h);
    renderer.camera.rotate(yaw - renderer.camera.yaw, 0);
    fitBoss = true;
  };
  /** After a drawn frame: zoom out a step while the boss (its tile and 3/4 of a tile above it per tile of size) is off the screen or under the HUD. */
  const fitBossStep = (width: number, height: number): void => {
    const boss = startBoss();
    const h = boss ? boss.size >> 1 : 0;
    const c = boss && { x: boss.tile.x + h, y: boss.tile.y + h, plane: boss.tile.plane };
    const p = c && renderer.projectAbove(c, 0);
    const top = c && renderer.projectAbove(c, boss.height ?? 96 * boss.size);
    const inView = !!p && !!top && p.x >= 40 && p.x <= width - 260 && top.y >= 50 && p.y <= height - 200;
    const zoom = renderer.camera.zoom;
    if (boss && !inView) renderer.camera.zoomBy(-50);
    if (!boss || inView || renderer.camera.zoom === zoom) fitBoss = false;
  };

  // ---- run state ----
  type Phase = 'lobby' | 'countdown' | 'fight' | 'over' | 'replay';
  let phase: Phase = 'lobby';
  let lastReq: StartRequest | null = null;
  /** The add-on's state for the fight running, null when it has none. */
  let addonFight: AddonFight | null = null;
  let countdownLeft = 0;
  let damage: Hit[] = [];
  let result: { status: 'won' | 'lost'; tick: number; shown: boolean } | null = null;
  let modalOpen = false;
  let starting = false;
  let practice: string[] = [];
  let lastReport: TickReport | null = null;
  // Combat achievements of the fight running (docs/achievements.md); replays are not tracked.
  const tracker = createTracker(ACHIEVEMENTS, achievementStore());
  let achievements: AchievementOutcome | null = null;
  const packetLog: InputPacket[] = [];
  // Replays: every fight is recorded (seed + setup + each tick's packets) and saved when it ends or is left.
  const replays = createReplayStore();
  let recorder: Recorder | null = null;
  let lastRecording: Recording | null = null;
  interface Watching { runner: ReplayRunner; bar: ReplayBar; playing: boolean; speed: number; free: { x: number; y: number } | null; desynced: boolean }
  let watching: Watching | null = null;
  let listEl: HTMLElement | null = null;
  let menuPaused = false;

  const ui = createUi({
    root, overlay, gameCanvas, renderer, assets, settings, items, addon,
    // Every click goes straight into the queue with its event time; the log is for the debug hook below.
    input: { push: (p) => pushInput(p) },
    encounters: ENCOUNTERS.map((e) => e.info),
    actions: {
      start: (req) => void startFight(req),
      restart: () => {
        if (lastReq && phase !== 'lobby') void startFight(lastReq);
      },
      returnToLobby: () => startLobby(),
      practice: (id) => {
        if (id === 'start') {
          if (lastReq) void startFight(lastReq);
        } else {
          practice.push(id);
          tracker.notePractice();
        }
      },
      setMenuPause: (p) => {
        menuPaused = p;
        applyPause();
      },
      replay: () => {
        if (phase === 'lobby' || phase === 'replay') return void showList();
        endRecording();
        if (lastRecording) void watch(lastRecording);
      },
    },
  });

  // ---- replays ----
  const applyPause = (): void => {
    const now = performance.now();
    if (menuPaused || (phase === 'replay' && watching && !watching.playing)) clock.pause(now);
    else clock.resume(now);
  };

  /** Saves the fight being recorded (won / lost when it ended, else left). */
  function endRecording(): void {
    const r = recorder;
    recorder = null;
    if (!r || r.ticks === 0 || !lastReq) return;
    lastRecording = r.close(engine.world, result ? result.status : 'left', result ? result.tick : null);
    void replays.put(lastRecording);
  }

  const refreshBar = (): void => {
    const w = watching;
    if (!w) return;
    if (w.runner.done) w.desynced = stateHash(engine.world) !== w.runner.recording.hash;
    w.bar.update({ tick: w.runner.tick, length: w.runner.length, playing: w.playing, speed: w.speed, freeCamera: w.free !== null, desynced: w.desynced });
  };

  function stopWatching(): void {
    if (!watching) return;
    watching.bar.el.remove();
    watching = null;
    clock.setSpeed(clockSpeed(settings.get().simulation), performance.now());
  }

  function seekTo(tick: number): void {
    const w = watching;
    if (!w) return;
    w.runner.seek(tick);
    lastReport = null;
    audio.stopAll();
    clock.start(performance.now());
    if (w.runner.done) w.playing = false;
    applyPause();
    refreshBar();
  }

  function closeList(): void {
    listEl?.remove();
    listEl = null;
  }

  async function showList(error = ''): Promise<void> {
    const rows = await replays.list();
    closeList();
    listEl = createReplayList(rows, {
      watch: (rec) => void watch(rec),
      exportFile: (rec) => downloadReplay(rec),
      remove: (id) => void replays.remove(id).then(() => listEl && showList()),
      importFile: (file) =>
        void file.text().then((text) => {
          try {
            const rec = decodeRecording(text);
            void replays.put(rec).then(() => watch(rec));
          } catch (e) {
            void showList(e instanceof Error ? e.message : String(e));
          }
        }),
      close: closeList,
    }, error);
    root.append(listEl);
  }

  function downloadReplay(rec: Recording): void {
    const url = URL.createObjectURL(new Blob([encodeRecording(rec)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = replayFileName(rec);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Watch a recording: its arena loads like a fight's, then the engine re-runs it tick by tick. */
  async function watch(rec: Recording): Promise<void> {
    const enc = ENCOUNTERS.find((e) => e.info.id === rec.encounterId);
    if (!enc) return void showList(`This replay is of an encounter this build does not have (${rec.encounterId}).`);
    if (starting) return;
    endRecording();
    const options = fightOptions(enc.info, rec.options, addon);
    const arena = await prepare(enc, options, rec.loadout);
    closeList();
    stopWatching();
    const fromLobby = sceneKey === 'lobby';
    lastReq = { encounterId: rec.encounterId, loadout: rec.loadout, options };
    ui.setEncounter(enc.info.id);
    damage = [];
    result = null;
    input.clear();
    audio.stopAll();
    const runner = createReplayRunner(rec, engine, (queue) => ({
      encounter: withPractice(enc, queue), options, loadout: rec.loadout, collision: arena.collision, items, assets, seed: rec.seed,
    }));
    showScene(arena.key, arena.spec);
    if (fromLobby) frameCamera(FIGHT_ZOOM, FIGHT_PITCH);
    const w: Watching = {
      runner, playing: true, speed: 1, free: null, desynced: false,
      bar: createReplayBar(rec, {
        playPause: () => {
          if (!w.playing && runner.done) seekTo(0);
          w.playing = !w.playing;
          applyPause();
          refreshBar();
        },
        seek: (t) => seekTo(t),
        speed: (x) => {
          w.speed = x;
          clock.setSpeed(x, performance.now());
          refreshBar();
        },
        freeCamera: (on) => {
          const me = engine.snapshot().actors.find((a) => a.kind === 'player');
          w.free = on && me ? { x: me.tile.x + me.size / 2, y: me.tile.y + me.size / 2 } : null;
          refreshBar();
        },
        exportFile: () => downloadReplay(rec),
        list: () => void showList(),
        exit: () => startLobby(),
      }),
    };
    watching = w;
    root.append(w.bar.el);
    phase = 'replay';
    ui.setMode('replay');
    clock.start(performance.now());
    clock.setSpeed(w.speed, performance.now());
    applyPause();
    refreshBar();
  }

  freeCameraDrag(gameCanvas, () => phase === 'replay' && !!watching?.free, () => renderer.camera.yaw, (dx, dy) => {
    if (watching?.free) watching.free = { x: watching.free.x + dx, y: watching.free.y + dy };
  });
  const replayKey = (fn: (w: Watching) => void) => () => phase === 'replay' && watching && fn(watching);
  ui.onKey('replay.playPause', replayKey((w) => w.bar.el.querySelector<HTMLButtonElement>('button.primary')?.click()));
  ui.onKey('replay.back', replayKey((w) => seekTo(w.runner.tick - 1)));
  ui.onKey('replay.forward', replayKey((w) => seekTo(w.runner.tick + 1)));
  ui.onKey('replay.start', replayKey(() => seekTo(0)));
  ui.onKey('replay.end', replayKey((w) => seekTo(w.runner.length)));

  function startLobby(): void {
    endRecording();
    stopWatching();
    phase = 'lobby';
    result = null;
    input.clear();
    audio.stopAll();
    engine.start({ encounter: lobby, options: {}, loadout: LOBBY_LOADOUT, collision: lobbyMap, items, assets, seed: 1 });
    showScene('lobby', lobbySpec);
    frameCamera(LOBBY_CAMERA.zoom, LOBBY_CAMERA.pitch);
    ui.setMode('lobby');
    clock.start(performance.now());
  }

  async function startFight(req: StartRequest): Promise<void> {
    const enc = ENCOUNTERS.find((e) => e.info.id === req.encounterId);
    if (!enc || starting) return;
    // The one place a fight's options are fixed: with no add-on its options are forced off, whatever was saved.
    const options = fightOptions(enc.info, req.options as EncounterOptions, addon);
    const arena = await prepare(enc, options, req.loadout);
    endRecording();
    stopWatching();
    closeList();
    const fromLobby = sceneKey === 'lobby';
    lastReq = req;
    ui.setEncounter(enc.info.id);
    practice = [];
    damage = [];
    result = null;
    input.clear();
    audio.stopAll();
    const seed = (Math.random() * 0x7fffffff) | 0;
    engine.start({
      encounter: withPractice(enc, practice), options, loadout: req.loadout,
      collision: arena.collision, items, assets, seed,
    });
    tracker.begin(enc.info, options, engine.world);
    achievements = null;
    // Its clicks are recorded as packets, so a replay never re-runs it.
    addonFight = addon?.startFight?.(options, seed) ?? null;
    recorder = createRecorder({ build: SIM_BUILD, encounterId: enc.info.id, name: enc.info.name, options, loadout: req.loadout, seed, at: Date.now() });
    showScene(arena.key, arena.spec);
    if (fromLobby) frameCamera(FIGHT_ZOOM, FIGHT_PITCH);
    faceBoss();
    const cd = settings.get().countdown;
    clock.start(performance.now());
    if (cd.enabled && cd.lengthTicks > 0) {
      phase = 'countdown';
      countdownLeft = cd.lengthTicks;
      ui.setMode('countdown');
      ui.showCountdown(countdownLeft);
    } else {
      phase = 'fight';
      ui.setMode('fight');
    }
  }

  /**
   * The encounter's arena, npcs, seqs and sounds plus the items picked in the modal; a loading screen the
   * first time (later starts hit the cache). Failed groups leave holes, the fight still starts.
   */
  async function prepare(enc: Encounter, options: EncounterOptions, loadout: Loadout): Promise<{ key: string; spec: SimSceneSpec; collision: CollisionMap }> {
    starting = true;
    const screen = loaded.has(enc.info.id) ? null : createLoadingScreen(document.body);
    const manifest = fightManifest(enc, options, loadout, addon?.fightSprites?.(enc.info.id, options) ?? []);
    const progress = (p: LoadProgress): void => screen?.progress(`Loading ${enc.info.name}`, p);
    const warn = (e: unknown): void => console.warn(`[sim] ${enc.info.id} assets`, e);
    await assets.require(manifest, progress).catch(warn);
    // Runtime locs: their defs come with the config load above, then their models and anims.
    const locDefs = (manifest.locs ?? []).flatMap((id) => assets.loc(id) ?? []);
    if (locDefs.length > 0) {
      await assets.require({ models: locDefs.flatMap((d) => d.models.map((m) => m.model)), seqs: locDefs.map((d) => d.anim).filter((s) => s >= 0) }, progress).catch(warn);
    }
    screen?.close();
    loaded.add(enc.info.id);
    starting = false;
    return arenaFor(enc.regions(options), enc.planes?.(options) ?? [0]);
  }

  // Lobby: a click on a boss (any npc op) opens its encounter modal at once, with no walk to it.
  function pushInput(p: InputPacket): void {
    packetLog.push(p);
    if (packetLog.length > 200) packetLog.shift();
    // A replay plays its recorded clicks only.
    if (phase === 'replay') return;
    if (phase === 'lobby' && p.kind === 'opnpc' && lobbyModels[p.index]) {
      openModal(p.index);
      return;
    }
    input.push(p);
  }

  const openModal = (index: number): void => {
    const model = lobbyModels[index];
    if (!model || modalOpen) return;
    modalOpen = true;
    void ui.openEncounter(model.info, null).then((req) => {
      modalOpen = false;
      if (req) void startFight(req);
    });
  };

  const onTick = (packets: InputPacket[]): void => {
    if (phase === 'countdown') {
      countdownLeft--;
      ui.showCountdown(countdownLeft);
      if (countdownLeft <= 0) {
        phase = 'fight';
        ui.setMode('fight');
      }
      return;
    }
    if (phase === 'replay') {
      const r = watching?.runner.step();
      if (!r || !watching) return;
      lastReport = r;
      const snap = engine.snapshot();
      audio.play(snap, frameTime(clock, snap.cycleBase, performance.now()).cycle);
      if (watching.runner.done) {
        watching.playing = false;
        applyPause();
      }
      refreshBar();
      return;
    }
    // Recorded before the tick runs: its packets and the practice ids its start applies.
    if (recorder && phase !== 'lobby') recorder.add(engine.world.tick + 1, packets, practice);
    const r = engine.runTick(packets);
    lastReport = r;
    const snap = engine.snapshot();
    audio.play(snap, frameTime(clock, snap.cycleBase, performance.now()).cycle);
    // Home teleport: back to the lobby (in the lobby it lands you on the spawn).
    if (r.homeTeleport) return startLobby();
    if (phase === 'lobby') return;
    if (addonFight) {
      const click = addonFight.afterTick(snap, engine.world);
      if (click) ui.pressPrayer(click.prayer, click.on, snap);
    }
    for (const e of r.events) if (e.kind === 'hit' && e.target.kind === 'player') damage.push(e);
    if (phase === 'fight') tracker.observe(engine.world, r);
    if (phase === 'fight' && r.status !== 'running') {
      achievements = tracker.finish(r.status, engine.world);
      phase = 'over';
      result = { status: r.status, tick: r.tick, shown: false };
    }
    if (result && !result.shown && r.tick >= result.tick + SUMMARY_DELAY) {
      result.shown = true;
      endRecording();
      const avoided = engine.world.player.deathsAvoided;
      const summary: RunSummary = { result: result.status, ticks: result.tick, damageTaken: damage, ...(avoided > 0 ? { deathsAvoided: avoided } : {}), achievements };
      ui.showSummary(summary);
    }
  };

  const cameraLimits = (s: Settings): void => {
    const c = s.plugins.camera;
    renderer.camera.setLimits(c.on ? { expandPitch: c.expandPitch, innerLimit: c.innerLimit, outerLimit: c.outerLimit } : { expandPitch: false, innerLimit: false, outerLimit: 0 });
  };
  cameraLimits(settings.get());
  settings.subscribe((s) => {
    cameraLimits(s);
    renderer.setOptions(renderOptions(s));
    limiter.setCap(s.graphics.fpsCap);
    if (!watching) clock.setSpeed(clockSpeed(s.simulation), performance.now());
    audio.setSettings(s);
  });
  const focus = (): void => audio.setFocused(document.visibilityState === 'visible' && document.hasFocus());
  window.addEventListener('focus', focus);
  window.addEventListener('blur', focus);
  document.addEventListener('visibilitychange', focus);

  // Checked every frame: a devicePixelRatio change (zoom, another monitor) may leave the CSS size as it was.
  const gamePixels = trackDevicePixels(gameCanvas);
  let sized = { w: 0, h: 0, dpr: 0 };
  const resize = (): void => {
    const { w, h } = gamePixels();
    const dpr = window.devicePixelRatio || 1;
    if (w === sized.w && h === sized.h && dpr === sized.dpr) return;
    sized = { w, h, dpr };
    renderer.resize(w / dpr, h / dpr, dpr);
  };
  resize();
  if (renderer.software.detected) ui.showSoftwareWarning(renderer.software.renderer);

  // Ticks run on an accumulator checked every rAF and by a 50 ms backup timer (hidden tabs stop rAF).
  const runDueTicks = (now: number): void => {
    for (let n = clock.due(now); n > 0; n--) {
      const boundary = clock.advance();
      // Countdown ticks leave clicks in the queue for the first fight tick (nothing is dropped).
      onTick(phase === 'countdown' ? [] : input.take(boundary, settings.get().simulation.inputLagMs));
    }
  };
  const frame = (now: number): void => {
    runDueTicks(now);
    if (limiter.shouldRender(now)) {
      resize();
      const snapshot = engine.snapshot();
      // Drawn time on the engine's timeline: countdown ticks advance the clock but not the engine.
      const { cycle, alpha } = frameTime(clock, snapshot.cycleBase, now);
      const focus = phase === 'replay' ? watching?.free ?? undefined : undefined;
      const res = renderer.render({ snapshot, now, cycle, alpha, focus });
      if (fitBoss && phase !== 'lobby') fitBossStep(sized.w / sized.dpr, sized.h / sized.dpr);
      overlayLayer.draw(snapshot, res.anchors, groundMarks(snapshot), phase !== 'lobby', phase === 'lobby' ? lobbyNames : []);
      ui.update({ snapshot, frame: res, now, cycle, fps: limiter.fps });
    }
    requestAnimationFrame(frame);
  };
  setInterval(() => runDueTicks(performance.now()), 50);

  // Read-only hook for the headless checks (docs/screens).
  (window as unknown as { __sim: unknown }).__sim = {
    get phase() { return phase; },
    get encounter() { return phase === 'lobby' ? null : lastReq?.encounterId ?? null; },
    get tick() { return engine.world.tick; },
    get report() { return lastReport; },
    get packets() { return packetLog; },
    get world() { return engine.world; },
    get audioStarted() { return audio.started; },
    lobbyModels,
    /** Start a fight with its defaults and one of its presets (headless checks; the modal does this for players). */
    start: (encounterId: string, preset = 0, options: EncounterOptions = {}) => {
      const enc = ENCOUNTERS.find((e) => e.info.id === encounterId);
      if (!enc) return Promise.resolve(false);
      return startFight({ encounterId, loadout: enc.info.presets[preset]!, options: startOptions(enc.info, addon, options) }).then(() => true);
    },
    snapshot: () => engine.snapshot(),
    renderer,
    /** Replay state while one plays (tick, length, playing, speed, free camera, desynced), else null. */
    get replay() {
      const w = watching;
      return w ? { tick: w.runner.tick, length: w.runner.length, playing: w.playing, speed: w.speed, free: w.free, desynced: w.desynced } : null;
    },
    get lastRecording() { return lastRecording; },
    listReplays: () => replays.list(),
  };

  startLobby();
  loading.close();
  requestAnimationFrame(frame);
}

void boot();
