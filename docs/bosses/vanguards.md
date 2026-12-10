# Vanguards (Chambers of Xeric) - solo

Code: `src/content/vanguards/` (export `vanguardsEncounter`). Numbers live in `data.ts` with their source.

## 0. Sources

| recording | world / rev | team | mode | vanguard ticks |
|---|---|---|---|---|
| `replays/bosses/cox/OSRS-COX-CM.bin` | official, 240 | trio | CM | 2490..3151 |
| `replays/bosses/cox/OSRS-COX-CM2.bin` | official, 240 | trio | CM | 2258..2924 |
| `replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin` | Grid Master, 234 | solo | normal | 701..795 |
| `replays/bosses/cox/OSRS-COX-Solo.bin` | official, 242 | solo | normal | 674..977 |

- The CM files are trios whose recorder fought from one side: npc forms, seqs, projectiles and positions only.
  The Grid Master file is the one solo normal-mode fight with full npc data (its player is boosted: player damage
  there is no evidence). The official solo transcript decodes npc movement and seqs poorly (rev 242): only its
  hitsplats, headbars and swirl spotanims are used. `OSRS-COX-CM3` and the 4-player Grid Master file were not used.
- Wiki Vanguard oldid 15402259 for stats, max hits and the heal threshold. "n/N" = rule held on n of N cases.
- The room is rotated in every recording (chunk rotation 3 in CM, CM2 and 843, 1 in the solo). The transcript's
  template coords inside a chunk of odd rotation come out turned 180 degrees within the chunk: the true template
  tile is the chunk base + (7 - x, 7 - y) of the local offset. Corrected that way the player's path is continuous
  (843: 5 jumps in 221 steps, all region changes) and the projectile sources sit on the npc centres.

## 1. Room

- Template region 13139, plane 0 (the CM and CM2 room). Floor about x 3306..3320, y 5321..5339; the player comes
  in up the south corridor (x 3313..3315) and leaves by the north passage. The 843 fight used another layout of the
  room in region 13395 (centres 3348,5325 / 3338,5325 / 3342,5332).
- Three spots, SW tiles 3308,5324 / 3316,5329 / 3309,5333 (projectile sources = centres 3309,5325 / 3317,5330 /
  3310,5334). Every rise in CM and CM2 is on one of them.
