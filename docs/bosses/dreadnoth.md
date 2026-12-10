# Dreadnoth the Jellied

The Fractured Archive, third boss on the raid's right-hand path (after Bork and the Smorks, before Xarth; the left path
has Moia there). Code: `src/content/dreadnoth/` (`data.ts` numbers, `fight.ts`, `index.ts`, `dreadnoth.test.ts`).
Built as a solo fight.

Sources:
- C: the cache (OpenRS2 `DEFAULT_CACHE_ID`): npcs 16665 / 16666, their seqs, spotanims 4209-4212 and 1576.
- W: the OSRS wiki - "Dreadnoth the Jellied" oldid 15419411, "Jelly (Dreadnoth)" oldid 15400501, "The Fractured
  Archive/Strategies" oldid 15430133 (sections Dreadnoth the Jellied, Special attack, Enrage phase).
- R: `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-03` (5 players; the same raid as `-01` and `-02`
  from two other clients). Its fight: "Challenge started" tick 1199, slams 1240 / 1301, 1307 / 1367, 1373, 1379, shout
  1463, hops 1468..1604, death 1605, "Challenge complete" 1642.
- P: `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Practice` - a SOLO player: a phase-1 run from 6374
  (slams 6446 / 6678, 6684 / 6761, 6767, 6773, a death at 6785) and the game's enrage practice from 6813 (several runs,
  the last a kill).
- A: every recorded fight: the 34 recordings `replays/bosses/tfa/OSRS-TFA-*Dreadnoth*` hold 38 fights (5-player raids,
  smaller teams and P). Counts below are "n of m" over A.

How a fight reads in a transcript: the room's `rebuild_region` copies source (4160, 5632) (map square 65,88 = region
16728) unrotated, so npc lines carry template tiles directly; he is `[add]`ed at (4189, 5661) as the room loads, the
fight starts on "Challenge started: Dreadnoth the Jellied." and ends on "Challenge complete" after his death jellies die.

## 1. Arena

- Region 16728, plane 0. The floor the fight uses is the 15x15 x 4184..4198, y 5656..5670: every boss footprint in A lies
  in it (south-west tile 4184..4194), every player tile in a fight too (bar the waiting tiles west of 4184 and the
  spectator spot 4161,5633). The tests block everything else; in the page the cache collision of the region applies.
