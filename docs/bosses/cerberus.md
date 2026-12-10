# Cerberus

Cerberus' Lair under Taverley Dungeon, the north room. Code: `src/content/cerberus/` (`data.ts` numbers, `fight.ts`,
`cerberus.test.ts`, `replay.test.ts` with its fixture `replay.fixture.ts`). Sources:

- R = recordings: `replays/bosses/OSRS-Cerberus.bin` (nine kills in the north room, rises at t20, 131, 240, 343, 440,
  537, 640, 769, 886; one ranged player with thralls), `replays/bosses/OSRS-Cerberus-2.bin` (one kill in the east room,
  a melee player with Ward of Arceuus, rise t157) and `replays/bosses/OSRS-Cerberus-3.bin` (the east room, rise t33,
  ends at her first howl). Ticks below are from the first file unless named. No other recording of her exists.
- W = the OSRS wiki: "Cerberus" oldid 15419104, "Cerberus/Strategies" oldid 15404645.
- C = the cache (`DEFAULT_CACHE_ID`): npc, seq, spotanim and loc defs, map square 20,20 collision.

Where the recordings and W disagree the recording wins: the triple's attacks are 3 ticks apart (W: 2).

## 1. Arena

- Region 5140 (map square 20,20), plane 0. R rebuilds there directly (no instance): world tiles are the cache's.
- Floor (C collision): x 1295..1313, y 1307..1320, all open. The entrance is x 1303..1305 at y 1305..1306; the souls
  rise from the river at y 1324..1330, which is blocked floor (they glide over it).
- Flames: loc 23105 "Flames" (C: 1x1, ops Pass / Quick Pass, anim 494) at (1303..1305, 1306), shape 10, rotation 3, added on
  the tick her standing form appears (R t23) and removed 3 ticks after her death seq (R t111 -> t114, every kill). W: crossing
  them costs 5 hitpoints; the sim has no exit, so the crossing damage is not modelled.
- Start: she sits with her south-west tile on (1302, 1314) (R every kill); the player starts on (1304, 1308) just inside
  the flames (R t19-20 the player runs in over (1303, 1307)).

## 2. Npcs

| Npc | id | size | level | hp | att / def / str / rng / mag | stand / walk |
|---|---|---|---|---|---|---|
| Cerberus (sitting, no Attack op) | 5863 | 5 | 318 | 600 | 220 / 100 / 220 / 220 / 220 | 4485 / 4488 |
| Cerberus | 5862 | 5 | 318 | 600 | 220 / 100 / 220 / 220 / 220 | 4484 / 4488 |
| Summoned Soul (ranged) | 5867 | 1 (scale 140) | 96 | 90 | C | 8526 / 8527 |
| Summoned Soul (magic) | 5868 | 1 (scale 140) | 96 | 90 | C | 8526 / 8527 |
| Summoned Soul (melee) | 5869 | 1 (scale 140) | 79 | 90 | C | 8526 / 8527 |

- W infobox: attack speed 6, max hit 23, aggressive +50 melee / +50 ranged / +50 magic; defence stab +50, slash +100,
  crush +25, magic +65, ranged +100. Poison and venom immune, a demon, 40% water weakness (`NPC_STATS` /
  `NPC_ATTRIBUTES` in `src/shared/npcstats.ts`; the engine applies the weakness to standard water spells).
- Seqs (C, framemap 367): rise 4486 (idle to stand), defend 4489, ranged 4490, bite 4491, fire breath 4492, spray (lava)
  4493, howl 4494, death 4495. R never sends 4492: her magic attack plays no seq (66 of 66 magic shots).
- Soul seqs (C, framemap 230): magic 8529 and ranged 8530 on their attack tick (R 9 of 9 each); the melee soul plays none,
  it flies at the player as projectile 1248 (whose own seq is 8528).
- Spotanims: 1242 magic shot, 1243 its hit, 1245 ranged shot, 1244 its hit (height 5), 1247 lava flame, 1246 pool,
  1248 melee soul, 100 magic soul bolt, 101 its hit (height 100), 34 ranged soul dart.
- Lobby npc 5862 (5x5); showcase seqs 4490 ranged, 4491 bite, 4494 howl, 4493 spray (all recorded, all her skeleton).

## 3. Rise

- She rises (4486) and 3 ticks later the same npc transforms into 5862 (R t23: same index, Attack op on, her seq
  cleared) with the flames; the sim does this with `transformNpc`. The first shot of her opening triple leaves 5 ticks
  after the rise (R 7 of 9 north-room kills). Kill 1 (t20 / t23 / t26, +6) is the player standing under her on her
  first turn (section 4.1), which holds it a tick; the sim holds it the same way.
