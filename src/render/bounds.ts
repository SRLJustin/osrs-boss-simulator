// Extent of a model as drawn on its seq (every frame), for framing a boss on the boss select stage: posed models reach well past their
// rest pose (the Duke's ice sheet) or fold inside it, and faces never drawn (hidden, alpha 254+) do not count.

import type { Assets } from '../shared';
import type { LitModel } from './lighting';
import { ModelStore } from './models';
import { applyFrame, newPose, resetPose, skeletalFrameAt } from './pose';
import { SkeletalAnimator } from './skeletal';

/** Most frames sampled per seq (evenly spread). */
const MAX_FRAMES = 40;

export interface PosedExtent {
  /** Farthest drawn vertex from the origin along x or z (units, scaled). */
  readonly reach: number;
  /** Highest drawn vertex above the origin (units, scaled). */
  readonly top: number;
  /** Box of the drawn vertices in model space (x east, z north at orientation 0; units, scaled, holds the origin). */
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** Extent of `m` over the frames of seq `seqId` (its rest pose when the seq is missing), at a def scale. */
export function posedExtent(assets: Assets, m: LitModel, seqId: number, scaleXZ = 128, scaleY = 128): PosedExtent {
  const seq = seqId >= 0 ? assets.seq(seqId) : undefined;
  const skeletal = !!seq && seq.animMayaId >= 0;
  const frames = !seq ? 1 : Math.max(1, skeletal ? seq.mayaEnd - seq.mayaStart : seq.frameIds.length);
  const step = Math.max(1, Math.ceil(frames / MAX_FRAMES));
  const animator = skeletal ? new SkeletalAnimator(assets) : null;
  const p = newPose(m);
  const drawn = new Uint8Array(m.vertexCount);
  let reach = 0, top = 0, x0 = 0, x1 = 0, z0 = 0, z1 = 0;
  for (let f = 0; f < frames; f += step) {
    resetPose(p, m);
    if (seq && animator) animator.pose(p, m, seq, skeletalFrameAt(seq, f, false), undefined, 0);
    else if (seq) {
      const id = seq.frameIds[f];
      const fd = id === undefined ? undefined : assets.frame(id);
      const fm = fd && assets.framemap(fd.framemapId);
      if (fd && fm) applyFrame(p, m, fd, fm, true);
    }
    drawn.fill(0);
    for (let i = 0; i < m.faceCount; i++) {
      if (m.color3[i] === -2 || (p.alphas && p.alphas[i]! >= 254)) continue;
      drawn[m.fa[i]!] = drawn[m.fb[i]!] = drawn[m.fc[i]!] = 1;
    }
    for (let v = 0; v < m.vertexCount; v++) {
      if (!drawn[v]) continue;
      reach = Math.max(reach, Math.abs(p.x[v]!), Math.abs(p.z[v]!));
      top = Math.max(top, -p.y[v]!);
      x0 = Math.min(x0, p.x[v]!), x1 = Math.max(x1, p.x[v]!), z0 = Math.min(z0, p.z[v]!), z1 = Math.max(z1, p.z[v]!);
    }
  }
  const k = scaleXZ / 128;
  return { reach: reach * k, top: (top * scaleY) / 128, minX: x0 * k, maxX: x1 * k, minZ: z0 * k, maxZ: z1 * k };
}

/**
 * An npc on its stand seq at its def scale, joined with a loc drawn over it (shape 10, its def anim; the loc's
 * def scale is baked into its model). Undefined until the npc's models are loaded.
 */
export function standingExtent(assets: Assets, npcId: number, locId?: number): PosedExtent | undefined {
  const store = new ModelStore(assets);
  const def = assets.npc(npcId);
  const m = def && store.npc(npcId);
  if (!def || !m) return undefined;
  const e = posedExtent(assets, m, def.standSeq, def.widthScale, def.heightScale);
  const loc = locId === undefined ? undefined : assets.loc(locId);
  const lm = loc && store.loc(locId!, 10, 0);
  if (!loc || !lm) return e;
  const l = posedExtent(assets, lm, loc.anim);
  return {
    reach: Math.max(e.reach, l.reach), top: Math.max(e.top, l.top),
    minX: Math.min(e.minX, l.minX), maxX: Math.max(e.maxX, l.maxX), minZ: Math.min(e.minZ, l.minZ), maxZ: Math.max(e.maxZ, l.maxZ),
  };
}
