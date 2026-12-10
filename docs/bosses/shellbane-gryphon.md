# Shellbane Gryphon

The Slayer boss in the cave in the centre of the Great Conch (released 19 November 2025). Solo, instanced, one
4x4 npc; melee with an occasional ranged attack, and three specials: whirlwinds, corrosive spit, knockback.

Sources:
- [REC t] `replays/bosses/OSRS-ShellbaneGryphon` transcript, rev 239, 10 kills in a row (kc 387..396), tick numbers
  of that transcript. The player is heavy, wears the tortugan shield and prays Protect from Melee throughout; no
  knockback, no whirlwind burst and no hit taken from a whirlwind appear in it.
- [QREC t] `replays/community/quests/OSRS-TroubledTortugans-3456-rev235` transcript, rev 235: the quest's gryphon
  on the Little Pearl (npc 15010, the same attack seqs and projectiles), one fight t2456..t2542, mostly with the
  player out of his reach.
- [W] the wiki, fetched 2026-12-10: `Shellbane_gryphon` (oldid 15387213), `Shellbane_gryphon/Strategies` (oldid
  15429021).
- [CACHE] dumps of the default cache (npc, seq, loc defs, region 12682 collision).

Code: `src/content/shellbane-gryphon/` (`data.ts` holds every number with its source).

## 1. Ids

| What | Id | Source |
|---|---|---|
| Npc "Shellbane gryphon", size 4, level 235, def scale 84 | 14860 | CACHE, REC |
| Stand / walk | 12548 / 12550 | CACHE npc def |
| Spawn, melee, spit, ranged, whirlwind, death | 12546, 12552, 12553, 12554, 12555, 12557 | CACHE names, REC |
| Ranged projectile / impact on the player | 3459 / 3460 | REC t60 |
| Spit projectile; splashes n, e, s, w, nw, ne, se, sw | 3461; 3462..3469 | REC t56, t59, CACHE names |
| Whirlwind locs, inactive strength n = 57915 + 2n, active = 57916 + 2n (1x1, interact type 0) | 57917..57926 | CACHE, REC t92, t332 |
| Whirlwind seqs: spawn 12560, grow n -> n+1 12561 + n, inactive idle 12565 + n, to active 12570 + n, active idle 12575 + n, explosion 12580 + n | 12560..12585 | CACHE names, REC |
| Sounds: 10762 each hit he takes, 10765 ranged impact (delay 60), 10775 a whirlwind forms, 3870 whirlwinds turn active, 10770 the spit lands (area sound on its tile, range 9) | | REC |
| Tortugan shield (worn in the cape slot) | 31398 | REC appearance `wearpos=back` |

All the boss seqs share skeleton 2533 with the stand seq (CACHE), so the boss select showcase plays melee, ranged,
spit and whirlwind.

## 2. Arena

Region 12682, plane 0, no rotation (REC t37 `build_area`, every chunk from (3136, 8832)). The player teleports in at
(3168, 8874); the gryphon spawns with its SW tile on (3178, 8874) facing west (REC t37 and every respawn). The open
floor is about x 3168..3188, y 8868..8880 (CACHE collision).

## 3. Stats

Levels 400 hp, 160 Attack, 210 Strength, 120 Defence, 150 Ranged, 100 Magic (CACHE = W). Bonuses (W): +20 ranged
attack; defence +10 stab, +20 slash, +40 crush, +100 magic, +60 ranged; 50% air weakness; immune to poison and
venom. Max hit 22 (melee and ranged), 30 knockback.

## 4. Attack cycle

- Attack speed 5 (W): 94 of 97 recorded gaps; the three 6-tick gaps are all in the first kill (t43, t49 walking
  into reach, t60 after the player stood under him on t58), so he does not attack from under.
- First attack 3 ticks after the spawn when the player is already in reach (REC, 9 of 10 kills; the first kill
  walked in first). He walks to melee reach and attacks only from there (REC t37..t43: due on t40, still walking
  at distance 3 on t42), and swings on the tick he steps into reach, from the new tile (REC t49: step north-east
  and melee on one tick).
- Every one of the 106 recorded attacks came with the player on a side tile at the start of the tick (npcs act
  before the player moves); none from under him or diagonal. With the player under him on a due tick he does not
  attack (REC t48, t59); he walked off once (t44, not due) and stood still twice (t48, t59).
- Blocked from stepping closer, he attacks from where he stands on his 5-tick clock: ranged in place of melee,
  specials as usual (QREC t2476..t2541: 13 ranged, a whirlwind and a spit at 2..5 tiles while he did not close in, e.g. three attacks t2491..t2501 from one tile at 2 tiles).
- Melee lands on the attack tick (REC t43, t65 ...). With the tortugan shield and Protect from Melee every one of
  them was 0 (REC). Without the shield the wiki says it does heavy damage through the prayer, with the message
  "The gryphon's attacks are devastating! You need some sort of protection!".
- Ranged: projectile 3459 start 34, end 60 cycles, 390 -> 124 high, angle 10, progress 128; impact 3460 on the
  player at delay 60; the hit lands 2 ticks after the seq (REC 7 of 7, e.g. t385 -> t387 for 12 through melee
  prayer).
