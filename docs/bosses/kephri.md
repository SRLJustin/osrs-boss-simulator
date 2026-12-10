# Kephri (Tombs of Amascut, Path of Scabaras)

Module `src/content/kephri/` (`data.ts` numbers, `fight.ts` the fight, `index.ts` setup, `kephri.test.ts` pins).

Sources: [CACHE] cache defs and a collision dump of the region; [W] OSRS wiki: Kephri (oldid 15200302),
Tombs of Amascut/Strategies (Kephri section), Soldier Scarab (15200314), Spitting Scarab (15200313), Arcane Scarab
(15267014), Agile Scarab (15200317), Egg (Tombs of Amascut) (15200755); [REC] transcripts of
`replays/bosses/toa/OSRS-TOA-LEFT-JUSTIN` ("LJ", duo), `-toa-left-alex` ("LA"), `-toa-right-alex` ("RA"),
`-TOA-RIGHT-JUSTIN` ("RJ"), `-TOA-Expert-Deaths` ("ED", duo), `-ZebakLVL4-1` (duo; all official worlds) and the
Grid Master solo runs `replays/community/bosses/OSRS-ToA-3429-rev235`, `-3431-rev235`, `-844-rev234` ("S3429" ...);
"rsprox N" = the `replays/...rsprox-N` captures: 14 (official world, solo), 101, 553, 554, 581, 1751, 1753, 1757, 1759,
1762, 1779, 1838, 1844, 1845, 1852 (Leagues V, 1-7 players), 3280 (Grid Master). 24 recorded fights hold 60+ kills;
ticks as in each transcript. Leagues and Grid Master hits are used for timings and shapes only, damage numbers come
from the official ones. UNVERIFIED = no source at hand confirms it.

How the recordings were found: every transcript in `replays/_transcripts/poh` (3271 files) grepped for npc lines of
ids 11719-11729 and the name, plus the replay index searched for seq 9577 (every fight with a Kephri cast). The
non-raid name hits (Sessions, skilling) carry no Kephri npc line; the Grid Master Araxxor file is rsprox 3280.

Raid order: the Path of Scabaras is one of the four paths (any order); Kephri is its boss after the path's puzzle room,
before the Wardens. Built as a solo fight; team scaling is not modelled (the heal rule below holds for 1-7 players).

## 1. Room and ids

- Map square 14164 (55, 84), plane 0 [REC: Kephri at 3549,5406,0 in template coordinates]. Floor x 3543..3559,
  y 5400..5416 [CACHE collision]. Player arrives at (3545, 5408) through the crystal [REC LJ 858, S3429 532].
  Kephri: 5x5, SW tile (3549, 5406), centre (3551, 5408), faces west, with the invisible blocking loc 32740 over her
  [REC LJ 853]. Planes [0, 1] are drawn (plane 1: 56 unnamed locs, UNVERIFIED by eye).
- Npcs [CACHE, REC names]: 11719 shielded (Attack op), 11720 stunned (no ops), 11721 final phase, 11722 dead;
  11723 scarab swarm (10 hp, 1x1), 11724 Soldier, 11725 Spitting, 11726 Arcane Scarab (3x3, 40 hp), 11727 Agile
  Scarab (1x1, 30 hp), 11728 / 11729 eggs (explode / hatch, 35 hp).
- Seqs [CACHE / REC]: stand 9572, fireball 9577, special (both specials) 9578, stunned 9579 then 9580, wake 9581,
  death 9582, dead 9583; all skeleton 2079. Scarabs: walk 9584, stand 9586, spit 9588, spawn 9589, death 9590;
  flying: walk 9592, stand / agile attack 9594, spawn 9596, arcane release 9597, leave 9598, death 9599; swarm spawn
  9605, stand 9606, merge 9607, death 9608; egg spawn 8630; the thrown player 9799 with spotanim 245; the player
  under dung 1114.
- Lobby showcase: 9577, 9578, 9579 (stand 9572 is the same skeleton). Posed extent of 11719 on its stand seq:
  radius 367, top 665 (with the showcase seqs: 439 / 1239).

## 2. Stats [CACHE, W]

