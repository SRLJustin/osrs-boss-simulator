# Alchemical Hydra

Karuulm Slayer Dungeon, lower level. Code: `src/content/hydra/` (`data.ts` every number with its source, `fight.ts`,
`index.ts`, `hydra.test.ts`). Export: `hydraEncounter`, id `hydra`, lobby npc 8615 (size 6).

Source tags: R = our recording `replays/bosses/OSRS-AlchemicalHydra.bin` (rev 240, official world; one full kill and
the first two forms of a second), C = the cache (OpenRS2 `DEFAULT_CACHE_ID`; npc, seq, spotanim, loc defs; region
5536 collision), W = the OSRS wiki (Alchemical Hydra, Alchemical Hydra/Strategies). UNVERIFIED = neither the wiki nor
our recording shows it (a value from a second capture set that was not re-read here, or a guess); each is marked in
`data.ts`.

## 1. The room and the npcs

- Map square 5536 (x 1344-1407, y 10240-10303); the chamber is x 1357-1377, y 10256-10279 (C collision). The fight
  is an instance copy of it; the recording's coordinates are the same world coordinates.
- Boss spawn (SW tile of its 6x6) (1364, 10265), R t10. Player placed at (1356, 10259) (UNVERIFIED exact tile).
- One npc type a form (C, R): 8615 serpentine, 8619 electric, 8620 flame, 8621 enraged; transitions 8616 / 8617 /
  8618 (the form losing a head, no stand seq of their own); 8622 what is left of it after its death. The gameval
  numbers do not follow the phases (8619 is the electric form, 8621 the enraged one). Stats (C, W): 1100 hp, 100 /
  100 / 100, ranged and magic 260, +45 ranged and magic attack, defence stab 75, slash 150, crush 150, magic 150,
  ranged 45. Level 426, size 6.
- The sim despawns the old npc and spawns the next form's on every form change (a seq of another skeleton on the
  old npc tears its model), carrying the hitpoints over. The player's attack on it ends; the next click needs a new
  target (R t381-383: two ticks in the transition form).
- Vents: locs 34568 red (1371, 10263), 34569 green (1371, 10272), 34570 blue (1362, 10272), shape 10, interact type 0
  (a player stands on them; C, R loc_anim tiles). The sim replaces each map loc with a runtime loc so it can play
  `hydra_geyser` (8279) and `hydra_geyser_off` (8280).

## 2. Attacks

- Ranged and magic, every 6 ticks (W, R t20 / 26 / 32); the enraged form every 4 (W, R t203 / 207 / 211). First
  attack the tick after the fight starts (UNVERIFIED).
- Three basic attacks a style, then the other; the count carries over a form change (R t130 ranged, t141 / t147
  ranged, t153 magic). The enraged form switches style every attack, its first attack the opposite of the last used
  (W). The first style is random (W "it can start off with either").
- The heads sway back 3 ticks after the third attack of a style (R t32 -> t35, t56 -> t59), seqs 9111-9113 (C), sound
  4106.
- A phase's fourth attack is its special (R t38 after t20 / 26 / 32), then every tenth (UNVERIFIED: R never got past
  the second). The enraged form's special is the poison, thrown with its ranged attack seq 8256.
- Projectiles: spotanim 1662 magic, 1663 ranged, from a head on the side it faces (offset table UNVERIFIED, R t20 SE
  head (+5, +2)); start cycle 30, end `40 + 5 d` with d the Chebyshev distance from its SW tile (R t20: end 85); heads
  at height 120 and 140 falling to 64, progress 64 and 0 (R). The hit lands `floor(end / 30)` ticks after the attack
  (R t20 -> splats t22), at least 1; the prayer is read as it lands.
- Max hit (W infobox): serpentine 17 x 2 both styles; electric ranged 35, magic 17 x 2; flame 35 both; enraged 55
  both. Empowered: 17 -> 26, 35 -> 52, 55 stays.
- It walks while the player is more than 4 tiles from its footprint and attacks from up to 10 (UNVERIFIED).

## 3. Phases, shield and vents

