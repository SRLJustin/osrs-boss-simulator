# Alchemical Hydra

Karuulm Slayer Dungeon, lower level. Code: `src/content/hydra/` (`data.ts` every number with its source, `fight.ts`,
`index.ts`, `hydra.test.ts`). Export: `hydraEncounter`, id `hydra`, lobby npc 8615 (size 6).

Source tags: R = our recording `replays/bosses/OSRS-AlchemicalHydra.bin` (rev 240, official world; three full kills,
t10-269, t311-566, t608-842), C = the cache (OpenRS2 `DEFAULT_CACHE_ID`; npc, seq, spotanim, loc defs; region 5536
collision), W = the OSRS wiki (Alchemical Hydra, Alchemical Hydra/Strategies). UNVERIFIED = neither the wiki nor our
recording shows it (a value from a second capture set that was not re-read here, or a guess); each is marked in
`data.ts`.

## 1. The room and the npcs

- Map square 5536 (x 1344-1407, y 10240-10303); the chamber is x 1357-1377, y 10256-10279 (C collision). The fight
  is an instance copy of it; the recording's coordinates are the same world coordinates.
- Boss spawn (SW tile of its 6x6) (1364, 10265), R t10 / t311 / t608. Player placed at (1356, 10259) (UNVERIFIED
  exact tile).
- One npc type a form (C, R): 8615 serpentine, 8619 electric, 8620 flame, 8621 enraged; transitions 8616 / 8617 /
  8618 (the form losing a head, no stand seq of their own); 8622 what is left of it after its death. The gameval
  numbers do not follow the phases (8619 is the electric form, 8621 the enraged one). Stats (C, W): 1100 hp, 100 /
  100 / 100, ranged and magic 260, +45 ranged and magic attack, defence stab 75, slash 150, crush 150, magic 150,
  ranged 45. Level 426, size 6.
- The sim despawns the old npc and spawns the next form's on every form change (a seq of another skeleton on the
  old npc tears its model), carrying the hitpoints over. The player's attack on it ends; the next click needs a new
  target.
- Vents: locs 34568 red (1371, 10263), 34569 green (1371, 10272), 34570 blue (1362, 10272), shape 10, interact type 0
  (a player stands on them; C, R loc_anim tiles). The sim replaces each map loc with a runtime loc so it can play
  `hydra_geyser` (8279) and `hydra_geyser_off` (8280).

## 2. Attacks

- Ranged and magic, every 6 ticks (W, R t20 / 26 / 32); the enraged form every 4 (W, R t203 / 207 / 211). A fresh
  boss with the player inside attacks the next tick (R t311 -> 312, t608 -> 609).
- Three basic attacks a style, then the other; the count carries over a form change (R t130 ranged, t141 / t147
  ranged, t153 magic). The enraged form switches style every attack and always opens with magic (R t203 after a
  magic t190, t512, t790: 3 of 3). The first style of a fight is random (W "it can start off with either"; R magic
  t20, ranged t312 / t609).
- The heads sway back 3 ticks after the third attack of a style (R t32 -> t35, t56 -> t59), seqs 9111-9113 (C), sound
  4106 range 15 delay 5. When a head falls on that tick the seq is cut but the sound still plays (R t648).
- A phase's fourth attack is its special (R t38 after t20 / 26 / 32), then every tenth (R t215 -> t255 enraged; t405
  then nine basics to t459, the head fell at t463 on the tenth). The enraged form's special is the poison, thrown
  with its ranged attack seq 8256 (R t215 / t255 / t524 / t802).
- Projectiles: spotanim 1662 magic, 1663 ranged, from a head on the side it faces (offset table UNVERIFIED, R t20 SE
  head (+5, +2)); start cycle 30, end `40 + 5 d` with d the Chebyshev distance from its SW tile (R t20: end 85); heads
  at height 120 and 140 falling to 64, progress 64 and 0 (R). Two heads in the serpentine form and for the electric
  form's magic, one otherwise (R t411 ranged one, t429 magic two, t147 one). The hit lands `floor(end / 30)` ticks
  after the attack (R: 102 of 103 attacks), at least 1.
- The protection prayer is read on the attack tick, not as the hit lands (R: 99 of 102 splats follow the prayer of the
  attack tick; 56 attacks had it switched in flight: t20 off at the attack, on at the landing, 15 landed; t32 on at
  the attack, off at the landing, both 0).
