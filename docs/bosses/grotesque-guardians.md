# Grotesque Guardians

Dusk and Dawn on the Slayer Tower roof, four phases. Code: `src/content/grotesque-guardians/` (`data.ts` numbers,
`fight.ts`, `grotesque-guardians.test.ts`). One Quick-start kill; the cutscene start, the bell and the hammer are out
of scope (see "Not modelled").

Sources:
- [R1863] `replays/community/bosses/OSRS-GrotesqueGuardians-1863-rev227-LeaguesV.bin`: 46 kills on a Leagues V world.
  The player is boosted (relic damage: a phase often ends inside one or two of the guardians' attacks), so kill length,
  player damage and how often the rarer attacks come are not comparable; tick offsets of forms, seqs, projectiles and
  map anims are.
- [RL] the 33 Leagues V recordings of the fight (rev 227 / 228, Dec 2024 - Jan 2025): the 17
  `replays/community/bosses/OSRS-GrotesqueGuardians-{1863, 2189, 2198, 2205..2211, 2214..2217, 2219, 2224, 2228}-*`,
  `replays/community/misc/OSRS-Session-{2190, 2191, 2193..2197, 2199..2202, 2222}-rev228-LeaguesV`,
  `replays/community/slayer/OSRS-Gargoyle-{2212, 2218}-rev228-LeaguesV`, `replays/community/_short/OSRS-Short-2192-*`
  and `replays/community/bosses/dt2/OSRS-Leviathan-100-rev227-LeaguesV`: 86 P2s and 54 kills. The rev 228 ones are
  slower fights: 2198, 2202 and 2205 hold P2s of 301, 342 and 825 ticks, 2191 / 2196 / 2197 long P1s, 2210 a P3 of 330
  ticks with four sphere volleys, 2215 / 2216 / 2217 P4s of 1000 / 312 / 172 ticks with every later prison. Leagues
  boosts the player, not the guardians: their damage numbers are used.
- Left out: the Leagues echo variant of the fight, which plays differently (two fights' guardians at once, a
  forcefield on every Dusk attack, Dawn's stone balls back to back, extra fire locs): `replays/community/minigames/
  OSRS-Inferno-1754-rev227-LeaguesV` (44 starts), most P2s of `_transcripts/poh/community_agility_BrimhavenArena_
  OSRS-Agility-BrimhavenArena-20241215T0211-rev227-Leagues` and `..._Other_OSRS-Agility-Other-20241226T1522-rev227-
  Leagues`, and the rev 237 Leagues VI `..._Other_OSRS-Agility-Other-20260419T2046 / 20260420T1207 / 20260420T2024`
  transcripts (their ids say `echo_gargboss`, `leagues_6_gargboss`). The normal P2s in the rev 227 transcripts
  (those two and `-20241201T2325`, `-20241202T1141`) agree with the index: 2 more gaps of 7 attacks between
  forcefields, the second attack the forcefield in 11 of 11.
- How the recordings were found: the replay index was searched for the guardians' npc ids (7849..7852, 7882, 7888
  as adds and form changes) - that gave the 34 files above, whatever their names - and each was read through its
  index rows; every `_transcripts/poh` transcript (3238) was grepped for the names (`Dusk`, `Dawn`, `gargboss_d`)
  and the ids 7851 / 7852 / 7888, and each hit confirmed by its npc add lines: the seven transcripts above.
- The wiki: Grotesque_Guardians 15413265 (incl. the change log), Dusk 15352439, Dawn 15422957,
  Grotesque_Guardians/Strategies 15418471.
- The cache (`DEFAULT_CACHE_ID`): npc, seq and spotanim defs, map of region 6727.

No official-world recording of this boss is in the archive. Every tick offset below is "from the tick the named form
appears" unless said otherwise.

## 1. Roof

- Region 6727 (26 << 8 | 71), plane 0; plane 1 is the bridge terrain round it (drawn, `planes` [0, 1]). Walkable
  [MAP]: x 1689..1704, y 4567..4582 plus 4-tile bays north and south at x 1695..1698 and 1-tile bays west and east at
  y 4573..4576. Rocks, strikes, stone balls and spheres all land on the 16 x 16 square [R1863].
- Quick-start: Dusk (1689, 4573) and Dawn (1701, 4573), SW tiles [RL: every add]; the player stands at (1696..1698,
  4580..4582) after ringing. The sim starts on (1697, 4580).

## 2. Npcs

| Form | id | size | level | stand / walk | attackable |
|---|---|---|---|---|---|
| Dusk P1 (wing) | 7851 | 4 | 248 | 7781 / 7782 | yes, takes nothing |
| Dawn P1 | 7852 | 4 | 228 | 7768 | yes |
| Dawn flying | 7853 | 4 | 228 | 7768 | no |
| Dusk gliding | 7855 | 6 | 248 | 7791 | no |
| Dusk P2 | 7882 | 4 | 248 | 7779 / 7780 | melee only |
| Dusk P3 (wing) | 7883 | 4 | 248 | 7781 / 7782 | yes, takes nothing |
| Dawn P3 | 7884 | 4 | 228 | 7768 | yes |
| Dawn crumbling | 7885 | 4 | 228 | - | no |
| Dusk as Dawn dies | 7886 | 4 | 248 | 7781 / 7782 | no |
| Dusk P4 spawn | 7887 | 6 | 328 | 7797 / 7798 | no |
| Dusk P4 | 7888 | 6 | 328 | 7797 / 7798 | melee only |
| Dusk crumbling | 7889 | 6 | 328 | - | no |

[CACHE]. Stats [CACHE] = [W]: Dusk 200 att / 140 str / 100 def / 140 rng / 140 mag, P4 300 / 250 / 150 / 250 / 250; Dawn
140 / 140 / 100 / 140 rng / 100 mag, +80 magic defence; 450 hp each, carried through every form. Every other bonus is
+0 [W]. Dawn is flying [W]: the engine refuses non-halberd melee. Dusk's wing forms answer a hit with "Dusk is
defending himself with his wing! He absorbs the attack.", his P2 / P4 forms a ranged or magic hit with "Dusk's stone
armour absorbs all magic and ranged based attacks." [R2219 t71] and take 0.

Seqs [CACHE, RL]: Dawn (framemap 1743) kick 7769, ranged 7770, stone ball and sphere volley 7771, lightning 7772, fly
up 7773, fly down 7774, defend 7775, death 7776, crumble 7777. Dusk (framemap 1744) slash 7785 (P1 / P3), 7786 / 7788
(P2), 7800 (P4), ranged 7801 (P4), forcefield 7802, defend 7794 (P4: his stand 7797), glide 2851, lightning 7792,
lightning end 8758, mourning 7795, prison spawn 7796, later prisons 7799, death 7803, crumble 7809.

## 3. Phase 1: Dawn

- Every attack 6 ticks apart for both, every phase [RL].
- Dawn attacks first on +3 [RL: 41 of 43 starts]. Her attacks: the ranged pair (7770), the kick in melee reach
  (7769, 15 slash [W]), the stone ball (7771). The stone ball is one attack in eight [RL: 85 of 701 Dawn attacks that
  were not sphere volleys; P1 71 of 568, P3 14 of 133]; otherwise ranged, or 50/50 the kick in reach [RL: P1 98
  kicks and 91 ranged attacks from reach, 2 kicks where the index's lagging player tile read out of reach].
- The ranged pair: two 1444 orbs at cycles 30 and 60 of the cast tick, one flight, heights 50 -> 31, landing on cast +
  floor(end / 30) [R1863: 7770 hits on +1..+3]. Flight by the gap from her footprint [RL: the modal flight of 600+
  orbs]: 0..2 -> 15, 3..4 -> 25, 5 -> 30, 6..7 -> 40, 8..9 -> 50, 10+ -> 60. Damage [RL + W Dusk "Mechanics"]: on an
  accuracy hit the first orb deals a fixed 8 (her commonest splat, 80 times; only Dusk's slashes on the same ticks
  go above it) and the second 0..8, then 0..that roll (recorded 1..7); Protect from Missiles blocks both (118 of 152
  prayed splats 0; 29 of 1, source UNVERIFIED). A missed orb plays 227 at its end +
  6 [R1863: 227 delays 56..106 for ends 50..100].
- The stone ball: 1445 at a tile within 2 of the player (start 30, heights 50 -> 31), end 65..135 in steps of 10 (all
  eight seen, uniform UNVERIFIED), its shadow on the target at once - 1446 for a landing on +3, 1447 on +4, 1448 on +5
  (27 of 27) - and 160 on the target at height 124, delay = end. It lands ceil(end / 30) ticks on: a player within one
  tile [RL: 17 of 17 balls within one trapped, 0 of 96 farther] takes 0..15 (recorded 0..13 in 17, W 15), 1312,
  "You have been trapped in stone!" and is frozen through +8 [RL: first step on +9 in 5 of 17 traps, later in most
  of the rest]. Sound 9959 at its end UNVERIFIED (not in the index rows read).
- Dusk steps from +3: five diagonal steps from (1689, 4573) to (1694, 4578), slashing the tick after he arrives in
  reach, on +8 [RL: 61 of 100 first slashes from (1694, 4578) on +8, 16 on +7]; reach is read before his step.
  Through Protect from Melee his slash still hits 0..20% of the max [W Dusk "Mechanics"].
- Dawn flies off at 55% (248): her head bar read 33..37 of 60 on the 47 flights [R1863] (W: "around 50%").

## 4. Phase 1 -> 2 and phase 2

- From Dawn's 7853 [R1863 47 of 47]: she walks two tiles west to (1699, 4573) (+0, +1), 7773 on +3, is removed on +5
  as Dusk takes 7882. Dusk keeps fighting in his wing form meanwhile. Her hp is kept for her return.
- Dusk P2: walks from the form tick; first attack on +5 [RL: 78 of 86], the second is the forcefield, then a
  forcefield after every 7 other attacks [RL: 25 of 25 gaps]. The next attack comes 10..17 after a forcefield [RL:
  78 of 81 gaps, 10 and 12 the commonest]; the sim lets him attack from +10 and walk from +12. Slash 7786 or sweep 7788
  (245 / 115 [RL]) from any side: a coin flip UNVERIFIED.
- The forcefield (7802) [RL: 42 blinds]: a player within one tile of his footprint on +3 is blinded (7208), +4
  knocked back (368 and an exact move of 9 cycles a tile from cycle 0, up to 6 tiles, stopped by the roof edge), +6
  lands (785), +8 takes 16..33 (recorded 17..30, W max 33). The knock goes away from his centre (SW + 2) along the
  axis the player is farther out on; a tie goes west over north and south over east [RL: 37 of 37 knocks]; the
  north / east tie is unrecorded (the sim picks north, UNVERIFIED).
- Rocks from +11 [RL: 82 of 82], again every 15..30 ticks [RL: 91 gaps; uniform UNVERIFIED]: 11 a volley on
  distinct roof tiles, 1435 from the target -1, -1, start 90..106, end 185 / 215 / 245 / 275, heights 200 -> 2; shadow
  1449 / 1889 / 1890 / 1938 by end with delay start - 90; sound 1021 range 4 at 170 / 200 / 230 / 255 by end. A rock
  lands floor(end / 30) on [RL: 37 of 46 standing players within one tile hit that tick]: a player within one tile
  takes 9..17 [RL: 45 hits]. Since 25 June 2025 only a direct hit stuns [W change log]: 245, "You have been knocked
  out!" and a stun through +10 [RL: first step on +11 in 14 of 45, later in 28]. The recordings predate the
  change: every 3x3 hit in them stunned.
- Standing under Dusk in P2 / P4 tramples [W Dusk]: 318 on him, "You get trampled under Dusk's massive body." and
  17..34 [RL: 19 tramples; W says 30..40]. It comes when he is due to act (his next attack tick - 1 or later), at
  most once a 6-tick cycle [RL 2200: 82, 88, 94; 2216: 283, 289], and his attack waits for the player to step out
  (1..4 ticks after in the recordings). He neither attacks nor steps while the player is under him.

## 5. Phase 2 -> 3 and phase 3

- Dusk at 55% (head bar 32..40 of 60 on 47 [R1863]): he takes 7855 (6x6), glides to (1690, 4572) over 60 cycles
  (2851); Dawn is added as 7853 on (1699, 4573) with her kept hp (7774). Lightning on +4 (34 of 47; +5 / +6 the rest):
  Dusk 7792, Dawn 7772, 16 strikes - 8 of 1416, 8 of 1424, two of each at delays 0 / 30 / 60 / 90 - with 1471 range 6
  at delay + 60 [R1863: 188 of each delay]. Dusk 8758 on +13, both P3 forms on +15; Dusk stands on (1691, 4571) in P3
  [R1863 40 of 47].
- A strike hurts a player within one tile (W: 3x3) 5..9 each tick from 3 + delay / 30 ticks after the cast through +9
  [RL: hits next to a strike of delay 0 from +3, 30 from +4, 60 from +5, 90 from +6, none from +10; 89 hits of 5..9].
- P3 Dusk: first attack on +5 (43 of 47 [R1863]), chases and slashes as in P1, takes nothing.
- Dawn's P3 clock starts on +5; slot 0, 16, 32... of it is the sphere volley (7771) [RL: on +5 in 7 rev 228 P3s,
  again on +101, +197 and +293 in 2209 / 2210], her next attack 6 later [RL: +11 in 7 of 7]. R1863 shows no volley
  seq and a first ranged attack on +17 (27 of 39) or +11 (9), three rev 228 P3s a first attack on +23: the sim
  follows the seven.
- A volley: three 1437 from her SW + (0, 1), start 30, end 45 + 10 per tile, heights 50 -> 0 [RL]; each sphere loc
  (31686..31688) lands ceil(end / 30) on. A sphere is small for 10 ticks, medium for 10, large for 10 [RL: the
  absorbed sphere's flight by age: 1437 at 5..9, 1439 at 11..19, 1441 at 21..25]; at age 30 it flies to Dawn (1441,
  start 0, heights 0 -> 50, 1442 on her at height 200 delay = end) and heals her 90 ceil(end / 30) ticks later [W; RL:
  8 of 8 at age 30, 90 each]. The heal flight's end has no clean law (75..165 over 8): the sim uses 15 + 15 x tiles
  from her SW, clamped to 75..165, UNVERIFIED.
- Absorb (loc op 1) [RL]: the player walks beside the sphere, "You absorb the energy sphere.", the sphere flies to
  them (its size's 1437 / 1439 / 1441, start 0, end 30, heights 0 -> 31) and 1438 / 1440 / 1442 plays on them at height
  124, delay 30. No damage since 14 July 2021 [W change log].

## 6. Phase 3 -> 4 and phase 4

- From Dawn's 7776 [R1863 46 of 46]: Dusk takes 7886 and faces her; +2 Dawn 7885 + 7777, Dusk 7795, 429 (range 15),
  1432 on Dawn's corners and 1433 on Dusk's (SW + 0 / 3 each way); +6 Dawn removed, Dusk one tile south-west into the
  6x6 7887 (7796); +10 the first prison pull; +21 Dusk 7888, first attack 5 later (46 of 46).
- The prison [RL: 62 pulls]: the player is pulled to a centre in x 1691..1701, y 4569..4579, at least 3 tiles out
  from his footprint (3..8 recorded): 1157 and an exact move of 59 cycles from cycle 0 (62 of 62), the shout "Arghhh!"
  (62 of 62), held through +2 (first step on +3 in 48 of 59); +2 the 5x5 ring burns (1434 on 15 tiles, one non-corner
  gap) and blocks; +6 the 3x3 cell burns (9 x 1434): a player in it takes 0..65 [W] (28..52 in 8 [RL]) and Dusk heals
  as much [W].
- Later prisons [RL: 8, in 2215 / 2216 / 2217]: 7799 on an attack slot, the pull 3 later (8 of 8), his next attack 15
  after the pull (6 of 8); the second after 8..10 attacks (8, 9 and 10 recorded), every later one after 15 (5 of 5).
  Tramples do not count.
- P4 style [W Dusk "Mechanics"]: he switches between melee (7800, 26) and ranged (7801, two orbs) 1 in 6 an attack, 1
  in 3 while the player prays against his current style; the first attack is the unprayed style 2 in 3 (neither
  prayer: 50/50 UNVERIFIED). Out of melee reach he uses ranged [RL: 66 of 66 attacks from 2+ tiles out; melee 78 of 78
  from reach] and walks toward the player [RL: 2215 / 2216 / 2217]. [RL] agrees with a sticky style (of 237 pairs,
  184 kept it).
- His orbs [RL + W Dusk "Mechanics" (Mod Ash)]: on an accuracy hit the first a fixed 13, under Protect from Missiles
  6 (31 and 20 such splats, the only first-orb values), the second 0..13 (0..6 prayed), then 0..that roll (recorded
  1..10 and 1..5). The wiki's "15 x 2" is the listed max. Flight 40 in his reach [RL: 102 of 121 first orbs], else Dawn's table.
- His death [R1863 46 of 46]: 7803, +3 7889 + 7809 and 429 at his SW + 3, removed 4 after that. The sim starts it
  on the hit that takes him to 0 (the game waits for the hammer).

## UNVERIFIED (open)

- The stone ball's end pick (uniform over the eight recorded ends) and its sound 9959: a recording with the area sound
  rows of a ball landing would settle it.
- The P2 slash / sweep pick (coin flip; the recordings show 70 / 30 with no side rule found): an official-world P2 with
  the player's tile per tick.
- The rock cadence's shape (uniform 15..30) and the forcefield knock's north / east tie: more long P2s.
- The heal flight's end law (15 + 15 x tiles, clamped): more unabsorbed spheres.
- P4's first style with neither prayer on (50/50): a P4 started unprayed in melee reach.
- The trample rule is fitted on 19 tramples (due tick - 1, once a cycle); damage 17..34 recorded against the wiki's
  30..40.

## Not modelled

- The cutscene start (7849 / 7850 on the statues, glide in +9..+13) and the bell; Quick-start only.
- The rock hammer: the game heals a guardian to 1 hp until the hammer finishes it; the sim treats the hit that takes
  Dawn (P3) or Dusk (P4) to 0 as the finish.
- The blind screen overlay of the forcefield.
- The 25 June 2025 changes besides the rock stun: Dusk's -1 flat armour and the earth weaknesses (the npc stats rows
  are shared), golembane weapons (27 August 2025).

## Needs from the engine

- Multilocs driven by a varbit: the sphere loc changes model by size in the game; the sim re-sends each size's spotanim
  on its tile instead.
- A screen overlay (the forcefield's blind).

## Team scaling

Solo only; the game's fight is solo.
