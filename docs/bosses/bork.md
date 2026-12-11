# Bork and the Smorks: The Fractured Archive's second boss

Content module `src/content/bork/` (export `borkEncounter`, id `bork`), built as a solo fight.
Tags: [CACHE] npc, seq, spotanim and loc defs of the default cache, [W] the OSRS wiki (Bork oldid 15419408, The Smorks
oldid 15419409, The Fractured Archive/Strategies "Bork and the Smorks", read 2026-12-10), [REC] the recordings
`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-01`, `-02`, `-03` (they end at Bork), checked against every other
`replays/bosses/tfa/OSRS-TFA-*Guardian-Bork*` recording (21 distinct raids; several recordings are the same raid
from other clients and were counted once). Every recording is a 5-player team. "01 t780" = tick 780 of `-01`.
The 2026-12-10 re-derivation (dust delays, beat reach, walking, sounds, napalm and missed-bomb splashes, death
graphics) scanned every kill those recordings mark with "Challenge started: Bork." - 15 distinct kills, 489 beats,
219 slams, 70 napalms, 59 big bombs.
UNVERIFIED = no source above gives it. Every number in `data.ts` carries its tag.

## 1. Npcs and room

| id | what |
|---|---|
| 16640 | Bork, 4x4, stand 14540, walk 14539 [CACHE] |
| 16641 | The Smorks (a cannon tower), 3x3, stand 14553, never moves [CACHE][REC] |
| 16642 | an invisible boss-bar handler npc [CACHE][REC]; not used: the sim's boss bar shows Bork with the Smorks as the extra bar, as the recorded HUD does (varbits 6099 / 16570) |

Region 16727 (map square 65,87), plane 0; the transcripts' tiles are the template tiles (build_area source 4160,5568,
rotation 0). Open floor x 4184..4198, y 5591..5607 without the four corners and the Smorks' 3x3 at 4190,5598
[REC union of every slam's dust; the cache collision dump agrees]. Spawns [REC 01 t769]: Bork 4194,5604 facing east,
the Smorks 4190,5598 facing west. The player arrives on 4185,5599 [REC 01 t780].

Stats [W infoboxes, levels match the cache]: Bork 1,650 hitpoints (1,500 before the 11 November 2026 update, as in the
cache and the recordings), Attack 200, Strength 200, Defence 300 (drain floor 180), Ranged 200, Magic 90, melee
attack +100, defence +140 / +130 / +10, magic +300, ranged +80 / +50 / +5. Flat armour 8, +2 for every 25% the Smorks
lose (at most 14), 0 for 32 ticks from a stun; magic resistance +2 per 25% [W]. The Smorks 650 (600 before the
update), Defence 220 (drains to 0), Ranged / Magic 185, ranged attack +250, magic attack +185, defence +220 / +170 /
+160, magic +400, ranged +80 / +150 / +80, flat armour 2 [W].

## 2. Bork

- Start: first beat 8 ticks after "Challenge started", the Smorks' first shot 13 after it [REC: every fight]; area
  sound 12769 range 30 at Bork's SW + 2 with the message [REC 01 t776]. The sim starts the fight on tick 1.
- He walks after his target and beats every 7 ticks; 6, 5 and 4 once the Smorks are below 75%, 50% and 25% [REC gaps
  7 x 261, 6 x 238, 5 x 268, 4 x 154; W]. Each tier is called: "Bork get into it!" / "Smorks go faster!", "Bork make
  fast drum!" / "Smorks feeling drum beat now!", "Bork maximum crush!" / "Smorks go fastest!" [REC, Smorks' hp 74 / 51 /
  26% at the call].
- Walking: one tile a tick toward his target while 2+ tiles off, also on a beat tick (68 of 72 such ticks, 12 of 12
  beat ticks); beside the target he stands [REC].
