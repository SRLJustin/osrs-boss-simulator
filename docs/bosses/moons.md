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
- "Grid Master" = `replays/community/minigames/OSRS-FightCaves-3276-rev234-GridMaster` (t29832-30786: all three moons,
  a storm touching the player twice); its damage can be boosted, so only its timings are used.
- The recording index was searched for every event of the moon, clone, jaguar and storm npcs (13011-13013,
  13016-13019, 13021, 13027): A, B, Grid Master, `community/quests/OSRS-APorcineofInterest-1693-rev226` (t2615-3348)
  and two untranscribed rsprox files; `-1135` holds only 10 events.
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
two attacks (t1166). The sim starts every fight at block 1 (A's second Blood kill entered on that tick, t564); the
practice entries start the other parts. `replay.test.ts` runs that kill (A t564-677, `recorded.ts`): every attack
and magic seq, glyph add and jaguar pool set lands on its recorded tick.

Glyph places, offsets from the boss's south-west tile, clockwise from the north (A / B threat-circle adds):
full (0,5), three-quarter waning (3,5), half waning (5,3), quarter waning (5,0), new (3,-2), quarter waxing (0,-2),
half waxing (-2,0), three-quarter waxing (-2,3). Block 1 lights (3,5), (5,3), (5,0); block 2 (0,-2), (-2,0), (-2,3).
Full and new are not lit in a normal phase. The Blood room adds eight 2x2 sigil locs (52980-52990, shape 11) one ring
further out on entry (A t10). The player enters on the full glyph (A t564 teleport to 1390,9635); the boss plays her
appear seq a tick after the first glyph (A t564 / t565).

## 3. Standard attack and the curse

- Seq on T, three typeless hits rolled on T, T + 1, T + 2 and landing on T + 1, T + 2, T + 3 (A t1197 -> t1198-1200,
  t789 -> t790-792), max 4 / 8 / 20 rolled against slash defence (wiki). A miss or a 0 turns the rest into 0s: none
  of 160 recorded three-hit runs in A and B has a hit after a 0. Its sounds come on T - 1 (A t1196: Blood ten synths,
  Blue three, Eclipse three, with delays; `SOUND.combo`).
- Curse of the Moons (varbit 9853 in A): a landed link adds its damage x 1 / 2 / 5 on its roll tick (t1499-1501:
  4, 6, 2 -> +4, +12, +10; t389, t395, t1493-1494); the "defence" line comes with the first. Cap 127 (wiki), -2 every
  5 ticks (t1498-1528).
- Blood: heals 1x the first hit and 2x the second, 2 ticks after each lands (A t1198 4 -> heal 4 on t1200, t1199 6 ->
  heal 12 on t1201); the third heals 30 + 0..its damage, 2 ticks on (B, 22 of 24 landed thirds: 20 -> 30 / 39 / 49 at
  t24427 / t26131 / t26348, 13 -> 43 at t24632, 1 -> 30 / 31 / 31). The wiki's "3x, minimum 30, maximum 50" would give
  50 for 17 and 20 (recorded 29, 30, 31, 39, 49). Two outliers (17 -> 29 at t24439, 3 -> 5 at t24476) are unexplained.
- Blue: messages at 3 and 9 stacks; at 18 the player's next attack is refused with the "joints lock up" line and 18
  stacks come off (wiki; `refuseAttack`, no swing).
- Eclipse: a hit glances for 12 less with chance stacks / 100 (wiki; "Blinded by the Eclipse Moon's light..." in B).
- Flat armour on every damaging hit (wiki).
- Off the lit glyph: 1, 2, 4, 8, 16 a tick, then 16 and a stack a tick (wiki). The sim reads the player's tile at the
  end of the last tick and starts hurting from the block's first attack tick (a moved glyph: 3 ticks after the move).
- Self damage (wiki "small amounts of damage to itself", no hitsplat): every drop of her hp varbit 9846 with no splat
  in A and B fits `SELF_DAMAGE` in data.ts - max(1, floor((hp - 1) / 100)) on T, T + 1, T + 2 of each standard attack
  (A t38-70, t213-245, t940-958; B t24211, t26701); floor(hp / 60) a tick after each searing ray (A t1443-1473);
  floor(hp / 60) every 4 ticks from the rain's shove + 2, five times (A t76-92, t1168-1184); max(1, floor(hp / 30))
  as each ice wave shatters (B t24225-24265, t26721-26761, A t257-297); 1 per clone swing (A t972-1000). None during
  the jaguars or the frost storm.

The kill (A t112-118, t305-311, t439-445): on the lethal tick the moon is hidden and a tracking npc 13009 (size 5) at
her tile, facing the player, plays her fake-death spotanim (2789 blood, 2790 blue, 2788 eclipse); it goes 6 ticks on
(A t118 del), which is when the sim's fight ends.

## 4. Blood Moon specials

New moon, Blood Jaguars (J = jaguar special's first tick; B t24511-24558, A t609-655, t1232-1277):
- J - 2: synth 8842. J - 1: eight jaguars (seq 9094) at (0,7), (3,7), (7,3), (7,0), (3,-4), (0,-4), (-4,0), (-4,3),
  each facing the boss and sitting right behind a glyph; a glyph lights one of the six normal sigils (A t608 (3,5),
  A t1232 (-2,0), B t24511 (5,0); a per-sigil glyph id 13407-13414 drawn as 13015).
- J: boss seq 11000 (delay 30), every 6 ticks, seven times; "You suddenly feel drained..." and 15 damage (A t609,
  t1233, B t24512: 15 each).
- Pools (loc 51046) on the 7x7 ring round the boss (x and y -1..5, border) at J + 4 + 6k, seven sets, 5 ticks each,
  with synths 8729 + 8783, then 7878 + 8819 four ticks on (A t613-653, 7 of 7); a pool hurts the player standing on
  it 2 ticks after it appears (B t24524-24548: 3-5 damage), max 6, heals 2x (wiki).
- Jaguars attack (seq 12491) at J + 7 + 6k, six times, hitting the 2x2 two tiles in front (their glyph) a tick later
  (B t24519 -> t24520), max 9, heals 3x (wiki).
- Hitting a jaguar heals the player max(1, floor(damage / 5)) (B t24515-24550, 10 of 10 hits), 25 a special (wiki).
- J + 40 the glyph goes (A t649), J + 42 death seq 12492 with synth 8756, J + 46 gone.

Full moon, Blood Rain (H = the shove tick = the last attack + 6; A t74-99, t1166-1189, B t24601-24624):
- H: magic seq 11000, area sound 8880 (delay 25, range 20) at the boss centre, and the player is shoved to a tile of
  the rain square, a different one each rain: (0,3), (2,4), (-5,8), (-3,-3) (A t1166, B t24445, t24601, t26005).
- H + 3: area sounds 8737, 8737 (delay 255), 8738, 8777, 8840; H + 17: 8738, 8777, 8840; synth 8683 each tick
  H + 6..H + 23 (A t77 / 91, t1169 / 1183).
- Moonfire ring (loc 51054) on the border of x and y -6..10 for 27 ticks from H (A t74) or H + 1 (A t1167).
- Pools from H + 4 in both of A's rains (t78, t1170), a set a tick to H + 23, in the counts of A t1170-1189, on
  random tiles of the 15x15 square -5..9; 5 ticks each; max 9, heals 2x (wiki). Her disappear seq comes on H + 4
  (A t78) or H + 5 (A t1171; 2 and 5 of 7 rains): the sim always plays it on H + 5, a cosmetic tick. Appear seq 11002
  on H + 23.

## 5. Blue Moon specials

New moon, Frost Storm (S = S11007; A t724-780, B t26999-27060):
- S - 3: area sound 8926 (range 10) at the room centre; S - 2: moonfire rows (loc 51053) at y -6 and 10, x -5..9,
  for 64 ticks.
- S: seq 11007 + spotanim 2783; the player is shoved to (2,-1) (A t727); projectiles 2780 toward the braziers.
  S + 4 both braziers go out (varbits 9855 / 9856, A t731) with synth 8903.
- The braziers are model-less map locs 52992 (1425,9679, rotation 3) and 52993 (1453,9679, rotation 1); the sim
  draws their forms over them, 51052 "Burning brazier" and 51051 "Brazier" (op Light).
- Lighting: Light on the brazier walks the player beside it; the tick after arriving seq 811 and synth 8913, lit the
  tick after that with the re-ignite line (A t160 click, t161 beside, t162 seq, t163 lit; t181 -> 183; Grid Master
  t30429 seq). Lighting both: "Lighting the final brazier... removing all of your cold buildup" (A, rev 239; B, rev
  237, says "some of").
- Heals on S + 7 + 10k, five, 10 per unlit brazier (A t734 20, t744 10, t754 10; B t27006 20, t27016 / 27026 10).
- Storms (13027) walk a tile a tick north or south across the room, area sound 8900 (range 10) as each spawns; the
  sim replays the 34 spawns of A t727-768. A storm that walks onto the player: a tick later a hit (5 and 6 recorded),
  spotanim 502, synth 520 (delay 20) and run turned off; the player turns it back on with the run orb (Grid Master
  t30430 -> 30431, orb t30438; t30446 -> 30447, orb t30453). A storm a tile away does nothing (A and B, 16 times).

Full moon, Weapon Freeze (F = S11012; B t24216-24269, t26712-26770, A t248-298, t824-873):
- F - 4: three ice blocks at (-4,0), (5,-2), (3,7), area sound 8914 (range 10) at each; F - 2 "Your weapon freezes
  over..." with synth 8918, projectile 2756 and spotanim 2754, and the weapon leaves the worn slot (A t250 worn
  update); F disappear, hidden from F + 2. No weapon worn: 3-15 damage and "With no weapon in hand, your hands begin
  to freeze over!" instead (wiki Strategies). No other weapon can be wielded until the block breaks (wiki).
- The target block has 72 hp (varbit 9857 72 -> 0 in steps of 8, B t24214-24235); every punch deals 8 (9 of 9), with
  synth 8919 (A t252-276). Broken: crack seq 11032, synth 8921, "You retrieve your weapon..." and the weapon is worn
  again (A t276).
- Ice floor waves (spotanims 2769, 2770 delay 30, 2771 delay 90) at F + 2 + 8k, six, with area sounds 8925 and 8909
  (delay 70, range 8) at each block: each block plants a cross (28 tiles) or a square ring (44 tiles) round itself
  (`ICE_SHAPES`); every one of the 31 recorded waves (A, B, 84 / 100 / 116 tiles) is such a union, 59 crosses and
  34 rings, and the sim picks a ring with those odds.
- F + 45 the blocks explode (11035, synth 8924); an unbroken target deals up to 28 (wiki) and the weapon comes back;
  the glyph at F + 46, appear seq F + 49.

## 6. Eclipse Moon specials

New moon, Searing Rays (Y = S11017; B t25503-25552, A t1429-1479):
- Y: the Moon Shield spawns at (5,-2) (seq 10973, area sound 8678 range 15); Y + 2 the player is shoved to (5,-3)
  (B t25505; a player who just walked in is shoved on Y, A t1429, B t23633).
- The shield walks the 8x8 ring: Y + 10..16 west, Y + 20..26 north, Y + 30..36 east, Y + 40..46 south (B t25513-25545).
- Rays (seq 11018 + spotanim 2784, synth 8645) every 3 ticks from Y + 10, thirteen. A tick on, a player not behind the
  shield gets projectile 2781, the "defence" line and +6 curse (B t25517), and the hit 2 ticks later (t25519).
- Y + 46 shield despawn seq 10975 (area sound 8630 range 15).

Full moon, Clones (X = S11021; B t25407-25461, A t963-1013):
- X - 2 the player is shoved to the centre (2,2) and rooted until the glyph; X disappear.
- Clones (size 5) at X + 6 + 9c + 2i, five cycles of three, centred 3 tiles from the player in the eight directions;
  melee seq (synth 1316) 3 ticks after the spawn, the hit or parry a tick later (synth 8681), gone after 7
  (B t25417 -> 20 / 21 / 24; A 33 of 34).
- Parry (wiki): face the clone. The sim reads the direction of the player's last click while rooted (the client
  turns a rooted player toward the clicked tile) at the clone's melee tick. Unparried: "The Eclipse Moon attacks you
  from a direction you weren't prepared for!" (A t1003, B t25458).
