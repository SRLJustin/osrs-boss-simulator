# Crazy archaeologist

Bellock, the Wilderness boss in the Ruins (west) south of the Forgotten Cemetery, level 22-25 Wilderness. Code:
`src/content/crazy-archaeologist/` (`data.ts` numbers, `fight.ts`, `index.ts`, `crazy-archaeologist.test.ts`). Tagged
`Unfinished`: no recording of this boss exists, so every timing below is UNVERIFIED.

Sources: the OSRS wiki (Crazy_archaeologist oldid 15374897, Crazy_archaeologist/Strategies oldid 15407956,
Transcript:Crazy_archaeologist oldid 15284214; cited [W]), the default cache (npc def, seqs, spotanims, map collision of
regions 11833 / 11834; [CACHE], [MAP]) and, where this boss has no number at all, the Deranged archaeologist's recording
`replays/bosses/OSRS-DerangedArcheo` ([DA]: the same book_chuck seq 3353 and the same book spotanims 1259 / 1260;
`docs/bosses/deranged-archaeologist.md`).

## 1. Arena

- Regions 11833 (46 << 8 | 57) and 11834 to its north, plane 0, both drawn. The ruins are low walls over open ground
  (collision dump: wall flags over x 2952..3005, y 3680..3710, few full blocks).
- Spawn: the wiki map pin is (2977, 3704); other bosses' wiki pins sat 2 tiles north of their recorded spawns, so the sim
  uses (2977, 3702), facing east. UNVERIFIED. In game he wanders between levels 22 and 25 [W Strategies]; the sim keeps
  him at the spawn until he chases you.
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
- Seqs: stand 3846, walk 819 [CACHE def]; 3353 (book_chuck) on throws and the special; melee 422 (human unarmed
  punch), defend 425, death 836 - every seq is on the def's skeleton (framemap 0, [CACHE]); which he plays for melee,
  block and death is UNVERIFIED.
- Spotanims [CACHE]: 1259 the thrown book, 1260 the special's book (the same model 14307 recoloured), 157 the
  explosion on each landing tile, 305 the book hitting the player (as [DA]).
- Sounds: 2708 on a throw, 360 an impact, borrowed from [DA]. UNVERIFIED.

## 3. Attacks

- One attack every 3 ticks [W attack speed]. He is aggressive [W]; the sim's first attack is on tick 1. UNVERIFIED.
- Ranged book: max 14 [W], Protect from Missiles blocks it [W]. Flight UNVERIFIED: launch cycle 40, end 65 + 5 per tile,
  heights 168 -> 120, slope 7, progress 32; the hit lands ceil(end / 30) ticks after the throw (3 ticks at 1..5
  tiles, 4 at 6..10). [DA] flies the same book 41 -> 46 + 5 per tile and lands it 1 + floor((3 + d) / 6) ticks later;
  a recording of this boss may well show the same.
- Melee: only when the player is next to him [W], crush, max 14, Protect from Melee blocks it [W]. The sim punches on
  every attack from a side tile with no wall between (never diagonal) and then never throws or casts the special.
  UNVERIFIED.
- Range 10 with line of sight; out of it he walks to you. UNVERIFIED.
- Shouts on every standard attack, one of six at random [W Transcript]: "You belong in a museum!", "I'm Bellock -
  respect me!", "Get off my site!", "These ruins are mine!", "Taste my knowledge!", "No-one messes with Bellock's dig!".
  "Ow!" as he dies [W Transcript].

## 4. Rain of knowledge!

- He shouts "Rain of knowledge!" and throws three books that explode in a 3x3 area; one of them then splits into two
  more books that explode nearby after a delay [W Fight overview, Strategies]. Max 24 [W infobox].
- The sim (all UNVERIFIED): books 1260 launched at cycle 41 and landing at 120 whatever the distance (= [DA]'s first
  book), heights 168 -> 0, slope 28, progress 32; one on the player's tile, two on side neighbours making an L (one of
  four turns). All three explode 4 ticks after the shout (map anim 157, height 124). Each book whose 3x3 holds the
  player hits 0..24, through prayer; standing still under all three takes three hits.
- On that tick the centre book splits into two more (cycles 0 -> 120 / 122, heights 10 -> 10, from the centre tile)
  landing within 2 tiles of it, never on it, that explode 4 ticks later (as [DA]).
- Chance: 1 in 3 of the attacks he does not melee, no cooldown. UNVERIFIED ([W]: "periodically").

## 5. Death

- Death seq 836 and "Ow!"; gone 2 ticks later (as [DA]) and the fight is won. Respawn 15 ticks [W] (not simulated).

## 6. Combat achievements [W]

Crazy Archaeologist Champion / Adept (10 / 25 kills), I'd Rather Not Learn (kill without being hit by Rain of
knowledge), Mage of the Ruins (kill with only magical attacks). Not wired into the sim's achievement list yet.

## 7. Presets

Magic under Protect from Missiles is the wiki's advice (his Magic level is 1): Trident of the swamp with cheap gear,
Eye of Ayak with Elidinis' ward, and a rune crossbow in black d'hide (a popular rune crossbow source for ironmen [W]).

## 8. UNVERIFIED

- Every timing: first attack, book flight and hit delay, special flight, explosion tick and height, split delay.
- Special: book placement (L on and next to the player), damage per book (0..24 each over its 3x3), which book splits,
  where the split lands, the 1 in 3 chance and no cooldown.
- Melee seq 422, defend 425, death 836, melee rule (always from a side tile, never diagonal), range 10.
- Sounds 2708 / 360 and the impact spotanim 305 (from [DA]).
- Spawn (2977, 3702), facing, player start, the special's landing box.

## 9. Needs from the engine

None for the fight as built. A wandering boss (his walk between levels 22 and 25) is not modelled.
