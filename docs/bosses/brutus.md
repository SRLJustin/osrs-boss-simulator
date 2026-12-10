# Brutus

Content module `src/content/brutus/` (export `brutusEncounter`, id `brutus`, lobby npc 15626, size 3, def scale 170).
Brutus is the free-to-play bull boss of the Lumbridge cow field, released 25 February 2026 with The Ides of Milk; the
fight is an instanced copy of the cow field. Arena: regions 12850 / 12851 (the pen) and 13106 / 13107 (the east fence
at x 3265), plane 0; the instance uses the field's own coordinates. Not part of a raid or dungeon; his hard mode,
Demonic Brutus (15628, clones 15629, prayer-sequence npc 15630), is a separate fight not built here. Every number
below is also in `data.ts` with its source.

Sources: **W** the OSRS wiki (Brutus oldid 15406730, Brutus/Strategies oldid 15403476), **C** the cache (OpenRS2
`DEFAULT_CACHE_ID`: npc / seq defs, regions 12850 / 12851 / 13106 / 13107 collision and locs), **R**
`replays/bosses/OSRS-Brutus.bin` (10 kills, rev 239, 99 Hitpoints, mostly melee from his north side), **RS**
`replays/bosses/OSRS-BrutusSafespot.bin` (3 kills, rev 241, fought round the troughs at 3243,3290 with a blowpipe, 99
Hitpoints). Ticks are the transcripts' tick numbers. UNVERIFIED = no source settles it.

## 1. Ids

| What | Id | Source |
|---|---|---|
| Brutus (fight form, level 30, 3x3, op Attack) | 15626 | C, W Monster ID, R |
| Brutus (routefind form after *huff*) | 15627 | C, RS t274 -> 277 |
| Pen idle form before the release | 15624 (multinpc 15626) | R t1, not used |
| Stand / walk | 13781 / 13782 | C |
| Spawn (30 cycles) | 13790 | R t195 |
| Basic attack | 13783 | R |
| Charge wind-up, *growls* | 13778 | R t283, RS t245 |
| Stomp, *snorts* | 13785 | R t211 |
| *huff* | 13780 | RS t274 |
| Death, "m-moo..." | 13784 | R t248 |
| Stomped tile / body impact | 3588 / 3589 | R t215 map_anim / spotanim |
| Synths: appear, charge, stomp | 11212, 11210, 11213 | R synth_sound |

All his seqs are framemap 1338, the stand seq's (C). Combat (C stats = W infobox): hp 58, attack 12, strength 25,
defence 10, magic 8, ranged 1; no attack bonuses; defence -7 stab / slash / crush / ranged, -3 magic; 25% weakness to
earth spells (W; the shared npc stats table carries weaknesses). Posed extent at his stand seq: radius 220, top 271
units (C, `standingExtent`).

## 2. The fight

- He appears on 3261,3287 (south-west tile) facing north as the player is put inside the gate on 3262,3294 (R t12,
  10 of 10 kills). He says "Moo" 5 ticks later (R 9 of 9 spawns that lived that long, RS t215 -> 220, t429 -> 434,
  t623 -> 628) and stands still until 6 ticks after he appears (first step R t18, RS t221, t435, t629).
- Basic attack: crush, max 3 (W), every 5 ticks (W; R t235 / 240 / 245), landing on the swing tick; he swings on the
  tick a step brings him into reach (RS t235, t652, t661). Protect from Melee blocks it (W; R's player prayed no
  protection: 27 of 27 basics were accuracy 0s on a high-defence player). His first attack slot is 6 ticks after he
  appears (R t195 -> 201, t267 -> 273, t339 -> 345, t416 -> 422).
- Specials, only in melee reach (all 9 rotation specials of R / RS): the first comes on the third attack slot, after 2
  basics (R 4 of 4 kills that lasted, RS t448 / 454 -> 472, t652 / 661 -> 666); then after 4 to 5 basics (W; R t456-471
  is 4, then the charge at t476; RS t253, 277, 282, 311 -> stomp t330 is 4, a safespot charge between not counted).
  The first is random, then they alternate (W). His next attack slot is 8 ticks after a charge or a stomp (R t283 ->
  291, t448 -> 456; RS t245 -> 253, t303 -> 311, t504 -> 512, t533 -> 541, t644 -> 652). Both ignore prayer and hit
  max 19 (W); at 99 Hitpoints every recorded special hit 17-19 (stomps 17, 18, 19, 17, 19, 17, charges 17, 18, 17,
  17; W's "15-19" would show a 15 or 16 in 10 rolls 99.4% of the time), so the sim rolls max - 2 .. max.
- He stands still from a special's cast until the tick after it lands, then moves (R t432 -> 438, t283 -> 289; RS
  t346 -> 352, t472 -> 478, t303 -> 309: each time the player stood out of reach during the wind-up).
- A player under him: he steps out one tile in a straight line (R t361, t369; the sim picks the direction at random).
- Death: seq 13784 and "m-moo...", removed 4 ticks later (R t24 -> 28, t80 -> 84, t248 -> 252).

## 3. Stomp

- Seq 13785 (sent with a 30-cycle delay, R 9 of 9), *snorts*, synth 11213; lands 4 ticks later with 3589 on him and
  3588 on each tile (R t211 -> 215, t219 -> 223, t227 -> 231). A set is three stomps 8 ticks apart (R t211 / 219 /
  227, t355 / 363 / 371, t432 / 440 / 448; W "three times"); he can step between them (R t361).
