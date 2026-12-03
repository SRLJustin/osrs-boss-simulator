// Dev harness for the ui: a flat 2D stand-in renderer, a fake snapshot that reacts to packets, and the
// real cache when src/cache is present (sprites, fonts, item names). Open /src/ui/dev/index.html under
// `npx vite`. Query: ?layout=fixed|resizable-classic|resizable-modern &tab=prayer &scale=1.5
// &screen=menu|modal|death|countdown|encounters|settings|plugins|items &cache=0 (skip the cache).

import {
  DEFAULT_CACHE_ID, DEFAULT_FETCH_CONCURRENCY, DEFAULT_OPENRS2_BASE, INVENTORY_SIZE, SIDE_TABS,
  type ActorAnchor, type ActorKey, type Assets, type CreateAssets, type EncounterInfo, type InputPacket, type Loadout, type ObjDef,
  type Prayer, type Renderer, type ScreenPoint, type SideTab, type Tile, type WorldSnapshot,
} from '../../shared';
import { createSettingsStore, createUi } from '../index';
import type { Layout } from '../hud/layout';
import { fakeSnapshot } from './fakes';

const q = new URLSearchParams(location.search);
const game = document.getElementById('game') as HTMLCanvasElement;
const overlay = document.getElementById('overlay') as HTMLCanvasElement;
const root = document.getElementById('ui') as HTMLElement;
const log = document.getElementById('log') as HTMLElement;

const NAMES: Record<number, string> = { 11785: 'Armadyl crossbow', 12926: 'Toxic blowpipe', 3024: 'Super restore(4)', 6685: 'Saradomin brew(4)', 2444: 'Ranging potion(4)', 11212: 'Dragon arrow', 11664: 'Void ranger helm', 11828: 'Armadyl chestplate' };
const IOPS: Record<number, (string | null)[]> = { 3024: ['Drink', null, 'Empty', null, 'Drop'], 6685: ['Drink', null, 'Empty', null, 'Drop'], 2444: ['Drink', null, 'Empty', null, 'Drop'], 11785: [null, 'Wield', null, null, 'Drop'], 12926: [null, 'Wield', null, null, 'Drop'], 11212: [null, 'Wield', null, null, 'Drop'] };

function fakeAssets(): Assets {
  const none = () => undefined;
  return {
    cacheId: 0, require: async () => {}, npc: none, seq: none, spotAnim: none,
    obj: (id) => (NAMES[id] ? ({ id, name: NAMES[id], iops: IOPS[id] ?? [null, null, null, null, 'Drop'], stackable: id === 11212, wearPos1: -1 } as unknown as ObjDef) : undefined),
    loc: none, kit: none, underlay: none, overlay: none, hitsplat: none, healthbar: none, model: none, frame: none, framemap: none, skeletalHeader: none,
    texture: none, textures: () => [], sprite: none, font: none, mapSquare: none, soundBytes: none,
  };
}

async function loadAssets(): Promise<Assets> {
  if (q.get('cache') === '0') return fakeAssets();
  const mods = import.meta.glob<{ createAssets?: CreateAssets }>('../../cache/index.ts');
  const load = mods['../../cache/index.ts'];
  if (!load) return fakeAssets();
  try {
    const m = await load();
    if (!m.createAssets) return fakeAssets();
    const real = m.createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: DEFAULT_FETCH_CONCURRENCY, useIndexedDb: true });
    const fake = fakeAssets();
    // The Fight Caves square under the fake snapshot, for the minimap terrain.
    await real.require({ objs: Object.keys(NAMES).map(Number), regions: [(37 << 8) | 79], textures: true }).catch(() => {});
    // A Proxy keeps class methods (a spread would drop prototype methods).
    return new Proxy(real, {
      get: (t, k) => (k === 'obj' ? (id: number) => t.obj(id) ?? fake.obj(id) : (Reflect.get(t, k) as unknown) instanceof Function ? (Reflect.get(t, k) as (...a: unknown[]) => unknown).bind(t) : Reflect.get(t, k)),
    });
  } catch {
    return fakeAssets();
  }
}

