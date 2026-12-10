# Callisto and Artio

Callisto's Den (level 470 bear, 5x5) and Artio in Hunter's End (level 320, 3x3, the lesser bear): one encounter, id
`callisto`, with a variant chooser (option `bear`, Callisto / Artio). Code: `src/content/callisto/` (`data.ts` numbers,
`fight.ts`, `index.ts`, `callisto.test.ts`). Open points: section 8.

Sources: cache dumps (npc defs 6609 / 11992, seqs, spotanims, loc 47146, map squares 13473 / 7092), the OSRS wiki
(Callisto oldid 15360463, Callisto/Strategies 15368267, Artio 15358758) and 17 recordings, read from their transcripts:

- Callisto: `replays/community/bosses/OSRS-Callisto-3293-rev234-GridMaster`, `OSRS-Callisto-{3332,3334,3335}-rev235-GridMaster`
  (and the Callisto part of `OSRS-Callisto-3294-rev234-GridMaster`).
- Artio: `replays/community/bosses/OSRS-Callisto-{3286,3295,3296,3297,3300,3301,3302,829,830,839}-rev234-GridMaster`,
  `replays/community/combat/OSRS-CallistoSingles-3289-rev234-GridMaster`, `replays/community/slayer/OSRS-CallistoSingles-3298-rev234-GridMaster`.
- Search: every transcript of the recordings (3238) grepped for "callisto" / "artio", the hits checked for an npc line
  of 6503 / 6609 / 11992. Besides the 17 above, 9 more hold a bear: `replays/community/bosses/OSRS-Hueycoatl-837`,
  `community/misc/OSRS-Session-3290`, `community/_short/OSRS-Short-{3288,3303,3331,840}` and
  `community/slayer/OSRS-WbrCavePoisonspider-{3336,3337,3338}` (all GridMaster, about 6 kills, most only a spawn); their
  attacks agree with the rules below (one more swing under him, none ranged from a corner tile).
- About 15 Callisto kills and 125 Artio kills. The game mode in all of them cuts the player's damage taken by 15%: recorded
  splats on the player read 0.85x the base numbers (35..55 shows as 30..47). `3294` sends every trap batch twice (10 a tick)
  and is left out of the trap and cadence counts.

## 1. Arena

- Callisto: region 13473, plane 0. Artio: region 7092, the same room shifted x -1600, y +1216 (both floors dumped: identical).
- Floor (Callisto coordinates): an octagon x 3350..3368, y 10316..10337, dumped in `callisto.test.ts` (`DEN`).
- Boss spawn, SW tile, facing south: Callisto (3356, 10322) [R 10 adds], Artio (1756, 11538) [R 124 adds].
- Player start: (3359, 10336) / (1759, 11552), the den entrance [R entry tiles 3358..3360, 10334..10336].
- Trap box: x 3351..3367, y 10317..10336 (Artio 1751..1767, 11533..11552) [R: every recorded trap tile lies in it, both
  bears fill it].

## 2. Npcs

| | id | size | level | hp | att / str / def / rng / mag | attack bonus | defence stab / slash / crush / magic / ranged |
|---|---|---|---|---|---|---|---|
| Callisto | 6609 | 5 | 470 | 1000 | 350 / 300 / 225 / 200 / 140 | ranged +100 | 150 / 130 / 125 / 0 / 50 |
| Artio | 11992 | 3 | 320 | 450 | 250 / 270 / 150 / 120 / 90 | ranged +60 | 125 / 110 / 110 / 0 / 40 |

Levels [CACHE = W], bonuses [W]. Callisto has a 30% elemental magic weakness and both are poison / venom immune [W]: not in
this folder (the shared npc table). Both are freezable (`freezable: true`). On a bear not frozen (and not freeze-immune),
the first spell that would freeze him always hits when the player's worn magic accuracy is above 0 [W Callisto, Artio]
(`modifyPlayerAttack` -> `alwaysHit` for spells with a freeze effect).

Seqs [CACHE, skeletal, all skeleton 2109]: stand 10011, walk 10009, melee 10012, ranged 10013, orb 10014, roar 10015, spawn
10016, death 10017. These are the only boss seqs in the recordings: no block seq, and the frame seqs 10018..10023 of the old
model never play. Player: 12212 (knockback flight, delay 20). Trap loc 47146 (no collision, idle 10000), spring seq 9999.