- Beat (14542, area sound 10051 range 10 on Bork's middle tile): the first lands on the gong tick, the second 2 ticks
  later, each with 10051 (458 of 489) [REC dust map anims 4395 on G and G+2]. Both read his tile before that tick's
  step. The first dusts every ring around him out to his target's distance at the end of the tick before, at least 1
  (452 of 489; widest seen 7), less the tiles the Smorks hide (the shelter rule of 4: 38 of 38 distinct bursts of 21+
  tiles exact); the second ring 1 only (458 of 458). Dust delay in cycles = Manhattan distance from
  his SW tile + (2, 2) (14,728 of 14,728 tiles; second beat 8,424 of 8,424). A player on a first-beat dust tile is hit
  that tick (103 of 104; off it 15 of 380, other sources); the second hits a player on its dust at the end of G+1
  (76 of 76) [REC]. A beat always hits, 15-31; Protect from Melee leaves a quarter rounded up, 4-8 [REC the recorder's
  lone splats on dust: 79 unprayed 15-31, 639 prayed 4-8, no zero].
- A stun or the stomp line drops a pending second beat (80 of 80 with the gong 1 or 2 ticks before) [REC].

## 3. The Smorks

- One shot every 7 / 6 / 5 / 4 ticks with the tiers [W][REC]. Counted from their first shot in cycles of 6, shot 2 is
  always the napalm (105 of 105) and shot 4 or 5 the big bomb (36 / 41; no rule found, random in the sim); the rest
  are ranged (4056) or magic (4057, impact 4058 on the player) shots [REC]. A missed big bomb and Bork's death leave
  the cycle as it is: the next napalm is 6 shots after the last in every recorded miss and enrage [REC every fight's
  shot order].
- Unprayed shots that deal damage [W: "bleed starting at 2", "buff the combat stats of one attack style by +10 (+4 for
  magic)"; REC the recorder's hits]:
  - ranged: a bleed of 2 every 4 ticks (and each tick run) for 14 ticks. 2 of the 12 recorded such hits bled
    (`-01` t900, `-Bork-Dreadnoth-Xarth-Ocellus-3raids` t2060: bleed 2 on t2061, 2065, 2069), none of 152 prayed
    hits; the sim bleeds one in 6.
  - magic: one style's levels up, Attack and Strength together +10, Ranged +10 or Magic +4, never above base + the
    boost and never lowered (`-01` t964 Attack / Strength 35 -> 45, `-3raids` t4734 41 -> 51, `-Ocellus-02` t2006
    Ranged 99 -> 109; Ranged 112 re-sent unchanged at `-Moia-Xarth-Ocellus-4raids` t998 and `-Ocellus-3raids` t2072).
    6 of the 23 recorded such hits buffed; the sim buffs one in 4, the style picked evenly.
- Shots fly 150 / 120 / 90 cycles at speed 7 / 6 / 5-4 (land 5 / 4 / 3 ticks on) [REC every recorded shot] and are prayed on
  the landing tick. Rolled, up to 29 (most seen 29 magic, 28 ranged); the protection prayer leaves up to 7 [REC 710
  prayed shots 0-7, 398 of them 0]. The target hears synth 12245 (ranged) or 12241 (magic) at the shot and synth 24
  delayed by the flight [REC 01 t789, OcellusP1-01 t866].
- Napalm: said 1 tick before ("Fireeeeeeeeee!", "Burny gloop!", "Hot stuff!") with one of the voices 12747-12756
  (range 15, at their centre), shot (4045) at the target's tile with shadow 1447 on it, lands 4 ticks on (map anims
  4046 + splat 4047 + r per tile, sound 12239), oil locs 62544 of turn r one tick later for 199 ticks [REC 105 of 105;
  381 oil tiles lasted 199; splat / turn 2,797 of 2,797]. Next shot 2s - 1 after it (13 / 11 / 9 / 7) [REC; W "double
  their attack speed"]. The splash is a streak along the flight from the Smorks' centre tile, snapped to 8 directions:
  straight, rows -2, -1, +2, +3 three wide plus the target and the tile past it, each side tile of those two rows on
  its own roll; diagonal, a 10-tile core and 6 side tiles; off-floor, corner, Smorks and oiled tiles drop out [REC 300
  of 300 landings; W "a 3-tile-wide line pointing toward the Smorks"]. Fire delay = 3 cycles per tile (Chebyshev) from
  the target (300 of 300). The blast hits a player on any splashed tile, 19-28 (19 of 19) [REC], up to 30 [W]; a
  player on oil at the end of a tick takes 6-7 the next [REC 38 of 50; W]. Oil splashed onto Bork deals him 25-30 [W].
  Burn: the blast adds 2 stacks, each tick on oil 1; a hit of the stacks held every 4 ticks from 4 after the first,
  each stack held 20 ticks [W "a burn that starts at 2 damage"; REC `-Ocellus-02` blast t1904 -> 2 x5, oil t1936 ->
  1 x5; `-02` oil t1429-1431 -> 3 on t1435-1447, 1 on t1451; `-Ocellus-03` oil t837-839 the same; `-Ocellus-04` t784].
- Big bomb: "Big bomb! Bork watch out!" 2 ticks before the shot (14555, projectile 4440 at the target's tile with
  shadow 1448, sound 12248), lands 5 ticks on [REC 77 of 77]. Next shot 2s - 2 after it [REC]. On the player's tile:
  up to 30 [W]; 1-2 tiles off it no hit (36 of 36) [REC]. Missed, it splashes on landing: fire 4046 at delay 0 and a
  splat on its tile and random free tiles of the 3x3 round it, 3-6 in all (22 distinct misses: 3 x4, 4 x5, 5 x11, 6 x2,
  one of 1), sounds 12249 and 12250 (delay 30), oil a tick later [REC].

## 4. Stun and stomp

- A big bomb landing on any tile of Bork's 4x4 stuns him on the landing tick (14545, spot 4041, "Oof.", a Smorks line,
  sounds 12249 / 3201 / 12273 / 12758, 46 of 46) - 51 of 51; every miss was off his 4x4 (13 of 13), so the wiki's "3x3" does not fit
  [REC]. Then "Bork very angry!!" + 14549 at +14, stomp 14550 at +16, 14551 at +22 (47 of 47) [REC]. In a team
  "Bork smash <name> now." 13 after the stomp and his next beat 17 after it (170 of 170 with the line); with his target
  the only player left there is no line and he beats again 15 after the stomp (3 of 3: 01 t1373 -> t1388) [REC]. Solo,
  the sim beats 15 after every stomp. The Smorks hold fire from the stun: their next shot is one beat after his
  first [REC]. Flat armour 0 for 32 ticks, and every melee attack on him hits in the first 26 [W Strategies]
  (the sim passes the accuracy roll of each melee attack on Bork before stun + 26).
