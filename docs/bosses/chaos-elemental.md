# Chaos Elemental

Wilderness boss west of the Rogues' Castle (level 50+ Wilderness). Code: `src/content/chaos-elemental/` (`data.ts`
numbers, `fight.ts`, `index.ts`, `achievements.ts`, `chaos-elemental.test.ts`). Available: Discord, Madness, range
and line of sight rest on the recordings; Confusion follows the wiki's description with its detail UNVERIFIED
(section 6).

Sources: two recordings, cited R3889 = `replays/community/misc/OSRS-Session-3889-rev235.bin` (ticks 25-63: he roams,
then 5 attacks at 42-60, one a Madness) and R3886 = `replays/community/combat/OSRS-TzhaarKet-3886-rev235.bin` (ticks
2552-2592: 5 attacks, one a Madness, while the player runs west); the OSRS wiki as fetched 2026-12-11
(Chaos_Elemental oldid 15346650, Chaos_Elemental/Strategies oldid 15417795; cited W); the default cache (npc def,
seq / spotanim names, map collision of regions 12861 / 13117).

## 1. Arena

- Regions 12861 and 13117, plane 0. Recorded tiles of his south-west corner span x 3236..3270, y 3912..3937, across
  the x 3264 square edge. Open ground with trees and rocks: the test's mask is the cache collision ('#' blocks
  walking and sight, 'o' walking only, wall edges left out).
- Spawn: the wiki's map pin (3261, 3929) taken as his centre, south-west tile (3260, 3928), UNVERIFIED. The player
  starts on (3261, 3919), 10 tiles south of his centre.

## 2. Npc

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Chaos Elemental | 2054 | 3 | 305 | 250 | 270 / 270 / 270 / 270 / 270 | 4 | 28 |

- Levels from the cache def = the wiki infobox. Bonuses [W]: aggressive all +0; defence +70 stab / slash / crush /
  magic / ranged. 50% weakness to air spells since 25 June 2025 [W] (a shared npcstats row; not set by the module).
- Seqs [cache def and names]: stand 3144 (ready), walk 3145, cast 3149 (casting) on all 11 recorded attacks, death
  3147 (UNVERIFIED: no recorded death). 3146 (attack) and 3148 (discord) share the stand's skeleton (framemap 64)
  and are never recorded; the boss select showcase plays 3149, 3146, 3148. No block seq is sent when he is hit
  (R3886 t2559-2562), so none is played.

## 3. Attacks

All three are the same orb attack with their own gfx and sounds:

| Attack | cast gfx (on him, h 320) | travel | impact (on the player, h 128) | cast sound | impact sound |
|---|---|---|---|---|---|
| Discord | 556 | 557 | 558 | 349 | 350 |
| Madness | 550 | 551 | 552 | 352 | 353 |
| Confusion | 553 | 554 | 555 | 344 (UNVERIFIED) | 346 (UNVERIFIED) |

- One attack every 4 ticks [W; R3889 casts at 42 / 46 / 50, R3886 at 2560 / 2564]. The first comes 2 ticks after the
  player's first attack click (R3886: click 2558, cast 2560); the sim casts on tick 2.
- Flight, 11 of 11 recorded: start cycle 40, end 30 + 10 per tile from his centre tile to the target tile (Chebyshev),
  heights 320 -> 128, angle 16, progress 64. The target is the player's tile at the cast. Pairs: R3889 t42 9 tiles ->
  120, t46 13 -> 160, t50 8 -> 110, t56 3 -> 60, t60 11 -> 140; R3886 t2560 11 -> 140, t2564 /
  2569 / 2585 / 2592 16 -> 190.
- Landing: floor(end / 30) ticks after the cast (R3889 t42 -> 46, t46 -> 51, t50 -> 53, t56 -> 58, t60 -> 64; R3886
  t2560 -> 2564, t2564 -> 2570, t2569 -> 2575, t2585 -> 2591).
- With each cast he also sends the impact gfx on the player and the impact sound at the target tile (range 5),
  both delayed to the flight end, hit or miss (a 0 at R3886 t2570 had its 558); the cast sound plays at his
  south-west tile (range 10). Confusion's impact gfx is sent on its landing tick instead (UNVERIFIED).
