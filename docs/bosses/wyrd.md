# Wyrd

The Wyrd (Safalaan Hallow, vampyrified) is the boss of The Blood Moon Rises, fought in the Burgh de Rott ruin.
Encounter `wyrd` (`src/content/wyrd/`), tagged Available. Numbers live in `src/content/wyrd/data.ts`, each with
its source; this page is the research behind them.

Sources:
- R: `replays/community/quests/OSRS-TheBloodMoonRises-4288-rev239` (its transcript), three attempts: t27784-28016
  (died in the blood rain), t28612-28895 (died in the blood rain), t28996-29297 (cleared). 106 boss attack seqs.
  It is the only recording of him: the recording index queried for npc ids 16212 / 15996 / 15746 returns this file
  alone, and a grep of every transcript in `_transcripts/poh` for npc lines of the Wyrd (name and id forms) finds
  only it (the other Blood Moon Rises recording, 4272, ends before the fight).
- W: OSRS wiki, Wyrd (infobox and fight description).
- C: the game cache (npc, seq, spotanim and loc defs, map square 11892 and its built collision).

Replay checks: `src/content/wyrd/wyrd.replay.test.ts` over `recorded.ts` (every slam's shockwave and hit, every
blood rain lightning strike).

## 1. Ids

| What | Id | Source |
|---|---|---|
| Wyrd, level 564, 3x3, 1100 hp | npc 16212 | C, W, R t27784 |
| After-fight form | npc 15996 | R t29295 transformation |
| Roar holder (invisible, carries the roar spotanims) | npc 15746 | R t27801 |
| Veliaf Hurtz (slumped), Vanescula Drakan (unconscious) | npc 15882, 15912 | R t27784 |
| Stand, walk | seq 14014, 14016 | C |
| Punch right / left | seq 14018 / 14019 | R |
| Tantrum (ranged attack, taunt pose, left-hand slam) | seq 14021 | R |
| Right-hand slam | seq 14022 | R |
| Screech one wave / two waves / bloody | seq 14023 / 14024 / 14025 | R |
| Player hit by a screech wave | seq 13948 | R t27804 |
| Blood pool spawn (loc anim) | seq 14031 | R t28006 |
| Tantrum on him / its impact on the player (delay 10) | spotanim 3852 / 3866 | R 65 of 65 |
| Roar wave (on the holder) | spotanim 3863 | R |
| Slam shockwave (map anim) | spotanim 3588 | R t27828 |
| Pool burst / lightning / shield at his centre | spotanim 3859 / 3861 / 3862 | R t28007-28009 |
| Blood pool | loc 61318, shape 10, rotation 0 | R t28006, C (no collision) |
| Tantrum sound (synth) | 6182 | R 65 of 65 |
| Slam / blood rain / lightning (area, range 15) | 11968 / 11943 / 11971 (delay 15) | R |
| Hurt sound when hit | 11947 | R, one per hitsplat on him |

All his seqs are on skeleton 2672 (C), the same as his stand.

Stats (C = W): attack 250, strength 250, defence 180, ranged 250, magic 250, hp 1100; attack bonuses +80 melee,
ranged and magic; defence +30 stab / slash / crush / magic, +150 ranged. W: attack speed 5, poison and venom
immune, cannon and thrall immune, 100% freeze resistance, vampyre tier 3.

## 2. Arena

Map square 11892, plane 0. R puts him at (2972, 7455) facing west, the player at (2968, 7455), Veliaf at
(2966, 7459) and Vanescula at (2965, 7454), both facing south-east; the same in all three attempts. The floor mask
in `data.ts` is the tiles of C's built collision with no full movement block (270 tiles, x 2964..2987,
y 7446..7466); the 4x3 rubble at x 2976..2979, y 7455..7457 and the floor-blocked tiles round the walls are solid.
No recorded player, boss, pool or shockwave tile is on a solid tile.

## 3. Attacks

### 3.1 Cadence (R)

- After a punch or tantrum on tick A he stands on A + 1 and chases from A + 2 toward the player's tile as the chase
  starts. Tantrum to tantrum is idle, idle, then walks, 60 of 60; gap - walks = 2. Recorded gaps 6 to 9.
- The tantrum comes standing, the tick after the chase ends. His footprint ends on the goal in 46 of 103 chases
  and within a tile of it in 73.
- Every punch comes on a step tick (21 of 21). The player is under his new footprint 17 times and within a tile of
  it 4 times. When he gets beside the player before he is ready he stands there and waits (t27790).
- Punch to punch: 5 six times, 4 three times, 6 once. Tantrum to punch: 3 at the soonest (twice). The sim waits 5
  after a punch and 3 after a tantrum.
- Opening: he stands two ticks, walks from spawn + 3, and his first attack is a punch every time (spawn + 7 with
  the player 3 tiles off, + 11, + 10).
- Both basic attacks land one tick after the seq (86 of 86).

### 3.2 Punch

