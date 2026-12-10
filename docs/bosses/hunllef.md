# Corrupted Hunllef (the Corrupted Gauntlet)

Module: `src/content/hunllef/` (`data.ts` numbers, `fight.ts` the fight, `hunllef.test.ts`).
Sources: `[W]` OSRS wiki Corrupted_Hunllef oldid 15404193 (fetched 2026-12-10); `[CACHE]` cache 2746;
`[REC]` `replays/bosses/OSRS-GauntletCorrupted.bin`, two full kills (transcript ticks 730 to 1042, Hunllef npc index
56497, and 1782 to 2152, index 39290; a bare tick is the first kill); `[REC3]` the corrupted kill at ticks 3200 to
3413 of `replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster.bin`. Rules that both Hunllefs share were also
counted over the crystalline kills of `replays/bosses/OSRS-GauntletNormal.bin` (two) and `OSRS-Yama-3285` (one), and
the 127 corrupted kills of `replays/community/bosses/OSRS-Gauntlet-1158-rev237-LeaguesVI.bin` where named (that
league's echo Hunllef has its own projectiles, so its attack order is not used). `UNVERIFIED` = nothing above
covers it. Every number in `data.ts` carries its source.

## 1. The room

- Map square 7768 (30,88), plane 1 [CACHE]. The open floor is the 12x12 square x 1970..1981, y 5682..5693; the walls
  around it block, the floor tiles (locs) do not (interact type 2) [CACHE collision dump].
- He wanders the room until the player steps in, so his tile differs per kill (REC (1972,5684) and (1975,5683),
  REC3 (1977,5684)); the sim stands him on (1972,5684). In the fight he stays put: no step in REC's first kill, one
  step in each of the other two (2032, 3264); the rule behind those steps is UNVERIFIED and not simulated.
- Player start (1976,5682), in front of him: the arrival tile of the south door (REC 730).
- Npcs [CACHE]: 9035 / 9036 / 9037 are one npc (894, 5x5, hp 1000, all levels 240) in three forms named by his
  protection prayer: melee, ranged, magic [REC: 9037 with headicon sprite 2 = magic, 9036 sprite 1 = ranged];
  9038 is the death form. The sim spawns the initial form and changes the overhead icon; the models are the same.

## 2. Stats [W]

1000 hp; Attack, Strength, Defence, Magic, Ranged 240; every defence bonus +20; attack, strength and ranged / magic
bonuses +90 / +112 (the sim reads +90 for the three accuracy rolls); attack speed 5; immune to poison.

## 3. Attacks [REC, REC3 unless noted]

| Thing | Value |
|---|---|
| First attack | 3 ticks after the player steps in (730 -> 733, REC3 3200 -> 3203; 1782 -> 1790 once) |
| Attack gap | 5 ticks, every slot of every kill |
| Order | ranged first [W]; four attacks, then magic for four, alternating |
| What counts toward the four | standard, prayer-disabling and tornado attacks; a stomp does not [W; REC3 3203, 3264] |
| Switch | the transition seq 8754 (to magic) / 8755 (to ranged) 2 ticks after the fourth attack (66 of 66), the first attack of the new style 3 ticks later |
| Attack seq | 8419 for both styles; projectile ranged 1712, magic 1708, disable 1714, start cycle 19, start height 214, end 124, slope 18 |
| Flight | end cycle = 39 + 5 x tiles from the centre of his 5x5 to the player, 252 of 252 projectiles over every kill (the count from his south-west tile misses 145); the hit lands ceil((end - 29) / 30) ticks after the attack (1 at 59, 2 at 64 to 74). From 8 tiles (3 ticks) it is extrapolated: UNVERIFIED |
| Impact | magic 1710 and disable 1716 on the player at height 124, starting when the projectile ends; ranged has none |
| Sounds | ranged 4161 (2) + 1965 (6), 87 of 87; magic 4154 (2) + 222 (6) and 223 at the projectile's end, 69 of 69; disable 4154 (2) + 134 (6) and 135 at the end, 20 of 20; special 4180 + 3752 (60) + 975 (65), 15 of 15; switch 6994; death 4167 (1042). Delays in cycles |
| Max hit by armour tier (full set) | none 68, tier 1 55, tier 2 45, tier 3 35; with the right protection prayer 16 / 13 / 10 / 8 [W] |
| Accuracy | a normal roll against the player's defence: UNVERIFIED (the wiki gives no figure) |
| Prayer-disabling attack | a magic-run attack, 27 of 127 magic-run attacks (none in a ranged run): a 21% chance per magic attack, twice in one run sometimes. It lands like any magic hit, then turns every prayer off and says "Your prayers have been disabled!". The flat chance as the rule is UNVERIFIED |
| Stomp | a player under his 5x5 is stomped instead of shot: seq 8420, "You're trampled beneath the Hunllef." and the synths 4180 + 3752 (60) on the attack tick, the splat 2 ticks later (REC3 and 1158: 25 of 26). Typeless 0..68 [W]; the recorded splats top out at 40 (25 hits on event worlds), so the 68 is the wiki's |

## 4. His protection prayer [W, REC]

He protects from melee, ranged or magic; a hit of that style does 0. Every sixth hit of another style counts,
a zero too, and the sixth makes that style his protection (REC 754: the player's sixth bow shot, form 9037 -> 9036;
778: the sixth staff shot back to 9037). The starting prayer varies between kills: the setup option picks one or
Random.

## 5. Tornadoes (npc 9039, seq 8423)

- The special attack (seq 8418, a counted attack) is the 10th attack in 5 of 6 kills (11 once), then 9 to 15
  attacks apart (16 gaps), and 22 of 22 were not the fourth of a run. How the game picks the gap is UNVERIFIED (the
  sim picks uniformly, and a due special that lands on a run's fourth waits one attack).
- They appear 3 ticks after the special seq (14 of 14), one in each of 2 / 3 / 4 different quarters of the room
  (36 of 36 specials, 1158 included), on a tile within 3 of that quarter's corner on each axis (97 of 105 tiles; the
  rest up to 5 in). The pick inside that box is UNVERIFIED.
- Count 2 / 3 / 4 by hp third (13 of 13).
- Each steps one tile a tick toward the player, diagonals allowed, from the tick after it appears; the last step is
  20 ticks after it appears and it is gone the tick after [W: 20 ticks]; 16 of 36 went one tick sooner, why is
  UNVERIFIED. A tornado that reaches the player's tile splats the tick after (2020, REC3 3271 / 3319 / 3373: 4 of the 5 contacts; the fifth, 3326, splatted on neither tick).
  Damage 15-30 / 15-25 / 10-20 / 7-15 by armour tier [W]; the roll inside is UNVERIFIED.

## 6. The floor [REC, REC3]

- Locs 36047 (crimson warning) and 36048 (orange), shape 22, on every tile of a pattern; the clear is the next
  pattern's start (the same tick). Area sound 1315, range 16, at the room's centre tile (1976,5688) when a pattern
  appears and when it turns orange (104 of 104).
- Warning ticks 7 / 5 / 3 by hp third (65 patterns), the kill's first pattern 8 (3 of 3; the crystalline kills'
  first is one longer too). Orange ticks 14 / 10 / 6 by the stage of each tick: it ends once it has lasted the
  current stage's length, so a third crossed while it is orange shortens it (864, 956, 3250 ended at +10, +6, +10).
  The first pattern starts 7 ticks after the player steps in (737, 1789, 3207), 4 after an on-time first attack.
