# Ba-Ba (Tombs of Amascut, Path of Apmeken)

Module `src/content/baba/` (`data.ts` numbers, `fight.ts` the fight, `index.ts` setup, `baba.test.ts` pins).
Tags: [CACHE] cache defs and the map square, [W] OSRS wiki (Ba-Ba oldid 15200300, Baboon oldid 15200320, Tombs of
Amascut oldid 15430027, Tombs of Amascut/Strategies oldid 15427250), [REC] the recordings below, UNVERIFIED = no source
at hand confirms it.

Recordings: `replays/bosses/toa/OSRS-TOA-Expert-Deaths` (duo, raid 380, path 3, Shaking Things Up and Boulderdash
on), `OSRS-toa-left-alex`, `OSRS-TOA-LEFT-JUSTIN`, `OSRS-toa-right-alex`, `OSRS-TOA-RIGHT-JUSTIN` (one duo raid 340,
path 0, from both players), `replays/community/bosses/OSRS-ToA-581-rev227-LeaguesV` (trio, three kills),
`OSRS-ToA-844-rev234-GridMaster` (solo, raid 750, path 5), `OSRS-ToA-3429-rev235-GridMaster` (solo, raid 500,
path 6), `OSRS-ToA-3431-rev235-GridMaster` (solo, raid 500, path 4), `replays/bosses/toa/OSRS-ZebakLVL4-1` (its Ba-Ba room has Boulderdash) and
`replays/community/bosses/OSRS-Araxxor-3280-rev234-GridMaster` (solo: one rock and two piles, Ba-Ba from tick 6171). The three solo kills are short; the long cycle
facts come from the team fights.

Raid order: Ba-Ba ends the Path of Apmeken, one of the four paths taken in any order before the Wardens.

## 1. Room and ids

- Map square 15188 (59, 84), plane 0. Local tile (x, y) = world (3776 + x, 5376 + y). Floor columns 22..42, rows
  25..39 [CACHE collision dump]. Ba-Ba spawns on (39, 30), 5x5, facing west, seq 9752 [REC every fight]; the player
  walks in from the teleport crystal (18, 32) to (24, 32) [REC].
- Sarcophagi: loc 45752 (open 45753) and an npc 11788 (60 hp) on (27|32|37|42, 24|40) [CACHE, REC].
- Npcs [CACHE]: 11778 Ba-Ba, 11779 her last form (att 200, def 100, str 220), 11780 her boulder phase form (stand
  9750), 11781 Baboon, 11782 Boulder, 11783 cracked Boulder (both 3x3, def 500), 11784 Rubble (3x3).
- Seqs [CACHE, REC]: stand 9741, walk 9737, swipe 9743 (melee, rockfall, shockwave and stomp landings), throw 9744,
  jump 9748, slam 9749, phase end 9751, death 9754; baboon walk 9739, melee 9742, ranged 9745, spawn 9753, death 9755;
  boulder roll 9518. All Ba-Ba seqs share skeleton 2063 [CACHE].
- Spotanims [REC]: shadows 2111 / 1446 / 1447 / 1448 (60 / 90 / 120 / 150 cycles), impact 1103, rock fall 2250 /
  2251, thrown rock 2244, slam boulders 2245, baboon shot 2243, sarcophagus skull 2246 with launch 128 and impact 2265,
  stunned 245.
- Lobby: npc 11778, size 5, posed stand extent radius 278, top 407 [CACHE standingExtent]. Showcase seqs 9743
  (swipe), 9744 (throw), 9749 (slam).

## 2. Stats [CACHE, W]

Level 359; hp 380, attack 150, strength 160, defence 80, magic 100, ranged 0; attack bonus 0, strength +26; defence
stab 80 / slash 160 / crush 240, magic 280, ranged 200 / 200 / 120. Defence drains to 60 at most. Max hit 24 [W].
Poison and venom immune [W] (the sim's `npcstats.ts` row is the integrator's).

Scaling as for every raid boss [W]: +0.4% hitpoints, defence, accuracy and damage per raid level, damage capped at
raid 375; path level +8% then +5% per level on hitpoints and damage. Solo hitpoints round to 10: the recorded solo
pools 1400 (raid 500 path 4), 1520 (raid 500 path 6) and 1950 (raid 750 path 5) all match. Team scaling is not
modelled (the duo pools 1700 / 2150 fit +90% for a second player).

## 3. Her attack clock