Max 30 (W). Protect from Melee leaves chip damage (W; R 6 prayed punches: 3, 5, 0, 0, 3, 4), so 0..5. Accuracy is
rolled (R: 9 of 15 unprayed punches were 0). Every punch knocks the player one tile (R 21 of 21), an exact move
from cycle 23 to 28 (the sim slides the player the same way). The direction is away from his centre as it stood
at the start of the tick, on the longer axis (17 of 17). Ties go NE -> N, SE -> E, SW -> S, NW -> W (4 of 4). The
hand looks random: 12 right, 9 left, with no tie to his step or the player's side. Grunts: "Grah!" 5 times,
"Ragh!" once, in 21 punches.

### 3.3 Tantrum

Max 30 (W), rolled against ranged defence (R 23 zeros in 65). Protect from Melee and Protect from Magic do not cut
it (R t27896 19, t27912 21). It sends 3852 on him, 3866 on the player with delay 10, and synth 6182.

### 3.4 Screech

- It comes exactly 5 ticks after every second punch (8 of 8), whatever the player does.
- Every third screech from the second (the 2nd, 5th, ...) is the one-wave kind, followed by the slams. The others
  are the two-wave kind. This holds for all 8 screeches.
- The roar holder spawns at his centre facing his cast direction, with one 3863 per wave at delays 0 / 30. It is
  removed 7 ticks later.
- He holds a cardinal facing toward the player through the cast (t27801 east, t27847 north) and stands until
  S + 7. The next attack came at S + 10 (a punch) and S + 13 (tantrums).
