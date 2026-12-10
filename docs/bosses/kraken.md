# Kraken

The Kraken's boss room in Kraken Cove, a Slayer boss (Cave kraken task). Code: `src/content/kraken/` (`data.ts`
numbers, `fight.ts`, `kraken.test.ts`). One kill: the respawn (10 - 14 ticks [W infobox]) and the private-instance
kill streaks of the stamina Combat Achievements are out of scope. Tagged Unfinished: no recording of the fight
exists, so every timing is UNVERIFIED (section 7).

Sources:
- The wiki as fetched 2026-12-11: Kraken oldid 15429704, Kraken/Strategies 15414031, Enormous_Tentacle 15368757.
- The cache (`DEFAULT_CACHE_ID`): npc defs 494 / 496 / 5534 / 5535, seq framemaps, spotanims 156 / 162 / 85, the
  collision of region 9116 plane 0 [MAP].
- No recording: no transcript under `replays/` names the Kraken, its tentacles or their npc ids.

## 1. Room

- Region 9116 (35 << 8 | 156), plane 0. A square pool of water (x 2273..2289, y 10032..10042, unwalkable) ringed by
  a walkway; the bridge into the room is two walkways, x 2277..2278 and 2282..2283, over y 10023..10029, joined at
  y 10022 and by the row x 2276..2284 at y 10030 [MAP]. The test carries the mask (`kraken.test.ts` MASK), with the
  water blocking walking but not sight.
- Spawns (SW tiles), UNVERIFIED: the big whirlpool at (2278, 10034); the wiki's map pin is (2278, 10036) [W Kraken,
  Location], two tiles north, as the wiki's Kree'arra pins sit two north of her recorded spawns. The four small whirlpools at (-3, +4),
  (+6, +4), (-3, 0), (+6, 0) from it: (2275, 10038), (2284, 10038), (2275, 10034), (2284, 10034), all on the water.
- Player start: the south end of the bridge (2280, 10022), UNVERIFIED. Practice "To the end of the bridge" puts the
  player on (2280, 10030), where a 7+ range weapon reaches the back whirlpools [W Kraken/Strategies, Releasing].

## 2. Npcs

| Form | Id | Size | Stand | Ops | Level | Source |
|---|---|---|---|---|---|---|
| Whirlpool (big) | 496 | 5 | 6737 | Disturb (op 2) | - | CACHE, W infobox 5x5 |
| Kraken | 494 | 4 | 3989 | Attack (op 2) | 291 | CACHE, W infobox 4x4 |
| Whirlpool (small) | 5534 | 2 | 6737 | Disturb (op 2) | - | CACHE |
| Enormous Tentacle | 5535 | 2 | 3617 | Attack (op 2) | 112 | CACHE, W 2x2 |

- Each whirlpool turns into its woken form in place (`ctx.transformNpc`): index, hp and the player's interaction
  stay. The big whirlpool keeps its SW tile when it shrinks to 4x4 (UNVERIFIED).
- Stats [W infoboxes]: the Kraken 255 hitpoints, every other level 1, no attack bonuses, defence +0 melee, +130
  magic, +300 ranged. Tentacle 120 hitpoints, Ranged 150, the rest 1, +40 magic damage, defence -15 magic, +270
  ranged. The cache disagrees on levels (494: Defence 150, Magic 390; 5535: Ranged 60, Magic 30); the sim keeps the
  wiki's (its Ranged 1 fits the wiki's "very poor accuracy").
- Seqs [CACHE]: the Kraken model is the sea troll queen's [W Kraken, Trivia] and so are its seqs (framemap 666):
  3989 stand, 7135 arise (100 cycles), 3992 spellcast, 3991 attack, 3990 defend, 3993 death. Tentacle (framemap
  416, the tentacle monster): 3617 stand, 3860 spawn, 3618 attack, 3619 block, 3620 death. Whirlpools 6737.
- Freeze immune (`freezable: false`), all forms, UNVERIFIED for the whirlpools.

## 3. Waking

- A whirlpool's only op is "Disturb", the attack op. The sim wakes a small whirlpool on the tick the player's attack
  on it fires (`onPlayerAttack`); the attack lands on the tentacle that surfaced, and the player keeps attacking it.
  UNVERIFIED: the game may wake it on the click once in reach.
- The big whirlpool gives "There was no response." while any small one is still dormant [W Kraken, Strategies]; the
  sim says it on the click and drops the click (`onPacket`). Once none is dormant - dead tentacles count as gone, so
  "Unnecessary Optimisation" (kill all four, then the Kraken [W Combat Achievements]) works - the attack wakes the
  Kraken: form 494, seq 7135, boss bar on.
