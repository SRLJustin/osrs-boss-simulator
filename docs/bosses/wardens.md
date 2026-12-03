# Wardens P3 and P4 (Tombs of Amascut), measured

Scope: the last two stages of the Wardens fight, so the sim can run P3 alone,
P4 alone, or P3 then P4 as live does. Notation: `S` = the tick the P3 warden is added (`npc_add 11762/11761`, the
tick everyone is teleported in), `A` = a slam's animation tick, `C` = the charge tick (seq 9682), `E` = the enrage
tick (seq 9684), `+n` = n ticks later. Tiles are template coordinates (region 15696, plane 1); `dx`/`dy` are
relative to the warden's SW tile (3934,5152) unless written `dx'`/`dy'` (relative to the slam origin 3936,5157).
Projectile / mapanim delays are client cycles (30 per tick). Tags: [REC] replay index (queried
2026-11-01), [WIKI page oldid], [CACHE] gameval names (runelite-api 1.13.4), [HELPER] what the helper overlays
draw. "n/N" = held on n of N cases. UNVERIFIED = not measured.

## 0. Which stages are P3 and P4

The fight is split into four phases:

| phase | in game |
|---|---|
| P1 | obelisk charging both wardens (UFOs, charged shots) |
| P2 | the powered warden + its core |
| **P3** | **the final warden before its enrage: floor slams, energy siphons (skulls), phantoms** |
| **P4** | **the same warden enraged at 5%: red lightning, floor collapse, faster phantoms** |

The helper overlays give P3 a safe-column marker for the slams and P4 lightning and floor-collapse markers; the
enrage animation 9684 ends the slams. P12 is region 15184 and P34 is region 15696. No reading is ambiguous: P3 and
P4 are one NPC (11762 or 11761) in one room, split by the enrage.

- "P3 has an overlay to show where to stand" = the slam safe column: three 1-wide columns are drawn in front of the
  warden, the safe one in its own colour, the others in a warning colour (section 5.6).
- "P4 ground attacks" = the lightning shadows (3-tick ground markers, three rotating colours) and
  the floor collapse rows, plus the phantoms' ground hazards that carry on from P3
  (Ba-Ba's boulders, Kephri's bombs).
- Prayers in both: the warden itself never uses a prayable attack in P3/P4 (slams, lightning, collapse and the
  siphon shockwave are typeless, [WIKI ToA/Strategies 15387698] "dealing typeless damage"); every prayer comes from
  the phantoms' projectiles (Zebak / Akkha, section 7).

## 1. Sources

