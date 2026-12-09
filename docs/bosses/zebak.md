# Zebak (Tombs of Amascut, Path of Crondis)

Module `src/content/zebak/` (`data.ts` numbers, `fight.ts` the fight, `index.ts` setup, `zebak.test.ts` pins).
Tags: [CACHE] cache defs, [W] OSRS wiki (Zebak oldid 15398327, Tombs of Amascut oldid 15430027, Tombs of
Amascut/Strategies oldid 15427250), [REC] `replays/bosses/toa/OSRS-ZebakLVL2-1`, `-ZebakLVL4-1`, `-ZebakLVL2-2`,
UNVERIFIED = no source at hand confirms it.

## 1. Room and ids

- Map square 15700 (61, 84), plane 0 for collision and actors, plane 1 drawn too (the bridge column). Local tile
  (x, y) = world (3904 + x, 5376 + y). Head npc 11730 at local (14, 28), 9x9, facing east [REC: 3918,5404,0]; tail
  11731 at (5, 27) [REC]. Player starts at (29, 32).
- The floor is the platform columns 22..38, rows 22..42 minus the tiles the map blocks [cache collision dump of the
  region]. The water lanes are rows 45 (north) and 20 (south); the Rock steps are columns 29-30 (north) and 30-31
  (south) [CACHE loc 45509, "Climb-up"; columns from the same sources as the code comments].
- Npcs [CACHE]: jug 11735 (5 hp, ops Push / Pull / Hit), boulder 11737 (150 hp), wave 11738 (bloody 11739 not drawn),
  blood cloud 11742 (2x2, 25 hp) / 11743 (1x1, 30 hp). Acid pool locs 45570-45576 have no collision.
- Seqs: head idle 9618, melee 9620 / 9622 enraged, spit 9624 / 9626 enraged, roar 9628, wave tail 9630, death 9634;
  tail copies 9619..9635. Spit animation of the enraged form is 9626 on path 2 [REC LVL2-1]; the path 0 enraged spit
  may use 9624 (UNVERIFIED).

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

- First attack on tick 4, then every `period` ticks [REC: LVL2-1 spits at 210, 216, 222, ... = 6; LVL4-1 5; enraged
  LVL2 3, LVL4 2]. 1 in 2 magic, else ranged; melee instead when the player stands on the column beside his body.
- Ranged and magic are prayed at impact, 8 ticks after the animation (5 on path 4 and up) (UNVERIFIED: the hitsplat
  tick is not read off a hitsplat row; the sound delays 120 / 210 cycles are [REC]). The pot flight (leaves at 60
  cycles, bursts at 120 over local (29, 32), the piece lands at 210; fast spit 56 / 85 / 142) is UNVERIFIED in its
  heights and slopes.
- Melee lands one tick on, only if the player is still in the two columns beside him; Protect from Melee takes it to
  a quarter and fails half of them; Quiet Prayers leaves 10% of a blocked ranged or magic hit (all UNVERIFIED, [W]
  says "reduced accuracy and damage" and "10% less effective").
- 50% of his melee hits start a bleed: 14 ticks, 2-10 damage on every tick the player moves (UNVERIFIED, [W] gives
  no numbers).

## 4. Specials

He queues one at 85, 70, 55 and 40% hitpoints, alternating Great Roar and Tidal Waves, the first at random
(UNVERIFIED). A queued one is dropped at the enrage (below 25%) and no more start.

- Throw: the spit is animated a tick after the special starts, and 30 cycles in [REC LVL2-1: start 252, animation
  253]. Boulders land after 6 ticks, jugs and acid after 7 on path 2 and up (6 below; UNVERIFIED) [REC LVL2-1 jugs
  259, LVL4-1 jugs 3657]. A blood spell cast with the special delays all of it a tick.
- Layouts: five jugs at fixed tiles for the waves [REC LVL2-1 ticks 259 / 359, all five match]; the Great Roar uses
  three first and two second variants (UNVERIFIED: our recordings show other jugs and boulders on their roars).
- Acid: stepped on = a poison hit every tick, 6-9 scaled by the raid (UNVERIFIED), a spreading pool spreads to each
  neighbour with 60% (UNVERIFIED). A jug's water clears its area; a passing crest clears a pool after 1-3 crests
  (UNVERIFIED).
- Great Roar: roar animation 31 ticks after the start on path 2 (29 on path 4, 34 on path 0 UNVERIFIED; 5 less for
  the second) [REC]; 50 damage on its 4th, 6th and 8th tick unless the player stands within 3 tiles east of a boulder
  on its row; jugs break, boulders take 50 each; over on the 11th (all UNVERIFIED beyond the roar animation [REC]).
- Tidal Waves: tail animation 6 ticks after the start, boulders on 8, crests on 15, 22 and 29 [REC LVL2-1: crests
  267 / 274 / 281 from 252], over on 54. The first crest runs north from row 21, the second south from row 43. A
  crest is the columns 19..39 less the gap (3, 2 or 1 wide, start column 23..33 UNVERIFIED at the top). It moves a
  row a tick for 24 ticks. A player in its three rows, outside the gap, whose last step was also in them, takes 6-10
  scaled and is thrown 3 rows on (3 UNVERIFIED), into the water past the edge. Jugs on the crest row are pushed a row.
- Water: he walks, cannot attack, takes a bite every 4 ticks (8-20, Protect from Melee leaves 40%; UNVERIFIED) until
  he stands on the Rock steps' column, then he is back on the platform a tick later.

## 5. Blood magic (Not Just a Head)

Every 6th attack (8th once enraged), cast with it and landing 3 ticks later: first blood clouds, then two blood
barrages in turn (cadence UNVERIFIED). Barrage: magic, always hits, Protect from Magic blocks it, scaled 8-11 [W 8-11],
heals him 2x the damage (3x with Arterial Spray) [W Strategies: 2x; the invocation text says about 66%: conflict,
UNVERIFIED]. Clouds: one (three with Blood Thinners) on columns 28-30, rows 24-26 or 38-40 [REC LVL4-1 cloud spawn];
follow the player from their 3rd tick, lose 2 hp a tick from the 4th, on contact hit 1-3 scaled and heal themselves
half (estimates, UNVERIFIED).

## 6. Not modelled (engine gaps and omissions)

- Push and Pull come through the weapon-attack path: the swing lands as the push, a ranged or magic weapon pushes from
  range (the game walks next to the jug). Needs custom npc ops with an approach range.
- The wave skip (running back through a crest the tick it steps onto your row), the player's swim stance and walking
  pace in the water (seqs 773 / 772, no run), crocodiles in the water, blood trails and Bloody Waves, the knock-back
  of the Great Roar, the enrage roar and form change.
- No assist overlays beyond the engine's prayer helper.