- Fishing explosive [W Kraken, Strategies, 14 July 2021 update]: the Kraken and all four tentacles surface at once.
  In the sim: the Start option "Fishing explosive" (everything up on tick 0) and the practice action. The item itself
  is not modelled (no item row, no use-on-npc).
- A woken form first attacks 4 ticks after it woke (UNVERIFIED).

## 4. Attacks

- Both attack every 4 ticks [W infoboxes] at the player anywhere within 20 tiles with line of sight (UNVERIFIED
  range; the room is smaller).
- Typeless "magical ranged" [W Kraken/Strategies, Attack styles]: protection prayers do nothing; accuracy is the npc's
  Ranged against the player's magic defence. Kraken max 28, "fairly inaccurate" (Ranged 1); tentacle max 2,
  "relatively accurate" (Ranged 150). The sim rolls `style: 'magic'` with `accuracyStyles: ['ranged']`, which also
  takes the player's ranged defence (section 8).
- Projectiles: the Kraken's "resembles Fire Wave" = 156, the tentacles' "Water Wave" = 162 [W]. Splash 85 on the
  player when a Kraken attack misses, on the landing cycle (UNVERIFIED); nothing on a hit.
- Flight, UNVERIFIED: launch cycle 35, end 35 + 18 + 5 per tile of edge distance, heights 320 -> 112, slope 14,
  progress 96 (Kraken) / 64 (tentacle). Damage rolled on the attack tick, the hitsplat on attack + ceil(end / 30)
  (at least 1). The wiki says the damage comes before the projectile reaches the player [W Kraken/Strategies]; the
  sim lands it on the flight end.
- Attack seqs: tentacle 3618; the Kraken 3992 (spellcast) - UNVERIFIED which of 3992 / 3991 the game plays.

## 5. Damage on the Kraken

- Ranged [W Kraken/Strategies, Mod Ash 2023-09-06 reference]: a roll of 0 stays 0, else divided by 7 with a floor of
  1; accuracy is not affected (`rangedOnKraken`, `modifyIncoming`).
- Melee: "You can't attack it properly like that." and no damage [W Kraken]; the water keeps melee out of reach.
- Tentacles take every style in full (the wiki names no reduction).

## 6. Death, options, practice, setups

- Death: the Kraken plays 3993 and is removed 3 ticks later, which wins the run; a tentacle plays 3620 and goes 2
  ticks later (both UNVERIFIED). Live tentacles keep attacking after the Kraken dies [W Kraken/Strategies, Tips].
- Options: the setup options plus Start (Whirlpools / Fishing explosive).
- Practice: Back to the start, To the end of the bridge, Use a fishing explosive, Kill the four tentacles, Heal the
  Kraken.
- Presets: the wiki magic table's first items (ancestral, occult, imbued god cape, confliction gauntlets, avernic
  treads, magus ring, Rada's blessing 4) with Tumeken's shadow, and the same with the Sanguinesti staff the Tips
  section suggests for long trips. Slayer helmet left out (off task), the explosive and teleports are food.
- Boss select: lobby npc 494 (4x4), showcase seqs 3992 (spellcast) and 7135 (arise), both of its stand seq's
  framemap 666.
- Combat Achievements [W]: Krakan't Hurt Me, Kraken Adept, Unnecessary Optimisation, Ten-tacles, One Hundred
  Tentacles; none are wired up (the kill streaks need respawns).

## 7. UNVERIFIED

- Every timing: first attack 4 ticks after waking, flight cycles and heights, the land tick, despawn delays.
- Spawn tiles of the five whirlpools and the player start.
- Which Kraken seq is its attack (3992 / 3991), the death seqs, the splash gfx on a miss.
- Wake on the attack tick (not the click); "There was no response." on the click (not on arrival in reach).
- The 20-tile attack range.
- The out-of-combat reset (both forms going back under after a spell with no fighting) is not modelled.

## 8. Needs from the engine

- Magical ranged accuracy: an npc roll on its Ranged level and ranged attack bonus against the player's magic
  defence. `accuracyStyles: ['ranged']` uses the player's ranged defence too, so magic armour is safer here than in
  the game.
- Use an item on an npc (the fishing explosive on the big whirlpool) and an item row for it.
- A hit that lands before its projectile ends (the wiki's note on the Kraken's attacks), if a recording confirms it.
