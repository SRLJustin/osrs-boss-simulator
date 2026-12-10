# Kephri (Tombs of Amascut, Path of Scabaras)

Module `src/content/kephri/` (`data.ts` numbers, `fight.ts` the fight, `index.ts` setup, `kephri.test.ts` pins).
Tagged `Unfinished` while the UNVERIFIED list below changes how the fight plays.

Sources: [CACHE] cache defs and a collision dump of the region; [W] OSRS wiki: Kephri (oldid 15200302),
Tombs of Amascut/Strategies (Kephri section), Soldier Scarab (15200314), Spitting Scarab (15200313), Arcane Scarab
(15267014), Agile Scarab (15200317), Egg (Tombs of Amascut) (15200755); [REC] transcripts of
`replays/bosses/toa/OSRS-TOA-LEFT-JUSTIN` ("LJ", duo), `-toa-left-alex` ("LA"), `-toa-right-alex` ("RA"),
`-TOA-RIGHT-JUSTIN` ("RJ"), `-TOA-Expert-Deaths` ("ED", duo) and the solo runs
`replays/community/bosses/OSRS-ToA-3429-rev235`, `-3431-rev235`, `-844-rev234` ("S3429" ...), ticks as in the
transcript; "rsprox N" = more recorded fights read from the replay index (`replays/...rsprox-N` captures, 50
fights). UNVERIFIED = no source at hand confirms it.

Raid order: the Path of Scabaras is one of the four paths (any order); Kephri is its boss after the path's puzzle room,
before the Wardens. Built as a solo fight; team scaling (duo shield 670 at LJ's level) is not
modelled.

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
  flying: walk 9592, stand / agile attack 9594, spawn 9596, leave 9598, death 9599; swarm spawn 9605, stand 9606,
  merge 9607, death 9608; egg spawn 8630; the thrown player 9799 with spotanim 245.
- Lobby showcase: 9577, 9578, 9579 (stand 9572 is the same skeleton). Posed extent of 11719 on its stand seq:
  radius 367, top 665 (with the showcase seqs: 439 / 1239).

## 2. Stats [CACHE, W]

Level 341. Shield 150, final phase 80 hitpoints; Defence 80 (drains to 60, restored for the final phase [W]),
Magic 125; magic attack +125; defence stab 60, slash 300, crush 100, magic 200, ranged 300 (all three ammo
classes); 40% weak to fire [W] (not modelled here: the shared npc stats table). Poison and venom immune [W] (also
the shared table).

Scaling [W Tombs of Amascut]: +0.4% hitpoints, defence, accuracy and damage per raid level, damage capped at raid
375; path level +8% first, +5% each further. Hitpoints round to the nearest 5 [REC S3429: shield 530 and final 285
are 150 / 80 x 3.54, raid 500 path 3; other levels UNVERIFIED]. Guardians scale the same [REC S3429: 140 hp =
40 x 3.54], but their Defence does not [W, 25 June 2025]; agile scarabs do not scale [W].

## 3. Fireballs

- First cast 6 ticks after the start [REC LJ 858 -> 864, S3429 532 -> 538, S3431 350 -> 356], then every 6 ticks at
  every path level [REC: all gaps 6].
- Cast: seq 9577, synth 6435, projectile 1481 from her centre up to the tile next to her centre toward the player
  (start 39, end 90, angle 50, 700 -> 1000) [REC]. 3 ticks later the target is read: the player's tile [REC S3429
  541, ED 984]; shadows on it (3x3 with Aerial Assault, else the one tile [W]; tiles under her are skipped [REC LJ
  867]) and projectile 2266 falls from the apex (angle 115, 1000 -> 38), sound 5896 range 12 at her centre.
- Fall: 120 cycles (shadow 1447), 90 (1446) or 60 (2111), landing 4, 3 or 2 ticks after the fall starts [REC: path 0
  in LJ / RJ 120, path 3 in S3429 / S844 90, path 4 in S3431 / ED 60; path level = varbit 14377]. Path 1 and 2 are
  the wiki's "faster every two path levels" (UNVERIFIED by a recording).
- Impact at the end of the fall: explosion map anims 2156-2159, sound 6475 range 6 [REC]; a player on a target tile
  takes 0..max magic, max 24 [W] scaled. Unprayed recorded hits: 61, 70, 64, 34 (ED 992 / 1512 / 1603 / 998), 47 (RA
  1434, max 56), 55 (S3431 361) - mostly high, so the roll is likely not flat (UNVERIFIED shape). Protect from
  Magic leaves a third [W "~66%"]; the one prayed hit at hand is 34 at max 60-73 (rsprox 1844 t1359, a Leagues
  world), which does not fit a third (UNVERIFIED). Aerial Assault's extra damage [W "more damage"] is not added.

## 4. Specials (shielded) and the cycle

