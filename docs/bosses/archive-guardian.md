# Archive Guardian: The Fractured Archive's first boss

Content module `src/content/archive-guardian/` (export `archiveGuardianEncounter`, id `archive-guardian`).
Tags: [CACHE] npc, seq, spotanim and loc defs of the default cache, [W] the OSRS wiki (Archive Guardian,
Inert Guardian, The Fractured Archive/Strategies, read 2026-12-10), [REC] the recording
`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-OcellusP1-02.bin` (one flying, grounded, flying cycle,
ticks 787-932), [SOLO] the solo kill `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Practice.bin`
(touched t2531, flying t2536, six groundings, enraged t3741, killed t3895), [TEAM] the other raid recordings in
`replays/bosses/tfa/` (named where used; counts are over all 52 Guardian recordings there, the recorder's own tile
and hits), UNVERIFIED = no source above gives it. Every number carries its tag in `data.ts`.

Recordings searched: every transcript under `replays/_transcripts/poh/` named for The Fractured Archive (52 with the
Guardian, played and spectated), plus a grep of the whole directory for the boss's names and ids. Transcripts show
other raiders only through the boss's facing line, so damage numbers come from hits on the recorder.

## 1. Npcs and room [CACHE]

| npc | what |
|---|---|
| 16657 | Inert Guardian, 5x5, op "Touch" (the sleeping boss) |
| 16659 | Archive Guardian flying, 5x5, hp 550 (the shield), levels 250 / 260 / 240 / 280 / 250 |
| 16660 | grounded form, hp 1,100 |
| 16661 / 16662 / 16663 | Inert Guardian 2x2: before the fight / active ("Attack") / rubble |
| 16664 | Vine, 1x1 |

The room is an instance of map square 64,87 (region 16471) copied unrotated: world tile = local + (4096, 5568).
The boss starts on local (29,29) [REC, SOLO: world 4125,5597]. Open floor is local x 23..39 and y 15..48 (cache
collision dump). The batteries stand at (4114,5592), (4114,5605), (4139,5605), (4139,5592) [SOLO t2536]; the
south-east one gets no ops. Stats per form follow the wiki infobox: slash +110 / +90, magic +130 / +50, ranged
+120 / +115 flying / grounded, fire weakness 80%, poison / venom / freeze immune.

## 2. The fight

1. Wake: the touch plays 14755 + 4206, it flies 5 ticks later [SOLO 2531 -> 2536]; the batteries come alive then.
2. Flying: its shield (hp 550) takes the damage. The first attack comes 4 ticks after it flies, then every 5
   [REC, SOLO 2540, 2545 ...]: rocks (ranged, landing 4 ticks on, up to 50 [W "up to 50+"; TEAM: 12 unprayed hits
   2-48, `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-Ocellus-4raids-02.bin` t10854 -> 48];
   Protect from Missiles leaves 0-10 [TEAM: 437 of 438 prayed hits on recorders] and counts on the throw tick
   [`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-OcellusP1-01.bin` t345: prayed a tick late,
   24 at t349; 14 throws with Protect from Melee up at the throw landed unprayed, 0-48]), or the slam (below), or mushrooms.
3. Mushroom waves take an attack slot from 24 ticks after it first flies, 15 after a rise and 25 after a wave, then
   1 in 2 per slot, never with the shield under 15% [SOLO waves 2560 (+24), 2590, 2617, 2643, 2673, 2703, 3060 / 3085 /
   3110; the roll and the floor UNVERIFIED]. One mushroom 1 tile from the player and one 3 tiles off [SOLO].
   Ripe 3 ticks on; the player beside a ripe one bursts it, at the earliest 5 ticks after it grew [SOLO: grown 2590,
   burst 2595]. A tick later, by the tile he ended the burst tick on:
   - beside it: a 10 poison splat and poison starting at 10 (severity 50), "You have been poisoned!", run off and
     refused for 12 ticks, then back on [SOLO 2649: poison 0 -> 50, splat 10, run off; "You're too drowsy to run!"
     2655; run on 2661; again 2685 -> 2697; W Strategies]. With a poison immunity running: no splat, no poison, run
     still off and locked [W Strategies "avoid the poison damage only"]. A serpentine helm: the splat, no poison, run
     off but free to turn back on [W Strategies].
   - 2 tiles off: a 3 or 4 poison splat (2 one time in 20), nothing else [SOLO 2596: 4, 2654: 4, 2893: 3];
     nothing farther. Gone 2 ticks after the burst; unburst ones stay.
