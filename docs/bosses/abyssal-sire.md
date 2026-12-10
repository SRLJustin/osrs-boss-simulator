# Abyssal Sire

Slayer boss in the Abyssal Nexus (`src/content/abyssal-sire/`, id `abyssal-sire`). Tagged Unfinished: the open
items below change how phase 1 plays.

Sources: [REC] `replays/community/agility/Other/OSRS-Agility-Other-20260420T2024-rev237-Leagues` (4 kills, ticks
12-600, a Leagues VI world: the player's damage and defences are boosted, so no max hit or accuracy comes from it),
[REC2] `replays/community/_short/OSRS-Short-1153-rev237-LeaguesVI` (one wake and stun), [W] the wiki as fetched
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
  sleeping Sire stuns 10 ticks after the cast [W Strategies].
- A shadow spell on the disoriented Sire lands (impact gfx on 5888 at stun +27..33 in 4 of 4 kills, no refusal message)
  and the Sire never recovered before the step-out, 45..58 ticks after the first stun: the sim renews the stun.
- Systems: 0-3 a hit while the Sire is awake; a demonbane weapon destroys one [W]. Magic, ranged or a halberd only:
  the engine's flying rule (it also lets a salamander through).
- A system leaves 1 tick after its death, the vent (5915, seq 7102) stands on its tile the next tick for 7 (16 of 16).
- First step off the throne 13 ticks after the last system leaves (4 of 4). The Sire is out of view then, so the flip
  to 5889 + 4532 is put a tick after the system leaves.
- Phase 1 damage cannot kill and is restored [W].

## 4. Phases 2 and 3

- The walk: 2 tiles south a tick ([teleport] lines of 2 tiles), 5 ticks to the phase 2 spot (4 of 4); 5890 two ticks
  after the last step; the first attack on the 5890 tick (3 of 4); attacks 7 apart (10 of 10 gaps); the melee splat a
  tick after the seq (6 of 6). Damage halved and floored at 40% while it walks [W].
- Protect from Melee keeps 40% of the melee (15 -> 6, 66 -> 26) [W Strategies]. Out of reach (more than 2 tiles) it
  summons or pools, and grabs a player attacking it from there [W].
- Below 210: 5889, steps from the next tick (4 of 4), 4 steps of 2 tiles to the centre, 7096 a tick after the last
  step (4 of 4), 5891 six ticks after the panic (4 of 4) with 4 spawns that tick (4 of 4) under or around it (4 of 4
  inside its 6x6), the tentacles back up (7114) that tick or the next (4 of 4).
- Pools: gfx 1275 a tick after the cast (5367 t243 -> t244), splats (hitsplat 65) on the gfx +2, +3, +4 to a player on
  it [REC t246-248, t277-279, t581-583]. Phase 3 pools: 5891 +2 (2 of 2). After the explosion: 5908 +1 (3 of 4, +2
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
  ranged / 4 melee, scion 16 / 10 [W]. Stats [W = CACHE].
- Tentacle swing 7109 every 4 (t285, t289) at a player inside its 9x9; max 31 typeless [W]; the splat a tick later.

## 6. UNVERIFIED

- Throne casts (4530 / 4531): 7 apart, the first 9 after the wake, 50/50 spawn or pool, at most 8 spawns; the spawn
  throw 1274 (start 108, end 120 + 30 per 2 tiles, heights 91 -> 0, angle 5) and its landing 1-3 tiles from the
  player. No recording has a throne cast or a thrown spawn.
- Disorient length 46 ticks (the wiki says the tentacles wake at 27 seconds); the un-stun (full hp, 4528, 7114) and the
  next cast 9 after it.
- The flip to 5889 a tick after the last system leaves.
- The phase 2 attack weights (double flick 10%, grab 15%, spawn or pool 15%, flick 20%, jab 40%) and the grab (player
  moved at +3, 5751 at +6): no grab recorded.
- Pool splat ranges: centre 8-28 / 6-17 / 2-14 per pulse (recorded 16, 14, 25, 28, 22 / 10, 7, 11 / 9, 2, 10), ring
  1-8 (the wiki says 10-30 centre, 2-8 ring); distance read at the tick start; no poison.
- Explosion damage 96 x (1 - d / 8), half to full; the Sire held at 1 hp until the explosion.
- Spawn maturing at +20 (the wiki says 15 seconds; no recorded spawn lived that long); scion rock progress 128; minion
  throw range 6; half the touching attacks melee.
- Tentacle Protect from Melee halving (ceil, 16); the prayer read on the splat tick for every hit.
- System regen 1 hp every 8 ticks.

## 7. Needs from the engine

- The player's max hit in `IncomingHit`: a landed hit on an open system is at least half the attack's max hit [W].
- Hit vs miss in `modifyIncoming`: a demonbane miss should not destroy a system.
- Launch-time damage: the game counts the 75 for the stun when the attack is launched; the sim counts it on landing.
- Poison from the pools (8 at the first splat) [W].
- Demonbane spells (not only worn weapons) and the halberd-only rule without the salamander.
