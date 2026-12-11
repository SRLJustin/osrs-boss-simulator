# Kalphite Queen

The Queen's chamber of the Kalphite Lair. Code: `src/content/kalphite-queen/` (`data.ts` numbers, `fight.ts`,
`kalphite-queen.test.ts`). Sources: cache dumps of the current `DEFAULT_CACHE_ID` (npc defs, seqs, spotanims, loc
23591, region 13972 collision), the OSRS wiki (Kalphite_Queen oldid 15430025, Kalphite_Queen/Strategies 15429017,
Flinching 15259611, fetched 2026-12-10) and three recordings, all of them read for every number below:

- `replays/community/bosses/OSRS-KalphiteQueen-1511-rev224.bin` (R1511): a plain world, two pulls on the grounded form
  with a cannon and Kalphite guardians nearby, no kill.
- `replays/community/bosses/OSRS-KalphiteQueen-1864-rev227-LeaguesV.bin` (R1864): Leagues V, 15 kills (t977..t2807),
  melee from a side tile, Protect from Magic.
- `replays/community/bosses/OSRS-KalphiteQueen-545-rev227-LeaguesV.bin` (R545): Leagues V, 37 kills (t2394..t5182),
  a twisted bow from distance 9..10, switching between Protect from Magic and Protect from Missiles.

Counts below are over all three (52 kills, 581 attacks). Hit delays are counted on attacks where the player stood
still, with the distance taken from the projectile's end cycle (the tile distance in the transcript lags a moving
player). Kalphite guardians and workers hit the player in sync with her 4-tick clock in most pulls, so a hit splat is
counted only where it is hers by tick and value.

## 1. Lair

- Region 13972 (54 << 8 | 148), plane 0. The chamber's floor spans about x 3466..3510, y 9482..9517, with a rock column
  at x 3482..3491, y 9498..9507 that blocks movement and line of sight (`kalphite-queen.test.ts` holds the walk mask).
- She spawns with her SW tile on (3474, 9496) facing south (every `[add]` line, 54 spawns).
- Player starts: Rope = (3508, 9493), where the lair rope lands (R545 t2415); In range = (3488, 9493), 10 tiles east of
  her spawn, the distance the R545 ranger fought from (t2428: player (3484, 9493), Queen at (3470, 9498)).
- Not modelled: the Kalphite guardians, workers, larvae and cocoons of the lair (the wiki's 1/20 worker hatch per hit
  near a cocoon), and the instance braziers. A cocoon hatching sends area sound 556 (range 10) at the cocoon tile
  [R545, R1864: (3482, 9502), (3486, 9498), (3464, 9495), (3477, 9481), (3480, 9481), (3486, 9506), (3472, 9508)].

## 2. Npcs

| Form | id | size | level | hp | att / str / def / rng / mag | stand / walk | defence stab / slash / crush / magic / ranged |
|---|---|---|---|---|---|---|---|
| Grounded (Crawling) | 963 | 5 | 333 | 255 | 300 / 300 / 300 / 1 / 150 | 6239 / 6238 | 50 / 50 / 10 / 100 / 100 |
| Airborne | 965 | 5 | 333 | 255 | 300 / 300 / 300 / 1 / 150 | 6236 / 6236 | 100 / 100 / 100 / 10 / 10 |

Levels: cache = wiki. Aggressive stats all +0, attack speed 4, max hit 31 for every attack [W]. 4303 / 4304 are copies of
963 / 965 with the same defs [CACHE] (not used). Overheads [W]: the grounded form shows Protect from Magic and Missiles
at once (`'ranged_magic'`), the airborne form Protect from Melee. They only stand for the defence bonuses above and
block nothing [W Strategies].

Seqs [R, framemap from the cache]: grounded 6241 (jaws) and 1185 (claws) melee, 6240 ranged, 1172 magic, 6232 block,
6242 death (145 cycles), all framemap 1422; airborne 6235 melee, 6234 ranged, 1170 magic, 6237 block, 6233 death (265
cycles), 6270 the emerge seq (345 cycles), all framemap 1425.

## 3. Attacks

- Every 4 ticks [W; R: 473 of 475 gaps are 4]. She attacks from up to 10 tiles edge to edge [R: never from 11; at 11
  she steps toward the player and attacks on that same tick from the new tile, R545 t2606, t2691], with line of sight.
  Within 10 she never steps (0 steps on any engaged tick of the R545 and R1864 kills). From under her she cannot
  attack [W Strategies].
- Aggressive: her first attack comes on the first tick the player is within 10 tiles, whether he has attacked or not
  [R: 54 of 54 pulls; R1511 t19 before his first click t45, R1864 t2603 before t2645]. Until then she does not chase
  him; once engaged (in range once, or hit) she walks toward him whenever he is out of range.
