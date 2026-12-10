# Maggot King (Vampyrium)

Sources:
- Recording: `replays/bosses/OSRS-Maggot.bin` (official world, seven kills; transcript
  `_transcripts/poh/bosses_OSRS-Maggot.txt`), cited "R t<tick>". Kill 1: boss appears t22, dies t245.
- Wiki: "Maggot King" (oldid 15424238), "Maggot King/Strategies" (15428982), "Ur-maggot larvae" (15376036),
  "Burn" (15410099), "Elemental weakness" (15424726), cited W.
- Cache 2746 (C): npc, seq, spotanim and loc defs.
- O: a second, separate observation set (15 kills) that gave the numbers R cannot (piles' halves, larva chip, screech
  hurt ticks). A value only O gives is marked UNVERIFIED here and in `data.ts`.
Code: `src/content/maggot-king/` (`data.ts` holds every number below). Registered export: `maggotKingEncounter`.

## 0. Ids [C]
| kind | id | use |
|---|---|---|
| npc | 15742 | Maggot King, size 5, stand 13926 / walk 13927 (left 13932, right 13931, back 13929); levels 200 / 200 / 250 / 1500 / 300 / 200 (att def str hp rng mag), combat 741 |
| npc | 15743 | Ur-maggot larvae, size 1, stand 1270 / walk 1269, death 1272, flight seq 13914 (240 cycles); levels 80 / 35 / 20 / 30 / 1 / 100 |
| seq | 13933 ranged, 13934 magic, 13922 screech, 13925 slam, 13936 death | skeletal |
| spot | 1792 ranged spit and its drops, 3445 magic spit, 2293 spit impact on the player, 3999 splat (height 12), 3793 screech, 3794 roar, 3795 death | |
| spot | 3796 pile (120 cycles), 3797 fragment (60 cycles), 1447 pile shadow, 3998 fragment shadow, 2953 slam impact, 3799 larva eating | |
| loc | 33423 poisonous bile, 33424 sticky bile, 33425 carrion (interact type 0: no collision) | |
| sound | area 11837 / 11822 spit (range 1, delay 60, on the player's tile), 11840 pile breaks, 11027 lands (range 2); 11820 hurt, 603 larva hit, 602 larva dies | R plays them at these ticks |

## 1. Arena
Map square 11645 (x 2880, y 8000), an instance in game. Player floor 15 x 4: local x 24..38, y 33..36 (R: every pile
and fragment of 53 screeches falls there). Bones at y 37 block the way north and let projectiles through.
He appears at (2909, 8039) = local (29, 39) [R]. The player starts at local (31, 33) [R t22: (2911, 8033)].
Far he stands at y 39 (SW tile x 25..33), near on the bones at y 37 (x 23..36) [R: 51 and 192 steps, y 38 is the
walk between]. He faces south all fight.

## 2. Stats
Hitpoints 1500, three versions (W infobox, C levels):
| | Far | Nearby | Roaring |
|---|---|---|---|
| Defence level | 200 | 200 | 100 |
| Magic defence | +150 | +400 | +150 |
Attack +400 melee, +200 ranged, +200 magic; defence stab 172 / slash 100 / crush 45; ranged defence light 232 /
standard 158 / heavy 43; weak to fire 80% far, 5% near. Poison and venom 200% resistant. Max hits W: ranged and
magic 46, slam 55 (35 through Protect from Melee). The larva: 30 hp, all bonuses 0, max hit 3.

## 3. Rotation [R t28-t245]
- First spit 6 ticks after he appears (R: 7 of 7 kills, t22 -> t28; O says 4: contradicted).
- A rotation is 4 to 7 attacks then a screech one attack-gap later; the length is weighted 15 / 24 / 10 / 4 for
  4 / 5 / 6 / 7 (R: 53 rotations; W 4..8). The first rotation's gaps are 6 (R t28, 34, 40, 46, 52 -> screech t58),
  after it 5 (R: magic 61 of 61 gaps 5).
- After a screech the next rotation's first attack comes 13 ticks later at or above 1050 hp, 11 below (R: far
  rotations 13 at 1071 hp and up, 11 at 1044 and down, 26 of 26). Magic and ranged rotations take turns, ranged
  first, whatever near rotations come between (R: every far rotation of 7 kills).
