// Minimap (dots, map flag, click to walk), compass (click = face north) and the four orbs.

import { JAU14, regionIdOf, type ActorView, type MapSquare, type MenuEntry, type PlayerHud, type Tile, type WorldSnapshot } from '../../shared';
import { COMPASS, MINIMAP_FRAME_FIXED, MINIMAP_FRAME_RESIZABLE, ORB, WORLD_MAP_ORB } from '../draw/ids';
import { rgbaCanvas } from '../draw/sprites';
import { MINIMAP_PX_PER_TILE, minimapPixels, REGION_PX, regionOrigin } from './minimapImage';
import type { EffectiveHud } from './predict';
import type { Press, UiPanel } from '../input/layer';
import type { Rect } from '../menu/contextMenu';
import { CANCEL, simpleEntry } from '../menu/entries';
import { COLORS, orbTextColor, stoneBox, type HudEnv } from './env';
import { inOrb, inside, ORB_FILL, ORB_TEXT, type HudLayout } from './layout';

export { MINIMAP_PX_PER_TILE };

/**
 * World tile offset -> minimap pixel offset, rotated so the camera's forward is up. Same rotation as the
 * renderer's view transform (render/camera.ts toView): right = dx*cos + dy*sin, forward = dy*cos - dx*sin.
 */
export function tileToMinimap(dx: number, dy: number, yaw: number): { x: number; y: number } {
  const a = (yaw / JAU14) * Math.PI * 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: (dx * c + dy * s) * MINIMAP_PX_PER_TILE, y: -(dy * c - dx * s) * MINIMAP_PX_PER_TILE };
}

/** Inverse of tileToMinimap, rounded to whole tiles. */
export function minimapToTile(px: number, py: number, yaw: number): { dx: number; dy: number } {
  const a = (yaw / JAU14) * Math.PI * 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = px / MINIMAP_PX_PER_TILE;
  const y = -py / MINIMAP_PX_PER_TILE;
  return { dx: Math.round(x * c - y * s) + 0, dy: Math.round(x * s + y * c) + 0 }; // + 0 turns -0 into 0
}

/**
 * The lobby's round floor: its centre tile (the disc centres on that tile's middle) and radius in tiles. Mirrors
 * FLOOR_TILE / FLOOR_RADIUS in src/app/lobby.ts (ui may not import app; lobby.test.ts checks they match). In the
 * lobby the minimap terrain is clipped to it, so the floor shows round on black as in the scene.
 */
export const LOBBY_FLOOR = { x: 6464, y: 6464, radius: 62 } as const;
/** The floor's rim on the minimap: the scene rim's warm tint, dimmed. */
const LOBBY_RIM_COLOUR = '#6e5a40';

/** Terrain circle radius: inside the rim, so no orb's box reaches it and the edge stays round. */
const terrainRadius = (m: HudLayout['minimap']): number => m.r - 4;

/** Inside the terrain circle: where terrain may draw. */
export function inTerrainMask(L: Pick<HudLayout, 'minimap'>, x: number, y: number): boolean {
  const m = L.minimap;
  return (x - m.cx) ** 2 + (y - m.cy) ** 2 <= terrainRadius(m) ** 2;
}

function clipTerrain(ctx: CanvasRenderingContext2D, L: HudLayout): void {
  const m = L.minimap;
  ctx.beginPath();
  ctx.arc(m.cx, m.cy, terrainRadius(m), 0, Math.PI * 2);
  ctx.clip();
}

function localPlayer(snap: WorldSnapshot): ActorView | undefined {
  return snap.actors.find((a) => a.key === snap.localPlayer);
}

