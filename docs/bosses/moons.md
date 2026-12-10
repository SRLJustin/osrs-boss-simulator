# Moons of Peril (Blood Moon, Blue Moon, Eclipse Moon)

Code: `src/content/moons/` (`data.ts` numbers, `fight.ts` cycle / glyph / attacks / curse, `specials.ts` the six
specials). One encounter, `moons`, with a variant chooser (option `moon`: Blood Moon / Blue Moon / Eclipse Moon).
Each moon is fought alone in her own chamber of Neypotzli (Varlamore); the chambers are normal map squares, not
instances.

Sources:
- "A" = `replays/bosses/OSRS-Moons` (rev 239; Blood t21-119, t565-685, t1152-1300; Blue t151-312, t712-898, t1327-1403;
  Eclipse t349-404, t928-1018, t1428-1526).
- "B" = `replays/community/bosses/OSRS-Moons-1104-rev237-LeaguesVI` (Eclipse t23643-23713, t25350-25750; Blue t24187-24313,
  t26677-27095; Blood t24356-24651, t25953-26257). `OSRS-Moons-1135-rev237-LeaguesVI` holds no boss fight.
- Wiki: Moons_of_Peril/Strategies (oldid 15425462), Blood_Moon (15413447), Blue_Moon (15415312), Eclipse_Moon (15399685).
- Cache: npc, seq, loc and spotanim defs (ids and names below).

## 1. Ids and rooms

| | Blood Moon | Blue Moon | Eclipse Moon |
|---|---|---|---|
| Visible npc (spawned) | 13011 | 13013 | 13012 |
| Wire npc (size 5, stand, no model) | 13016, stand 10999 | 13017, stand 10999 | 13018, stand 11016 |
| Region | 5526 | 5783 | 6038 |
| Boss south-west tile (A) | 1390,9630 | 1438,9678 | 1486,9630 |
| Standard attack seq (A) | 11004 | 11014 | 11023 |
| Disappear / appear seqs | 11003 / 11002 | 11012 / 11011 | 11021 / 11020 |
| Weakness (wiki) | slash | crush | stab |
| Flat armour (wiki) | -2 | -5 | +6 |

The recordings send the wire id; the client draws its visible form. The sim has no npc transforms, so it spawns the
visible id at the wire id's size 5 with the wire id's stand seq. Stats (wiki and cache): 500 hp, attack 258,
strength 100, defence 60, magic 100, ranged 1, +100 melee attack; +100 melee defence to the two non-weak styles,
+500 magic and ranged.

Other npcs: glyph 13015 (2x2; 13407-13414 are per-sigil variants without a model), blood jaguar 13021 (2x2, 100 hp),
ice blocks 13022-13024 drawn as Frozen weapons 13025 / Cracked ice 13026 (2x2 on the wire), winter storm 13027,
Moon Shield 13020 (2x2), Eclipse clone 13019 (size 5, drawn as 13012).

## 2. The cycle (A, B: every recorded cycle)

