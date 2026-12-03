// Offline tests for the decoders on hand-built fixtures (no game bytes): configs, model, frames, sprite, map.

import { describe, expect, it } from 'vitest';
import { tileIndex } from '../shared';
import { decodeFrame, decodeFramemap, decodeSkeletalAnim, decodeSkeletalHeader } from './anim';
import { UnknownOpcode } from './config/common';
import { decodeEnum } from './config/enum';
import { decodeLoc } from './config/loc';
import { decodeNpc } from './config/npc';
import { decodeObj } from './config/obj';
import { decodeSeq } from './config/seq';
import { decodeHealthbar, decodeHitsplat, decodeKit, decodeOverlay, decodeSpotAnim, decodeUnderlay, underlayHsl } from './config/small';
import { decodeLocs, decodeTerrain, perlinHeight } from './map';
import { decodeModel, modelFormat } from './model';
import { decodeSprite, decodeTexture } from './sprite';

class W {
  private b: number[] = [];
  u8(...v: number[]): this {
    for (const x of v) this.b.push(x & 255);
    return this;
  }
  u16(...v: number[]): this {
    for (const x of v) this.u8(x >> 8, x);
    return this;
  }
  i32(...v: number[]): this {
    for (const x of v) this.u16(x >>> 16, x & 0xffff);
    return this;
  }
  f32(...v: number[]): this {
    const dv = new DataView(new ArrayBuffer(4));
    for (const x of v) {
      dv.setFloat32(0, x);
      this.u8(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    }
    return this;
  }
  str(s: string): this {
    for (const c of s) this.b.push(c.charCodeAt(0));
    return this.u8(0);
  }
  done(): Uint8Array {
    return Uint8Array.from(this.b);
  }
}

describe('npc', () => {
  it('reads the rev233 opcodes, int model ids, hidden ops, stats and morphs', () => {
    const d = decodeNpc(
      3127,
      new W()
        .u8(2).str('TzTok-Jad')
        .u8(61, 1).i32(9319)
        .u8(12, 5)
        .u8(13).u16(2650)
        .u8(30).str('Attack')
        .u8(31).str('hidden')
        .u8(74).u16(640)
        .u8(77).u16(250)
        .u8(95).u16(702)
        .u8(100, 60)
        .u8(101, 0xfb)
        .u8(102, 0b101).u16(440).u8(3).u16(441).u8(4) // two head icons (bigsmart2 archive, ushortsmart-1 sprite)
        .u8(106).u16(0xffff, 77).u8(1).u16(10, 0xffff)
        .u8(0)
        .done(),
    );
    expect(d.name).toBe('TzTok-Jad');
    expect(d.models).toEqual([9319]);
    expect(d.size).toBe(5);
    expect(d.standSeq).toBe(2650);
    expect(d.ops).toEqual(['Attack', null, null, null, null]);
    expect(d.stats).toEqual([640, 1, 1, 250, 1, 1]);
    expect(d.combatLevel).toBe(702);
    expect([d.ambient, d.contrast]).toEqual([60, -5]);
    expect(d.morph).toEqual({ varbit: -1, varp: 77, ids: [10, -1, -1] });
  });

  it('throws on an unknown opcode instead of misreading', () => {
    expect(() => decodeNpc(1, Uint8Array.of(200, 0))).toThrow(UnknownOpcode);
  });
});

describe('seq', () => {
  it('reads frames (hi << 16 | lo) and the rev226 maya / sound opcodes', () => {
    const d = decodeSeq(
      2656,
      new W()
        .u8(1).u16(2, 5, 5, 1, 2, 12622, 12622)
        .u8(2).u16(1)
        .u8(3, 2, 7, 9)
        .u8(13).i32(65470464)
        .u8(14).u16(1, 0, 162).u8(40, 1, 10, 3)
        .u8(15).u16(0, 90)
        .u8(17, 3, 89, 90, 98)
        .u8(18).str('debug')
        .u8(0)
        .done(),
    );
    expect([...d.frameLengths]).toEqual([5, 5]);
    expect([...d.frameIds]).toEqual([(12622 << 16) | 1, (12622 << 16) | 2]);
    expect(d.frameStep).toBe(1);
    expect([...d.interleave!]).toEqual([7, 9]);
    expect(d.animMayaId).toBe(65470464);
    expect(d.sounds).toEqual([{ frame: 0, soundId: 162, weight: 40, loops: 1, range: 10, size: 3 }]);
    expect([d.mayaStart, d.mayaEnd]).toEqual([0, 90]);
    expect([...d.boneMask!]).toEqual([89, 90, 98]);
    expect(decodeSeq(1, new W().u8(0).done()).boneMask).toBeNull();
  });
});

describe('spotanim, loc, obj and the small configs', () => {
  it('spotanim op 3 is an int model id', () => {
    const d = decodeSpotAnim(448, new W().u8(3).i32(9337).u8(2).u16(2659).u8(7, 60, 8, 60, 4).u16(200).u8(0).done());
    expect([d.model, d.seq, d.ambient, d.contrast, d.scaleXZ, d.scaleY]).toEqual([9337, 2659, 60, 60, 200, 128]);
  });

  it('loc: typed models, contrast * 25, and the wallOrDoor post rule', () => {
    const typed = decodeLoc(1, new W().u8(6, 2).i32(100).u8(10).i32(101).u8(0).u8(39, 2, 24).u16(0xffff).u8(0).done());
    expect(typed.models).toEqual([
      { model: 100, shape: 10 },
      { model: 101, shape: 0 },
    ]);
    expect(typed.contrast).toBe(50);
    expect(typed.anim).toBe(-1);
    expect(typed.wallOrDoor).toBe(1); // first shape is 10
    expect(decodeLoc(2, new W().u8(1, 1).u16(5).u8(0).u8(0).done()).wallOrDoor).toBe(0);
    expect(decodeLoc(3, new W().u8(7, 1).i32(5).u8(17, 0).done())).toMatchObject({ wallOrDoor: 1, interactType: 0 });
    expect(decodeLoc(4, new W().u8(19, 0, 0).done()).wallOrDoor).toBe(0);
    // Op 64: no ground shadow (false); absent = casts one.
    expect(decodeLoc(6, new W().u8(64, 0).done()).castsShadow).toBe(false);
    expect(decodeLoc(7, new W().u8(0).done()).castsShadow).toBeUndefined();
  });

  it('signed fields read signed as the client does (loc offsets, obj 2d offsets, ambient, contrast)', () => {
    const loc = decodeLoc(5, new W().u8(70).u16(65533).u8(71).u16(0xff00).u8(72).u16(3).u8(29, 0xf6, 0).done());
    expect([loc.offsetX, loc.offsetHeight, loc.offsetY, loc.ambient]).toEqual([-3, -256, 3, -10]);
    const obj = decodeObj(1, new W().u8(7).u16(0xfffe).u8(8).u16(5).u8(113, 0xec, 114, 0xff).u8(0).done());
    // op 114 is s8 * 5 on decode (client ItemComposition), so -1 reads -5.
    expect([obj.offsetX2d, obj.offsetY2d, obj.ambient, obj.contrast]).toEqual([-2, 5, -20, -5]);
    const npc = decodeNpc(1, new W().u8(100, 0xe2, 101, 0x80).u8(0).done());
    expect([npc.ambient, npc.contrast]).toEqual([-30, -128]);
    // spotanim 7/8 are unsigned in the client.
    const spot = decodeSpotAnim(1, new W().u8(7, 200, 8, 130).u8(0).done());
    expect([spot.ambient, spot.contrast]).toEqual([200, 130]);
  });

  it('obj keeps weight (op 75 s16), category (94), placeholder link / template (148 / 149) and tradeable (65)', () => {
    const obj = decodeObj(4151, new W().u8(75).u16(453).u8(94).u16(150).u8(148).u16(14032).u8(149).u16(14401).u8(65).u8(0).done());
    expect([obj.weight, obj.category, obj.placeholderId, obj.placeholderTemplate, obj.tradeable]).toEqual([453, 150, 14032, 14401, true]);
    const neg = decodeObj(1, new W().u8(75).u16(0xfffe).u8(0).done());
    expect([neg.weight, neg.category, neg.tradeable]).toEqual([-2, -1, false]);
  });

  it('enum: int and string maps with defaults (RuneLite EnumLoader)', () => {
    const e = decodeEnum(906, new W().u8(1, 111, 2, 105, 4).i32(-1).u8(6).u16(2).i32(4151, 500, 11785, 500).u8(0).done());
    expect([e.keyType, e.valType, e.defaultInt, e.ints.get(4151), e.ints.get(11785), e.ints.size]).toEqual([111, 105, -1, 500, 500, 2]);
    const s = decodeEnum(1739, new W().u8(5).u16(1).i32(4151).str('Energy Drain').u8(0).done());
    expect(s.strings.get(4151)).toBe('Energy Drain');
  });

  it('loc and kit recolours are u16 HSL and match Uint16 face colours (hue >= 32)', () => {
    const faces = Uint16Array.of(1, 33676);
    const loc = decodeLoc(11818, new W().u8(40, 1).u16(33676, 0x8000).u8(41, 1).u16(0xfffe, 3).u8(0).done());
    expect(loc.recolor).toEqual({ find: [33676], replace: [0x8000] });
    expect(loc.retexture).toEqual({ find: [0xfffe], replace: [3] });
    expect(faces.indexOf(loc.recolor!.find[0]!)).toBe(1);
    const kit = decodeKit(0, new W().u8(40, 1).u16(0x9000, 0xa000).u8(0).done());
    expect(kit.recolor).toEqual({ find: [0x9000], replace: [0xa000] });
  });

  it('u16 seq and item ids of 0xffff decode to -1 (npc, seq, spotanim)', () => {
    const npc = decodeNpc(1, new W().u8(13).u16(0xffff).u8(14).u16(0xffff).u8(17).u16(0xffff, 1, 0xffff, 2).u8(114).u16(0xffff).u8(0).done());
    expect([npc.standSeq, npc.walkSeq, npc.walkBackSeq, npc.walkLeftSeq, npc.walkRightSeq, npc.runSeq]).toEqual([-1, -1, 1, -1, 2, -1]);
    const seq = decodeSeq(1, new W().u8(6).u16(0xffff).u8(7).u16(4151).u8(0).done());
    expect([seq.leftHandItem, seq.rightHandItem]).toEqual([-1, 4151]);
    expect(decodeSpotAnim(1, new W().u8(2).u16(0xffff).u8(0).done()).seq).toBe(-1);
  });

  it('obj: int worn models with offsets and default iops', () => {
    const d = decodeObj(
      4151,
      new W().u8(2).str('Abyssal whip').u8(44).i32(5412).u8(45).i32(5409).u8(6).u8(13, 3).u8(36).str('Wield').u8(0).done(),
    );
    expect(d.inventoryModel).toBe(5412);
    expect(d.male).toEqual({ models: [5409], offset: 6 });
    expect(d.wearPos1).toBe(3);
    expect(d.iops).toEqual([null, 'Wield', null, null, 'Drop']);
  });

  it('underlay and overlay HSL follow calculateHsl', () => {
    expect(underlayHsl(0xff0000)).toEqual({ hue: 0, saturation: 255, lightness: 127, hueMultiplier: 255 });
    const u = decodeUnderlay(0, new W().u8(1).u8(0x80, 0x80, 0x80).u8(0).done());
    expect([u.saturation, u.lightness, u.hueMultiplier]).toEqual([0, 128, 1]);
    const o = decodeOverlay(0, new W().u8(1).u8(0, 0xff, 0).u8(2, 7, 5).u8(0).done());
    expect([o.texture, o.hideUnderlay, o.secondaryRgb, o.hue]).toEqual([7, false, -1, 85]);
  });

  it('hitsplat and health bar opcodes', () => {
    const h = decodeHitsplat(1, new W().u8(5).u16(1359).u8(8, 0).str('%1').u8(9).u16(50).u8(13).u16(0xffff).u8(0).done());
    expect([h.backgroundSprite, h.format, h.displayCycles, h.textOffsetY]).toEqual([1359, '%1', 50, -1]);
    const b = decodeHealthbar(0, new W().u8(7).u16(2176).u8(8).u16(2177).u8(14, 30).u8(0).done());
    expect([b.frontSprite, b.backSprite, b.width]).toEqual([2176, 2177, 30]);
  });
});

describe('model', () => {
  // Old format: 3 vertices (0,0,0) (100,0,0) (0,0,100), one face 0-1-2 of colour 0x1234.
  const body = new W()
    .u8(0, 1, 5) // vertex flags
    .u8(1) // face strip type
    .u8(0x40, 0x41, 0x41) // face index smarts: 0, +1, +1
    .u16(0x1234) // colour
    .u8(0xc0, 0x64, 0xbf, 0x9c) // x: +100, -100
    .u8(0xc0, 0x64) // z: +100
    .u16(3, 1).u8(0, 0, 0, 0, 0, 0).u16(4, 0, 2, 3) // footer
    .done();

  it('detects the variant from the trailer', () => {
    expect(modelFormat(body)).toBe('old');
    expect(modelFormat(Uint8Array.of(1, 0xff, 0xfd))).toBe('type3');
    expect(modelFormat(Uint8Array.of(1, 0xff, 0xfe))).toBe('type2');
    expect(modelFormat(Uint8Array.of(1, 0xff, 0xff))).toBe('type1');
  });

  it('decodes vertices, faces and computes smooth normals', () => {
    const m = decodeModel(1, body);
    expect([...m.vertexX]).toEqual([0, 100, 0]);
    expect([...m.vertexZ]).toEqual([0, 0, 100]);
    expect([m.faceA[0], m.faceB[0], m.faceC[0]]).toEqual([0, 1, 2]);
    expect(m.faceColors[0]).toBe(0x1234);
    expect(m.faceTextures).toBeNull();
    expect(m.faceNormals).toBeNull();
    // (B-A) x (C-A) = (0, -10000, 0), halved to within 8192, normalised to 256.
    expect([...m.vertexNormals!.subarray(0, 4)]).toEqual([0, -256, 0, 1]);
  });
});

describe('frames and framemaps', () => {
  const map = decodeFramemap(9, new W().u8(3).u8(0, 1, 3).u8(1, 1, 1).u8(5, 6, 7).u16(0).done());

  it('framemap reads types, labels and the trailing bone count', () => {
    expect([...map.types]).toEqual([0, 1, 3]);
    expect(map.labels.map((l) => [...l])).toEqual([[5], [6], [7]]);
    expect(map.boneCount).toBe(0);
  });

  it('frame inserts the skipped origin before a transform and defaults scale to 128', () => {
    const f = decodeFrame(7, new W().u16(9).u8(3).u8(0, 1, 4).u8(64 + 10).u8(64 + 5).done(), map);
    expect([...f.labels]).toEqual([0, 1, 2]);
    expect([...f.dx]).toEqual([0, 10, 128]);
    expect([...f.dz]).toEqual([0, 0, 5]);
    expect(f.framemapId).toBe(9);
    expect(() => decodeFrame(7, new W().u16(9).u8(3).u8(0, 1, 0).u8(74, 1).done(), map)).toThrow(/left over/);
  });

  it('skeletal framemap: labels, then u16 bones, u8 poses, per bone s16 parent + 16 floats + 3 discarded', () => {
    const ident = (tx: number): number[] => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tx, 0, 0, 1];
    const w = new W().u8(1).u8(5).u8(2).u8(3, 4).u16(2).u8(1);
    w.u16(1).f32(...ident(5), 9, 9, 9);
    w.u16(0xffff).f32(...ident(-2), 0, 0, 0);
    const m = decodeFramemap(2245, w.done());
    expect([...m.types]).toEqual([5]);
    expect(m.labels.map((l) => [...l])).toEqual([[3, 4]]);
    expect(m.boneCount).toBe(2);
    expect(m.bones!.map((b) => b.parent)).toEqual([1, -1]);
    expect(m.bones![0]!.poses[0]![12]).toBe(5);
    expect(m.bones![1]!.poses[0]![12]).toBe(-2);
    expect(() => decodeFramemap(1, new W().u8(0).u16(0).u8(7).done())).toThrow(/left over/);
  });

  it('skeletal anim body: curve headers and 22-byte keys, every byte consumed', () => {
    const w = new W().u8(1).u16(2245, 0, 90).u8(0).u16(2);
    // kind 1, bone 3 (shortSmart 64 + 3), channel 2, 2 keys, unit 0, infinity 0 / 1, weighted.
    w.u8(1, 67, 2).u16(2).u8(0, 0, 1, 1);
    w.u16(0xffff).f32(0.5, 1, 2, 3, 4).u16(4).f32(-1.25, 0, 0, 0, 0);
    // kind 4 on label 200 (u16 smart 0xC000 + 200), channel 16, 1 key.
    w.u8(4).u16(0xc000 + 200).u8(16).u16(1).u8(3, 0, 0, 0);
    w.u16(10).f32(0.75, 0, 0, 0, 0);
    const a = decodeSkeletalAnim(419 << 16, w.done());
    expect([a.skeletonId, a.start, a.end, a.pose]).toEqual([2245, 0, 90, 0]);
    expect(a.curves.map((c) => [c.kind, c.target, c.channel, c.postInfinity, c.weighted])).toEqual([
      [1, 3, 2, 1, true],
      [4, 200, 16, 0, false],
    ]);
    expect(a.curves[0]!.keys).toEqual([
      { time: -1, value: 0.5, inX: 1, inY: 2, outX: 3, outY: 4 },
      { time: 4, value: -1.25, inX: 0, inY: 0, outX: 0, outY: 0 },
    ]);
    expect(a.curves[1]!.keys[0]!.value).toBe(0.75);
    expect(() => decodeSkeletalAnim(1, new W().u8(1).u16(1, 0, 1).u8(0).u16(0).u8(0).done())).toThrow(/left over/);
    expect(() => decodeSkeletalAnim(1, new W().u8(1).u16(1, 0, 1).u8(0).u16(1).done())).toThrow(RangeError);
  });

  it('skeletal header', () => {
    expect(decodeSkeletalHeader(5, new W().u8(1).u16(2742, 0, 90).done())).toEqual({
      id: 5,
      version: 1,
      skeletonId: 2742,
      start: 0,
      end: 90,
    });
  });
});

