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
- Sounds: roar 7031 (range 15, centre), rock landing 3308 + 7035 (range 5), spark 7039 (range 3).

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
- Max hits [W]: post-quest melee 50, ranged 24, magic 32; awakened 86 / 41 / 55. Orbs roll accuracy.

### 2.2 Stun and weak spot [N, A2, W]
- A shadow spell cast on it stuns it 2 ticks later (8/8: "Your spell stuns the Leviathan!"). The volley stops.
- Awakened: the volley resumes 9 ticks after the stun with the orbs it had left (4/4; 3 + 5 = 8). Post-quest:
  15 ticks [W], resume at +16 UNVERIFIED (every recorded stun was followed by a weak-spot hit).
- While stunned a hit is capped at 10 [W] unless it is on the weak spot: the sim counts a hit as the weak spot
  when you stand more than 90 degrees round from where you stood at the stun (UNVERIFIED rule; 2/2 recorded).
- A weak-spot hit starts the next special and resets the ladder to row 1, then 2, ... per special [W].
- Not modelled: the "25% of its hp" reset [W], the weak-spot minimum hits.

### 2.3 Roar and debris [N, A, P]
- Each roar: seq 10282, sound 7031, a chip of 1-7 on the next tick (every roar in N), debris.
- Debris: one staying rock on your tile (awakened: a + of five [W, A t17963]), 11-30 breaking rocks on random
  floor tiles; they land 7 ticks after the roar [HELPER] (6 in the enrage). The staying rocks become rubble.
- The first roar of a kill adds two staying rocks east and west (lightning first) or north and south (smoke
  first) [W; N 7/7 kills].
- A rock landing on you: up to 25 [W]; its low end (5) UNVERIFIED.

### 2.4 Bite [N, A2, W]
On an attack slot with you touching the pool (diagonals too) it bites instead: seq 10283, melee on the next
tick, the next attack 4 ticks later (N t402-403 45 damage; A2 t7409, t12740).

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
Death seq 10293; the kill count 6 ticks later [N]; rubble cleared [W].

## 3. Stats [W infobox, C]
| | post-quest | awakened |
|---|---|---|
| Combat level | 798 | 1157 |
| Hitpoints | 900 | 2700 |
| Attack / Strength / Defence | 300 / 360 / 250 | 525 / 630 / 287 |
| Ranged / Magic | 160 / 160 | 280 / 280 |
Aggressive: melee +200, ranged +300, magic +160. Defence: stab 260, slash 190, crush 230, magic 280, ranged
50 / 50 / 25 (light / standard / heavy).

## 4. Helper overlays
Hit squares (its tiles + 1), the pathfinder's aura with a hint arrow (the overlay draws radius 1; the sim draws
the mode's aura), the "Shadow Barrage" reminder while an orb lands within 2 ticks, stun (S) / lightning (L)
timers on it and the debris count (R / E) on you, rubble outlines, falling / thrown rock and spark tiles counted
to their landing, and the engine's prayer helper per orb. Not drawn: the overlay's projectile labels and
one-click spell.