- Which style starts on which spot: random in the sim (UNVERIFIED; 843 had ranged east, melee west, magic north).
- After the last death: the Vanguard judgement book (loc 30026) appears 8 ticks later (CM2, 843; CM 14) on
  3312,5339 (CM's tile, corrected as above).

## 2. Npcs and seqs (cache)

- 7525 dormant (stand 7427, no ops), 7526 moving (stand 7430, walk 7429), 7527 melee, 7528 ranged, 7529 magic
  (stands 7439 / 7444 / 7434). Size 3. One skeleton (framemap 1669) for every seq.
- Emerge 7428 (3 ticks), heal 7431 (5), death 7432 (3). Per style up / defend / attack / down:
  magic 7433 / 7435 / 7436 / 7437, melee 7438 / 7440 / 7441 / 7442, ranged 7443 / 7445 / 7446 / 7447.
- Stats (wiki, normal mode scaled for one max-combat player): 180 hp, 150 attack / strength / ranged / magic, 160
  defence. Defence: magic 315/340/400 stab/slash/crush, 110 magic, 50 ranged; melee 150 all melee, 20 magic, 400
  ranged; ranged 55/60/100, 400 magic, 300 ranged. Attack bonuses: magic +40, melee +20, ranged +40. 843's
  hitsplats fit 180 (headbar fills 23/30 after 42 damage). Immune to poison and venom (wiki).

## 3. Rise and dig

- Dormant until the player is within 5 tiles of one (843: emerge seq on the tick after the player stood 5 tiles
  from the nearest; once, UNVERIFIED rule). Emerge E, combat forms with their up seq on E+5 (843, 3/3).
- First attack 5 ticks after each rise, then every 4 (843 and CM2, every rise; wiki speed 4). The melee one first
  steps on U+1 (843).
- All three dig on one tick: the style's down seq and the moving form. Up time before a natural dig, rise to dig:
  15, 19, 19, 19, 19, 19, 23, 23, 27, 27, 27, 31 ticks (CM, CM2, 843) - always 15 + 4k; the sim picks one of
  15 / 19 / 23 / 27 / 31 (UNVERIFIED spread; Mod Ash: "20 - 36 ticks, I think").
- Dig D to the next rise: 10 (CM 6/6, CM2 9-11, 843 9 and 10). They move underground from D+3 (843), up to 2
  tiles a tick, and rise on the next spot.
- Every dig moves all three one spot round the triangle, all the same way; CM2 shows both directions, so the sim
  picks one at random each dig (UNVERIFIED pick).
- Underground they have no Attack op. A hit already in flight still lands; a fatal one leaves 1 hp (wiki; 843
  t778: 100 damage on a vanguard with about 74 left, headbar 1/30 after).

## 4. Attacks

- Max hits (wiki): magic 22, melee 18, ranged 22 (CM 33 / 27 / 33). Protection prayers reduce but do not block
  (wiki); the sim rolls 0..half the max hit (UNVERIFIED; the official solo's prayed hits were 1-10).
- Melee: seq 7441 and sound 3308 at its centre; three hits on the attack tick (843, every attack in reach);
  walks into reach. Melee type UNVERIFIED (crush).
- Ranged: seq 7446, sound 239 at the centre; projectiles 1334 at the player and 1333 / 1332 at two other tiles,
  start 23 / 25 / 26, angle 10 / 16 / 19, progress 96, height 100 -> 5, end 40 + 6d for every one (46/46, d =
  Chebyshev from the vanguard's centre to the player, 2..9). Hit on the player and splash 305 floor(end / 30)
  ticks later (92/92 off-tile splashes; 843 player hit +2 for end 70). Splash 305 shows on the player too (delay =
  end). Landing sound 360 (range 8): at the player delayed by end; on the off tiles 3 and 6 cycles into the landing.
- Magic: seq 7436, sound 3530; three 1331 bolts, start 45 (main) / 30, angle 60 / 61 / 62, progress 64, height
  150 -> 5, end 21 + 25d (42/42, d 2..11). Hit floor(end / 30) later (68/70 off-tile blasts); blast 659 on the off
  tiles 10 cycles into the landing tick, sound 156.
- The two other projectiles land one on a tile 2 and one 4 tiles (Chebyshev) from the player (88/88). Whether a
  player standing there is hit is UNVERIFIED; the sim draws them only.

## 5. Heal reset and swirls

- When the living vanguards' hp percentages differ by 40% (wiki, groups of four or less) they all dig at once:
  843 t741, 76% / 36% / 20% after a hit, two dug that tick and the third the next. Heal seq and heal splats to
  full on D+4 (3/3), rise on D+12 (3/3), one spot round like any dig. The sim checks on every hit while they are
  up and digs all three on that tick; dead vanguards do not count (UNVERIFIED).
- Swirls: spotanim 57 on a vanguard whose hp is too high, 56 on one too low, every 2 ticks (843, official solo).
  Seen at drifts of 21-35%, never at 10%: the sim shows them from 20% (UNVERIFIED threshold), 57 on each one 20%
  above the lowest and 56 on each one 20% below the highest.

## 6. Team scaling

- A raid scales hp and stats with the party; the sim is solo (180 hp). Challenge Mode (wiki: 280 hp, max hits
  33 / 27 / 33) has no recorded solo numbers and no option.

## 7. UNVERIFIED (open)

Wake range rule; starting styles per spot; up-time spread (15 + 4k picks); shuffle direction pick; prayed damage
(half); melee hit type; off-target tiles hurting a player on them; heal check timing (same tick for all) and dead
vanguards in the drift; swirl threshold; team scaling.

## 8. Needs from the engine

None: the fight uses `transformNpc`, `setNpcAttackable`, `moveNpc` and `queueHit` with a `prayed` range.