- First attack 8 ticks after she spawns, later if she still runs to the player [REC Expert 354 / 362, 3431 954 / 962,
  581 2594 / 2602]; then every 6 ticks, 4 in her last form [REC]. She runs 2 tiles a tick [REC].
- Melee: crush, the hitsplat on the swing tick [REC: player splat on the 9743 tick]; Protect from Melee blocks it
  fully [W, 25 June 2025].
- Order of the clock's attacks (3.1 below): melee, melee, shockwave, with thrown rocks put on slots by her rockfalls.
- Stomp: a player under her when an attack is due is stomped, a tick late: shadow 2111 on her centre (rings at 30 /
  60 cycles) 7 ticks after a melee (3 of 3) or 6 after a phase she ended early (4 of 4), the swipe 2 ticks later over
  5x5 + the 4 tiles 3 out [REC left-alex 466 / 468: 1103 impacts on exactly those 28 tiles]; while the player stays
  under her the next stomp comes 6 ticks after the last, in her last form too [REC 86 of 86 stomp -> stomp gaps,
  LEFT-JUSTIN 650..688 as 11779].
- Shockwave on the player's tile: centre 1447 (1448 with Shaking Things Up), rings one shorter each 30 cycles; lands
  with her swipe as the centre shadow ends: 4 ticks, 5 with Shaking Things Up. Area 3x3 + tips 2 out, 5x5 + tips 3
  out with Shaking Things Up [W]. Every recorded shockwave (31 in 7 fights, the path 0 duo and the Leagues trio
  included) is the large one: centre 1448, rings 1447 / 1446 / 2111 at 30 / 60 / 90, swipe 5 ticks on, 5x5 + tips 3
  out; the small shape is the wiki's alone. Next attack 7 after the landing [REC Expert 514 / 521, 563 / 570, 581
  8067 / 8074].
- Sounds of a shockwave or stomp: area 3737 (range 10) on the centre once per shadow ring, 30 cycles apart; area 5972
  on the centre with the swipe, range 7 for a shockwave, 8 for a stomp [REC 32 and 99]. A plain melee sends no sound.
- Thrown rock: seq 9744, message, sound 6023 delay 10, projectile 2244 (90..210 cycles in every form) lands 7 ticks
  later with sound 5987 [REC: rubble hit and player hit 59 at T + 7; all 18 official-world throws fly 210, her last
  form included (LEFT-JUSTIN 691, Expert 647 / 691); only the Leagues V trio, 581, flew 180 as 11779]. A player next
  to debris, a closed sarcophagus or a baboon takes nothing; the shelter takes 10 (debris breaks), 30, or 12 [W; REC
  rubble hits, sarcophagus 17:30]. A pile that takes it shows spotanim 1463 (height 50) and goes the next tick [REC
  LEFT-JUSTIN 698 / 699]. A broken pile brings another rockfall 2 ticks after the landing [REC Expert 393 / 395, 581
  2633 / 2635].
- Rockfall: swipe, rock 2250 / 2251 (delay 20) on the player's tile and two debris piles; landing 6 ticks on below
  path 2 (2250), 4 from path 2 (2251) [REC: 2250 + 6 in the path 0 duo, 2251 + 4 at paths 3..6; 2252 never seen];
  sounds 5949, and 6014 a tick before the landing (delay 150, 90 when faster) [REC]. One rock per player, two piles
  whatever the party [REC: solo 3 rocks, duo 4, trio 5, always 2 Rubble adds]. A
  pile is a 3x3 Rubble npc around its tile that blocks [REC rubble SW = rock tile - 1, invisible loc 42838 3x3]; only
  its centre hurts, the rest pushes the player aside [W]. Pile centres [REC 72 piles in 41 rockfalls, duplicate duo
  views left out]: rows 26 / 38 against the south / north wall (54) or the middle rows 31..33 (18), never between; on a
  wall row column 23 or 41 (22 of 54) or 28..36, in the middle rows 28..36.

### 3.1 The order, fitted over the recordings

Each 9743 / 9744 seq, 1448 centre shadow, 2250 / 2251 rock and baboon add of the 11 recordings, split into stretches
at her jumps (scripted scan of the transcripts; duo stomp loops on the other player left out).

- Every third attack that is not a thrown rock is a shockwave; the count runs on through the boulder phases. The
  581 trio kills fit it in 8 of 9 gaps (2602 M, 2608 M, 2614 W, 2632 M, 2707 M, 2713 W, ...; 8050 M, 8056 M, 8062 W,
  8114 M, 8120 M, 8126 W, 8178 M, 8182 M, 8186 W); the duos show 3-4 attacks between shockwaves (Expert 631, 655,
  675, 703, 723 in her last form; ZebakLVL4-1 462, 504, 575, 611).