Spotanims: 2349 on the boss with each ranged attack, 2350 ranged projectile, 2351 its impact on the player (sent on the cast
with delay = flight end, prayed or not), 133 the orb, 2352 / 2353 the roar glow (Callisto / Artio), 2343 a trap appearing.

Sounds [R]: 6908 (area, range 15) per trap appearing, 6891 (area, range 3) per trap sprung, 6934 + 6960 on the player when
knocked back. Attack sounds are the seqs' own.

## 3. Attacks

Timing between attacks is by the attack just made [R, consecutive attack seqs, none shorter]: melee -> next 6 ticks (Artio
206, Callisto 9), ranged -> 5 (271 / 100), orb -> 8 (55 of 56 / 16 of 18). The wiki says 4 and 5 ticks; the recordings win.
First attack 7 ticks after the spawn seq [R Artio 112 of 122, Callisto 4 of 8]; the fight starts on the spawn seq.

- Choice: in melee reach -> melee; out of reach -> ranged, or the orb when it is due (3.3). Melee reach is a side tile, a
  corner tile diagonal to his footprint, or under him [W Strategies "he can also attack diagonally across"; R: all 4
  attacks made with the recorder on a corner tile were melee, none ranged; 17 swings with the recorder under him
  (e.g. `OSRS-Callisto-3294` t1350 and t1356, 35 and 30 on the swing tick, 6 ticks apart)]. He walks one tile a tick
  toward the player whenever out of reach and attacks on walk ticks too [R: 93 of 325 Artio ranged on a walk tick].
  Ranged has no range limit inside the den [R: up to 12 tiles].
- 3.1 Melee: crush, no accuracy roll, 35..55 / 15..35 [W; R 0 zeros in 441 swings, 30..47 and 12..30 at 0.85x], on the swing
  tick [R]. Protect from Melee: Artio 5..11 [R 4..10 prayed in 236 swings: a third], Callisto 18..28 [W "~50%";
  UNVERIFIED: no prayed Callisto swing recorded].
- 3.2 Ranged: projectile 2350, start 30, end 30 + 6 d (d = chebyshev from the boss centre tile to the player), heights 0 -> 40,
  slope 10, progress 50 [R: Callisto 60 at d 5 36 of 36, Artio 66 at d 6 41 of 50]. The splat lands floor(end / 30) later
  [R 361 of 368, 138 of 141]; the prayer is read on the cast tick [R flicks: on only at landing still took 16]. Accuracy rolled
  [R Artio 0s on 159 of 188 unprayed], max 31 / 17 [W], Protect from Missiles blocks it in full [R 309 prayed splats, all 0].
- 3.3 Orb cadence: thrown only out of melee reach [R Artio 46 of 352 attacks out of reach, 4 of 391 in it]; due 8..12
  attacks after the last orb [R 33 of 42 stretches] and 0..2 attacks into a kill [R 22 of 27]. A player kept in reach sees
  none (31 swings in a row, none in 103 melee kills). Fit to the recordings, not a known rule.
- 3.4 Orb 133: start 60, end 60 + 12 d, heights 40, slope 10, progress 50 [R: Callisto 132 at d 6, 6 of 6]. It reaches the
  player floor(end / 30) after the cast; the prayer is read then [R 65 of 67 exact moves on that tick; flicks: on from the
  impact tick blocked, 6 of 6].
  - Protect from Magic: no push, a 0 one tick later [R 7 of 14, the others no splat].
  - Off it: pushed up to 3 tiles away from the boss, stopped by a wall or on a bear trap; flight seq 12212 delay 20, sounds
    6934 + 6960; one hit 3 ticks after impact of 5 / 20 / 35 / 50 for 3 / 2 / 1 / 0 tiles [W Strategies; R 5 / 17 / 30 / 43
    at 0.85x: 46, 5, 3, 4 times]. Stopped on a trap: still 5, plus the trap's hit on the same tick [R]. The player cannot
    act until that hit [R first step off the tile on impact + 4 at the soonest, 24 of 67].
  - Drawn as an exact move [R exactmove 67 of 67: from the tile at cycle 10 to the end tile at 30, also when no tile is
    gained] (`forceMovePlayer`, locked until the hit).
  - Direction: away from the boss centre on the major axis, diagonal on a tie - fits 38 of 63 recorded pushes. UNVERIFIED:
    13 geometric rules were tried (major axis, nearest octant, per-axis outside the footprint, centre sign; boss at the cast
    or at the impact; player at the cast or at the impact; quantised angles at every 5 degree offset) and none fits more
    than 38. The misses are pushes 45 degrees off the line away from him, both ways (e.g. straight north of Artio's centre
    pushed north-west at 3..5 tiles, north at 6+).

