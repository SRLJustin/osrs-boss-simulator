# The Dagon'hai

The Fractured Archive's Dagon'hai trio: the Dagon'hai Elder and two Dagon'hai Monks round a ritual cauldron. In the raid
it is the fourth room, the alternative to Xarth (order: Archive Guardian, Bork or Ezekiel, Dreadnoth or Moia, Xarth or
the Dagon'hai, Ocellus). Fought solo here. Code: `src/content/dagonhai/` (`data.ts` numbers, `fight.ts`, `index.ts`,
`dagonhai.test.ts`); export `dagonhaiEncounter`, id `dagonhai`. Every mechanic a player meets is in; the open numbers
are listed in 9.

Sources, tagged in `data.ts`:
- C: the cache (OpenRS2 `DEFAULT_CACHE_ID`): npcs 16643-16651, seqs, spotanims, map square 63,87 (region 16215).
- W: the OSRS wiki, Dagon'hai Elder (oldid 15419413, with its "Changes" table), Dagon'hai Monk (oldid 15419412), Imp
  (The Dagon'hai) (oldid 15417239), The Fractured Archive/Strategies (section "The Dagon'hai").
- D: `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Dagonhai-Ocellus.bin`, the only recording of the
  room: one kill by 4 raiders, transcript ticks t1145 (room built) to t1466 ("Challenge complete"). "Challenge started:
  The Dagon'hai." prints on t1162 = S; offsets are "S+n". The recorder was never the Elder's target, so no Elder hit
  on the player is in it, and other raiders' hitsplats are not in the transcript (only the recorder's player
  update is decoded), so his damage cannot be read from it.
- Search: every transcript under `replays/_transcripts/` was grepped for the npc ids 16643 / 16645 / 16647 and the
  names "Dagon'hai" / `tfa_dagonhai`; this is the only recording holding the room (the other TFA runs took Xarth).

A value none of them gives is marked UNVERIFIED. Where the recording and the wiki disagree, the recording wins.

## 1. Room

- Region 16215, plane 0; D's tiles are the template's (the room is copied unrotated).
- Every raider, npc and effect tile of D lies in x 4052..4075, y 5585..5613 (the round floor).
- The recorder teleports in on (4069,5599) (D t1164); the sim starts the player there and the fight on tick 1.

## 2. Npcs and stats

| npc | id | size | seqs (C stand / walk) |
|---|---|---|---|
| Dagon'hai Elder | 16643, unshielded 16644 | 2 (scale 160) | 14581 / 14587, unshielded 14584 / 14590 |
| Dagon'hai Monk (staff) | 16645, unshielded 16646 | 2 (scale 136) | 14582 / 14588, unshielded 14585 / 14591 |
| Dagon'hai Monk (tome) | 16647, unshielded 16648 | 2 | 14583 / 14589, unshielded 14586 / 14592 |
| Cauldron | 16649 | 3 | 14656 |
| Imp | 16650 | 1 | 13841 / 13844, attack 14529, death 14530 |
| Demonic rift | 16651 | 1 (scale 64) | 9355 |

- The trio (W infobox, C the same levels): combat 427, levels 1 / 1 / 100 defence / 290 magic / 260 ranged, attack +250
  magic / +180 ranged, defence +50 melee / +100 magic / +80 ranged, poison and venom immune. W lists speed 6; D's
  Elder attacks every 5 (3).
- One shield pool of 640 (W infobox hitpoints, C 640) for all three; D's 4-raider pool was 1200 (six refill splats of
  1200). The sim gives each mage 641 hp and holds it at pool + 1, so no hit kills one while shielded.
- The cauldron is the HUD npc (D t1165: varp 1683 = 16649, varbit 6099 1000). The sim's boss bar is the cauldron on 100
  (= 1000), -20 a depletion (D 6099 1000 / 800 / 600 / 400 / 200 / 0; splat 20 each time); the ritual charge is the
  second bar (D varbit 16570, 0 / 25 / 50, max 100).