4. Slam: only for a target under it the tick before, 1 in 2 [TEAM: the recorder under it before 9 slots drew 5 slams
   and 4 volleys; beside an edge 0 slams in 25 slots, at a corner 0 in 6; the faced tiles of other raiders give 9
   slams all from under it, 0 in 29 beside; W Strategies: stand under it the tick before it attacks]. It lands a
   tick later only on a player still under it: 5 of 5 slams on a recorder who stepped out on the slam tick drew no
   splat [`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Moia-Xarth-Ocellus-4raids.bin` t3202, t3207, t3232,
   t5789; `...-Bork-Moia-Xarth-Ocellus-2raids-01.bin` t778]. Its damage is UNVERIFIED (no recorder stayed under one).
5. Charge: a target more than 6 tiles off its edge [SOLO: 20 of 20 charges at 7-10] is charged between attack
   slots (at least 2 ticks after a volley, 3 after a mushroom wave [TEAM: 43 charges 3 after a wave, none at 2;
   54 at 2 after a volley], 4 after a rise, 1 after it first flies): 14750 and a glide of
   min(60, 30 + 2 x tiles) cycles to the south-west tile 3 east and 2 south of him (him 3 tiles off its west edge)
   in 15 of 20 [SOLO], other sides in a fixed order when that one is off the room (UNVERIFIED order). The next attack
   comes 3 ticks after it [SOLO 2542 -> 2545, 2594 -> 2597; REC 824 -> 827].
6. The hit that breaks the shield: 3 ticks falling (no attacks), then it lands (14747 + 4202, map anim 4389 delay 20
   on its centre tile) [SOLO 2802 -> 2805]. A player under it or beside it takes 24-30 [W "up to 30"; SOLO t3528 27;
   TEAM 24-28 on all 9 landings with the recorder within a tile, none on 59 with it 2 or more off, e.g.
   `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-02.bin` t795 26]. Grounded it is the 1,100-hp form for 35 ticks, 6 more
   each later grounding [SOLO: 35, 41, 47, 53, 59], attacks nothing, and grows a vine every 3 ticks from 5 ticks after
   the landing, none in the last 6 [SOLO 2810 .. 2834]. A vine swipes its 3x3 at +3, +6, +9 (17-19, 10-11 through
   Protect from Melee read on the swipe [W "up to 20"; TEAM: 103 of 108 unprayed swipes on recorders 17-19, 122 of
   125 prayed 10-11; SOLO 3364 / 3367 / 3370: 10]), sinks at +12, is gone at +13.
   Vine tile: a player under it or beside an edge gets one on any of his 9 tiles; farther out, the neighbour away
   from its centre in the nearest of 8 directions, the mirrored one when a vine stands there, else his own tile
   [SOLO 3361 / 3364; the rest UNVERIFIED].
7. It rises with the shield whole (14748 + 4203): Defence = 260 - 130 x damage taken / 1,100 (not below 156) and
   Magic = 250 + 125 x damage / 1,100 [W]; a special's lower Defence stays. First attack 5 ticks after the rise
   [REC 871 -> 876; SOLO 2840 -> 2845].
