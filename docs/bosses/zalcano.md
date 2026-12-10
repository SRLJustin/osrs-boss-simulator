# Zalcano

Zalcano's Prison under Prifddinas. Code: `src/content/zalcano/` (`data.ts` numbers, `fight.ts`, `zalcano.test.ts`).
Sources: R = `replays/bosses/OSRS-ZalcanoSolo25min.bin` (one solo session on rev 239: 9 standing / downed cycles and a
kill, transcript ticks 0..2830, 99 Mining / Smithing / Runecraft, dragon pickaxe); L = two Leagues sessions, timings
only (their damage is boosted): `replays/community/bosses/OSRS-Barrows-4057-rev237-LeaguesVI` (t0..944: a kill, her
removal and respawn) and `replays/community/agility/Other/OSRS-Agility-Other-20241201T2325-rev227-Leagues` (t3586..4326,
5 falls); C = the cache (npc, seq, spotanim and loc defs, map square 47,94); W = the OSRS wiki (Zalcano oldid 15429708,
Zalcano/Strategies, Tephra, Pickaxe, fetched 2026-12-11).

How the recordings were found: the replay index queried for npcs 9049 / 9050 / 9051 in every file (3 files: R, the
4057 session and `replays/community/slayer/OSRS-SlayerBloodveld-4056-rev237-LeaguesVI`, where she stomps t10170..10416
with nobody inside), then a grep of every transcript for npc lines with those ids or names in every revision's form (R,
4057 and one more: the rev 227 Agility session). The recordings named "Zalcano" under `replays/community/misc/` hold no
Zalcano npc.

## 1. Arena

- Region 12126 (47 << 8 | 94), plane 0. Lair floor x 3022..3046, y 6036..6062. The player enters at (3033, 6061) (R t12).
- Rock formations, 3x3 (C), SW tiles and loc rotations (R t0): NE (3040, 6057) r3, NW (3025, 6057) r2, SW (3025, 6040) r1,
  SE (3040, 6040) r0. One glows (36192), the others are 36193; the NW one glows at R t0.
- Furnace 36195 at (3046, 6048) and altar 36196 at (3018, 6048), both 4x4 (C; R oploc coords).

## 2. Npcs

| Npc | id | size | level | hp | stand / walk | ops |
|---|---|---|---|---|---|---|
| Zalcano | 9049 | 5 | 336 | 1000 | 8429 / 8430 | Attack (op 1) |
| Zalcano (fallen) | 9050 | 5 | 336 | 1000 | 8438 | Mine (op 1) |
| Golem | 9051 | 1 | 64 | 14 | 7922 / 7926 | Attack (op 1) |

Ops from R's client packets (opnpc1 on all three). The npc def scale is 152 (C). Immune to combat (W): Attack throws
imbued tephra. Her armour is 300 (R hpbar 300 standing) over a real pool of 1000 that only mining takes (R hpbar 1000
downed, unbroken 1000 -> 0). In the sim the npc hp is the armour while she stands (shown out of 1000) and the real hp
while she is down.

## 3. The attack clock

- One attack every 10 ticks while she stands (R 248 of 256 gaps). After she stands up the first attack is the stand seq
  + 10 (R 8 of 8). A new Zalcano's first attack is 10 ticks after she spawns (L 4057: respawned t928, symbols t938).
  She runs the clock with nobody inside (L 4056, L 4057 t0..).
- Which attack, from ticks since the last of each kind (R 256 attacks): the rock formation never under 50, at 50 in 13 of
  43 slots, at 60 in 26 of 32, from 70 always; the symbols never under 30, 28 of 178 slots between 30 and 70, from 80
  always (18 of 18); golems never under 50 apart, 10 in the session, also at full armour (R t396, t1010, t1565, t1967
  sent at armour 300); else the stomp, pebbles in 13 of 153. The chances in `PICK` are fitted to these counts.
- She wanders between attacks (R 488 steps in 162 walks): SW tile inside x 3028..3034, y 6045..6051, a walk starting 2..9
  ticks after an attack, 1..8 tiles. She never walks while down (R). The per-tick start chance 0.15 is fitted.

## 4. Attacks (ticks after her seq)

