# Crazy archaeologist

Bellock, the Wilderness boss in the Ruins (west) south of the Forgotten Cemetery, level 22-25 Wilderness. Code:
`src/content/crazy-archaeologist/` (`data.ts` numbers, `fight.ts`, `index.ts`, `achievements.ts`, tests
`crazy-archaeologist.test.ts`, `achievements.test.ts`).

Sources:
- [R] `replays/community/slayer/OSRS-SpiritualMage-1463-rev224` (official world, rev 224), the only recording that
  shows him: he wanders t763..t792, another player kills him at t1763, he respawns and throws twice at that player at
  t1783 / t1786. The recorder never fights him, so no damage or prayer numbers come from it.
- [W] the OSRS wiki (Crazy_archaeologist oldid 15374897, Crazy_archaeologist/Strategies oldid 15407956,
  Transcript:Crazy_archaeologist oldid 15284214). The wiki: "His special attack mechanic is similar to that of the
  Deranged archaeologist".
- [DA] the Deranged archaeologist's recordings (`docs/bosses/deranged-archaeologist.md`: 120 specials, 942 throws):
  the same book_chuck seq 3353, the same book spotanims 1259 / 1260 and, per [W], the same special. Used where [R]
  shows nothing.
- [CACHE] the default cache (npc def, seqs, spotanims), [MAP] collision of regions 11833 / 11834.

How the recordings were searched: every transcript under `replays/_transcripts/poh/` (3238 files) for "crazy
archaeologist", "crazy_archaeologist", "crazyarch" and "Bellock" (1965 hits, all but two only the kill-count varp /
combat task varbits at login), then those for an npc line `Crazy archaeologist (6618)`, a bare `id=crazy_archaeologist`
or the "Rain of knowledge!" shout: only [R] and the Deranged archaeologist's own file (its book spotanim name). The older
event index of every recording, by npc 6618 as an actor: [R] and one rev 224 recording where he only walks into view
and out again (t31115..31136, no attack).

## 1. Arena

- Regions 11833 (46 << 8 | 57) and 11834 to its north, plane 0, both drawn. The ruins are low walls over open ground
  (collision dump: wall flags over x 2952..3005, y 3680..3710, few full blocks).
- Spawn (2977, 3702): he threw from it on the tick he respawned [R t1783]. Between fights he wanders [R t763..t792:
  (2985, 3709) to (2971, 3703); W Strategies "wanders between levels 22 and 25"]; the sim starts him on the spawn, and
  he chases the player like any npc once out of range.
- The player starts on (2986, 3702), 9 tiles east in a clear line of sight, the side the Bandit Camp is on
  [W Location]. UNVERIFIED.
- Special books land only inside the box x 2950..3005, y 3680..3725, on tiles with no full block. UNVERIFIED.

## 2. Npc

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Crazy archaeologist | 6618 | 1 | 204 | 225 | 160 / 90 / 240 / 180 / 1 | 3 | 14 ranged, 14 crush, 24 special |

- Levels from the cache def = the wiki infobox. Bonuses [W]: attack +250, strength +25, ranged +75, ranged strength
  -15, magic +0; defence stab +5, slash +5, crush +30, magic +250, ranged +250 (all three classes). Def scale 140,
  standing extent radius 62, top 222 (SIM_NET dump with `standingExtent`).
- Seqs: stand 3846, walk 819 [CACHE def]; 3353 (book_chuck) on throws and the special; death 836 [R t1766]; melee 423
  and defend 425 as [DA] (the same human skeleton).
- Spotanims: 1259 the thrown book [R t1783], 1260 the special's book (cache name crazy_archaeologist_book_special),
  157 the explosion on each landing tile, height 75, delay 2 [R t1766], 305 the book hitting the player [DA].
- Sounds [R]: 2708 at him on each throw, range 8 (t1783, t1786); 360 at the player, range 1, delay = the book's end
  cycle; 360 at each explosion, range 5, delay 2 (t1766). Range 10 on the special's throw and the burst: [DA].

