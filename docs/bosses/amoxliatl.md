# Amoxliatl, guardian of Tapoyauik

Content module `src/content/amoxliatl/` (export `amoxliatlEncounter`, id `amoxliatl`, lobby npc 13685). Arena: map
square 21,70 (region 5446), plane 0, her chamber in the Ruins of Tapoyauik under the Twilight Temple. Every number
below is also in `data.ts` with its source.

Sources: **W** the OSRS wiki (Amoxliatl oldid 15401516, Amoxliatl/Strategies 15399415, Unstable ice 15307552), **C**
the cache (OpenRS2 `DEFAULT_CACHE_ID`: npc / seq / spotanim / loc defs, region 5446 collision), **R**
`replays/bosses/OSRS-Amoxa.bin` (seven kills by one player on a main-game world, rev 239, spawns at t13, 111, 208,
307, 412, 514, 604; transcript tick numbers), **L** `replays/community/bosses/OSRS-Amoxliatl-1147-rev237-LeaguesVI.bin`
(one kill on a Leagues VI world, t327-372). These are the only recordings of her. L shows the same seqs, timings,
spikes, pools and Icicle Crash as R (no Unstable Ice in it). UNVERIFIED = no source settles it.

## 1. The fight

- She appears 5 ticks after you arrive (R t8 -> 13, L t327 -> 332) on (1362, 4510), south-west tile, facing east,
  plays 11527 and says "Euat! You are not welcome here!" (R t13, L t332). A tick later she turns to you. Until she
  is up the fight start camera looks at her spot (`cameraTarget`).
- First attack 4 ticks after she appears (R 7 of 7, L), then one every 8 ticks.
- After 2-4 standard attacks (W) a special: Icicle Crash or Unstable Ice, random at first, then alternating (W; R kills
  5 and 7: Unstable Ice then Icicle Crash). The first special of a kill comes after 3-4 (R 3, 4, 3, 4, 4, 4, 4, L 4:
  8 of 8, never 2), later ones after 2-4 (R kills 5 and 7: 2).
- Movement (R, L, every tick of every kill): she stands still for 2 ticks after she appears (first step R t16 =
  spawn + 3), then steps toward you only when you are 3 or more tiles from her body (R t16, 17, 175, 647, 649, 650);
  at 1-2 tiles she stays (R 33 ticks, L 2, e.g. t18, 28, 69, 226), so she is no melee chaser and attacks from wherever
  she is. With you under her she takes one step in a random straight direction (R t338 north, t455 south, from the
  same spot), but not before her first attack (R t415, spawn + 3: no step).
- Death: 11532, every icy pool shatters (the pool loc becomes an invisible one, 2938 on each) on the killing tick;
  she is removed 2 ticks after the death seq (R 7 of 7, L) with spotanim 85 on her centre tile. Killed within 6 ticks
  of her last standard attack, the death seq comes a tick after the killing splat (R t177 -> 178 at 5 ticks, t682 ->
  683 at 1), and a pool under 3 ticks old shatters with it (R t178); at 6 or more on the same tick (R at 6, 7, 7, 8,
  14; L at 10). Spikes not yet risen never rise (R t681 -> 682: no pool at 684). An Icicle Crash in flight never lands
  (L t368 point, t370 death, nothing at t373). She respawns 30 ticks after the death seq in game (R); the sim ends
  the fight at her removal.

## 2. Standard attack (seq 11530)

| Tick | What | Source |
|---|---|---|
| T | magic hit on you, max 22; 0 under Protect from Magic | W infobox; R every attack: splat on T |
| T | spike graphic 2942 (delay 0) on 25-50 tiles | R map_anim |
| T+3 | the spikes rise: typeless hit on whoever stands on one (the tile you ended T+2 on) | R t77 (12), t231 (7), t611 (15); L t355 (10), t363 (6) |
| T+3 | icy pool loc 54279 (shape 10, rotation 0-3) on the tile you stood on as she attacked (end of T-1) | R every attack, L |
| T+3 | area sound 9726 (range 30, delay 30) at the room's centre (1365, 4511), only when a pool forms | R every attack; none at t231, where your tile was a pool already |

