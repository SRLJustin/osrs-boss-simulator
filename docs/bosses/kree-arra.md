# Kree'arra

The Armadyl general's chamber, God Wars Dungeon. Code: `src/content/kree-arra/` (`data.ts` numbers, `fight.ts`,
`kree-arra.test.ts`). One kill: the room's respawn (150 ticks for her, bodyguards after) is out of scope.

Sources:
- [OFF] `replays/bosses/OSRS-Kree-arra.bin`: official world, 9 kills, Tumeken's shadow, the player in the south-west
  corner for most of them.
- [GM] `replays/community/bosses/gwd/OSRS-Kreearra-801-rev234-GridMaster.bin`: 80 kills (ticks 923..3084) on a Grid
  Master world. The player is boosted (relics: kills in ~25 ticks, a brew that is not used up, a teleport back into a
  fresh instance each kill), so kill length and player damage are not comparable; her and her bodyguards' attacks,
  timings, spawns and the knockback match [OFF] wherever both show them. Other players' copies of the room are visible
  there; only the npcs aimed at the local player are counted.
- The wiki (Kree'arra oldid 15410457, Kree'arra/Strategies 15428651, Flight_Kilisa 15408817, Wingman_Skree 15408819,
  Flockleader_Geerin 15408820), cache 2746 (npc and seq defs, map of region 11346).

## 1. Room

- Region 11346 (44 << 8 | 82), plane 2. Walkable floor x 2824..2842, y 5296..5308 (19 x 13), a plain rectangle
  [MAP: buildCollision of the region]. The door is on the south wall at (2839, 5295); a player entering stands on
  (2839, 5296) [OFF t353, GM 80 entries].
- Spawns (SW tiles), the same on every instance entry [GM 80 of 80, OFF t358]: Kree'arra (2832, 5302) facing south,
  Flight Kilisa (2833, 5297) south, Wingman Skree (2840, 5303) south, Flockleader Geerin (2828, 5299) west.
- Starts: Door (2839, 5296) and South-west corner (2824, 5296), the tile [OFF] held for 616 ticks.

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Kree'arra | 3162 | 5 | 580 | 255 | 300 / 200 / 260 / 380 / 200 | 3 | 69 ranged, 21 magic, 25 melee |
| Flight Kilisa | 3165 | 2 | 159 | 133 | 124 / 118 / 175 / 169 / 50 | 5 | 15 slash |
| Wingman Skree | 3163 | 2 | 143 | 121 | 80 / 50 / 160 / 100 / 150 | 5 | 16 magic |
| Flockleader Geerin | 3164 | 2 | 149 | 132 | 80 / 80 / 175 / 150 / 50 | 5 | 25 ranged |

Levels [CACHE] = the wiki. Kree'arra's bonuses [W]: attack +136 melee, +120 ranged, +0 magic; defence +180 stab / slash /
crush, +200 magic, +200 ranged. Skree +45 attack, Geerin +60 ranged; the bodyguards have no defence bonuses. The wiki's
melee max is 25 (infobox) or 26 (Strategies); 25 is used.

Seqs [CACHE, OFF]: Kree'arra stand 6976, walk 6977, wind attack 6980 (both tornadoes), claw 6981, defend 6978, death 6979.
Bodyguards stand 6952, walk 6953, defend 6958, death 6959; attacks Skree 6955 (cannon), Geerin 6956 (spear), Kilisa 6957
(sword). All of hers share framemap 1575, the bodyguards' 1574.
Spotanims: 1199 grey tornado (ranged), 1200 blue tornado (magic), 1194 Skree's cast (on him, delay 0), 1201 his bolt,
1195 its impact on the player (only when it hits), 1192 Geerin's spear.
Area sounds (range 10): 3870 on her attack (delay 20, her tile), 3873 at its landing (delay = flight end, her tile), 3851
Skree's cast, 2699 Geerin's throw.

## 3. Kree'arra's attacks

- Every 3 ticks [OFF 213 of 215 gaps, GM 233 of 233]. First attack 3 ticks after the player steps in [GM 80 of 80, OFF].
- Targeted by the player, she stays where she is and throws a tornado from anywhere in the room [OFF / GM: idle at edge
  distance 2..8 while attacking]: ranged (1199) or magic (1200) with equal chances (108 / 116 [OFF], 152 / 161 [GM];
  the next one repeats the last 50% of the time). Protect from Missiles blocks the ranged one: under it, [OFF] 1199
  landing ticks show 0 apart from bodyguard hits (15 or less), 1200 landing ticks hits up to 21. The magic one is "ranged magic" [W Strategies]: Protect from Magic blocks it and
  its accuracy rolls on ranged (`accuracyStyles: ['ranged']`).
