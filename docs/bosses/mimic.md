# The Mimic

Content module `src/content/mimic/` (export `mimicEncounter`, id `mimic`, lobby npc 8633, 5x5). Arena: map square
42,67 (region 10819), plane 1, the room above Watson's house reached with a Mimic casket from an elite or master
clue. Family: Treasure Trails. Every number below is also in `data.ts` with its source. Tagged `Unfinished`: no
recording of the fight exists, so its timings are UNVERIFIED (6).

Sources: **W** the OSRS wiki ("The Mimic" oldid 15308038, "The Mimic/Strategies" 15403320, "Third Age Warrior"
15200126, "Third Age Ranger" 15200128, "Third Age Mage" 15200127), **C** the cache (OpenRS2 `DEFAULT_CACHE_ID`: npc /
seq / spotanim defs incl. npc ops, region 10819 collision). No recording of the fight: the replay index has no
event by npcs 7979 / 8633 / 8635-8637, no seq 8306-8310 and no projectile 1670-1673; the clue and trail
recordings (`replays/community/clues/OSRS-Clues-*`, `OSRS-TrailCabbageMage-403`) hold only the Mimic kill count
varps sent at login (tick 0). A grep of every transcript for the npc ids and "mimic" did not finish on the
recordings drive. UNVERIFIED = no source settles it.

## 1. Ids (C)

| What | Id | Notes |
|---|---|---|
| The Mimic | 8633 | "The Mimic", op Attack, size 5, combat 186, stats att 185 / def 120 / str 120 / hp 230 / rng 1 / mag 60, scale 120 |
| Mimic casket form | 7979 | same model, size, stand / walk and stats; op 1 "Challenge", no Attack. The fight opens on it |
| Third Age Warrior / Ranger / Mage | 8635 / 8636 / 8637 | 1x1, stand / walk 808 / 819 (warrior, ranger), 813 / 1205 (mage) |
| Seqs | 8307 stand (60 cycles), 8306 walk, 8308 melee (60), 8309 candy throw (120), 8310 death (120) | all on framemap 724 |
| Candy projectiles | 1670 purple, 1671 green, 1672 red, 1673 blue | gameval TRAIL_MIMIC_SWEET_* |
| Candy bursts on the tile | 1674 purple, 1675 green, 1676 red, 1677 blue | gameval TRAIL_MIMIC_EXPLOSION_* |

Lobby: 8633 on stand 8307 has a posed extent of radius 371.9, top 525.9 (scratch `standingExtent`, stand seq only);
with the showcase seqs 8308 / 8309 it reaches radius 481.8, top 823.1.

## 2. The room (C)

Region 10819 plane 1 is the only walkable floor: x 2713-2726, y 4314-4323 (14 x 10 tiles); plane 0 is solid there.
The sim draws and stands everything on plane 1. His start (SW 2717,4319, against the north wall) and the player's
(2719,4315, three tiles south of him) are UNVERIFIED.

## 3. Stats (W, C)

Hitpoints 230, Attack 185, Strength 120, Defence 120, Magic 60, Ranged 1. Aggressive: melee attack +135, strength
+48, magic attack +180. Defence: stab +160, slash +165, crush +150, magic +30, ranged +145. Immune to poison and
venom (W infobox). Max hit 23, attack style "Crush, Magic", attack speed 3 ticks (W). Ice spells and Entangle hold
him (W Strategies): `freezable: true`.

Minions (W): 40 hitpoints each; Warrior combat 83, slash, max 18, speed 5; Ranger combat 76, ranged, max 12,
speed 4; Mage combat 83, magic, max 16, speed 4 (stats and bonuses in `data.ts`).

## 4. Mechanics

- Challenge (C): the fight opens on the casket 7979, which has only the Challenge op. Challenge walks the player
  beside it and turns the same npc (index, hp kept) into 8633, which then attacks. UNVERIFIED: the change on the
  tick the player arrives. The practice entry "Start the fight" wakes it at once.
- Melee (W "if you are standing beside it"): seq 8308, crush, max 23, lands on the swing tick, Protect from Melee
  blocks it.
- Candy throw (W): six candies, three purple and one red, green and blue; red, green and blue bring the Third Age
  Warrior, Ranger and Mage; standing where one lands costs "about 10". Seq 8309. UNVERIFIED in the sim: the six
  tiles are the player's tile, then east, west, north, south and north-east of it (purple on the first three, red /
  green / blue on the last three); a colour whose minion is still alive is thrown purple; a purple candy hits 8-12
  if the player is within one tile of where it lands (so a player who does not move takes all three); the flight is
  start 30, end 30 + 40 per tile of distance from his footprint, heights 160 -> 0, slope 32, progress 5, landing
  ceil(end / 30) ticks after the throw; a minion candy off the floor brings nothing.
- Stomp (W): he sometimes steps one tile onto you, and every tick you stand under him hurts 1-1-1-2-2-2-3-... up to
  6; stepping out resets it. The sim steps him with `stepToward` (so a freeze stops it).
- Turn order (UNVERIFIED): beside the player he picks melee 2, candy 2, stomp 1; out of reach he walks in and
  throws candy. Under him counts as beside.
- Minions (W): one of each at a time; killing one gains nothing, it comes back with the next throw; they do not
  have to die. They vanish when he dies (UNVERIFIED: a tick later).

## 5. Timings

| What | Value | Source |
|---|---|---|
| His attack speed | 3 ticks | W |
| First attack | 2 ticks after the Challenge | UNVERIFIED |
| Candy landing | ceil((30 + 40 x distance) / 30) ticks | UNVERIFIED |
| Warrior / Ranger / Mage speed | 5 / 4 / 4 | W |
| Minion first attack | a tick after it lands | UNVERIFIED |
| Ranger / Mage range | 8 tiles | UNVERIFIED |
| Arrow (1574) | start 10, end 10 + 25 a tile, heights 144 -> 120, lands ceil(end / 30) | UNVERIFIED |
| Mage hit | floor(distance / 2) ticks after the cast, at least 1, no projectile | UNVERIFIED |
| Minion attack seqs | 390 slash, 426 bow, 711 cast; death 836 | UNVERIFIED |
| His removal | 4 ticks after death (death seq 120 cycles, C) | UNVERIFIED |

## 6. UNVERIFIED

Every timing and tile not marked W or C above: his and the player's start tiles, the first attack, the turn
weights beside you (including how often he stomps), the candy tiles, damage reach, flight and landing tick, the
minion attack seqs, ranges, first attacks, projectiles (the Mage has none in the sim) and death times, and his
removal time, and the tick the casket wakes after Challenge. No sounds are sent (none known). A recording of one
official-world kill (Challenge to death, with sweets thrown near and far) settles all of it.

## 7. Needs from the engine

None. The casket form and its Challenge op use `onOp` + `transformNpc`.
