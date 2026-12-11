# Obor

The hill giant boss in his lair behind the gate of the Edgeville Dungeon hill giants. Code: `src/content/obor/`
(`data.ts` numbers, `fight.ts`, `obor.test.ts`, `achievements.ts`). Sources:

- [R t<n>] `replays/bosses/OSRS-Obor` (revision 239), transcript tick n: 6 kills (lives at t111-157, t193-244, t261-298,
  t317-354, t381-415, t443-488), one player in melee gear (scythe) praying Protect from Missiles throughout.
- [W] the wiki page Obor (oldid 15429458, fetched 2026-12-10): infobox, Mechanics, Strategy, Combat Achievements.
- [CACHE] npc 7416, its seqs and spotanims; [MAP] collision of region 12441 plane 0.

## 1. Lair

- Region 12441 (48 << 8 | 153), plane 0, not instanced in coordinates (the transcript's tiles are the map's).
- The pit floor is x 3084..3099, y 9797..9804 [MAP]; the chest (56380, (3085, 9797)) and rocks block (3084..3087, 9797)
  and (3084, 9798). The player climbs in over the rocks 29491 on (3091..3092, 9805..9806): "You climb into the pit.",
  player seq 1148 and an exact move from (3091, 9807) to (3091, 9804) [R t118]. The north edge y 9804 is a wall.
- Start: the player on (3091, 9804) (5 of 6 entries; once (3092, 9804)), Obor on his spawn (3092, 9799) facing south
  ([R] `[add]` at t179, t261, t317, t377, t443). In the game he wanders the pit until the player climbs in; the sim
  starts him on his spawn tile.

## 2. Npc

| id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|
| 7416 | 2 (def scale 175) | 106 | 120 | 90 / 100 / 60 / 120 / 1 | 6 | 22 crush, 26 ranged |

Bonuses [W]: attack +100 melee (strength +68), +100 ranged (ranged strength +65), +0 magic; defence stab +35, slash +40,
crush +45, magic +20, ranged +20 for all three classes. Poison and venom immune, 20% weakness to earth spells [W] -
neither is modelled here (both are `src/shared/npcstats.ts` rows). He can be snared or bound (`freezable: true`; [W]
Strategy, CA "Sleeping Giant").

Seqs [CACHE, R]: stand 4650, walk 4649, melee 4666 (named a fire attack in the cache, but all 16 recorded were from
melee range), ranged stamp 7183, defend 4651, death 4653. All share his skeleton (framemap 1081).

## 3. Attacks

- One attack every 6 ticks, melee or ranged alike [W; R: every gap inside a life]. The first comes the tick after the
  player climbs in [R: t118 -> t119, t198 -> t199, t270 -> t271, t326 -> t327, t386 -> t387, t453 -> t454], always the
  stamp (he is not beside the player yet).
- Choice [W Mechanics]: beside the player, Protect from Melee = 1/2 ranged, otherwise 1/3 ranged. Not beside the
  player he always stamps, and walks in after it with Protect from Missiles on, else on 1 in 3; when he does not walk
  in he still tries one step 4 ticks after the attack. Recorded with Protect from Missiles: 16 melee and 14 stamps,
  6 of them the openers from afar; after every opener he walked in [R t120..t123].
- Melee: seq 4666 (sent with delay 20), crush up to 22, the splat 1 tick later [R: 16 of 16; recorded damage 22, 16,
  15, 2]. Protect from Melee blocks it.
- Stamp (ranged, up to 26): on the attack tick seq 7183, he faces the player's tile and spotanim 140 plays on one
  tile of his 2x2 (map anim, delay 40). That tile is the one under his leading foot for the way he faces [R 14 of 14]:
  north or north-east -> his NE tile, east or south-east -> SE, south or south-west -> SW, west or north-west -> NW.
  He faces his last step while wandering (the openers: t119 east -> SE, t199 south-west -> SW, t271 and t387 west ->
  NW, t454 south-east -> SE) and the player once he is on them (8 of 8 beside him with the player north -> NE, and
  t327, an opener with no step since his spawn). The sim's Obor never wanders, so he faces the player, rounded to an
  eighth of a turn from his centre. A tick later: a rockfall line, spotanim 60 (height 96) on every tile from that
  tile to the player's tile, the first tile left out, delay 6 cycles per tile along it (minor axis by truncating
  division; matches all recorded lines, e.g. t200 (3088, 9797) -> (3091, 9804) on 7 tiles). The line ends on the
  player's tile at the end of the attack tick, not the one he faced: t277 he faced (3091, 9803), the player stepped
  to (3091, 9804) that tick and the line ended there. The player plays 7212 with the line's last delay; sounds 860
  and 1464.
  The splat lands 2 ticks after the seq whatever the distance [R 14 of 14]. Protect from Missiles takes 50% off
  [W, Mod Ash]; here a prayed stamp rolls 0..13 [recorded 3 and 2].
