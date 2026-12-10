# Lizardman shamans

The lizardman shaman room of the Chambers of Xeric, built as a solo room. Code: `src/content/lizardman-shamans/`
(`data.ts` numbers, `fight.ts`, `lizardman-shamans.test.ts`). The fight starts in the room; the tendrils, the rest of
the raid and the drops are out of scope.

Sources:
- [CM] `replays/bosses/cox/OSRS-COX-CM.bin` (room at transcript ticks 1974..2090) and [CM2]
  `replays/bosses/cox/OSRS-COX-CM2.bin` (ticks 1782..1883): Challenge Mode raids, teams. [CM3]
  `replays/bosses/cox/OSRS-COX-CM3.bin` has the room too, but its npc lines carry no seqs and the player safespotted:
  only spawn explosions show. `replays/bosses/cox/OSRS-COX-Solo.bin` (the normal-mode solo raid) has no shaman room,
  and the two community raids with this boss's spit projectile (1291) show only other lizardmen, no shamans. So every
  timing below is from Challenge Mode; the normal-mode numbers are the wiki's.
- The wiki, fetched 2026-12-10: Lizardman shaman (Chambers of Xeric) oldid 15408842, Chambers of Xeric/Strategies
  15410559; the surface Lizardman shaman 15408837 and Lizardman shaman/Strategies 15429001 (the raid shamans "share the
  same attack set"); Poison 15421204; Sanfew serum 15404651.
- The cache (`DEFAULT_CACHE_ID`): npc defs 7573 / 7574 / 6768, seq lengths, region 13138.

## 1. Room

- Template region 13138 ((3264 >> 6) << 8 | (5248 >> 6)), plane 0: floor x 3302..3323, y 5253..5274, a wall block at
  x 3307..3313, y 5254..5256 north of the south entrance corridor (x 3310..3313 at y 5252, narrowing to x 3310..3311
  below), exit passage north (x 3310..3315 at y 5273..5275, x 3311..3312 above) [CACHE collision].
- The region holds three layouts of the room, one per plane (the wiki: "several layouts"). The Challenge Mode raids
  rebuild it from rotated chunks (rotation 3), and the transcript's template coordinates of this room are not exact:
  a player who moved one tile shows a jump of up to 24 tiles across a chunk edge, and click / flag pairs do not map
  through one rotation. Scoring each recorded npc tile against the cache floors, plane 0 fits best (CM 48 of 56
  footprints walkable, plane 1 25, plane 2 17), so the sim uses plane 0. Positions inside one chunk agree with it;
  positions across chunk edges were not used.
- Start: (3311, 5253), the room's tile north of the entrance corridor (UNVERIFIED: the recordings join mid-room).
- Shamans (SW tiles, facing south): (3304, 5265) and (3310, 5270), where [CM2] first saw them (t1800, t1782); extra
  ones for bigger parties at (3318, 5264), (3304, 5258), (3316, 5258) (UNVERIFIED).

## 2. Npcs

| Npc | id | size | hp | att / str / def / rng / mag | speed |
|---|---|---|---|---|---|
| Lizardman shaman (Normal) | 7573, 7574 | 3 | 190 | 130 / 130 / 210 / 130 / 130 | 4 |
| Lizardman shaman (Challenge Mode) | 7573, 7574 | 3 | 285 | 195 / 195 / 315 / 195 / 195 | 4 |
| Spawn | 6768 | 1 | - | not attackable (no Attack op) | - |

- Levels [W 15408842] are for a maxed solo player; they scale with the team's highest combat level. Bonuses: +58 melee
  attack, +52 strength, +56 ranged attack, +49 ranged strength, +0 magic; defence +102 stab, +160 slash, +150 crush,
  +160 magic, ranged -10 light / 0 standard / 0 heavy. Immune to poison and venom (the shared npc stats row is the
  integrator's).
- The cache gives the shamans level 0 and stats of 1 (the server sets them).
- Seqs [CACHE, CM]: stand 7191, walk 7195, melee 7192, both spits 7193, defend 7194, death 7196, jump 7152 (60 cycles),
  landing 6946, summon 7157. Spawn: rise 7160, wind-up 7159 (hands to head), stand / walk 7191 / 7195. All on framemap
  1633.
- Spotanims [CM]: 1291 spit, 1293 acid, 1294 acid splash, 1295 spawn explosion.
- Area sounds [CM, CM2]: 385 on each spit and acid (range 10, at the shaman), 1070 acid splash, 2467 jump, 1695 landing,
  3033 spawns appear, 1021 explosion (range 8), 665 spawn wind-up (delay 20, range 5).
- Shamans per party [W Strategies]: 1-4 two, 5-9 three, 10-14 four, 15+ five. Solo = 2.

## 3. Attacks

The attack clock is 4 ticks: 27 attack starts over the two raids, spits, acid, jumps and summons all on it [CM t1976,
1980, 1990, 1994, 2002, 2006; 2019 .. 2043; CM2 1782, 1786, 1790]. Recorded mix: spit 7, acid 8, summon 7, jump 5, so
the sim picks uniformly among those it can use (the wiki: no cooldown except the spawns). Range 8 with line of sight
[W surface Strategies]; out of range or sight it walks.

- Spit (ranged, seq 7193, projectile 1291): launch 61, heights 420 -> 146, slope 5, progress 128, end 66 + 5 per tile
  from the shaman's centre (d 4 -> 86 [CM t2059], d 8 -> 106 [CM t2019, t2023, CM2 t1782]). Lands on attack +
  floor(end / 30) [CM t2059 -> t2061, t1990 -> t1993]. The prayer is read on the attack tick: at CM t1990 the player
  had Protect from Missiles off, switched it on at t1991, and the spit still landed 15 at t1993. Max hit: the wiki
  says "65 (unconfirmed)"; the sim uses the npc formula on the levels: 25 (Normal), 36 (CM) (UNVERIFIED).
- Melee (seq 7192, crush): the standard attack when the player touches the footprint, diagonals included [W surface];
  never recorded. Max 25 / 37 by the same formula (UNVERIFIED).
- Acid (seq 7193, projectile 1293 to the player's tile): launch 61, heights 420 -> 5, slope 30, progress 128, end 60 +
  10 per tile (d 3 -> 90 [CM t2006, t2072], d 9 -> 150 [CM t1994, t2035, t2043]). The splash 1294 and sound 1070 come on
  attack + floor(end / 30) (3, 5, 6 ticks: 7 of 7). A player there on that tick takes a poison splat (hitsplat 65; 30
  at CM t2075), through prayer [W surface]; up to 39 [W 15408842], from 25 [W surface "25-30"] (UNVERIFIED range).
  Area: the 3x3 round the target tile (UNVERIFIED).
- Jump (seq 7152, sound 2467): lands 6 ticks later (5 of 5: CM t1980, 2051, 2063; CM2 t1790, 1824) with a teleport,
  seq 6946 and sound 1695. Lands as a 3x3 centred on the player's tile at the jump; not used when that 3x3 is blocked;
  20-25 typeless to a player inside it [W surface]. It cannot be attacked in the air [W surface]. Next attack 2 to 4
  ticks after the landing [CM t1990, t2059, t2072]; the sim uses 2. With the player under it, it steps off a tile.
- Spawns (seq 7157): 3 spawns appear on summon + 2 (4 of 4: CM t1976, t2027; CM2 t1786, t1869) with seq 7160, on tiles
  round the player [W surface; CM2 t1788 three adjacent tiles at the player]. They walk at the player from +3, play
  7159 on +5 / +7 / +9 and explode where they stand on +8 / +10 / +12 (12 of 12), mapanim 1295. Explosion 5x5 (2 tiles)
  [W surface], 5-10 typeless (10 recorded at CM2 t1881). A shaman summons at most once in 20 ticks (the shortest
  recorded gap, CM t2027 -> t2047; the wiki: "no longer occur in quick succession").

## 4. Poison

- The spit that hits poisons on its attack tick, before it lands: CM t1990 "You have been poisoned!", varp 102 0 -> 59.
  The acid poisons too [W 15408842 "Poisonous (12)", W surface]. Damage ceil(counter / 5): 12 from 59.
- First poison splat 31 ticks later (CM t2021, 12), then every 30 ticks [W Poison], one off the counter each hit.
- A cure set the counter to -20, which counted up one per 30 ticks: 600 ticks of immunity (CM t2022), the 6 minutes of a
  Sanfew serum [W Sanfew serum]. The sim cures on drinking a Sanfew serum (op 0 on 10925 / 10927 / 10929 / 10931).
- Option Poison (on) turns it off.

## 5. Death

Seq 7196, removed 3 ticks later [CM t2010 -> t2013]. The room is won when every shaman is gone; live spawns go with the
last one. The exit blockers (npc 7575, which play 7159 and explode when the room is cleared, CM2 t1877 -> t1880) are
not built.

## 6. Options, practice, setups

- Mode: Normal / Challenge Mode (levels and max hits). Party size: the wiki's four bands (shaman count only). Poison.
- Practice: back to the entrance; heal the shamans; cure poison; next attack spit / acid / jump / spawns.
- Presets: Twisted bow (dragon arrows) and Bow of Faerdhinen (Rada's blessing 4), masori (f), Dizana's quiver,
  necklace of anguish, zaryte vambraces, avernic treads; a divine ranging potion, 4 Sanfew serums, 6 super restores,
  17 anglerfish. Quick prayers Rigour and Protect from Missiles. The wiki Strategies: a long-range weapon and a Sanfew
  serum for this room.
- Lobby: npc 7573, size 3, posed extent radius 261, top 531 (stand seq, `standingExtent`); showcase seqs 7193 (spit),
  7157 (summon), 7192 (melee).

## 7. UNVERIFIED

- Which of the three room layouts the recordings ran (doc 1); the start tile; the extra shaman tiles.
- Normal-mode timings: every timing is from Challenge Mode raids, assumed the same in Normal.
- Max hits of the spit and melee (formula, not measured); acid 25-39 and its 3x3 area; jump 20-25; explosion 5-10 and
  its 5x5 area in the raid (wiki numbers are for the surface shamans); first attack 2 ticks after the start.
- Attack mix uniform; summon cooldown 20; next attack 2 ticks after a landing; the step off a player under it; the
  model hidden in the air (faded out after the leap seq, back on landing).
- Team scaling of levels with party size (the option changes only the count); spawns walking through npcs.

## 8. Needs from the engine

- Player poison: no engine poison state (antipoison items, immunity, the poison orb). The fight keeps its own counter
  and catches the Sanfew drink in `onPacket`; other cures (antipoison potions) do nothing.
- Shayzien armour reducing the acid [W surface] has no item rule; not modelled.
