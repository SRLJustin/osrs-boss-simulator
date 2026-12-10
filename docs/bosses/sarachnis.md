# Sarachnis

Spider boss in the Forthos Dungeon's burial crypt, 5x5, 400 hitpoints. Module `src/content/sarachnis/` (`data.ts`
holds every number with its source). Sources: **R1** `replays/bosses/OSRS-Sarachnis.bin` (12 kills), **R2**
`replays/community/bosses/OSRS-Sarachnis-3932-rev236.bin` (64 kills; ticks counted from each recording's start),
**R3** `replays/community/skills/construction/OSRS-Construction-1702-rev226.bin` (the lair seen from outside it, another
player inside without Aranea boots),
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
| Web loc on a bound player | loc 34895, shape 10 (R3) |
| Bolt result on the player | spotanim 1683 (hit) / 85 (splash), height 124 |
| Server sounds | 541 her melee, 555 her barbs, 543 a hitsplat on her, 542 her death, 537 the spawn's bite, 539 a hitsplat on a spawn, 538 a spawn's death, 227 a bolt's splash |

Levels (C = W): Sarachnis attack 200, strength 240, defence 150, ranged 300, magic 150; melee spawn 150 / 120 / 50,
magic spawn 10 / 10 / 50 with magic 100; spawns 30 hp. Bonuses (W): Sarachnis +30 melee and +15 ranged attack,
defence stab 60, slash 40, crush 10, magic 150, ranged 300.

## 2. The lair

Region 7322, plane 0 (C). The floor is x 1833..1850, y 9894..9910; the web into the lair is the loc Thick Web 34858 at
(1841, 9912) and the player steps in at (1842, 9911) (R1 t24, R2 t23). She appears with her south-west tile on
(1840, 9900), the middle of the room (R2: 52 of 65 appearances; she wanders a few tiles while no player is inside).
She respawns 16 ticks after she is removed (R1 11 of 11, R2 62 of 62 with the player inside; W says 17); the sim
ends at the kill.

## 3. Her attacks

- Attack clock 4 ticks (R2: 786 of 787 melee-to-melee gaps), the first 1 tick after she appears (R2: 55 of 65).
- Melee when the player stands on one of her side tiles (R2: 1071 of 1071 melee swings), ranged otherwise. She never
  walks after the player. Max hit 31 for both (W). The melee's defence type is UNVERIFIED (stab here).
- Melee lands on the attack tick, sound 541. Barbs: sound 555, start cycle 39, end 46 + 10 per tile, landing
  2 + floor(d / 3) ticks after the throw, d = Chebyshev distance from her south-west tile to the player (R1/R2: every
  projectile end, every unmasked landing at d 2..14). Slope 16, progress 48, heights 32 -> 64.
- Every hitsplat on her plays 543 (R2 2958 of 2958, 0s and the killing hit included).
- Healing strike: 5 hp for a successful melee, 10 for a successful ranged (W), a successful roll of 0 included (R2
  t133 and t2100: a 0 from her barbs, unprayed, with the message and a 10 heal). "Sarachnis leeches some health as she
  damages you." comes on the landing tick and the heal splat the tick after (R2: 6 of 7 heals; the 7th, t6205, came
  with no message; the sim always sends it). At full hp the message comes with no splat (R2 t314, t1431, t4724). All
  10 recorded messages follow an unprayed hit; no prayed hit healed her.
- With the player under her footprint she does not attack: one walk step a tick until the player is out from under
  (R1/R2: 18 steps outside her web runs, every one with the player under her). The direction is UNVERIFIED: the
  recorded steps go all four ways with no clear rule; the sim picks a random cardinal step.

## 4. Sticky web

- Its own clock, beside the attack clock (R1/R2, 312 webs). It comes at least 20 ticks after her last web; after that
  the chance per tick is near constant (R2 gaps 20: 58, 21: 55, 22: 31, 23: 20, 24: 15, 25: 8, 26: 4, 27: 5, 28+: 7;
  hazard 0.29 to 0.38 at gaps 20 to 25, mean gap 22.0), so the sim rolls 1 in 3 a tick. Her first web rolls from her
  first tick (R2: on it in 22 of 65 appearances, then 11, 8, 4, 8 ...). The wiki's "every four attacks" does not hold
  (4 to 8 attacks fall between webs).
- On a tick her attack is due she makes both: the attack lands with its sound and the web flies; the web's seq is the
  one shown (R1/R2: 62 of 62 such webs, e.g. R2 t125 melee hit and 541 with seq 4410).
- Seq 4410 with "Hsss!" overhead, projectile 1687: start 39, end 46 + 5 per tile (same d), slope 16, progress 16,
  heights 32 -> 64. It lands 2 ticks later up to 5 tiles, 3 from 6 (R1/R2: all but 3 of 312 Aranea boots messages).
  It follows the player: a player who moves still gets the boots message (R2 t27-29).
- Where it lands the player is bound 6 ticks (W; the recorders all wore Aranea boots, so the bind itself is
  unrecorded). Aranea boots negate it with "Your Aranea boots let you avoid the spider-based attack." (R1/R2).
- Without the boots the web loc 34895 (shape 10, non-blocking in the cache) appears on the player's tile on the landing
  tick (R3 t5945 web, loc t5947; t5968 web, loc t5970). It went 4 and 6 ticks later (t5951, t5976); the sim keeps it
  for the 6-tick bind. R3 sent rotations 0 and 2; the sim uses 0.
