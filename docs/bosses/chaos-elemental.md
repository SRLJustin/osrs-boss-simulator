# Chaos Elemental

Wilderness boss west of the Rogues' Castle (level 50+ Wilderness). Code: `src/content/chaos-elemental/` (`data.ts`
numbers, `fight.ts`, `index.ts`, `achievements.ts`, `chaos-elemental.test.ts`). Tagged Unfinished: Confusion is in
no recording and Madness cannot take items off yet (section 7).

Sources: two recordings, cited R3889 = `replays/community/misc/OSRS-Session-3889-rev235.bin` (ticks 25-63: he roams,
then 5 attacks at 42-60, one a Madness) and R3886 = `replays/community/combat/OSRS-TzhaarKet-3886-rev235.bin` (ticks
2552-2592: 5 attacks, one a Madness, while the player runs west); the OSRS wiki as fetched 2026-12-11
(Chaos_Elemental oldid 15346650, Chaos_Elemental/Strategies oldid 15417795; cited W); the default cache (npc def,
seq / spotanim names, map collision of regions 12861 / 13117).

## 1. Arena

- Regions 12861 and 13117, plane 0. Recorded tiles of his south-west corner span x 3236..3270, y 3912..3937, across
  the x 3264 square edge. Open ground with trees and rocks (collision dump in the test).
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
  player stood 16-17 away). A line of sight check is UNVERIFIED: R3889 t57 / t61 / t62 he stepped toward a player in
  range with trees between. A player under him makes him step to a free side (R3889 t54 / t55); the sim picks a
  random open side (UNVERIFIED).
- Choice [R]: 9 Discord, 2 Madness, 0 Confusion in 11 attacks; W (Changes, 8 February 2018): Confusion is used
  "less frequently than before". The sim's weights are UNVERIFIED: Discord 6, Madness 2, Confusion 1 of 9. Madness is
  never used with no free inventory slot [W Strategies]; a Discord comes instead.
- Discord [W]: Magic, Ranged or Melee (crush) damage, max 28, "magic damage most frequently" [W Strategies]. The sim
  rolls magic 2, ranged 1, melee 1 of 4 (UNVERIFIED), with an accuracy roll; the matching protection prayer blocks it.
  Largest recorded hit 25.
- Madness: no damage [W Strategies; R: no hitsplat on either landing, R3889 t64 and R3886 t2575]. On the landing tick
  the weapon goes into the inventory (both recordings: the bow to slot 0, no chat message); the wiki says up to four
  worn items, weapon first. The sim sends the attack but takes nothing off (section 7).
- Confusion [W]: teleports the player "somewhere nearby, away from it". UNVERIFIED in full: it lands like the others,
  rolls a Discord-style hit (0..28) and moves the player to a random free tile up to 6 tiles from his south-west
  tile, off his footprint, at the start of the landing tick.

## 4. Death

- 3147 on the death tick, gone 3 ticks later (UNVERIFIED); respawn 14 ticks [W]. The sim ends the run when he is gone.

## 5. Setup

- Presets (W Strategies, ranged under Protect from Magic): a Bow of Faerdhinen set with crystal armour and a full
  inventory (no Madness), and a rune crossbow in black d'hide with runite bolts and free slots. The guide's summer
  pies have no item row.
- Options: Madness (on), Confusion (on); a turned-off special is a Discord. Practice: back to the start, Madness next,
  Confusion next, heal him.
- Combat achievements: The Flincher (no damage from his attacks), Chaos Elemental Adept (10 kills), Veteran (25).
  Left out: Hoarder (no item unequipped), which needs Madness to take items off.

## 6. UNVERIFIED

- Confusion: how often, its damage, where it sends the player, its gfx timing and its sounds 344 / 346.
- The attack weights (6 / 2 / 1) and Discord's style weights (2 / 1 / 1).
- The line of sight rule and the step off a player under him.
- The death seq 3147 and the 3-tick despawn; the spawn tile and his facing (south).

## 7. Needs from the engine

- An unequip call on the encounter context (move up to four worn items, weapon first, to free inventory slots;
  nothing when the inventory is full) for Madness.
