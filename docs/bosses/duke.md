# Duke Sucellus

Ghorrock Prison asylum. The sim starts him awake (the poison prep is skipped: none of its mechanics touch the
fight). Awakened is the default mode, Normal the other.

Sources:
- [REC normal] `replays/bosses/dt2/OSRS-Duke-normal.bin` (rq `bosses_dt2_OSRS-Duke-normal`, rev 239, 7 kills: wakes at
  t271, t447, ...), `replays/community/duke/Duke.bin` (rq `community_duke_Duke`, 2 kills + 1 death),
  `replays/community/duke/Duke-Damage.bin` (rq `community_duke_Duke-Damage`, off-row magic, 2 failed gazes).
- [REC awakened] `replays/community/duke/OSRS-Leviathan-555-rev227-LeaguesV.bin` (rq recording 555-rev227, Leagues V,
  rev 227, base hp 1540 then; kills from t14798, t14958, t15134-ish) and rq recording 3285-rev234 (Grid Master) /
  recording 1751-rev227 (Leagues) for the bile pool locs. Event worlds keep boss mechanics; their player damage is
  boosted, so only timings come from them.
- [W] wiki Duke Sucellus oldid 15385988 and Duke Sucellus/Strategies oldid 15381755; "wiki (awakened)" = the
  Awakened infobox and the strategy page's Awakened section.
- [CACHE] npc, seq, spotanim defs (scratch SIM_NET dump on `DEFAULT_CACHE_ID`).

The counts below come from analysis over the transcripts above (transcript timeline per tick, cadence letters, slam / gaze / vent tile checks).

## 0. Ids
- Npcs: awake 12191 (both modes; the awakened recordings show 12191), asleep 12167, dead 12192 [CACHE, REC]; vent
  12198 (size 3), Orb of Darkness 11708 (size 1, stand 8652, walk 9542).
- Seqs: stand 10175, melee 10176, magic 10177, spit (flare and bile) 10178, wake 10179, gaze 10180, death 10181,
  dead stand 10183. Door eyes awake idle 10185 (locs 47547-47549, added on the wake [REC t272]).
- Spotanims: melee on him 2439; spikes 2440..2443 on the row y 6451 (2443 at x 3039, 2442 at 3038/3040, 2441 at
  3037/3041, 2440 at 3036/3042); vent spawn 2431 (delay 30), puff 2432, despawn 2433; magic projectile 2434,
  impact 2435; spit projectile 2436; bile projectile 1354; frozen 369; orb warning 382, orb spawn / end 379.
- Area sounds: melee 2707 range 10 at (3039,6452); hurt 7181 range 9 at (3039,6455) on the player's hits; gas 3052
  range 3 at the vent centre on each puff; orb 6545 range 4.
- Bile pool loc 30032 shape 10 rot 1 [REC].

## 1. Arena
Region 12132, plane 0. He sits on (3036,6452) size 7. The floor in front: x 3034..3044, y 6436..6451 (map dump).
Pillars stand at y 6452 either side of him (x 3033..3035 and 3043..3045 are solid). The row y 6451 is the front
row; the spike tiles are x 3036..3042 on it. Vents: 9 of 3x3, SW tiles x 3035/3038/3041 by y 6441/6445/6449.
Player start: (3042,6451), the recorded tile at the wake (t271).

## 2. Attack cycle [REC 10 normal + 4 awakened kills]
Cadence letters (gap to the previous attack): first kill t271..411:
`M5 M5 M5 M5 M5 E5 M6 M5 M5 F5 F3 M4 M5 E5 M6 M5 F5 F3 M4 M5 M5 E5 M6 F4 F3 M3 M4 M4 F4 F3 D3`.
- First attack 5 after the wake (10/10). Speed 5, enraged 4 (hp <= 121 normal, 440 awakened).
- Gaze after every 5 standard attacks (spits do not count); the attack after a gaze is 6 later, enraged too (22/22).
- First flare volley after 3 standard attacks from the first gaze; then after N standard attacks, N set at each
  volley from his hp: > 75% 5, > 25% 4, else 3. Never right after a gaze (an extra standard attack); a due gaze
  goes first.
- Volley size: normal 1 above 50% hp, else 2 (the second 3 after the first); awakened 1 at >= 76%, else 4, gaps
  3, 2, 2 (2/2 volleys, t15009 and t15441).
- After the last spit the next attack is speed - 1 later (M4, enraged M3).

## 3. Melee, magic, gaze
### 3.1 Melee (10176)
Chosen when you stand on the front row x 3035..3043, y 6451 (148/148 recorded). Off it the recordings show both
(11 melee, 22 magic of 33); the sim casts magic there (UNVERIFIED rule).
- Icicles: a crush hit on the seq tick. Normal max 11 [W], 10 prayed (REC max of 70 prayed hits, wiki says 5);
  awakened 12 [REC]. The sim hits the front row and the row south of it.