- Stomp, boulders (seq 8435): 1727 shadows on the seq tick with a 60 cycle delay and area sound 4175 (delay 240, range
  10) on each; the player's tile first, then random tiles, 5 in all (R 138 of 140; 137 with the player first). Random
  tiles fell in x 3022..3039, y 6037..6061 (R 558). A player on a tile 9 ticks later takes 1..45 (R hits 18, 45, 45 at
  +9; W "40+"). She faces the player's tile.
- Stomp, pebbles (seq 8435, no 1727): +2 a hit on every player with spot 60 (height 92), 10 more spot 60 map anims on
  random tiles, synth 1384 delay 15 (R 13 of 13). Damage 0..6 seen (two 0s; W Strategies "~5"); max 8.
- Rock formation (seq 8432): projectile 1728 to the glowing rock, start 60, end 150, heights 364 / 128, angle 10, progress
  128 (R 47 of 47). +5: shatter loc anim 8449, area sound 156 range 16 at the rock's centre, a hit on a player within 1
  tile of the rock (centre distance <= 2; R 27, 28, 31), and another rock glows; the old one goes partial at +6 (R).
  Damage 24..35 (W "21+", Strategies "up to 28"; R 31 is above that).
- Demonic symbols (seq 8433): +1 a set of 3x3 symbol locs, removed 24 ticks later (R 42 of 47; the rest ended when she
  fell). Every recorded set is one of seven layouts (`SYMBOL_LAYOUTS`) of 12, 16 or 20 symbols, 4, 5 and 5 of them blue
  (R 23 / 16 / 8 sets).
  - Orange: hits each tick on the tile the player ended the last tick on (R t331 on it, t332 the burn): 0 for ages
    0..2 (R 10 of 10), then up to 8 per tick of age, capped at 24 (R 4..24; W "low 20s", Strategies "up to 26"). The spot
    1725, "You feel the symbol beneath your feet burning through you." and the player's overhead "Agh!" come at most
    every 5 ticks while the hits come every tick (R t705 / 706, t785 / 786, t815 / 819 / 820, t895 / 896; 17 of 17 spots
    with "Agh!").
  - Orange run energy drain on top of running (W "lowering your run energy"): none at ages 0..2 (R 10 of 10), 382, 384
    and 573 at age 3, 1269..1409 from age 4 (R t819, t820, t332, t994): `burnDrain` 450 / 1350 is fitted to these 7.
  - Blue: raises the tephra max by half and takes the better of two rolls (R: max 27, mean 18.1 over 133 throws); its
    message, spot 1726 and sound 4172 at most every 5 ticks (R t89, 94, 99, 104).
- Golem (seq 8434): projectile 1729 to a tile by a wall, start 60, end 175, heights 364 / 28 (R 10 of 10); +5 floor spot
  1730 (delay 25, height 28) and area sound 4031 (delay 25, range 10); +6 the golem (R 7 of 10). It walks a tile a tick to
  a tile beside one of her edges, never a corner (R 8 of 9), plays 8410 (25 cycle delay), gets spot 1730 (height 38) a
  tick later and heals her armour 50 x hp / 14 the tick after (R 50, 50, 39; W 50 at full hp). Spawn tiles: the 9
  recorded ones (`GOLEM_TILES`). When she falls a golem stops where it is and is removed 6 ticks later (R t2801 fall,
  idle at t2801 / t2803, removed t2807). Killed, it drops 16..24 imbued tephra (W); no golem was killed in R (0 of 10)
  or L (0 of 2).

## 5. Tephra and mining

- Gathering is the loc ops (R oploc1 on 36192, 36195, 36196): the player walks beside the loc, then
  - Mine on the glowing rock: "You swing your pick at the rock." on arrival, then a tephra (23905, one slot each) every
    pickaxe roll with "You manage to mine some tephra." and sound 3600 (R t15 click, t17 swing, ores t19, 21, 24, 27, 30)
    until the inventory is full, the player moves or the rock shatters. R gave 1..4 tephra a roll (60 / 34 / 36 / 7 of
    137) with Varrock armour 4 and an unseen ring; the sim gives one (gear bonuses not modelled). Only the glowing rock
    is clickable (W: the others yield "at a vastly reduced rate", no rate known).
  - Refine at the furnace: one tephra -> refined tephra (23906) a tick from the arrival tick, seq 8443 and its message
    (R t42..47, t51..57).
  - Imbue at the altar: one refined -> imbued tephra (23907, one stack) a tick, seq 8444 (R t74..81, stack 1..8).
