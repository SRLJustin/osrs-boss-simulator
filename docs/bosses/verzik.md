# Verzik Vitur P2 and P3 (Theatre of Blood), measured

Scope: the sim's `verzik` encounter (`src/content/verzik/`): Phase 2 from her landing in the centre, Phase 3
from her final form, normal mode, solo. Numbers live in `data.ts`; this page says where they come from.
Notation: `A` = the tick of an attack seq, `+n` = n ticks later, `D` = the tick P2's hp reaches 0. Tags: [REC]
recordings, [WIKI] "Verzik Vitur" oldid 15365388 and "Theatre of Blood/Strategies", [CACHE] OpenRS2 defs,
UNVERIFIED = a guess or a wiki rule no recording shows.

## 0. Evidence

- `replays/bosses/tob/OSRS-TOB-1.bin` - normal mode, rev 239, official world 496, 4-man ending as 2 alive in
  P2/P3: the only official normal-mode Verzik. P2 2397-2926, P3 2932-3278.
- Hard mode, official: `replays/bosses/tob/OSRS-TOB-HM.bin`, `OSRS-TOB-HMT2.bin`, `OSRS-HMT 1 Wipe 1 Clear.bin`
  (two attempts). `OSRS-hmt kev.bin` is the same raid as the last from another client (not used).
- Transcripts of 13 Leagues / Grid Master raids (33 normal P2 fights, 33 P3 kills): cadence and rotation
  counts only (event worlds keep boss timing, not player damage); projectile flights from the index.
- No solo recording exists: every solo number is the wiki's or scaled, and says so.

## 1. Ids [CACHE] [REC]

| what | npc | size | stand / walk |
|---|---|---|---|
| P2 | 8372 | 3 | 8113 |
| P2 -> P3 landing | 8373 | 7 | 8120 / 8121 |
| P3 | 8374 | 7 | 8120 / 8121 |
| Web (10 hp) | 8376 | 1 | - (drawn as loc 32734, shape 10, interact 0) |
| Nylocas Ischyros / Toxobolos / Hagios (25 hp) | 8381 / 8382 / 8383 | 2 | 8002/8003, 7993/7997, 7988/7987 |
| Nylocas Athanatos (180 hp) | 8384 | 3 | 8076 / 8077 |
| Nylocas Matomenos (200 hp) | 8385 | 2 | 8096 / 8095 |
| Tornado | 8386 | 1 | 8100 |

Seqs: P2 8114 (bombs, lightning, blood spell, nylo spawn), 8116 slam, 8117 heal (300 cycles), 8118 death;
8119 landing; P3 8123 melee, 8124 magic, 8125 ranged and the green ball, 8126 power blast, 8127 webs (900
cycles), 8128 death; nylo detonate 8006 / 8000 / 7992, killed 8005; Athanatos 8079 / 8078; Matomenos 8098 / 8097;
the slammed player 1157 + spotanim 245. Spotanims: section 1 of `data.ts` (`SPOT`).

Stats [CACHE npc defs]: P2 att 400, str 400, def 200, rng 400, mag 400; P3 def 150, rng 300, mag 300; both 3500 hp.
Defence bonuses and attack bonuses from the [WIKI] infobox (normal mode): melee attack P2 +0, P3 +80; magic and
ranged attack +80 in both; the P3 +5s are its magic damage and ranged strength, not accuracy. Every attack the sim
rolls rolls accuracy in the game too: the recorder's splats after P3 autos are 0 on 25 of 43 ranged and 15 of 51
magic (TOB-1), after slams 6 of 7 (index, event worlds) [REC]. Defence drains are absorbed [WIKI] (defence floor =
defence). Team of 1-3: 75% hitpoints [WIKI Theatre of Blood] -> 2625 each phase. The healers are scaled too: TOB-1
bar ratios read ~175 Matomenos hp at a 4-man (200 x 87.5%) [REC], so solo Matomenos 150, Athanatos 135
(the Athanatos scaling is UNVERIFIED).

## 2. Room

Region 12611, plane 0. Walkable floor x 3154-3182, y 4303-4322 once the pillars fell [CACHE collision, REC player
tiles]. P2 stands at SW 3167,4313 the whole phase; projectiles leave 3168,4314. P3 lands at SW 3165,4311; webs are
spun from SW 3165,4309 (source tile 3168,4312). Player start (our pick): 3168,4308 (P2), 3168,4306 (P3).

## 3. Phase 2

- First attack +3 after 8372 appears (TOB-1 2397 -> 2400), then every 4 ticks (every gap, 770+ attacks) [REC].
- Each slot, from the player's tile at the end of A-1: the heal when due; the nylo spawn when due; under her the
  stomp (82, "There's nothing for you there!") [WIKI, not seen]; beside her the body slam on 55% of slots
  (7 of 13 adjacent slots, UNVERIFIED as a roll); below 35% the blood spell on 75% of the rest (262 of 348);
  otherwise a bomb-type attack, every 5th the lightning ball (125/125; the count runs across 35%) [REC].