- Side: the sign of the player's offset from his centre on each axis, read as he starts (16 of 16 stomps in R and
  RS). One axis zero: the 3 tiles along that side (R t215: 3261-3263,3290). Both non-zero: an L of the corner tile and
  the 2 tiles nearest it on each side (R t359 from 3259,3288 to the south-west: 3258,3287-3289, 3259,3287, 3260,3287).
  So a player orthogonally beside him but off his centre column gets the L (R t363).
- Tiles a loc blocks are left out (RS t330 / t346 / t357 / t476 / t487 / t516: the trough at 3243,3290-3291, the
  wheelbarrow, the plant at 3241,3289).
- The first stomp of a set can start on the tick a step brings him into reach (RS t330, t666). A later one needs the
  player within 1 tile edge to edge, a diagonal corner or under him included, and starts before any step: RS t338-345
  the player stood 2 out behind the trough and he held, t346 cast with the player on a corner, t356 a step into reach
  and the cast on t357, t483 cast with the player under him. The set is never dropped: RS t472, t483, a safespot
  charge at t504, the third stomp at t512.
- The hit reads the player's tile as the npcs act on the landing tick, i.e. where they stood after the tick before
  (R t231: a player who ran under him on t230 was hit; R t375: one who left on t374 was not).
- Under him: W says both specials also hit "adjacent tiles beneath Brutus" and that walking under him to his tail
  end avoids them. R: hit on t231 (north stomp, middle row), t367 (north-west, his west column and middle row); no hit
  on t359 (south-west, his west column but his north row). The sim hits the tiles under him in the two rows (and
  round a corner also the two columns) nearest the stomped side; three samples, UNVERIFIED beyond them.

## 4. Charge

- Seq 13778 (sent with a 60-cycle delay, R 2 of 2), *growls*, synth 11210, facing the line; 4 ticks later an exact
  move over 60 cycles (R t283 -> 287,
  RS t303 -> 307, t504 -> 508, t533 -> 537, t644 -> 648). The hit lands that tick on a player anywhere in the swept
  rectangle (RS t307, t508, t537, t648; R t287 and t480 missed players who had left the line).
- Line: the axis of the larger offset from his centre to the player (7 of 7 charges are cardinal: W, W, W, N, S, S,
  S). A tie goes north / south: UNVERIFIED.
- Length: his centre ends 2 tiles past the player's tile, at least 5 tiles (RS t504 5, t533 7, t644 11, R t476 5
  exact; R t283 is 6 and RS t303 7, one longer than the rule: UNVERIFIED), at most 11 (the longest recorded).
- Every charge runs through scenery and stops at a wall (fence, blocked floor), ending off any blocked tile: RS t245
  ran toward the trough at 3243,3290 and ended 3 tiles in, just before it; R t283 / t476 ran past the loc at 3257,3289
  of the current map (R is rev 239, RS rev 241; whether that loc was there in 239 is not known); RS t303 / t504 /
  t644 passed troughs and a boulder.
- W: he does not charge when that would run him into a wall (a player east of his spawn never sees one). The sim
  needs 3 steps (the shortest recorded charge) and uses a stomp instead: UNVERIFIED threshold and fallback.

## 5. Safespot answers

- W: out of his reach for 15 ticks he exclaims *huff*; between the two food troughs at the south fence he can never
  reach you. RS: out of reach, he answers 21 ticks after his last attack (or his spawn), walking or not, 7 of 7:
  t253 -> 274, 282 -> 303, 365 -> 386, 483 -> 504, 512 -> 533, 541 -> 562, spawn 623 -> 644 (t366-376 and t518-532 he
  walked the whole time).
- The answer, 7 of 7: a charge when the player is ahead inside the strip his 3x3 sweeps and no wall stops the whole
  charge (t303, t504, t533, t644), else *huff* (t274, t386, t562; in the cache collision each of those lines meets the
  pen fence 2 tiles out, while each charge line is free for 9+ tiles). The huff turns him into 15627 for 3 ticks,
  walking a real path a step a tick, the huff tick included (t274 -> 277, breadth-first over his 3x3 in the sim), and
  he can attack on the tick he turns back (t277).
- W Changes 4 March 2026: he stomps when safespotted while the player is only one tile away. The sim starts a stomp
  set as the answer when the player is on a diagonal corner (distance 1 edge to edge, not in reach): UNVERIFIED which
  distance the update means (no recording).

## 6. UNVERIFIED

- Special damage below 99 Hitpoints: the sim scales the max 19 by Hitpoints level / 99 and rolls max - 2 .. max (W:
  "scale with the player's Hitpoints level"; "around 30-40% of their health" at low levels is not this rule). No
  recording below 99 Hitpoints.
- Which tiles under him a stomp hits beyond the three samples (3.), a centre-tile player's stomp side (south).
- Charge length off by one in 2 of 8 charges, the tie axis, the 3-step threshold and the stomp fallback (4.).
- The safespot stomp's distance (5.), the step-out direction (random).
- 4 or 5 basics between specials (W); both recorded complete gaps are 4.
- Free-to-play preset levels.

## 7. Needs from the engine

- None to play the fight. The earth weakness and poison rows belong in `src/shared/npcstats.ts` (shared file, for the
  integrator).