- With the player already in the room she rises 3 ticks after she appears (R 8 of 8 respawns: add t128 -> rise t131,
  t237 -> t240 ... t883 -> t886), so the sim rises 3 ticks after the fight starts (`WAKE_DELAY`). Coming in from
  outside, R shows the rise 1 to 4 ticks after the player reaches the flame row (t20, -2 t157, -3 t33).
- On 3 of 10 stand-ups she took one step as she stood (R t540 W, t772 SE, -3 t36 SE) with the player not under her;
  no rule found, not modelled.

## 4. Attacks and the turn count

- Her turn comes every 6 ticks (R every plain pair). She counts turns, the triple counting as one (W Attack pattern; R
  the eleven recorded kills agree, and the replay check in section 9 runs two of them turn by turn):
  - turn 1 and every 10th after (1, 11, 21): the triple;
  - every 7th turn while she is under 400 hp: summoned souls;
  - every 5th turn while she is under 200 hp: lava pools;
  - priority triple > souls > lava; a due souls or lava turn has a 10% chance to be a plain attack instead (W; R t178: a
    due souls turn at 210 hp and t410: a due lava turn at about 16 hp were plain shots).
- A plain attack: magic or ranged at even odds at range, magic, ranged or a bite at even odds beside her (R at range
  42 magic / 34 ranged of 76 plain turns; beside her 4 magic / 2 ranged / 6 bites of 12, both recordings of the east
  room; each count is within the spread of even odds).
- Heads: her three heads, as [ranged, middle, magic] tiles of her footprint, follow the 8-way direction from her
  centre to the player (angle rounded to 45 degrees): S (0,0) (2,0) (4,0); SE (2,0) (3,1) (4,2); E (4,0) (4,2) (4,4);
  W (0,4) (0,2) (0,0); SW (0,2) (1,1) (2,0); N (0,4) (2,4) (4,4) (offsets from her SW tile). Her face turns a tick
  behind: the direction is taken to the player's tile of her previous tick (R 149 of 149 shots and flames in the three
  recordings fit the table with that tile, 145 with the tile at the launch; t139 still faced south-west after the
  player had stepped south). Facing N the magic head is the east one, not the counter-clockwise end the other sides
  show (R -2 t163 / t166, the only north shots). The diagonal middle head (3,1) comes from one flame (R t953).
- Shot flights: magic start 60, end 60 + 30 per tile, ranged start 30, end 30 + 30 per tile, Chebyshev tiles from that
  head to the player's tile; both 256 -> 124 high, slope 16, progress 32 (R every shot). The splat lands end / 30 ticks
  after the launch (R 122 of 122). Her impact gfx (1243 magic, 1244 ranged) is sent at the launch, delayed to the
  flight end, for every shot whatever it rolls (R 116 of 122); the other 6 fell on a tick a magic soul attacked, whose
  impact 101 takes the player's one spotanim slot (R t82, t501, t598, t701, t947, -2 t219), and the sim drops hers then.
- Prayer: read at the launch tick (W "must be active as the attack is launched"; R 38 shots prayed at launch and dropped
  before landing all hit 0; of 6 prayed only at landing, 3 hit 9 / 14 / 18 and 3 rolled 0). The bite lands on its attack tick (R 25 of 25).
- Synths: magic 162 at launch, 163 delayed to the flight end (R).

### 4.1 The player under her

- A player under her at the start of her tick: she steps one tile and her turn waits until he is out (R t24 W,
  -2 t170 N, -3 t37 N, t68 W, t69 W; -3 t70 a due turn held a tick with him still under, taken t71 once he was out).
  She stayed on the tile she stepped to (R: to her death). The sim steps her one side picked at random each tick he is
  under her; R steps 5 times in 7 ticks with him under, so the direction and when she does not step are UNVERIFIED.

## 5. Triple attack

- Magic 1 tick after the turn, ranged 3 ticks later, the bite 3 after that, her next turn 6 after the bite (R every triple:
  t26 / 29 / 32, next t38). W says 2 ticks apart; R shows 3. After a plain attack the triple's magic comes 7 ticks on (R
  t410 -> t417, t707 -> t714), after lava 9 (R t88 -> t97 and every other).
- The bite reaches the player at any distance (W; R t32 with the player 2 tiles off).

## 6. Summoned souls

- Howl 4494, "Aaarrrooooooo" overhead, area sound 1736 (range 12) at her centre (R 11 howls).
- Three souls, one per style in a random order (R orders: melee/magic/ranged x3, ranged/magic/melee x3, melee/ranged/magic
  x2, ranged/melee/magic x1), appear on the howl tick 15 tiles north of her rest tile (not her current one) at x +1 / +2 /
  +3 (R -3 t83: added at (1367..1369, 1265) with her rest tile (1366, 1250) and her standing at (1365, 1250)) and move
  south 1 tile a tick from the next tick to 6 north of it, there by howl + 9 (R: in view at y 1324 on howl + 5, at
  y 1320 on howl + 9). R sends these moves as one-tile teleports; the sim walks them (the same tile each tick).
