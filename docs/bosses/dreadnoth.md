# Dreadnoth the Jellied

The Fractured Archive, third boss on the raid's right-hand path (after Bork and the Smorks, before Xarth; the left path
has Moia there). Code: `src/content/dreadnoth/` (`data.ts` numbers, `fight.ts`, `index.ts`, `dreadnoth.test.ts`, the
replay check `replay.test.ts` over `recorded.ts`). Built as a solo fight.

Sources:
- C: the cache (OpenRS2 `DEFAULT_CACHE_ID`): npcs 16665 / 16666, their seqs, spotanims 4209-4212 and 1576.
- W: the OSRS wiki - "Dreadnoth the Jellied" oldid 15419411, "Jelly (Dreadnoth)" oldid 15400501, "The Fractured
  Archive/Strategies" oldid 15430133 (sections Dreadnoth the Jellied, Special attack, Enrage phase).
- R: `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-03` (5 players; the same raid as `-01` and `-02`
  from two other clients). Its fight: "Challenge started" tick 1199, slams 1240 / 1301, 1307 / 1367, 1373, 1379, shout
  1463, hops 1468..1604, death 1605, "Challenge complete" 1642.
- P: `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Practice` - a SOLO player: a phase-1 run from 6374
  (slams 6446 / 6678, 6684 / 6761, 6767, 6773, the player's death at 6785) and the game's enrage practice from 6813 (four
  runs; the one from 7783 is a kill, death seq 7925).
- A: every recorded fight: the 29 `replays/bosses/tfa/OSRS-TFA-Played-*Dreadnoth*` recordings hold 41 fights (5-player
  raids, smaller teams and P). Counts below are "n of m" over A. The five
  `OSRS-TFA-Spectated-*` recordings have no start message and were not used.

How a fight reads in a transcript: the room's `rebuild_region` copies source (4160, 5632) (map square 65,88 = region
16728) unrotated, so npc lines carry template tiles directly; he is `[add]`ed at (4189, 5661) as the room loads, the
fight starts on "Challenge started: Dreadnoth the Jellied." and ends on "Challenge complete" after his death jellies die.
The boss HUD's hp is varbit 6099 (base 6100), exact every tick.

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
| Jelly | 16666 | 1 | 1583 / 1584 (C) | rise 15162 (every add), attack 1586, death 1587 (A) |

- Dreadnoth (W infobox, C stats agree): combat 888, 2,100 hitpoints for a team of 1-2, Attack 280, Strength 285, Defence
  125, Magic 220, Ranged 250; melee attack +185, strength +35, ranged +180, ranged strength +20; defence +15 stab / +20
  slash / +5 crush, +20 magic, ranged +100 light / +80 standard / +80 heavy; attack speed 4; max hit 45; poison immune;
  40% freeze resistance; 85% fire weakness; 25% demonbane. W Strategies: his Defence drains to 0; offensive drains are
  capped at 50%.
- Jelly (C): Attack 200, Strength 160, Defence 100, 75 hitpoints, Magic 100, Ranged 1, combat 101. The recordings settle
  the hitpoints: each of 1,279 risen jellies took exactly 75 before its bar emptied (W's infobox says 61 - the recording
  wins); each of 263 death jellies took exactly 37. W: max hit 17 crush, defence +4 stab / +5 slash / +0 crush, +15
  magic, ranged -45 / +18 / -50, 20% freeze resistance.
- Freezes: an Ice Barrage (spotanim 369 on him) holds him 20 ticks - the next step comes 20 after it in 105 of 426, the
  shorter gaps being casts during an earlier freeze or its immunity. That is 32 x 0.6, his 40% resistance. The freeze
  starts after his turn on the landing tick: he still stepped on that tick in P (6471, 6491).

## 3. Phase 1: melee

