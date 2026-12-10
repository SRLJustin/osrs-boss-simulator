# Kalphite Queen

The Queen's chamber of the Kalphite Lair. Code: `src/content/kalphite-queen/` (`data.ts` numbers, `fight.ts`,
`kalphite-queen.test.ts`). Sources: cache dumps of the current `DEFAULT_CACHE_ID` (npc defs, seqs, spotanims, region
13972 collision), the OSRS wiki (Kalphite_Queen oldid 15430025, Kalphite_Queen/Strategies 15429017, Flinching 15259611,
fetched 2026-12-10) and three recordings:

- `replays/community/bosses/OSRS-KalphiteQueen-1511-rev224.bin` (R1511): a plain world, two pulls on the grounded form
  with a cannon and Kalphite guardians nearby, no kill. Used for distance-1 timings and damage.
- `replays/community/bosses/OSRS-KalphiteQueen-1864-rev227-LeaguesV.bin` (R1864): Leagues V, 15 kills (t977..t2807),
  melee under / beside her, Protect from Magic.
- `replays/community/bosses/OSRS-KalphiteQueen-545-rev227-LeaguesV.bin` (R545): Leagues V, 37 kills (t2394..t5182),
  a twisted bow from distance 9..10, Protect from Magic.

The Leagues recordings give the timings (52 kills). Their hitsplats are less useful for damage: Leagues relics and
the lair's workers and guardians hit the player too, and R545's grounded spines roll 0 far more often (37 of ~60 at
distance 10) than R1511's or the wiki's "always hits" allow, so damage follows R1511 and the wiki.

## 1. Lair

- Region 13972 (54 << 8 | 148), plane 0. The chamber's floor spans about x 3466..3510, y 9482..9517, with a rock column
  at x 3482..3491, y 9498..9507 that blocks movement and line of sight (`kalphite-queen.test.ts` holds the walk mask).
- She spawns with her SW tile on (3474, 9496) facing south (R545 t2394 and every respawn in R545 / R1864 `[add]` lines).
- Player starts: Rope = (3508, 9493), where the lair rope lands (R545 t2415); In range = (3488, 9493), 10 tiles east of
  her spawn, the distance the R545 ranger fought from (t2428: player (3484, 9493), Queen at (3470, 9498)).
- Not modelled: the Kalphite guardians, workers, larvae and cocoons of the lair (the wiki's 1/20 worker hatch per hit
  near a cocoon), and the instance braziers.

## 2. Npcs

| Form | id | size | level | hp | att / str / def / rng / mag | stand / walk | defence stab / slash / crush / magic / ranged |
|---|---|---|---|---|---|---|---|
| Grounded (Crawling) | 963 | 5 | 333 | 255 | 300 / 300 / 300 / 1 / 150 | 6239 / 6238 | 50 / 50 / 10 / 100 / 100 |
| Airborne | 965 | 5 | 333 | 255 | 300 / 300 / 300 / 1 / 150 | 6236 / 6236 | 100 / 100 / 100 / 10 / 10 |

Levels: cache = wiki. Aggressive stats all +0, attack speed 4, max hit 31 for every attack [W]. 4303 / 4304 are copies of
963 / 965 with the same defs [CACHE] (not used). Her overhead prayers (grounded: Protect from Magic and Missiles at once,
airborne: Protect from Melee) only stand for the defence bonuses above, they block nothing [W Strategies]. The airborne
form shows Protect from Melee; the grounded form shows no icon (see Needs from the engine).

Seqs [R, framemap from the cache]: grounded 6241 melee, 6240 ranged, 1172 magic, 6232 block, 6242 death (145 cycles),
all framemap 1422; airborne 6235 melee, 6234 ranged, 1170 magic, 6237 block, 6233 death (265 cycles), 6270 the emerge
seq (345 cycles), all framemap 1425.

## 3. Attacks

- Every 4 ticks [W; R: 453 of 462 attack gaps are 4, 8 are 8]. She attacks from up to 10 tiles edge to edge [R: attacks
  seen at distance 1..10, never 11; at 11 she walks toward the player, R545 t2606, t2691], with line of sight. From
  under her she cannot attack [W Strategies].
- In melee reach she picks melee, ranged or magic; further out ranged or magic. Counts at distance 1 over both forms
  [R]: 72 melee, 76 ranged, 94 magic; beyond it the two styles about half each. UNVERIFIED: equal weights.
- Melee: stab, rolls accuracy (attack 300, +0), max 31, lands on the attack tick [R1864: 6235 / 6241 hitsplats on the
  attack tick].
- Ranged (spines, 288 grounded / 289 airborne): always hits, 0..31, Protect from Missiles blocks it. A roll above 0 drains
  1 prayer point even when prayed [W Strategies]; the fight rolls the damage when she attacks so the drain follows the roll.
  It also hits players next to the target [W] (one player here: nothing to splash).
