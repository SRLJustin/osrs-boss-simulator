# Bryophyta

The moss giantess, in her instanced lair under the Varrock Sewers (a giant boss, like Obor). Code:
`src/content/bryophyta/` (`data.ts` numbers, `fight.ts`, `achievements.ts`, `bryophyta.test.ts`). Sources:

- [REC] `replays/bosses/OSRS-Bryophitabin` (rev 239): 8 kills by one player with a Scythe of Vitur, switching to a
  2h axe for the growthlings. Ticks below are that transcript's tick headers. Kills start at t25, 83, 136, 182, 227,
  258, 314, 348; growthlings appear in kills 2, 5 and 8.
- [L1] `replays/community/agility/Other/OSRS-Agility-Other-20241212T2148-rev227-Leagues` (2 kills, t382-435 and
  t505-; growthlings, Take-axe, use-an-axe prunes, poison) and [L2] `.../OSRS-Agility-Other-20241226T1522-rev227-Leagues`
  (2 kills around t5663-6170, poison). Leagues worlds (boosted damage; only timings, ids, lines and poison used) and
  before the 2 July 2025 growthling update.
- Search: every transcript was grepped for npc lines of 8194 / 8195 (any name form); only these three hold her.
- [W] the OSRS wiki as fetched 2026-12-10: Bryophyta (oldid 15406491, infobox and Strategy), Growthling (oldid
  15365125, incl. its Mod Ash quotes of 18 and 19 May 2023).
- [CACHE] npc defs, seq lengths and the collision of region 12955 (scratch dumps).

## 1. Lair

- An instance of region 12955 (50 << 8 | 155), plane 0; the transcript's tiles are template tiles ([REC t25]
  `build_area` copies (3200..3239, 9920..9951) at rotation 0).
