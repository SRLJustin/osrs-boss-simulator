# Crystalline Hunllef (the Gauntlet)

Module: `src/content/crystalline-hunllef/` (`data.ts` numbers, `fight.ts` the fight, `crystalline-hunllef.test.ts`).
The Corrupted Hunllef (`hunllef`) is the same boss in the Corrupted Gauntlet; the wiki: "Both the Crystalline and
Corrupted Hunllef use the same mechanics".

Sources: `[W]` OSRS wiki Crystalline_Hunllef (fetched 2026-12-11); `[CACHE]` cache 2746 (npc, seq, spotanim and item
dumps); `[REC]` `replays/bosses/OSRS-GauntletNormal.bin`, two full kills (transcript ticks: boss start 521 and 1269,
deaths 775 and 1428; the recorder wore a tier 1 crystal body and legs, no helm = armour tier 0); `[REC-C]` the
Corrupted Hunllef recordings `replays/bosses/OSRS-GauntletCorrupted.bin` and
`replays/community/bosses/OSRS-Gauntlet-1158-rev237-LeaguesVI.bin`; `UNVERIFIED` = nothing above covers it.

## 1. The room

- Map square 7512 (29,88), plane 1. The floor is the 12x12 square x 1906..1917, y 5682..5693 [REC floor locs]; the
  room is the 16x16 square from (1904,5680), its doors 2 tiles wide in the middle of each side.
- He is added with his south-west tile on (1910,5686) [REC t9, t799], wanders the room until the player comes in, and
  then stands still (one step in about 300 fight ticks, REC t1299). The sim starts him on (1910,5686): the tile he
  has when the fight starts is UNVERIFIED (REC (1912,5688) and (1913,5685)).
- Player start (1911,5682), just through the south door, on the fight's first tick [REC t521, t1269 (1912,5682)].
- Npcs [CACHE]: 9021 / 9022 / 9023 are one npc (level 674, 5x5, hp 600, all levels 240, stand 8417, walk 8416) in three
  forms named by his protection prayer: melee, ranged, magic [REC transformations with headicon group 440 sprite
  0 / 1 / 2]. 9024 is the death form (REC: he turns into it with seq 8422); the sim keeps the fighting form.

## 2. Stats [W, CACHE]

600 hp; Attack, Strength, Defence, Magic, Ranged 240; every defence bonus +20; attack bonus +76 in melee, magic and
ranged (strength bonuses +64); attack speed 5; immune to poison and venom (not wired here: a shared table).

## 3. Attacks [REC unless noted]

| Thing | Value |
|---|---|
| First attack | 3 ticks after the fight's first tick (521 -> 524, 1269 -> 1272) |
| Attack gap | 5 ticks, 81 of 81 gaps over both kills |
| Order | ranged first (both kills open with four ranged projectiles) [W]; four attacks, then four magic, alternating |
| What counts toward the four | standard, prayer-disabling and tornado attacks; the switch seqs come every 20 ticks with the specials in (19 of 19); a stomp does not count [W] |
| Switch | seq 8754 (to magic) / 8755 (to ranged) 2 ticks after the fourth attack (19 of 19), sound 6994 |
| Attack seq | 8419 for both styles (76 of 76); projectile ranged 1711, magic 1707, disable 1713; start cycle 19, heights 214 -> 124, slope 18 |
| Flight | end cycle = 39 + 5 x tiles from the centre of his 5x5 to the projectile's target tile (76 of 76: 54 to 79); the hit lands ceil((end - 29) / 30) ticks after the attack (76 of 76: 1 tick at 54 / 59, 2 at 64 to 79) |
| Impact | magic 1709 and disable 1715 on the player at height 124 with delay = the end cycle; ranged has none |
| Sounds | ranged 4161 (delay 2) + 1965 (6), 38 of 38; magic 4154 (2) + 222 (6) + 223 at the end cycle, 31 of 31; disable 4154 (2) + 134 (6) + 135 at the end cycle, 7 of 7 |
| Max hit with the right protection prayer | 12 / 10 / 8 / 6 by armour tier none / 1 / 2 / 3 [W]; REC 75 prayed hits 0 to 9 at tier 0 (45 zeros) |
| Max hit unprayed | "50+" with no armour [W]; the sim uses 50 / 40 / 33 / 26 by tier: UNVERIFIED (one unprayed hit recorded, 10) |
| Accuracy | a normal roll against the player's defence: UNVERIFIED |
| Prayer-disabling attack | a magic-run attack, 7 of 38 magic-run attacks (559, 599, 639, 714, 1307, 1377, 1412), never in a ranged run. It still hits (0 to 3 recorded); every prayer turns off on the splat tick with "Your prayers have been disabled!" (7 of 7) |
| Stomp | a player under his 5x5 is hit instead of shot, seq 8420, typeless. No Crystalline stomp is recorded; REC-C: 22 of 22 splats 2 ticks after the seq, 0 to 40. The sim uses 0..40 landing at +2: UNVERIFIED for this form |