- Throws (seq 7618, projectile 1731): one on the click tick, then every 3 ticks (R 135 of 158 gaps). Start 21, end 22 + 5 x
  the chebyshev distance to her centre, heights 163 / 358 (146 on a golem), angle 12, progress 11 (R 191 of 191). The
  splat lands (end + 29) / 30 ticks later (R 191 of 191). Sounds 2706 on the throw, 4177 and 360 at the end cycle.
- Max 4 + (Smithing + Runecraft) / 14: 18 at 99 / 99. R: off blue symbols the top splat is 18 (3 times); on blue 27 =
  floor(18 x 1.5) 10 times in 133 throws (about 9 expected for best-of-two rolls of 0..27) and never 28 (about 9
  expected if the max were 19). W writes 5 + (S + R) / 14 with a chance of one more point near the next threshold; the
  sim takes R's 4 and leaves that chance out (one 19 in R). "That was your last one!" on the last throw, "You need to
  bring Zalcano down before you can do any damage to her." on a throw with none (R t181-182).
- The breaking splat and the fall share a tick (R t235: seq 8437 and the 9050 form). Down 21..30 ticks (R 21, 25, 24, 29,
  30, 29, 28, 24; L 29, 22, 25, 21, 28). Stand seq 8439 and the 9049 form, armour back to 300.
- Mining her: Mine (op 1) on the fallen form walks the player beside her, then "You swing your pick at Zalcano." and a
  roll every pickaxe cycle (seq 8359 with the dragon pickaxe, R 83; dragon 3 ticks, 2 one time in 6; W Pickaxe; R 36 of
  48 gaps 3, 10 were 2), the splat 1 tick later, "You chip away at Zalcano..." and sound 3600 on a damaging one. Max
  from the W table on Mining + max((P - 40) / 15, 0): 33 at 99 with a dragon pickaxe (R max 33 of 58).
- Standing under her while she is down: 3..10 a tick (W; R one hit of 4).
- Shockwave, stand + 6 (R 8 of 8, L 2 of 2): every tephra destroyed ("A shockwave from Zalcano destroys your tephra.");
  a player under or beside her is thrown 2 tiles straight away from her centre by an exact move (start delay 0, end 15
  cycles; R t1230 SW, t1491 SE) with seq 8441, spot 245 (height 124), sounds 3201 and 509 (delay 20), and hit a tick
  later (R 12 and 8). A move click 2 ticks after is dropped, the next walks (R t1232 / t1233): locked through + 2.
- Death: seq 8440 the tick after the lethal splat, removed 9 ticks later (R t2809 / t2810 / t2819; L t908 / t917).

## 6. Setup

Tephra = Gather (default) is the real loop; Supplied puts a stack of 50 imbued tephra in the inventory at the start and
after each shockwave (practice). Presets: the recorded gear (dragon pickaxe, graceful, max cape, Varrock armour 4, 5
Saradomin brews; its 4 stamina potions have no item row) and the same with a crystal pickaxe. Skill levels (Mining,
Smithing, Runecraft) are an option. The boss bar's second bar shows the imbued stack. Boss select: lobby npc 9049,
showcase 8435 (stomp), 8433 (symbols), 8432 (formation), 8434 (golem), all framemap 1878 like her stand 8429 (C); stand
cylinder radius 302, top 683 (`src/app/lobbyExtents.fixture.ts`).

## 7. UNVERIFIED

Each with what would settle it:
- Pebble max 8: more pebble hits on an official world (R has 13).
- Formation damage 24..35, boulder 1..45 uniform, shockwave max 12, underfoot 3..10: more hits of each in an
  official-world recording (R has 3, 3, 2 and 1).
- Downed length uniform over 21..30: more falls (13 recorded).
- The fitted attack and wander chances and the burn drain table: a second official-world session.
- Golem death and removal (removed a tick after it dies), its drop going straight into the inventory: a recorded golem
  kill.
- Throw range (every tile of the lair is in reach) and tephra per roll with gear bonuses: a recording with a long throw
  and one with known ring and armour.
- The furnace / altar / rock refusal lines and the full-inventory line: a recording of each.
- The rest of the room's npcs and other players (the sim is solo).

## 8. Needs from the engine

1. Ground items: the golem's 16..24 imbued tephra are a floor drop in the game; the sim puts them in the inventory.
