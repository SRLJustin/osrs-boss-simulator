# Zalcano

Zalcano's Prison under Prifddinas. Code: `src/content/zalcano/` (`data.ts` numbers, `fight.ts`, `zalcano.test.ts`).
Sources: R = `replays/bosses/OSRS-ZalcanoSolo25min.bin` (one solo session on rev 239: 9 standing / downed cycles and a
kill, transcript ticks 0..2830, 99 Mining / Smithing / Runecraft, dragon pickaxe); C = the cache (npc, seq, spotanim and
loc defs, map square 47,94); W = the OSRS wiki (Zalcano oldid 15429708, Pickaxe, fetched 2026-12-11). The other
recordings named "Zalcano" under `replays/community/misc/` hold no Zalcano fight. Tagged Unfinished: see 8 and 9.

## 1. Arena

- Region 12126 (47 << 8 | 94), plane 0. Lair floor x 3022..3046, y 6036..6062. The player enters at (3033, 6061) (R t12).
- Rock formations, 3x3 (C), SW tiles and loc rotations (R t0): NE (3040, 6057) r3, NW (3025, 6057) r2, SW (3025, 6040) r1,
  SE (3040, 6040) r0. One glows (36192), the others are 36193; the NW one glows at R t0.
- Furnace 36195 at (3046, 6048) and altar 36196 at (3018, 6048), both 4x4 (C; R oploc coords).

## 2. Npcs

| Npc | id | size | level | hp | stand / walk | ops |
|---|---|---|---|---|---|---|
| Zalcano | 9049 | 5 | 336 | 1000 | 8429 / 8430 | Attack |
| Zalcano (fallen) | 9050 | 5 | 336 | 1000 | 8438 | Mine |
| Golem | 9051 | 1 | 64 | 14 | 7922 / 7926 | Attack |

The npc def scale is 152 (C). Immune to combat (W): Attack throws imbued tephra. Her armour is 300 (R hpbar 300 standing)
over a real pool of 1000 that only mining takes (R hpbar 1000 downed, unbroken 1000 -> 0). In the sim the npc hp is the
armour while she stands (shown out of 1000) and the real hp while she is down.

## 3. The attack clock

- One attack every 10 ticks while she stands (R 248 of 256 gaps). After she stands up the first attack is the stand seq
  + 10 (R 8 of 8). The first attack of a fight is at tick 10: UNVERIFIED (R joins a running fight, first attack t2).
- Which attack, from ticks since the last of each kind (R 256 attacks): the rock formation never under 50, at 50 in 13 of
  43 slots, at 60 in 26 of 32, from 70 always; the symbols never under 30, 28 of 178 slots between 30 and 70, from 80
  always (18 of 18); golems never under 50 apart, 11 in the session; else the stomp, pebbles in 13 of 153. The chances in
  `PICK` are fitted to these counts.
- She wanders between attacks (R 488 steps in 162 walks): SW tile inside x 3028..3034, y 6045..6051, a walk starting 2..9
  ticks after an attack, 1..8 tiles. She never walks while down (R). The per-tick start chance 0.15 is fitted.

## 4. Attacks (ticks after her seq)

- Stomp, boulders (seq 8435): 1727 shadows on the seq tick with a 60 cycle delay and area sound 4175 (delay 240, range
  10) on each; the player's tile first, then random tiles, 5 in all (R 138 of 140; 137 with the player first). Random
  tiles fell in x 3022..3039, y 6037..6061 (R 558). A player on a tile 9 ticks later takes 1..45 (R hits 18, 45, 45 at
  +9; W "40+"). She faces the player's tile.
- Stomp, pebbles (seq 8435, no 1727): +2 a hit on every player with spot 60 (height 92), 10 more spot 60 map anims on
  random tiles, synth 1384 delay 15 (R 13 of 13). Damage 0..6 seen (two 0s); max 8 is UNVERIFIED.
- Rock formation (seq 8432): projectile 1728 to the glowing rock, start 60, end 150, heights 364 / 128, angle 10, progress
  128 (R 47 of 47). +5: shatter loc anim 8449, area sound 156 range 16 at the rock's centre, a hit on a player within 1
  tile of the rock (centre distance <= 2; R 27, 28, 31), and another rock glows; the old one goes partial at +6 (R).
  Damage 24..35 is UNVERIFIED (W "21+").
- Demonic symbols (seq 8433): +1 a set of 3x3 symbol locs, removed 24 ticks later (R 42 of 47; the rest ended when she
  fell). Every recorded set is one of seven layouts (`SYMBOL_LAYOUTS`) of 12, 16 or 20 symbols, 4, 5 and 5 of them blue
  (R 23 / 16 / 8 sets). An orange symbol hits each tick the player stands on it: 0 for ages 0..2 (R 10 of 10), then up
  to 8 per tick of age, capped at 24 (R 4..24), with spot 1725 and "You feel the symbol beneath your feet burning
  through you." A blue one raises the tephra max by half and takes the better of two rolls (R: max 27, mean 18.1 over
  133 throws); its message, spot 1726 and sound 4172 come at most every 5 ticks (R t89, 94, 99, 104).
