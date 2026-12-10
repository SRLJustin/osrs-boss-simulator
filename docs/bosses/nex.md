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
  attackable; her first action, Choke, +25. Attacks on +22..+24 get "Nex is immune to your attacks!" and do nothing
  [R6-R8 43 messages, all on those ticks; first damage +27].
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
- Every heal splat on her comes with sound 5281 (range 9) on her centre [R7 168 of 184].
- Blood barrage heals her 1.15x the damage, floored [R6 33 of 33: 13 -> 14, 12 -> 13, 14 -> 16, 9 -> 10]. Ice barrage:
  half the damage off prayer, a 15-tick freeze without Protect from Magic [W]. Zaros magic: 5 prayer off on a hit [W].
- Mages [R]: Fumus smoke barrage 390 (launch 51, heights 172 -> 124, slope 16, progress 64, end 46 + 10 per tile, at
  least 60) and Glacies ice barrage 368 (heights 172 -> 0) land floor((end + 14) / 30) ticks later; Umbra (impact 383)
  and Cruor (impact 377) send no projectile, impact delay 60, hit 2 ticks after the cast. Cast sounds 183 / 178 / 106 /
  171. Glacies freezes 6 ticks even through Protect from Magic [W].

## 5. Specials

| Special | Say | Recorded | Next action |
|---|---|---|---|
| Choke | Let the virus flow through you! | seq 9188, sound 5211; +1 "You become surrounded by smoke clouds!", coughs +2 / +5 / +8 (spotanim 1103 height 160, the player's sound 5213, Prayer and Ranged -4 each [R7 t123, t525, t901, t1260]), +11 "The smoke clouds around you dissipate." [R6-R8 44] | +4 |
| Smoke Dash | There is... / NO ESCAPE! (+5) | seq 9178 (delay 80); +2 she faces the bridge; +5 she jumps to that bridge's end (SW 10 tiles from the centre) facing back in (east end 512, west 1536, north 0, south 1024); +6 exact move back to (2924, 5202) over 60 cycles [R6-R8 37]. The bridge is random, not the player's: E 13, S 9, N 8, W 7 with the player on the west bridge in most | +12 |
| Shadow Smash | Fear the shadow! | seq 9186; Shadow loc 42942 (1x1) under the player; +4 it goes, map anim 383 and sound 5220 on its tile, and a player who started +4 on it takes the hit with "Nex's shadow consumes you!" [R6-R8 39; 5 hits 33-41, all on the loc's tile] | +8 |
| Embrace Darkness | Embrace darkness! | seq 9182, sound 5240, "Darkness begins to surround Nex."; see 5.1 | +4 |
| Blood Sacrifice | I demand a blood sacrifice! | "marked ... RUN!", sound 5223; at +6 escaped when 7+ tiles from her footprint (edge to edge) where the player stood at the end of +5 [27 of 27]; else at +6 seq 9188, sound 5182, projectile 2002 (her flight, heights 50 -> 40), impact 2003 at its end and the hit hitTicks(end) later [R6 t297 end 106 -> +10, t2117 96 -> +9, t3679 60 -> +8], healing her 1.5x [R6 24 -> 36, 30 -> 45] | +7 escaped, +10 hit [13 of 13] |
| Blood Siphon | A siphon will solve this! | seq 9183, spotanim 2015; one reaver (spotanim 2017, sound 4497 on its tile [40 of 43]) attacking from +1 every 5 ticks; see 5.2 | +10 |
| Containment | Contain this! | seq 9186; +5 stalagmites 42943 on the 5x5 ring round her, sound 5199, "Nex's icicles spike you to the spot!" and prayers off for a player in the ring; +6 the hit [6 of 6, 33-49]; +15 they go and the caught player's first step is +15..+17 [6 of 6] [R6-R8 47] | +7 |
| Ice Prison | Die now, in a prison of ice! | seq 9188, projectile 2006 (heights 30 -> 20), sound 5244; when it lands (+2..+5 by distance) stalagmites 42944 on the 8 tiles round the player, "trapped in an ice prison", "can't use protection prayers"; 8 ticks later they shatter, 9 ticks later the hit [R6-R8 38 traps: trap +2 -> +10 / +11, trap +5 -> +13 / +14] | +8 |

### 5.1 Embrace Darkness

From +1 a charge goes up 1 each tick the player starts within 2 tiles (Chebyshev) of her centre and down 1 otherwise,
held to 0..9. Reaching 8 the first time prints "The darkness starts to engulf you!" with no hit that tick; after that
every tick at 8 or more hits 9-17 through prayer. It ends at +31 with "The darkness recedes." (13 of 37), or on the tick
Umbra dies (23 of the other 24, the last on the next phase's say); her next special (+24) does not end it. Every engulf and darkness splat in R6 t250, t2062,
t4402, R7 t223, t3545, R8 t1180 fits (R7 t3545: in from +8, out two ticks at +15 / +16, engulfed +19).

### 5.2 Blood Siphon

Player hits that land +2..+9 heal her instead [R6-R8 43 siphons: 0 damage and 36 heal splats on +2..+6, 7 damage and 11
heals on +7..+9, 3 of those damage after the reaver died, damage again from +10; +0 / +1 mostly damage], and only while
the reaver lives [R7 t1444, R8 t1271: reaver gone by +4, damage on +7 / +8]. The reaver appears on a random tile, its
centre 0.5..9.5 tiles from hers [43 of 43], not next to the player (0..19 tiles from them); a dead one goes +3 with
sound 5206 [R7 t4039, R8 t1271]. A reaver still alive at the next siphon is consumed [R7 t1444, t4039, t5798, t7147]:
projectile 2009 (cycles 30 -> 90, heights 50 -> 190, slope 5) to her and sound 5237 (delay 30) on the say, death seq 9192
and sound 5206 at +2, its hp (150 in all four) healed at +3, gone +5.

## 6. Zaros curses and wrath

- Soul split (11280) from her first Zaros attack (+4..7), deflect melee (11281) four attacks later, none (11278) four
  after that, repeating [W; R6 16-tick steps, 37 of 37]; each change with sound 5214 (range 15) on her centre [R7 39].
- Soul split: each of her hits that lands sends projectile 2009 from the player (cycles 0 -> 60, heights 120 -> 190) and
  heals her the damage the tick after [R6-R8 131 projectiles; 6 -> 7, 7 -> 8, 11 -> 12, 13 -> 15].
- Wrath [R6-R8 36]: at 0 hp "Taste my wrath!" and form 11282; +1 death seq 9184; +4 the cloud 2013 on her centre, sounds
  5236 (delay 60) / 5241 (delay 90), bolts 2012 (cycles 0 -> d, slope 32, heights 0) with a small cloud 2014 at delay d on
  the 8 tiles 3 out (SW 4, S 8, SE 12, W 16, E 20, NW 24, N 28, NE 32) and clouds alone (delay 36) on the 4 diagonals 2
  out, only on floor tiles; +7 she is gone and a player within 3 tiles of her centre takes the hit [25 of 25 hits at
  distance 2 and 3, 26-43; none of 11 at 4 or more].

## 7. Options and practice

Start phase (Smoke default; a later phase starts with the earlier mages gone and her hp at the previous threshold),
Intro (the 21-tick mage calls, on by default). Practice: a jump to each phase, "Special attack next", "Heal Nex".
Presets: Twisted bow / masori (the wiki's ranged setup) and Osmumten's fang / torva with a zaryte crossbow swap.

## 8. UNVERIFIED

- Smoke Dash: the hit on everyone in the 3-wide strip from the end to the centre on the +6 tick (no recorded hit; the
  solo player was never in the strip), and the odds of each bridge (uniform here; recorded E 13, S 9, N 8, W 7).
- Choke: the 4 Ranged per cough is recorded but not modelled (no stat drain in the encounter API); the spread is not.
- Drag ("Nex draws you in...", one recorded case, W 1/4 or 1/8 chance within 6 tiles) is not modelled.
- Shadow shots: 60 at melee range and 5 less per tile of edge distance, at least 10 (W: "more damage the closer").
- Ice Prison: protection prayers off for 5 ticks, so Protect from Missiles can halve the shatter (W); Containment's
  prayer lock length (kept through its hit).
- Deflect melee: melee does her no damage and a tenth comes back (two recorded "deflects your damage back" messages).
- Soul split's heal = the damage (the boosted recorder's splats read 1-2 under each heal).
- Blood Siphon: the reaver tile (uniform within 9 tiles of her centre here) and the exact window edges (+2..+9 by the
  landing tick; the game may decide it on the attack tick).
- Nex's movement: she runs 2 tiles a tick at a player out of range or line of sight; the "not in combat for 8 ticks,
  she flies ahead" and the dash out from under a player (W) are not modelled; with the player under her she waits.
- Blood Sacrifice's prayer drain (a third, W) and its 50 max (the infobox says 80; recorded hits 24-34 settle neither).
- The Zaros turmoil leech (projectile 2010 from her, -2 to five stats after some of her landed melee hits; W 1/4) is not
  modelled (no stat drain).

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
- A player-side poison for Fumus / smoke barrage (her smoke shots poison too: "You have been poisoned!" in R7 t144,
  t3897), and a player stat drain for the virus (-4 Ranged a cough) and the turmoil leech (-2 Attack, Strength,
  Defence, Ranged, Magic).
- The darkness screen brightness: the game sets it each tick from the distance to her centre (20 per tile, 50..200,
  255 when it recedes) [R7 t223..t254].
