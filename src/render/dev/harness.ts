// Dev harness: TzTok-Jad (or npc=<id>, e.g. Sol 12821, Ocellus 16674 / 16677) on the Fight Caves terrain, loaded
// from OpenRS2 through the cache module. walk=1 (the npc's movement seq is its walk: op-3 / op-17 interleave),
// spots=<id>,... (spotanims as map anims beside the player, restarting every 240 cycles).
// Query: seq=<id> (the npc's action seq, loops), proj=1 (magic projectiles 448-450 every 8 ticks), smooth=1,
// banding=smooth, yaw=, pitch=, zoom=, still=<cycle> (freeze the clock for screenshots), focus=jad (camera on Jad),
// dead=1 (Jad is dead: holds his action seq's last frame), icons=<id>[:qty],... (item icons strip).
// Sets window.__render = { ready, error, frame, staticTris } for the screenshot script.

import { createAssets } from '../../cache';
import {
  DEFAULT_CACHE_ID, DEFAULT_FETCH_CONCURRENCY, DEFAULT_OPENRS2_BASE, DEFAULT_SETTINGS,
  type ActorView, type ProjectileView, type RenderOptions, type WorldSnapshot,
} from '../../shared';
import { CameraControls, createFrameLimiter, createRenderer } from '..';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number): number => (q.has(k) ? Number(q.get(k)) : d);
const status = { ready: false, error: '', frame: 0, fps: 0 };
(window as unknown as { __render: typeof status }).__render = status;
const hud = document.getElementById('hud')!;

const REGION = 9551;
const BASE_X = 2368, BASE_Y = 5056;
const JAD = num('npc', 3127);
const spots = (q.get('spots') ?? '').split(',').filter(Boolean).map(Number);
/** onnpc=<spot>:<height>,... plays those spotanims on the npc (every 240 cycles), as an actor's. */
const onNpc = (q.get('onnpc') ?? '').split(',').filter(Boolean).map((s) => s.split(':').map(Number));
const action = num('seq', -1);
/** icons=<id>[:qty],... draws those item icons (x3) in a strip at the bottom left. */
const icons = (q.get('icons') ?? '').split(',').filter(Boolean).map((s) => s.split(':').map(Number));

const g = DEFAULT_SETTINGS.graphics;
const opts: RenderOptions = {
  renderScale: g.renderScale, fpsCap: g.fpsCap, antiAliasing: g.antiAliasing,
  banding: q.get('banding') === 'smooth' ? 'smooth' : 'game', smoothAnimations: q.get('smooth') === '1',
  removeVertexSnapping: g.removeVertexSnapping, brightness: num('brightness', g.brightness), contrast: g.contrast,
  saturation: g.saturation, drawDistance: g.drawDistance, fogDepth: g.fogDepth,
};