| What | Value | Source |
|---|---|---|
| First step | 3 ticks after the start (38 of 38), then one every 2 | A, W |
| Step | from his south-west tile toward the player's tile: the sign of the difference on each axis, diagonal first, then x alone, then y alone, never onto the player's tile | P: 135 of 140 steps on the player's tile at the start of the tick |
| First swing | 4 to 8 ticks after the start in teams (4 in 9, 8 in 13 of 38); the sim's attack timer starts at 4 | A |
| Swing | when the timer is ready and the player is on any tile round his footprint, corners too (5 of P's 22 swings were diagonal); not ready, he keeps walking until the player is beside him on a side | P |
| Swing gap | 4 (79 of 292 gaps; longer while he walks) | A, W speed 4 |
| Hit tick | the swing's own tick | A (84 hits on the tank) |
| Damage | max 45 unprayed (W); through Protect from Melee 0..30 (84 hits, 0 in 37; W "up to 30 damage, even with Protect from Melee") | A, W |

## 4. Slam sets

| What | Value | Source |
|---|---|---|
| When | the tick after the HUD's hp first reads under 85%, 65%, 45%: 1, 2, then 3 slams; a set waits for the last one's jellies | A 36 of 36 fights, each line |
| Slam gap | 6 | A 114 of 114 |
| He moves | not from the first slam until 10 after the last (92 sets, the earliest); next swing 11 or more after the last | A |
| Room-wide hit | slam + 1, melee: 0 through Protect from Melee (240 of 242); unprayed 20 and 30 recorded, max 45 (W infobox) | A |
| Damage tiles | a tick after each slam, -1..+5 from his south-west tile on each axis: 3 in 150 of 228 slams, 2 in 58, 1 in 12, else 0 / 4 / 5 | A |
| Blobs | 3 at each player, launched slam + 1 (spotanim 4211, cycles 10/90, 12/120, 14/150, heights 450 -> 30, angle 25, progress 200, from his middle): land slam + 4, + 5, + 6 | R, A 228 of 228 |
| Blob damage | 0 through Protect from Missiles (603 of 624 on the landing tick); 2..34 through melee (W says up to 30) | A |
| Blob landing | on the player's tile at the start of the landing tick: splat 1576 and jelly_spawning_idle 4210 there, 4210 re-sent on every landed tile each tick until the jellies rise | P |
| Taken tile | a blob whose tile already holds one hops to a free tile round it: projectile 4210 (cycles 0/30, heights 0) from the taken tile, 4210 / 1576 on the new tile 30 cycles late | P 6 of 6 one tile; A teams 127 of 193 within 1, the rest 2 |
| Set cap | at most 12 blob tiles a set in teams (A, never more); solo the set of 9 blobs stopped at 8, its ninth neither landing nor hitting | A, P |
| Jellies | one per blob on its tile, 8 after the set's last slam (108 of 114, else 9) | A, P |

The decision tick of each blob is its landing tick (the prayer up then), the melee slam its hit tick.

## 5. Jellies and damage tiles

- A jelly rises with seq 15162, swings melee (1586) every 3 ticks (4647 of 5718 gaps; W says 5), first 2 after it rises
  (889 jellies, the earliest and most common). Its hit lands on the swing tick.
- W: through Protect from Melee a jelly drains prayer instead of hitting. R: the recorder's prayer dropped by about one
  point per blocked hit (n blocked hits on a tick -> n + 0.4 points). The sim drains 1.
- From the tick its bar empties (D): a damage tile on its own tile at D + 1 (348 of 348 deaths on a bare tile) and one
  next to it (P 3 of 3); the death seq 1587 at D + 1 (255 of 348; else D + 2 or + 3), or at D when it dies on a damage
  tile (780 of 780); removed 3 ticks after the seq (1542 of 1542).
- A damage tile (loc 62609, shape 10) hurts 7 or 8 to a player who stood on it the tick before (169 of 175 hits; W 6-8).
  None is ever removed in A; the room's reset covers them with an invisible loc (P 6787).

## 6. Enrage: the hops

| What | Value | Source |
|---|---|---|
| Shout | "*glub glub*" on the tick the HUD's hp first reads under 26% (37 of 37, at 22.7..25.97%; W says 25%) | A |
| First hop | shout + 5 (38 of 38), then every 8 (313 of 315); no more melee | A, W |
| Landing | his middle on the player's tile at the start of the hop tick, each axis at most 5 from where he stood (W; 266 of 353 hops are 5), clamped into the floor: P 65 of 74 solo hops exactly, the rest 1-2 tiles short on one axis | A, P |
| Move | exact_move from his tile over 90 cycles on the hop tick (353 of 353 hops); map anim 4209 on the landing's middle | A |
| Hit | hop + 3: the room-wide melee hit (0 through Protect from Melee, 197 of 199; unprayed 22..44) and up to 5 damage tiles on and round his footprint | A, P |
| Under him | the player under his landing takes 28..36 through any prayer instead (P, 30 hits; teams up to 41); no blob or throw follows | P, A |
| Heal | that hit + 8 + floor((hit - 29) / 4) from 29 up, one splat (A 36 of 39: 28 -> 36, 33 -> 42, 37 -> 47, 41 -> 52) | A |
| Jellies | under his landing: gone at hop + 3, no death seq (47 of 60); one more heal splat that tick = the hp they had left (64 = 40 + 24, 152 = five jellies; every multi-jelly landing) | A |
| Blob | hop + 3, 4211 (cycles 10/90): lands hop + 6, ranged like the set's, no splat or jelly | A, P |
| Blood throw | hop + 3, 4212 (cycles 10/180, heights 650 -> 60, angle 30) at the player's tile: lands hop + 9; 15..22 (13 of 15) to whoever stood on the tile the tick before; a damage tile there | A, P |

## 7. Death

- Death seq 14782; 7 jellies at 37 rise on his footprint 3 ticks later (38 of 38, R tiles all inside it), he is removed a
  tick after that (41 of 41). The room is complete once they are dead.
- In-game practice (P from 6813): he starts at 25% (525 of 2100), shouts 3 ticks in (2 of 3 runs; 2 in the run from 7783)
  and hops 5 after. The sim's "Start at the enrage" option shouts at 3.

## 8. Sounds (R)

Area sounds the server sends: 12361 (range 20) at his middle with each slam's and hop's hit, 12387 (range 10) on each new
damage tile, 12362 (range 15) at the blood throw's tile.

## 9. Team scaling (UNVERIFIED in the sim)

The sim is one player. W: hitpoints 2,100 (1-2 players), 3,050, 3,930, 4,810, 5,690, 6,570, 7,460 for 3..8 (R's HUD read
4,810 for 5). The blobs and blood throws go at every player; the slam and hop hits land on every player. A set holds 12
blob tiles at most in teams. Under-hop damage up to 41 and heals up to 52 were recorded only in teams.

## 10. Replay check

`replay.test.ts` re-drives two P runs through the fight (`recorded.ts`, generated from the transcript): the player's
tile at the start of each tick, the protection prayer varbits, the damage dealt to him and to each jelly (by spawn
order), and the Ice Barrage freezes (20 ticks, set on the engine's freeze field since the API has none). The boss's
events are then compared with the recording:
- phase-1 run (6374..6784): slam ticks, blob launches and jelly rises (3, 6, 8) equal; every damage-tile tick is a
  recorded one and each dying jelly's tick matches; 132 of 140 steps on the recorded tick and tile; 21 of 22 swings on
  the recorded tick. The step misses are five ticks where he went for the player's tile after their move that tick
  and the cadence shifts that follow.
- enrage kill (7783..7930, driven a tick late as its shout came at 2): shout and all 17 hops on the recorded ticks;
  13 of 17 landings on the recorded tile; every blob and throw on a recorded tick (the misses are landings on the player
  that the recording did not have). His death tick differs: the under-hop damage and heal are random.
Mismatches fixed through it: the set's first slam a tick after the hp line (was the same tick), his step rule and first
step at 3, diagonal swings, the blob hop on a taken tile and the solo set cap, the jelly rise / death seqs, death tiles
and removal, the summed absorb heal and the heal formula.

## 11. UNVERIFIED

- The first swing at 4 ticks (recorded 4-8 in teams; P's first came after a long chase).
- His melee type (crush) - W lists "Melee" only; nothing in a recording shows it.
- The solo set cap of 8: one solo set reached it. More solo sets with 9 blobs would settle it.
- The blob hop's second ring (2 tiles) when every tile round the taken one is full: only seen in teams.
- Damage-tile placement per slam and hop (3 / 5 random tries round the footprint, a taken tile dropped) and the dying
  jelly's neighbour tile (random of 8).
- The jelly death seq at D + 1 on a bare tile (D + 2 / + 3 in 93 of 348).
- Hop landings next to the walls (P 9 of 74 off the plain rule by 1-2 tiles on one axis); the 5 of 140 steps that follow
  the player's tile after their move. More solo recordings with the player's moves would settle both.
- Jelly prayer drain of exactly 1 point.

## 12. Needs from the engine

- Freeze resistance (40% for him, 20% for jellies): the engine freezes him for the full duration; recorded, an Ice
  Barrage holds him 20 ticks. A readable or settable freeze in the encounter API would let the fight apply it.
- The 25% demonbane (`src/shared/npcstats.ts` has 16665 / 16666 as demons).
- The 50% cap on offensive stat drains.
- Done by the engine now: the forced movement of the hop (`forceMoveNpc`, used) and the 85% fire weakness (npcstats).
