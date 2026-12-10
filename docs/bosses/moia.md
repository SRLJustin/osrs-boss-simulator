# Moia

The Fractured Archive, third boss on the raid's left-hand path (after Ezekiel or Bork and the Smorks, before Xarth or
the Dagon'hai; the right path has Dreadnoth the Jellied there). Code: `src/content/moia/` (`data.ts` numbers,
`fight.ts`, `index.ts`, `moia.test.ts`). Built as a solo fight; tagged Unfinished (no solo recording, see 9).

Sources:
- C: the cache (OpenRS2 `DEFAULT_CACHE_ID`): npcs 16667 / 16670, their seqs, spotanims 4213-4224, 2421, 1103, map
  square 63,88 (region 16216).
- W: the OSRS wiki - "Moia" oldid 15419410, "Undead binder" oldid 15412398, "The Fractured Archive/Strategies" oldid
  15430133 (section Moia, Phase 1, Enrage phase).
- A: every recorded fight: `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Moia-Xarth-Ocellus-2raids-01` (kills from
  ticks 1196 and 3736, 5 raiders), `...-2raids-02` (620 and 3495, 5 and 4), `...-Moia-Xarth-Ocellus-4raids` (1217, 3692,
  6945; 5, 6 and 8), and one 4-raider wipe at about 90% seen by four recorders (`...-Bork-Moia` 1526, `...-Moia-2raids-01`
  3044, `-02` 3389, `-03` 3072). "T+N" = ticks after her add; counts below are "n of m" over A.