- Missed: he walks and beats on until "It stomp time!" 7 after the shot (beats on the landing tick 6 times, the next
  1), stomp 10 after, 14551 16 after (13 of 13) [REC]. The Smorks shoot on up to 10 ticks into the stomp, then wait
  until one beat after his beats come back (every recorded stomp; W "who will not attack during this period") [REC].
- Slams 1, 4, 7 and 10 ticks after 14550 (103 of 105), each with sound 10051 (219 of 220), judged on the player's
  tile at the end of the tick before [REC]. Always hit: 28-52 unprayed [REC 14 hits 28-51; W 52], 17-33 through
  Protect from Melee [REC 40 hits, one 9]. The dust covers his own tiles too (219 of 219), so a player under him is hit. Dust delay in cycles =
  Manhattan distance from a foot tile of his 4x4 (219 of 219 slams): the two feet flank the way he faces (E: SW + 3,1
  and 3,2; turning 45 degrees moves each foot one tile round the edge), slams 1 and 3 on the first, 2 and 4 on the
  second; he faces the Smorks in most stomps [REC].
- Shelter: tiles the Smorks hide from Bork [W]. All four slams of a stomp leave the same shelter, whichever foot
  [REC]. A tile is safe when no tile of his middle 2x2 has the game's projectile line of sight to it, nor it to that
  tile, the Smorks' 3x3 the only blocker (both directions: one way alone calls dusted tiles safe) [REC every distinct
  burst of 21+ dust tiles in every recording: 44 of 44 slams and 38 of 38 first beats exact].

## 5. Deaths