- A head falls at 825, 550 and 275 hitpoints (W; R stage_N_death seqs 8237 / 8244 / 8251, then the spawn seqs 8238 /
  8245 / 8252). The next form arrives 2 / 1 / 2 ticks later (R t381 -> 383, t464 -> 466, t508 -> 510; the electric 1 is
  UNVERIFIED) and first attacks 6 / 6 / 4 ticks after (UNVERIFIED; R t134 spawn -> t141). A click on the changing
  form is refused: "You cannot attack the Alchemical Hydra as it changes form!" (R t464).
- The first three forms take 75% less damage ("The Alchemical Hydra's defences partially absorb your attack!", R
  every hit); the enraged form has no shield.
- The three vents erupt together every 8 ticks (R t26, 34, 42 ...), sound 4078 delay 38 range 10, off 5 ticks later
  (UNVERIFIED). Two ticks after an eruption (UNVERIFIED; R t26 -> message t44 fits a later eruption) each vent under
  its footprint counts: the vent that beats its form removes the shield once ("The chemicals neutralise ...", R t44,
  t100, t148; roar 4076); any other vent empowers it, every eruption ("... empowering it further!", R t68 ...). Red
  weakens green, green blue, blue red (W).

## 4. Specials

- Serpentine and enraged, poison (R t38): five projectiles (spotanim 1644, start 30, end 60 + 10 d, height 160 to 124)
  at the player's tile and four random floor tiles within 4 (UNVERIFIED spread); one while the flame phase's fires
  still stand when enraged (UNVERIFIED). They land 3 ticks on; the landing graphic and a 3x3 splash of 0-7 (W) with
  player poison (severity 30 aimed, 20 other: hits of 6 and 4 every 30 ticks), then the pool a tick later for 13 ticks
  of 2-7 poison hits (R pool hits 3-7; 13 is UNVERIFIED).
- Electric, lightning (R t124): a ball from its magic head onto (1367, 10267) (start 30, end 40 + 5 d), 3 ticks later
  four currents, one to a random tile of each quadrant's 3x3 block (R t127: start 15 + 30 n, end 30 + 30 n, 255 high
  to the floor; the blocks are UNVERIFIED). Each current steps a tile toward the player every tick, hits 8-17
  (UNVERIFIED; W up to 22), says "The electricity temporarily paralyzes you!" (R t417) and roots the player 3 ticks.
- Flame, fire: it walks back to its start tile, turns solid (its 36 tiles blocked for 56 ticks, a player under it is
  pushed out), stuns the player ("The Alchemical Hydra temporarily stuns you.", R t164; 7 ticks UNVERIFIED), breathes a
  wall 4 wide and 8 long out of each side of the player's diagonal 3 and 6 ticks on, then a fire down the diagonal
  that follows the player (9 ticks). Travel spotanim 1667 (R t166: 30 to 45, height 140 to 0), fire spotanim 1668
  (C seq 8187 lasts 1300 cycles). A fire that catches the player scorches 9-17 and burns 5 five times 5 ticks apart (W
  burn; the rest UNVERIFIED). It attacks again 12 ticks after the tracking fire (W "roughly seven ticks"; 12
  UNVERIFIED). A form change ends the special; the fires already breathed stay.

## 5. Death

R t259 `hydra_stage_4_death` (8257), t262 `hydra_death` (8258) on npc 8622, npc deleted t269. The sim plays the same
for a kill before the enraged form with that form's head-fall seq (UNVERIFIED), and wins 10 ticks after the kill.

## 6. Presets

Twisted bow (Masori (f), seeking dragon arrows, Zaryte crossbow with ruby bolts (e) in the quiver, blowpipe, divine
ranging potions) and Dragon hunter lance (Bandos, Bandos godsword, burning claws) from W Strategies. The guide's
cooked moonlight antelope is not in the item table: anglerfish stands in. The slayer helmet (i) only counts with
"On slayer task" on (the boss can only be fought on a task; the option stays off by default like every setup).

## 7. Not modelled / differences (UNVERIFIED)

- Hazards (pools, currents, fires, burn) read the player's tile at the start of the tick (where the last tick left
  them) and hit that tick: one tick later than a server that checks after the player's move. Not measured.
- The burn hitsplat type, player poison cures (antelope, antidotes), the Bandos godsword defence-drain interaction with
  the shield and the "The chemical burns you as it cascades over you." damage (cause unknown, not in R) are not
  modelled; the burn shows as a normal hitsplat.
- No assist overlays except the engine's prayer helper.
