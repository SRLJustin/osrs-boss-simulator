# Ocellus: The Fractured Archive final boss, Phase 1 and Phase 4, measured

Scope: everything an implementer needs to run Ocellus' first phase (corners, charges, middle sets, expend) and
his last phase (the last quadrant after "End...") so they time, look and sound like the game. Phases 2 and 3
appear only where they hand over to these two (section 9).
Notation: ticks are server ticks; `+n` = n ticks later; projectile/spot times are client cycles (30 per tick).
Tiles are template coordinates (the room is an instance; the index prints template coords, plane 1).
Tags: [REC] measured from the replay index (direct queries on the event and position tables,
2026-10-28), [WIKI page oldid], [CACHE] OpenRS2 cache 2746 (rev 241) as recorded in `docs/skeletal.md`,
[NOTES] the maintainers' earlier measurements (re-checked where marked [REC]),
UNVERIFIED = not measured.

## 0. Evidence base and its limits

| what | files | count |
|---|---|---|
| P1 (npc 16674) | 31 transcripts under `replays/bosses/tfa` (npc 16674: "31 official, 0 event-world") | 40 P1 starts, 35 P1 completions (seq 14814), 382+178 volleys, 1449 charges, 468 explosions, 69 expends |
| P3/P4 (npc 16677) | 26 transcripts, all official | 20 P4 phases ("End...") in 15 files, 94 deflects, 74 full 60-tick cycles, 10 kills (seq 14872) |

- Every file is an official world: player damage numbers are usable, unlike the Jad spec.
- Names: files were renamed (`replays/bosses/tfa/RENAMES.tsv`); the index keeps the new names. Several are
  the same raid from different clients (e.g. `...-Xarth-Ocellus-01..04`, `...-OcellusP1-01..03`,
  `...-4raids-01/-02`); counts below are per recording, so one raid can count up to 4 times. Rules marked
  "n of n" hold in every recording regardless.
- Only the recorder's own hitsplats, prayers and tile are reliable (`pos` has the local player's tile on ticks
  he moved; "tile at t" = last recorded tile at or before t). Other players' tiles are not indexed.
- "P1".."P4" here follow the wiki: P3 = npc 16677 in three quadrants, P4 = the same npc 16677
  in the last quadrant after "End..." (there is no separate P4 npc).

## 1. NPCs [CACHE skeletal.md 2, NOTES, REC]

| id | name | role | size | stand / walk | model | skeleton |
|---|---|---|---|---|---|---|
| 16671 | `tfa_ocellus_intro` (Hooded Figure on the wiki: 16672) | talk-to before the fight, at (4126,5669) [REC 31/31] | 3 | - | - | - |
| 16674 | `tfa_ocellus_p1` | Phase 1 | 3 | 14804 / 14805 | 62668, 62669 | 2742 |
| 16675 | `tfa_ocellus_p2` | Phase 2 (portals) | 3 | 14839 / - | 62670 | 2743 |
| 16676 | `tfa_ocellus_p2_sword_hitbox` "The Blade" | P2 hitbox | 3 | - | 43034 (8 verts, alpha 254) | none |
| 16677 | `tfa_ocellus_p3` | Phase 3 and Phase 4 | 3 | 14840 / 14849 | 62671 | 2744 |
| 16668 | `tfa_invisible_npc` | P4 void-floor graphic carrier on his centre tile | 1 | - | - | - |
| 16678 | `tfa_ocellus_p3_bombportal_basic` (Void Rift) | P3 add and P4 rift | 1 | spawn 14896 | - | UNVERIFIED |
| 16679 / 16680 / 16681 | Void Siphon / Void Augmenter / Void Vine | P3 adds, not in P4 | 1 | - | - | - |

Model scale 83/83 for 16674/16675/16677 [CACHE]. The form changes by npc transform (`xform`), never a respawn:
16671 -> 16674 at (4126,5669) [REC 31/31], 16674 -> 16675 and 16675 -> 16677 at (4126,5672).

### 1.1 Stats [WIKI Ocellus 15383967]

| | P1 (16674) | P2 (16675) | P3/P4 (16677) |
|---|---|---|---|
| combat | 1,121 | - | 1,601 |
| HP (1-2 players) | 2,500 | 1,000 | 5,250 |
| att / str / def / mag / rng | 1 / 1 / 215 / 350 / 250 | 1 / 1 / 250 / 220 / 1 | 325 / 250 / 250 / 300 / 300 |
| attack bonus melee / magic / ranged | +1 / +150 / +150 | 0 / 0 / 0 | +150 / +350 / 0 |
| melee str / magic dmg / ranged str | +1 / 0 / 0 | 0 / 0 / 0 | +10 / +10 / 0 |
| def stab / slash / crush | +150 / +95 / +60 | +150 / +120 / +10 | +150 / +100 / +30 |
| def magic | +100 | +100 | +200 |
| def ranged light / standard / heavy | +50 / +135 / +50 | +100 / +110 / +80 | +250 / +250 / +250 |
| attack speed (wiki) | 5 | 0 | 6 |
| max hit (wiki) | 24 | 24 | 24 |

- Attribute demon (20% demonbane resistance, Strategies), poison immune, cannon immune. Defence reduction cap
  60% in P1 and P3 (floor 129 in P1, 150 in P3); P2 can be drained to 0. Defence restores on each phase change.
- P4: on "End..." his Defence is set to 166 (drainable to 150) and his ranged and magic defence drop to +100
  [WIKI The_Fractured_Archive/Strategies 15430133 "Ocellus - phase 4", Ocellus 15422202 "Defence Reduction"].
- The current Ocellus page (15422202) gives P1 max hit 36 where the page this doc was built on said 24; no
  recording shows an unprayed volley over 13, so the volley max stays 24 (UNVERIFIED).
- HP scales with team size [WIKI table, REC: the HUD base (varbit 6100) equals it in every recording]:

  | team | 1-2 | 3 | 4 | 5 | 6 | 7 | 8 |
  |---|---|---|---|---|---|---|---|
  | P1 | 2,500 | 3,630 | 4,680 | 5,730 | 6,780 | 7,830 | 8,880 |
  | P2+P3+P4 pool | 5,250 | 7,610 | 9,820 | 12,020 | 14,230 | 16,430 | 18,640 |

  Recorded HUD bases: P1 3630/4680/5730/6780/7830/8880, P3 7610/9820/12020/14230/16430/18640 [REC, 31 files].
  Strategies: "minimum scale 2, each additional player +43.63%".
- Boss HUD [REC]: varp 1683 `hpbar_hud_npc` = current form id, varbit 6099 `hpbar_hud_hp` / 6100
  `hpbar_hud_basehp`. P1 also shows an extra bar: varbit 16570 `hpbar_hud_extra_current` / 16571
  `hpbar_hud_extra_base` = 96 (his charge meter, 3.6). P2 and P3/P4 share one pool (12020 at 5 players).

## 2. Ids per attack, with skeletal flags

"Skel" = skeletal (index 22 anim, needs `docs/skeletal.md` posing); "frame" = classic frame anim;
per skeletal.md 2 every Ocellus npc seq listed there is skeletal, and the only skeletal spotanims are 4268,
4274, 4275, 4282, 4283, 4293-4298 - every other spotanim here is frame-based.

