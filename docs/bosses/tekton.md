# Tekton (Chambers of Xeric) - solo

Code: `src/content/tekton/` (export `tektonEncounter`). Numbers live in `data.ts` with their source. Tagged
`Unfinished` while the UNVERIFIED list below changes how the fight plays.

## 0. Sources

| recording | world / rev | team | mode | room rotation | Tekton |
|---|---|---|---|---|---|
| `replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin` | Grid Master, 234 | solo | normal | 0 | t934-952, killed in 4 ticks |
| `replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin` | Grid Master, 234 | 4 | normal | 2 | t2608-3125, 10 stances, 6 anvil visits |
| `replays/bosses/cox/OSRS-COX-CM.bin` | official, 240 | trio | CM | 3 | t1399-1498, first room |
| `replays/bosses/cox/OSRS-COX-CM2.bin` | official, 240 | trio | CM | 3 | t1265-1364, first room |

- `replays/bosses/cox/OSRS-COX-Solo.bin` has no Tekton room; `OSRS-COX-CM3.bin` only shows him walking at a distance.
- The only solo normal Tekton (843) dies before his first swing: every timing comes from the team and CM files
  (Grid Master keeps boss timing but boosts players, so its damage on Tekton is no evidence). CM timings match the
  normal file's in every rule below, so the Challenge Mode option changes only the wiki stats.
- Wiki: Tekton oldid 15395603 (infobox switch Normal / Enraged / Normal (CM) / Enraged (CM), Mechanics, Changes),
  Chambers_of_Xeric/Strategies (Tekton section). Cache: npc, seq, loc defs and region 13394.
- Transcripts give npc tiles in template coordinates, but at room rotation 2 the 4x4's recorded tile is its NE
  corner (rotation 3: another corner); only 843 (rotation 0) gives his SW tile directly.

## 1. Room

- Three Tekton room layouts sit side by side on plane 1: x 3264.., 3296.., 3328.. (regions 13138 / 13394), anvils
  (loc 29867 "Giant Anvil", 6x4) at (3278,5302) rot 0, (3303,5293) rot 3, (3340,5302) rot 0. The sim builds the
  843 layout: region 13394, plane 1, floor x 3335..3349, y 5286..5301, south corridor x 3343..3344 from y 5280,
  east exit y 5296..5297.
- The player starts at (3343,5286), just inside from the corridor (843 walked in up x 3343).
- Fire 30021 (2x2) at (3343,5281) closes the corridor when he first walks (843 t943) and goes out on his death;
  crystal 30017 (2x2) at (3350,5296) closes the exit and is smashed on his death (loc seq 7506, sounds 1021 and
  3821 delayed 5, range 10: 843 t953).
- Waiting SW tile (3341,5298) facing north (843 spawn); hammering SW tile (3341,5297), one tile further from the
  anvil (820 4 visits at rotation 2, CM1 CM2 at rotation 3, all the same one-tile shift).

## 2. Npcs and seqs

| form | npc | stand / walk | when |
|---|---|---|---|
| waiting | 7540 | 7473 / 7473 | at the anvil before the fight |
| walking | 7541 | 7476 / 7477 | walking to the player or the anvil |
| fighting | 7542 | 7480 / 7477 | combat stance (lobby npc) |
| walking enraged | 7543 | 7485 / 7486 | from the anvil |
| fighting enraged | 7544 | 7490 / 7486 | first 6 swings after the anvil |
| hammering | 7545 | 7473 / 7477 | at the anvil |

All size 4, one framemap (1668). Seqs: wake 7474, to anvil 7475 (delay 15), ready 7478 / 7488 (delay 30), rise
from the anvil 7487, defend 7481 / 7491, stab 7482 / 7493, slash 7483 / 7494 (90 cycles), crush 7484 / 7492,
death 7495 (90 cycles). Seq frame sounds (3834 steps, 3836, 3847, 3317 swings) are the cache's.

Stats [W]: hp 300 (CM 450), attack and strength 390 (585), defence and magic 205 (246), ranged 1; melee attack
+64; strength +20 (enraged +30); defence stab / slash / crush +155 / +165 / +105, enraged +280 / +290 / +180; max
hit 52, enraged 59 (CM 78 / 87). Recorded max on a recorder 48 (820; 55 swings matched to a hit across 820, CM1, CM2),
taken through Protect from Melee (see 4). Ranged does nothing and
magic a fifth [W]. Stats restore 1 per 15 ticks; since 29 Nov 2023 the anvil no longer resets his Defence [W].

## 3. Waking and the chase

- The player within 4 tiles woke him (843: at 6 tiles on t938, at 4 from t939, wake seq on t941): wake seq on W,
  walking form and the first step on W+2 (843, CM1, CM2; the 820 team's came 18 ticks later). The sim wakes him at
  edge distance 5 on the first tick the player is in range (UNVERIFIED: the distance, and the 2-tick wait 843 shows).
- He walks at the player (naive step) and takes his stance on the tick his step touches the player's side (843 and
  every 820 enraged stance, 6/6), or the next tick when the player came to him. In stance his tiles are solid [W].

