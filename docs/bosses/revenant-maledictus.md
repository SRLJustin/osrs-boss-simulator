# Revenant maledictus

The superior revenant of the Revenant Caves (Wilderness), a rare spawn after revenant kills. Code:
`src/content/revenant-maledictus/` (`data.ts` numbers, `fight.ts`, `index.ts`, `revenant-maledictus.test.ts`). Tagged
Unfinished: the blood spell's threshold, damage and heal rest on two hits, prayer against the spells is unrecorded,
and its wandering is not modelled (section 7).

Sources: seven recordings, cited R<n> = `replays/community/slayer/OSRS-WildCave<Dragon|Superior>-<n>-rev235-GridMaster.bin`
for n = 3387, 3388, 3391, 3393, 3394, 3395, 3396 (418 attacks, 6 kills, spawns seen at R3387 t232, R3394 t24, R3396
t568); the OSRS wiki page Revenant_maledictus as fetched 2026-12-11 (cited W); the default cache (npc def, seq /
spotanim names, map collision of region 12959).

## 1. Arena

- Region 12959, plane 0: the revenant dragons' chamber in the north of the caves. It spawned on (3237, 10202)
  facing south (R3394 t24); the player starts on (3239, 10199), the recorded tile 3 ticks later.
- [W] it spawns at one of 11 places in the caves; the sim uses this one.

## 2. Npc

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Revenant maledictus | 11246 | 5 | 397 | 1200 | 106 / 126 / 90 / 130 / 130 | 5 | 30 |

- Hitpoints 1200 from the cache def; the wiki says 1250, but the two solo kills dealt 1201 (R3387) and 1246 with 42
  healed = 1204 (R3388). Bonuses [W]: aggressive +72 melee, +60 magic, +265 ranged; defence +201 stab, +206 slash,
  +188 crush, +101 magic, +231 ranged. [W] undead, spectral, immune to poison and venom (shared npcstats rows, not
  set by the module).
- Seqs [cache def and names], all on framemap 1996: walk 9275, stand 9276, standard 9282, air surge 9277, ice 9278,
  blood 9279, death 9280, spawn 9281. 9276 is also sent on each player hit, delayed to the splat (R3388 t463-851),
  so it is its block. 9281 plays on the add tick (3 of 3 spawns). Boss select showcase: 9282, 9277, 9278, 9279.
- Death: 9280 on the tick its hp reaches 0, removed 2 ticks later (6 of 6 kills).
- Movement: it stood still or stepped one or two tiles at random (R3391: 18 steps, never toward the player). The
  sim keeps it still (UNVERIFIED).

## 3. Attack order

- First attack 4 ticks after the spawn (3 of 3), with the message "A superior revenant has been awoken in the north
  of the caves.." (R3394 t28).
- 2, 3 or 4 standard attacks (41 / 35 / 19 times), then a special; weights 2 : 2 : 1 fit.
- Specials alternate the air surge and the ice spell (88 of 88 pairs); at low hp the blood spell takes the ice
  spell's turn (7 of 7 pairs). The first special was the air surge in 6 of 7 fights (R3387's was the ice spell):
  the sim always starts with the air surge.
- Ticks to the next attack: 5 after a standard (295 of 305), 7 after the air surge (52 of 56), 6 after ice or blood
  (50 of 51).
- Blood replaces ice at or below 25% hp, UNVERIFIED: recorded ice at headbar 61 of 160 (38%), blood at 28-31 (19%)
  (R3388).
- Range: it attacked from up to 12 tiles centre to target. The sim attacks within 15 tiles of its south-west tile in
  line of sight (UNVERIFIED).

## 4. Standard attack

- Seq 9282, sound 488 at its centre (range 10), projectile 2033 start 30, end 90 at every distance (379 of 379),
  heights 400 -> 50, angle 10, progress 32; impact 474 on the player with the cast (delay 90, height 16).
- The splat lands 3 ticks after the cast (309 of 315). It rolls accuracy: 118 of 173 unprayed splats were 0, the
  highest 23; [W] max hit 30.
- Protect from Missiles halves it [W]; 135 prayed splats, max 15 (R). The prayer is read on the cast tick.

## 5. Specials

### 5.1 Air surge

- At one player [W]: seq 9277 (delay 30), sound 483 (delay 58, range 10), projectile 1456 to the player's tile at
  the cast, start 58, end 150, heights 500 -> 32, angle 16, progress 208 (57 of 57).
- Five ticks after the cast: blasts on the landing tile, the same 18 on 57 of 57 landings: 134 on the tile at cycle
  delays 0 and 30, 2034 on the four diagonals at 15 and on the twelve 2-tile ring tiles that are not corners at 30,
  all at height 30; sound 223 at the tile (range 10) at 0, 15 and 30.
- Damage, typeless, prayer does nothing [W; R: 24 hits under Protect from Missiles whole]: a player on the landing
  tile takes 17 on that tick (26 of 26); otherwise, one tick later, 13 at 1 tile and 9 at 2 tiles, by the tile at the
  start of that tick (16 of 16; R3393 t156 is the one that does not fit, with a lagging tile). [W] "up to 25" is
  never seen.

### 5.2 Ice spell

- Seq 9278, sound 487 at its centre (range 10); telegraph 382 on the player's tile at the cast with sound 177 there
  (range 1).
- 3 ticks later a player still on that tile is hit (42 of 42; 5 casts dodged by a step): 4..6 (42 of 42, under
  Protect from Missiles or none), impact 2035 on the player, sound 168 (delay 10) and "You have been frozen in place
  by the Revenant Maledictus' attack!".
- Frozen 12 ticks: move clicks on the next 11 ticks were refused and the player moved again 13 ticks after the hit
  (6 of 6). [W] says the freeze also stops attacks; the one recorded attack in a freeze window came 12 ticks after the hit (R3388 t571 -> t583), so the
  sim roots only (UNVERIFIED).

### 5.3 Blood spell

- Seq 9279 with the ice spell's cast sound, telegraph and 3-tick hit.
- Hit 26 both times (R3388 t778, t828), impact 375 and sound 104; it healed 21 two ticks later with 1221 on it.
  The sim deals a fixed 26 and heals 4/5 of the damage rounded up (UNVERIFIED past those two; [W] says half).

## 6. Not built

- [W] it attacks every player in range; the sim has one player.
- Drops, the Forinthry Surge buff and the 10-minute despawn [W] do not change the fight.

## 7. UNVERIFIED

- The blood spell threshold (25%), its fixed 26 and the 4/5 heal.
- Protect from Magic halving the ice and blood spells [W] (ice 2..3, blood 13): no prayed cast is recorded.
- The freeze stopping attacks (the sim roots only).
- The attack range (15 from its south-west tile, line of sight) and standing still in place of its random steps.
- The presets: the wiki page has no strategy section.
