# Zulrah (Zulrah's Shrine)

Sources: one recording of seven kills from the first spawn, an official world:
`replays/bosses/OSRS-Zulrah.bin` (1,570 ticks; tick numbers below are its transcript ticks, "R t69"). Wiki: Zulrah oldid
15423491, Zulrah/Strategies oldid 15420398, Snakeling oldid 15350411. Cache: OpenRS2 `DEFAULT_CACHE_ID` npc, seq,
spotanim and loc defs, regions 9007 and 9008. Code: `src/content/zulrah/` (`data.ts` holds every number below).
The recorder dodged every tail swing and never stood in a cloud, so those two rest on the wiki; see 9.

## 1. Ids [CACHE, R]
| kind | id | use |
|---|---|---|
| npc | 2042 / 2043 / 2044 | serpentine (green, ranged) / magma (red, melee) / tanzanite (blue, magic); size 5, combat 725, stand and walk 5070, op 2 Attack |
| npc | 2045 / 2046 | snakeling melee / magic; size 1, combat 90, stand 1721, walk 2405 |
| seq | 5071 spawn (105 cycles), 5069 every spit (60), 5072 sink (60), 5073 emerge (60), 5806 / 5807 tail left / right (210 / 200), 5804 death (150) | |
| seq | snakeling 2413 spawn, 1741 attack (both styles), 2408 death | |
| spot | 1044 ranged orb, 1046 magic orb, 1045 venom cloud orb, 1047 egg, 1230 snakeling bolt | |
| loc | 11700 venom cloud (shape 10, rotation random, 3x3) | |
| sound | 2496 emerge, 213 / 214 ranged spit / hit, 162 / 163 magic spit / hit, 790 cloud spit, 788 egg spit, 797 hatch | |

## 2. Arena [CACHE]
Real coordinates, plane 0, regions 9007 (35,47) and 9008 (35,48). The walkable shrine is a horseshoe: the south arm
x 2262..2274, y 3068..3070 and two arms x 2262..2264 and x 2272..2274 up to y 3078, pillars at the arm tips. The water
between them (x 2265..2271, y 3071..3078) and everything outside is solid, so melee cannot reach him. Player start
(2268,3068) [R teleport t38].

His 5x5 SW tiles [R telejump / add]: centre (2266,3073), west (2256,3071), east (2276,3071). Every shot leaves from his
mouth [R projectile source]: centre (2268,3074), west (2259,3073), east (2277,3073), south (2267..2269,3065).
The recording names four different tiles for the south spot (2273,3058, 2277,3057, 2274,3062, 2278,3061) while the
shots leave from the same place each time, so the sim stands him on the 5x5 that mouth belongs to, (2266,3062)
(UNVERIFIED).

## 3. Stats [W, CACHE]
Hitpoints 500, attack and strength 1, defence / magic / ranged 300, attack speed 3, max hit 41 (ranged and magic),
+50 ranged and magic attack. Melee defence 0 in every form. Magic / ranged defence: serpentine -45 / +50, magma 0 / +300,
tanzanite +300 / 0. Hits above 50 land as 45-50 [W]. Immune to poison and venom; 50% fire weakness in serpentine
(not in the sim, see 10).
Snakelings: hitpoints 1, melee attack 140 strength 138, magic 185, defence 1, defence bonus -40, max hit 15, speed 3.

## 4. Timings [R]
- Spawn on tick 0 (seq 5071). First action at +11 in all seven runs [R t42 -> t53], no early start when attacked.
  Every later phase starts when he surfaces (seq 5073) and acts first at +3 [R t69 -> t72].
- Shots, volleys and eggs: 3 ticks apart. A switch between kinds costs one more tick in places [R t501 cloud t510 ->
  egg t514; t1164 egg t1176 -> shot t1180; t1303 egg t1321 -> cloud t1325]; the data lists those gaps per phase.
- A ranged or magic spit at tick T lands at T+3 [R t72 -> hit t75]; damage and prayer are read at T [W]. Blue form
  shot 54 magic of 72 [R], so 75% magic.
- Venom cloud orbs go out in pairs: the first lands 3 ticks later (40 -> 90 cycles), the second 4 (45 -> 120) [R t53 ->
  locs t56 / t57]. A cloud lasts 30 ticks [R t56 -> t86]. Eggs hatch 4 ticks later [R t87 -> t91], melee or magic at
  random (the same tile hatched either type in the recording).
- An orb that would land on or after the sink tick lands 3 ticks after he surfaces instead [R t66 sink: cloud t72;
  egg t93 -> t103; W says the same].
- Tail swings: first 3 ticks after surfacing or 4 after a spit, the second 7 or 8 ticks after the first [R t122 / t130,
  t270 / t277], a spit after them 8.
- He surfaces 6 ticks after a shot, 7 after a spit, 12 after a tail swing; sink seq 3 ticks before, gone 1 tick before
  [R t157 -> t163, t93 -> t100, t130 -> t142; sinks t66 / t69].
