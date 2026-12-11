# The Maiden of Sugadinti (Theatre of Blood, room 1)

Sources: 12 recorded kills. Official worlds, full transcripts: `replays/bosses/tob/OSRS-TOB-1.bin` (normal 4-man),
`OSRS-TOB-HM.bin` and `OSRS-TOB-HMT2.bin` (hard 5), `OSRS-hmt kev.bin` (hard 3, two raids;
`OSRS-HMT 1 Wipe 1 Clear.bin` is the same two raids from another client, counted once). Community recordings (Leagues
VI, Grid Master; boss mechanics kept): `replays/community/bosses/tob/OSRS-ToB-1163-rev237-LeaguesVI.bin` (normal 3),
`OSRS-ToB-3299-rev234-GridMaster.bin` (five normal duo kills), `OSRS-ToB-845-rev234-GridMaster.bin` (normal solo).
`OSRS-ToB-1764-rev227-LeaguesV.bin` uses an older transcript format and was not read.
Wiki: The Maiden of Sugadinti oldid 15383115, Nylocas Matomenos oldid 15409475, Blood spawn oldid 15215871,
Theatre of Blood/Strategies ("The Maiden of Sugadinti" section). Cache: npc, seq, spotanim and loc defs and map
square 12613. "N/M" = held on N of M occurrences.
Code: `src/content/maiden/` (`data.ts` holds every number below).

