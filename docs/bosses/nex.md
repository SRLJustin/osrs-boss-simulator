# Nex

The Ancient Prison under the God Wars Dungeon. Code: `src/content/nex/` (`data.ts` numbers, `fight.ts`,
`nex.test.ts`). One player; the fight is built solo and what grows with the team is listed under 9.

Sources:
- [R6] `replays/community/bosses/gwd/OSRS-Nex-806-rev234-GridMaster.bin`: 12 solo kills on a Grid Master world (the
  player is boosted, so kill length and player damage are not comparable; Nex's actions and timings are).
- [R7] / [R8] the `-807` / `-808` recordings of the same player: 15 + 11 kills, part of them with a second player.
- `replays/community/misc/OSRS-NexFfa-*` (5 files) hold no kill seen from inside the chamber; not used.
- The wiki: Nex oldid 15395228, Nex/Strategies 15429987, Fumus 15365819, Umbra 15365825, Cruor 15365818, Glacies
  15365820, Blood Reaver 15423769. The cache (OpenRS2 `DEFAULT_CACHE_ID`): npc, seq, spotanim and loc defs, map square
  45,81.

Ticks "+n" count from the say or seq that starts an action; "of N" counts recorded cases.

## 1. Chamber

- Region 11601 (45 << 8 | 81), plane 0. The floor is a ring round four pits with a 3-wide cross of bridges, x
  2913..2938, y 5190..5216; bridges x 2924..2926 and y 5202..5204 [cache collision]. The player enters through the
  barrier at (2909, 5202) and stands on (2914, 5203) when she appears [R6 kill 1].
- Nex's SW tile (2924, 5202), the centre of the cross, facing west [R every kill]. Mages on the corners [R]: Fumus
  (2913, 5215), Umbra (2937, 5215), Cruor (2937, 5191), Glacies (2913, 5191), facing 1792 / 256 / 768 / 1280.

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Nex | 11278 | 3 | 1001 | 3400 | 315 / 200 / 260 / 350 / 230 | 4 | 33 magic, 60 ranged, 27 melee |
| Fumus, Umbra, Cruor, Glacies | 11283-11286 | 1 | 285 | 500 | 1 / 1 / 200 / 1 / 200 | 5 | 29 magic |
| Blood Reaver (Nex's) | 11294 | 2 | 161 | 150 | 1 / 1 / 100 / 1 / 190 | 5 | 20 magic |

Levels from the cache = the wiki. Nex's forms [cache]: 11279 spawning (no Attack op), 11278, 11280 soul split, 11281
deflect melee, 11282 dying; one stand 9177 and walk 9175. Nex's bonuses [W]: attack +200 melee, +100 magic, +150
ranged; defence +40 stab, +140 slash, +35 crush, +300 magic, ranged +190 / +190 / +150 (light / standard / heavy). Mage
defences [W]: each +150 magic and one weak style: Fumus stab +25, Umbra ranged +25, Cruor slash +25, Glacies crush +25.
Specials' max hits [W infobox]: Smoke Dash 50, Shadow Smash 50, Containment 60, Ice Prison 75; Blood Sacrifice 50 (the
Strategies page; the infobox says 80); wrath 50.

Seqs [cache, all on framemap 1980; R ids]: stand 9177, walk 9175, dash 9178, turmoil 9179, melee 9180, blast 9182 (spawn
and Embrace Darkness), siphon 9183, death 9184, smash 9186 (Shadow Smash and Containment), spin 9187, casts 9189 / 9188.
Mages: human stand 808, cast 1979, death 836. Reaver: stand 9195, walk 9193, attack 9194, death 9192.

## 3. Intro and phases

- Intro [R6 12 of 12, R7 / R8 the same]: "AT LAST!" +0 (seq 9182, sound 5303); "Fumus!" +5, "Umbra!" +9, "Cruor!" +13,
  "Glacies!" +17, each mage appearing that tick (seq 1979, spotanim 409, sound 198, a leech projectile 2010 to Nex)
  while Nex faces it and casts 9189 / 9188 in turn; "Fill my soul with smoke!" +21, when she becomes 11278 and
  attackable; her first action, Choke, +25.
- Phases: smoke, shadow, blood, ice, Zaros. Each starts with its say ("Darken my shadow!", "Flood my lungs with blood!",
  "Infuse me with the power of ice!", "NOW, THE POWER OF ZAROS!") and, for the first four, the phase's mage casting the
  leech at her; the first action is +4 [R6-R8 113 of 148 phase starts; 5-10 in most of the rest].
- Thresholds [W; R6 headbars 96 / 72 / 48 / 24 of 120 on the call tick]: at 2720 / 2040 / 1360 / 680 hp she says "<mage>,
  don't fail me!" and that mage becomes attackable and casts at the player from +3, every 5 ticks [R6 kill 1].
  Before that a mage takes no damage ("Fumus is currently immune to your attacks." [R]).
- Below the threshold she takes up to 170 more and is then immune until the mage dies [W changes "up to 170 extra
  damage"; R6-R8 "Nex is immune to your attacks!" at headbar 90 / 66-69 / 42-45 / 18-21 of 120].
- The mage dies (seq 836), the next phase's say is the tick after [R6 12 of 12 per mage], the mage is removed 2 ticks
  after its death [R6].
- Zaros: with the say, seq 9179, spotanim 2016 and a 500 heal [R6 hitsplat 500, headbar 22 -> 40; W].

## 4. Attacks

- One action every 4 ticks [W; R6]. A special is every sixth action: special, five attacks, special [R6 every phase of
  12 kills]. Each phase's two specials alternate; smoke always opens with Choke, the others with either [R6].
- In melee range she swings (seq 9180, crush, the hit on the swing tick); otherwise the phase's spell: smoke 1997 (seq
  9189), shadow 1999 ranged (9189), blood 2000 (9188), ice 2004 (9188), Zaros 2007 (9189) [R].
- Flight [R 1297 projectiles at the player]: launch 46, slope 5, progress 84; end = 36 + 10 per tile of Chebyshev
  distance from her centre tile, at least 60. The hit is floor((end + 14) / 30) ticks after the cast (60 / 66 -> 2,
  76..96 -> 3, 106..126 -> 4, 136 / 146 -> 5); the Zaros spell lands one tick later (60 -> 3, 136 -> 6). Heights: smoke
  100 -> 96, shadow 140 -> 130, blood 50 -> 40, ice 60 -> 50, Zaros 100 -> 96.
- Sounds [R sound_area]: smoke 5256, shadow 5200, blood 5302, ice 171, Zaros 5285 (range 15).
- Through prayer [W Strategies]: melee keeps 20% (34% in the Zaros phase), magic 50% (34% in the blood phase), the
  shadow phase's ranged 50%.
- Blood barrage heals her 1.15x the damage, floored [R6 33 of 33: 13 -> 14, 12 -> 13, 14 -> 16, 9 -> 10]. Ice barrage:
  half the damage off prayer, a 15-tick freeze without Protect from Magic [W]. Zaros magic: 5 prayer off on a hit [W].
- Mages [R]: Fumus smoke barrage 390 (launch 51, heights 172 -> 124, slope 16, progress 64, end 46 + 10 per tile, at
  least 60) and Glacies ice barrage 368 (heights 172 -> 0) land floor((end + 14) / 30) ticks later; Umbra (impact 383)
  and Cruor (impact 377) send no projectile, impact delay 60, hit 2 ticks after the cast. Cast sounds 183 / 178 / 106 /
  171. Glacies freezes 6 ticks even through Protect from Magic [W].

## 5. Specials

| Special | Say | Recorded | Next action |
|---|---|---|---|
| Choke | Let the virus flow through you! | seq 9188, sound 5211; +1 "You become surrounded by smoke clouds!", coughs +2 / +5 / +8, +11 "The smoke clouds around you dissipate." [R6-R8 44] | +4 |
| Smoke Dash | There is... / NO ESCAPE! (+5) | seq 9178 (delay 80); +2 she faces the bridge; +6 exact move: set at that bridge's end (SW 10 tiles from the centre) and sliding back to (2924, 5202) over 60 cycles [R6-R8 37] | +12 |
| Shadow Smash | Fear the shadow! | seq 9186; Shadow loc 42942 (1x1) under the player; +4 it goes, map anim 383 and sound 5220 on its tile [R6-R8 39] | +8 |
| Embrace Darkness | Embrace darkness! | seq 9182, sound 5240; 4 ticks in her melee range, then "The darkness starts to engulf you!" and a hit every tick there (9-23) [R6 t2062, t2886, t4402] | +4 |
| Blood Sacrifice | I demand a blood sacrifice! | "marked ... RUN!", sound 5223; at +6 escaped when 7+ tiles from her footprint (edge to edge) where the player stood at the end of +5 [27 of 27], else seq 9188, sound 5182, impact 2003 (delay 106) and the hit +10, healing her 1.5x [R6 24 -> 36, 30 -> 45] | +7 |
| Blood Siphon | A siphon will solve this! | seq 9183, spotanim 2015, sound 4497; one reaver (spotanim 2017) 3 tiles south of her SW tile, attacking from +1 every 5 ticks; her damage taken shows as heals [R6-R8 43] | +10 |
| Containment | Contain this! | seq 9186; +5 stalagmites 42943 on the 5x5 ring round her, sound 5199; +15 they go [R6-R8 47] | +7 |
| Ice Prison | Die now, in a prison of ice! | seq 9188, projectile 2006 (heights 30 -> 20), sound 5244; +2 stalagmites 42944 on the 8 tiles round the player, "trapped in an ice prison", "can't use protection prayers"; +10 they shatter, +11 the hit (62, 17) [R6-R8 46] | +8 |

## 6. Zaros curses and wrath

- Soul split (11280) from her first Zaros attack (+4..7), deflect melee (11281) four attacks later, none (11278) four
  after that, repeating [W; R6 16-tick steps, 37 of 37].
- Soul split heals her 7-8 per damaging hit [R6 5 hits of 12-57], with the projectile 2009 from the player.
- Wrath [R6-R8 36]: at 0 hp "Taste my wrath!" and form 11282; +1 death seq 9184; +4 the cloud 2013 on her centre, small
  clouds 2014 round it, sounds 5236 (delay 60) / 5241 (delay 90); +7 she is gone and a player within 2 tiles of her
  centre takes the hit [R6-R8 10 hits 27-43, all at distance 2; none at 3 or more].

## 7. Options and practice

Start phase (Smoke default; a later phase starts with the earlier mages gone and her hp at the previous threshold),
Intro (the 21-tick mage calls, on by default). Practice: a jump to each phase, "Special attack next", "Heal Nex".
Presets: Twisted bow / masori (the wiki's ranged setup) and Osmumten's fang / torva with a zaryte crossbow swap.

## 8. UNVERIFIED

- Smoke Dash: which bridge (kept to the one the player stands on, else the nearest end) and the hit on everyone in the
  3-wide strip from the end to the centre on the +6 tick (no recorded hit; the solo player always stepped aside).
- Shadow Smash: the hit on a player still on the shadow at +4 and its size (the loc is 1x1; no recorded hit).
- Embrace Darkness: how long it lasts (kept until her next special), that the hits ignore prayer, the reset on leaving.
- Choke: 2 prayer per cough (W: "two prayer points"); the stat drain and the spread are not modelled.
- Drag ("Nex draws you in...", one recorded case, W 1/4 or 1/8 chance within 6 tiles) is not modelled.
- Shadow shots: 60 at melee range and 5 less per tile of edge distance, at least 10 (W: "more damage the closer").
- Ice Prison: protection prayers off for 5 ticks, so Protect from Missiles can halve the shatter (W); Containment's hit
  tick (+5) and its prayer lock.
- Deflect melee: melee does her no damage and a tenth comes back (two recorded "deflects your damage back" messages).
- The soul split heal rule (7-8 recorded whatever the damage).
- Nex's movement: she runs 2 tiles a tick at a player out of range or line of sight; the "not in combat for 8 ticks,
  she flies ahead" and the dash out from under a player (W) are not modelled; with the player under her she waits.
- Blood Sacrifice's prayer drain (a third, W) and its 50 max (the infobox says 80).

Team scaling (all UNVERIFIED, the fight is solo): the reaver count (one solo and duo [R6-R8 43 of 43], up to eight with
team size [W]), Nex's retargeting and the "lowest defence roll" pick for Choke and Blood Sacrifice [W], the virus
spreading between players, the 3x3 splash of her blood barrage, Nex's hp (3400 solo [R6 headbars]).

## 9. Needs from the engine

- Attacking a loc: the Ice Prison stalagmites (42944, op "Attack") can be broken with stab / crush in game [W]; the sim
  has no loc attack, so the prison always shatters.
- Curse headicons (soul split, deflect melee, wrath): `setNpcOverhead` has only the standard prayers; her forms carry
  the change but no icon is drawn.
- A screen darkening for Embrace Darkness (the client darkens the scene the closer the player is to her) and a player
  overhead text for the virus "*Cough*".
- A player-side poison for Fumus / smoke barrage and the virus stat drain.