- She then runs 2 tiles a tick, from the next tick, to one of the three corners other than the one nearest her
  (SW tiles (1835, 9895), (1844, 9895), (1835, 9904), (1844, 9904); R2: 262 of 268 webs ended there, each other corner
  picked 11-22 times of 44-55 per start corner, and from the middle never the nearest north-east one, 0 of 50). The
  path is the naive one, diagonal first, then straight (R2: 253 of 253 runs from a corner or the middle, e.g. middle
  to south-east (+2,-2) (+2,-2) (0,-1)). She attacks the tick after she arrives: web + 6 after 5 run ticks (191 of
  199), web + 4 after 3 (from the middle). She runs over her spawns (432 run steps onto one).

## 5. Spawns

- One melee and one magic spawn (solo) at 66% and 33% (W): at or below 264 and 132 hp. They come on the tick of the
  player's attack that takes her there, before its hitsplat: her hp summed from the splats is still above 264 on the
  spawn tick in 42 of 64 R2 kills, and at or below it once the next two ticks' splats land in 64 of 64 (R1 12 of 12;
  wave two the same against 132). The sim summons when the hit lands, a tick late for melee (section 8). Whether
  264 itself triggers is UNVERIFIED.
- Spawn tiles (R2, 255 spawns): melee x 1833..1841, magic x 1841..1849, both y 9896..9906, spread evenly and not tied
  to the player or her. They walk onto her tiles freely (R2 186 of 1283 steps) but block each other: a melee spawn
  waited 9 ticks behind the magic spawn (R2 t2171-2179).
- Melee spawn: steps toward the player, signs taken from its south-west tile, diagonal first, else the x step, else the
  y step, never onto the player or another spawn (R1 t347, R2 t2167, t2179); it bites on the tick its step brings it
  beside the player (R1 t341), then every 3 ticks (R2: 1139 of 1226 gaps); crush, max 13 (W), landing on the bite
  tick, sound 537. With the player under it, it steps off one tile (R2 t2160 west); the direction is UNVERIFIED
  (random cardinal here).
- Magic spawn: casts 1 tick after it appears (R2: 120 of 128), then every 4 (1254 of 1271), max 11 (W). Bolt start 39,
  end 46 + 10 per tile from its own south-west tile, landing 2 + floor(d / 3) ticks later (R2 landings at d 1..8),
  heights 120 -> 120. It casts from up to 8 tiles edge to edge and steps in from 9 (R1/R2: 1516 casts at 1..8, every
  step at 9..11 or with the player on it). At the cast the game sends the result on the player, delay = the bolt's end
  cycle: 1683 when it hits (a hitsplat lands, 0 included), 85 with sound 227 (same delay) when it splashes, and then no
  hitsplat (R1/R2: 1358 single-bolt ticks, no exception). The sim rolls the bolt at the cast to send them. The prayer is read at
  the cast too, UNVERIFIED (no recording prays magic against it).
- Every hitsplat on a spawn plays 539 (R1). A spawn the player kills plays 8318 and 538 that tick (R1 13 of 15).

## 6. Death

Seq 8318 and sound 542. Her live spawns take a hitsplat of their hp on her death tick with 539 on their tiles, then
play 8318 with 538 on their tiles a tick later (R2: 256 of 256 sounds; 227 of 256 a tick later, the rest 2 or 3).
She and each spawn are removed 7 ticks after their death seq (R2: her 89 -> 96 and 164 -> 171, spawns 256 of 256).
The sim's run is won when she is removed.

## 7. UNVERIFIED

- Her melee defence type (stab).
- The bind's 6 ticks are the wiki's: no recorder went without Aranea boots. The web loc's rotation rule and its
  lifetime (R3: 4 and 6 ticks) are open.
- Whether 264 and 132 themselves trigger the spawns (or 265 / 133).
- Her and the melee spawn's step off the player under them (random cardinal here).
- The magic spawn's prayer read at the cast.
- Runs that start off a corner and off the middle (8 in R2) do not all follow the naive path.
- Sound 3825 plays near her appearance (R2 33 of 64 within a tick, R1 10 of 12 two ticks after) and at other times;
  its trigger is unknown and the sim does not send it.

## 8. Replay check

`replay.test.ts` re-runs two recorded kills (R1 t309-395 and R2 t2090-2186, fixture `replay.fixture.ts` cut from the
transcripts) with the recorded player tiles, web ticks and corners, spawn ticks and tiles and the player's spawn kills
as inputs, and compares tick for tick: her tiles, her attack ticks and kinds, every projectile end cycle, her 541 / 555
sounds, the magic spawn's casts with their end cycles, and the melee spawns' bites up to the first tick one stands on
the player. Mismatches it found and fixed: a web on an attack-due tick now carries the attack; spawns block each other;
the melee spawn's step rule and its bite on arrival; the magic spawn's 8-tile reach.

## 9. Needs from the engine

- The damage a player attack rolled, on its attack tick (pending hp), to summon the spawns on that tick as the game
  does; the sim summons when the hitsplat lands.
- An npc hit on the player that shows no hitsplat (and no block sound) when it misses: the magic spawn's splash shows
  none in the game; the sim shows a 0.