export function createMinimapPanel(env: HudEnv): UiPanel {
  const inMap = (x: number, y: number): boolean => {
    const m = env.layout().minimap;
    return (x - m.cx) ** 2 + (y - m.cy) ** 2 <= m.r * m.r;
  };
  const orbAt = (x: number, y: number): keyof ReturnType<HudEnv['layout']>['orbs'] | null => {
    const o = env.layout().orbs;
    for (const k of ['spec', 'run', 'prayer', 'hp'] as const) if (inOrb(o[k], x, y)) return k;
    return null;
  };

  const entriesAt = (x: number, y: number, p: Press): readonly MenuEntry[] => {
    const L = env.layout();
    const snap = env.snapshot();
    const fid = env.menuDeps.frameId;
    if (inside(L.compass, x, y)) return [simpleEntry('Face North', () => env.renderer.camera.faceNorth()), CANCEL];
    const orb = orbAt(x, y);
    if (orb && snap) {
      const h = env.predict.apply(snap.hud);
      // Each press changes the orb on the client at once (predict.ts); the server answers next tick.
      const press = (fn: () => void, kind: 'quickprayer' | 'run' | 'spec') => (t: number) => {
        fn();
        env.input.push({ kind, t, frameId: fid() });
      };
      const raw = (): PlayerHud => env.snapshot()?.hud ?? snap.hud;
      const tick = (): number => env.snapshot()?.tick ?? snap.tick;
      if (orb === 'prayer') {
        const label = h.quickPrayersOn ? 'Deactivate' : 'Activate';
        return [simpleEntry(label, press(() => env.predict.pressQuickPrayers(raw(), tick()), 'quickprayer'), 'Quick-prayers'), CANCEL];
      }
      if (orb === 'run') return [simpleEntry('Toggle Run', press(() => env.predict.pressRun(raw(), tick()), 'run')), CANCEL];
      if (orb === 'spec') return [simpleEntry('Use', press(() => env.predict.pressSpec(raw(), tick()), 'spec'), 'Special Attack'), CANCEL];
      return [];
    }
    if (inMap(x, y) && snap) {
      const me = localPlayer(snap);
      if (!me) return [];
      const d = minimapToTile(x - L.minimap.cx, y - L.minimap.cy, env.renderer.camera.yaw);
      const tile: Tile = { x: me.tile.x + d.dx, y: me.tile.y + d.dy, plane: me.tile.plane };
      return [
        simpleEntry('Walk here', (t) => env.input.push({ kind: 'walk', x: tile.x, y: tile.y, ctrl: p.ctrl || env.menuDeps.ctrl(), t, frameId: fid() })),
        CANCEL,
      ];
    }
    return [];
  };

  return {
    id: 'minimap',
    contains(x, y) {
      const L = env.layout();
      return inMap(x, y) || inside(L.compass, x, y) || orbAt(x, y) !== null;
    },
    pointerDown: () => true,
    entriesAt,
    draw(ctx, frame) {
      drawMinimap(ctx, env, frame.snapshot);
      drawOrbs(ctx, env, env.predict.apply(frame.snapshot.hud));
    },
  };
}

/** Terrain images per map square object and plane (squares are immutable once loaded). */
const terrain = new WeakMap<MapSquare, Map<number, HTMLCanvasElement>>();

function terrainImage(env: HudEnv, sq: MapSquare, plane: number): HTMLCanvasElement {
  let byPlane = terrain.get(sq);
  if (!byPlane) terrain.set(sq, (byPlane = new Map()));
  let c = byPlane.get(plane);
  if (!c) {
    const a = env.assets;
    c = rgbaCanvas(REGION_PX, REGION_PX, minimapPixels(sq, plane, { underlay: (i) => a.underlay(i), overlay: (i) => a.overlay(i), texture: (i) => a.texture(i), loc: (i) => a.loc(i) }));
    byPlane.set(plane, c);
  }
  return c;
}

