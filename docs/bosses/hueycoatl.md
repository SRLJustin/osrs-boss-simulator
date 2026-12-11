# The Hueycoatl, measured

Scope: the solo fight on the Darkfrost as `src/content/hueycoatl/` runs it: five body segments, the head, the
shielded head with its tail, and the head again with the broken tail still slamming.
Tags: [REC] measured from `replays/bosses/OSRS-Huey-Solo.bin` (one solo kill on an official world, transcript
`replays/_transcripts/poh/bosses_OSRS-Huey-Solo.txt`; the player enters at t15, the kill is t1141); [G] the solo kills in
`replays/community/bosses/OSRS-Hueycoatl-837-rev234-GridMaster.bin`, `-3399-rev235-GridMaster.bin` (4 kills) and
`-3400-rev235-GridMaster.bin` (3 kills), and the shared kill in `-3274-rev234-GridMaster.bin` (those runs take less
damage); [L] `replays/community/bosses/OSRS-Hueycoatl-{1105,4052,4054}-rev237-LeaguesVI.bin`; [M]
`replays/bosses/OSRS-Huey-Mass.bin` (7 kills); [WIKI] OSRS wiki `The Hueycoatl` (oldid 15383996) and
`The Hueycoatl/Strategies` (oldid 15423972); [CACHE] OpenRS2 `DEFAULT_CACHE_ID`. UNVERIFIED = no recording or wiki
number. Ticks `tN` are [REC] ticks. Kill counts below are over every recording that has the phase.

## 1. Npcs and stats

| id | what | size | stand | notes |
|---|---|---|---|---|
| 14009 | The Hueycoatl, the head [CACHE, REC] | 7 | 11668 | level 642, hp 2500; SW tile (1509, 3290), faces south, never turns |
| 14011 | the head shielded [CACHE, REC t466] | 7 | 11672 | extra shield model 54463; keeps all ops |
| 14012 | the head knocked out [CACHE, REC t1141] | 7 | 11680 | ops off (enabled_ops 0) |
| 14014 | Hueycoatl tail [CACHE, REC t466] | 5 | 11722 | hp 300 |
| 14015 | Hueycoatl tail (broken) [CACHE, REC t917] | 5 | 11722 | Attack op on at each jump (0b00010), off when down |
| 14017 | Hueycoatl body [CACHE, REC t1] | 1 | none | hp 250; five of them |
| 14018 | Rubble [CACHE, REC t62] | 1 | none | a dead segment, no ops |

[WIKI] every part: attack 150, strength 50, defence 125, ranged 50, magic 50; aggressive +100 melee, +250 ranged, +200
magic; defence stab +100, slash +100, crush +0, magic +200, ranged +350 (all ammo); 60% earth weakness (engine,
`src/shared/npcstats.ts`); immune to poison, venom and freezes; Draconic (dragonbane weapons; not modelled).
Every form change is a transformation of the same npc in the recordings (same index): the sim uses
`ctx.transformNpc` for the segments (Rubble), the head (shield, unshield, knockout) and the tail's break, so the
player's attack and hits in flight carry over. The broken tail keeps 1 hp in the sim so it stays a live npc that can
still jump.

## 2. Arena

Map square 23,51 (region 5939), plane 0. The player enters at (1529, 3284) [REC t15]. The segments (npc tile -> coil
loc, shape 10) [REC t1, CACHE map]: (1530, 3276) -> 55243 at (1530, 3275) rot 1; (1524, 3277) -> 55243 at (1523, 3276)
rot 3; (1527, 3273) -> 55246 at (1527, 3271) rot 1; (1524, 3270) -> 55243 at (1523, 3269) rot 2; (1520, 3273) -> 55243
at (1519, 3273) rot 0. The path up is closed by loc 55206 at (1515, 3268) (3x6; its collision is the 3x2 gap
x 1515-1517, y 3270-3271 [CACHE]); 55207 is the same model with no collision. After a kill the barrier respawns as
55208 and becomes 55206 again 9 ticks on ([G] 3399 t1479 -> t1488; it takes no hurt anim then). The tail's holes are
map locs 55241 at (1502, 3281) and (1520, 3281); the tail stands with its SW tile on (1502, 3281) or (1518, 3281).

