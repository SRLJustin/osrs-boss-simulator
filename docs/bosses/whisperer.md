# The Whisperer (Desert Treasure II, Lassar Undercity) - Awakened and Normal

Sources: `replays/bosses/dt2/OSRS-Whisperer-normal.bin` (official world, 4 normal kills, rq file 270; "kill 1" =
ticks 53-421, the rest 450-769, 785-1164, 1180-1511) and the community Grid Master captures through the recording index:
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
| spot | 2467 bind (80..170, 140-200 seen), 2471 screech (0..40), 2470 screech cast (height 125), 668 / 2458 ghosts | |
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
  seq (57/58/59 -> 60/61/62; the 173 shot was prayed on 173 and blocked). Volley starts 10 ticks apart, 8 once
  two specials are done (4 normal kills); awakened 10 at the start (recording 3285).
- Styles: normal AAA, AAB after 1 special, ABA after 3; awakened AABBB, ABBAA after 2, ABABA after 7 (recording 3299).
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
- Normal: an X before two specials, then X or + (both seen). Awakened: all eight directions; after four specials
  sometimes rows of three either side, vertical recorded (15959), horizontal UNVERIFIED; the mix UNVERIFIED.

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
  +14. Column hp shuffled: normal 60, 40 x2, 20 x5 (kill 1 health bars); awakened 100, 80, 60, 40 x2, 20 x3 (the
  order they broke in recording 3285).
- Screeches end +17 and every 6 (3, awakened 5); start seq 2 ticks before each but the first. +1 the projectile
  to your column; every column loses 20, yours breaks; not behind one (the 2x2 directly north): sanity at +1,
  45 hitpoints (awakened 70) at +2 [W; Grid Master 39 / 60 at +1 / +2]. Broken columns go at +3.
- After the last: +4 leeches seq, +9 back to the real world, +10 the bind.

### 4.3 Soul siphon [REC 280-309, 23319-23359]
- +1 she telejumps to her start tile, +3 ghosts fly out and the realm opens, +4 12 souls (awakened 16, the
  four cardinal tiles added) on fixed tiles, each saying its phrase every 3 ticks.
- Sets 2 Vita / 3 Oratio / 3 Sanitas / 4 Mors [W, REC kill 1]; awakened set sizes UNVERIFIED (one more each).
- The chant ends +21 (awakened +37); results +3. A killed set: Vita 20% hitpoints, Sanitas +15, Mors 50 to her
  (75 when all are killed) [W]; Oratio's prayer restore is not modelled (the engine has no prayer restore call).
  Normal with no set killed, or awakened with any soul left: 50 to you and 100 healed by her [W] (Grid Master
  awakened 30 + 63, UNVERIFIED split).
- Chant +7 back to the real world, +8 the bind.

## 5. Bind and chase [REC]
- Leeches seq + bind projectile (lands +6, message "The Whisperer binds you in place!", you are rooted). She walks
  at you from +5 (156, 241, 314) for 10 ticks; awakened runs 2 then walks 6, wiki (awakened). In melee reach she
  melees and the volley follows 5 later; else the next volley is 3 ticks after she stops (165 -> 168). An ice
  spell freezing her ends the chase (she is freezable). The 10-tile unbind (wiki) is not modelled.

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

## 9. Helper overlays
Her tiles (red alpha 50), the prayer per wisp counted to its hit and Protect from Melee beside her, the tentacle lines counted 3-2-1 to the hit, the weak seeds in green in both worlds, the column order
(1 green, 2 yellow, 3 orange, 4 red, 5 blue) with the hint arrow on the next column, "Run" while the bind flies
and "Freeze" once it lands (red / white each tick). The attack timer at her feet is the sim's.
