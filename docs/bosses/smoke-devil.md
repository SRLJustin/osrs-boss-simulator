# Thermonuclear smoke devil

Scope: the fight in its lair as `src/content/smoke-devil/` runs it: it wanders by its spawn until the player's
first hit lands, then walks in to 8 tiles and throws smoke every 2 ticks; a player with no mask takes the no-mask
hit and the dungeon's smoke instead.
Tags: [WIKI] OSRS wiki `Thermonuclear_smoke_devil` (oldid 15429703), `Thermonuclear_smoke_devil/Strategies`
(oldid 15385004), `Smoke_Devil_Dungeon` (oldid 15252276), `Dust_devil` (oldid 15386431), `Smoke_Dungeon`; [CACHE]
OpenRS2 `DEFAULT_CACHE_ID`; [MAP] collision built from the cache map squares; UNVERIFIED = no recording or wiki number.

Recordings. Searched: the replay index for every event of npc 499 (all files), then the transcripts directory for
the npc names. Three hold it:
- [K] `replays/_transcripts/poh/community_bosses_OSRS-Gauntlet-1158-rev237-LeaguesVI.txt` t381-t2351 (a file named
  for the Gauntlet): 49 kills of the boss by one player meleeing it (whip / tentacle, slayer helmet (i) worn
  throughout), 234 boss attacks, 210 splats on the recorder. A Leagues world: timings, ids and tiles are used, its
  damage on the boss is not; the boss's own splats on the recorder (0..8) agree with the wiki max.
- [S1510] `replays/_transcripts/poh/community_misc_OSRS-Session-1510-rev224.txt` t167-t235: a visit to the lair, the
  boss wandering, no fight.
- [SD] `replays/_transcripts/poh/community_agility_BrimhavenArena_OSRS-Agility-BrimhavenArena-20241209T1036-rev227-Leagues.txt`
  t20034-t20470: 92 attacks of the regular smoke devil (498), the same projectile at 1..6 tiles.
No recording has a player without a mask, or the boss attacking from range.

## 1. Npc and stats

| id | what | size | stand / walk | notes |
|---|---|---|---|---|
| 499 | Thermonuclear smoke devil [CACHE] | 4 | 1829 / 1828 | level 301; levels attack 230, defence 360, strength 220, hp 240, ranged 310, magic 1 (= [WIKI] infobox) |
| 498 | Smoke devil [CACHE] | 1 | 1829 / 1828 | level 160; six stand in the lair [K t381], not aggressive [WIKI]; not spawned here |

[WIKI] infobox: max hit 8, attack style "Magical ranged (100% prayer penetration)", attack speed 2 ticks,
aggressive No; aggressive stats all +0; melee defence stab +11, slash +4, crush +9; magic +800 with a 20% (wind)
elemental weakness; ranged +900 light / standard / heavy; poison and venom 100% resistance; 93 Slayer to damage.
"Always able to walk through other monsters/players" (`blocksNpcs: false`). [K]: the splats of each kill sum to 240.

Seqs [CACHE, all framemap 1619]: stand 1829, walk 1828, attack 3847 (44 cycles), defend 3848, death 3849 (150
cycles). [K]: 3847 on each of its 234 attacks; 3848 on the tick a player attack on it launches (145 of the 148
ticks it plays carry no splat on it, the splat follows a tick later; the sim skips it on a tick it attacks); 3849 on 49 of
49 deaths, on the tick of the killing splat in 44 of them. Boss select showcase: 3847 and 3848. Posed stand extent
[CACHE, `standingExtent`]: radius 190, top 423.

Projectile [CACHE]: spotanim 644 ("smoke devil smoke proj"). On the player [K 217 of 217]: spotanim 643 at height
92, delay = the projectile's end cycle, and the player's block seq at the same delay. Synth 272 on the attack tick
[K, SD 92 of 92].

## 2. Arena

Map square 9363 (x 2304-2367, y 9408-9471) plane 0, with 9619 east of it for the wall and the crevice [CACHE].
Floor [MAP]: x 2350-2376, y 9438-9460 (ragged edges; walk mask in `smoke-devil.test.ts`). The exit crevice is
loc 536 at (2377,9452) ("Use"; loc 535 beside it outside has "Use" / "Peek").
- Player start (2376,9452): the crevice at (2379,9452) puts the player in another area for one tick (t170), then
  teleports them here [S1510 t171; K t380 runs west from it].
