# Zuk: TzKal-Zuk (Inferno wave 69), measured

Scope: everything an implementer needs to run the Zuk wave (Zuk, the Ancestral Glyph, the Jal-Xil / Jal-Zek
sets, the wave-69 JalTok-Jad, the Jal-MejJak healers) so that it times, looks and sounds like the game.
Notation: `S` = the tick Zuk is added (`npc_add 7706`), `T` = the tick of Zuk's attack seq 7566, `+n` = n ticks
later. Distances in tiles (Chebyshev unless said); projectile/spot times in client cycles (30 per tick).
Tags: [REC] measured from the replay index and the two local raw transcripts,
[WIKI page oldid], [CACHE] decoded from OpenRS2 cache 2746 (rev 241), [HELPER] the helper overlays' own rule,
UNVERIFIED = not measured. Jad itself is in `jad.md` (7704 rows).

## 0. Evidence base and its limits

| rq file | recording id, world, rev | what it holds | Zuk attacks |
|---|---|---|---|
| 130 | 1754, Leagues V, rev227 | full wave 69 from the cutscene to the kill (S = 17962, death 18358); raw transcript local: `replays/community/levi/rsprox-1754-rev227.txt` | 52 (6 normal, 46 enraged) |
| 65 | 3299, Grid Master, rev234 | full wave 69 (S = 13646, death 13729, 88 ticks); raw transcript local: `replays/community/whisper/rsprox-3299-rev234.txt` | 9 projectiles (3 + 6) |
| 1986 | 199, Leagues V, rev227 | **logged in at wave 69** (no cutscene, glyph already on its row), to the kill (death t157) | 16 (9 + 7) |
| 304 | 198, Leagues V, rev227 | only the Zuk spawn (file ends S+18) | 0 |

- **All four are event worlds; there is no official-world Zuk fight in the index** (npc 7706: "0 official,
  4 event-world"). Event worlds keep boss timing but boost the player: every tick, id and
  rule below is good; damage taken / dealt and the fight's pace are not (3299 killed Zuk in 83 ticks).
- **No Jal-Xil / Jal-Zek set (7702 / 7703) spawns in any recording** (the kills were too fast); everything on the
  set timer is [WIKI] + [HELPER], with one constraint from the data (section 7.2).
- Movement steps are not in the index; glyph motion and the player's per-tick tile come from the two raw
  transcripts (130, 65). 1986's glyph is reconstructed from Zuk's projectile targets.
- Healers were never tagged in 65 or 1986; 130 tags all four (t18206..18268), so the tagged-healer rules rest on
  one file.

## 1. NPC definitions [CACHE archive 2 group 9, decoded with the packet recorder's npc definition opcode table]

| id | name (debug name) | size | stand / walk seq | model | stats att/def/str/hp/rng/mag | combat |
|---|---|---|---|---|---|---|
| 7706 | TzKal-Zuk (`inferno_tzkalzuk_placeholder`) | **7** | 7564 / - | 33011 | 350/260/600/**1200**/400/150 | 1400 |
| 7707 | Ancestral Glyph (`inferno_moving_safespot`, name `<col=00ffff>`) | **3** | 7567 / 7567 | 33036 | -/50/-/**600**/-/0 | 0 |
| 7708 | Jal-MejJak (`inferno_zuk_healer`) | 1 | 2867 / 2863 | 33099 | -/100/-/**75**/-/- | 250 |
| 7702 | Jal-Xil (wave-69 copy of 7698) | 3 | 7602 / 7603 | 33014 | 140/60/180/**125**/250/90 | 370 |
| 7703 | Jal-Zek (wave-69 copy of 7699) | 4 | 7609 / 7608 | 33000 | 370/260/510/**220**/510/300 | 490 |
| 7704 | JalTok-Jad (wave 69) | 5 | 7589 / 7588 | 33012 (resize 110/110) | 750/480/1020/**350**/1020/510 | 900 |
| 7705 | Yt-HurKot (wave 69) | 1 | 2636 / 2634 | 9326, 9328, 9327 | 165/100/125/**90**/150/150 | 141 |

- Matches [WIKI TzKal-Zuk 15316929]: 1200 HP, att 350, str 600, def 260, mag 150, rng 400, size 7x7.
  Wiki bonuses: melee defence +0/+0/+0, magic defence +350 (40% water weakness since 25 June 2025), ranged
  defence +100/+100/+100; offensive row "+0 +200 +550 +450 +550 +200" (column labels lost in the text dump;
  read as melee att +0, melee str +200, magic +550, magic dmg +450, ranged +550, ranged str +200 - UNVERIFIED
  labelling). Immune to poison, venom and burn.
- [WIKI Ancestral Glyph 15350504]: 600 HP "against other monsters"; [WIKI Jal-MejJak 15316954]: 75 HP (was 80
  until 30 June 2021), def 100, max hit 10, 40% water weakness.
- The glyph 7707 carries no Attack op and its own walk/stand seq 7567; it walks on the lava (blocked tiles), so it
  ignores collision.
- Zuk's head bar is headbar id 22 with fill out of 160: `fill = floor(hp * 160 / 1200)` (1168 -> 155, 1150 -> 153;
  t17975, 1986 t26).

