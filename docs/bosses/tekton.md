# Tekton (Chambers of Xeric) - solo

Code: `src/content/tekton/` (export `tektonEncounter`). Numbers live in `data.ts` with their source.

## 0. Sources

| recording | world / rev | team | mode | room rotation | Tekton |
|---|---|---|---|---|---|
| `replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin` | Grid Master, 234 | solo | normal | 0 | t934-952, killed in 4 ticks |
| `replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster.bin` | Grid Master, 234 | solo | normal | 2 | t14902-14943, one stance |
| `replays/community/bosses/OSRS-Yama-3389-rev235-GridMaster.bin` | Grid Master, 235 | solo | normal | 3 | t3069-3125, one stance |
| `replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin` | Grid Master, 234 | 4 | normal | 2 | t2608-3125, 10 stances, 6 anvil visits |
| `replays/bosses/cox/OSRS-COX-CM.bin` | official, 240 | trio | CM | 3 | t1399-1498, first room |
| `replays/bosses/cox/OSRS-COX-CM2.bin` | official, 240 | trio | CM | 3 | t1265-1364, first room |
| `replays/community/agility/Other/OSRS-Agility-Other-*.bin` (eight: 20241215T1033, 20241216T0730, 20241218T0559, 20241218T1438, 20241218T1552, 20241219T1557, 20241222T1454 rev 227, 20260209T1842 rev 236) | official (mostly Leagues) | teams | normal | 3 (one 1) | 37 anvil visits |

- Search: every `_transcripts/poh` transcript (3237 files) grepped for npc lines of ids 7540-7545 in both name forms,
  plus the recording index by actor id; the files above are every hit with a fight. `OSRS-COX-CM3` only shows him
  walking at a distance, `community_misc_OSRS-Session-2528-rev229` four lines, `OSRS-COX-Solo` no Tekton room.
- No solo fight reaches the anvil (the three solo kills are Grid Master, over before his first visit). Grid Master
  keeps boss timing but boosts players, so its damage on Tekton is no evidence. CM timings match the normal files'.
- Wiki: Tekton oldid 15395603 (infobox switch Normal / Enraged / Normal (CM) / Enraged (CM), Mechanics, Changes),
  Chambers_of_Xeric/Strategies (Tekton section). Cache: npc, seq, loc defs and regions 13138 / 13394.
- Transcripts give npc tiles in template coordinates, but at room rotation 2 the 4x4's recorded tile is its NE
  corner (rotation 3: another corner); only 843 (rotation 0) gives his SW tile directly. Size-1 tiles (players,
  spark sources and targets) need no change.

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
taken through Protect from Melee (see 4). Ranged does nothing and magic a fifth [W]. Stats restore 1 per 15 ticks;
since 29 Nov 2023 the anvil no longer resets his Defence [W].

## 3. Waking and the chase