- Waves land on S + 3 and S + 4. A wave hits only a player with an overhead protection prayer on (W "turn off
  overhead prayers"). In R the only landed screech (t27804 20, t27805 18) had Protect from Melee on, and 6
  screeches with no overhead did nothing. Each landed wave drains prayer by half its damage (77 -> 66 -> 57,
  including one point of passive drain). Message: "The Wyrd's screech disrupts your concentration!".
- W: earmuffs or a slayer helmet "negate some of the damage" (ids from C names: Earmuffs 4166 and every slayer
  helmet and its (i)).

### 3.5 Slams

- First slam at S + 7, second at S + 9 (3 of 3 sets). Each lands one hit a tick later, not cut by prayer
  (24 and 19 through Protect from Melee). Max recorded 35.
- Each slam smashes the side of the hand that threw the matching punch of the pair before the screech (W).
  R agrees: right slams (14022) came after right punches 5 of 5, and the left slam at t27960 (seq 14021, with the
  slam sound and a 145-tile fan) followed the left punch at t27946.
- He faces the player (cardinal, the longer axis) at each slam: in R the facing pointed at the player at all 6
  slams, and W says a player who dodges more than one tile turns him and moves the fan.
- The shockwave (spotanim 3588) covers his 3x3 footprint plus every open tile on the slam's side of his facing, or
  on his centre line, within manhattan distance R of his centre, with R = the player's manhattan distance from his
  centre at the start of the slam tick + 3. The right side is his right of his facing (facing east: south; facing
  north: east). Delays: 0 on his centre, 2 on the rest of the footprint, floor(30 * m / R) at manhattan distance m.
  This gives every recorded tile and delay exactly: t27828 and t27830 R 6 (46 tiles), t27958 R 19 (123), t27960
  R 15 (145), t29178 and t29180 R 10 (93). Some tiles are sent twice; the lower delay is the one above. The holes
  in the fans are solid tiles (section 2).
- The hit lands on a player standing on a fan tile: 5 hits on it (24, 19, 32, 35, 26), and at t27958 the player
  stood off it (north of a south slam) and took no hit. The 32 at t27961 is the left slam's.
- After the second slam he chases from + 2.

### 3.6 Bloody screech (W "second phase")

- Which slot: the hp at the first punch of the pair decides. Pairs begun at 524 (t27977) and 426 (t28869) ended
  in the bloody screech; pairs begun at 663 (t27932) and 945 (t29044) kept their screech, the second one with its
  slams at hp 468 (t29171). The hp at the slot does not split them (503 bloody at t27986, 468 normal at t29171).
  The sim uses 660 (60%), inside the recorded band (524, 663].
- The slot only arms it. He chases and throws tantrums as before (t27990 and t27999, with the player 4 and 7 tiles
  from his centre) and fires it on the first attack with the player beside his footprint (t28006, t28882, the
  player 2 from his centre). That attack is the tantrum seq, standing, with no gfx, sound or hit. On that tick,
  pools (114 / 126) appear on every open tile 3 to 7 tiles (chebyshev) from his centre, each with loc anim 14031,
  plus sound 11943.
- The next tick: screech03, shield 3862 at his centre, and a holder with eight roar waves (delays 0, 0, 30 ... 180).
- From that tick, the pool under the player's tile (where they ended the last tick) bursts: 3859, the loc goes,
  and a hit lands that tick. The hits ramp by about 11 per burst: 19, 26, 38 (t28007-28009) and 18, 29, 40, 49
  (t28884-28888). A tick with no pool underfoot does not reset the ramp. Both players died to the bursts
  (t28009, t28888); the lightning went on until the room was torn down.
- Lightning (3861 and sound 11971 on each pool), by age = ticks since the pools, the same in both rains:
  - scattered strikes from age 3 to 8 on random pools whose distance from his centre is in [b - 0.5, b + 1.5),
    b = 3 + 1.4 * (age - 3): 5, 7, 7, 3, then 2 and 1 beside the dome (t28006) and 5, 8, 7, 3, 2, 2 (t28882);
  - from age 7 a dome clears every pool within (age - 3.5) of his centre (euclidean), one tile wider a tick: the
    strikes at ages 7..12 are exactly those pools plus the scattered ones (t28882: 4, 19, 15, 21, 16, 13). On that
    rule the last pools (up to 9.9 out) go at age 14, and the rain ends with them.
- W: "the dome of lightning around the boss will grow progressively larger, to the edges of the blood pools, with
  damage from it starting at 6". No recorded player was alive for it.

### 3.7 Taunts

There are 5 in R. Each is screech01 with an overhead line, then a tantrum-seq pose 2 ticks later with no gfx, sound
or hit. He walks through both, and the next attack follows the pose with no idle tick. The lines come in order:
"<player name>... Leave!", then "Your blood... I... Hunger!". The third attempt had only the second. The player
answers on the pose tick: "No! Safalaan, stay with me!" and "You can beat this Safalaan!".

Trigger (fits all 5, and the missing one): a hit that takes him below 80% / 55% makes the line due; it is said on
the first chase tick 4 or more ticks after an attack with no punch since the last screech; a newer due line
replaces one not yet said.
- "Leave!" came on the hits 887 -> 873 (t27865) and 886 -> 873 (t28699), 5 and 6 ticks after a tantrum, no punch
  open.
- "Hunger!" came on the hit 608 -> 596 (t28786), 6 ticks after a tantrum.
- At t27943 (612 -> 599) and t29135 (606 -> 591) a pair was open (one punch thrown): "Hunger!" waited for its
  screech and slams and came at slam + 4 (t27964, t29184).
- In the third attempt the 80% hit (890 -> 877, t29062) also came with a pair open, and when that pair closed only
  "Hunger!" was said.
The sim has no player name: its first line is "... Leave!".

### 3.8 End

The fight ends the tick a hit takes him from 155 to 141 (t29295). He transforms to 15996, and two ticks later the
fight npcs are removed. W says "~10% of his health". The sim ends it at 143 or below.

## 4. UNVERIFIED

Each line names what would settle it.

- Screech wave damage 16..22 (R: only 20 and 18): a kill standing under Protect from Melee through many screeches.
- Retribution, Redemption and Smite count as overheads for the screech (W "turn off overhead prayers"; R recorded
  Protect from Melee only): a screech landing with one of them on.
- Earmuffs and slayer helmets halve the screech (W "negate some of the damage", no number): a screech landing
  with either worn.
- Protect from Missiles against the tantrum (never recorded; the sim says it does not block it): a tantrum
  landing under Protect from Missiles.
- The punch after a screech: no sooner than S + 10 (R: one chased punch at S + 10): more screeches tanked in melee.
- Slam damage minimum 0 (R hits 19..35): more slams.
- Wall recoil damage 0..10 (W names the message only; no recorded punch hit a wall): a punch with the player's
  back to a wall.
- Bloody screech threshold 660 inside the recorded band (524, 663]: a punch pair begun in that band. Whether a
  bloody screech counts toward the slam rhythm, and the eight waves biting like the screech's: a player surviving
  one with an overhead on. The burst spread 0..2 (R 18, 19 at the first burst).
- After the rain: he stands until the last pool goes and chases 2 ticks later; the dome hits a player inside it 6
  then 6 more a tick (W "starting at 6", the ramp unknown). R: both players died before age 7. A player surviving
  a bloody screech would settle both, and the infobox's "78+ (explosion)" max hit, which no recording shows.
- A bloody screech armed with the player never in reach does not fire (R: it always came within 3 attacks).
- A chase blocked by the walls ends at once and the tantrum follows (R: never seen stuck).
- End threshold 143 (R: in 141..154): another clear with the hp before the last hit nearer 141..154.
- The chase cap of 14 steps (R longest chase 8).
- The boss bar and HUD of the quest fight (varbit 6099) are the sim's own.

## 5. Needs from the engine

- The player's name for the "<name>... Leave!" taunt (the sim has no player name).
- The registry line, `LOBBY_GROUPS` place, `lobbyExtents.fixture.ts` size 3 / extent (radius 180.4, top 293.9),
  and the poison / venom immunity row in `src/shared/npcstats.ts` are the integrator's (already done in the tree).