## 0. Ids [CACHE]
| kind | id | use |
|---|---|---|
| npc | 8360 / 8361 / 8362 / 8363 (hard 10822-10825) | her forms at 100 / 70 / 50 / 30%; size 6, stand and walk 8090 |
| npc | 8364 / 8365 (hard 10826 / 10827) | dying forms a / b |
| npc | 8366 (hard 10828) | Nylocas Matomenos, size 2, stand 8096, walk 8095, death 8097 |
| npc | 8367 (hard 10829) | Blood spawn, size 1, stand 8102, walk 8101, death 8103 |
| seq | 8092 attack (tornado), 8091 blood throw, 8093 / 8094 death a / b | |
| spot | 1577 tornado (seq 8100), 1578 thrown blood (seq 1969), 1579 blood spot (seq 8099, 300 cycles) | |
| loc | 32984 blood trail (shape 10, interact 0: walkable), 32973 her remains (6x6, shape 10) | |
| sound | 176 tornado landing (area, range 10, delay = the tornado's end 139), 3547 blood spot landing (range 10, delay = flight end) | |
Entry Mode ids 10814-10821 exist but the sim does not offer Entry Mode. Combat level 940 normal, 1128 hard; the
Matomenos 115 / 138, the blood spawn 55 / 183.

## 1. Room
Map square 12613 plane 0; the transcripts give her at (3162,4444) in every kill, so the room is drawn in place.
Floor (cache collision): x 3161..3186, y 4436..4457, except x 3185..3186 on y 4443..4450 (the east wall); the
entrance barrier (loc 32755) is at x 3185, y 4445..4448. Her 6x6 covers x 3162..3167, y 4444..4449, centre tile
(3165,4447) (every projectile's source). The sim starts you at (3178,4446) inside the barrier (players stood on
x 3168..3178 at her first attack) and starts the fight at once.

## 2. Hitpoints [REC]
Damage dealt minus heals per kill: 3500 / 3501 at 5 players (normal and hard), 3064 at 4, 2625-2627 at 1-3: the cache
3500 scaled 100 / 87.5 / 75%. The sim uses 3500 / 3062 / 2625. The Matomenos: damage to kill one was 75 at 1-3
players, 87 at 4, 100 at 5 (hard too); the cache says 100.

## 3. Her attack
- Every 10 ticks [REC 12 kills, every gap 10 in normal mode; W]. First attack 3..9 ticks after the room loads
  (median 7); the sim uses 7.
- Target: the closest player, ties by party order [W Strategies].
- Seq 8092 on the attack tick; tornado 1577 from her centre to the target, start 109, end 109 + 10 x d, d =
  Chebyshev distance of the target from her centre (139 at 3 .. 219 at 11), heights 0, progress 11 [REC 157 of
  157]; sound 176 at her centre, range 10, delay = that end [REC 88 of 88].
- The hit lands floor(end / 30) ticks after the seq [REC 63 of 64 recorder hits: d 3-4 -> 4, 5-7 -> 5, 8-9 -> 6,
  11 -> 7].
- Max 36.5 + 3.5 per Matomenos that reached her, floored; Protect from Magic halves it; it always hits and is not
  capped at your hitpoints [W Strategies, W infobox max 36]. Recorded prayed hits: 0..20 [REC], 13-16 before any
  Matomenos reached her (TOB-1 t364-414; the first reach heal is t422).
- Hard Mode: 9 ticks after one Matomenos reached her [REC HMT2 t271-280, HMT 1 t937-946]; the sim takes 1 tick off per
  Matomenos up to 5 (UNVERIFIED beyond the first, W "the first five increase her attack speed").

## 4. Blood
### 4.1 The throw
- Seq 8091 replaces an attack. Never in the 2 attack slots after a throw; otherwise 43 of 118 eligible slots were
  throws [REC], the sim rolls 1 in 3.
- One thrown blood per player at their tile (start 20) and two more, on the same tick, at random tiles within 2 of
  one random player (start 45) [REC 206 projectiles, 43 of 43 throws fit one player; W "One player will have two
  additional blood splats ... 5x5 area"]. That player was not the furthest from her in 11 of 24 throws at 3+ players,
  and not the one she faced in 12 of 14. Two extras in 38 throws, one in 5 (the other tile taken or off the floor).
- Flight 1578: end = start + 15 x the target's distance from her centre (the extras use that player's distance),
  start height 163, end 0, slope 15, progress 11 [REC 206 of 206]. Spot gfx 1579 and sound 3547 (range 10) at the
  tile on the throw tick, delayed to the flight end; no loc on a spot (0 of 963 trail locs sat on a landing spot).
### 4.2 The spot
- It lands at throw + floor(end / 30). Whoever ended the tick before on it is hit that tick, every tick through
  land + 10 [REC: 12 of 12 at land, hits at +1, +2 and +10, a miss at +11; its gfx lasts 300 cycles]. A hit uses
  the tile at the start of the tick: a recorded player ran off on the landing tick and was still hit (3299 t8308).
- Damage 10 + 2 per Matomenos in, max [W Strategies]; low end 5 (the lowest of 80 recorded heals) [REC]; it heals
  her by the damage on the same tick [REC TOB-1 t392: 8 and 8] and drains prayer [W]. Recorded: -3 prayer a tick
  for hits of 6, 5, 6 with base drain -1 per 3 ticks (3299 t2542-2544); the sim drains floor(damage / 2)
  (UNVERIFIED).
### 4.3 Blood spawns
- A spot becomes a blood spawn 10 ticks after it lands [REC 22 of 22: throw + floor(end / 30) + 10]; chance 10%,
  20% if someone stood in it; a throw nobody stood in makes at most one; at most 8 alive [W Strategies, W Blood
  spawn]. 120 hp [CACHE].
- It walks a tile a tick from the next tick on, wandering; frozen, it stands (TOB-1 t347-383). The sim keeps its
  heading half the time and turns to a random one of 8 otherwise (UNVERIFIED). Recorded steps (1082 step pairs):
  same heading 40%, 45 degrees off 33%, 90 off 10%, 135 off 14%, reversed 3%; straight runs mostly 1-2 steps.
- Killed: seq 8103, gone 3 ticks later [REC].
### 4.4 Trails
- Each tick a spawn steps, loc 32984 goes on the tile it left (random rotation) [REC]; gone 29 ticks later [REC 464
  of 464]. Hard Mode: they stay for the fight [REC 0 removals in 4 hard kills; W] and the spawns take no damage [W].
- Standing on one: hit the next tick like a spot [REC 3 cases], 5..13 [W Blood spawn], heals her by the damage [REC].

## 5. Nylocas Matomenos
- At 70, 50 and 30% of her hp she changes form and spawns them the same tick [W; REC: the 70% form came at
  66-70% of the start hp, on the hit that crossed].
- Two per player (2 / 4 / 6 / 8 recorded at 1-4 players), ten in Hard Mode at every size [W, REC].
- The ten tiles (south-west tile, size 2), in the recorded Hard Mode order (12 waves of 10): (3185,4454),
  (3173,4436), (3181,4436), (3177,4436), (3185,4438), (3185,4436), (3185,4456), (3177,4456), (3181,4456),
  (3173,4456). Fewer than ten: a random set [W; REC solo and duo waves vary; TOB-1's three 4-man waves (t365, t412,
  t468) each leave out a different pair].