- Magic (orb 280, cast spotanim 278 / 279, impact 281 on the target): always hits, 0..31, Protect from Magic blocks it. The
  orb bounces from player to player [W]; with one player there is no one to bounce to.

Projectiles [R map_projanim_v1, start / end cycles, end = base + per tile x distance, slope, progress, heights]:

| Shot | start | end | slope | progress | heights | evidence |
|---|---|---|---|---|---|---|
| Grounded spines 288 | 30 | 26 + 8d | 20 | 255 | 30 -> 31 | R1511 t63 (34 at d 1), R545 t2440 (106 at d 10) |
| Airborne spines 289 | 10 | 26 + 8d | 10 | 170 | 50 -> 31 | R545 t2465 (42 at d 2), t2564 (98 at d 9) |
| Grounded orb 280 | 45 | 40 + 15d | 10 | 144 | 65 -> 43 | R1511 t47 (55 at d 1), R545 t2428 (190 at d 10) |
| Airborne orb 280 | 10 | 16 + 3d | 10 | 170 | 63 -> 31 | R1864 t1066 (19 at d 1), R545 t2469 (22 at d 2) |

Hit delays (attack tick to hitsplat) [R, the player's hitsplats after each attack]:

- Ranged, both forms: floor(end / 30): 1 tick at distance 1..4 (130 of 140 attacks), 3 at 9..10 (every one of 27
  airborne spine attacks in R545, e.g. t2564 -> t2567, t3172 -> t3175).
- Grounded magic: 2 ticks at distance 1 (R1511 + R1864, 30 of 47), 5 at distance 10 (R545 t2428 -> t2433, t5135 ->
  t5140, with nothing else in flight). UNVERIFIED: the steps between (taken as one tick per 3 tiles).
- Airborne magic: on the attack tick at distance 1 (R1864, 48 of 48, e.g. t1066), 1 tick at 2..5 (R545, 46 of 48),
  2 at 9..10 (R545, 7 of 19; the rest land 0..1 among other hits). UNVERIFIED: distance 6..8 (no recording), taken as 1.

Flinching [W Flinching 15259611, whose example is this boss]: a hit while she is out of combat holds her next attack
floor(4 / 2) = 2 ticks; her combat timer is 8 ticks.

## 4. The form change

The game transforms npc 963 into 965 in place ([transformation] line). The sim has no form-change command, so the fight
despawns 963 and spawns 965 on the same tile, then plays 6270 on the new npc (6270 is the airborne skeleton's seq).

Timings [R, 52 of 52 kills in R545 + R1864]:

- The grounded form's death seq 6242 (sound 564) starts 3 ticks after the hitsplat that empties her (37 of 52; 15 at 4).
- 4 ticks after 6242 the airborne form appears: spotanim 1055 (the shed exoskeleton), seq 6270, area sound 552 (52 of 52,
  e.g. R545 t2448 -> t2452).
- Its first attack comes 13 ticks after the change (51 of 52; one 14), so kill to first airborne attack is 20 ticks,
  the wiki's "20 game ticks" for the transition.
- The airborne form's death seq 6233 (synth 553) starts a tick after its last hitsplat (34 of 52; 18 on it); it is
  removed 6 ticks later with the kill message (52 of 52), and the fight is won.

Not modelled: the second form reverting after 20 minutes alive [W], stat drains carrying over to the second form [W]
(the new npc starts at full Defence).

## 5. Sounds

Server sounds [R]: area 557 grounded magic cast (range 16, at her SW tile), area 559 its impact (range 10, at the target
tile, delay = the orb's end cycle), area 564 grounded death (range 20), area 552 the form change (range 20); synths 555
spines (both forms), 563 grounded melee, 551 airborne melee, 558 + 559 airborne magic, 553 airborne death.

## 6. Setup

- Presets (wiki Strategies tables, a top pick per slot the item tables carry): twisted bow + Masori, Scythe of Vitur on
  Jab (crush) + Torva, Tumeken's shadow + Ancestral; Protect from Magic in each (the wiki's advice for both forms).
- Practice: back to the start, the airborne form at once, heal her.
- Boss select: lobby npc 963 (5x5), showcase seqs 6241 (melee), 6240 (spines), 1172 (magic cast). Its stand-pose extent
  (for `src/app/lobbyExtents.fixture.ts`, a SIM_NET `standingExtent` of 963): radius 294, top 303.

## 7. UNVERIFIED

- Equal odds between the styles she can use (section 3).
- Grounded magic delay between distances 1 and 10; airborne magic delay at distance 6..8.
- She walks toward the player by the engine's step rule; the recordings show her stepping in at distance 11 but not her
  exact path choice.

## 8. Needs from the engine

- A combined Protect from Magic + Missiles overhead (the grounded form's headicon): `setNpcOverhead` takes one icon.
- An npc form change that keeps the npc (index, interaction, drained Defence): today it is a despawn and a spawn.
- The 40% fire spell weakness [W infobox] has no engine field.
- Splash for the spines and a bouncing orb need more than one player.
