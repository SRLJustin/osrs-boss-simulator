# Vespula (Chambers of Xeric) - solo

Code: `src/content/vespula/` (export `vespulaEncounter`). Numbers live in `data.ts` with their source.

## 0. Sources

| recording | world | team | mode | room ticks |
|---|---|---|---|---|
| `replays/bosses/cox/OSRS-COX-CM.bin` | official | trio | Challenge Mode | 2920-3002 (recorder mostly outside) |
| `replays/bosses/cox/OSRS-COX-CM2.bin` | official | trio | Challenge Mode | 2649-2742 (recorder mostly outside) |
| `replays/bosses/cox/OSRS-COX-CM3.bin` | official | trio | Challenge Mode | 1736-1800 |
| `replays/bosses/cox/OSRS-COX-Solo.bin` | official | solo | normal | 1030-1098 |
| `replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin` | Grid Master | 4 | normal | 4521-4653 |
| `replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin` | Grid Master | solo | normal | 881-897 |
| `replays/community/bosses/OSRS-Yama-3389-rev235-GridMaster.bin` | Grid Master | | normal | 4335-4349 |
| agility session `OSRS-Agility-Other-20260209T1842-rev236` | official | | normal | 8931-8983 |
| agility session `OSRS-Agility-Other-20241218T0559-rev227` | official | | normal | 2521-2596 |
| agility session `OSRS-Agility-Other-20241219T1557-rev227-Leagues` | Leagues | | normal | 1723-1837, 5948-6080 |
| agility session `OSRS-Agility-Other-20241222T1454-rev227-Leagues` | Leagues | | normal | 2760-2850 |
| agility session `OSRS-Agility-Other-20241218T1552-rev227-Leagues` | Leagues | | normal | 1892-1983, 6928-6995 |
| agility session `OSRS-Agility-Other-20241216T0730-rev227-Leagues` | Leagues | | normal | 2714-2774, 9854-9917 |
| agility session `OSRS-Agility-Other-20241218T1438-rev227-Leagues` | Leagues | | normal | 3219-3317 |
| agility session `OSRS-Agility-Other-20241215T1033-rev227-Leagues` | Leagues | | normal | 1502-1548, 5759-5804 |

- The agility sessions are `replays/community/agility/Other/<name>.bin` recordings that run whole raids; "Leagues t..."
  below means the 20241219T1557 one, "T1438" the 20241218T1438 one.
