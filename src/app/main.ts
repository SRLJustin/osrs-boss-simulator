// Boot: load the cache, build every module from its factory and run the two loops - the 600 ms tick (engine)
// and the rAF render loop (renderer + ui). Rendering never advances the game (docs/architecture.md).
// Flow: loading -> boss select -> encounter modal -> countdown -> fight -> summary -> restart / boss select.
// The boss select screen is the phase still named 'lobby' in code.

import {
  DEFAULT_CACHE_ID, clockSpeed, DEFAULT_FETCH_CONCURRENCY, DEFAULT_OPENRS2_BASE, REGION_SIZE, fightOptions, startOptions, trackDevicePixels,
  type CollisionMap, type CombatEvent, type Encounter, type EncounterInfo, type EncounterOptions, type InputPacket, type LoadProgress, type Loadout,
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
import {
  LOBBY_BASE, LOBBY_LOADOUT, PORTRAIT_FILL, SHOWCASE, SHOWCASE_ZOOM, lobbyLocOffset, showcaseBox, showcaseCentre, showcaseEncounter, showcaseFit,
  showcaseModels, showcaseScene, showcaseShift, type Rect, type ShowcaseModel,
} from './lobby';
import { createTurntable } from './turntable';
import { createStageFade } from './stageFade';
import { createBossSelect, type SelectEntry } from '../ui/screens/bossSelect';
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
/** Boss portraits: side in px, drawn once at boot. */
const PORTRAIT = 192;
/** Wheel zoom on the boss select stage: this far out from / in past the fitted zoom (clientscript units). */
const SHOWCASE_ZOOM_OUT = 160;
const SHOWCASE_ZOOM_IN = 240;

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
  engine.start({ encounter: showcaseEncounter(null), options: {}, loadout: LOBBY_LOADOUT, collision: createCollisionMap(0, 0, 0, 0), items, assets, seed: 1 });
  const me = engine.snapshot().actors.find((a) => a.kind === 'player')!.appearance!;
  const manifest = bootManifest({ encounters: ENCOUNTERS, player: me, playerAssets: playerAssets(), itemIds: items.ids() });
  try {
    await assets.require(manifest, (p) => loading.progress('Loading game data', p));
    // Showcase bosses idle on their def's stand seq.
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

  // Boss select: one boss at a time on the renderer's fx stage (no map). Each boss's posed bounding cylinder (its
  // stand seq, and the lobby loc drawn over it) frames the camera.
  const lobbyModels = showcaseModels(ENCOUNTERS.map((e) => e.info), (id) => assets.npc(id), (info, spawn) => {
    const loc = info.lobbyLocId === undefined ? undefined : assets.loc(info.lobbyLocId);
    return standingExtent(assets, info.lobbyNpcId, info.lobbyLocId, loc && lobbyLocOffset(spawn, loc));
  });
  const lobbyMap = createCollisionMap(LOBBY_BASE.x, LOBBY_BASE.y, REGION_SIZE, REGION_SIZE);
  // Hero scenes (with motes) and portrait scenes (without), built once per boss.
  const showcaseSpecs = new Map<string, SimSceneSpec>();
  const specOf = (m: ShowcaseModel, portrait = false): SimSceneSpec => {
    const key = `${portrait ? 'portrait' : 'select'}:${m.info.id}`;
    let s = showcaseSpecs.get(key);
    if (!s) showcaseSpecs.set(key, (s = portrait ? showcaseScene(m, 0) : showcaseScene(m)));
    return s;
  };
  const modelOf = (id: string): ShowcaseModel => lobbyModels.find((m) => m.info.id === id) ?? lobbyModels[0]!;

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

  // ---- boss select ----
  const detailOf = (m: ShowcaseModel): string =>
    [m.info.subtitle, m.spawn.combatLevel > 0 ? `Combat level ${m.spawn.combatLevel}` : ''].filter(Boolean).join(' - ');
  // The models come in dock order, group by group.
  const selectGroups: { name: string; entries: SelectEntry[] }[] = [];
  for (const m of lobbyModels) {
    const entry: SelectEntry = { id: m.info.id, name: m.info.name, detail: detailOf(m) };
    const last = selectGroups.at(-1);
    if (last?.name === m.group) last.entries.push(entry);
    else selectGroups.push({ name: m.group, entries: [entry] });
  }
  /** Set up fight (the setup modal, variant chooser first) or Quick start (`direct`: the last setup at once). */
  const setupFight = (info: EncounterInfo, direct: boolean): void => {
    if (modalOpen || phase !== 'lobby') return;
    modalOpen = true;
    void ui.openEncounter(info, null, direct).then((req) => {
      modalOpen = false;
      if (req) void startFight(req);
    });
  };
  // The stage's turntable (drag, inertia, idle turn) and the fade between bosses (the latest hover wins).
  const turn = createTurntable(performance.now());
  const selectView = createBossSelect(selectGroups, {
    select: (id) => fade.request(id),
    setup: (id) => setupFight(modelOf(id).info, false),
    quick: (id) => setupFight(modelOf(id).info, true),
    hoverDock: (on) => turn.hold(on, performance.now()),
  });
  const fade = createStageFade(selectView.selected, performance.now());
  // Under the top bar and every layer the ui opens later.
  root.prepend(selectView.el);
  ui.onSelectKey((k) => selectView.key(k));
  ui.onSelectDrag((kind, x, t) => {
    if (phase !== 'lobby') return;
    if (kind === 'down') turn.grab(x, t);
    else if (kind === 'move') renderer.camera.rotate(turn.drag(x, t), 0);
    else turn.release(t);
  });
  let hero = modelOf(selectView.selected);
  /** A boss on the stage (its own scene and engine run; the camera is refitted on the next frame). */
  const showBoss = (id: string): void => {
    hero = modelOf(id);
    if (phase !== 'lobby') return;
    engine.start({ encounter: showcaseEncounter(hero), options: {}, loadout: LOBBY_LOADOUT, collision: lobbyMap, items, assets, seed: 1 });
    showScene(`select:${hero.info.id}`, specOf(hero));
  };
  /** The showcase never draws the engine's player. */
  const heroSnapshot = (s: WorldSnapshot): WorldSnapshot => ({ ...s, actors: s.actors.filter((a) => a.kind !== 'player') });
  let stage: Rect = { x: 0, y: 0, w: 1, h: 1 };
  let fitSize = '';
  let fitBossId = '';
  let fitZoom: number = SHOWCASE_ZOOM.min;
  let shiftKey = '';
  /**
   * Boss select camera for a viewport (CSS px). A new boss starts at the showcase yaw and pitch with the
   * turntable stopped; a new boss or size refits the zoom (showcaseFit of its bounding cylinder), wheel zoom stays
   * near the fit, and the lens shift centres the cylinder on the stage. None of these depend on the yaw, so they
   * are worked out only when the boss, size or zoom changes and the framing holds still while the boss turns.
   */
  const showcaseCamera = (w: number, h: number, now: number): void => {
    const cam = renderer.camera;
    const size = `${w}x${h}`;
    if (size !== fitSize) stage = selectView.layout(w, h);
    if (size !== fitSize || fitBossId !== hero.info.id) {
      if (fitBossId !== hero.info.id) {
        cam.rotate(SHOWCASE.yaw - cam.yaw, SHOWCASE.pitch - cam.pitch);
        turn.stop(now);
      }
      fitZoom = showcaseFit(hero.extent, h, stage);
      cam.zoomBy(fitZoom - cam.zoom);
      fitSize = size;
      fitBossId = hero.info.id;
    }
    const lo = Math.max(SHOWCASE_ZOOM.min, fitZoom - SHOWCASE_ZOOM_OUT), hi = Math.min(SHOWCASE_ZOOM.max, fitZoom + SHOWCASE_ZOOM_IN);
    if (cam.zoom < lo || cam.zoom > hi) cam.zoomBy(Math.min(hi, Math.max(lo, cam.zoom)) - cam.zoom);
    const key = `${size}:${hero.info.id}:${cam.zoom}`;
    if (key !== shiftKey) {
      shiftKey = key;
      const s = showcaseShift(showcaseBox(hero.extent, w, h, cam.pitch, cam.zoom), stage);
      cam.setShift(s.x, s.y);
    }
    const d = turn.step(now);
    if (d) cam.rotate(d, 0);
  };
  /** Leaving the select screen for a fight or a replay. */
  const leaveSelect = (): void => {
    selectView.show(false);
    renderer.camera.setShift(0, 0);
    renderer.stageFade = 1;
    shiftKey = '';
  };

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
    const fromLobby = sceneKey.startsWith('select:');
    leaveSelect();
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
    cameraLimits(settings.get());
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

  /** The boss select screen (the phase named 'lobby'): the selected boss on the stage, at the showcase angle. */
  function startLobby(): void {
    endRecording();
    stopWatching();
    phase = 'lobby';
    result = null;
    input.clear();
    audio.stopAll();
    cameraLimits(settings.get());
    selectView.show(true);
    fitBossId = '';
    // The boss fades in from the backdrop (set after the scene, so the backdrop starts where it belongs).
    const now = performance.now();
    fade.reset(selectView.selected, now, 0);
    turn.hold(false, now);
    showBoss(selectView.selected);
    renderer.stageFade = 0;
    ui.setMode('lobby');
    clock.start(performance.now());
  }

  /**
   * Each boss once through the renderer at PORTRAIT px (the showcase scene framed on the model, SHOWCASE angle),
   * copied off the canvas in the same task (the drawing buffer is still valid) while the loading screen covers it.
   */
  async function drawPortraits(): Promise<void> {
    const box: Rect = { x: 0, y: 0, w: PORTRAIT, h: PORTRAIT };
    const cam = renderer.camera;
    cameraLimits(settings.get());
    renderer.resize(PORTRAIT, PORTRAIT, 1);
    renderer.stageFade = 1;
    for (const [i, m] of lobbyModels.entries()) {
      loading.progress('Drawing boss portraits', { done: i, total: lobbyModels.length, bytes: 0 });
      await new Promise((r) => setTimeout(r, 0));
      engine.start({ encounter: showcaseEncounter(m), options: {}, loadout: LOBBY_LOADOUT, collision: lobbyMap, items, assets, seed: 1 });
      showScene(`portrait:${m.info.id}`, specOf(m, true));
      cam.rotate(SHOWCASE.yaw - cam.yaw, SHOWCASE.pitch - cam.pitch);
      cam.zoomBy(showcaseFit(m.extent, PORTRAIT, box, PORTRAIT_FILL) - cam.zoom);
      const s = showcaseShift(showcaseBox(m.extent, PORTRAIT, PORTRAIT, cam.pitch, cam.zoom), box);
      cam.setShift(s.x, s.y);
      const snap = engine.snapshot();
      renderer.render({ snapshot: heroSnapshot(snap), now: performance.now(), cycle: snap.cycleBase, alpha: 0, focus: showcaseCentre(m) });
      const c = document.createElement('canvas');
      c.width = c.height = PORTRAIT;
      c.getContext('2d')?.drawImage(gameCanvas, 0, 0, gameCanvas.width, gameCanvas.height, 0, 0, PORTRAIT, PORTRAIT);
      selectView.setPortrait(m.info.id, c);
    }
    // Back to the window's size on the next frame.
    sized = { w: 0, h: 0, dpr: 0 };
    resize();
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
    const fromLobby = sceneKey.startsWith('select:');
    leaveSelect();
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
    cameraLimits(settings.get());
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

  function pushInput(p: InputPacket): void {
    packetLog.push(p);
    if (packetLog.length > 200) packetLog.shift();
    // A replay plays its recorded clicks only.
    if (phase === 'replay') return;
    input.push(p);
  }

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
    // Home teleport: back to boss select.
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
    // Boss select: the expanded inner zoom limit (SHOWCASE_ZOOM) whatever the Camera plugin says, vanilla pitch.
    if (phase === 'lobby') return renderer.camera.setLimits({ expandPitch: false, innerLimit: true, outerLimit: 0 });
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
      const select = phase === 'lobby';
      if (select) {
        // The fade first: a swap starts the new boss's run and scene before this frame takes its snapshot.
        const f = fade.step(now);
        if (f.swap) showBoss(f.swap);
        renderer.stageFade = f.opacity;
        selectView.hero(fade.shown, f.opacity);
        showcaseCamera(sized.w / sized.dpr, sized.h / sized.dpr, now);
      }
      const snapshot = engine.snapshot();
      // Drawn time on the engine's timeline: countdown ticks advance the clock but not the engine.
      const { cycle, alpha } = frameTime(clock, snapshot.cycleBase, now);
      const focus = phase === 'replay' ? watching?.free ?? undefined : select ? showcaseCentre(hero) : undefined;
      const res = renderer.render({ snapshot: select ? heroSnapshot(snapshot) : snapshot, now, cycle, alpha, focus });
      if (fitBoss && !select) fitBossStep(sized.w / sized.dpr, sized.h / sized.dpr);
      overlayLayer.draw(snapshot, res.anchors, select ? [] : groundMarks(snapshot), !select);
      ui.update({ snapshot, frame: res, now, cycle, fps: limiter.fps });
    }
    requestAnimationFrame(frame);
  };
  setInterval(() => runDueTicks(performance.now()), 50);

  // Portraits before the page hook appears, so a headless check waiting for it finds the select screen ready.
  await drawPortraits();

  // Read-only hook for the headless checks (docs/screens).
  (window as unknown as { __sim: unknown }).__sim = {
    get phase() { return phase; },
    get encounter() { return phase === 'lobby' ? null : lastReq?.encounterId ?? null; },
    get tick() { return engine.world.tick; },
    get report() { return lastReport; },
    get packets() { return packetLog; },
    get world() { return engine.world; },
    get audioStarted() { return audio.started; },
    /** The selectable bosses, in dock order (info, the npc on the stage, its posed extent). */
    lobbyModels,
    /** The boss on the select screen. */
    get selected() { return selectView.selected; },
    /** Select a boss as a card hover does (the stage fades to it); false for an unknown id. */
    select: (id: string) => {
      selectView.choose(id);
      return selectView.selected === id;
    },
    /**
     * The select stage: boss shown and asked for, fade opacity (0..1), camera yaw / zoom / lens shift, the stage
     * rectangle, turntable speed (JAU14 per s) and whether a drag holds it.
     */
    get stage() {
      const c = renderer.camera, v = c.view(1, 1);
      return {
        shown: fade.shown, target: fade.target, opacity: renderer.stageFade, yaw: c.yaw, zoom: c.zoom, fitZoom,
        shift: { x: v.cx - 0.5, y: v.cy - 0.5 }, rect: stage, speed: turn.speed, dragging: turn.dragging,
      };
    },
    /** Hold the idle turn off (as the pointer over the dock does), for still screenshots. */
    holdTurn: (on: boolean) => turn.hold(on, performance.now()),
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