- Each basic attack sends one impact sound to the player's tile: 4083 magic, 4120 ranged, range 1, delay = the flight
  end (R t20 delay 85, t56 delay 75; 51 and 52 of them).
- Max hit (W infobox): serpentine 17 x 2 both styles; electric ranged 35, magic 17 x 2; flame 35 both; enraged 55
  both. Empowered: 17 -> 26, 35 -> 52, 55 stays. R cannot show the empowered values (every empowered attack was
  prayed).
- It walks while the player is more than 4 tiles from its footprint (R, three kills: at 2-4 tiles off it stayed 477 of
  479 ticks, at 5 or more it walked 86 of 98). It attacks from up to 10 (UNVERIFIED).

## 3. Phases, shield and vents

- A head falls at 825, 550 and 275 hitpoints (W; R stage_N_death seqs 8237 / 8244 / 8251, then the spawn seqs 8238 /
  8245 / 8252). In the game the head falls on the tick of the crossing hit's splat and the next form comes 3 / 2 / 3
  ticks after it (R: t97 -> 100, t132 -> 134, t196 -> 199; t378 -> 381, t463 -> 465, t505 -> 508; t648 -> 651,
  t715 -> 717, t783 -> 786). The sim starts the change on the tick after the hit (no hook after the player's hits),
  then waits 2 / 1 / 2, so the new form comes on the recorded tick and the head-fall seq one tick late. An attack
  due on the crossing tick still goes out (R t378, t259). The new form first attacks 6 / 6 / 4 ticks after it
  spawns (R t100 -> 106, t381 -> 387, t651 -> 657; t465 -> 471, t717 -> 723; t199 -> 203, t508 -> 512, t786 -> 790).
  A click on the changing form is refused: "You cannot attack the Alchemical Hydra as it changes form!" (R t464).
- The first three forms take 75% less damage; "The Alchemical Hydra's defences partially absorb your attack!" comes
  with each of the player's attacks while shielded, a roll of 0 too (R t22 / 26 / 31 / 35 / 39; t25 lands a 0). The
  enraged form has no shield.
- The three vents erupt together every 8 ticks (R t26, 34, 42 ...: 105 eruptions, all on one 8-tick clock), sound 4078
  delay 38 range 10, off 5 ticks later (R t31, 39 ...). Two ticks after an eruption (R: all 27 messages) each vent
  under its footprint counts: the vent that beats its form removes the shield once ("The chemicals neutralise ...", R
  t44, t100, t148; roar 4076); any other vent, or any vent once the shield is down, empowers it, every eruption ("...
  empowering it further!", R t68 / 76 / 84 / 92 over green with the shield down; every vent empowers the enraged
  form, R t516-556). Red weakens green, green blue, blue red (W).

## 4. Specials

- Serpentine and enraged, poison (R t38): five projectiles (spotanim 1644, start 30, end 60 + 10 d from the launching
  head, R 27 of 27; 160 high serpentine, 140 enraged, to 124) at the player's tile and four random floor tiles within
  4 (UNVERIFIED spread); one while the flame phase's fires still stand when enraged (UNVERIFIED, see 7). Each blob
  lands `floor(end / 30)` ticks on (R: 27 of 27 landing graphics, end 70 -> +2 ... 140 -> +4); the landing graphic and
  a 3x3 splash of 0-7 (W; R t217: 7 as it landed on the player, "You have been poisoned!") with player poison
  (severity 30 aimed, 20 other: R t248, 6 every 30 ticks, one less every 5 hits), then the pool a tick later for 13
  ticks of 2-7 poison hits (UNVERIFIED: R has no hit from standing in a pool).
- Electric, lightning (R t124): a ball from its magic head onto (1367, 10267) (start 30, end 40 + 5 d), 3 ticks later
  four currents, one to a random tile of each quadrant's 3x3 block in random order (R t127 / t408 / t678: 12 of 12
  inside; start 15 + 30 n, end 30 + 30 n, 255 high to the floor). Each shows a tick after its flight, steps a tile
  toward the player every tick for 12 ticks (R t679-693), hits up to 22 (W; R 18 and 10, the 8 floor UNVERIFIED), says
  "The electricity temporarily paralyzes you!" (R t417 / t419) and holds the player 3 ticks: walks on the hit tick and
  the next two are refused (R t419 hit, clicks t419-421 refused, first step t422).
