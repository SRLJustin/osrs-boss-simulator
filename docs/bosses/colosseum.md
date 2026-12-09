# Fortis Colosseum waves 1-11 (then Sol Heredit)

Scope: the wave run that leads to Sol Heredit (`docs/bosses/sol.md`): the arena, the eleven waves, the monsters, the
Fremennik warband, Minimus' modifier offer, and the hand-over to Sol's fight. Code: `src/content/colosseum/`
(`data.ts` every number, `waves.ts` layout and offer, `monsters.ts` one turn per monster, `fight.ts` the flow).
Tags: [WIKI page oldid], [CACHE] (OpenRS2 cache 2746), [REC] checked by tick in our recordings
(`replays/_transcripts/poh/community_bosses_OSRS-Colosseum-1232-rev238-LeaguesVI.txt`, waves 1-3, and
`...-1239-rev238-LeaguesVI.txt`, waves 1-11), UNVERIFIED = no source above confirms it (a third-party simulator's
number or observation, or a guess). `S` = the tick the wave's monsters are placed.

## 1. Sources and what each confirmed

- Monster levels and ids [CACHE]: stats of npc 12810-12819 match the wiki infoboxes (shaman 125 hp, jaguar 125, javelin
  220, manticore 250, shockwave 125, minotaur 225, warband 48-50). Max hits and attack speeds [WIKI]: shaman 28 (Serpent
  shaman, the strategy page says 27), jaguar 47 x3, javelin 48, manticore 36 / 31 / 31 (10 ticks), shockwave 56, minotaur
  74, warband 29 / 12 / 14 (6 ticks). Wave compositions and reinforcements [WIKI Fortis_Colosseum/Strategies 15429707].
- [REC 1232]: Minimus (npc 12808) at (1824, 3106) says "Let me know when you want to begin."; the player is at (1824, 3101)
  on wave 1; Minimus is gone at tick 26 and "Wave: 1" plus the adds come at tick 31 (5 ticks later); the warband stands
  archer (1825, 3106), seer (1827, 3106), berserker (1826, 3107) and the shaman on spawn point [35, 37]; the shaman's
  first cast is S+3 and then every 5; "Wave 1 completed! Wave duration: 0:10.20" is 17 ticks x 0.6 after S; Minimus
  reappears 3 ticks after the line, is gone 4 ticks later, and the next wave is placed 5 ticks after that.
- [REC 1239]: a jaguar reinforcement arrives 66 ticks after S (waves 2 and 3, on the south row at y 20 with the player
  south); a manticore's charge animation starts S+7 (first orb S+13).

## 2. Arena and flow

- Map square 7216 (28, 48), the same one Sol uses; tiles are quoted in square coordinates `local(x, y)` = (1792 + x,
  3072 + y). Floor x 17-46, four 3x3 pillars with south-west tiles (24, 26), (24, 41), (39, 26), (39, 41) [CACHE]. Sol's
  fence of shield locs is added only when his fight starts, so the waves have all of it.
- Flow: Minimus offers three modifiers (or the wave starts at once with offers off) -> a pick -> monsters placed 5 ticks
  later with "Wave: N" -> reinforcements S+66 unless the wave is already cleared -> the wave is cleared on the first tick
  none of its monsters is left (the tick after the last one went) -> the line -> 3 ticks later Minimus offers the next.
  After wave 11 the pick leads into Sol's fight.
- Spawn layout (`waveSpawns`): archer on a random tile of x 28-34, y 33-39, seer 2 east, berserker 1 east and 1 north
  [REC offsets]; the wave's monsters shuffled onto the shuffled twelve spawn points that are more than 4 tiles from the
  player (the list and the exclusion are UNVERIFIED). Monsters take turns in the order warband, manticore, shaman,
  javelin, shockwave, jaguar, minotaur.
- Reinforcement row (`reinforcementSpawns`): north gate y 48 when the player is at y >= 33, else south y 20 [REC 1239];
  the largest monster first at x 32/33 north (UNVERIFIED) or 31/33 south [REC], each next one to its west by its size.
- Practice: Wave 1-11 and Sol jumps (Practice panel), "Take modifier 1-3" (Actions). Hidden option `startWave` and
  `mod_<id>` (a tier or true) start a run on a wave or with modifiers already taken (tests, replays).

## 3. Monsters (`monsters.ts`; the prayer is read at the attack tick unless noted)

