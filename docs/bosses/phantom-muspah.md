# Phantom Muspah

Content module `src/content/phantom-muspah/` (export `phantomMuspahEncounter`, id `phantom-muspah`, tag `Unfinished`,
lobby npc 12077 the Ranged form, size 5, def scale 112). Arena: map square 44,66 (region 11330), base tile
(2816, 4224), plane 0, the Ghorrock Dungeon lair of the Secrets of the North quest. Not part of a raid; a solo boss.
Every number below is also in `data.ts` with its source.

Sources: **W** the OSRS wiki ("Phantom Muspah" infobox, one tab per form; "Phantom Muspah/Strategies"), **C** the
cache (OpenRS2 `DEFAULT_CACHE_ID` npc / seq / spotanim / loc defs), **R** the kill index of
`replays/community/bosses/OSRS-Muspah-1762-rev227-LeaguesV.bin` (50 kills, 2 deaths; npc ids, spawn tile, messages
per kill). There is no tick transcript of these recordings yet, so no timing below is measured: every tick count is
UNVERIFIED until one is made (section 6).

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
+393, magic +280, ranged +64. Lightning cloud 12083 (C): size 1, no ops, stand and walk 9947. R: every kill uses the five
form ids in the order spawn (12077 or 12078) -> alternating 12077 / 12078 -> 12082 for about 20 ticks -> back ->
12079 for 25-52 ticks -> 12080 for 6-9 ticks -> removed; R spawn tile (2844, 4258) on every kill.

## 2. The fight as built

- Spawn: random form (setup option "Spawn form"), spawn seq 9938, two spikes rise from a fixed list of 21 tiles, first
  attack 7 ticks after the spawn seq; the Melee form takes its first step 6 ticks after it.
- Ranged form: ranged spit (seq 9922, projectile 2329, splat 2 ticks on, prayer read as it fires; W: Protect from
  Missiles reduces, does not block; the sim cuts it to a fifth). One turn in five a magic orb (seq 9918 + 2319 on the
  boss, projectile 2327 two ticks later, splat 4 ticks on, Protect from Magic read 3 ticks on), never twice running.
- Melee form: walks in and stabs (9920 + 2320, splat a tick on). W step-back method: Protect from Melee blocks the swing
  only when it chased a step this tick or the one before; from standing it hits through.
- Form swap (W): after 100 damage in Ranged form or 80 in Melee, and after the first swap at least 4 hits as well.
  9936 on the splat of the hit that crosses the line, the new form (9937 + 2334) a tick later, then spikes rise: one on
  the player and one beside each spike (first free of S, N, E, W). First attack after a swap: Ranged 6, Melee 5 ticks.
- Specials (W): at 75% (650) and 50% (450). A Ranged spawn has the lightning clouds first, a Melee spawn the homing
  spikes; the other comes at 50%. Damage during the clouds does not count to a swap, and the form after them takes a
  full 100 / 80 (W).
- Lightning clouds: 9928 + 2332 and the darkness message, form 12082 three ticks on, 19 jumps to fixed tiles (9930 +
  2333, sound 6820) a tick apart from tick 4, the attacks running on every 5 ticks from the tile before each jump, clouds
  spawned on fixed tiles each jump that wait a tick and then move a tile a tick in one direction for 20 ticks; back to its
  form at tick 23 (9932), next attack 3 ticks after the special ends at 25. A cloud on the player: 12-20 (W: up to 20).
- Homing spikes: 9923 + 2321; up to 4 spikes more than 4 tiles from the player and not under the boss become moving
  spikes (loc 46697) that step a tile every 2 ticks toward the player, never diagonally, and not through an idle spike
  (W); reaching the player is a spike hit; after 34 ticks (W) or when the shield goes up (W) they harden into spikes.
- Spikes: warning 2335, loc 46693 a tick on, spike 46695 two ticks on. Standing on one: 10-15 damage a tick on, the boss
  healed (4d + 4) / 5 (W: about 75%), the player knocked to the first clear tile of SW, W, S, N, E, NW, SE, NE with seq
  1114 and stunned a tick.
- Shockwave (W: below 127 hp): 9928, a jump to the middle (9932) 2 ticks on, the charge (9925 + 2322) at 4, the wave
  (2323, rings of 2330 / 2331) at 9: 40-80 unless a spike stands on the line between the boss's centre and the player
  (W: stand behind a spike). The shield at 12: form 12079, a 75 point shield bar.
- Shield (W): immune to regular damage (the mitigate message), Smite drains it a quarter of each hit, 2 off after each
  attack, Soul Split heals the boss half the damage it deals (projectile 2009 from the player, sound 5237).
- Shield skip (W): hp reaching 0 before the shield is applied leaves it at 1 hp and goes straight to the post-shield
  form.
- Post-shield (W): 12080, spikes as the shield breaks and with every fourth attack, magic one turn in four.
- Corruption (W): a damaging magic hit drains 3, 6 and 9 prayer points, 10, 20 and 30 ticks on.
- Death: seq 9941, removed 5 ticks on, the fight is won.

## 3. Boss select

Lobby npc 12077, size 5, stand 9913 (skeletal, skeleton 2095). Showcase seqs, all on skeleton 2095 (C): 9922 ranged
spit, 9918 magic charge, 9923 spike summon, 9925 shockwave charge. Posed extent not measured yet.

## 4. UNVERIFIED

Every tick count in section 2 (spawn to first attack 7, Melee first step 6, splats 2 / 4 / 1, magic read at 3, orb launch
2, swap 1 / 6 / 5 / 4 / 2, the clouds' 3 / 4 / 19 / 23 / 25 and every 5, cloud wait and 20 steps, shockwave 2 / 4 / 9 /
12, spike rise 1 / 2, despawn 5); the jump, cloud and spawn-spike tiles and the cloud directions; the projectile heights,
slopes and end cycles; the Protect from Missiles fifth; the cloud's prayer drain (as much as it hits); the spike growth
rule and knockback order; the spike hit range 10-15 and its heal formula; the shockwave's 40 minimum and its blocking
by line; "2 after each attack" read as each of the boss's attacks; Smite's quarter; the corruption's first drain 10 ticks
after the splat and the shockwave's corruption (left out); the defence reset to 200 at the shield (W, left out); all
sound ids and delays.

## 5. Needs from the engine

- Darkness: the room darkens with each special (W, R messages); no brightness control in the encounter API.
- Player forced movement: the spike knockback slides the player; the API only teleports (`placePlayer`).
- A Defence-level reset on a form change (W: back to 200 at the shield).

## 6. To finish it

Transcribe `replays/community/bosses/OSRS-Muspah-1762-rev227-LeaguesV.bin` (and the `-1767` file) and measure every
UNVERIFIED timing above; then swap `Unfinished` for `Available`.
