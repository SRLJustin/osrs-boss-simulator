# Akkha (Tombs of Amascut, Path of Het)

Module `src/content/akkha/` (`data.ts` numbers, `fight.ts` the fight, `index.ts` setup, `akkha.test.ts` pins).
Tags: [CACHE] cache defs and region 14676's collision, [W] OSRS wiki (Akkha oldid 15414317, Akkha's Shadow oldid
15258628, Unstable Orb oldid 15323844, Tombs of Amascut/Strategies oldid 15427250, section "Akkha, Guardian of Het"),
[REC] solo kills `replays/community/bosses/toa/OSRS-ToA-3431-rev235-GridMaster` (raid 500, path 5),
`-3429-rev235-GridMaster` (raid 500, path 4), `-844-rev234-GridMaster` (raid 750, path 5) and the team raid
`replays/bosses/toa/OSRS-TOA-LEFT-JUSTIN` / `OSRS-toa-left-alex` / `-RIGHT-JUSTIN` / `-right-alex` (raid 340).
UNVERIFIED = no source at hand confirms it.

Built as a solo fight. He is the boss at the end of the Path of Het, fought right after its puzzle room; the four
paths come in the order the party picks, before the Wardens. Detonate, his group special, is not used in solos [W]
and is not modelled.

## 1. Room and ids

- Map square 14676, actors on plane 1 (planes 0 and 1 drawn). The arena is 20x20 (x 3671..3690, y 5398..5417) with
  rounded corners: a quadrant's row v (0 next to the centre) holds the tiles u = 0..9, 9, 8, 8, 8, 7, 6, 5, 4, 1 out
  from the centre, 75 tiles [CACHE collision dump; REC every blast and slam draws on exactly these 75 tiles].
  Quadrants split at x 3680 / 3681 and y 5407 / 5408. Elements: burn north-west, darkness north-east, lightning
  south-east, freeze south-west [W; REC symbol loc ids by tile].
- Player start 3689,5408, the first tile past the entrance barrier [REC 3431 t626]. Akkha starts with his south-west
  tile on 3673,5406 [REC 5 kills] (3673,5407 in the other 5).
- Npcs [CACHE, all size 3 but the orbs]: 11789 spawn form, 11790 melee, 11791 ranged, 11792 magic, 11793 / 11794 / 11795
  final stand forms, 11797 shadow (hp 70, defence 30, Attack op), 11798 final stand shadow (no op), trail orbs 11800
  lightning / 11801 darkness / 11802 burn / 11803 freeze, unstable orb 11804 (orbs stand / walk 9794), 11805 the
  four 2x2 headbar posts in the corners that carry the shadows' charge bars.
- Seqs [CACHE, REC]: idle 9760, walk 9764, melee 9770, ranged 9772, magic 9774, Detonate 9776, memory blast and the
  shadows' slam 9777, trailing orbs 9778, final stand 9779, disappear 9784, appear 9785, shadow spawn 9790, death 9792.
- Spotanims: ranged projectile 2255, magic projectile 2253 with impact 2254, blast graphics 2256 lightning, 2257
  darkness, 2258 burn, 2259 freeze, unstable orb impact 2260. Glowing symbol locs 45868 burn (3679,5409), 45869
  lightning (3682,5406), 45870 freeze (3679,5406), 45871 darkness (3682,5409), shape 10 [REC].
- Server sounds [REC]: special cast area 5585 (range 14), symbol glow 5667 and blast 5727 (synths, also on a shadow
  slam: LEFT-JUSTIN 13 of 13 each), trail orb drop area 5722 (range 4, one per orb), and with each ranged / magic
  projectile a synth 5640 / 5774 delayed by its flight cycles (3431 t713 ... t755). The rest are seq frame sounds.

## 2. Stats and scaling

Level 337; hp 400, attack 100, strength 140, defence 80, ranged 100, magic 100 [CACHE, W]; +115 accuracy every
style; defence stab 60, slash 120, crush 120, magic 10, ranged 60; Defence drains to 70 at most [W]. Raid level +0.4%
hitpoints, defence, accuracy and damage per level (damage capped at raid 375), path level +8% then +5% a level [W].
Solo hitpoints round to 10: the final stand heals exactly 20% - 308 at raid 500 path 5 (1540) and 410 at raid 750
path 5 (2050) - and a raid 500 path 5 shadow took exactly 270 [REC 3431 t758, 844 t1083, 3431 t639..646].

Max hits before scaling: melee 22 [W infobox 55 = 22 x 2.5 at the damage cap; the npc formula over strength 140,
+30 gives 22]; ranged and magic 18 (UNVERIFIED: the same formula over level 100, +40; every recorded ranged or magic hit
was prayed). Prayed hits roll 0..25% of the max for melee and 0..10% for ranged and magic (UNVERIFIED shares; [W] "~75%"
and "~80-90% less"; [REC] prayed hits at raid 500 path 5: melee 8-9, ranged 1-4, magic 1-2).

## 3. Styles and auto attacks