- On a side tile (melee reach) she picks melee, ranged or magic, elsewhere ranged or magic, with equal odds [R: side
  tiles grounded 35 / 37 / 48, airborne 47 / 39 / 48; beyond reach grounded 69 ranged / 71 magic, airborne 79 / 67;
  each is consistent with equal weights]. Diagonal tiles: ranged or magic only (R1511, 2 attacks; R1864 t1675 shows one
  melee with the player on a diagonal, which a moving player's lagging tile can explain).
- Melee: stab, rolls accuracy (attack 300, +0), max 31, lands on the attack tick (grounded 31 of 32, airborne 44 of
  45). The grounded form plays 6241 with synth 563 or 1185 with synth 574 (R1511 + R1864: 24 and 13 of 37, each seq
  always with its synth), taken at equal odds.
- Ranged (spines, 288 grounded / 289 airborne): always hits, 0..31, Protect from Missiles blocks it [R: 53 of 53
  prayed spines splat 0; unprayed 5 of ~170 splat 0, 1 in 32 rolls 0, the highest 30]. A roll above 0 drains 1 prayer
  point even when prayed [W Strategies]; the fight rolls the damage when she attacks so the drain follows the roll. It
  also hits players next to the target [W] (one player here: nothing to splash).
- Magic (orb 280, cast spotanim 278 / 279, impact 281 on the target): always hits, 0..31, Protect from Magic blocks it
  [R: 189 of 189 prayed orbs splat 0, 0 of 20 unprayed]. The orb bounces from player to player [W]; with one player
  there is no one to bounce to.

Projectiles [R map_projanim_v1, every one of her 496; end = base + per tile x distance]:

| Shot | start | end | slope | progress | heights | evidence |
|---|---|---|---|---|---|---|
| Grounded spines 288 | 30 | 26 + 8d | 20 | 255 | 30 -> 31 | 34 at d 1 .. 106 at d 10 |
| Airborne spines 289 | 10 | 26 + 8d | 10 | 170 | 50 -> 31 | 34 at d 1 .. 106 at d 10 |
| Grounded orb 280 | 45 | 40 + 15d | 10 | 144 | 65 -> 43 | 55 at d 1 .. 190 at d 10 |
| Airborne orb 280 | 10 | 16 + 3d | 10 | 170 | 63 -> 31 | 19 at d 1 .. 46 at d 10 |

Hit delays (attack tick to hitsplat) [R, player standing still]:

- Ranged, both forms: floor(end / 30): 1 tick at distance 1..4 (123 of 123), 3 at 9..10 (83 of 83).
- Grounded magic: 2 + ceil(3 (d - 1) / 4) ticks, well after the orb's flight (190 cycles at distance 10, the splat 9
  ticks after the cast). Guardians hit the player on the same 4-tick clock, so the orb's splat is the one that follows
  the prayer on its landing tick (0 under Protect from Magic, damage without): distance 1 -> 2 (R1511 + R1864, 41 of 41
  prayed orbs), 2 -> 3 (R1864, 5 of 5), 3 -> 4 (R545, 1 of 1), 4 -> 5 (R1511 t27, t35, t43 ..., 9 of 9), 5 -> 5 (R1511,
  1 of 1), 8 -> 8 (R545, 2 of 2), 9 -> 8 (R545, 16 of 16 prayed, 3 of 3 unprayed), 10 -> 9 (R545, 25 of 25 prayed, 24 of
  24 unprayed). The splat 4 ticks earlier at distance 9 and 10 is the previous orb's.
- Airborne magic: on the attack tick at distance 1 (48 of 48), 1 tick at 2..5 (47 of 47), 2 at 9..10 (18 of 18).

Flinching [W Flinching 15259611, whose example is this boss]: a hit while she is out of combat holds her next attack
floor(4 / 2) = 2 ticks; her combat timer is 8 ticks. (She is aggressive, so the recordings never show it.)

## 4. The form change

The game transforms the same npc: 963 -> 965 on its index ([transformation] line, 52 of 52), with `enabled_ops`
0b11111 on that tick. The fight keeps the npc: `ctx.transformNpc` to the airborne fields, hp back to 255, the
overhead set to Protect from Melee; drained Defence stays [W: stat drains carry over]. The grounded form really dies
first (no attack on her, hits in flight lost, the player's attack ended: he clicks the new form again, R545 t2465).

Timings [R, 52 of 52 kills]:

- The grounded form's death seq 6242 (sound 564) starts 3 ticks after a ranged killing hitsplat (R545, 36 of 37) and 4
  after a melee one (R1864, 14 of 15). The fight reads the killing hit's style in `modifyIncoming`.
- 4 ticks after 6242 the airborne form appears (52 of 52): spotanim 1055 (the shed exoskeleton), seq 6270, area sound
  552, and loc 23591 "Kalphite queen legs" (5x5, def anim 6269, shape 10) on her SW tile, removed 9 ticks later
  (loc_del at +9 in 52 of 52 kills). The legs block nothing: players and the Queen stand on them (R1864 t1942..1956),
  so the fight clears their tiles.
- Its first attack comes 13 ticks after the change (51 of 52; one 14), so a ranged kill to the first airborne attack
  is 20 ticks, the wiki's "20 game ticks" for the transition.
- The airborne form's death seq 6233 (synth 553) starts a tick after its last hitsplat (melee 15 of 15; ranged 19 of
  37, the other 18 on it); it is removed 6 ticks later with the kill message (52 of 52), and the fight is won.
