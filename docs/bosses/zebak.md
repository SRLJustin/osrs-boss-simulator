# Zebak (Tombs of Amascut, Path of Crondis)

Module `src/content/zebak/` (`data.ts` numbers, `fight.ts` the fight, `index.ts` setup, `zebak.test.ts` pins).
Tags: [CACHE] cache defs, [W] OSRS wiki (Zebak oldid 15398327, Tombs of Amascut oldid 15430027, Tombs of
Amascut/Strategies oldid 15427250), [REC] `replays/bosses/toa/OSRS-ZebakLVL2-1` (path 2), `-ZebakLVL4-1` (path 4,
four kills), `-TOA-LEFT-JUSTIN` / `-TOA-RIGHT-JUSTIN` (one path 0 duo kill seen by each player),
`replays/community/bosses/toa/OSRS-ToA-581-rev227-LeaguesV` (three kills), `-ToA-844-rev234-GridMaster`,
`-ToA-3429-rev235-GridMaster`, `-ToA-3431-rev235-GridMaster`; `-ZebakLVL2-2` is a rev 242 file whose npc updates do
not decode. UNVERIFIED = no source at hand confirms it. Ticks called T below are the recorded animation tick of a
special; the sim starts it on his attack slot, the tick before (T - 1), so its offsets are one more.

## 1. Room and ids

- Map square 15700 (61, 84), plane 0 for collision and actors, plane 1 drawn too (the bridge column). Local tile
  (x, y) = world (3904 + x, 5376 + y). Head npc 11730 at local (14, 28), 9x9, facing east [REC: 3918,5404,0]; tail
  11731 at (5, 27) [REC]. The challenge teleports the player to (37, 32) [REC: 3941,5408 in LVL2-1 t200,
  LVL4-1 t3508, ToA-581 t1238].
- The floor is the platform columns 22..38, rows 22..42 minus the tiles the map blocks [cache collision dump of the
  region]. The water lanes are rows 45 (north) and 20 (south); the Rock steps are columns 29-30 (north) and 30-31
  (south) [CACHE loc 45509, "Climb-up"; columns from the same sources as the code comments].
- Npcs [CACHE]: jug 11735 (5 hp, ops Push / Pull / Hit), boulder 11737 (150 hp), wave 11738 (bloody 11739 not drawn),
  blood cloud 11742 (2x2, 25 hp) / 11743 (1x1, 30 hp). Acid pool locs 45570-45576 have no collision.
- Seqs: head idle 9618, melee 9620 / 9622 enraged, spit 9624 / 9626 enraged, roar 9628, wave tail 9630, death 9634;
  tail copies 9619..9635; boulder crumble 7717 [REC]. The enraged spit 9626 / 9627 with pots 2177 / 2179 comes only
  when his enraged attack speed is 3 or less (path 2 and up); at path 0 he enrages to 4 ticks and keeps 9624 with
  2176 / 2178 [REC: LVL2-1, LVL4-1 and ToA-581 9626 on every enraged spit; TOA-LEFT/RIGHT 9624 on all of them].

## 2. Stats [CACHE, W]

Level 371; hp 580, attack 250, strength 140, defence 70, ranged 120, magic 100; aggressive +160 melee, +220 ranged,
+215 magic; defence stab 160 / slash 160 / crush 260 / magic 200 / ranged 110. Defence drains to 50 at most. Max hits
38 melee, 16 ranged and 16 magic. Attack speed 7 (4 enraged). Poison and venom immune: not set (the sim's
`npcstats.ts` has no row for his id; an engine-side change).

Raid scaling [W Tombs of Amascut, Invocations]: every 5 raid levels +2% hitpoints, defence, accuracy and damage;
damage stops at +150% (raid level 375). Path level: first level +8%, each further +5% on hitpoints and damage; every
two path levels his attacks are a tick faster (7 -> 6 -> 5; enraged 4 -> 3 -> 2) and the wave gap one column
narrower (3 -> 2 -> 1) [W]. Solo hitpoints round to a multiple of 10 (UNVERIFIED; 580 at raid 0 matches the wiki).