| rq file | recording (`replays/...`) | world, rev | warden | raid level, party | slam cadence | P3 fights |
|---|---|---|---|---|---|---|
| 149 | `replays/bosses/toa/OSRS-toa-right-alex.bin` (+ `.ndjson`) | official, 239 | Tumeken | 340, duo | 3 | 1 (kill) |
| 157 | `replays/bosses/toa/OSRS-TOA-RIGHT-JUSTIN.bin` (+ `.ndjson`) | official, 239 | Tumeken | same raid as 149 | 3 | same fight |
| 159 | `replays/bosses/toa/OSRS-toa-left-alex.bin` (+ `.ndjson`) | official, 239 | Elidinis | 340, duo | 3 | 1 (wipe in P4) |
| 162 | `replays/bosses/toa/OSRS-TOA-LEFT-JUSTIN.bin` (+ `.ndjson`) | official, 239 | Elidinis | same raid as 159 | 3 | same fight |
| 214 | `replays/community/bosses/toa/OSRS-ToA-14-rev223.bin` | official, 223 | Tumeken | 0, solo | 6/7 | 1 |
| 205 | `replays/community/bosses/OSRS-Araxxor-3280-rev234-GridMaster.bin` | Grid Master, 234 | Tumeken | 0, solo | 7 | 1 |
| 392 | `replays/community/bosses/toa/OSRS-ToA-844-rev234-GridMaster.bin` | Grid Master, 234 | Tumeken | 750, solo | 7 | 1 |
| 620 | `replays/community/bosses/toa/OSRS-ToA-3431-rev235-GridMaster.bin` | Grid Master, 235 | Elidinis | 500, solo | 7 | 1 (died in P4) |
| 632 | `replays/community/bosses/toa/OSRS-ToA-3429-rev235-GridMaster.bin` | Grid Master, 235 | Elidinis | 500, solo | 7 | 1 |
| 52 | `replays/community/bosses/toa/OSRS-ToA-1852-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 520-530, duo/trio/6 | 4 | 7 |
| 61 | `replays/community/bosses/toa/OSRS-ToA-1757-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 515-555, solo | 5 | 3 |
| 62 | `replays/community/bosses/OSRS-Muspah-1762-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 500, solo | 5 | 1 |
| 77 | `replays/community/quests/OSRS-Contact-101-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 0/300/500/700, solo | 7/5 | 4 |
| 91 | `replays/community/bosses/tob/OSRS-ToB-554-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 300-305, solo | 4 | 3 |
| 92 | `replays/community/bosses/tob/OSRS-ToB-553-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 150/310, solo | 7/5/3 | 3 |
| 95 | `replays/community/bosses/toa/OSRS-ToA-1759-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 530, trio | 4 | 4 |
| 96 | `replays/community/bosses/OSRS-Scurrius-1845-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 520, 5 | 4 | 1 |
| 117 | `replays/community/bosses/toa/OSRS-ToA-1753-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 530, duo/trio | 3/4 | 3 |
| 121 | `replays/community/bosses/toa/OSRS-ToA-581-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 500, trio | 5 | 3 |
| 127 | `replays/community/bosses/tob/OSRS-ToB-1779-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 500, solo | 5 | 1 |
| 131 | `replays/community/bosses/toa/OSRS-ToA-1751-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 535, solo | 5 | 1 |
| 144 | `replays/community/bosses/toa/OSRS-ToA-1844-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 520, trio | 5 | 1 |
| 235 | `replays/community/bosses/toa/OSRS-ToA-1838-rev227-LeaguesV.bin` | Leagues V, 227 | Tumeken | 500, 8 | 4 | 1 |

- Coverage check: the index for every warden form (11746-11766), the siphons
  (11772/11773), the four phantoms (11774-11777) and Amascut (11767/11768) lands in exactly these 23 files;
  a fixed-string grep of all 2,890 `.txt`/`.ndjson` files over 100 kB for the gameval names, display names
  and ids found nothing outside them; every ToA `.bin` is transcribed (none failed). 45 P3 windows = 43 distinct fights (149/157 and 159/162 are one raid each, two recorders).
- Only 3 Elidinis fights (159/162, 620, 632); everything Elidinis-only (Akkha / Kephri phantoms) rests on them.
- Event worlds keep boss timing but boost players; several Leagues files show player hits of exactly 1 where the
  official ones show full damage (a Leagues relic, UNVERIFIED): damage below comes from official / Grid Master
  rows where possible.
- Raid level from varbit 14380 (`TOA_CLIENT_RAID_LEVEL`); party from the P3 base HP (section 2.2).
- Wiki: Tumeken's Warden oldid 15343238, Elidinis' Warden 15272445, Tombs of Amascut/Strategies 15387698, Tombs of
  Amascut 15386006 (all read 2026-11-01).

## 2. NPCs, stats and scaling

### 2.1 Ids [CACHE NpcID, REC]

| id | gameval | role |
|---|---|---|
| 11762 / 11761 | `TOA_WARDEN_TUMEKEN_PHASE3` / `TOA_WARDEN_ELIDINIS_PHASE3` | the P3/P4 warden, size 5, SW (3934,5152) in all 45 windows, never moves |
| 11764 / 11763 | `..._PHASE3_CHARGING` | xform during a siphon wave: C -> stagger/release (164/164 + 16/16) |
| 11760 / 11759 | `..._PHASE3_INACTIVE` | the restored warden still in the P2 room (seq 9664 wake + spot 2218) before the teleport |
| 11765 / 11766 | `TOA_WARDEN_P3_DEATH_TUMEKEN` / `_ELIDINIS` | death: 5 npcs at (3934, 5152/5147/5142/5137/5132), seqs 9691..9695 (`SPOTANIM_WARDENS01_DEATH02_OFFSET01..05`) |
| 11772 / 11773 | `WARDENS_P3_ORB_BLUE` / `_RED` | Energy Siphon, blue = live, red = reversed |
| 11774 / 11775 | `TOA_WARDENS_ZEBAK` / `_BABA` | Tumeken's phantoms, SW (3943,5153) / (3925,5153) |
| 11777 / 11776 | `TOA_WARDENS_AKKHA` / `_KEPHRI` | Elidinis' phantoms, SW (3943,5153) / (3925,5153) |
| 11767 -> 11768 | `TOA_AMASCUT_P3` -> `_ENRAGE` | the giant phantom behind the warden at (3932,5127); xform at E+9 |
| 11744 | `SPOTANIM_ZEBAK_RANGED01_NPC` | Zebak's rock split point (3938,5156), 3 ticks |
| loc 26209 | `INVISIBLE_TYPE8_BLOCKING` | added on the warden's 5x5 at S (8 files x 25 tiles) |

Phantom sizes and every npc's stand/walk seqs: read `assets.npc(id)` (UNVERIFIED here). The warden's idle in P3
is its def stand; it plays seq 9685 (`NPC_WARDENS_ENRAGED01`) every 2 ticks from E+2 and spot 2219
(`SPOTANIM_WARDENS01_IDLE05`) repeatedly [REC].

### 2.2 Stats [WIKI Tumeken's Warden 15343238 / Elidinis' Warden 15272445, "Damaged / Invulnerable / Enraged"]

- Hitpoints 880, Attack 150, Strength 150, Defence 150 (180 enraged), Magic 150, Ranged 150; combat 544; size 5x5;
  attack speed 8 (Tumeken) / 7 (Elidinis) in the infobox (slam speed, section 4.3); max hit 26.
- Aggressive bonuses: attack +0, strength +40, magic +230, magic damage +40, ranged +300, ranged strength +40.
- Defence: stab +40, slash +40, crush +20, magic +20, ranged +20/+20/+20; elemental weakness earth 50%; immune to
  poison, venom, cannons.
- Defence drain floor 120 (P3 from 150; P4 resets to 180 and drains to 120 again) [WIKI].
- The charging form takes damage in the recordings (474 damaging splats on 11764/11763) although the infobox calls
  it Invulnerable: the sim lets it be hit (UNVERIFIED whether some of those land the tick of the xform).

### 2.3 Raid level and party [WIKI Tombs of Amascut 15386006, REC]

- Npc hitpoints, defence (roll) and accuracy x (1 + RL/250); damage x min(2.5, 1 + RL/250).
- Party: +90% base hp for the 2nd and 3rd player, +60% each from the 4th.
- P3 base hp (varbit 6100 at S) = round(880 x (1 + RL/250) x party, nearest 10): 22 of 22 distinct values fit
  (880 RL0 solo, 1410 RL150, 1940 RL300, 2640 RL500, 3950 RL340 duo, 5220 RL530 duo, 7690 RL530 trio, 12470 RL520
  x6, 15310 RL500 x8, ...).
- Siphon hp: 1, +1 at 4 players, +1 per two more (6 -> 3, 8 -> 4) [WIKI].
- Blazing Tombs I and II add 200 raid levels each and nothing else here (14); the sim's raid level covers them.
- Sim setup (suggested): raid level (0-600, default 300) and party "Solo" only (a party changes the siphon layout
  and release timer, section 6, and makes the warden hp scale; teammates are not simulated).

## 3. Arena (region 15696, plane 1)

- Warden SW (3934,5152), centre (3936,5154), facing north; players stand north of it.
- Floor: rows y 5157..5165 (dy 5..13); row y spans x 3936 +- min(10, 4 + (y - 5157)): 3932..3940 at 5157,
  widening one tile a side per row, 3926..3946 from 5163. This trapezoid is exactly the union of the slam fans
  (section 4.2) and of every lightning tile (dx -8..12, dy 5..13 over 3,711 bolts) [REC].
- Entry: the player lands on one of (3935..3937, 5160..5162) at S [REC 8 of 8 files whose tele row is in template
  coords]. P2 death animation 9662 -> teleport 15 ticks later (`toa/warden/WardenP12.java:85-87`, 149: 2911 -> 2926).
- Load the map square for region 15696 at plane 1; Amascut (3932,5127) and the death npcs (down to 5132) are in it.

## 4. P3: the floor slams

### 4.1 Rotation [REC 825/825, 45/45]

- Seqs: 9674/9675 `NPC_WARDENS_ATTACKLEFT01/02` = west safe, 9676/9677 `ATTACKRIGHT01/02` = east safe, 9678/9679
  `ATTACKCENTER01/02` = centre safe.
- Always west, east, centre, west, ... (825/825 consecutive slams); the first slam of every fight is west safe
  (45/45) [WIKI agrees: "raise the floors to its right (east) first, then its left, and lastly slam both"].
- After a siphon wave: off Insanity the rotation restarts at west (123/123); on Insanity (cadence 3) it carries on
  with the slam the charge replaced (21/24; 3 restarted west).
- Set: the "01" seqs when the cadence is 5 or more, the "02" seqs at 4 or less (every slam of all 45 windows).

### 4.2 Tiles and timing [REC, 1,017 slams, one pattern per seq]

Each slam sends one mapanim per hit tile on A (ids 2220..2223 `SPOTANIM_WARDENS01_UNDERTILE01_EXPLODE01..04`,
picked at random per tile, height 0), with delay

```
dx' = x - 3936, dy' = y - 5157            (0 <= dy' <= 8, |dx'| <= dy' + 4, |dx'| <= 10)
delay = base + 6 * max(|dx'|, dy')        base = 60 for the 02 seqs, 90 for the 01 seqs
west-safe slam (9674/5): tiles with dx' >= 0      east-safe (9676/7): dx' <= 0
centre-safe (9678/9): both fans minus the column dx' = 0
```

So west safe = every floor tile with x <= 3935, east safe = x >= 3937, centre safe = the column x = 3936.
1,017 of 1,017 slams sent exactly this set (78 tiles a side, 138 centre) [RC slamTiles agrees].

Hit: a tile's damage lands at A + floor(delay/30) and takes whoever stands on it the tick before:

| set | rows | splat | deciding tile | recorded |
|---|---|---|---|---|
| 02 (fast) | front dy' 0..4 (delays 60..84) | A+2 | A+1 | 18 on-tile: 16 hit, 2 = recorder dead; 0 hits off-tile not explained by a phantom |
| 01 (slow) | front | A+3 | A+2 | 7 of 7 hit |
| 02 | back dy' 5..8 / side tiles with delay >= 90 | A+3 | A+2 | 0 samples (rule from the delay law) |
| 01 | back (delays 120..138) | A+4 | A+3 | 2 of 2 hit |

The helper overlays use the same split as rows: "the back 4, from 10 tiles out, are hit a tick after the front 5"
and time the hit 2 (02) / 3 (01) ticks after A.

### 4.3 Cadence per speed invocation [REC 45 P3 windows / 43 fights, invocations from the party board (14)]

Cadence = ticks between slam seqs 9674-9679; the charge comes at last slam + cadence - 1. The invocations are
tiers (Overclocked 2 needs Overclocked, Insanity needs Overclocked 2), so one of four applies:

| speed invocation | cadence | seqs | evidence |
|---|---|---|---|
| none | 7 at >= 50% hp, 6 below | 01 | rq 214 (official): 7 x18 from 51% up, 6 x22 from 48% down; Grid Master 205, 392, 620 agree |
| Overclocked only | 5 at every hp | 01 | 14 fights, 159 slam gaps + 53 slam-to-charge gaps (Leagues V only) |
| Overclocked + Overclocked 2 | 4 | 02 | 18 fights, 292 gaps + 70 charges (Leagues only) |
| Insanity (with both) | 3 | 02 | 6 windows: official rq 239 + Leagues |

- Proof pair at one raid level: Leagues 77 kill 2 (Overclocked only) = 5, rq 91 (both overclocks) = 4.
- The 7 -> 6 cut is between 48% and 51% of P3 hp; the sim uses 50%, decided at each slam (UNVERIFIED exact).
- Both wiki readings are wrong against the recordings: [WIKI ToA/Strategies 15387698] "7 ... decrease them to 6,
  4 and 3" and [WIKI Invocations 15386006] "1 / 2 / 3 ticks faster". The overlays' 4 / 3
  agree.
- The seq set follows 4.1: "01" at 5 or more (none, Overclocked), "02" at 4 or less.

### 4.4 First slam and slams around the siphons [REC]

- First slam at S+6 (cadence 7, rev 234/235: 205, 392, 620, 632) and S+4 on Insanity (rev 239: 149, 159); every
  rev 227 file is 3 ticks later (S+9 / S+7). The overlays use 6 / 4 after entering.
- The charge replaces the next slam: C = last slam + cadence - 1 (24/24 at 3, 70/70 at 4, 53/53 at 5; at 7: 7 of
  11 one tick before the slot, 4 two before). It comes on the first slot after the hp crossed the threshold.
- First slam after a wave: stagger or release + 9 (147/147).
- A slam already animated still lands when the charge or enrage cuts in.

### 4.5 Damage [REC]

Typeless, prayer does nothing. Recorded on-tile hits by raid level: RL 300-340: 33, 37, 40, 44; RL 500-530: 23-50
(mean 38, n 18); RL 700: 51; rev 223 RL 0: 13, 14, 15. Consistent with max 20 x min(2.5, 1 + RL/250) rolled
near the top (UNVERIFIED; wiki infobox max hit 26 at RL 0 would allow 65 at RL 500, never seen).

## 5. P3: energy siphons (skulls)

### 5.1 Trigger and charge [REC 176 waves]

- At 80, 60, 40, 20% of P3 base hp: the hp at C was below its threshold in 176/176 waves (76.6-79.9% for the
  first wave when the slot came soon after, as low as 66.5% after big hits).
- C: seq 9682 `NPC_WARDENS_CHARGE01` + xform to the charging form + sound 3614 (range 14) at (3936,5154).
- C+2: one projectile 2226 `FX_WARDENS_BOMB03` per siphon from (3936,5156), start 30, end 120 (lands C+6), with
  mapanim 1447 (`GARGBOSS_DEBRIS_SHADOW_120`, 4 ticks) on each landing tile. The wave's phantom (if any) appears now.
- C+6: the siphons are added (176/176), sound 6159 (range 6) on each; sound 6230 (range 7) on each every 2 ticks
  while they live.

### 5.2 Layouts [REC, fixed per count, every occurrence identical]

Count = wave by players in the arena: solo 4, 5, 6, 7; any group 9, 10, 13, 15 (144 switched to solo layouts
after a player left). Tiles (dx, dy from 3934,5152):

| count | tiles |
|---|---|
| 4 | (-1,10) (2,8) (2,12) (5,10) |
| 5 | (-2,12) (0,9) (2,12) (4,9) (6,12) |
| 6 | (0,8) (0,10) (0,12) (4,8) (4,10) (4,12) |
| 7 | (-4,9) (-2,12) (0,9) (2,12) (4,9) (6,12) (8,9) |
| 9 | (-5,11) (-3,8) (-1,11) (0,7) (2,9) (4,7) (5,11) (7,8) (9,11) |
| 10 | (-4,12) (-3,9) (-1,12) (0,10) (1,7) (3,7) (4,10) (5,12) (7,9) (8,12) |
| 13 | (-2,7) (-2,9) (-2,11) (1,8) (1,10) (1,12) (2,6) (3,8) (3,10) (3,12) (6,7) (6,9) (6,11) |
| 15 | (-6,9) (-5,12) (-3,6) (-3,9) (-1,12) (0,9) (1,12) (2,6) (3,12) (4,9) (5,12) (7,6) (7,9) (9,12) (10,9) |

### 5.3 Reversing [REC, WIKI]

- Melee only (ranged and magic do nothing); at 0 hp a siphon turns 11772 -> 11773 (red, faces the warden). The
  warden then beams each reversed one (projectile 2227 `FX_WARDENS_CHARGING01` from (3936,5155), end 90, repeated
  every 2 ticks).
- All reversed on R: all despawn R+1 with a projectile 2226 from each back to (3936,5156) (end 58); R+2 stagger
  seq 9680 `NPC_WARDENS_STAGGER01`, xform back, mapanim 2156 at (3936,5156) height 250 delay 21, loc 29733
  (invisible) on every siphon tile; R+3 one hit on the warden of about 5% of base hp (50 at 880, 140 at 2640, 200
  at 3950, 260 at 5220, 380 at 7690, 620 at 12470, 760 at 15310; 4.8-5.7%, exact rounding UNVERIFIED).

### 5.4 Release (skull not cleared) [REC 3 releases, HELPER]

- The release seq 9681 `NPC_WARDENS_RELEASE01` comes on tick N of the wave counting the spawn tick as 1; the
  siphons despawn the same tick with mapanims 2156..2159 on their tiles.
- Helper-overlay table (UNVERIFIED beyond the two fits below): solo 15/18/20/22, solo Insanity 7/9/10/11, team 29/32/40/45, team
  Insanity 16/18/22/24 by wave. Recorded: team Insanity wave 2 = 18 (149) and solo Insanity wave 2 = 9 (92) agree;
  solo non-Insanity wave 4 = 19 (77 kill 3, cadence 5) against the table's 22: UNVERIFIED which is right for the
  sim's chosen speed.
- Shockwave: one typeless hit at release + 1: 71 at RL 310 on a recorder 5 tiles from the warden centre (92);
  recorders at Chebyshev 8 from (3936,5154) took nothing (77, 149). Wiki: from the centre, scaling with raid level
  and the number left unreversed, avoidable by distance. Radius and formula UNVERIFIED.
- Stagger or release -> first slam +9 (4.4).

### 5.5 Phantoms join [REC 41/41 + 4/4]

- Wave 2 adds the east phantom (Zebak / Akkha) at (3943,5153) and wave 3 the west one (Ba-Ba / Kephri) at
  (3925,5153), both at C+2. They stay until the warden dies (despawn at death + 3).

### 5.6 What the helper overlays draw in P3 [HELPER]

- Slam columns: columns x = 3935, 3936, 3937 (centre = warden SW + (1,5)),
  front part rows 5157..5161, back part 5162..5165; each part only drawn when the player is within 2
  rows of it; the safe column in its own colour, the other two in a warning colour; the back part keeps the
  previous slam's column until its hit lands; hidden while siphons are up and once enraged (except the
  last slam landing). The safe column moves on when the drawn countdown runs out on the slam's hit.
- Warden attack timer at its feet: to the next slam hit (danger 1, warning 2), or while siphons are up
  to the release tick from the table (danger 5, warning 10); a predicted slam that does not come counts on below 0
  (not drawn).
- Markers: warden, unreversed siphons, reversed ones grey, phantoms
  (Akkha's in its style colour).
- Ground marker on each siphon landing tile (projectile 2226 not aimed into the warden), its flight ticks.
- Phase lines at 80/60/40/20/5% on the warden's bars.
- Weapon redirects for the warden and the siphons (not needed in the sim).

## 6. P4: the enrage

### 6.1 Trigger [REC 45/45, WIKI]

- The first hit taking the warden under 5% of base hp: E = that tick, any tick (enrage - last slam 1..5 at
  cadence 3-5, i.e. not slot-bound). 22 of 24 at or under 5%.
- E: seq 9684 `NPC_WARDENS_ENRAGING01`; heal splat of exactly 20% of base hp (388/1940, 528/2640, 790/3950, 5/5);
  defence to 180; Amascut seq 9718 `NPC_AMASCUT_GIANT01_ENRAGE01` + spot 2231; sound 167 (range 15) at (3936,5154).
  Slams stop (an animated one still lands). If E falls inside a siphon wave the charging form plays 9684 (77 kill 1).
- E+2 on: 9685 every 2 ticks. E+9: Amascut xform 11767 -> 11768, then spot 2229 every 2 ticks and 2230 every 6.

### 6.2 Red lightning [REC 711 shadow ticks, 45 enrages]

- Shadows on 3 consecutive ticks every 6, from E+5: E+5,6,7, E+11,12,13, ... (44/45; the 45th started E+1).
  Wiki: "unaffected by invocations".
- Each shadow tick: mapanim 1446 (`GARGBOSS_DEBRIS_SHADOW_90`) on N standing floor tiles; strike mapanim 2197
  (`WARDENS_LIGHTNING`) on the same tiles exactly 3 ticks later (711/711).
- Hit: whoever stands on a struck tile the tick before the strike takes one typeless hit on the strike tick
  (tile at T+2 -> splat T+3: 71 hit, 5 not, 4 of those 5 at the recorder's death tick; tile at T+3: 51/58).
- Count per tick (mean, recorded range): first 3 bursts (first 2 on Insanity) 9 / 7.6 / 6 (first tick always 8-9),
  later bursts about 18 / 14 / 11, falling again once rows are gone (8-9 on the last row). Bolts never form a 3x3;
  they spread over the whole standing floor with a bias to each player's tile (solo: recorder's own tile struck in
  61 of 246 waves). Count and targeting rule UNVERIFIED beyond these fits (one fit is a count that scales with the party).
- Damage: official 16, 18 (RL 340), 7-10 (RL 0); Grid Master 9, 25 (RL 500); Leagues 15-33. Consistent with
  max about 13 x min(2.5, 1 + RL/250) (UNVERIFIED).
- Helper overlays: each shadow is a 3-tick ground marker, coloured by a counter that steps
  1 -> 2 -> 0 every game tick from the first shadow, so the three ticks of a burst get Lightning 1, 2
  and 3 colours.

### 6.3 Floor collapse [REC 45 enrages, HELPER]

- Row y 5165 first at E+6, then each next row (5164, 5163, ...) 18 ticks later, 12 on Insanity (E+6, 24, 42, 60,
  78; Insanity E+6, 18, 30, 42, 54, 66, 78, 90). At most 8 rows went (down to 5158;
  5157 stays).
- A row's tiles go over 3-4 ticks in random order: per tile a loc (shape 22, `TOA_WARDENS_P3_BROKENTILE*`
  45726-45738: back row 45730 r1 with 45731/45732 at its west/east ends; inner rows 45726 r3 or 45728 r0; ends
  45736) and projectile 2228 `SPOTANIM_WARDENS_TILES01` from the tile to (3936,5130), end 90, plus sounds 6247 /
  6153 (delay 30) / 6124 (60) / 6219 (90), range 9, on the tile. The row behind changes to a second-stage loc
  (45727 / 45735 / 45737 / 45738) when the next row goes ([RC collapseLoc] lists them per position).
- The fallen rows are not walkable (wiki: "players are no longer forced into unwalkable terrain" when a row goes).
  No recorder ever stood on a falling row (max dy reached after E: 17-18 = outside, in the loot room), so what
  happens to a player there is UNVERIFIED (sim: push to the row in front).
- Helper overlays: the next row is outlined (21 wide for the back three rows, one tile narrower a side per row after,
  centred on the warden) with a count to its first tile, from the tick the row behind starts to fall
.

### 6.4 Phantoms in P4 [REC, HELPER]

They keep attacking, faster from E: every 5 ticks off Insanity (all files), on Insanity Zebak / Akkha / Kephri 4
and Ba-Ba 3 (149, 159, 117, 92). Before E: 8 off Insanity, Insanity 7 (Ba-Ba 6).
First attack 8 ticks after spawning (7 on Insanity); the overlays' join / siphon quirks are not modelled.

### 6.5 Death [REC]

At 0 hp: "Challenge complete: The Wardens. Duration: ..." on the same tick, the warden despawns and the five death
npcs (2.1) appear with their seqs; phantoms despawn at +3. The overlays clear their markers.

## 7. The phantoms (both stages)

### 7.1 Zebak's Phantom (Tumeken) [REC 836 attacks]

- Seq 9626 `NPC_ZEBAK01_ATTACK_RANGED_ENRAGED` on A; the unopened rock from (3943,5156) to (3941,5159), start 30,
  end 120 (lands A+4): 2176/2177 = magic, 2178/2179 = ranged (`ZEBAK_MAGE/RANGE_PROJANIM_INITIAL[_ENRAGED]`;
  the enraged look is per raid, not per phase).
- A+4: split npc 11744 at (3938,5156) with spot 2185 (ranged) / 2186 (magic); one opened rock per player from
  (3941,5159), start 0, end 90 (sometimes 60): 2181 magic, 2187/2188/2189 ranged (one graphic per player).
- Splat on the player at launch + 4 (end 90); the prayer read is BEFORE_IMPACT = launch + 3 = A+7 (measured:
  2181 margin 23.1, 2187 13.5, 2188 13.5). Full block when prayed (all prayed reads 0 or blocked).
- Style: streaks of the same style with random switches (e.g. MMMRRRRRRRRRRRRRMRRRR in 149); no rule found
  (UNVERIFIED, sim: switch with some chance per attack).
- Unprayed damage 30-63 at RL 500-530 (UNVERIFIED max).
- Helper overlays: pray each opened rock aimed at us as a projectile prayer entry, and the unopened rock with the opened
  flight added, so the prayer is queued from A; labels each rock with its style icon and
  ticks to impact.

### 7.2 Ba-Ba's Phantom (Tumeken) [REC 669 attacks, 1,259 boulders]

- Seq 9743 `NPC_BABA_ATTACK_MELEE` on A; the same tick one mapanim per player on that player's tile of A-1 (solo
  213/213, team 404/439): 2250 `TOA_BABA_ROCK_FALL` (lands 6 ticks later) or 2251 `_FASTER` (4 ticks);
  2252 `_FASTEST` (3) never recorded; height/delay 20. Which one = Insanity alone: 2251 in all 3 Insanity raids
  (149 boulders), 2250 in all 37 other fights (1,024 boulders), at every Apmeken path level 0-6 (varbits
  14376-14379); Walk the Path / Pathmaster change nothing (8 / 5 fights off Insanity). The room Ba-Ba keys
  its boulder on path level; the phantom does not follow it.
- Typeless hit on the landing tick on whoever stood on the tile the tick before (2250: tile A+5 -> splat A+6, 56
  hit / 11 not; 2251: A+3 -> A+4, 4/4). Damage 16 (RL 0), 42-63 (RL 500-700).
- Helper overlays: ground marker on the tile for 6/4/3 ticks.

### 7.3 Akkha's Phantom (Elidinis) [REC 138 seqs, 3 fights]

- Seq 9772 ranged -> projectile 2255 `AKKHA_RANGED_TRAVEL` at A+2 (45/45), end = 6 x distance; 9774 magic ->
  2253 `AKKHA_MAGIC_TRAVEL` at A+2 (46/51), end = 10 x distance; heights 404 -> 138, from (3945,5155). 9777 = a
  slot spent switching style, nothing fired (38/38); the next attack is the other style
. Opens with ranged in every recorded fight. Death seq 9792.
- Prayer read at launch (CAST) in the rev 239 fights (measured 2253 margin 4.5, 2255 4.6-9.1 for flights of 2-3
  ticks), so the prayer must be up by A+2; splat 1-3 ticks after launch by distance (law UNVERIFIED). Unprayed
  2-42.
- Helper overlays: projectile prayer for the one aimed at us; its count inside a style icon
  over the phantom.

### 7.4 Kephri's Phantom (Elidinis) [REC 114 attacks]

- Seq 9577 `NPC_KEPHRI_ATTACK_MAGIC_RADIAL` + projectile 1481 to its own tile (3928,5156) on A; A+3: bomb
  projectiles 2266 `VORKATH_AREA_TRAVEL_SMALL` from (3928,5156), end 120 (lands A+7), at players' tiles (target =
  a player's tile at launch - 1 in 74 of 134), sound 5896 (range 12) on the phantom; debris shadows (1447, or 1446
  for a 90-cycle flight) on a 3x3 around the target when it is a big bomb, none for a 1x1.
- Size = Aerial Assault: 74 distinct bombs in all 3 Elidinis fights, every one 3x3, all with Aerial Assault on;
  no 1x1 anywhere. Off = 1x1 per the wiki's Aerial Assault entry (no recording: UNVERIFIED).
- A+7: explosion mapanims 2156..2159 on the 3x3 (or the tile) and sound 6475 (range 6). Hit rule and damage barely
  recorded (one 33): UNVERIFIED, sim: tile at landing - 1 decides, like the boulders.
- Helper overlays: ground marker over the bomb's flight, 3x3 when shadows surround the target.

## 8. Sounds the server sends [REC event kind 35]

| id | when | where, range |
|---|---|---|
| 3614 | charge (C) | (3936,5154), 14 |
| 6159 | siphon added | each siphon tile, 6 |
| 6230 | every 2 ticks per live siphon | siphon tile, 7 |
| 167 | enrage (E) | (3936,5154), 15 |
| 6247, 6153 d30, 6124 d60, 6219 d90 | each collapsing tile | the tile, 9 |
| 6591 | each hit on the warden | (3936,5154), 9 |
| 5896 | Kephri bomb launch | (3927,5155), 12 |
| 6475 | Kephri bomb explosion | bomb centre, 6 |

Slam, lightning and boulder sounds are seq / spotanim frame sounds (engine side, `sim/docs/engine.md` 11).

## 9. Prayers the sim's assist must queue

- Nothing for the warden: no protection prayer matters in P3/P4 (typeless). Offensive prayers only if the option
  (an offensive-prayers option).
- Zebak: per attack, the opened rock's style, up on A+7 (reads BEFORE_IMPACT); the helper overlays queue it from the
  unopened rock (A) counted to the opened rock's landing.
- Akkha: per projectile at us, up on its launch tick A+2 (CAST); the helper overlays queue it on the projectile spawn
  so overlay-only players see it from launch.
- Two phantoms in P4 can put two styles in flight together: one prayer per hit, each counted to its own read.

## 10. Tick-by-tick encounter (pseudocode)

```
SETUP: variant Tumeken (Zebak + Ba-Ba) or Elidinis (Akkha + Kephri); raid level RL; slam cadence c (7/6/5/4/3);
       start = P3 | P4. Solo.
  base = round10(880 * (1 + RL/250)); dmgScale = min(2.5, 1 + RL/250)
  slow = c >= 5            # 01 seqs and base delay 90; else 02 seqs and 60