- Imp (C): combat 168, levels 250 attack / 195 strength / 50 defence / 125 magic / 66 ranged, 44 hp (D: all 16 imps
  took exactly 44).

## 3. The start and the Elder

- D t1145: the three are added at Elder (4057,5599), Monk 1 (4058,5600), Monk 2 (4058,5598), facing west, footprints
  overlapping; the cauldron at (4064,5598). On S the cauldron crawls to (4063,5599); on S+1 the Elder says "We have
  company!" and the three walk: the Elder to (4061,5599) (there S+4), the Monks to their first desks.
- Lines: Monk 2 "Yes, Master!" S+9, Monk 1 "Ritual time!" S+10, the Elder "Search for the books, I'll handle this
  interruption." with his first attack S+5 (D t1167).
- Attacks every 5 ticks (24 of 29 gaps in D), ranged (seq 14593, spot 4070, projectile 4071) or magic (seq 14597, spot
  4073, water surge projectile 1459), at random; projectile 60 -> 150 cycles, heights 188 -> 124, progress 80 (31 of
  31). W: max 30 magic, 27 ranged, both prayable. The hit lands as the projectile does (150 cycles = 5 ticks on);
  impact spots 4072 (cache name "hitanim ... ranged") and 1460 (water surge impact).
- None while he channels or is stunned. After a channel he attacks again at the later of its start + 24 and the
  tick after the stun ends: channels t1232 / 1282 / 1332 / 1383 (broken t1245 / 1291 / 1343 / 1393) -> attacks t1257
  / 1306 / 1356 / 1407 (4 of 5; the t1182 channel's next attack, t1210, came 4 ticks later than the rule).

## 4. Channels (D)

- The Elder channels at S+20, then 50 ticks after his last channel began: t1182, 1232, 1282, 1332, 1383, 1434. Never
  on the tick after an attack (due t1382, attack t1381 -> t1383; due t1433, attack t1432 -> t1434), and ahead of an
  attack due on the same tick (t1182: no attack at 1177 + 5).
- The Monks channel every 50 from S+45, Monk 2 first: t1207 (Monk 2), 1257 (1), 1307 (2), 1357 (1), 1407 (2).
- Line per element (W, D): fire "I'll feed the flames!", water "I'll guide the flow!", air "I'll focus the winds!",
  earth "I'll strengthen the bond!". Seq charge idle 14607 / 14612 / 14617 (Elder / Monk 1 / Monk 2), spot per element
  and mage 4079-4101 (idle; the end spot is idle + 1, D 4093 -> 4094).
- Seen: Elder water x4 and fire x2, Monk 1 earth x2, Monk 2 earth x1 and air x2. Which elements each can use beyond
  those is UNVERIFIED.
- W: a spell of the same element breaks it (D: 10 of the 11 channels were broken): seq 14611 / 14616 / 14621, "Argh!",
  stunned 11 ticks with stun spot 3993 (height 150 Elder, 124 Monks) on the break and every 2 ticks after (6 sends, 9
  of 9 full stuns). W: +15% damage taken while stunned (12 ticks per W).
- W (Elder "Changes", 11 November 2026; Strategies "Elemental Channel"): the counter-spell deals the player's max hit
  when it hits, and +75 magic attack guarantees the hit. The sim: a spell of the channel's element fires with max hit,
  and never misses at +75 magic attack or more; a splash breaks nothing.
- The channel spot is sent once with its loop flag (D t1383 4081 `loop=true`): the sim loops it for the channel's 18
  ticks and stops it on the break or the end.
- The one finished channel (Monk 1 t1257 -> t1275) took 18 ticks: seq 14614, end spot, "Ever closer to ultimate
  power!", earth surge 1462 to the cauldron (0 -> 30 cycles), ritual +25.

## 5. Tomes (D)

- "What have we here?" (seq 14623 / 14631) at S+33, then every 50, Monk 1 first, alternating: t1195, 1245, 1295,
  1345, 1395, 1445. The throw 3 ticks later (god line, throw seq and spot), the launch 4 after that. The gods cycle
  Zamorak, Bandos, Saradomin (6 throws; W: always that order). D says "Zamorak fuels us!" (W writes "Zamorak empowers
  us!").
- At the throw the path is marked: map anims 4127 (N) .. 4134 (NW) by the direction from the Monk to the cauldron, on
  the tiles within 0.8 of the line from the Monk's south-west tile to the cauldron's centre (74 of the 78 marked tiles
  of the 6 throws; one band tile was left unmarked).
- At the launch a player on the marks blocks it: the Monk says "Curse you!" (5 of 5; none on the one unblocked book),
  the book (4113 / 4114 / 4115, 0 -> 30 cycles, 160 -> 140) flies to the blocker, its impact spot 30 cycles on; the
  effect lands the next tick. Unblocked it flies into the cauldron (end height 50) and charges the ritual 25.
- The Monk walks to its other desk 8 ticks after the throw (4 of 5; one +7). Desks: Monk 1 (4065,5606) facing 1024
  and (4073,5599) facing 1536; Monk 2 (4070,5593) facing 1792 and (4058,5595) facing 256. At a desk it plays the
  reading seq 14622 / 14630 (D sends it every tick; the sim replays it every 3 ticks, its length).
- Zamorak blocked (D t1203): "You have been set alight!", spot 4149, 24 damage (W up to 30; the sim 20-30), burn
  splats of 3 every 4 ticks from +4, 5 hits (t1207-t1223; the engine's burn, 3 stacks for 20 ticks). Fireballs 4144:
  per raider their tile and a neighbour landing +3 (90 cycles), one tile within 3 of them landing +4 (120) and one +5
  (150) (D: 4 raiders, 8 + 3 + 4 tiles; W "a 7x7 AoE centred around the blocker, with one on the tile they were stood
  on"), heights 140 -> 0, slope 45; marks 4145 / 4146 / 4147 at once, hit spot 4149 and area sound 9206 (range 3) as
  each lands. Fireball damage UNVERIFIED (10-20; every recorded fireball was dodged). Unblocked (W "the
  aforementioned effect will apply to the entire team"): the same hit, burn and fireballs, flown from the cauldron.
- Saradomin blocked (D t1303): spot 4069, the blocker healed 17 (W up to 20). Strikes over x 4059..4071, y 5593..5605:
  28 damage tiles (telegraph 4063, lightning 4068 at 121-126 cycles) landing +4, 6 heal tiles (4065, lightning 4069
  at 150-156) landing +5; a player on a heal tile got 24 twice (D t1308) and no prayer (W says prayer too; D's prayer
  kept draining 16 -> 15). Damage strikes 15-25 UNVERIFIED. Unblocked (W): the team healed up to 55 (the sim 45-55)
  plus the strikes; cauldron seq 14659 and spot 4150 by cache name.
- Bandos blocked (D t1252, another raider): a ring of map anims 4156 + (dx + dy) mod 4 out to 8 tiles, ring d at 30 x d
  cycles, the tick after the launch. W: up to 55 to the blocker, the ring hits the others. Unblocked (D t1402): cauldron
  seq 14661 and spot 4155 at delay 30, the ring from the cauldron 2 ticks after the launch, 28 on the recorder four
  tiles out (W "~25-30"; the sim 25-30).

## 6. The cauldron (D)

- Corners clockwise from the north-west: (4063,5599), (4066,5599), (4066,5597), (4063,5597) (south-west tiles). It
  starts its next move 3 ticks after each book launch or finished channel and crawls one tile every 2 ticks (6 of 6
  moves: t1205-1209, 1255-1257, 1278-1282, 1305-1307, 1355-1359, 1405-1407).
- W: running into it shoves the player away for up to 9. The sim slides the player (an exact move over 30 cycles) 2
  tiles from its centre, away from it; tile and slide UNVERIFIED (no shove in D).

## 7. Depletions, rifts and imps (D)

- The pool at 0 (t1205, 1250, 1307, 1374): refilled the same tick, heal spot 84 (height 120) on the three, one of them
  says "The power of Zamorak protects us!", the cauldron loses 20%, and rifts open at the next corner clockwise: NE
  (4070,5607) (4068,5608), SE (4074,5596) (4073,5594), SW (4060,5592) (4062,5590), NW (4057,5603) (4056,5600)
  (4055,5601). W: the first corner is NE or SE; three rifts on the 4th depletion (D the same); two corners at once in
  teams of 5+. The third tile of NE, SE and SW is UNVERIFIED. W says the 4th depletion's rifts give two imps each; D's
  (4055,5601) rift gave three (t1382 / 1385 / 1388), so the sim keeps three.
- Imps come out at +8, +11, +14 from each open rift (t1374 rift: t1382 / 1385 / 1388), one tile from it toward
  (4065,5599) (8 of 8), area sound 314 (range 10). 11 of 16 said "For the masters!" or "Chaos reign!".
- A player within 1 tile closes a rift in 4 ticks at 3 prayer a tick; it is removed 2 ticks after closing (t1219,
  t1221).
- Imps attack every 4 ticks (seq 14529), the first the tick after they come out; 0-3 a hit through Protect from Melee
  (23 hits on the recorder). W: up to 20 unprayed (UNVERIFIED in D: two unprayed hits were 0 and 1). W infobox: attack
  +150 melee, +1 ranged, +0 magic, every defence +0, demon, water weakness 50%. Death seq 14530 and spot 3736,
  removed 5 ticks later (16 of 16).
- W: players always deal their max hit on imps. D: 8 of the recorder's hits on imps were max-hit splats (kind 43, 39
  and 26) and other raiders' hits repeat one value each (35 x4, 32 x2). The sim: every player attack on an imp hits
  for its max.
- An imp kill: "Demonic energy surges into you, filling you with power!" and spot 4162 on the killer; "The demonic
  energy fades..." 17 ticks after the last kill (t1233 -> t1250, t1328 -> t1346). W: the next attack on a mage deals
  33% more, added to the stun's 15%; one buff per kill, one spent per attack.

## 8. The explosion and the end (D)

- The fifth depletion (t1451): the cauldron plays 14657 with spots 4143 and 4161 (delay 25), fades from the next tick
  and is removed t1454. The three turn into their unshielded forms with 7 hp, heal spot 84, the Elder says "You
  incompetent fools!", the Monks "AAARRGGH!"; a stun spot on the Elder the tick after. D's Monk 2 died on the
  explosion itself; the sim leaves all three for the player (W: "all three will only have 7 Hitpoints").
- Deaths: seq 14652 / 14653 / 14654 (Monk 2 with spot 4163), each removed 6 ticks later; "Challenge complete" 6 ticks
  after the last death seq (t1460 -> t1466). The sim wins then.
- Ritual at 100 (W, never seen; a fail state after four missed interrupts): the three "gain a set amount of health"
  and attack everyone with surges through prayer. The sim: every mage two hits of 20-30 every 5 ticks through prayer,
  seqs 14597 / 14599 / 14601 with spots 4073 / 4074 / 4075 (numbers UNVERIFIED; the health gain is not modelled).

## 9. UNVERIFIED

Each would be settled by a solo recording of the room (the one kill is a 4-raider team whose recorder the Elder
never targeted).
- Solo numbers: the 640 pool is the infobox's (D's 4 raiders had 1200). Team scaling of the pool, rifts and fireballs.
- The Elder's damage on the player (W max 30 / 27 used): needs a recording where he targets the recorder.
- The t1182 channel's late attack (+4 over the rule, a depletion fell in it); elements beyond those seen; the trio
  walking through each other.
- Damage floors: Zamorak tome 20, unblocked Saradomin heal 45; fireball (10-20) and damage strike (15-25) damage, no
  recorded hit. The shove tile and slide. The ritual-complete volley and its health gain.
- The imp's unprayed max (W 20; D's two unprayed hits were 0 and 1).

## 10. Needs from the engine

- Npc hitsplat kinds (the cyan shield splats 18 / 19 / 44 on the trio, the cauldron's 11 / 17 splats); the sim shows
  plain damage splats and no splat for a ritual charge. Looks only.