Spike tiles (R, 49 attacks):
- your tile (the T-1 one) in 48 of 49; the one miss was a tile that was already a pool;
- the eight round it: all but one (one stays clear at random; pools are never spiked): 47 clear non-pool
  neighbours over the 49 attacks, about one each; 20 more clear ones were pools;
- 2-6 tiles out (Chebyshev) on the floor: a share per ring, recorded 0.23, 0.23, 0.33, 0.32, 0.34 for rings 2..6;
  none 7 or more out;
- never on a pool (0 of 49); her own tiles are not excluded.

Spike damage: R and L recorded 12, 7, 15, 10, 6 (all five spike hits in the recordings); the wiki gives no number,
so 6-15 is the recorded spread (UNVERIFIED). Pools: 6-10 a tick (W; R 9, 6, 9, 10, 7, 6 at t223-274, synth 4464
each) every tick you end on one, from 3 ticks after it forms: R t572 and t613 stood on 2-tick-old pools and took
nothing, every hit was on a pool 8 or more ticks old; no recorded sample at ages 3-7 (UNVERIFIED in that span; 3
fits R t178, where a young pool shattered as it turned 3). No pool damage on the tick she dies (R t277).

## 3. Icicle Crash (seq 11531)

- T: every prayer goes off (R varbits; message "Amoxliatl disables your prayers and launches an icicle attack!") and
  she throws shard 2936 at you: start 50, end 150, slope 128, progress 83, height 448 -> 0, from her centre tile.
- T+5: magic hit, max 34 (W), 0 under Protect from Magic turned back on (R 6 of 6, L). Impact 2935 on you, synth 9720.
  R re-prays 1-4 ticks after the point (t43, 151, 237, 346, 480, 554, 665), always before the land; the sim refuses
  a re-click on T itself.
- Her next attack comes 9 ticks after the point (R: 41 -> 50, 147 -> 156, 236 -> 245, 343 -> 352, 550 -> 559,
  664 -> 673); the point itself comes 8 after the attack before it.

## 4. Unstable Ice (seq 11533)

- Comes 9 ticks after the attack before it, one later than her turn (R 440 -> 449, 632 -> 641); the next attack 7
  after (-> 456, -> 648). Message "Amoxliatl forms some unstable ice blocks around you." R has only these two.
- One shard 2936 per block at a tile: start 50, end 90, slope 255, progress 83, height 448 -> 0; 2935 on the tile at
  delay 90. The blocks (npc 13688, 1x1, 10 hp, C) appear 3 ticks later on 11536 with area sound 9713 (range 12).
- Count 1-4 (W; R 2 and 4). Tiles: R's six were all an even number of tiles from you on each axis, at most 4 out,
  off her body: (0,-2), (2,-2) and (2,-2), (4,-2), (4,0), (4,2). The sim picks from that lattice on the platform
  (UNVERIFIED beyond those six). From the 3-wide way in she has no room and uses Icicle Crash (W).
- Left alone (R t452 landed): 11534 on her 12 ticks after they land (t464, the turn her attack was due), the blocks
  burst on 11035 at +14 (t466) with area sound 9721 on each, into icy pools on every floor tile within 2 steps of
  each (|dx| + |dy| <= 2; R t466: 17 pools for two blocks, all inside those diamonds - the wiki's "3x3" misses the
  four tips, the recording wins), and heal her 16-25 each (W; R 21, 16); gone at +15 (t467). Her next attack came 6
  ticks after the 11534 (t470; one sample, UNVERIFIED as a rule).
- Broken (W): only melee hurts a block and a melee hit always breaks it (its 10 hp); the swing is ready again the next
  tick (W "attack speed of 1"; R t648, 649, 650, 651 one block a tick). R t648 hit -> t649 11035 and area sound 9721
  -> t650 removed with one pool on its tile (and 9726).

## 5. Stats

