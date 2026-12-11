# Vardorvis (Desert Treasure II, Stranglewood Ritual Site)

Sources:
- Normal: `replays/bosses/dt2/OSRS-Vardovis-normal.bin` (official world, rev 239, seven kills; transcript
  `_transcripts/poh/bosses_dt2_OSRS-Vardovis-normal.txt`), cited "R t<tick>".
- Awakened: `replays/community/vard/OSRS-Yama-3285-rev234-GridMaster.bin` t18741-18808 (a death) and t18953-19022
  (the kill, "Your Vardorvis (Awakened) kill count is: 1"), cited "A t<tick>". Grid Master boosts the player, so its
  kills are fast and its damage numbers are not used.
- Awakened, official world: `replays/bosses/dt2/OSRS-Vardorvis-awakened.bin` (rev 242, one fight from 1400 to hp
  609, transcript `_transcripts/poh/bosses_dt2_OSRS-Vardorvis-awakened.txt`), cited "A2 t<tick>".
- Wiki: "Vardorvis" and "Vardorvis/Strategies" (W; awakened values W-awakened).
- Cache (C): npc / seq / spotanim defs and region 4405 collision.
Hp in the rules below is his hp at the start of the tick (varbit 6099 after the tick before).
Code: `src/content/vardorvis/` (`data.ts` holds every number below).

## 0. Ids [C]
| kind | id | use |
|---|---|---|
| npc | 12223 | Vardorvis, size 2, stand 10337 / walk 10338; levels 280 / 215 / 270 / 700 / 0 / 215 |
| npc | 12225 | Large Tendril (axe thrower), size 3, stand 10363 |
| npc | 12226 | Vardorvis' Head, size 1, stand 10348 |
| npc | 12227 / 12229 | flying axe (size 3, seq 10366, 30 cycles) / static axe on the tendril tile (10336) |
| seq | 10340 melee, 10341 dash, 10342-10344 entangle start / loop / end, 10345 spawn, 10346 death (120 cycles) | |
| seq | 10364 tendril rise, 10365 tendril throw; player 10166 while entangled | |
| spot | 2550 / 2549 head scream ranged / magic; 2521 / 2520 their projectiles; 2552 / 2551 their impact on the player; 2510 crack warning, 2512 crack erupt; 2516 / 2517 / 2518 ring spikes | |
| loc | 47599 / 47600 / 47601 ring tendrils (shape 10); 26209 invisible blocking on each | |
| synth | 7078 tendrils, 7145 crack erupt, 565 / 7099 / 2414 entangle / loop / escape, 3539 head, 4015 head lands, 7088 + 3906 ring rises, 7155 ring drops, 7081 + 7083 bleed starts | |
| area | 7139 range 9 (he is hit), 7154 range 10 (dart, at the player), 7109 range 10 delay 30 (a crack hits) | |

## 1. Arena
- Region 4405 (an instance in game). Floor 11x11: x 1124..1134, y 3413..3423. Pillars from the map:
  (1124|1134, 3416|3420), (1127|1131, 3413|3423).
- He spawns at (1128,3417). He is not aggressive (W): the fight starts with the player's first attack (R t50), the
  48-tile ring of tendrils rises the next tick (R t51: x 1123 / 1135, y 3412 / 3424) and he attacks 2 ticks after
  the player's attack anim (R t52). The sim puts the player at (1129,3420).
- The ring's spikes (R t51, t198, every ring tick): 2516 under a 47599, 2517 under a 47600, 2518 under a 47601, delay
  2 cycles per tile walked from the south-east corner (1135,3412) - 2 beside it, 48 at (1123,3424); synths 7088 and
  3906 with them. The ring drops with synth 7155 (R t177, the tick after he goes; the sim plays it as the ring goes).

## 2. Stats [W]
| | Normal | Awakened |
|---|---|---|
| hp | 700 | 1400 |
| attack / strength / defence / magic | 280 / 270-360 / 215-145 / 215 | 420 / 391-522 / 268-181 / 215 |
| melee max | 32-43 | 46-61 |
| axe max | 35 | 96 |
| bleed | 3 | 5 |
| combat level | 784 | 1136 (A level_change 1,136) |
Bonuses: melee attack +190, defence stab 215 / slash 65 / crush 85 / magic 580 / ranged 580.
- Strength and defence move with his hp (W). The sim scales the melee max linearly (rounding UNVERIFIED) and keeps
  defence at its full-hp value (the engine has no defence scaling for an encounter).

## 3. Melee
- Every 5 ticks (R 7/7 kills), slash, splat the next tick. Protect from Melee cuts it by ~75% (W); the sim rolls
  0..max/4 when prayed (R prayed hits 0-9).
