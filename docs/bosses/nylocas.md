# The Nylocas and Nylocas Vasilias (Theatre of Blood, room 3)

Sources: the room in 13 recorded raids. Normal mode, 7 rooms: `replays/bosses/tob/OSRS-TOB-1.bin` (4-man),
`replays/community/bosses/tob/OSRS-ToB-1163-rev237-LeaguesVI.bin` (trio), `replays/community/bosses/tob/OSRS-ToB-3299-rev234-GridMaster.bin`
(five duo rooms). Hard mode, 6 rooms: `replays/bosses/tob/OSRS-TOB-HM.bin`, `OSRS-TOB-HMT2.bin` (5-man),
`OSRS-HMT 1 Wipe 1 Clear.bin` and `OSRS-hmt kev.bin` (the same two trio raids from two clients). `OSRS-ToB-1764-*` and
`OSRS-ToB-845-*` hold no Nylocas room. Wiki: Nylocas Vasilias oldid 15366394, Nylocas Ischyros oldid 15359977,
Theatre of Blood/Strategies oldid 15429530 (The Nylocas, Waves overview, Nylocas Vasilias), Theatre of
Blood/Strategies/Nylocas oldid 15376146, Support (Theatre of Blood) oldid 15201834. "N/M" = held on N of M occurrences.
The transcripts show other players only as facing and projectile targets, so hits are counted on the recorder.
Code: `src/content/nylocas/` (`data.ts` holds every number below).

## 0. Ids [CACHE]
| kind | id | use |
|---|---|---|
| npc | 8342 / 8343 / 8344 | small incoming Ischyros (melee) / Toxobolos (ranged) / Hagios (magic); size 1, level 162 |
| npc | 8345 / 8346 / 8347 | big incoming, size 2, level 260 |
| npc | 8348-8350 / 8351-8353 | the same, aggressive ("fighting") forms |
| npc | 8354 | Nylocas Vasilias drop-in form (no Attack op); 8355 melee / 8356 magic / 8357 ranged forms, size 4, level 800 |
| npc | 8358 | pillar health-bar npc, size 3, invisible model 21832; the pillar itself is loc 32862 "Support" (3x3) |
| seq | stand / walk: melee 8002 / 8003, ranged 7993 / 7997, magic 7988 / 7987 | |
| seq | pillar swings 8004 / 8001 / 7990 (melee / ranged / magic); attacks at players 8004 / 7999 / 7989 | |
| seq | deaths 8005 / 7998 / 7991, detonation 8006 / 8000 / 7992, drop-in 8075 | |
| spot | death 1562 / 1563 / 1564, detonation 1565 / 1566 / 1567, shielded 1558 | |
| spot | small magic 1381, big magic 1609, boss magic 1610; small ranged 1559, big ranged 1560 (sizemid), boss ranged 1561 (size2) [REC 35 / 27 / 36 shots] | |
| sound | 3980 death, at the tile, range 5 | |
Hard mode: nylos 10791-10802, boss 10807-10810, pillar 10811 (cache hp 150), Nylocas Prinkipas 10803-10806.
Entry mode: boss 10786-10789, pillar 10790.

## 1. Room
- Region 13122. The floor is cache plane 1 with the bridge flag; transcripts show it as plane 0 (same x / y). The sim
  draws plane 1 and puts every actor there.
- Pillar south-west tiles NW (3289,4253), NE (3300,4253), SW (3289,4242), SE (3300,4242), each 3x3 [REC]. No player or
  nylo stood on a pillar tile (0 of 2,786 recorded player steps): the sim blocks them.
- Lanes (map settings bit 1, closed to players): west y 4248-4249 x 3280..3289, east y 4248-4249 x 3302..3311, south
  x 3295-3296 y 4233..4242. Room floor x 3290..3301 y 4245..4252, plus x 3289..3302 on y 4243-4244 and 4253-4254.
- Spawn tiles (south-west) [REC]: small WN (3281,4249), WS (3281,4248), SW (3295,4233), SE (3296,4233), ES (3310,4248),
  EN (3310,4249); big W (3281,4248), S (3295,4233), E (3309,4248) (wave 30's east big used (3310,4248); the sim uses
  (3309,4248)).

## 2. Waves
### 2.1 Timing
- 31 waves. Wave 1 at the pillars' appearance + 7 [REC 7/7].
- Gap to the next wave when nothing stalls, the shortest over the 7 normal rooms: 4 4 4 4 16 4 12 4 12 8 8 8 8 8 8 4 12
  8 12 16 8 12 8 8 8 4 8 4 4 4 [REC]. Every recorded gap is that plus a multiple of 4.
- Cap [W]: a due wave waits, re-checking every 4 ticks, while 12 nylos are up (waves 1-20) or 24 (waves 21-31). The
  count includes dying ones until they are removed. Checked on the recordings: 185 of 210 wave slots fit exactly,
  the rest are within one nylo (the sim counts at the start of the tick).
- Hard mode keeps the same 31 compositions (6/6 rooms) and adds Nylocas Prinkipas at waves 10, 20 and 30 [W]
  (the sim does not model Hard mode).

