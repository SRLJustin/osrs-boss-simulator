# Dagannoth Kings

Dagannoth Rex, Prime and Supreme in their lair at the bottom of the Waterbirth Island Dungeon. Code:
`src/content/dagannoth-kings/` (`data.ts` numbers, `fight.ts`, `dagannoth-kings.test.ts`). One run: the three kings
on their respawn tiles, won when all three are dead; the game's 150-tick respawns are a practice action only.

Sources:
- [OFF] `replays/bosses/OSRS-DagonnothKings.bin`: official world (rev 239), 4 kills of each king, scythe with an
  Eye of Ayak switch, the player entering by the ladder at t11.
- [GM] `replays/community/bosses/OSRS-DagannothKings-3433-rev235-GridMaster.bin`: 47 kills of each king on a Grid
  Master world. Boosted player and 50-tick respawns, so kill speed and respawn time are not comparable; attacks,
  flights, sounds and spawn tiles match [OFF]. Its lair is the slayer copy, every tile 64 south of [OFF]'s.
- `replays/bosses/OSRS-DagonnothKings-2.bin` / `-3.bin` (rev 242): the kings are added but never attack in them and
  their projectile fields decode as garbage; not used.
- The wiki (Dagannoth_Rex oldid 15406477, Dagannoth_Prime 15406479, Dagannoth_Supreme 15406478,
  Dagannoth_Kings/Strategies 15418068, Spinolyp 15199461), the cache (npc, seq and spotanim defs, map square 11589).

## 1. Room

- Region 11589 (45 << 8 | 69), plane 0. The island is the walkable floor, x 2899..2928, y 4435..4463 (rows in
  `FLOOR`, from `buildCollision` of the region); all round it is water (blocked floor) [MAP].
- The ladder lands the player on (2900, 4449) [OFF t11; GM (2900, 4385) in the slayer copy, 2 entries].
- Respawn tiles (SW), the same every time [OFF 10 of 10; GM 117 of 141 on the same tiles 64 south]: Supreme
  (2906, 4448), Prime (2911, 4451), Rex (2913, 4445). A respawned king appears 149 ticks after the dead one was
  removed [OFF 10 of 10; W: 150 ticks].

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | style | speed | max hit |
|---|---|---|---|---|---|---|---|---|
| Dagannoth Rex | 2267 | 3 | 303 | 255 | 255 / 255 / 255 / 255 / 0 | slash | 4 | 26 |
| Dagannoth Prime | 2266 | 3 | 303 | 255 | 255 / 255 / 255 / 0 / 255 | magic | 4 | 50 |
| Dagannoth Supreme | 2265 | 3 | 303 | 255 | 255 / 255 / 128 / 255 / 255 | ranged | 4 | 30 |
| Spinolyp | 5947 | 1 | 76 | 100 | 10 / 10 / 10 / 100 / 1 | ranged, ranged magic | 4 | 10 |

Levels [W] = [CACHE], except Prime's magic and Supreme's ranged, 254 in the cache. No attack bonuses [W]. Defence
bonuses [W]: Rex +255 melee, +10 magic, +255 ranged; Prime +255 melee, +255 magic, +10 ranged; Supreme +10 melee, +255
magic, +550 ranged; spinolyp +100 melee, +50 magic, +50 ranged. All three kings have a 35% earth weakness [W, the
25 June 2025 update]. Recorded highest hits on the player: Rex 23, Prime 18, Supreme 26 [OFF, GM].

Seqs [CACHE, OFF]: the kings share one skeleton (framemap 16): stand 2850, walk 2849, defend 2852, death 2856, attacks
Rex 2853, Prime 2854, Supreme 2855. Spinolyp stand 2867, walk 2863, attack 2868, defend 2869, death 2866.

## 3. Aggression

- An idle king attacks once the player is within 5 tiles (Rex) or 7 tiles (Prime, Supreme) of its south-west tile,
  Chebyshev [W Strategies]. Recorded: the first attack comes on the npc turn right after the player's step to 7 or
  less (Prime t22, t573, t1059; Supreme t12, t651, t848 [OFF]); a respawned king in range attacks the tick after it
  appears [GM].
- From the ladder only Supreme (6 tiles) is in range [OFF t12: Supreme first, Prime at t22 once the player walked
  north-east].
- Attacking a king wakes it wherever the player stands (retaliation).
- Option Aggression: Wiki ranges (default) or All three (every king attacks from the first tick).

## 4. Attacks

- Every king attacks every 4 ticks [OFF 231 of 233 gaps, GM 286 of 286].
- Rex walks to melee range and hits on his attack tick (slash) [hit-count peak at +0: OFF 126 hits on 83 attack
  ticks, GM 137 on 119]. Synth 1075 goes with every Rex attack [OFF].
- Rex swings on the tick he steps into melee range, from the new tile: every Rex attack not made from a side tile
  came with a step that tick [OFF 6 of 6, GM 41 of 41].
- Prime and Supreme attack from where they stand: no steps while attacking, and no cast on a tick they step
  [OFF, GM: 0 of 449 casts]; recorded up to 9 / 10 tiles from their SW tile, at most 7 from their footprint (one GM
  cast at 8).
