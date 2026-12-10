# Sotetseg (Theatre of Blood, room 4)

Sources: official-world raids `replays/bosses/tob/OSRS-TOB-1.bin` (normal 4-man), `OSRS-TOB-HM.bin` and
`OSRS-TOB-HMT2.bin` (hard 5), `OSRS-hmt kev.bin` and `OSRS-HMT 1 Wipe 1 Clear.bin` (hard 3, two raids each, the same
raids from two clients); community raids `replays/community/bosses/tob/OSRS-ToB-1163-rev237-LeaguesVI.bin` (normal
trio), `OSRS-ToB-3299-rev234-GridMaster.bin` (five normal duo raids), `OSRS-ToB-1764-rev227-LeaguesV.bin` (four
raids), and the solo Entry Mode kills in `replays/community/quests/OSRS-Contact-101-rev227-LeaguesV.bin` and
`replays/community/bosses/tob/OSRS-ToB-554-rev227-LeaguesV.bin`. More raids hold the room with no transcript
(`OSRS-ToB-{553,582,1758,1779,1833,1837}`, `OSRS-ToA-1852`; read through the replay index): every recording with a
Sotetseg npc id (8387-8389, 10864-10869) was found by an index query over all files. Ticks below are transcript
ticks. Wiki: Sotetseg (mechanics, infobox, changes) and Theatre of Blood/Strategies (Sotetseg, Shadow maze). Every
claim marked [REC] was checked against the recordings, [W] is the wiki, [CACHE] the cache.
Code: `src/content/sotetseg/` (`data.ts` holds every number below).

## 0. Ids
| kind | id | use |
|---|---|---|
| npc | 8387 / 10867 / 10864 | noncombat form, normal / hard / entry: before the fight and during each maze [REC] |
| npc | 8388 / 10868 / 10865 | combat form; size 5, stand 8137, walk 8136; level 995 / 1195 / 336 [CACHE] |
| npc | 8389 / 10869 / 10866 | the maze vortex ("creeper"), size 3, seq 8100 [CACHE] |
| seq | 8138 melee, 8139 orb / big ball / maze start, 8140 death; all on framemap 1822 like the stand [CACHE] | |
| spot | 1606 magic orb (red), 1607 ranged orb (grey), 1604 big ball, 1605 its impact, 1603 maze zap, 1608 realm drain, 505 maze flare, 131 magic orb impact on its target | |
| loc | 33033 plain tile, 33034 dark tile, 33035 glow tile (anim 8143), 33036 triggered tile; all shape 22 [REC, CACHE] | |
| loc | 41750..41753 hard realm path parts 1-4: multilocs on varbit 12269, part k shows 41749 (lit, the glow model) when the varbit is k, else 41748 (dark) [CACHE]; the sim adds the children | |
| loc | 33037 realm portal, 8x2 at (3357,4330) plane 3; 32755 room barrier (3278..3281,4307) [CACHE] | |
| sound | 3539 orb cast (his tile, delay 10, range 10), 3994 big ball cast, 3996 bounce cast (range 6) and magic orb impact (range 4, delay = flight), 4015 ranged orb impact, 3970 flare, 4001 vortex step, 3233 zap [REC] | |
| message | `<col=ff3045>You've been injured and can't use protection prayers!</col>`, `<col=bf0000>A large ball of energy is shot your way...</col>`, `Wave 'Sotetseg' (Normal Mode) complete!` (also `Entry Mode`) [REC] | |

## 1. Arena
- Region 13123, plane 0. The floor is the 14x15 maze: x 3273..3286, y 4310..4324 (210 plain tile locs added when
  the room loads and after each maze [REC]). He stands with SW (3277,4326), size 5; every orb and big ball starts at
  (3279,4328) [REC 100%]. The barrier is at y 4307; you start on (3279,4308), the first tile past it.
- Shadow Realm: region 13379, plane 3. The realm maze is the arena maze shifted +81 x, +1 y (x 3354..3367,
  y 4311..4325) [REC]. You arrive at (3360,4309); the portal row is y 4330.

