# The Leviathan (Desert Treasure II)

The sim's `leviathan` encounter: the awakened fight (default) and the post-quest one, solo, in the Scar.
Numbers live in `src/content/leviathan/data.ts`; tests pinning them in `src/content/leviathan/leviathan.test.ts`.

Sources:
- [N] `replays/bosses/dt2/OSRS-Leviathan-normal.bin` (rq file 267): 7 post-quest kills, t24-2065.
- [F] transcript `zUNFILED_OSRS-leviathan-fastest` (rq file 4551): one kill that reaches the 20-cycle orbs.
- [A] recording 3285-rev234 (GridMaster, rq 80) t17905-18009: an awakened kill (kill count "Leviathan (Awakened)").
- [A2] recording 100-rev227 (Leagues, rq 103) t4777-4861 and t8212-8340, recording 1751 (rq 131) t12734-13118,
  recording 788 (rq 129) t23311-23676: awakened kills (tornado npc 12222, 2700 hp HUD). Event worlds keep the boss
  mechanics; their player damage is not used.
- [W] wiki The Leviathan oldid 15385989 (infobox switch: post-quest / awakened / quest) and
  The Leviathan/Strategies oldid 15384268.
- [C] cache 2746 (npc, seq, spotanim, loc defs; region 8291 collision).
- [P] a client plugin's timing.
Queried through the recording index; npc tiles from the `.txt`
transcripts' `[walk]` / `[teleport]` lines. UNVERIFIED marks a value with no source.

