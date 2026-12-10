# The Whisperer (Desert Treasure II, Lassar Undercity) - Awakened and Normal

Sources: `replays/bosses/dt2/OSRS-Whisperer-normal.bin` (official world, 5 normal kills, rq file 270; "kill 1" =
ticks 53-421, the rest 450-769, 785-1164, 1180-1511, 1535-1894) and the community Grid Master captures through the recording index:
`replays/community/whisper/OSRS-ToB-3299-rev234-GridMaster.bin` (an awakened kill 15550-15981 plus a normal one),
`OSRS-Yama-3285-rev234-GridMaster.bin` (awakened 23228-23410, normal 20902-21006) and
`OSRS-Whisperer-3281-rev234-GridMaster.bin` (normal; also under `replays/community/bosses/dt2/`). Grid Master keeps boss timing
but cuts the damage you take (every recorded hit there is ~0.87 of the wiki's), so damage comes from the official
file or the wiki. Wiki: The Whisperer and The Whisperer/Strategies (oldid 15384099). Code: `src/content/whisperer/`
(`data.ts` holds every number below). [REC] = recorded, [W] = wiki, "wiki (awakened)" = an awakened number only
the wiki gives, UNVERIFIED = neither.

## 0. Ids [CACHE + REC]
| kind | id | use |
|---|---|---|
| npc | 12204 The Whisperer | size 3, stand 10230, walk 10232, cb 791; awakened is the same npc (1146 on the wiki) |
| npc | 12208 Tentacle | size 3, stand 10264; spawn seq 10263 + spot 2452, attack seq 10266 + spot 2454 |
| npc | 12210 / 12209 Floating Column (real / shadow) | size 2, stand 8867, spawn seq 10226; loc 47577 (2x2, blocking) under it |
| npc | 12211 / 12212 Lost Soul (real / shadow) | size 1, stand 5538; only 12212 has Attack, 1 hitpoint |
| seq | 10237 / 10238 ranged, 10243 / 10244 magic (shots 1, 3, 5 use the first, 2 and 4 the second), 10234 melee | |
| seq | 10247 / 10248 teleport out / in, 10250 / 10251 / 10252 screech start / idle / end, 10254 leeches (bind), 10256 / 10257 / 10259 souls, 10260 death | |
| spot | 2444 ranged, 2445 magic (start 30, end 90, heights 350 -> 100, angle 254, progress 128) | |
| spot | 2467 bind (80..170, 140-200 seen; awakened ..140), 2471 screech (0..40), 2470 screech cast (height 125), 668 / 2458 ghosts | |
| spot | 2446 magic impact on you (height 100) on every magic landing (177 for 178 magic shots), 177 on her at the bind cast (height 120) | |
| sound | 7321 tentacle splash (area), 7473 tentacle hit (yours, on the hit tick: 328, 1855), 7487 her hurt (area at her centre, range 9, once a tick she takes damage: 305 ticks) | |
| map anim | 2447-2450 tentacle splash (3, 2, 1, 0 tiles from you, delays 5 / 10 / 15 / 20), 2451 screech wave, 2459 seed spawn, 2463 squash, 2461 vanish, 2462 hatch | |
| loc | 47575 seed (real), 47573 weak and 47574 dark seed (shadow) | |
| obj | 28357 / 28356 blackstone fragment (iop 0 Activate) | |
| varbit | 15064 sanity, 15065 realm visited, 15066 seeds perfect, 15067 realm switch allowed | |

## 1. Arena
- Region 10595, plane 0; the Shadow Realm is region 9571, the same floor 256 tiles west (`x - 256`) [REC teleports,
  map dump: identical collision]. Her start SW tile (2655,6368); the recorded first volley had you on (2655,6376).
- The fight in the sim starts with her up (the Odd Figure step is skipped).

## 2. Attacks [REC]
- Volley: 3 shots (awakened 5) on consecutive ticks; each lands and reads your protect prayer 3 ticks after its
  seq (57/58/59 -> 60/61/62; the 173 shot was prayed on 173 and blocked). Volley starts 10 ticks apart, 8 when
  she is below 50% at the volley (1709 hp 452 -> 10 with two specials done, 1719 hp 420 -> 8; every gap of the 5
  kills fits); awakened 10 at the start (recording 3285), the 50% rule there UNVERIFIED.
- Styles: normal by her hitpoints, AAA from 80% up, AAB below, ABA below 30% (Grid Master 3281 t2722 / t3821
  alternate at hp 94 / 92 with two specials done); awakened AABBB, ABBAA after 2 specials, ABABA after 7 (recording 3299).
- Max hits 40 ranged / 36 magic [W]; awakened 53 / 45, wiki (awakened).
- Melee beside her: seq 10234, hits on that tick and the next, the second equal to the first (25/25, 26/26 with
  Protect from Melee) [REC 961/962, 1360/1361]. Normal unprayed max 42 [W], prayed cap 30 UNVERIFIED; awakened
  50-72 / 37-52 prayed, wiki (awakened). Next volley 5 ticks after a melee [REC]. A melee in the middle of a
  volley (wiki) is modelled but not recorded.

## 3. Tentacles [REC]
- Spawn one tick after the last shot (volley + 4; awakened + 6), 3x3, centre 4 tiles from your tile; attack the
  next tick; splash along their line to your tile on the tick after (map anims, sound 7321 range 5 delay 21);
  removed 4 ticks after the spawn.
- Hit: the tile you ended the splash tick on, if it is on a line: 20 (awakened 30, wiki (awakened)) and as much
  sanity; once (328: 20 + sanity 20; 23245 on the west line). A tentacle whose 3x3 would sit on a wall or on her
  does not spawn (172: three; 23242: seven).
- Normal: an X while she is at 55% or more, then X or + (all 21 waves at hp 498-737 after the first special were X;
  a + at hp 483 -> 413 with one special done, Grid Master 3281 t5391; wiki "after two special attacks"). Below it
  24 of 57 recorded waves were a +; the 1 in 2 roll is UNVERIFIED.
- Awakened: the X is seven, the corners, east, west and one of north / south (3285 t23242 north, t23252 south with
  all eight free; wiki "seven tentacles"); after four specials sometimes rows of three either side, vertical
  recorded (15959), horizontal UNVERIFIED; the mix UNVERIFIED.

## 4. Specials
Thresholds 720 / 495 / 270 [W, REC]; awakened 2400, 2120, 1820, 1600, 1310, 1050, 800, 500, wiki (awakened). A
special starts on the next attack slot below its threshold: teleport-out seq, then +1 the teleport-in seq and
its message [REC]. Rotations seeds -> screech -> souls or screech -> souls -> seeds [W; REC both], cycled
(awakened: 8 specials, recording 3299). She takes 30% damage outside the realm, 40% inside, while one runs [W].

### 4.1 Corrupted seeds [REC 116-151, 646-686]
- +3 leeches seq, +6 the seeds (real 47575 on every seed, shadow 47573 weak / 47574 dark), the realm opens.
- Four layouts, every one seen in 13 seeds specials: two shapes with two patterns each (`SEED_LAYOUTS`).
- A seed under the tile you ended last tick on is squashed now (656 -> 657); a dark one hits 15-25 [W; 24 REC],
  awakened 60-75, wiki (awakened). All weak squashed ends it: "deter ... perfectly, regaining some sanity" (+15)
  when no dark one was touched.
- Timer 40 ticks from the spawn, awakened 26 (head bar 35 falls 2 / 3 a tick). Hatching: message, then a hit and
  sanity loss the next tick; 26 / 22 recorded in Grid Master, 30 / 25 used (UNVERIFIED).
- End +2 back to the real world, +3 the bind.

### 4.2 Screech [REC 197-236, 23255-23306]
- +1 she telejumps to (2655,6356); +3 start seq; +5 idle, 8 columns on fixed tiles, the realm opens; it closes at
  +14. Column hp: normal one 60 and each other column 40 one time in three, else 20 (shadow-column health bars on
  spawn, 13 screeches: one 60 every time, 26 of 91 others 40, 1 to 3 a screech); awakened 100, 80, 60, 40 x2, 20
  x3 shuffled (the one screech of recording 3285).
- Screeches end +17 and every 6 (3, awakened 5); start seq 2 ticks before each but the first. +1 the projectile
  to your column; every column loses 20, yours breaks; not behind one (the 2x2 directly north): sanity at +1,
  45 hitpoints (awakened 70) at +2 [W; Grid Master 39 / 60 at +1 / +2]. Broken columns go at +3.
- After the last: +4 leeches seq, +9 back to the real world, +10 the bind.

### 4.3 Soul siphon [REC 280-309, 23319-23359]
- +1 she telejumps to her start tile, +3 ghosts fly out and the realm opens, +4 12 souls (awakened 16, the
  four cardinal tiles added) on fixed tiles, each saying its phrase every 3 ticks from +7 (287, 290 ... 299 for
  the start 280; 5 of 5 siphons).
- Sets 2 Vita / 3 Oratio / 3 Sanitas / 4 Mors [W, REC kill 1]; awakened four of each (3285 t23329: 16 shouts).
- The chant ends +21 (awakened +37); results +3. A killed set: Vita 20% hitpoints, Sanitas +15, Mors 50 to her
  (75 when all are killed) [W]; Oratio's prayer restore is not modelled (the engine has no prayer restore call).
  Normal with no set killed: "You fail to disrupt the Whisperer's chant.", as much hitpoints and sanity to you
  and she heals 75 (Grid Master 3285, 3 of 3: 34 + 34, heal 75); 40 is the value its damage cut brings to 34
  (UNVERIFIED; the wiki's 50 cannot). Awakened with any soul left: 50 to you, 100 healed, the wiki's numbers
  (Grid Master awakened 30 + 30 sanity and a 63, UNVERIFIED split).
- Chant +7 back to the real world, +8 the bind.

## 5. Bind and chase [REC]
- Leeches seq + spot 177 on her + bind projectile (lands +6, awakened +5 (3285 t23306 -> 23311), message "The
  Whisperer binds you in place!", you are rooted). She walks one tile a tick at you from +5 (14 of 14 normal
  binds), awakened from +3 (3285 t23309-23315, walks not runs), for at most 10 steps (awakened 8, the wiki's 2 +
  6, UNVERIFIED). In melee reach she melees and the volley follows 5 later. Otherwise she turns back 4 ticks after
  her last step, at most 15 after the cast, and attacks 2 later: frozen walks attack last step + 6 (236: steps
  +5..+7, attack +13; 11 of 11), the full walk cast + 17 (151 -> 168). An ice spell freezing her ends the chase
  (she is freezable). The 10-tile unbind (wiki) is not modelled.
- No bind: below the next special's threshold on the bind tick the next special starts there (Grid Master 3281,
  7 of 7); under 100 hitpoints she attacks the next tick instead (wiki; 3281 t2941 -> 2942); after a cleared seeds
  special one time in three she skips it and attacks the next tick (880 -> 884, 1 of 5 normal clears; the 1 in 3
  UNVERIFIED).

## 6. Shadow Realm and sanity
- The fragment (Activate) works only while a special has it open, else "Your blackstone fragment seems
  unresponsive." A click moves you and her 256 west on the next tick (126 -> 127) and back the same way.
- Sanity: -3 on entering and every 4 ticks inside, with as much prayer; +1 every 4 ticks outside [REC 127/131/135,
  159/163]. Awakened -4 inside and no regen [W]. At 0: "The darkness ... consume your mind!" and death 10 ticks
  later unless it rises (Grid Master 20995 -> 21005). The sim shows sanity as the second boss bar.

## 7. Enrage and death [REC 380-421, 734-769, 15963-15981]
- At 0 hitpoints she heals 140 (awakened 250, wiki (awakened)) instead; +4 message, +5 you and her into the
  realm, +7 the first attack, then one every 2 ticks. Normal RRMM.. with one tentacle each; awakened MRMR.. with
  two tentacles every second attack [REC 15972-15980].
- Death seq 10260; 5 ticks later she is gone and you are back outside at full sanity.

## 8. Stats
Normal [CACHE + W]: 900 hp, attack 280, strength 280, defence 250, ranged 180, magic 180; awakened [W]: 2700,
378, 378, 300, 243, 225. Defence +180 stab / +300 slash / +220 crush / +10 magic / +300 ranged. Attack bonuses
melee +140, ranged +160, magic +190 (infobox order, UNVERIFIED mapping).
