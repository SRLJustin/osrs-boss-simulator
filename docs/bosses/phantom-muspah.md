# Phantom Muspah

Content module `src/content/phantom-muspah/` (export `phantomMuspahEncounter`, id `phantom-muspah`, tag `Available`,
lobby npc 12077 the Ranged form, size 5, def scale 112). Arena: map square 44,66 (region 11330), base tile
(2816, 4224), plane 0, the Ghorrock Dungeon lair of the Secrets of the North quest. Not part of a raid; a solo boss.
Every number below is also in `data.ts` with its source.

Sources: **W** the OSRS wiki ("Phantom Muspah" infobox, one tab per form; "Phantom Muspah/Strategies"), **C** the
cache (OpenRS2 `DEFAULT_CACHE_ID` npc / seq / spotanim / loc defs), **R** the recordings:

- **R91** `replays/community/quests/OSRS-ThroneofMiscellania-91-rev227-LeaguesV` (tick transcript), one full kill
  t8109-8291 (Ranged spawn: swaps, clouds, homing spikes, shockwave, shield, post-shield, death).
- **R3282** `replays/community/bosses/OSRS-Hespori-3282-rev234-GridMaster` (tick transcript; rev 234 sends no npc
  seqs), two kills t5395-5497 and t5526-5625.
- **Ragility** `replays/community/agility/Other/OSRS-Agility-Other-20241215T1327-rev227-Leagues` (tick transcript),
  two kills and a third begun, all Melee spawns (t735, t1062, t1334).
- **R1762** `replays/community/bosses/OSRS-Muspah-1762-rev227-LeaguesV` (50 kills, 2 deaths) through its event index
  only (no tick transcript): spawn tile, form order, 2196 lightning cloud spawns and steps.

How the recordings were found: all 3238 transcripts under `_transcripts/poh` were searched for "muspah" and the bare
ids (1274 hits, mostly kill-count names), those for npc lines of ids 12077-12082: three files, above. R1762 came from the
event index's file list. Leagues / Grid Master damage is boosted, so damage numbers stay the wiki's.

## 1. Forms

| Npc | Form (W tab) | Stand / walk (C) | Attack speed (W) | Max hits (W) | Defence (W) |
|---|---|---|---|---|---|
| 12077 | Ranged | 9913 / 9914 | 6 | ranged 61, magic 72 | stab 185, slash 134, crush 120, magic 437, ranged 56 |
| 12078 | Melee | 9913 / 9914 | 5 | melee 34 (stab) | melee the same, magic 34, ranged 261 |
| 12082 | Teleporting | 9932 / none | 5 | lightning cloud 20 | as Ranged |
| 12079 | Shielded | 9913 / 9914 | 5 | ranged 72, magic 79, shockwave 80 | as Ranged; C hp level 75 (the shield) |
| 12080 | Post-shield | 9913 / 9914 | 5 | ranged 72, magic 79 | as Ranged |

Levels (C, W): attack 280, defence 200, strength 280, hitpoints 850, ranged 280, magic 150; W reads ranged 336 /
magic 180 for Shielded and 335 / 179 for Post-shield off the infobox switch (kept in `COMBAT`). Aggressive (W): melee
+393, magic +280, ranged +64. W: Defence drains stop at 125 (`defenceFloor`) and Defence resets to 200 when the shield
goes up. Lightning cloud 12083 (C): size 1, no ops, stand and walk 9947. R1762: every kill uses the five form ids in the
order spawn (12077 or 12078) -> alternating 12077 / 12078 -> 12082 for 20 ticks -> back -> 12079 -> 12080 -> removed;
spawn tile (2844, 4258) on every kill (R91 and R3282 too).

## 2. The fight as built (offsets are ticks)

- Spawn: random form (setup option "Spawn form"), seq 9938 with synth 6698 (delay 2); two spikes rise from a list of 21
  tiles (R91 t8109: (22,23) and (20,38) local); first attack 7 ticks after the spawn seq (R91 9938 t8109, 9922 t8116);
  a Melee spawn's first step 6 ticks after it (Ragility t735 -> t741).