- They attack west to east on howl + 12, + 14, + 16 (R 27 of 27). Flights: melee 1248 start 0, end 15 per tile, 100 ->
  100, slope 50, progress 50; magic 100 and ranged 34 start 30, end 30 + 10 per tile, 120 -> 100, slope 40, progress 0.
  Synths 10028 (melee), 10029 and 10027 10 cycles in (R).
- Prayed on the attack tick: no hit, 30 prayer drained on that tick (R drain on the attack tick, 15-16 with a spectral
  spirit shield worn; -2 t217 / t219 / t221 drained 20 each after the player cast Ward of Arceuus at t209; W: 15 with
  the spectral, 20 with Ward, 10 with both). Not prayed: 30 damage, 22 with an elysian spirit shield (W).
- They turn back north 3 ticks after their attack (R t80 -> t83 etc.); the sim removes them at their rise row. If she
  dies first they go without attacking (W).
- Ward of Arceuus is a setup option (the sim has no Arceuus spell for it).

## 7. Lava pools

- Spray 4493, "Grrrrrrrrr" overhead, area sound 3714 (range 8) at her centre (R 9 sprays).
- Three flames, one from each head: the ranged head's at the player's tile (R 9 of 9), the middle and magic heads' at two
  random tiles 2 or 3 tiles (Chebyshev) from the player, inside the room and under her allowed (R 18 of 18: offsets
  -3..3 with none at 0 or 1; t507 one landed on her SW tile). Flight 1247 start 20, end 30 per tile counted from her
  footprint, not from the head (R 27 of 27; 21 of 27 fit the head), 128 -> 0, slope 100, progress 0.
- The pool anim 1246 is sent at the spray delayed to the flight end, again on the landing tick, 3 ticks after and every 2
  ticks to landing + 13, and on landing + 14 the flame 1247 plays on the tile as it goes out (R 27 of 27 pools while she
  lived); they stop when she dies (R t517 cut the t507 pools).
- The pool lands end / 30 ticks after the spray. A player on its tile then (his tile at the end of the tick before) takes
  10 (R 10 on 4 of 4). Standing in it after that: 15 every 2 ticks (W "deals 15 damage every two ticks"); the 2-tick
  phase from landing and the last hit at landing + 14 are UNVERIFIED (no recorded player stood in one). W's table of that damage under
  dragonfire protection (11-12) is not modelled. The pools stop when she dies (W).

## 8. Death

- Last hit t110, death seq 4495 t111, npc and flames removed t114 (R every kill); the run is won on the removal tick.

## 9. Replay check

`replay.test.ts` re-runs kills 2 (t128-223) and 9 (t883-984) of `replays/bosses/OSRS-Cerberus.bin` (fixture cut from the
transcript): the player is put on his recorded tile each tick and her hitpoints set to the recorded ones, and each
turn's choice is forced to the recorded one (the style pick and the soul order are random). It checks per tick: her
turns and their place in the turn count, her attack seqs with the rise and death, every magic and ranged shot's head,
tick and flight end, the soul attacks' tiles, ticks and flights, the player's lava flame and its pool anims, the other
two flames' heads, her impact spotanims and delays, her sounds, and that her hits land on recorded splat ticks. Fixed
from it: the heads (both the table and the tick-behind facing), the flame flight from her footprint, the random pool
distance, the going-out flame on landing + 14, the extra pool anim on landing, the soul impact slot and the 3-tick wake.

## UNVERIFIED

- Facing NE and NW: no recorded shot (magic at the counter-clockwise end like S, E, W).
- Under her: the side she steps to and the ticks she does not step (section 4.1). A recording with the player under her
  for several ticks on each side would settle it.
- The tick an unprotected soul's 30 lands (the sim: end / 30 after the attack); no recording has an unprayed soul.
- Where the souls despawn (R loses them out of view going north).
- Pool damage after landing: the 2-tick phase and the last hit at landing + 14 (the 15 is W). A recording of a player
  standing in a pool would settle it.
- Her next turn after a spray that is not followed by the triple: the sim uses 8 like the howl (R has only sprays on
  turn 10, each followed by the triple's magic 9 ticks on, and one on turn 15 cut by her death).
- Her stand-up steps (section 3).

## Needs from the engine

- Antifire / dragonfire protection state to cut the pool damage after landing (W table), as the Vorkath and King Black
  Dragon options stand in today; the table's rows did not survive the wiki's text form, so the option is not added.
- A Ward of Arceuus spell (Arceuus spellbook) instead of the setup option.