## 3. The phases [REC, G, L, M]

1. Body: the segments take normal damage. Each death: the npc becomes Rubble, the coil plays 11687 (11688 diagonal),
   the barrier plays 11706, synth 9664; 3 ticks later the coil loc becomes the empty cave 55242 / 55245 (t62 -> t65).
   The fifth: the barrier plays 11700, synth 9602, message "The Hueycoatl shifts, opening a path up the mountain.",
   and 9 ticks later the barrier loc becomes 55207 (t250 -> t259). The head takes damage in this phase too ([G] 3400
   t54: a 2 lands on it).
2. Summit: the head takes damage. It shields on the hit that takes it to 1250 or less ([WIKI] "50% or less"; [REC,
   G, L, M] every shield; the solo kills at 1250-1338 damage taken, the overshoot not refunded): it plays 11676, becomes 14011,
   synth 9609, message "The Hueycoatl shields itself!", and the tail is added on the east side (t466).
3. Shielded: the head takes no damage (message "The Hueycoatl has protected itself and is immune to damage." on an
   attack). The tail's cycle (t466-917, the same in every kill): it jumps west the next tick with seq 11720, an instant
   face to (1507, 3283) / (1513, 3283) and its Attack op on; it slams 2 ticks after each jump; it plays 11721 with
   its Attack op off 36 ticks after the first jump and 34 after the others, and jumps to the other hole 2 ticks
   later. Hits landing on the 11721 tick still count; none land in the 2 hidden ticks after.
   Tail damage [WIKI Strategies]: capped at 4, or 9 when crush is the player's highest attack bonus, "in addition to
   having all missed hits rounded up to 1". The recordings bear the 1 out only with the crush cap: [REC] (a slash
   axe) splats 0-4 with 70 zeros of 204; [G] 3399 / 3400 (crush) 1-9 with no zero in 449. The sim reads the hit's
   `attackBonuses` (ties count as crush highest, UNVERIFIED).
4. Final: the tail dies (t917): seq 11723, form 14015, the head screeches (11677), synth 9678; the next tick "The
   Hueycoatl's shield falls!"; 3 ticks on the head plays 11678 and is 14009 again, synth 9655 (22 of 22 kills).
   The broken tail plays 11721 at +4 (22 of 22), then comes up 13 ticks after each symbol cast (the first jump
   18-30 ticks after the break, always cast + 13 in 11 of 11 kills: t934 -> t947), slams 2 ticks after the jump and
   goes down 6 ticks after it (t947 -> t953).
