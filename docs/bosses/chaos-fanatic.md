# Chaos Fanatic

Wilderness boss west of the Lava Maze (level 41-42 Wilderness). Code: `src/content/chaos-fanatic/` (`data.ts` numbers,
`fight.ts`, `index.ts`, `achievements.ts`, `chaos-fanatic.test.ts`). Tagged Unfinished: no recording of the fight
exists, so every timing below is UNVERIFIED. Sources: the OSRS wiki (Chaos_Fanatic oldid 15418708,
Chaos_Fanatic/Strategies oldid 15411795, Transcript:Chaos_Fanatic oldid 15284162; cited as W), the default cache
(npc def, seq / spotanim names, map collision of regions 11836 / 11835).

## 1. Arena

- Region 11836 (46 << 8 | 60), plane 0, and 11835 to the south (his spawn is 6 tiles from the region edge). Open
  ground with a few rocks round him (collision dump).
- Spawn (2979, 3846), UNVERIFIED: the wiki's map pin is (2979, 3848); the Kree'arra pins sat 2 tiles north of her
  recorded spawns. He faces north. The player starts on (2979, 3852), 6 tiles north.

## 2. Npc

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Chaos Fanatic | 6619 | 1 | 202 | 225 | 1 / 1 / 220 / 1 / 200 | 2 | 21 bolt, 31 explosion |

- Levels from the cache def = the wiki infobox. Bonuses [W]: aggressive +0 attack, +0 magic, +75 ranged; defence stab
  +260, slash +260, crush +250, magic +280, ranged +80 light / +50 standard / +80 heavy (standard lowered from 80 on
  25 June 2025). Attack style "Ranged magic" [W].
- Seqs: stand 2770, walk 2769 (the drunk player rig) [CACHE def]. Cast 811 (human casting), block 424 (human unarmed
  block), death 836 (human death): UNVERIFIED, all on the stand seq's skeleton.
- Spotanims [CACHE names]: 554 the red bolt, 551 the green orb, 552 the green burst on the explosion's centre tile, 157
  on its outer tiles, 305 the bolt hitting the player. Which gfx goes where is UNVERIFIED.
- No sounds are emitted (none known).

## 3. Attacks

- One attack every 2 ticks [W], from up to 10 tiles with line of sight (UNVERIFIED); he never walks to the player. A
  player standing under him makes him step to a free side tile, at random (UNVERIFIED). He attacks on tick 1.
- Choice [W Fight overview]: 10/15 red bolt, 4/15 explosion, 1/15 disarm; after an explosion the next 12 attacks are
  bolts (24 ticks); the fight starts with no cooldown. The sim rolls 0..14 each attack.
- He shouts one of six lines on every attack [W Transcript]: "BURN!", "WEUGH!", "Devilish Oxen Roll!!", "All your
  wilderness are belong to them!", "AhehHeheuhHhahueHuUEehEahAH!", "I shall call him squidgy and he shall be my
  squidgy!!". The explosion has no line of its own [W].
- Red bolt: magic, max 21 [W infobox]; Protect from Magic blocks it [W]. Flight UNVERIFIED: start cycle 55, end
  84 + 5 per tile, heights 168 -> 120, slope 11, progress 32; it hits floor(end / 30) ticks after the cast (the rule
  recorded for Kree'arra and the Dagannoth Kings), e.g. 3 ticks at 6 tiles. Impact gfx 305 on the player at the end
  cycle.
- Explosion [W]: three slow green orbs, one on the player's tile at the cast. The other two land on two tiles next to
  it in an L (one of four turns at random), all three at once: start 55, end 115 + 5 per tile to the centre, slope 39,
  landing floor(end / 30) ticks later (4 at 6 tiles). A player on any of the three tiles as they land (the tile they
  ended the last tick on) takes 0..31 [W max 31], no accuracy roll, through prayer. No hit once he is dead.
  All of it but the one-on-your-tile is UNVERIFIED.
- Disarm [W]: an unavoidable green orb that takes the weapon off into the inventory; a full inventory stops it [W
  Strategies]. The sim's orb flies like the explosion's and hits 0..31 through prayer (UNVERIFIED), and does not
  take the weapon off (see 7).

## 4. Death

- 836 on the death tick, gone 2 ticks later (UNVERIFIED); respawn 15 ticks [W]. The sim ends the run when he is gone.

## 5. Setup

- Presets (the wiki guide: Ranged under Protect from Magic): a Bow of Faerdhinen set with crystal armour, and the
  money making guide's rune crossbow (61+ Ranged) in black d'hide with runite bolts. The guide's inventory-blocking
  food (summer pies) has no item row; the sets carry karambwans / sharks.
- Options: Explosion (on), Disarm (on); a turned-off special is a bolt. Practice: back to the start, explosion next,
  disarm next, heal him.
- Combat achievements: Sorry, What Was That? (no explosion hit, a 0 included), Chaos Fanatic Champion (10 kills),
  Adept (25). Left out: Praying to the Gods (10 kills without a prayer-restoring potion).

## 6. UNVERIFIED

- Every timing: first attack on tick 1, range 10, the flights (start 55, ends 84 + 5d / 115 + 5d, heights, slopes),
  the hit ticks floor(end / 30), the despawn 2 ticks after death.
- Seqs 811 / 424 / 836 and the gfx roles of 552 / 157 / 305.
- The explosion's L of tiles, its 0..31 uniform roll with no accuracy, and the hit test on the landing tick.
- The disarm orb's damage (0..31, through prayer).
- The spawn tile (2979, 3846) and his facing; stepping off a player under him.
- The roll: plain magic (level 200, magic bonus +0) against the player's magic defence, where the wiki's "Ranged
  magic" style may roll otherwise.

## 7. Needs from the engine

- An unequip call on the encounter context (move a worn item to a free inventory slot, nothing when the inventory is
  full) for the disarm.
- A "ranged magic" hit roll (blocked by Protect from Magic, rolled as the game rolls that style), if it differs from
  a magic roll.
