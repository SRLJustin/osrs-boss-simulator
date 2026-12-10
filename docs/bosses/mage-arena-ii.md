# Mage Arena II followers (Justiciar Zachariah, Derwen, Porazdir)

Encounter id `mage-arena-ii`, `src/content/mage-arena-ii/`. One follower per fight, picked in the variant chooser
(option `follower`: 1 Justiciar Zachariah, 2 Derwen, 3 Porazdir). Tagged `Unfinished` (see 7 and 8).

Sources: [R] = `replays/community/vard/OSRS-Vardorvis-3344-rev235-GridMaster` (rev 235, one kill of each, the player under Protect from Magic the
whole time: Zachariah t5662-5729, Derwen t5827-5889, Porazdir t5992-6027); [W] = the wiki as fetched 2026-12-11
(Porazdir oldid 15398625, Derwen 15317252, Justiciar_Zachariah 15398626, Mage_Arena_II); [CACHE] = cache 2746 via a
SIM_NET dump, seq / spotanim names from RuneLite gameval.

## 1. Ids

| | Zachariah | Derwen | Porazdir |
|---|---|---|---|
| rising form -> fight form [CACHE, R] | 5977 -> 7858 | 7513 -> 7859 | 7515 -> 7860 |
| level, size [CACHE] | 348, 3 | 235, 3 | 235, 3 |
| stand / walk [CACHE] | 7851 / 7852 | 7845 / 7847 | 7837 / 7839 |
| rise seq | 7964 [R t5662] | 7844 [R t5827] | 7842 (name only) |
| magic seq [R] | 7962 (7 of 7) | 7849 (10 of 10) | 7841 (3 of 3) |
| melee seq (name, unrecorded) | 7853 slash | 7848 | 7840 |
| defend / death [R] | 7965 / 7854 | 7846 / 7850 | 7838 / 7843 |
| magic hit gfx on the player [R] | 1518 h128 | 1511 h96 | 78 h0 |
| hit synth / splash synth [R] | 1659 / 1656 | 1653 / 227 | 1655 / 227 |
| hurt synth / death synth [R] | 29 / 3880 | 824 / 823 | 399 / 398 |

Energy ball 7514 [CACHE]: size 1, 20 hp (= [W]), no stand seq, model 34171 at scale 200; hurt synth 273 [R t5853].
Ball flight 1512, heal flight 1513, Porazdir's ball 1514 share that model [CACHE]. Shock wave 1515
(wild_zealot_sword_proj, its own seq 7966 on framemap 1757, so 7966 is not a Zachariah seq). Splash 85 h124.
Rise and drop: area sound 1930 range 10 [R]; on despawn map anim 86 h124 on the boss's centre tile [R, all three].

Showcase (lobby npc 7858, framemap 1756): 7962 magic, 7853 slash, 7963 wild_zealot_magic2. Posed stand extent:
7858 radius 241 top 332, 7859 radius 219 top 519, 7860 radius 212 top 440 (standingExtent, scratch SIM_NET run).

Stats [CACHE] (att / def / str / hp / rng / mag): Zachariah 500 / 100 / 250 / 320 / 1 / 180, Derwen and Porazdir
250 / 100 / 150 / 320 / 1 / 180. The wiki gives Derwen Magic 80; the cache value is used. Bonuses [W]: melee attack +0
(Zachariah +200), magic attack +80 (Derwen +180), magic damage +80; defence +200 stab / slash / crush / ranged, -60
magic. Poison and venom immune [W] (a shared npcstats row, not set here).

## 2. Arenas

Three of the wiki's 17 rotating Wilderness spawns, the recorded ones: Zachariah stood at (3335, 3896), the player at
(3336, 3891), region 13372; Derwen rose at (3277, 3823), the player fought from (3270, 3831), region 13115; Porazdir
was first seen at (3146, 3859), the player fought from (3159, 3847), region 12604. Plane 0.

## 3. Timeline [R]

- Rise: the rising form plays its rise seq and turns into the fight form on the same npc (an xform, one index
  each): Zachariah 2 ticks later (t5662 -> t5664), Derwen 3 (t5827 -> t5830), casting on that tick. Porazdir came into
  view already up (t6006, the summon line at t5992 out of view), so his rise is the seq's length, 150 cycles = 5
  ticks (UNVERIFIED). His summon sound 1930 played at t5992 out of view at (3140, 3868); seen at (3146, 3859) at
  t6006, about 8 steps from there, so a rise of 5-6 ticks fits.
- First attack: Derwen (aggressive [W]) cast on the turn (t5830). Zachariah (not aggressive [W]) walked in, stood 3
  out in line of sight from t5671 and cast first at t5687 = 25 ticks after his rise, before the player's first cast
  (t5689). Porazdir (not aggressive [W]) cast at t6009, the tick after the player's first attack click (opnpc t6008).
  The sim: Derwen on the turn; the other two the tick after the player's attack click on them, at the latest 25
  ticks after the rise.
- Attack speed 6: Zachariah t5687 5693 5699 5705 5711 5717 5723; Derwen t5830 5836 5842 5848 5854 5860 5866 5872
  5878 5884; Porazdir t6009 6015 6021.
- Magic has no projectile: on the cast tick the player gets the god spell gfx (delay 30) and the hit synth (delay 30),
  or the splash 85 and the splash synth; the hitsplat lands the next tick, at 5 tiles (Zachariah, Derwen) and at 10
  (Porazdir) alike. Splashes: Zachariah 2 of 7, Derwen 7 of 8, Porazdir 2 of 3.