- He wakes when the player comes within 4 tiles of his footprint: in both solo rotation-0/2 wakes the player stood 6
  off without waking him (3285 t14907-14910) and then 4 off, and the wake seq came 2 ticks after the first tick at 4
  (843 t939 -> t941, 3285 t14911 -> t14913). The sim reads the player's tile a tick late (npcs act first), so it
  waits one more tick. Walking form and the first step on wake + 2 (843, 3285, CM1, CM2; the 820 team's 18 later).
- Chase: his SW tile steps toward the player's tile, diagonal first (843 t943-945, 3285 t14915), and he takes his
  stance on the tick his step touches the player's side (843 and every 820 enraged stance, 6/6), or the next tick
  when the player came to him. In stance his tiles are solid [W] (the game adds loc 30023 under him: CM2 t1268).

## 4. Stance and attacks

- First swing 3 ticks after the stance (3/3, and 3285, 3389), 2 when enraged (7/7); one every 3 ticks.
- Stance lengths: the first is 9 swings (3/3); after the anvil, 6 enraged swings, the form turning back on the
  6th swing's tick (7/7), then 10 normal ones (5/5). The last swing's tick is the tick he turns to walk. [WS] says
  10-14 attacks.
- The first step back comes 1 or 2 ticks after that: 1 on 24, 2 on 20 of 44 (820 2 x6, CM1 CM2 1, 3389 2, the
  team raids 1 x22, 2 x13), with no link to the mode or the room clock; the sim draws it evenly.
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
- Stomp: a player under his footprint while he walks takes rapid stomp damage [WS]. Recorded once: 820 t2634-2635 the
  recorder stood under him as he walked and took 2 on t2635 and 1 on t2636, the tick after each. The sim hits 1-3
  typeless each tick he walks with the player under him.

## 5. The anvil

- He steps onto the hammering tile on R, is snapped there (teleport) on R+1 and starts hammering on A = R+2 (8/8):
  seq 7475, hammering form.
- Heals every 3 ticks from A+3, 3 to 6 of them: 3 x11, 4 x8, 5 x12, 6 x13 over 44 visits, with no link to his hp on
  arrival or the visit number, so the sim draws 3..6 evenly. Each heal is 1/90 of his max hp (10 of the CM trio's
  900, 7/7; 85 in 820, 28/28) = 3 solo. He rises (7487) 3 ticks after the last heal (44/44) and walks in his enraged
  form 2 ticks later (8/8).
- While he hammers, player hits do nothing: "Tekton's anvil protects him from your attacks." (CM1 t1448).
- Sparks: a volley on each tick of the room's 4-tick clock (in phase with his wake tick, 3/3 files) from A through
  his rise + 1 (8/8 visits). Two sparks per player in the room, at most four, one per lava source in order: teams of
  three and more get four (820 29/29, CM1 5/5, CM2 4/4; the trio's first target takes two, sources 1 and 2), a lone
  player two (team raid 20241218T1438 t1423-1511, the recorder out of the room: seven volleys of two at the one
  raider left, both at his tile). Spark: spotanim 660 from the source tile to the player's tile, start cycle 0..30,
  end 85..140, angle 20..25, heights 0; launch sound 155 at the source delayed by the start cycle; blast mapanim 659
  and sound 156 at the target with delay 0..5 (152/152) on launch + ceil(end / 30) (152 pairs land 2-5 ticks after
  launch). 10-20 typeless in a 3x3 [WS]; recorded hits 13-16 (5/5).
- Spark sources in the sim's room: room A's four recorded sources ((3271,5291) (3284,5285) (3290,5300) (3276,5306),
  all lava tiles, overlay 152) moved by the anvil offset (+62, 0), since room C's floor round the anvil is room A's
  moved by 62 [cache overlays]; the second sits by the south corridor, which is 2 tiles further east in room C, and
  moves with it (+64): (3333,5291) (3348,5285) (3352,5300) (3338,5306).

## 6. Defence drains [W Mechanics, WS]

- The first dragon warhammer or elder maul special always hits (any later one rolls as usual). A missed one still
  drains 5% of his current Defence. The Bandos godsword special drains at least 10 levels, hit or miss (its own drain
  by damage when that is more). Ornament versions count (ids in `data.ts` SPECIAL).

## 7. Death

Seq 7495 on D; removed on D+3 with his journal (loc 30022, SW + (1,1), rot 3: 843 t952); fire out and crystal
smashed on D+4, when the sim counts the fight won.

## 8. Options, practice, presets, tests

Mode (Normal / Challenge Mode), Sparks. Practice: back to the start, wake him, send him to the anvil, heal him.
Presets: Inquisitor's mace, Scythe of Vitur (jab, crush), elder maul with Bandos; each carries a dragon warhammer
for the opening drain where it fits, brews, restores and divine super combats.
`tekton.test.ts` pins every rule above and replays the 843 kill (`recorded.ts`): recorded player tiles and damage
in, wake t941, the walk tiles t943-945, stance t945, the swing t948 and death t949 out.

## 9. UNVERIFIED

- Stomp damage 1-3 (two recorded splats, 2 and 1, on Grid Master): an official recording of a player under him as he
  walks would settle it.
- Spark source tiles in room C (derived from room A and the cache): a room C (rotation 0) recording that reaches
  the anvil would settle them; they only move where the sparks fly from.
- A guaranteed warhammer special that rolls 0 counts as a miss (5% drain): the wiki says it always lands as a
  damaging hit; a recorded 0 there would show the rule.
- Wake at exactly 5 tiles: both solo wakes jumped from 6 to 4; a walk-in one tile at a time would settle it.
- Team scaling (hp, sparks per player, his random turns between players) - the fight is solo.
