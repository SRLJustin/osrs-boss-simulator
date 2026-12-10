# The Pestilent Bloat (Theatre of Blood, room 2)

Sources: 12 recorded rooms (7 normal, 5 hard). Transcripts of `replays/bosses/tob/OSRS-TOB-1.bin` (normal 4-man,
ticks 598..814), `OSRS-TOB-HM.bin` (hard 5, 613..788), `OSRS-TOB-HMT2.bin` (hard 5, 372..609), `OSRS-hmt kev.bin`
(hard 3, two raids: 631..845 and 3664..3890; `OSRS-HMT 1 Wipe 1 Clear.bin` is the same two raids from another
client, counted once), and the community recordings `replays/community/bosses/tob/OSRS-ToB-1163-rev237-LeaguesVI.bin`
(394..554), `OSRS-ToB-3299-rev234-GridMaster.bin` (five rooms: 606, 2668, 4481, 6755, 8407) and
`OSRS-ToB-845-rev234-GridMaster.bin` (208..326). `OSRS-ToB-1764-rev227-LeaguesV.bin` holds no Bloat room. Ticks
below are transcript ticks of those files. League and Grid Master worlds carry damage relics, and OSRS-TOB-1 has
league thralls, so recorded damage numbers are not taken as the game's ranges. Wiki: "Pestilent Bloat" (Mechanics,
Hard Mode, infobox). "N/M" = held on N of M occurrences. The transcripts give the recorder's tile only (other
players' tiles only as fly targets), so stomp and flesh hits rest on the recorder.
Code: `src/content/bloat/` (`data.ts` holds every number below).

## 0. Ids [CACHE]
| kind | id | use |
|---|---|---|
| npc | 8359 normal, 10813 hard (10812 entry, not built) | size 5, scale 132, stand 8080, walk 8081, op 2 Attack |
| seq | 8080 ready, 8081 walk, 8082 shut down (990 cycles = 33 ticks, the stomp inside), 8085 death | framemap 1823 |
| spot | 1568 flies (seq 8083), 1569 flies spreading to a teammate (not emitted), 1570-1573 falling flesh (four models, seq 8088), 1575 stunned (on the player), 1576 blood splat | |
| sound | 3752 stomp (range 16, 18/18), 3308 splat (range 6, 3,868 splats), flies on the target tile one of 3983 / 3544 / 3951 / 3945 / 4016 / 3954 (range 8, about equal counts) | |
| varbit | 6447 HUD type (1 from the entry), 6448 permille, 6449 max 1000 | |
Combat level 870 normal, 1044 hard (entry 312). Levels per the cache def: attack 250, defence 100, strength 340,
ranged 180, magic 150; hp 2000 normal, 2400 hard (entry 320).
Messages: "You've been stunned!" on a flesh hit (7/7); "Wave 'The Pestilent Bloat' (Normal Mode) complete!" (and
Hard Mode) at the end.

## 1. Room
- Template coordinates, region 13125, plane 0 (the rebuild maps these chunks plane for plane). Floor 16x16: x
  3288..3303, y 4440..4455, walls round it (blocking and line of sight). The tank in the middle, x 3293..3298, y
  4445..4450, blocks movement and line of sight [CACHE map dump]. Plane 1 holds the wall tops, the ceiling chains
  and hanging hands; the fight draws planes 0 and 1.
- Entrance: the east wall x 3304 is a barrier (loc 32755); the recorder clicked (3304,4446) from (3305,4447)
  (OSRS-TOB-1 t656) and stood inside at (3303,4446) at t659. The sim frees (3304,4446) and starts you at
  (3306,4447), outside.
- His SW tile runs a fixed loop x 3288..3299, y 4440..4451 (his 5x5 hugs the tank): 44 tiles, corners every 11
  [REC every move in 12 rooms]. Fresh rooms start him at (3299,4445) heading north or south (7 of 12; the others
  loaded him mid-walk).

## 2. The walk
### 2.1 Shut down timing
- The HUD (6447 -> 1) starts when the first player is in; the sim starts the clock on the tick your start-of-tick
  tile is inside the room.