Invocations [W]: Quiet Prayers +20, Not Just a Head +15, Arterial Spray +10, Blood Thinners +5 (both need Not Just a
Head), Upset Stomach +15 (acid spread 5x5, jug water 3x3 instead of 3x3 and 5x5).

## 3. Auto attacks

- First attack 10 ticks after the challenge starts [REC: +10 in all 14 recorded kills], then every `period` ticks
  [REC: LVL2-1 6, LVL4-1 5, TOA-LEFT/RIGHT 7; enraged 3 / 2 / 4]. The first is 1 in 2 magic; each later one changes
  style with 1 in 3, else keeps it [REC: 169 switches in 455 back-to-back spits, 37%]. Melee instead when the player
  stands on the column beside his body (one recorded melee in all files: LVL4-1 t3518).
- Spit [REC: 1006 spits]: the pot leaves the mouth (local (21, 32), 200 high) 60 cycles after the animation (30 with
  9626) for the burst tile (29, 32), 700 high, slope 30; it bursts at 120 cycles (90 at attack speed 5: path 4 and
  up) with 2185 / 2186 at 750 on a helper npc 11744 at (26, 29); the piece (2187 ranged, 2181 magic; 700 -> 90,
  slope 127) lands 90 (60) cycles later, and the impact graphic 1103 / 131 at height 90 is sent with the burst, timed
  to the arrival, prayed or not. Hitsplat 8 ticks after the animation (6 at path 4 and up); the prayer is read the
  tick before it [REC: 65 hits blocked with the prayer already off on the hitsplat tick, one hit with it off a tick
  earlier; none turned on only on the hitsplat tick]. Ranged pieces also come as 2188 in later LVL4-1 kills; the sim
  draws 2187 (which the game picks is unsettled).
- Melee lands one tick on, only if the player is still in the two columns beside him; Protect from Melee takes it to
  a quarter and fails half of them; Quiet Prayers leaves 10% of a blocked ranged or magic hit (all UNVERIFIED, [W]
  says "reduced accuracy and damage" and "10% less effective").
- 50% of his melee hits start a bleed: 14 ticks, 2-10 damage on every tick the player moves (UNVERIFIED, [W] gives
  no numbers).

## 4. Specials

He queues one at 85, 70, 55 and 40% hitpoints, alternating Great Roar and Tidal Waves, the first at random
(UNVERIFIED). A queued one is dropped at the enrage (below 25%) and no more start.

- Throw: the special takes his attack slot and is animated (9624, tail idle) the tick after [REC: 34 specials, the
  animation one tick more than his period after the last spit]. The throws leave 30 cycles into T + 1 (250 high,
  slope 35) with the throw sound; jugs and acid land on T + 6 at every path [REC: all 34 specials, path 0 included],
  boulders on T + 4..T + 6 (the sim lands all on T + 5). A blood spell cast with the special delays all of it a tick.
- Layouts: five jugs at fixed tiles for the waves [REC LVL2-1 ticks 259 / 359, all five match]; the Great Roar uses
  three first and two second variants (UNVERIFIED: our recordings show other jugs and boulders on their roars).
- Acid: standing on a pool = a poison splat the tick after, every tick [REC LVL4-1 t3716-3718: a pool lands under
  the player, splats on t3717 and t3718]; 6-9 scaled by the raid (UNVERIFIED: recorded splats 7-43 across raid and
  path levels). A spreading pool spreads to each neighbour with 60% (UNVERIFIED). A broken jug sends a droplet 2193 to
  every tile of its square (10..20 cycles) and the pools there go the tick after, each with a 95 [REC LVL2-1 t318,
  t334-335]; a jug off the platform splashes with 68 and area sound 5869 [REC LVL2-1 t290]. A passing crest clears a
  pool after 1-3 crests (UNVERIFIED).
- Jugs: Push / Pull rolls the jug 8 tiles at most, one a tick from the tick after [REC: LVL2-1 t309, LVL4-1 t5535 /
  t5735, toa-left-alex t2037, toa-right-alex t2362 roll 8 and stop; shorter rolls end on a boulder or the edge].