## 0. Ids [C, N]
- Npcs: boss 12214 (post-quest and awakened; 12215 / 12219 are the quest's), abyssal pathfinder 12220 (size 3),
  tornado 12222 (size 1), tails 12216-12218 (not spawned by the sim).
- Seqs: stand 10276, orb start 10278 / loop 10279 / end 10280 / single 10281, roar 10282, bite 10283,
  360 beam start 10285 / loop 10286, special end 10287, spit start 10288 / loop 10289, explode 10290,
  spawn 10291, death 10293, pathfinder 10295 / 10296.
- Orb projectiles: magic 2489, ranged 2487, melee 2488; launch spotanims _02 on 3/2-tick volleys (2486 / 2484 /
  2485) and _01 on 1-tick ones (2483 / 2481 / 2482).
- Debris mapanims: breaking 2475 / 2476, staying 2477-2480; rubble loc 47590 (shape 10, solid, blocks projectiles).
- Lightning: boss spot 2493, beam tiles 2503, sparks proj 2506, spark mark 1446, landing 2504.
- Smoke: thrown proj 2472, landing 2473, explode spot 2494, end spot 2505, blast tiles 2498-2502.
- Stun spot 2379 (delay 30, the tick after the stun message, N t134); rubble wipe mapanim 2474.
- Area sounds [N, A]: hurt 7031 (range 15 at the centre, on every player hit on it; not the roar), death 7034
  (range 15, delay 9), rock landing 3308 + 7035 (range 5), spark 7039 (range 3), tornado hit 7021 (range 6, A t17970).
- Synths [N, A]: orb launch magic 7030 / ranged 7041 / melee 7040; damaging orb impact magic 7023 / ranged 7026 /
  melee 7025 (recording 788: 6 of 7 melee); spawn 7037; debris field 1678 (loops 5; the sim plays it once); roar
  7043 delay 5 (twice on the enrage roar, N t217); rock on you 7049 delay 30 (N t223); lightning 7486 delay 10 at
  W, 7051 delay 41 at W+3, 7050 delay 4 every beam tick; smoke 7032 delay 9 at W+3, 7028 delay 2 every throw, 7044
  delay 17 at W+13, 7045 at the blast.

## 1. Arena [C, N]
Template region 8291 (the instance's `rebuild_region` source). Boss SW tile (2078,6369), size 7, centre
(2081,6372). The pool is blocked: x 2077-2085 for y 6369-6375, x 2078-2084 on y 6368 and 6376. Floor box
x 2072-2090, y 6364-6381. The player stood on (2072,6366) when it spawned.

## 2. Mechanics

### 2.1 Orb volleys [N 7/7 kills, F, A, A2]
| row | ticks between | orbs | flight (end - start) | styles |
|---|---|---|---|---|
| 0 | 3 | 6 | 120 | magic, ranged |
| 1 | 2 | 8 | 120 | magic, ranged |
| 2 | 2 | 8 | 90 | all three |
| 3 | 1 | 12 | 60 | magic, ranged |
| 4 | 1 | 10 | 60 | all three |
| 5 | 1 | 10 | 30 | all three |
| 6 | 1 | 10 (UNVERIFIED, F cut at 7) | 20 | all three |
- First orb 4 ticks after the spawn seq (13/13). The awakened fight starts on row 1 (6/6 awakened starts).
- Roar at the last orb + max(2, ticks between); the next row's first orb 5 ticks after the roar. Row 5 had 10 in F
  and 8 once in A2. The sim stays on row 6.
- An orb hits `1 + floor(flight / 30)` ticks after its launch: 5 / 4 / 3 / 2 / 1 [P, 2903 landed balls]; the
  protection prayer is read on that tick (measured: ranged IMPACT, margin 4.7).
- Orb start 30, heights 550 -> 100, slope 30, progress 124 (587/587). Styles are random per orb (UNVERIFIED odds).
- The launch spot is _02 whenever the seq is 10278 (the first orb of a 1-tick row too) and _01 with 10279
  (N 374 of 375).
- Max hits [W]: post-quest melee 50, ranged 24, magic 32; awakened 86 / 41 / 55. Orbs roll accuracy.

### 2.2 Stun and weak spot [N, A2, W]
- A shadow spell cast on it stuns it 2 ticks later (8/8: "Your spell stuns the Leviathan!"). The volley stops.
- Awakened: the volley resumes 9 ticks after the stun with the orbs it had left (4/4; 3 + 5 = 8). Post-quest:
  15 ticks [W], resume at +16 UNVERIFIED (every recorded stun was followed by a weak-spot hit).
- While stunned a hit is capped at 10 [W] unless it is on the weak spot: the sim counts a hit as the weak spot
  when you stand more than 90 degrees round from where you stood at the stun (UNVERIFIED rule; 2/2 recorded).
- A weak-spot hit starts the next special and resets the ladder to row 1, then 2, ... per special [W].
- Not modelled: the "25% of its hp" reset [W], the weak-spot minimum hits.

### 2.3 Roar and debris [N, A]
- The debris field comes `every` ticks after the last orb: on the roar's tick on the 3- and 2-tick rows, one tick
  before it on the 1-tick rows (with seq 10280; N t105 / t106, t121 / t122). The chip of 4-7 lands the tick after
  the field (N 56 chips: 4 x18, 5 x11, 6 x16, 7 x10). The roar: seq 10282 and synth 7043.
- Debris: one staying rock on your tile (awakened: a + of five [W, A t17963]), 11-30 breaking rocks on random
  floor tiles. Break rocks carry delay 20 / 50 / 80 and land 6 / 7 / 8 ticks after the field; staying rocks 50 and
  7 (N 1494 breaks, 90 stays), then rubble. Enrage falls land the same way.
- The first roar of a kill adds two staying rocks east and west (lightning first) or north and south (smoke
  first) [W; N 7/7 kills].
- A rock landing on you: 20-25 (N t223 20; W "up to 25").

### 2.4 Bite [N, A2, W]
On an attack slot with you within 2 tiles of its 7x7 (off the pool; N t402 from (2086,6367), a corner the pool
does not touch) it sometimes bites instead: seq 10283, melee on the next tick, the next attack 4 ticks later (N
t402-403 45 damage; A2 t7409, t12740). N bit on 1 of 12 slots in reach; the sim bites one slot in 8 (UNVERIFIED
rate).

### 2.5 Lightning [N t143-191, t1694-1742]
From the weak-spot hit W: 10285 at W+3; the beam from W+7 for 35 ticks; 10287 at W+42; next orb at W+48.
- The beam has 20 directions 18 degrees apart (9 + 18k from north, clockwise; tile sets of 18-27 tiles out to
  11 from the centre). It starts 2 directions anticlockwise of the tile you stood on at W+5 and turns one a tick
  clockwise. When its tiles hold your tile it hits 18-22 (5 recorded) and stays one tick (5/5).
- Sparks: a set of 5-10 every 4 ticks from W+10 onto the ring 6-7 tiles from the centre, start 20/40/60, end
  120/150/180 (lands end/30 ticks on). Their damage is UNVERIFIED (none recorded).

### 2.6 Smoke blast [N t414-438 and 4 more]
From W: 10288 at W+3; ten debris at your tile W+4..W+13, each landing 2 ticks later as rubble; 10290 + 2494 at
W+13; the blast at W+16 (10287 + 2505); next orb at W+24. The blast misses you when rubble lies on the line from
the centre to you [W "behind the debris"; N t430 hit 41 with none on it]. Damage [W]: post-quest up to 60,
awakened 75; low end (half) UNVERIFIED. An enrage reached during it waits for the blast [W].

### 2.7 Enrage [N 7 kills, A, A2]
At 20% [W] (180 / 540): a roar; its message 3 ticks later (awakened 2); orbs from the roar + 5, every 2 ticks
with flight 120 (awakened every tick, flight 60), magic and ranged only; debris every 10 ticks from the message
+ 5 (landing in 6). The pathfinder appears with the message at the north-west corner (SW tile (2074,6377)),
or the next clockwise corner whose 3x3 has no rubble [W], and from 3 ticks on walks a tile a tick clockwise round
(2074,6377) (2086,6377) (2086,6365) (2074,6365) [N t782-807 transcript]. Out of its aura (5x5, awakened 7x7 [W])
the orbs ignore your prayer [W]; the aura's accuracy and damage buff is not modelled. A lightning special is cut
by the enrage (N t778-782).

### 2.8 Tornado (awakened) [A, A2, W]
At 50% [W]; it appears on the north rim ((2089,6380) A, (2086,6380) A2) and steps a tile a tick (diagonal too)
toward you; on your tile it hits (A t17970: 39; W "40+"; the sim 35-45 UNVERIFIED) and rests 7 ticks.

### 2.9 Death
Death seq 10293 with area sound 7034; the kill count 6 ticks later [N]; the rubble cleared 7 ticks after the
death seq, mapanim 2474 on each tile [W; N t2072, A t18010].

### 2.10 Open (UNVERIFIED, none changes how the fight plays much)
- Normal stun length: the volley resumes 16 ticks after the stun message here; no recording here has a normal
  stun without a weak-spot hit.
- The awakened stunned cap: one event-world recording landed only 2-5 per hit off the weak spot; the sim caps at
  10 [W] in both modes.
- The weak-spot angle (more than 90 degrees round) and the pathfinder area (5x5 / 7x7 round its centre [W]): N has
  no orb landing outside the area that settles either.
- The bite rate, the smoke blast tile spot ids (N uses 2495-2502; the sim draws 2498), the spark cadence (N:
  4 / 5 ticks apart).

## 3. Stats [W infobox, C]
| | post-quest | awakened |
|---|---|---|
| Combat level | 798 | 1157 |
| Hitpoints | 900 | 2700 |
| Attack / Strength / Defence | 300 / 360 / 250 | 525 / 630 / 287 |
| Ranged / Magic | 160 / 160 | 280 / 280 |
Aggressive: melee +200, ranged +300, magic +160. Defence: stab 260, slash 190, crush 230, magic 280, ranged
50 / 50 / 25 (light / standard / heavy).