S (P3 start): load region 15696 plane 1; placePlayer(one of 3935..3937 x 5160..5162)
  spawn warden 11762|11761 at (3934,5152) size 5, hp base; spawn Amascut 11767 at (3932,5127)
  setBlocked(warden 5x5); thresholds = [0.8, 0.6, 0.4, 0.2] * base; wave = 0; rotation = WEST
  nextSlot = S + (c == 3 ? 4 : 6)

EVERY TICK (P3, not charging):
  if now == nextSlot - 1 and hp <= thresholds[wave]: CHARGE(); continue        # replaces the slot's slam
  if now == nextSlot:
     seq = slamSeq(rotation, slow); playSeq(warden, seq)
     for tile in slamTiles(rotation): mapanim 2220..2223 (random) delay base + 6*max(|dx'|,dy')
          hitTick = now + floor(delay/30); decide on tile at hitTick-1; typeless roll up to 20*dmgScale
     rotation = next(rotation); nextSlot = now + c

CHARGE (tick C): seq 9682, xform charging, sound 3614; wave += 1
  C+2: per layout tile (count by wave: 4,5,6,7): proj 2226 (3936,5156)->tile start 30 end 120, mapanim 1447
       if wave == 2: spawn east phantom (Zebak 11774 | Akkha 11777) at (3943,5153), first attack +8 (+7 Insanity)
       if wave == 3: spawn west phantom (Ba-Ba 11775 | Kephri 11776) at (3925,5153), same
  C+6: spawn siphons 11772 hp 1 (sound 6159 each; 6230 each every 2 ticks); releaseTick = C+6 + N - 1 (5.4)
  on a melee kill of a siphon: xform 11773; warden beams it (proj 2227 every 2 ticks)
  if all reversed on R: R+1 despawn all, proj 2226 back to warden; R+2 seq 9680, xform back, mapanim 2156;
       R+3 hit warden round10(0.05*base) (5.3); resume(R+2)
  if now == releaseTick with any blue: seq 9681, despawn all, mapanims 2156..2159; at +1 shockwave (UNVERIFIED
       radius/damage); xform back; resume(releaseTick)
  resume(t): nextSlot = t + 9; rotation = (c == 3) ? the slam the charge replaced : WEST