Level 341. Shield 150, final phase 80 hitpoints; Defence 80 (drains to 60, restored for the final phase [W]),
Magic 125; magic attack +125; defence stab 60, slash 300, crush 100, magic 200, ranged 300 (all three ammo
classes); 40% weak to fire [W] and poison / venom immune [W] (both rows of the shared npc stats table).

Scaling [W Tombs of Amascut]: +0.4% hitpoints, defence, accuracy and damage per raid level, damage capped at raid
375; path level +8% first, +5% each further. Hitpoints = base x raid x path factor, to the nearest 5 below 300 and the
nearest 10 above [REC boss bar max (varbit 6100) in 24 fights: 283.2 -> 285 (S3429 final), 296.4 -> 295 (rsprox 1751
final), 176 -> 175 (rsprox 554), but 336 -> 340 (rsprox 553), 553.5 -> 550 (S3431), 555.8 -> 560, 672.6 -> 670 (LJ
duo); the cut between 296 and 336 is UNVERIFIED]. Guardians scale the same [REC S3429: 140 = 40 x 3.54], their
Defence does not [W, 25 June 2025]; agile scarabs do not scale [W]. The final phase has its own full bar [REC S3429
665: 285 / 285].

## 3. Fireballs

- First cast 6 ticks after the start [REC LJ 858 -> 864, S3429 532 -> 538, S3431 350 -> 356], then every 6 ticks at
  every path level [REC: all gaps 6].
- Cast: seq 9577, synth 6435, projectile 1481 from her centre up to the tile next to her centre toward the player
  (start 39, end 90, angle 50, 700 -> 1000) [REC]. 3 ticks later the target is read: the player's tile [REC S3429
  541, ED 984]; shadows on it (3x3 with Aerial Assault, else the one tile [W; REC rsprox 1852 / 1838 one tile without
  it]; tiles under her are skipped [REC LJ 867]) and projectile 2266 falls from the apex (angle 115, 1000 -> 38),
  sound 5896 range 12 at her centre.
- Fall: 120 cycles (shadow 1447) at path 0-1, 90 (1446) at 2-3, 60 (2111) at 4+, landing 4, 3 or 2 ticks after the
  fall starts [REC 2000+ falls in 24 fights: path 0 and 1 (rsprox 1753) 120, path 3 90, path 4 60; path level =
  varbit 14377]. Path 2 is the wiki's "faster every two path levels" (UNVERIFIED by a recording).
- Impact at the end of the fall: explosion map anims 2156-2159, sound 6475 range 6 [REC]. The hit is decided on the
  tile the player stood on at the end of the tick before [REC ED / RA: all hits from the centre tile, none from a
  player who had left it]. Max 24 [W] x the capped raid factor x the path factor: 56 at raid 340, 73 at raid 380 /
  500 path 4 [REC ED 70, 70; RA 47 of 56]. The roll is half to full max [REC 9 of 11 unprayed official centre hits at
  0.75-0.96 of the max: ED 61 / 70 / 64 / 70, RA 47, LA 49, S3431 55 / 57; ED 19 and 34 lie below half]. Protect from
  Magic keeps two thirds [REC rsprox 1844 t1359 34 and rsprox 1753 t8729 26 at max 73: above a third's 24; the wiki's
  "~66%" is read as kept].
- Every official recording ran Aerial Assault, so the max above is the Aerial Assault max; without it the wiki says
  less damage, by an amount no recording shows (one Leagues hit of 42 at max 73, rsprox 1852, UNVERIFIED).

## 4. Specials (shielded) and the cycle

- Each shield phase opens with 3 fireballs, then Dung Strike; after it the specials alternate with Mass Incubation
  every 5 fireballs [REC LJ, LA, RA, RJ, ED]. Slots: Dung Strike 11 ticks after the last fireball and the next
  fireball 8 after it; Mass Incubation 6 and 6 [REC LJ 876 / 887 / 895, 919 / 925 / 931; ED 993 / 1004 / 1012,
  1036 / 1042 / 1048]. The first fireball after a wake comes 7 ticks on [REC 45 of 92 wakes; 8-13 in the rest,
  UNVERIFIED why]. The alternation runs on across an intermission [REC RJ 1069, ED 1591], with 4 or 5 fireballs
  before the next special whichever it is [REC 33 wakes: Dung Strike after 4 (5) or 5 (9), Mass Incubation after 4
  (8) or 5 (11); here 5 at 60%]; 2-3 are also recorded (9 wakes, UNVERIFIED why).