- Each shield phase opens with 3 fireballs (4 after a wake), then Dung Strike; after it the specials alternate
  with Mass Incubation every 5 fireballs [REC LJ, LA, RA, RJ, ED]. Slots: Dung Strike 11 ticks after the last
  fireball and the next fireball 8 after it; Mass Incubation 6 and 6 [REC LJ 876 / 887 / 895, 919 / 925 / 931;
  ED 993 / 1004 / 1012, 1036 / 1042 / 1048]. The first fireball after a wake comes 7 ticks on [REC LJ 1060 -> 1067,
  S844 720 -> 727; 10 and 12 also seen, UNVERIFIED]. The alternation runs on across an intermission: after a wake
  she uses whichever special was next [REC RJ 1069 and ED 1591 open with Mass Incubation, rsprox 1852 / 1844 the
  same], 4 fireballs before Dung Strike, 5 before Mass Incubation [REC LJ 1060, RJ 977 / 1069, ED 1591]; 2 or 3 are
  also recorded (ED 1284, rsprox 1852), UNVERIFIED why.
- Dung Strike: flies (2146) on the target 5 ticks before [REC LJ 882, 1091, 1206]. On the tick: seq 9578, sound
  6442 range 9, synth 3201, "Kephri throws you back!", the player is moved at once up to 5 tiles, stopped by walls and
  dung [REC 11 throws: (5,2) -> (8,2), (6,4) -> (8,6), (2,3) -> (7,8), (3,-3) -> (8,-8) ... as offsets from her
  centre]. Direction: the offset is measured from a quarter tile north of her centre; the major axis when the minor
  offset is at most half of it, else the diagonal [REC 21 of 21 throws; (6, 3) goes east in RJ 1013 / 1147 where the
  plain 8-way angle says north-east]. Stunned 3 ticks (spot 245, seq 9799) [REC LJ 887 -> first step 890]. The dung line runs from the tile beside her footprint (her corner diagonally, else level with the player)
  to the landing tile: drop map anims 2145 two ticks later, 10 cycles apart, sound 6480 at 17 + 10 i [REC LJ 889];
  dung locs 45504 (blocking) on the next tick pair, the first three 4 ticks after the throw and the rest 5 [REC LJ
  891 / 892]. Dung stays for the whole fight [REC: only cleared when the room ends]. A tile already holding dung is
  skipped [REC LJ 1172]. Dung landing on the player: 8 damage at every raid and path level, "Ouch!", seq 1114 and a
  shove to the first free tile of SW, W, NW, S, N, SE, E, NE [REC RA 1458 and RJ 1193 (raid 340, path 0) SW, S3431 484
  (raid 500, path 4) W]; with no free neighbour, a free tile within ten [W].
- Mass Incubation: seq 9578, dungballs 2164 (dark, hatching) / 2165 (light, exploding) from her centre (start 70,
  end 120, angle 14, progress 96, height 346 -> 0) [REC LJ 925]. Eggs appear 4 ticks later (seq 8630, sound 6446
  range 7) and burst 15 ticks after that [REC LJ 929 -> 944, 1138 -> 1153]: light eggs explode on their 3x3 (sound
  6436 range 5), dark eggs burst (map anim 2166) into an Agile Scarab [REC LJ 1153]. Tiles: two layouts of twelve
  offsets from her centre, used alternately [REC: 13 incubations, each a subset of one layout]. Count 10 [REC 10-12
  in duos; solo UNVERIFIED]; dark eggs 2, 3-5 with Lively Larvae [W]. An egg breaks to any hit (the wiki: the player
  always deals their max hit to it; the engine has no player-max read, UNVERIFIED). Explosion damage is UNVERIFIED
  (12 scaled here; the wiki gives none). With 4+ agile scarabs alive she uses Dung Strike instead [W "too many";
  the count UNVERIFIED].
- Final phase: a Dung Strike on the transition tick with no flies [REC LJ 1168, S3429 665]; she starts with the next
  fireball 8 ticks on [REC S3429 665 -> 673], then a special every 5 fireballs: Dung Strike [REC LJ 1200 -> 1211,
  rsprox 1844] or Mass Incubation [REC rsprox 1845, 1852, 1753]. Here the alternation runs on and the opening throw is
  outside it; which one comes first is not consistent across the recordings (UNVERIFIED).

## 5. Shield and intermissions

- Phase 1 shield = her full shield hitpoints. At 0 she turns into 11720 (seq 9579, spot 2143, then 2142 every 3
  ticks), cannot be attacked and the hp bar shows 1 [REC S3429 546]. Hits after that, the rest of a multi-hit swing
  included, do nothing.
- Guardians, one a tick from the stun tick: first intermission a Spitting Scarab at (3556, 5413) [REC S3429 546];
  second a Soldier at (3556, 5407) then an Arcane at (3556, 5401) [REC S3429 608 / 609]. With More Overlords: Spitter
  then Soldier [REC LJ 934 / 935], and Arcane, Spitter, Soldier [REC LJ 1012-1014]. Guardians stay through the wake
  [REC LJ].