- After 20 minutes (2000 ticks) alive the airborne form reverts to the grounded one with its hp, and a later kill brings
  out a full-health airborne form [W]. No recording shows it: the revert plays no seq.

## 5. Sounds

Server sounds [R]: area 557 grounded magic cast (range 16, at her SW tile), area 559 its impact (range 10, at the target
tile, delay = the orb's end cycle), area 564 grounded death (range 20), area 552 the form change (range 20); synths 555
spines (both forms), 563 grounded jaws 6241, 574 grounded claws 1185, 551 airborne melee, 558 + 559 airborne magic, 553
airborne death. Area 556 is a cocoon hatching (section 1), not emitted: the sim has no cocoons.

## 6. Replay check

`kalphite-queen.test.ts` "recorded kills replayed" runs two kills with the recorded player tiles, his hits on her (tick,
damage, style) and her recorded style picks, melee seqs and spine rolls scripted into the rng, and compares her seqs,
projectiles (id, end cycle), spotanims, the form change, the legs loc, the despawn and her hit ticks on the player
tick by tick with the transcript:

- R545 kill 1, t2427..t2485: twisted bow from distance 10, then 2 after the change. Every event and hit tick matches
  (orbs on t2437, t2441, t2445; the splats on t2433 and the second ones on t2437..t2445 are the guardians').
- R1864, t2126..t2237: melee from her south side. Every event matches. Her melee on t2171, the tick she dies, shows its
  seq in the recording but never lands; in the sim the player's hit lands before her turn, so in a live fight she does
  not swing that tick at all (the engine's npc / player order), and the test leaves that tick's hit out.

Mismatches found against the transcripts and fixed (each pinned in a test): the second grounded melee seq 1185 and
its synth 574, her aggression (she used to walk at the player from the rope), the melee kill's extra tick before
6242, the legs loc and its removal, despawn + spawn in place of the transformation, the grounded orb's hit delay
(was one tick per 3 tiles), and the attack on the tick a step brings her in range.

## 7. Setup

- Presets (wiki Strategies tables, a top pick per slot the item tables carry): twisted bow + Masori, Scythe of Vitur on
  Jab (crush) + Torva, Tumeken's shadow + Ancestral; Protect from Magic in each (the wiki's advice for both forms).
- Practice: back to the start, the airborne form at once, heal her.
- Boss select: lobby npc 963 (5x5), showcase seqs 6241 (melee), 6240 (spines), 1172 (magic cast). Its stand-pose extent
  (for `src/app/lobbyExtents.fixture.ts`, a SIM_NET `standingExtent` of 963): radius 294, top 303.

## 8. UNVERIFIED

- Grounded magic hit delay at distances 6 and 7 (no recording; the section 3 rule gives 6 and 7).
- Airborne magic delay at distance 6..8 (no recording; taken as 1).
- Equal odds between her two grounded melee seqs (23 / 12 recorded).
- Before she engages she wanders near her spawn (R545 / R1864: random runs of 3..14 steps); the sim has her stand.
  With the player under her she once stepped out a tile (R1864 t1955); the sim has her wait.
- The legs loc's rotation: 0 in 41 of 52 kills, 1 or 3 where she faced west or east; the sim always uses 0.
- Airborne death seq on or a tick after a ranged killing splat (18 / 19).
- The 20-minute revert (wiki only, no seq).

## 9. Needs from the engine

- The 40% fire spell weakness [W infobox]: the engine reads `weakness` from `src/shared/npcstats.ts`, which has no
  Kalphite Queen row. The integrator adds rows 963 and 965 with `WEAK('fire', 40)` (not poison- or venom-immune: the
  infobox says "Not immune").
- Bringing a dead npc back: the grounded form dies, then the game transforms it. The fight sets `dead` back to false
  itself before `transformNpc`; an engine `transformNpc(npc, fields, { revive: true })` (or a `reviveNpc`) would make
  that part of the API.
- Splash for the spines and a bouncing orb need more than one player.
