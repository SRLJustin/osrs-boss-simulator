# Grotesque Guardians

Dusk and Dawn on the Slayer Tower roof, four phases. Code: `src/content/grotesque-guardians/` (`data.ts` numbers,
`fight.ts`, `grotesque-guardians.test.ts`). One Quick-start kill; the cutscene start, the bell and the hammer are out
of scope (see "Not modelled"). Tagged Unfinished: the UNVERIFIED list below still changes how the fight plays.

Sources:
- [R1863] `replays/community/bosses/OSRS-GrotesqueGuardians-1863-rev227-LeaguesV.bin`: 46 kills on a Leagues V world.
  The player is boosted (relic damage: a phase often ends inside one or two of the guardians' attacks), so kill length,
  player damage and how often the rarer attacks come are not comparable; tick offsets of forms, seqs, projectiles and
  map anims are.
- [R2189], [R2219]: `replays/community/bosses/OSRS-GrotesqueGuardians-2189-rev228-LeaguesV.bin` and `-2219-rev228-`
  beside it (the forcefield blind at R2189 t261, more P2s in R2219). More short recordings of the batch sit in the
  same folder; they were not read.
- The wiki: Grotesque_Guardians 15413265, Dusk 15352439, Dawn 15422957, Grotesque_Guardians/Strategies 15418471.
- The cache (`DEFAULT_CACHE_ID`): npc, seq and spotanim defs, map of region 6727.

No official-world recording of this boss is in the archive. Every tick offset below is "from the tick the named form
appears" unless said otherwise.

## 1. Roof

- Region 6727 (26 << 8 | 71), plane 0; plane 1 is the bridge terrain round it (drawn, `planes` [0, 1]). Walkable
  [MAP]: x 1689..1704, y 4567..4582 plus 4-tile bays north and south at x 1695..1698 and 1-tile bays west and east at
  y 4573..4576. Rocks, strikes, stone balls and spheres all land on the 16 x 16 square [R1863].
- Quick-start: Dusk (1689, 4573) and Dawn (1701, 4573), SW tiles [R1863 + R2189 + R2219: 56 of 56 adds]; the
  player stands at (1696..1698, 4580) after ringing [R1863, 5 of 5 read]. The sim starts on (1697, 4580).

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

Seqs [CACHE, R1863]: Dawn (framemap 1743) kick 7769, ranged 7770, stone ball 7771, lightning 7772, fly up 7773, fly down
7774, defend 7775, death 7776, crumble 7777. Dusk (framemap 1744) slash 7785 (P1 / P3), 7786 / 7788 (P2), 7800 (P4),
ranged 7801 (P4), forcefield 7802, defend 7794 (P4: his stand 7797), glide 2851, lightning 7792, lightning end 8758,
mourning 7795, prison spawn 7796, later prisons 7799, death 7803, crumble 7809.

## 3. Phase 1: Dawn

- Every attack 6 ticks apart for both, every phase [R1863: 45 P1, 85 P3, 102 P4 Dusk gaps of 6].
- Dawn attacks first on +3 [R1863 3 of 3 quick starts]. Her attacks: the ranged pair (7770), the kick in melee reach
  (7769, 15 slash [W]), the stone ball (7771). Only 4 P1 Dawn attacks are recorded (the boosted player), so the mix is
  UNVERIFIED: one in eight a stone ball, otherwise ranged, or 50/50 kick in reach.
- The ranged pair: two 1444 orbs at cycles 30 and 60 of the cast tick, one flight, heights 50 -> 31, each 0..9 [W],
  landing on cast + floor(end / 30) [R1863: 7770 hits on +1..+3]; Protect from Missiles blocks. A missed orb plays
  227 at its end + 6 [R1863: 227 delays 56..106 for ends 50..100]. Flight = 15 + 5 x distance is UNVERIFIED: the
  recorded flights run 15..55 with no clean law against the transcript's source tile.
- The stone ball: 1445 at a tile within 2 of the player (start 30, heights 50 -> 31), end 65..135 in steps of 10 (all
  eight seen in R1863 + R2189 + R2219, uniform UNVERIFIED), its shadow on the target at once - 1446 for a landing on
  +3, 1447 on +4, 1448 on +5 (27 of 27) - and 160 on the target at height 124, delay = end. It lands ceil(end / 30)
  ticks on: a player within one tile takes 0..15, 1312 and a 10-tick freeze UNVERIFIED.
- Dusk steps toward the player from +4 UNVERIFIED (his first slash came on +6..+9 [R1863 45 adds]) and slashes in
  melee reach; through Protect from Melee his slash still hits 0..20% of the max [W Dusk "Mechanics"].
- Dawn flies off at 55% (248): her head bar read 33..37 of 60 on the 47 flights [R1863] (W: "around 50%").

## 4. Phase 1 -> 2 and phase 2

- From Dawn's 7853 [R1863 47 of 47]: she walks two tiles west to (1699, 4573) (+0, +1), 7773 on +3, is removed on +5
  as Dusk takes 7882. Dusk keeps fighting in his wing form meanwhile. Her hp is kept for her return.
- Dusk P2: walks from the form tick; first attack on +5 (47 of 47); the second is the forcefield (46 of 47); the next
  attack 10..15 after it (mode 12) while the player is knocked away. Slash 7786 or sweep 7788 (89 / 41 in R1863): a
  coin flip UNVERIFIED. A later forcefield every 4th attack is UNVERIFIED: no recorded P2 lasted past the first one.
- The forcefield (7802) [R2189 t261..269; R1863 + R2219 hits]: a player within one tile of his footprint on +3 is
  blinded (7208), +4 knocked back (368, up to 6 tiles; direction rule UNVERIFIED), +6 lands (785), +8 takes 16..33
  (recorded 16..29; W max 33).
- Rocks from +11 [R1863 47 of 47], again every 15..25 ticks UNVERIFIED: 11 a volley on distinct roof tiles [R1863:
  636 rocks in 59 volleys, some drawn off-screen], 1435 from the target -1, -1, start 90..106, end 185 / 215 / 245 /
  275, heights 200 -> 2; shadow 1449 / 1889 / 1890 / 1938 by end with delay start - 90 (636 of 636); sound 1021 range
  4 at 170 / 200 / 230 / 255 by end. A rock lands floor(end / 30) on: a player within one tile takes 10..17 with 245
  and "You have been knocked out!" [16 hits, R1863 + R2219; every recorded rock hit came with the knock-out] and is
  stunned 10 ticks UNVERIFIED. The wiki's change log says only a direct hit stuns; the recordings never show a rock
  hit without 245, so the sim stuns in the whole 3x3.
- Standing under Dusk in P2 / P4 tramples for 30..40 [W Dusk]; that it lands on his attack slot is UNVERIFIED.

## 5. Phase 2 -> 3 and phase 3

- Dusk at 55% (head bar 32..40 of 60 on 47 [R1863]): he takes 7855 (6x6), glides to (1690, 4572) over 60 cycles
  (2851); Dawn is added as 7853 on (1699, 4573) with her kept hp (7774). Lightning on +4 (34 of 47; +5 / +6 the rest):
  Dusk 7792, Dawn 7772, 16 strikes - 8 of 1416, 8 of 1424, two of each at delays 0 / 30 / 60 / 90 - with 1471 range 6
  at delay + 60 [R1863: 188 of each delay]. Dusk 8758 on +13, both P3 forms on +15; Dusk stands on (1691, 4571) in P3
  [R1863 40 of 47].
- A strike hurts a player within one tile 5..9 a tick from its delay + 3 to + 7 ticks after the cast UNVERIFIED
  (W: 3x3, "up to 5-10 damage per tick").
- P3 Dusk: first attack on +5 (43 of 47), chases and slashes as in P1, takes nothing.
- Spheres on +5 (137 of 137 flights): three 1437 from Dawn's SW + (0, 1), start 30, end 45 + 10 per tile, heights
  50 -> 0; each sphere loc (31686..31688) lands ceil(end / 30) on. They grow every 10 ticks and a large one heals Dawn
  90 [W] 10 ticks after it grew (period UNVERIFIED). In the game the player clicks Absorb; the sim absorbs a sphere
  once the player stands on or next to it (UNVERIFIED stand-in).
- P3 Dawn: first attack on +17 (27 of 39; +11 9, +5 2, +23 1), then as in P1.

## 6. Phase 3 -> 4 and phase 4

- From Dawn's 7776 [R1863 46 of 46]: Dusk takes 7886 and faces her; +2 Dawn 7885 + 7777, Dusk 7795, 429 (range 15),
  1432 on Dawn's corners and 1433 on Dusk's (SW + 0 / 3 each way); +6 Dawn removed, Dusk one tile south-west into the
  6x6 7887 (7796); +10 the first prison pull; +21 Dusk 7888, first attack 5 later (46 of 46).
- The prison [R1863: 46 first prisons]: the player is pulled to a centre in x 1691..1701, y 4569..4579 (1157, held
  2 ticks UNVERIFIED); +2 the 5x5 ring burns (1434 on 15 tiles, one non-corner gap) and blocks; +6 the 3x3 cell burns
  (9 x 1434): a player in it takes 0..65 [W] (46 seen) and Dusk heals as much [W].
- Later prisons: 7799 on an attack slot, the pull 3 later, the next attack 15 after the pull, after 9 attacks for
  the second and 15 for the rest - all UNVERIFIED (no later prison in the recordings read).
- P4 style [W Dusk "Mechanics"]: he switches between melee (7800, 26) and ranged (7801, two orbs) 1 in 6 an attack, 1
  in 3 while the player prays against his current style; the first attack is the unprayed style 2 in 3 (neither
  prayer: 50/50 UNVERIFIED). Out of melee reach he uses ranged UNVERIFIED. [R1863] agrees with a sticky style: of 102
  same-form pairs, 77 kept the style. His orbs: the first a fixed 60% of 15 (9; 4 prayed), the second 0..(0..15)
  [W]; under Protect from Missiles the second is blocked UNVERIFIED.
- He does not walk in P4 UNVERIFIED.
- His death [R1863 46 of 46]: 7803, +3 7889 + 7809 and 429 at his SW + 3, removed 4 after that. The sim starts it
  on the hit that takes him to 0 (the game waits for the hammer).

## UNVERIFIED (open)

The P1 / P3 Dawn attack mix and the stone ball's odds, freeze and damage; the orb flight law; Dusk's first P1 step;
the P2 slash / sweep pick, later forcefields, the rock cadence and stun length, the knock-back direction; lightning
damage window; sphere growth period, heal timing and the absorb stand-in; prison hold, later prison cadence; P4 style
with no prayer, out-of-reach ranged, the second orb under prayer, no walking in P4; trample timing.

## Not modelled

- The cutscene start (7849 / 7850 on the statues, glide in +9..+13) and the bell; Quick-start only.
- The rock hammer: the game heals a guardian to 1 hp until the hammer finishes it; the sim treats the hit that takes
  Dawn (P3) or Dusk (P4) to 0 as the finish.
- The player's overhead "Arghhh!" on a pull and the blind screen overlay.

## Needs from the engine

- Player forced movement (exact move) for the forcefield knock-back and the prison pull: the sim snaps the player.
- Loc ops (an Absorb click on a sphere loc) and multilocs driven by a varbit (the sphere's three sizes): the sim
  shows each size as a re-sent spotanim and absorbs on reach.
- Player overhead text.

## Team scaling

Solo only; the game's fight is solo.