## 4. His protection prayer [W, REC]

He starts with one of the three (the sim's option, Random by default). Every sixth
off-prayer hit of the player, a zero too, makes that style his protection; hits of the protected style deal nothing
and do not count [W]. A change plays an area sound at his centre, range 16: 2676 melee, 2677 ranged, 2675 magic
[REC 4 / 3 / 6 changes].

## 5. Tornadoes (npc 9025, seq 8423)

| Thing | Value |
|---|---|
| Special | seq 8418, sounds 4180, 3752 (60), 975 (65), no projectile (7 of 7) |
| When | attack 10 of the fight counting specials (2 of 2), then 12, 9, 10, 9 and 15 attacks apart; the sim picks 9..15 (the pick UNVERIFIED). Recorded at run positions 2, 2, 3, 1, 2, 2, 1, never the fourth: the sim holds a due special to the next run |
| Spawn | 3 ticks after the seq (7 of 7) |
| Count | 1 above 2/3 hp, 2 above 1/3, 3 below (7 of 7) |
| Spawn tiles | all 16 recorded (14 distinct) within 3 tiles of a corner on both axes (room coords (10,1), (2,10), (1,2), (8,9), (11,9), (9,3), (9,10), (1,10), (2,3), (10,10), (0,9), (9,2), (0,2), (0,10)); the rule is UNVERIFIED |
| Movement | one tile a tick toward the player from the tick after the spawn, diagonals allowed; deleted 20 ticks after the spawn (14 of 14) and on his death tick |
| Hit | a tornado reaching the player's tile hits on the next tick (639 -> 640, 728 -> 729, 744 -> 745), each tornado on its own, gfx 1717 with the splat. Damage by tier: 10-20, 10-16, 7-13, 5-10 [W]; recorded 9 to 15 at tier 0 |

## 6. The floor [REC 25 patterns]

- Warning loc 36150, hit (orange) loc 36151, shape 22, rotation 0; 36149 is the plain tile they turn back to.
- First warning 7 ticks into the fight (528, 1276), 9 ticks long; later warnings 8 / 6 / 4 ticks by the hp stage when
  they start (above 2/3, above 1/3, below).
- The orange tiles clear on the first tick that is 2 x the warning length of the stage on that tick after they turned
  orange, and the next warning starts on that same tick: 16 / 12 / 8, cycles 24 / 18 / 12. A stage change while orange
  shortens it (609 -> 621, 681 -> 692, 1309 -> 1321, 1381 -> 1389). The stage counts that tick's hits on him: 25 of 25
  fit that way, 23 of 25 with the hp before them.
- An area sound 1315, range 16, at his south-west tile on every warning and every orange tick (25 + 25).
- Patterns (room coordinates, (0,0) = south-west floor tile): stage 0 6x6 squares at (0,0), (4,2), (2,4), (2,2),
  (0,6), (6,0); stage 1 the 4-wide east, south and north strips and the squares at (4,4), (2,4); stage 2 the 3x3
  corners + centre 4x4, the 2-wide ring, the 4x4 corners, the inset 4x4 corners and the centre square at (3,3). The
  sim's pools add the Corrupted recording's (4,4) square in stage 0 and its west strip and band pairs in stage 1.
  Whether the game has more is UNVERIFIED.
- Damage: recorded 15 and 9 on the 12th and 13th orange tick. The sim hurts a player standing on an orange tile on
  each orange tick but the first for 9..20: the range and the first damaging tick are UNVERIFIED.

## 7. Death [REC]

Seq 8421 and sound 4167 on the death tick (the lethal splat the same tick or one before), seq 8422 and the death form
3 ticks later, the completion messages 4 ticks after (the run is won), the npc gone 6 ticks after. Tornadoes are
deleted on the death tick.

## 8. Setups and items

Presets: full perfected, attuned and basic crystal armour, and perfected weapons with no armour; each carries the
bow (worn), staff and halberd of its tier, three Egniol potions (3), paddlefish and crystal paddlefish. Item ids and
bonuses are the cache's: crystal helm 23886-23888, body 23889-23891, legs 23892-23894, halberd 23895-23897, staff
23898-23900, bow 23901-23903, Egniol potion (3) 23884, paddlefish 23874, crystal paddlefish 25960.

## 9. UNVERIFIED

- His tile at the fight start (he wanders before it; the sim uses his spawn tile) and the player's walk-in.
- Unprayed max hits for tiers 1 to 3 (50 / 40 / 33 / 26; the wiki gives only "50+"); the accuracy roll.
- The stomp: max 40 and the 2-tick landing come from the Corrupted form.
- The special's gap pick inside 9..15; the tornado spawn tile rule; the tornado damage roll inside the wiki ranges.
- Floor damage range and its first damaging tick; whether more floor patterns exist.

## 10. Needs from the engine

None for the fight as built. The death form 9024 and his pre-fight wander are left out.