| id | kind | name | used for | skel |
|---|---|---|---|---|
| 14804 / 14805 | seq | P1 idle / walk | P1 | skel |
| 14806 | seq | `phase1_basic_projectile_start` | P1 volley (all but the last of a set) | skel (M) |
| 14807 | seq | `phase1_basic_projectile_end` | P1 last real volley of a run, or the empty slot before a charge (3.2) | skel (M) |
| 14808 | seq | `phase1_railgun` | never played in 40 fights [REC] | skel |
| 14809 | seq | `phase1_charge` | P1 crack charge | skel |
| 14810 | seq | `phase1_expend` | P1 meter release | skel |
| 14811 | seq | `phase1_explode` | P1 2-tile slam | skel |
| 14812 / 14813 | seq | `phase1_teleport_out` / `_in` | P1 to the middle | skel |
| 14814 | seq | `phase1_transformation` | end of P1 | skel |
| 14837 | seq | `phase2_transformation` | start of P2 | skel |
| 14844 | seq | `phase3_melee_hybrid` | P4 quadrant attack | skel |
| 14855 / 14856 | seq | `phase3_soul_fragment_start` / `_end` | P4 wind (lifeforce steal) / end | skel |
| 14859 / 14860 / 14862 | seq | quadrant destroy in / loop, unleash out 90f | P3 -> P4 handover | skel |
| 14863 / 14864 / 14865 | seq | `phase3_deflect_in` / `_loop` / `_out` | P4 rise / float / land | skel |
| 14872 | seq | `phase3_death` | death | skel (440 frames) |
| 14896 / 14897 / 14898 | seq (on 16678) | rift spawn / death / detonate | P4 rifts | not in skeletal.md, UNVERIFIED |
| 4228 / 4231 | spot on him | water (magic) / fire (ranged) attack spotanim | P1 volley, same tick | frame |
| 4229 / 4232 | proj | water (magic) / fire (ranged) projanim | P1 volley | frame |
| 4230 / 4233 | spot | water / fire impact | cache only, never seen as a packet [REC] | frame |
| 4235 | proj | `ocellus_proj_test` | P1 expend, one per hit (scripted projectile, curve scripts 10024 / 10018 / 10017) | frame |
| 4306 | spot on player | `vfx_human_ocellus_voidflare_default` | a rift's detonation hits the player (delay 30) | frame |
| 4236-4239, 4248-4251 | mapanim | `p1_floor_crack_01/02_start(_90/180/270)` | far tile of a crack line | frame |
| 4240, 4242, 4244, 4246, 4252, 4254, 4256, 4258 | mapanim | `p1_floor_crack_01/02(_90..)` | the line's other tiles | frame |
| 4241, 4243, 4245, 4247, 4253, 4255, 4257, 4259 | mapanim | `..._end(_90..)` | line ends | frame |
| 4260 | spot on him | `p1_charge` | corner charge +5; middle charge +4 and the middle explosion | frame (recoloured 33907 -> 21460) |
| 4261 | spot on him | `p1_explode_npc` | corner explosion (83 of 101) | frame |
| 4262-4265 | mapanim | `p1_explode_floor(_90/180/270)` | explosion floor, the 40 ring tiles, explosion +1 | frame |
| 4307 | spot on player | `vfx_human_ocellus_voidflare_heal` | one per expend hit, delay = its 4235's end cycle (3.6) | UNVERIFIED |
| 4266 / 4267 | spot on him | `p1_teleport_out` / `_in` | teleports | frame |
| 4268 | spot on him | `p1_to_p2_transformation` | with seq 14837 | **skel** (seq 14838) |
| 4304 | mapanim | `sword_repair_particles_01` | on (4127,5673) every ~3 ticks in P1 | frame |
| 4309 / 4311 | mapanim | `soul_fragment_spawn_6_ticks` / `_12_ticks` | P4 heal orb appears | frame |
| 4310 / 4312 | mapanim | `soul_fragment_idle` / `_despawn` | orb ready / picked up | frame |
| 4313 / 4314 | spot on player | `soul_fragment_player_idle` / `_regain` | wind tick / pickup | frame |
| 4315 / 4316 | spot on him | `soul_fragment_ocellus_idle` / `_levitating_idle` | wind after a quadrant attack / after a deflect | frame |
| 4328 / 4329 / 4330 | spot on him | `phase3_melee_hybrid` / `_magic` / `_ranged` | P4 quadrant attack style | frame |
| 4339 | mapanim | `vfx_void_chain_explosion` | P4 explosion on a player's tile | frame |
| 4340 | spot on player | `vfx_void_chain_player_telegraph` | P4 explosions coming | frame |
| 4349-4351, 4355-4357, 4361-4363, 4367-4369 | spot on 16668 | `deflect_arena_range_start/loop/end` (0, 90, 180, 270) | P4 void under him | frame |
| 4352-4354, 4358-4360, 4364-4366, 4370-4372 | spot on 16668 | `deflect_arena_melee_start/loop/end` (0..270) | P4 void around him | frame |
| 4274 / 4275 / 4276 | spot on him | death / death skirt / death crack | death | 4274, 4275 skel; 4276 frame |
| 4331 / 4332 / 4333 / 4334 | spot on him | arena collapse in / loop / out 01 / out 02 | P3 -> P4 destroy | frame |

The renderer can be checked against this table: P1 needs skeletons 2742 (seqs 14804-14814) and the 4268 skeletal
spotanim; P4 needs 2744 (14840-14872); everything drawn on tiles in P1 and P4 is frame-based.

## 3. Phase 1

### 3.1 Start [REC]
- Players arrive by teleport at the south end of the corridor (4126..4128, 5634..5636) and walk north into the
  room; 16671 stands at (4126,5669). It turns into 16674 there (31/31); P1 HUD (varp 1683 = 16674) the same tick.
- First volley at transform +4 (31/31), first charge at transform +15 (40/40): volleys +4, +9, charge +15.
- On the transform the npc says "Now... ascension..." and the game message is "Challenge started: Ocellus.".
- He walks to a corner while firing (3.7) and charges there.

### 3.2 Volleys (basic attack) [REC, 30 unique fights]
- 5-tick slots. Real volleys per run: start +4, +9; after a corner explosion T+3, T+8, T+13 (44 of 44, never a
  4th); after the expend X+7, X+12. One more slot comes right before the charge (start +14, T+18, X+17): no
  projectile (44 of 44 stationary 14807s had none), but the middle check runs on it (3.5).
- 14807 plays either on the last real volley (start-south +9, T+13, X+12) or on that empty slot while he stands on
  the corner facing the room centre (start-north +14, T+18; 44 of 44). The empty T+18 14807 plays always after
  leaving NW or NE, never after leaving SW, after leaving SE only when going to NW. Speed 5 [WIKI agrees].
- One projectile per player in the room each volley (2-8 per volley, matching team size), all the same style:
  magic = spotanim 4228 on him + projectile 4229; ranged = 4231 + 4232 (482 volleys with projectiles, 0 mixed).
  A magic volley also sends synths 12519 and 12520 (delay 30) (272 of 329 transcript volleys); a ranged one none
  (0 of 178).
- Style (unique fights): first volley magic 26 of 30; keep the previous style 209 of 272 (M->M 136, M->R 34,
  R->M 29, R->R 73); not tied to the recorder's prayer. The rule is UNVERIFIED (looks like a sticky random). The
  transcripts give the same (25 fights: first magic 22; M->M 122, M->R 36, R->M 30, R->R 75), so a style picked
  fresh each volley (ranged 1 in 4) does not fit: ranged repeats 71% of the time.