## 2. Hp and stats
- Hp from the damage dealt per kill [REC]: duo 3000 (`OSRS-ToB-3299`, 15007 over five kills), trio 3000
  (`OSRS-ToB-1163` 3001; hard `OSRS-hmt kev` 5997 over two), 4-man 3500 (`OSRS-TOB-1` 3502), five 4000 (hard
  `OSRS-TOB-HM` and `OSRS-TOB-HMT2`, 4002 each; the cache hp stat). Hard has the same hp. Solo 3000 is UNVERIFIED.
- Entry: solo 560 (`OSRS-Contact-101` t26666-26786, 561 dealt; the cache hp stat), five 2240 [W infobox]; duo to
  4-man are UNVERIFIED (linear between them).
- Levels [CACHE]: attack 250 (hard 350, entry 180), strength 250 (140), defence 200 (150), ranged and magic 250
  (150). Defence bonuses [W]: stab / slash / crush 70 (entry 30), magic 30 (10), ranged 150 (120).
- Max hits [W]: melee 45 (entry 20; `OSRS-ToB-554` t4866 20), ranged and magic 50 (entry 22).
- Defence drains stop at 100 and are restored at each maze [W both pages]: `combat.defenceFloor` 100 and a reset
  when the maze starts. He is one npc through every form change (`transformNpc`), so drains stay between mazes.

## 3. Attacks
### 3.1 Cadence [REC]
- He turns to the combat form on the tick a player steps past the barrier onto y 4308 (solo `OSRS-Contact-101`
  t26666); the first attack is 6 ticks later (4 of 5 rooms; one 7; both solo entry kills). The sim starts you on
  y 4308, so he wakes on the first tick.
- Then one attack every 5 ticks. After a big ball the next comes 10 ticks later. After a maze the first attack is
  1 tick after he turns back to the combat form (every maze in every recording).
### 3.2 Melee or orb
- Melee: 8138, crush, the hit lands one tick after the swing [W]. Protect from Melee lowers it to 22 [W Strategies;
  REC `OSRS-hmt kev` t4673, 15 through the prayer]; entry's prayed max 10 is UNVERIFIED.
- Orb: 8139, spot 1606 from the centre to one player, start 23, end 203 cycles, slope 16, heights 106 -> 124
  [REC 100%]; a magic hit at cast + 7. Protect from Magic blocks it [W]. The impact spot 131 goes to the target
  with the cast, delayed to the landing: height 124 for his orb (delay 203), 96 for a magic split (delay = its end
  cycle); the ranged split has none (`OSRS-ToB-3299` t1559 / t1568, `OSRS-ToB-1163` t1173, `OSRS-TOB-1` t1433).
- Who and which: the target is a random party member; a target in melee reach got both melee and orbs in the
  recordings, so the sim swings melee on half of those (UNVERIFIED share).
### 3.3 The split [REC + W]
- 6 ticks after the cast the orb splits on the hit player's tile into one magic (1606) and one ranged (1607) orb,
  each at a different other player; start 15, slope 8, heights 124 -> 96. +6 for every split in `OSRS-TOB-1`,
  `OSRS-TOB-HMT2`, `OSRS-ToB-1163`, `OSRS-ToB-3299` and both hard 3-man raids (none at +7 or +8).
- Flight: magic 30 x max(3, d) + 36 cycles (129 of 170; d Chebyshev), ranged 216 (133 of 158, else 246).
- Hit tick = cast + ceil(end / 30) for every orb (7 for his own, 8 for a ranged split, 16 for the big ball) [REC].
### 3.4 Prayer rule
- An unprayed orb turns protection prayers off with the message above. The message comes one tick before the splat
  (`OSRS-ToB-1163` t1041 / 1112 / 1170, `OSRS-ToB-3299` t1556 / 1566 / 9034), so the sim reads the prayer, rolls
  and disables on that tick. In `OSRS-ToB-3299` the prayer went off at t1566 and the player turned one back on at
  t1570 (+4) and kept it: blocked through +3 [REC]; the wiki says 3 seconds.
- A melee hit never turns prayers off: `OSRS-HMT 1 Wipe 1 Clear` t5440 (11) and t5460 (23) landed unprayed with no
  message [REC].
