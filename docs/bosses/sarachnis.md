# Sarachnis

Spider boss in the Forthos Dungeon's burial crypt, 5x5, 400 hitpoints. Module `src/content/sarachnis/` (`data.ts`
holds every number with its source). Sources: **R1** `replays/bosses/OSRS-Sarachnis.bin` (2 kills), **R2**
`replays/community/bosses/OSRS-Sarachnis-3932-rev236.bin` (64 kills; ticks counted from each recording's start),
**C** the cache (npc and seq defs, region 7322 collision), **W** the OSRS wiki (Sarachnis oldid 15398565,
Sarachnis/Strategies 15394183, Spawn_of_Sarachnis 15200138). **UNVERIFIED** = no source of ours confirms it.

## 1. Ids (C, R1/R2)

| What | Id |
|---|---|
| Sarachnis | npc 8713, size 5, scale 190, combat 318 |
| Spawn of Sarachnis, melee / magic | npc 8714 (combat 107) / 8715 (combat 68), size 2, scale 80 |
| Stand / walk (all three npcs) | seq 8320 / 8319 |
| Her melee, the melee spawn's bite | seq 8147 |
| Her ranged, her web, the magic spawn's cast | seq 4410 |
| Death (all three) | seq 8318, 210 cycles = 7 ticks |
| Projectiles | 1686 her barbs, 1687 her web, 1682 the spawn's bolt |
| Server sounds | 541 her melee, 537 the spawn's bite, 542 her death, 538 (area, range 10) a spawn's death |

Levels (C = W): Sarachnis attack 200, strength 240, defence 150, ranged 300, magic 150; melee spawn 150 / 120 / 50,
magic spawn 10 / 10 / 50 with magic 100; spawns 30 hp. Bonuses (W): Sarachnis +30 melee and +15 ranged attack,
defence stab 60, slash 40, crush 10, magic 150, ranged 300.

## 2. The lair

Region 7322, plane 0 (C). The floor is x 1833..1850, y 9894..9910; the web into the lair is the loc Thick Web 34858 at
(1841, 9912) and the player steps in at (1842, 9911) (R1 t24, R2 t23). She appears with her south-west tile on
(1840, 9900), the middle of the room (R2: 52 of 65 appearances, the rest one step off).

## 3. Her attacks

- Attack clock 4 ticks (R2: 786 of 787 melee-to-melee gaps), the first 1 tick after she appears (R2: 55 of 65).
- Melee when the player stands on one of her side tiles (R2: 1071 of 1071 melee swings), ranged otherwise. She does
  not walk after the player (R2: 26 steps outside her web runs in 64 kills). Max hit 31 for both (W). The melee's
  defence type is UNVERIFIED (stab here).
- Melee lands on the attack tick. Barbs: start cycle 39, end 46 + 10 per tile, landing 2 + floor(d / 3) ticks after
  the throw, d = Chebyshev distance from her south-west tile to the player (R1/R2: every projectile end, every
  unmasked landing at d 2..14). Slope 16, progress 48, heights 32 -> 64.
- Healing strike (W): 5 hp for a successful melee, 10 for a successful ranged; R2 shows heal splats of 10 and 5 with
  "Sarachnis leeches some health as she damages you." Prayed hits do not heal her (R2, a player praying correctly:
  10 leech messages in 64 kills).

## 4. Sticky web

- Off her attack clock (R2, 265 webs): at least 20 ticks after her last web; web-to-web gaps 20: 58, 21: 55, 22: 31,
  23: 20, 24: 15, 25: 9, 26: 4, 27: 5, 28: 1, 29: 4, longer ones where she was busy. That is a chance near one in four
  each tick from the 20th; the sim rolls 1 in 4 a tick (UNVERIFIED as the game's rule). The wiki's "every four
  attacks" does not hold: 4 or 5 standard attacks fall between webs in 205 of 265. After she appears the web often
  comes within a few ticks (R2: on her first action in 22 of 65).
- Seq 4410 with "Hsss!" overhead, projectile 1687: start 39, end 46 + 5 per tile (same d), slope 16, progress 16,
  heights 32 -> 64. It lands 2 ticks later up to 5 tiles, 3 from 6 (R1/R2: all but 3 of 312 Aranea boots messages).
- Where it lands the player is bound 6 ticks (W; no recording has a player without Aranea boots, so the bind itself is
  unrecorded). Aranea boots negate it with "Your Aranea boots let you avoid the spider-based attack." (R1/R2).
- She then runs 2 tiles a tick, from the next tick, to one of the three corners other than the one nearest her
  (SW tiles (1835, 9895), (1844, 9895), (1835, 9904), (1844, 9904); R2: 262 of 268 webs ended there, each other corner
  picked 11-22 times of 44-55 per start corner, and from the middle never the nearest north-east one, 0 of 50). She
  attacks the tick after she arrives: web + 6 after 5 run ticks (191 of 199), web + 4 after 3 (from the middle).
  The path shape between corners is UNVERIFIED (diagonal first here).

## 5. Spawns

- One melee and one magic spawn (solo) when she reaches 66% and 33% (W): at or below 264 and 132 hp here (rounding
  UNVERIFIED; R2 health bars at the spawn read 49-62 and 23-31 of 80).
- Spawn tiles (R2, 255 spawns): melee x 1833..1841, magic x 1841..1849, both y 9896..9906, spread evenly and not tied
  to the player or her. They appear on and under her, so here they neither block nor are blocked by npcs (UNVERIFIED).
- Melee spawn: walks in and bites every 3 ticks (R2: 1139 of 1226 gaps), crush, max 13 (W), landing on the bite tick.
- Magic spawn: casts 1 tick after it appears (R2: 120 of 128), then every 4 (1254 of 1271), max 11 (W). Bolt start 39,
  end 46 + 10 per tile from its own south-west tile, landing 2 + floor(d / 3) ticks later (R2 landings at d 1..8),
  heights 120 -> 120. It casts from up to 10 tiles (UNVERIFIED; recorded up to 9) and steps closer otherwise.
- When she dies her live spawns die with her, on her death tick (W; R2 t89 and later kills).

## 6. Death

Seq 8318; she and each spawn are removed 7 ticks after their death (R2: her 89 -> 96 and 164 -> 171, spawns 254 of 255). The sim's run is won
when she is removed. She respawns 16 ticks after that in the game (R2); the sim ends at the kill.

## 7. UNVERIFIED

- The web roll: 1 in 4 a tick once 20 ticks have passed (fitted to R2's gaps).
- Her melee defence type (stab).
- The bind itself (6 ticks, W): no recorded player went without Aranea boots.
- The heal rule for a successful roll of 0: the sim heals only on a hit that dealt damage.
- The spawn thresholds' rounding, spawns not clipping npcs, the magic spawn's 10-tile reach.
- The run path between corners.
- The 2x2 melee spawn stepping off a player it stands on (west, else east).
- Rare recorded cases left out: a web cast on the same tick as a ranged attack (5 of 268), and webs she skipped while
  busy (gaps over 29 ticks).

## 8. Needs from the engine

- The result of a hit's accuracy roll (or an `onPlayerHit` call for prayed and rolled-zero hits with that result), to
  heal on every successful hit including zeros as the wiki says, and to show the magic spawn's impact (1683) or splash
  (85) graphic the game sends at cast time.