/** Map squares around the player, rotated with the camera like the dots. */
function drawTerrain(ctx: CanvasRenderingContext2D, env: HudEnv, me: ActorView, yaw: number, cx: number, cy: number): void {
  ctx.save();
  clipTerrain(ctx, env.layout());
  if (env.lobby?.()) {
    // The floor's round edge: a faint rim like the scene's, then terrain clipped inside it.
    const p = tileToMinimap(LOBBY_FLOOR.x - me.tile.x, LOBBY_FLOOR.y - me.tile.y, yaw);
    ctx.beginPath();
    ctx.arc(cx + p.x, cy + p.y, LOBBY_FLOOR.radius * MINIMAP_PX_PER_TILE, 0, Math.PI * 2);
    ctx.strokeStyle = LOBBY_RIM_COLOUR;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();
  }
  ctx.translate(cx, cy);
  ctx.rotate((yaw / JAU14) * Math.PI * 2);
  ctx.imageSmoothingEnabled = true;
  for (let ox = -64; ox <= 64; ox += 64) {
    for (let oy = -64; oy <= 64; oy += 64) {
      const sq = env.assets.mapSquare(regionIdOf(me.tile.x + ox, me.tile.y + oy));
      if (!sq) continue;
      const o = regionOrigin(sq.baseX, sq.baseY, me.tile);
      if (Math.abs(o.u + REGION_PX / 2) > REGION_PX / 2 + 110 || Math.abs(o.v + REGION_PX / 2) > REGION_PX / 2 + 110) continue;
      ctx.drawImage(terrainImage(env, sq, me.tile.plane), o.u, o.v);
    }
  }
  ctx.restore();
}

