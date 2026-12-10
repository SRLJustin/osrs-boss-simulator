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
`replays/bosses/OSRS-BrutusSafespot.bin` (4 kills fought round the troughs at 3243,3290 with a blowpipe, 99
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
  10 of 10 kills).
- Basic attack: crush, max 3 (W), every 5 ticks (W; R t235 / 240 / 245), landing on the swing tick. Protect from
  Melee blocks it (every R basic on a praying player is a 0). His first attack slot is 6 ticks after he appears
  (R t195 -> 201, t267 -> 273, t339 -> 345, t416 -> 422).
- Specials: the first comes on the third attack slot, after 2 basics (R 4 of 4 kills that lasted, RS t448 / 454 ->
  472); then after 4 to 5 basics (W; R t456-471 is 4, then the charge at t476). The first is random, then they
  alternate (W). His next attack slot is 8 ticks after a charge or after the last stomp (R t283 -> 291, t448 -> 456;
  RS t245 -> 253, t533 -> 541, t644 -> 652). Both ignore prayer and hit 15-19 (W; at 99 Hitpoints R / RS stomps hit
  17, 18, 19, 17, 19, 17 and charges 17, 18, 17, 17).
- Death: seq 13784 and "m-moo...", removed 4 ticks later (R t24 -> 28, t80 -> 84, t248 -> 252).

## 3. Stomp

- Seq 13785, *snorts*, synth 11213; lands 4 ticks later with 3589 on him and 3588 on each tile (R t211 -> 215,
  t219 -> 223, t227 -> 231). A set is three stomps 8 ticks apart (R t211 / 219 / 227, t355 / 363 / 371,
  t432 / 440 / 448; W "three times"); he can step between them (R t361).
- Side: the sign of the player's offset from his centre on each axis, read as he starts (16 of 16 stomps in R and
  RS). One axis zero: the 3 tiles along that side (R t215: 3261-3263,3290). Both non-zero: an L of the corner tile and
  the 2 tiles nearest it on each side (R t359 from 3259,3288 to the south-west: 3258,3287-3289, 3259,3287, 3260,3287).
  So a player orthogonally beside him but off his centre column gets the L (R t363).
- Tiles a loc blocks are left out (RS t330 / t346 / t357 / t476 / t487 / t516: the trough at 3243,3290-3291, the
  wheelbarrow, the plant at 3241,3289).
- RS t346 shows the order: he steps, then starts the stomp on the same tick.
- The hit reads the player's tile as the npcs act on the landing tick, i.e. where they stood after the tick before
  (R t231: a player who ran under him on t230 was hit).
- Under him: W says both specials also hit "adjacent tiles beneath Brutus" and that walking under him to his tail
  end avoids them; R t231 hit a player on his middle row. The sim hits every tile under him except the far row or
  column from the stomped side: UNVERIFIED which rows count.
- A later stomp of the set waits for the player to be within 2 tiles (RS t330 -> 346 -> 357 while he walks) and the
  set ends when they stay out 8 ticks past the gap (UNVERIFIED; RS t483 -> charge t504).

## 4. Charge

- Seq 13778, *growls*, synth 11210, facing the line; 4 ticks later an exact move over 60 cycles (R t283 -> 287,
  RS t303 -> 307, t504 -> 508, t533 -> 537, t644 -> 648). The hit lands that tick on a player anywhere in the swept
  rectangle (RS t307, t508, t537, t648; R t287 and t480 missed players who had left the line).
- Line: the axis of the larger offset from his centre to the player (7 of 7 charges are cardinal: W, W, W, N, S, S,
  S). A tie goes north / south: UNVERIFIED.
- Length: his centre ends 2 tiles past the player's tile, at least 5 tiles (RS t504 5, t533 7, t644 11, R t476 5
  exact; R t283 is 6 and RS t303 7, one longer than the rule: UNVERIFIED), at most 11 (the longest recorded); he
  stops at the first blocked step (RS t245: 3 tiles, stopped by the trough).
- W: he does not charge when that would run him into a wall (a player east of his spawn never sees one). The sim
  needs 3 free steps (the shortest recorded charge) and uses a stomp instead: UNVERIFIED threshold and fallback.

## 5. Safespot answers

- W: out of his reach for 15 ticks he exclaims *huff*; between the two food troughs at the south fence he can never
  reach you. RS: standing out of reach from t258 he huffs at t274 (16 ticks), turns into 15627 for 3 ticks and walks
  a step a tick round the trough (t274 -> 277), attacking on the last; from t287 he charges through the trough at t303
  (16 ticks; the charge passes the loc). RS t386 and t562 are huffs again.
- The sim: after 16 ticks out of reach with no step or attack he alternates *huff* + a real path (breadth-first over
  his 3x3 for 4 ticks, the huff tick included) and a charge that only walls stop, starting with the huff (RS t274 huff,
  t303 charge, t386 huff). The alternation is UNVERIFIED (one kill shows it; RS t504 / t562 do not settle it).
- W Changes 4 March 2026: he stomps when safespotted one tile away. The sim lets a due stomp start with the player
  up to 2 tiles out (RS t472: one tile out, after 7 ticks); a separate rule for it: UNVERIFIED.

## 6. UNVERIFIED

- Special damage below 99 Hitpoints: the sim scales 15-19 by Hitpoints level / 99 (W: "scale with the player's
  Hitpoints level"; "around 30-40% of their health" at low levels is not this rule).
- Which tiles under him a stomp hits (3.), the stomp set's give-up time (3.), a centre-tile player's stomp side
  (south).
- Charge length off by one in 2 of 7 charges, the tie axis, the 3-step threshold and the stomp fallback (4.).
- The huff / charge alternation and the 16-tick timer (W says 15) (5.).
- 4 or 5 basics between specials (W), one recorded gap of 4.
- Free-to-play preset levels.

## 7. Needs from the engine

- None to play the fight. The earth weakness and poison rows belong in `src/shared/npcstats.ts` (shared file, for the
  integrator).