- Thirds: stage 0 above 2/3 hp, stage 1 above 1/3, stage 2 below.
- Shapes (room coordinates), 93 of 93 warnings in their stage's pool: stage 0 only 6x6 squares (eight seen); stage 1
  the 3-row pair, the 4-column and 4-row edge bands, the 3-column pair and three of the squares; stage 2 four 4x4
  corners, four 4x4 inner blocks, the 2-wide frame, a centred 6x6, the corner 3x3s with a 4x4 centre. Whether the
  game has more shapes is UNVERIFIED.
- Damage on an orange tile: 10-20 each tick [W, "confirmation needed"]; the roll is UNVERIFIED. It reads the tile the
  player starts the tick on and never hurts on the first orange tick (0 of 3 players on it then, 5 of 5 later).

## 7. Death

Seq 8421 and synth 4167 on the death tick, the death form 9038 with seq 8422 three ticks later, the run is won four
ticks after the kill (REC 1042, 1045, 1046). The floor and tornadoes are cleared on the kill (in game the tornadoes
go the tick after).

## 8. Setups and items

- The four presets wear a Gauntlet armour tier (helm 23840 / 23841 / 23842, body 23843.., legs 23846.. by tier) with
  the tier's bow 23855.. in hand and staff 23852.. and halberd 23849.. in the pack, three Egniol potions (23884),
  paddlefish (23874) and corrupted paddlefish (25958). Stats are 99s; the wiki's entry floor is lower.
- The corrupted bow, staff and halberd are cache rows the engine already rules (`weapons.ts`); the paddlefish
  (heals 20 [W]), corrupted paddlefish and Egniol potion have no rows in `facts.ts` yet, so eating and drinking them
  does nothing until they do (engine follow-up).
- Bow shot: the engine's crystal-bow shot; staff: the corrupted staff spots 1722 / 1723 / 1724 (`weapons.ts`).

## 9. Not simulated

- The projectile's start tile: in game it leaves from the edge of his 5x5 facing the player, the sim's from his
  centre (the flight time is the same).
- His occasional in-fight step (section 1).
