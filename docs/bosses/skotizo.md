# Skotizo

Skotizo's lair beneath the Catacombs of Kourend (entered with a dark totem). Code: `src/content/skotizo/` (`data.ts`
numbers, `fight.ts`, `skotizo.test.ts`). One kill per entry, solo; he never respawns in the instance [W].

Sources:
- [REC] `replays/bosses/OSRS-Skotizo.bin`: official world, rev 239, 5 kills (kc 26..30) with a scorching bow and
  Emberlight for the altars, Protect from Magic held throughout. Fight ticks: 35..302, 357..487, 535..649, 719..915,
  970..1255. Instance coordinates in the transcript are the template's (region 9048 directly). The recording is older
  than the 2026-07-22 update (bigger room, no altar cooldown), see 1 and 4.
- The wiki (Skotizo oldid 15404238, Skotizo/Strategies 15424517, Awakened_altar 15365332, Reanimated_demon_spawn
  15199889, Dark_Ankou 15375068), and cache 2746 (npc and seq defs, map of region 9048).

## 1. Arena

- Region 9048 (35 << 8 | 88), plane 0. Current walkable floor [CACHE collision]: x 2257..2287, y 5650..5677 (31 x 28),
  a plain rectangle with a portal in each corner.
- The 2026-07-22 update made the arena smaller [W Changes]. In [REC] the player stood on x 2255..2289, y 5648..5679:
  the room was two tiles bigger on each side.
- Starts: the player and Skotizo appear on one of the five recorded pairs, all inside the current floor (player /
  boss south-west tile): (2279, 5668) / (2272, 5654), (2279, 5657) / (2270, 5666), (2279, 5652) / (2279, 5665),
  (2275, 5662) / (2272, 5669), (2258, 5661) / (2264, 5664) [REC t35, t357, t535, t719, t970]. He faced south each time.

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Skotizo | 7286 | 5 | 321 | 450 | 240 / 250 / 200 / 1 / 280 | 6 | 38 (stab, magic) |
| Reanimated demon spawn | 7287 | 1 | 87 | 85 | 80 / 70 / 71 / 1 / 1 | 4 | 8 slash |
| Dark Ankou | 7296 | 1 | 95 | 60 | 100 / 70 / 100 / 1 / 1 | 4 | 8 crush |
| Awakened Altar | 7288 / 7290 / 7292 / 7294 | 1 | - | 100 | 1 | - | - |
| Altar (dormant) | 7289 / 7291 / 7293 / 7295 | 1 | - | - | - | - | - |

Levels [CACHE] = the wiki. Skotizo's bonuses [W]: +160 melee attack, +31 strength, +0 magic; defence +80 stab / slash /
crush, +80 magic (from +130 on 2025-04-09), +130 ranged; water weakness 40%; demon; poison and venom immune. Demon spawn:
-10 magic defence, demon. Altars: north 7288 / 7289, east 7290 / 7291, south 7292 / 7293, west 7294 / 7295 (open /
closed) [CACHE, REC].

Seqs [CACHE def, REC]: Skotizo stand 4675, walk 4674, magic cast 69, melee 4680, defend 4676, death 4624 (all one
skeleton, framemap 1078). Spawn stand 66, walk 63, attack 64, death 67. Ankou stand 808, walk 819 (human seqs). Altar
loc anims 1472 (awakening), 1475 (put out), 1471 dormant stand, 1473 awake stand. Locs over the altar npcs: 28923
awake, 28924 dormant (shape 10). Spotanims: 1242 magic projectile, 1243 its impact, 188 smoke puff.
Sounds: 3006 cast, 3007 impact, 1930 summon, 2412 altar put out, 403 spawn death.

## 3. Skotizo

- Magic: seq 69, sound 3006 on his tile (range 10), projectile 1242 from his south-west tile: launch cycle 30, heights
  300 -> 124, slope 16, progress 226, end = 30 + 10 x the Chebyshev distance from his south-west tile to the player
  [REC 121 casts]. The hit, the impact spotanim 1243 and sound 3007 land on cast + floor(end / 30) [REC 92 casts
  matched: 80 -> 2, 110 -> 3, 120 -> 4, 150 -> 5, 190 -> 6].
- Clock: every 6 ticks while he stands (59 of 115 gaps; every longer one follows a walk or the player out of range),
  first attack 8 ticks after entry (5 of 5) [REC].
- Range: he walks toward the player only at edge distance 13 or more (63 of 63 walks) and casts up to 12 [REC]. "Skotizo
  does not approach to use melee attacks" [W Strategies].
- Melee: seq 4680, stab, the hit on the same tick [REC t226 14 damage, t805 18]. In melee reach he melees (the wiki: he
  "tends to prefer" it there).
- Defend seq 4676 on a hit that is not on his attack tick.
- Death: seq 4624 on the killing hit, removed 15 ticks later (5 of 5) [REC t287 -> t302, t472 -> t487, t634 -> t649,
  t900 -> t915, t1240 -> t1255]. The fight is won on that tick. On the killing tick the player hears their own sound
  403 (5 of 5, the same ticks).