- The first rockfall of a solo fight: 2 ticks after her first attack (4 of 4 solo kills, +2 / +3 / +5 / +2: 3431
  962 / 964, 844 1328 / 1331, 3429 1095 / 1100, Araxxor-3280 6178 / 6180). Of each stretch after a boulder phase: 3
  ticks after her second attack (the median of the team stretches; seen 1-5 attacks and 1-7 ticks after one).
- A first rockfall puts a thrown rock on her 2nd attack after it (11 of 13: Expert 378 / 386, 495 / 503, 639 / 647,
  ZebakLVL4-1 472 / 480, 585 / 593, 711 / 719, 581 2803 / 2811, 5567 / 5578, 8059 / 8074, 5642 / 5656, 2713 / 2731);
  a shockwave due on that slot goes first and the throw takes the next (581 2607 / 2614 W / 2626).
- After each throw lands comes another rockfall: 2 ticks after the landing if the rock broke a pile (11 of 12; one
  1 tick, LEFT-JUSTIN 699), else 2 ticks after her next swing (4 of 4: Expert 428 / 430, 514 / 516, 660 / 662,
  ZebakLVL4-1 728 / 730). Its throw comes on her 4th attack after it, 5th in her last form (4 of 4: Expert 395 / 417,
  516 / 539, 548 / 576, ZebakLVL4-1 602 / 629; 4 of 5: Expert 662 / 691, ZebakLVL4-1 765 / 792, 801 / 820, 829 / 856,
  the other 730 / 756 the 6th). So throws run 31-37 ticks apart.
- The rockfall swing is off her clock: the next attack keeps its tick (Expert 374 / 378 / 380).

## 4. Rolling boulders (at two thirds and one third)

- A hit taking her to 2/3 (then 1/3) hitpoints: she jumps to (39, 30) 2 ticks later [REC 844 1337 / 1339], screams
  2 ticks after the jump: "Ba-Ba screams and knocks you back!", the player is thrown along the row to column 22
  [REC (33,28) -> (22,28), (42,36) -> (22,36)] with the flyback seq 9799, the stun graphic and sound 3201; she turns
  into 11780; debris breaks [W, REC].
  Mind the Gap!: a player in rows 30..34 (the crystal's row +- 2) west of column 42 falls into the pit and dies [W].
- Slams: 4 ticks after the jump [REC 23 of 24 jumps; 844's second, 1402 / 1407, the one 5], then every 8 ticks (6
  with Boulderdash) [REC 844 8; Expert and ZebakLVL4-1 6]; 7 slams [REC 844 twice, 581, ZebakLVL4-1 twice]; the
  phase ends at jump + 4 + 7 x gap [REC 844 1339 / 1399, 1402 / 1462; ZebakLVL4-1 644 / 690] (the wiki says ten
  sets). Each slam: sounds 5981 and 5960 delay 90, 5 boulders (projectiles 2245 from (40,33) to (39, lane)), spawning
  2 ticks later at (37, lane), lanes 25 / 28 / 31 / 34 / 37 [REC]. One a row is cracked: the first in the middle three
  lanes, then within two lanes of the last [W].
- Boulders roll a tile a tick west (forced move, 30 cycles) and go the tick after reaching column 22 [REC]. 25 hp,
  27 at path 2-3, 31 at path 4+ [W; REC 31 one-shots]. The cracked one breaks to any player hit [W]. A boulder that
  rolls into the player throws them 6 tiles on (the wiki says 4), 5 with Boulderdash, with knockdown seq 7210 (delay
  20) and sound 6033, and hits a tick later [REC 844 1436 / 1437, 1452 / 1453; Boulderdash: Expert 480, ZebakLVL4-1
  547 / 667]. It knocks from the footprint it stood on the tick before, as it rolls off (its first roll from the
  column it rolls onto): a player standing still on column x is knocked as the boulder's west edge leaves x [REC
  RIGHT-JUSTIN 536 and Expert 480, players still for 3 ticks; LEFT-JUSTIN 644 first roll]. Boulders break debris and
  kill baboons [W].
- A melee hit on her ends the phase the next tick [W, REC]; she attacks 5 ticks after such an end and 8 after one
  that ran out; already under a third, she jumps again 3 ticks after the end [REC 844 1399 / 1402, 3431 1005 / 1008].