ON HIT TO THE WARDEN: if P3 and hp < 0.05*base: ENRAGE(now)
ENRAGE (E): seq 9684 (on the charging form if a wave is up); heal round(0.2*base) (splat type 6); def 180
  Amascut seq 9718 + spot 2231; sound 167; stop slams (an animated slam still lands); phantom cycles -> 5
  (Insanity 4, Ba-Ba 3); E+2.. seq 9685 every 2 ticks; E+9 Amascut -> 11768
  lightning: for k >= 0, burst at E+5+6k on ticks +0,+1,+2: N tiles of the standing floor (counts 6.2),
       mapanim 1446; at +3 mapanim 2197, hit whoever stood there at +2 (up to 13*dmgScale, UNVERIFIED)
  collapse: row r (0 = y 5165) at E+6 + r*(Insanity ? 12 : 18), r < 8: its tiles over 3-4 ticks (locs, proj 2228,
       sounds 6.3), then blocked

PHANTOM ATTACK (each, on its slot): Zebak: seq 9626, unopened rock (style), A+4 split + opened rock at the player,
  hit read on A+7, splat A+8. Ba-Ba: seq 9743, boulder on the player's tile of A-1, lands +6 (+4 on Insanity).
  Akkha: seq 9772|9774 -> proj at A+2 read at launch | 9777 = switch slot. Kephri: seq 9577, A+3 bombs at the
  player (1x1 or 3x3), explode A+7.