- Walkable floor x 3214..3228, y 9927..9941, ringed by cave wall (`LAIR_ROWS` in `data.ts`, the test's collision).
  Locs [CACHE]: Rock Pile exit 32535 (2x2) at (3212, 9937), Logs 32536 ("Take-axe") at (3228, 9932), the chest 56378
  at (3229, 9934), a Fire 26185 at (3223, 9936), Plants around the walls.
- The player arrives on (3214, 9937) as she appears; her SW tile is (3220, 9933) in 6 of 8 kills ((3221, 9934) and
  (3219, 9934) once each) [REC]. The sim always uses (3220, 9933).

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Bryophyta | 8195 | 3 | 128 | 115 | 130 / 100 / 100 / 1 / 90 | 6 | 16 crush, 10 magic |
| Growthling | 8194 | 1 | 37 | 10 | 40 / 38 / 40 / 1 / 1 | 4 | 5 slash |

Bonuses [W]: Bryophyta +33 attack, +31 strength, everything else 0, a 50% magic weakness (fire); growthlings none, poison
and venom immune. Seqs [CACHE def, REC]: Bryophyta stand 4656, walk 4654, magic 7173, melee 4658, defend 4657, death 4659;
growthling stand 3259, walk 3261, attack 3262, block 3260, death 3263. All of her seqs are frame skeleton 1081, so 4658 and
7173 are the boss select showcase. Lobby posed extent (stand 4656): radius 234.7, top 380.

## 3. Her attacks

- Every 6 ticks [W; REC every kill: t84, 90, 96, 102, 108, 114]. First cast the tick after she appears (8 of 8).
- She never walks [W Strategy: "she won't move towards players and won't use melee attacks if they are out of her
  reach"]. One step south in kill 5 (t287) is unexplained and not modelled. In melee reach she uses melee or magic:
  13 melee, 15 magic over the 28 attacks after each kill's opening cast [REC]; the sim rolls 1/2 (UNVERIFIED).
- Melee 4658: the hit lands on the attack tick [REC t38, t201, t240]; the prayer read is that tick's.
- Magic 7173: earth blast projectile 139, launch cycle 51, end 46 + 10 per tile of edge distance (56 at 1, 96 at 5, 106
  at 6, 116 at 7), heights 172 -> 124, angle 16, progress 64 [REC, 22 casts]. The hit lands floor(end / 30) ticks after
  the cast [REC t26 -> 29, t32 -> 33, t183 -> 186, t259 -> 262]. Impact 140 (accurate) or splash 85 (miss) is sent on the
  player at the cast, delay = end, height 124.
- Prayer for magic is read before the landing tick: in kill 2 Protect from Magic went on at t87, the cast of t84 (impact
  140) landed at t87 for 4 [REC]. The sim reads it at the cast tick (where the impact / splash is picked).
- Protection prayers block fully [W]. Under Protect from Magic the cast still rolls: 140 and 85 both show while prayed
  [REC; L1 t517-607 overhead 2]; the sim rolls it with a 0..0 prayed range, so the impact / splash and the poison below
  follow the roll.
- Poison [W infobox: 8, members worlds only]: on the landing tick of an accurate cast (impact 140), prayed or not, the
  player is poisoned for 8 (varp 102 0 -> 40) with "You have been poisoned!" [REC t84 -> 87; L1 t541 -> 543 for 0 under
  Protect from Magic; L2 t5928 -> 5930]. 3 poisonings over the 9 accurate casts that met an unpoisoned, non-immune
  player: the sim's 1 in 3 is that ratio (UNVERIFIED). No accurate melee met an unpoisoned player in the recordings, so
  her melee does not poison in the sim (UNVERIFIED). Option Poison (on) = members world; off = free-to-play.

## 4. Growthlings

- Rule [W Bryophyta Strategy, W Growthling]: after she has lost about 25% of her hp, a 1/5 chance to summon three; one
  batch at a time; a lock of about 20 ticks after the last one dies (Mod Ash). She summons only while the player attacks
  her. The wiki pages disagree on whether her own attacks roll ("upon attacking or being attacked" vs "each time she
  attacks").
- Recorded: the three batches appeared on player attack ticks, not on hers: t97 (her cast t96, hp 54), t272 (her melee
  t271, hp 40), t358 (her melee t355, hp 70) [REC]. The sim rolls on each player attack on her when hp <= 75% (UNVERIFIED
  line), none alive and the lock is over; the batch comes the same tick, so the whole spawning attack lands as 0 [REC t273,
  t359: three 0 splats each]. The first batch's spawning attack still landed (t97 -> t98: 10, 5, 0), so which side of
  the roll the spawning hit falls on is unsettled (2 of 3 nullified); the sim nullifies it. Odds: 3 batches over about 16
  player attacks below 75% with none alive and no lock, which fits the wiki's 1/5.
- She takes no damage while a growthling is up, its death anim included [REC t103, t278, t372: 0 splats; t372 had a
  growthling on its death seq], except poison and venom [W Strategy; L1 t414 venom 6 with growthlings up].
- Spawn: three tiles, smoke puff 188 on each, area sound 1930 (range 5) at her tile once per growthling [REC]. Recorded
  tiles were within -5..+3 x and -5..+5 y of her SW tile; the sim picks free tiles within 5 of it (UNVERIFIED spread).
  Her own footprint is not excluded: at t272 one spawned on (3221, 9936) under her 3x3 on (3219, 9934) and never moved.
- They walk one tile a tick and swing the tick they reach the player, then every 4 ticks [REC t98..101 / t101, t276 /
  t280, t359 / t363]; max 5 slash [W].
- Killing them [W Growthling, 2 July 2025 update]: with an axe or magic secateurs worn, one hit kills (a miss too in the
  sim); other damage leaves them on 1 hp. Recorded with the axe: the block 3260 on the player's attack tick, death 3263
  the next tick, removed 2 ticks after the death [REC t107/108/110, t366/367/369]. The sim's cutters: the woodcutting and
  felling axes and both magic secateurs (`CUTTERS`); the blessed axe and the zombie axe do not work [W].
- A cut is a prune, not a swing [REC t107, 108, 110, 282, 284, 286, 366, 367, 369]: the player plays 405, the game
  says "You prune the Growthling.", synths 2497 and 2567, and no hitsplat shows on the growthling. Prunes came on
  consecutive ticks (t107 / t108, t366 / t367), so the sim readies the player's next attack after one. The sim kills it
  the next tick with no splat (its death seq then, as recorded).
- Used from the inventory [W Growthling; L1 t416 / 420 / 426: adamant axe used on a growthling, the prune line, 405 and
  the death 3263 the tick after arrival]: any axe of `AXES`, magic secateurs or plain secateurs 5329 prunes it the same
  way; another item says "Nothing interesting happens.".
- A hit that leaves one on 1 hp: "Cut the growthling down with an axe or secateurs." the tick after [L1 t403 -> 404],
  once for three such hits, so the sim says it once a batch (UNVERIFIED). L1's splat showed the full 10 with the bar
  empty (before the July 2025 update); the sim's splat shows the damage taken (down to 1 hp).
- Logs [CACHE loc 32536 at (3228, 9932), op 1 Take-axe; W Strategy]: a bronze axe 1351 into the inventory; with an axe
  carried "You already have an axe." [L1 t396 click -> t401]. A worn axe counting and the full-inventory line ("You don't
  have enough inventory space.") are UNVERIFIED.

## 5. Sounds

Synth sounds to the player [REC, every occurrence]: her cast 128 (22 of 22) with impact 129 on an accurate cast or
splash 227 on a miss, delay = the flight's end (t26: 227 delay 106); melee 449 (13 of 13); hurt 451 once per splat on her,
0s included (t88, t103); death 450 on the death seq tick (8 of 8); growthling attack 825 (9 of 9) and death 826 on its
death seq tick (9 of 9). Area sound 1930 per growthling (section 4).

## 6. Death and setups

- Death seq 4659 on the killing hit; removed 6 ticks later in all 8 kills [REC t41 -> 47 ... t382 -> 388]; the run is
  won then.
- Her defend 4657 shows on each player attack tick unless she attacked that tick [REC].
- Presets: F2P rune scimitar (rune full helm and kiteshield, green d'hide, amulet of power) and F2P Fire Blast with a staff
  of fire, both with a rune axe [W Strategy]; Scythe of Vitur with a dragon axe [REC weapon; other gear UNVERIFIED].
- Options: Growthlings (on), Poison (on). Practice: back to the start, Summon growthlings, Heal Bryophyta.
- Combat achievements [W] (`achievements.ts`, registered by the integrator in `src/content/achievements.ts`):
  Preparation Is Key (no poison damage), A Slow Death (her last damage poison or venom), Quick Cutter (the third of a
  batch dies within 5 ticks of the first). Left out: the chest tasks (no chest), Fighting as Intended II (no world
  type), Protection from Moss (a run keeps no prayer state at the kill).

## 7. UNVERIFIED

Each would be settled by more official-world kills (several attacks per kill in reach, prayer toggled mid-flight):
- the 1/2 melee / magic pick in reach; the magic reach (10 tiles; she cast from 7);
- the 75% line and the growthling spawn spread; the cooldown counted from the last death; whether the spawning attack
  itself is nullified (section 4);
- the magic prayer-read tick (before landing; the cast is assumed);
- the poison odds (1 in 3) and that melee never poisons (section 3);
- the cut hint once a batch, a worn axe at the Logs, the full-inventory line (section 4).

Not modelled: the Rock Pile's Quick-exit (leaving the lair ends no fight mechanic; the run ends on her death).