- Flame, fire: it walks back to its start tile, turns solid (its 36 tiles blocked for 56 ticks, R t163 -> 219, t746
  -> 802; a player under it is pushed out), stuns the player a tick later ("The Alchemical Hydra temporarily stuns
  you.", R t164 / t495 / t747) for 7 ticks (R t164: clicks t166-170 refused, first step t171), breathes 3 and 6 ticks
  after it is solid (R t166 / t169) and throws the tracking fire 9 ticks after (R t172); it attacks again 12 ticks
  after that (R t184; W "roughly seven ticks").
  - Where it breathes follows the player's octant from its footprint, the clockwise one first. Off a corner: two
    straight walls 4 wide and 8 long, 45 cycles for the first row and 5 more a row (R t166 north x 1365-1368, then
    t169 west y 10266-10269, for a player north-west). Beside a side (within its rows or columns): two diagonal bands
    off the corners either side, each 8 steps of an L of 5 tiles, 45 cycles + 5 a step, clipped to the floor (R t497
    north-west then t500 south-west for a player west, the same tiles at t749 / t752). The other octants are the same
    rule turned (UNVERIFIED).
  - The tracking fire starts off the corner (diagonal) or on the side's fourth tile (side, R t503 / t755 (1363,
    10268)) and moves toward the player the same tick and the next: two tiles a tick while more than a tile off (60
    and 75 cycles), one otherwise, none on the player's tile (R t503-504, t755). It then stops (R t173, t504), unless
    a fire of the special scorches the player: then it chases them for 12 ticks (R t757 scorch, fires t758-769).
  - Travel spotanim 1667 (R t166: 30 to 45, height 140 to 0), fire spotanim 1668 (C seq 8187 lasts 1300 cycles; R a
    fire of t504 still burns at t541). A fire burns `floor(delay / 30)` ticks after it is thrown (R t755: delay 75
    scorches at t757). A fire that catches the player scorches up to 25 (W; R 14 and 20, the 9 floor UNVERIFIED),
    throws them a tile south-west (R t541 / t757, seq 1114 and "Yowch!") and burns 5 five times: "You continue to
    suffer from the burn." +5 / +10 / +15 / +20, "The burn clears up." +25, each hit a tick after its message (R t541:
    hits t547 ... t567). A form change ends the special; the fires already breathed stay (R t541 scorch in the
    enraged form).

## 5. Death

R t259 `hydra_stage_4_death` (8257), t262 `hydra_death` (8258) on npc 8622, npc deleted t269 (and t556 / 559 / 566,
t832 / 835 / 842). The sim plays the same for a kill before the enraged form with that form's head-fall seq
(UNVERIFIED), and wins 10 ticks after the kill.

## 6. Presets

Twisted bow (Masori (f), seeking dragon arrows, Zaryte crossbow with ruby bolts (e) in the quiver, blowpipe, divine
ranging potions) and Dragon hunter lance (Bandos, Bandos godsword, burning claws) from W Strategies. The guide's
cooked moonlight antelope is not in the item table: anglerfish stands in. The slayer helmet (i) only counts with
"On slayer task" on (the boss can only be fought on a task; the option stays off by default like every setup).

## 7. Not modelled / differences (UNVERIFIED)

- The enraged poison's single blob: the sim throws one while the fire special's grid stands (second capture set, 94 of
  98). R's four enraged throws fit it twice: t215 one and t255 five do, t524 five (grid up) and t802 one (the grid's
  last tick) do not. Not settled.
- Hazards (pools, currents, fires, burn) read the player's tile at the start of the tick (where the last tick left
  them) and hit that tick.
- Pool damage and life (2-7 for 13 ticks), the empowered damage (the wiki infobox's 26 / 52, not a growing bonus), the
  head offset table, the 10-tile reach and the side octants other than west are from the wiki or the second capture
  set, not R.
- A vent under it while it changes form also empowers it in the game (R t716); the sim skips vents during a change.
- The burn hitsplat type, player poison cures (antelope, antidotes), the Bandos godsword defence-drain interaction with
  the shield and the "The chemical burns you as it cascades over you." damage (cause unknown, not in R) are not
  modelled; the burn shows as a normal hitsplat.

## Needs from the engine

- A hook after the player's hits land (or an in-place form change that keeps the hits in flight), so the head can fall
  on the crossing hit's tick (R) instead of a tick later.
- An overhead text and a forced move for the player: the fire's throw shows "Yowch!" and slides the player over 29
  cycles (R t541 exactmove); the sim moves them at once with the seq only.
