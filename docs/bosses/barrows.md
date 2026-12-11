# Barrows brothers

One brother per run, fought in his crypt under the Barrows mounds; a chooser before the setup picks which (keys 1-6:
Ahrim, Dharok, Guthan, Karil, Torag, Verac). Code: `src/content/barrows/` (`data.ts` numbers, `fight.ts`,
`barrows.test.ts`). Sources: the cache (npc defs, seqs, region 14231 map and locs), the OSRS wiki as fetched 2026-12-10
(Ahrim_the_Blighted 15199256, Dharok_the_Wretched 15412014, Guthan_the_Infested 15412012, Karil_the_Tainted 15317918,
Torag_the_Corrupted 15412013, Verac_the_Defiled 15345458, Barrows/Strategies), and eight recordings:
`replays/bosses/OSRS-Barrows` (rev 239) and `replays/community/bosses/OSRS-Barrows-{86,1885}-rev227-LeaguesV`,
`OSRS-Barrows-{1107,1133,4055,4057,4058}-rev237-LeaguesVI`, read from their transcripts with a parser (counts below are
over all eight unless a revision is named). The Leagues players have boosted defence and relics, so recorded damage is
not used for max hits; timings, ids, effect rules and level changes are.

## 1. Crypts

- All six crypts are region 14231 (55 << 8 | 151), plane 3. The fight draws plane 3 only.
- Per crypt (`BROTHER[b]` in data.ts): the search tile (the player's tile when the brother appears, most recorded), the
  rise tile (the most recorded spawn tile inside the floor), the sarcophagus footprint and the floor box (the map dump's
  open tiles; the tiles with wall flags around them are walkable too, the tests use the box).

| Brother | sarcophagus loc | footprint x / y | search tile | rise tile | floor x / y |
|---|---|---|---|---|---|
| Ahrim | 20770 | 3555-3556 / 9698-9700 | 3556, 9701 | 3555, 9701 | 3552-3559 / 9697-9702 |
| Dharok | 20720 | 3554-3556 / 9714-9715 | 3556, 9716 | 3556, 9717 | 3551-3558 / 9712-9717 |
| Guthan | 20722 | 3538-3540 / 9703-9704 | 3537, 9704 | 3536, 9704 | 3535-3543 / 9701-9706 |
| Karil | 20771 | 3550-3551 / 9682-9684 | 3549, 9684 | 3550, 9686 | 3547-3554 / 9681-9686 |
| Torag | 20721 | 3569-3570 / 9685-9687 | 3569, 9684 | 3568, 9684 | 3566-3573 / 9684-9688 |
| Verac | 20772 | 3573-3574 / 9705-9707 | 3575, 9706 | 3575, 9705 | 3570-3577 / 9704-9708 |

- The real rise tile is random near the player (Dharok rose on 12+ different tiles); the sim uses the most recorded one.
- Each brother says "You dare disturb my rest!" when he rises (every crypt spawn) and faces south (spawnangle).
- Crypt prayer drain [Barrows/Strategies; REC]: "Your prayers have been drained!" every 30 ticks (30-tick gaps between the
  messages in every file), 8 points plus one per brother already killed (drops of 8..14 recorded). Options: Crypt prayer
  drain (on), Brothers killed (0-5). Ghommal's hilt 2 nullifying it is not modelled.

## 2. Npcs

| Brother | id | level | att / str / def / rng / mag (hp 100) | style | speed | max hit | stand / walk | attack | block |
|---|---|---|---|---|---|---|---|---|---|
| Ahrim | 1672 | 98 | 1 / 1 / 100 / 1 / 100 | magic | 6 | 20 | 813 / 1205 | 1167 (+ 1163/1164/1165) | 2079 |
| Dharok | 1673 | 115 | 100 / 100 / 100 / 1 / 1 | slash | 7 | 29 (57 at 1 hp) | 2065 / 2064 | 2067 | 424 |
| Guthan | 1674 | 115 | 100 / 100 / 100 / 1 / 1 | crush | 5 | 24 | 813 / 1205 | 2080 | 430 |
| Karil | 1675 | 98 | 1 / 1 / 100 / 100 / 1 | ranged | 4 | 20 | 808 / 819 | 2075 | 424 |
| Torag | 1676 | 115 | 100 / 100 / 100 / 1 / 1 | crush, 2 hits | 5 | 23 | 808 / 819 | 2068 | 424 |
| Verac | 1677 | 115 | 100 / 100 / 100 / 1 / 1 | stab | 5 | 23 (15 prayed) | 2061 / 2060 | 2062 | 2063 |

- Levels and seqs: cache npc defs; attack and block seqs: every recorded attack / block. Size 1 each.
- Bonuses are the wiki infoboxes' (data.ts lists them). Every brother is Spectral with a 50% weakness to wind spells
  (wiki, 29 May 2024) and not poison or venom immune: those are `npcstats.ts` rows the integrator adds.
- Attack speeds match the recorded gaps between attack seqs: Ahrim 6 (382 gaps), Dharok 7 (330), Guthan 5 (398), Karil 4
  (489), Torag 5 (313), Verac 5 (393).
- First attack 3 ticks after he appears (233 / 130 / 142 / 128 / 147 / 146 of the first attacks of Dharok / Guthan /
  Karil / Torag / Verac / Ahrim).
- Death: seq 836, removed 2 ticks later (530 of 559 deaths; the rest ended with the player teleporting out).

## 3. Attacks and timings

- Melee brothers attack from a side tile; the hit lands on the attack tick (Dharok 469, Guthan 481, Torag 743, Verac 494
  splats on the attack tick vs a few dozen one tick later from other sources).
- Torag hits twice on one tick since 6 August 2025 [W]: two splats on 292 of 293 rev 237 / 239 attacks, one on rev 227.
- Karil: seq 2075, bolt projectile 27 (start 41, end 46 + 5 per tile, heights 155 -> 146, slope 5, progress 11); splat
  1 + floor((3 + d) / 6) ticks later (d 1-2: +1 in 510, d 3: +2 in 29 of 34). Area sound 2695, range 5, at his tile on
  the attack tick, no delay (835 of 844 attacks, 581 of 581 aimed at the recorder).
- Ahrim's Fire Wave: seq 1167, cast spotanim 155 (height 92) and area sound 162 on him, projectile 156 (start 51, end 46 +
  10 per tile, heights 172 -> 124, slope 16, progress 64); impact 157 (height 124) with area sound 163, or splash 85 with
  227, sent on the cast tick delayed to the flight end; splat 1 + floor((1 + d) / 3) ticks later (d 1: +1 in 100 of 111,
  d 2: +2 in 109 of 134).
