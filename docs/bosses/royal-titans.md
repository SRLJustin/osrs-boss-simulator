# Royal Titans (Branda the Fire Queen and Eldric the Ice King)

Code: `src/content/royal-titans/` (`data.ts` holds every number with its source). Tags: `Unfinished` (see 9).

Sources:
- [REC t] `replays/community/bosses/OSRS-RoyalTitans-2283-rev228.bin` - one solo kill, ticks 1269 (crawl in) to 1806
  (Eldric subdued). The player hit Branda down first (enrage 1553, subdued 1650), then Eldric alone.
- [CACHE] npc, loc and seq defs and the collision of region 11669 (cache `DEFAULT_CACHE_ID`).
- [W] the wiki, fetched 2026-12-11: Royal Titans, Royal Titans/Strategies, Branda the Fire Queen, Eldric the Ice King.

## 1. Arena

- Region 11669, plane 0, not instanced in the recording (template coords = world coords).
- The player strip is x 2909..2913, y 9561..9573 [CACHE collision]; every tile round it is blocked. The player
  crawls in onto (2911, 9573) [REC 1269].
- Branda stands west of the strip (SW x 2904 back / 2906 front), Eldric east (2916 back / 2914 front), SW rows
  9561..9571 [REC titan tiles]. They walk on tiles the player cannot enter (the sim moves them ignoring collision).

## 2. Npcs and seqs [CACHE, REC]

| | Branda | Eldric |
|---|---|---|
| npc | 12596 (3x3, 600 hp, level 350) | 14147 |
| subdued body | 14148 (stand 11991) | 14149 (stand 11986) |
| stand / walk | 11970 / 11972 | 11969 / 11971 |
| spawn (add, enrage arrival) | 11966 (+ spot 3217 on arrival) | 11963 |
| stomp | 11974 | 11973 |
| wall cast | 11976 (+ spot 3212) | 11975 |
| summon | 11978 (+ spot 3213) | 11977 |
| blast charge / release | 11981 (+3214) / 11982 (+3215) | 11979 / 11980 |
| enrage teleport | 11984 (+3216) | 11983 |
| subdued fall | 11990 | 11985 |

Branda's seqs share framemap 2400, Eldric's 2395 [CACHE]; the boss select shows Branda (12596) playing stomp,
wall cast, blast charge and release.

Stats [CACHE npc def; W]: attack 300, strength 250, defence 100, ranged 150, magic 100, hp 600; stab / slash +12,
crush 0, magic and ranged +700; attack bonus +150; 7-tick crush.

Elementals [CACHE]: fire 14150 (att 35 def 20 str 35, 40 hp), ice 14151 (30 / 30 / 30, 40 hp), level 37, size 1.
Seqs fire stand 11945 walk 11946 attack 11947 spawn 11956 death 11957 explode 11961; ice 11948 / 11949 / 11950 /
11954 / 11951 / 11959. Spots: spawn 3204 / 3202, death 3205 / 3203, explode (map anim) 3207 / 3206 [REC].

Wall tiles [CACHE, REC]: loc 56001 "Fire" / 56002 "Icicles" (shape 10) plus a size-1 npc 14152 "Fire" (op Douse) /
14153 "Icicles" (op Melt) on each tile; 29733 is left where a wall is put out early.

## 3. Phase 1 (before the enrage)

Movement [REC]: first walk (retreat to the back column) 5 ticks after the add (1269 -> 1274; Eldric added 2 ticks
after Branda, 1271 -> 1276), one tile a tick; the action comes 2 ticks after the last step (1275 -> 1277); any walk
starts 9 ticks after the action before it (1277 -> 1286, 1291 -> 1300). Back phase: 2 actions, the second after a
walk to another row. Front phase: a shout the tick before the approach walk (1299 -> 1300), walk to the front
column with the target on the titan's middle row (1347: player y 9565 -> SW y 9564), then stomps 7 ticks apart
(23 of 23 gaps), 4 or 5 (Branda 1453..1481 five, Eldric 1465..1486 four).

Action order [REC]: a front titan with the player on its 3 rows stomps; with the player off its rows it casts a
wall (6 of 6 front casts: 1310, 1327, 1352, 1376, 1423, 1527) or an owed summon, then retreats. Every recorded
stomp had the player on the rows.

Stomp [REC 1303..1306]: map anim 3211 on the 5 columns in front x the titan's 3 rows, delay +2 cycles per tile
out (0, 2, 4, 6, 8); the splat lands 1 tick after the seq on a player on those tiles. Max 26 [W]; recorded
unprayed 12, 20, 16, 5. Protect from Melee blocks it fully while the other titan fights (every prayed stomp 0 in
the recording); once one titan is subdued it pierces [W]: recorded 2, 5, 12, 9 with Protect from Melee on
(1686..1794), so the sim rolls 0..12 through the prayer.