- Range: Porazdir stepped toward the player while 12+ tiles out (edge to edge) and cast from 10 (t6007-6009); Derwen
  stopped walking 9 out (t5832). The sim casts within 10 with line of sight and steps in otherwise.
- Drains: a Flames of Zamorak hit says "You feel your magical powers weaken." (t6021), a Claws of Guthix hit "You
  feel weakened." (t5854), on the cast tick. [W Porazdir, Derwen] it lowers Magic / Defence by 1 + 5%; the sim
  drains the current level by 1 + floor(5%) with the line (rounding UNVERIFIED).
- Defend seq on the player's cast tick, not on the splat.
- Death: the death seq on the fatal hit, despawn 5 ticks later (Zachariah t5724 -> 5729) or 3 (Derwen t5886 -> 5889,
  Porazdir t6024 -> 6027).

## 4. Derwen's energy balls [R, W]

Two specials recorded (t5836, t5872), each the magic seq 7849 and one 1512 flight to a tile near the player:
start 30, end 46 + 10 per tile from Derwen's centre (106 at 6, 86 at 4), heights 100 -> 20, angle 0. The ball 7514
appears on the target tile floor(end / 30) ticks after the cast (t5839, t5874). The tiles were 4 and 2 from the
player; the sim takes a random free tile up to 4 from the player (UNVERIFIED). [W]: heals Derwen 5 every few seconds,
20 hp, any attack destroys it. [R]: the first heal flight 1513 left the ball 10 ticks after it appeared (t5849),
start 0, end 106, heights 10 -> 220, angle 20. A ball killed at t5853 was gone at t5854 (+1).

## 5. Rules from the wiki

- Max hits: magic 43 (Zachariah 26), melee 16 (Zachariah 43). Protection prayers reduce the hit instead of blocking
  it; the sim rolls half the max under the matching prayer. [R] Zachariah under Protect from Magic hit 4, 12, 1, 3, 7.
- Only the god spell harms each (Saradomin Strike / Claws of Guthix / Flames of Zamorak). Option "God spell only",
  off by default because the sim cannot cast god spells (8).
- All three cast Ice Barrage (dodged by stepping off the tile it was cast on) and Tele Block (1 minute under Protect
  from Magic, else 2; ends when the boss dies).
- Porazdir's energy ball hits through prayer: up to 30 near him, 0 from 12 tiles when it lands; chat line
  "Porazdir fires a ball of energy directly linked to his power!".
- Zachariah's shock wave is aimed at the player's tile; staying on it drags them to melee distance and binds them,
  and his sword then hits every 3 ticks.

## 6. Presets

Per follower: the wiki guide set (god staff, god cape, black d'hide, Barrows gloves for its Culinaromancer's gloves,
book of darkness, occult necklace, recoils; brews, restores, sharks; Protect from Magic and Mystic Lore; 80 Magic,
77 Prayer) with Fire Wave on autocast standing in for the god spell, and a high level set (ancestral, imbued god
cape, trident of the swamp, Elidinis' ward (f), tormented bracelet, eternal boots, magus ring; Augury). The high
level set is UNVERIFIED as something players bring. Every item resolves in the cache item index (scratch SIM_NET run).

## 7. UNVERIFIED

- Special chance 1 in 5 attacks, then Ice Barrage or the boss's own 1 in 2 ([R] 2 balls in Derwen's 10 attacks, no
  special in the other 10 attacks).
- Melee: unrecorded. Zachariah always swings when the player is beside him; Derwen and Porazdir half the time. Lands
  the tick after the swing.
- Ice Barrage: lands 2 ticks after the cast, max 20 (halved by Protect from Magic), freeze 32 ticks on a hit, cast
  sound 171 / impact 168 (the player spell's), drawn falling onto the tile like the player's.
- Porazdir's energy ball: damage floor(25 / distance) + 0..5 at the landing (distance edge to edge, 1 beside him);
  its 1514 flight copied from Derwen's 1512; uses his magic seq.
- Shock wave: seq 7963 (by name), flight end 30 + 10 per tile, landing floor(end / 30) ticks later, bind 5 ticks.
- Derwen's ball tile rule; heal repeat every 10 ticks, landing with the 1513 flight.
- Porazdir's rise (7515 with 7842, 5 ticks; a recording of him rising in view settles it).
- The passive first attack: 25 ticks from one sample (Zachariah), the click trigger from one (Porazdir); more summons
  recorded from the summon on settle both.
- Protection prayers "reduce the accuracy and strength" [W]: only the strength cut (half) is modelled; the accuracy
  factor needs many prayed and unprayed casts (the recording has prayed casts only).
- Line of sight before casting; facing south at the rise.

How the recordings were searched (2026-12-11): every transcript under `replays/_transcripts/poh/` grepped for the
npc ids 5977 / 7513 / 7515 / 7514 / 7858 / 7859 / 7860 in both id forms, the gameval names `ma2_boss` / `ma2_guthix`
and the boss names (439 name hits, each then checked for an npc line), plus the old replay index for those npc ids:
only the recording above holds them (also filed as `replays/community/bosses/dt2/OSRS-Vardorvis-3344-rev235-GridMaster`).

## 8. Needs from the engine

- Casting Saradomin Strike, Claws of Guthix and Flames of Zamorak (3311 / 3309 / 3310 are spell rows without a
  `COMBAT_SPELLS` entry), with Charge's boost: needed before "God spell only" can default on.
- Tele Block: nothing in the sim teleports during a fight but the home teleport; not modelled.