- Ahrim's stat spells: Confuse 1163 (cast 102, travel 103, impact 104, sounds 119 / 121), Weaken 1164 (105 / 106 / 107,
  sounds 3011 / 3010), Curse 1165 (108 / 109 / 110, sounds 127 / 126); same flight as the wave, no damage. The impact
  sounds 121 and 126 wait for the flight end; Weaken's 3010 (range 10, at the target) is sent with no delay (4 of 4
  landed Weakens on the recorder). 178 of 786 casts were stat spells, about a third each. A landed one lowers Attack / Strength / Defence by floor(level * 5 / 100) + 1 on
  the cast tick (99 -> 94, 80 -> 75, 66 -> 62, 84 -> 79, 70 -> 66, 75 -> 71) with "You feel confused." (Confuse) or "You
  feel weakened." (Weaken and Curse); 38 of 107 casts with an impact or splash gfx landed.
- A stat spell lowers only a stat at or above its base level (base = the level of the stat's experience in the file's
  first stat update): over all eight recordings, 37 of 37 casts (impact or splash gfx on the recorder) on a stat below
  its base splashed, and 37 of 64 on a stat at or above base landed (e.g. `replays/community/bosses/OSRS-Barrows-4057-rev237-LeaguesVI`:
  Attack base 80, lowered to 75 at t1998, every cast while it read 76-79 splashed until it was back to 80). An
  official-world session with Barrows runs, `replays/community/agility/SeersVillage/OSRS-Agility-SeersVillage-20261109T0903-rev242`
  (t~33000, unboosted), agrees: 11 of 11 below base splashed, 3 of 3 at base landed. The sim splashes below base and
  lands 4 casts in 7 at or above it.