async function main(): Promise<void> {
  const assets = createAssets({
    cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: DEFAULT_FETCH_CONCURRENCY,
    useIndexedDb: q.get('idb') !== '0',
  });
  const t0 = performance.now();
  await assets.require(
    {
      npcs: [JAD], seqs: action >= 0 ? [action] : [], spotAnims: [447, 448, 449, 450, ...spots, ...onNpc.map(([id]) => id!)], regions: [REGION],
      objs: icons.map(([id]) => id!),
    },
    (p) => (hud.textContent = `loading ${p.done}/${p.total} ${(p.bytes / 1024) | 0} KB`),
  );
  (window as unknown as { __assets: unknown }).__assets = assets;
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const renderer = createRenderer(canvas, assets, opts);
  renderer.setScene({ regions: [REGION], planes: [0], baseX: BASE_X, baseY: BASE_Y, terrainPaint: null });
  renderer.camera.rotate(num('yaw', 0), num('pitch', 2200) - renderer.camera.pitch);
  renderer.camera.zoomBy(num('zoom', 315) - renderer.camera.zoom);
  const controls = new CameraControls(renderer.camera);
  controls.attach(canvas);
  const resize = (): void => renderer.resize(innerWidth, innerHeight, devicePixelRatio || 1);
  addEventListener('resize', resize);
  resize();
  const limiter = createFrameLimiter(opts.fpsCap);
  const loadMs = performance.now() - t0;
  const jadDef = assets.npc(JAD);
  if (icons.length > 0) {
    const strip = document.createElement('div');
    strip.style.cssText = 'position:fixed;left:8px;bottom:8px;display:flex;gap:4px;background:#3e3529;padding:4px';
    for (const [id, qty] of icons) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 32;
      c.style.cssText = 'width:108px;height:96px;image-rendering:pixelated';
      // Repaint until the icon (or its stack model) has loaded.
      const paint = (): void => {
        const g = c.getContext('2d')!;
        g.clearRect(0, 0, 36, 32);
        const icon = renderer.itemIcon(id!, qty ?? 1);
        if (icon) g.drawImage(icon, 0, 0);
        setTimeout(paint, 250);
      };
      paint();
      strip.appendChild(c);
    }
    document.body.appendChild(strip);
  }
  status.ready = true;

  const still = q.has('still') ? num('still', 0) : null;
  const clock0 = performance.now();
  let last = clock0;
  const frame = (now: number): void => {
    if (limiter.shouldRender(now)) {
      controls.update(now - last);
      last = now;
      const cycle = still ?? (now - clock0) / 20;
      const base = q.get('walk') === '1' ? (jadDef?.walkSeq ?? -1) : (jadDef?.standSeq ?? 2650);
      const r = renderer.render({ snapshot: snapshot(cycle, base), now, cycle, alpha: 1 });
      status.frame = r.frameId;
      status.fps = limiter.fps;
      hud.textContent =
        `${renderer.software.renderer}${renderer.software.detected ? ' (software)' : ''}\n` +
        `fps ${limiter.fps}  cpu ${r.cpuMs.toFixed(2)} ms  load ${(loadMs / 1000).toFixed(1)} s\n` +
        `yaw ${renderer.camera.yaw | 0} pitch ${renderer.camera.pitch | 0} zoom ${renderer.camera.zoom}\n` +
        `jad ${jadDef ? `${jadDef.name} models ${jadDef.models.join(',')}` : 'missing'}`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function snapshot(cycle: number, stand: number): WorldSnapshot {
  const tile = (x: number, y: number) => ({ x, y, plane: 0 });
  const actor = (key: ActorView['key'], kind: ActorView['kind'], at: { x: number; y: number }, size: number, npcId?: number): ActorView => ({
    key, kind, npcId, name: kind, combatLevel: 0, size, prevTile: tile(at.x, at.y), tile: tile(at.x, at.y),
    moveMode: 'none', orientation: 0, facing: kind === 'npc' ? 'p0' : null, baseSeq: kind === 'npc' ? stand : -1,
    // Repeats every 240 cycles, or plays once from cycle 0 when dead=1.
    actionSeq: kind === 'npc' && action >= 0
      ? { seqId: action, startCycle: q.get('dead') === '1' ? 0 : Math.floor(cycle / 240) * 240 } : null,
    spotAnims: [], health: null, healthUntil: 0, overhead: null, dead: kind === 'npc' && q.get('dead') === '1', tint: null,
  });
  const jad = { ...actor('n0', 'npc', { x: 2400, y: 5088 }, 5, JAD), spotAnims: onNpc.map(([spotAnimId, height]) => ({ spotAnimId: spotAnimId!, height: height ?? 0, startCycle: Math.floor(cycle / 240) * 240 })) };
  const player = actor('p0', 'player', { x: 2402, y: 5083 }, 1);
  const projectiles: ProjectileView[] = [];
  if (q.get('proj') === '1') {
    const start = Math.floor(cycle / 240) * 240 + 90; // T+3 after the attack anim
    const dist = 5;
    [[448, 2, 2], [449, 6, 6], [450, 10, 12]].forEach(([id, s, e], i) => projectiles.push({
      id: i, spotAnimId: id!, source: 'n0', sourceTile: jad.tile, target: 'p0', targetTile: player.tile,
      startCycle: start + s!, endCycle: start + e! + 8 * dist, startHeight: 512, endHeight: 124, slope: 16, progress: 0,
    }));
  }
  return {
    tick: Math.floor(cycle / 30), cycleBase: Math.floor(cycle / 30) * 30, baseX: BASE_X, baseY: BASE_Y, localPlayer: q.get('focus') === 'jad' ? 'n0' : 'p0',
    actors: [jad, player], projectiles,
    mapAnims: spots.map((spotAnimId, i) => ({
      id: i,
      spotAnimId, tile: tile(2402 + 2 * i, 5081), height: 0, startCycle: Math.floor(cycle / 240) * 240,
    })), hitsplats: [], sounds: [], chat: [], destination: null,
    hud: {} as WorldSnapshot['hud'], bossBar: null,
  };
}

main().catch((e: unknown) => {
  status.error = String(e instanceof Error ? (e.stack ?? e.message) : e);
  hud.textContent = `error: ${status.error}`;
});
