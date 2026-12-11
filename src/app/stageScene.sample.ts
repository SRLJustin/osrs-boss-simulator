// A sample stage embed scene (docs/embed.md "Scenes"): a player in a rune set casts Ice Barrage at a combat dummy,
// the boss behind answers with its attack, the player dies and a gravestone stands where it fell. Every id is the
// cache's (names in the comments are the game's own names for them); stageScene.net.test.ts loads them all.

import type { StageScene } from './stageScene';

export const SAMPLE_SCENE: StageScene = {
  loop: 16,
  actors: [
    // Rune full helm, platebody, platelegs, kiteshield, scimitar, Rune boots, Leather gloves.
    { id: 'me', player: [1163, 1127, 1079, 1201, 1333, 4131, 1059], at: [0, 2], face: 'dummy' },
    // Combat dummy.
    { id: 'dummy', npc: 2668, at: [2, 1], face: 'me' },
    // Gravestone.
    { id: 'grave', npc: 9856, at: [0, 2], hidden: true },
  ],
  // Virtus mask, turning over the dummy.
  items: [{ id: 'mask', item: 26241, at: [-2, 1], height: 160, spin: 48, scale: 192 }],
  // Fire.
  locs: [{ id: 'fire', loc: 26185, at: [-2, 2] }],
  sprites: [
    // The red click cross (frames 4..7) on the dummy's tile, and Protect from Magic over the player.
    { id: 'click', sprite: 299, frames: [4, 5, 6, 7], frameMs: 100, once: true, at: [2, 1], hidden: true },
    { id: 'pray', sprite: 440, frames: [2], on: 'me' },
  ],
  steps: [
    { at: 0, show: ['click'] },
    // Ice Barrage: cast seq 10092, the shard falling onto the target (368), the freeze on it (369).
    { at: 0, actor: 'me', seq: 10092 },
    { at: 1, actor: 'dummy', projectile: { id: 368, to: 'dummy', ticks: 1, startHeight: 172, endHeight: 0 } },
    { at: 2, actor: 'dummy', spot: { id: 369, height: 0 } },
    { at: 5, actor: 'boss', seq: 'attack', face: 'me' },
    // Death seq 836, then the gravestone and a fade.
    { at: 7, actor: 'me', seq: 836, hide: ['pray'] },
    { at: 10, show: ['grave'], hide: ['me'] },
    { at: 13, actor: 'grave', fade: { to: 255, ticks: 3 } },
  ],
};
