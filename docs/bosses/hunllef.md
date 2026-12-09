# Corrupted Hunllef (the Corrupted Gauntlet)

Module: `src/content/hunllef/` (`data.ts` numbers, `fight.ts` the fight, `overlay.ts` assists, `hunllef.test.ts`).
Sources: `[W]` OSRS wiki Corrupted_Hunllef oldid 15404193 (fetched 2026-12-10); `[CACHE]` cache 2746;
`[REC]` `replays/bosses/OSRS-GauntletCorrupted.bin`, one full kill (transcript ticks 733 to 1042, the Hunllef
npc index 56497); `UNVERIFIED` = nothing above covers it. Every number in `data.ts` carries its source.

## 1. The room

- Map square 7768 (30,88), plane 1 [CACHE]. The open floor is the 12x12 square x 1970..1981, y 5682..5693; the walls
  around it block, the floor tiles (locs) do not (interact type 2) [CACHE collision dump].
- He stands still on the 5x5 with its south-west tile (1972,5684) for the whole fight [REC: no walk step from 733 to
  1042; he spawns at (1974,5686) and is placed there while the maze is run].
- Player start (1976,5682), in front of him: UNVERIFIED (the recording enters from the south door, 731).
- Npcs [CACHE]: 9035 / 9036 / 9037 are one npc (894, 5x5, hp 1000, all levels 240) in three forms named by his
  protection prayer: melee, ranged, magic [REC: 9037 with headicon sprite 2 = magic, 9036 sprite 1 = ranged].
  The sim spawns the initial form and changes the overhead icon; the models are the same.

## 2. Stats [W]

1000 hp; Attack, Strength, Defence, Magic, Ranged 240; every defence bonus +20; attack, strength and ranged / magic
bonuses +90 / +112 (the sim reads +90 for the three accuracy rolls); attack speed 5; immune to poison.

## 3. Attacks [REC unless noted]

| Thing | Value |
|---|---|
| Attack gap | 5 ticks (733, 738, 743, 748) |
| Order | ranged first [W]; four attacks, then magic for four, alternating |
| What counts toward the four | standard, prayer-disabling and tornado attacks; a stomp does not [W] |
| Switch | the transition seq 8754 (to magic) / 8755 (to ranged) 2 ticks after the fourth attack (748 -> 750), the first attack of the new style 3 ticks later (753) |
| Attack seq | 8419 for both styles; projectile ranged 1712, magic 1708, disable 1714, start height 214, end 124, slope 18 |
| Flight | end cycle = 39 + 5 x tiles from the centre of his 5x5 to the player (59 / 64 / 69 / 74 at 4 / 5 / 6 / 7); the hit lands ceil((end - 29) / 30) ticks after the attack (1 at 59, 2 at 64 to 74). From 8 tiles (3 ticks) it is extrapolated: UNVERIFIED |
| Impact | magic 1710 and disable 1716 on the player at height 124, starting when the projectile ends; ranged has none |
| Max hit by armour tier (full set) | none 68, tier 1 55, tier 2 45, tier 3 35; with the right protection prayer 16 / 13 / 10 / 8 [W] |
| Accuracy | a normal roll against the player's defence: UNVERIFIED (the wiki gives no figure) |
| Prayer-disabling attack | a magic attack, 7 of 28 recorded (758, 798, 843, 878, 913, 928, 1003): a 25% chance per magic attack, twice in one run once (913, 928). It lands like any magic hit, then turns every prayer off and says "Your prayers have been disabled!". The chance as a rule is UNVERIFIED |
| Stomp | a player under his 5x5 is hit instead of shot: typeless 0..68 [W], seq 8420 and the 1-tick landing UNVERIFIED |

## 4. His protection prayer [W, REC]

He protects from melee, ranged or magic; a hit of that style does 0. Every sixth hit of another style counts,
a zero too, and the sixth makes that style his protection (REC 754: the player's sixth bow shot, form 9037 -> 9036;
778: the sixth staff shot back to 9037). The starting prayer varies between kills (REC: magic, then ranged): the
setup option picks one or Random.

## 5. Tornadoes (npc 9039, seq 8423)

- The special attack (seq 8418, a counted attack) is at attack 11, 25, 35, 47, 61 of the recorded kill (gaps 14,
  10, 12, 14) and never the fourth of a run. The gap of 10 to 14 attacks is fitted to those five; how the game picks
  it is UNVERIFIED (the sim picks uniformly, and a due special that lands on a run's fourth waits one attack).
- They appear 3 ticks after the special seq (783 -> 786, 853 -> 856, 903 -> 906) in the corner 3x3 of the room
  (all 15 recorded tiles); the rule behind that is UNVERIFIED.
- Count 2, 2, 3, 4, 4 at about 87%, 75%, 54%, 32% and 5% hp (damage dealt so far read from the recorded hits):
  2 / 3 / 4 by hp third.
- Each steps one tile a tick toward the player, diagonals allowed, from the tick after it appears; the last step is
  20 ticks after it appears [W: 20 ticks]. Damage on the player's tile every tick: 15-30 / 15-25 / 10-20 / 7-15 by
  armour tier [W]; the roll inside is UNVERIFIED.

## 6. The floor [REC 40 patterns]

- Locs 36047 (crimson warning) and 36048 (orange), shape 22, on every tile of a pattern; the clear is the next
  pattern's start (the same tick).
- Warning ticks 7 / 5 / 3 by hp third (the kill's first pattern 8); orange ticks 14 / 10 / 6, read when the warning
  ends: a pattern that crosses a third mid-way takes the new length (REC 7:10 and 5:6 on the changes). A pattern
  starts 4 ticks after his first attack.
- Thirds: stage 0 above 2/3 hp, stage 1 above 1/3, stage 2 below.
- Shapes (room coordinates, the 17 distinct ones recorded): stage 0 six 6x6 squares; stage 1 the 3-row pair, the
  4-column and 4-row edge bands, the 3-column pair, a 4-row band and two of the squares; stage 2 four 4x4 corners,
  four 4x4 inner blocks, the 2-wide frame, a centred 6x6, the corner 3x3s with a 4x4 centre. Whether the game has
  more shapes than one kill showed is UNVERIFIED.
- Damage on an orange tile: 10-20 each tick [W, "confirmation needed"]; UNVERIFIED.

## 7. Death

Seq 8421 on the death tick, 8422 three ticks later, the run is won four ticks after the kill (REC 1042, 1045,
1046). The floor and tornadoes are cleared on the kill.

## 8. Setups and items

- The four presets wear a Gauntlet armour tier (helm 23840 / 23841 / 23842, body 23843.., legs 23846.. by tier) with
  the tier's bow 23855.. in hand and staff 23852.. and halberd 23849.. in the pack, three Egniol potions (23884),
  paddlefish (23874) and corrupted paddlefish (25958). Stats are 99s; the wiki's entry floor is lower.
- The corrupted bow, staff and halberd are cache rows the engine already rules (`weapons.ts`); the paddlefish
  (heals 20 [W]), corrupted paddlefish and Egniol potion have no rows in `facts.ts` yet, so eating and drinking them
  does nothing until they do (engine follow-up).
- Bow shot: the engine's crystal-bow shot; staff: the corrupted staff spots 1722 / 1723 / 1724 (`weapons.ts`).

## 9. Assists (`overlay.ts`)

Attack countdown at his feet; protection outline (green ranged, blue magic, red melee); floor tiles with the warning
counted to the tick they turn orange; tornado tiles; the engine's prayer helper from the queued hits; Attack tiles.