- Projectile: from his centre tile (SW + (1,1)) to the target's tile, `angle 40, start 30, startheight 578,
  endheight 124` (packet units); `end 95` when the Chebyshev distance from his centre tile is 0-4 (1435 of
  1435), `end 125` at 5-10 (658 of 658).
- Hit: on `T + 3` (end 95; 299 of 305, 6 a tick later) or `T + 4` (end 125; 86 of 86), i.e.
  `T + floor(end / 30)`.
- **Prayer decides on the landing tick**: Protect from Magic/Missiles on at the landing tick -> 0 (235 of 236
  magic, 147 of 147 ranged); off at the landing tick -> hit (2 of 2, magic). Off at launch or at launch +2 but
  on by the landing still gave 0 (115 and 33 cases), so earlier ticks do not decide. Unprayed damage seen only
  8 and 13 (teams pray); wiki max hit 24.

### 3.3 Corner charge set [REC]
- 7 charges (seq 14809) 2 ticks apart: `C0, C0+2, ..., C0+12` (972 charge->charge gaps of 2 in corners and
  middle). Then explosion (seq 14811) at `C0 + 18` = 6 after the last charge (468 of 468).
- A shout 3 ticks before every corner explosion (on the last charge's tick +3): "You... fail..." (66),
  "Unworthy..." (50) or "Pointless..." (43).
- Each charge sends one crack line of 8 tiles, all mapanims on the charge tick: the far tile gets the `start`
  id with delay 60 cycles, the next tiles toward him the plain id with delay 61, 62, ... 67 (641 of 641 corner
  charges): the crack runs inward over 8 cycles starting 2 ticks after the charge. `end` ids on the same tiles
  arrive at charge +5 with delays 0..7.
- Line geometry (relative to his SW tile when he stands in the SW corner (4120,5666); far tile listed): rows
  y+1 or y+2 running east (far tile (x+10, y+1/2)), columns x+1 or x+2 running north (far (x+1/2, y+10)), and
  the north-east diagonals (far (x+9,y+10), (x+10,y+9), (x+10,y+10)) - every line touches his footprint and points
  into the room. Other corners mirror this (NW: far tiles (10,1), (10,-7), (10,-8), (9,-8), (1,-8), (2,-8)).
- Line choice (1137 corner charges, unique fights): no line repeats the last 2 (0 of 614, 0 of 511) or the lines 4
  and 5 back (0 of 305, 0 of 203); 3 back repeats 211 of 408. It acts like 3 tendrils fired in turn, each keeping
  its line about half the time, else taking one the others are not using. By far tile (SW frame): (1,10) 157,
  (10,1) 148, (9,10) 106, (10,9) 103, (10,10) 87, (2,10) 61, (10,2) 57. Aiming at players is UNVERIFIED.
- **Crack hit: a player on any tile of the line at charge +4 is hit at charge +5 for 3-5** (on at +4 -> hit
  775 of 775; 1242 blocked hits: 3: 396, 4: 427, 5: 419). Standing on it "blocks" the line (3.6).
- A line nobody blocks heals him on its end tick by what it adds to the meter (3.6): his heal splat equals the
  16570 rise in 643 of 655 rises (the rest: the meter capped at 96, or he was at full hp).
- Sounds [transcripts, 34 files]: each line sends synth 12514 or 12515 at its charge (delay 60; one of the two,
  about evenly; middle charges, two lines, often both); each line end sends one area sound 12512 or 12513 (range
  20, size 5; 1823 of 1823) on a tile inside his footprint (the line's next step past its last tile); a line
  ending under the recorder adds synth 6419 (1278 of 1278; 5 of 545 otherwise).
- Healing charges: each blocked crack stores its damage; the player's next attack spends them all, a heal splat
  (type 6) on the tick of the attack animation (670 of 671), worth the stored damage (exact 277, within 1 another
  244 of 754). Per fight heal / crack damage 0.77-1.09. Wiki Strategies (oldid 15385217) agrees.

### 3.4 Explosion (slam) [REC]
- Seq 14811 at `T` with spotanim 4261 on a corner explosion (83 of 101), 4260 on a middle one (227 of 229); floor
  mapanims 4262-4265 (a random rotation per tile) on the 40 tiles 1-2 out of his 3x3 (none under him), sent at
  `T + 1` with delay 0 on ring 1 and 2 on ring 2 (37 tiles when walls cut some).
- **Position on `T` decides: a player within 2 tiles of his footprint (Chebyshev edge distance <= 2) on `T` is
  hit at `T + 1` for 25-35** (in reach on T: 41 of 42 hit; damage 25-35, n=41). Outside 2: no explosion hit.
  Prayer does not matter (no prayed case blocked).
- After a corner explosion: volleys at `T+3, T+8, T+13`, the empty slot at `T+18` (3.2), the next corner's first
  charge at `T + 19` (79 of 79, whatever the corner distance).

### 3.5 Middle sets (at 66% and 25% HP) [REC]
- Trigger: on the first 5-tick slot at or below 2/3 HP, and again at or below 1/4, checked on the slot tick
  itself: instead of that slot he plays teleport out 14812 (+ spotanim 4266). The empty slot before a charge counts
  (TO at X+17 and T+18 seen, instead of the charge). 59 middle TOs in 30 unique fights: B+3 (35), V+5 (20), VE+5
  (8). HUD HP at the TO tick at most 0.6688 / 0.2555. A charge set in progress is never cut by these two.
- The check is on the whole percent, `floor(hp * 100 / max) <= 66`, then `<= 25`, with hp = the HUD (varbit
  6099 / 6100) at the end of the slot tick: that splits all 41 + 40 teleports from every slot that had none
  (lowest no-teleport slots 0.6702 and 0.2603); 2/3 and 1/4 would have missed 4 and 6 of the teleports (e.g.
  0.6688 in `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-Ocellus-4raids-01.bin` 3656,
  0.2555 in `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-Ocellus-05.bin` 1734).
- No shout before a middle (0 of 59); "You... will disappear..." is the end of P1 only (3.8).
- First set rotation: one of the two whose lines cross the quadrant he teleported from (NE r 2/3: 18/18, NW 1/2:
  12/12, SE 0/3: 9/9, SW 0/1: 20/20); his facing points to the cardinal nearer the recorder in 34 of 46.
- Teleport in 14813 (+4267) at out +4 (79) or +3 (18), to SW tile (4126,5672) (the room centre).
- 4 sets: charge at in +4, explosion at charge +6, next charge 2 after the explosion (8 apart).
- Each middle charge sends two 5-6 tile lines: line A with delay < 60 (starts at once, 5 tiles), line B with
  delay 60-65 (starts 2 ticks later, 6 tiles). A is decided at charge +3 and hits at +4 (on: 237 of 237; off 0 of
  75); B at charge +5, hits at +6 (230 of 231; off 0 of 81). Damage as corner cracks. Far tiles of B relative to
  his SW (4126,5672): (-6,7), (7,8), (8,-5), (-5,-6) (32 sets each) - the four diagonals; each set's lines are the
  previous set's turned 90 degrees clockwise [NOTES 58 of 58].
- Expend: 2 after the 4th middle explosion a shout, then seq 14810 at 4th explosion +4 (69 of 69), synth 6589.
  The next volley at expend +7 (61), then +12, and the next corner charge at expend +18 (46 of 49).

### 3.6 The meter and the expend [REC]
- Varbit 16570 (max 16571 = 96) rises only on crack-end ticks (every increase in 31 files is on a tick with
  `end` mapanims) by 1-8 per tick, and he heals the same amount that tick (3.3). On the shout tick before the
  expend each hit spends 16 and the rest stays: 22 -> 6, 35 -> 3, 38 -> 6, 59 -> 11, 62 -> 14, 68 -> 4, and
  0-15 / 48 / 96 -> 0 (59 of 59 drops, all at the 4th middle explosion +2).
- Per line: solo (the 1-2 player hp, 2,500) every unblocked corner line adds 8 (17 of 17 in
  `replays/bosses/tfa/OSRS-TFA-Played-Ocellus-Practice.bin` (288: 0 -> 8 with a heal splat 8 on him) and
  `replays/bosses/tfa/OSRS-TFA-Played-OcellusP1-Practice-Censer.bin`). Teams get less per line (3 players 2 / 4,
  4 players 2-8, 5 players 1-5, 6-8 players 1-3); middle lines there are no larger than corner lines, so solo
  middle lines are taken as 8 too (UNVERIFIED: no solo recording reaches a middle).
- Shout by meter value: 0-38 -> "Death... awaits..." (54), 48-68 -> "Eradicate..." (12), 96 -> "Embrace...
  annihilation..." (4).
- Expend damage: per hit a scripted projectile 4235 from his centre (starttime 2 + 6k, endtime start + 37
  within 3 tiles of his footprint, + 52 at 4+; heights 500 -> 124, curve scripts 10024 / 10018 / 10017: the sim
  flies it on a plain arc, slope UNVERIFIED) and a 4307 on the player at that end cycle: 39 near (51/51) or 54
  far (7/7), each next +6; each lands 17-19 (87 hits) at expend + floor((delay + 18) / 30): near +1, +2, +2; far
  +2, +2, +2, +3. Prayer has no effect. N = max(1, floor(meter / 16)) (meter 0-15 -> 1, 35-38 -> 2, 48-62 -> 3, 68
  -> 4, 96 -> 6; the formula is a fit). Synth 6589 at delay 2 (58 of 71). Wiki: "80+ ... if not enough tendrils
  were mitigated".
- The meter is the boss HUD's second bar.
- If his HP reaches 0 between the 4th middle explosion and the expend, the expend never comes (fight 36).

### 3.7 Movement [REC]
- Corners (SW tile of his 3x3): SW (4120,5666), NW (4120,5678), SE (4132,5666), NE (4132,5678); middle
  (4126,5672). Charges happen only on these 5 tiles (1449 of 1449).
- He walks 1 tile per tick, first stepping with the run's first volley: start +4 (30/30), T+3 after a corner
  explosion (every walk, 12 steps T+3..T+14), X+7 after the expend (40 of 41, 6 steps to X+12).
- Paths: from the spawn straight first, then diagonal (NW = N3 NW6 12/12, NE = N3 NE6, SW = W3 SW3, SE = E3 SE3);
  corner to corner a straight line or a 12-tile diagonal; middle to corner 6 diagonal steps.
- Corner tour (30 unique fights): each corner once per round of 4, the same order again (k-1..k-3 always differ,
  168 of 168; k == k-4 13 of 13). First corner NW 12, SE 6, SW 6, NE 6. The 2nd is fixed by the 1st: NW->SW,
  SE->NE, SW->NE, NE->NW. The 3rd: NW,SW -> NE 7 / SE 5 (rule UNVERIFIED); SE,NE -> SW; SW,NE -> NW; NE,NW -> SW.
  Orders seen: NW SW NE SE, NW SW SE NE, SE NE SW NW, SW NE NW SE, NE NW SW SE.
- A middle does not move the tour on: after the expend he walks to the corner whose charge set is next - the one
  he was walking to or standing on (fights 2, 3, 4, 6, 8, 9, 12, 15, 17, 19, 27, 33), or after a TO at T+3 the next
  corner of the order.
- Protect from Melee (npc headicon sprite 440 index 0) from the transform (30/30), from the first step at T+3
  (64/64) and from expend +1 (40/41); off when he settles on the corner (the stationary 14807 or 1-5 ticks after
  his last step, 132/132) and on teleport out. Melee does nothing while it is up (scythe 0 in 19 of 19, damage in
  136 of 136 without it).

### 3.8 End of P1 [REC]
- P1 HP never reaches 0: the HUD shows 1 and he transforms. At 0 he says "You... will disappear...", teleports
  to the middle if not there (out, in), and plays 14814 (2 after teleport in, 18 cases; or straight from a middle
  set). Then 14837 + spotanim 4268 at 14814 +7 (35 of 35): the npc becomes 16675, the HUD switches to the P2/P3
  pool (varbit 6100 = P3 base). P2 starts (section 9).
- At D the corner set's charges stop, but a middle set's pending explosion still fires (fights 5, 14, 37, 38:
  explosion at D+2..D+3). 14837 belongs to 16675's skeleton (2743): on 16674 it tears the model apart.

### 3.9 Facing [REC, 31 transcripts, npc info face blocks]
He faces the player only from the expend to the next volley. Counts are face blocks of npc 16674.
- Start: the intro npc 16671 is added `spawnangle=north` (40 of 40) and gets no face block before the first
  volley.
- Volley 14806: face reset (214 of 214 face blocks on that tick); he keeps his angle, then faces each step.
- On a corner he faces the room centre `coord=(4127, 5673)`: one tick after arriving (71 of 118) or two (18), or
  with the stationary 14807 (the rest; 44 of 44 face the centre). Corner charges and the explosion send nothing.
- Middle: teleport-in 14813 faces a coord 10 tiles from the centre, instant, in the first set's direction
  ((4127,5663) S, (4117,5673) W, (4127,5683) N, (4137,5673) E: 79 of 79). Each set's charge 14809 sends
  `angle = r * 512` (0 S, 512 W, 1024 N, 1536 E; +512 each set: 233 of 233), r being the set's crack rotation.
- Expend 14810: face the player (60 of 69), re-sent as the player moves, until the next volley's reset.
- End of P1 teleport: `coord=(4127, 5683)` instant, north (18 of 18).

### 3.10 Melee reach, routes and where melee goes [REC, 31 transcripts, recorder only]
Counted from the transcripts' npc/player tiles, the recorder's seqs (scythe 8056, mace 4503, maul spec 11124) and
the server's `set_map_flag` after each attack click (the route's end tile).
- Reach: every recorder melee swing at him came from a tile sharing a side with his 3x3 (P1 252, none diagonal or
  further; P4 all 12 side tiles of his corner, back sides included). The sim's `meleeReach` is this rule.
  P4 over the 20 "End..." phases in the index: 275 recorder scythe swings on a side tile, 21 of them on the tick
  it stepped there from 2 or 3 out (step and swing on one tick, as the engine does); every swing from 2+ tiles
  out of his 3x3 is a bow (163) or the Tonalztics special (thrown, range 6-7), aside from 9 scythe swings 3 out
  (target not checked; Void Rifts are melee targets there).
- Route: on an attack click at a still Ocellus the server's flag is the end of the sim's `findPath` over the room
  in 1252 of 1280 clicks (P1 507 of 513, P3/P4 745 of 767; the rest not checked). From the diagonal tile beside a
  corner it is the side tile along x (`ocellus.test.ts` pins the ten most common clicks).
- Corners: all 64 corner swings were on the four room-facing side tiles the crack lines cover (SW frame (1,3),
  (2,3), (3,1), (3,2)); the two end tiles (0,3), (3,0) held the recorder 1 tick of about 2,400 beside him and his
  back sides 0, though walkable (the P4 recorders melee from them). Players stand on the lines on purpose: a
  blocked line heals back (3.3) and keeps the meter down (3.6). The expert in
  `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-Ocellus-4raids-01.bin` 7162-7217 walks onto a
  new line every 2 ticks, swings between, steps 3+ out for the explosion and swings again at T+2.
- Middle: 74 swings, all between the 8-tick explosions (step out 3+ tiles on T, back on T+1 or T+2). The attack
  is kept through a middle teleport: in `...-4raids-01` 3794 the server routes the recorder to the middle with no
  new click.
- Ranged parts: his walks (Protect from Melee, 3.7): the same recorders switch to a bow. P4 o 0..20 (void under
  him + 1, deflect melee, 4.3): no melee swing beside him; bow / blowpipe shots from 2 (85) or 3 (77) tiles out
  of 179 within 5.

## 4. Phase 4 (the last quadrant)

### 4.1 Start [REC 20 phases]
- Handover from P3 (section 9): after the third quadrant destroy he teleports (`npc_tele`) at `E - 1` to the
  outer corner tile of the remaining quadrant and says "End..." at `E`. The tile is the P1 corner: SW (4120,5666),
  NW (4120,5678), SE (4132,5666) or NE (4132,5678) (20 of 20). He does not move again in P4 (19 of 20 phases all
  seqs on one tile).
- HUD HP at "End...": 0.231-0.260 of the pool (the 25% destroy threshold).
- First deflect `X0 = E + 3` (20 of 20). Npc 16668 is added at his centre tile (SW + (1,1)) at `X0` (once per
  phase).

### 4.2 The 60-tick cycle [REC]
Every cycle starts with seq 14863 at `X`; the next is at `X + 60` (74 of 74 gaps). All offsets below held in
every cycle recorded (counts are cycles):

| tick | event | counts |
|---|---|---|
| X | deflect in 14863 (synth 12497); 16668 plays `deflect_arena_range_start` (4349 SW quadrant, 4355 NW, 4361 NE, 4367 SE) | 94 |
| X+1 .. X+19 | `deflect_arena_range_loop` re-sent every 3 ticks (X+1, 4, 7, 10, 13, 16, 19) | 94 |
| X+2 | deflect loop 14864 | 93 |
| X+3 = F1 | wind 1: soul fragment start 14855; message "Ocellus manipulates your lifeforce!"; spot 4313 on each player; spot 4316 on him at F+1; orb mapanim 4311 | 93 |
| X+21 | deflect out 14865 (he lands); `deflect_arena_range_end` | 91 |
| X+24 = H1 | quadrant attack 14844 + style spotanim on him | 88 |
| X+31 | `deflect_arena_melee_start` (4352 / 4358 / 4364 / 4370), loops every 3 to X+47 | 94 |
| X+34 = F2 | wind 2: 14855 again; spot 4315 on him; orb mapanim 4309 | 85 |
| X+50 | soul fragment end 14856; `deflect_arena_melee_end` | 76 |
| X+52 = H2 | quadrant attack 14844 | 74 |
| X+59 | Void Rifts spawn (16678, seq 14896), not before X0 | 263 rifts |
| X+60 | next deflect | 74 |

It is purely time-based: no HP thresholds inside P4; he dies (seq 14872 + spotanims 4274/4275/4276) on whatever
tick his HP reaches 0 (10 kills at X+4 .. X+52). Killed while floating (o 0-20) he plays the deflect out 14865 on
the kill tick and 14872 three ticks later (6 of 6 deaths with a 14865 3 before them, o 4-24); killed on the ground
(o 40, 44) he dies at once.

Headicons through a cycle [transcripts, 15 files]: 15 (Deflect Melee) at X (73), 11 (Soul Split) at X+25 (67),
none at X+30 (65), 16 (Deflect Missiles) at X+31 (64), 11 at X+53 (57), none at X+59 (57). The sim cannot show
them yet (Needs from the engine).

### 4.3 Void floors [REC + WIKI]
- X .. X+21 ("range" arena on 16668): void on his footprint and 1 tile around it; he floats and uses
  Deflect Melee [WIKI]. Players range from 2+ tiles out [NOTES].
- X+31 .. X+50 ("melee" arena): void on the whole quadrant except his footprint and 1 tile around it; Deflect
  Range [WIKI]. Players stand within 1 tile and melee [NOTES].
- The rotation of the graphic follows the quadrant (0 SW, 90 NW, 180 NE, 270 SE: 2+11+3+4 phases).
- Deflects follow the headicons (4.2), by the tick the player attacks: melee swung at o 0-24 and ranged attacks
  fired at o 31-52 do 0 to him and their damage to the player as a typeless splat, with "Ocellus deflects your
  damage back at you!" and synth 5196. Recorded: a scythe swing at o 24
  (`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-08.bin` 2853: 9 on the recorder,
  three 0s on him the same tick), bow shots at o 31 and 37 (`...-Ocellus-04.bin` 3002 / 3068: 19 / 16 on the
  recorder the tick after the shot, 0 on him a tick later - the sim puts the splat on the landing tick). Magic
  is never deflected in the sim (UNVERIFIED: no magic attack under either icon recorded; the wiki names only
  Deflect Melee and Deflect Ranged).
- Void damage: no hit in any recording that is not explained by another attack (players stay off the void);
  the amount and tick are UNVERIFIED. The wiki only says "damaging".

### 4.4 Wind and the soul fragment (heal orb) [REC]
- At `F + 1` every player takes **floor(current HP / 2)** (hitsplat type 16; 110 of 112 exact, 2 off by 2-4).
  Not prayable. [WIKI agrees: "half of each player's current health, rounded down".]
- Orb: mapanim 4311 (`spawn_12_ticks`, after wind 1) or 4309 (`spawn_6_ticks`, after wind 2) at `F` with delay
  30, on a tile 3-8 from the player (4309: 4 tiles in 50 of 52); only its owner sees it [WIKI]. Always on the
  quadrant's floor inside the room box (113 of 113): region 16472's walkable map pockets just outside it
  (4109,5662-5664, 4116-4119,5654-5656 and their mirrors) never get one. Idle 4310 from
  F+13 (12-tick) or F+7 (6-tick), re-sent every tick while it lies. Walking onto it after it is idle: spot 4314
  on the player and a heal splat (type 6) **equal to the wind damage** (e.g. 48 -> +48), mapanim 4312; pickups
  F+8 .. F+24. Left alone it lasts 12 idle ticks [NOTES], despawns (4312) and he heals the wind damage the tick
  after: heal splats on him at o 29 (wind 1) and o 54 (wind 2), 52 over 15 files (e.g. 35 in
  `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-2raids-01.bin` 2409, the recorder's
  drain) [WIKI Strategies agrees].
  One fragment per player at a time: wind 1's is gone by F+25 (o 28), before wind 2 (o 34) [REC 113 of 113].
- Pickup tick [REC: recorder tile per tick vs 4312 + heal splat, 11 files]: tick T >= the first idle tick
  takes it when the player ended T - 1 on it (111 of 113; the 2 are the last wind before a recording ends), read
  before he moves on T. So ending the tick before the first idle tick on it is enough (8 of 113, no idle graphic
  sent then): `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-02.bin` ends 2358
  (F+12) on it, steps off on 2359 and is healed on 2359. On it only while it still spawns (F+7, F+8 of a 12-tick
  one) takes nothing (`...-2raids-01` 5027, `...-06` 2408). Arrival + 1 otherwise:
  `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-2raids-01.bin` reaches it on 2373,
  runs off on 2374 and is healed on 2374. A 2-tile run over it picks nothing up (1 of 1). The pickup leaves the
  attack alone: `...-Ocellus-06.bin` 2449 steps onto it by an attack click (opnpc2, scythe swing the same tick),
  healed 2450, swings again 2451.

### 4.5 Void explosions [REC]
- Spot 4340 on each player at `F + 3` (111 of 111).
- Six explosions at `E = F+6, F+8, F+10, F+12, F+14, F+16` (102-110 each): mapanim 4339 on **the player's tile of
  `E - 1`** (639 of 639).
- **Position on `E` decides: still on that tile at `E` -> hit at `E + 1` for 14-16** (153 of 153 hit; 155 of 169
  hits 14-16, 14 hits 6-12); off it at `E` -> no explosion hit (473 of 486; the 13 are other sources). So a player
  who steps every 2 ticks is never hit. Each player has their own explosions [WIKI].
- Perfect dodge [REC 178 winds, 15 files, recorder's tile per tick vs own attack seqs 8056 scythe / 426 bow, both
  5-tick]: after an attack on `E - 1`, a 1-tile step on `E` (ending 1 off the explosion tile) is followed by the
  next attack on `E + 1` in 179 of 188; standing still never before E+2 (0 of 22 at E+1), a 2-tile run never
  before E+3 (0 of 11). So players step and attack on alternate ticks through all six: an attack every 2 ticks
  with a 5-tick weapon. The attack on E+1 keeps its full cooldown (after the sixth, the next attack comes 5
  later). No graphic or varbit marks the dodge. The wiki words it as "attack cooldown halved (rounded up),
  making 5t weapons able to attack with a 2t attack speed"; built as the recordings show: the cooldown ends.
- Wiki: he takes 20% / 40% / 60% less damage from 3 / 4 / 5-tick weapons while they run. UNVERIFIED: own splats
  in the runs are lower but not by that (scythe splats mean 6.5 after a dodge vs 9.2 outside the runs, bow
  attacks 22.9 vs 28.3, nonzero); not built.

### 4.6 Quadrant attack (hybrid) [REC]
- Seq 14844 at H with one style spotanim on him the same tick: 4328 melee (54), 4329 magic (62), 4330 ranged (46)
  - uniform-ish random, UNVERIFIED rule. Wiki: melee = sawblade, ranged = outward arrows, magic = inward rays.
- Hits every player in the quadrant at `H + 5` (1-5 tiles out 53 of 53 [NOTES]).
- **Prayer on the hit tick `H + 5` decides**: matching protection on at H+5 -> 5-11 (95 of 97); off at H+5 ->
  20-51 (1 of 1 here, plus 2 on-prayer exceptions explained by a prayer toggled twice in one tick [NOTES]);
  off at H+3 or H+4 but on by H+5 still gave 5-11 (38 and 19 cases). [WIKI: "~6-7 prayed, 40+ unprayed"; he
  uses Soul Split while doing it.]
- Soul Split: an unprayed hit heals him its damage at H+7 (heal splats at o 31 / 59: 22 over 15 files, e.g. 51
  for the recorder's unprayed 51 in `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-01.bin`
  2265); a prayed hit heals nothing [WIKI Strategies: "if prayed against correctly ... not heal him"].

### 4.7 Void Rifts [REC]
- At `X + 59` of every cycle (none before X0), next to the next deflect: 2 rifts before the 2nd deflect, then 3,
  4, 5, 5, 5... (per cycle k = 1, 2, 3...: `min(k + 1, 5)`; 20 phases, no exception).
- Spawn tiles: 3-7 tiles from his SW tile in the quadrant (offsets such as (-3,0), (5,1), (-5,-3), (5,7)); exact
  rule UNVERIFIED (random free tiles).
- 44 HP [WIKI Void Rift 15383538: 44 HP, def 175, magic 300, 75% weakness]. Killed: death seq 14897, despawn.
  Not killed: detonate seq 14898 at spawn + 30 (12 of 12), despawn 2-5 later. The blast hits a player within 2
  tiles of the rift that tick with spotanim 4306 (delay 30) and synth 7387: 20 at 1 tile
  (`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-02.bin` 2612), 23 at 2
  (`...-Ocellus-04.bin` 3179); the 9 / 8 beside them were the prayed quadrant attack (H+5 falls on spawn + 30).
  Recorders 28+ tiles away took nothing (10 of 10). The reach between 2 and 28 and the range beyond 20-23 are
  UNVERIFIED. NOTES saw ~40 once. Killing one resets the killer's attack cooldown [WIKI].

### 4.8 Facing [REC, 15 transcripts with P4]
- After the third destroy he faces the room centre `coord=(4127, 5673)`, instant (73 of 73), before he lands
  on his corner.
- Deflect in 14863 (X): face the player he targets (94 of 94), re-sent as they move. Deflect out 14865 (X+21):
  reset (88), he keeps his angle; or a face angle (6, whether it equals his current angle is UNVERIFIED). Nothing else is sent until the
  next deflect, so quadrant attacks, winds and rifts come out facing where he landed. Death 14872: a face angle
  (10 of 10, his current angle).

## 5. Damage and decision summary

| attack | when | decided by | damage |
|---|---|---|---|
| P1 volley | T+3 (<= 4 tiles) / T+4 | protection prayer on the hit tick | 0 prayed; 8, 13 unprayed seen (wiki max 24) |
| P1 corner crack | charge +5 | on the line at charge +4 | 3-5 (blocks the line, healed back on the next attack); unblocked: he heals 8 solo |
| P1 middle crack A / B | charge +4 / +6 | on the line at charge +3 / +5 | 3-5 |
| P1 explosion | T+1 | within 2 tiles of his 3x3 on T | 25-35 |
| P1 expend | +1 .. +3 | meter only, prayer irrelevant | 17-19 per hit, max(1, meter // 16) hits |
| P4 wind | F+1 | nothing | floor(HP / 2), returned by the orb |
| P4 explosion | E+1 (E = F+6..F+16 even) | still on the tile of E-1 at E (1 tile off: next attack at E+1) | 14-16 |
| P4 quadrant attack | H+5 | matching protection prayer at H+5 | 5-11 prayed, 20-51 unprayed (healed to him at H+7) |
| P4 rift detonation | spawn +30 | rift not killed, player within 2 tiles | 20, 23 seen; ~40 (1, NOTES) |
| P4 deflect | the player's attack | melee o 0-24, ranged o 31-52 | the attack's own damage, on the player |
| P4 void floor | while on it | standing on void | UNVERIFIED |

## 6. Arena [REC tiles, NOTES]

- Plane 1, template regions 16471-16473 (x 4096-4159, y 5632-5823); the room proper is a disc about
  x 4115-4139, y 5661-5685, centre tile (4127,5673), with a 3-wide corridor south (x 4126-4128, y 5634-5660) from
  the arrival tiles. Spectators and the dead are moved to (4097,5633).
- Spawn points: intro / P1 (4126,5669); corners and middle as in 3.7; P2/P3 at (4126,5672); P4 on the remaining
  quadrant's corner tile.
- P3 splits the disc into four quadrants by removing the cross x 4126-4128 and y 5672-5674 (stepping stones only;
  quadrant floor = tiles 2+ off both arms); P4 uses one of those quadrants.
- Mask of every tile a recorder stood on during any Ocellus form (`.` stood on, `#` never - not proof of a
  wall; `m` = his middle footprint, also stood on), x 4115 (first column) to 4139:

```
5685 ########...###...########
5684 #######....#.#....#######
5683 ######.....#.#.....######
5682 #####......###......#####
5681 ####.......###.......####
5680 ###........#.#........###
5679 ##.....................##
5678 #..........#............#
5677 .........................
5676 .........................
5675 .........................
5674 #####......mmm.....######
5673 ##.##......mmm......##.##
5672 #####......mmm......#####
5671 .........................
5670 .........................
5669 .........................
5668 #.......................#
5667 ##.........#...........##
5666 ###...................###
5665 ####........#........####
5664 #####...............#####
5663 ######.............######
5662 #######.....#.....#######
5661 ########.........########
5660 ###########...###########
 ...  (corridor x 4126..4128 down to 5650 and beyond)
```

  The blocks at x 4115-4119 and 4135-4139 on rows 5672-5674 were never stood on in any fight (censers or wall,
  UNVERIFIED). Build the real collision from the cache (engine.md 3.6, cache.md 6) and diff it against this
  mask; the P4 recordings alone (268 tiles) show the cross removed and his 3x3 corner footprint never entered.

### 6.1 The Phase 4 room [REC, loc rows of 19 P4 starts in 15 files]
- No map rebuild between the room's entry and the end of P4: one `rebuild_region` copies template x 4096-4159,
  y 5624-5695, planes 0-2 onto themselves (rotation 0). Every change is a loc add on plane 1; no lighting or
  environment packet in the fight.