- Great Roar: roar animation (9628 + 9629, seven synths [REC LVL2-1 t329]) on T + 33 at attack speed 7, T + 31 at 6,
  T + 29 at 5, 5 ticks earlier for the second roar [REC: 21 roars]. He keeps attacking through the windup from T + 10
  (the wiki's "four of Zebak's attacks"), holds from the tick before the roar and attacks again 11 ticks after it
  [REC: every recorded roar]. Dust (4089 and a pulse synth) on the roar's 3rd, 5th and 7th tick, damage on the 4th,
  6th and 8th: jugs break on the first, boulders take 50 each, crumble (7717) on the 9th and are gone with 2191 on the
  12th [REC]. 50 damage to a player not within 3 tiles east of a boulder on its row (UNVERIFIED: no recorded player
  stood in the open).
- Tidal Waves: tail animation T + 5, rockfall on T + 7 (2195 now and 68 at 200 cycles on every third shore column,
  dust 2174 at (4, 30) and (4, 34), the three surge synths 5852 at 200 / 530 / 920), crests on T + 14, 21 and 28
  [REC LVL2-1: crests 267 / 274 / 281 from T 253], over on T + 53. He attacks from T + 15 at his speed, and the third
  crest sets his next attack to T + 32 whatever his speed [REC: 13 Tidal Waves at speeds 5, 6, 7]. The first crest
  runs north from row 21, the second south from row 43. A crest is the columns 19..39 less the gap (3, 2 or 1 wide,
  start column 23..33 UNVERIFIED at the top). It moves a row a tick for 24 ticks. A player in its three rows, outside
  the gap, whose last step was also in them, takes 6-10 scaled and is thrown 3 rows on (UNVERIFIED: the one recorded
  hit, LVL2-1 t386, moved the player 3 rows on and 2 columns aside), into the water past the edge. Jugs on the crest
  row are pushed a row.
- Water: he walks, cannot attack, takes a bite every 4 ticks (8-20, Protect from Melee leaves 40%; UNVERIFIED) until
  he stands on the Rock steps' column, then he is back on the platform a tick later.

## 5. Blood magic (Not Just a Head)

Every 6th attack (8th once enraged), cast with it: the hands 377 at (21, 34) and (20, 30) on the cast tick, the
spell 3 ticks later [REC: LVL2-1 (all four invocations), TOA-LEFT/RIGHT, ToA-581]. The first cast is on the 6th
attack slot in LVL2-1 and TOA-LEFT/RIGHT; later casts do not fit a plain count of attacks or ticks (cadence
UNVERIFIED). Two barrages, then clouds, in turn [REC: 4 of 6 kills follow it; ToA-581's first kill opens on
clouds, its second goes barrage, clouds, barrage]. Barrage: graphic 377 and sound 102 on the player, hitsplat the
tick after [REC: 12 of 12], magic, always hits, Protect from Magic blocks it (every recorded one was prayed),
scaled 8-11 [W 8-11], heals him 2x the damage (3x with Arterial Spray) [W Strategies: 2x; the invocation text says
about 66%: conflict, UNVERIFIED]. Clouds: one (three with Blood Thinners) on columns 28-30, rows 24-26 or 38-40 [REC];
lose 2 hp a tick from their 4th, play their death 3 ticks after the last and are gone 3 later [REC LVL2-1 t397-421];
follow the player from their 3rd tick, on contact hit 1-3 scaled and heal themselves half (UNVERIFIED).

## 6. Not modelled (engine gaps and omissions)

- Push and Pull come through the weapon-attack path: the swing lands as the push, a ranged or magic weapon pushes from
  range (the game walks next to the jug). Needs custom npc ops with an approach range.
- The wave skip (running back through a crest the tick it steps onto your row), the player's swim stance and walking
  pace in the water (seqs 773 / 772, no run), crocodiles in the water, blood trails and Bloody Waves, the knock-back
  of the Great Roar, the enrage roar and form change.