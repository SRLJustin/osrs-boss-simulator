# Archive Guardian: The Fractured Archive's first boss

Content module `src/content/archive-guardian/` (export `archiveGuardianEncounter`, id `archive-guardian`).
Tags: [CACHE] npc, seq, spotanim and loc defs of the default cache, [W] the OSRS wiki (Archive Guardian,
Inert Guardian, The Fractured Archive/Strategies, read 2026-12-10), [REC] the recording
`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-OcellusP1-02.bin` (one flying, grounded, flying cycle,
ticks 787-932), UNVERIFIED = no source above gives it. Every number carries its tag in `data.ts`.

## 1. Npcs and room [CACHE]

| npc | what |
|---|---|
| 16657 | Inert Guardian, 5x5, op "Touch" (the sleeping boss) |
| 16659 | Archive Guardian flying, 5x5, hp 550 (the shield), levels 250 / 260 / 240 / 280 / 250 |
| 16660 | grounded form, hp 1,100 |
| 16661 / 16662 / 16663 | Inert Guardian 2x2: before the fight / active ("Attack") / rubble |
| 16664 | Vine, 1x1 |

The room is an instance of map square 64,87 (region 16471) copied unrotated: world tile = local + (4096, 5568).
The boss starts on local (29,29) [REC: world 4125,5597]. Open floor is local x 23..39 and y 15..48 (cache collision
dump); the pillars sit on x 21-22 and 40-41. Stats per form follow the wiki infobox: magic defence +130 flying, +50
grounded, fire weakness 80%, poison / venom / freeze immune.

## 2. The fight

1. Wake [UNVERIFIED]: touched one tick in, flying `WAKE_TICKS` (5) later; the batteries come alive then.
2. Flying: its shield (hp 550) takes the damage. The first attack comes 4 ticks after it flies, then every 5 [REC, W]:
   rocks (ranged, rolls vs the player's ranged defence, Protect from Missiles leaves at most 10), or, when the
   player stood under it the tick before, the slam 5 times in 9 [W: "a majority of the time"], or mushrooms after
   4-6 regular attacks (then 2-6). Rocks land 4 ticks on, the slam 1 tick on [UNVERIFIED].
3. A target 5 tiles off its edge or out of its sight: it flies to a tile beside him in one tick, its next attack
   2 ticks later [REC: mushrooms at 821, swoosh 824, attack 827].
4. The hit that breaks the shield shows what was left of it and drops it: 3 ticks falling (the target is lost),
   then it lands (up to 30 to a player beside it [W]). Grounded it is the 1,100-hp form for 35 ticks
   [REC: 836 -> 871; the wiki says 34], attacks nothing, and grows a vine beside the player every 3 ticks [W]; each
   swipes its 3x3 three times (up to 20, about 11 through Protect from Melee [W]).
5. It rises with the shield whole: Defence = 260 - 130 x damage taken / 1,100 (not below 156) and Magic = 250 + 125 x
   damage / 1,100 [W]; a special's lower Defence stays. First attack 5 ticks after the rise [REC: 871 -> 876].
6. Below 33% true hitpoints [W] it is enraged (it rises at once if grounded): mushrooms, the Hyper Beam 5 ticks on,
   mushrooms 15 after that [UNVERIFIED]. A shield broken while enraged leaves it on the ground, beaming, to its
   death. The beam lands 10 ticks after it starts [UNVERIFIED], 96 [UNVERIFIED; infobox "99+"], a third less through
   Protect from Magic and a third less through a wall [W]; it destroys the first Inert Guardian on its line.
7. Four batteries [W]: destroyed, a blast 4 ticks later takes 40% of the maximum shield while it flies, 15% of its
   hitpoints while grounded; enraged, what the shield cannot take spills onto its hitpoints (at most 15%). South-west
   and north-east are in melee's reach, north-west only ranged / magic, south-east none (the beam only). Flat armour -4.
8. Mushrooms: one beside the player, one up to 3 tiles off [W]; ripe 3 ticks on [UNVERIFIED; the wiki says 5],
   a player beside a ripe one bursts it (10 to anyone still beside it a tick later, nothing to one who stepped two
   tiles off [W]); gone 2 ticks after.

## 3. Melee and magic rules [W]

Flying, a non-halberd melee hit does nothing ("It's flying too high to hit using melee."); halberds reach it. Ancient
Magicks do nothing. Both are modelled as a 0 hit (see section 5).

## 4. Setups

Preset 0: Ascension crossbows with the Obligator in the inventory (the wiki's top tier), a Serpentine helm; preset 1:
Armadyl crossbow and the Abyssal bludgeon [W Strategies]. The test fight clicks only the boss and wins with both.

## 5. Not modelled (engine support missing)

- Poison from a mushroom burst, the 12-tick run lock, and the Serpentine helm's immunity: no player poison or run
  lock in the engine.
- The refused-attack behaviour: melee / Ancient hits land as 0 instead of the click being refused; the Eye of Ayak
  special's drain immunity; the 80% fire weakness; the Inert Guardian's flat armour is applied by the module (+4 on
  a melee or ranged hit), not by the engine's damage formula.
- Touching the sleeping boss, other team sizes (solo 550 / 1,100 only), the wiki's small rocks "from behind",
  assist overlays beyond the engine's prayer helper and attack tiles, Vengeance.

## 6. UNVERIFIED list

Wake timing, slam max (50 / 27), rock max (50; the infobox says 25), seqs of the slam / beam / death / vine, the
beam's 96, its 10 and the enraged 5 / 15 gaps, ripe 3, vine timings (first 5 ticks, sinks 12), battery tiles and
150 hitpoints (the cache row says 180), the beam walls' tile list, the halberd id list, the melee refusal text,
the player start tile, the sounds 12175 / 12218.