- Every 6 ticks [W; REC every solo auto 6 apart while in reach]. He starts in melee form and cycles melee -> ranged -> magic, changing
  form (and his overhead prayer, always the style he attacks with) on the tick of each special's animation [REC the
  transformation comes with the special seq: 3431 t667 / t741, LEFT-JUSTIN 9 of 9]. Attacks of the style he prays
  against do nothing.
- A special every 7th attack (6 autos then the special; 5 with Stay Vigilant) [W]. The three GridMaster solos show 5
  autos between specials; that their raids had Stay Vigilant on is UNVERIFIED. After 100 ticks without an attack he
  changes style [W "more than a minute"].
- Melee: side reach only, or on a player under him; lands the tick after the animation [REC 3431 t636 / t637].
  The prayer is read on the animation tick (UNVERIFIED).
- Ranged and magic: the projectile leaves 2 ticks after the animation (heights 404 -> 138, slope 12, progress 32); the
  prayer is read on the projectile tick [REC 844 t979 / t981 / t982, t1053 / t1055 / t1056; W "damage is calculated
  once the projectile spawns"]. Flight by the Chebyshev distance d from his centre tile to the player: ranged
  max(30, 6d) cycles, magic max(30, 10d) [REC 158 flights over the ToA recordings, d 2..15, all fit]; the hit lands
  floor((cycles + 18) / 30) ticks after the projectile tick, one tick at close range [REC 121 hits on the recorder, 3
  of them a tick early]. The sim fixes d on the attack tick (the game measures it at launch; UNVERIFIED difference
  when the player moves in those two ticks). He walks toward the player while not in melee reach in every form [W].
- Keep Back: a melee hit with no animation the tick after a ranged or magic attack, on a player within one tile of
  him (under him too) [W]. Its damage equals his melee (UNVERIFIED; [W]
  "slightly less").

## 4. Memory blast (solo special)

[REC 3431 t667..t711, 844 t1009..t1053, LEFT-JUSTIN t1490..t1514]: animation 9777 on T; message "Sections of the room
start to glow..." on T+2; disappear 9784 on T+3; gone on T+4; the first symbol glows on T+4, the next every 2 ticks,
each one a quadrant beside the one before, never the one across [W; REC 5 of 5 sequences]. Symbols: 4, 5 from path 2,
6 from path 4 [W; REC 4 at the team raid, 6 at path 5]. The blasts follow the symbols in order, each over the three
quadrants that are not lit: the first 2 ticks after the last glow and then every 4, or on the last glow and every 2
with Feeling Special [W; REC 3431 683, 687 ... 703; LEFT-JUSTIN 1500, 1502, 1504, 1506]. Each tile's graphic has a
delay of 30 + 3 cycles per tile out from the centre [REC]. He reappears 2 ticks after the last blast, south-west tile on
3679..3680, 5406..5407, and attacks 6 ticks later [REC]. A player is hit once a blast if they stand on a blasted tile on
the tick its graphic lands (UNVERIFIED: no recorded blast hit; it lets the stair-step dodge work).

## 5. Trailing orbs (solo special)

[REC 844 t973..t995]: animation 9778 on T, message "Magical orbs begin to materialise around you!" on T+2 (the rev 239
wording, LEFT-JUSTIN t1582 / t1763, RIGHT-JUSTIN t1512; rev 234-235 said "behind you!"), "The magical orbs stop
materialising." on T+22. A step on a tick from T+3 leaves an orb on the tile stepped off, the tick after (a run of two
tiles: the first tile only, 844 t977 / t980, 3429 t873 / t874); the orb's id is its quadrant's element. Orbs vanish 7 ticks after they appear
[REC 66 of 66 orbs]. A player on an orb's tile sets it off: a hit the tick after and the element's effect (UNVERIFIED: no
recorded explosion). Feeling Special's second orb in front of the player is not modelled.

## 6. Shadows

- At 80, 60, 40 and 20% his hitpoints stop on the threshold [REC 16 of 16 thresholds land exactly: 3431 t634 / t656 /
  t712 / t732, 844 t947 / t971 / t1003 / t1057, LEFT-JUSTIN, RIGHT-JUSTIN]; a hit cut short there brings the immune
  message (one that lands on it exactly does not: 3431 t712). The tick after, four shadows spawn (seq 9790) with
  south-west tiles 3674,5401 / 3685,5401 / 3674,5412 / 3685,5412 and "Shadows appear throughout the room!" (first) or
  "The shadows in the room are restored!" [REC 3431 t634 / t635; every threshold of every kill]. Each faces out of its
  corner (SW 256, SE 1792, NW 768, NE 1280) [REC every shadow add in 3431 and 844]; Akkha walks over a live shadow
  [REC LEFT-JUSTIN t1446: his 3x3 on 3684,5412 over the NE shadow], so shadows do not block npcs.
