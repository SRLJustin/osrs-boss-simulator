# Vespula (Chambers of Xeric) - solo

Code: `src/content/vespula/` (export `vespulaEncounter`). Numbers live in `data.ts` with their source. Tagged
`Unfinished` until the UNVERIFIED list below is closed.

## 0. Sources

| recording | world | team | mode | room ticks |
|---|---|---|---|---|
| `replays/bosses/cox/OSRS-COX-CM.bin` | official | trio | Challenge Mode | 2920-3002 (recorder mostly outside) |
| `replays/bosses/cox/OSRS-COX-CM2.bin` | official | trio | Challenge Mode | 2649-2742 (recorder mostly outside) |
| `replays/bosses/cox/OSRS-COX-CM3.bin` | official | trio | Challenge Mode | 1736-1800 |
| `replays/bosses/cox/OSRS-COX-Solo.bin` | official | solo | normal | 1030-1098 |
| `replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin` | Grid Master | 4 | normal | 4521-4653 |
| `replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin` | Grid Master | solo | normal | 881-897 |

- Every recorded room is a portal rush (the Redemption method): Vespula is enraged nearly the whole time. Her ranged
  attack, her landing, a walking soldier and a soldier explosion are in no recording: those come from the wiki and the
  cache only.
- Challenge Mode numbers: the CM files are trios, whose scaled hp (CM3 portal: 110 damage took 5/30 of its bar, so
  about 550-660 hp) does not give the solo CM stats, so the sim has no Challenge Mode option. The wiki's solo CM stats
  (Vespula hp 288, att/str/rng 225, def/mag 132; portal hp 370, def/mag 264; soldier hp 150) are not used.
- Wiki: Vespula oldid 15387648, Abyssal_portal oldid 15363203, Vespine_soldier oldid 15315334, Lux_grub oldid
  15381302, Chambers_of_Xeric/Strategies (Vespula section).
- Ticks are transcript ticks. "n/N" = rule held on n of N recorded cases.

## 1. Room

- Two room templates exist: the CM files build (3328..3359, 5280..5311, plane 2) at rotation 0, the Solo and Grid
  Master files (3264..3295, 5280..5311, plane 2), a mirrored layout. The sim uses the first: template region 13394,
  plane 2, whose transcript coordinates are template coordinates as they stand. In the Solo, CM3 and Grid Master
  transcripts some npc coordinates are off (grubs on plane 0 of another room, the portal 15 tiles from its pillars):
  their positions are not used, only their timings.
- Floor (cache collision): corridor x 3337..3354, y 5288..5292; row 5293 open at x 3337..3343 in front of the portal;
  entrance corridor x 3341..3343 from y 5281; the medivaemia roots and the exit passage (3357,5295) to the east.
- Locs: portal pillars 30072 (4x4, map loc at 3339,5301); septic tendrils 30024 on (3343,5281) rot 0 and (3344,5281)
  rot 1 (CM t2923, CM2 t2657); boils 30070 on (3356,5295) shape 11 rot 1 and (3356,5296) (CM2 t2649); the six roots
  are map locs 30069 that the room fills with 30068 (CM2 t2660-2663, 6/6 tiles). The sim adds all of them at the start.
- Npcs: Vespula spawns flying at (3339,5288) (CM t2921, CM2 t2649); grubs at (3336,5285), (3333,5289), (3336,5293),
  (3343,5293) (CM2). Portal npc 7533 size 4 at (3339,5300): every projectile at it aims at (3341,5302) (CM2, 30/30) and
  a size-4 centre is SW + 2; then the nearest floor tiles (3340..3341, 5293) are 7 away, the wiki's "seven tiles".
- Player start (3342,5284), the entrance corridor (CM2 players walk in from 3343,5280).

## 2. Ids

| what | ids |
|---|---|
| Vespula | 7530 flying, 7531 enraged, 7532 walking (landed); size 5 |
| Abyssal portal | 7533, size 4 (the boss HUD shows the portal: Solo t1033 hpbar npc 7533) |
| Lux grub | 7534 healthy, 7535 sickly (Feed op), 7536 infected (Feed op), 7537 dead; size 3, hp 125 (cache) |
| Vespine soldier | 7538 flying, 7539 walking; size 3 |
| seqs | 7453 fly (flying stand), 7454 sting (enraged stand), 7455 ranged flying, 7456 defend flying, 7457 landing, 7452 takeoff, 7449 / 7448 walking stand / walk, 7450 ranged walking, 7458 / 7459 death walking / flying, 7460 hatch, 7461 soldier walk, 7462 soldier explode, 7463-7468 grub idles / death, 7500 portal closing |
| spotanims | 1364 her ranged (cache name "raids_vespula_poison", never recorded), 1365 hatch, 1366 portal drain, 1367 soldier heal, 1368 soldier explosion, 240 boil / book burst |
| sounds | 570 grub sting, 819 sting, 2885 drain lands, 808 soldier heal, 2744 portal closes, 1457 burst |

All of Vespula's and the soldiers' seqs share framemap 1670 (cache), so the form changes never tear the model.

## 3. Stats (wiki, normal mode, scaled for a maxed solo player)

- Vespula: hp 200, attack / strength / ranged 150, defence / magic 88; magic defence +70, ranged +20 / +60 / +60;
  speed 3; max 14 ranged, 8 stomp, 20 sting; poison 20; immune to poison and venom; flying.
- Portal: hp 250, defence / magic 176; magic +60, ranged +140 / +140 / +110. The Solo room took 251 damage from
  full to the kill (t1039-1092) and its headbar steps (41 -> 25/30, 36 -> 21/30) fit 250.
