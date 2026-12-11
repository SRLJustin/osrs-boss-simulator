# The Nightmare (Sisterhood Sanctuary, group boss fought solo)

Sources: six solo kills - `replays/community/bosses/OSRS-Nightmare-552-rev227-LeaguesV.bin` (four kills, t20528-23734),
`replays/community/bosses/OSRS-Nightmare-1148-rev237-LeaguesVI.bin` (t3071-4426) and
`replays/community/bosses/OSRS-Nightmare-3284-rev234-GridMaster.bin` (t1452-1768), ticks counted from their transcripts
[REC]; for counts over every recorded kill [REC-ALL] also the team kills of
`replays/community/bosses/OSRS-Nightmare-1875-rev227-LeaguesV.bin` (16 kills), `OSRS-Nightmare-3346-rev235-GridMaster.bin`,
`replays/community/levi/OSRS-Leviathan-555-rev227-LeaguesV.bin`, the rev 227 Leagues V sessions 553, 1757 and 1764 (those
nine from the replay event index, searched by npc id 9425-9433, 9454, 9455) and, for the turn counts only, the 38 kills
of `replays/_transcripts/poh/community_agility_Other_OSRS-Agility-Other-20241205T0259-rev227-Leagues.txt` (found by an
npc-line grep over `replays/_transcripts/poh/`); `-559-`, `-563-`, `-564-` and `-3350-` are Phosani's. The OSRS wiki "The Nightmare" (oldid
15429050), "The Nightmare/Strategies" (oldid 15398325) and "Parasite", fetched 2026-12-11 [W]; the cache [CACHE]. Every
kill is on a leagues / Grid Master world: timings hold, player damage and boss damage taken are boosted, so no number
here is a player-damage figure. Code: `src/content/nightmare/` (`data.ts` holds every number below). Phosani's Nightmare
is a separate encounter (`docs/bosses/phosani.md`); the two share the dream square and the totem ids, nothing else.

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
  side she struck at and under her [W "in front ... as well as under her"]; melee on 18 of 196 turns with the player
  under or beside her (REC auto attacks by the player's gap: 1 of 9 under, 17 of 187 beside; 3 of 271 at gap 2-3,
  taken as the recorded player tile lagging).
- Max hits 50 melee, 33 magic and ranged [W]; recorded unprayed max 52 / 35 / 34. The right protection keeps a fifth
  [W melee; REC prayed magic and ranged stay at 6 or less but 4 of 222]. Another protection prayer makes her melee 120%
  (up to 60) [W].
- Specials: each phase has two, used in turn from a random start [W; REC no special outside its phase]: phase 1 husks
  and flowers, phase 2 parasites and curse, phase 3 spores and surge. Claws on any phase. Counted over every recorded
  kill [REC-ALL]: turns (autos and claws) before a phase's first special 3:38 4:100 5:46 6:19, between two 6:71 7:79
  8:26 (one gap of 13 spans a kill); claws on 174 of 1069 eligible shield-form turns and 203 of 813 weak-form turns,
  where eligible = not two turns running, not the turn right after a special, not in the five turns after a curse (377
  claws, no exception; the first claws after a curse came on the sixth turn 38 times). The fight draws from those
  counts. The shield-form share differs by recording (19% over the nine indexed recordings, 11% in the 38-kill session).
- Next turn after a special's animation: claws 9, flowers 10, surge 5, the rest 6 (every recorded case). Flowers and
  surge begin with her leaving (8607) on her turn: flowers' animation 5 later (2 to come back at the start + 3), surge 6.
- Between turns she steps one tile a tick toward a player not beside her, from the fourth tick after a turn and never
  on the next turn's tick (1148, 3284: 120 steps, 96 at +4 / +5, 1 before +4, 3 at +6, the rest after a special's longer gap, all one tile).