- How they were found: an npc-line search of every transcript for ids 7530-7539 and the `raids_vespula` names (all
  revisions' id forms), plus the replay index for every file holding those npcs: 14 recordings, 18 rooms. The CM3,
  Solo and Grid Master transcripts put some npcs on wrong tiles (grubs on another room's plane): only their timings
  are used.
- Every recorded room is a portal rush: Vespula is enraged nearly the whole time. One ranged attack is recorded (T1438
  t3227); her landing and a soldier explosion are in none of the 18 rooms: those come from the wiki and the cache.
- Wiki: Vespula oldid 15387648, Abyssal_portal oldid 15363203, Vespine_soldier oldid 15315334, Lux_grub oldid
  15381302, Chambers_of_Xeric/Strategies (Vespula section).
- Ticks are transcript ticks. "n/N" = rule held on n of N recorded cases.

## 1. Room

- Two room templates exist: (3328..3359, 5280..5311, plane 2) at rotation 0 (CM files, 3389, the agility sessions)
  and (3264..3295, 5280..5311, plane 2), a mirrored layout (Solo, 820, 843). The sim uses the first: template region
  13394, plane 2, whose transcript coordinates are template coordinates as they stand.
- Floor (cache collision): corridor x 3337..3354, y 5288..5292; row 5293 open at x 3337..3343 in front of the portal;
  entrance corridor x 3341..3343 from y 5281; the medivaemia roots and the exit passage (3357,5295) to the east.
- Locs: portal pillars 30072 (4x4, map loc at 3339,5301); septic tendrils 30024 on (3343,5281) rot 0 and (3344,5281)
  rot 1 (CM t2923, CM2 t2657); boils 30070 on (3356,5295) shape 11 rot 1 and (3356,5296) (CM2 t2649).
- Roots: six map locs 30069 (empty); each fills with 30068 ("Pick") at start + 11..16, one by one in no fixed order
  (CM2 t2660-2665, Leagues t1734-1739, agility 20241218 t2532-2537: 18/18). Pick gives a medivaemia blossom (obj
  20892, not stackable; a full inventory gets the standard "not enough inventory space" line) and empties the root.
- Npcs: Vespula spawns flying at (3339,5288) (5/5 rooms on this template); grubs at (3336,5285), (3333,5289),
  (3336,5293), (3343,5293) (5/5); portal npc 7533 size 4 at (3339,5300) (its add line in 3389 t4335 and the agility
  sessions, 4/4; projectiles aim at its centre (3341,5302), CM2 30/30). The nearest floor tiles (3340..3341, 5293) are
  then 7 away, the wiki's "seven tiles".
- Player start (3342,5284), the entrance corridor (CM2 players walk in from 3343,5280).

## 2. Ids

| what | ids |
|---|---|
| Vespula | 7530 flying, 7531 enraged, 7532 walking (landed); size 5; one npc whose form changes (`[transformation]` on one index) |
| Abyssal portal | 7533, size 4 (the boss HUD shows the portal: Solo t1033 hpbar npc 7533) |
| Lux grub | 7534 healthy, 7535 sickly (Feed op 1), 7536 infected (Feed op 1), 7537 dead; size 3, hp 125 (cache) |
| Vespine soldier | 7538 flying, 7539 walking (stand 7449, walk 7461); size 3 |
| seqs | 7453 fly (flying stand), 7454 sting (enraged stand), 7455 ranged flying, 7456 defend flying, 7457 landing, 7452 takeoff, 7449 / 7448 walking stand / walk, 7450 ranged walking, 7458 / 7459 death walking / flying, 7460 hatch, 7461 soldier walk, 7462 soldier explode, 7463-7468 grub idles / death, 7500 portal closing |
| spotanims | 1364 her ranged (cache name "raids_vespula_poison", never recorded), 1365 hatch, 1366 portal drain, 1367 soldier heal, 1368 soldier explosion, 240 boil / book burst |
| sounds | 570 grub sting, 819 sting, 2885 drain lands, 808 soldier heal, 2744 portal closes, 1457 burst |
| obj | 20892 medivaemia blossom |

All of Vespula's and the soldiers' seqs share framemap 1670 (cache), so the form changes never tear the model.

## 3. Stats (wiki infobox, scaled for a solo player)

| | Normal | Challenge Mode |
|---|---|---|
| Vespula | hp 200, att/str/rng 150, def/mag 88 | hp 288, att/str/rng 225, def/mag 132 |
| Portal | hp 250, def/mag 176 | hp 370, def/mag 264 |
| Soldier | hp 100, att/str 150, def/mag 40, max 14 | hp 150, att/str 225, def/mag 60, max 20 |

- Bonuses are the same in both modes: Vespula magic defence +70, ranged +20 / +60 / +60; speed 3; max 14 ranged, 8
  stomp, 20 sting; poison 20; immune to poison and venom; Flying; 50% weakness to fire spells (the engine's npc stats
  row). Portal magic +60, ranged +140 / +140 / +110, also 50% weak to fire (infobox; see 9). Soldier magic +30, speed
  4, poison 15, Flying.
- The Solo room took 251 damage from full to the kill (t1039-1092) and its headbar steps fit the portal's 250.
- The CM files are trios (CM3 portal: 110 damage took 5/30 of its bar), so they cannot check the solo CM hp.
- Regeneration (wiki, Mod Ash): Vespula 1 hp per 10 ticks, the portal 1 per 45, grubs never.

## 4. Vespula

- Flying: not aggressive. Once the player hits her she answers with ranged every 3 ticks (wiki speed); a hit poisons
  for 20 (wiki), the engine's poison (antipoisons and sanfew cure it). Melee is refused while she flies or is enraged
  ("flying too high"), halberds excepted (wiki Changes, 6 August 2025).
- Ranged (T1438 t3227, the one recorded attack: the tick after a player's hit on her, between two grub stings): seq
  7455 with no delay, one projectile 1364 per player from her centre, start cycle 41, end 56 for a target 3 tiles from
  her footprint and 86 for one 5 away (the sim: 11 + 15 x distance), angle 10-12, progress 160, heights 75 -> 36 in
  that revision's quarter units (300 -> 144). The hit lands on the projectile's tick (UNVERIFIED: no splat of it on
  the recorder).
- Grub stings while she flies: she waits 2 ticks, flies one tile a tick along row 5288 to the grub's sting tile and
  stings 5 ticks in (11 of 11 rooms at +5, 820 +4): seq 7454 delayed 15 cycles, the grub infected the next tick with
  sound 570 (delay 15, range 8) at its centre. Sting tiles (her south-west x): 3336 for the three west grubs (CM2
  t2651-2654 and two agility rooms: 3 tiles west; Leagues t5950-5957), 3342 for the east one (Leagues t1725-1728, 3
  tiles east). From a sting tile she stings every other stingable grub in reach 2 ticks apart without moving
  (Leagues t5953 / 5955 / 5957, 20241218T1552 t1897 / 1899 / 1901, T1438 t3224 / 3226 / 3228: three west grubs
  each), so a sting tile's grubs come first; her next step waits 2 ticks after a sting too (T1438: sting t3228, step
  east toward the last grub t3230). Healthy and sickly grubs are stingable; every recorded flying sting infected a
  grub that was not yet infected.
- Enrage: the player's attack on the portal while she flies turns her enraged the next tick (Solo t1035 -> t1036).
  The enraged form lasts 20 ticks and flips back to flying (every flip in the 18 rooms); with the portal still under
  attack she enrages again the next tick (every flip). The sim re-enrages when the portal was attacked in the last 6
  ticks: every recorded flip had a portal hit within 3 ticks, so no recording bounds the window.
- Enraged: she flies back to her spawn tile (3339,5288) one tile a tick and holds it, wherever the players are (CM2
  t2656-2658 3336 -> 3339, then there to t2739; the agility rooms the same, Leagues t1730-1732 from 3342); her 5x5
  there covers the corridor in front of the portal. A player under her is stomped 2-8 typeless every tick (wiki;
  Solo: all 30 hits on the player while she was enraged read 2..8, in runs of consecutive ticks); a player in melee
  reach beside her is stung every 3 ticks (820: 38 of 39 sting seqs 3 apart; Leagues t1733-1805 every 3), the splat
  the next tick (5/5), 5-20 typeless (wiki), sound 819 at the target.
- Landing: from 20% hp each hit may land her (wiki Mechanics; chance UNVERIFIED, the sim 1/4), certain at 1 hp; she
  cannot die to damage (the portal's death ends the room; wiki: "the portal must be destroyed to end the encounter").
  Landed (7532, seq 7457) she does not enrage (wiki: the portal "can be safely attacked"), melee reaches her, and
  after ~20 s (33 ticks) she takes off (7452) and restores her health (wiki). While landed the sim keeps her ranged
  (seq 7450, UNVERIFIED).

## 5. Lux grubs and soldiers

- All healthy grubs turn sickly 10 ticks after the start (Solo t1040, 820 t4531, CM2 t2659, Leagues t5958: 4/4);
  sickly and infected grubs have the Feed op (cache op 1).
- A stung grub shows 17/30 of its bar the tick after the sting (6/6): the sim leaves it 70 of 125 hp. It then loses
  1 hp a tick (820 and Leagues t1729-1798 / 20241222 t2766-2835: 17/30 to 0 in 69 ticks), 1 per 3 ticks in Challenge
  Mode (CM / CM2: every bar step 12 or 15 ticks).
- Feed (op 1) or a blossom used on a grub heals it 30 (strategy page) and uses the blossom; a grub fed back to 125
  turns sickly again (UNVERIFIED). No feed or pick is recorded (every room is a rush).
- Grub hp 0 = D: death seq 7466 on D; on D+2 the grub turns dead (7537) and a soldier spawns on its tile with seq 7460
  and spotanim 1365 (820, Leagues t1800, 20241222 t2837: 3/3); the grub is back healthy D+39 and sickly D+49 (820,
  1/1).
- Soldier S (820 t4597, Leagues t1800): still for 3 ticks, then flies 1 tile a tick; sting seq 7454 every 4 ticks
  from S+6 (820 4/4; Leagues S+7, S+11), melee crush, poison 15 (wiki); heals the portal every 5 ticks from S+9 (820
  9/9, Leagues t1809) with spotanim 1367 at height 200 and sound 808 (range 6). The heal was 211-212 of a ~7,000 hp
  Grid Master portal (3%, 9/9): the sim heals 3% of the portal's max (solo amount UNVERIFIED). No heal splat ever
  showed on Vespula (0 of 9, while she was damaged), so the sim heals only the portal (the wiki says both).
- Low on hp a soldier drops to the ground as the same npc (7539, seq 7457: Leagues t1813 and t6077), immune to ranged
  (wiki); killed, its death seq 7458 plays and it is gone 2 ticks later (t1815 -> 1817, t6078 -> 6080). Leagues
  t1813 landed it on the hit that took it from 18/30 to 9/30 and 1/30: the threshold is at most 30% (the sim 25%,
  UNVERIFIED). Not killed, it explodes after 20 s (wiki); blast damage (10-20) and reach (1 tile) are UNVERIFIED (no
  explosion recorded).

## 6. Portal and the end

- The portal is the kill target. While attacked (the sim: within the last 10 ticks, UNVERIFIED) it fires 1366 every
  2 ticks (820, 59 drains) at a player within 7 tiles (wiki), flight start 0 end 60, angle 2, progress 128, height 140
  to 120 (59/59): on landing it drains 3 prayer, or deals 3 when prayer is out (wiki), sound 2885 at the target.
- Kill K: K+3 pillars play 7500, sound 2744, roots turn empty, grubs and portal go, Vespula plays 7459 (Solo t1095,
  CM3 t1798: 2/2); K+5 Vespula gone; K+6 "As the link to the Abyss disintegrates, the abyssal creatures perish.",
  tendrils removed, boils burst (30071, mapanim 240 height 5, sound 1457) and the book 30025 at (3341,5293)
  (CM t3003, CM2 t2741); K+7 closed pillars 30073 (CM t3004, CM2 t2744). The sim's room is won on K+6.

## 7. Raid order and team scaling

- Vespula is one of the raid's combat rooms; its place follows the raid's layout. By the order their npcs first
  appear: the three CM files (Challenge Mode's fixed layout) meet Tekton, the crab and ice demon puzzles, the lizardman
  shamans and Vanguard before her and the tightrope, Guardians and Vasa after; the Solo file meets Muttadile, the
  tightrope and Vanguard before her.
- The sim is the solo room. Team scaling (party size raises every hp; more players share the sting and stomp) is not
  modelled.

## 8. UNVERIFIED (open)

Each would be settled by a recording of the normal method (players attacking Vespula herself, feeding grubs):
- Her ranged hit delay and prayer read tick, and its flight at other distances (a solo player attacking her while
  she flies: one attack on two teammates is recorded, no splat of it).
- Landing: the chance per hit below 20%, and whether she attacks while landed (a player bringing her to 20%).
- The soldier's landing threshold (at most 30%), its blast damage and reach (a soldier left grounded for 20 s).
- The solo heal amount of a soldier (a solo room with a soldier alive).
- A fed grub at full turning sickly, and a picked root's regrow time (a room where grubs are fed).
- The re-enrage window and the portal's "under attack" window (a room where the portal attack stops for 4+ ticks).
- What she does once no stingable grub is left (a room where all four are stung before the portal is attacked).

## 9. Needs from the engine

- The abyssal portal (7533) npc stats row has no fire weakness; its infobox gives 50%, so fire spells on the portal do
  not get the bonus until `src/shared/npcstats.ts` has it.