- Near: below 980 hp (W ~980; R far at 995, near at 943) the next screech brings him to the bones. Far and near
  take turns; from 305 hp (W ~305; R far at 327, near only at 246) he stays near and the screech has nothing to pray
  against.
- Near movement and slam timing (R: 110 slams): he holds still 3 ticks after a slam starts (437 of 437 ticks). From
  the 4th he slams as soon as the player stands in his three columns (middle -1..+1), else he steps one tile toward
  the player's column and slams the tick after his last step (gap 4 when he needs no step, else 5..10; the first
  slam after a screech 11..13 the same way). He never steps and slams on one tick. During a screech he walks his
  middle onto the player's column.
- Far movement: he steps along y 39 only while the player is more than 4 columns from his middle (R: 24 steps at
  5..7, none in 867 ticks at 0..4).
- Hit timing: a spit lands 2 ticks after it starts, prayer read then (R t28 -> t30). A slam lands 2 ticks after it
  starts (R t147 -> t149, 48 damage).

## 4. Spits [R, W]
- Ranged (poison) or magic (sticky) spit from y 260 to 100, start offset 370, starts 45 cycles in, lands 60 cycles
  later [R projectile fields]. Up to 46, all stopped by the matching prayer.
- Spot 2293 on the player as the spit is cast, delay 60 (R: 139 of 171 spits).
- The tile the player stands on as it lands (R: 171 of 171, not the tile it was aimed at) and two of its eight
  neighbours on the floor splash (spot 3999 at once, drops falling 100 high to the floor in 90 cycles) and lie as bile
  3 ticks after the spit lands (R t28 spit, t33 bile, one sound 11027 per bile tile).
