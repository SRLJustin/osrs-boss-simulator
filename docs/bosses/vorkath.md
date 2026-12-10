# Vorkath (post-quest), measured

Scope: the fight on Ungael as `src/content/vorkath/` runs it: her rise, the six-and-a-special attack cycle, the
dragonfire rules, the acid special and the zombified spawn special.
Tags: [REC] measured from `replays/community/bosses/OSRS-Vorkath-3279-rev234-GridMaster.bin` (45 kills, transcript
`replays/_transcripts/poh/community_bosses_OSRS-Vorkath-3279-rev234-GridMaster.txt`; an event-style world, so
mechanics are usable and player damage numbers only partly), plus `replays/bosses/OSRS-Vorkath.bin` (5 spawns);
[WIKI] OSRS wiki `Vorkath` (oldid 15423291), `Vorkath/Strategies` (15424033), `Zombified Spawn` (15364737);
[CACHE] OpenRS2 `DEFAULT_CACHE_ID`; UNVERIFIED = no recording or wiki number. Ticks `tN` are recording ticks.

## 1. Npcs and stats

| id | what | size | stand / walk | notes |
|---|---|---|---|---|
| 8061 | Vorkath, awake, post-quest [CACHE, REC] | 7 | 7948 / 7947 | level 732, hp 750; attack 560, strength 308, defence 214, ranged 308, magic 150 |
| 8059 / 8058 | the asleep / waking forms (poke) | 7 | 7946 | the sim starts her as 8061 and plays the wake seq |
| 8063 | Zombified Spawn, post-quest | 1 | 7888 / 7887 | level 64, hp 38, defence 6, magic defence -100 [WIKI] |

[WIKI] bonuses: attack +16 melee, +78 ranged, +150 magic; defence stab 26, slash 108, crush 108, magic 240,
ranged 26 (all three classes). Speed 5 ticks. Poison, venom, cannon and thralls: immune.

Seqs [CACHE lengths, REC ids]: wake 7950 (210 cycles), melee 7951, breath 7952 (ranged, magic, all three breaths
and the icy breath), acid 7957 (900 cycles), high 7960 (the bomb and the spawn throw), death 7949 (200 cycles);
spawn defend 7889, explode 7890, death 7891.

## 2. Arena

Map square 35,63 (region 9023), world tile = local + (2240, 4032) [CACHE]. Her footprint is the 7x7 with south-west
tile (2269,4062) [REC npc add, every kill]; the cache floor blocks those 49 tiles. The player arrives at
(2272,4054) [REC teleport]. The crater floor is x 2261-2283, y 4054-4076.

## 3. The cycle [REC]

- She wakes on the first tick; untouchable for 7 ticks (wake seq t5085, hits count from t5092); her first attack is 8
  ticks after the wake seq (t5093).
- Every 5 ticks one attack. After six standard attacks (melee, ranged, magic, the three breaths, the bomb all count)
  the seventh turn is a special; the two alternate (t5093-5118 then the icy breath t5123; t5139-5164 then acid
  t5169). The first special is random [WIKI]: the sim flips a coin.
- Standard mix [REC, 2,957 non-melee standard attacks over the seven recordings: this one, `replays/bosses/OSRS-Vorkath.bin`,
  `replays/community/bosses/OSRS-Vorkath-{543,1851,1857,1858}-rev227-LeaguesV.bin` and
  `OSRS-Vorkath-787-rev234-GridMaster.bin`]: ranged 822, magic 723, dragonfire 437, venomous 343, corrupting 254,
  bomb 378 - not an even pick, and no rule by the player's prayer or distance shows in them. Melee when the player
  is beside her: 145 of 926 turns with the player on a side tile [REC]. The wiki says diagonals too; the recordings
  hold 3 turns from a diagonal tile, none melee, too few to settle it (the sim follows the wiki).
- Shots leave her head: a tile two from her middle toward the player. Flight 30 -> `60 + 5 * d` cycles, d = the
  Chebyshev distance of the player from her middle tile (2,020 of 2,020 shots and breaths [REC]; counting from the
  head misses the diagonals, where the head is a corner of the ring), 142 -> 124 high, slope 14; the splat comes
  `floor(end / 30)` ticks after the attack (2 ticks at 80 and 85, 3 at 90 [REC t5098, 5108, 5113]). The impact spot
  and the land sound go out with the cast, delayed to the end cycle (height 124; the freeze spot 369 height 0).
  Melee splats on the swing tick (t5103).
- Protect prayers are read on her attack tick after that tick's clicks, not as the shot lands [REC: 2 of 2 shots
  with the prayer raised in flight hit (12, 25), 7 of 7 breaths with Protect from Magic dropped in flight were still
  resisted, 7 of 7 with it raised in flight were not].

## 4. Damage

1. Max hits [WIKI]: magic 30, ranged 32, melee 32. Recorded ranged splats reach 28, none above. Protect from
   Missiles / Magic / Melee blocks the matching style fully.
2. The bomb [WIKI]: 80-120 on the tile it was aimed at, half beside it (diagonals too). Recorded direct splats run
   1-95 (14), beside 41-57 (8), so the sim rolls 0-120 (lower bound UNVERIFIED). It is aimed at the tile the player
   stands on one tick after she rears up and lands 4 ticks later (seq t, projectile t+1 in 376 of 376, splat, map
   anim 1466 and area sound 163 at t+5 [REC]); her next attack is 5 ticks after the seq (270 of 270).
