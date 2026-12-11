# Giant Mole

Boss of the Mole Hole under Falador Park, 3x3, 200 hitpoints. Module `src/content/giant-mole/` (`data.ts` holds every
number with its source). Sources: **R** `replays/bosses/OSRS-GiantMole-1.bin` (one session on a main-game world,
rev 239: 13 kills, 11 burrows, a twisted bow under Protect from Melee; ticks counted from its start),
**C** the cache (npc, seq and spotanim defs, regions 6992 + 6993 collision), **W** the OSRS wiki (Giant_Mole oldid
15394405, Giant_Mole/Strategies 15428675, Darkness 15381537, Light_source 15383277). **UNVERIFIED** = no source of
ours settles it.

Family: a standalone boss (Asgarnia, the Falador Hard Diary); no raid or dungeon order.

## 1. Ids (C, R)

| What | Id |
|---|---|
| Giant Mole | npc 5779, size 3, scale 118, combat 230; Attack is op 2 |
| Baby Mole (three forms) | npc 5780 / 5781 / 5782, size 1, scale 128 / 118 / 108, no ops |
| Stand / walk (all four) | seq 3309 (134 cycles) / 3313 |
| Swipe | seq 3312 (30 cycles), 72 in R |
| Block | seq 3311, 87 in R, each with one of the player's arrows |
| Burrow down / up | seq 3314 (97 cycles), 11 of 11 burrows / 3315 (45 cycles), R t660 (the one surfacing in view) |
| Death | seq 3310, 13 of 13 kills |
| Mud | spotanims 571 cloud (8 per burrow), 572 hole (1), 570 thrown mud (4 projectiles), 573 hole she comes up from |
| Synths | 1642 every swipe (72 of 72), 1646 every hit on her (0s too), 1645 her death (13 of 13), 1647 mud on the screen (3 of 3) |
| Area sounds (range 10, on her south-west tile) | 1641 as she digs (11 of 11), 1644 where she comes up |

Stand seq and every seq above are framemap 121 (C). Posed extent of 5779 on its stand seq (render `standingExtent`,
cache `DEFAULT_CACHE_ID`): radius 216.3, top 150.3 units.

Levels (C stats = W): hitpoints, attack, strength, defence 200, magic 200, ranged 1. Bonuses (W): no attack bonuses;
defence stab +60, slash +80, crush +100, magic +80, ranged +60 light / standard / heavy. W immunities: poison 0%
resistance (not immune), venom converts to poison; 50% elemental weakness to earth spells.

## 2. The lair

Regions 6992 and 6993 (x 1728..1791, y 5120..5247), plane 0 (C). R enters at (1752, 5237) (t13). She spawns with her south-west tile on (1759, 5189) (R: 12 of 13
respawns; the 13th died out of view), facing a random way, 17 ticks after her death seq (R; the sim runs one kill).
The sim starts the player at (1760, 5182), 6 tiles south of her (R t165 shot her from (1756, 5180)).

Baby moles: 15 wander the lair (R); `BABY_TILES` are the tiles R first shows each on, not their spawn tiles.

## 3. Melee (W, R)

- Not aggressive (W): she stands at her spawn until a hit lands (R t162-169: still until the hit at t169).
- She starts walking on the tick the hit lands (R t169, t288) and her first swipe comes 2 ticks after the hit when
  she is already in reach (R t226 -> t228), half her speed.
- Swipe every 4 ticks (W; R t133 / 137 / 141, t228 to t244), crush, max 21 (W). The splat lands on the swipe tick: 67
  of 72 swipes carry the player's splat that tick, the other 5 swung with the player out of reach. She swings on the
  tick she steps into reach (R t133, t176, t295).
- Protect from Melee blocks it fully (W; R: every swipe a 0 under the prayer).

## 4. Burrow (W, R)

- Trigger (W, Mod Ash): each hit, 0s included, has a 1 in 4 chance while her health is between 5% and 50%; a magic
  splash is no hit and poison never triggers it; W Changes: she no longer digs at or below 10 hitpoints. The window
  reads her hp after the hit: R t484 a 68 took her from 121 to 53 hp (60% -> 26%) and she dug. The sim: hp after the
  hit in 11..100; a typeless hit (poison) never triggers it.