- Shadow hitpoints: 70 scaled like his [REC 270 at raid 500 path 5, 360 at raid 750 path 5; 310 in the raid 340 duo].
- He takes no damage until a shadow dies and his centre tile stands in that shadow's quadrant [W; REC 844 t958-969:
  every hit landed with his south-west tile in the south half and his centre in NE, whose shadow fell]; a hit then says
  "Akkha is currently immune to your attacks, but his shadows are still disrupted." [REC].
- A quadrant gives once a kill: every recorded kill dispels NE, SE, SW, NW, each once [REC 5 of 5]; in the sim a spent
  quadrant's shadow takes no damage (UNVERIFIED how the game refuses it). A dead shadow leaves 2 ticks after its death
  seq [REC 3431 t646 / t648].
- The live shadows charge together, the bar on their posts (npc 11805 headbar 36, +2 a tick to 100) rising from the
  threshold and held while he is away in a memory blast - from his gone tick (cast + 4) through his reappear tick -
  and slam on the 62nd charging tick, the spawn tick counted: seq 9777 on each, then their quadrants' graphics a tick
  later, running inward (66 - 3 cycles per tile out) [REC LEFT-JUSTIN: restore t1594, bar 44 from t1621 (cast t1617)
  through t1635 (reappear), 100 and the seq at t1670, graphics t1671; 27 + 35 = 62]. One recorded slam: the restart
  after a slam is UNVERIFIED (the bar reads 100 to t1673, 2 at t1674; the sim counts again from the slam). A player on
  a slammed tile when its graphic lands is hit once (UNVERIFIED). The sim shows the charge as the boss bar's second bar.

## 7. Final stand

[REC 844 t1081..t1116, 3431 t756..t777, 3429 t886..t901]: when his hitpoints run out (the hud reads 0; the sim holds
him at 1) he plays 9779 with "Akkha makes his final stand!", the shadows die; nothing hurts him until the heal [REC
3431 t757, 844 t1082: 0 splats]; T+2 his hitpoints become exactly 20% of his maximum [REC 308 of 1540, 410 of 2050,
358 of 1790]; T+4 disappear; T+5 he stands in one corner and enrage shadows 11798 in the other three, all facing in
(SW 1280, SE 768, NW 1792, NE 256) [REC 3431 t761]. Unstable orbs from T+7 every 3 ticks, 3 to 6 at a time in the solos
(2 to 7 in the duo raid): each is added on the rim of an octagon over x 3670..3691, y 5397..5418 with 7-tile corner
cuts (56 tiles, 195 of 195 adds), flies straight one tile a tick from the tick after in one of the directions pointing
inward from its edge(s) (196 of 196 that moved), ignoring the map, and stops where its next tile would leave the same
box with 6-tile cuts (103 of 105 full flights); it is gone 2 ticks after its last step [REC 844, 3429, 3431,
LEFT-JUSTIN, RIGHT-JUSTIN]. He prays Protect from Magic and Missiles: only melee hurts him [W; the duo raid fought him
with melee only; the three solo recordings show magic and ranged landing on every form, his magic form included, so
they do not test his prayers]. After
three of the player's landed hits he swaps places with a shadow: disappear on the tick of the third hit, appear the
tick after, each facing in from its new corner [W; REC 844 t1092 / t1094 / t1096 -> t1096 / t1097, 3431 t767,
RIGHT-JUSTIN t1712]. Death: 9792, gone 2 ticks later. Orb hit: 15 scaled by raid and path (UNVERIFIED base; it makes Protect from Magic help only below
raid level 300 as [W] says), Protect from Magic takes 25% off, capped at 25 [W].

## 8. Element effects [W Strategies]

Burn: 5 damage for several hits (5 hits 4 ticks apart, UNVERIFIED). Lightning: protection prayers disabled (8 ticks,
UNVERIFIED). Darkness: low rapid damage (3 hits of 1-3, UNVERIFIED). Hazard damage of blasts, slams and trail orbs:
15-25 and 10-20 before scaling (UNVERIFIED, "heavy damage" with no numbers).

## 9. UNVERIFIED list

Ranged and magic max hit 18; prayed shares 25% / 10%; the melee prayer tick; Keep Back damage; Stay Vigilant in the
recorded solos; all hazard damage (blast, slam, trail orb, element effects and their durations); the tile-landing
rule for blasts and slams; the trail window's end bound (orbs up to T+21) and the trail orb's set-off delay; how a
spent quadrant's shadow is refused (every recorded kill dispels each quadrant once, one shadow a phase); the shadow
charge's restart after a slam; the flight distance read on the attack tick; unstable orb base damage and burst size
by raid / path; team scaling (solo only).

## 10. Not modelled / needs from the engine

- Form changes: one npc (11790) carries the whole fight with its overhead icon showing the style; the game swaps
  11790 / 11791 / 11792 / 11793..11795 (same model and seqs [CACHE]).
- Darkness's drain of 3 combat levels and freeze's slower attacks (+1 tick): the encounter API has no player stat
  drain or attack speed modifier.
- The four shadow charge bars (one boss bar extra only), the hourglass locs, Detonate, Double Trouble, Feeling Special's
  extra trail orb, the target choice in teams.