## 2. Seqs, spotanims, projectiles, sounds [REC, CACHE]

### 2.1 Every id, and whether it is skeletal
Decoded from archive 2 groups 12 (seqs) and 13 (spotanims) with the opcode widths of
`skeletal-proto/seqops.ts` (op 13 = skeletal anim id). **None of them is skeletal**: all are classic frame seqs,
so the renderer needs no skeletal path for this encounter (`skeletal.md` lists only Sol / Ocellus ids). Control:
Sol 10874 decodes as skeletal (op 13 present) with the same reader.

| id | name | used by | frames / length (cycles) | skeletal |
|---|---|---|---|---|
| seq 7563 | zuk_spawn | Zuk on S | 70 / 210 | no |
| seq 7564 | (ready) | Zuk stand | 28 / 90 | no |
| seq 7566 | zuk_attack | Zuk on T | 31 / 90 | no |
| seq 7565 | zuk_defend | Zuk when hit (sent with the attacker's projectile delay) | 30 / 90 | no |
| seq 7562 | zuk_death | Zuk on the killing tick | 50 / 150, step 1 | no |
| seq 7567 | (glyph stand/walk) | glyph | 20 / 90 | no |
| seq 7568 | moving_safe_spot_hit | glyph, sent on T with delay = projectile end cycle | 20 / 60 | no |
| seq 7559 / 7560 | inferno_collapsing_wall_side_right / _left | loc anims on (2273,5364) / (2268,5364) at S+1 | 90 / 180 each, step 1 | no |
| seq 7561 | safe_spot_distructible_pillar_collapse | pillars (earlier waves) | 22 / 60 | no |
| seq 2864 | dagannoth_water_creature_spring_up | MejJak spawn | 10 / 42 | no |
| seq 2867 / 2863 | (ready / walk) | MejJak | 9 / 48, 9 / 47 | no |
| seq 2868 | dagannoth_water_creature_attack | MejJak heal throw and lava throw | 7 / 26 | no |
| seq 2869 | (block) | MejJak when the player attacks it | 6 / 30 | no |
| seq 2866 | dagannoth_water_creature_death | MejJak death | 10 / 237 | no |
| seq 7602-7613 | Jal-Xil (7602-7607) / Jal-Zek (7608-7613) | set (not recorded at wave 69) | 8-72 frames | no |
| seq 7588-7594, 2634-2639 | JalTok-Jad, Yt-HurKot | `jad.md` | | no |
| spot 1375 | inferno_zuk_projectile | Zuk's attack | model 33006, seq 7571 (12 / 60, loops) | no |
| spot 660 | wild_falloff_meteor_flying | MejJak heal and lava projectiles | model 14759, seq 3942 (5 / 10) | no |
| spot 659 | wild_falloff_meteor_blast | lava landing (mapanim) | model 14760, seq 3941 (37 / 178) | no |
| spot 444 | tzhaar_heal | on Zuk with every MejJak heal (and on Jad, `jad.md`) | model 9341, seq 2640, scale 200/200 | no |
| spot 1376 / 1377 | inferno_zek_projectile / inferno_xil_projectile | set | seq 7571 / none | no |
| spot 448-451, 157 | Jad's fire / rock | `jad.md` | seqs 2659 / 2660 / 693 | no |

### 2.2 Zuk's attack (every T)
- Seq 7566 on Zuk. Projectile **1375** from **(2271,5367)** (Zuk's SW (2268,5364) + (3,3), the centre of the 7x7)
  to the glyph (when the player is covered, section 4) or to the player (when not):
  `starttime 50, endtime 16 + 10*d, angle 0, startheight 390, endheight 124` (rev234 `map_projanim_v2`; the rev227
  `v1` packet prints the same heights /4 = 97/31), `progress 64` to the glyph, `128` to the player.
  `d` = Chebyshev distance from (2271,5367) to **the player's tile**, whatever the target: **61 of 61** attacks
  in 130 and 65 fit, and so does every 1986 attack with a known player tile; d is 9..12 in play (endtime 106/116/126/136) because the player row is
  5356..5358.
- To the glyph the packet's target is the glyph (rev227 prints its SW tile, rev234 its centre tile SW+(1,1)); the
  glyph gets seq 7568 with `delay = endtime` and **no hitsplat**. To the player the target tile is the player's
  tile at the start of T (130 t18040: aimed at (2278,5358), the player had run on to (2280,5358) that tick).
- Sounds: `sound_area 155` at (2271,5367), range 15, on T; `sound_area 156` at the target tile, range
  10, `delay = endtime` (every attack in 130 and 65).

### 2.3 Other sounds and messages [REC 130, 65]
- Cutscene: mesbox "A great power is starting to shake the cavern..." at S-4; the player is placed at
  **(2271,5356)** at S-2 with synth 1678 (3/3: 130, 65, 304); dialogue (TzHaar-Ket-Keh) "No! TzKal-Zuk's prison is
  breaking down. There's nothing I can do for you now, JalYt!" on S; synth 1487 at S+1 (with the loc anims),
  synth 3686 at S+2; game message `<col=ef1020>Wave: 69</col>` at S+8. Camera: `cam_lookat (2268,5368)`,
  `cam_moveto (2275,5347) height 1000` during the cutscene (3299 t13640s).
- Wave 69 starts 14 ticks after "Wave completed!" of wave 68 (S = completion + 14 in 130 and 65).
- Enrage: game message "TzKal-Zuk has become enraged and is fighting for his life." on the enrage tick (3/3).
- MejJak throw: `sound_area 155` at the healer's tile, range 8, `delay 51`, on every throw.
- Death: synth 409, midi 147, jingle 76 (Leagues; 65 also 283) on the death tick; each MejJak plays sound 900
  on that tick and sound 899 with its death seq one tick later.

## 3. Zuk's attack timing

### 3.1 Speed [REC]
- **10 ticks** before the enrage (5 + 2 + 8 gaps in 130 / 65 / 1986, all 10), **7 ticks** after it (46 + 5 + 7
  gaps, all 7) [WIKI 10 / 7].
- First attack: **S + 21** after a fresh wave start (130: 17962 -> 17983; 65: 13646 -> 13667). It is the tick the
  glyph first reaches a corner (section 4.1), so it is 12 ticks after the glyph's first sideways step at S+9.
  [HELPER] The overlays count 12 from the first x change, with the note "could be 10 or 11":
  **12 is right** (2/2).
- After a relog (1986: logged in, `Wave: 69` at t14, glyph already on (2270,5360)) the first attack came 13
  ticks after the npcs appeared, one tick **before** the glyph reached the corner, and the whole fight kept that
  phase (targets 2282, 2278, 2268, 2258, 2262, 2272 instead of 2283, 2277, 2267, 2257, 2263, 2273). Matches the
  wiki warning that resetting "causes Zuk to attack at different times". The relog rule itself is UNVERIFIED.
- Enrage: **the next attack is the last attack + 7** (3/3: 65 last 13687, enrage 13693, next 13694; 130 last
  18033, enrage 18036, next 18040; 1986 attack on 107 = the enrage tick, next 114). The attack timer simply
  switches length; nothing is reset. [HELPER] The overlays re-arm 7 on the first attack seen more
  than 3 ticks after the healers spawn - it misses the 18040-style attack 4 ticks later only by luck of the 3.
  UNVERIFIED: what happens when the enrage lands 8 or 9 ticks after the last attack (last + 7 already past).

### 3.2 Hit tick and the deciding tick [REC]
- **Decision on T**: on T Zuk targets the glyph or the player (section 4), using the glyph's tile **after** its
  step on T (the glyph has the lower npc index and moves first) and the player's tile **before** the player moves
  on T (npc phase before player phase, `engine.md` 2).
- **Hit on the player: `T + floor((16 + 10*d) / 30)`** = T+3 for d 9..10, T+4 for d 11..12 (130: 18043 +3 d9,
  18064 +3, 18107 +4 d11, 18232 +3, 18274 +3; 65: 13719 +4, 13726 +4; 1986: 132, 139, 146, 153 all +4 d11).
  The hit lands where the player is then; moving after T does not dodge it (all 11 landed).
- Prayer: none. The attack is typeless (magic + ranged hybrid) and no protection prayer reduces it [WIKI]. It
  cannot be tick-eaten [WIKI].

### 3.3 Damage [WIKI]
- One roll `0 .. 148`; 148 = the average of the magic max 128 and the ranged max 169. Accuracy: the average of the
  player's effective ranged and magic defence rolls against the average of Zuk's effective ranged and magic
  accuracy (Mod Ash, cited on the wiki page). Melee max 251 is never used.
- [REC] cannot check it (boosted event-world defence): unprotected hits 88, 28, 36, 16, 55, 78, 82, 2, one 0
  (blue splat, 1986 t139), two saved by Leagues relics. The 0 shows the accuracy roll can fail.

## 4. The Ancestral Glyph (7707): movement and cover

### 4.1 Movement [REC 130, 65 raw transcripts; 1986 from projectile targets]
- Spawn on S at **(2270,5363)** (SW of the 3x3), spawn angle south. Steps **south** S+2, S+3, S+4 to (2270,5360),
  stands S+4..S+8 (5 ticks on that tile), then walks along **y = 5360** one tile per tick, starting S+9.
- Corners: **SW x 2257 (west) and 2283 (east)** - the glyph covers x 2257..2285, the full arena width (section 9).
- **It stands on a corner tile for 5 ticks** (the arrival tick + 4 ticks without a step), then walks back: 26
  steps between corners, **30 ticks corner-to-corner, a 60-tick full cycle** (130: east corner at 17983, 18043,
  18103, ..., 18343; west at 18013, 18073, ..., 18313; 65: west 13667, 13727, east 13697). The same 5-tick stand
  happens on (2270,5360) before the first move. [WIKI Strategies: "pausing for approximately 5 ticks"]
- First direction: east in 130, west in 65 - so it is chosen per run (UNVERIFIED odds; wiki: since 15 March 2018
  it "remembers which way it will begin travelling" across a relog). The first corner is 13 steps away either way.
- [HELPER] The overlays track the corners from where the glyph stops and use
  4 stand ticks on leaving a corner - consistent with 4 stand ticks after arrival. Its
  prediction `x +- ticksTilZukAttack`, reflected at the corner minus the stand ticks, is right for this motion.
- Phase: because 10 divides 30, pre-enrage attacks see the glyph at the same six SW x values every cycle: the
  corner (arrival tick), corner -+ 6, then 2267 / 2273 after 10 more steps. From the east-first start:
  2283, 2277, 2267, 2257, 2263, 2273, repeat (130, 6/6); west-first: 2257, 2263, 2273, 2283, 2277, 2267 (65).
- It disappears with Zuk (npc_del 5 ticks after Zuk's death seq, 3/3). It is never destroyed in a recording.

### 4.2 Cover rule (which tick and which tiles decide)
- **The player is covered if, at the start of T, their tile is in x `gx-1 .. gx+3`, y `5356 .. 5358`**, with `gx`
  the glyph's SW x after its step on T. Covered -> projectile to the glyph, no damage; else -> projectile to the
  player. **59 of 60** attacks in 130 + 65 fit (covered at offset -1: 7, 0: 11, 1: 13, 2: 9, 3: 12; hit at offset
  -2: 3, 4: 1, 5: 1, 7, 14, 19); the 1986 attacks with a known player tile (t37, 114, 128..156) fit too.
  [WIKI Ancestral Glyph: "a 5x3 area ... extends 3 to the first 3 rows along the northern wall"]
  [HELPER: x-1..x+3, y-4..y-2 of the glyph SW - the same box].
- The one exception: 130 t18292 - glyph moving west to 2278, player at 2282 (offset 4) at the start of T, glyph
  targeted (not hit); 130 t18061 is the same geometry (moving west, offset 4, player running west 2 tiles) and the
  player was targeted. Nothing in the packets separates them; treat offset 4 as uncovered (the majority and the
  wiki) and note it UNVERIFIED.
- Y extent: only rows 5356 and 5358 were tested (every player tile in wave 69 is y 5356..5358, x 2258..2283);
  5357 and the "3 rows" bound are [WIKI] + [HELPER].
- Using the post-move glyph and the pre-move player is what the data needs: 130 t18040 (glyph 2279 -> 2280,
  player 2278 -> 2280) was a hit, which "pre-move glyph" or "post-move player" would call covered.

### 4.3 Safespots (pre-enrage) [WIKI Inferno/Strategies 15380843 tile-marker data, region 9043]
- Green (always covered on an attack tick before the enrage, from either start direction): **(2260,5358),
  (2266,5358), (2276,5358), (2282,5358)** - region tiles (20,46), (26,46), (36,46), (42,46). Check against the
  phases in 4.1: 2282 is offset -1 of 2283, 2276 is -1 of 2277 and +3 of 2273, 2266 is -1 of 2267 and +3 of
  2263, 2260 is +3 of 2257. 130 stood on 2282, 2266, 2260, 2266 at four of its six pre-enrage attacks.
- Red (no line of sight to Zuk, attacking from them drags the player toward the middle): **(2262..2264,5358)
  and (2278..2280,5358)** - region (22..24,46), (38..40,46) [WIKI]. The engine's LoS from the region's
  projectile-blocking locs should reproduce these six tiles; diff it against this list (not measured here).
- Weapon ranges: the corner safespots need 8 tiles to reach Zuk [WIKI].
- After the enrage (7-tick attacks) the fixed spots stop working; follow the glyph.
- Tile safespot areas (sim overlay, `src/content/zuk/safespots.ts`): [HELPER] the
  7x7 round the player minus every npc tile, marked per npc that can attack the tile now or after one predicted
  step (line of sight): Jal-Xil green, Jal-Zek blue, JalTok-Jad red only in melee distance, the Yt-HurKot (range 0)
  never. The helper overlays run this only before wave 69; the sim draws it in wave 69 too.

## 5. Phases and their triggers [REC 3/3 each]

HP walked from 1200 by the hit splats (exact while no heal; checked against the head bar).

| trigger | 130 (HP before -> after the hit) | 65 | 1986 | effect, same tick as the hit |
|---|---|---|---|---|
| HP below 600 | 603 -> 565 (t18015) | 613 -> 517 | 625 -> 592 | set timer pauses, +105 s (not visible; section 7.2) |
| HP below 480 | 484 -> 395 (t18021) | 517 -> 452 | 483 -> 453 | JalTok-Jad 7704 spawns (section 6.1) |
| HP below 240 | 266 -> 193 (t18036) | 318 -> 218 | 310 -> 199 | enrage message, 4 Jal-MejJak spawn, attack speed 7 |
| HP 0 | | | | death seq 7562; all other npcs die (section 8) |

- Each fires on the hit that takes HP below the threshold (strictly below; the 484 and 483 hits did not fire),
  once per run. [WIKI "at 480 hitpoints", "at 240 hitpoints"; MejJak page "at 20% health"] agree.
- The healers can heal Zuk back above 240 and higher (130 reached head bar 137/160, ~1030 HP, by t18292); the
  enrage and the 7-tick speed stay (all 46 later gaps were 7), and no second Jad / healer wave spawned while
  falling through 480 / 240 again. So every threshold is one-shot.

## 6. Adds

### 6.1 JalTok-Jad 7704 [REC 3/3, details in jad.md]
- Spawns on the below-480 hit at **(2270,5347)** (SW of 5x5), angle north-west (130). First attack S_jad + 6
  (130: 18021 -> 18027; jad.md 3.3 has +6/+6/+8), **at the glyph** (glyph hitsplats type 17 from Jad: 130 79, 53,
  87, 56, 21, 63, 46, 64; 65: 111, 1, 51, 22, 98), until the player attacks it. 8-tick cycle, prayer at T+3,
  healers (3 x 7705 on its below-175 hit at (2270,5352), (2272,5352) and (2271,5352) or (2271,5355): 1754 t18100, 199 t79) - all as `jad.md`.
- The set timer resumes when Jad spawns [WIKI].

### 6.2 Jal-MejJak 7708 (Zuk healers)
- Spawn on the below-240 hit, seq 2864, angle south, at **(2262,5363), (2266,5363), (2276,5363), (2280,5363)**
  (3/3 files, same four tiles) - on the lava in front of Zuk, out of melee reach.
- Healing (untagged): seq 2868 every **3 ticks** starting spawn+4, with projectile 660 from its tile to Zuk's SW
  (2268,5364): `start 0, end 90, angle 16, progress 64, startheight 70, endheight 128` (rev234; v1 17/32);
  **heal splat (hitsplat type 6) on Zuk 4 ticks after the throw** (spawn+8, then every 3), one per healer, with
  spot 444 on Zuk the same tick (65 13701.., 130 18044.., 1986 115.., 3/3). Amounts [REC]: 15..24, 227 splats
  (130: 15-24 x 124 plus 2, 11, 13 once each - probably capped or another source, UNVERIFIED);
  [WIKI MejJak "15-24 every three ticks"; Strategies "15-25"].
- Tagged (130 t18206+): the player's attack plays seq 2869 (block) on it; once the first hit lands it stops healing
  (its next throw, hit + 1, already goes at the player's area) and every 3 ticks throws **3 projectiles 660** at
  random tiles in front of it: `start 0, end 90, angle 40..50 (random), progress 0, startheight 17, endheight 0`
  (v1 units) to tiles with **y 5355..5358** and x about -4..+5 of its own x; each lands at throw + 3 with
  **mapanim 659** on the tile. **Damage: the player takes one hit if their tile at the start of the landing tick is
  within 1 tile (3x3) of a landing tile** (130: 9 of 9 such landings hit, 19 of 19 others did not); values 5..9
  [REC], 5..10 [WIKI, max 10]. Prayer does not block it [WIKI].
- It cannot be attacked again for a few seconds after being tagged [WIKI Strategies]; UNVERIFIED in recordings.
- Death seq 2866; despawn 3 ticks after it (65, 1986: died with Zuk; 130: tagged and killed one by one).

### 6.3 Jal-Xil 7702 and Jal-Zek 7703 (the set) [WIKI only]
- A set = one Jal-Xil (ranger, 3x3, 125 HP, ranged max 46, crush melee 19, ranged attack +40, 4-tick, melee even
  diagonally) and one Jal-Zek (mager, 4x4, 220 HP, magic max 70, stab melee 52, magic attack +80, 4-tick, can
  resurrect dead monsters). [REC] wave Jal-Xil 7698 / Jal-Zek 7699, event worlds only: highest splats at their
  hit ticks 39 ranged, 57 magic (crowded waves, so an upper bound) - under the wiki max. They spawn "behind
  the player" [WIKI Strategies]: the west corner safespot (2260,5358) needs 6 tiles of range to the mager, the east one (2282,5358) 5 to the ranger, so the sim puts the mager (4x4) SW at (2257,5349) and the ranger (3x3) SW at (2282,5351), straight south of each corner (the distances are the wiki's, the tiles UNVERIFIED; never recorded). They attack the glyph from any range without walking to it (UNVERIFIED in game; Jad the same) until the player attacks them, then
  the player. The glyph falls after taking 600 of their (and Jad's) damage, after which every Zuk attack hits.
- Their behaviour is the regular-wave behaviour; Jal-Zek's resurrect has nothing to revive in wave 69 except
  what died this wave (UNVERIFIED).

## 7. The set timer

### 7.1 Rules [WIKI Inferno 15382210 + Strategies 15380843, HELPER]
- First set: "after the shield has done a complete rotation (e.g. left -> right -> left)" [WIKI Strategies].
- Then every **3:30 (350 ticks)** after the previous set. At **600 HP** the timer pauses and **1:45 (175
  ticks)** is added once; it resumes when Jad spawns (below 480).
- [HELPER] The spawn timer: 210 s, +105 s on pause, pause while 480 <= hp < 600, resume below 480;
  it only (re)starts on a mager spawn, so it does not time the first set at all, and if no set has spawned when
  Zuk crosses 600 it never adds the 105 s and starts a fresh 210 s at the Jad spawn. Wall-clock seconds, not
  ticks.

### 7.2 What the recordings say
- 130 ran 53 ticks before the 600 crossing (S+53), paused until the Jad spawn (S+59), then 337 more ticks to the
  kill (S+396) **with no set**. Any first-set time of "one rotation" (S+81, or S+21+60) would have spawned a set
  in that window (53 + 337 = 390 running ticks, minus 175 added = 215 > 81). So either the first set uses a much
  longer timer (> 213 running ticks if the +175 applies, > 388 if not), or crossing 600 before the first set
  changes it. 65 (88 ticks) and 1986 (148 ticks after login) are too short to say more. **The first-set time is
  open**; implement the wiki rule behind an option and say so in the UI. UNVERIFIED.

## 8. Death and end of the wave [REC 3/3]
- Death seq 7562 on the killing hit's tick. Every other npc dies the same tick: MejJaks take a type-17 hitsplat
  of exactly their remaining 75 (65, 1986), play 2866 one tick later and despawn at +3; Jad 7704 plays 7594 at +1.
- Zuk, the glyph and Jad despawn **5 ticks after the death seq** (3/3); the player is moved out of the instance
  on that tick (65: to (2494,5113)).

## 9. Arena

- Region **9043** (x 2240..2303, y 5312..5375), plane 0, an instance (recordings print template coordinates, which
  are the region's own). Map from OpenRS2 cache 2746 index 5 group 9043.
- Walkable floor [CACHE, the walkable-floor rules of `jad.md` 8: terrain bit 1 + type 9/10/11 locs with interact != 0 +
  type-22 interact 1]: **exactly the rectangle x 2257..2285, y 5329..5358, 870 tiles, one component**; everything
  else blocked (the lava, Zuk's ledge, the walls). Every recorded player tile in wave 69 is inside it.
- Rocky support pillars (npc 7709 `inferno_invisible_3x3`, size 3, at (2257,5349), (2267,5335), (2274,5351)) are
  removed when wave 66 completes (65, 304: all three on the "Wave completed!" tick, as 7710 for 3 ticks), so wave
  69 has none [REC].
- North edge: the player row closest to Zuk is y 5358; the glyph walks on y 5360 (its 3x3 covers 5360..5362);
  Zuk's 7x7 covers (2268..2274, 5364..5370); MejJaks stand on y 5363.
- Locs that change on S [REC 130, 65]: `loc_del` shape 10 rot 3 at (2270,5363) (the dormant glyph loc 30338, 6x3,
  added by the instance, not in the static map), and `loc_add` shape 10: 30340 (2267,5364) rot 1, 30342
  (2267,5366) rot 1, 30344 (2268,5364) rot 3, 30339 (2275,5364) rot 3, 30341 (2275,5366) rot 3, 30343 (2273,5364)
  rot 3 (`inferno_prison_wall_*_state2`, `inferno_collapsing_wall_side_*_state2`); loc anims 7560 on (2268,5364)
  and 7559 on (2273,5364) at S+1. 30343 / 30344 are "Falling rock" 5x2 with interact 0 (no collision).
- Spawn points: player (2271,5356) [3/3]; Zuk (2268,5364); glyph (2270,5363); Jad (2270,5347); MejJaks
  (2262|2266|2276|2280, 5363); Jad's healers (2270..2272, 5352..5355); set spawn tiles from the wiki ranges (6.3).

## 10. Player loadouts [WIKI Inferno/Strategies 15380843; REC for what the recordings used]
- Ranged is the main style (Zuk's magic defence +350 vs ranged +100); melee cannot reach Zuk. First-cape setup:
  twisted bow (or bow of faerdhinen / armadyl or zaryte crossbow with ruby -> diamond bolts) for Zuk, Jad and the
  mager; toxic blowpipe (dragon darts) for the ranger and the healers; Kodai / nightmare staff or ancient sceptre
  for barrages; Justiciar faceguard / Masori mask, necklace of anguish or rupture + occult, Dizana's quiver / Ava's,
  Masori or crystal + Virtus or Ancestral (ranged/magic hybrid), elysian spirit shield or crystal shield, zaryte
  vambraces / barrows gloves, avernic / pegasian boots, ring of suffering (ri) / lightbearer; Rigour and Augury.
  Mage-tank alternative: Tumeken's shadow + eye of Ayak in Torva/Oathplate/Ancestral with Elidinis' ward (f).
  Inventory: Saradomin brews, super restores, ranging/bastion, stamina (for following the glyph).
- Ranges that matter: twisted bow / bow of faerdhinen 10, armadyl / zaryte crossbow 8 (10 longrange), blowpipe 5
  (7 longrange), shadow 8 (10 longrange); corners need 8 to reach Zuk, the west corner 10 to reach Jad [WIKI].
- Recorded (event worlds): all three players used a bow with dragon arrows (seq 426 `human_bow`, spot 1116,
  projectile 1120: 33 / 93 / 50 shots), 130 also a blowpipe-type weapon (seq 11938, projectile 231 rune dart, 21
  shots) on the healers.
- Prayers through the wave: none against Zuk (typeless); protect from magic for the mager / Jad as usual; Rigour.

## 11. Wiki disagreements and open points

1. Shield pause "approximately 5 ticks": exact - 5 ticks on the corner tile, 4 of them without a step.
2. First set "after a complete rotation": contradicted by 130 (no set in 390 running ticks); open (7.2).
3. MejJak heal "15-24" (MejJak page) vs "15-25" (Strategies): recordings 15..24 plus three lower values.
4. Cover box 5x3: confirmed in x (59/60, one unexplained offset-4 case), y only on rows 5356 and 5358.
5. Enrage "3 ticks faster": confirmed; the switch is last attack + 7, not a reset.
6. Shield "true tile slightly ahead of where it visually is" [Strategies]: the server tile is the one in the
   packets, decided after its step on T; the sim must lerp the glyph like any npc and decide on the tile, not the
   drawn position.
7. Not measured: set spawn tiles and timing, glyph destruction (600 HP), MejJak re-attack cooldown, the relog
   phase rule, Zuk's accuracy and damage on official worlds, the no-LoS tiles from cache.
8. Approximations in the helper overlays: the healer type also covers 10624 (the TzHaar-Ket-Rak
   Yt-HurKot), which would flag "final phase" if one spawns in region 9043; the enrage re-arm (3.1) and the
   first-set timer (7.1) are approximations.

## 12. State machine for an implementer

All ticks are server ticks. Spawn order (npc index) must be glyph, then Zuk, so the glyph steps before Zuk
decides (`engine.md` 2 step 2).

```
WAVE START (S = wave 68 completion + 14; or a practice jump):
  S-4: mesbox "A great power is starting to shake the cavern..."
  S-2: placePlayer(2271,5356); synth 1678
  S:   loc_del (2270,5363) [dormant glyph 30338]; loc_add 30339..30344 (section 9)
       spawn glyph 7707 at (2270,5363) facing south; spawn Zuk 7706 at (2268,5364), seq 7563
       dialogue Keh "No! TzKal-Zuk's prison is breaking down..."
  S+1: loc_anim 7560 (2268,5364), 7559 (2273,5364); synth 1487.   S+2: synth 3686.   S+8: "Wave: 69"
  zuk: hp 1200, speed 10, nextAttack = S+21, enraged = false, jadSpawned = false
  timer: setTicks = first-set rule (UNVERIFIED, 7.2), paused = false, bonusGiven = false

GLYPH (every tick, before Zuk):
  S+2..S+4: step south to (2270,5360); S+4..S+8 stand
  then walk dir (chosen at run start: east or west) 1 tile/tick along y 5360;
  on reaching SW x 2283 (east) or 2257 (west): stand on it for the arrival tick + 4 ticks, then reverse
  (corner-to-corner 30 ticks, cycle 60). No collision. hp 600 against adds only; at 0: despawn (Zuk then always hits)

ZUK (every tick):
  if dead: if now == deathTick + 5: despawn Zuk, glyph, Jad; end wave; return
  if now == nextAttack:
      seq 7566; sound_area 155 at (2271,5367) range 15
      p = player tile now (before the player moves this tick); g = glyph SW x now (after its step)
      d = cheb((2271,5367), p); end = 16 + 10*d
      covered = glyph alive and g-1 <= p.x <= g+3 and 5356 <= p.y <= 5358
      if covered: proj 1375 -> glyph (start 50, end, h 390/124, angle 0, progress 64);
                  glyph seq 7568 delay end; sound_area 156 at glyph tile delay end range 10
      else:       proj 1375 -> p (same, progress 128); sound_area 156 at p delay end range 10
                  queueHit(player, typeless, roll 0..148 vs averaged ranged/magic defence,
                           no prayer, applyTick = now + floor(end/30))
      nextAttack = now + speed
  if hit by the player: seq 7565 with the attacker's projectile delay

ON HIT LANDING ON ZUK (hpBefore, hp after):
  if hpBefore >= 600 > hp and timer running: pause timer; setTicks += 175 once
  if !jadSpawned and hp < 480: spawn Jad 7704 at (2270,5347) facing NW (jad.md INF69: first attack +6 at the
      glyph until attacked; glyph takes its damage); resume timer; jadSpawned = true
  if !enraged and hp < 240: message "TzKal-Zuk has become enraged and is fighting for his life.";
      spawn 4 x 7708 at (2262|2266|2276|2280, 5363) seq 2864 facing south;
      speed = 7; nextAttack = lastAttack + 7 (if already past: UNVERIFIED, use now + 1); enraged = true
  if hp <= 0: seq 7562; synth 409; deathTick = now; kill every other npc now (MejJak: type-17 splat of its hp,
      seq 2866 at +1, despawn +3; Jad: seq 7594 at +1)

SET TIMER (every tick while running and not paused):
  setTicks -= 1; at 0: spawn Jal-Xil 7702 + Jal-Zek 7703 at (2257,5349) / (2282,5351) (6.3, from wiki ranges), target the glyph
  until the player attacks them (then the player); setTicks = 350

MEJJAK (per healer, spawn tick H):
  state HEAL: at H+4 and every 3 ticks: seq 2868, proj 660 -> Zuk SW (start 0, end 90, h 70/128 rev234 units,
              angle 16, progress 64), sound_area 155 at its tile delay 51 range 8;
              4 ticks after each throw: heal Zuk by 15..24 (splat type 6, capped at 1200), spot 444 on Zuk
  on the player's attack: seq 2869; on the first hit landing: state LAVA
  state LAVA: next throw at hit + 1, then every 3 ticks: seq 2868, 3 x proj 660 to random tiles
              (x in own x - 4 .. + 5, y 5355..5358; start 0, end 90, angle 40..50, progress 0, h 17/0 v1 units);
              at throw + 3: mapanim 659 on each tile; if the player's tile (before moving) is within 1 of any:
              one hit 5..10, no prayer
  on death: seq 2866, despawn 3 ticks later
```

Sources: replay index tables (events, positions, names) queried 2026-10-28; raw transcripts
`replays/community/levi/rsprox-1754-rev227.txt` and `replays/community/whisper/rsprox-3299-rev234.txt`
(glyph motion, projectile targets, healer throws); wiki TzKal-Zuk oldid 15316929, Ancestral Glyph 15350504,
Jal-MejJak 15316954, Jal-Xil 15316952, Jal-Zek 15363202, Inferno 15382210, Inferno/Strategies 15380843 (all
fetched 2026-10-28); OpenRS2 cache 2746 index 2 groups 6/9/12/13 and index 5 group 9043;
RuneLite `MapLoader.java` / `LocationsLoader.java` (byte formats only, BSD-2); the packet recorder's npc and loc
definition decoders (our code).
