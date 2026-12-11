# Abyssal Sire

Slayer boss in the Abyssal Nexus (`src/content/abyssal-sire/`, id `abyssal-sire`). Available: every mechanic a
player meets is in, the open points in section 6 are small numbers.

Sources: [REC] `replays/community/agility/Other/OSRS-Agility-Other-20260420T2024-rev237-Leagues` (4 kills, ticks
12-600, a Leagues VI world: the player's damage and defences are boosted, so no max hit or accuracy comes from it),
[REC2] `replays/community/_short/OSRS-Short-1153-rev237-LeaguesVI` (one wake and stun), [OLD] the rev 227 / 228
Leagues V recordings `replays/community/bosses/OSRS-AbyssalSire-{2123,2124,2126}-rev227-LeaguesV`,
`bosses/OSRS-AbyssalSire-2188-rev228-LeaguesV`, `bosses/OSRS-Muspah-1762-rev227-LeaguesV` (49 kills),
`quests/OSRS-ShadowoftheStorm-572-rev227-LeaguesV` (100 kills), `misc/OSRS-Session-{240,2122,2125,2129}-rev227-LeaguesV`,
`combat/OSRS-Spawn-241-rev227-LeaguesV`, `bosses/dt2/OSRS-Leviathan-100-rev227-LeaguesV`, `_short/OSRS-Short-{2121,2127,2131}-rev227-LeaguesV`
(74 throne casts, 54 spawn throws, 11 grabs, over 150 phase 2 kills), [W] the wiki as fetched
2026-12-11 (Abyssal_Sire oldid 15392068, Abyssal_Sire/Strategies, Abyssal_spawn 15353539, Scion 15199802,
Respiratory_system 15360664, Tentacle_(Abyssal_Sire) 15200349), [CACHE] npc / seq / spotanim defs and the region 12362
collision.

## 1. Ids

| What | Id | Source |
|---|---|---|
| Sire forms: asleep, awake, disoriented, puppet (walks, grabs), phase 2, phase 3, after the explosion | 5886, 5887, 5888, 5889, 5890, 5891, 5908 | CACHE, REC |
| Sire stands | 4527, 4529, 4527, 4533, 4533, 7097, 7099 (all framemap 1614) | CACHE |
| Sire seqs: waking 4528, throne spawn 4530, throne miasma 4531, mobilise 4532, walk 4534, jab 5366, miasma 5367, grab 5368, flick 5369, grab follow-up 5751, double flick 5755, spawn throw 7095, panic 7096, explosion 7098, death 7100 | | CACHE names, REC |
| Tentacles: sleeping north / south / upright, active, stunned | 5909, 5910, 5911, 5912, 5913 (9x9) | CACHE, REC |
| Tentacle seqs: swing 7109, stunned 7112, un-stunned 7114; waking north 7111, south 7108, upright 7114 | | REC 4 of 4 wakes |
| Respiratory system, its dying vent (seq 7102) | 5914 (2x2, 50 hp), 5915 | CACHE, REC |
| Spawn, scion | 5916 (1x1), 5918 (2x2) | CACHE |
| Minion seqs: spawn attack 4522, death 4521; scion mature 7123, melee 7126, ranged 7127, death 7129 | | CACHE, REC |
| Spotanims: thrown spawn 1274, miasma pool 1275, minion rock 32 | | CACHE, REC |
| Area sounds: pool 1930 (delay 15, range 4), rock 2693 (delay 18, range 5), tentacle swing 2720 (delay 15, range 10), explosion 1021 (range 10) | | REC 17 / 85 / 5 / 4 |

Lobby npc 5890 (6x6, stand 4533); showcase 5366 jab, 5369 flick, 5755 double flick (framemap 1614, as the stand).

## 2. The chamber

Region 12362 plane 0 (the south-west chamber). Spawns, the same on every kill [REC]: throne (3107, 4791); systems
(3094, 4780), (3122, 4779), (3097, 4770), (3125, 4769); tentacles north (3115, 4762), (3098, 4762), upright (3112,
4771), (3100, 4771), south (3114, 4780), (3097, 4780). The player enters at (3110, 4756). Phase 2 spot (3107, 4781),
the centre (3107, 4773). Several spawns share a tile [REC t274: two on (3110, 4774)], so minions do not block npcs.

## 3. Phase 1

- An attack on the sleeping Sire: 4528 and form 5887 on the next tick (cast t22 -> t23 in 5 of 5 wakes) [REC, REC2].
  The tentacles wake 0..2 ticks after it (2, 1, 0, 2, 1): +1 in the sim.
- Shadow Barrage on the awake Sire: 5888 on the cast tick (5 of 5) with "The Sire has been disorientated
  temporarily." [REC2 t27]. The tentacles flop 7112 +2..+4 after it (4, 3, 2, 4, 3: +3 in the sim), the two upright
  ones a tick after the others (5 of 5).
- Rush / Burst / Blitz / Barrage stun 25 / 50 / 75 / 100%; 75 ranged or magic damage stuns; a shadow spell on the
  sleeping Sire stuns 10 ticks after the cast [W Strategies]. The 75 is counted from the damage rolled when each
  attack is launched (onPlayerAttack), so the stun comes on the launch tick; melee never counts.
- Disoriented for 46 ticks: 5888 -> 5887 46 ticks after the stun in every stun that was not renewed [OLD 2123 t45 -> t91,
  2126 t341 -> t387, three in 1762]; it comes back with full hp, 4528, and the tentacles 7114. The wiki's "27 seconds".
- Any attack on the disoriented Sire but a shadow spell is refused with "The Sire is disoriented. Maybe you can do
  something useful while it's unable to control the tentacles." [OLD: 17 lines, mostly the tick after the stun]. A
  shadow spell still lands and renews the stun [REC t60: a second "disorientated temporarily" line on 5888, stun +33].
- Throne casts [OLD]: 4530 (spawn) or 4531 (miasma) 7 ticks apart (32 of 74 gaps, none shorter; the rest 8-11), the
  first 9 after 4528 (4 of 5, 10 once); 33 spawns to 41 pools: 50/50.
- The spawn throw [OLD 54 of 54]: 1274 from the Sire's centre, start 108, end 120 + 30 per 2 tiles (150 at 1 tile ..
  300 at 12), heights 91 -> 0, angle 5; the spawn is added on its landing tile on cast + floor(end / 30), 1-3 tiles
  from the player's cast-tick tile, never on it (15 of 15, `misc/OSRS-Session-240`).
