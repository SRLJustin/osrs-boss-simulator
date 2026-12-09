# Vardorvis (Desert Treasure II, Stranglewood Ritual Site)

Sources:
- Normal: `replays/bosses/dt2/OSRS-Vardovis-normal.bin` (official world, rev 239, seven kills; transcript
  `_transcripts/poh/bosses_dt2_OSRS-Vardovis-normal.txt`), cited "R t<tick>".
- Awakened: `replays/community/vard/OSRS-Yama-3285-rev234-GridMaster.bin` t18741-18808 (a death) and t18953-19022
  (the kill, "Your Vardorvis (Awakened) kill count is: 1"), cited "A t<tick>". Grid Master boosts the player, so its
  kills are fast and its damage numbers are not used.
- Wiki: "Vardorvis" and "Vardorvis/Strategies" (W; awakened values W-awakened).
- Cache (C): npc / seq / spotanim defs and region 4405 collision.
No awakened recording on an official world exists in the index (varp 3971: the only awakened kill is A).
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
| spot | 2550 / 2549 head scream ranged / magic; 2521 / 2520 their projectiles; 2510 crack warning, 2512 crack erupt | |
| loc | 47599 / 47600 / 47601 ring tendrils (shape 10); 26209 invisible blocking on each | |
| synth | 7078 tendrils, 7145 crack erupt, 565 / 7099 / 2414 entangle / loop / escape, 3539 head, 4015 head lands | |
| area | 7139 range 9 (he is hit), 7154 range 10 (dart, at the player), 7109 range 10 delay 30 (a crack hits) | |

## 1. Arena
- Region 4405 (an instance in game). Floor 11x11: x 1124..1134, y 3413..3423. Pillars from the map:
  (1124|1134, 3416|3420), (1127|1131, 3413|3423).
- He spawns at (1128,3417). He is not aggressive (W): the fight starts with the player's first attack (R t50), the
  48-tile ring of tendrils rises the next tick (R t51: x 1123 / 1135, y 3412 / 3424) and he attacks 2 ticks after
  the player's attack anim (R t52). The sim puts the player at (1129,3420).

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
- Per set by hp, measured over 432 normal sets from 36 kills: 2 above 525, 2 or 3 from 525 to 350 (three 51 times
  in 93, the sim rolls 51/93), 3 below 350 (272 of 272); the highest set of three was at 522 and 12 of 12 from 525
  to 549 had two, so 525 is inferred. Awakened, over 450 sets from 14 fights: 2 above 1380 (W), 3 above 1050 (0 of
  116 sets had a fourth), a fourth 58 times in 121 from 1050 to 700 and 185 times in 213 below 700. One awakened
  kill (794 to 511: four in 8 of 10; below 462: four in 7 of 8) fits; the 1050 / 700 lines are inferred.
- The awakened first set is 9 ticks after the first hit on him and then every 8 (14 of 14 fights); the sim's start is
  the attack click, a tick before the hit, so its 2 + 8 matches.
- 4.1 Each tendril (12225) rises on one of eight tiles (corners and edge middles, R), throws on +1 and is replaced
  by the flying axe on +3 (R 170/170). The axe starts two steps in from the tendril and moves 0, 2, 4, 6, 7 steps
  on its launch tick and the next four, gone on the fifth (R t68-73). Corners fly diagonally, edges straight.
- 4.2 Hit rule: on each tick an axe hits a player who ended the last tick inside the 3x3 it covered then (R t367:
  both axes of t366 hit the t366 tile, prayed 14 and 14). Normal skips its launch footprint (W: standing beside the
  tendrils is safe as they appear); awakened hits on it too (W-awakened; A t18776 launch -> t18777 77). One hit per
  axe (UNVERIFIED). Damage half..max, prayed (Protect from Melee) a quarter..half (W "reduced by ~50%"; the floor of
  half is UNVERIFIED, set so every recorded hit fits: 14, 14 prayed; 50, 62, 77 awakened).
