# The Hueycoatl, measured

Scope: the solo fight on the Darkfrost as `src/content/hueycoatl/` runs it: five body segments, the head, the
shielded head with its tail, and the head again with the broken tail still slamming.
Tags: [REC] measured from `replays/bosses/OSRS-Huey-Solo.bin` (one solo kill on an official world, transcript
`replays/_transcripts/poh/bosses_OSRS-Huey-Solo.txt`; the player enters at t15, the kill is t1141); [G] the solo kills in
`replays/community/bosses/OSRS-Hueycoatl-837-rev234-GridMaster.bin`, `-3399-rev235-GridMaster.bin` and
`-3400-rev235-GridMaster.bin` (those runs take less damage); [M] `replays/bosses/OSRS-Huey-Mass.bin`; [WIKI] OSRS wiki
`The Hueycoatl` (oldid 15383996) and `The Hueycoatl/Strategies` (oldid 15423972); [CACHE] OpenRS2 `DEFAULT_CACHE_ID`.
UNVERIFIED = no recording or wiki number. Ticks `tN` are [REC] ticks.

## 1. Npcs and stats

| id | what | size | stand | notes |
|---|---|---|---|---|
| 14009 | The Hueycoatl, the head [CACHE, REC] | 7 | 11668 | level 642, hp 2500; SW tile (1509, 3290), faces south, never turns |
| 14011 | the head shielded [CACHE, REC t466] | 7 | 11672 | extra shield model 54463 |
| 14012 | the head knocked out [CACHE, REC t1141] | 7 | 11680 | no ops |
| 14014 | Hueycoatl tail [CACHE, REC t466] | 5 | 11722 | hp 300 |
| 14015 | Hueycoatl tail (broken) [CACHE, REC t917] | 5 | 11722 | no ops |
| 14017 | Hueycoatl body [CACHE, REC t1] | 1 | none | hp 250; five of them |
| 14018 | Rubble [CACHE, REC t62] | 1 | none | a dead segment, no ops |

[WIKI] every part: attack 150, strength 50, defence 125, ranged 50, magic 50; aggressive +100 melee, +250 ranged, +200
magic; defence stab +100, slash +100, crush +0, magic +200, ranged +350 (all ammo); 60% earth weakness; immune to
poison, venom and freezes. The sim keeps the forms by despawning and spawning (no form-change command), carrying hp.

## 2. Arena

Map square 23,51 (region 5939), plane 0. The player enters at (1529, 3284) [REC t15]. The segments (npc tile -> coil
loc, shape 10) [REC t1, CACHE map]: (1530, 3276) -> 55243 at (1530, 3275) rot 1; (1524, 3277) -> 55243 at (1523, 3276)
rot 3; (1527, 3273) -> 55246 at (1527, 3271) rot 1; (1524, 3270) -> 55243 at (1523, 3269) rot 2; (1520, 3273) -> 55243
at (1519, 3273) rot 0. The path up is closed by loc 55206 at (1515, 3268) (3x6; its collision is the 3x2 gap
x 1515-1517, y 3270-3271 [CACHE]); 55207 is the same model with no collision. The tail's holes are map locs 55241 at
(1502, 3281) and (1520, 3281); the tail stands with its SW tile on (1502, 3281) or (1518, 3281).

## 3. The phases [REC]

1. Body: the segments take normal damage. Each death: the npc becomes Rubble, the coil plays 11687 (11688 diagonal),
   the barrier plays 11706, synth 9664; 3 ticks later the coil loc becomes the empty cave 55242 / 55245 (t62 -> t65).
   The fifth: the barrier plays 11700, synth 9602, message "The Hueycoatl shifts, opening a path up the mountain.",
   and 9 ticks later the barrier loc becomes 55207 (t250 -> t259).
2. Summit: the head takes damage. At half hp [WIKI "50% or less"] it plays 11676, becomes 14011, synth 9609, message
   "The Hueycoatl shields itself!", and the tail is added on the east side (t466).