- Dung Strike: flies (2146) on the target 5 ticks before [REC LJ 882, 1091, 1206]. On the tick: seq 9578, sound
  6442 range 9, synth 3201, "Kephri throws you back!", the player is moved at once up to 5 tiles, stopped by walls and
  dung, sliding from 5 cycles to 60 for a 5-tile throw, else 30 [REC LJ / ED exactmove delay1 5, delay2 60 / 30]
  [REC 11 throws: (5,2) -> (8,2), (6,4) -> (8,6), (2,3) -> (7,8), (3,-3) -> (8,-8) ... as offsets from her centre].
  Direction: the offset is measured from a quarter tile north of her centre; the major axis when the minor offset is
  at most half of it, else the diagonal [REC 21 of 21 throws; (6, 3) goes east in RJ 1013 / 1147 where the plain
  8-way angle says north-east]. Stunned 3 ticks (spot 245, seq 9799) [REC LJ 887 -> first step 890]. The dung line
  runs from the tile beside her footprint (her corner diagonally, else level with the player) to the landing tile:
  drop map anims 2145 two ticks later, 10 cycles apart, sound 6480 at 17 + 10 i [REC LJ 889]; dung locs 45504
  (blocking) on the next tick pair, the first three 4 ticks after the throw and the rest 5 [REC LJ 891 / 892]. Dung
  stays for the whole fight [REC: only cleared when the room ends]. A tile already holding dung is skipped [REC LJ
  1172]. Dung landing on the player: 8 damage at every raid and path level, "Ouch!", seq 1114 and a shove to the
  first free tile of SW, W, NW, S, N, SE, E, NE [REC RA 1458 and RJ 1193 (raid 340, path 0) SW, S3431 484 (raid 500,
  path 4) W]; with no free neighbour, a free tile within ten [W].
- Mass Incubation: seq 9578, dungballs 2164 (dark, hatching) / 2165 (light, exploding) from her centre (start 70,
  end 120, angle 14, progress 96, height 346 -> 0) [REC LJ 925]. Eggs appear 4 ticks later (seq 8630, sound 6446
  range 7) and burst 15 ticks after that [REC LJ 929 -> 944, 1138 -> 1153]: light eggs explode on their 3x3 (sound
  6436 range 5), dark eggs burst (map anim 2166) into an Agile Scarab [REC LJ 1153]. Tiles: two layouts of twelve
  offsets from her centre, used alternately, an egg on every layout tile not under dung [REC solo rsprox 14 / 1779 /
  1751 / 1762 / 101: 11-12 eggs, the missing ones on dung; LJ 10-11]. Dark eggs 2 [REC rsprox 14: 2, 2, 2; W], 4-6
  with Lively Larvae [REC solo Leagues fights: 4, 5, 5, 5, 5, 5, 6, 6; the wiki says 3-5]. The player always deals
  their max hit to an egg [W], so an egg takes two hits below 35. A light egg's burst: 10 scaled like her fireball,
  half to full, not prayable [REC 9 hits of 13-27 next to a bursting egg at raid 380-530, path 4 (max 30): ZebakLVL4-1
  t1205 21, rsprox 1779 t13759 19 ...; the base and the shape UNVERIFIED]. With 4+ agile scarabs alive she uses Dung
  Strike instead [W "too many"; the count UNVERIFIED].
- Final phase: a Dung Strike on the transition tick with no flies [REC LJ 1168, S3429 665]; she starts with the next
  fireball 8 ticks on [REC S3429 665 -> 673], then a special every 5 fireballs, the alternation running on from the
  shield phases outside the opening throw [REC 10 final phases that reach a special: 6 follow it (last Dung Strike ->
  Mass Incubation 3 of 6, last Mass Incubation -> Dung Strike 3 of 4); which one comes first is not settled].

## 5. Shield and intermissions

