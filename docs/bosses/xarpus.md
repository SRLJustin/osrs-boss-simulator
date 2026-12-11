# Xarpus (Theatre of Blood, room 5)

Sources: 44 recorded kills (32 normal, 3 entry, 9 hard; no wipes at Xarpus). Official worlds, full transcripts:
`replays/bosses/tob/OSRS-TOB-1.bin` (normal 4-man), `OSRS-TOB-HM.bin` and `OSRS-TOB-HMT2.bin` (hard 5),
`OSRS-hmt kev.bin` (hard 3, two raids; `OSRS-HMT 1 Wipe 1 Clear.bin` is the same two raids from another client,
counted once). Community recordings (Leagues V/VI, Grid Master; boss mechanics kept) through the recording index:
`replays/community/bosses/tob/OSRS-ToB-{3299,1764,554,553,1779,1833,1837,1163,1758,582}-*.bin`,
`replays/community/bosses/toa/OSRS-ToA-1852-rev227-LeaguesV.bin`, `replays/community/quests/OSRS-Contact-101-rev227-LeaguesV.bin`,
`replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster.bin`, `replays/community/bosses/OSRS-Araxxor-788-rev234-GridMaster.bin`.
Every recording carries Xarpus phase markers (P1 exhumes / P2 poison / P3 screech / dies). Wiki: Xarpus oldid
15315550 and Theatre of Blood/Strategies, each claim tested against the recordings.
"N/M" = held on N of M occurrences. The index has no npc facing and no other players' tiles, and the transcripts
show only the local player's tile, so pool damage and splatter targets rest on the recorder alone.
Code: `src/content/xarpus/` (`data.ts` holds every number below).

## 0. Ids [CACHE]
| kind | id | use |
|---|---|---|
| npc | 8338 / 10766 / 10770 | static (before the fight), normal / entry / hard; size 3, stand 8060 |
| npc | 8339 / 10767 / 10771 | feeding (P1); size 3; no ops; takes no damage (0 hits in 44 kills) |
| npc | 8340 / 10768 / 10772 | combat (P2 + P3); size 5, stand 8058, op 2 Attack |
| npc | 8341 / 10769 / 10773 | death form, model 35382 |
| seq | 8061 fly up (P2 start), 8059 every spit and retaliation, 8062 / 8063 death a / b | |
| seq (loc) | 8065 exhume loop, 8068 pool loop, each 1 tick after the loc appears | |
| loc | 32743 exhume, 32744 pool (both shape 22, interact 0) | |
| spot | 1550 heal orb, 1549 exhume end, 1555 spit / splatter / retaliation, 1556 splash, 1551-1554 pool end by rotation, 1557 guano | |
| sound | 3230 exhume, 3995 exhume end, 3231 orb, 3956 heal, 4005 new pool, 3944 splash on a pool, 4007 screech, 604 retaliation, 2285 guano, 3549 death | area ranges 7 (3230, 3995, 3231, 4005, 3944), 12 (3956), 15 (4007), 8 (604), 4 (2285), 10 (3549) [REC `replays/bosses/tob/OSRS-TOB-1.bin`, `replays/community/bosses/tob/OSRS-ToB-{1163,3299}-*.bin`] |
| varbit | 6447 HUD type (2 in P1, 1 from P2, 0 after), 6448 HUD permille, 6449 max (1000) | |
Combat level 960 normal, 1160 hard, 331 entry. Levels per the cache def: normal def 250 / magic 220 / ranged 100,
hard def 200, entry def 100 / magic 80 / ranged 50; attack and strength 1.

## 1. Arena
- Real coordinates, plane 1, region 12612. Floor 15x15: x 3163..3177, y 4380..4394 (every exhume and pool tile in
  44 kills is inside it). Entrance: x 3169..3171 at y 4380..4381; the corridor runs south along x 3170.
- In the map we load, (3170,4379) is solid (the room barrier); the sim frees it and starts you at (3170,4377).
- P0/P1 npc tile (3169,4386), size 3. P2 telejumps to SW (3168,4385), size 5: footprint x 3168..3172, y 4385..4389,
  centre (3170,4387). His model (35383, scale 64) under stand 8058 spans 8 to 547 units up (to 4.3 tiles) and
  -119..+233 along its own z [CACHE]: seen from above it sits on the 5x5, at a low pitch its height draws it well
  north of the tiles. Every projectile starts at the centre. Exhumes and pools never land on the 5x5 except its
  corners (0 of ~1,900).