- First shut down 37..44 ticks after that (12/12; wiki says 39-47). Later ones 35..43 ticks after he wakes (11
  walks with no late turn). He never shuts down within 5 ticks of a turn [W]; 6 walks ended 5..6 ticks after a
  turn (e.g. OSRS-TOB-HMT2 turn t575, down t580; GridMaster 3299 turn t4620, down t4625).
- Down = seq 8082 on the tick he does not move; he moves again on down + 33 (13/13: OSRS-TOB-1 t651 -> t684,
  t725 -> t758).
### 2.2 Speed and turns
- Steps are a tile a tick walking, two running; a run step stops on a corner, so with 11-tile sides every other
  lap shows a single step at the corner (OSRS-TOB-1 t768: (3288,4441) -> (3288,4440)).
- Speed by hp [W]: above 60% walk, 40-60% run, below 40% each attack on him swaps walk and run. Recorded: every walk
  that began above 60% (60.6..73.0%) walked, every one that began at 40-60% (49.0..58.2%) ran; GridMaster 3299 room 5 switched to running the tick after the HUD fell to
  593 (t8459). Exception: OSRS-ToB-1163 fell below 60% at t491 mid-walk and kept walking to the shut down.
- Turns (he reverses on the loop) [W]: eligible 32 ticks (hard 16) after the entry or the last turn. Recorded:
  the first turn came 33..39 ticks after the entry in normal, 18..24 in hard; hard turns 16..30 apart; normal turns
  come as soon as 7 ticks after a wake (OSRS-TOB-1 wake t684, turn t691), so a shut down does not restart the
  count. The chance per eligible walking tick is fitted, UNVERIFIED: normal 10 turns in 329 eligible ticks (1/33),
  hard 19 in 194 (1/10).
- After a turn while running he walks 3 ticks, then runs (10 of 12 turns; 4 ticks in 2).
### 2.3 Stomp
- Sound 3752 at down + 30 (13/13); the hit lands on down + 31 (5/5).
- Hit: a recorder within 3 tiles (Chebyshev) of his 5x5 at the end of the stomp tick: 5 hits at 1..3 tiles
  (OSRS-TOB-1 t682, GridMaster 3299 t769 / t2754 / t8493, GridMaster 845 t303), misses at 4..8. Every miss inside
  the room had the tank between the recorder and him, so "everyone in his line of sight" fits the recordings as
  well as the 3-tile radius (UNVERIFIED which). Damage 40-80 [W], recorded 35..66; it can be tick-eaten [W] (the
  sim caps it at your hp on the stomp + 1 tick).
- Camera: on down + 30 every player gets three camera shakes, axis 0, 1 and 2, each with a random amount of 5..8
  and amplitude and rate 0 (14/14 stomps), and a camera reset on down + 32 (14/14). The sim has no camera shake.
- A drained Defence is back to full at the stomp [W].

## 3. Flies
- While he moves (203 of 208 fly projectiles on a tick he moved) and has line of sight to you: projectile 1568
  from a tile on his side facing you to your tile, start 0, end 30, heights 0, progress 12, and one fly sound on
  your tile; the hit lands that tick (119 of 137; 17 a tick later). Line of sight is the wiki's custom rule: any
  tile on his side nearest you with a clear line (the sim checks the side or, past a corner, both sides).
- Damage 10-20 [W: "rapid hits of 10-20 every tick"]; Protect from Missiles takes 25% off [W] (sim 7-15).
  Recorded 6..19 on league worlds.
