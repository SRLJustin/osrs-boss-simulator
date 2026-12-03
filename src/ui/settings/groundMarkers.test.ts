import { describe, expect, it } from 'vitest';
import { REGION as OLM_REGION, PLAYER_START as OLM_START } from '../../content/olm/data';
import { createGroundMarkerStore, cssOf, parseGroundMarkers, pointOf, serializeGroundMarkers, tileOf, visibleMarkers } from './groundMarkers';

// The RuneLite wiki's Ground Markers import example (github.com/runelite/runelite/wiki/Ground-Markers).
const RUNELITE_EXPORT = '[{"regionId":12850,"regionX":22,"regionY":19,"z":0,"color":"#FF000000"},{"regionId":12850,"regionX":21,"regionY":19,"z":0,"color":"#FFDC8700"}]';

const memory = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('ground marker JSON', () => {
  it('round-trips a RuneLite export byte for byte', () => {
    const r = parseGroundMarkers(RUNELITE_EXPORT);
    expect(r.error).toBeUndefined();
    expect(r.points).toHaveLength(2);
    expect(serializeGroundMarkers(r.points)).toBe(RUNELITE_EXPORT);
  });

  it('keeps labels and reads every colour form ColorTypeAdapter reads', () => {
    const r = parseGroundMarkers('[{"regionId":1,"regionX":0,"regionY":0,"z":1,"color":"ff00ff00","label":"4:0"},{"regionId":1,"regionX":1,"regionY":0,"z":0,"color":{"value":-65536,"falpha":0.0}},{"regionId":1,"regionX":2,"regionY":0,"z":0}]');
    expect(r.points.map((p) => p.color)).toEqual(['#FF00FF00', '#FFFF0000', undefined]);
    expect(r.points[0]!.label).toBe('4:0');
    expect(serializeGroundMarkers([r.points[0]!])).toBe('[{"regionId":1,"regionX":0,"regionY":0,"z":1,"color":"#FF00FF00","label":"4:0"}]');
  });

  it('takes a Discord paste with a code fence and text around it', () => {
    const r = parseGroundMarkers(`olm tiles:\n\`\`\`json\n${RUNELITE_EXPORT}\n\`\`\`\nenjoy`);
    expect(r.points).toHaveLength(2);
  });

  it('rejects text that is not a point list and skips bad entries', () => {
    expect(parseGroundMarkers('hello').error).toBeDefined();
    expect(parseGroundMarkers('[{"regionId": 1,]').error).toBeDefined();
    expect(parseGroundMarkers('[]').error).toBeDefined();
    const r = parseGroundMarkers('[{"regionId":1,"regionX":64,"regionY":0,"z":0},{"regionId":1,"regionX":0,"regionY":0,"z":4},{"regionId":"1","regionX":0,"regionY":0,"z":0},{"regionId":1,"regionX":0,"regionY":0,"z":0,"color":"red"},{"regionId":1,"regionX":3,"regionY":4,"z":0}]');
    expect(r.points).toHaveLength(1);
    expect(r.skipped).toBe(4);
  });

  it('colours as canvas rgba', () => {
    expect(cssOf('#80FF0000')).toBe(`rgba(255,0,0,${128 / 255})`);
    expect(cssOf('#FFDC8700', 0.5)).toBe('rgba(220,135,0,0.5)');
  });
});

describe('ground marker coordinates', () => {
  it('maps a tile to region / regionX / regionY / z and back', () => {
    const t = { x: 3222, y: 3218, plane: 0 };
    expect(pointOf(t)).toEqual({ regionId: 12850, regionX: 22, regionY: 18, z: 0 });
    expect(tileOf(pointOf(t))).toEqual(t);
  });

  it('an Olm tile lands in the template region RuneLite saves in the raid (12889, plane 0)', () => {
    // The Olm room's chunks are built from source (3200..3239, 5704..5759, 0) at rotation 0
    // (replays/bosses/cox/OSRS-COX-CM.bin, last rebuild_region_v2), so fromLocalInstance is the sim's own tile.
    const p = pointOf(OLM_START);
    expect(p).toEqual({ regionId: OLM_REGION, regionX: 3233 - 3200, regionY: 5732 - 5696, z: 0 });
    expect(visibleMarkers([p], new Set([OLM_REGION]), OLM_START).map((m) => m.tile)).toEqual([OLM_START]);
  });

  it('draws only loaded regions, the player plane and 32 tiles out', () => {
    const at = (x: number, y: number, plane = 0) => pointOf({ x, y, plane });
    const pts = [at(3233, 5740), at(3233, 5740, 1), at(3266, 5740), at(3150, 3150)];
    const regions = new Set([OLM_REGION, pointOf({ x: 3266, y: 5740, plane: 0 }).regionId]);
    expect(visibleMarkers(pts, regions, { x: 3233, y: 5732, plane: 0 }).map((m) => m.tile.x)).toEqual([3233]);
    expect(visibleMarkers(pts, regions, { x: 3240, y: 5732, plane: 0 }).map((m) => m.tile.x)).toEqual([3233, 3266]);
  });
});

describe('ground marker store', () => {
  it('marks, labels, colours, unmarks and persists', () => {
    const s = memory();
    const store = createGroundMarkerStore('k', s);
    const t = { x: 3233, y: 5740, plane: 0 };
    store.toggle(t, '#FFFFFF00');
    store.setLabel(t, ' 1 ');
    store.setColor(t, '#FF00FF00');
    expect(store.at(t)).toEqual({ ...pointOf(t), color: '#FF00FF00', label: '1' });
    expect(createGroundMarkerStore('k', s).list()).toEqual(store.list());
    store.setLabel(t, '');
    expect(store.at(t)?.label).toBeUndefined();
    store.toggle(t, '#FFFFFF00');
    expect(store.list()).toEqual([]);
  });

  it('merges an import over marked tiles and counts what changed', () => {
    const store = createGroundMarkerStore('k', memory());
    const { points } = parseGroundMarkers(RUNELITE_EXPORT);
    expect(store.merge(points)).toBe(2);
    expect(store.merge(points)).toBe(0);
    expect(store.merge([{ ...points[0]!, color: '#FF123456' }])).toBe(1);
    expect(store.list()).toHaveLength(2);
    store.clear();
    expect(store.list()).toEqual([]);
  });

  it('survives storage that throws', () => {
    const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); } };
    const store = createGroundMarkerStore('k', bad);
    store.toggle({ x: 1, y: 1, plane: 0 }, '#FFFFFF00');
    expect(store.list()).toHaveLength(1);
  });
});