/** Top-down-ish projection: 40 px per tile east, 26 px per tile north, centred on the player. */
function fakeRenderer(canvas: HTMLCanvasElement, getSnap: () => WorldSnapshot): Renderer {
  const g = canvas.getContext('2d')!;
  let frameId = 0;
  let yaw = 0;
  let size = { w: 1, h: 1 };
  const centre = (): Tile => getSnap().actors[0]?.tile ?? { x: 0, y: 0, plane: 0 };
  const toScreen = (x: number, y: number): ScreenPoint => {
    const c = centre();
    return { x: size.w / 2 + (x - c.x) * 40, y: size.h / 2 - (y - c.y) * 26 };
  };
  const toTile = (p: ScreenPoint): Tile => {
    const c = centre();
    return { x: Math.floor(c.x + (p.x - size.w / 2) / 40), y: Math.ceil(c.y - (p.y - size.h / 2) / 26), plane: 0 };
  };
  const quad = (t: Tile) => [toScreen(t.x, t.y - 1), toScreen(t.x + 1, t.y - 1), toScreen(t.x + 1, t.y), toScreen(t.x, t.y)] as const;
  return {
    camera: {
      get yaw() { return yaw; }, pitch: 0, zoom: 0,
      rotate: (dy) => void (yaw = (yaw + dy + 16384) % 16384), zoomBy: () => {}, faceNorth: () => void (yaw = 0), setFocus: () => {}, setLimits: () => {},
    },
    software: { detected: q.get('software') === '1', renderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))' },
    context: 'WebGL2',
    setOptions: () => {}, setScene: () => {},
    resize(w, h, dpr) {
      size = { w, h };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
    render({ snapshot }) {
      g.fillStyle = '#3a1d10';
      g.fillRect(0, 0, size.w, size.h);
      const c = centre();
      for (let dx = -25; dx <= 25; dx++)
        for (let dy = -20; dy <= 20; dy++) {
          const p = toScreen(c.x + dx, c.y + dy);
          g.fillStyle = (c.x + dx + c.y + dy) % 2 ? '#5b2c16' : '#62321a';
          g.fillRect(p.x, p.y - 26, 40, 26);
        }
      const anchors = new Map<ActorKey, ActorAnchor>();
      for (const a of snapshot.actors) {
        const sw = toScreen(a.tile.x, a.tile.y - 1);
        const w = 40 * a.size;
        const ht = a.kind === 'npc' ? 150 : 70;
        g.fillStyle = a.kind === 'npc' ? '#7a3020' : '#2c4f7a';
        g.fillRect(sw.x + w * 0.2, sw.y - 26 * a.size - ht + 26 * a.size, w * 0.6, ht);
        const cx = sw.x + w / 2;
        anchors.set(a.key, { key: a.key, head: { x: cx, y: sw.y - ht }, centre: { x: cx, y: sw.y - ht / 2 }, ground: { x: cx, y: sw.y }, visible: true });
      }
      return { frameId: ++frameId, anchors, cpuMs: 0 };
    },
    pick(p) {
      const tile = toTile(p);
      const actors = getSnap()
        .actors.filter((a) => tile.x >= a.tile.x && tile.x < a.tile.x + a.size && tile.y >= a.tile.y && tile.y < a.tile.y + a.size)
        .map((a) => a.key);
      return { actors, tile, frameId };
    },
    project: () => null,
    projectTile: (t) => quad(t),
    itemIcon: () => null,
    dispose: () => {},
  };
}

const jad: EncounterInfo = {
  id: 'jad',
  name: 'TzTok-Jad',
  subtitle: 'Fight Cave - Wave 63',
  wikiUrl: 'https://oldschool.runescape.wiki/w/TzTok-Jad',
  tags: ['Boss', 'Available'],
  lobbyNpcId: 3127,
  options: [
    { kind: 'toggle', id: 'prepot', section: 'preparation', label: 'Auto-Prepot', help: 'Starts the fight boosted.', default: true },
    { kind: 'toggle', id: 'jadAttacks', section: 'mechanics', label: 'Jad Attacks', default: true },
    { kind: 'toggle', id: 'healers', section: 'mechanics', label: 'Healers at half HP', default: true },
    { kind: 'choice', id: 'style', section: 'mechanics', label: 'Attack style', choices: ['Random', 'Mage', 'Range'], default: 'Random' },
    { kind: 'toggle', id: 'infHp', section: 'assists', label: 'Infinite Health', default: false },
    { kind: 'toggle', id: 'telegraph', section: 'assists', label: 'Attack telegraph', default: false },
  ],
  presets: [preset('Ranged (ACB)', 11785, 11828), preset('Budget (Blowpipe)', 12926, 11828)],
  practice: [
    { id: 'start', label: 'Start', kind: 'phase' },
    { id: 'prehealers', label: 'Pre-healers', kind: 'phase' },
    { id: 'spawnHealers', label: 'Spawn healers', kind: 'action' },
  ],
};

function preset(name: string, weapon: number, body: number): Loadout {
  const s = fakeSnapshot();
  return {
    name,
    equipment: { weapon: { id: weapon, qty: 1 }, body: { id: body, qty: 1 }, head: { id: 11664, qty: 1 } },
    inventory: s.hud.inventory.slice(0, INVENTORY_SIZE),
    stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 },
    unlocks: { deadeyeMysticVigour: false },
  };
}

