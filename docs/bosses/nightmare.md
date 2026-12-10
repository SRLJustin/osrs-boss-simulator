# The Nightmare (Sisterhood Sanctuary, group boss fought solo)

Sources: six solo kills - `replays/community/bosses/OSRS-Nightmare-552-rev227-LeaguesV.bin` (four kills, t20528-23734),
`replays/community/bosses/OSRS-Nightmare-1148-rev237-LeaguesVI.bin` (t3071-4426) and
`replays/community/bosses/OSRS-Nightmare-3284-rev234-GridMaster.bin` (t1452-1768), ticks counted from their transcripts
[REC]; the OSRS wiki "The Nightmare" (oldid 15429050) and "The Nightmare/Strategies" (oldid 15398325), fetched
2026-12-11 [W]; the cache [CACHE]. All six kills are on leagues / Grid Master worlds: timings hold, player damage and
boss damage taken are boosted, so no number here is a player-damage figure. Code: `src/content/nightmare/` (`data.ts`
holds every number below). Phosani's Nightmare is a separate encounter (`docs/bosses/phosani.md`); the two share the
dream square and the totem ids, nothing else.

## 1. Ids [CACHE + REC]
| kind | id | use |
|---|---|---|
| npc | 9432 | asleep (stand 8613), then 9425 / 9426 / 9427 shield forms, 9428 / 9429 / 9430 weak forms, 9431 blast form (stand 8603), 9433 dying; 5x5, level 814 |
| npc | 9434-9445 | totems sw / se / nw / ne, dormant / ready / charged; 3x3 |
| npc | 9454 magic husk, 9455 ranged husk | 20 hp |
| npc | 9452 parasite (80 hp), 9453 weakened (40 hp) | |
| npc | 9446-9451 | sleepwalker, six looks, 10 hp |
| seq | 8593 stand, 8592 walk, 8594 melee, 8595 magic, 8596 ranged, 8598 claws, 8605 husks, 8606 parasite, 8599 curse, 8600 spores, 8601 flowers, 8607 leave, 8609 back, 8597 surge, 8610 blast form, 8604 blast, 8611 wake, 8612 death | all framemap 1888 but 8603 / 8604 / 8610 (1904) |
| spot | 1764 / 1765 magic, 1766 ranged, 1767 claw portal, 1768 / 1769 totem bolt, 1770 parasite, 1771-1775 parasite shots, 1776-1778 husk shots, 1779 / 1780 burst, 1781 trance bolt, 1782 blast impact | |
| loc | 37738 / 37739 spores, 37743-37745 white blossoms, 37740-37742 berries; shape 10 | |

## 2. The dream and the wake-up [REC]
- Region 15515 plane 3, the floor tiles are plane 2 locs; `planes()` = [0, 1, 2, 3]. Floor = every claw portal tile of
  the six kills: rows 9945-9957 x 3863-3881, rows 9942-9944 and 9958-9960 x 3866-3878, rows 9941 / 9961 x 3870-3874.
- She is added at 3870,9949 (south-west tile), the player lands on 3872,9948 (1148 t3020, 3284 t1401).
- From the first countdown line: 20 s +17, 10 s +33, 5 s +42, awoken + 8611 +49, shield form +57, first turn +59 (1148
  t3022..3081, 3284 t1403..1462; the other kills give awoken -> form +8 -> turn +2 too). An option skips it.

## 3. Her turns [REC unless marked]
- A turn every 6 ticks. Magic and ranged: hit 4 ticks after her animation (410 of 433), the shot leaves 3 ticks after it,
  landing 30 + gap cycles later for magic (1764 endtime 33-36) and 20 + gap for ranged (1766 endtime 23-27); heights
  86 -> 31 packet units (344 -> 124), angle 14, progress 96. Melee hits 2 after (17 of 17), always lands [W], only the
  side she struck at and under her [W "in front ... as well as under her"]; 1 in 3 turns with the player beside her is
  melee (UNVERIFIED).
- Max hits 50 melee, 33 magic and ranged [W]; recorded unprayed max 52 / 35 / 34. The right protection keeps a fifth
  [W melee; REC prayed magic and ranged stay at 6 or less but 4 of 222]. The wrong one adds 20% to melee [W]: not
  modelled (no engine hook).
- Specials: each phase has two, used in turn from a random start [W; REC no special outside its phase]: phase 1 husks
  and flowers, phase 2 parasites and curse, phase 3 spores and surge. Claws on any phase. The count of turns before the
  first and between two (3-6, then 6-8), the claw shares (18% shield form, 28% weak form), "never two turns running",
  "not right after a special" and "five turns clear after a curse" are UNVERIFIED weights that fit the recorded spacing.
- Next turn after a special's animation: claws 9, flowers 10, surge 5, the rest 6 (every recorded case). Flowers and
  surge begin with her leaving (8607) on her turn: flowers' animation 5 later (2 to come back at the start + 3), surge 6.
