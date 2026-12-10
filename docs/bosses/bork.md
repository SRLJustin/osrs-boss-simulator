# Bork and the Smorks: The Fractured Archive's second boss

Content module `src/content/bork/` (export `borkEncounter`, id `bork`), built as a solo fight.
Tags: [CACHE] npc, seq, spotanim and loc defs of the default cache, [W] the OSRS wiki (Bork oldid 15419408, The Smorks
oldid 15419409, The Fractured Archive/Strategies "Bork and the Smorks", read 2026-12-10), [REC] the recordings
`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-01`, `-02`, `-03` (they end at Bork), checked against every other
`replays/bosses/tfa/OSRS-TFA-*Guardian-Bork*` recording (21 distinct raids; several recordings are the same raid
from other clients and were counted once). Every recording is a 5-player team. "01 t780" = tick 780 of `-01`.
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

- Start: first beat 8 ticks after "Challenge started", the Smorks' first shot 13 after it [REC: every fight]. The sim
  starts the fight on tick 1.
- He walks after his target and beats every 7 ticks; 6, 5 and 4 once the Smorks are below 75%, 50% and 25% [REC gaps
  7 x 261, 6 x 238, 5 x 268, 4 x 154; W]. Each tier is called: "Bork get into it!" / "Smorks go faster!", "Bork make
  fast drum!" / "Smorks feeling drum beat now!", "Bork maximum crush!" / "Smorks go fastest!" [REC, Smorks' hp 74 / 51 /
  26% at the call].
- Beat (14542, area sound 10051 range 10): the first lands on the gong tick, the second 2 ticks later [REC dust map
  anims 4395 on G and G+2]. The first reaches as far as the target stands (dust rings out to 8 tiles seen) and hit the
  target 106 of 115 times when Bork faced the recorder; the second hits tiles beside him only, judged on the player's
  tile at the end of G+1 (on a dust tile 92 of 96 hit, off it 2 of 22) [REC]. Up to 31, 8 through Protect from Melee
  [W; REC 209 prayed hits, none above 8, unprayed up to 31].

## 3. The Smorks

- One shot every 7 / 6 / 5 / 4 ticks with the tiers [W][REC]. Counted from their first shot in cycles of 6, shot 2 is
  always the napalm (105 of 105) and shot 4 or 5 the big bomb (36 / 41; no rule found, random in the sim); the rest
  are ranged (4056) or magic (4057, impact 4058 on the player) shots [REC].
- Shots fly 150 / 120 / 90 cycles at speed 7 / 6 / 5-4 (land 5 / 4 / 3 ticks on) [REC every recorded shot] and are prayed on
  the landing tick. Prayed: 0 (165 of 234) or 1 (63) [REC]; unprayed most seen 29 magic, 23 ranged (30 UNVERIFIED).
- Napalm: said 1 tick before ("Fireeeeeeeeee!", "Burny gloop!", "Hot stuff!"), shot (4045) at the target's tile, lands
  4 ticks on (map anims 4046 + one of 4047-4050 per tile, sound 12239), oil locs 62544 one tick later for 199 ticks
  [REC 105 of 105; 381 oil tiles lasted 199]. Next shot 2s - 1 after it (13 / 11 / 9 / 7) [REC; W "double their
  attack speed"]. Blast up to 30 [W; REC 18-28]; a player on oil at the end of a tick takes 6-7 the next [REC 38 of 50;
  W]. Oil splashed onto Bork deals him 25-30 [W].
- Big bomb: "Big bomb! Bork watch out!" 2 ticks before the shot (14555, projectile 4440 at the target's tile, sound
  12248), lands 5 ticks on [REC 77 of 77]. Next shot 2s - 2 after it [REC]. On the player's tile: up to 30 [W].

## 4. Stun and stomp

- A big bomb landing on any tile of Bork's 4x4 stuns him on the landing tick (14545, spot 4041, "Oof.", a Smorks line,
  sounds 12249 / 3201 / 12273) - 51 of 51; every miss was off his 4x4 (13 of 13), so the wiki's "3x3" does not fit
  [REC]. Then "Bork very angry!!" + 14549 at +14, stomp 14550 at +16, 14551 at +22 (47 of 47), "Bork smash <name>
  now." at +29 and his next beat at +33 (39 of 39) [REC]. The Smorks hold fire: their next shot 33 + speed after the
  stun [REC 42-45 after the shot]. Flat armour 0 for 32 ticks [W].
- Missed: "It stomp time!" 7 after the shot, stomp 10 after, 14551 16 after (13 of 13), "Bork smash" 23 and beat 27
  after (11 of 11); the Smorks keep shooting [REC].
- Slams 1, 4, 7 and 10 ticks after 14550 (103 of 105), judged on the player's tile at the end of the tick before
  [REC]. Up to 52 [W]; through Protect from Melee 17-33 (18 hits), without 7-49 (9) [REC].
- Shelter: tiles the Smorks hide from Bork [W]. The dust shows the exact area per slam (map anims 4395), but no
  raycast from Bork's tiles or centre fits it. The sim calls a tile safe when the four corners of its centre 0.4 x 0.4
  square are hidden by the 3x3 from both of two points 2 tiles behind Bork's centre (away from the Smorks' centre),
  0.65 either side: over 35 recorded Bork positions it calls no dusted tile safe and finds 1,375 of 1,583 safe tiles
  (so the sim is a little harsher than the game). Under Bork counts as hit (UNVERIFIED).

## 5. Deaths

- Bork dies (14541) and is gone 7 ticks later [REC]. The Smorks shout "Human die for that!" 7 after, shoot 11 after,
  then every 2 ticks, napalm 3 after the shot before it and 3 before the next, no big bombs; their shots fly 90 and hit
  up to 7 through prayer [REC 9 kills; W].
- The Smorks die ("Uh oh."): the challenge completes 9 ticks later [REC 9 kills]. Their death graphics 4060-4062
  [CACHE] are timed UNVERIFIED. Killed first, Bork stomps without end [W]; never recorded, the sim runs one stomp
  every 12 ticks with no shelter (UNVERIFIED).

## 6. Recorded slam fixtures

`bork.test.ts` holds the undusted tiles of one recorded slam for Bork on 4186,5600 (`-01` t841), 4193,5599 and
4190,5594, and checks the shelter rule against them.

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

The start tick (1), Bork's walking (one step a tick toward the player, stops beside him), the beat dust delays, the
beat's reach past 8 tiles, the Smorks' unprayed max (30), the napalm splash shape (its tile and a 3-wide line 2 in and
3 out from the Smorks, side tiles at random; recorded splashes are sparser), the blast on splashed tiles other than
the target, the big bomb's own hit (its tile only), the slam's Protect from Melee rule (prayed up to 33), the
shelter rule (a fit), a player under Bork hit by slams, the Smorks' death graphics timing, the endless stomp gap (12),
team scaling.

## 10. Needs from the engine

- Player attacks that always hit: every melee hit on Bork in the first 26 ticks of a stun lands [W]; the sim only
  lifts his flat armour.
- Burn (napalm blast and oil, from 2 damage) and bleed (an unprayed ranged shot, from 2) damage over time, and the
  unprayed magic shot's +10 combat stat buff [W]: not modelled.
- A player name for "Bork smash <name> now." (not said in the sim).
- Teammates: the Smorks' non-tank targeting and Bork's tank rotation need other players.