- Systems: 0-3 a hit while the Sire is awake [W]; otherwise a landed hit is at least half the attack's max hit
  [W Respiratory_system], and a demonbane weapon or spell destroys one on a hit (a miss does nothing) [W Strategies].
  Magic, ranged or a halberd only: the engine's flying rule, with a salamander's melee refused by the fight.
- A system leaves 1 tick after its death, the vent (5915, seq 7102) stands on its tile the next tick for 7 (16 of 16).
- First step off the throne 13 ticks after the last system leaves (4 of 4). The flip to 5889 + 4532 is out of view in
  REC; it comes 11 ticks before the first step [OLD 1762: 14 of 14], so 2 after the system leaves.
- Phase 1 damage cannot kill and is restored [W].

## 4. Phases 2 and 3

- The walk: 2 tiles south a tick ([teleport] lines of 2 tiles), 5 ticks to the phase 2 spot (4 of 4); 5890 two ticks
  after the last step; the first attack on the 5890 tick (3 of 4); attacks 7 apart (10 of 10 gaps); the melee splat a
  tick after the seq (6 of 6). Damage halved and floored at 40% while it walks [W].
- The walk off the throne in the rev 227 recordings is one tile a tick (10 steps, 5890 a tick after the last) [OLD
  2124 t61-71]; the newer REC shows 2 tiles a tick: the sim follows REC.
- Protect from Melee keeps 40% of the melee (15 -> 6, 66 -> 26) [W Strategies].
- Attacks within 2 tiles [OLD 330: jab 207, double flick 42, flick 37, pool 39, spawn 12, grab 1]: jab 60%, double
  flick 13%, flick 11%, spawn or pool 16% (a pool 3 in 4; 65 pools to 22 spawns in all phase 2 casts). Phase 2 spawns
  use 7095, not the throne's 4530. Out of reach it pools or spawns, and grabs a player attacking it from there [W;
  10 of 11 grabs from out of reach].
- The grab [OLD 11 of 11: 1762, 2126, 2188, Leviathan-100]: 5889 + 5368, the player moved under its mouth (2 east,
  1 south of its SW tile) and back to 5890 at +3, 5751 at +6 with the hit a tick later; the next attack 7 after the
  5368 (2188 t5937 -> t5944).