- Swarms: spawn gaps 4, 4, 4, then 3, 3, 3, 3, then 2, 2, 2, 2, then every tick [REC every intermission of the 8
  transcripts and 50 indexed fights]. Without More Overlords 28 swarms from 5 ticks after the stun, then 24 from 6
  [W 28 / 24; REC S3429, S3431, S844, ED, rsprox 101 / 1751 / 1762 / 1779]; with it 24 from 6, then 20 from 7 [REC LJ,
  RJ, rsprox 1852 / 1845 / 1753] - 7 of 21 such second intermissions ran 32 from 7 instead (UNVERIFIED why). The first
  18 / 14 heal [W]; with More Overlords 14 / 10 here (UNVERIFIED; any swarm spawned in her last 10 ticks cannot merge
  before the wake anyway). Spawn points clockwise NE, SE, S, SW, NW, N from a random one [W, REC tiles]. At path 2-3 every 8th
  spawn is a trio, at 4+ every 6th [REC S3429 / S3431]; the trio is the point and its two neighbours along the wall.
  A swarm waits 3 ticks, walks a tile a tick to the side tile of her footprint level with it, merges 10 ticks after
  spawning (seq 9607, gone 3 ticks later) and heals a tenth of her shield [REC S3429 575 -> 585 -> 588]. Recorded
  heals are a 5-wide range: 51-55 at a 530 shield, 37-41 at 390, 69-73 at 710 (path 3), but 58-62 at 550 and 168-172
  at 1550 at path 4 and 58-62 at 670 in the duo LJ; the exact rule is UNVERIFIED (a flat tenth here). Killed: seq 9608, gone 2 ticks later [REC S3429 561 -> 563]. Any hit kills one [W: max hit].
- She wakes the tick after the last spawn (seq 9581, spot 2144, 11719) with what was put back as her shield [REC
  S3429 599 -> 600, 658 -> 659; LJ 984 -> 985]; live swarms die then [REC S3429 600-602]. After the second
  intermission's shield breaks, the final phase starts on 11721 with the final hitpoints [REC S3429 665].
- Bomber scarabs: 7 ticks after the stun, then every 12 [REC S3429 553, 565 ...; LJ +6; 4-9 seen, UNVERIFIED]:
  projectile 2147 from a corner (450 -> 38, 120 cycles, at every path level) at the player's tile, shadows 1447, at
  landing map anims 2148 + an explosion, sound 6475 [REC]; damage as her fireball [W; REC 49 at raid 340 (LA 1041),
  70 (ED 1557), 57 (S3431 417)], 3x3 with Aerial Assault [W]. The corner is random here (UNVERIFIED).
- Spitting Scarab: ranged every 3 ticks within 8 tiles, landing 3 ticks later at 9 tiles [REC S3429 551 -> 554]
  (projectile 2152, 36 + 6 cycles a tile), max 10 scaled, through prayer [W]; poison 6 [W] not modelled.
- Soldier Scarab: melee, max 17 slash, speed 7 [W], seq 9587 (never recorded: the soldier was trapped in every run,
  UNVERIFIED); a heal swarm (2150, 0 -> 30 cycles) to Kephri every 6 ticks from 8 after it spawns [REC LJ 943, 949
  ...]: 1.8% of her shield, rounded down, times its hitpoint share [W "scales on the scarab's current health"; REC 12
  at 670 (LJ), 18 at 1050, 19 at 1090, 28 at 1610, 46 at 2610 (rsprox 1852); RJ 11 -> 9 as it was hit].
- Arcane Scarab: charge map anim 2149 5 ticks after it lands [REC LJ 1012 -> 1017, 1023 -> 1028]; leaves after 3 hits
  (2 + players) or one of 39+ [W], seq 9598 and the new spot 2 ticks later with 9596 [REC LJ 1021 -> 1023]. Spots in
  order SE, NW, mid-south [REC (3556, 5401), (3544, 5413), (3550, 5401)], NE [W; tile (3556, 5413) UNVERIFIED]. The
  release was never recorded: 15 ticks after the charge here, max 22 scaled magic, Protect from Magic leaves a third
  [W "~66%"] (timing UNVERIFIED), then it moves on.
- Agile Scarab: ranged max 5, speed 4 [W, REC 9594 every 4 ticks], runs from a player within 2 tiles (UNVERIFIED
  distance and route).

## 6. UNVERIFIED (open)

Fall time at path 1-2; fireball roll shape and the prayed share; Aerial Assault damage; egg count solo and egg
explosion damage; bomber first tick and corners; arcane release timing and its NE spot; soldier melee seq; first
fireball after a wake (7) and the 2-3 fireball openings; which special the final phase starts its alternation with;
the 32-swarm second intermission; swarm heal size per path / party; agile flee; the agile-count switch to Dung
Strike; hitpoint rounding at other levels; plane 1 drawing; team scaling.

## 7. Needs from the engine

- `transformNpc` cannot change max hitpoints: the final phase keeps the shield's max, so the boss bar is not full
  at the final phase's start (the game shows 285 / 285 [REC S3429 665]); the shield's overcharge to ~115% [W] is
  capped at 100% for the same reason.
- No read of the player's max hit for "always deals their max hit" on swarms and eggs (any hit kills them here).
- Npc poison on the player (Spitting Scarab), fire weakness and poison immunity rows (shared npc stats).
- Medic! (swarms outside the intermissions) is not modelled: its cadence is unknown.
