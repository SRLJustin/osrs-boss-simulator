# Jad: TzTok-Jad (Fight Caves wave 63) and JalTok-Jad (Inferno), measured

Scope: everything an implementer needs to run a Jad encounter that times, looks and sounds like the game.
Notation: `T` = the server tick of Jad's attack animation (the `seq` on the NPC). `+n` = n ticks later.
Distances in tiles; projectile/spot times in client cycles (30 per tick, engine.md section 1).
Tags: [REC] measured from the replay index (files named by recording id),
[WIKI page oldid], [CACHE] decoded from OpenRS2 cache 2746 (rev 241), UNVERIFIED = not measured.

## 0. Evidence base and its limits

| npc | what | files (recording id, world) | attacks measured |
|---|---|---|---|
| 3127 TzTok-Jad | Fight Caves wave 63 | 550, 551 (3 Jads), 552, 83 (Leagues V, rev227); 3276 (2 Jads, Grid Master, rev234) | magic 49, ranged 54, melee 3 |
| 7700 JalTok-Jad | Inferno waves 67 (1 Jad) and 68 (3 Jads) | 1754, 198 (Leagues V); 3299 (Grid Master) | magic 21, ranged 24 |
| 7704 JalTok-Jad | Inferno wave 69 (Zuk wave) | 1754, 199 (Leagues V); 3299 (Grid Master) | magic 19, ranged 12 |
| 10623 JalTok-Jad | TzHaar-Ket-Rak's Challenges (1-6 Jads) | 25 files, 23 Leagues V + 2 normal (3886, 3891: walk-past only, no fight) | magic 920, ranged 896, melee 15 |

- There is **no official-world Jad fight** in the index (npc 3127: "0 official, 5 event-world";
  `npc 7700`: 0 official). Event worlds keep boss timing but boost the player, so
  timings, ids and rules below are good; player-side damage and accuracy numbers are not.
- recording 190/191/216 (index.csv "FightCaves") are TzHaar-Ket-Rak's Challenges: npc 10623/10624, never 3127.
  They are used only through the 10623 statistics.
- 10623 uses the 7700 model and animations and is the large sample for the prayer rule (section 4); its
  healer rules are the challenge's own (wiki: "needing to be untagged and directly next to Jad") - do not copy
  them to the Fight Caves.
- Local transcripts exist only for 3276 (`replays/_transcripts/poh/community_minigames_OSRS-FightCaves-3276-rev234-GridMaster.txt`)
  and 1754 (`replays/community/levi/rsprox-1754-rev227.txt`); the rest are index rows only.

## 1. NPC definitions [CACHE archive 2 group 9, decoded with the packet recorder's npc definition opcode table]

| id | name | size | stand / walk seq | model | resize (op 97/98) | stats att/def/str/hp/rng/mag | combat |
|---|---|---|---|---|---|---|---|
| 3127 | TzTok-Jad | 5 | 2650 / 2651 | 9319 | none | 640/480/960/**250**/960/480 | 702 |
| 7700, 7704, 10623 | JalTok-Jad | 5 | 7589 / 7588 | 33012 | 110/110 | 750/480/1020/**350**/1020/510 | 900 |
| 3128 | Yt-HurKot (FC) | 1 | 2636 / 2634 | 9326, 9328, 9327 (recol 908->148) | 35/35 | 140/60/100/**60**/120/120 | 108 |
| 7701, 7705, 10624 | Yt-HurKot (Inferno) | 1 | 2636 / 2634 | same | 35/35 | 165/100/125/**90**/150/150 | 141 |