- The loc state at "End..." + 2 splits exactly (every P4 start) into: what P3 always leaves (the cross arms
  62927/62928/62950 replaced by `straight_collapse_01..04_empty` 62933-62936, The Blade 62706 by an invisible loc,
  the 12 stepping stones by blockers, range-blocking walls 85 along the arms); per destroyed quadrant its three
  `slice_collapse_<q>_01..03` (SW 62937-9, NW 62940-2, NE 62943-5, SE 62946-8, played 15030 when added; their own
  anim 15034-15037 is the one-frame collapsed pose), its floor slabs 62924-62926 replaced by invisible 29733 and
  84 floor-decoration blockers 44803; for the last quadrant its barrier pair 63000/63001 (own anim 14970) and a
  3x3 blocker under his corner (26209, walk-blocking: melee reaches him over it from any side tile, engine.md
  3.4). The censers (62693-62700) and P3 void pools (62701-62705) vary by raid and are
  left out. Built by `src/content/ocellus/room.ts`.
- Recorders' P4 tiles (rq `pos`, 250 tiles over the four quadrants) all lie in `inQuadrant` (2+ off the arms' centre
  lines), none on his 3x3.

## 7. Sounds [REC, packet synths only]

Most of his sounds are seq frame sounds (cache, not packets). Packet synths that come with a seq in >= 60% of
cases: expend 14810 -> 6589 (56/69), deflect 14863 -> 12497 (85/94), quadrant destroy 14859 -> 12489 + 12615,
soul fragment end 14856 -> 4424 (47/76). Counted again over the 34 transcripts: expend 6589 at delay 2 (58/71),
deflect 12497 (88/97), 14856 -> 4424 (49/78); magic volleys 12519 + 12520 (delay 30) (3.2), each crack line 12514
or 12515 at delay 60 and an area sound 12512 or 12513 at its end, 6419 when it ends under the recorder (3.3); a
deflected attack 5196 (4.3); a rift's detonation on a player 7387 (4.7). Ranged volleys, explosions and the
quadrant attack carry no packet synth tied to them.