- Phase 1 shield = her full shield hitpoints. At 0 she turns into 11720 (seq 9579, spot 2143, then 2142 every 3
  ticks), cannot be attacked and the hp bar shows 1 [REC S3429 546]. Hits after that, the rest of a multi-hit swing
  included, do nothing.
- Guardians, one a tick from the stun tick: first intermission a Spitting Scarab at (3556, 5413) [REC S3429 546];
  second a Soldier at (3556, 5407) then an Arcane at (3556, 5401) [REC S3429 608 / 609]. With More Overlords: Spitter
  then Soldier [REC LJ 934 / 935], and Arcane, Spitter, Soldier [REC LJ 1012-1014; 48 intermissions in 24 fights the
  same]. Guardians stay through the wake [REC LJ].
- Swarms: spawn gaps 4, 4, 4, then 3, 3, 3, 3, then 2, 2, 2, 2, then every tick [REC 48 intermissions]. Without More
  Overlords 28 swarms from 5 ticks after the stun, then 24 from 6 [W 28 / 24; REC S3429, S3431, S844, ED, rsprox 14 /
  101 / 1751 / 1762 / 1779]; with it 24 from 6, then 20 from 7 [REC LJ, RJ, rsprox 1852 / 1845 / 1753]. Two variants of
  the second intermission are recorded and not modelled: 32 spawns from 7 (a 60-tick stun) in 7 intermissions of 5
  fights, with and without More Overlords (rsprox 1753, 1838, 553, 554, 1759), and 12 spawns (a 39-tick stun) in 3 (ZebakLVL4-1 t1415,
  rsprox 581 t7187, 1844 t1588); neither follows the gap since the wake or the shield reaching full (UNVERIFIED why).
  The first 18 / 14 heal [W]; with More Overlords 14 / 10 here (UNVERIFIED; any swarm spawned in her last 10 ticks
  cannot merge before the wake anyway). Spawn points clockwise NE, SE, S, SW, NW, N from a random one [W, REC tiles].
  At path 2-3 every 8th spawn is a trio, at 4+ every 6th [REC S3429 / S3431]; the trio is the point and its two
  neighbours along the wall. A swarm waits 3 ticks, walks a tile a tick to the side tile of her footprint level with
  it, merges 10 ticks after spawning (seq 9607, gone 3 ticks later) [REC S3429 575 -> 585 -> 588]. Killed: seq 9608,
  gone 2 ticks later [REC S3429 561 -> 563]. The player always deals their max hit to a swarm [W].
- Swarm heal: floor(pool x pct / 100) -2 .. +2, pct 9 at path 0-1, 10 at path 3, 11 at path 4, the same for 1 to 7
  players [REC heal splats in 24 fights: 11-15 at 150 (rsprox 14), 27-31 at 330, 58-62 at 670 (LJ duo), 232-236 at
  2610 (seven players); 51-55 at 530 (S3429), 147-151 at 1490 (trio); 58-62 at 550 (S3431), 175-179 at 1610, 285-289
  at 2610; 84-87 at 960 (path 1)]. Path 2 and 5-6 follow +1 a level from path 3 (UNVERIFIED). The recharge stops at
  floor(115%) of the shield [REC 18 fights reach it, none pass: 1012 / 880, 632 / 550, 172 / 150 ...; W "~15%"]: after
  the wake the bar shows full and hits take the part above the max first [REC LJ: 744 at a full 670 bar].
- She wakes the tick after the last spawn (seq 9581, spot 2144, 11719) with what was put back as her shield [REC
  S3429 599 -> 600, 658 -> 659; LJ 984 -> 985]; live swarms die then [REC S3429 600-602]. After the second
  intermission's shield breaks, the final phase starts on 11721 with the final hitpoints [REC S3429 665].
- Bomber scarabs: 4-10 ticks after the stun (every value seen), then every 12, one per player [REC 48 intermissions]:
  projectile 2147 from a random corner (450 -> 38, 120 cycles, at every path level) at the player's tile, shadows
  1447, at landing map anims 2148 + an explosion, sound 6475 [REC]; damage as her fireball [W; REC 49 at raid 340 (LA
  1041), 70 (ED 1557), 57 (S3431 417)], 3x3 with Aerial Assault [W].
