# Gemstone Crab

The Tlati Rainforest world boss: one 5x5 crab that sits at one of three mines for about 10 minutes, swings for at most
1, and then burrows, leaving a shell its top damage dealers may mine. Its hp bar is a timer, not its health. Code:
`src/content/gemstone-crab/` (`data.ts` numbers, `fight.ts`, `gemstone-crab.test.ts`). Sources:

- [R242 t<n>] `replays/bosses/OSRS-GemstoneCrab` (revision 242), transcript tick n: three lives - north mine to
  t773, east mine t802-t1889, south mine from t1918; the recorder casts from range and is never targeted. Some
  transcript ticks hold two server ticks (the HUD varbit skips a value at t806 and t813), so offsets read across a
  gap can be 1 short.
- [R237 t<n>] `replays/community/sailing/main/OSRS-Sailing-1098-rev237-LeaguesVI`: the recorder in melee at the north
  mine (burrow t8550) and the east mine (spawn t8579); 28 swings on the recorder.
- Also read: `replays/community/quests/OSRS-TheRibbitingTaleofaLilyPadLabourDispute-1102-rev237-LeaguesVI`,
  `replays/community/quests/OSRS-VampyreSlayer-3275-rev234-GridMaster`, `replays/community/quests/OSRS-Scrambled-3072-rev231`
  (attack gaps only).
- [W] the wiki page Gemstone Crab (fetched 2026-12-11): infobox, Mechanics, Rewards.
- [CACHE] npcs 14779 / 14780, seqs 12480-12489, spotanims 3452-3455, loc 32740, regions 4913 / 5424 / 4911.

## 1. Mines

| Mine | crab SW tile | spawn facing | shell facing | player start | regions drawn |
|---|---|---|---|---|---|
| North | (1271, 3171) [R242 t0] | south (UNVERIFIED) | east [R242 t777, R237 t8554] | (1273, 3170) | 4913, 5169 |
| East | (1351, 3110) [R242 t802] | south [R242 t802] | north [R242 t1893] | (1353, 3115) | 5424, 5168 |
| South | (1238, 3041) [R242 t1918] | east [R242 t1918] | south (UNVERIFIED) | (1243, 3043) (UNVERIFIED) | 4911 |

The player starts on a side tile: the recorded face targets stood on (1275, 3170) at the north mine and (1352, 3115)
at the east mine. The crab's tiles are walkable [CACHE collision]; players can stand under it [W Mechanics]. The
setup's Mine option picks one; the game moves the crab to one of the other two after each burrow (out of scope: one
life per run).

## 2. Npc

| id | size | level | hp (cache) | levels | bonuses | speed | max hit |
|---|---|---|---|---|---|---|---|
| 14779 | 5 (scale 128) | 160 | 300 | all 1 [W] | all 0 [W] | 7 | 1 crush [W] |

- Seqs (all skeletal 2434) [CACHE, R242]: stand 12480, spawn 12481, burrow 12482, attack 12483. No defend seq: it does
  not react to hits. Spotanim 3454 on the crab with the spawn seq [R242 t802, t1918] and with the burrow [t773, t1889].
- Shell 14780 "Gemstone Crab Shell", stand 12485, op Mine; spotanim 3452 on it when it appears [R242 t777], again 13
  ticks later [R237 t8554 -> t8567].
- Immune to poison, venom and freezes [W]; the sim sets `freezable: false` (the poison rows are `src/shared/npcstats.ts`,
  not added here).

## 3. The timer

- The HUD (varbits 6099 hp / 6100 base) shows the lifetime, one point per tick. Recorded bases: 936, 1084, 953
  [R242 t1, t805, t1925], 918 and 967 [R237]. The sim rolls 900..1100 (UNVERIFIED range).
- It wakes 3 ticks after its spawn seq: the first face target at +3 [R242 t802 -> t805; R237 t8579 -> t8583] and the bar
  counts down from then: base - (age - 3) (1082 at t807, 1081 at t808 for base 1084; 949 of 953 at t1925).