- The fight starts on the tick a player stands on the entrance row y 4380 (sim: read from the start-of-tick tile).

## 2. Phase 1 - exhumes
### 2.1 Hp and HUD [REC]
Start hp S is the full scaled maximum, not 75%; heals push him above it.
| mode | party 1 / 2 / 3 / 4 / 5 | heal per orb |
|---|---|---|
| normal | 3752 / 3751 / 3751 / 4376 / 5001 UNVERIFIED | 20 / 16 / 12 / 9 / 8 (5 UNVERIFIED) |
| hard | 3 = 4502, 5 = 6002 (1, 2, 4 UNVERIFIED: 4502 / 4502 / 5252) | 12 at 3, 8 at 5 |
| entry | 520 / 988 (3-5 UNVERIFIED) | 6 |
HUD permille = hp x 1000 / M with M = S + exhumes x max fires x heal (max fires 8 normal and entry, 6 hard): duo
3751 + 9 x 8 x 16 = 4903 fits every duo kill within rounding. The P2 head bar restarts at 100%: its max is the
P2-start hp.

### 2.2 Exhume schedule (455 exhumes)
| mode | party | exhumes | interval |
|---|---|---|---|
| normal / entry | 1 / 2 / 3 / 4 / 5 | 7 / 9 / 12 / 15 / 18 (5 UNVERIFIED) | 12 / 8 / 8 / 4 / 4 (5 UNVERIFIED) |
| hard | 1 / 2 / 3 / 4 / 5 | 9 / 13 (UNVERIFIED) / 16 / 20 / 24 | 4 |
- First exhume at start + 8..11 (hard 8..12), about uniform. Intervals sometimes run one tick long (a 9 in 4 of 23
  duo kills); the sim keeps them fixed.
- P2 at the last exhume + 20 (hard + 16) [REC 32/32, 6/6].
- Spawn tile: random on the floor off the boss 5x5 (hard: off the pre-pools) - no pattern found, UNVERIFIED.
- Each exhume: loc add, loop anim +1, ends at +11 (hard +9) with map anim 1549.

### 2.3 Heal orbs
- An exhume fires one orb a tick from +3 to +10 (hard +3..+8) [REC 903/903], except on a tick whose previous tick
  ended with a player on its tile; it resumes once the tile is free.
- Orb: from the exhume tile to the centre, start 0, end 10 x Chebyshev distance [REC 841/841], heights 0 -> 270,
  slope 50.
- Heal lands at fire + floor(end / 30) + 1 [REC 652/652 normal, 151/151 hard, 38/38 entry]; heals == orbs.
- Each fire sends sound 3231 at the exhume, each heal 3956 at the centre (TOB-1: 42 orbs, 42 heals, 42 of each).
  Their sub-tick delays vary (3231 0-5 cycles, 3956 0-10); the sim sends both undelayed.
- No attacks on players in P1.

### 2.4 Hard mode opening
On the start tick he spits onto the outer two rings of the floor except the six entrance tiles: 98 pools at
start + 3 [REC 9/9]. They are pools for the whole fight. Every opening spit flies start 30, end 90 whatever the
distance, heights 400 -> 0, and sends no splatter (`replays/bosses/tob/OSRS-TOB-HM.bin` t1691: 114 spits onto the
98 tiles, x 3163..3177, landing t1694).

## 3. Phase 2 - poison spits
### 3.0 Start at phase 2 (the sim's default) and the melee walk
- The option "Start at phase 2" (on by default) skips the exhumes: he flies up on tick 0 at the start hp plus the
  median recorded P1 heals - orbs by party 1..5: 16 / 21 / 11 / 32 / 16 over 2 / 21 / 13 / 5 / 3 kills (P2 hp =
  last P1 HUD permille x M, which equals start hp + orbs x heal in all 44 kills). Hard mode also gets its 98
  pre-pools. Off, you walk in and do phase 1.
