# Muttadiles (Chambers of Xeric) - solo, normal mode

Code: `src/content/muttadiles/` (export `muttadilesEncounter`). Numbers live in `data.ts` with their source.

## 0. Sources

| tag | recording | world / rev | team | mode | room rotation |
|---|---|---|---|---|---|
| GM4 | `replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin` | Grid Master, 234 | 4 | normal | 0 |
| GM1 | `replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin` | Grid Master, 234 | solo | normal | 2 |
| CM | `replays/bosses/cox/OSRS-COX-CM.bin`, `CM2`, `CM3` | official, 240 | trio | Challenge Mode | 1 |
| SOLO | `replays/bosses/cox/OSRS-COX-Solo.bin` | official, 242 | solo | normal | 3 |

- Ticks below are transcript ticks of that file. "n/N" = held in n of N cases.
- GM4 is the only file whose room sits at rotation 0, so its npc and loc tiles are the template's as they stand; the
  rotated files agree once a multi-tile npc's corner is mapped (GM1's npc lines name the template NE tile, CM's are
  rotated a quarter turn). Projectile source coords are npc centre tiles in every file.
- SOLO (the only official normal-mode solo) is no use for the bosses: its npc updates decode wrongly (npc seqs land on
  the player, tiles jump between chunks). It shows only the strategy: the player took the room's bronze axe and chopped
  the meat tree down before fighting. Grid Master keeps boss timing but boosts the player and scales party fights:
  player damage and GM4 heal splat values are no evidence.
- CM recorders stood outside the room most of the time: boss-side timing only.
- Wiki Muttadile oldid 15387644 (fetched 2026-12-10) for stats, max hits, the stomp, the water's targeting, the meat
  tree's limits.

## 1. Room

- Template region 13395 (x 3328..3359, y 5312..5343), plane 1 [GM4 / GM1 build_area]. Floor box x 3332..3353,
  y 5317..5329; the pool in the north-west is solid (collision dump of the region).
- Runtime locs [GM4 loc_add]: meat tree 30012 (2x2) at (3350, 5317) rot 0; entrance tendrils 29767 at (3343, 5313)
  rot 0 and (3344, 5313) rot 1; the exit crystal 30018 (2x2) at (3352, 5327) blocking the passage. A bronze axe
  31862 lies at (3342, 5316) in the map.
- The player steps in at (3343, 5314) [GM4 t3546..3552, GM1 611..614].

## 2. Npcs

| npc | id | size | stand / walk | spawn (SW) | facing |
|---|---|---|---|---|---|
| small muttadile | 7562 | 3 (scale 110) | 7417 / 7419 | (3343, 5318) | north-west [GM4 spawnangle] |
| large, submerged | 7561 | 5 (scale 200) | 7425 / 7419 | (3337, 5330) | south |
| large | 7563 | 5 (scale 200) | 7417 / 7419 | (3337, 5325) after emerging | - |
| meat tree | 7564 | 2 | - | (3350, 5317) | - |

- Seqs [cache names]: 7417 idle, 7418 defend, 7419 walk, 7420 bite (melee and eating), 7421 bark (ranged), 7422 lazor
  (magic), 7423 emerge, 7424 slam (stomp), 7425 idle in the water, 7426 death. All on framemap 1667.
- Boss select: the large one 7563; showcase 7421, 7422, 7424. Stand-only posed extent (`standingExtent`): radius 334.4,
  top 257.8.
- Stats [W]: small 250 hp, 150 attack / strength / ranged, 138 defence, 1 magic; aggressive +71 attack, +83 ranged;
  defence stab -5, slash +72, crush +50, magic +60, ranged 0. Large 250 hp, 250 attack / strength / ranged / magic,
  220 defence; +88 attack, +82 ranged; defence -5 / +82 / +60, magic +75, ranged 0. Both: attack speed 4, immune to
  poison and venom, Xerician, 40% weak to earth spells (not modelled), freezable [W changes 29 Nov 2023].
- Max hits [W]: small 28 melee, 30 ranged; large 48 melee, 45 ranged, 23 magic, 72 stomp.

## 3. Attacks

- Spit (ranged, both): seq 7421, projectile 1291, launch cycle 5, angle 5, area sound 385 range 10. Small: heights
  100 -> 146, progress 115, end cycle = 61 + 5 per tile from the npc's centre (GM4 28 of 28, GM1 6 of 6: d 3 -> 76,
  4 -> 81, 5 -> 86, 7 -> 96, 8 -> 101). Large: heights 185 -> 146, progress 250, end = 56 + 5 per tile from its centre
  (GM4 12 of 12, t3934 d 8 -> 96, t3961 d 6 -> 86; CM the same progress and heights).
- Magic ball (large on land, seq 7422; from the water, no seq): projectile 393, launch 61, heights 250 -> 146, angle 5,
  progress 128, area sound 162 delay 10 (range 15 from the water, 10 on land). End = 56 + 5 per tile from the centre
  (GM4 60 of 60, both forms; d 9 -> 101, 10 -> 106, 12 -> 116).
- Hitsplat on attack tick + floor(end / 30), 34 of 34 at the recorder [GM4 t3590 spit 81 -> +2, t3622 76 -> +2,
  t3700 101 -> +3, t3934 96 -> +3, t3961 86 -> +2, t3591 ball 116 -> +3; GM1 t627 ball 106 -> +3]. The tick the prayer
  is read is not separable: the sim reads it at the hitsplat.