| Monster | Attack | Evidence |
|---|---|---|
| Serpent shaman | magic 28, reach 10, every 5; hit 3 ticks after the cast (4 from 9 tiles) | first cast S+3 and 5-tick cadence [REC]; hit delay and projectile cycles UNVERIFIED |
| Jaguar warrior | three slash hits of 47 each with own rolls on the attack tick, every 5 | [WIKI]; the hit tick UNVERIFIED |
| Javelin Colossus | ranged 48, hit 3 ticks later; every fifth attack lands on the player's tile of the throw 6 ticks later, typeless 0-40, ignores prayer, nothing if the player left the tile | [WIKI] ranged / every fifth; launch graphic delay 60 [REC]; 0-40 and the 6 ticks UNVERIFIED |
| Manticore | charge 10 ticks, then three orbs on consecutive ticks (ranged / magic either order, melee last; 36 / 31 / 31), each lands 1 tick later; another manticore within 15 tiles and in sight copies the order; a ready one is held back 5 ticks when another throws | [WIKI]; charge timing [REC]; orb timing and heights UNVERIFIED |
| Shockwave Colossus | magic 56 every 5; hit floor((2 x steps + 4) / 7) + 2 ticks after the clap | [WIKI] max hit; delay UNVERIFIED |
| Minotaur | crush 74 every 5, hit and prayer read 1 tick after the swing [WIKI]; while the player is out of melee reach (diagonals count as in) it heals a monster below 75% hp, centre within 7 tiles and in sight, to full | [WIKI]; that a heal replaces an attack on its timer is UNVERIFIED |
| Warband | walks to a slot beside the player (berserker north, archer west, seer east, the Quartet extra south, south as the fallback), two tiles a tick; attacks from the slot only, S+3 berserker / S+4 seer / S+5 archer then every 6; hit lands 1 tick later; max 29 / 12 / 14 | [WIKI] max hits and speed; attack ticks and slots UNVERIFIED |

A monster takes its first turn on S+1 and cannot attack before S+3. A dead monster is gone 3 ticks after the kill (4
for the manticore and minotaur, UNVERIFIED) and blocks other npcs meanwhile. Monsters walk with the engine's naive step
(no routefinding: the minotaur is safespottable behind a pillar, as in the game without Red Flag).

## 4. Modifiers (`MODIFIERS` in `data.ts`)

First offer: Blasphemy, Relentless, Frailty [WIKI]. Later offers: three of the open ones, upgrades of what was taken
first, then new ones, each shuffled (UNVERIFIED, inferred from four offers); Dynamic Duo from wave 7 [WIKI]. A pick sets
the level for the rest of the run, including Sol's fight (the levels become Sol's tiers).

| Modifier | Simulated as | Not simulated |
|---|---|---|
| Relentless | max hit +1 / +3 / +6 on every wave attack, III skips the accuracy roll [WIKI] | the 33% / 66% defence bypass of I and II (no engine hook) |
| Blasphemy | prayer drained 20 / 40 / 60% of damage taken [WIKI] | |
| Doom | a stack per damaging hit, death at 15 / 10 / 5, reset when a wave is cleared [WIKI] | |
| Frailty, Myopia | max hitpoints -10 / 20 / 40%, attack range -2 / 4 / 6 [WIKI] | the no-overheal rule |
| Volatility | a dead monster explodes the tick after it is gone: 1 tile round its footprint (2 at II / III), 16-25 typeless, III leaves sand; explosion spotanims by monster family | the gib npcs; damage range UNVERIFIED |
| Bees! | 1 / 2 / 3 swarms of size 2, move every 12 ticks, 15-20 typeless under the player, 1 hp, respawn after 30 s [WIKI] | |
| Quartet | a fourth warbander of a random role on the south slot, one south-east of the archer | placement UNVERIFIED |
| Mantimayhem | I: every orb is two hits; III: any orb order [WIKI] | II's venom |
| Reentry | a javelin thrown high leaves molten sand (6-8 a tick) where it lands; II / III permanent and also SW and W of it [WIKI] | |
| Dynamic Duo | a second shockwave colossus in waves that have one [WIKI] | |
| Totemic, Solarflare, Red Flag | not offered in the waves | healing totem, orbiting orb, minotaur routefinding (all need engine or Sol-internal code) |

## 5. Sol Heredit

After wave 11's offer the fight hands over to `createFight` of `src/content/sol` unchanged: the waves' monsters, bees and
sand are removed, and Sol's fight reads the run's modifier levels as its own tier options (Frailty and Myopia already
sit on the player). From then on every hook (tick, controllers, packets, hits, overlay, practice) is Sol's. The Sol
setup toggles `intro` (throne jump) and the Sol helper tiles share their option ids.

## 6. UNVERIFIED summary

Shaman, shockwave and manticore orb timings and projectile flights beyond what section 1 confirms; the jaguar and
warband hit ticks; the high javelin's damage and landing tick; death ticks; the spawn point list and exclusion radius;
the offer order after wave 1; Quartet and Reentry placement; Volatility's damage; the warband's weakness to one style
(a hit of that style always max) is not simulated.

## 7. Combat achievements (`achievements.ts`)

Furball (wave 4, no unprayed damage from a manticore; UNVERIFIED reading of "avoidable") and Denied (wave 7, no monster
heals) are judged; waves are counted from the first tick a wave monster is up to the tick none is. Left out: I was here
first! (attacks carry no special flag), One-off (modifiers taken in the run are not in it; no Red Flag), the two speed
tasks, and Sol Heredit's own tasks.
