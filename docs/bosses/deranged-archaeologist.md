# Deranged archaeologist

World boss at the south end of the Tar Swamp, Fossil Island. Code: `src/content/deranged-archaeologist/` (`data.ts`
numbers, `fight.ts`, `index.ts`, `deranged-archaeologist.test.ts`). Sources: the recording
`replays/bosses/OSRS-DerangedArcheo` (rev 239, 546 ticks, 6 kills, a magic player with Protect from Missiles at range
1..6; cited as R t<tick>), the OSRS wiki (Deranged_archaeologist oldid 15392075, Deranged_archaeologist/Strategies
oldid 15394474), the default cache (npc def, seqs, map collision of regions 14649 / 14650).

## 1. Arena

- Region 14649 (57 << 8 | 57), plane 0; the decaying trunk the player climbs over to come in is at (3682, 3716) in region
  14650 [R t6: exactmove (3682, 3717) -> (3682, 3715)]. Both regions are drawn.
- Floor (collision dump): an irregular room about x 3676..3690, y 3701..3711, tar and rocks round it and a rock block
  at x 3685..3690, y 3709..3710. The fight's book tiles are limited to the box x 3672..3696, y 3697..3712 and to tiles
  with no full block; 55 of 55 recorded explosions landed on such tiles (2 on tiles with only wall flags).
- He reappears on (3683, 3706) after every death [R 5 of 5], facing north on his first spawn [R t1 "spawnangle=north"].
  The player starts on (3683, 3710), 4 tiles north of him, the side the trunk is on (the recorded player stood on
  x 3680..3683, y 3703..3710 between kills).

## 2. Npc

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Deranged archaeologist | 7806 | 1 | 276 | 200 | 280 / 160 / 280 / 320 / 1 | 3 | 25 ranged, 25 crush |

- Levels from the cache def = the wiki infobox. Bonuses [W]: attack +280, ranged +90, magic +0; defence stab +20,
  slash +20, crush +50, magic +300, ranged +300 (all three classes). One npc id the whole recording, no forms.
- Seqs: stand 3846, walk 819 [CACHE def]; book_chuck 3353 on throws and the special [R t18, t293]; human_unarmed_def 425
  when hit [R t15] (the server sends it delayed to the player's projectile, and on a tick he is hit and throws the
  client shows 425 instead of 3353, R t12, t15); human_death 836 [R t51]. Def scale 140.