describe('sprite and texture', () => {
  it('decodes palette pixels with index 0 transparent', () => {
    const b = new W().u8(0, 1, 0).u8(0xff, 0, 0).u16(2, 1).u8(1).u16(0, 0, 2, 1).u16(1).done();
    const s = decodeSprite(3, b);
    expect([s.maxWidth, s.maxHeight, s.frames.length]).toEqual([2, 1, 1]);
    expect([...s.frames[0]!.rgba]).toEqual([255, 0, 0, 255, 0, 0, 0, 0]);
  });

  it('reads column-major pixels when flag 1 is set', () => {
    // 1 x 2 sprite stored vertically: same as horizontal for one column; use 2 x 2 to see the order.
    const b = new W().u8(1, 1, 2, 0, 1).u8(0xff, 0, 0, 0, 0xff, 0).u16(2, 2).u8(2).u16(0, 0, 2, 2).u16(1).done();
    const px = decodeSprite(1, b).frames[0]!.rgba;
    const idx = [0, 1, 2, 3].map((p) => (px[p * 4] === 255 ? 1 : px[p * 4 + 1] === 255 ? 2 : 0));
    expect(idx).toEqual([1, 0, 2, 1]);
  });

  it('texture records are 7 bytes', () => {
    expect(decodeTexture(0, new W().u16(447, 1234).u8(1, 2, 3).done())).toEqual({
      id: 0,
      spriteId: 447,
      averageHsl: 1234,
      opaque: true,
      animDirection: 2,
      animSpeed: 3,
    });
  });
});