function drawMinimap(ctx: CanvasRenderingContext2D, env: HudEnv, snap: WorldSnapshot): void {
  const { cx, cy, r } = env.layout().minimap;
  const yaw = env.renderer.camera.yaw;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0b0a08';
  ctx.fill();
  ctx.clip();
  const me = localPlayer(snap);
  if (me) drawTerrain(ctx, env, me, yaw, cx, cy);
  if (me) {
    const dest = snap.destination;
    if (dest) {
      const p = tileToMinimap(dest.x - me.tile.x, dest.y - me.tile.y, yaw);
      ctx.fillStyle = COLORS.red;
      ctx.fillRect(cx + p.x - 1, cy + p.y - 6, 2, 7);
      ctx.fillRect(cx + p.x + 1, cy + p.y - 6, 4, 3);
    }
    for (const a of snap.actors) {
      if (a.dead) continue;
      const off = (a.size - 1) / 2;
      const p = tileToMinimap(a.tile.x + off - me.tile.x, a.tile.y + off - me.tile.y, yaw);
      ctx.fillStyle = a.key === snap.localPlayer ? COLORS.white : COLORS.yellow;
      ctx.fillRect(Math.round(cx + p.x - 1), Math.round(cy + p.y - 1), 3, 3);
    }
  }
  ctx.restore();
  // The client's minimap frame (ring and compass socket) over the map; a plain ring until it loads.
  const L = env.layout();
  if (!env.sprites.draw(ctx, L.frame ? MINIMAP_FRAME_FIXED : MINIMAP_FRAME_RESIZABLE, L.minimapFrame.x, L.minimapFrame.y)) {
    ctx.strokeStyle = '#3e3529';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  const c = env.layout().compass;
  const ccx = c.x + c.w / 2;
  const ccy = c.y + c.h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ccx, ccy, c.w / 2, 0, Math.PI * 2);
  ctx.fillStyle = '#2a241c';
  ctx.fill();
  ctx.clip();
  ctx.translate(ccx, ccy);
  ctx.rotate((yaw / JAU14) * Math.PI * 2); // north turns the same way as on the minimap
  const comp = env.sprites.frame(COMPASS);
  if (comp) ctx.drawImage(comp, -c.w / 2, -c.h / 2, c.w, c.h);
  else {
    ctx.fillStyle = COLORS.red;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.fill();
    ctx.fillStyle = '#d8d8d8';
    ctx.beginPath();
    ctx.moveTo(0, 13);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#1b1712';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ccx, ccy, c.w / 2, 0, Math.PI * 2);
  ctx.stroke();
}

/** One orb as interface 160 draws it: filler sprite, the black cover's height from the top, icon, number. */
export interface OrbView {
  readonly fraction: number;
  readonly value: number;
  readonly filler: number;
  readonly icon: number;
  /** Fallback fill colour while sprites load. */
  readonly color: string;
}

/** Height of the black cover (orb_filler,0) over a 26 px filler: the client sizes it 26 - 26 * value / max. */
export function orbCover(fraction: number): number {
  const f = Math.max(0, Math.min(1, fraction));
  return ORB_FILL.size - Math.floor(ORB_FILL.size * f + 1e-9);
}

/** The four orbs for a hud: spec is lit (orb_filler,10) only while the special attack is on. */
export function orbViews(h: EffectiveHud): { readonly hp: OrbView; readonly prayer: OrbView; readonly run: OrbView; readonly spec: OrbView } {
  const hp = h.skills.hitpoints;
  const pr = h.skills.prayer;
  return {
    hp: { fraction: hp.current / Math.max(1, hp.base), value: hp.current, filler: ORB.hp, icon: ORB.hpIcon, color: '#b01a12' },
    prayer: {
      fraction: h.prayerPoints / Math.max(1, pr.base),
      value: h.prayerPoints,
      filler: h.quickPrayersOn ? ORB.prayerOn : ORB.prayer,
      icon: ORB.prayerIcon,
      color: h.quickPrayersOn ? '#9fe8ff' : '#2f8fc4',
    },
    run: {
      fraction: h.runEnergy / 10000,
      value: Math.floor(h.runEnergy / 100),
      filler: h.running ? ORB.runOn : ORB.run,
      icon: h.running ? ORB.runIconOn : ORB.runIcon,
      color: h.running ? '#e0c440' : '#a08a2c',
    },
    spec: {
      fraction: h.specEnergy / 1000,
      value: Math.floor(h.specEnergy / 10),
      filler: h.specArmed ? ORB.specOn : ORB.spec,
      icon: ORB.specIcon,
      color: h.specArmed ? '#7fe8dc' : '#2f9cb4',
    },
  };
}

function drawOrb(ctx: CanvasRenderingContext2D, env: HudEnv, r: Rect, o: OrbView): void {
  if (!env.sprites.draw(ctx, ORB.frame, r.x, r.y)) {
    stoneBox(ctx, { x: r.x, y: r.y + 9, w: 28, h: 16 });
    ctx.fillStyle = '#1b1712';
    ctx.beginPath();
    ctx.arc(r.x + ORB_FILL.x + 13, r.y + ORB_FILL.y + 13, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  // Filler, cover and icon all sit in the 26x26 box at 27,4 (the icon sprites centre themselves by offset).
  const fx = r.x + ORB_FILL.x;
  const fy = r.y + ORB_FILL.y;
  if (!env.sprites.draw(ctx, o.filler, fx, fy)) {
    ctx.fillStyle = o.color;
    ctx.beginPath();
    ctx.arc(fx + 13, fy + 13, 13, 0, Math.PI * 2);
    ctx.fill();
  }
  const cover = orbCover(o.fraction);
  if (cover > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, ORB_FILL.size, cover);
    ctx.clip();
    if (!env.sprites.draw(ctx, ORB.empty, fx, fy)) {
      ctx.fillStyle = '#0b0a08';
      ctx.beginPath();
      ctx.arc(fx + 13, fy + 13, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  env.sprites.draw(ctx, o.icon, fx, fy);
  const t = ORB_TEXT;
  env.text.drawInBox(ctx, String(o.value), { x: r.x + t.x, y: r.y + t.y, w: t.w, h: t.h }, orbTextColor(Math.max(0, Math.min(1, o.fraction))), 1, 1, { font: 'p11' });
}

function drawOrbs(ctx: CanvasRenderingContext2D, env: HudEnv, h: EffectiveHud): void {
  const L = env.layout();
  const v = orbViews(h);
  for (const k of ['hp', 'prayer', 'run', 'spec'] as const) drawOrb(ctx, env, L.orbs[k], v[k]);
  // World map orb: its frame and the globe centred in it (no world map in the sim, so it has no options).
  const w = L.worldMap;
  if (!env.sprites.draw(ctx, WORLD_MAP_ORB.frame, w.x, w.y)) {
    ctx.fillStyle = '#1b1712';
    ctx.beginPath();
    ctx.arc(w.x + 15, w.y + 15, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  env.sprites.draw(ctx, WORLD_MAP_ORB.icon, w.x + 4, w.y + 4);
}
