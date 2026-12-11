# Royal Titans (Branda the Fire Queen and Eldric the Ice King)

Code: `src/content/royal-titans/` (`data.ts` holds every number with its source). Tags: `Available` (see 9).

Sources:
- [REC t] `replays/community/bosses/OSRS-RoyalTitans-2283-rev228.bin` - one solo kill, ticks 1269 (crawl in) to 1806
  (Eldric subdued). The player hit Branda down first (enrage 1553, subdued 1650), then Eldric alone.
- [REC 3402 t] `replays/community/slayer/OSRS-RtFireQueen-3402-rev235-GridMaster.bin` (19 kills, other players' hits
  on the titans too) and [REC 3398 t] `replays/community/slayer/OSRS-RtIceKing-3398-rev235-GridMaster.bin` (22 short
  kills). Grid Master damage is boosted: used for timings, ids and lines only.
- Search: the recording index queried for every titan, body, elemental and wall npc id (12596, 14147..14153) lists
  only these three files with titan rows (the rest are a handful of rows from other npcs that held those ids in older
  revisions); every transcript was also grepped for npc lines with 12596 / 14147: the same three, plus ten rev 224..227
  files from before the titans' release where those ids were other npcs.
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
up on ice, no attack delay. A titan subdued takes its walls with it on that tick: the wall npcs go, loc 29733 and
the gone map anim on each tile, no sound [REC 3398 t530]. An emerging wall kills an opposite elemental on its tile [W].

Wall npc ops: Douse / Melt is the npc's attack op and casts the autocast spell [REC: opnpc op 1 on the wall npcs];
a spell on it that does not clear it is refused with a chat line and no attack: Water Wave on icicles "You'll need to
use a fire spell to melt the ice." [REC 1441, 1460]; a Douse / Melt with no clearing spell (melee or ranged weapon,
a weaker spell) "You'll need to use a water or ice spell that is strong enough to put out the fire." / "You'll need
to use a fire spell that is strong enough to melt the ice." [REC 2283, REC 3402]; a non-elemental spell "You can't
attack this npc." [REC 3402]. The fire wrong-element line is the icicle one mirrored (UNVERIFIED).

Summons [REC]: summon seq on T, 3 elementals in a north-south line on one box column on T+2 (1404 -> 1406, 1414 ->
1416, 1493 -> 1495, 1498 -> 1500). Rows: ice from 9561..9563, fire from 9569..9571. Trigger: Branda's hp
crossing 500 (1402) was followed by Eldric's summon at 1404 and Branda's at 1414 (her 1407 action was a stomp);
crossing 400 (1474) and 300 (1490) by 1493 and 1498 only (stomps 1479..1486 first), nothing more before the
enrage. [REC 3402 t1484]: Eldric down from 600 to 289 by 1506 -> Branda 1506, Eldric 1508; Branda crossing 500 at
1545 -> Branda 1558 (52 after her last), while Eldric's 1549 wall came 41 after his. The sim: each 100 hp either
titan loses makes both owe one summon (owing is yes / no, so 400 and 300 at 1474 / 1490 give one), taken at the next
action that is not a stomp, at least 45 ticks after the titan's own last summon (42..52 fits both recordings).
The duo kill at [REC 3402 t510..789] summoned again at 721 / 734 with no new crossing: duo rules are not simulated.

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
- Rounds: every 7 ticks from T+14, the last at least 8 ticks before the next blast; blast to blast 22 / 29 / 36
  (1 / 2 / 3 rounds) came 5 / 11 / 6 times [REC 2283 1570..1801 (29 x3, 36 x4); REC 3402 t510, t938, t1069, t1484,
  t2452; REC 3398 t662], so the sim rolls 1:2:1.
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

## 7. Player-side rules [W Royal Titans/Strategies]

- Ranged accuracy x6 on a titan out of melee distance and through an Elemental Blast (a game news post quoted on the
  wiki). The sim: before the enrage while the titan is off its front column, until it starts the walk back in; once
  enraged from the blast's charge seq to the safe tile going (T..T+13). Melee and magic get nothing.
- Standard fire and water spells on an elemental also hit every elemental in the 3x3 round it, one roll each; with
  +70 magic attack, or +39 in full void mage, each of them is a sure max hit. [REC 1503]: one Fire Wave cast on the
  fire trio, 40 on all three on 1505 (the player in elite void; every elemental splat in the kill was 40, 12 of 12).
  The sim gives spells on a titan no 3x3 (the wiki names elementals only).
- Each elemental the player kills takes 1 tick off the attack delay (a wall or blast kill does not). [REC 1503 ->
  1506]: Fire Wave on 1503, three kills on 1505, the next Wave cast on 1506 - 2 ticks before a 5-tick spell allows;
  the sim gives the same 1506 (the delay is 2 when the hits land, 3 kills take it to 0).
- Opposite-element spells deal double damage to an elemental (section 3).

## 8. UNVERIFIED

Each with what would settle it:
- The pre-enrage summon gap value 45 (fits 42..52): more solo kills with summons owed close together.
- Enraged summon gap of 50 (one recorded summon came after 43): more solo enraged rounds with no elementals alive.
- 1 in 6 wall casts aimed at the target's row; the minimum wall-stand hit (6): more official-world wall hits.
- The teleport turn rule (own next action, at most 7 ticks after the enrage): an enrage with a titan mid-walk.
- A player on an arrival 3x3: moved to (2911, 9567), 15..30 [W "roughly 15-30"]: a recording of that push.
- The stomp's prayer read on the splat tick; elemental defence bonuses (0): a prayer flick on a stomp tick.
- The end of the blast's x6 window ("a few ticks after", the sim T+13): ranged hit rates round a blast.
- The fire wrong-element wall line: a fire spell cast on a fire wall.
- Team play: the fight is solo; the wiki's duo scaling (contribution) and the duo summons of [REC 3402 t510] are
  not simulated.

## 9. Open before Available

Nothing a player meets is missing: every mechanic of sections 1-7 is built, and the core loop (movement, stomps,
walls, summons, enrage, blast rounds) rests on the recordings. The values in 8 are small and stay marked.

A tick-by-tick replay test was not added: the titans' row picks, wall rows and summon columns are rng rolls the
recording cannot force without rewriting the fight's choices, so the tests pin each recorded timing instead.

## 10. Needs from the engine

- A ctx call that takes ticks off the running player attack delay (`delayPlayerAttack` only adds): the elemental kill
  speedup sets the player's `attackTimer` through a cast.