describe('map square', () => {
  it('terrain: stored heights, overlays, underlays and the perlin fallback', () => {
    const w = new W();
    for (let z = 0; z < 4; z++)
      for (let x = 0; x < 64; x++)
        for (let y = 0; y < 64; y++) {
          if (z === 0 && x === 0 && y === 0) w.u16(2 + (3 << 2) + 1).u16(7).u16(81 + 4).u16(49 + 1).u16(1).u8(10);
          else w.u16(0);
        }
    const t = decodeTerrain(9551, w.done());
    const i = tileIndex(0, 0, 0);
    expect([t.overlays[i], t.overlayPaths[i], t.overlayRotations[i], t.underlays[i], t.settings[i]]).toEqual([7, 3, 1, 4, 1]);
    expect(t.heights[i]).toBe(-80);
    expect(t.heights[tileIndex(1, 0, 0)]).toBe(-80 - 240);
    const h = t.heights[tileIndex(0, 5, 5)]!;
    expect(h).toBe(-perlinHeight(2368 + 5 + 0xe3b7b, 5056 + 5 + 0x87cce) * 8);
    expect(h).toBeLessThanOrEqual(-80);
    expect(h).toBeGreaterThanOrEqual(-480);
  });

  it('perlin height stays in 10..60', () => {
    for (let i = 0; i < 200; i++) {
      const v = perlinHeight(1000 + i * 37, 2000 + i * 11);
      expect(v).toBeGreaterThanOrEqual(10);
      expect(v).toBeLessThanOrEqual(60);
    }
  });

  it('locs: delta-coded ids and packed positions to world tiles', () => {
    const locs = decodeLocs(9551, new W().u8(5).u16(0x8000 + 4228).u8((10 << 2) | 1).u8(0).u8(0).done());
    expect(locs).toEqual([{ id: 4, x: 2370, y: 5059, plane: 1, shape: 10, rotation: 1 }]);
  });
});