### 3.5 Big ball
- After 10 of his own orbs the next orb slot is the big ball (7 of 8 counted; `OSRS-ToB-1163` counted 11): 8139,
  spot 1604, start 23, end 480, slope 40, the hit at +16 with impact spot 1605 [REC 9/9]. Hard throws two at once at
  two players [REC 6/6].
- Damage up to 188 at five [W], split among players in its 3x3 [W], tick-eatable [W]; entry 15 solo, about 80 in a
  group [W]. The per-party max (38 / 75 / 113 / 150 / 188) and the uniform roll are UNVERIFIED. Recorded on the
  recorder: hard trio 91, 98, 99 (`OSRS-hmt kev` t1605, t4793, `OSRS-HMT 1 Wipe 1 Clear` t2216), 5 / 16 / 24 when
  shared; the near-max lone hits suggest the roll is not uniform.

## 4. Death [REC]
8140 on the killing tick; removed 3 ticks later with the complete message (`OSRS-TOB-1` t1711 / t1714).

## 5. Mazes
### 5.1 Start [REC]
- At 66.6% and 33.3% of his hp [W]. On the trigger tick he plays 8139 and turns to the noncombat form; 3 ticks later
  players move: the chosen player to the realm (3360,4309, plane 3), the rest to (3274,4307). The arena's 210 tiles
  become dark tiles on that tick (every maze in every recording).
- The sim starts the maze on the tick after the threshold hit.
### 5.2 The realm runner
- Normal / Entry: all path tiles glow at once (33035), the other maze tiles are dark [REC].
- Path shape: one tile on each even row (0, 2, ...) and a horizontal run on the rows between [REC every path]; the
  columns are random in the sim (UNVERIFIED distribution).
- Drain: spot 1608 every 7 ticks, a 1-3 hit 2 ticks later [REC, W]. The 7-tick clock is fixed, not counted from
  arrival: all five realm runs in `OSRS-ToB-3299` drain on one phase, 0 to 6 ticks after arriving.
- In a party, off-path realm tiles do not hurt the runner (a player ran straight up x 3360 across dark tiles four
  times in `OSRS-ToB-3299`). Solo they flare on you like an arena tile (`OSRS-Contact-101` t26702 triggered tile
  (3362,4315), a hit t26703; again t26750 / t26751) - and a run's middle tile counts: both were passed mid-run
  [REC], "the tiles cannot be run skipped" [W Strategies].
- Reaching the portal row sends you back to (3275,4327) the next tick [REC]; combat resumes 1 tick later
  (`OSRS-ToB-3299` t1467/1468, solo `OSRS-ToB-554` t4781/4782; `OSRS-Contact-101` waited 3 and 4).
### 5.3 The arena players
- They see only a glow tile where each realm runner stands (mapped -81 x, -1 y); the old glow turns dark [REC].
  The first glow comes 7 ticks after the move and moves about a path tile a tick (`OSRS-TOB-1` +7 / +8, 24 tiles in
  27 ticks and 26 in 18; `OSRS-ToB-1163` +8, 22 in 24). Solo with the arena role nobody is taken, yet a glow walks
  the path from +7 all the same (`OSRS-ToB-554` t4798 move, t4805 first glow, 26 tiles in 25 ticks) [REC].
- A wrong tile flares: triggered tile, map anim 505, sound 3970, zap 1603 to the players, a hit 1 tick later
  [REC]; again every tick you stand on it (`OSRS-ToB-3299` t9115-9117). Damage 6.67% of current hp + 15 (entry
  + 11) [W]; `OSRS-TOB-1` t1526 / t1527: 18 on a 57 hp player beside the flared tile. A run's middle tile counts.
- The vortex (8389) appears the tick after a player first stands on the fourth row (row index 3, y 4313) or beyond:
  `OSRS-TOB-1` t1508 / 1509 and t1619 / 1620, `OSRS-hmt kev` t1564 / 1565 and t4750 / 4751, `OSRS-HMT 1 Wipe 1
  Clear` t2168 / 2169, `OSRS-ToB-3299` t5474 / 5475, t7431 / 7432, t7477 / 7478, t9050 / 9051, solo entry
  `OSRS-ToB-554` t4812 / 4813 (`OSRS-ToB-1163` t1139 came the same tick) [REC]. The wiki adds that it goes when the
  player steps back to the third row [W Strategies]; the sim does both. It stands with its centre on the path start
  (SW x 3274..3285, y 4309), then steps one path tile a tick from the next tick with sound 4001.