- Bork dies (14541, spot 4036, "Smorks... avenge... Bork.") and is gone 7 ticks later [REC OcellusP1-01 t855]. The
  Smorks shout "Human die for that!" 7 after, shoot 11 after,
  then every 2 ticks, napalm 3 after the shot before it and 3 before the next, no big bombs; their shots fly 90 and hit
  up to 7 through prayer [REC 9 kills; W].
- The Smorks die ("Uh oh.", area sound 12761 range 15): the challenge completes 9 ticks later [REC 9 kills]. Their
  death graphics 4060-4062 [CACHE] play 2 ticks after it, no delay, with 12251 (9 of 9) [REC]. On the win every oil
  tile left goes with map anim 4051 + its turn [REC OcellusP1-01 t885]. Killed first, Bork stomps without end [W]; never recorded, the sim runs one stomp
  every 12 ticks with no shelter (UNVERIFIED).

## 6. Recorded slam fixtures

`bork.test.ts` holds the undusted tiles of one recorded slam for Bork on 4186,5600 (`-01` t841), 4193,5599 and
4190,5594, and checks the shelter rule is exact on them; one recorded napalm splash and its fire delays
(`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Moia-2raids-03` t1205); recorded dust delays of `-01`'s first beat (t784) and first two
slams (t841, t844); and the openings of `-01` and `-03` replayed tick by tick (beat ticks, the Smorks' attack seqs and
says, every area sound to t45 of `-01`, oil on t26, the stun on t48 of `-01`).

## 7. Team size (the recordings are 5-player raids)

Solo here. Scales with team size [W "Hitpoints"]: Bork 1,500 / 1,500 / 2,390 / 3,090 / 3,780 / 4,470 / 5,160 / 5,850 and
the Smorks 600 / 600 / 940 / 1,220 / 1,490 / 1,760 / 2,030 / 2,300 for 1-8 players (the recordings' 5-player HUD: 3,440
and 1,370); the wiki's table and the 1,650 / 650 infoboxes disagree, so team scaling is UNVERIFIED. In a team the
Smorks shoot only non-tanks until Bork dies, and Bork picks a new tank after each stomp (not his last four) [W][REC];
alone, the Smorks shoot the player [W].

## 8. Setups

Preset 0: Ascension crossbows on the Smorks and the Obligator for the stunned Bork; preset 1: Twisted bow and Scythe of
Vitur [W Strategies]. Torva, infernal cape, torture, ferocious gloves, primordial boots and Ultor ring as the melee
switch. The test fight shoots the Smorks, then Bork, and wins.

## 9. UNVERIFIED list

Each with what would settle it:
- The beat's reach past 8 tiles (widest seen 7): a beat with the target 9+ tiles off.
- The napalm's side-tile percents and the missed bomb's size weights (fits to the recorded counts).
- The big bomb's hit on its own tile (wiki 30) and whether its miss splash hurts: a recorder standing on the target.
- The slam's damage law (unprayed 28-51 in 14 hits, prayed 17-33 in 40, rolled flat in the sim).
- Which way he faces for the stomp feet when not toward the Smorks (dust delay only).
- A player under Bork on a beat (hit in the sim; 1 recorded case, hit).
- The endless stomp gap (12): a recording that kills the Smorks first.
- The bleed and buff chances (one in 6, one in 4: 2 of 12 and 6 of 23 recorded hits) and the bleed's 4-tick step (one
  clean run): more unprayed shots on a recorder.
- The magic buff's +4 [W]: the one recorded Magic buff (`-02` t1389, 94 -> 100) came with a prayer change, so it may
  be something else; an unprayed magic shot on a recorder at base Magic.
- Team scaling (7).

## 10. Needs from the engine

- Teammates: the Smorks' non-tank targeting and Bork's tank rotation need other players. The sim is solo, where the
  Smorks shoot the player [W], so the solo fight does not need them.

Always-hit melee in the stun (`modifyPlayerAttack`), burn and bleed (`burnPlayer`, `bleedPlayer`) and the buff
(`setPlayerSkill`) use docs/engine.md 17 and 18.