- Below 210: 5889, steps from the next tick (4 of 4), 4 steps of 2 tiles to the centre, 7096 a tick after the last
  step (4 of 4), 5891 six ticks after the panic (4 of 4) with 4 spawns that tick (4 of 4) under or around it (4 of 4
  inside its 6x6), the tentacles back up (7114) that tick or the next (4 of 4).
- Pools: gfx 1275 a tick after the cast (5367 t243 -> t244), splats (hitsplat 65) on the gfx +2, +3, +4 to a player on
  it [REC t246-248, t277-279, t581-583]. Centre splats 8-26 / 6-17 / 1-14 per pulse (the recorded extremes of 155 /
  107 / 83 splats [OLD]), ring 1-8 [W 2-8]. A splat poisons, starting at 8 [W]; the poison varp reads 36 on the first
  splat (7 of 7 [OLD]), the engine's poison starts at 40 (same 8 first hit). Phase 3 pools: 5891 +2 (2 of 2). After the explosion: 5908 +1 (3 of 4, +2
  once) then every 6 (10 of 10 gaps).
- Below 140: 7098 (seq delay 30 cycles), the player on the pull tile 3 ticks later (3 of 4, 2 once; the transcript's
  own tile lags), 5908 and the blast 6 after (4 of 4). Pull tile (3109, 4772) = 2 east and 1 south of its SW tile
  (4 of 4), the wiki's "western tile of Row 2". The blast hit 54 at 2 tiles (t274); players 4 and 5 tiles away took
  nothing. Sound 1021 at its centre that tick.
- Spawns on the 5908 tick top the minions up to 10: 6 with 4 alive, 10 with none (4 of 4). After it one spawn at +4,
  +6, +10, +12, ... (4 of 4), none while 15 are alive [W].
- Death 7100, despawn 2 later (4 of 4); the tentacles go back to their sleeping forms on that tick or the next (4 of 4) and the
  minions die with it [W].

## 5. Minions and tentacles

- Minions attack on their add tick (36 of 73) then every 4 (8 of 12 gaps). The rock: start 20, end 60 at every
  distance, heights 25 -> 65, angle 10, progress 64 (85 of 85), sound 2693; the splat 2 ticks later. Max hits spawn 9
  ranged / 4 melee, scion 16 / 10 [W]. Stats [W = CACHE]. A spawn matures (5918 + 7123 on the same tick) 20 ticks
  after its add (51 of 51 [OLD 2123, 240, 2126]; the wiki's "15 seconds" is 25).
- Tentacle swing 7109 every 4 (t285, t289) at a player inside its 9x9; max 31 typeless [W]; the splat a tick later.

## 6. UNVERIFIED

Every recording found of the Sire is a Leagues world. Searched: the replay index for the Sire's seqs 4528 / 4530 /
4531 / 5366 / 5368 / 5369 / 5755 / 7098 across every indexed file (17 files, all Leagues V / VI), and a name grep
("abyssal sire" / "abyssalsire") over all of `replays/_transcripts/poh`, which hits 2213 transcripts (mostly
achievement varbit names); the second pass over those for a Sire npc line did not finish, so a newer official-world
transcript may still hold a kill. Leagues boosts the player, so player damage and accuracy against the Sire never come
from them; the npc side (timings, choices, pool splats) does.

- The longer throne gaps (8-11 ticks, 42 of 74) are not explained; the sim casts every 7. At most 8 cast spawns alive.
  Settle: a phase 1 recording with the player standing still in view of the throne.
- Explosion damage 96 x (1 - d / 8), half to full (recorded 54 at 2 tiles in REC); the Sire held at 1 hp until the
  explosion. Settle: an official-world kill that takes the blast.
- The rounding of the half-max floor on a system (down here). Settle: an official-world hit on an open system.
- Scion rock progress 128; minion throw range 6; half the touching attacks melee. Settle: an official-world kill with
  scions alive.
- Tentacle Protect from Melee halving (ceil, 16); the prayer read on the splat tick for every hit. Settle: an
  official-world tentacle swing under Protect from Melee.
- System regen 1 hp every 8 ticks. Settle: a system's headbar between two hits a long time apart.
- The salamander's refusal line (the flying line is used). Settle: a salamander melee attack on a system.

## 7. Needs from the shared tables

- `npcstats` demon rows for the Sire forms, the respiratory system (5914) and the minions: without them the engine
  refuses demonbane spells on the systems before the fight's one-hit rule can run.
