# Thermonuclear smoke devil

Scope: the fight in its lair as `src/content/smoke-devil/` runs it: it waits until attacked, walks in to 8 tiles,
then throws smoke every 2 ticks; a player with no mask takes the no-mask hit instead.
Tags: [WIKI] OSRS wiki `Thermonuclear_smoke_devil` (oldid 15429703), `Thermonuclear_smoke_devil/Strategies`
(oldid 15385004), `Smoke_Devil_Dungeon` (oldid 15252276), `Dust_devil` (oldid 15386431); [CACHE] OpenRS2
`DEFAULT_CACHE_ID`; [MAP] collision built from the cache map squares; UNVERIFIED = no recording or wiki number.
Recordings (a full search of every transcript for the npc names):
- [S1510] `replays/_transcripts/poh/community_misc_OSRS-Session-1510-rev224.txt` t167-t235: a visit to the lair,
  the boss in view and wandering, no fight.
- [SD] `replays/_transcripts/poh/community_agility_BrimhavenArena_OSRS-Agility-BrimhavenArena-20241209T1036-rev227-Leagues.txt`
  t20034-t20470: 92 attacks of the regular smoke devil (498) on the recorder outside the lair; the boss only
  seen through the wall. The 498 shares the boss's stand / walk seqs and projectile, so its numbers stand in for
  the boss's and are marked so.
No recording has the boss attacking: its own timings are UNVERIFIED and the encounter is tagged Unfinished.

## 1. Npc and stats

| id | what | size | stand / walk | notes |
|---|---|---|---|---|
| 499 | Thermonuclear smoke devil [CACHE] | 4 | 1829 / 1828 | level 301; levels attack 230, defence 360, strength 220, hp 240, ranged 310, magic 1 (= [WIKI] infobox) |
| 498 | Smoke devil [CACHE] | 1 | 1829 / 1828 | level 160; not used (the lair's small devils are not spawned) |

[WIKI] infobox: max hit 8, attack style "Magical ranged (100% prayer penetration)", attack speed 2 ticks,
aggressive No, respawn 15 ticks; aggressive stats all +0; melee defence stab +11, slash +4, crush +9; magic +800
with a 20% (wind) elemental weakness; ranged +900 light / standard / heavy; poison and venom 100% resistance; 93
Slayer to damage. "Always able to walk through other monsters/players" (`blocksNpcs: false`).

Seqs [CACHE, all framemap 1619]: stand 1829, walk 1828, attack 3847 (44 cycles), defend 3848 (50 cycles), death
3849 (150 cycles). [SD]: the 498 plays 3847 on every attack, 3848 when hit, 3849 on death; the boss doing the
same is UNVERIFIED. Boss select showcase: 3847 (its one attack) and 3848. Posed stand extent [CACHE,
`standingExtent`]: radius 190, top 423.

Projectile [CACHE]: spotanim 644 ("smoke devil smoke proj", model 28443 on seq 3853). On the player [SD 91 of 92
attacks]: spotanim 643 at height 92, delay = the projectile's end cycle. Synth 272 on the attack tick [SD 92 of 92].

## 2. Arena

Map square 9363 (x 2304-2367, y 9408-9471) plane 0, with 9619 east of it for the wall and the crevice [CACHE].
Floor [MAP]: x 2350-2376, y 9438-9460 (ragged edges; walk mask in `smoke-devil.test.ts`). The exit crevice is
loc 536 at (2377,9452) ("Use"; loc 535 beside it outside has "Use" / "Peek").
- Player start (2376,9452): the crevice at (2379,9452) puts the player in another area for one tick (t170), then
  teleports them here [S1510 t171].
- Boss south-west tile (2359,9451): the wiki map pin read as the south-west corner, UNVERIFIED. It wanders while
  idle [S1510: (2357,9454) .. (2361,9450) .. (2356,9456)]; the sim keeps it still until attacked.

## 3. Behaviour

- Not aggressive [WIKI; S1510: 60 ticks in the room, never attacked]: it waits until the player attacks it (or a
  hit lands on it). First attack 1 tick after
  the player's first attack: UNVERIFIED.
- Range 8 tiles [WIKI Strategies "The attack range is eight tiles"], with line of sight; farther or out of sight
  it steps toward the player. Player spells reach 9 [WIKI], so freeze-and-step-back safespots work.
- One attack every 2 ticks [WIKI].
- Walk-under [WIKI Strategies]: a player standing inside its footprint is not attacked until they step out. It
  does not step off the player either (UNVERIFIED: the game may shuffle).
- Death: seq 3849, removed 5 ticks later (the seq's length; UNVERIFIED); the run is won then. Respawn is not
  modelled (one kill per run).

## 4. The smoke hit (mask worn)

- Max 8, ignores protection prayers [WIKI: "Typeless means that protection prayers will not have any effect"].
- Accuracy [WIKI]: "magical ranged" = its ranged attack roll against the player's magic defence. The sim rolls
  ranged against ranged defence (see 6); "very accurate" [WIKI].
- Projectile 644 [SD, 92 of 92 498 attacks]: start cycle 32, end 46 + 10 a tile (56 at 1 tile x50, 66 at 2 x39,
  76 at 3 x2, 106 at 6 x1), height 61 -> 40, slope 5, progress 0 (map_projanim_v1 values, used as sim units like
  the Kalphite Queen's). The splat lands floor(end / 30) ticks after the attack, at least 1 [SD: 56 -> 1 tick 50 of
  50, 66 -> 2 ticks 35 of 38, 76 -> 2 ticks 2 of 2]. For the 4x4 boss: the tile count taken as the edge distance
  from its footprint, the source its south-west tile, and the same heights - all UNVERIFIED.

## 5. No mask

Masks [WIKI Smoke_Devil_Dungeon]: facemask (4164), gas mask (1506) and every slayer helmet and its (i)
(ids by cache name in `data.ts`). Without one in the head slot:
- Each attack is a fixed 15, typeless, no accuracy roll: UNVERIFIED (the wiki gives no number for the boss; a
  dust devil hits 16 without a mask [WIKI Dust_devil]).
- Prayer points are halved on the hit (the dust devil's 50% [WIKI Dust_devil]; UNVERIFIED for the boss).
- [WIKI] also: Attack, Strength, Ranged and Magic drained (to 1 per Smoke_Devil_Dungeon, fully per Dust_devil),
  Defence and Agility halved, and the dungeon's own smoke coughs damage periodically (never below 1 hp). None of
  these is modelled (see 7).

## 6. UNVERIFIED list

- Boss spawn tile; idle wandering not modelled (2).
- First attack delay after being attacked (3).
- Seq use, projectile, impact spotanim and sound on the boss (measured on the 498 only) (1, 4).
- Projectile distance from a 4x4 footprint, its source tile and heights; v1 height units (4).
- Accuracy: rolled ranged vs the player's ranged defence instead of the player's magic defence (4, engine).
- Despawn 5 ticks after death (3).
- No-mask hit 15 and the prayer halving (5).
- Not stepping off a player under it (3).

## 7. Needs from the engine

- A `HitSpec` whose defence roll uses another style than its attack roll (magical ranged: ranged attack roll vs
  the player's magic defence). Today `accuracyStyles` sets both sides.
- A command to drain the player's skills (Attack, Strength, Ranged, Magic to 0 or 1; Defence and Agility halved)
  for the no-mask hit; only `drainPrayer` exists.
- For the integrator: `immunePoison` / `immuneVenom` and a 20% air `weakness` row for npc 499 in
  `src/shared/npcstats.ts`; a lobby group place, `SIZE` 4 and `EXTENT` { radius 190, top 423 } in the lobby fixture.