async function main(): Promise<void> {
  const settings = createSettingsStore('sim.ui.dev');
  const layout = q.get('layout') as Layout | null;
  if (layout) settings.set('interface', { layout });
  const scale = Number(q.get('scale'));
  if (scale) settings.set('interface', { uiScale: scale });
  let snap = fakeSnapshot();
  const assets = await loadAssets();
  const renderer = fakeRenderer(game, () => snap);
  const packets: InputPacket[] = [];
  let tick = snap.tick;
  const ui = createUi({
    root, overlay, gameCanvas: game, renderer, assets,
    input: { push: (p) => void packets.push(p) },
    items: { combat: () => undefined, consumable: () => undefined, ids: () => Object.keys(NAMES).map(Number) },
    settings,
    encounters: [jad],
    actions: {
      start: (r) => console.log('start', r),
      restart: () => console.log('restart'),
      returnToLobby: () => console.log('lobby'),
      practice: (id) => console.log('practice', id),
      setMenuPause: (p) => console.log('pause', p),
    },
  });
  ui.setMode('fight');
  const tab = q.get('tab') as SideTab | null;
  if (tab && (SIDE_TABS as readonly string[]).includes(tab)) ui.openTab(tab);
  if (renderer.software.detected) ui.showSoftwareWarning(renderer.software.renderer);

  // A tiny stand-in engine: apply packets on the 600 ms tick so clicks are visible.
  setInterval(() => {
    tick++;
    const take = packets.splice(0);
    let hud = snap.hud;
    let me = snap.actors[0]!;
    for (const p of take) {
      if (p.kind === 'prayer') {
        const on = hud.activePrayers.includes(p.prayer);
        hud = { ...hud, activePrayers: on ? hud.activePrayers.filter((x) => x !== p.prayer) : [...hud.activePrayers, p.prayer as Prayer] };
      }
      if (p.kind === 'quickprayer') hud = { ...hud, quickPrayersOn: !hud.quickPrayersOn };
      if (p.kind === 'run') hud = { ...hud, running: !hud.running };
      if (p.kind === 'combat' && p.styleIndex !== undefined) hud = { ...hud, styleIndex: p.styleIndex };
      if (p.kind === 'walk') me = { ...me, prevTile: me.tile, tile: { x: p.x, y: p.y, plane: 0 } };
    }
    const base = fakeSnapshot(tick);
    snap = { ...base, actors: [me, base.actors[1]!], hud, chat: take.length ? [{ kind: 'game', text: `tick ${tick}: ${take.map((p) => p.kind).join(', ')}`, tick }] : [], hitsplats: tick % 3 ? [] : base.hitsplats };
    log.textContent = `tick ${tick}\n${take.map((p) => JSON.stringify(p)).join('\n')}`;
  }, 600);

  const resize = (): void => renderer.resize(innerWidth, innerHeight, devicePixelRatio || 1);
  addEventListener('resize', resize);
  resize();
  const start = performance.now();
  let fpsFrames = 0;
  const frame = (now: number): void => {
    const result = renderer.render({ snapshot: snap, now, cycle: snap.cycleBase + ((now - start) % 600) / 20, alpha: 0 });
    fpsFrames++;
    ui.update({ snapshot: snap, frame: result, now, cycle: snap.cycleBase + 5, fps: Math.min(144, (fpsFrames * 1000) / (now - start + 1)) });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  const screen = q.get('screen');
  const press = (x: number, y: number, button: number): void => {
    game.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, button, bubbles: true }));
    game.dispatchEvent(new PointerEvent('pointermove', { clientX: x + 1, clientY: y + 1, bubbles: true }));
  };
  setTimeout(() => {
    if (screen === 'menu') press(innerWidth / 2 - 20, innerHeight / 2 - 170, 2);
    if (screen === 'items') press(innerWidth - 204 + 7 + 14 + 42 * 2 + 10, innerHeight - 36 - 275 + 7 + 6 + 10, 2);
    if (screen === 'modal') void ui.openEncounter(jad, null);
    if (screen === 'countdown') ui.showCountdown(2);
    if (screen === 'death')
      ui.showSummary({
        result: 'lost',
        ticks: 210,
        damageTaken: [
          { kind: 'hit', tick: 198, source: { kind: 'npc', index: 1 }, target: { kind: 'player', pid: 0 }, style: 'ranged', damage: 97, prayed: 'protect_from_magic', label: 'TzTok-Jad ranged' },
          { kind: 'hit', tick: 192, source: { kind: 'npc', index: 1 }, target: { kind: 'player', pid: 0 }, style: 'magic', damage: 0, prayed: 'protect_from_magic', label: 'TzTok-Jad magic' },
        ],
      });
    if (screen === 'encounters' || screen === 'settings' || screen === 'plugins') {
      const label = { encounters: 'Menu', settings: 'Menu', plugins: 'Plugins' }[screen];
      [...root.querySelectorAll('button')].find((b) => b.textContent === label)?.click();
      if (screen !== 'plugins') [...root.querySelectorAll('.rl-menu button')].find((b) => b.textContent?.startsWith(screen === 'settings' ? 'Settings' : 'Encounters'))?.dispatchEvent(new MouseEvent('click'));
    }
  }, 300);
}

void main();