- Her hitpoints stop at 1 until her second phase has started [REC 844 and 3431 held at 1; 3429 died in phase 2].
- After the second phase: form 11779 with its stats, attacks every 4 ticks [REC].

## 5. Baboons and sarcophagi

- Baboons (11781, 10 hp, level 77): summoned the tick after her 6th attack and every 19th after, stomps not counted,
  the count running on through the boulder phases [REC 10 summons in 7 fights: the 6th in 7 of 7 (Expert 393,
  ZebakLVL4-1 481, LEFT-JUSTIN 701, RIGHT-JUSTIN 564, 581 2708 / 5591 / 8121); then the 25th (Expert 577), the 24th
  and 43rd (ZebakLVL4-1 720 / 813)]. 2 solo [W Strategies 2-4 by party size; REC duo 2 in 4 of 5, trio 3 in 3 of 3].
  Spawn tiles: anywhere on the floor, 7 of 22 on the two tiles beside her throne, (43, 28) and (43, 36) [REC].
- They shoot every 3 ticks (wiki 4) from up to 7 tiles, projectile 2243 67..80 + 3 a tile cycles [REC]; player hits
  on them are max hits [W]. Max hit 12 before scaling (the standard formula on ranged 80 / +20 strength; wiki "1?"); the one
  official hit, 12 at raid 380 path 3, is under it (section 6).
- The first goes for the nearest closed sarcophagus, stands in front of it and hits it for 20 every 4 ticks [W 20,
  REC 9742 every 4]; at 0 it opens (loc 45753, sound 5977) [REC 581 2755].
- An open sarcophagus fires 2-3 skulls every 3 ticks from 5 ticks after it opened [REC 581 2760, 2763, ...], each
  landing 90 cycles later on a 1x1 tile [W] up to 11 rows out in a cone in front of it [REC targets].
- Jungle Japes: two banana peels (loc 45755) on the baboon's tile and a neighbour as it dies [REC]; a step on one
  stuns 3 seconds [W].

## 6. Damage

Base max hits, scaled by raid and path level (section 2). Recorded splats on the recorder: official worlds Expert
(raid 380, path 3) and the path 0 duo (raid 340); Leagues and Grid Master damage is boosted and is not used.

- Melee 24 [W]; every recorded one under Protect from Melee was 0.
- Thrown rock 25, 75-100% of the max: the duo's 59 = floor(25 x 2.36) [REC LEFT-JUSTIN 698].
- Boulder 17: official 33 / 35 / 35 at raid 340 (max 40) and 34 at raid 380 path 3 (max 49) all fit under it.
- Stomp 15: official 10 and 28 at raid 340 (max 35) [REC left-alex 677, right-alex 944].
- Baboon 12: one official hit, 12 at raid 380 path 3, unprayed [REC Expert 583].

## 7. UNVERIFIED

Each line says what would settle it.

- Damage of the falling rock (20), the shockwave (15, the stomp's), the sarcophagus skull (10), the banana peel (1-3)
  and the Gotta Have Faith extra (+1 per 5 missing prayer points): an official-world recording of a player standing
  in one (none of the 11 has one). The solo thrown rock may be higher than the duo's 59 (the wiki says a team takes
  less): an official solo kill.
- The first rockfall after a boulder phase in a solo fight (taken from the team stretches; no solo kill reached
  one): a solo kill that melees her out of a phase.
- Solo baboon count (2, the wiki): an official solo kill past her 6th attack.
- The small shockwave without Shaking Things Up (no recording shows one; the recordings carry no invocation state):
  a kill with the invocation known off.
- A knocked player cannot be knocked again the next tick.
- Stun after the scream (4 ticks; players moved 6 ticks later in 844 and 3431).
- What path levels do to the sarcophagus blast area (the wiki: "increases"); the blast stays 1x1 at every level.

## 8. Recordings searched

The transcripts under `replays/_transcripts/poh/` (3237 files) grepped for "Challenge started: Ba-Ba" / "Challenge
complete: Ba-Ba": the 11 files above, one of them named for another boss (Araxxor-3280). The scan stopped at a one
hour limit before it covered every file, so a further Ba-Ba room may still be in a file named for something else.

## 9. Not modelled

- Party: aggression by hitpoints, more rocks and baboons, team hitpoints and the team damage split of the throw.
- Baboons slip on peels, the "no attack delay between baboons" rule, the Apmeken path puzzle before the room.
- Needs from the engine: none.