- It catches only a player standing on its centre tile at the end of the last tick (`OSRS-TOB-1` t1511 beside the
  player: nothing; t1512 on the tile: a hit of 42 that tick, sound 3233 and zaps 1603 from it to the other players,
  no triggered tile or flare). The next tick it jumps back to the path start, the tick after it steps on (t1513 /
  t1514). Damage: the sim rolls 35..45 round the one recorded 42 (UNVERIFIED).
- The maze ends the tick after the last arena player steps out north of the maze (`OSRS-hmt kev` t1577 / 1578,
  `OSRS-HMT 1 Wipe 1 Clear` t2178 / 2179, solo `OSRS-ToB-554` t4833 / 4834) [REC]; the sim also waits for the
  runners' glows to pass.
### 5.4 Solo and Hard: a vortex in the realm [REC + W]
- The vortex chases the runner in the realm only when solo [W Strategies: "will not appear for the maze runner
  (unless they are the only player)"; REC solo entry `OSRS-Contact-101` t26697 / 26698] and in Hard Mode (`OSRS-hmt
  kev` t1652 / 1653, `OSRS-HMT 1 Wipe 1 Clear` t2075 / 2076 and t5261 / 5262): it appears on the realm path start
  the tick after a runner first stands on realm row 3 (y 4314), same rules as the arena one.
### 5.5 Hard mode [REC + W]
- All but one player go into the realm [W]: five-man arena players saw four glows at once, trio players two
  (`OSRS-TOB-HM`, `OSRS-TOB-HMT2`, `OSRS-hmt kev`).
- The realm path is split among the runners by rows, each seeing only their part (multiloc parts on varbit 12269):
  with two runners part 1 is rows 0-6 and part 2 rows 7-14 in all three recorded realm mazes (`OSRS-hmt kev`
  t1634, `OSRS-HMT 1 Wipe 1 Clear` t2059 and t5244); each runner still walks the whole path. The sim takes your part
  at random and splits three or four runners the same way by rows (UNVERIFIED).
- The sim shows your realm teammates' tiles lit as they walk (a stand-in for seeing them; they start 2 ticks apart
  from +7, UNVERIFIED), and an arena player sees one glow per runner.
- The wiki's "the tornado appears earlier if the player not sent walks past the third row" is the same fourth-row
  rule as Normal (both modes recorded above).

## 6. Party model (UNVERIFIED)
One player; the Party option scales his hp and the big ball, and puts virtual teammates on four recorded tiles
round him ((3281,4325), (3276,4326), (3282,4330), (3277,4331), `OSRS-TOB-1`). His attacks pick among you and them;
their orbs split onto you. Teammates take no damage. With "Teammates attack" each hits him 0..42 every 5 ticks
(about the 4-man's 3500 hp over 208 combat ticks). Virtual runners never miss a tile.

## 7. UNVERIFIED list
- Solo Normal / Hard hp (3000) and Entry hp for duo to 4-man: a recording of each would settle it (sum the damage).
- The big ball's per-party max and its roll: a Normal raid of each size with the hit split logged.
- The melee share on a target in reach: a solo Normal recording standing in reach.
- Entry's prayed melee max (10): an Entry recording with Protect from Melee on.
- The path column distribution; the walker stagger and pace in Hard; the vortex damage (one catch recorded).
- Hard three- and four-runner path splits: a 4- or 5-man Hard recording from inside the realm.
- How long the solo realm return waits before combat (1, 3 and 4 recorded; the sim uses 1).
- Every party-model number.

## 8. Needs from the engine
- The player's tiles stepped this tick (`steps`, kept by the engine for the renderer) in the shared `PlayerState`
  type: the fight reads it through a cast in `afterPlayer` to flare a run's middle tile.