- She walks two-tile follows between turns (552 t20570..20855); the sim steps toward the player while not beside her,
  except on the turn's tick and the 3 after (UNVERIFIED).

## 4. Shield, totems, blast [REC]
- Shield 2000 solo [W 2,000 up to five; REC varbit 6100 = 2000]; only the shield form takes damage, her 2400 hp do not
  move [W, REC 6099]. Shield 0: her weak form, the totems ready and "As the Nightmare's shield fails..." on that tick.
  The weak form keeps attacking; hits on it say "Your attacks have no effect on the Nightmare." (16-tick gap UNVERIFIED).
- A totem needs 300 [W; REC headbar 15 damage = 5 of 100], magic counts double [W].
- All four charged: totem bolts (1768 30 -> 92, heights 137 -> 76 packet), 800 on her 3 ticks later, she leaves on 4, blast
  form at 3870,9949 on 6, one sleepwalker and "begins to charge up" on 8 (552 t20742 -> 20746, 20748, 20750).
- Solo: one sleepwalker from one of eight tiles [W 1-24 by team; REC one in every blast, ten tiles all of the eight],
  walking from 4 ticks after it rises (12 of 12). The blast animation 3 after it died or reached her, the hit 6 after,
  her next shield form 9 after with "The Nightmare restores her shield", her first turn 1 after (kill -> restores +12 on
  8 of 10, +11 on 2). Blast = 5 + 144 x reached / spawned [W "minimum of 5", solo "always death"].
- Third blast: no blast form; dying form and 8612 3 ticks after the hit, the kill 9 after (21214 -> 21220 -> 21229).

## 5. Specials [REC unless marked]
| special | timings |
|---|---|
| Claws | one portal per 3x3 block from 3862,9941, the player's tile in its block, none under her (38-44 a cast). Standing on one at the end of the third tick after the animation is hit on the fourth, 0-50 (10 of 10; [W] up to 50). A player held by husks gets one beside him instead [W]. |
| Husks | trance bolt +2, two husks on the player's sides and the trance +4 (13 of 13), magic husk shoots +3; shots land 2 later; gone 2 after death, the last frees you. Max hit 14 [W]; ranged +5 and every 4 UNVERIFIED. |
| Flowers | segments: planted +1, ready +4, open +9 to +29, cleared +30 from the 8601; split message +3 (11 of 11). No claws with them. Flies up to 20 a tick from each berry line beside you, healing the shield twice that, and a hit from a berry quadrant heals it [W; UNVERIFIED, no flower damage in REC]. |
| Parasite | impregnated +5 (11 of 11); weakened by a Sanfew serum or Relicym's balm it bursts 21 later (6 of 6) for 5-6 (5 six times, 6 five times); fully grown +20 for 22 (UNVERIFIED). It casts 3 after it is out, every 4: heals a damaged shield 30-50 (13 heals; [W] 31-50), else drains the least charged totem, else shoots the player ranged then magic (max 12 / 10 [W]). Under her it walks out first (1148 t3604: 15 steps, first cast +15). |
| Curse | starts 2 after the animation (15 of 15), wears off 33 later (14 of 15); Protect from Magic stops ranged, Missiles melee, Melee magic [W]. |
| Spores | one of four layouts planted +1, message and grow +2, armed +5, a player within a tile sets one off from +6, the rest burst +30 (552 t21026..21056); drowsy 25 ticks. |
| Surge | leave, at a lane start 2 later facing along it, crosses on +6 over 30 cycles (552 t21086 -> 21088, 21092); 0-60 in the swept 5x5 [W up to 60; UNVERIFIED roll]. |

## 6. Setup
Presets: Inquisitor's armour with the mace and a Sanguinesti staff for the totems, or the Scythe of Vitur with
Tumeken's shadow [W Strategies, Equipment, solo notes]; Sanfew serums for the parasites. Option: wake-up countdown.
Practice: phase 1, 2, 3 jumps. Achievements: kill counts, Sleep Tight, the three solo speed tasks.

## 7. UNVERIFIED and not modelled
- UNVERIFIED: the special count weights and claw shares, the melee share, her roots and follow steps, the husk ranged
  first shot and cadence, the husk max hit in practice, the full parasite burst, the parasite's walk-out path and its
  totem drain, flower damage, surge damage roll, the "no effect" gap, team scaling (shield +200 and totem +30 a player
  past five, more sleepwalkers) - the sim is solo only.
- Needs from the engine (each changes how the fight plays): a wrong-prayer damage multiplier on an npc hit (melee 120%);
  slowing the player's attack speed and switching run off for the drowsiness (the run toggle is only refused); a
  multi-target player hit for Explosion!.
- Not modelled: the dream's ghosts outside the arena, the totem HUD, the cursed screen tint, the dying form's corpse.