3. Breaths are magic hits: cap 80 open, 30 with Protect from Magic, 20 with a dragonfire shield (anti-dragon shield,
   dragonfire shield, dragonfire ward, ancient wyvern shield; id 33186 UNVERIFIED), less 20 for a super antifire and
   10 for a plain one [WIKI: with a shield and antifire, or super antifire and the prayer, the cap is 10; a super
   antifire and a shield, 0]. The venomous and corrupting breaths hit 5 softer [REC: with Protect from Magic and a
   super antifire the fiery breath reaches 9 in 333 hits, the venomous 5 in 276, the corrupting 5 in 201]. With
   neither prayer nor shield the game rolls accuracy: "You manage to resist some of the dragon's ... breath!" (3
   recorded, splats 0 and 17 under a super antifire) or "You're horribly burnt by ..." (23, up to 44); the resisted
   cap is not modelled - the sim always uses the burnt one. The corrupting breath switches every prayer off as it
   lands, protected or not [WIKI], with "Your prayers have been disabled!" when one was on [REC t5100].
4. Not modelled: venom (the venomous breath only hits), antifire running out, drinking antifire / antivenom. The
   Antifire setup option stands in for the potion (`None` / `Antifire` / `Super antifire`, default super).

## 5. Acid special [REC t5169-5202]

- Seq 7957 at T. 56 or 57 pools (19 / 62 of 81 phases): one random walkable tile in each of the 48 outer cells of a 7 x 7
  grid of 3 x 3 cells (south-west tile (2262,4055); the middle cell has none), two tiles outside each side, and the
  player's own tile; never under her. Each is lobbed from her head (flight 32 -> 90 cycles, 340 -> 0 high) and shows
  as loc 32000 (shape 10, random rotation, no collision) at T+3.
- Rapid fire: a shot at the player's tile every tick from T+4, 25 shots (t5173-5197); each lands the next tick on
  whoever still stands there: 25-41 [WIKI], typeless. Pools and shots end together on the last shot (pools removed
  t5197).
- A player on a pool takes 1-10 a tick and she heals as much [WIKI]; her damage taken is halved for the phase [WIKI].
- Her next attack is T+33 (t5169 -> t5202).

## 6. Zombified spawn special [REC t5123-5139]

- Icy breath (seq 7952, projectile 395) at T; the player is frozen when it lands (T+2, "You have been frozen!"),
  she throws the spawn then (seq 7960, projectile 1484, 32 -> 120 cycles) and it appears 4 ticks later at
  exactly 8 tiles from the player (94 of 94 spawns). She takes no damage from the breath until the spawn is gone [WIKI].
- It walks one tile a tick (first step the tick after it appears, 196 of 196), and may walk through her (UNVERIFIED,
  no recorded spawn crossed her footprint). It explodes on the tick it steps beside the player (Chebyshev 1), with
  that step: seq 7890, map anim 1460 (height 30, delay 22), synths 232 and 208 (delay 22), "The spawn violently
  explodes, unfreezing you as it does so." and the unfreeze on that tick; the hit, `floor(hp * 60 / 38)` [WIKI: up
  to 60 by hitpoints left], lands a tick later, when it is removed and she attacks again [REC 8 of 8; her attack 7
  of 8]. A spawn that never arrives explodes after 60 ticks (UNVERIFIED). Its landing sound is area sound 232 on
  its tile (196 of 196).
- Killing it: death seq and "You become unfrozen as you kill the spawn." 3 ticks after the killing hit, the npc is
  removed 5 ticks after it (all seven recordings: the death seq 3 ticks after the last damage splat on the spawn in
  107 of 185, 2 in 78 - which hit kills is not in the transcript; removal 2 ticks after the seq in 188 of 188, the
  message and area sound 230 on the seq tick); she attacks the tick after the unfreeze (150 of 187; the rest 2-7
  ticks) and is hurtable again then. The wiki's "until the spawn is gone"
  differs by those 1-2 ticks (UNVERIFIED which the game uses).
- Crumble Undead always hits the spawn and kills it [WIKI]. The freeze lasts until then, capped at 100 ticks
  (UNVERIFIED).

## 7. Death and sounds

Death seq 7949; she is removed 6 ticks later and the fight is won then. Sounds are the recording's (`synth_sound`
ids with their delays, `sound_area` for pools, rapid-fire impacts, the bomb and the spawn); each id is in the
asset list.

## 8. Setups and engine gaps

Three presets from `Vorkath/Strategies` (Ascension crossbows with Masori, dragon hunter crossbow with crystal armour
and a dragonfire ward, dragon hunter lance with Torva); each carries the Slayer's staff with Crumble Undead on
autocast and a rune pouch. Engine changes outside the content folder that the fight would profit from:

- `src/shared/npcstats.ts` `NPC_ATTRIBUTES` has no 8061 / 8063 as undead (Salve amulet) and no draconic attribute (the
  dragon hunter weapons).
- No antifire, antivenom or venom in the engine (4 above).
- `src/engine/items/table.ts` has no stats row for the dragon hunter crossbow and lance; the cache-built item index
  supplies them in the app.