- Spotanims: 1259 the thrown book, 1260 the special's book, 157 an explosion (map anim, height 75, delay 2), 305 the book
  hitting the player (spotanim on the player at the book's end cycle) [R].
- Sounds (area): 2708 on every throw at him (range 8; 10 on the special and at the centre when it bursts), 360 the
  impact (range 1 at the player at the end cycle; range 5, delay 2 at each explosion) [R].

## 3. Attacks

- A throw every 3 ticks in every kill [R; W attack speed 3]. After he appears he attacks on the next tick [R t102 -> 103,
  190 -> 191, 292 -> 293, 381 -> 382, 476 -> 477]; the sim starts the fight with him attacking on tick 1.
- Book flight [R]: launch cycle 41, end 46 + 5 per tile (56 / 61 / 66 / 76 at 2 / 3 / 4 / 6 tiles), heights 163 -> 146,
  slope 15, progress 11. The hit lands 1 + floor((3 + d) / 6) ticks after the throw: t296 -> 297 at 2 tiles, t18 -> 20 at
  4, t12 -> 14 at 6. Max 25 [W]; Protect from Missiles blocks it (every prayed throw in R is a 0).
- Shouts: one of six lines on every throw, at random (17 / 13 / 13 / 11 / 11 / 8 of 73 throws) [R]: "They came from
  the ground! They came from the ground!!!", "Time is running out! She will rise again!!!", "They're cheering! Why are
  they cheering?", "The plants! They're alive!", "Round and round and round and round!", "The doors won't stay closed
  forever!". "Learn to Read!" on the special, "Oh!" as he dies.
- Melee: only when the player is next to him, diagonals included [W Strategies], crush, max 25, Protect from Melee
  blocks it [W]. No recording has one.
- He stood still for every recorded kill. Out of range or sight he walks to you (range UNVERIFIED, 10 in the sim).

## 4. Learn to Read! (11 casts in R, all alike)

- He shouts "Learn to Read!", plays 3353 and throws three books 1260 at once, launched at cycles 41 / 43 / 45 and
  landing at 120 / 122 / 124 whatever the distance (t103: 1 tile; t15: 6 tiles), slope 40, progress 11, heights
  163 -> 10. The first always lands on the player's tile at the throw (11 of 11).
- All three explode 4 ticks after the shout (map anim 157 on each tile, R t15 -> 19). On that tick the centre book bursts
  into two more books (start 0, end 120 / 122, heights 10 -> 10, source the centre tile) that explode 4 ticks later
  (t19 -> 23).
- Where the other books land (offsets from the centre, 22 first-wave and 22 burst books): 37 of 44 within 2 tiles on each
  axis, the rest up to 3 (first wave) or 4 (burst); a burst book never landed on the centre and three times landed on a
  first-wave tile (t195, t222, t515). The wiki: "typically a 5x5 area, on rare occasions 9x9", two books of one wave never
  share a tile. The sim: each book 5x5 with chance 37 / 44, else 9x9, distinct within its wave, not the centre.
- Damage [W Strategies, Mod Ash]: up to 56 on the landing tile and up to 18 on the tiles next to it (diagonals too),
  ignoring armour and protection prayers; each book is its own hit. Books still explode after he dies [W]. The player's
  tile is the one they ended the previous tick on (the npc phase runs before the player moves). The recording has no
  explosion hit (the player always moved 2+ tiles off), so the hit roll (uniform 0..max) and its tick (the explosion
  tick) are UNVERIFIED.
- Cadence: [W] a 25-tick cooldown, then "a 1/3 chance on each attack", also possible as his first attack. The
  recording has 10 specials in the 16 attacks where one was allowed: the first attack after 4 of 5 respawns (t103, 191,
  293, 382; t477 threw a book and 480 was the special), the first throw past the cooldown, 27 ticks after the last, in
  4 (t191 -> 218, 293 -> 320, 382 -> 409, 480 -> 507), and t15 -> 48 after misses at 42 and 45; after t103 he threw
  books at 130, 133 and 136 until he died. The sim uses a 25-tick cooldown and a 10 / 16 chance per attack (the first
  kill's t12 throw is left out: the recording starts mid-fight).

## 5. Death

- 836 and "Oh!" on the death tick, gone 2 ticks later [R t51 -> 53, 139 -> 141, 241 -> 243, 330 -> 332, 425 -> 427,
  517 -> 519]; back 49 ticks after that on (3683, 3706). The sim ends the run when he is gone.

## 6. Setup

- Presets: the recorded magic set (virtus mask, Eye of Ayak, ancestral robes, Elidinis' ward, confliction gauntlets,
  avernic treads (max); an imbued god cape for the max cape and the guide's magus ring), a mid-level Trident of the
  swamp set from the guide's later picks, and a Bow of Faerdhinen set. All pray Protect from Missiles, the guide's advice.
- Options: Learn to Read! (on), Melee (on). Practice: back to the start, the special as his next attack, heal him.

## 7. UNVERIFIED

- Melee: seq 422 (human unarmed punch), the 1 in 2 chance of a punch over a throw when adjacent, its hit landing on the
  attack tick. Not in any recording.
- His throwing range (10) and walking to the player past it.
- The explosion hit: the roll (uniform 0..56 / 0..18, no accuracy roll) and that it lands on the explosion tick.
- The special's chance per attack (10 / 16 from the recorded chances, against the wiki's 1/3).
- The book spread: 5x5 with chance 37 / 44, else 9x9, uniform within it.

## 8. Needs from the engine

None: the fight uses the encounter API as it is.