- Spitting Scarab: ranged every 3 ticks within 8 tiles, the first 5 ticks after it lands [REC S3429 551 -> 554,
  rsprox 1779 t13576 -> 13581] (projectile 2152, 36 + 6 cycles a tile), max 10 scaled, through prayer [W]; a damaging
  spit poisons for 6 [W; REC rsprox 1779 t13583 hit 23, poison 6 every 30 ticks from t13612; also 1751, 1757, 101].
- Soldier Scarab: melee, max 17 slash, speed 7 [W], seq 9587 (never recorded: the soldier was trapped in every run,
  UNVERIFIED); a heal swarm (2150, 0 -> 30 cycles) to Kephri every 6 ticks from 8 after it spawns [REC LJ 943, 949
  ...]: 1.8% of her shield, rounded down, times its hitpoint share [W "scales on the scarab's current health"; REC 12
  at 670 (LJ), 9 at 550, 19 at 1090, 28 at 1610, 46 at 2610; RJ 11 -> 9 as it was hit].
- Arcane Scarab: charge map anim 2149 on one more tile of the ring round its 3x3 every 3 ticks from 5 after it lands
  (8 tiles), the release 3 ticks after the eighth (29 after landing): seq 9597, synth 6473, projectile 2149 (0 -> 115
  cycles, angle 20) at the player, the hit 3 ticks later, and it moves on 2 ticks after the release [REC rsprox 14
  t1238 lands, 1243 ... 1264 charges, 1267 release, 1269 moved NW, 1270 hit 40 unprayed at raid 0; LJ 1012 -> 1017].
  It also leaves after 3 hits (2 + players) or one of 39+ [W], seq 9598 and the new spot 2 ticks later with 9596
  [REC LJ 1021 -> 1023]. Spots in order SE, NW, mid-south [REC (3556, 5401), (3544, 5413), (3550, 5401)], NE [W;
  tile (3556, 5413) UNVERIFIED]. The release: 65 scaled, half to full [W "well over 65"; REC the one 40 at raid 0 is
  above the infobox 22]; its shape and the prayer share (two thirds kept here, as the fireball) are UNVERIFIED.
- Agile Scarab: ranged max 5, speed 4 [W, REC 9594 every 4 ticks]. It runs two tiles on about 3 ticks in 10 at any
  distance, back and forth, with no flee from a close player [REC 2468 runs in 7910 agile ticks over 9 transcripts:
  26% within 2 tiles, 31% in all]; the direction is random here (UNVERIFIED).
- Medic!: a swarm from a wall gap outside the intermissions every 12 ticks in her first shield phase, 10 in the
  second, 8 in the third and the final phase, the first 7 ticks after one interval from a wake [REC rsprox 1757
  t26983 / 26995, 27073-27103 (wake 27056), 27169-27251 (wake 27154); rsprox 553 / 554 final phases 8 apart; two
  gaps of 12 / 14 in 1757's third phase UNVERIFIED]. They walk at once, merge 6 ticks after spawning and heal as above,
  her own hitpoints in the final phase too [REC 1757 t27215 -> 27221 34 at 310, 554 t9485 -> 9491 20 at 205]. The
  first one after the start is placed like after a wake (UNVERIFIED).

## 6. UNVERIFIED (open)

Each with the recording that would settle it:
- Fall time at path 2: any kill at path level 2.
- Fireball max without Aerial Assault: an official kill without it.
- Egg burst damage base and roll, arcane release roll and prayer share: official kills with a player standing in them
  (prayed and unprayed).
- The 32- and 12-spawn second intermissions and the 8-12 tick / 2-3 fireball openings after a wake: more official
  kills with the shield break times known.
- Soldier melee seq; the arcane NE spot; agile run direction; the agile-count switch to Dung Strike; the Medic! offset
  from the start; heal pct at path 2 and 5-6; the hitpoint rounding cut (296-336); plane 1 drawing; team scaling.

## 7. Needs from the engine

None open. The final phase's own pool uses `setNpcMaxHp`; the overcharge lives in the encounter (the bar cannot show
more than its max); spit poison uses `poisonPlayer`; the max-hit rule on swarms and eggs uses `IncomingHit.maxHit`; the
throw slide uses `forceMovePlayer`.