How a fight reads in a transcript: the room's `build_area` copies source (4032, 5632) unrotated, so npc lines carry
template tiles directly. "Challenge started: Moia." comes the tick the player takes the transporter; she is `[add]`ed
3 ticks later (`hpbar_hud_npc` 16667 the same tick; the boss HUD's hp is varbit 6099, base 6100).

## 1. Arena

- Region 16216, plane 0. The floor is the 9x9 x 4059..4067, y 5659..5667 inside a fence ring with a gap mid each side;
  every recorder tile in a fight lies in it. The tests block everything else to walking (not line of sight); the page
  uses the cache collision.
- The transporter (loc 62610 at 4074,5663) teleports the player to (4066, 5663) the tick it is used (A, 11 of 11); the
  sim starts the player there.
- Her posts (south-west tiles of her 3x3): west (4055, 5662), south (4062, 5655), north (4062, 5669), east (4069, 5662);
  the enrage centre (4062, 5662). Projectiles leave from her centre tile (SW + 1).

## 2. Npcs and stats

| Npc | id | size | stand / walk | other seqs |
|---|---|---|---|---|
| Moia | 16667 | 3 | 14783 / 14783 (C) | daggers, volleys and the charge blast 14785, smoke spell 14786, chant 14787, teleport 14788, death 14784 (A) |
| Undead binder | 16670 | 1 | 14789 / 14790 (C) | swing 14791, death 14792 (A) |

- Moia (W infobox, C stats agree): 1,900 hitpoints for a team of 1 or 2 (W table: 2,760 for 3; A HUD 3,550 / 4,350 /
  5,150 / 6,750 at 4 / 5 / 6 / 8), Attack 1, Strength 1, Defence 195, Magic 350, Ranged 200; magic attack +300 (strength
  +15), ranged attack +350 (strength +35); defence stab +20 / slash +110 / crush +15, magic +30, ranged light +60 /
  standard +120 / heavy +140; attack speed 5; max hits 32 ranged, 44 magic; poison 0% resistance, venom converts to
  poison. Defence drains stop at 117 (W, 60% cap). C combat level 1004 (W infobox 1,064; A level_change 1,124 / 1,194 /
  1,255 / 1,375 for 4 / 5 / 6 / 8).
- Undead binder (W, C stats agree): 95 hitpoints for 1 or 2 (W; A from the damage each took: 170 / 210 / 250 / 330 at
  4 / 5 / 6 / 8), Attack 1, Strength 170, Defence 225, Magic 50, Ranged 1, strength +15, defence +12 / +15 / +10, magic
  -20, ranged +30 / +90 / +20, attack speed 5, max hit 22 crush, freeze 100% resistance. C combat level 135.

## 3. The 5-tick slots

| What | Value | Source |
|---|---|---|
| Her add | 3 after "Challenge started", on the west post facing east, 4220 on her, fading in over 15 cycles | A 11 of 11 |
| First slot | T+5, then one every 5 (every 14785 / 14786 / 14788 / 14787 on the grid) | A |
| Daggers | every slot that is no special | A |
| Specials | the first on slot 5 (T+25), each later one 4 or 5 slots after the last; teleport, teleport, smoke spell, repeating | A, every special of every fight (e.g. 2raids-02 K1: T+25, 45, 65, 85, 110, 135) |

- Dagger: 14785 and projectile 4214 from her centre, start 10, end 30, angle 135, progress 20, heights 340 -> 95 at
  every distance: it lands 1 tick after the throw. Protect from Missiles on the throw tick blocks it: 228 of 229 prayed
  throws splat 0 on the recorder; unprayed 10 to 32 (22 of 24, 2 misses). One synth per throw, 12482 / 12483 / 12484,
  delay 40 cycles.
- Teleport: 14788 and 4219 on her on the slot; a tick later she is on another post with 4220 (fading in), her Attack op
  hidden that tick and back the next, and the volley leaves from the new post (A). The post: of the other three, the
  one whose SW tile is nearest the players (summed Chebyshev distance; solo = the player's distance), a tie random.
  W: "standing in the northwest corner will prompt Moia to teleport north".
- Magic volley: 14785 and projectile 4213, start 15, end 180 from a post (lands 6 after), end 210 from the enrage centre
  (lands 7 after), angle 150, progress 100, heights 340 -> 95; synth 12472 (the target's own since the update of 3
  November 2026, W Changes). Protect from Magic on the landing tick blocks it (a 0 splat on each of 49 prayed
  landings); unprayed 36, 42, 44; 4216 on the target at height 80 as it lands.
- Smoke spell: 14786 and 4217 on her, "Moia casts a smoke spell, targeting you!" to the target, area sound 150 range 15
  at her centre, projectile 4218 start 20, end 120, angle 127, progress 0, heights 255 -> 124. "You are infected!" 4
  after the cast (A, 2raids-02 T+135 -> 139).

## 4. The cough

- The infected player coughs on infection and every 8 after, 4 coughs; "You are no longer infected." 27 after the
  infection (A: T+139 -> T+166). Each cough: 1103 at height 160 on them, a prayer drain that tick and a poison splat a
  tick later. Unresisted splats 2, 5, 13 and drains 2, 6, 15, 38 (one recorded infection, 2raids-02 t3458-3483); the
  fourth splat 20 is W's ("2, 5, 13, then 20"). With a serpentine helm worn: 2 and 2 every cough (8 of 8), and no
  "You have been poisoned!".
- A player's cough infects binders within 1 tile (2 of 2; a binder 2 off was not); a binder's cough spreads nothing.
  A binder's cough is a splat of 1 to 20 on it (recorded 2, 13, 20).

## 5. Undead binders

- The first 8 come 3 after her add, one on each station but the west one (11 of 11; W "except for the central-west
  tile"), each with map anim 2421 and area sound 9140 range 10.
- Stations, one loop: W (4059,5663), centre (4063,5663), NW (4059,5667), N inner (4063,5665), NE (4067,5667), E
  (4067,5663), SE (4067,5659), S inner (4063,5661), SW (4059,5659). Every shuffle moves each binder one station on, one
  tile a tick, diagonal first.
- Shuffles every 15 from T+10 (T+10, 25, 40 ... in 11 of 11; W says every 10).
- Waves every 30 from T+20 (T+20, 50, 80, 110) of max(1, 6 - binders up), on free stations in loop order from NW (A:
  1 with 6 or more up, else up to 6; W instead says she slams the arena when 9 are up - never recorded).
- A binder swings (14791) at a player within 2 tiles every 5 ticks, the splat on the swing tick; its first swing 4
  after it stops walking (A: steps T+10..13, swing T+17). Max 22 (W). A player standing on its tile is shoved one tile
  toward the floor centre (longer axis, north / south on a tie) with "Grah!" and plays 14531.
- A dead binder plays 14792 and is removed 5 later.

## 6. Enrage

| What | Tick | Source |
|---|---|---|
| "Cease this futile resistance!", no attack | the slot her whole percent is 33 or less (W "below 34%") | A 7 of 7 kills |
| Hidden: map anim 4219 at her centre; the binders up heal to full; max(1, 6 - up) more join | +1 | A |
| The binders walk to their ring tiles | +5 (one +6) | A |
| Back on the centre (4062, 5662) facing north, 4220 | +11 | A |
| Chant 14787 and "Useless corpses... Give me your strength!": set 1, its charge starts | +13 | A |

- Hits on her land from 2 ticks after the return (5 of 7; W says she is unattackable 3 ticks): the sim makes her
  attackable on the return.
- Ring tiles round her 3x3 (clockwise from W): (4059,5663), (4061,5665), (4063,5666), (4065,5665), (4067,5663),
  (4065,5661), (4063,5660), (4061,5661); station -> ring tile W 0, NW 1, N inner 2, NE 3, E 4, SE 5, S inner 6, SW 7.
- A set steps one ring tile on at chant +2 (a fresh "Again!" set only), +14 and +25 (A walk starts).
- Slots keep the 5-grid from each chant; the first volley (from the centre, lands +7) 25 after the first chant.
- The charge: 36 ticks, then 34, then 32 (endtime 1080 / 1020 / 960 of the charge headbar: 7 / 7 / 3 set starts). At
  the fill: 14785 and no projectile; 5 later "Again!" with the chant and 6 fresh binders on free ring tiles (A).
- Empower gfx on each binder of a set: 4224 (delay 5 cycles) at chant +1, 4223 at chant +4.

## 7. Death

- 14784 with 4221 and "Hmph!"; her binders die a tick later; she is removed and "Challenge complete" comes 5 after
  (A 4 of 4).

## 8. Boss select

- Lobby npc 16667 (size 3; the cache scales her 150). Showcase: 14785 (daggers), 14788 (teleport), 14786 (smoke spell),
  14787 (chant) - all on skeleton 2734 like her stand 14783. Posed extent of the stand: radius 95.6, top 359.8.

## 9. UNVERIFIED

- Solo: no recording is solo. The solo hitpoints (1,900 / 95) are W's; every rule is as recorded with 4 to 8 raiders.
  The team scaling (hp, levels) is not modelled.
- Which of 4 or 5 slots between specials (random here).
- The binder swing through Protect from Melee: 0 to 11 here (W "slightly mitigates"; 2 of 2 prayed swings splat 0).
- The binder cough's range 1 to 20.
- The 4th cough's splat 20 (W) and its drain 38 (one recorded infection).
- Wave stations "nearest the players": the teams always stood near NW, so the order from NW is used.
- Which stations the binders that join on the hide take (random here).
- The CENTRE station's ring tile on the gather (never seen walking).
- Ring steps every 11 after the third, and the way round: random per set, 1 in 4 clockwise (A: 2 of 8 sets).
- Charges after the third (2 shorter a set, at least 10); W says 40 then 2 less a set.
- The blast with binders up: never recorded (every recorded fill had none up). W: "roughly 20 - 30 damage to all of the
  players in the arena per undead binder alive": one unprayable splat of 20-30 per binder here. 4222 on each binder then.
- W's enrage heal (her return heals her a binder's remaining hp + 80 when one stands on the centre) is not in A and not
  modelled.
- Binders walk through each other (`blocksNpcs: false`).

## 10. Needs from the engine

- Overhead text on the player (the cough's "*Cough*"); the sim shows it on coughing binders only.
- A player exact move (the shove slides the player over 29 cycles, angle 512); the sim places the player on the tile.
- A charge headbar under her health bar (headbar 77, fill 30 -> 0): the sim shows the countdown as the boss bar's second
  bar (`setBossBarExtra`).
- Moia's npcstats row (poison 0% resistance, venom converts to poison) and the binders' (poison and venom 0%): the
  registry integrator adds them in `src/shared/npcstats.ts`.