- Slam: 2 ticks after the seq, on whoever stood on a spike tile at the end of the tick before (148/148: 93 on
  3035 and 44 on 3043 never hit; every hit on 3036..3042). Always hits [W]. Normal 56 [W] / 13..42 prayed (REC min
  13 of 10 hits, W max); awakened 81 (wiki (awakened)) / 13..61 prayed UNVERIFIED.
### 3.2 Magic (10177)
Projectile 2434 st 50 et 120 heights 87 > 25 (91/91), the hit 4 ticks after the seq (10/10). Normal 48 [W],
awakened 71 / 36 prayed (wiki (awakened)); normal prayed 24 UNVERIFIED (the awakened ratio). Prayer read tick
UNVERIFIED (the landing).
### 3.3 Gaze (10180)
Message on the seq tick; the check and its message at +4 on the tile of the end of +3; the damage at +5 with
"You have been frozen!" and spot 369 (27/27: avoided 24 on 3035 / 3043 / 3044, failed 3 elsewhere). Safe tiles
x 3034, 3035, 3043, 3044 on y 6451 (3034 never recorded; it mirrors 3044). Damage 80 (REC min of 4 hits) ..101
normal [W], ..121 awakened. Freeze length UNVERIFIED (5 ticks, the wiki's extremity freeze). Synth 7215 on the
seq tick, 168 at the check either way; the eye interface 829 the game opens over the screen is not drawn
(`replays/community/duke/Duke-normal-FINDINGS.md`).

## 4. Flares and vents
### 4.1 Spit
10178 with projectile 2436 from (3039,6453) to the vent centre, st 20 et 90, heights 350 > 0 (rev 239).
### 4.2 Target
The vent nearest you at the spit (t322: you on 3043,6451 -> (3042,6450); t325 on 3039 -> (3039,6450)). The
awakened 4-spit volleys repeat a vent (3042,6450 / 3039,6450 / 3039,6450 / 3042,6446 with you on 3042-3044);
that order is not modelled (UNVERIFIED).
### 4.3 Vent
The vent npc rises 2 ticks after its spit with 2431; gas (2432 and sound 3052) every 2 ticks from +2 to +14, 2433
at +16, gone at +20 (t324..344). Each puff hits whoever stands in its 3x3 (the end of the tick before): normal
10..12 (REC 11 hits, W up to 12); awakened 24..27 (wiki (awakened) "~26 or 27").

## 5. Death
10181 and the dead form 12192 on the killing tick [REC]; the sim swaps to 12192 the tick after.

## 6. Bile (awakened)
After a 4-spit volley at <= 65% hp [W], 3 ticks after the last spit (B3; one B4 recorded), 10178 with projectile
1354 at you and the message. Recorded after 2 of 4 such volleys: the sim rolls 50% (UNVERIFIED). From the next tick
a pool loc 30032 drops on each tile you end on or run through, until +8; all clear at +9 (rq 3285 t20259 -> t20268,
1751 t7993 -> t8002). Standing on a pool: a poison splat 8..12 each tick, from the tick after it appears (555
t15450 pool, t15451.. hits).

## 7. Orb of Darkness (awakened)
From about 32% hp [W] (REC first passes at 30% and 29%). Warning 382 on the start tile, the orb 3 ticks later with
379 and sound 6545 at the east end (3044,6451); two ticks there, then one tile a tick west to 3034 at +11 where it
goes (379); the next pass starts at that end the tick after, going east (t15038..15064). It touching you: up to 27
and an 8 stat drain [W]; the sim hits once per pass when it moves onto your tile (UNVERIFIED rule, no drain).

## 8. Stats
Normal [W]: hp 485, attack 300, strength 345, defence 275, magic 310, combat 758; melee attack +200, magic +150;
defence stab 255, slash 45, crush 190, magic 440, ranged 320. Awakened (wiki (awakened)): hp 1697, attack 435,
strength 500, defence 316, magic 465, combat 1099, slash defence 65.

## 9. Assists
- Attack countdown at his feet + 25 px: orange on the attack's own count, red one under, else green.
- Melee ground attacks: the spike row, counted to the slam's deciding tick.
- Vent attacks: each gassed vent's 3x3 from the spit, counted to its last puff's deciding tick (the overlay counts
  11 from the vent's spawn).
- Outline on poison: your outline and its 15-tick count while you drip bile.
- Ball of darkness: the orb's path ahead, each tile counted to its deciding tick.
- Prayer helper: Magic counted to the landing while a magic shot flies, else Protect from Melee held.
