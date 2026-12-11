# Kraken

The Kraken's boss room in Kraken Cove, a Slayer boss (Cave kraken task). Code: `src/content/kraken/` (`data.ts`
numbers, `fight.ts`, `kraken.test.ts`). One kill: the respawn (10 - 14 ticks [W infobox]) and the private-instance
kill streaks of the stamina Combat Achievements are out of scope.

Sources:
- [R] the one recorded kill: `replays/community/agility/Other/OSRS-Agility-Other-20260420T1207-rev237-Leagues`
  (rev 237, a Leagues world; the Kraken part is ticks 11206..11304). The recorder enters on (2280, 10022), throws a
  fishing explosive from (2278, 10024) and fights from (2280, 10031). Leagues boosts (multi-target hits, regen,
  very high defence) make its damage numbers useless; ids, tiles, ticks, seqs, flights and sounds are taken from it.
  The same file holds a second spawn of the room (entered, left, no fight) with the same five spawn tiles.
- How the recordings were searched: every transcript of the corpus (3238 files) grepped for npc lines naming ids
  494 / 496 / 5534 / 5535 (both `name (id)` and bare id forms) or a name holding "kraken" / "Enormous tentacle";
  the hits were narrowed to the boss forms (`slayer_kraken_boss*`, pets and sailing krakens dropped), leaving this
  file only. The old sqlite index has no add / transform rows for the four ids.
- The wiki as fetched 2026-12-11: Kraken oldid 15429704, Kraken/Strategies 15414031, Enormous_Tentacle 15368757,
  Fishing_explosive.
- The cache (`DEFAULT_CACHE_ID`): npc defs 494 / 496 / 5534 / 5535, seq framemaps, the collision of region 9116
  plane 0 [MAP].

## 1. Room

- Region 9116 (35 << 8 | 156), plane 0. A square pool of water (x 2273..2289, y 10032..10042, unwalkable) ringed by
  a walkway; the bridge into the room is two walkways, x 2277..2278 and 2282..2283, over y 10023..10029, joined at
  y 10022 and by the row x 2276..2284 at y 10030 [MAP]. The test carries the mask (`kraken.test.ts` MASK), with the
  water blocking walking but not sight.
- Spawns (SW tiles, facing south) [R add lines, both spawns]: the big whirlpool at (2278, 10034) (the wiki's map pin is
  two tiles north); the four small whirlpools at (-3, +4), (+6, +4), (-3, 0), (+6, 0) from it: (2275, 10038),
  (2284, 10038), (2275, 10034), (2284, 10034), all on the water.
- Player start: the south end of the bridge (2280, 10022) [R]. Practice "To the end of the bridge" puts the player on
  (2280, 10030), where a 7+ range weapon reaches the back whirlpools [W Kraken/Strategies, Releasing].

## 2. Npcs

| Form | Id | Size | Stand | Ops | Level | Source |
|---|---|---|---|---|---|---|
| Whirlpool (big) | 496 | 5 | 6737 | Disturb (op 2) | - | CACHE, W infobox 5x5 |
| Kraken | 494 | 4 | 3989 | Attack (op 2) | 291 | CACHE, W infobox 4x4 |
| Whirlpool (small) | 5534 | 2 | 6737 | Disturb (op 2) | - | CACHE |
| Enormous Tentacle | 5535 | 2 | 3617 | Attack (op 2) | 112 | CACHE, W 2x2, R |

- Each whirlpool is transformed into its woken form in place, same npc index and tile [R `[transformation]`]
  (`ctx.transformNpc`: hp and the player's interaction stay).
- Stats [W infoboxes]: the Kraken 255 hitpoints, every other level 1, no attack bonuses, defence +0 melee, +130
  magic, +300 ranged. Tentacle 120 hitpoints, Ranged 150, the rest 1, +40 magic damage, defence -15 magic, +270
  ranged. The cache disagrees on levels (494: Defence 150, Magic 390; 5535: Ranged 60, Magic 30); the sim keeps the
  wiki's (its Ranged 1 fits the wiki's "very poor accuracy").
