# Scorpia

Scope: the fight in her cave under the Scorpion Pit as `src/content/scorpia/` runs it: her melee and poison, the
prayer drain, the two guardians that heal her below half health, and the 27 offspring in the cave.
Tags: [WIKI] OSRS wiki as fetched 2026-12-11: `Scorpia` (oldid 15422273), `Scorpia/Strategies` (oldid 15420176),
`Scorpia's_guardian` (oldid 15265728), `Scorpia's_offspring_(monster)` (oldid 15301421), `Poison`; [PINS] the wiki
map spawn pins of those pages; [CACHE] OpenRS2 `DEFAULT_CACHE_ID`; UNVERIFIED = no recording or wiki number.
**No recording covers her** (searched 2026-12-11): no npc line for 6615, 6616 or 6617, or any npc named Scorpia, in
any transcript under `replays/_transcripts/` (`poh`, `poh_data`, `poh_test`, every rev's id form); the recordings
index has no event on those npc ids and no file where the recorder stood in region 12961 (4538 files). Every timing
below is the wiki's or the cache's, the rest UNVERIFIED, and the encounter is tagged Unfinished.

## 1. Npcs and stats

| id | npc | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| 6615 | Scorpia | 5 | 225 | 200 | 250 / 150 / 180 / 1 / 1 | 4 | 16 stab |
| 6616 | Scorpia's offspring | 1 | 15 | 2 | 1 / 1 / 1 / 30 / 1 | 4 | 2 ranged |
| 6617 | Scorpia's guardian | 1 | 47 | 70 | 1 / 1 / 60 / 30 / 30 | - | does not attack |

Levels [CACHE] = [WIKI]. Scorpia's bonuses [WIKI]: +60 melee attack; defence stab +246, slash +284, crush +284,
magic +44, ranged +284. Offspring [WIKI]: +900 ranged attack, -30 ranged strength, magic defence -40. Guardians: no
bonuses. All three: not poison or venom immune, 35% fire weakness [WIKI] (not modelled here: the shared npc stats
table carries it).

Seqs [CACHE, all framemap 1426]: Scorpia stand 6252, walk 6262, tail attack 6254 (38 cycles), defend 6255, death
6256 (124 cycles). Offspring and guardians: stand 6258, walk 6257, attack 6261, defend 6259, death 6260 (124
cycles); the guardian is the same model recoloured at scale 160, the offspring at 104, Scorpia at 210.
UNVERIFIED: that these are the seqs the game plays (named by the cache's seq names; no recording).
Guardian heal projectile: spotanim 118 (model 3084, seq 661) - UNVERIFIED, the wiki says only "a curse projectile
animation".

## 2. Arena

Map square 50,161 (region 12961), plane 0 [CACHE]. The floor runs x 3219-3247, y 10331-10352, with pillar gaps on
the north and south edge rows [CACHE collision]; the tests use the open box x 3219-3247, y 10332-10351.
Scorpia's SW tile (3231, 10339) is her wiki pin [PINS] (UNVERIFIED whether the pin is her SW tile or centre). The
player starts at (3233, 10332) on the south floor row by the entrance (UNVERIFIED). The 27 offspring stand on their
wiki pins [PINS] (list in `data.ts`).

## 3. Scorpia

- Melee only, every 4 ticks, stab up to 16 [WIKI], from a side tile; the hit lands on the attack tick (docs/engine.md 3).
  She walks to the player and cannot attack with the player under her. She is freezable (the wiki's usual kill freezes
  her with ice spells).
- Each attack drains 2 Prayer points while Protect from Melee is on, hit or miss [WIKI Fight overview].
- Poison starting at 20 [WIKI], run by the engine's player poison (docs/engine.md 17: severity 100, a hit every 30
  ticks, the first 30 ticks after the poisoning, potions cure it [WIKI Poison]). The 1 in 4 chance per attack is
  UNVERIFIED; the roll is made hit or miss (Poison: monsters poison whether or not they deal damage). The Antipoison
  option (on) keeps it off.
- Death: seq 6256, removed 5 ticks later (124 cycles, UNVERIFIED against a recording); the run is won then. Her
  guardians go with her (UNVERIFIED: the same tick). Respawn (14 ticks [WIKI]) is not modelled.

## 4. Guardians

- Two come on the player's next attack once she is at 99 hp or lower, a splash too [WIKI guardian page; the Scorpia
  page: "the next attack against her"], once per kill; killed ones do not come back [WIKI].
- Spawn tiles: up to 2 tiles off her SW tile each way, random (UNVERIFIED). Overhead text "Scssss!" (UNVERIFIED).
- Each heals her 8 every 3 ticks (1.8 s) from up to 3 tiles away [WIKI], never from under her [WIKI Strategies]. The
  heal projectile: launch cycle 57, end 75 + 5 per tile, heights 43 -> 25, the heal on the tick the end cycle falls in
  (3 ticks at 1-3 tiles), no heal splat - all UNVERIFIED. The first heal is 3 ticks after they come (UNVERIFIED).
- Out of range they walk toward her (UNVERIFIED: the wiki says they despawn when "unable to reach" her); one that has
  not healed for 15 s (25 ticks) despawns [WIKI]. They can stand under her (no npc clip, UNVERIFIED) and are freezable.

## 5. Offspring

Ranged, max 2, every 4 ticks [WIKI], blocked by Protect from Missiles; poison starting at 6 [WIKI] on 1 in 4 damaging
hits (UNVERIFIED). Respawn 5 ticks [WIKI] after the 5-tick death anim. UNVERIFIED: hunt radius 5 tiles, attack range
7 with line of sight, the hit a tick after the attack with no projectile, and that once aggressive they stay so (the
wiki: aggressive to unpoisoned players and to those Scorpia is attacking). The Offspring option (on) spawns them.

## 6. Options, practice, setups

Options: Antipoison (on), Offspring (on). Practice: "Back to the start" (player and Scorpia to their start tiles, her
hp full, guardians cleared), actions "Summon her guardians" (her hp to 99 if above, guardians now) and "Heal Scorpia".
Presets [WIKI Strategies, magic]: Ice Barrage on the ice ancient sceptre in ancestral with Elidinis' ward (f), and a
Trident of the swamp in black d'hide; both pray Protect from Missiles. Items the sim has no row or use for
(teleports, looting bag, lockpick, stamina) are left out.

## 7. UNVERIFIED

Every timing not tagged [WIKI] above: the seq choice, start tiles, poison chance, guardian spawn tiles, shout, heal
projectile and landing, first heal, guardian walking and npc clip, despawn with her, offspring hunt radius, range,
hit delay and lasting aggression, death and despawn ticks. All of it would be settled by one recorded solo kill in
her cave that runs past half health (guardians up), with a few ticks near the offspring. Combat achievements (Guardians No More, I Can't Reach That,
Scorpia Adept / Veteran) are not added.

## 8. Needs from the engine

None for the fight as built. Her fire weakness and poison / venom rows go in the shared npc stats table when she is
registered.
