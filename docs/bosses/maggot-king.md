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
| spot | 1792 ranged spit and its drops, 3445 magic spit, 3999 splat (height 12), 3793 screech, 3794 roar, 3795 death | |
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
- A rotation is 4 to 7 attacks (R: 4..7, W 4..8) then a screech one attack-gap later. The first rotation's gaps are
  6 (R t28, 34, 40, 46, 52 -> screech t58), after it 5 (R: magic 61 of 61 gaps 5).
- After a screech the next rotation's first attack comes 13 ticks later while he is above about 1050 hp, 11 below
  (R: 8 of 15 and 7 of 15; the line is inferred, UNVERIFIED). Magic and ranged rotations take turns, ranged first,
  whatever near rotations come between.
- Near: from 1000 hp (R: far at 995, near at 923; W ~980) the next screech brings him to the bones: slams every 4
  ticks (R 53 of 98 gaps are 4; 22 are 5, the first of a rotation, which looks like his realign; the sim keeps 4, UNVERIFIED).
  Far and near take turns; from 305 hp (W ~305) he stays near and the screech has nothing to pray against.
- Hit timing: a spit lands 2 ticks after it starts, prayer read then (R t28 -> t30). A slam lands 2 ticks after it
  starts (R t147 -> t149, 48 damage).

## 4. Spits [R, W]
- Ranged (poison) or magic (sticky) spit from y 260 to 100, start offset 370, starts 45 cycles in, lands 60 cycles
  later [R projectile fields]. Up to 46, all stopped by the matching prayer.
- The tile the player stood on and two of its eight neighbours on the floor splash (spot 3999 at once, drops falling
  100 high to the floor in 90 cycles) and lie as bile 3 ticks after the spit lands (R t34 spit, t39 poison splat).
- Poisonous bile: stepping on it uses it up, hitting 1..4 with the poison hitsplat (R 2..4, 13 hits; message "The poison
  erodes your immunity!" 13 times). Sticky bile: 1..4 (R 1..4, 7 hits), message "The sticky acid hampers your ability
  to attack!" (R 6 times). Whatever lands on a tile takes the place of what lay there.
- The ranged spit poisons starting at 8 a hit (W): severity 40 on the poison scale (floor((s+4)/5)), every 30 ticks,
  one less severity each time; the setup option "Poison immunity" (default on: R's player was immune) turns it off.
  Through Protect from Missiles too (UNVERIFIED, O).
- Not modelled (no engine command): sticky bile's Attack / Strength / Defence drain and its one-tick attack delay; the
  poison immunity wearing off (the message is shown, the immunity stays).

## 5. Screech [R t58, t61, t65, t67]
- Spot 3793 on him at once, roar 3794 and the throw 3 ticks in. His Defence level is 100 from tick 3 to 8 (the
  window is inferred, UNVERIFIED; W: "temporarily halved"), restored to 200 on tick 9, which also restores any drained
  Defence (W). A protection prayer up on ticks 3 and 4 is hurt for 2..25 and loses half that in Prayer (UNVERIFIED,
  O; W says 15..25 up to three times; R never prayed).
- Ten piles (R: 10 per screech, 53 of 53) on random floor tiles, shadow spot 1447 on each; 4 ticks later (120 cycles)
  each lands (W up to 25 on its tile) and breaks into up to four fragments on free neighbouring floor tiles (R: 30-40
  per screech), 60 cycles flight, landing 2 ticks later for 3..6 (R 32 of 32; W up to 10) and lying as carrion, which
  covers bile. The five-to-a-half split is O (UNVERIFIED).

## 6. Head slam
- 3 x 4 tiles in front of his middle (x middle-1..middle+1, y 33..36), spot 3998 on them at once, 2953 as it lands.
  Up to 55; Protect from Melee caps it at 35 (W). Three biles of one kind (all poisonous or all sticky) fly from him
  and lie where they land.
- He walks his middle over the player's column between slams (W), except when the player stands under him and has hit
  him since the last slam (O, UNVERIFIED).
- Punish: a melee swing on the tick the slam lands (R: 24 scythe swings at +2) costs no weapon time and does 1.5x
  (W "50% damage boost"; the first hit of a multi-hit weapon only); a crush swing rolls against a 85% lower defence
  roll (W; applied to the crush bonus part only, UNVERIFIED). Magic defence is +400 while he is near.

## 7. Larvae [R t99-t107, W]
- From 1275 hp a screech launches one at x 27 (west) or x 37 (east) alternately, the first west (R t99 x 27, t137 x 37),
  spawn y 43 on the 3rd tick of the screech. It steps south one tile a tick from the tick after it appears and lands
  8 ticks after it came (R: y 35 at t107), to a floor row, and then crawls along that row, turning at the floor's end.
  At or below 299 hp the first screech fills the room to two a side, each on its own row (R t243: x 26, 27, 37, 38).
  W says about 1250 for the first line; R has none at 1288 and one at 1232, O 1275.
- It eats carrion on its tile: one tick there, the king heals 1. Over the player it stays and leeches 1, 2, 3...
  more each tick (UNVERIFIED start: O 1, W 3), the king heals as much; the tally resets when he steps off.
- A standard bow (arrows) shot while it is in the air kills it, hit or miss (W).
- The king's death kills them all.

## 8. Fire and burn [W]
Fire spells (strike to surge) that land on him add a burn stack (up to 5): 1 damage a stack every 4 ticks for 5 pulses,
and -20 Magic defence per stack (never below 0, UNVERIFIED). Elemental weakness (80% far) is not in the engine.

## 9. Death [R t245, t252]
Death seq 13936 and spot 3795; the corpse stands 8 ticks later; floor and larvae are gone (O: the floor clears the tick
after the kill).

## 10. Setup
Presets: Zaryte crossbow + Scythe, harmonised Nightmare staff (Fire Surge autocast) + Scythe, Ascension crossbows +
Obligator (the wiki's strategy gear; Bow of Faerdhinen in the inventory for larvae). Options: Poison immunity,
prayer helper (the engine builds it from the queued spit and slam hits).

## 11. Not in the sim
Sticky bile drain and attack delay, elemental weakness damage, attacking while the weapon cools down to shoot a larva,
the Maggot King slayer task, loot and the corpse, the practice panel's "Boss health" opening state.

## 12. Engine notes
- His stats change per version (Far / Nearby / Roaring, burn, crush punish): the fight swaps its own npc's spawn
  `combat` and `defence` in place (`updateStats`); a `ctx.setNpcStats` would replace that.
- The punish's free swing uses `ctx.readyPlayerAttack()` on any weapon swing from melee range (not a cast): a
  ranged weapon fired from there also gets it (UNVERIFIED).