- Spikes: warning 2335, loc 46693 + 2324 two ticks on, spike 46695 + synths 1678 / 6780 three ticks on (R91 t8109 /
  8111 / 8112, t8124 / 8126 / 8127, t8130 / 8132 / 8133, t8270 / 8272 / 8273). A batch puts one on the player's tile and
  one beside each spike, the first free of S, N, E, W (R91 t8124 3 of 3 tiles, t8130 6 of 6).
- Standing on a spike: the boss heals and the player is knocked back on the spike tick (exact move, delay 0, 29 cycles,
  seq 1114, synth 6723 delay 30), the hit splats a tick later (R91 t8127 heal 12 / t8128 hit 15; t8199 / 8200; t8273 /
  8274; R3282 t5427, t5452). Knockback goes to the first clear tile of SW, W, S, N, E, NW, SE, NE (SW in every recorded
  knockback); boxed in, the nearest clear tile further out.
- Ranged form: spit (seq 9922, projectile 2329 cycles 26 -> 60, heights 130 / 100, angle 5, progress 244; synths 6705 /
  6787 / 6692 at 2 / 21 / 22, a landed spit 2293 + 6774 at the end cycle), splat 2 ticks on (R91 t8116 / 8118). W:
  Protect from Missiles, read as it fires, reduces the spit (R: prayed spits split 0-2, 7 of 7). One turn in five a
  magic orb (seq 9918 + 2319 and nine synths, projectile 2327 cycles 24 -> 54, heights 400 / 96, two ticks later with
  6730 delay 24, splat 4 ticks on with 2328 height 124 + 6693; Protect from Magic read 3 ticks on) (R91 t8208 / 8210 /
  8212), never twice running.
- Melee form: walks in and stabs (9920 + 2320, synth 6674 delay 30, splat a tick on: R91 t8175 / 8176). W step-back
  method: Protect from Melee blocks the swing only when it chased a step this tick or the one before.
- Form swap (W): after 100 damage in Ranged form or 80 in Melee, after the first swap at least 4 hits as well. 9936 on
  the splat of the hit that crosses the line, the new form (9937 + 2334) a tick later with spikes (R91 t8123 / 8124,
  t8129 / 8130, t8168 / 8169, t8183 / 8184; Ragility t747 / 748); Melee first step 4 ticks after the form change (R91
  t8169 / 8173); the Ranged form's first attack 6 ticks after it (Ragility t748 / 9922 t754); a special 2 ticks after it
  (R91 t8130 / 9928 t8132).
- Specials (W): at 75% (650) and 50% (450). A Ranged spawn has the lightning clouds first, a Melee spawn the homing
  spikes. Damage during the clouds does not count to a swap; the form after them takes a full 100 / 80.
- Lightning clouds (R91 t8132, R3282 t5410): 9928 + 2332 + synths 6717 / 6732 / 6759 / 6724 and the darkness line;
  form 12082 at 3; 19 jumps to a fixed cycle of 8 tiles (9930 + 2333 + 6820) from 4; back in its form at 23 on (36,39)
  with 9932 + 2334. Attacks run on every 5 ticks through the jumps from the tile before the jump. Each jump tile has
  its own cloud spawn spots, each with a fixed step direction, rolled one by one at their recorded share (`CLOUD_SPOTS`,
  R1762 2196 clouds). A cloud steps a tile a tick from the tick after its spawn (R1762 2000 of 2000), 13 steps at most
  (then removed); a blocked one bursts (9948 + 6677) the tick after its last step and goes the tick after; stepping onto
  the player it bursts and hits the next tick (R91 t8144 / 8145, 14). No prayer drain (R91 prayer steady at the hit).
- Homing spikes (R91 t8161): 9923 + 2321 and the darkness line; up to 4 spikes not next to the player and not under the
  boss (W) fall (46694 + 2325) one a tick from the next tick (t8162-8165), each moves its first tile 2 ticks after its
  fall (t8164-8167, 46697 + 2326 + 6686 / 6764) and then a tile every 2 ticks, never diagonally, along the longer axis
  (t8173-8185), not through an idle spike (W); reaching the player is a spike hit (R91 t8199). After 34 ticks (W, the
  2026 update; rev 227 ran longer) or when the shield goes up (W) they harden.