- Melee attack synths: Dharok 1319, Guthan 1325, Torag 1330, Verac 1333 (on 55-75% of the attacks; the sim plays one on
  every attack).
- The protection prayer and the roll are read on the attack tick for every brother: the set effects that need an accurate
  roll (and Ahrim's impact or splash gfx) are sent on the attack tick, before the projectile lands.

## 4. Set effects

| Brother | effect | rule | recorded |
|---|---|---|---|
| Dharok | Wretched Strength | max x (1 + missing hp / 100): 29 at full, 57 at 1 [W] | no gfx |
| Guthan | Infestation | 1 in 4 damaging hits heal him by the damage; Protect from Melee stops it [W] | gfx 398 on the player and a heal splat on him, only on unprayed hits (4 of 262) |
| Karil | Tainted Shot | 1 in 4 accurate rolls lower Agility by 20% [W]; prayer does not stop it | gfx 401 (height 92) and the Agility drop on the attack tick, 50 of 448 prayed and 21 of 285 unprayed attacks; 68 -> 55, 99 -> 80, 55 -> 44 = floor(level / 5) |
| Ahrim | Blighted Aura | 1 in 5 accurate rolls lower Strength by 5 [W] | gfx 400 (height 92) and Strength -5 on the attack tick, 46 of 395 attacks under Protect from Magic |
| Torag | Corruption | 1 in 4 accurate rolls drain run energy [W]; prayer does not stop it | gfx 399 (height 92) on the attack tick, 9 of 382 prayed; energy 10000 -> 9521 then +21 the next tick, also 9815 -> 9336 and 9710 -> 9231: a flat 500 units (5 energy), not the wiki's 20% of the current energy |
| Verac | Defiler | 1 in 4 attacks ignore armour and protection prayers, 15 max under Protect from Melee [W] | no gfx (wiki trivia); 78 of 325 attacks under Protect from Melee did damage, all <= 15 |

The sim rolls Karil's, Ahrim's and Torag's effect from the engine's accuracy roll on the attack tick (a protected hit
still rolls, with 0 damage), Guthan's from a damaging roll, and Verac's before the attack (an always-hit with 0-15 under
prayer). The Set effects option turns all of them off (Dharok's max stays 29).

Each drain changes the player's level or energy on the attack tick (`setPlayerSkill` / `drainRunEnergy`; levels come
back 1 every 100 ticks as in the game). Ahrim's aura and Karil's shot lower the current level again even when it is
already below base (Strength 62 -> 40 with base 84 in `OSRS-Barrows-4057-rev237-LeaguesVI`; Agility 68 -> 55 -> 44).

## 5. UNVERIFIED

- Torag's two hits are two independent rolls, max 11 and 12 (wiki, Torag's hammers: "two independently rolled hits",
  the combined max split rounded down and up; Torag the Corrupted: he matches the hammers). The one unprayed damaging
  recorded pair (4 and 4, `replays/community/bosses/OSRS-Barrows-4057-rev237-LeaguesVI` t3076) fits it. Unverified:
  which max comes first, and that his effect follows the first hit's roll.
- Ahrim's spell choice rule (the sim: a stat spell 1 cast in 4, then each of the three equally) and whether a stat spell
  on a stat at or above base lands by a magic accuracy roll rather than the sim's flat 4 in 7 (37 of 64 recorded; the
  Leagues recorders' boosted defence keeps their rolls from testing an accuracy model; the one official-world session
  above has only 3 eligible casts; more unboosted Ahrim kills at known magic defence would settle it).
- Whether a Defiler hit through Protect from Melee can be 0: 76 of 330 prayed Verac attacks did 1-15 (23%), the
  zeroes cannot be told from blocked plain hits. The sim rolls 0-15.
- Karil's and Ahrim's attack ranges (7 and 10 tiles): recorded shots reach 7 (Karil) and 8 (Ahrim) tiles, most within 1-3.
- The first crypt prayer drain's tick after entering (the sim: 30 ticks in).
- The rise tile is the most recorded one, not the game's random pick.

## 6. Needs from the engine

Nothing open: the skill and run energy drains use `setPlayerSkill` and `drainRunEnergy` (`docs/engine.md` 17).
