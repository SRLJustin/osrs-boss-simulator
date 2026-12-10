# Guardians (Chambers of Xeric) - solo

Code: `src/content/stone-guardians/` (export `stoneGuardiansEncounter`). Numbers live in `data.ts` with their source.
Status: tagged `Unfinished` (section 6).

## 0. Sources

| recording | world / rev | team | mode | Guardians rooms |
|---|---|---|---|---|
| `replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin` | Grid Master, 234 | 4 | normal | 2 (t1416-1735, t4214 on) |
| `replays/bosses/cox/OSRS-COX-CM.bin` | official, 240 | trio | CM | 1 (t3333-3613) |
| `replays/bosses/cox/OSRS-COX-CM2.bin` | official, 240 | trio | CM | 1 (t3050-3371) |
| `replays/bosses/cox/OSRS-COX-CM3.bin` | official, 242 | team | CM | 2 |

- `replays/bosses/cox/OSRS-COX-Solo.bin` and `replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin`
  have no Guardians room, so no solo recording exists: solo numbers are the wiki's, timings the team raids'.
  Normal-mode timing comes from the 820 raid (Grid Master boosts the player, not the statues); Challenge Mode
  timing from the three CM raids.
- Wiki: Guardian_(Chambers_of_Xeric) oldid 15315357 (stats, max hits, damage and hitpoint formulas, regeneration),
  Chambers_of_Xeric/Strategies (stomp, flinching, Protect from Melee), Pickaxe oldid 15358358 (Mining levels).
- "n/N" = rule held on n of N recorded cases. Ticks are transcript ticks.
- Room order: in the CM raids the room comes after Tightrope and before Vasa Nistirio (CM layout: Tekton, Crabs,
  Ice demon, Shamans, Vanguards, Thieving, Vespula, Tightrope, Guardians, Vasa, Mystics, Muttadiles, Olm); in the
  820 raid it is the first combat room. Normal-mode layouts are random.

## 1. Room

- Template region 13138, plane 2 (the client only draws plane 2 here). Every recorded raid built the room's chunks
  with rotation 3.
- Coordinate trap: the transcripts flip every tile inside a rotation-3 chunk by 180 degrees (local (x, y) ->
  (7 - x, 7 - y)). Corrected, the recorded player route runs tile by tile over the cache floor; uncorrected it jumps
  14 tiles at chunk edges. Npc coordinates come in two frames (820 npc lines vs CM npc lines / projectile targets)
  that each give one corner of the same 2x2 footprint.
- Guardians: left 7569 SW (3308,5271), right 7570 SW (3312,5271), size 2, facing south. The corridor between them
  (x 3310..3311, y 5271..5273) leads north to the passage loc 29789 at (3310,5274).
- On entry the server adds invisible blocking locs 26209 at (3310,5273) and (3311,5273) (4/4 rooms: 820 t1416 and
  t4214, CM t3333, CM2 t3050).
- Floor: chamber x 3305..3319, y 5262..5270 with rock clumps inside; the way in runs south from (3312,5248). The
  player starts on the recorded route at (3318,5263) (820 t1426). An iron pickaxe spawn (loc 41754) lies at
  (3305,5268).

## 2. Statues

- Npcs: 7569 / 7570 live (cache: size 2, stand and walk 7526, combat level 0), 7571 / 7572 rubble (stand 3280, no
  Attack op). They never move.
- Stats (wiki, normal / CM): attack 140 / 210, strength 140 / 210, defence 100 / 150, magic and ranged 1; melee
  attack bonus +0, strength +20; defence stab +80, slash +180, crush -10, magic 0, ranged 0. Slash attack style,
  attack speed 4.
- Hitpoints (wiki): 151 x (1 + floor(team / 2)) + floor(average Mining) x team; solo = 151 + Mining (250 at 99).
  CM 375 at 99: the sim takes 1.5 x the formula.
- Regeneration of drained stats is 1 per 8 ticks (wiki, Mod Ash); the sim leaves it to the engine's default.
- Block seq 430 on a hit (seen on the attack tick before the splat), death seq 836 on the death tick D, rubble
  form at D+2 (2/2: 820 t1665 -> 1667, t1733 -> 1735). Each statue dies on its own; the fight is won with both down.
- Death sound: area sound 977 (range 6) at the statue on tick D (8/8: 820 t1665, t1733, t4431, t4508; CM t3427,
  t3447; CM2 t3150, t3208).
- On tick D+2 the raid chat shows "The Stone Guardian slain by <name> dropped seeds for all." (820, CM, CM2); the
  sim has no player name and leaves it out.

## 3. Pickaxes only