## 8. Player loadouts [WIKI Strategies 15384266, REC]

- P1: "weakest to light and heavy ranged". Wiki order: Obligator, Ascension crossbows > Twisted bow / Toxic
  blowpipe, Scythe / Inquisitor's mace > Soulreaper axe, Emberlight > Abyssal bludgeon. Blowpipe keeps attacking
  while stepping on cracks; Twisted bow while he walks. Recorded player projectiles on 16674 (31 files): dragon
  arrows 1120 (tbow) x217, dragon darts 1122 x199, amethyst darts 1936 x228, glaive special 2727 x158 (new raid
  crossbow), thralls 1908, Sanguinesti heal 1542 - a ranged-heavy P1 with thralls.
- P3/P4: crush (Scythe of Vitur, Inquisitor's mace, Elder maul spec), ranged for the floating windows (Twisted
  bow 1120 x605 on 16677, amethyst arrows, Bow of Faerdhinen 1887), blood fury / Sanguine scythe; Protect from
  Melee by default, magic/missiles flicked for the quadrant attack.
- Armour per wiki: Torva / Oathplate / Inquisitor melee, Masori ranged, Ancestral for the magic switch;
  Rondache or Avernic defender; prayer potions, Saradomin brews ("foul liquid" in P4 = TFA's own potion).
- Presets (`src/content/ocellus/index.ts`, both phases): the five "Example setups" of the wiki Strategies page
  (oldid 15385350, left to right) as item ids - worn gear, inventory in slot order, rune pouch runes; Tonalztics
  and Eclipse drop the wiki's sanfew serum (nothing in the fight poisons) so wielding their 2h melee weapon
  (Obligator, Abyssal bludgeon) has a slot for the worn book / buckler. Not in the
  engine: spells (the Ice ancient sceptre's barrages, Book of the Dead thralls, the pouches' runes), weapon
  animations of the Tonalztics of Ralos, Abyssal bludgeon and Zamorakian hasta (they attack with the unarmed
  seq), the Obligator's reach and extra damage rolls (crush interface with a 3-tick Smash, blunt seq UNVERIFIED),
  the specs of every new weapon (Ascension crossbows, Scorching bow, Emberlight, Crimson kisten, Elder maul ...
  use their interface's seqs), and the enchanted effects and projectiles of dragon and ascension bolts.

## 9. Transitions in and out [REC, NOTES]

- P1 -> P2: 3.8. P2 (16675, centre (4126,5672)): portal volleys for three quadrants, P2 first set +11, first
  volley +15 after the transformation [NOTES]; out of scope here.
- P3 -> P4 (20 of 20): the third "Obliteration..." or "Run... It matters not..." with quadrant destroy in 14859
  (+ spot 4331, synth 12489/12615) at `E - 18`, loop 14860 at `E - 16`, unleash out 14862 + one of "This end...
  comes..." / "Everything... ends..." / "You can't... escape... the end..." at `E - 7`, teleport to the last
  quadrant corner at `E - 1`, "End..." at `E`. The destroyed quadrant kills anyone still on it (wiki; NOTES:
  blocked from D+13, last tick on it D+11).
- P3 destroys happen at 75%, 50%, 25% of the pool [NOTES: HUD 74-76%, 48-51%, 24-26%], so P4 always starts at
  about 25%.

## 10. Wiki disagreements and open points

1. Wiki "Monster ID 16673,16674" for P1: 16673 is `tfa_ocellus_intro_met`; the fight npc is 16674 and the
   pre-fight npc in the room is 16671 (the wiki's Hooded Figure 16672).
2. Wiki "seven tendrils ... healing charges": recordings agree (3.3: 3-5 per blocked crack, healed on the next
   attack).
3. Wiki "At 66% and 25% shield": recordings agree, on the whole percent (3.5), checked on each 5-tick slot.
4. Wiki "Embrace... annihilation ... numerous projectiles 80+" vs "Death... awaits ... one projectile 17-18":
   recordings show a third shout "Eradicate..." (meter 48-68, 3-4 hits) and 2 hits at meter 35-38 under "Death...
   awaits..."; the count fit in 3.6 is ours.
5. Wiki P4 "Ocellus takes 50% / 60% reduced damage during explosions" (the page and Strategies disagree; the
   current Strategies says the max hit drops with the cooldown cut), the half-cooldown dodge reward, void floor
   damage: UNVERIFIED. The orb heal going to the boss: recordings agree (4.4).
6. Wiki P4 "rifts ... amount increases every time": measured 2, 3, 4, then capped at 5.
7. Not measured: the P1 style rule, the 3rd corner from NW,SW, the solo meter per middle line, whether crack
   lines aim at players, void floor damage, rift spawn tiles and blast reach past 2 tiles, whether magic is
   deflected, the expend projectile's curve, the teleport fade's end values (transparency over cycles 30-45
   out, 0-20 in; the sim fades him fully out and back in, `TELEPORT_FADE` in data.ts).
8. The wiki has moved on since 2026-10-28: Ocellus oldid 15422202, Strategies oldid 15430133 (28 Oct: offensive
   stat reduction capped at 50%; the healing-charges text; P4 Defence 166 and +100 ranged / magic defence).
9. Wiki P1 max hit now 36 (Ocellus 15422202) against 24 before; recordings show no unprayed volley over 13.

## 10.1 Needs from the engine

- Npc headicons for Deflect Melee, Soul Split and Deflect Missiles (headicon group 440 indices 15, 11, 16):
  `OverheadIcon` has no such values, so P4 shows no headicon (timeline in 4.2).
- Scripted projectiles (curve scripts) for the expend's 4235; it flies on a plain arc.

## 11. State machine for an implementer

```
P1_START (16671 -> 16674 at (4126,5669)), t0 = now:
  hp = P1 table by team; meter = 0; thresholds = [66, 25] (whole percent); tour = 4 corners (3.7); Protect from Melee on
  RUN(t0 + 4, real 2)      # slots +4 +9 (+14 empty), charge +15

RUN(first, real): slots first + 5i for i in 0..real (the last one empty); charge = last slot + 1
                  walk toward the tour's next corner from the first slot, straight then diagonal (3.7)

P1 EACH TICK (in order):
  if hp would reach 0 (it stops at 1): say "You... will disappear..."; drop everything but a middle explosion;
              if not at middle: teleport (out D+2, in D+5); seq 14814 (D+7, or D+3 in the middle);
              +7: transform to 16675, seq 14837, spot 4268 -> P2; return
  walk 1 tile toward walkTarget unless charging / teleporting / at it; a tick after arriving face the centre and
  drop Protect from Melee
  resolve pending: cracks (on line at decide tick -> 3..5 at end, a healing charge; else meter += 8 and he heals 8),
                   explosion hits, volley hits (prayer read on the hit tick), expend hits
  if now == a slot:
      if thresholds and floor(hp * 100 / max) <= thresholds[0]:
          thresholds.pop(0); seq 14812 + spot 4266; +4: seq 14813 + 4267 at (4126,5672); MIDDLE from in +4
      else if a real slot:
          style = choose(magic, ranged)            # first magic 26/30, keep 209/272, rule UNVERIFIED
          seq 14806 (14807 on the last real one unless the empty 14807 follows); spot 4228/4231
          for each player p: proj 4229/4232 centre -> p.tile, end = 95 if d<=4 else 125
                             hit p at now + end//30, prayer read then, max 24
      else: the empty slot: 14807 (no projectile) by the corners (3.2)
  if now == charge and at corner: CORNER_SET(now)
  the player's attack: heal the stored crack damage on its tick

CORNER_SET(C0): for k in 0..6 at C0+2k: seq 14809; a line (3 tendrils, 3.3); crack mapanims;
                decide at +4 (on line), hit/meter at +5
                shout at C0+15; at C0+18 seq 14811 + spot 4261: hit 25..35 at +1 to players within 2 of 3x3;
                floor 4262-4265 at +1 on the 40 ring tiles
                tour moves on; RUN(C0+21, real 3); Protect from Melee with the first step

MIDDLE(at M0 = teleport-in + 4): for s in 0..3 at M0+8s: seq 14809; lines A (now) and B (+2), the previous
                set's turned 90 deg clockwise; A decides +3 hits +4, B decides +5 hits +6;
                explosion at M0+8s+6 as above
                at the 4th explosion +2: shout by meter (<48 "Death... awaits...", <96 "Eradicate...",
                96 "Embrace... annihilation..."); meter -= 16 per hit (keep its value for the hits)
                at the 4th explosion +4: seq 14810, synth 6589 delay 2; max(1, floor(meter/16)) projectiles
                4235 (start 2 + 6k) + graphics 4307 per player, delays 39 / 54 (+6 each), hits of 17..19 at
                expend + (delay + 18) // 30
                expend +1: Protect from Melee; RUN(expend+7, real 2) to the same tour corner

P4_START (after the third destroy; E = "End..." tick, he stands on the quadrant's corner tile):
  X = E + 3; cycle = 0; add npc 16668 at his centre tile

P4 EACH TICK (o = now - X, cycle repeats at o = 60 -> X += 60, cycle += 1):
  o == 0:  seq 14863; 16668 range-arena start (rotation by quadrant); void = his 3x3 + 1 ring until o 21;
           deflect melee (attacks swung o 0..24), headicon 15
  o == 2:  seq 14864
  o == 3 or o == 34 (F): seq 14855; for each player: wind = floor(hp/2) at F+1; spot 4313;
           orb at a free tile 3..8 away (4311 at o 3, 4309 at o 34), idle F+13 / F+7 for 12 ticks, taken on T by
           the tile of T-1 (T from the first idle tick),
           heals the wind amount; left alone it despawns and he heals that amount a tick later; spot 4340 at F+3;
           explosions at E = F+6..F+16 step 2: tile = player's tile at E-1, mapanim 4339 at E,
           hit 14..16 at E+1 if the player is on it at E; 1 tile off it at E: attack cooldown ends (4.5)
  o == 21: seq 14865 (lands), void under him ends
  o == 24 or o == 52 (H): seq 14844 + style spot (4328 melee / 4329 magic / 4330 ranged, random);
           at H+5 every player in the quadrant: matching prayer on -> 5..11 else 20..51, healed to him at H+7
           headicon 11 at H+1; none at o 30
  o == 31: void = whole quadrant except his 3x3 + 1 ring until o 50; deflect missiles (attacks fired o 31..52),
           headicon 16
  o == 50: seq 14856
  o == 59: spawn min(cycle + 2, 5) Void Rifts (seq 14896, 44 HP); each not killed by spawn+30 plays 14898
           and hits players within 2 tiles (20..23, 4306, synth 7387); headicon off
  deflected attack: 0 on him, its damage on the player, message + synth 5196
  on hp <= 0: seq 14872 + spots 4274/4275/4276 (floating, o 0..20: 14865 now, 14872 3 later); fight over
```

Sources: replay index tables (events, positions) queried 2026-10-28 over the 31 Ocellus transcripts listed by
npc 16674 / npc 16677, re-checked 2026-10-29 over 30 unique P1 fights (same-raid copies removed by their
event sequence); wiki Ocellus oldid 15383967 (now 15385085), The_Fractured_Archive/Strategies oldid 15384266 (now 15385217),
Void_Rift oldid 15383538 (rendered 2026-10-28); `docs/skeletal.md` (cache 2746 ids,
models, skeletons); the maintainers' earlier notes. Re-measured 2026-12-11 straight from the 34 Ocellus
transcripts (meter and heals, thresholds, expend projectiles, sounds, P4 headicons, deflects, heals to him,
rift blasts, deaths); wiki Ocellus 15422202 and Strategies 15430133.
