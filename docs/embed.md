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
  is dropped. `npcs=<id,id,...>` adds `npc:<id>` slots after the `bosses` ones. Mixed or alone, the one camera
  still covers every slot.
- `front=<id>`: the first front boss (an encounter id or an `npc:<id>` key); default the first on the ring. localStorage `sim.bossSelect` is neither
  read nor written.

## What changes
- No loading screen: no title, progress bar or note, only the page's black backdrop until the stage draws. A
  failed load is logged to the console and `sim:ready` never comes, so a host keeps the frame hidden until it does.
- Every DOM control is hidden (Menu, hero text and its buttons, previous / next, the portrait dock) and the
  dock portraits are never drawn. Clicks, the wheel and the keys do nothing.
- The stage is the whole viewport. The camera is the usual one: one fit for every boss, no zoom change between
  bosses.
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

It posts to the parent with target origin `'*'` (the messages carry no private data); a host should still check
`event.source` is the frame's `contentWindow`:

| To host | When |
|---|---|
| `{ type: 'sim:ready', bosses: [ids] }` | once, the first time the ring rests (the ring's slot keys in order, dropped npc ids left out) |
| `{ type: 'sim:selected', id }` | a turn settles on a new front boss |