- Death seq 150 cycles = 5 ticks.

## 5. Rotations [W Strategies; R for the phases it covers]
Each phase is form, spot, then its actions. The recording covers phases 1-7 of rotation 4, 1-6 of rotation 3, 1-8 of
rotation 2 and 1-6 of rotation 1 (the Jad phase alternation to 7 shots); the rest follows the wiki's counts with tiles
borrowed from the same pattern (marked `unverified` in `data.ts`).

| # | Rotation 1 | Rotation 2 | Rotation 3 | Rotation 4 |
|---|---|---|---|---|
| 1 | green centre, 4 volleys | same | same | same |
| 2 | red centre, 2 tails | red centre, 2 tails | green east, 5 ranged, 3 eggs | blue east, 4 eggs, 6 shots |
| 3 | blue centre, 4 shots | blue centre, 4 shots | red centre, volley / egg x3, 2 tails | green south, 4 ranged, 2 volleys |
| 4 | green south, 5 ranged, 2 eggs, 2 volleys, 2 eggs | green west, 3 volleys, 4 eggs | blue west, 5 shots | blue west, 4 eggs, 4 shots |
| 5 | red centre, 2 tails | blue south, 5 shots, 2 eggs, 2 volleys, 2 eggs | green south, 5 ranged | red centre, 2 tails, 2 volleys |
| 6 | blue west, 5 shots | red centre, 2 tails | blue east, 5 shots | green east, 4 ranged |
| 7 | green south, 3 volleys, 4 eggs | green east, 5 ranged | green centre, 3 volleys, 3 eggs | green south, 6 eggs, 3 volleys |
| 8 | blue south, 5 shots, egg / volley x2 + egg | blue south, same | green west, 5 ranged | blue west, 5 shots, 4 eggs |
| 9 | green west JAD (ranged first, 10), 4 volleys | same | blue centre, 5 shots, 2 volleys, 3 eggs | green centre, 4 ranged |
| 10 | red centre, 2 tails | red centre, 2 tails | green east JAD (magic first, 10) | blue centre, 4 shots, 3 volleys |
| 11 | green centre, 5 ranged, 4 volleys | same | blue centre, 4 eggs | green east JAD (magic first, 8) |
| 12 | | | green centre, 5 ranged, 4 volleys | blue centre, 4 eggs |
| 13 | | | | green centre, 5 ranged, 4 volleys |

After the last phase the next rotation starts at its second phase (the last phase is the new first one): a random
rotation, or the same one with the Rotation option fixed (UNVERIFIED: the wiki says "the next rotation", not whether
it is random).

## 6. Mechanics
- Each surfacing is a new npc carrying the hitpoints and Defence over (the game moves one npc); you stop attacking when
  he sinks, as in the game.
- Venom clouds: 3x3 from the loc's SW tile; standing in one hurts every tick for 1-4 (hitsplat shown as poison).
  UNVERIFIED size of the damage and its rate (W "varying damage per tick").
- Tail swing: he turns to your tile, then 5 ticks later a typeless 20-30 hits you if you are within one tile of
  where you stood when it began, and you cannot act for 5 ticks. The 5-tick wind-up and the stun length are
  UNVERIFIED (no recorded hit; W says 20-30 and "several seconds").
- Snakelings: melee walk up to you, magic stop within 10 tiles (UNVERIFIED); first attack 2 ticks after hatching
  (UNVERIFIED); melee lands that tick, the bolt 1 tick later [R t124 / t125]; they die after 67 ticks [W "40 seconds"]
  and with him.

## 7. Setups
Four presets from the wiki's gear tiers: twisted bow in Masori, Shadow with the bow to swap, crystal and the Bow of
Faerdhinen, a blowpipe budget. Quick prayers carry the matching offensive prayer plus a protection prayer.

## 8. Practice and options
Rotation (Random, 1-4), Snakelings, Venom clouds, Prayer helper (the protection prayer for his next shot, counting to
the tick it is read). Practice: start of the rotation, Jad phase, next phase.

## 9. UNVERIFIED
- South spot tile; tiles of the unrecorded phases (5); the Jad-phase venom volleys that follow (W: "4 venom cloud
  barrages") use the opener's volleys.
- Tail swing wind-up and stun; cloud damage; snakeling range, first attack and the magic form's attack bonus;
  rotation choice after a wrap; no early start of the opener.

## 10. Not in the sim (engine)
- Venom: his ranged and magic hits envenom you unless they miss, and anti-venom cures it [W]; the engine has no venom
  or antivenom, so only the hits and the clouds hurt.
- The 50% fire weakness of the serpentine form: the engine has no elemental weakness.
- Poison and venom immunity needs an `immunePoison` row in `NPC_STATS` for ids 2042-2046.
- The venom hitsplat for clouds (`HitSpec.splat` only has damage and poison).