- Range: he casts with his footprint within 15 tiles of the player, edge to edge, and walks toward the player when
  further (R3886: casts at 2564 / 2569 / 2585 / 2592 all at 15, centre to player 16; he walked 2586-2591 while the
  player stood 16-17 away). He also needs line of sight from his footprint to the player: over the cache collision
  of the two regions, R3889 t42-62 fits on all 17 ticks - he casts or waits with sight and steps toward the player
  without it (t57, t61, t62; at t57 the sight from the player to him is clear, so it is his line, not theirs).
  A player under him makes him step to a free side (R3889 t54 / t55); the sim picks a random open side
  (UNVERIFIED).
- Choice [R]: 9 Discord, 2 Madness, 0 Confusion in 11 attacks; W (Changes, 8 February 2018): Confusion is used
  "less frequently than before". The sim's weights are UNVERIFIED: Discord 6, Madness 2, Confusion 1 of 9. Madness is
  never used with no free inventory slot [W Strategies]; a Discord comes instead.
- Discord [W]: Magic, Ranged or Melee (crush) damage, max 28, "magic damage most frequently" [W Strategies]. The sim
  rolls magic 2, ranged 1, melee 1 of 4 (UNVERIFIED), with an accuracy roll; the matching protection prayer blocks it.
  Largest recorded hit 25.
- Madness: no damage [W Strategies; R: no hitsplat on either landing, R3889 t64 and R3886 t2575]. On the landing tick
  the weapon goes into the first free inventory slot with no chat message (both recordings: the bow, the only worn
  item, to slot 0, with 6 and 1 slots free); the player re-wields it (R3889 t67, R3886 t2576). [W Strategies]: up to
  four worn items, the weapon always first, one free slot each; an inventory filled before it lands negates it.
  The sim takes the weapon, then random other worn slots, until four or the inventory is full, at the start of the
  landing tick.
- Confusion [W]: teleports the player "somewhere nearby, away from it", "a short space or several spaces away from
  it" [W Strategies]; the wiki gives it no damage. UNVERIFIED in detail: no damage, and at the start of the landing
  tick the player goes to a random free tile up to 6 tiles from where they stand, further from his footprint than
  before, with the impact gfx 555 on them.

## 4. Death

- 3147 on the death tick, gone 3 ticks later (UNVERIFIED); respawn 14 ticks [W]. The sim ends the run when he is gone.

## 5. Setup

- Presets (W Strategies, ranged under Protect from Magic): a Bow of Faerdhinen set with crystal armour and a full
  inventory (no Madness), and a rune crossbow in black d'hide with runite bolts and free slots. The guide's summer
  pies have no item row.
- Options: Madness (on), Confusion (on); a turned-off special is a Discord. Practice: back to the start, Madness next,
  Confusion next, heal him.
- Combat achievements: The Flincher (no damage from his attacks), Chaos Elemental Adept (10 kills), Veteran (25).
  Left out: Hoarder (no item unequipped): the judges see only combat events and none says Madness took an item
  (the fight counts them in `state.unequipped`).

## 6. UNVERIFIED

Recordings searched: every transcript in `replays/_transcripts/poh` for "chaos elemental" / `chaoselemental` by
name (69 files), then each for npc lines of 2054, and the recording index for his seqs 3144-3149 and travel gfx
551 / 554 / 557. Only R3889 and R3886 hold his attacks; `replays/community/misc/OSRS-Session-462-rev233` shows him
roaming only (SW tiles 3255-3258, 3913-3919, no attack). The other 554 / 552 gfx (`replays/community/minigames/OSRS-CastleWars-3931-rev236` from t584, x 2976-2981,
y 3844-3856) come from something else reusing them: that file has no Chaos Elemental npc.

- Confusion: how often it comes, where it sends the player, whether it can hit, its gfx timing and sounds 344 / 346.
  Settled by any recording of a Confusion on the recorder (the travel gfx 554 from him).
- The attack weights (6 / 2 / 1 of 9; recorded 9 / 2 / 0 of 11) and Discord's style weights (2 / 1 / 1). Settled by a
  longer recording, a few hundred of his attacks; the style needs prayed and unprayed landings counted per prayer.
- Which worn slots Madness takes after the weapon, and whether it always takes four when slots allow. Settled by a
  Madness landing on a player wearing several items with free slots.
- The step off a player under him. The death seq 3147 and the 3-tick despawn (a recorded kill); the spawn tile and
  his facing (a recording of his respawn).

## 7. Needs from the engine

- A combat event (or run field) the achievement judges can read when an encounter takes a worn item off, for
  Hoarder.