- At 9 the bar drops to 5 for 4 ticks, then reads 0 for 4 ticks while the crab still swings, then the burrow seq at
  age base + 3 [R242 9 at t764, 5 at t765, 0 at t769, swing t771, burrow t773; again t1880 / t1881 / t1885 / t1889;
  spawn t802 + 1087 = t1889].
- Player hits keep their splat and never lower the bar [W]. The sim's npc hp is the timer: the hit is landed against
  full hp and the timer value is put back after it. The last 4 ticks read 1, not 0 (an npc at 0 hp dies).

## 4. Attacks

- Target: a player within 1 tile of the footprint or under it, never the centre tile [W Mechanics: the centre is safe
  from all sides]. Every recorded face target stood on a side tile; one that stepped 2 tiles out (t231) drew no swing
  until a new pick at t240.
- First swing 3 ticks after a pick: spawn + 6 [R242 t802 -> t808, t1918 -> t1924; R237 t8579 -> t8586 is +7], and
  t240 -> t243 after a lost target. Then one swing every 7 ticks [W; R242 260 of 265 gaps, R237 234 of 238].
- The hit lands on the swing tick [R237: 28 of 28 splats on the recorder: 27 blocks, one 1]. Crush, accuracy rolled
  from attack 1 / bonus 0; Protect from Melee blocks it (UNVERIFIED).
- Retarget: the face target changes 24 or 30 ticks apart [R242: 19 gaps of 24, 10 of 30, the rest sums]. The sim rolls
  24 on 3 in 5 (UNVERIFIED ratio); solo it re-picks the same player, so nothing shows.
- With several players it hits every player in the quadrant it focuses on [W Mechanics]; one player here.

## 5. Burrow and shell

- Burrow seq 12482 + spotanim 3454, its face reset [R242 t773; R237 t8550 also turns it east].
- +2: "The gemstone crab burrows away, leaving a piece of its shell behind." and the top crushers line [R242 t775];
  invisible blocking loc 32740 (5x5, shape 10) on the crab's tile [R237 t8552]; a player under it is moved out with
  "The burrowing crab forces you out of its way." [W] (the nearest outside tile, ties west then south: UNVERIFIED).
- +4: the crab is gone, the shell 14780 up on its tile, "You gained enough understanding of the crab to mine from its
  remains." to the top 16 damage dealers [R242 t777, t1893; R237 t8554; W Rewards]. The run ends here: won with any
  damage dealt, lost with none ("Your understanding of the gemstone crab is not great enough to mine its shell.").
- The next crab rises 29 ticks after a burrow [R237 t8550 -> t8579; R242 t773 -> t802, t1889 -> t1918]. The shell lasts
  90 seconds [W]; mining (3 gems, 2 ticks apart [R237 t8559 / t8561 / t8563]) is not in the sim.

## 6. Setup

- Options: Mine (North / East / South), Lifetime (Full = the rolled life; Short = 100 ticks, a practice length).
- Practice: back beside the crab; skip to the burrow (the bar to 10).
- Presets: melee (abyssal whip) and ranged (toxic blowpipe), a boost and a few sharks.
- Boss select: lobby npc 14779, size 5, posed extent radius 402, top 546 (stand seq 12480, a SIM_NET `standingExtent`
  dump); showcase seqs 12483 (attack) and 12481 (spawn).

## 7. UNVERIFIED

- Lifetime roll range 900..1100; retarget ratio 3 in 5; Protect from Melee blocking the swing.
- North mine spawn facing, south mine shell facing and player start.
- The push-out tile rule.
- The crushers line is not sent (the sim has no player name); the wiki says one name below 5 damage dealers.
- Shell idle spotanim cadence after the second one.
- R237 t8552 shows the crab moved to (1275, 3173) at burrow + 2 before it is removed; not modelled.

## 8. Needs from the engine

- An npc whose hp bar is a timer: today the fight resets hp around each hit, so the bar's last 4 ticks read 1 not 0.
- Ruby bolt (e) treats the crab as 300 hp [W Mechanics]; the engine reads the npc's hp (the timer).
- XP at 87.5% per hit [W]; the sim gives no xp, so nothing changes.