- 4.3 Bleed after an axe hit (not the awakened launch hit, W): 5 splats (W) of 3 / 5; the sim waits 2 ticks, then 4,
  or 1 after a tick the player moved (R t367 hit -> t369, 373, 378, then 381-383 while running; the wiki's "every 3
  ticks" is not what R shows).

## 5. Darting spikes
- A dash replaces an attack slot; each dart is a tick and his attack follows the last (R D 113, 114 -> M 115).
  Darts per dash by hp, one above two thirds of his hp (normal: single from 500 to 467 in 7 of 7, no pair above 466,
  74 pairs from 466 to 131 over 36 kills; awakened: one at 1400 to 939, two at 779 to 419), three below 130
  normal (W) and below 200 awakened (193 three; 6 of 7 sets at 13% and below, none of 15 from 15% to 25%; lines
  inferred between those). Awakened darts run on a clock with no roll: the first on his first slot 26 ticks after
  the fight starts (13 of 14 fights), then on the first slot 24 or more after the last dash started (every time in
  14 fights). Normal: no dash starts within 31 ticks of the last (36 kills); the chance per slot past that, 1/4,
  stays UNVERIFIED (R about one dash per two axe sets).
- 5.1 He lands beside the player (R t82, t113/114). Cracks (2510 warning, delays 3/3/6/9/12 cycles) relative to
  the player: the first dart one half of an X in a 3x5 through the player's tile, the second the other half (R t113,
  t114), the third 5 random tiles of the 5x5 (W). The sim turns the pattern for an east-west dart and mirrors it at
  random.
- 5.2 Erupt (2512) 3 ticks later; the player standing on a crack at the end of the tick before takes 20-26 typeless
  (R 22, 24, 25, 26, 26; W "up to 25", awakened 40 so 32-40 UNVERIFIED) and he heals half.

## 6. Head gaze
- Below 570 hp (W; awakened 1140, UNVERIFIED) a head (12226) may rise beside the player on one of his attack ticks
  (R heads at t72, 93, 130, 147, 167, every one on a melee tick), with "Vardorvis' head gazes upon you...".
  Chance 1/3, enraged 1/2 (UNVERIFIED; R about 5 of 14 attacks). Its tile: a random floor tile within 3 of the
  player, off his 2x2 (UNVERIFIED).
- The projectile (start 15, end 90 cycles, heights 124 -> 96, R) lands 3 ticks after (A gaze t18773 -> injured
  t18776). Not prayed: 10 prayer points and every protection prayer off for 3 ticks (W), "You've been injured and
  can't use protection prayers!" (A). No hitsplat (R).
- Normal heads are ranged (R 2550 only). Awakened heads are ranged or magic (A 2549); below 50% they come in pairs,
  the second a tick later in the other style (W-awakened; A t18773/74, 18785/86, 18795/96, 18800/01). One message
  per pair (A).

## 7. Strangle
- Below 570 hp an axe set may be replaced by the strangle: never with fewer than 2 axe sets since the last (44 of
  44 gaps in 36 kills were 2 sets or more), and 79 of the 323 sets that fell due with two behind them were strangles
  (the sim rolls 79/323 for both modes; awakened spacing inferred). No recorded strangle came above 516 hp where the
  sim allows one from 570 (UNVERIFIED, left). It comes on his next attack slot
  (R set 104 -> E 120; 141 -> 157), and the next set is 8 ticks after it (R 120 -> 128, 157 -> 165, 9/9).
- The spore overlay (interface 833) opens 2 ticks after his anim with "Vardorvis entangles you in some tendrils!";
  the player is held until escape (R 10166 each tick). Escape on the tick the last spore is clicked (R 2 or 3
  ticks after it opens with a one-click helper).
- His next attack: E+5 if the player escaped by E+4, else E+10 (R 9/9 normal); awakened E+3 (A 2/2).
- The sim has no spore screen: the Blood captcha option (on by default) escapes 2-3 ticks after it
  opens; off, the tendrils tighten after 5 (awakened 3) ticks (W) for 20-30 / 32-45 typeless (W "~25" / "~40",
  range UNVERIFIED).

## 8. Enrage and death
- Below 33% (W 231 of 700; 462 of 1400) he enrages at his next attack slot: axe sets every 8 ticks, heads more
  often.
- Death anim 10346 (120 cycles, C); the fight is won 4 ticks later and the ring goes (R kill message 4-5 ticks
  after the last hit). Axes, heads and tendrils go with him (UNVERIFIED).

## 9. Assists (default colours)
| option | draws |
|---|---|
| Boss marker | his 2x2 (red) |
| Attack tiles | Attack on top over his tiles |
| Attack ticks | ticks to his next attack at his feet (the sim's own) |
| Spikes | each crack (ground marker, 3 ticks), counted to the last tick to step off it, (0,255,157,50) |
| Axe path | each tendril's 3x3 counted to its axe (ground marker, 4 ticks, (255,0,0,75)), its lane (path highlight, (255,115,0,50)), each axe's tile (red) and its footprints ahead counted to the tick that decides them (path markers) |
| Awakened bounds | the floor outside the middle 5x5 and the pillar cross ((0,255,234,20)); awakened only |
| Prayer helper | Protect from Melee held once the fight started; each head projectile counted to its landing |
| Blood captcha | the strangle spores destroyed for you (automatic) |