- Shockwave (W: below 127 hp): 9928 + 2332, the jump to (29,32) with 9932 + 2334 at 3, the charge 9925 + 2322 (eight
  synths) at 5, the wave 2323 with its rings (2330 / 2331) and 6817 at 10, the shield 12079 at 13 (R91 t8185 / 8188 /
  8190 / 8195 / 8198; R3282 t5442 / 5445 / 5447 / 5452 / 5455 and t5583 / 5586 / 5588 / 5593 / 5596; Ragility t842 /
  845 / 847 / 852 / 855). The wave hits
  40-80 unless a spike stands on the line between the boss's centre and the player (W).
- Shield: 75 points, immune to regular damage (the mitigate line, R91 t8201), Smite drains it a quarter of each hit (W),
  and it loses 2 every 6 ticks from 9 ticks after it goes up (R91 shield t8198, drains t8207 / 8213 / ... / 8249; R3282
  t5455 / 5464 / 5470; Ragility t855 / 864 / 870); first shielded attack 5 ticks after it goes up (R91 t8203, R3282
  t5460, t5601, Ragility t860). Soul Split
  (W): it heals half the damage it deals, projectile 2009 (0 -> 60, 120 / 190) + 5237.
- Shield skip (W): hp reaching 0 before the shield is applied leaves it at 1 hp and goes straight to the post-shield
  form.
- Post-shield (W): 12080 with spikes and 6805 as the shield breaks (R91 t8270), spikes with every fourth attack, magic
  one turn in four; attacks every 5 (R91 t8275 / 8280 / 8285).
- Corruption: a damaging magic hit drains 3, 6 and 9 prayer points 10, 20 and 30 ticks after its splat (R91 t8212 ->
  t8222 / 8232 / 8242; R3282 t5580 -> t5590 / 5600 / 5610); a shockwave hit drains 4, 8 and 12 at 11, 21 and 31 (R3282
  t5452 -> t5463 / 5473 / 5483; W "drains more"). "You have been corrupted!" with it and "You are no longer afflicted
  with corruption." on the last drain (colour ff289d).
- Death: seq 9941, removed 5 ticks on (R91 t8286 / kill line t8291), the fight is won.

`phantom-muspah.test.ts` "replays the recorded boss timeline" pins the R91 cloud and shockwave sequences tick by tick.

## 3. Boss select

Lobby npc 12077, size 5, stand 9913 (skeletal, skeleton 2095). Showcase seqs, all on skeleton 2095 (C): 9922 ranged
spit, 9918 magic charge, 9923 spike summon, 9925 shockwave charge. Posed extent not measured yet.

## 4. UNVERIFIED

Each would be settled by more tick transcripts of kills (the 50 kills of R1762 have none yet):

- The Melee form's first attack 5 ticks after a swap (no swing from a standing start in the transcripts).
- Chat line colours: R91 sends the darkness line as a53fff and the mitigate line as ff3045 / 00e6e6, Ragility as 6800bf
  and e00a19 / 00ffff (the chatbox mode, likely); the sim uses R91's.
- Protect from Missiles cutting a spit to a fifth (R: 0-2 when prayed, 7 samples; needs an official-world recording).
- Spike damage 10-15 (seen 12-15), the heal formula past 15 -> 12, the knockback order past SW, the far knockback.
- The lightning cloud's 12 minimum; 9 rarer cloud spawn tiles left out (their step direction is in no transcript) and
  the directions marked inferred in `CLOUD_SPOTS`.
- The clouds special's end at 25 and its next attack 3 ticks on; the homing special's next attack 3 ticks on.
- Which spikes the homing special picks among the eligible ones (random here).
- The shockwave's 40 minimum and its blocking by line; Smite's quarter; a new corruption replacing a running one.
- The shockwave corrupting: R3282 (rev 234) and W show it, R91 (rev 227) took a wave hit with none.
- The spawn spike list beyond the two recorded tiles.

## 5. Needs from the engine

- Darkness: every special dims the room (client script 7021 brightness 130, back to 255 at the clouds' end, 5 ticks
  after the homing spikes and with the shield: R91 t8132 / 8155, t8161 / 8166, t8185 / 8198); the encounter API has no
  brightness control, so the room stays lit.
- A corruption hitsplat: the drains show as their own splat kind (R91 hitsplat id 0, values 3 / 6 / 9); the sim drains
  prayer with no splat.
