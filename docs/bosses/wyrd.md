# Wyrd

The Wyrd (Safalaan Hallow, vampyrified) is the boss of The Blood Moon Rises, fought in the Burgh de Rott ruin.
Encounter `wyrd` (`src/content/wyrd/`), tagged Unfinished. Numbers live in `src/content/wyrd/data.ts`, each with
its source; this page is the research behind them.

Sources:
- R: `replays/community/quests/OSRS-TheBloodMoonRises-4288-rev239` (its transcript), three attempts: t27784-28016
  (died in the blood rain), t28612-28895 (died in the blood rain), t28996-29297 (cleared). 106 boss attack seqs.
- W: OSRS wiki, Wyrd (infobox and fight description).
- C: the game cache (npc, seq, spotanim and loc defs, map square 11892).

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
in `data.ts` is the walkable tiles of C.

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
rolled (R: 9 of 15 unprayed punches were 0). Every punch knocks the player one tile (R 21 of 21, exact move from
cycle 23 to 28). The direction is away from his centre as it stood at the start of the tick, on the longer axis
(17 of 17). Ties go NE -> N, SE -> E, SW -> S, NW -> W (4 of 4). The hand looks random: 12 right, 9 left, with no
tie to his step or the player's side. Grunts: "Grah!" 5 times, "Ragh!" once, in 21 punches.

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

### 3.5 Slams

- First slam at S + 7, second at S + 9 (3 of 3 sets). Each lands one hit a tick later, not cut by prayer
  (24 and 19 through Protect from Melee). Max recorded 35.
- Each slam smashes the side of the hand that threw the matching punch of the pair before the screech (W).
  R agrees: right slams (14022) came after right punches 5 of 5, and the left slam at t27960 (seq 14021, with the
  slam sound and a 145-tile fan) followed the left punch at t27946.
- The fans are rays over that half of the room (46 to 145 tiles, ring delays 2, 10, 15, ... 30 cycles), on his
  right of his facing for a right slam. Example: facing east the right slam covers the south side (t27828); facing
  north it covers the east side (t29178).
- At t27958 the player stood 13 tiles away, off the fan, and took no hit. The 32 at t27961 is the left slam's.
- After the second slam he chases from + 2.

### 3.6 Bloody screech (W "second phase")

- The screech slot arms it and it fires on a later attack: the 3rd (t28006) and the 1st (t28882). That attack is
  the tantrum seq with no gfx, sound or hit. On that tick, pools (114 / 126) appear on every open tile 3 to 7 tiles
  (chebyshev) from his centre, each with loc anim 14031, plus sound 11943.
- The next tick: screech03, shield 3862 at his centre, and a holder with eight roar waves (delays 0, 0, 30 ... 180).
- From that tick, the pool under the player's tile (where they ended the last tick) bursts: 3859, the loc goes,
  and a hit lands that tick. The hits ramp by about 11 per burst: 19, 26, 38 (t28007-28009) and 18, 29, 40, 49
  (t28884-28888). A tick with no pool underfoot does not reset the ramp.
- Lightning clears pools from screech + 2 (3861 and sound 11971 on each): 5, 7, 7, 3, 7, 18, 13 and 5, 8, 7, 3,
  6, 21, 15, 21, 16, 13 a tick.

### 3.7 Taunts

There are 5 in R. Each is screech01 with an overhead line, then a tantrum-seq pose 2 ticks later with no gfx, sound
or hit. He walks through both, and the next attack follows the pose with no idle tick. The lines come in order:
"<player name>... Leave!", then "Your blood... I... Hunger!". The third attempt had only the second. Boss hp at the
taunts: 873, 574 / 873, 596 / 439. The player answers each one (not modelled).

### 3.8 End

The fight ends the tick a hit takes him from 155 to 141 (t29295). He transforms to 15996, and two ticks later the
fight npcs are removed. W says "~10% of his health". The sim ends it at 143 or below.

## 4. UNVERIFIED

- Screech wave damage 16..22 (R: only 20 and 18). The other overhead prayers (Retribution, Redemption, Smite) are
  not treated as overheads.
- Protect from Missiles against the tantrum (never recorded). The sim says it does not block it.
- The punch after a screech: no sooner than S + 10 (R: one chased punch at S + 10).
- Slam shape: the sim hits every open tile up to 9 from his centre on the slam's side or on his centre line,
  outside his footprint. The recorded rays are narrower near him. Slam damage minimum 0.
- Wall recoil damage 0..10 (W names the message only).
- Bloody screech: the arm threshold 462 (R normal screech at 468, bloody slots at 454 and 411). t27986 skipped a
  screech slot at hp 503 with no screech, which no threshold explains. Every later screech slot is bloody (W "in
  his second phase"). Its eight waves bite like the screech's. The burst spread 0..2. Rain length 30 ticks (both
  recorded players died in it). No damage from the lightning dome (W "damage from it starting at 6": not recorded).
- Taunt trigger: due below 80% / 55% hp, said on the next chase tick 4 or more ticks after an attack. This fits 3 of
  the 5 recorded taunts. The player's name is left out of the first line.
- End threshold 143 (R: in 141..154).
- The chase cap of 14 steps (R longest chase 8).
- The boss bar and HUD of the quest fight (varbit 6099) are the sim's own.

## 5. Needs from the engine

- A player exact move (forced movement): the punch knockback slides the player from cycle 23 to 28. The sim snaps
  the player to the tile.
- A player overhead line for the taunt answers ("No! Safalaan, stay with me!").
- The registry line, `LOBBY_GROUPS` place, `lobbyExtents.fixture.ts` size 3 / extent (radius 180.4, top 293.9),
  and the poison / venom immunity row in `src/shared/npcstats.ts` are the integrator's.