Stats match [WIKI TzTok-Jad, JalTok-Jad 15316953, Yt-HurKot 15363464]. HP checked in [REC]: FC kills with no
healing total exactly 250 damage (550, 552, 551 #57170).

## 2. Animations, graphics and sounds per attack [REC]

| | FC 3127 | Inferno 7700/7704/10623 |
|---|---|---|
| magic attack seq | 2656 `lordmagmus_fire` | 7592 `jaltokjad_attack_magic` |
| ranged attack seq | 2652 `lordmagmus_smash` | 7593 `jaltokjad_attack_ranged` |
| melee attack seq | 2655 `lordmagmus_attack` | 7590 `jaltokjad_attack_melee` |
| block (when hit) | 2653 | 7591 |
| death | 2654 | 7594 |

Magic, all at `T+3` (48 of 49 FC attacks, 17+ of 21 Inferno; the miss is a Jad that died mid-attack):
- spotanim 447 `tzhaar_fire_spit_launch` on Jad, height 512;
- three projectiles from Jad's centre tile (SW + (2,2)) to the player, all `angle 16, progress 32,
  startheight 512, endheight 124` (packet units; rq README: /4 = engine units):
  - 448 `tzhaar_fire_spit_travel`: start 2, end `2 + 8*d`
  - 449 `tzhaar_fire_spit_follow_travel`: start 6, end `6 + 8*d`
  - 450 `tzhaar_fire_spit_end_travel`: start 10, end `12 + 8*d`
  - `d` = Chebyshev distance from the launch tile to the player's tile (checked: d 3->26, 4->34, 5->42,
    10->82, 3276 t18598..t18859; Inferno 13574 d5 -> 42).
- spotanim 157 `firewave_impact` on the player with `delay` = 448's end time (FC: delay 26/34/50/58/74 x40;
  Inferno 34/42/74/98).
- sounds: synth 159 at `T` (49/49 FC, 31/40 Inferno), synth 162 at `T+3` (48/49).

Ranged:
- no projectile (54/54 FC, 19/24 7700; the 5 "with projectile" rows are another Jad's magic).
- `T+3`: mapanim 451 `tzhaar_rock_smash`, height 92, on the target's tile (FC 37 on the player's recorded
  tile + 15 elsewhere - the player was mid-step; 7704: 10 on the glyph). spotanim 157 on the player with
  delay 60 (45 of 54 FC, 8 of 8 7700).
- sounds: none at `T` (matches the wiki "no initial range sound"), synth 163 at `T+3` (52/54 FC, 28/36 Inf).

Melee: no projectile or gfx; synth 408 at `T` (3/3 FC).
Death: synth 409 (+410) on the death tick. Block anim 2653 is followed by synth 410 at +1 (FC 125/157);
Inferno block 7591 plays synth 2700.

## 3. Timing

### 3.1 Hit tick (tick the hitsplat is sent; no hitsplat delay field, checked raw in 3276 t18599)
- **Magic: `T + 3 + floor((2 + 8*d) / 30)`** - d 0-3 -> `T+3`, 4-7 -> `T+4`, 8-10 -> `T+5`, 11-14 -> `T+6`.
  [REC] FC: et 26 -> +3 (x7), 34-58 -> +4 (x24), 74/82 -> +5, 90/98 -> +6; one et 66 at +5. So adjacent
  magic lands the tick it is launched (wiki "no delay when adjacent").
- **Ranged: `T + 5`** regardless of distance (FC 41 of 54 first-hit at +5; the rest are other sources'
  splats; Inferno 12+8 at +5).
- **Melee: `T + 0`** (same tick as the anim; 18 of 18 melee cases have the splat on `T`).

### 3.2 Attack speed [REC]
- FC 3127: 8 ticks (95 of 97 consecutive gaps; one 26 and one 55 where Jad relocated, one 4 = melee).
- Inferno wave 67 (7700, one Jad): 8 (8 of 8). Wave 68 (three 7700): **9** (25 of 25) [WIKI JalTok-Jad agrees].
  Wave 69 (7704): 8 (28 of 28). 10623: 8.
- Melee: next attack 4 ticks after a melee (551 t9165->t9169; 10623 207 t148/152/156; 191 t41/45)
  [WIKI "melee every 4 ticks"]. After magic or ranged the next is 8 (9 on wave 68).

### 3.3 First attack after spawn [REC]
- FC: `spawn + 4` (7 of 8 wave-63 Jads; 552 waited 53 ticks - player out of reach).
- Inferno wave 67: `spawn + 4` (3/3). Wave 68: the three Jads attack at `spawn + 4, + 7, + 10` in npc-index
  order (lowest index first; which spawn tile gets which index varies), then each on its own 9-tick cycle
  (1754 t17886, 198 t5027, 3299 t13567 all identical). Wave 69 (7704): `spawn + 6` (1754, 3299) / `+ 8` (199),
  and its first attacks target the Ancestral Glyph (projectile ends at (2272..2280, 5360..5361), no splat on
  the player) [WIKI "initially attempt to target the Ancestral Glyph"].

### 3.4 Death [REC, 23 Jads]
- Death seq on the killing hit's tick (20) or +1 (3). Despawn (`npc_del`) **6 ticks after the death seq**
  (22 of 23; 3299 7704 4).
- FC healers despawn 3 ticks after Jad despawns (550, 551 x3); Inferno healers on the same tick as their Jad.

## 4. Prayer: which tick decides

Protection bits: varp 83 (= varbit 4101) bit 12 magic (4096), 13 missiles (8192), 14 melee (16384).

**Magic and ranged are decided by the protection prayer active at the end of tick `T+3`** - the tick the
fireball / rock smash is sent - for both Jads, whatever the hit tick. On at `T+3` = 0 damage; turning it
on at `T+4` (still before a ranged splat at `T+5`) is too late. Read the state after the player's packets of
`T+3` are applied (engine.md section 2 order: a prayer clicked during tick `T+2 -> T+3` counts).

Scoring (lone attacks, exactly one splat on the player at the hit tick;
"bit ON -> dmg" are violations, the deciding offset has none):

| set | style | offset with 0 violations | ON at T+3: damaged / zero | OFF at T+3: damaged / zero | ON at T+4: damaged |
|---|---|---|---|---|---|
| 10623 (Leagues) | ranged | **+3 only** | 0 / 422 | 82 / 26 | 12 |
| 10623 | magic | **+3** (+5..+6 too few) | 0 / 161 | 8 / 0 | 2 |
| 7700+7704 | magic | **+3 only** | 0 / 25 | 4 / 0 | 1 (17917: 00001 -> 52) |
| 7700+7704 | ranged | none clean (2 Zuk-wave splats) | 2 / 23 | 4 / 1 | 4 (17832, 18099: on from +4 -> 68, 70) |
| 3127 FC | ranged | +3, +4, +5 (no case separates them) | 0 / 46 | 1 / 0 | 0 |
| 3127 FC | magic | +3, +4 | 0 / 46 | 1 / 0 | 0 |

- FC alone cannot separate +3 from later offsets (players there switch at +2/+3); the 10623 and Inferno
  samples do, and FC is consistent with +3 (patterns `000111` x6 ranged and `00011` x4 magic = on only from
  +3, all 0 damage). Treat FC = Inferno = `T+3` (UNVERIFIED on an official world).
- A held protection prayer blocks the whole hit: prayed-throughout 22 FC ranged, 24 FC magic, 141 + 88
  10623 attacks, all 0. No partial damage through prayer.
- Melee: splat on `T`, so the prayer must be on in tick `T` (551 t9165/t9169: on -> 0, 0; 15 unprayed
  melee hit 1-72; 3276 t18883: seq 2655 + synth 408 and a 70 on the player the same tick, Protect from Magic
  up; `replays/_transcripts/poh/bosses_OSRS-SixJads.txt` 10623: 10 of 10 melee splats on `T`, the next attack
  `T+4` 10 of 10). Too few prayed samples for anything finer. [WIKI TzTok-Jad: stab, "instant", "every 4 ticks"].
- Older notes said "IMPACT or the tick before" for ranged (engine.md section 6, margin 11.2):
  that was FC-only data; this table replaces it. The recorded CAST means the anim tick, not `T+3`.

## 5. Style choice, range, damage

- Magic vs ranged: uniform 50/50, independent of the previous attack [REC transitions 10623: magic->magic
  377, magic->ranged 390, ranged->magic 389, ranged->ranged 382; FC 20/25/24/26; 7700 17/15/15/14].
- Melee only when the player is in melee reach, and even then not always: adjacent-cardinal attacks FC
  melee 2 / magic 1 / ranged 1, 10623 melee 4 / magic 1 [REC; player tile = last recorded tile, so small
  counts]. UNVERIFIED: the melee probability (wiki implies random among the three) and whether diagonal
  adjacency counts (10623 diagonal rows show melee 6 but may be stale player tiles).
- Range: attacks seen at footprint (edge) distance 1-9 in FC and up to ~15 in 10623 [WIKI "up to 15 tiles"].
- Max hits [WIKI]: TzTok-Jad melee 97, ranged 97, magic 95; JalTok-Jad 113. Recordings cannot confirm
  (boosted event-world players): highest unprayed splats FC magic 57, FC melee 70, 7700 ranged 68, 7704
  ranged 70, 10623 magic 99, ranged 87 - all under the wiki max. Unprayed zeros: 10623 ranged 26 of 108
  (accuracy against boosted defence, not usable for official accuracy).
- Damage is rolled at `T+3` with the prayer; cap/roll handling follows engine.md section 6 (Jad is capped).

## 6. Healers (Yt-HurKot)

### 6.1 When they spawn [REC]
- **Fight Caves: when a hit lands on Jad (any splat, 0 included) and Jad's HP before that hit is below 150,
  4 healers spawn that tick.** It is the hit after the one that crossed 150, not the crossing hit:

  | file | HP after the previous hit (no spawn) | HP before the spawn-tick hit | spawn-tick splat |
  |---|---|---|---|
  | 83 | 137 (from 150) | 137 | 0 |
  | 3276 #1 | 131 (from 157) | 131 | 0 (7 ticks later) |
  | 3276 #2 | 138 | 138 | 34 |
  | 550 | 138 | 138 | 42 |
  | 551 #1 | 118 | 118 | 54 |
  | 551 #2 | 134 | 134 | 20 |
  | 551 #3 | 125 | 125 | 35 |
  | 552 | 117 | 117 | 96 |

  83 also shows the bound is strict: a hit landing on exactly 150 did not spawn them.
- **Inferno: on the hit that takes Jad below 175, same tick** (10 of 10: HP after the spawn hit 95-172,
  after the previous hit 179-314) [WIKI Yt-HurKot: "below 150 ... below 175"].
- Count: FC 4; Inferno wave 67 5, wave 68 3 per Jad, wave 69 (7704) 3 [REC + WIKI]. Once per Jad in every
  recording; the FC respawn after a full heal [WIKI] was never observed (UNVERIFIED).

### 6.2 Where they spawn [REC]
- FC: always the same four areas (8 of 8, independent of Jad's spawn point; a healer can spawn on Jad's
  footprint, 551 t9155): SW (2377..2379, 5071..5072), NW (2378..2379, 5105..5106),
  S (2402..2404, 5071..5072), SE (2417..2418, 5080..5082). The jitter inside each area is UNVERIFIED
  (pick one tile uniformly in those boxes).
- Inferno wave 67/68: random tiles within ~4 of the Jad footprint, e.g. Jad (2265,5347) -> (2262,5346),
  (2261,5354), (2265,5344), (2265,5353), (2270,5353). Wave 69 (Jad (2270,5347)): (2270,5352), (2272,5352) and (2271,5352) or (2271,5355) (1754, 199),
  always north [WIKI agrees].

### 6.3 Behaviour [REC 83, 3276, 1754 transcripts]
- Walk 1 tile per tick straight at Jad with the naive step (diagonal while both axes differ, then straight;
  3276 t18855: (2417,5082) NW, NW, NW, NW, then W, W).
- Heal anim 2639 every 4 ticks (576 of 578 gaps). Jad shows spotanim 444 `tzhaar_heal` (no hitsplat, no
  headbar change for heals). FC and Inferno healers heal Jad only from a tile touching his footprint (3276 raw
  transcript: 14 of 14 Jad heals at edge distance 1, none of the 8 heal anims at distance 3..9 put 444 on Jad;
  1754: first heals 1-3 ticks after spawn, as each one reaches the footprint edge), on the arrival tick too
  (3276 t18872). The 83 healer that healed 1 tick after spawn stood south of Jad's first tile (2418,5081),
  before he moved. Heal amounts [WIKI Yt-HurKot, Mod Ash]: FC flat +5 per healer per 4 ticks; Inferno 15-24
  per 4 ticks. The recordings cannot fit the amount (headbars only come with
  hits); FC healers also show HEAL splats (type 6) of exactly 5 on other healers (15 of 15), e.g. 83 t8775
  #58482 heals -> #58480 +5 [WIKI Fight Cave page: "sometimes heal themselves or adjacent Yt-HurKot"].
- Attacked: it faces the player on the hit tick and starts attacking (seq 2637) 2 ticks after the first
  hit on it (the large majority of 3128/10624 cases in 83, 3276, 550; a few at +3..+6, and three in 3276
  attacked 1-3 ticks before their first splat, i.e. on the player's attack, not the splat), then every 4 ticks [WIKI: crush, max 14 FC / 18 Inferno].
  **A healer fighting the player never heals Jad** [WIKI Yt-HurKot "attacking them will cause them to stop
  healing"]: its heal anim keeps its 4-tick cycle but the 444 and a +5 heal splat go to the most hurt Yt-HurKot
  touching it, itself included (3276 t18883 on itself, t18886 on its neighbour; 83 t8775, t8787); rq over 83,
  550, 552, 3276, 551: 444 landed on Jad only from healers not (or no longer) fighting.
- It gives up 4 ticks out of melee reach of the player and walks back to Jad (3276 #39942: swing t18865, chases
  t18866-18868, turns to Jad t18869, heals Jad t18872) [WIKI "they will quickly lose aggression"]. The count
  starts once it has reached the player: one tagged from range walks all the way over first (tagging healers
  off Jad from range is the standard Inferno play; the long walk itself is not measured, UNVERIFIED).
- Anims: ready 2636, walk 2634, heal 2639, attack 2637, block 2635, death 2638; despawn 4 ticks after the
  death anim (83: 4 of 4).
- Heals on a Yt-HurKot (itself or a neighbour, diagonal included: 3276 t18886 (2400,5083) -> (2401,5084),
  t25157 (2391,5068) -> (2390,5067)) put 444 on it at **height 64** with a +5 heal splat and **synth 167** the
  same tick (7 of 7 in 3276); heals on Jad have 444 at height 256 and no sound (11 of 11, every one from a
  cardinal edge tile; whether a diagonal corner tile heals Jad is not seen, UNVERIFIED).
- Sounds [REC 3276, both Jads]: synth 608 with every healer attack seq 2637 (31 of 31), synth 610 on every
  splat the player puts on a healer (26 of 26).

## 7. Movement

- Jad does not step while it can attack: 3276 (both Jads, 300 and 248 ticks of fighting at edge distance
  1-9) and 1754 (all Inferno Jads) have **no** Jad walk steps in the raw transcripts.
- It does relocate when it cannot: 83 Jad moved twice ((2418,5081) -> (2415,5085) -> (2413,5085), the 26- and
  55-tick gaps in 3.2). The trigger (line of sight vs range) and the step rule are UNVERIFIED (transcript not
  local); use the engine's NPC chase (engine.md sections 4-5) with Jad's 5x5 footprint.

## 8. Fight Caves wave 63 arena

- Region **9551** (x 2368..2431, y 5056..5119), plane 0. The cave is an instance; recordings print template
  coordinates (rq README), which are the region's own coordinates used here.
- Jad spawn points (SW tile of the 5x5), all seen [REC]: C (2398,5086) [3276, 550], S (2403,5071) [551],
  SW (2378,5071) [3276, 551], NW (2378,5106) [551, 552], SE (2418,5081) [83]. Spawn angle south. The wiki
  ties the point to the rotation ("same location as the first Tz-Kek in wave 3 and the off-coloured Ket-Zek
  on wave 62").
- Player start: wave 63 does not move the player; it starts on the tile wave 62 ended (seen (2396,5083),
  (2392,5081), (2398,5083)). The cave entry tile ("Wave: 1") is (2404..2410, 5102..5104) [REC 551, 552, 83,
  550, 3276]. For a Jad-only sim pick the start tile (UNVERIFIED which tile the game uses after a relog:
  wiki "middle of the room").
- Collision [CACHE region 9551 files 0+1, cache.md section 6 for the format]: blocked = terrain settings bit 1
  (1867 tiles) or a type 9/10/11 loc whose interact type is not 0 (rotated size) or a type-22 loc with
  interact type 1 (sulphur vent 11851, 23 tiles). Wall locs (types 0-3, 359 tiles) all sit on blocked tiles,
  so no edge walls cut the floor. Result: **2224 walkable tiles, one 4-connected area**; all 1257 tiles the
  recorded players stood on in this region are walkable (0 conflicts). The Italy/Dragon/Long rocks are the
  blocked notches in the edge. Mask (`.` walkable, `#` blocked), x 2370 (first column) to 2425:

```
5118 ########################################################
5117 ##################################...................###
5116 ##....................############...................###
5115 ##....................############...................###
5114 ##....................############...................###
5113 ##....................############...................###
5112 ##....................############...................###
5111 ##....................############...................###
5110 ##....................############...................###
5109 ##....................############...................###
5108 ##....................############...................###
5107 ##....................############...................###
5106 ##....................############...................###
5105 ##....................############...................###
5104 ##...................................................###
5103 ##...................................................###
5102 ##...................................................###
5101 ##...................................................###
5100 ##...................................................###
5099 ##..........................................############
5098 ##..........................................############
5097 #####.......................................############
5096 #####.......................................############
5095 #####.......................................############
5094 ###############.............................############
5093 ###############.............................############
5092 ###############.............................############
5091 ###############.............................############
5090 ###############.............................############
5089 ###############........................................#
5088 ###############........................................#
5087 ###############........................................#
5086 ###############........................................#
5085 ###############........................................#
5084 ###############........................................#
5083 ###############........................................#
5082 ###############........................................#
5081 #......................................................#
5080 #......................................................#
5079 #......................................................#
5078 #......................................................#
5077 #......................................................#
5076 #......................................................#
5075 #......................................................#
5074 #..........................................#############
5073 #..........................................#############
5072 #..........................................#############
5071 #..........................................#############
5070 #..........................................#############
5069 #..........................................#############
5068 #..........................................#############
5067 #..........................................#############
5066 #..........................................#############
5065 #...............########################################
5064 #...............########################################
5063 #...............########################################
5062 #...............########################################
5061 ########################################################
```

  Rows outside 5061..5118 and columns outside 2370..2425 are all blocked. The rule set is a first cut: build
  the real collision map in the engine (engine.md 3.6) and diff it against this mask. Projectile line of sight
  (blocksProjectile per loc) is not in this mask. Loc ids on the floor: 11847-11850 (type 22, 2283 tiles,
  interact 2, do not block), 11971 (type 10, blocks), 664-667 corpses (type 10, block).
- Inferno Jad tiles (SW of 5x5, region 9043): wave 67 (2265,5347); wave 68 (2265,5347), (2274,5346),
  (2268,5335); wave 69 (2270,5347) [REC 3 files each]. The Inferno arena itself belongs to the Zuk spec.

## 9. Wiki disagreements and open points

1. Prayer: the wiki strategy text ("if you switch while the projectile has already been unleashed, it will
   be too late") matches `T+3`, but precisely: a switch processed **in** the launch tick still counts.
2. FC healer trigger: wiki says "falls below 150"; recordings spawn them on the next hit after that (8/8).
   The Fight Cave page also says "half HP" and "upon reaching 150" - both wrong against the data.
3. FC heal range: Yt-HurKot page "more than 5 tiles away" cannot heal and "can still heal ... in combat with the
   player"; TzTok-Jad page "if they are hitting you, they WILL still heal Jad if they are close enough". 3276
   disagrees: Jad heals only from his edge, never by a healer still fighting (6.3).
4. Max hits, accuracy, healer heal amounts: wiki only.
5. Not measured: Jad's relocation rule (7), melee chance (5), FC healer respawn after a full heal (6.1),
   official-world confirmation of everything (no official Jad fight recorded).

## 10. State machine for an implementer

Per Jad (all ticks are server ticks; NPC step runs in engine.md section 2 step 2):

```
SPAWN(tile, variant):              # variant: FC | INF67 | INF68(k = 0,1,2 by index) | INF69
  hp = 250 (FC) or 350; healersSpawned = false
  nextAttack = now + {FC:4, INF67:4, INF68:4+3k, INF69:6}
  target = player (INF69: glyph until the player attacks it)
  attackSpeed = 9 if INF68 else 8

EACH TICK:
  if dead: if now == deathTick + 6: despawn (FC healers +3, Inferno healers now); return
  for p in pending (sorted by applyTick): if now == p.applyTick: apply p.damage to target
  if now == pendingRoll.tick (= T+3):                 # magic / ranged roll
      prayed = target.protect(style) after this tick's packets
      dmg = prayed ? 0 : roll(style)                   # max 95/97 FC, 113 Inferno
      magic:  send spot 447 on Jad (h512), proj 448/449/450 (Jad SW+(2,2) -> target tile),
              spot 157 on target delay = 2+8d; applyTick = now + floor((2+8d)/30)
      ranged: send mapanim 451 on target tile (h92), spot 157 on target delay 60; applyTick = now + 2
      synth 162 (magic) / 163 (ranged)
  if now >= nextAttack and target in range (<= 15, LoS):
      if target in melee reach and random picks melee:  # probability UNVERIFIED
          seq 2655/7590, synth 408, roll now with prayer after this tick's packets, apply now
          nextAttack = now + 4
      else:
          style = random(magic, ranged)                # 50/50, no memory
          seq 2656/7592 (magic, synth 159) or 2652/7593 (ranged)
          pendingRoll = {tick: now + 3, style}
          nextAttack = now + attackSpeed
  else if target not attackable: step toward target (engine chase, 5x5)      # rule UNVERIFIED

ON HIT LANDING ON JAD (dmg >= 0):
  FC:  if !healersSpawned and hp < 150 (before this hit): spawn 4 at SW/NW/S/SE areas; healersSpawned = true
  hp -= dmg
  INF: if !healersSpawned and hp < 175 (after this hit): spawn 5 (wave 67) or 3 (68, 69); healersSpawned = true
  seq 2653/7591 (block) when not mid-attack; if hp <= 0: seq 2654/7594, deathTick = now

HEALER (per Yt-HurKot):
  state HEAL: walk 1 tile/tick toward Jad (naive diagonal-first) until touching his footprint;
              every 4 ticks seq 2639, Jad spot 444, Jad hp += 5 (FC) or 15..24 (Inferno), capped at max
  each player splat on it: synth 610
  on first hit taken: face attacker; state FIGHT; first seq 2637 (+ synth 608) two ticks later, then every 4 ticks
              (FC: its heal cycle goes on, +5 splat, 444 h64 and synth 167 on the most hurt touching
              Yt-HurKot or itself, never Jad);
              4 ticks out of melee reach of the player: state HEAL
  FC: Jad back at full hp: the next hit under 150 brings the dead ones back, up to 4 (wiki, never recorded)
  on death: seq 2638, despawn 4 ticks later
```

Sources: replay index tables (events, positions) queried 2026-10-28; raw transcripts named in section 0; wiki
TzTok-Jad (rendered 2026-10-28), JalTok-Jad oldid 15316953, Yt-HurKot oldid 15363464, TzHaar Fight Cave
(rendered 2026-10-28); OpenRS2 cache 2746 index 2 groups 6/9 and index 5 groups 9551/9043; RuneLite
`cache/src/main/java/net/runelite/cache/definitions/loaders/MapLoader.java` and `LocationsLoader.java`
(byte formats only, BSD-2); the packet recorder's loc and npc definition decoders (our code).