- Urnbomb 1583 to the tile: 60 cycles up to 4 tiles from the source, 90 at 5, 120 at 6-7, 150 at 8 [REC modes];
  lands round(end / 30) ticks later and hits (44, 22 with Protect from Missiles [WIKI]) only if the player ended
  the tick before on that tile (4/4) [REC].
- Lightning 1585: solo it has no teammate to bounce to and hits for the "too far" damage, 48 (25 with insulated
  boots) [WIKI]; the 2021 solo reduction is unquantified (UNVERIFIED).
- Body slam: the adjacent player is knocked 3 tiles straight away on A+1 (2/2) [REC], up to 45 crush, stunned 3 s
  [WIKI] = 5 ticks (`holdPlayer`, stun). The knock is a snap, not the game's forced move.
- Nylo spawn (above 35% only; 0 after a heal in 33 fights) [REC]: first on attack slot 1-11 (weights 10, 8, 3, 4,
  then 8 spread over 5-11), later after 4 lightnings plus 0-3 slots (recordings: 4 or 5 lightnings, 84-108 ticks;
  the exact roll UNVERIFIED); none while an Athanatos lives [WIKI]. The slot sends the purple crab 1586 (180
  cycles up to 4 tiles, +90 a tile) to the player's tile: the Athanatos appears there (SW = tile -1,-1, 9/9), 78 on
  a player still on the tile [WIKI]; and one exploding nylo per player on a fixed tile set.
- Athanatos: lands with its SW tile one off the crab's target (16 of 16 adds in the 9 ToB transcripts). Blood
  globule 1587 on each of her attack slots after the add tick (first globule 16 of 16 on her attack tick, 1-4 ticks
  after the add; 160 of 206 globules on an attack tick, the rest in files with no npc seqs; gaps 4 in 155 of 159),
  heal 9-11 splat on her that same tick [REC TOB-1 2412, 2500, 2584]. Hit with a venom or poison weapon (our list:
  `VENOM_WEAPONS`): the poison aura spotanim 1590 (height 64) on it with the attack, then its next globule is 1588
  and the poison splat (66-75) lands on Verzik that same tick, its death anim 8078 a tick later, gone 2 after that
  [REC TOB-1 2416 / 2508 / 2588: 71, 66, 73]. It never dies on its own: of 40 recorded, 28 died to a poisoned
  globule, 5 to damage and 7 lived until P2 ended (up to 316 ticks) [REC npc 8384]. The solo heal per globule is
  UNVERIFIED (no solo recording; the sim keeps 9-11).
- Exploding nylos [REC transcripts `replays/bosses/tob/OSRS-TOB-1.bin` and recording 1163 / 1764 / 3299, npc walk
  and face lines; index `npc_add`]: one per player alive, a lone player's always on 3167,4320 (30 of 33 one-nylo
  spawns; 3 on 3177,4319 with a teammate dead). Style random (8381 / 8382 / 8383). First step and facing at spawn
  +3 (44 of 44), then 1 tile a tick toward its player; with its tiles within a tile of the player's it plays the
  detonate anim 2 ticks later (7 of 9 recorder-chasing nylos, the other 2 a tick later); by spawn +26 anyway
  (detonations 6-26 after spawn, 26 three times; [WIKI] "~15 seconds of movement"); gone 3 ticks after the
  detonate anim (33 of 33). Killed instead: its style's death anim (8005 / 7998 / 7991, gameval
  TOP_SPIDER_*_DEATH; index 8005 and 7991 seen), gone 2 ticks later. Up to 46 within a tile, 8 within 3 [WIKI
  Strategies; the main page says up to 63]; the inner radius is UNVERIFIED (event-world splats only).
- 35%: the first slot at or under 35% is the heal 8117; then a heal every 44 ticks, the attack before it 8 ticks
  earlier and the next 12 later (29/29) [REC]. Each summons one Matomenos solo [WIKI 2024-05-23] on the west or
  east tile (3163,4314 / 3171,4314), absorbed at +40 for its remaining hp: 8097 and a 1587 globule at her, the
  heal splat on her that same tick, gone 2 later [REC: 8 of the 10 that lived to it, 2 at +42]. Damage in the first 4 ticks
  after a summon heals her (hits at +1/+2 healed in TOB-1, HM, HMT2; [WIKI] "three seconds").
- Blood spell 1591 aimed at the player (its target lines name the player) [REC], 3x3 around the player's tile at the
  attack, 45, blocked by Protect from Magic read on the attack tick [WIKI]; heals her 50% of the damage [WIKI] (not
  modelled yet: the heal on a prayed cast).
- Flights of 1583 / 1585 / 1591 by Chebyshev distance from her centre: 30 x [1, 1, 1, 2, 2, 3, 4, 4, 5, 6] cycles,
  180 beyond (1585 d1-2 30 in 52 of 52 bounces, d9 180 6 of 6; 1591 d3 60 88 of 88, d9 180 2 of 2); the urnbomb impact
  1584 comes on launch + end / 30 (1005 of 1005) [REC 9 ToB transcripts]. Her own st 21 shots under 3 tiles are
  rare and split (1583 at d0-2: 7 of 15 at 60), so `p2End` keeps 60 there (UNVERIFIED).