- Wiki: only pickaxes harm them; any other damage is 0 (special-attack side effects still apply, e.g. the dragon
  warhammer's drain). Thralls are immune.
- Damage multiplier (wiki, Mod Ash 15 Jun 2018): (50 + Mining + pickaxe level) / 150, applied to the rolled hit;
  the pickaxe level is capped so no pickaxe beats a dragon one (Mod Ash 29 Jul 2019), i.e. the crystal pickaxe
  (71) counts as 61.
- Pickaxe levels (wiki Pickaxe): bronze and iron 1, steel 6, black 11, mithril 21, adamant 31, rune and gilded 41,
  dragon, infernal and 3rd age 61, crystal 71. Obj ids are in `PICKAXES` (cache names checked).
- The sim reads the worn weapon when the hit lands and floors the scaled hit (rounding UNVERIFIED). The sim has no
  Mining skill: the setup's "Mining level" choice feeds both the hitpoints and the multiplier.
- Smash (crush, style 2) is the pickaxe style to use: crush defence -10 against slash +180.

## 4. Attacks

- A statue attacks only a player standing beside its footprint: every recorded rock fell on a side tile of a
  statue ((3308,5270), (3309,5270), (3310,5271), (3310,5272), (3311,5271), (3312,5270), (3313,5270); 104 rocks in
  820, 15 in CM). The sim attacks the moment the timer is ready and the player is beside it.
- Choice: cleave or stomp at even odds (820: 117 cleaves, 104 stomps; CM: 32 and 28 over three raids), independent of the last
  attack (820 gap table by kind shows no link).
- Cadence: normal 4 or 5 ticks between attacks (820: 110 gaps of 4, 104 of 5; wiki says 4); CM 5 (20 of 24 short
  gaps, the rest 4). What makes a 5 is UNVERIFIED; the sim rolls 4 or 5 evenly in normal mode and uses 5 in CM.
- No flinch shortens a running attack timer: in 820 no gap between a statue's attacks is below 4, though 205 of 210
  gaps of 4 or 5 had a player hit land on it 0-2 ticks after its attack; whether a hit sets the 4 or the 5 shows no
  pattern (hit offsets per gap tabled from the transcript). The sim has no flinch.
- Cleave: seq 1203, area sound 2533 (range 6) at the statue; the splat lands on the seq's tick (31/31 on the 820
  recorder, whom the right statue targeted). Max hit 20 normal / 33 CM (wiki), slash, accuracy rolled. Protect from
  Melee does not stop it: 5 of 31 cleaves on the praying 820 recorder (varbit 4118 on from t1439, overhead 0) dealt
  2..12 (t1479 12, t1514 10, t1528 3, t1595 8, t1632 2). Whether the prayer lowers it is UNVERIFIED; the sim ignores
  the prayer.
- Stomp: seq 4278 (45 of 104 stomps show it in 820; the others show no seq that tick), area sound 3188 (range 6) at
  the statue. A rock falls on the tile the target stood on at the stomp: projectile 645 from 900 to 25 height,
  cycles 15..30, angle 0; mapanim 305 on the tile, delay 30; impact sound 360 (range 6, no delay) on the tile on
  the landing tick, not sent ahead from the stomp tick.
  The transcript's projectile source is a tile beside the target; the sim drops it from the target tile.
- Rock hit: the tick after the stomp (22/22 on-tile hits, first 820 room), 3x3 around the rock tile: Chebyshev distance 1 (tile at the end of
  the stomp tick) hit 2 of 2, distance 2 hit 0 of 3 (820). It ignores Protect from Melee (21 of the 22 hits came with it on) and was
  never 0 on the tile: 1..35 recorded (the recorder on the rock tile with no cleave that tick: 20 of 20 splats,
  1..35, 9 of them above 18). The sim reads the player's tile after the stomp tick's step, so running two
  tiles out of the 3x3 dodges it (wiki flinch advice) and one step does not.

## 5. Setup and practice

- Options: Mode (Normal / Challenge Mode), Mining level (99 .. 1), Cleave and Falling rocks toggles.
- Practice: "Both statues" (reset), "One statue left" (the right one dies, player beside the left), Actions "Next
  attack: cleave" / "Next attack: falling rock".
- Presets: dragon pickaxe with Torva, rune pickaxe with a Fighter torso; both on Smash with Piety.
- Combat achievement: Dancing with Statues (elite): kill credit without damage from falling rocks.
- Instance getters for add-ons: `guardians` (side, npc, nextAttack, deathTick) and `rocks` (tile, landTick).
- Boss select: lobby npc 7569 (size 2, posed extent radius 60, top 228), showcase 1203 (cleave) and 4278 (stomp),
  both on the stand seq's framemap.

## 6. UNVERIFIED

- Rock damage for a solo raid: 1..35 is the four-player 820 raid's range (team scaling of the stomp unknown; no
  wiki number). CM rock damage: no rock hit a CM recorder; the sim uses the same range.
- The 4-or-5 tick cadence rule (section 4).
- Whether Protect from Melee lowers the cleave (section 4).
- Rounding of the pickaxe multiplier; Challenge Mode hitpoints for Mining below 99.
- Team scaling: the sim is solo; the wiki hitpoint formula covers teams, offensive scaling is unknown.
- Knockback: the wiki says a statue knocks a player trying to enter the passage back for moderate damage; no
  recording shows it and the sim's blocking locs simply keep the player out.

## 7. Needs from the engine

- A Mining skill in the loadout (the setup choice stands in for it).
- Per-npc stat regeneration rate (1 per 8 ticks here) if the engine's default differs.