- Timing (R, 11 of 11): the burrow seq 3314 plays the tick after the hit that set it off; on the hit tick her seq is
  reset and she stops. 2 ticks after the dig she is at the new spot (R t185, t248, t660, t677, t786, t887): the hole
  573 on the new spot's centre and area sound 1644 on its south-west tile; in view she teleports there and plays 3315
  (R t660).
- She loses her target (W "losing aggression") and wanders round the new spot until hit (R: 61 single steps in 101
  visible ticks between surfacing and the next hit, runs of up to 8 tiles one way). Her hp is unchanged.
- Where (R, the surface tick's area sound 1644 tile, else the Falador shield's hint arrow, which points at her centre,
  minus 1 = south-west): (1739, 5177), (1778, 5187), (1736, 5207), (1773, 5172) twice, (1752, 5148),
  (1759, 5162), (1777, 5164), (1776, 5206) twice, (1774, 5231). Every move in R was 17+ tiles; the sim picks one of
  these 9 at least 10 tiles from where she dug.
- The dig's mud (R, 11 of 11): 8 clouds 571 and the hole 572 in a 3x3 round a tile one step from her centre to a side
  (R: south 6, north 2, east 2, west 1); 4 projectiles 570 from her centre to tiles -3..+3 from her south-west tile
  (never the centre), start 0..29 cycles in, flight 10 cycles per tile of Chebyshev distance past the first (44 of
  44; a 1-tile throw is 0 cycles in R, 1 in the sim), slope 0..13, heights 0.

## 5. The light (W, R)

- W Giant_Mole: on burrowing "an additional chance of her throwing dirt at the player, which extinguishes open light
  sources of players within melee distance"; covered sources (the bullseye lantern) are unaffected.
- R: the mud reached the screen (clientscript 896 `mole_go_splat` with args 135 and model 12027, and synth 1647, on
  the dig tick) in 3 of the 8 burrows with the player 1 tile from her (t100, t820, t885) and in none of the 3 further
  out (t268 9 tiles, t675 2, t796 3). The player's light was not put out (no message).
- The Mole Hole is level 3 darkness with insects (W Darkness): without a light no attacks; after 9 seconds "You hear
  tiny insects skittering over the ground...", after 18 seconds (30 ticks) "Tiny biting insects swarm all over you!"
  and from then 1 damage that nothing blocks (W Light_source: "1 damage per tick"). The Darkness table leaves the
  Mole Hole's tick count blank.
- The sim: option Light source, Covered (default) or Open. Within 1 tile on a dig, 1 in 3 the mud hits the screen
  (synth 1647); with an open light it goes out: no attacks, the two messages at 15 and 30 ticks, then 1 typeless
  damage a tick. Practice "Relight your light" lights it again (a tinderbox in the game).

## 6. Death (R)

Death seq 3310 on the tick after the killing splat in R (13 of 13; the sim plays it on the splat's tick, as the engine
calls onDeath), gone 2 ticks after (13 of 13). The run is won when she is gone.

## 7. Presets (W Giant_Mole/Strategies)

Ranged (Twisted bow; the recorded setup), Magic (Tumeken's shadow), Melee (Osmumten's fang), each the guide's first
pick per slot the item table has, Protect from Melee on; potions per the guide, anglerfish in place of its spade,
light, Falador shield and teleports.

## 8. UNVERIFIED

- The mud-on-screen chance (1 in 3 here; R 3 of 8) and which side of her centre the hole is on (random here).
- That the 9 recorded spots are all her surfacing spots, and the 10-tile minimum move.
- Her wander after surfacing: a new target within 8 tiles of the spot, 1 in 3 per idle tick.
- The game's message when the light goes out and when an attack is refused in the dark.
- The insect damage rate in the Mole Hole (1 a tick, the Lumbridge Swamp Caves value).
- Baby moles: their spawn tiles, wander (within 3 tiles, 1 in 8 per tick) and that they walk through other npcs.

## 9. Needs from the engine

The fight is Available: with the light covered (the default) none of these change how it plays; they touch only the
Open light option's look and the Falador shield's pointer.

- A hint arrow: with the Falador shield worn, the game keeps one on her (on the npc, R t485) and moves it to her new centre
  tile as she comes up (R t103, t487, t798, t822); the sim draws none.
- A screen overlay for the mud splat (the game's clientscript draws model 12027 over the view) and a darkness level
  (the screen dims almost black with the light out): the fight sets `state.darkSince`, nothing draws it.
- An item for the light: the sim has no light-source items, so the option stands for what the player carries, and
  no tinderbox relights it (the practice action does).