### 2.2 Composition [REC]
Every nylo's lane, size, first style, style changes and target pillar are fixed: the 7 normal rooms agree on 179 of
186 wave entries' pillar (the rest are a lane's second-nearest pillar) and on every style. `WAVES` in `data.ts` is the
majority table. Three pillars are inferred (never seen reached): wave 2 ES -> NE, 6 SW -> SW, 8 ES -> NE.
- Flashers (waves 16-31, wiki "Flashes"): style changes at spawn + 5 and + 7, and one more at + 26 if still alive
  (the + 26 style is the same per entry in every room that shows it). The sim uses the recorded + 26 style where one
  was seen, else none.
- Aggressive nylos (wiki "aggro"): they become the fighting id at spawn + 9..11 [REC] (the sim: on reaching the
  lane end, + 10) and go for the players instead of a pillar.

## 3. Nylos
### 3.1 Stats
- Hitpoints by party 1..5: small 8 / 8 / 8 / 9 / 11, big 16 / 16 / 16 / 19 / 22 [REC 2, 3, 4 players: the most damage
  any one took; W 5 players: 11 / 22; solo UNVERIFIED]. Hard mode the same [REC].
- Levels [W, CACHE]: small attack 200 / defence 1 / strength 160 / ranged 200 / magic 1, big 250 / 20 / 230 / 250 /
  20; no defence bonuses [W]. Max hit small 17, big 24 [W]. Attack speed 3 [REC: 3,891 of 3,896 pillar swing gaps
  are 3; 225 of 298 player attack gaps are 3, the rest walk first].
- Each is hurt only by its own style [W]. A hit of another style does nothing and the attacker can no longer hurt
  that nylo [W]; the sim shows map anim 1558 on the first such hit (its trigger is UNVERIFIED).

### 3.2 Movement
A lane nylo moves 1 tile a tick from spawn + 1 for 9 tiles to the lane end: west x 3290, east x 3301, south y 4242
[REC]. OSRS-TOB-1 t882: the EN melee is at (3301,4249) at + 9 and steps to (3300,4250) at + 10. In the room it walks
to the side of its pillar (the sim: the nearest open tile touching it, `stepToward`). Nylos overlap one another
(677 shared tiles in 19,675 nylo positions): the sim sets `blocksNpcs: false`.

### 3.3 Pillar swings and aggression
- Beside its pillar it swings every 3 ticks with its style's pillar seq; each swing takes 1 pillar hitpoint (4.).
- Aggressive ones attack the players [REC projectiles]: magic small 1381 / big 1609 start 25, end 25 + 10 x tiles,
  heights 50 -> 64, angle 24, progress 24; ranged small 1559 / big 1560 start 39, end 39 + 10 x tiles, heights 32 ->
  64, angle 16, progress 48; melee 8004 hits the same tick. Tiles count from the nylo's footprint (a big one's shots
  fit the footprint distance, not its south-west tile, in every matched shot). Ranged and magic land 1 tick after the
  cast [REC: every matched hit on the recorder, 142]. Recorded from 1 to 3 tiles away; the sim attacks from up to 3.
- Protect from Magic does not stop their magic [REC: on the recorder 24 of 73 prayed magic hits did damage, max 8;
  unprayed 8 of 27, max 7]. No prayed ranged hit is recorded: the sim keeps Protect from Missiles blocking it
  (UNVERIFIED).
- Recorded hits on the recorder (prayer mostly on): small magic 0-5, big magic 0-14, small ranged 0-14.

### 3.4 Death, split, self-destruct
- Small: removed 2 ticks after the killing hit with its death map anim (1562-1564) and sound 3980 at its tile [REC].
- Big: death seq on the kill, removed 5 ticks later; two smalls of random styles appear then on its south-west tile
  and the tile north-east of it [REC 12/12, styles random]. They walk to the nearest pillar (UNVERIFIED).
- Self-destruct 52 ticks after the spawn [REC 107/117 detonations] with map anim 1565-1567; the two smalls of a big
  keep the big's clock (both recorded split detonations happened at the parent's spawn + 52) [REC 2/2]. Wiki max
  18 small, 21 big. Who it hits is UNVERIFIED: the sim hits a player within 1 tile of its footprint.

## 4. Pillars
- Hitpoints: no hitsplats, only a 0-100 health bar. Swings per 1% of the bar: duo 2.85-2.97 (5 rooms), trio 2.36,
  4-man 1.9, hard 5-man 1.56 [REC]. With 1 per swing: duo 290, trio 236, 4-man 190; 5-man the cache's 130 (hard 150 in
  the cache, 156 measured). Solo UNVERIFIED (the sim uses 290).
- At 0 it collapses: falling rocks on everyone, up to 50 [W]; the roll is UNVERIFIED (0-50 typeless). All four down
  kills the team [W]. No pillar fell in the 8 rooms checked.

## 5. Nylocas Vasilias
- Drop-in: the spawning form (8354) appears 16-18 ticks after the last nylo is removed [REC 7/7; sim 17] on
  (3294,4247) with seq 8075; 2 ticks later the melee form [REC 7/7].