- 1569 carries the flies on from the hit player to teammates (OSRS-TOB-1 t687: three from the recorder's tile):
  50 recorded, same flight as 1568 (start 0, end 30, progress 12, heights 0), one fly sound on the target tile,
  1..9 tiles long (39 of 50 leave a tile a 1568 reached that tick or the one before). Who it picks is not known;
  the sim has no real teammates and does not emit it.

## 4. Falling flesh
### 4.1 When
- Normal [W, REC]: only while he walks, once his hp is below 90%: a volley on the wake tick (OSRS-TOB-1 t684,
  t758) or on the tick the HUD first drops below 900 (GridMaster 3299 room 5 t8449), none while down.
- Hard [W, REC]: from the entry (first volley at the entry tick in 2 of 4, 2 ticks before it in 2), all fight long,
  through every shut down.
- Interval 6 ticks, 4 once hp is below 40% (every room; hard switches mid shut down, e.g. OSRS-TOB-HM 382 permille
  at t744, next gap 4).
### 4.2 Tiles
- 16 tiles a volley (187 of 247; 15 in 57, 14 in 3 - mostly hard mode; what drops them is not known), never one of
  the previous volley's tiles: 0 shared in 232 of 235 volleys (hard 153 of 153 through every shut down); the 3
  that shared 1..3 tiles were the first normal volleys after a shut down (OSRS-TOB-1 t758, GridMaster 3299 t771 /
  t4660). Two volleys back the overlap is random. The sim picks 16 different tiles off the previous volley's and
  forgets it at a normal shut down.
- Any floor tile off the tank, under him included (every one of the 220 floor tiles was hit, none on the tank or
  outside the 16x16 floor); no spacing rule found (two tiles side by side in 221 of 247 volleys). Each tile shows
  one of 1570-1573 at random.
- Splat 1576 and sound 3308 on each tile 3 ticks later (247/247).
### 4.3 Hit
- A player whose tile at the start of the splat tick is a splat tile is hit and stunned (7/7); a step onto it
  that tick is safe (4/4, e.g. OSRS-hmt kev t693).
- Damage 30-50 [W]; recorded 23..40 on league worlds. Spotanim 1575 on the player and "You've been stunned!".
- Stun: the recorder's next step came 4 ticks after the splat (3 of 6; later in the rest), so the sim holds you
  through splat + 3.

## 5. Death
Seq 8085 on the killing tick, removed 3 ticks later (OSRS-TOB-1 t811 -> t814); the wave message follows.

## 6. Hit points and damage
- Recorded totals of every hit on him: 1500 in 8 normal rooms, 1750 in the 4-man, 2400 in both hard 5-mans, 1800
  in both hard trios. So 75% up to a trio, 87.5% at 4, full at 5; solo and duo at 75% UNVERIFIED for this room.
- He takes half damage, rounded down, while he moves [W].
- Defence bonuses [W]: stab +40, slash +20, crush +40, magic +600, ranged +800; poison and venom immune [W].

## 7. The sim's model of the team (UNVERIFIED)
One player; the party option sets his hp. "Teammates attack": each virtual teammate hits 0-50 every 5 ticks while
he is down (OSRS-TOB-1's 4-man took 590 and 730 hp in its two shut downs). They take no flies, flesh or stomp.

## 8. UNVERIFIED
- Turn chance per eligible tick (1/33 normal, 1/10 hard).
- Stomp: a 3-tile radius or everyone in his line of sight (2.3).
- Why some volleys have 15 or 14 tiles (4.2).
- Solo and duo hp (75%); entry mode is not built.
- Flies, flesh and stomp damage ranges are the wiki's; the recordings are league worlds.
- The stun length (3 ticks) beyond the 3 recorded quick steps.
- Whether crossing 60% mid-walk starts a run at once (one room did, one did not; the sim checks every tick).
- Which attacks swap walk and run below 40% (the sim: each of your attacks).
- Teammate damage (7).

## 9. Needs from the engine
None for the fight as built. Flies spreading to teammates (1569) and teammates taking hits need real teammates;
the stomp's camera shake (2.3) needs a camera shake call.

## 10. Tests
`src/content/bloat/bloat.test.ts` pins: the loop and the room; the spawn walk before the entry; hp by party; the
first shut down window and the turn lock; the 33-tick down, stomp sound at +30 and wake at +33 and the next window;
the stomp hit at 1 and 3 tiles but not 4; Defence back at the stomp; walk above 60%, run with the corner step,
the swap below 40%; the turn eligibility and the 3 walking ticks; flies on a moving tick in sight, their range
with and without prayer, none behind the tank or while down; flesh none at full hp, every 6 below 90%, every 4
below 40%, 16 different tiles and none from the previous volley, splat at +3, none while down in normal, all fight in hard; the flesh hit, stun gfx and 3 held ticks;
the safe step on the landing tick; half damage while moving; a scythe kill with the death seq and removal; a death
with Invincible off; teammates hitting only while down; the manifest.