## 4. P2 -> P3 [REC 4/4]

8118 on D; 8373 with 8119 on D+2; 8374 on D+6 with "Behold my true nature!"; first attack D+12. The P3 variant
starts at the form with the first attack 6 ticks later.

## 5. Phase 3

- Attacks every 7 ticks, 5 once enraged [REC]. Four autos, then the special, in a fixed order from the start:
  nylos, webs, yellows, green ball [REC TOB-1, index].
- Auto: magic 8124 + 1594 (53 + 15 a tile, capped 179) or ranged 8125 + 1593 (62 + 15 a tile) [REC]; the same
  style as the last auto 75% (132 of 176) [REC]; 33 (34 enraged), 16 / 17 with the right prayer, read on landing
  [WIKI 2018-08-02]. Melee 8123 only with the player beside her at A-1 (8/8), a third of such slots (8 of 24) [REC],
  63 [WIKI].
- Nylos: an ordinary auto plus one exploding nylo per player.
- Webs: after the 4th auto A she walks her SW tile to 3165,4309 from about A+5 and plays 8127 the tick after
  she gets there, no earlier than A+7 (9 web specials in the transcripts: 8127 at A+7..A+14, her last step on
  the tick before each), invulnerable until it [WIKI]; webs from +3, 3 a tick for 28 ticks (161 of 161 ticks
  held 3), each on the player's tile at the start of the tick plus -3..+2 on each axis (recording 3299: 290 of 318
  webs on the recorder inside that box, the rest within 5), flight 60 cycles up to 5 tiles then +30 every 2,
  the loc on round(end / 30) [REC projectile 1601]; the next auto 40 after 8127 (8/8). A web on the player's
  tile grips them ("The sticky web grips your ankles.") and snaps 11 ticks later ("The webs grate against your
  skin as they snap against your ankles.", one recorded snap 31; our max 40 is UNVERIFIED) unless it is broken
  (10 hp) [REC recording 3299 6421 -> 6432]. Web life 16 ticks (15-17) [REC].
- Yellows: 8126, one pool per player on a random room tile 3+ from her (index: solo / one alive 3 of 3 one
  pool), the mapanim 1595 on +0, 2, 5, 8 and 11 (4 of 4); the blast 1596 lands +14; off the pool 80 [WIKI]; on it spotanim 1597 and nothing (2/2) [REC]; next auto
  +21 (3/3) [REC]. Invulnerable while charging [WIKI].
- Green ball: 8125 + 1598, lands +8, next auto +12 (3/3) [REC]; solo nothing to bounce to: 75% of the Hitpoints
  level (74 at 99, TOB-1) [WIKI, REC].
- Enrage: the first tick at or under 20% [WIKI]: "I'm not finished with you just yet!", the next auto 5 ticks
  later (TOB-1 3162 -> 3167) [REC], one tornado per player on a random room tile (10 spawns, 2-16 tiles from the
  player) [REC]. It moves 1 tile a tick from +1 (sent as 1-tile teleports) at the player; on contact half the
  player's hp (min 5), Verzik heals 3x [WIKI]; a new one 16 ticks after the hit, again on a random tile (3 of 3)
  [REC recording 3299, the 1602 spotanim on the recorder]. The sim never puts it within 2 tiles of you (our pick).
- Target switching: solo, always you.

## 5a. Sounds
- Area sounds the server sends, each on every one of its events in the 13 indexed files [REC sound_area
  within 3 ticks]: 1514 (range 10) on every P2 attack; lightning 1715, blood spell 106, purple crab 205 (range 7,
  delay 21) with their launch; 1021 (range 4) on the urnbomb's tile as it lands; the slam 1514 (delay 10) + 1021
  (delay 25) on A and 3201 on A+1; 684 (range 7) per summoned nylo healer, plus 360 for the Athanatos; globule
  167, the poisoned one 3423 (delay 20) + 1930; P3 death 4008 (range 15).
- Hurt synth on a player hit: 4021 in P2 (1396 of 1417 on a hit tick), 4022 in P3 (1134 of 1153) [REC].
- Seq frame sounds (seq op 14) [CACHE]: the engine plays them for every seq (`src/engine/seqsound.ts`), e.g. 8114
  3987 on frame 1 (cycle 3, range 15), 8124 3543 / 4004, 8125 3990, 8127 the web-spin loop.

## 5b. The black throne window
The black shape at the top of the stairs is loc 32691 (THRONE_WINDOW, model 35205: 570 faces of colour 0) [CACHE].
In P1 the throne is part of the npc (8369, then the 3-tick throne npc 8380 at P1's end); THRONE_EMPTY 32736 has
no model, and the only locs the recordings add there come after her death (32737 throne transforming, 32738 door
opened) [REC loc_add]. So the sim draws what the map holds; whether the game shows it as black is
UNVERIFIED (no replay screenshot taken).

## 6. Not modelled

Teammates (lightning and green ball bounces, multiple pools, target switching), the P1 throne phase, hard mode,
the Matomenos' walk after the summon, the knock as a forced move.
