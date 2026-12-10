# Ba-Ba (Tombs of Amascut, Path of Apmeken)

Module `src/content/baba/` (`data.ts` numbers, `fight.ts` the fight, `index.ts` setup, `baba.test.ts` pins).
Tags: [CACHE] cache defs and the map square, [W] OSRS wiki (Ba-Ba oldid 15200300, Baboon oldid 15200320, Tombs of
Amascut oldid 15430027, Tombs of Amascut/Strategies oldid 15427250), [REC] the recordings below, UNVERIFIED = no source
at hand confirms it.

Recordings: `replays/bosses/toa/OSRS-TOA-Expert-Deaths` (duo, raid 380, path 3, Shaking Things Up and Boulderdash
on), `OSRS-toa-left-alex`, `OSRS-TOA-LEFT-JUSTIN`, `OSRS-toa-right-alex`, `OSRS-TOA-RIGHT-JUSTIN` (one duo raid 340,
path 0, from both players), `replays/community/bosses/OSRS-ToA-581-rev227-LeaguesV` (trio, three kills),
`OSRS-ToA-844-rev234-GridMaster` (solo, raid 750, path 5), `OSRS-ToA-3429-rev235-GridMaster` (solo, raid 500,
path 6), `OSRS-ToA-3431-rev235-GridMaster` (solo, raid 500, path 4), and `replays/bosses/toa/OSRS-ZebakLVL4-1` (its Ba-Ba room has Boulderdash). The three solo kills are short; the long cycle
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
- Order of the clock's attacks: melee, melee, melee, thrown rock, shockwave, with a rockfall 3 ticks after the second
  melee (UNVERIFIED as a fixed order: the recordings show throws 31-37 ticks apart, a shockwave next to most throws
  and a rockfall 1-5 ticks after a melee, e.g. Expert 485..576).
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
  its centre hurts, the rest pushes the player aside [W]. Pile tiles are random (UNVERIFIED distribution).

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

- Baboons (11781, 10 hp, level 77): summoned the tick after her 6th attack and every 12th after; 2 solo (wiki 2-4 by
  party size). Both UNVERIFIED: the recordings show 1-2 summons a fight, each 1 tick after an attack.
- They shoot every 3 ticks (wiki 4) from up to 7 tiles, projectile 2243 67..80 + 3 a tile cycles [REC]; player hits
  on them are max hits [W]. Max hit 12 is UNVERIFIED (wiki "1?"; the standard formula on ranged 80 / +20 strength).
- The first goes for the nearest closed sarcophagus, stands in front of it and hits it for 20 every 4 ticks [W 20,
  REC 9742 every 4]; at 0 it opens (loc 45753, sound 5977) [REC 581 2755].
- An open sarcophagus fires 2-3 skulls every 3 ticks from 5 ticks after it opened [REC 581 2760, 2763, ...], each
  landing 90 cycles later on a 1x1 tile [W] up to 11 rows out in a cone in front of it [REC targets].
- Jungle Japes: two banana peels (loc 45755) on the baboon's tile and a neighbour as it dies [REC]; a step on one
  stuns 3 seconds [W].

## 6. UNVERIFIED

- Damage of the thrown rock (base 25, 75-100% of it), rock (20), shockwave and stomp (15), boulder (17), baboon (12),
  sarcophagus skull (10), banana peel (1-3) and the Gotta Have Faith extra (+1 per 5 missing prayer points).
- The attack order (section 3), the rockfall offset, the baboon count and summon cadence. In her last form the
  recordings show melee, melee, shockwave with a thrown rock slipped in (Expert 623..723); before it, up to four
  melees between shockwaves. Rockfall to throw is 8 ticks in 5 of 11 samples, else 5-19.
- The small shockwave without Shaking Things Up (no recording shows one).
- A knocked player cannot be knocked again the next tick.
- Stun after the scream (4 ticks; players moved 6 ticks later in 844 and 3431).
- What path levels do to the sarcophagus blast area (the wiki: "increases"); the blast stays 1x1 at every level.
- Debris and baboon spawn tiles (random on the floor).

## 7. Not modelled

- Party: aggression by hitpoints, more rocks and baboons, team hitpoints and the team damage split of the throw.
- Baboons slip on peels, the "no attack delay between baboons" rule, the Apmeken path puzzle before the room.
- Needs from the engine: none for what is modelled; a per-npc damage-taken immunity would let the rubble npc refuse
  player damage instead of being unattackable.