- Melee players stand beside his 5x5 and step 2 tiles out on each spit so it lands where they stood at the pick,
  then step back in: out on spit - 2, in on spit - 1, every 4 ticks, moving one tile along the side every few
  spits so new pools go on fresh tiles. `replays/bosses/tob/OSRS-HMT 1 Wipe 1 Clear.bin` (sanguine scythe, both
  raids): in (3167,4387), out (3165,4387), drifting south; `OSRS-hmt kev.bin` (the same raids, another player):
  in (3173,4387), out (3175,4387); `OSRS-TOB-1.bin` (scythe): north side, in y 4390, out y 4392. The sim starts
  you on (3167,4387) with the scythe preset (the first preset).

### 3.1 Timing
- First spit (seq 8059) at P2 + 9, then every 4 [REC 44/44].
- The target is picked on the tick before (face set to the target's tile, read from where the player stood at
  the start of that tick) [REC 241/241].
- Targets cycle through the party in a fixed order: duo A,B,A,B; 4-man A,B,C,D.
- Spit: start 30, end 30 x max(2, d - 1) with d = Chebyshev centre -> tile [REC 584/584], heights 400 -> 0,
  slope 16, progress 32. Lands at spit + end / 30.

### 3.2 Splash
A landing hits every player whose start-of-tick tile is within Chebyshev 1 [REC 20/20]: values seen 3-8 (normal).
It leaves a pool unless one is there (then splash only). The first hit gives "You have been poisoned!".

### 3.3 Splatters
- Each spit landing sends 1 or 2 splatters, at random about 54 / 46 [REC 311 / 264]; entry never 2 (solo 0, duo 1).
  Splatters never splatter again.
- Splatter i goes to the i-th next player after the spit's target, at that player's tile read on the pick tick;
  when that player is the spit's own target (solo, or a duo's second), to a random tile. Evidence: duo spit at
  the partner -> a splatter on the recorder's pick-time tile 184/185; spit at the recorder -> never one on the
  recorder 0/263; the TOB-1 transcript: all 15 splatter tiles are the next players' tiles in order.
- Flight: from the landing tile, start 15, end 30 x (d + 1) [REC 1,163/1,163], heights 0 -> 0, slope 45.

### 3.4 Pools
- Pools last the whole fight (no despawn before death).
- A player ending a tick on a pool is hit 1-3 ticks later, mostly +2 [REC 11/13]; running over one hits too.
  Values seen 3-9 (normal); hard and entry values UNVERIFIED. The sim hits each tick ended on a pool, at +2,
  and treats a 2-tile run as crossing its first step. Every tick counts: over 44 kills, each run of L ticks the
  recorder ended on pools drew at least L poison splats (65) from its first tick + 1 to its last + 2, 33 of 33 runs
  (L 1-3; a spit landing in the run adds its splash) [REC pos + loc_add 32744 + hits].
- Poison after the first hit: a small hit every 30 ticks; its damage is UNVERIFIED (sim 3, entry 2).

### 3.5 Guano
Standing under him draws pairs of projectile 1557 from the centre at you, about one pair a tick: start 0 end 20
heights 160 -> 96, and start 10 end 30 heights 150 -> 96, slope 0, with sound 2285 at your tile (2 loops, delay 20,
range 4) (`replays/community/bosses/tob/OSRS-ToB-1163-rev237-LeaguesVI.bin`, 2 pairs). Damage seen 2 (entry, 3 of 7
pairs). The sim rolls 0-3 (entry 0-2) per pair, UNVERIFIED.

