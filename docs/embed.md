# Stage embed

A host page can frame the boss select stage (ux.md 2) as a 3D showcase: the ring of bosses, the spotlight and
glints, the fog and backdrop, and the front boss's showcase seqs, with no controls. Code: `src/app/embed.ts`
(query and messages), `src/app/main.ts` (the `embed` branches).

```html
<iframe src="index.html?embed=stage&bosses=zuk,jad,verzik&front=jad"></iframe>
```

## Query
- `embed=stage` turns the mode on. Without it nothing changes.
- `bosses=<id,id,...>`: the ring holds only these encounter ids (`src/content/index.ts`), in this order. Unknown
  and repeated ids are dropped; absent, empty or all unknown = every boss in the usual order. Each run of ids from
  one boss select group is a group on the ring (wider gap between groups).
- A slot key in `bosses` may also be `npc:<id>`: any npc from the cache, by its npc id. It stands on the ring
  as its own slot: the def's model at its def scale, idling on its stand seq, facing out, spaced by its bounding
  cylinder measured at boot (`standingExtent`). No showcase seqs, group "More". An id with no npc def or no model
  is dropped. `npcs=<id,id,...>` adds `npc:<id>` slots after the `bosses` ones. Mixed or alone, the one camera (no `fit=front`)
  still covers every slot.
- `fit=front`: each slot gets its own camera instead of the one camera (below). Any other value or none = the one
  camera.
- `front=<id>`: the first front boss (an encounter id or an `npc:<id>` key); default the first on the ring. localStorage `sim.bossSelect` is neither
  read nor written.

## What changes
- No loading screen: no title, progress bar or note, only the page's black backdrop until the stage draws. A
  failed load is logged to the console and `sim:ready` never comes, so a host keeps the frame hidden until it does.
- Every DOM control is hidden (Menu, hero text and its buttons, previous / next, the portrait dock) and the
  dock portraits are never drawn. Clicks, the wheel and the keys do nothing.
- The stage is the whole viewport. The camera is the usual one: one fit for every boss, no zoom change between
  bosses, pulled back a little (`EMBED_FILL` 0.85 of the usual fill, `src/app/main.ts`) so the neighbours beside
  the front boss stay inside a host's frame. This is the one-camera rule of the boss select and stays the default.
- With `fit=front` the camera is fitted to the front slot alone: its standing cylinder at its own pitch (`ringPitch`,
  as its dock portrait), plus the props of the scene set (if any), fill `FRONT_FILL` (0.6) of the viewport's limiting
  side, centred, so a normal-sized boss beside a huge one is drawn as big as the huge one is (`ringViews` /
  `frontView` in `src/app/ring.ts`). Neighbours may then be cut off or off-screen; the fog fade is the same. The
  camera blends between the two slots' fits as the ring turns, on the turn's own settle, so the zoom never jumps;
  a far jump cuts the camera while the stage is faded out.
- Ring bosses are never scaled in either mode.
- Boot's game data is only the ring's lobby npcs and locs and their stand seqs; the front boss's showcase seqs
  load first, the other ring bosses' after it in the background. No item index, preset items, player kits or fight assets (the UI's own sprites
  and fonts still load).
- Frames are capped as usual and not drawn while `document.hidden`.
- The `window.__sim` hooks work as usual; a fight started through `__sim.start` loads its assets then.

## Messages
The sim acts only on messages whose `event.source` is `window.parent`:

| From host | Does |
|---|---|
| `{ type: 'sim:select', id }` | turn the ring to that slot (an encounter id or `npc:<id>`) the short way (`__sim.select`; more than 3 slots fades through) |
| `{ type: 'sim:hold', on }` | `__sim.hold(on)`: no showcase seqs while on |
| `{ type: 'sim:scene', scene }` | set or replace the scene (below); `scene: null` clears it |

It posts to the parent with target origin `'*'` (the messages carry no private data); a host should still check
`event.source` is the frame's `contentWindow`:

| To host | When |
|---|---|
| `{ type: 'sim:ready', bosses: [ids] }` | once, the first time the ring rests (the ring's slot keys in order, dropped npc ids left out) |
| `{ type: 'sim:selected', id }` | a turn settles on a new front boss |

## Scenes
A scene is a small play a host sets with `sim:scene`: players in plain cache outfits, npcs, floating item models,
locs and sprites in front of the ring's front slot, on a tick timeline that loops. It is render only: no combat
engine, no input, nothing in a replay. Code: `src/app/stageScene.ts` (parse, asset list, the per-tick player),
the `sim:scene` branch and `ringSnapshot` in `src/app/main.ts`; sample `src/app/stageScene.sample.ts`.

- The scene is checked first (`parseScene`); a scene it refuses is logged to the console and changes nothing.
  Its assets then load; the scene shown until then stays (a newer `sim:scene` wins over a slower one).
- It plays once the ring rests, from that tick, in front of whichever boss is at the front; a turn hides it and
  the next rest starts it again from its `start` tick. While a scene is set the front boss plays no showcase seqs
  of its own, only the scene's.
- The views are built once per tick and the ring snapshot is reused between ticks, so frames add no allocation;
  nothing is drawn while the page is hidden.

Coordinates: `at: [x, y]` in scene tiles, `x` to the viewer's right, `y` toward the viewer; `[0, 0]` is the row
just in front of the slot's middle. Each scene tile is `scale` world tiles (1..6; default the stage's own,
`sceneScale`: about half the tallest ring boss's height for a player, as the one camera is framed on that boss;
with `fit=front` it is worked out against the front slot alone, `FRONT_SCENE_SHARE`: real size (1x) beside a
normal boss, 2x beside one over about 860 units tall such as Duke Sucellus),
and every model, spotanim, projectile, item and sprite of the scene is drawn that much bigger, heights included.
The front boss is never scaled. Orientations are JAU11 (0 south, 512 west, 1024 north, 1536 east).

```ts
{
  loop: 16,                 // ticks, 1..300
  start?: 0,                // the loop tick it opens on
  scale?: 2,                // world tiles per scene tile, 1..6
  actors?: [                // up to 32
    { id: 'me', player: [1163, 1127, 1079], at: [0, 0], face?: 'viewer' | 'boss' | '<actor>' | 0..2047,
      seq?: 808,            // looped while it stands (a player's stand seq, an npc's base seq)
      spot?: { id, height },// played at every loop start
      path?: [[0, 0], [1, 0], [1, 1], [0, 1]], // walks the loop (neighbouring tiles; runs when scale > 1)
      hidden?: true },
    { id: 'pet', npc: 12159, at: [2, 0] },
  ],
  items?: [{ id, item, at, height?: 96, spin?: 32 /* JAU11 a tick */, scale?: 128, hidden? }],  // up to 16
  locs?: [{ id, loc, at, rotation?: 0..3, hidden? }],                                          // up to 8
  sprites?: [{ id, sprite, frames?: [0], frameMs?: 100, once?: false, at | on: '<actor>', hidden? }], // up to 48
  steps?: [                 // up to 240
    { at: 0, actor: 'me' | 'boss', seq?: 10092 | 'attack', spot?: { id, height }, face?,
      projectile?: { id, to: '<actor>' | 'boss', ticks: 1..20, startHeight?: 172, endHeight?: 124, slope?: 16 },
      fade?: { to: 0..255, ticks } },
    { at: 2, mapAnim: { id, at, height? } },
    { at: 4, show: ['<prop id>'], hide: ['<prop id>'] },
  ],
}
```

- A player wears each item in the slot of its `wearPos1`; the body kits its items cover are dropped, as the
  client does. Movement seqs are the default human ones (808 stand, 819 walk, 824 run).
- `seq: 'attack'` on the boss is the front boss's first showcase seq; a boss drawn as a loc (the Olm) plays it on
  the loc. The boss cannot fade.
- A step's seq, spotanim, face and fade belong to the actor named; projectiles fly from it. A seq keeps playing
  until another starts; the last seq of the loop before carries into the next loop until it is replaced. Showing
  a hidden actor again starts it afresh (no seq or fade from before its show).
- `show` / `hide` hold from their tick to the end of the loop; every loop starts from each prop's own `hidden`.
  A `once` sprite plays its frames from each show, then draws nothing.
- Sprites are drawn on the overlay layer at the scene's scale: on the floor centred on the tile, or over an
  actor's head.
- Ids are not checked against the cache; one with no def draws nothing. `SIM_NET=1 npx vitest run
  src/app/stageScene.net.test.ts` loads every id of the sample scene.
