# General Graardor

Bandos' Stronghold, God Wars Dungeon. Code: `src/content/graardor/` (`data.ts` numbers, `fight.ts`, `graardor.test.ts`).
Sources: cache 2746 dumps (levels, seqs, spotanims, map), the OSRS wiki (General_Graardor oldid 15410456,
Flinching 15259611, Hit_delay, General_Graardor/Strategies, the three sergeants), map collision of region 11347 plane 2.
**No recording covers him** (the replay index lists General Graardor as not covered), so every timing below is the
wiki's or the cache's, and what neither gives is marked UNVERIFIED.

## 1. Arena

- Region 11347 (44 << 8 | 83), plane 2. Walkable floor x 2864..2876, y 5351..5369 (13 x 19). The west Big door is the loc at
  (2863, 5354), the Bandos altar sits on the north wall (y 5370+). The test's collision is this box.
- Start tiles (region-local tile + (2816, 5312)): Standard player (2864, 5354) inside the door; Graardor SW tile (2872, 5359);
  Strongstack (2866, 5358), Steelwill (2872, 5352), Grimspike (2868, 5362). Altar-Door: player (2870, 5354), Graardor
  (2868, 5362) so his 4x4 is centred on x 2870, Grimspike (2866, 5362); 6:0: player (2873, 5352), normal spawns.
  UNVERIFIED: the Altar-Door boss tile (placed to centre him on the lane) and the SW-tile convention for his 4x4.

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| General Graardor | 2215 | 4 | 624 | 255 | 280 / 350 / 250 / 350 / 80 | 6 | 60 melee, 35 ranged |
| Sergeant Strongstack | 2216 | 1 | 141 | 128 | 124 / 118 / 125 / 50 / 50 | 5 | 15 crush |
| Sergeant Steelwill | 2217 | 1 | 142 | 127 | 80 / 50 / 150 / 1 / 150 | 5 | 15 magic |
| Sergeant Grimspike | 2218 | 1 | 142 | 146 | 80 / 80 / 132 / 150 / 50 | 5 | 21 ranged |

Graardor's bonuses: attack +120 melee, +100 ranged, +0 magic; defence +90 stab / slash / crush, +298 magic, +90 ranged (all
three classes). He is poison and venom immune (not modelled here: the engine reads that from `NPC_STATS`, which has no row
for him yet). The wiki's "40% weakness" on his magic defence is not modelled. The bodyguards have no defence bonuses.

Seqs [CACHE]: Graardor stand 7017, walk 7016, melee 7018, ground slam 7021, defend 7019, death 7020 (317 cycles). Bodyguards
stand 6153, walk 6152, defend 6155, death 6156 (120 cycles), attack Strongstack 6154, Steelwill 7071, Grimspike 7073.
Spotanims: 1202 shockwave, 1203 its impact (unused), 1216 Steelwill's cast, 1217 his bolt, 1220 Grimspike's axe.

## 3. Attacks

- Graardor attacks every 6 ticks, only from melee range (his ranged attack too): 2/3 melee up to 60, 1/3 ranged shockwave,
  uniform 15..35 once it hits [W, Mod Ash 17 Jan 2016 and 23 Oct 2018]. He cannot attack with the player under him.
- Melee lands on the attack tick (docs/engine.md 3). The shockwave and the bodyguards' shots are projectiles: launch cycle 41,
  end 46 + 5 per tile, the hit and its prayer read on the tick that cycle falls in (2 ticks at one tile). UNVERIFIED: no
  recording, so launch/end cycles, heights (40 -> 36, Steelwill 43 -> 36) and the prayer-read tick are assumed. The wiki's
  Hit_delay tables are for player attacks and are not used.
- The bodyguards attack every 5 ticks; Strongstack from melee range, Steelwill and Grimspike from up to 16 tiles with line of
  sight (UNVERIFIED: the wiki says only "across the chamber"). They stack on one tile (the wiki stacks them for Blood
  Barrage), so they do not block each other. One player: they always target you, the wiki's "last player to hit Graardor" rule
  is not modelled. Their first action is tick 0 (UNVERIFIED).
- Flinching [W Flinching]: a hit on Graardor while he is out of combat delays his next attack to at least hit + 3
  (half his speed); he is in combat for 8 ticks after he last attacked or was delayed.

## 4. Death

Graardor's death seq is 11 ticks, the bodyguards' 4; each is removed when its anim ends (cache lengths at 30 cycles per tick,
UNVERIFIED against a recording). Killing Graardor wins the run with bodyguards still alive.

## 5. Options and practice

Start (Standard / Altar-Door / 6:0), Bodyguards (on), assists Attack countdown, Attack tiles, Prayer helper. Practice: "Back
to the start" (player to the chosen start tile) and the action "Heal General Graardor". Not modelled: the Red-X stall (clicking
the door or altar while under him) and the route markers of the Altar-Door and 6:0 methods; both need an object-click path
the engine has no packet for.

## 6. Setups

Wiki Strategies solo setups, first item per slot (off task: Crystal helm / Ancestral hat instead of the slayer helmet):
Bow of Faerdhinen with crystal armour, Tumeken's shadow with ancestral, Osmumten's fang with Torva. Items with no effect here
(teleports, bones to peaches) are one more anglerfish. Unit tests carry only the hand item rows, so the kill tests use whip /
Sanguinesti staff for the fang and shadow presets; the cache rows of those weapons come from the item index.