- They walk a tile a tick from the next tick, straight at her south-west tile (diagonal first): TOB-1 t468-486, from
  (3185,4454) 10 diagonal steps to y 4444, then west to (3168,4444) at +17 [REC]. They walk through each other (three
  stood on (3168,4444) at TOB-1 t485).
- Touching her: the tick after it arrives it plays 8097, heals her 2 x its hp and is gone 2 ticks later [REC 16
  reaches: 174 = 2 x 87 unhit, 152 = 2 x (87 - 11), 46 = 2 x (75 - 52)]. Each one in raises her max hit and her
  spot damage (3, 4.2).
- Freezing: ice spells hold them (engine freeze). Killed: 8097, gone 2 ticks later [REC].

## 6. Death [REC 12 kills]
At 0 hp she turns into the dying form a at once, plays 8093 +1, turns into dying form b and plays 8094 +4 (facing
east, angle 1536), and is gone +8 with loc 32973 on her tile and "Wave 'The Maiden of Sugadinti' (Normal Mode)
complete!". Blood spawns still alive play 8103 +1 and go +4 (TOB-1 t541-544); the sim does the same to Matomenos
(UNVERIFIED, none were alive in the recordings).

## 7. The sim's model of the team (UNVERIFIED)
The party option sets her hp, the Matomenos count and hp and the throw count. Teammates are tiles on her east
melee side ((3168,4447), (3168,4446), (3168,4448), (3169,4447)): her attack and the blood go to them by the rules
above, they never stand in blood, "Teammates attack" hits her for 0..56 every 5 ticks each, and "Teammates freeze"
kills all but your two Matomenos of each spawn 10 ticks after it.

## 8. Stats
Cache levels: attack 350, defence 200, strength 350, hitpoints 3500, ranged 350, magic 350. Bonuses: magic attack
+300, every defence +0 [W infobox]. The Matomenos: 100 in every level, defence bonuses 0, weak to fire 15% [W];
blood spawn 120 hp, defence 0, weak to earth 50% [W]. Elemental weaknesses are not modelled.

## 9. UNVERIFIED
- First attack 7 ticks after the start (recorded 3..9 after the room loads; the trigger is not modelled).
- Hard Mode speed-up past the first Matomenos; the Hard Mode max hit rise when she attacks one player more than
  twice in a row [W] is not modelled.
- Spot low end 5 and its prayer drain; spot and trail hits not capped at your hitpoints.
- Blood spawn wandering rule; spawn chances are the wiki's.
- The Matomenos dying with her; the 4-man hp rounding (3062).
- Everything in 7.

## 10. Needs from the engine
- A player stat drain from an npc hit: her attack drains (damage + 1) / 5 from the stats of your highest attack
  bonus on 50% of hits [W]; not modelled.
- The Maiden's own freeze rule on the Matomenos: the chance scales with your magic attack bonus, 100% at +140 [W
  Nylocas Matomenos]; the engine's freeze follows the spell's accuracy roll.
- Poison and venom immunity rows (`src/shared/npcstats.ts`) for 8360-8367 and 10822-10829 [W infoboxes: 100%].
- Registration (shared files): `src/content/index.ts`, `LOBBY_GROUPS` (with the other Theatre of Blood rooms; room 1
  of 6), `src/app/lobbyExtents.fixture.ts` SIZE 8360: 6, EXTENT 8360: { radius: 269, top: 722 } (stand seq 8090
  only; with the attack seqs 448 / 940).

## 11. Tests
`src/content/maiden/maiden.test.ts`: attack cadence, tornado flight, sound and hit delay, prayer halving, the throw
shape and timings (extras round one random player),
spot hits through +10 with the heal and drain, spawn timing and trail life, Hard Mode trails and spawns, the
Matomenos count, path, reach heal and freeze, thresholds, death timings, a full solo kill, a death with Invincible
off and the asset manifest.