- Pattern (REC, per kill, m melee, r ranged, S spit, W whirlwind): `mmSrmmmmmWr`, `rmmmmmWrmm`, `mrmmmmmmmS`,
  `mmmmmmWmmmmmmm`, `mrmmmmmWmm`, `rmmmmmmmS`, `mmmmmmSmm`, `mrmmmmSmr`, `rmmmmmmWmmm`, `mmmmmWmrmmmSr`. Fitted
  (not a known rule): a special every 6..9 attacks, whirlwind and spit evenly (6 and 6), ranged 1 in 8 of the
  other attacks (12 of 94). The quest fight fits it too: `mmmmrWrrrrrrrSrrrr`, specials on attacks 6 and 14
  (QREC). An independent per-attack roll at the overall 12-in-106 rate would put ~5.6 specials in the first five
  attacks of the 10 kills and leave about 3 kills with none; the recording has 1 there and every kill has one.

## 5. Corrosive spit

REC t54, t252, t499, t563, t637, t818: seq 12553 on T; projectile 3461 on T + 2 to the player's tile (start 0, end
90, 220 -> 15 high, angle 6, progress 320); on T + 5 the splash (the eighth of a turn nearest the direction from
the tile to the boss's centre, 5 of 5), the area sound 10770 on the tile (range 9, 6 of 6, dodged ones too) and the check, read before the player's move that tick (t823: stepped off on
the landing tick, still hit). On the tile: "Your armour has started to corrode!", then six hits at +0, +7, +13,
+19, +25, +31 and "Your armour stops corroding." at +32 (t568..t600, t504..t535, t642..t673). Every recorded
corrosion hit was 3; the wiki gives 3..12 by ranged defence (~125 bonus = 3) and says unequipping everything
clears it. Corrosion goes on after the boss dies (t579 death, hits to t599).

## 6. Whirlwinds

REC t90, t159, t312, t415, t714, t788; W Strategies:
- Seq 12555 and "The gryphon aggressively flaps its wings..." on T; he keeps attacking normally.
- A whirlwind at the player's tile on T + 2 and every 3 ticks after, five in all, read before the player's move
  (t317, t95). One already on the tile grows a strength instead (loc swapped, grow seq). Idles re-sent 3 ticks
  after a spawn, 2 after a grow (t98 -> t101, t317 -> t319).
- 6 ticks after the last one all turn active (loc swapped to the active id, seq 12570 + n, sound 3870; t326 ->
  t332), idle re-sent 2 ticks later.
- While active they hurt every tick the player stands on one, and 15 s (25 ticks) after turning active they burst
  with "The whirlwinds explode outwards in a large gust of wind!" (W):

| Strength | Per tick | Burst | Burst radius |
|---|---|---|---|
| 1 | 2-3 | 20-24 | 0 |
| 2 | 5-6 | 25-29 | 1 |
| 3 | 8-9 | 30-39 | 2 |
| 4 | 10-12 | 40-49 | 3 |
| 5 | 11-15 | 50-70 | entire cave |

- When he despawns the whirlwinds go (REC t356, replaced by an invisible loc).

## 7. Knockback (wiki only)

Under 40 kg worn: he throws the player back for up to 30, unavoidable. 40 kg or more: he is stunned 2 ticks; an
attack in that window knocks him back a tile and readies the player's next attack, else "The gryphon regains its
focus and strikes!" and the knockback lands anyway. Heavy players see the other two specials far more often.

## 8. Death

Death seq 12557 on the tick after the killing hit, despawn 5 ticks later (REC t101 -> t106, every kill); respawn 20
ticks after that (REC, W) - the sim runs one kill.

## 9. UNVERIFIED

- The special schedule (every 6..9 attacks, even whirlwind / spit split) and the 1 in 8 ranged share are fits to
  10 kills, not known rules; the knockback share (heavy 1 in 20, light 1 in 3).
- Knockback: seq (melee seq used), throw distance (2 tiles), landing tick (the attack tick), stun graphic (none
  drawn), the push direction (away from the player, diagonal allowed).
- Melee damage without the tortugan shield (the full 0..22 roll through Protect from Melee) and when the warning
  shows (first melee).
- Corrosion damage scaling with ranged defence (a flat 3..12 roll); no corrosion when nothing is worn on landing.
- Whirlwind hits: tick and burst damage read in the tick's first step; bursts of several whirlwinds stack; the
  explosion seq and loc removal 2 ticks after; no second whirlwind special while one is up; capped = false.
- Blocked out of reach: no range limit on the ranged attack (recorded up to 5 tiles), the knockback turned into a
  ranged attack there; from under him he waits (never steps off).
- Diagonal to him he walks (never recorded either way).
- No defend seq on hits (none recorded), no block seq for the player from his attacks (the engine's).

## 10. Needs from the engine

- An item row for the tortugan shield (31398, cape slot): the `Tortugan shield` option stands in for it; the
  fight also reads a worn 31398 when it exists.
- Worn equipment weight on the player state (or `ObjDef.weight`): the `Worn gear 40 kg+` option stands in for it.
- A forced player move (the knockback throw is a teleport with `placePlayer`).
