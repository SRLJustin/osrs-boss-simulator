# Cerberus

Cerberus' Lair under Taverley Dungeon, the north room. Code: `src/content/cerberus/` (`data.ts` numbers, `fight.ts`,
`cerberus.test.ts`). Sources:

- R = recordings: `replays/bosses/OSRS-Cerberus.bin` (nine kills in the north room, rises at t20, 131, 240, 343, 440,
  537, 640, 769, 886; one ranged player with thralls), `replays/bosses/OSRS-Cerberus-2.bin` (one kill in the east room,
  a melee player, rise t157) and `replays/bosses/OSRS-Cerberus-3.bin` (the east room, rise t33, ends before her death).
  Ticks below are from the first file unless named.
- W = the OSRS wiki: "Cerberus" oldid 15419104, "Cerberus/Strategies" oldid 15404645.
- C = the cache (`DEFAULT_CACHE_ID`): npc, seq, spotanim and loc defs, map square 20,20 collision.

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
  crush +25, magic +65 (40% weakness, not modelled), ranged +100. Poison and venom immune, a demon (not modelled: no
  `NPC_STATS` row, see 8).
- Seqs (C, framemap 367): rise 4486 (idle to stand), defend 4489, ranged 4490, bite 4491, fire breath 4492, spray (lava)
  4493, howl 4494, death 4495. R never sends 4492: her magic attack plays no seq (66 of 66 magic shots).
- Soul seqs (C, framemap 230): magic 8529 and ranged 8530 on their attack tick (R 9 of 9 each); the melee soul plays none,
  it flies at the player as projectile 1248 (whose own seq is 8528).
- Spotanims: 1242 magic shot, 1243 its hit, 1245 ranged shot, 1244 its hit (height 5), 1247 lava flame, 1246 pool,
  1248 melee soul, 100 magic soul bolt, 101 its hit (height 100), 34 ranged soul dart.
- Lobby npc 5862 (5x5); showcase seqs 4490 ranged, 4491 bite, 4494 howl, 4493 spray (all recorded, all her skeleton).

## 3. Rise

- She rises (4486) as the player comes in, her attackable form 5862 appears 3 ticks later with the flames, and the first
  shot of her opening triple leaves 5 ticks after the rise (R 7 of 9 kills; t20 / t23 / t26 is the one at +6, the east room
  shows +6 and +7). The sim rises 1 tick after the fight starts (`WAKE_DELAY`, UNVERIFIED) and swaps the npc form
  (despawn 5863, spawn 5862 on the same tile).

## 4. Attacks and the turn count

- Her turn comes every 6 ticks (R every plain pair). She counts turns, the triple counting as one (W Attack pattern; R
  nine kills agree):
  - turn 1 and every 10th after (1, 11, 21): the triple;
  - every 7th turn while she is under 400 hp: summoned souls;
  - every 5th turn while she is under 200 hp: lava pools;
  - priority triple > souls > lava; a due souls or lava turn has a 10% chance to be a plain attack instead (W; R t410: a
    due lava turn at about 16 hp was a ranged shot).
- A plain attack: magic or ranged at range, a bite when beside her. R at range: 15 magic, 15 ranged plain attacks; the
  even odds and the three-way pick beside her are UNVERIFIED (east-room melee player: 5 bites of 8 turns).
- Shots: magic leaves her east head column, ranged her west one, on the row of her footprint facing the player (R 50 of
  66 magic and 40 of 56 ranged in the north room, player south; the north row with the player north, east room). Flight
  ends: magic start 60, end 60 + 30 per tile, ranged start 30, end 30 + 30 per tile, Chebyshev tiles from that head; both
  256 -> 124 high, slope 16, progress 32 (R every shot). The splat lands end / 30 ticks after the launch (R 122 of 122).
  The head rule with the player east or west of her is UNVERIFIED.
- Prayer: read at the launch tick (W "must be active as the attack is launched"; R 38 shots prayed at launch and dropped
  before landing all hit 0; of 6 prayed only at landing, 3 hit 9 / 14 / 18 and 3 rolled 0). The bite lands on its attack tick (R 25 of 25).
