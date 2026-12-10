# Sotetseg (Theatre of Blood, room 4)

Sources: official-world raids `replays/bosses/tob/OSRS-TOB-1.bin` (normal 4-man), `OSRS-TOB-HM.bin`,
`OSRS-TOB-HMT2.bin` (hard 5), `OSRS-hmt kev.bin` and `OSRS-HMT 1 Wipe 1 Clear.bin` (hard 3, two raids, the same
raids from two clients); community raids `replays/community/bosses/tob/OSRS-ToB-1163-rev237-LeaguesVI.bin` (normal
trio) and `OSRS-ToB-3299-rev234-GridMaster.bin` (several normal raids; `OSRS-ToB-845` and `OSRS-ToB-1764` hold no
Sotetseg room). Read from their transcripts; ticks below are transcript ticks. Wiki: Sotetseg (mechanics, infobox,
changes). Every claim marked [REC] was checked against the recordings, [W] is the wiki, [CACHE] the cache.
Code: `src/content/sotetseg/` (`data.ts` holds every number below).

## 0. Ids
| kind | id | use |
|---|---|---|
| npc | 8387 / 10867 | noncombat form, normal / hard: before the fight and during each maze [REC] |
| npc | 8388 / 10868 | combat form; size 5, stand 8137, walk 8136; level 995 / 1195 [CACHE] |
| npc | 8389 / 10869 | the maze vortex ("creeper"), size 3, seq 8100, scale 140 [CACHE] |
| npc | 10864 / 10865 / 10866 | entry mode forms (not built) |
| seq | 8138 melee, 8139 orb / big ball / maze start, 8140 death; all on framemap 1822 like the stand [CACHE] | |
| spot | 1606 magic orb (red), 1607 ranged orb (grey), 1604 big ball, 1605 its impact, 1603 maze zap, 1608 realm drain, 505 maze flare, 131 magic orb impact on its target | |
| loc | 33033 plain tile, 33034 dark tile, 33035 glow tile (anim 8143), 33036 triggered tile; all shape 22 [REC, CACHE] | |
| loc | 33037 realm portal, 8x2 at (3357,4330) plane 3; 32755 room barrier (3278..3281,4307) [CACHE] | |
| sound | 3539 orb cast (his tile, delay 10, range 10), 3994 big ball cast, 3996 bounce cast (range 6) and magic orb impact (range 4, delay = flight), 4015 ranged orb impact, 3970 flare, 4001 vortex step, 3233 zap [REC] | |
| message | `<col=ff3045>You've been injured and can't use protection prayers!</col>`, `<col=bf0000>A large ball of energy is shot your way...</col>`, `Wave 'Sotetseg' (Normal Mode) complete!` [REC] | |

## 1. Arena
- Region 13123, plane 0. The floor is the 14x15 maze: x 3273..3286, y 4310..4324 (210 plain tile locs added when
  the room loads and after each maze [REC]). He stands with SW (3277,4326), size 5; every orb and big ball starts at
  (3279,4328) [REC 100%]. The barrier is at y 4307; the sim starts you inside at (3279,4318) (UNVERIFIED).
- Shadow Realm: region 13379, plane 3. The realm maze is the arena maze shifted +81 x, +1 y (x 3354..3367,
  y 4311..4325) [REC]. You arrive at (3360,4309); the portal row is y 4330.

## 2. Hp and stats
- Hp by party: trio 3000 (damage dealt in `OSRS-ToB-1163`: 3001), 4-man 3500 (`OSRS-TOB-1`: 3502) [REC]. Solo and
  duo 3000, five 4000 follow the raid's 75 / 87.5 / 100% scaling and the wiki's 4000 - UNVERIFIED.
- Levels attack 250 (hard 350), strength 250, defence 200, ranged 250, magic 250 [CACHE]. Defence bonuses stab /
  slash / crush 70, magic 30, ranged 150 [W]. Max hits melee 45, ranged 50, magic 50 [W].
- Not built: his defence drain floor of 100 and the drain reset at each maze [W].

## 3. Attacks
### 3.1 Cadence [REC]
- He turns to the combat form when the party walks in; the first attack is 6 ticks later (4 of 5 rooms; one 7).
  The sim wakes him 2 ticks after the start (UNVERIFIED).
- Then one attack every 5 ticks. After a big ball the next comes 10 ticks later. After a maze the first attack is
  1 tick after he turns back to the combat form (every maze in every recording).