- Hitpoints by party: duo and trio 1875 (7 kills, summed hits minus heals), 4-man 2187, 5-man 2500 [REC; W 2500]; solo
  UNVERIFIED (1875). Levels [W, CACHE]: attack 400, strength 350, defence 50, ranged 350, magic 50; no defence
  bonuses; 15% fire weakness [W] (not modelled). Poison and venom immune [W].
- Form change every 10 ticks from the melee form + 9, always to one of the other two [REC 111 changes in 11 kills],
  random between them (UNVERIFIED: no pattern seen). Only its style hurts it [W]; any other style's damage heals it
  and hits the attacker for the same [W]. Recorded heals: hitsplat type 6 on the boss.
- Attacks every 4 ticks in its form's style at a party member [REC: facing changes every tick; the choice is
  UNVERIFIED, the sim picks at random each attack]: first 1 tick after the melee form appears (10/13), after a form
  change 3 ticks later, or 2 when a hit lands on the boss on the change tick [REC 13 kills: a hit that tick 76 of 86 at
  +2, none 42 of 47 at +3], then 4 later; 2 attacks per form.
- The melee form walks to its target until it stands beside it [REC: steps in 4 of 7 recordings, e.g.
  replays/bosses/tob/OSRS-TOB-HM.bin t1235 / t1237, and on its first tick in 5 duo rooms of OSRS-ToB-3299]; the
  ranged and magic forms shoot from where they stand (one step in 13 kills, off a player under it).
- Magic: projectile 1610 from the boss's centre tile (south-west + 2), start 25, end 25 + 10 a tile counted from that
  tile, heights 50 -> 64; ranged: 1561, start 39, end + 10 a tile [REC: 123 of 125 ranged shots, 2 are 20 longer; e.g. OSRS-TOB-1 t1239
  (3296,4249) -> (3296,4251) end 45]. The hit lands floor(end / 30) ticks after the seq, at least 1 [REC: end 45-59 at
  +1 in 35 of 35, end 69 at +2 in 1 of 1]: 3+ tiles out for ranged, 4+ for magic it is +2. Melee lands the same tick.
- Max 70 off prayer [W]. Protect from Melee blocks melee [REC 6/6 zero, hard mode]; through the right prayer ranged and magic
  still hit up to 17 [W] (recorded 0-14 magic, 0-11 ranged).
- Death: its form's death seq on the killing tick (8005 recorded), removed 5 ticks later [REC].
- Hard mode [W, not modelled]: the ranged attack hits everyone within 2 tiles of the target; the magic one bounces to
  every other player (capped 75).

## 6. Options and practice
Party (Solo .. 5-man, default Trio): nylo, pillar and boss hitpoints and the teammate count. Your role (Melee /
Ranged / Magic): the nylos you are meant to kill. Practice: wave 1, wave 16 (flashers), wave 21 (cap 24), the boss.

## 7. The sim's model of the team (UNVERIFIED)
One player; the others are virtual. Their styles: the two you do not play, a lone teammate covers both, more than two
add one style each in turn. With "Teammates attack" on, every 2 ticks each hits the nearest nylo of its style in the
room for 0-14, and every 4 ticks the boss for 0-50 in any form (teams switch gear, wiki Strategies). The boss's
ranged and magic attacks at them are drawn to fixed tiles round it. A 5-man run in the sim reaches the boss about 340
ticks in (recorded rooms: 330-370).

## 8. UNVERIFIED list
- Solo hitpoints (nylos, pillars, boss); the wiki's removal of one south spawn in solo raids is not modelled.
- The +26 style of flashers never seen alive at +26; three inferred pillar targets (2.2).
- Path in the room (naive steps to the nearest tile beside the pillar); the split smalls' pillar.
- Self-destruct reach (1 tile) and roll (0 to the wiki max); pillar collapse roll (0-50).
- The wrong-style shield map anim on nylos; the boss's choice between the two other forms; its target choice (random
  per attack); Protect from Missiles against nylo ranged.
- Aggressive nylo attack range (3); the virtual team (7.).

## 9. Needs from the engine
None that change how the fight plays. Nice to have: a way to show the pillars' health bars without hitsplats (the
sim sets their hp with `setNpcHp`).

## 10. Tests
`src/content/nylocas/nylocas.test.ts` pins: the start (pillars, party hp, closed lanes); wave 1 at + 7 from its
lanes; the 31 natural gaps; stalls in 4-tick steps; the lane walk and the + 10 aggression (OSRS-TOB-1 t892); wave 16
flashes at + 5 / + 7; pillar swings every 3 at 1 hp; the self-destruct at + 52; the small's removal at + 2 and the
big's split at + 5; the wrong-style lockout; the boss drop-in, the + 17 after the last nylo, form changes every 10 and
the attack offsets (+3, +2 with a hit on the change tick), the centre-tile flights and floor(end / 30) hit delay, the
melee form's walk, prayer rules, the reflect and heal, the death; the aggressive nylos' big ranged 1560 and magic
through prayer; a 5-man room to the kill; a death with Invincible
off; the asset manifest holding every emitted id.