- Golem (seq 8434): projectile 1729 to a tile by a wall, start 60, end 175, heights 364 / 28 (R 10 of 10); +5 floor spot
  1730 (delay 25, height 28) and area sound 4031 (delay 25, range 10); +6 the golem (R 7 of 10). It walks a tile a tick to
  a tile beside one of her edges, never a corner (R 8 of 9), plays 8410 (25 cycle delay), gets spot 1730 (height 38) a
  tick later and heals her armour 50 x hp / 14 the tick after (R 50, 50, 39; W 50 at full hp). Spawn tiles: the 9
  recorded ones (`GOLEM_TILES`). Killed, it drops 16..24 imbued tephra (W).

## 5. Tephra and mining

- Throws (seq 7618, projectile 1731): one on the click tick, then every 3 ticks (R 135 of 158 gaps). Start 21, end 22 + 5 x
  the chebyshev distance to her centre, heights 163 / 358 (146 on a golem), angle 12, progress 11 (R 191 of 191). The
  splat lands (end + 29) / 30 ticks later (R 191 of 191). Sounds 2706 on the throw, 4177 and 360 at the end cycle.
- Max 4 + (Smithing + Runecraft) / 14: 18 at 99 / 99 (R: 3 splats of 18 off blue symbols, one 19 that is likely a lagged player tile; 27 = 18 x 1.5 on blue 10
  times, never 28; W writes 5 + ...). "That was your last one!"
  on the last throw, "You need to bring Zalcano down before you can do any damage to her." on a throw with none (R t181-182).
- The breaking splat and the fall share a tick (R t235: seq 8437 and the 9050 form). Down 21..30 ticks (R 21, 25, 24, 29,
  30, 29, 28, 24; uniform UNVERIFIED). Stand seq 8439 and the 9049 form, armour back to 300.
- Mining her (seq 8359 with the dragon pickaxe, R 83): a roll every pickaxe cycle (dragon 3 ticks, 2 one time in 6; W
  Pickaxe; R 36 of 48 gaps 3, 10 were 2), the splat 1 tick later, "You chip away at Zalcano..." and sound 3600 on a
  damaging one. Max from the W table on Mining + max((P - 40) / 15, 0): 33 at 99 with a dragon pickaxe (R max 33 of 58).
- Standing under her while she is down: 3..10 a tick (W; R one hit of 4). UNVERIFIED.
- Shockwave, stand + 6 (R 8 of 8): every tephra destroyed ("A shockwave from Zalcano destroys your tephra."); a player
  under or beside her is thrown 2 tiles straight away from her centre (R t1230 SW, t1491 E) with seq 8441, spot 245
  (height 124), sounds 3201 and 509 (delay 20), and hit a tick later (R 12 and 8; max 12 UNVERIFIED).
- Death: seq 8440 the tick after the lethal splat, removed 9 ticks later (R t2809 / t2810 / t2819).

## 6. Gathering (a stand-in, see 9)

With Tephra = Gather, a player standing still next to the glowing rock mines a tephra every pickaxe cycle (R messages
"You manage to mine some tephra."), next to the furnace refines one a tick, next to the altar imbues one a tick (R
consecutive messages, seqs 8443 / 8444). Raw and refined tephra take a slot each, the imbued stack one (R: imbued tephra
stacks, counts 4..12). The capacity is the setup's free slots. Tephra = Supplied hands a stack of 50 imbued tephra at the
start and after each shockwave (practice only). The boss bar's second bar shows the imbued stack.

## 7. Setup

Presets: the recorded gear (dragon pickaxe, graceful, max cape, Varrock armour 4, 5 Saradomin brews; its 4 stamina
potions have no item row) and the same with a crystal pickaxe. Skill levels (Mining, Smithing, Runecraft) are an option.
Boss select: lobby npc 9049, showcase 8435 (stomp), 8433 (symbols), 8432 (formation), 8434 (golem), all framemap 1878 like
her stand 8429 (C). Posed extent not measured.

## 8. UNVERIFIED

First attack tick; pebble max 8; formation damage 24..35; boulder damage distribution 1..45; downed length uniform
21..30; underfoot 3..10; shockwave max 12; a golem only once the armour is damaged; golems vanish when she falls (R t2801..2807: one golem lived 6 ticks past her fall, idle); the golem's
death (removed a tick later); the fitted attack and wander chances; throw range (every tile of the lair is assumed in reach).

## 9. Needs from the engine

1. Loc ops with walk-to (Mine on the rock, Refine on the furnace, Imbue on the altar): gathering is "stand still next to it".
2. Encounter inventory changes (tephra 23905 / 23906 / 23907 in the inventory, the golem's ground drop): counted in the fight.
3. An npc op that walks the player to the npc and hands the arrival to the encounter (Mine on 9050) without a weapon
   attack: today Mine works only from a tile beside her.
4. Player exact move for the shockwave throw (today a teleport) and the burn's overhead "Agh!" (R 17 times).
5. Run energy drain from orange symbols (W).