- Defend seq 4651 on the player's attack tick, a tick before the player's splat [R t124 -> t125].

## 4. Knockdown and knockback

- [R] Of the 16 melee attacks (the player always against the north wall): 9 knockdowns - the player plays 7210
  (delay 20) with spotanim 98 (height 160, delay 20) and sound 446 on the splat tick; 1 flyback - the player plays
  12212 (delay 20) on the attack tick and the splat comes 2 ticks after it (t211 -> t213), the player not moved (wall);
  6 with neither. The sim uses those rates (9/16 knockdown, 1/16 flyback). The wiki says 25% knockback and 1/3 of those
  knocked down, which the recording does not fit.
- Stun: after a knockdown the player's next attack came on splat + 3 in 5 of 6 cases (t138 -> t141, t144 -> t147,
  t224 -> t227, t230 -> t233, t290 -> t293; t206 -> t210; also t346 -> t349, t406 -> t409), later than the scythe's
  own 5 ticks would allow (t134 -> t139, t141 -> t146, t285 -> t290, t342 -> t347, t401 -> t406); the player clicked
  Obor again before the next attack at t141, t147 and t226, so a knock stuns through splat + 2 and ends the attack
  (`holdPlayer`, stun). One knockdown (t473) was followed at t478, splat + 5.
- A flyback moves the player up to 2 tiles away from his footprint (diagonal first, then x, then y), stopping at a
  wall; a knockdown does not move the player.
- Option Knockback (on); practice action "Knock back on his next melee".

## 5. Death

Seq 4653 (1145 cycles long), but he is removed 4 ticks after it starts [R: 6 of 6, e.g. t153 -> t157]; the run is
won then. Sound 450 plays on the death tick [R 6 of 6: t153, t240, t294, t350, t411, t484].

Sound 451 plays on every splat the player puts on him, zeros included [R: 60 in the 30 two-hit scythe attacks, e.g.
two on t125 (10, 16) and t135 (0, 19)]. The chest, the giant key and the respawn on a chest click are not modelled.

## 6. Setups and achievements

Presets from [W] Strategy, Protect from Missiles on: Toxic blowpipe with black d'hide; Abyssal whip with a fighter
torso and dragon defender; a free-to-play ranger (Maple shortbow, adamant arrows, rune chainbody, 70 Ranged, 60 Defence,
43 Prayer). The kill tests swap the cache-only maple shortbow for the whip (the unit item table has hand rows only).
Achievement: Squashing the Giant (no damage off prayer). Left out: the chest tasks, Sleeping Giant, Fighting as
Intended and Back to the Wall.

## 7. UNVERIFIED

- The knock rates away from a wall, the flyback distance (2; the CA "pushed back more than one square" implies more
  than 1) and its direction rule, and that a knockdown does not move the player.
- The attack choice with no protection prayer beside him (taken as 1/3 ranged), and the not-approaching branch (the
  recording always had Protect from Missiles on).
- The prayed stamp's damage spread (a 0..13 roll for "50% less damage").
- The prayer read on the splat tick for both attacks.
- The stamp's foot tile facing north-east or north-west, and the eighth-of-a-turn rounding of his facing (every
  recorded engaged stamp had the player north of him).

## 8. Needs from the engine

- Camera shake: the stamp and the knockdown send one (axis 4, random 4) [R t120, t138]; the encounter API has none.
- A player exact move for the climb into the pit (seq 1148 with a slide from (3091, 9807)); the fight starts in the pit.
- Poison and venom immunity and the 20% earth weakness: a row in the shared `src/shared/npcstats.ts` (left to the
  integrator).
