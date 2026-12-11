# Vet'ion and Calvar'ion

Content module `src/content/vetion/` (export `vetionEncounter`, id `vetion`, lobby npc 6611 the normal form, size 3,
posed extent radius 204 / top 418 on its stand seq 9965). The Boss option picks Vet'ion (Vet'ion's Rest, region 13215)
or Calvar'ion, the lesser copy (Skeletal Tomb, region 7604). Both rooms are on plane 1 and have the same shape. Every
number below is also in `data.ts` with its source. Family: the Wilderness bosses.

Sources: **W** the OSRS wiki (Vet'ion oldid 15360817, Vet'ion/Strategies 15313276, Calvar'ion 15397210,
Calvar'ion/Strategies, Skeleton Hellhound (Vet'ion) 15358786, Greater Skeleton Hellhound (Vet'ion) 15358787,
Skeleton Hellhound (Calvar'ion) 15358761, Greater Skeleton Hellhound (Calvar'ion) 15370225), **C** the cache
(OpenRS2 `DEFAULT_CACHE_ID`), **R** `replays/community/bosses/OSRS-Vetion-3411-rev235-GridMaster` (25 Vet'ion kills),
**R8** / **R9** `replays/community/bosses/OSRS-Vetion-3408-rev235-GridMaster` and `-3409-` (one Calvar'ion kill each).
**S3**..**S7** `replays/community/skills/slayer/OSRS-Slayer-3403..3407-rev235-GridMaster` (Vet'ion kills on a slayer
task). All are solo, on a Grid Master world (damage numbers there may differ from the main game). Tick numbers are
transcript ticks. UNVERIFIED = no source settles it.

Recording search: every file holding any of the npc ids in section 1, found by npc id in the recordings index (eight
files: R, R8, R9, S3..S7), plus a file name search of the transcripts for Vet'ion / Calvar'ion.

## 1. Ids

| What | Vet'ion | Calvar'ion |
|---|---|---|
| Normal form | 6611 | 11993 |
| Enraged form | 6612 | 11994 |
| Transition form (no Attack op) | 12002 | 11995 |
| Enrage helper npc (plays 9979 over him) | 12106 | 11996 |
| Hound / greater hound (2x2) | 6613 / 6614 | 12107 / 12108 |

Seqs (C, one skeletal skeleton 2104): stand 9965 / enraged 9966, walk 9967 / 9968, staff cast 9969, sword 9971 /
enraged 9972, bash 9973 / 9974, hound call 9975 / 9976, spawn 9977, enrage 9978, helper 9979, death 9981. R never
sends 9970 (magic_02) or 9980: the enraged form casts with 9969. Hounds: stand 6580, walk 6577, attack 11756, hit
11755, death 11754.

Spotanims: 2348 sword gfx, 2344 / 2345 staff gfx (normal / enraged), 2346 / 2347 bolt on a tile (normal / enraged and
the ring), 1446 bash shadow, 2184 bash dust. Area sounds (R): 6182 lightning (range 15, delay 90, from his south-west
tile), 6953 bash (range 10, his centre, as it lands), 6910 hound call (range 15, his centre).

R also spawns an invisible npc (5861, R8 11997, no models) at the fight start; the sim leaves it out.

## 2. Rooms

C collision of plane 1, local to (3286, 10194) for Vet'ion and (1878, 11538) for Calvar'ion: rows 1-15 open for x 0-18,
rows 0 and 16 for x 1-17, the way out x 8-10 at rows -3 to -1. He spawns with his south-west tile at local 8,7
(R t78 3294,10201; R8 t8 1886,11545), facing south, playing 9977. The player starts where the recorded player landed:
3295,10203 (R t77), 1886,11545 (R8 t7).

## 3. Attack cycle

- First attack 5 ticks after he appears (R 25 of 25, R8, R9).
- Normal form every 6 ticks (W; R 23 of 24 gaps, R8 135 of 135), enraged every 5 (W; R 58 of 60 lightning gaps).
- A hound call takes an attack tick; the next attack is 6 ticks later in both forms (R 20 of 20 normal, 15 of 16
  enraged; R9 1 of 1).
- Movement (R8 172 of 173 steps fit, R 170 of 191): he steps one tile a tick only 4 or more ticks after his last attack
  (R8 every step at +4 or +5). Standing over the player he steps so his south-west tile moves onto theirs; otherwise
  diagonally, then along x, then along y, each only if the step leaves the player uncovered. W: "Vet'ion will move
  towards a player between his attacks".

## 4. Lightning

- Five bolts a cast (R 166 of 166, R8 164 of 164): one on or next to the tile the player ended the tick before on
  (Chebyshev 0-1, R 166 of 166), four anywhere in the room: x 1-17 of rows 1-14 or the 3x3 at the way out
  (x 8-10, rows -2 to 0), about evenly, wherever he stands (R 664 free bolts, R8 656).
- The look: sword swing 9971 / 9972 with gfx 2348, or staff 9969 with 2344 / 2345, both delay 30. Share of swings by
  the player's distance from his footprint: 36 of 39 at 0, 184 of 254 at 1, 16 of 41 at 2, 4 of 24 further (R, R8, R9).
  Both do the same (W: the sword does no melee damage).
- Damage lands 3 ticks after the cast (R 142 of 158 splats, R8 181 of 185), one hit per bolt whose 3x3 holds the player
  then (two splats when two overlap, R). Protection prayers do nothing (W).
- Direct (the struck tile) / adjacent (the rest of its 3x3):

| | Direct | Adjacent |
|---|---|---|
| Vet'ion normal | 19-34 (R, 5 hits) | 0-18 (R) |
| Vet'ion enraged | 23-44 (R 23-31 in 4 hits; 44 = W infobox max hit) | 0-18 (R) |
| Calvar'ion | 12-29 (R8, 50 hits) | 0-14 (R8 0-12, R9 0-14) |

- He shouts a line from the pool on every cast and bash (R), in capitals when enraged.

## 5. Shield bash

- Only with the player within 1 tile of his footprint (W); a bash in 70 of 364 such attacks (R, R8, R9), the share the sim uses.
- Seq 9973 / 9974 with delay 60. Shadows (1446) on the area the same tick; it lands 3 ticks later (R 37 of 37, R8 28
  of 28) with dust (2184, delay 2 on the inner row, 4 on the outer) and sound 6953. The area is aimed at the tile the
  player ends the cast tick on (R 31 of 35; the other 4 at the tile before).
- Area (R 35 of 38, R8 28 of 28, R9 5 of 5): from his centre to the player, the game's face angle rounded to an octant;
  a side is 5 tiles one out and 7 two out, a corner the 4x4 block on it less his tiles; a player on his middle tile gets
  the 16-tile ring one out. A player in the area or under him when it lands takes 22-30 (Vet'ion normal, R 8 hits),
  25-39 (enraged, R 14 hits), 12-17 (Calvar'ion, R8 / R9 19 hits) and "The shield bash staggers you, slowing your next
  attack!" on the landing tick (R 22, R8 16, R9 4).
- Stagger: the next attack at least 10 ticks after the landing. R t1385: a player attacking every tick (a 1-tick
  weapon on that world) attacks again at +10 with no food between; with food eaten between, +13 in 12 of 13 (R 10,
  S3 t186, S5 t74; R t180 is +10), food adding 3 to a running attack delay as the engine does. W says 4.8 seconds
  (8 ticks); the recordings win.

## 6. Hounds

- At or below half hp, the first attack tick calls two hounds (W; R 40 of 40 calls, R8, R9): 9975 / 9976, a shout,
  sound 6910, both hounds appearing that tick. Normal form: Skeleton Hellhounds, enraged: Greater. W's "1 or 0
  hounds" is listed as a bug, and the 25 March 2026 update cut the count only for larger groups: solo is 2.
- Until the call he takes 10% damage (W: 90% resistance).
- While a hound lives every hit on him lands as 0 (R). With the last one dead he shouts on his next attack tick
  instead of attacking (42 of 42 shouts on tick 5 or 6 after his last attack); hits on the shout tick are still 0, the
  ones after count (R 52 of 52 hits before or on it were 0, 39 of 71 after it hit).
- Hounds: hp 30, crush melee every 4 ticks (W; R 38 of 38 gaps), first attack 1-3 ticks after they appear in 43 of 54
  (R), removed 5 ticks after the death seq (R 80 of 80). Max hits (W) 26 / 32 (Vet'ion), 16 / 18 (Calvar'ion).
  Stats: C attack / defence / strength, W defences. W gives the greater Vet'ion hound attack 228 and strength 295; C has
  240 / 310 (the sim uses C). W: 30% / 40% weakness to earth spells.
- Where they appear: Vet'ion's 1-3 tiles from the player (R: 50 of 80; 2 on the player, the rest up to 11 off);
  Calvar'ion's 3-6 from his footprint (R8 / R9: 4 hounds 4-11 off).

## 7. Forms

- Normal form hp 0 (R 25 of 25, R8, R9): transition form at once; 1 tick later the shout "Now... DO IT AGAIN!!!" and a
  ring of 12 bolts (2347) at fixed offsets from his south-west tile, landing 3 ticks after; at 3 the enrage seq 9978
  with gfx 2345 and the helper npc playing 9979 on his tile; at 5 the enraged form at full hp, the helper gone; his
  first enraged attack 3 ticks later (R 27 of 27). Ring hits recorded on the struck tile: 33, 21, 22.
- W: the form change restores drained stats; not killed within 5 minutes enraged he turns back with the same hp, and
  hounds already called stay called.
- Enraged hp 0: death seq 9981 and a death line, removed 6 ticks later (R 25 of 25).

## 8. UNVERIFIED

Each with the recording that would settle it:

- Direct lightning floors (19 / 23 Vet'ion are the lowest recorded of 5 / 4 hits) and the enraged top 44 (W infobox
  max hit, not tied to an attack there): an official-world Vet'ion kill standing on the bolts.
- Calvar'ion's enraged lightning and bash (R9's two enraged hits are 6 and 6, off the struck tile): the normal form's
  numbers; a Calvar'ion kill tanking his enraged form.
- The ring's damage (rolled as the enraged lightning): a kill standing in the ring.
- Bash damage outside the recorded ranges (W: up to 35 Vet'ion, 26 Calvar'ion); whether a protection prayer changes
  it: an official-world kill bashed under each prayer.
- Whether the stagger is set to 10 or added to a slower weapon's delay (every recorded player used a 1-tick weapon):
  a kill with a 4- or 5-tick weapon that gets bashed.
- Hound spawn rules (the recorded spreads are wide): more official-world calls.
- The five-minute revert: a kill that lets the enraged form run five minutes.
- Grid Master world: R, R8, R9, S3..S7 damage may differ from the main game.

## 9. Needs from the engine

None.

## 10. Practice panel

Phases: Start the fight, Hounds (hp 50%), Enraged form. Actions: Lightning now, Shield bash now.

## 11. Tests

`src/content/vetion/vetion.test.ts`: first attack and attack speeds, five bolts and their tiles, land delay and
damage, prayer, step timing and rule, bash area (R t117), its aim at the end of the cast tick, landing and the 10-tick
stagger, hound call and its 6-tick gap, immunity until the
shout, hound bites, Calvar'ion's hound tiles, 90% resistance, the transition timeline and ring, the revert, the final
death, full fights to the kill for both bosses, a death with Invincible off, and the asset manifest.