- Soldier: hp 100, attack / strength 150, defence / magic 40, magic +30; crush max 14, speed 4; poison 15; flying.
- Regeneration (wiki, Mod Ash): Vespula 1 hp per 10 ticks, the portal 1 per 45, grubs never.

## 4. Vespula

- Flying: not aggressive. Once the player hits her she answers with ranged every 3 ticks (wiki speed); a hit poisons
  for 20 (wiki). Seq, projectile flight and hit delay are UNVERIFIED (no recording).
- Grub stings while she flies: the first 5 ticks after the room starts (CM2 +5, CM3 +5, 820 +4); she flies to the
  grub (CM2 moved 3 tiles west, one a tick, t2651-2653), plays seq 7454 delayed 15 cycles, and the grub turns infected
  the next tick with sound 570 (delay 15, range 8) at its centre (3/3). No grub was stung while she was enraged in any
  recording, and the Solo room had no sting at all (enraged from +6). The interval between stings is
  UNVERIFIED (30).
- Enrage: the player's attack on the portal while she flies turns her enraged the next tick (Solo t1035 -> t1036).
  The enraged form lasts 20 ticks and flips back to flying (Solo 1036 -> 1056, 1057 -> 1077; CM2 2655 -> 2675,
  2676 -> 2696, 2697 -> 2717; CM3 1742 -> 1762, 1763 -> 1783: 7/7); with the portal still under attack she enrages
  again the next tick (7/7). The sim re-enrages when the portal was attacked in the last 6 ticks (window UNVERIFIED).
- Enraged: she flies back to her spawn tile (3339,5288) one tile a tick and holds it, wherever the players are (CM2
  t2656-2658 from the stung grub 3336 -> 3339, then there to t2739; 820 back to her spawn t4529 and there to t4632);
  her 5x5 there covers the corridor in front of the portal. A player under her is stomped 2-8 typeless every tick
  (wiki; Solo: all 30 hits on the player while she was enraged read 2..8, in runs of consecutive ticks); a player in
  melee reach beside her is stung every 3 ticks (820: 38 of 39 sting seqs 3 apart), the splat the next tick (5/5), 5-20 typeless
  (wiki), sound 819 at the target.
- Landing: from 20% hp each hit may land her (chance UNVERIFIED, the sim 1/4), certain at 1 hp; she cannot die (the
  sim keeps her at 1 hp, also while landed: UNVERIFIED). Landed (7532, seq 7457) she does not enrage, melee reaches
  her, and after ~20 s (33 ticks) she takes off (7452) at full hp (wiki). While landed she keeps answering with ranged
  (seq 7450, UNVERIFIED).
- Melee does not hit her while she flies (wiki: halberds do since 6 August 2025; not modelled). Her 50% fire-spell
  weakness is not modelled.

## 5. Lux grubs and soldiers

- All healthy grubs turn sickly 10 ticks after the start (Solo t1040, 820 t4531, CM2 t2659: 3/3); sickly and infected
  grubs have the Feed op (cache).
- A stung grub shows 17/30 of its bar the tick after the sting (CM2, CM3, 820: 3/3): the sim leaves it 70 of 125 hp.
  It then loses 1 hp a tick (820: 17/30 to 0 in 69 ticks; the CM trios drained 1 hp per 3 ticks: every bar step there is 12 or 15 ticks).
- Feeding a blossom heals 30 (strategy page); a fed grub back at 125 turns sickly again (UNVERIFIED). Picking blossoms
  from the roots is not modelled: the setup's "Medivaemia blossoms" choice is what you carry in, and Feed works from
  a tile next to the grub.
- Grub hp 0 = D: death seq 7466 on D; on D+2 the grub turns dead (7537) and a soldier spawns on its tile with seq 7460
  and spotanim 1365; the grub is back healthy D+39 and sickly D+49 (820, 1/1).
- Soldier S (820 t4597): still for 3 ticks, then flies 1 tile a tick; sting seq 7454 every 4 ticks from S+6 (4/4,
  melee crush, poison 15 per wiki); heals the portal every 5 ticks from S+9 (9/9) with spotanim 1367 at height 200 and
  sound 808 (range 6). The heal was 211-212 of a ~7,000 hp Grid Master portal (3%, 9/9): the sim heals 3% of 250 = 7
  (solo amount UNVERIFIED). No heal splat ever showed on Vespula (0 of 9), so it heals only the portal.
- Low on hp a soldier drops to the ground (7539), immune to ranged, and explodes after 20 s unless killed (wiki).
  Threshold (25%), blast damage (10-20) and reach (1 tile) are UNVERIFIED.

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

Her ranged attack (projectile flight, hit delay, prayer read tick); the interval between grub stings; the re-enrage
window; the landing chance, whether she can die while landed and whether she attacks there;
the soldier's landing threshold, blast damage and reach, and whether a walking soldier still heals; the solo heal
amount; feeding curing a grub; the portal's "under attack" window; the portal npc tile (+-1).

## 9. Needs from the engine

- Player poison (status, antipoison and sanfew curing it): the fight keeps its own poison clock, so a sanfew does not
  cure it.
- Loc ops and a carried item without an item row: picking medivaemia blossoms from the roots and feeding them from the
  inventory.
- An npc form change that keeps the npc (index, interaction, hits in flight): the forms are respawns today, so the
  player's attack on Vespula stops when she enrages, lands or takes off.
- The flying attribute on an npc (halberds hit flying npcs): melee is refused outright while she or a soldier flies.