- Poisonous bile: stepping on it uses it up, hitting 1..4 with the poison hitsplat (R 2..4, 13 hits; message "The poison
  erodes your immunity!" 13 times). Sticky bile: 1..4 (R 1..4, 7 hits), message "The sticky acid hampers your ability
  to attack!" (R 6 times). Whatever lands on a tile takes the place of what lay there.
- The ranged spit poisons as it is cast, through Protect from Missiles, starting at 8 a hit (W): severity 36 on the
  poison scale (floor((s+4)/5)), every 30 ticks, one less severity each time (R t109, t1576: poison varp 0 -> 36 and
  "You have been poisoned!" on the cast tick of a prayed spit). A slam that hits poisons too; on an immune player it
  wears the immunity with the erode message (R t1142, t2466). The setup option "Poison immunity" (default on: R's
  player was immune most of the time) turns it off.
- Not modelled (no engine command): sticky bile's Attack / Strength / Defence drain and its one-tick attack delay; the
  poison immunity wearing off (the message is shown, the immunity stays); the hitsplats (R: poisonous bile and the
  immune erode hit draw the poison splat 65, sticky bile the disease splat 4 - the engine has no disease splat).

## 5. Screech [R t58, t61, t65, t67]
- Spot 3793 on him at once, roar 3794 and the throw 3 ticks in. His Defence level is 100 from tick 3 to 8 (the
  window is inferred, UNVERIFIED; W: "temporarily halved"), restored to 200 on tick 9, which also restores any drained
  Defence (W). A protection prayer up on ticks 3 and 4 is hurt for 2..25 and loses half that in Prayer (UNVERIFIED,
  O; W says 15..25 up to three times). R bounds it: its player kept a protection prayer up through tick 1 or 2 of 31
  screeches and was never hurt, and always had it off by tick 3.
- Ten piles (R: 10 per screech, 53 of 53) on random floor tiles, five to each half (east x 30..38, west 24..33: all 53
  fit), shadow spot 1447 on each, thrown from local y 39..45 and x within 1 of the target (R: 530 piles); 4 ticks
  later (120 cycles) each lands (W up to 25 on its tile; sound 11840 on it) and breaks into up to four fragments on
  free neighbouring floor tiles (R: 30-40 per screech), 60 cycles flight, landing 2 ticks later for 3..6 on a player
  who stood on a fragment tile (R 32 of 32; none on a pile-only tile; W up to 10) and lying as carrion, which covers
  bile. A pile's own tile gets carrion only when a fragment lands there (R: 0 carrion off fragment tiles).

## 6. Head slam
- 3 x 4 tiles in front of his middle (x middle-1..middle+1, y 33..36), spot 3998 on them at once, 2953 as it lands.
  Up to 55; Protect from Melee caps it at 35 (W; the same page also says "~40%"; R has no prayed slam). It hits a
  player on its tiles at the end of the tick after the slam starts (R: 91 of 91 who left by then took nothing). Three
  biles of one kind (all poisonous or all sticky, R 110 of 110) fly from him and lie where they land.
- Between slams see 3 (he steps only while the player is off his three columns).
- Punish: a melee swing on the tick the slam lands (R: 24 scythe swings at +2) costs no weapon time and does 1.5x
  (W "50% damage boost"; the first hit of a multi-hit weapon only); a crush swing rolls against a 85% lower defence
  roll (W; applied to the crush bonus part only, UNVERIFIED). Magic defence is +400 while he is near.

## 7. Larvae [R t99-t107, W]
- From 1275 hp a screech launches one at x 27 (west) or x 37 (east) alternately, the first west (R t99 x 27, t137 x 37),
  spawn y 43 on the 3rd tick of the screech. It steps south one tile a tick from the tick after it appears and lands
  8 ticks after it came (R: y 35 at t107), to a floor row, and then crawls along that row, turning at the floor's end.
  At or below 299 hp the first screech fills the room to two a side, each on its own row (R: x 26 or 28 beside 27,
  36 or 38 beside 37, 6 fills). W says about 1250 for the first line; R has none at 1288 and one at 1232, O 1275.
  Its row is not the first carrion it meets: R larvae walk over carrion to rows 33..36 (9 of 15).
- It eats carrion only (R: 124 of 124 eats, 74 times on bile without eating): one tick there, the king heals 1. Over
  the player it stays and leeches 3, 4, 5... each tick (W; R t767-769), the king heals as much; the tally resets when
  he steps off. A dead larva plays seq 1272 and is gone 2 ticks later (R 61 of 61).
- A standard bow (arrows) shot while it is in the air kills it, hit or miss (W).
- The king's death kills them all.

## 8. Fire and burn [W]
Fire spells (strike to surge) that land on him add a burn stack (up to 5): 1 damage a stack every 4 ticks for 5 pulses,
and -20 Magic defence per stack (never below 0, UNVERIFIED). Elemental weakness (80% far) is not in the engine.

## 9. Death [R t245, t252]
Death seq 13936 and spot 3795 (slot 7, no delay); the corpse stands 7 ticks later (6 of 6 kills); the floor goes with
the death seq (4 of 6, the other 2 a tick or two before) and the larvae die (R: 1 or 2 ticks after it; the sim at once).

## 10. Setup
Presets: Zaryte crossbow + Scythe, harmonised Nightmare staff (Fire Surge autocast) + Scythe, Ascension crossbows +
Obligator (the wiki's strategy gear; Bow of Faerdhinen in the inventory for larvae). Options: Poison immunity.

## 11. Not in the sim
Sticky bile drain and attack delay, elemental weakness damage, attacking while the weapon cools down to shoot a larva,
the Maggot King slayer task, loot and the corpse, the practice panel's "Boss health" opening state.

## 12. Engine notes
- His stats change per version (Far / Nearby / Roaring, burn, crush punish): the fight swaps its own npc's spawn
  `combat` and `defence` in place (`updateStats`); a `ctx.setNpcStats` would replace that.
- Needs a disease hitsplat kind (`HitSpec.splat`) for sticky bile.
- The punish's free swing uses `ctx.readyPlayerAttack()` on any weapon swing from melee range (not a cast): a
  ranged weapon fired from there also gets it (UNVERIFIED).