- He heals half the damage he deals, rounded down (W; R t53 7 -> 3, t58 5 -> 2, t63 7 -> 3). Heal splats need 2+.

## 4. Axes
- Sets: the first 13 ticks after his first attack, then every 13 (R 52 -> 65, 78, 91, 104 and the same in every
  kill); every 8 once enraged (R 353, 361, 369) and from the start in awakened (A 18965 -> 18973, 18993, 19001,
  19009, 19017).
- Per set by hp, normal (R 65 sets in 6 kills): 1 above 690 (W; R t212 at exactly 700), 2 or 3 from 690 to 350
  (three in 4 of 27: t264 at 552, t453 434, t758 516, t969 490; the sim rolls 4/27), 3 below 350 (37 of 37; t621 at
  350 had two, t288 at 349 three). An earlier count of 432 sets from 36 kills (2 only above 525, 51 of 93 threes) is
  not in any recording on file and R t264 contradicts it. Awakened: 2 above 1380 (W), 3 above 1050 (A2 10 of 10), a
  fourth 58 times in 121 from 1050 to 700 (A2 7 of 13) and 185 times in 213 below 700 (A2 4 of 4); the earlier 450
  sets from 14 fights are not on file either, A2 fits their rates and the 1050 line is UNVERIFIED.
- The awakened first set is 9 ticks after the first hit on him and then every 8 (A2 t38, 46, ... 110 from his first
  melee at t30); the sim's start is the attack click, a tick before the hit, so its 2 + 8 matches.
- 4.1 Each tendril (12225) rises on one of eight tiles (corners and edge middles, R), throws on +1 and is replaced
  by the flying axe on +3 (R 170/170). The axe starts two steps in from the tendril and moves 0, 2, 4, 6, 7 steps
  on its launch tick and the next four, gone on the fifth (R t68-73). Corners fly diagonally, edges straight.