- Seqs [CACHE, R]: the Kraken (the sea troll queen's skeleton, framemap 666): 3989 stand, 7135 arise, 3992 spellcast
  = its attack, 3990 defend on the player's hits, 3993 death. Tentacle (framemap 416): 3617 stand, 3860 spawn, 3618
  attack, 3620 death; no block seq when hit (none in about 30 recorded hits). Whirlpools 6737.
- Freeze immune (`freezable: false`), all forms, UNVERIFIED for the whirlpools.

## 3. Waking

- A whirlpool's only op is "Disturb", the attack op. The sim wakes a small whirlpool on the tick the player's attack
  on it fires (`onPlayerAttack`); the attack lands on the tentacle that surfaced, and the player keeps attacking it.
- The big whirlpool gives "There was no response." while any small one is still dormant [W Kraken, Strategies]; the
  sim says it on the click and drops the click (`onPacket`). Once none is dormant - dead tentacles count as gone, so
  "Unnecessary Optimisation" (kill all four, then the Kraken [W Combat Achievements]) works - the attack wakes the
  Kraken: form 494, seq 7135, boss bar on.
- Surfacing [R]: a tentacle plays 3860 with area sound 985 (range 5) at its tile, the Kraken 7135 with area sound 857
  (range 5). First attack: tentacles 1 tick after surfacing (11225 -> 11226), the Kraken 3 (11227 -> 11230).
- Fishing explosive [W Kraken, 14 July 2021 update; R]: item 6664, given into a free inventory slot at the start
  (Start option "Fishing explosive", the default; "Whirlpools" gives none). Used on the big whirlpool (`onPacket` on
  `useonnpc`) within 10 tiles (edge distance) with line of sight: it is used up, the player plays 385 with spot 50
  (height 96), "You throw the fishing explosive into the whirlpool..." and the vial 49 flies (cycles 28..396, angle
  50, progress 32, heights 163 -> 0) with synth 2379 at delay 396; the four tentacles surface 16 ticks after the throw
  and the Kraken 18 [R: used on 11208 from 10 tiles, thrown 11209, tentacles 11225, Kraken 11227]. Out of reach: "I
  can't reach that!"; on a small whirlpool, a woken form or a second time: "Nothing interesting happens." and it is
  kept. The practice action "Use a fishing explosive" raises all five at once with no item.

## 4. Attacks

- Both attack every 4 ticks [W infoboxes, R] at the player anywhere within 20 tiles with line of sight (UNVERIFIED
  range; the room is smaller).
- Typeless "magical ranged" [W Kraken/Strategies, Attack styles]: protection prayers do nothing; accuracy is the npc's
  Ranged against the player's magic defence. Kraken max 28, "fairly inaccurate" (Ranged 1); tentacle max 2,
  "relatively accurate" (Ranged 150). The sim rolls `style: 'ranged'` with `defenceStyle: 'magic'` and
  `blockedByPrayer: false`.
- Projectiles [R, 42 flights]: the Kraken 156 (Fire Wave's), the tentacles 162 (Water Wave's); launch cycle 41, end
  41 + 5 + 5 per tile of edge distance (Kraken at 3: 61, tentacles at 4: 66, at 7: 81), heights 163 -> 146, slope 15,
  progress 11. The Kraken sends area sound 213 (range 10) at its tile on each attack; the tentacles none.
- When the damage lands [R; W Kraken/Strategies "damage will be inflicted before the projectile reaches the player"]:
  an accurate roll splats on the attack tick itself, with area sound 214 (range 3, delay = flight end) at the
  player (7 of 7 accurate rolls). A miss sends splash 85 on the player (height 124, delay = flight end) and area sound
  227 at the attack tick, and its 0 shows on attack + floor(end / 30) (every recorded miss: ends 61..81 -> +2). The
  sim rolls on the attack tick with the miss splat hidden and queues the 0 for the miss tick.
- Synths [R]: 859 when the Kraken is hit, 987 when a tentacle is, 858 / 982 on their deaths.

## 5. Damage on the Kraken

- Ranged [W Kraken/Strategies, Mod Ash 2023-09-06 reference]: a roll of 0 stays 0, else divided by 7 with a floor of
  1; accuracy is not affected (`rangedOnKraken`, `modifyIncoming`).
- Melee: "You can't attack it properly like that." and no damage [W Kraken, R]; the water keeps melee out of reach.
- Tentacles take every style in full (the wiki names no reduction).

## 6. Death, options, practice, setups

- Death [R]: the Kraken plays 3993 and is removed 4 ticks later (11300 -> 11304), which wins the run; a tentacle plays
  3620 and goes 2 ticks later (11252 -> 11254, 11258 -> 11260). Live tentacles keep attacking after the Kraken dies
  [W Kraken/Strategies, Tips].
- Options: the setup options plus Start (Fishing explosive carried, the default / Whirlpools).
- Practice: Back to the start, To the end of the bridge, Use a fishing explosive, Kill the four tentacles, Heal the
  Kraken.
- Presets: the wiki magic table's first items (ancestral, occult, imbued god cape, confliction gauntlets, avernic
  treads, magus ring, Rada's blessing 4) with Tumeken's shadow, and the same with the Sanguinesti staff the Tips
  section suggests for long trips. Slayer helmet left out (off task), teleports are food, and the last slot is
  left free for the fishing explosive.
- Boss select: lobby npc 494 (4x4), showcase seqs 3992 (spellcast) and 7135 (arise), both of its stand seq's
  framemap 666.
- Combat Achievements [W]: Krakan't Hurt Me, Kraken Adept, Unnecessary Optimisation, Ten-tacles, One Hundred
  Tentacles; none are wired up (the kill streaks need respawns).
- Test: `kraken.test.ts` "the recorded kill, tick by tick" drives the recorded explosive use, tiles and kill ticks and
  checks surfacing ticks, every attack tick of all five npcs, the flight ends and the despawn ticks.

## 7. UNVERIFIED

- Waking by Disturb (no recording disturbs a whirlpool; the one kill is an explosive start): woken on the attack tick
  rather than the click, the first attacks taken to be the explosive start's +1 / +3, "There was no response." on the
  click. A recording that disturbs the whirlpools one by one settles it.
- Accuracy and damage: the one kill is a Leagues fight (the Kraken missed every roll). An official-world kill
  settles hit rates.
- A miss's 0 for flights longer than 81 cycles (floor(end / 30) is the rule that fits 61..81); a kill fought from
  the south end of the bridge settles it.
- The 20-tile attack range and the explosive's reach past 10 tiles (the game walks closer; the sim refuses).
- The out-of-combat reset (both forms going back under when left alone): the wiki gives no rule and the sim's forms
  attack whenever the player is in the room, so it never comes up in a run; not modelled.
- After a fishing explosive the player does not start attacking the Kraken by themselves [W Kraken/Strategies:
  "the player will automatically attack the Kraken when vulnerable"]: the encounter API has no call that starts a
  player attack.

## 8. Needs from the engine

- A call that starts the player's attack on an npc (the auto-attack after a fishing explosive). Minor: one click
  does the same.
- Walk into an item use's range for an npc no tile touches (the explosive from farther than 10 tiles): the sim
  answers "I can't reach that!" instead.