### 3.2 Melee or orb
- Melee: 8138, crush, the hit lands one tick after the swing [W]; Protect from Melee blocks it.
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
- An unprayed hit turns protection prayers off with the message above; in `OSRS-ToB-3299` the prayer went off at
  t1566 and the player turned one back on at t1570 (+4) and kept it, so the sim blocks them through +3 [REC]; the wiki
  says 3 seconds. (`OSRS-ToB-1163` t1041 / t1045 is no sample: the +4 re-enable went off again that tick with the
  message, under the next orb's landing.) The sim applies it to melee too (UNVERIFIED).
- In 5 of 6 recorded disables the message comes one tick before the damage splat it belongs to; the sim disables on
  the splat tick (UNVERIFIED offset).
### 3.5 Big ball
- After 10 of his own orbs the next orb slot is the big ball (7 of 8 counted; `OSRS-ToB-1163` counted 11): 8139,
  spot 1604, start 23, end 480, slope 40, the hit at +16 with impact spot 1605 [REC 9/9]. Hard throws two at once at
  two players [REC 6/6].
- Damage up to 188 at five [W], split among players in its 3x3 [W], tick-eatable [W]. The per-party max (38 / 75 /
  113 / 150 / 188) is UNVERIFIED; recorded: 24 on a stacked hard-mode player (`OSRS-hmt kev` t1703).

## 4. Death [REC]
8140 on the killing tick; removed 3 ticks later with the complete message (`OSRS-TOB-1` t1711 / t1714).

## 5. Mazes
### 5.1 Start [REC 7/7]
- At 66.6% and 33.3% of his hp [W]. On the trigger tick he plays 8139 and turns to the noncombat form; 3 ticks later
  players move: the chosen player to the realm (3360,4309, plane 3), the rest to (3274,4307). The arena's 210 tiles
  become dark tiles on that tick.
- The sim starts the maze on the tick after the threshold hit (form changes are never made inside a hit).
### 5.2 The realm player
- All path tiles glow at once (33035), the other maze tiles are dark [REC 7/7].
- Path shape: one tile on each odd row and a horizontal run on the rows between (7 realm paths) [REC]; the columns are
  random in the sim (UNVERIFIED distribution).
- Drain: spot 1608 every 7 ticks, a 1-3 hit 2 ticks later [REC, W]. The 7-tick clock is fixed, not counted from
  arrival: all five realm runs in `OSRS-ToB-3299` (t1454, 1517, 3379, 3421, 9098; several raids) drain on one phase,
  0 to 6 ticks after arriving. The sim drains on ticks that are a multiple of 7.
- Off-path tiles in the realm did no damage: a player ran straight up x 3360 across dark tiles four times
  (`OSRS-ToB-3299`). Reaching the portal row sends you back to (3275,4327) the next tick [REC 7/7]; the sim
  resumes combat 1 tick later (`OSRS-ToB-3299` t1467/1468; other rooms waited for the arena players).
### 5.3 The arena players
- They see only a glow tile where the realm player stands (mapped -81 x, -1 y); the old glow turns dark [REC].
- A wrong tile flares: triggered tile, map anim 505, sound 3970, zap 1603 to the players, a hit 1 tick later
  [REC]; again every tick you stand on it (`OSRS-ToB-3299` t9115-9117: three flares and three hits on one tile).
  Damage 6.67% of current hp + 15 [W]; `OSRS-TOB-1` t1526 / t1527: 18 on a 57 hp player beside the flared tile.
- The vortex (8389) appears 22 ticks after the move (`OSRS-TOB-1` t1487/1509; 19 in the second maze; 19 in 5 of 8
  arena vortices across `OSRS-TOB-1`, `OSRS-ToB-1163` and the hard raids), stands with its centre on the path
  start (its SW tile moves with the path: x 3274..3285 in the recordings, y 4309), then steps one path tile a tick
  from the next tick with sound 4001. In Normal Mode every recorded vortex is on the arena floor.
- It catches only a player standing on its centre tile at the end of the last tick (`OSRS-TOB-1` t1511 beside the
  player: nothing; t1512 on the tile: a hit of 42 that tick, sound 3233 and zaps 1603 from it to the other players,
  no triggered tile or flare). The next tick it jumps back to the path start, the tick after it steps on (t1513 /
  t1514). Damage: the sim rolls 35..45 round the one recorded 42 (UNVERIFIED).
- The sim's realm teammate starts 7 ticks after the move and walks one path tile a tick (UNVERIFIED pace), then 5
  rows to the portal; combat resumes then.
### 5.4 Hard mode [W]
All but one player go into the realm and split the path; the vortex comes earlier once the arena player passes
the third row. Not built.

## 6. Party model (UNVERIFIED)
One player; the Party option scales his hp and the big ball, and puts virtual teammates on four recorded tiles
round him ((3281,4325), (3276,4326), (3282,4330), (3277,4331), `OSRS-TOB-1`). His attacks pick among you and them;
their orbs split onto you. Teammates take no damage. With "Teammates attack" each hits him 0..42 every 5 ticks
(about the 4-man's 3500 hp over 208 combat ticks).

## 7. UNVERIFIED list
- Hp for solo, duo and five; the big ball max per party; the melee share on a target in reach; melee disabling
  prayers; the prayer-disable tick (splat or one before); the wake delay and start tile; the path column
  distribution; the arena teammate's pace; the vortex damage; every party-model number.
- Solo: whether a solo player walks the arena maze from memory after the realm (no solo recording); the sim's solo
  maze is the realm only.
- Orb colours: the wiki calls the magic orb red and the ranged orb grey (spot names agree: 1606 magic,
  1607 ranged).

## 8. Needs from the engine
None to run. Nice to have: an npc form change that keeps the npc (the sim despawns and respawns him for each maze).