DEATH (hp 0): message "Challenge complete: The Wardens."; despawn warden; spawn 5 death npcs 11765|11766 with
  seqs 9691..9695; +3 despawn phantoms; status won.

START AT P4 (practice): as S, then set warden hp to base*(0.05+0.2) minus a little (UNVERIFIED pick), both
  phantoms up and attacking, slams off, and run ENRAGE(S+1).
```

## 11. Open questions / UNVERIFIED

1. The exact hp of the 7 -> 6 cadence drop with no speed invocation (between 48% and 51%, sim 50%).
2. Slam, lightning, boulder, shockwave and phantom max hits by raid level (fits only; Leagues files show 1s).
3. Siphon release timer for every speed / wave / party (two table entries confirmed, one recorded 19 vs 22).
4. Shockwave radius and damage formula (one recorded hit, 71).
5. Lightning tile count and targeting rule beyond the measured means and the player bias.
6. What a player standing on a collapsing row gets (never recorded).
7. Zebak phantom style choice; Akkha phantom splat law; Kephri bomb hit rule and its 1x1 without Aerial Assault.
8. Reversal damage rounding (about 5% of base).
9. Fast-set back-row slam timing (0 samples; from the mapanim delay law).
10. Phantom npc sizes, the warden's P3 stand seq, Amascut's idle: read from the cache.
11. The charging form taking damage (recorded) vs the wiki's "Invulnerable".

## 12. What the sim encounter needs

- Setup options: Stage (P3 / P4 / Whole fight: P3 then P4 at the 5% enrage, as live); Warden (Tumeken: Zebak +
  Ba-Ba, 19 files / Elidinis: Akkha + Kephri, 3 fights); Raid level; speed invocation (none / Overclocked /
  Overclocked 2 / Insanity; Insanity also drives the rotation carry-over, release timers, collapse gap 12,
  lightning escalation after 2 bursts, phantom speeds and Ba-Ba's 2251 boulder); the other invocations of 14.
- Assets: npcs 11761/11762, 11763/11764, 11765/11766, 11767/11768, 11772/11773, 11774-11777, 11744; seqs
  9674-9685, 9691-9695, 9718, 9626, 9743, 9577, 9772, 9774, 9777, 9792; spotanims / mapanims 2219, 2220-2223,
  2226, 2227, 2228, 2229-2231, 2156-2159, 1446, 1447, 2197, 2176-2179, 2181, 2185-2189, 2250-2252, 2253, 2255,
  2266, 1481; locs 26209, 29733, 45726-45738; sounds 3614, 6159, 6230, 167, 6247, 6153, 6124, 6219, 6591, 5896,
  6475; region 15696 (plane 1).
- Helper overlays (each its own toggle, on by default): P3 slam columns (safe /
  warn, front and back parts); warden attack timer (slam hit, siphon release); boss, siphon (blue / reversed grey)
  and phantom markers with phantom attack timers (Akkha in a style icon); ground markers for siphon landings, Ba-Ba boulders,
  Kephri bombs; Zebak / Akkha projectile labels; prayer queue for Zebak (A+7) and Akkha (launch); P4 lightning
  shadows (3-tick ground markers, three rotating colours) and the next collapse row outline with its count; phase lines at
  80/60/40/20/5%.

## 13. What the sim implements (`src/content/wardens/`)

Encounter `wardens`, solo, numbers in `data.ts` with these sections as sources, timings pinned in `wardens.test.ts`.

- Setup: Stage (Whole fight: P3 then P4 at the enrage / Phase 3: ends, won, at the enrage / Phase 4: starts at the
  enrage), Warden (Tumeken / Elidinis), Raid level 0-600 (hp per 2.3, every max hit x min(2.5, 1 + RL/250)), Slam
  speed invocation None / Overclocked / Overclocked 2 / Insanity = slam cadence 7 (6 below 50% hp) / 5 / 4 / 3
  (Insanity: first slam S+4, rotation carry-over, Insanity release table, collapse gap 12, two early lightning
  bursts, phantom cycles 7 (Ba-Ba 6) / 4 (Ba-Ba 3), Ba-Ba's boulder 2251 landing +4); Aerial Assault (default on:
  Kephri's bombs 3x3, off 1x1); Quiet Prayers (off: a protected Zebak / Akkha hit rolls 0..10% of its max);
  Deadly Prayers (off: every hit taken drains floor(20%) of its damage from prayer).
- P3: slams in the 4.1 rotation, 4.2 tile sets, mapanim delays and hit ticks, 4.4 first slam and +9 after a wave;
  siphon waves on the slot after 80/60/40/20% (charge = slot - 1), solo layouts, melee-only reversal, stagger and
  the 5% hit, release on the solo table, phantoms joining on waves 2 and 3. Her P3 hp stops at 1.
- P4: enrage heal 20%, Amascut's seq / xform, the warden's enraged idle, lightning bursts (E+5, every 6, 3 ticks,
  strike +3), floor collapse rows (E+6, every 18 / 12, 8 rows, 4 ticks per row) with the broken-tile locs; fallen
  tiles are blocked.
- Phantoms: Zebak (rock, split, opened rock, read A+7, splat A+8), Ba-Ba (boulder 2250 on your tile of A-1,
  tile at A+5 decides; 2251 and A+3 on Insanity), Akkha (opens ranged, switch slots, shot at A+2 read at launch),
  Kephri (bombs at A+3, land A+7, 3x3 with Aerial Assault, 1x1 without).
- Assists (all on by default): slam columns, warden ticks, warden / siphon / phantom markers, phantom ticks,
  siphon landings, boulders and bombs, red lightning, floor collapse row with its count, prayer helper (auto pray
  reads it). The Akkha and Zebak prayer entries count from the attack seq (the overlays queue Akkha's on the
  projectile, which is read at launch).

Left out or simplified (UNVERIFIED unless noted):
- Party sizes, siphon hp scaling and team layouts; npc defence / accuracy raid scaling (only hp and damage scale).
- Defence 180 on the enrage in a whole fight (no engine command to raise a live npc's defence; Phase 4 starts
  at 180).
- Every max hit (slam 20, lightning 13, boulder 25, Zebak 25, Akkha 17, Kephri 20, x scale), the floor hits'
  60%-of-max minimum, the shockwave (radius 7 from the centre, 8 x unreversed siphons x scale).
- Lightning count rule (the 6.2 means, later bursts scaled by the standing floor, at least 8) and the 25% chance a
  burst's first tick strikes your tile; Zebak's style switch (15% per attack), Akkha's switch slots (38/134),
  Akkha's splat (launch + ceil(flight / 30)); the Quiet Prayers roll (0..10% of max) and the Deadly Prayers
  rounding.
- A wave still up at the enrage ends with no stagger or release; a player on a falling tile is pushed a row closer.
- Ba-Ba's fastest boulder 2252 (never recorded), the overlays' phantom join quirks, the second
  stage collapse locs, spotanim 2219, loc 26209 / 29733, projectile labels and boss bar phase lines.

## 14. Invocations in P3 / P4 [REC 45 P3 windows, party board]

Read from the ToA party board: clientscript 6729 (event kind 25), args `[role, ?, count, raid level, ?, low, high,
?]`; low bits 1-30 = Try Again .. Double Trouble in the wiki's order, high bits 0-15 = Keep Back .. Insanity (13),
Blazing Tombs I (14) / II (15). All 232 board rows in the index decode to their raid level and invocation count
(decoded per recording). No varbit holds the invocations (14380 = raid level, 14376-14379
= path levels).

| invocation | board bit | effect here | recorded | status |
|---|---|---|---|---|
| Overclocked | high 11 | slam cadence 5 (4.3) | 14 fights at 5 | verified |
| Overclocked 2 | high 12 | slam cadence 4, 02 seqs (4.3) | 18 fights at 4 | verified |
| Insanity | high 13 | cadence 3, first slam S+4, rotation carry-over, release table, collapse gap 12, phantom cycles, Ba-Ba boulder 2251 at +4 (4.1, 4.4, 5.4, 6.2-6.4, 7.2) | 6 windows (3 Insanity raids for Ba-Ba) | verified |
| none of the three | - | cadence 7, 6 below 50% hp (4.3) | rq 214, 205, 392, 620 | verified; cut UNVERIFIED |
| Aerial Assault | low 25 | Kephri's phantom bombs 3x3 (off: 1x1) (7.4) | on in 3 of 3 Elidinis fights, 74 bombs all 3x3 | on verified; off UNVERIFIED (wiki) |
| Quiet Prayers | low 16 | wiki "Protection prayers will be 10% less effective"; Zebak's rocks on a protected player chip 1-4 instead of 0 (rq 144: 46 chip vs 11 blocks; 235: 20 vs 4; without it blocks dominate) | on in 144, 235 | effect seen; exact rule UNVERIFIED (sim: 0..10% of max) |
| Deadly Prayers | low 17 | wiki "Prayer is drained by 20% of damage taken" | not measured | UNVERIFIED (wiki only) |
| Blazing Tombs I / II | high 14 / 15 | +200 raid level each (2.3) | board sums | verified |
| Walk the Path (low 12), Pathmaster (low 15), path levels | - | none on the phantoms: Ba-Ba's boulder speed follows Insanity alone (7.2) | 8 / 5 fights off Insanity, path levels 0-6 | verified: no effect |

No effect seen in P3 / P4: Zebak's blood invocations (the phantom only plays 9626 and throws rocks), Akkha's (the
phantom plays only 9772 / 9774 / 9777), Kephri's room ones (Lively Larvae, More Overlords, Blowing Mud, Medic!),
Ba-Ba's room ones. Ancient Haste, Acceleration and Penetration act on P1 / P2 only.