## 4. Shield, totems, blast [REC]
- Shield 2000 solo [W 2,000 up to five; REC varbit 6100 = 2000]; only the shield form takes damage, her 2400 hp do not
  move [W, REC 6099]. Shield 0: her weak form, the totems ready and "As the Nightmare's shield fails..." on that tick.
  The weak form keeps attacking; hits on it say "Your attacks have no effect on the Nightmare.", at most once every 16
  ticks (REC-ALL: 73 gaps between two lines, the shortest 16 eleven times; the rule behind it UNVERIFIED).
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
| Husks | trance bolt +2, two husks on the player's sides and the trance +4 (13 of 13); from its add the magic husk shoots +3 (REC-ALL 66 of 66), the ranged one +5 (45 of 45), both every 4 after (53 of 53); shots land 2 later; gone 2 after death, the last frees you. Max hit 14, blocked in full by the right protection [W]. A Burst / Barrage kills both at once (Explosion!). |
| Flowers | segments: planted +1, ready +4, open +9 to +29, cleared +30 from the 8601; split message +3 (11 of 11). No claws with them. Flies up to 20 a tick from each berry line beside you, healing the shield twice that, and a hit from a berry quadrant heals it [W Strategies, Corpse Flowers; no player stood in the berries in REC]. |
| Parasite | impregnated +5 (11 of 11); weakened by a Sanfew serum or Relicym's balm it bursts 21 later (6 of 6) for 5-6 (5 six times, 6 five times); fully grown +20 (REC-ALL 4 of 4: 1757 t4308, t4398, t4506, 3346 t870) for 43-48 (46, 43, 48, 43; the Grid Master 56 on 3284 left out). It casts 3 after it is out, every 4: heals a damaged shield 31-50 [W Parasite; 13 heals in REC], else drains the least charged totem as much, else shoots the player ranged then magic (max 12 / 10, blocked in full by the right protection [W]). Under her it wanders a random cardinal step a tick until out, then casts the next tick (1148 t3604: N N S N N E W W N E W S N W, out t3618, cast t3619). |
| Curse | starts 2 after the animation (15 of 15), wears off 33 later (14 of 15); Protect from Magic stops ranged, Missiles melee, Melee magic [W]. |
| Spores | one of four layouts planted +1, message and grow +2, armed +5, a player within a tile sets one off from +6, the rest burst +30 (552 t21026..21056); drowsy 25 ticks (REC): run switched off and locked ("You're too drowsy to run!"), every attack a tick slower [W Strategies, Spores]. |
| Surge | leave, at a lane start 2 later facing along it, crosses on +6 over 30 cycles (552 t21086 -> 21088, 21092); 0-60 in the swept 5x5 [W "up to 60"; the roll's shape UNVERIFIED]. |

## 6. Setup
Presets: Inquisitor's armour with the mace and a Sanguinesti staff for the totems, or the Scythe of Vitur with
Tumeken's shadow [W Strategies, Equipment, solo notes]; Sanfew serums for the parasites. Option: wake-up countdown.
Practice: phase 1, 2, 3 jumps. Achievements: kill counts, Sleep Tight, Explosion!, the three solo speed tasks.

## 7. UNVERIFIED and not modelled
Each line names what would settle it.
- Flower damage per tick and the shield heal: no recorded player stood in the berries (a kill standing in a berry
  quadrant).
- The surge's damage roll and the husk max hit in practice: the recordings are boosted worlds (an official-world kill).
- The full parasite burst's range ends (43-48 from four bursts) and the parasite's totem drain amount (a weak-form
  parasite cast recorded on an official world).
- The "no effect" line's rule (its shortest recorded gap is 16).
- Team scaling (shield +200 and totem +30 a player past five, more sleepwalkers, husks per victim) - the sim is solo.
- Not modelled (renderer / HUD, no encounter hook): the totem HUD, the cursed screen tint; also the dream's ghosts
  outside the arena and the dying form's corpse.
- Needs from the engine: an encounter HUD panel for the totem charges, and a screen tint while cursed.
