# Vasa Nistirio (Chambers of Xeric) - solo

Code: `src/content/vasa/` (export `vasaEncounter`). Numbers live in `data.ts` with their source.

## 0. Sources

| recording | world / rev | team | mode | room layout | what it gives |
|---|---|---|---|---|---|
| `replays/bosses/cox/OSRS-COX-CM.bin` | official, 240 | trio | CM | 3296 | wake, 1 special, 1 crystal destroyed |
| `replays/bosses/cox/OSRS-COX-CM2.bin` | official, 240 | trio | CM | 3296 | wake, 1 special, 3 crystals destroyed, kill |
| `replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin` | Grid Master, 234 | 4 | normal | 3296 | wake, 5 specials, 4 finished siphons |
| `replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin` | Grid Master, 234 | solo | normal | 3264 | wake, 1 special, kill |

- `replays/bosses/cox/OSRS-COX-Solo.bin` has no Vasa room; `OSRS-COX-CM3.bin` has it but its npc tiles do not map
  (unused). No official normal-mode recording: normal rules come from the Grid Master files, which keep boss timing
  but boost the player (their damage numbers are no evidence). The official files are CM trios: timing only, and it
  matched the normal files tick for tick.
- Wiki: Vasa_Nistirio oldid 15420277 (stats, solo blast rule, siphon), Glowing_crystal oldid 15315326.
- "n/N" = held on n of N recorded cases. S = the tick of the special's cast seq 7409.

## 1. Room and coordinates

- Template region 13138, plane 0; the room is chunks x 3296..3327, y 5280..5311. Floor from the cache collision:
  x 3299..3323, y 5281..5306, entrance from the south along x 3311-3312. A second layout (x 3264..3295, y 5280..5303)
  is only in the solo Grid Master file; it is not built.
- Every recording builds the room rotated (chunk rotation 3 in the CM files, 1 in 820). Their tiles are mirrored
  inside each chunk on both axes: template = chunk origin + 7 - local. Checked against the cache: with it the fire
  sits on the entrance corridor, the crystals on the four 4x4 blocked floor squares, and the blast ring is centred on
  the rocks. Multi-tile actors and locs then report their north-west corner (rotation 3) or south-east corner
  (rotation 1); the south-west tiles below are corrected. Recorded loc rotation minus the chunk rotation gives the
  crystals' rotations (SW 1, SE 3, NW 2, NE 0; the two layouts agree).
- Vasa (5x5) rests with his south-west tile on 3309,5294, centre 3311,5296 (8/8 specials there).
- Crystals (4x4, loc 29775 off / 29774 lit, npc 7568 while lit): SW 3301,5285, SE 3319,5285, NW 3301,5302,
  NE 3319,5302. All four start off (locs added on entry).

## 2. Npcs, seqs, graphics

- Npcs: rocks 7565 (stand 7407, no Attack op), walking 7566 (stand 7416, walk 7411), siphoning 7567 (stand 7413),
  glowing crystal 7568 (size 4, no seqs). Lobby: 7566.
- Seqs: 7408 wake, 7409 special cast, 7410 blast, 7412 siphon start, 7414 siphon end, 7415 death (3 ticks). All of
  them and the stand seq share framemap 1666 (cache). No seq goes with a boulder.
- Player on S: seq 3865 + spotanim 1296 (3/3); on the teleport: spotanim 245 at height 124 (8/8).
- Blast: projectile 1327 from the centre to the 8 tiles 3 off it (corners and sides), starts 8 cycles apart, end 125,
  heights 420 -> 10, angle 0, progress 30 (8/8); impact mapanim 1328 on S+12, delays 0, 3, ..., 21 in launch order.
  Order: clockwise from the south-east (820, 843; CM2 starts at the north-west).
- Boulder: projectile 1329 from the centre, start 0 (5 and 10 for the 2nd and 3rd target), end 90, heights 150 -> 10,
  angle 5, progress 30; impact mapanim 1330 on landing.
- Sounds (area, range): wake 1724 (15) + 1595 (15, delay 15); blast cast 1781 (15), landing 3428 (15, delay 5);
  boulder 781 (15) at the centre, landing 1021 (8) on the target; siphon pulse 2885 (12); step 3834 (12) twice a step,
  delay 0 and 5..9 cycles (843 t1303-1314, 13/13). Local:
  199 on S, 2727 on the teleport.
- Messages: "Vasa Nistirio has blocked your use of prayers." (refused prayer clicks S+5..S+7), "Vasa Nistirio is
  preparing a powerful spell and can ignore your puny attack." (attacks S+6..S+11). An attack on S+12 goes through
  (820 t1774 S+12 bow shot, no message; 843 t1302 the same), so he is attackable from S+12.

## 3. Wake and teleport special

- The rocks wake (7408) when the player comes near: recorded on the tick the player stepped next to them (820) and 2
  ticks after (843). The sim wakes at 2 tiles from the footprint (UNVERIFIED: exact in 820 t1757, one tick early
  in 843 t1285). A larger range is ruled out: in 843 the player stood 3 tiles from his centre at the end of t1283
  and 5 at t1282, and in 820 6 at t1755, with no wake.