- 4.2 Hit rule: on each tick an axe hits a player who ended the last tick inside the 3x3 it covered then (R t367:
  both axes of t366 hit the t366 tile, prayed 14 and 14), the launch footprint too in both modes (R t372: the axe
  added on the standing player's tile hit 16 at t373; A t18776 launch -> t18777 77; W's "safe beside the tendrils as
  they appear" is beside, not on, the axe). One hit per axe (R t366 -> t367 overlap twice, one hit). Damage
  half..max, prayed (Protect from Melee) a quarter..half (W "reduced by ~50%"; the floor of half is UNVERIFIED, set so
  every recorded hit fits: 14, 14, 16 prayed, 26 unprayed; 50, 62, 77 awakened).
- 4.3 Bleed after an axe hit (not the awakened launch hit, W): 3 / 5 a splat at hit +6, +11 and +16, plus one 2
  ticks after every tick the player ran 2 tiles, none after +16; walking adds none, and a later axe hit does not
  restart it. R t367: ran on +0, +12, +13, +14 -> splats +2, 6, 11, 14, 15, 16; R t629: walked +1 / +2, ran +7 / +12
  -> +6, 9, 11, 14, 16. Synths 7081 + 7083 with "You have started bleeding!".

## 5. Darting spikes
- A dash replaces an attack slot; each dart is a tick and his attack follows the last (R D 113, 114 -> M 115).
  Darts per dash by hp, one above two thirds of his hp, two below (R singles at 639-513, pairs at 434-123; A2 singles
  at 1151 and 1087, pairs at 954-655 - 954 is above two thirds, UNVERIFIED), three at 100 or less normal (R threes
  at 94 and 68, pairs at 127 and 123 refute W's ~130; the line is somewhere in 94..122) and 200 or less awakened
  (UNVERIFIED). Darts run on a clock with no roll. Normal: his first slot 32 ticks after the fight starts (R 82, 229,
  588, 749, 947: his first melee + 30), then his first slot 31 after the last dart (R 82 -> 113, 114 -> 145, 260 ->
  291, 487 -> 519); a strangle on that slot, or the plain melee after a quick escape, pushes it a slot (R 445 ->
  455, 619 -> 624). Awakened: his first slot 26 or more after the start (A2 t55, start t28), then the first slot 24
  or more after the last dash started (A2 26, 31, 25, 30, 27, 25, 25 apart; the t107 slot, 26 after, was a melee:
  UNVERIFIED). Two lone darts with no cracks that close the gap to a player out of reach (R t824, t867) are not
  modelled.
- 5.1 He lands beside the player (R t82, t113/114). Cracks (2510 warning, delays 3/3/6/9/12 cycles) relative to
  the player: the first dart one half of an X in a 3x5 through the player's tile, the second the other half (R t113,
  t114), the third 5 random tiles of the 5x5 (W; UNVERIFIED: R t1044's third dart laid the first dart's pattern
  again). The sim turns the pattern for an east-west dart and mirrors it at random.
- 5.2 Erupt (2512) 3 ticks later; the player standing on a crack at the end of the tick before takes 20-26 typeless
  (R 22, 24, 25, 26, 26; W "up to 25", awakened 40 so 32-40 UNVERIFIED) and he heals half.

## 6. Head gaze
- Below 570 hp (W; R none above, the first at 566-536; awakened 1140, A2 first at 1103) a head (12226) may rise on
  one of his melee ticks (R 34 of 34 on a melee), with "Vardorvis' head gazes upon you...", never on the melee right
  after a gaze (R 0 of 28 melee gaps were 1; gaps 2-6). Past that, chance 1/3, enraged 1/2 (R 21 of 57 eligible
  melees above 231 hp, 13 of 28 below). Its tile: the middle 5x5 of the floor, x 1127..1131, y 3416..3420 (R 31 of
  34, A2 15 of 16), 2 or more from the player (R 34 of 34 at 2-6) and off his 2x2; the sim picks at random there
  (spread UNVERIFIED).
- The impact spot (2552 ranged, 2551 magic) goes on the player with the cast, delay 90, height 124 (R 34 of 34).
- The projectile (start 15, end 90 cycles, heights 124 -> 96, R) lands 3 ticks after (A gaze t18773 -> injured
  t18776). Not prayed: 10 prayer points and every protection prayer off for 3 ticks (W), "You've been injured and
  can't use protection prayers!" (A). No hitsplat (R).
- Normal heads are ranged (R 2550 only). Awakened heads are ranged or magic (A 2549; A2 singles 2 ranged, 3 magic);
  once he has been below 50% they come in pairs, the second a tick later in the other style, either first (W-awakened;
  A t18773/74, 18785/86; A2 t169/170 at 696, magic first in 3 of 8), and stay pairs when he heals back above (A2
  t179-222: five pairs at 716-748). One message per pair (A, A2).

## 7. Strangle
- Below two thirds of his hp an axe set may be replaced by the strangle: the highest recorded are R 453 of 700 and
  A2 921 of 1400, and none of the 14 sets due between there and 570 / 1140 with two sets behind them was one (R 7,
  A2 7); the exact line is UNVERIFIED. Never with fewer than 2 axe sets since the last (R 6 of 6, A2 3 of 3); the sim
  rolls 79/323 per due set for both modes (UNVERIFIED: an earlier 36-kill count not on file; R has 12 in 6 kills).
  It comes on his next attack slot (R set 104 -> E 120; 141 -> 157), and that slot still swings: a melee splat the
  next tick under the entangle anim (R 12 of 12, A2 4 of 4). The next set is 3 ticks after the escape (R 10 of 11:
  125 -> 128, 285 -> 288, one at +4; A2 4 of 4: 123 -> 126).
- The spore overlay (interface 833) opens 2 ticks after his anim with "Vardorvis entangles you in some tendrils!";
  the player is held until escape (R 10166 each tick). Escape on the tick the last spore is clicked (R 2 or 3
  ticks after it opens).
- His next attack: E+5 if the player escaped by E+4, and that slot is a plain melee with no dart or gaze (R 5 of 5:
  286, 509, 619, 780, 1000), else E+10 (R 6 of 6); awakened E+3, while the player is still held (A 2/2, A2 4 of 4).
- The sim has no spore screen: the Blood captcha option (on by default) escapes 2-3 ticks after it
  opens; off, the tendrils tighten after 5 (awakened 3) ticks (W) for 20-30 / 32-45 typeless (W "~25" / "~40",
  range UNVERIFIED).

## 8. Enrage and death
- Below 33% (W 231 of 700; 462 of 1400) he enrages at his next attack slot: axe sets every 8 ticks, heads more
  often.
- Death anim 10346 (120 cycles, C); the fight is won 4 ticks later and the ring goes (R kill message 4-5 ticks
  after the last hit). Axes, heads and tendrils go with him (UNVERIFIED).

## 9. Options
- Blood captcha: the strangle spores are destroyed for you (automatic).

## 10. Still UNVERIFIED (none changes how the fight plays)
- Prayed melee: the sim rolls 0..max/4; R's 129 prayed splats (0-10, 56 zeros, the top value 6 times) fit it, and
  fit a quarter of a 0..max roll as well.
- Spike damage 20-26 (R 22, 24, 25, 26, 26), awakened 32-40; the strangle's failure damage (no recorded failure).
- The strangle line (2/3) and chance (79/323); awakened dart spacing past A2; the third dart's tiles.
- A tendril's own 3x3 may hit on the axe's launch tick (one hit seen in a rev 239 recording outside this set); not
  modelled.