## 3. Attacks

- One attack every 3 ticks [W attack speed; R t1783 -> t1786]. He is aggressive [W] and threw on the tick he
  respawned [R t1783]: the sim's first attack is on tick 1.
- Ranged book: max 14 [W], Protect from Missiles blocks it [W]. Flight [R t1783, t1786]: launch cycle 41, end 71 at 5
  tiles = 46 + 5 per tile (the [DA] rule), slope 15, progress 11, heights 40 -> 36 in rev 224's quarter units (the
  sim uses [DA]'s exact 163 -> 146). The hit lands 1 + floor((3 + d) / 6) ticks after the throw and prayer counts at
  the throw [DA]; only a hit roll sends the impact spot and sound [DA].
- Melee: next to him (diagonals too) every attack that is not the special is a crush punch, max 14, Protect from Melee
  blocks it [W "only using Melee if the player is next to him"; DA 5 of 5, 3 diagonal]. He still casts the special
  from there [DA].
- Range 10 with line of sight; out of it he walks to you. UNVERIFIED ([R] threw from 5).
- Shouts on every standard attack, one of six at random [W Transcript]: "You belong in a museum!", "I'm Bellock -
  respect me!", "Get off my site!", "These ruins are mine!", "Taste my knowledge!", "No-one messes with Bellock's dig!".

## 4. Rain of knowledge!

- He shouts "Rain of knowledge!" and throws three books that explode in a 3x3 area; one of them then splits into two
  more books that explode nearby after a delay [W Fight overview, Strategies]. Max 24 [W infobox].
- As [DA] (same book, same attack per [W]): books launched at 41 / 43 / 45 and landing at 120 / 122 / 124 whatever
  the distance, slope 40, progress 11, heights 163 -> 10; the first on the player's tile at the throw, the other two
  in a square of 2, 3 or 4 tiles round it (weights 306 / 93 / 75), never the centre, never one tile twice. All three
  explode 4 ticks after the shout. The centre book then splits into two more (cycles 0 -> 120 / 122, heights 10 -> 10,
  from the centre tile, the same spread) that explode 4 ticks later.
- [R t1766]: two burst explosions 2 tiles apart, 157 at height 75, delay 2, with 360 range 5 - three ticks after his
  killing splat, so a split already in the air lands after he dies (the sim does the same).
- Each book whose 3x3 holds the tile the player ended the last tick on hits 0..24, through prayer.
- Cadence as [DA]: 1 in 3 per attack, never within 25 ticks of the last ([W] "periodically").

## 5. Death

- [R]: killing splat t1763, "Ow!" t1764, seq 836 t1766, gone t1768, back on his spawn 15 ticks later (t1783) = [W]
  respawn 15. The sim's death tick is the shout's (as [DA]): 836 two ticks later, gone four ticks after it, and the
  fight is won (no respawn).

## 6. Combat achievements [W]

All four, in `achievements.ts`: Crazy Archaeologist Champion / Adept (10 / 25 kills), I'd Rather Not Learn (no
Rain of knowledge! hit, a 0 included), Mage of the Ruins (only magic attacks). Registering them in
`src/content/achievements.ts` is the integrator's step.

## 7. Presets

Magic under Protect from Missiles is the wiki's advice (his Magic level is 1): Trident of the swamp with cheap gear,
Eye of Ayak with Elidinis' ward, and a rune crossbow in black d'hide (a popular rune crossbow source for ironmen [W]).

## 8. UNVERIFIED

What a recording of a fight against him (the recorder his target, a few specials) would settle:
- Damage per special book: 0..24 on every tile of the 3x3 ([DA] hits harder on the landing tile than next to it).
- Special book placement, launch cycles and cadence for this boss (taken from [DA]).
- Melee seq 423, defend 425, diagonal melee, the hit delay of the thrown book (taken from [DA]).
- Range 10; the player's start tile; the special's landing box.

## 9. Needs from the engine

None. His wandering between fights is not modelled (the fight starts with him on his spawn).