5. The head at 0: knockout 11679, form 14012, and the tail plays 11721 that tick, up or down (t1141, [G] 3399 t812
   and t1786). No shockwave hits on that tick ([G] the 3 slams of 42 that missed fell on it). The sim ends the fight 3
   ticks later (the seq's length; the game respawns her later).

## 4. Rain fire [REC, G, L, M]

The head plays its attack seq and a spotanim on itself (slot 0): melee 11669 + 2968, ranged 11670 + 2971, magic 11671
+ 2974; shielded 11673 / 11674 / 11675 with the same spotanims. These are sent to the player alone
(npc_anim_specific); everyone else sees 11669 (356 of 356 attack ticks). 4 ticks later (366 of 366 attacks) a
feather falls from a tile beside the player: projanim 2969 / 2972 / 2975, start height 900, end 200, angle 80,
flight 210 cycles in the body phase and 150 after (every launch), with synth 9652 / 9671 / 9607 (melee / ranged /
magic, 366 of 366). On the landing tick the splash 2970 / 2973 / 2976 goes on the player (slot 2, 360 of 366) and
the hit lands; synth 9655 / 9608 / 9642 plays when it does damage (136 of 140 landing ticks with a damage splat, the
4 others with a splat over 2, likely another attack's; never on a 0). The prayer is read on the landing tick (t147, t305, t365: clicked that tick,
blocked). [WIKI] up to 14, 0-2 with the matching prayer ([REC, G, M] prayed splats 0-2 on 289 of 290).

The start tile, as an offset from the tile the player ended the last tick on: in the body phase always (-1, +1) (65
of 65); on the summit (0, +1) 128, (-1, +1) 122, (+1, -1) 49, (0, -1) 2 of 301. UNVERIFIED how the summit pick is
made: it is not the tile alone (12 of 81 tiles saw two offsets; under the head, (1512, 3289), every fourth or fifth
was (-1, +1) and the rest (+1, -1)). The sim draws 2:2:1. The three styles came up about evenly over 366 attacks; the
sim draws them evenly.

Cadence, anim to anim: body 20 (t36-236, 10 of 10). Summit: first at +24 after the path opens (16 of 19 kills, [M]
+23 three times), then 22, then 18, 18, 24 over and over (every gap of 19 kills; [L] 4054 26 in a row). Shielded: 15
(t476-911, 29 of 29; every kill). Final: 11, until a rain would fall a tick before a tail jump: it waits for the
jump and is 12 from then on (all 18 gaps of [REC], all 9 of the other short final phases; [G] 3274, a shared kill,
differs). First at +21 from entry (t36).
- Shield: at +8, or on the summit timer's own tick when that is 9-13 ticks away (15 of 19 kills: t466 -> t476 is the
  summit timer's +10). UNVERIFIED: three kills with the timer at +11 fired at +8, and [G] 3274 at +14.
- Break: the shielded 15-tick timer runs on, at least 5 ticks after the break (16 of 18 kills; [G] 3399 t1238 and
  3400 t110 fired at +6 where the rule says +5).

## 5. Glowing symbols [REC, WIKI]

A symbol loc 55209 (random rotation) on each tile plus map anim 3001 with a 120-cycle delay, area sounds 9755, 9688,
9691, 9685, 9650 (delays 4, 56, 60, 64, 116, range 31) at (1525, 3274) in the body phase and (1512, 3283) after; 4
ticks later the locs go, area sound 9612, and a player who ended the third tick on a symbol takes a typeless hit (every
cast of [REC] and [G] 3399 kill 4: struck exactly then). [WIKI] "up to 16"; recorded 12-19 ([M] 14, 17, 19; [L] 17,
18; [G] 12-19, the Grid Master runs taking less), so the sim rolls 13-19 (UNVERIFIED).

Tiles: the player's own tile in every cast; a fixed set (body phase: (1519, 3271), (1522, 3272), (1524, 3274),
(1526, 3275), (1527, 3277), (1529, 3274) on 95% of 22 casts; summit: x 1507, 1510, 1513, 1516 by y 3281, 3284, 3287 on
100% of 82); and random extras: 7-10 in x 1518-1529, y 3270-3278 (body), 4-12 in x 1506-1517, y 3280-3289 (summit).
UNVERIFIED: the sim draws the extras uniformly over the floor tiles of those boxes (never on a coil, the barrier or
another map loc of the symbol's shape).
Cadence: body 26 (t35-243), summit 26 (t273-455; [L] 4054 20 of 20), shielded 36 (t484-916), final 24 (t934-1126);
first at +20 from entry, +23 after the path opens (16 of 19 kills, [M] +24 three times), +18 after the shield (19 of 19).
Break: as if the shielded timer kept an 18-tick beat from the last cast and cast on every second beat; the
first beat after the break casts, at least 5 ticks on (17 of 18 kills: t916 -> t934 at +17, [G] 3399 t755 -> t796 at
+5, [L] 4052 at +15, [G] 837 at +9; the 18th, [M] t660, had no cast for 87 ticks).

## 6. Tail slam [REC]

The slam's origin is the tail's tip: (1505, 3282) on the west, (1519, 3284) on the east. Every floor tile of the box
x 1504-1521, y 3274-3289 within 16 tiles (Manhattan) of the origin gets a map anim at 30 + 15 * d cycles (195 tiles
west, 190 east, t469 / t507: delays and tile set match that rule exactly), its id the direction from the origin
(2977 S, 2978 W, 2979 N, 2980 E, 2981 SE, 2982 SW, 2983 NW, 2984 NE; the origin takes the tail's own direction).
Area sound 9573 at the tail's tile and 9568 at (1504, 3290) every 15 cycles from 45 to 255 (recorded with 255 twice).
The hit: on tick 1 + floor(d / 2) after the slam, a player who ended the tick before on a wave tile at distance d is
hit, with impact map anim (direction + 16) on that tile (21 of 21 slams in [REC], 39 of 42 in [G], the other 3 on the
kill tick). So running through the wave toward the origin (two tiles a tick) dodges it, as [WIKI] advises.
[WIKI] 20-25 typeless; recorded 21-25 on official worlds ([REC, M, L]), 18-22 in [G].

## 7. Sounds [REC]

Hurt sounds once per tick a part takes hits, 0s included: body and tail area sound 9594 range 8 at the npc's centre
tile (45 of 45 body hit ticks, 68 of 68 tail), the head 9596 range 10 at (1512, 3293) (81 of 81). Rain fire, phase and
symbol sounds are in 3-6.

## 8. Not modelled

- The seer and the three prayer pillars / braziers: [WIKI] a team of one or two cannot light them, so a solo fight
  ignores them.
- The respawn after the kill and the knock-back.
- Dragonbane weapons against her Draconic attribute (the engine has no dragonbane rule); venom immunity is data only.
- Attacks on the broken tail: the game gives it an Attack op while it is up; what an attack does is unrecorded, so the
  sim keeps it unattackable.

## 9. Replay check

`replay.test.ts` re-runs two recorded kills, [REC] (t15-1141) and [G] 3399 kill 4 (t1480-1786), from
`replay.fixture.ts` (generated from their transcripts): the player is put on the tile they ended each recorded tick on
and every part dies on its recorded tick. Then, tick for tick: every head and tail seq, every form change, every rain
attack, feather launch, flight and launch synth (and the body phase start tile), every symbol cast and whether it
covered the player, every strike, every tail jump (tick and hole), slam and wave hit on the player, every coil, cave
and barrier loc and loc anim, the messages and the phase synths match the recording. Rain styles, the summit start
tile and the symbols' extras are the rng's, so only their ticks are compared (the strike is checked against the
sim's own tiles). Two allowances, both recording artefacts: [G]'s path and shield-up messages are logged a tick
after their effect, and its first barrier hurt anim is missing (the barrier was still its respawn loc).
Fixed by this check: the summit rain cadence, the shield and break timers, the final rain lock, the tail's jumps
following the symbol casts, the tail going down on the knockout, no wave hit on the knockout tick, the rain
synths and splash tick, the hurt sounds, and symbols replacing a coil.

## 10. UNVERIFIED

- How the summit feather's start tile is picked; the melee feather rolls against stab defence.
- The first shielded rain when the summit timer is 11 ticks away (three kills fired at +8).
- The symbol extras' distribution; lightning 13-19 against the wiki's "up to 16" and [G]'s 12.
- Tail cap ties (crush equal to another bonus).
- The fight ends 3 ticks after the knockout (the sim's choice).
- Speed achievements: "in 2:30" read as at most 250 ticks of the fight's clock.

## 11. Needs from the engine

- Player hits on an npc land after the encounter's `onTickStart`; the game reads an npc's hits before its own turn.
  So a slam due on the knockout tick still plays and a symbol cast due on the tail's break tick still happens (the
  recordings have neither: [REC] t1141, [G] 3399 t791). The replay check lands its killing hits before
  `onTickStart` to stand in for that.
- Dragonbane weapons (the wiki's Draconic attribute).
- A hitsplat kind for the shielded tail: its damaging splats are hitsplat 18 (134 of 134 in [REC]; its 0s stay
  the block splat 12, the broken tail's are plain); the sim draws them as plain damage.