Walls [REC]: cast seq on T with map anim 3218 / 3221 and area sounds 10147 (delay 5) + 10148 (120) / 10116 (5) +
10118 (122) on all 5 tiles of one row (rows 9562..9572); the walls form on T+4 (1277 -> 1281); natural end 39
ticks after forming (1295 -> 1334: loc removed, map anim 3220 / 3223, sound 10146 / 10119 delay 4). An opposite
wall forming on a tile puts it out (1279 icicles on Branda's 1277 fire row: 1283 loc 29733 + 3220 + 10146) and
nothing forms. A player on a forming tile takes damage and the tile stays open (1356: 7; max 12 [W]). A clearing
spell takes the hit tile and its row neighbours when it lands: Water Wave cast at 1345 from 3 tiles, cleared at
1348 (3 tiles, loc 29733 + 3220). Spells that clear [W]: Water Blast and up or any ice spell on fire, Fire Blast and
up on ice, no attack delay. A titan subdued takes its walls with it (UNVERIFIED: walls end at the enrage, so
the recording cannot show it). An emerging wall kills an opposite elemental on its tile [W].

Summons [REC]: summon seq on T, 3 elementals in a north-south line on one box column on T+2 (1404 -> 1406, 1414 ->
1416, 1493 -> 1495, 1498 -> 1500). Rows: ice from 9561..9563, fire from 9569..9571. Trigger: Branda's hp
crossing 500 (1402) was followed by Eldric's summon at 1404 and Branda's at 1414 (her 1407 action was a stomp);
crossing 400 (1474) by 1493 and 1498 (stomps 1479..1486 first). The sim: each 100 hp either titan loses makes
both owe a summon, taken at the next action that is not a stomp, at least 60 ticks after the titan's own last
summon (the 300 crossing at 1516 gave none before the enrage; the 60 is the gap that fits all five).

Elementals [REC]: chase the player, melee every 4 ticks (gaps of 4), max 4 [W], first swing no sooner than
spawn + 1; they stack on one tile. Left alive one self-destructs 16..40 ticks after spawning (12 explosions):
explode seq + map anim on its tile, 3..10 a tick later on a player in its 3x3 (1603: 10, 1617: 6, 1742: 10,
1748: 4), gone 2 (fire) / 1 (ice) ticks after the seq; killed, gone 3 ticks after the death seq. Weak to the
opposite element (double damage) [W].

## 4. Enrage and phase 2

- At 35% (210) of either titan [W]: Branda 219 -> 194 at 1553, teleport seq 1555, Eldric 1559 [REC]. Each goes on
  its own next action turn (the sim: or 7 ticks after the enrage at the latest). Teleport tick: seq + say, the
  strip map anim 3219 / 3222 on its 3 arrival rows x 2909..2913, walls there put out (no despawn anim). Arrival 3
  ticks later at SW (2910, 9571) Branda / (2910, 9561) Eldric with the spawn seq, locs 55993 / 55994 (Branda) and
  55998 / 55997 (Eldric) either side, 26209 on the 3x3 [REC 1558, 1562].
- First blast 8 ticks after the last arrival (1562 -> 1570) [REC].
- Elemental Blast [REC 1570..1584]: T charge seqs (+3214 on Branda) and safe loc 56003 (shape 22); T+1 shouts;
  T+6 release seqs (+3215); T+7, +9, +11 map anims 3209 (fire) / 3210 (ice) on every box tile (x 2909..2913,
  y 9564..9570) but the safe one, 0..30 on a player there [W]; T+13 safe loc removed; T+14 the next round.
  With both titans Eldric owns the tiles before the safe one in raster order (18 ice / 16 fire at 1577, 15 / 19 at
  1613, 12 / 22 at 1642); safe row in the middle three (y 9566..9568) with both, the north row (9570) with Eldric
  alone (5 of 5 blasts 1664..1801).
- Rounds: every 7 ticks from T+14, the last at least 8 ticks before the next blast; blast to blast 29 or 36 in the
  recording (2 or 3 rounds); 22 (1 round) and the 1:2:1 weights are UNVERIFIED.
- A round is a box stomp (3211 on all 35 tiles, splat +1, the same prayer rules) or a summon when none of the
  titan's own elementals live and its last summon was 50+ ticks ago (summons 1584, 1649, 1714 fit; 1757 came 43
  after 1714). Enraged elementals: ice on box rows 9564..9566, fire on 9568..9570 [REC 1586, 1651, 1716, 1759].

## 5. Subdued

A titan at 0 hp becomes its body npc (14148 / 14149) with the fall seq [REC 1651, 1806], its walls and its
elementals go (all elementals when it is the second; Eldric's ice trio of 1651 kept fighting after Branda's fall).
The fight is won when both are subdued; loot and the death seqs (11992 / 11987, 1851 in the recording) are not
simulated.

## 6. Say lines

Recorded approach, enrage and blast lines are in `data.ts` `SAY`; the pools carry more lines than this one kill
shows (UNVERIFIED beyond the recorded ones).

## 7. UNVERIFIED

- Pre-enrage summon trigger: 100-hp steps of either titan plus a 60-tick gap (5 recorded summons, one miss).
- Walls going with a subdued titan.
- Enraged summon gap of 50 (one recorded summon came after 43).
- 1 in 6 wall casts aimed at the target's row; the minimum wall-stand hit (6).
- One round between blasts and the 1:2:1 round weights.
- The teleport turn rule (own next action, at most 7 ticks after the enrage).
- A player on an arrival 3x3: moved to (2911, 9567), 15..30 [W "roughly 15-30"].
- The stomp's prayer read on the splat tick; elemental defence bonuses (0).
- Team play: the fight is solo; the wiki's duo scaling (contribution) is not simulated.

## 8. Needs from the engine

- The 6x ranged accuracy while a titan is out of melee distance or blasting [W, game news post quoted there]: no
  per-npc player accuracy hook today.
- Spells that hit the elementals in a 3x3 round the target in this fight [W].
- Douse / Melt as the wall npc's first op (melee / ranged on a wall should be refused "You can't attack this
  npc."): the sim lets the attack go and does nothing with it.
- A kill of an elemental grants the player 1 tick less attack delay [W]: no hook.

## 9. Open before Available

The UNVERIFIED list in 7 and the engine needs in 8.