## 4. Roars and bear traps

- Roar at 2/3 and 1/3 hp (Callisto 667 / 333, Artio 300 / 150) on the boss's turn after the crossing hit [R 177 of 262: one
  tick after the hp bar crosses]: seq 10015 + spotanim 2352 / 2353; the next attack 6 ticks later [R Artio 113 of 253,
  Callisto 16 of 16]. Two thresholds crossed by one hit roar once.
- The roar breaks a freeze [W Strategies "breaking free of binds"; R: of the 46 roars on a frozen bear that he walked
  within 12 ticks of, 36 walked first at roar + 4, the rest at +0..+2 or +7; with ice spells landing every 2 ticks after
  the roar he takes that one step at +4 and is frozen again]: the freeze and its immunity end at roar + 3 (`ROAR_UNFREEZE`).
  A roar on a bear not frozen leaves the timers alone.
- Traps start the tick after the first roar and keep coming until he dies (the second roar adds no batch) [R]:
  - batches of 5 random floor tiles in the trap box [R 559 of 559]; spotanim 2343 + sound 6908 on each, the loc 47146 one tick
    later [R 3245 of 3290];
  - every 6 ticks [R 329 of 465 gaps up to 10], held back while a ranged attack is 2..4 ticks old or an orb is between its
    cast + 3 and its hit (the 7 / 8 / 9 gaps);
  - a trap nobody steps on goes after 29 ticks (Callisto) / 49 (Artio) [R: no trap lasts longer; 300 of 455 / 832 of 2781
    removals at exactly that age, the rest sprung or cleared by the kill].
- Stepping on one [R, 45 sprung under the recording player]: it springs the tick after the player stands on it (35 of 45):
  seq 9999 on the loc, sound 6891, the message "The bear trap immobilizes you." (red); the hit a tick later (29 of 35) of
  10..14 [R 9..12 at 0.85x on walk-ins; W "up to 15"]; the loc goes then (44 of 45); the player is rooted through
  spring + 2 (19 of 45 step again on spring + 3, one sooner).
- All traps go when the boss dies.

## 5. Death

Seq 10017 on the killing hit, removed 4 ticks later [R 137 of 143]; the run is won then. (Respawn 11 ticks after removal
[R] is not used: the fight ends.)

## 6. Practice

Back to the start; First roar (hp to 2/3, traps begin); Second roar (hp to 1/3); Throw the knockback orb (from where the
player stands); Heal the bear.

## 7. Presets

Ranged (Bow of Faerdhinen, rune pouch for Ice Barrage on the Ancient spellbook) and Magic (Tumeken's shadow), per
W Callisto/Strategies (ranged is the recommended style, a freeze recommended). The same two for Artio.

## 8. UNVERIFIED and needs from the engine

UNVERIFIED (each with what would settle it):
- Callisto's prayed melee 18..28 (wiki "~50%"): a recording of Callisto swinging at a player on Protect from Melee.
- The knockback direction rule (38 of 63, section 3.4): more pushes with the player standing still from cast to impact,
  or the game's rule; the recorded misses are 45 degrees off, so the direction is never toward the boss.
- The orb cadence (a fit, section 3.3) and the trap hold-back rule (329 of 465 gaps at 6): a longer solo recording.
- The roar's unfreeze length (36 of 46 at roar + 4) and its freeze immunity (taken to end with it).
- He swings at a player under him without stepping out; the recordings show him also stepping a tile back and forth
  then (`OSRS-Callisto-3294` t1350..1357), not modelled.

The freeze timers are read and set through the engine's npc fields `frozenUntil` / `freezeImmuneUntil` (not in the
shared `NpcState` type). Needs from the engine (do not change a solo fight): a typed freeze read / `unfreezeNpc` on
the context; team fights (the melee splash, the 3x3 orb splash, ranged at everyone in the den) are solo here.
