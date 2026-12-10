# Venenatis and Spindel

Wilderness spider bosses, 4x4. Venenatis (level 464, 850 hitpoints) lives in the Silk Chasm, Spindel (level 302, 515
hitpoints) is her weaker variant in the Web Chasm with the same mechanics in a copy of the same room. One encounter,
id `venenatis`, with a boss chooser (option `venenatisBoss`). Module `src/content/venenatis/` (`data.ts` holds every
number with its source). Sources: **R** the recordings
`replays/community/bosses/OSRS-Venenatis-{3362,3363,3364,3366,3367,3368,3372,3376,3377,3382}-rev235-GridMaster.bin`
and `replays/community/slayer/OSRS-Venenatis-3383-rev235-GridMaster.bin` (102 Venenatis appearances, 100 kills in
3376 alone, and 21 Spindel appearances; a boosted event world, so the player's numbers are not normal, the boss's
are), **C** the cache (npc and seq defs, regions 13727 and 6580), **W** the OSRS wiki as fetched 2026-12-11
(Venenatis, Venenatis/Strategies, Spindel, Venenatis' Spiderling). **UNVERIFIED** = no source of ours confirms it.

## 1. Ids (C, R)

| What | Id |
|---|---|
| Venenatis / Spindel | npc 6610 / 11998, size 4, scale 190 |
| Venenatis' / Spindel's Spiderling | npc 12000 / 12001, size 1, level 12, 5 hitpoints |
| Boss stand / walk / spawn / death | seq 9986 / 9988 / 9993 / 9992 |
| Ranged / magic / melee | seq 9989 / 9990 / 9991, 60 cycles each, framemap 2106 (the stand's) |
| Spiderling stand / walk / attack / defend / death | seq 6247 / 6248 / 10039 / 10040 / 6251 |
| Ranged spit, impact | spotanim 2356, 2357 |
| Magic web, impact | spotanim 2358, 2359 |
| Sticky web projectile, landing | spotanim 2360, 2361 |
| Web pieces | loc 47084 centre, 47085 edge, 47086 corner, shape 10 |
| Web landing | area sound 6898, range 15 |

Attack sounds are the seqs' own frame sounds (range 15), played by the engine.

Lobby npc 6610: posed extent (stand seq, cylinder) radius 307, top 557; with the showcase seqs radius 357.
Showcase: 9989 ranged, 9990 magic, 9991 melee.

## 2. The lair (C, R)

Plane 2. Venenatis: region 13727, her spawn (south-west tile) (3421, 10202) in 102 of 103 appearances, the player
enters at (3422..3424, 10212..10213). Spindel: region 6580, spawn (1629, 11546) in 17 of 22, entry (1630..1632,
11555..11557). The two rooms are the same at the same offsets from the spawn: floor x -7..+11, y -7..+11, the
corner rows trimmed, a 5-wide corridor south (x 0..+4, y -17..-9).

## 3. Her attacks (W, R)

- One cycle of 16 attacks: 8 ranged then 8 magic, every attack counted, melee included. A player beside her (side
  tile) gets melee instead, at any index.
- Attack speed 4 ticks (658 of 794 gaps). First attack 7 ticks after she appears (Venenatis 100 of 102; Spindel 8 of
  19, 9 ticks in 11).
- Ranged and magic: projectile start 25, end 25 + 2 per tile (Chebyshev from her centre = south-west tile + 2),
  angle 14, progress 48, heights 150 -> 90 / 124 (485 of 485 casts). The hitsplat lands the tick after the cast;
  melee on the swing tick.
- Impact spot on the player with the cast, delay = the projectile's end cycle, only on a damaging roll: 2357 height
  30, 2359 height 90 (23 of 28 damaging unprayed casts, 0 of 60 without damage).
- Max hits 21 / 35 / 30 (Spindel 14 / 31 / 24) [W]; +2 per live spiderling; a protection prayer blocks fully with none
  alive (141 of 141 prayed hits were 0) and lets some through with spiderlings alive (2 alive: prayed melee splats up to 4).
- The prayer is read at the cast (sim: the roll at the cast so the impact spot can go with it). Recordings: 2 of 2
  casts whose prayer changed between cast and landing went with the cast tick's prayer.
- Range: casts recorded out to 16 tiles (Venenatis) and 26 (Spindel, player in the corridor); the sim uses 26 and line
  of sight.

## 4. Moves (R)

- With attacks 3, 7, 11 and 15 (172 of 181 runs started on such an attack's tick), on the attack's own tick.
- To a random south-west tile within (-6..+7, -7..+8) of her spawn (every recorded end tile; 77 distinct ends in 100
  Venenatis runs), 2 tiles a tick, the last step 1 tile on an odd path, on the naive path: diagonal first, then
  straight (183 of 188 runs).
- The next attack is not on the 4-tick clock: 2 ticks after a 1-tile last step, 3 after a 2-tile one = attack tick +
  2 + floor(path / 2) (145 of 147).

## 5. Spiderlings (W, R)

- Two with attack 0 of each cycle (116 of 116 Venenatis pairs on one tick; Spindel 34 pairs and 5 singles), each on a
  random tile in the room's west strip, x -6..-1 and y -7..+11 from her spawn (all but one spawn, spread evenly).
- First step the tick after (296 of 299), walking through her footprint. A bite (10039) every 4 ticks from a side
  tile, max 3 stab [W]; each bite drains 1 prayer and says "You feel yourself drained by the spiderling." whatever it
  rolls (the message on 725 of 1024 bite ticks; the game filters repeats).
- 5 hp, one hit kills; death seq 6251, removed 4 ticks later (293 of 298).
- When she goes (her death + 5) each live one plays its death seq (Venenatis 138 of 217 on that tick) and goes 4
  later.
- Defend seq 10040 plays as the player's attack flies at one (delay = its end cycle); the sim does not play it (they
  die to every hit).

## 6. Sticky web (W, R)

- With attack 10 (the 3rd magic attack), melee or not: projectile 2360 to the player's tile (start 0, end 120, angle
  30, progress 0, 150 -> 0) and map anim 2361 there at delay 120 (33 of 33).
- Lands 4 ticks after the cast (31 of 31) with area sound 6898 range 15; goes 39 ticks later (25 of 25 full webs).
- Footprint centred on the target tile: Venenatis radius 4 = a 7x7 sheet plus edge rows, 69 pieces (8 of 8 full
  webs); Spindel radius 3, 37 pieces (15 of 15). No piece on a tile off the floor.
- Centre and corner pieces hurt, edges do not (edge tiles: 1 of 107 ticks with a 3; centre / corner: 97 of 130): 3
  damage every tick from the tick after it lands to the tick it goes, by the tile the player ended the previous tick on
  (0 of 26 on the landing tick, 16 of 16 on the next); 3 prayer each [W]; the message "You feel yourself drained by
  the webs!" at most every 4 ticks.

## 7. Death (R)

Seq 9992, removed 5 ticks later (122 of 122); the fight is won then. Respawn 10 ticks after (80 of 101), not simulated.

## 8. UNVERIFIED

- The spiderlings counted for her max and leak are those alive before attack 0's pair comes.
- +2 max hit per live spiderling (the recorded maxima stay under it) and the leak's shape: 0..10% of her max per
  live spiderling (100% at 10).
- The cap of 10 live spiderlings.
- The move's end tile spread evenly over the box; the 20-try fallback (no move) if none fits.
- Her step off a player under her footprint (first open side, north, east, south, west).
- The webs go with her death (4 recorded webs went 3 to 21 ticks after landing).
- The 26-tile range limit.
- The accuracy rolls (the engine's npc formula; no unboosted recording to fit them).
- Team scaling (more than 10 players: moves and specials more often [W]): solo only.

## 9. Needs from the engine

- Run energy: the web also drains 10 run energy a tick [W]; the encounter API cannot change it.
- Elemental weakness (Venenatis 40%, Spindel 25% [W infobox]) and poison / venom immunity go in
  `src/shared/npcstats.ts` (integrator).
