// Network check (SIM_NET=1): every encounter's boss select showcase seqs (EncounterInfo.showcase, spawn and despawn too) animate the model
// they play on - the lobby loc's anim skeleton when it has one, else the lobby npc's stand seq skeleton
// (EncounterInfo.lobbyStand's when set). A seq of another skeleton tears the model apart.

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE, type EncounterInfo, type SeqDef } from '../shared';
import { seqMs } from '../app/showcaseSeq';
import { createAssets } from '../cache';
import { ENCOUNTERS } from '.';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';

if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

describe.skipIf(!NET)('boss select showcase seqs on OpenRS2', () => {
  const assets = createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false });
  const infos = ENCOUNTERS.map((e) => e.info);
  const stageSeqs = (i: EncounterInfo): number[] => [i.showcase?.spawn, i.showcase?.despawn].filter((s): s is number => s !== undefined);

  beforeAll(async () => {
    const locs = infos.flatMap((i) => (i.lobbyLocId === undefined ? [] : [i.lobbyLocId]));
    await assets.require({ npcs: infos.map((i) => i.lobbyNpcId), locs, regions: [], textures: false });
    const stand = infos.map((i) => i.lobbyStand?.standSeq ?? assets.npc(i.lobbyNpcId)?.standSeq ?? -1).filter((s) => s >= 0);
    const locAnims = locs.map((l) => assets.loc(l)?.anim ?? -1).filter((s) => s >= 0);
    await assets.require({ seqs: [...stand, ...locAnims, ...infos.flatMap((i) => [...(i.showcase?.seqs ?? []), ...stageSeqs(i)])] });
  }, 600_000);

  /** A seq's skeleton: the skeletal anim's skeleton id, else its first frame's framemap. */
  const skeleton = (s: SeqDef | undefined): string => {
    if (!s) return 'missing';
    if (s.animMayaId >= 0) return `skeletal ${assets.skeletalHeader(s.animMayaId)?.skeletonId ?? '?'}`;
    return `framemap ${assets.frame(s.frameIds[0]!)?.framemapId ?? '?'}`;
  };

  it.each(infos.filter((i) => i.showcase).map((i) => [i.id, i] as const))('%s', (_, i) => {
    const ref = i.lobbyLocId !== undefined ? assets.seq(assets.loc(i.lobbyLocId)!.anim) : assets.seq(i.lobbyStand?.standSeq ?? assets.npc(i.lobbyNpcId)!.standSeq);
    const want = skeleton(ref);
    expect(want).not.toBe('missing');
    for (const id of [...i.showcase!.seqs, ...stageSeqs(i)]) expect(skeleton(assets.seq(id)), `seq ${id}`).toBe(want);
    // The stage embed's spawn stays short (docs/embed.md); a longer one is left out for the rise.
    if (i.showcase!.spawn !== undefined) expect(seqMs(assets.seq(i.showcase!.spawn)!), 'spawn ms').toBeLessThanOrEqual(3000);
  });
});