- Flights [Prime / Supreme: OFF 97 / 67, GM 161 / 148]: launch cycle 10, end = 46 + 5 x the Chebyshev distance from the
  king's SW tile to the player's tile (51 at 1 ... 96 at 10). Prime's water wave 162: heights 220 -> 100, slope 20,
  progress 50. Supreme's spine 475: 210 -> 100, slope 40, progress 50. The source coord in the packet is the SW tile
  + (1, 1).
- The hit lands on attack + floor(end / 30): end 51 / 56 -> +1, 61..86 -> +2 [player hit counts per tick after each
  attack, by end cycle, OFF and GM].
- The prayer is read at the cast, not on the landing tick [OFF: 9 of 9 hits (by their impact) with the protect
  prayer on at the cast and off on the landing tick splat 0 - the player flicked the prayer on the cast ticks:
  Prime t26, t34 ... t62, Supreme t68]. Every flicked flight there is 2 ticks, so the cast
  and the tick after it are not told apart (UNVERIFIED for 3-tick flights).
- A prayed attack still rolls accuracy: the impact below shows under prayer too [OFF: Prime 41 hits / 53 misses and
  Supreme 12 / 45 with the matching prayer on at the cast], the splat is 0.
- Prime's impact on the player, sent at the cast with delay = flight end [OFF 97 attacks]: 477 (whirlpool) with area
  sound 1072 when the roll hits, 85 (splash, height 124) with 227 when it misses. Supreme's: no gfx and area sound
  214 on a hit, the splash 85 and 227 on a miss [OFF 52 of 54 misses, GM 69 of 121 show the splash; the rest lost
  the gfx slot to the player's own], all at the player's tile with delay = flight end. Cast sounds (range 10, the
  king's SW tile): Prime 213, Supreme 1624.
- When the player hits a king the server sends synth 1074; a king's death sends 1073 [OFF].

## 5. Spinolyps

- Attack every 4 ticks [OFF 570 gaps of 4, GM 544], from 4 to 15 tiles away [OFF, GM].
- Magic 94 (water strike): launch 51, heights 172 -> 124, slope 16, progress 64; ranged 294 (spine): launch 10,
  heights 110 -> 110, slope 25, progress 50; both end = 46 + 5 x the distance from its tile [magic / ranged: OFF 286 /
  370, GM 302 / 316]. Magic impact on the player: 95 with area sound 212 on a hit, 85 with 227 on a miss; the ranged
  one sends area sound 1623 from its tile at the throw.
- The magic attack rolls on the player's ranged defence and drains 1 prayer point when it hits [W Spinolyp].
  Protect from Magic blocks it and it still rolls: the 95 / 212 impact under the prayer with a 0 splat [GM 3 of 3
  water strike hits, t730, t1430, t1454].
- Respawn 10 ticks after death [W].
- The sim stands five of them still on the water tiles they attacked from most in [OFF] ((2923, 4460) 90 attacks,
  (2927, 4453) 72, (2928, 4443) 39, (2918, 4435) 24, (2900, 4455) beside a cluster of 20 / 20 / 13). Option Spinolyps
  (on).

## 6. Death

A king is removed 2 ticks after its death seq [OFF 12 of 12, GM 141 of 141]. The run is won when all three are dead
and removed.

## 7. Options, practice, setups

Options: Aggression (Wiki ranges / All three), Spinolyps (on). Practice: "Back to the ladder", actions "Heal the
kings" and "Respawn dead kings" (on their respawn tiles). Presets from the Strategies tribrid table: torva with the
scythe, a twisted bow for Prime and Tumeken's shadow for Rex (the [OFF] player's style: scythe and a magic switch);
Masori with the Bow of Faerdhinen, a whip and defender for Supreme and a trident of the swamp for Rex.

## 8. UNVERIFIED

- Prime's and Supreme's attack range (the sim: 10 tiles from the SW tile, with line of sight) and that they step toward
  a player farther out.
- Once awake a king stays awake; no de-aggression and no roaming while idle (the kings wander in the game [OFF: 114
  Rex, 90 Supreme idle steps]).
- Prime's and Supreme's prayer read for a 3-tick flight (the cast or the tick after it; see 4).
- Rex does not attack while the player stands under him; Prime and Supreme do not either (the player never stood
  under a king in [OFF] or [GM]).
- Whether a king that is not yet attacking walks toward a player 8 to 11 tiles away: [OFF] Supreme t843-t847 from 11
  and Prime t1056-t1058 from 10 walked straight at the player and cast at 7, but the kings also wander while idle
  (Supreme t841-t842 stepped away first), so the sim keeps the wiki's 5 / 7.
- Spinolyps: five fixed ones (the game has 25 that swim and dive as suspicious water [W]), the coin-flip style, their
  first attacks staggered one tick apart, removal 2 ticks after death, their prayer read on the landing tick, no drain
  on a prayed hit.
- The facing at spawn (random in the game; the sim faces south).

## 9. Needs from the engine

- Npc stat rows in `src/shared/npcstats.ts` for 2265 / 2266 / 2267: the 35% earth weakness (`WEAK('earth', 35)`),
  venom converting to poison [W: "Venom: Converts to poison"].
- Player poison: Supreme is "Poisonous" [W infobox] and the spinolyps' ranged attack poisons for 6 [W]; neither is
  modelled.
- Prime's 3x3 area hit and Supreme's hits on players near the target matter only with teammates.