C0 = the tick the first glyph of a block appears. Attacks at C0 + 9 + 6k (k = 0..5); the glyph moves at C0 + 18
and C0 + 30 (3 ticks after every second attack's seq). After the sixth attack comes the new-moon special, then a
second block from the quarter-waxing glyph, then the full-moon special.

| | last attack -> new moon | new moon -> next glyph | last attack -> full moon | full moon -> next glyph | cycle |
|---|---|---|---|---|---|
| Blood | +5 (jaguars and their glyph; J = +6) | 45 | +6 (S11000 and shove; moonfire +7; rain R = +11) | 22 (R + 17) | 156 |
| Blue | +4 (moonfire; storm S = +6) | 55 (S + 53) | +5 (ice blocks; F = +9) | 50 (F + 46) | 192 |
| Eclipse | +3 (rays Y) | 49 | +3 (S11017; clones X = +7) | 54 (X + 50) | 187 |

Blood 156 matches the wiki ("a cycle of 156 game ticks"); Blue A t252 -> t828 is three 192-tick cycles; Eclipse
B t25411 -> t25598 = 187. The boss has no Attack op through every special (opflags 0) and gets it back with the glyph.
Last attack -> next block's first attack, every recorded special in A and B: Blood rain 37 (7 of 7) / jaguars 59 (5 of 5),
Blue freeze 64 (4) / storm 68 (2), Eclipse clones 66 (2) / rays 61 (2); the two specials always alternate. The cycle
does not restart when the player enters: A's three Blood kills open with rain (t74), jaguars (t609) and rain after only
two attacks (t1166). The sim always starts at block 1.

Glyph places, offsets from the boss's south-west tile, clockwise from the north (A / B threat-circle adds):
full (0,5), three-quarter waning (3,5), half waning (5,3), quarter waning (5,0), new (3,-2), quarter waxing (0,-2),
half waxing (-2,0), three-quarter waxing (-2,3). Block 1 lights (3,5), (5,3), (5,0); block 2 (0,-2), (-2,0), (-2,3).
Full and new are not lit in a normal phase. The Blood room adds eight 2x2 sigil locs (52980-52990, shape 11) one ring
further out on entry (A t10). The player enters on the full glyph (A t564 teleport to 1390,9635); the boss plays her
appear seq a tick after the first glyph (A t564 / t565).

## 3. Standard attack and the curse

- Seq on T, three typeless hits on T + 1, T + 2, T + 3 (A t1197 -> t1198-1200, t789 -> t790-792), max 4 / 8 / 20
  rolled against slash defence (wiki). A miss or a 0 turns the rest into 0s: none of 160 recorded three-hit runs in
  A and B has a hit after a 0.
- Curse of the Moons: +1 / +2 / +5 stacks per landed link, cap 127, -2 every 5 ticks (wiki).
- Blood: heals 1x the first hit and 2x the second, 2 ticks after each lands (A t1198 4 -> heal 4 on t1200, t1199 6 ->
  heal 12 on t1201); the third heals 30 + 0..its damage, 2 ticks on (B, 22 of 24 landed thirds: 20 -> 30 / 39 / 49 at
  t24427 / t26131 / t26348, 13 -> 43 at t24632, 1 -> 30 / 31 / 31). The wiki's "3x, minimum 30, maximum 50" would give
  50 for 17 and 20 (recorded 29, 30, 31, 39, 49). Two outliers (17 -> 29 at t24439, 3 -> 5 at t24476) are unexplained.
- Blue: messages at 3 and 9 stacks; at 18 the player's next attack is cancelled and 18 stacks come off (wiki). The sim
  zeroes that hit in `modifyIncoming` (the attack still animates).
- Eclipse: a hit glances for 12 less with chance stacks / 100 (wiki; "Blinded by the Eclipse Moon's light..." in B).
- Flat armour on every damaging hit (wiki).
- Off the lit glyph: 1, 2, 4, 8, 16 a tick, then 16 and a stack a tick (wiki). The sim reads the player's tile at the
  end of the last tick and starts hurting from the block's first attack tick (a moved glyph: 3 ticks after the move).

## 4. Blood Moon specials

New moon, Blood Jaguars (J = jaguar special's first tick; B t24511-24558, A t1232-1277):
- J - 1: eight jaguars (seq 9094) at (0,7), (3,7), (7,3), (7,0), (3,-4), (0,-4), (-4,0), (-4,3), each facing the boss
  and sitting right behind a glyph; a glyph lights one of the six normal sigils (A t21 (3,5), A t1232 (-2,0), B t24511 (5,0)).
- J: boss seq 11000 (delay 30), every 6 ticks, seven times; "You suddenly feel drained..." and 15 damage (A t609,
  t1233, B t24512: 15 each).
- Pools (loc 51046) on the 7x7 ring round the boss (x and y -1..5, border) at J + 4 + 6k, seven sets, 5 ticks each;
  a pool hurts the player standing on it 2 ticks after it appears (B t24524-24548: 3-5 damage), max 6, heals 2x (wiki).
- Jaguars attack (seq 12491) at J + 7 + 6k, six times, hitting the 2x2 two tiles in front (their glyph) a tick later
  (B t24519 -> t24520), max 9, heals 3x (wiki).
- Hitting a jaguar heals the player max(1, floor(damage / 5)) (B t24515-24550, 10 of 10 hits), 25 a special (wiki).
- J + 40 the glyph goes, J + 42 death seq 12492, J + 46 gone.

Full moon, Blood Rain (R = S11003; A t1166-1189, B t24601-24624):
- R - 5 (the last attack + 6): magic seq 11000, area sound 8880 (delay 25) at the boss centre, and the player is shoved
  (exactmove, spotanim 245) to a tile of the rain square, a different one each rain: (0,3), (2,4), (-5,8), (-3,-3)
  (A t1166, B t24445, t24601, t26005). The sim picks a random tile of the square and does not play the sound.
- R is the last attack + 10 or + 11 (2 and 5 of 7 rains); the sim always + 11. No rain pool hit the player in A or B.
- R - 4: a moonfire ring (loc 51054) on the border of x and y -6..10 for 27 ticks.
- R: disappear seq, hidden from R + 2; pools a tick from R - 1 to R + 18 in the counts of A t1170-1189, on random
  tiles of the 15x15 square -5..9; 5 ticks each; hurt on age 2 (as the jaguar pools; UNVERIFIED for the rain), max 9,
  heals 2x (wiki). R + 18 appear seq 11002.

## 5. Blue Moon specials

New moon, Frost Storm (S = S11007; A t725-780):
- S - 2: moonfire rows (loc 51053) at y -6 and 10, x -5..9, for 64 ticks.
- S: seq 11007 + spotanim 2783; the player is shoved to (2,-1) (A t727 exactmove); projectiles 2780 toward the
  braziers. S + 4 both braziers (3x3 map locs 52992 at 1425,9679 and 52993 at 1453,9679) go out.
- Heals on S + 7 + 10k, five, 10 per unlit brazier (A t734 20, t744 10, t754 10). Lighting both clears the curse
  ("removing all of your cold buildup").
- Storms (13027) walk a tile a tick north or south across the room; the sim replays the 34 spawns of A t727-768.

Full moon, Weapon Freeze (F = S11012; B t24216-24269, A t248-298):
- F - 4: three ice blocks at (-4,0), (5,-2), (3,7); F - 2 "Your weapon freezes over..." with projectile 2756 and
  spotanim 2754; F disappear, hidden from F + 2.
- The target block has 72 hp (varbit 9857 72 -> 0 in steps of 8, B t24214-24235); every punch deals 8 (9 of 9).
- Ice floor waves (spotanims 2769, 2770 delay 30, 2771 delay 90) at F + 2 + 8k, six; the sim alternates the two
  patterns of B t24222 / t24230 (the game has patterns of 84, 100 and 116 tiles).
- F + 45 the blocks explode (11035), an unbroken target deals up to 28 (wiki); the glyph at F + 46, appear seq F + 49.

## 6. Eclipse Moon specials

New moon, Searing Rays (Y = S11017; B t25503-25552):
- Y: the Moon Shield spawns at (5,-2) (seq 10973); Y + 2 the player is shoved to (5,-3).
- The shield walks the 8x8 ring: Y + 10..16 west, Y + 20..26 north, Y + 30..36 east, Y + 40..46 south (B t25513-25545).
- Rays (seq 11018 + spotanim 2784) every 3 ticks from Y + 10, thirteen; a ray that catches the player hits 3 ticks on
  (B t25516 -> t25519) with projectile 2781.
- Y + 46 shield despawn seq 10975.

Full moon, Clones (X = S11021; B t25407-25461, A t963-1013):
- X - 2 the player is shoved to the centre (2,2) and rooted until the glyph; X disappear.
- Clones (size 5) at X + 6 + 9c + 2i, five cycles of three, centred 3 tiles from the player in the eight directions;
  melee seq 3 ticks after the spawn, the hit or parry a tick later, gone after 7 (B t25417 -> 20 / 21 / 24).
- Parry (wiki): face the clone. The sim reads the direction of the player's last click while rooted (the client
  turns a rooted player toward the clicked tile) at the clone's melee tick. Unparried: "The Eclipse Moon attacks you
  from a direction you weren't prepared for!" (A t1003, B t25458).

## 7. UNVERIFIED

- Off-glyph damage start tick (no recorded off-glyph hit to time it).
- The fight always opens on block 1 (new moon first); in the game the moon's cycle runs on while the player is away.
- Blood Rain's shove tile: a random tile of the rain square (four recorded, all inside it).
- Server sounds (area sound 8880 at the rain's start and the rest) are not emitted.
- The kill: the game hides the moon on the lethal tick, plays a fake-death spotanim (2789 blood, 2790 blue, 2788
  eclipse) on a tracking npc 13009 at her tile and shows a 125-153 splat (hitsplat 44, no damage) on the player 4 ticks
  later (A t112-118, t305-311, t439-445); the sim ends the fight the tick after the kill.
- Blood Rain pool damage age (2, as the jaguar pools); rain tiles are random within the recorded square.
- Blood mechanic heal delay (2 ticks, as the chain).
- Ice shatter damage (max 10; wiki "light damage", nothing recorded).
- The target ice block: the game makes it glow; the sim gives only it an Attack option.
- Brazier lighting: the game's is a click on the brazier; the sim lights one after 2 ticks beside it.
- Ray damage max 11 (recorded 1, 3, 7, 10, 11), +20 curse stacks per ray hit (wiki: "a large increase").
- Behind-the-shield rule: within a tile of its 2x2 and farther from the boss's centre than it.
- Clone hit max 15 (recorded 9, 13); a parry deals 0-16 to the boss (recorded 0-16 from one weapon), not the
  player's own 100%-accurate swing.
- The moon's self-damage when attacking (wiki "small amounts of damage to itself") is not modelled.
- Mid-level preset stats.

## 8. Needs from the engine

- Npc transforms (multinpc): the lobby npc 13011 has no stand seq in its def (the wire id 13016 holds 10999), so the boss
  select ring shows her unposed and `showcase.net.test.ts` finds no stand skeleton for her; a lobby stand-seq override
  or transform support would fix both.
- Taking away and returning the worn weapon (Weapon Freeze), and an unarmed punch.
- A loc op packet (the braziers).
- Forced walking for N ticks (a storm hit "forces you to walk for two ticks"); storms do nothing in the sim.
- A player melee swing on demand at 100% accuracy (the clone parry).
- Player exact-move (the shoves are teleports in the sim).