## 4. Stance and attacks

- First swing 3 ticks after the stance (3/3), 2 when enraged (7/7); one every 3 ticks (every recorded gap).
- Stance lengths: the first is 9 swings (3/3); after the anvil, 6 enraged swings, the form turning back on the
  6th swing's tick (7/7), then 10 normal ones (5/5). The last swing's tick is the tick he turns to walk; the first
  step back is 1 tick later (CM1 CM2) or 2 (820, 6/6) - the sim uses 1. [WS] says 10-14 attacks.
- Style: stab, slash or crush with equal chances (139 swings: 36 / 54 / 49).
- Hit delay: stab and crush land 1 tick after the swing (crush 21/21, stab 12/13), slash 2 (20/21). He strikes the
  side he faces and his right-hand side [W, WS]; the sim lands the hit only if the player still stands on one of
  those two rows at the landing tick, so stepping off (the flinch method) avoids it.
- Protect from Melee does not block or reduce a swing: the 820 recorder prayed melee all fight (varbit 4118 on from
  t2623) and took 40 (t2717), 45 (t2719), 42 (t2726), 44 (t2731), 41 (t2737), 48 (t2874), 39 (t2958), all above half
  the max; CM2 t1336 35 through the prayer. The presets carry Piety only.
- The swing on the stance's last tick keeps its attack seq: no ready-to-idle seq (7479) on 8 of 9 recorded retreats.
- Spawn facing: north at rotation 0 (843); the rotated rooms record south (820 rot 2, CM1 CM2 rot 3).
- No player in reach on a swing tick: he leaves for the anvil without swinging [W, WS].

## 5. The anvil

- He steps onto the hammering tile on R, is snapped there (teleport) on R+1 and starts hammering on A = R+2 (8/8):
  seq 7475, hammering form.
- Heals every 3 ticks from A+3: 6, 6, 5, 3, 4, 4, 4, 3 heals (8 visits); each 1/90 of his max hp (10 of the CM
  trio's 900, 7/7; 85 in 820, 28/28) = 3 solo. He rises (7487) 3 ticks after the last heal (8/8) and walks in his
  enraged form 2 ticks later (8/8). The sim draws 3..6 heals uniformly (UNVERIFIED).
- While he hammers, player hits do nothing: "Tekton's anvil protects him from your attacks." (CM1 t1448).
- Sparks: a volley on each tick of the room's 4-tick clock (in phase with his wake tick, 3/3 files) from A through
  his rise + 1 (8/8 visits). Each lava source sends one spark per volley in teams; in the CM trio sources 1 and 2
  always shared a target (9/9), so a lone player gets those two. Spark: spotanim 660 from the source tile to the
  player's tile, start cycle 0..30, end 85..140, angle 20..25, heights 0; launch sound 155 at the source delayed
  by the start cycle; blast mapanim 659 and sound 156 at the target with delay 0..5 (152/152) on launch +
  ceil(end / 30) (152 pairs land 2-5 ticks after launch). 10-20 typeless in a 3x3 [WS]; recorded hits 13-16 (5/5).

## 6. Death

Seq 7495 on D; removed on D+3 with his journal (loc 30022, SW + (1,1), rot 3: 843 t952); fire out and crystal
smashed on D+4, when the sim counts the fight won.

## 7. Options, practice, presets

Mode (Normal / Challenge Mode), Sparks. Practice: back to the start, wake him, send him to the anvil, heal him.
Presets: Inquisitor's mace, Scythe of Vitur (jab, crush), elder maul with Bandos; each carries a dragon warhammer
for the opening drain where it fits, brews, restores and divine super combats.

## 8. UNVERIFIED and not modelled

- Spark sources in the solo room: room A's four recorded sources ((3271,5291) (3284,5285) (3290,5300) (3276,5306))
  moved by the anvil offset (+62, 0), the second moved 2 tiles further east off the corridor floor.
- Whether the other two lava sources fire at a lone player; the anvil heal count distribution; the wake distance;
  the first return step (+1 or +2); spark damage (wiki 10-20).
- Team scaling (hp, defence, sparks per player, his random turns between players) - the fight is solo.
- Not modelled: the first dragon warhammer / elder maul special always hitting and the Bandos godsword's minimum
  drain [W]; "stomp" damage under him while he walks back [WS]; the crystal's removal after D+4.

## 9. Needs from the engine

- A guaranteed first hit for the first dragon warhammer / elder maul special, and a minimum Bandos godsword drain,
  per npc (the encounter API sees only the landed damage).
- A way to set an npc's current Defence level (the 1-per-15-ticks restore assigns `npc.defence` directly, as the
  Maggot King does).