## 4. Awakened altars

- Four altars in the walls, one per side. Recorded tiles (old room): north (2270, 5680) rot 2, east (2290, 5664) rot
  3, south (2272, 5647) rot 0, west (2254, 5664) rot 1 [REC t35]. The altar HUD (script 1313) lists them west, east,
  south, north.
- Timer [W, Mod Ash]: each altar draws a period of 50..129 ticks at the start and wakes, if dormant, every period.
  [REC kill 1, ticks from entry]: west 66 / 132 / 198 / 264, east 63 / 126, north 74 / 148, south 82 / 164 / 246; the
  first awakening 52..68 ticks in (5 of 5).
- Awakening: loc anim 1472, the awake npc and loc 28923 4 ticks later (23 of 25) [REC].
- Cooldown: since 2026-07-22 a put-out altar cannot wake for one minute (100 ticks) [W]. [REC] predates it: the south
  altar woke 17 ticks after it was put out (t147 -> t164).
- Damage cut on Skotizo [W, Mod Ash]: 25% per awake altar with any weapon (four = no damage), 15% per altar with
  Arclight (19675) or Emberlight (29589), up to 60%. The altars do not change his Defence; they cut the damage.
- Putting one out: 100 hp; a landed Arclight / Emberlight hit puts it out at once (26 of 26 recorded hits were 100; a
  0 does not count, t1092 0 then t1095 100). Loc anim 1475 and sound 2412 (delay 10, range 5) the next tick, the dormant
  form 3 ticks after the hit (26 of 26) [REC].
- On his despawn the awake altars go dormant (t302).

## 5. Reanimated demon spawns

- He chants "Gar mulno ful taglo!" and summons up to three spawns; never more than three alive [W].
- When: the wiki says after two thirds of his hp. Recorded first chants came at hp 145, 130, 213, 206, 208 of 450
  [REC t138, t415, t583, t802, t1033 (damage summed from hitsplats)]; all 20 recorded chants were below half.
- Timer: a 25..52 tick roll (15 recorded gaps) runs from the start; a roll that comes due above half hp passes
  silently. The first chants came 38, 19, 9, 5 and 4 ticks after his hp first fell under half [REC t100 -> t138,
  t396 -> t415, t574 -> t583, t797 -> t802, t1029 -> t1033], never on the crossing tick and never more than 52 after;
  after two thirds kill 1 waited 53 ticks, longer than any roll, so the threshold is half.
- A chant summons only the missing spawns [REC: one batch per kill, the later chants spawn nothing while three live].
- Tiles: 6..10 west of his south-west tile, 10 south .. 7 north of it (15 of 15), each with smoke puff 188 and sound
  1930 from his tile (range 5) [REC].
- They swing the tick after they appear (t138 -> t139) and every 4 ticks (100 of 162 gaps), seq 64 [REC]. They walk
  through Skotizo but not through each other [W Strategies]: Skotizo does not block npcs.
- On his despawn they play 67 with sound 403 and are removed 5 ticks later (4 of 5) [REC].

## 6. Dark ankou

- While an altar is awake a random timer runs that summons one dark ankou, one at a time [W, Mod Ash]. None appeared in
  [REC]. It walks to the player and hits crush, max 8, every 4 ticks [W].

## 7. Presets

From the wiki Strategies "Comparing setups" (15424517): Emberlight with Torva (Protect from Magic), and the twisted
bow with Masori (f) carrying Emberlight for the altars.

## 8. Boss select

Lobby npc 7286, size 5, stand 4675; posed stand extent radius 389, top 727 (scratch `standingExtent`, cache 2746).
Showcase seqs 69 (magic cast) and 4680 (melee), the stand seq's skeleton.

## UNVERIFIED

- The current altar tiles: each recorded tile moved two tiles in with the walls, onto the wall tile beside the floor:
  north (2270, 5678), east (2288, 5664), south (2272, 5649), west (2256, 5664).
- Melee max 38 shared with magic (the wiki gives one max hit); that he always melees in reach.
- The summon threshold exactly half hp (it lies between half and two thirds), the uniform pick of chant gaps and spawn
  tiles.
- Damage-cut rounding (floored).
- The dark ankou's timer (200..500 ticks), tile (a random floor tile), seqs (422 attack, 424 block, 836 death), that it
  chases at once (the wiki: it can wander first), and its removal with the spawns.
- Spawn block seq 65 (the cache name), despawn delays of a spawn (5) or ankou (2) killed by the player.
- Altar bonuses (none on the wiki; 0 here).

## Needs from the engine / shared files

- `src/shared/npcstats.ts`: Skotizo demon, poison and venom immune, water weakness 40%; demon spawn demon, poison and
  venom immune; dark ankou undead and spectral, poison and venom immune; altars poison and venom immune.
- Registration (index.ts, `LOBBY_GROUPS`, lobby extents fixture: size 5, extent radius 389, top 727).