- Wake W: fire loc 30019 over the way in (3311,5281) W+4, first special S = W+5 (3/3), the rocks becoming 7566 on S.
- Special: player teleported and stunned S+3 (8/8) to a tile 1-2 from his footprint (7/7 tiles); prayers switched
  off; blast cast S+8 (8/8), damage S+12 (8/8). Solo damage = current hitpoints - 5 (wiki). First step and the
  stun's end: CM2's clicks S+6..S+13 did nothing, the first step came S+14.
- After a finished siphon he walks back and casts again on R+2, R = the tick he reaches the middle (4/4).

## 4. Crystals and siphon

- After a special the crystal lights and he starts walking S+14 (walk S+14 5/6; light S+12..S+15).
- Pick: random, never the last one unless a special came since (wiki). Recorded: 820 SE, NW, SW, NW, NE; CM2 SW, NW, NE.
- Walks one tile a tick on fixed routes from 3309,5294 (all 9 recorded walks out and their walks back): SW west to 3299,5294 then south to
  3299,5289 (15); SE south to 3309,5284 then east to 3314,5284 (15); NW 3310,5295, north to 3310,5302, west to
  3305,5302 (13); NE 3310,5294, 3311,5293, east to 3319,5293, north to 3319,5297 (14). Back: the same route reversed.
- Siphon (7412, form 7567) on the 2nd tick after the last step (9/9). A pulse every 2 ticks from siphon + 1 (sound
  2885, a 1% heal splat in game).
- Finished: 66 siphon ticks (820: 66 x3, 67 x1; wiki 66-67). On H: heal splat for the pulses (1% each, Mod Ash via
  wiki: 33% for a full one), 7414 and form 7566; crystal off and first step back H+2 (4/4). Defence back to full
  (wiki: +(10%+1) per pulse). The timer counts siphon ticks and restarts only after a finished one (wiki).
- Destroyed crystal C (npc and loc gone): 7414 and form 7566 C+1, first step back C+3 (3/3); no heal (wiki, 2023
  change). Back in the middle R: next crystal lights R+3 (2/3, R+5 1/3), first step R+4 (3/3).
- He takes damage while siphoning (CM2, 820: hits on 7567), against the wiki's "invulnerable".
- Crystal: 120 hp, defence 100, stab -5, slash 180, crush 180 (wiki); no ranged damage, a third of magic damage.

## 5. Boulders and stomp

- A 3-tick clock: every recorded launch in a file sits on one grid. The sim starts it at the first S+14 (CM, CM2;
  820 S+15, 843 S+13). None while siphoning or in S..S+12; after a finished siphon none before H+5 (4/4); after a
  destroyed crystal the next slot (H+1..H+2).
- Target: the player's tile at launch (all), within 8 tiles of him and not under him (wiki range; the metric is
  UNVERIFIED). Lands launch + 2 and hits when the player's tile at the start of the landing tick is within 1 of the
  target: CM2 11 of 11 such cases hit (some for 0), 0 of 18 at 2+; 820 agrees.
- Stomp: standing under him, a hit every tick (CM2 3-5 recorded, wiki up to 8).
- Death D: 7415, npc gone, crystal off and the book (loc 30020, 3315,5295) D+3.

## 6. Stats

Wiki infobox (normal, one maxed player): hp 300, defence 175, ranged and magic 230, ranged attack +100; defence stab
170, slash 190, crush 40, magic 400, ranged 40 / 40 / 30. Challenge Mode (hp 450, defence 262, ranged / magic 345)
is not offered: no recording gives solo CM numbers.

## 7. UNVERIFIED

- Boulder max hit 30, 15 with Protect from Missiles (no solo recording; 820 4-man max 31 / 20 prayed, CM2 prayed 18).
- Stomp low end (1) and its spread; the wake distance; the end of the prayer block (S+12; refusals recorded
  S+5..S+7, the first recorded re-pray S+16 in 820 x3); the light tick after a special (S+14; 820 S+15, S+12,
  S+14); the boulder range metric.
- Whether he takes damage while siphoning: hits land on the healing form only on its first 1-2 ticks in 820
  (t1793-1794, t1907, t2018-2019), which can be attacks launched before; nobody attacked him later in a siphon.
- A finished siphon's heal: 1% a pulse (33%) and a full heal agree with every recording (820 heals 1176, 1646,
  2185, 2442 each = his missing hp, all under 33%).
- Siphon speed-up after several destroyed crystals (wiki strategies) is not modelled.
- Team scaling (hp, blast split between teleported players, half teleported to the walls) is not modelled.

## 8. Needs from the engine

- A display-only hitsplat for the siphon pulses (the game shows 1% heal splats every 2 ticks; the sim heals once at
  the end).
- A command to set an npc's Defence level (the finished siphon restores it; the fight writes it directly).