- He is added with his south-west tile on (4189, 5661), the middle of the floor, facing west. "Begin the challenge"
  teleports the player to (4185, 5663) (15 of 22 recorders' first tile in the fight).

## 2. Npcs and stats

| Npc | id | size | stand / walk | other seqs |
|---|---|---|---|---|
| Dreadnoth the Jellied | 16665 | 5 | 14776 / 14778 (C) | melee 14779, slam 14777, hop 14780, death 14782 (R) |
| Jelly | 16666 | 1 | 1583 / 1584 (C) | attack 1586 (the only jelly seq in A) |

- Dreadnoth (W infobox, C stats agree): combat 888, 2,100 hitpoints for a team of 1-2, Attack 280, Strength 285, Defence
  125, Magic 220, Ranged 250; melee attack +185, strength +35, ranged +180, ranged strength +20; defence +15 stab / +20
  slash / +5 crush, +20 magic, ranged +100 light / +80 standard / +80 heavy; attack speed 4; max hit 45; poison immune;
  40% freeze resistance; 85% fire weakness; 25% demonbane. W Strategies: his Defence drains to 0; offensive drains are
  capped at 50%.
- Jelly (C): Attack 200, Strength 160, Defence 100, 75 hitpoints, Magic 100, Ranged 1, combat 101. W's infobox has 61
  hitpoints (the cache's 75 is used); W: max hit 17 crush, defence +4 stab / +5 slash / +0 crush, +15 magic, ranged -45 /
  +18 / -50, 20% freeze resistance.

## 3. Phase 1: melee

| What | Value | Source |
|---|---|---|
| Walk | one tile every 2 ticks | W Strategies; R 1202, 1204, 1206, 1208 |
| First swing | 4 to 8 ticks after the start (4 in 9, 8 in 13 of 38); the sim uses 4 | A |
| Swing gap | 4 (79 of 292 gaps; longer while he walks) | A, W speed 4 |
| Hit tick | the swing's own tick | A (84 hits on the tank) |
| Damage | max 45 unprayed (W); through Protect from Melee 0..30 (84 hits, 0 in 37; W "up to 30 damage, even with Protect from Melee") | A, W |

## 4. Slam sets

| What | Value | Source |
|---|---|---|
| When | his health under 85%, 65%, 45%: 1, 2, then 3 slams | A 114 of 114 sets; W |
| First slam | the tick after the drop | A 87 of 114 (the rest are gaps in the recorders' hp tracking) |
| Slam gap | 6 | A 114 of 114 |
| He moves | not from the first slam until 10 after the last (92 sets, the earliest); next swing 11 or more after the last | A |
| Room-wide hit | slam + 1, melee: 0 through Protect from Melee (240 of 242); unprayed 20 and 30 recorded, max 45 (W infobox) | A |
| Damage tiles | 2-3 a slam (208 of 228) on or one tile round his footprint, slam + 1 | A |
| Blobs | 3 at each player, launched slam + 1 (spotanim 4211, cycles 10/90, 12/120, 14/150, heights 450 -> 30, angle 25, progress 200, from his middle): land slam + 4, + 5, + 6 | R, A 228 of 228 |
| Blob damage | 0 through Protect from Missiles (603 of 624 on the landing tick); 2..34 through melee (W says up to 30) | A |
| Blob landing | splat 1576 and jelly_spawning_idle 4210 on the tile, re-sent each tick until the jellies rise | R |
| Jellies | one per blob on its tile, 8 after the set's last slam (108 of 114, else 9); solo 3, 6, 8 for the three sets (P), teams of 4-8 get 12 a set | A, P |

The decision tick of each blob is its landing tick (the prayer up then), the melee slam its hit tick.

## 5. Jellies and damage tiles

- A jelly swings melee (1586) every 3 ticks (4647 of 5718 gaps; W says 5), first 2 after it rises (889 jellies, the earliest
  and most common). Its hit lands on the swing tick.
- W: through Protect from Melee a jelly drains prayer instead of hitting. R: the recorder's prayer dropped by about one
  point per blocked hit (n blocked hits on a tick -> n + 0.4 points). The sim drains 1.
- A dying jelly leaves damage tiles (loc 62609, shape 10) on and next to its tile on its last tick (2 most often) and is
  removed 3 ticks later (243 of 371). No death seq is sent.
- A damage tile hurts 7 or 8 to a player who stood on it the tick before (169 of 175 hits; W 6-8). None is ever removed in
  A; the room's reset covers them with an invisible loc (P 6787).

## 6. Enrage: the hops

| What | Value | Source |
|---|---|---|
| Shout | "*glub glub*" once his health is under 26% (shouted at 25.05..25.97% in 18 of 38; W says 25%) | A |
| First hop | shout + 5 (38 of 38), then every 8 (313 of 315); no more melee | A, W |
| Landing | the target's tile of the tick before (130 of 141 under him), at most 5 tiles (W; 266 of 353 hops are 5); he is on the landing on the hop tick (exact_move over 90 cycles); map anim 4209 on its middle | A, R |
| Hit | hop + 3: the room-wide melee hit (0 through Protect from Melee, 197 of 199; unprayed 22..44) and up to 5 damage tiles on and round his footprint | A, P |
| Under him | the player under his landing takes 28..36 through any prayer instead (P, 30 hits; teams up to 41), and he heals that + 8 (+9 from 33 up: 28 -> 36 .. 36 -> 45; W "30-40"); no blob or throw follows | P |
| Blob | hop + 3, 4211 (cycles 10/90): lands hop + 6, ranged like the set's | A |
| Blood throw | hop + 3, 4212 (cycles 10/180, heights 650 -> 60, angle 30) at the player's tile: lands hop + 9; 15..22 (13 of 15) to whoever stood on the tile the tick before; a damage tile there | A, P |
| Jellies | W: a jelly under his landing is absorbed and heals him its health | W |

## 7. Death

- Death seq 14782; 7 jellies (W: at half health) rise on his footprint 3 ticks later (38 of 38, R tiles all inside it), he is
  removed a tick after that (41 of 41). The room is complete once they are dead.
- In-game practice (P from 6813): he starts at 25% (525 of 2100), shouts 3 ticks in and hops 8 ticks in. The sim's "Start at
  the enrage" option does the same.

## 8. Sounds (R)

Area sounds the server sends: 12361 (range 20) at his middle with each slam's and hop's hit, 12387 (range 10) on each new
damage tile, 12362 (range 15) at the blood throw's tile.

## 9. Team scaling (UNVERIFIED in the sim)

The sim is one player. W: hitpoints 2,100 (1-2 players), 3,050, 3,930, 4,810, 5,690, 6,570, 7,460 for 3..8 (R's HUD read
4,810 for 5). The blobs and blood throws go at every player; the slam and hop hits land on every player. Jellies: 3 per
slam solo (P), 12 a set for 4-8 players (A); smaller teams in between were not separable. Under-hop damage up to 41 and
heals up to 47 were recorded only in teams.

## 10. UNVERIFIED

- The first swing at 4 ticks (recorded 4-8: he walks first).
- His melee type (crush) - W lists "Melee" only.
- Jelly hitpoints: cache 75 vs W 61; death jellies at 37 (half of 75).
- Damage-tile count per slam (3), per dying jelly (2) and their placement (random on and round the footprint / tile).
- The tick a landed-on jelly is absorbed (here with the hop's hit).
- Heal on a landing hit above 32 (+9) from 13 samples.
- Hop landing next to the walls (clamped into the floor; 73 of 141 recorded landings were off the plain rule by 1-3 tiles).
- Jelly prayer drain of exactly 1 point.

## 11. Needs from the engine

- Forced movement (the hop's exact_move over 90 cycles): the sim teleports him on the hop tick.
- Freeze resistance (40% for him, 20% for jellies): he is freezable at the full duration.
- The 85% fire weakness and 25% demonbane (`src/shared/npcstats.ts` has 16665 poison immune and 16665 / 16666 demons;
  the Jelly's wiki page lists no immunity).
- The 50% cap on offensive stat drains.
