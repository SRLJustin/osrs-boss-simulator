# Deranged archaeologist

World boss at the south end of the Tar Swamp, Fossil Island. Code: `src/content/deranged-archaeologist/` (`data.ts`
numbers, `fight.ts`, `index.ts`, `deranged-archaeologist.test.ts`). Sources: the recording
`replays/bosses/OSRS-DerangedArcheo` (rev 239, 546 ticks, 6 kills, a magic player with Protect from Missiles at range
1..6; cited as R t<tick>); four rev 227 recordings with him in them, `replays/community/bosses/OSRS-DerangedArchaeologist-80-rev227-LeaguesV`,
`replays/community/bosses/OSRS-DagannothKings-89-rev227-LeaguesV`, `replays/community/bosses/toa/OSRS-ToA-1751-rev227-LeaguesV`
and `replays/community/minigames/OSRS-FightCaves-83-rev227-LeaguesV` (120 specials, 942 throws, 50 deaths, a player who
often stood in the books; cited as L, one of them as L<number> t<tick>); the OSRS wiki (Deranged_archaeologist oldid 15392075, Deranged_archaeologist/Strategies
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
  client shows 425 instead of 3353, R t12, t15); human_death 836 [R t51]; 423 on every melee attack [L 5 of 5, e.g.
  L83 t140]. Def scale 140.
- Spotanims: 1259 the thrown book, 1260 the special's book, 157 an explosion (map anim, height 75, delay 2), 305 the book
  hitting the player (spotanim on the player at the book's end cycle) [R].
- Sounds (area): 2708 on every throw at him (range 8; 10 on the special and at the centre when it bursts), 360 the
  impact (range 1 at the player at the end cycle; range 5, delay 2 at each explosion) [R].

## 3. Attacks

- A throw every 3 ticks in every kill [R; W attack speed 3]. After he appears he attacks on the next tick [R t102 -> 103,
  190 -> 191, 292 -> 293, 381 -> 382, 476 -> 477]; the sim starts the fight with him attacking on tick 1.
- Book flight [R]: launch cycle 41, end 46 + 5 per tile (56 / 61 / 66 / 76 at 2 / 3 / 4 / 6 tiles), heights 163 -> 146,
  slope 15, progress 11. The hit lands 1 + floor((3 + d) / 6) ticks after the throw: t296 -> 297 at 2 tiles, t18 -> 20 at
  4, t12 -> 14 at 6. Max 25 [W]; Protect from Missiles blocks it (every prayed throw in R is a 0). The prayer counts
  at the throw: raised while the book flew it still hit (R t296 -> 297 for 8, L89 t25 -> 27 for 4).
- A missed roll sends no impact: the impact sound 360 (and spotanim 305, unless the player's own cast took the spot
  that tick) came with 850 of 942 throws [L] and 65 of 73 [R], prayed throws included; the sim sends both only on a
  hit roll.
- Shouts: one of six lines on every throw, at random (17 / 13 / 13 / 11 / 11 / 8 of 73 throws) [R]: "They came from
  the ground! They came from the ground!!!", "Time is running out! She will rise again!!!", "They're cheering! Why are
  they cheering?", "The plants! They're alive!", "Round and round and round and round!", "The doors won't stay closed
  forever!". "Learn to Read!" on the special, "Oh!" as he dies.
- Melee: next to him, diagonals included, every attack that is not the special is melee: 5 of 5 (3 diagonal, L83
  t140, t1494, L80 t579, L1751 t2786, t2827), and none of the 942 throws came with the player next to him [L]; seq
  423, the hit on the attack tick (5 of 5), 6..16 unprayed. Crush, max 25, Protect from Melee blocks it [W].
- He stood still for every recorded kill. Out of range or sight he walks to you (range UNVERIFIED, 10 in the sim).

## 4. Learn to Read! (11 casts in R, all alike)

- He shouts "Learn to Read!", plays 3353 and throws three books 1260 at once, launched at cycles 41 / 43 / 45 and
  landing at 120 / 122 / 124 whatever the distance (t103: 1 tile; t15: 6 tiles), slope 40, progress 11, heights
  163 -> 10. The first always lands on the player's tile at the throw (11 of 11).
- All three explode 4 ticks after the shout (map anim 157 on each tile, R t15 -> 19). On that tick the centre book bursts
  into two more books (start 0, end 120 / 122, heights 10 -> 10, source the centre tile) that explode 4 ticks later
  (t19 -> 23).
- Where the other books land (offsets from the centre, chebyshev, 474 books of 120 specials [L]): 1 tile 143, 2 tiles
  232, 3 tiles 69, 4 tiles 30, never further, never the centre (0 of 240 burst books); two books of one wave never shared
  a tile (0 of 240 waves), a burst book landed on a first-wave tile 15 times. The wiki: "typically a 5x5 area, on rare
  occasions 9x9". The sim: each book in a square of 2, 3 or 4 tiles each way, picked 306 / 93 / 75, which gives those
  rings; distinct within its wave, not the centre.
- Damage [W Strategies, Mod Ash]: up to 56 on the landing tile and up to 18 on the tiles next to it (diagonals too),
  through armour and protection prayers. [L, 47 of 47 impacts with a book in reach]: each book in reach is its own
  splat, on the explosion tick, from the tile the player ended the previous tick on (the tile after that tick's step
  breaks 12 of 47); splats seen 2..56 on the landing tile (56 at L1751 t2917), 1..18 next to it. Books still explode
  after he dies [W; R t48 -> 52, 56].
- Cadence: never within 9 attacks (27 ticks) of the last special: 68 gaps [L], 28 of them 9, none shorter; the sim
  keeps the wiki's 25-tick cooldown, which is the same at one attack per 3 ticks. Past it the special is 1 in 3 per
  attack, his first attack included: [W] "a 1/3 chance on each attack"; [L] 68 specials in the 184 attacks where one was
  allowed, 12 of 38 first attacks after he appeared.

## 5. Death

- 836 and "Oh!" on the death tick, gone 2 ticks later [R t51 -> 53, 139 -> 141, 241 -> 243, 330 -> 332, 425 -> 427,
  517 -> 519]; back 49 ticks after that on (3683, 3706). The sim ends the run when he is gone.

## 6. Setup

- Presets: the recorded magic set (virtus mask, Eye of Ayak, ancestral robes, Elidinis' ward, confliction gauntlets,
  avernic treads (max); an imbued god cape for the max cape and the guide's magus ring), a mid-level Trident of the
  swamp set from the guide's later picks, and a Bow of Faerdhinen set. All pray Protect from Missiles, the guide's advice.
- Options: Learn to Read! (on), Melee (on). Practice: back to the start, the special as his next attack, heal him.

## 7. UNVERIFIED

- His throwing range (10) and walking to the player past it (he never moved in a recorded fight).
- The explosion roll's shape (uniform 0..56 / 0..18, no accuracy roll); its maxima and tick are recorded.
- The spread rule (three squares by weight): fitted to the recorded rings, not a known rule.
- Protect from Melee on his melee (no prayed melee recorded).

## 8. Needs from the engine

None: the fight uses the encounter API as it is.