3. Shielded: the head takes no damage (message "The Hueycoatl has protected itself and is immune to damage." on an
   attack). The tail's cycle (t466-917, the same in [G]): it jumps west the next tick with seq 11720 and an instant
   face to (1507, 3283) / (1513, 3283); it slams 2 ticks after each jump; it plays 11721 (ops off) 36 ticks after the
   first jump and 34 after the others, and jumps to the other hole 2 ticks later. [WIKI] hits on the tail are capped
   at 4 (9 with crush the player's highest attack bonus), a miss counts 1, and nothing lands while it moves.
4. Final: the tail dies (t917): seq 11723, form 14015, the head screeches (11677), synth 9678; the next tick "The
   Hueycoatl's shield falls!"; 3 ticks on the head plays 11678 and is 14009 again, synth 9655 (t920). The broken tail
   plays 11721 at +4 (t921), jumps back at +30 (t947), slams 2 ticks after each jump, goes down 6 ticks after it and
   jumps again every 24 (t947-1139).
5. The head at 0: knockout 11679, form 14012 (t1141). The sim ends the fight 3 ticks later (the seq's length).

## 4. Rain fire [REC, WIKI]

The head plays its attack seq and a spotanim on itself (slot 0): melee 11669 + 2968, ranged 11670 + 2971, magic 11671
+ 2974; shielded 11673 / 11674 / 11675 with the same spotanims. 4 ticks later (366 of 366 attacks, all recordings) a
feather falls from a tile beside the player: projanim 2969 / 2972 / 2975, start height 900, end 200, angle 80, flight
210 cycles in the body phase (t40) and 150 after (t278); the splash 2970 / 2973 / 2976 lands on the player (slot 2)
with the hit. The prayer is read on the landing tick (t147, t305, t365: clicked that tick, blocked). [WIKI] up to 14,
0-2 with the matching prayer ([REC, G, M] prayed splats 0-2 on 289 of 290). The start tile's offset from the player
was (-1, +1) 33 times, (+1, -1) 20, (0, +1) 16 of 69 (UNVERIFIED how it is picked; the sim draws one of the three).
Styles came up melee 21, ranged 24, magic 24 (t36-1139); the sim draws them evenly.

Cadence, anim to anim: body 20 (t36-236, 10 of 10), summit 18 (t274-452, 6 of 9; the others 22, 24, 24, UNVERIFIED
why), shielded 15 (t476-911, 29 of 29), final 12 (t926-1139; the first three 11). First at +21 from entry (t36), +24
after the path opens (t274), +10 after the shield (t476; [G] 8-13), +9 after the tail breaks (t926; UNVERIFIED, [G] 5-6).

## 5. Glowing symbols [REC, WIKI]

A symbol loc 55209 (random rotation) on each tile plus map anim 3001 with a 120-cycle delay, area sounds 9755, 9688,
9691, 9685, 9650 (delays 4, 56, 60, 64, 116, range 31) at (1525, 3274) in the body phase and (1512, 3283) after; 4
ticks later the locs go, area sound 9612, and a player who ended the third tick on a symbol takes a typeless hit (the
player was on a symbol at that point in 68 casts [REC, G, M] and was struck in 67; in [REC] nobody who had stepped
off was struck). [WIKI] "up to 16"; recorded 13-19 ([M] 14, 17, 19;
`replays/community/bosses/OSRS-Hueycoatl-3274-rev234-GridMaster.bin` 13-19 on 12 strikes), so the sim rolls 13-19.

Tiles: the player's own tile in every cast; a fixed set (body phase: (1519, 3271), (1522, 3272), (1524, 3274),
(1526, 3275), (1527, 3277), (1529, 3274) on 95% of 22 casts; summit: x 1507, 1510, 1513, 1516 by y 3281, 3284, 3287 on
100% of 82); and random extras: 7-10 in x 1518-1529, y 3270-3278 (body), 4-12 in x 1506-1517, y 3280-3289 (summit).
UNVERIFIED: the sim draws the extras uniformly over the floor tiles of those boxes.
Cadence: body 26 (t35-243), summit 26 (t273-455), shielded 36 (t484-916), final 24 (t934-1126); first at +20 from
entry, +23 after the path opens, +18 after the shield, +17 after the tail breaks (UNVERIFIED, [G] +5..9).

## 6. Tail slam [REC]

The slam's origin is the tail's tip: (1505, 3282) on the west, (1519, 3284) on the east. Every floor tile of the box
x 1504-1521, y 3274-3289 within 16 tiles (Manhattan) of the origin gets a map anim at 30 + 15 * d cycles (195 tiles
west, 190 east, t469 / t507: delays and tile set match that rule exactly), its id the direction from the origin
(2977 S, 2978 W, 2979 N, 2980 E, 2981 SE, 2982 SW, 2983 NW, 2984 NE; the origin takes the tail's own direction).
Area sound 9573 at the tail's tile and 9568 at (1504, 3290) every 15 cycles from 45 to 255 (recorded with 255 twice).
The hit: on tick 1 + floor(d / 2) after the slam, a player who ended the tick before on a wave tile at distance d is
hit, with impact map anim (direction + 16) on that tile (21 of 21 slams in [REC], 39 of 42 in [G], the other 3 on the
kill tick). So running through the wave toward the origin (two tiles a tick) dodges it, as [WIKI] advises.
[WIKI] 20-25 typeless; [REC] 21-25 on 11 hits ([G] 18-22).

## 7. Not modelled

- The seer and the three prayer pillars / braziers: [WIKI] a team of one or two cannot light them, so a solo fight
  ignores them.
- The respawn after the kill and the knock-back.
- The 60% earth weakness (poison immunity is in `src/shared/npcstats.ts`).

## 8. UNVERIFIED

- The head takes no damage in the body phase (nobody can reach it there).
- How the feather's start tile is picked; the melee feather rolls against stab defence.
- Summit rain 18 (three longer gaps unexplained); final rain 12 (the first three 11).
- Timings after the tail breaks (rain +9, symbols +17, first jump +30): one kill; [G] differs.
- The symbol extras' distribution.
- Lightning 13-19 against the wiki's "up to 16".
- The fight ends 3 ticks after the knockout.
- Speed achievements: "in 2:30" read as at most 250 ticks of the fight's clock.

## 9. Needs from the engine

- The player's attack bonuses (or the hit's melee type) in `modifyIncoming`: the tail's cap is 9 when crush is the
  player's highest attack bonus; the sim always caps at 4.
- An npc form change that keeps the npc (index, interaction, hits in flight): the head's shield and unshield and the
  tail's break despawn and respawn, losing the player's hits in flight.
- Turning an npc's ops off and on at runtime: the tail is clickable while in its hole; hits then do nothing instead.
- Earth weakness and venom apart from poison (`src/shared/npcstats.ts` 14009 / 14011 / 14014 / 14017 are poison immune).