8. Enrage once floor(hp x 100 / 1,100) <= 33 [W; SOLO 3741: 373 enraged]. Grounded, no more vines, and it rises 6
   ticks after the last vine [SOLO: vine 3738, cross 3741, rise 3744]. The loop from there: mushrooms at +5, the focus
   (14754 + 4204, "The Archive Guardian focuses intently on you!") at +10, the breath 10 ticks after the focus, every
   20 ticks, flying or grounded [SOLO 3749 / 3754 / 3764 / 3769 / 3774 ...]. A target out of reach is charged 2 ticks
   before the focus [SOLO 3772, 3792, 3872]. A shield broken while enraged leaves it on the ground, still in the loop,
   to its death [SOLO 3809]. The breath is 60-71, two thirds of that through Protect from Magic on its tick
   [SOLO: 7 prayed breaths 40-46; W: prayer and a wall each take a third], a third less through a wall [W]; team
   breaths split among the raiders in line, so they do not give the solo range; it destroys the battery on its line from its centre through the
   player [SOLO 3784: the south-west one, 3804: the south-east one].
9. Batteries: 150 hitpoints solo [SOLO]. Destroyed: 15025 a tick after the killing splat, rubble 3 ticks, and a blast
   4 ticks after the splat [SOLO 2729 -> 2730 / 2732 / 2733] taking 40% of the maximum shield while it flies [SOLO:
   220]; enraged, what the shield cannot take spills onto its hitpoints, at most 15% [W update note; SOLO 3808: shield
   151, hp 373 -> 304]. Grounded: 15% of its hitpoints [W] (see section 6). South-west and north-east are in melee's
   reach, north-west only ranged / magic (a melee click on it is refused), south-east none (only the breath). Flat
   armour -4 [W]: the engine adds 4 to each successful melee or ranged hit on them.
10. Death: 14749 on the killing hit, its last form 7 ticks later [SOLO 3895 -> 3902].

The replay test (`replay.test.ts`, `recorded.ts`) drives the solo kill's first flight (t2530-2800) with the
recorded player tiles and the recorded wave slots: all 52 attack slots and all 8 charges fall on the recorded ticks,
7 of 8 charges land on the recorded tile.

## 3. Melee and magic rules [W]

Flying, a melee click with anything but a halberd is refused with "It's flying too high to hit using melee."
[SOLO t2840; TEAM: 94 times]; halberds reach it. Ancient Magicks do nothing (a cast lands as a 0). Fire spells get
its 80% elemental weakness [W infobox] from the engine's npc stats row.

## 4. Setups

Preset 0: Ascension crossbows with the Obligator in the inventory (the wiki's top tier), a Serpentine helm; preset 1:
Armadyl crossbow and the Abyssal bludgeon [W Strategies]. The test fight clicks only the boss and wins with both.

## 5. Not modelled

- Needs from the engine: the "You're too drowsy to run!" line on a refused run click (the run lock refuses with no
  chat line); taking a running poison immunity away on a burst [W "have their poison immunity removed"]; a hook to
  hold the Eye of Ayak special's magic defence drain [W: no drain below half its magic defence, the grounded / airborne
  carry-over rules]; a refusal for one spellbook's casts with its line (Ancient Magicks land as 0, their message is
  not recorded).
- Team only: other team sizes (solo 550 / 1,100), the small rocks "from behind" on players within 5 tiles [W], the
  volley's extra targets, the breath shared along its line.
- Touching the sleeping boss (it wakes at the fight start), the Inert Guardian's idle 4207 every 3 ticks before the
  touch, Vengeance.

## 6. UNVERIFIED list

Each with what would settle it:
- Slam damage (50, 27 through Protect from Melee): a recording of a player standing under it through a slam.
- The mushroom wave's 1-in-2 roll and 15% shield floor: no variable found in the recordings (the census fits 1 in 2).
- The vine's beside-an-edge tile roll and own-tile fallback: a solo recording with the player tight against it.
- The charge's side order past the first (7 of 8 replayed landings match): more solo charges near the room's edges.
- The battery blast while grounded and not enraged (wiki 15%): a solo recording destroying one on the ground (the
  team recordings mix the blast into other raiders' splats).
- The beam's wall tile list: a solo breath fired through a pillar.
- The north-west battery's melee refusal line ("I can't reach that!"): a recording of a melee click on it.
- Wake timing from the fight start and the player start tile (the touch is not modelled).