- A parry is the player's own swing at 100% accuracy (wiki), melee weapons only: 0..its max hit, a glance takes 8
  and her clone-phase flat armour 4 (wiki Strategies), landing with the clone's hit (A t973 / 975 / 977: 24, 29, 21).
  The max is that of the worn weapon's last melee attack this fight; a weapon whose last attack was ranged or magic
  deals 0.

## 7. UNVERIFIED

- Off-glyph damage start tick (no recorded off-glyph hit to time it).
- The fight always opens on block 1 (new moon first); in the game the moon's cycle runs on while the player is away
  (a recording of more entries would show whether there is any rule to it).
- Blood Rain's shove tile: a random tile of the rain square (four recorded, all inside it).
- Blood Rain pool damage age (2, as the jaguar pools; no rain pool hit the player in A or B).
- Blood mechanic heal delay (2 ticks, as the chain). The third-hit heal outliers (B t24439 17 -> 29, t24476 3 -> 5).
- Storm hit max 6 (two touches, both in a Grid Master fight); one touch per storm pass.
- Brazier lighting interrupted by a step: the sim cancels it (every recorded light stood still). The braziers are
  relit when the heals end (A t1350 reset both 22 ticks in, after a late entry: no clean recording of the reset).
- Ice shatter damage (max 10; wiki "light damage", nothing recorded); per-wave odds of the ring shape.
- The target ice block: the game makes it glow; the sim gives only it an Attack option.
- Ray damage max 11 (recorded 1, 3, 7, 10, 11); +6 curse per ray hit (one recorded hit).
- Behind-the-shield rule: within a tile of its 2x2 and farther from the boss's centre than it.
- Clone hit max 15 (recorded 9, 13). A parry with a weapon that has not attacked yet this fight takes its max from
  Strength, worn strength and prayers with an aggressive stance (+3).
- Her self damage never takes her below 1 hp.
- Mid-level preset stats.

## 8. Needs from the engine

- Npc transforms (multinpc). The boss select ring stands the drawn form 13011 (def size 1, no stand seq) on the wire
  id 13016's size 5 and stand 10999 through `info.lobbyStand`; no cache npc has a moon model and a stand seq of its own.
- A player swing on demand with the worn weapon (seq, its max hit and the hitsplat): the clone parry deals its
  damage, but the player shows no attack animation.
- A custom hitsplat kind (44): the kill's cosmetic 125-153 splat on the player 4 ticks after the lethal tick
  (A t116) is not shown.
- Multiloc transforms on map locs (varbit-driven forms): the braziers' forms are added over the map locs by hand.