### 3.6 Pool rotation
Loc rotation = quadrant round the centre: 0 SE, 1 SW, 2 NW, 3 NE (east x >= 3170, north y > 4387) [REC 1,247/1,247].
At death the pools play 1551 + rotation spread over death + 3..+6. The tick does not follow the rotation (each
rotation's ends fall on every one of those ticks in TOB-1, TOB-HM and hmt kev); the sim's one-tick-per-rotation
spread is UNVERIFIED.

## 4. Phase 3 - screech and stare
### 4.1 Trigger
On a pick slot, if his hp at the end of the previous tick is <= 1/3 of the P2-start hp, he screeches instead of
picking: overhead "Screeeeech!", "Xarpus begins to stare intently.", sound 4007. Every kill's bracket is
[0.3312, 0.3336) of the P2-start hp (normal) - one third fits all, the wiki's 25% fits none. Spits in flight still
land and splatter; no more spits.

### 4.2 Stare
- First stare at screech + 8, then a new direction every 8 [REC 9/9], never the same twice in a row; the choice
  among the other three is UNVERIFIED (random in the sim).
- Directions: face points SW tile +-20: NW (3148,4405), NE (3188,4405), SW (3148,4365), SE (3188,4365).
- Quadrants are 8x8 from the floor corner to the centre lines inclusive: the centre row
  and column belong to both neighbours (retaliations from axis tiles seen 5 times).

### 4.3 Retaliation
- An attack started from a tile in the stared quadrant (start-of-tick tile) is answered on the same tick: seq 8059,
  the red "staring in your direction" message, spit 1555 at the player (end d <= 3: 25, 4: 30, 5: 60, 6: 90, 7: 120)
  [REC 43/43 normal, 15/15 hard, 1/1 entry]. Hit at seq + floor(end / 30) + 1. Typeless: prayers do not block it.
  Damage seen normal 37-72, hard 28-74; entry UNVERIFIED (sim 25-40).
- The seq, the spit's start and sound 604 (centre, range 8) share one delay: 1 cycle at d 4, 2 at d 5-7; spit
  heights 350 -> 80, angle 16, progress 32; splash 1556 on the player at height 80 on the cast tick; the hit is a
  poison splat (`replays/community/bosses/tob/OSRS-ToB-3299-rev234-GridMaster.bin` 12/12, e.g. t1815: d 4, hit 51
  at t1817). d <= 3 delay UNVERIFIED (sim 1).
- Attacks from the other quadrants are never answered; standing in the stare without attacking is safe.

### 4.4 Hard mode
After a successful hit he turns at once to the attacker's quadrant, on top of the 8-tick turn (official HM kills:
face changes 1-5 ticks apart). The sim turns him on your hits only (teammates are virtual).

## 5. Death
Hp 0: seq 8062 on the killing tick (T-1), 8063 and the death form at T, removed at T+3 with the wave-complete
message; pools end T+3..T+6.

## 6. Facing
P0/P1 none. P2 the target's tile on each pick tick. P3 one of the four face points, every 8 ticks (hard also on
hits). A retaliation does not change the face.

## 7. Prayers
Every attack is typeless; no protection prayer matters.

## 8. Stats [W]
Defence bonuses 0 melee, 0 magic (the wiki's 50% wind weakness is not modelled), ranged +160 (entry +100); attack
speed 4 (= the P2 cadence); poison and venom immune. Max hit 11 in the infobox (retaliation 50+).

## 9. The sim's model of the team (UNVERIFIED)
The sim has one player; the party option sets his hp, exhumes, heals and the spit order, and the teammates are
virtual:
- they stand on their own exhumes before the first orb ("Teammates on exhumes"; exhume k belongs to the k-th
  player in the order), so only yours can heal him;
- in P2 each stands on a random tile off the boss and pools, and steps 2-3 tiles away after a spit lands on them;
  their tiles are what the spits and splatters aim at;
- "Teammates attack": each hits 0-56 every 5 ticks (about 5.6 a tick, so a 4-man clears P2 + P3 in about the
  201 ticks of `replays/bosses/tob/OSRS-TOB-1.bin`); they never trigger a retaliation.

## 10. Tests
`src/content/xarpus/xarpus.test.ts` pins: the start on the entrance row; S and M; exhume count, first offset,
interval and P2 offset per mode and party; orb window +3..+10, the heal tick and the orb / heal sounds; standing
on an exhume; the retaliation's delay, heights, sound and splash; the guano pair and its sound; the 98 HM
pools at +3; first spit +9 and every 4 with the pick on spit - 1; landing and splatter flight times; duo
alternation and splatters onto your pick-time tile; the pool hit at +2; the screech slot and stares every 8;
retaliation on the attack tick and its hit; no retaliation from the opposite quadrant; the death ticks; a scripted duo kill against the recorded offsets; and "Start at phase 2" (tick 0 P2, recorded hp, the
melee tile, the scythe default).