- Boss south-west tile (2360,9452) at spawn [K: 49 of 49 spawns].
- Wandering until hit [K, S1510]: every tile it walked to idle lies within 4 of the spawn in x and y (2356..2364,
  9448..9456), in short runs of 1-6 steps; about one run starts per 10 idle ticks (8 in ~75 idle ticks). The sim
  picks a random tile within 4 of the spawn with chance 1 in 10 each idle tick: the rule is a fit (UNVERIFIED).

## 3. Behaviour

- Not aggressive [WIKI; S1510: 60 ticks in the room, never attacked]. Its first attack is 1 tick after the player's
  first hit lands on it [K: 49 of 49 kills, the player's attack 1-10 ticks after the spawn, 1-2 ticks before the
  splat]. A player attack that misses (splash) wakes it the same way.
- Range 8 tiles [WIKI Strategies "The attack range is eight tiles"], with line of sight; farther or out of sight
  it steps toward the player. Player spells reach 9 [WIKI], so freeze-and-step-back safespots work.
- One attack every 2 ticks [WIKI; K: 168 of 168 gaps inside a kill].
- Walk-under [WIKI Strategies]: a player standing inside its footprint is not attacked until they step out. It
  does not step off the player either (UNVERIFIED: the game may shuffle).
- Death: seq 3849, removed 5 ticks later [K: 49 of 49]; the run is won then. It respawns 20 ticks after removal
  [K: 48 of 48; the wiki says 15]; one kill a run, so not modelled.
- Replay check: `smoke-devil.test.ts` "recorded kills" drives two [K] kills (t381-t405 and t844-t866) with the
  recorded tiles and splats and matches every attack tick, the splat delay, the death tick and the removal tick.

## 4. The smoke hit (mask worn)

- Max 8, ignores protection prayers [WIKI: "Typeless means that protection prayers will not have any effect"; K:
  splats 0..8].
- Accuracy [WIKI Strategies]: "magical ranged" = its Ranged attack roll against the player's Magic defence
  (`HitSpec.defenceStyle: 'magic'`).
- Projectile 644: start cycle 32, end 46 + 10 a tile, from the boss's centre, height 246 -> 160, slope 5, progress 0
  [K: 217 of 217 at 1 tile, end 56; map_projanim_v2 heights = sim units]. Farther flights from the 498 [SD: 56 at 1
  tile x50, 66 at 2 x39, 76 at 3 x2, 106 at 6 x1]. The splat lands floor(end / 30) ticks after the attack, at least
  1 [K: end 56 -> 1 tick, 202 of 210 splats; SD: 66 -> 2 ticks 35 of 38, 76 -> 2 ticks 2 of 2]. The tile count is the
  edge distance from its footprint.

## 5. No mask

Masks [WIKI Smoke_Devil_Dungeon]: facemask (4164), gas mask (1506) and every slayer helmet and its (i)
(ids by cache name in `data.ts`). Without one in the head slot:
- Each attack is a fixed 15, typeless, no accuracy roll: UNVERIFIED (the wiki gives no number for the boss; a
  dust devil hits 16 without a mask [WIKI Dust_devil]).
- The hit drains "all combat stats and agility to 1" [WIKI Smoke_Devil_Dungeon]: Attack, Strength, Defence, Ranged,
  Magic and Agility are set to 1. Prayer points are halved (the dust devil's 50% [WIKI Dust_devil]; UNVERIFIED for
  the boss).
- The dungeon's smoke hurts periodically and never below 1 hp [WIKI Smoke_Devil_Dungeon]: 20 every 20 ticks, the
  desert Smoke Dungeon's numbers [WIKI Smoke_Dungeon]; UNVERIFIED for this dungeon. The "cough" / "wheeze" text the
  wiki mentions is not shown (its form is not known).

## 6. UNVERIFIED list

Each would be settled by a recording of the kind named.
- Idle wander rule: chance and destination pick are a fit to [K] / [S1510] (2). More idle time in the lair.
- Flights from more than 1 tile for the boss itself (taken from the 498's) (4). A kill with a ranged or magic player.
- No-mask hit 15 and the prayer halving (5). A recording of the boss hitting a player with no mask.
- The dungeon smoke amount, period and chat text (5). A player in the lair with no mask.
- Not stepping off a player under it (3). A walk-under kill.

## 7. Needs from the engine

None. Its npcstats row (poison / venom immune, 20% air weakness) and lobby fixture entry are in place.