W combat stats (C agrees on the levels): hp 520, attack 0, strength 0, defence 80, magic 170, ranged 0; magic attack
+160 (magic strength +15% is in the listed max hit); defence stab +100, slash +100, crush +40, magic +100, ranged +200;
attack speed 8; combat 263; size 3; flat armour -2; 30% fire weakness; venom immune. The weakness and venom immunity
are the engine's `src/shared/npcstats.ts` row 13685 (fire spells get the weakness bonus). Unstable ice (C): hp 10,
defence 0; its defence bonuses are not on the wiki (0) and play no part, since every melee hit breaks it.

## 6. Arena

C collision of region 5446: an octagon round (1365, 4511), |dx| <= 6, |dy| <= 6, |dx| + |dy| <= 8, and a 3-wide way
in east, x 1372-1376, y 4510-4512. The ice blockage locs 54282 (Exit / Quick-exit) stand at x 1377 (R t8, rotations
1 / 0 / 1 north to south); the sim blocks those tiles. You arrive on (1376, 4511) (R t8, L t327).

## 7. Presets and practice

Two melee setups from the Strategies page (see `presets.ts` for what differs): Scythe of Vitur with Inquisitor's on
Jab, and a Dragon mace set. Practice: "Start the fight" (phase), "Icicle Crash now" and "Unstable Ice now" (actions:
her next turn is that special). Option "First special": Random (default), Icicle Crash or Unstable Ice.

## 8. UNVERIFIED

- Spike damage range 6-15 (five recorded hits, no wiki number). More spike hits in any recording would settle it.
- Pool damage from age 3: no recorded stand on a pool 3-7 ticks old. A recording that steps onto a fresh pool 3-7
  ticks after it forms settles it.
- The block lattice beyond the six recorded tiles and how she picks the count (R has two Unstable Ice specials).
  More Unstable Ice specials, from several player positions, settle it.
- Her next attack 6 ticks after the shatter seq (one sample, R t464 -> 470).
- Why the death seq is a tick late within 6 ticks of her attack (the rule fits all 8 kills).
- No step out from under her before her first attack (one sample, R t415).

## 9. Not modelled / needs from the engine

- Flat armour -2 (W): the engine has no flat armour.
- Eating without delay after breaking a block (W) and the scythe hitting her and a block in one swing (W).
- The quest version (13686, 400 hp) and her respawn.

## 10. Tests

`src/content/amoxliatl/amoxliatl.test.ts`: the 5-tick spawn and start camera; first attack +4 and 8 apart; the
standard hit on its tick and 0 under Protect from Magic; spike tiles (your tile, 7 of 8, within 6, never on pools);
spikes rising at +3, the pool and its sound (none on a pool already); pool damage from age 3; Icicle Crash (prayers
off, +5 land, +9 next; dropped once she is dead); Unstable Ice (+1, +7, blocks on the lattice, shatter / burst / gone
at +12 / +14 / +15 with heals, burst sounds and diamond pools, a melee break, magic does nothing); the way in gives
only Icicle Crash; movement (2-tick hold, 3+ tiles to follow, the step out from under her); 3-4 attacks before the
first special and 2-4 between alternating specials; death on the killing tick and a tick late within 6 of her attack, a full kill with preset 0, a
death with Invincible off; the asset manifest holding every id a fight emits.

`src/content/amoxliatl/amoxliatl.replay.test.ts` (fixture `replayKills.ts`, cut from R): the kills from R t111, t208
and t412 run on the engine with the recorded player tiles, the special counts and kill tick fixed to the recording,
and compared tick by tick with R: every seq of hers (spawn, attacks, specials, shatter, death), her tiles, the pools
from her attacks, pool damage ticks, Icicle Crash impacts, block land / burst / gone ticks, the pool shatter counts (kills with no burst)
and her removal. The direction of her random step from under her (R t455) is set to the recorded one. Spike tiles and
block tiles are random and not compared. Mismatches it found and the fight now matches: she followed like a melee
chaser (R does not at 1-2 tiles, and not for 2 ticks after spawning), she spawned at once, pools hurt from the tick
after they formed, the death seq was never late, the pool sound played with no new pool, and burst pools were 3x3.