- Synths: magic 162 at launch, 163 delayed to the flight end (R).
- A turn is held while the player stands under her (UNVERIFIED: no recorded turn with the player under her).

## 5. Triple attack

- Magic 1 tick after the turn, ranged 3 ticks later, the bite 3 after that, her next turn 6 after the bite (R every triple:
  t26 / 29 / 32, next t38). W says 2 ticks apart; R shows 3. After a plain attack the triple's magic comes 7 ticks on (R
  t410 -> t417, t707 -> t714), after lava 9 (R t88 -> t97 and every other).
- The bite reaches the player at any distance (W; R t32 with the player 2 tiles off).

## 6. Summoned souls

- Howl 4494, "Aaarrrooooooo" overhead, area sound 1736 (range 12) at her centre (R 11 howls).
- Three souls, one per style in a random order (R orders: melee/magic/ranged x3, ranged/magic/melee x3, melee/ranged/magic
  x2, ranged/melee/magic x1), rise 15 tiles north of her rest tile at x +1 / +2 / +3 and glide south 1 tile a tick to 6 north
  of it, there by howl + 9 (R: they enter the player's view at y 1329 - n on howl + 5 - n; at y 1320 on howl + 9; east room
  y 1265 on the howl tick, 1256 later).
- They attack west to east on howl + 12, + 14, + 16 (R 27 of 27). Flights: melee 1248 start 0, end 15 per tile, 100 ->
  100, slope 50, progress 50; magic 100 and ranged 34 start 30, end 30 + 10 per tile, 120 -> 100, slope 40, progress 0.
  Synths 10028 (melee), 10029 and 10027 10 cycles in (R).
- Prayed on the attack tick: no hit, 30 prayer drained on that tick (R drain on the attack tick, 15-16 with a spectral
  spirit shield worn; W: 15 with the spectral, 20 with Ward of Arceuus, 10 with both). Not prayed: 30 damage, 22 with an
  elysian spirit shield (W). No recorded unprotected soul: the tick the 30 lands (end / 30 after the attack) is UNVERIFIED.
- They turn back north 3 ticks after their attack (R t80 -> t83 etc.); the sim removes them at their rise row (R loses
  them out of view, UNVERIFIED). If she dies first they go without attacking (W).
- Ward of Arceuus is a setup option (the sim has no Arceuus spell for it).

## 7. Lava pools

- Spray 4493, "Grrrrrrrrr" overhead, area sound 3714 (range 8) at her centre (R 9 sprays).
- Three flames from her heads (x +0 / +2 / +4 of her footprint on the facing row, R) at the player's tile and two random
  tiles: R 18 of 18 random pools within 4 tiles (Chebyshev) of the player and inside the room. Flight 1247 start 20, end 30
  per tile, 128 -> 0, slope 100, progress 0; the pool anim 1246 is sent delayed to the flight end, then again 3 ticks after
  landing and every 2 ticks to landing + 13 (R every pool).
- The pool lands end / 30 ticks after the spray. A player on its tile then takes 10 (R 10 on 4 of 4). Standing in it after
  that: up to 15 every 2 ticks (W; the 2-tick phase from landing, the 0..15 roll and the 14-tick life are UNVERIFIED: no
  recorded player stood in one). Dragonfire protection lowering that to 11-12 (W table) is not modelled. The pools stop
  when she dies (W).

## 8. Death

- Last hit t110, death seq 4495 t111, npc and flames removed t114 (R every kill); the run is won on the removal tick.

## UNVERIFIED

- Rise 1 tick after the fight start; a turn held while the player is under her.
- Plain attack style odds (even at range, three-way beside her).
- Shot head with the player east or west of her.
- The tick an unprotected soul's 30 lands; where the souls despawn.
- Pool damage after landing: 2-tick phase, 0..15 roll, 14-tick life.

## Needs from the engine

- `NPC_STATS` / `NPC_ATTRIBUTES` (src/shared/npcstats.ts) rows for 5862: demon (arclight / emberlight), poison and venom
  immunity, max hits.
- Antifire / dragonfire protection state to cut the pool damage (W table), as Vorkath's option does.
- A Ward of Arceuus spell (Arceuus spellbook) instead of the setup option.