- Flight [OFF 224, GM 313]: launch cycle 51, heights 172 -> 124, slope 15, progress 64, end = 68 + 8 x edge distance from
  her 5x5 (2 -> 84, 3 -> 92, 6 -> 116, 7 -> 124, 8 -> 132). The recorded source tile is her SW tile + (1, 1) or (2, 1);
  the sim launches from her SW tile with the recorded end cycle.
- Landing: the hit (and its prayer read) is on attack + floor(end / 30) - 2 ticks at distance 2, 3 at 3..6, 4 at 7..8
  [hit-count histograms per end cycle, OFF and GM].
- Not targeted (the player attacks a bodyguard or nothing), she flies to melee range and claws (6981), max 25, on the
  same 3-tick clock [W Kree'arra "Fight overview", Strategies "Chinchompas"]. Neither recording shows it (both players
  kept her targeted).
- She does not attack while the player stands under her [W Strategies, "go under Kree'arra after every attack"].

## 4. Knockback

- On the tick a tornado lands, the player may be moved one tile away from her (a 1-tile teleport) [OFF 1, GM 108].
- Direction: the sign of player - her centre per axis; the diagonal first, then x, then y. Recorded only on the south
  wall: west at (2829, 5296) with her to the north-east [OFF t362], east at (2839..2841, 5296) with her to the
  north-west [GM]; both are the x step after the walled diagonal.
- In a corner nothing moves [W Strategies]: [OFF] 219 landings in the south-west corner, [GM] 24 in the south-east one,
  none moved.
- Chance: 108 of 289 landings off a corner [GM] (43 / 47, 47 / 80, 18 / 54 at x 2839 / 2840 / 2841), 1 of 5 [OFF]; both
  styles alike. The sim uses 0.375 flat.

## 5. Bodyguards

- Each attacks every 5 ticks [OFF: Skree 239, Geerin 198, Kilisa 177 gaps of 5; GM the same]. Skree and Geerin first
  attack 6 ticks after the player steps in [GM 80 of 80]; Kilisa walks to melee range and swings (GM +9..12).
- Kilisa: melee (slash), lands on the attack tick.
- Skree: magic, cast 1194 on himself, bolt 1201 launch 31, heights 400 -> 124, slope 16, progress 64, end = 46 + 10 x
  Chebyshev distance from his SW tile to the player (4 -> 86 ... 10 -> 146) [OFF 249, GM 309].
- Geerin: ranged, spear 1192 launch 41, heights 250 -> 146, slope 15, progress 11, end = 46 + 5 x that distance
  (1 -> 51 ... 11 -> 101) [OFF 218, GM 730].
- Skree and Geerin attack from where they stand: recorded up to distance 10 and 11 [GM].
- They fly over each other and over her (the wiki stacks Kilisa with her for chinchompas), so they do not block npcs.

## 6. Death

Kree'arra is removed 4 ticks after her death seq (9 of 9 [OFF], 80 of 80 [GM]); a bodyguard 2 ticks after its own (27 of
27 [OFF]). The seqs are longer (426 / 167 cycles [CACHE]). Killing her wins the run with bodyguards still alive.

## 7. Options, practice, setups

Options: Start (Door / South-west corner), Bodyguards (on), Knockback (on). Practice: "Back to the start", the actions
"Heal Kree'arra" and "Knock back on the next tornado". Presets from Kree'arra/Strategies: Tumeken's shadow with ancestral
(the recommended magic setup) and Bow of Faerdhinen with Masori (the chinchompa setup's armour and its bow); items with no
effect here (keys, teleports, bones to peaches) are anglerfish. Unit tests carry only the hand item rows, so the shadow
preset's kill test uses another staff.

## 8. UNVERIFIED

- The knockback is a flat 0.375 chance per landing (fitted to [GM]); no rule tying it to the accuracy roll or the style
  was found. The axis order when the diagonal is walled is the recorded one; a push straight north or south is unrecorded.
- Her melee: when it starts (any tick she is not the player's target), that she does not throw tornadoes while flying
  in, its accuracy style (slash) and that it lands on the attack tick.
- Magic accuracy: the npc side of the roll uses her ranged level and bonus.
- Skree's and Geerin's hit tick uses her rule (floor(end / 30)); overlapping attacks hide it in the recordings.
- Skree and Geerin range (the sim: whole room with line of sight).
- She does not walk while targeted and does not roam before the fight; not attacking with the player under her.

## 9. Needs from the engine

- Flying: the player's melee (other than halberds and salamanders) cannot attack her or her bodyguards [W]. The sim lets
  melee hit.
- A hit-result hook: Skree's impact 1195 shows only when the bolt hits (else the splash 85); the fight cannot know the
  roll when it queues the projectile, so neither is drawn.
- Poison and venom immunity for Kree'arra (`immunePoison` in `src/shared/npcstats.ts` has no row for 3162) and the
  wiki's 30% magic weakness on all four.

The knockback needs nothing new: the game sends a 1-tile teleport, which `placePlayer` matches (it also clears the
player's route; unverified against the game).