- Prayer: protection blocks the bites but only reduces the spit and the magic [wiki Chambers of Xeric/Strategies:
  "protection prayers block the melee attacks, while only reducing their ranged and magic attacks"]. Recorded: a spit of
  23 under Protect from Missiles [GM4 t3592, overhead icon 1], a water ball of 4 under Protect from Magic [GM1 t636].
  GM4 hits are scaled (stomp 99 > 72, ball 29 > 23), so the share let through is not measurable; the sim uses half.
- Bite: seq 7420, lands on the seq tick (the engine's npc melee rule).
- Stomp (large only): seq 7424, area sound 163 delay 30 range 6, hitsplat a tick later [GM4 3831 -> 3832 (99 on the
  recorder), 3835 -> 3836]; 50% over the melee max, a crush melee attack [W, Mod Ash]. In melee reach the large one
  stomped 3 times in 10 melee attacks [GM4 t3798..3947: bites 3798, 3828, 3881, 3897, 3901, 3938, 3947; stomps 3831,
  3835, 3943].
- Choice [W]: melee when in melee reach, else ranged from a distance; the large one stays on ranged or magic for at
  least three attacks before switching (melee not counted). GM4 runs: 4 ranged (3804..3822), 4 magic (3851..3864),
  then ranged 3 (3884..3892), 3 (3925..3934), 2 (3952, 3961) with melee between - never a lone magic attack.
- Attack clock: 4 ticks [W]; recorded gaps 4 and 5 with walking between (GM4 small 3732..3759: 4, 5, 4, 5, 4, 5).

## 4. The water and the emerge

- While the small one lives the large one sits in the water (7561, no attack op) and sends a volley every 6 ticks
  [GM4 t3555..t3789, 34 volleys with a ball at a player, all on one 6-tick grid; CM t3913..t3979 likewise]. Each player in its line of sight is
  picked with chance 1/3 [W, Mod Ash 19 Aug 2020]; GM1 (solo) got a ball in 3 of 5 volleys.
- Small death D (seq 7426), gone on D+3 [GM1 648 -> 651, GM4 3784 -> 3787, CM 3975 -> 3978, CM2 3729 -> 3732]. Emerge
  seq 7423 on D+5, one tile a tick for 5 ticks (teleport moves), form change to 7563 5 ticks after the emerge seq
  [GM1 653 -> 658, GM4 3789 -> 3794; CM2 emerged on D+4: 3733 -> 3738]. Volleys run up to the emerge tick [GM4 3789,
  CM2 3733, GM1 651]. First land attack 4 ticks after the form change [GM1 662, GM4 3798, both bites after walking 2
  ticks]; CM2 barked 1 tick after it [3739].
- Large death: seq 7426, gone 3 ticks later [GM1 669 -> 672]; the fight is won then.

## 5. The meat tree

- Below 50% hp a muttadile faces the tree, walks next to it and eats: seq 7420 on three ticks in a row with a heal
  splat each [GM1 small: hp 37% at 625, walk 625..628, bites 629 / 630 / 631]. Its next attack is 4 ticks after the
  first bite [GM1 633, 639, 645]; it must attack once before the next meal [GM1: below 50% at 632, barked 633, back to
  the tree 634]. At most three meals [W; GM1 629 / 635 / 641; GM4 large 3845 / 3870 / 3910].
- Each bite healed 37 at 250 hp [GM1, 9 of 9; hp 250 checked by the headbar: 160 damage left 11/30]. The sim heals
  floor(15% of max hp) per bite.
- The tree can be chopped down with an axe (Woodcutting decides its hp and the chop damage) [W]; SOLO chopped it in
  about 100 ticks before fighting. The sim has no chopping: the setup's "Meat tree" option starts it chopped down and a
  practice action chops it at once (loc 30012 -> 30013).

## 6. UNVERIFIED

- First attack of the small one 2 ticks in (recorders stepped in and were spat at on the same tick).
- Attack range 10 for spit and magic; the water ignores line of sight (its footprint is in solid tiles).
- The water's first volley 6 ticks in, and its max hit = the large one's magic (23).
- Prayer read at the hitsplat for spit and magic; the share of a spit / magic hit let through a protection prayer
  (one half; up to half the max hit).
- The emerge on D+5 (CM2: D+4) and the first land attack 4 ticks after the form change (CM2: 1 tick).
- Style switch chance 1/2 once three of a style are done; the stomp rate 0.3 (3 of 10 recorded).
- Whether Protect from Melee blocks the stomp (the sim treats it as melee: blocked).
- The stomp's reach is checked on the seq tick only.
- The bite's melee type (crush, like the stomp).
- Heal rule 15% per bite (37 recorded at 250 hp only); giving up after 25 ticks without reaching the tree ([W] "~15
  or so seconds"), the give-up counted as a meal.
- 30013 as the chopped tree's loc.
- Combat levels 194 / 280 (computed; the wiki lists none).
- Walking in and out of melee reach [W "notorious for walking towards and away"] is not modelled: they walk only when
  out of reach.
- Party scaling (hp and stats scale with party size and the highest combat level [W]) is not modelled: solo stats.

## 7. Not built

- Challenge Mode: the CM recordings give timing that matches normal mode (6-tick water grid, D+3 despawn) but no
  numbers of their own; the wiki's CM stats (small 375 hp, 225 / 225 / 207 / 225; large 375 hp, 375 / 375 / 330 / 375;
  max hits small 41 / 44, large 106 stomp / 71 / 67 / 34) are left for a later Challenge Mode option.
- The houndmaster's diary loc 30031 and the exit opening after the kill.

## 8. Needs from the engine

- None to play the fight. A chop interaction on the tree (an npc op with a skill roll on an axe) would let the player
  chop it in the fight instead of the setup option.
