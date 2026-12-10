# Ezekiel

The Fractured Archive, second boss of the raid's layout (solo: team scale 1). Code: `src/content/ezekiel/` (`data.ts`
numbers, `fight.ts`, `index.ts`, `ezekiel.test.ts`).
Sources: cache (OpenRS2 `DEFAULT_CACHE_ID`: npc 16652-16656, seqs, spotanims, map square 63,86 = region 16214 collision),
the OSRS wiki (Ezekiel oldid 15421824, Animated_Sword, The_Fractured_Archive/Strategies), our recording
`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-02.bin` (one raid, cited as R with its
transcript ticks), `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Practice.bin` (a solo kill of 22 minutes:
202 cleaves, 51 specials, 47 bursts; P), all 14 recordings of him in `replays/bosses/tfa/` (126 specials, 15 last
phases; A), and published fight logs of 20+ kills read for the port (F; counts in the code comments). A value none of
them gives is marked UNVERIFIED. Where F and the recordings differ, the recordings are used.

## 1. Arena

- Region 16214 (63 << 8 | 86), plane 0; the raid room is an instance of it copied unrotated, so a world tile is the room
  tile + (4032, 5504). `data.ts` and this doc use room tiles.
- The floor is the 9x9 at room tiles 27..35 (cache collision: open; everything round it blocked). The swords stand off it
  at x or y 24 and 36. The middle 3x3 is 30..32.
- Player starts on (34, 31) (F: every player enters from the east). He starts in the middle (30, 30); in game he has walked
  round the room by then (F: 32,32 / 33,33 / 27,33 / 27,27), so this is a sim choice.

## 2. Npcs

| Npc | id | size | stand seq |
|---|---|---|---|
| Ezekiel | 16652 | 3 | 14683 (walk 14684) |
| Animated Sword | 16653 | 3 | 14707 |
| Fallen sword (last phase) | 16654 | 3 | the drop's hold pose, 14732-14744 |
| Lightning sword (the V) | 16655 | 1 | the side's hold pose, 14713 / 14721 / 14725 |
| Sword where he dies | 16656 | 3 | 14690 |

Ezekiel (wiki infobox): combat 984, 3,000 hitpoints solo, levels 250 attack / 150 strength / 200 defence / 80 ranged /
200 magic, attack +280, magic attack +250, defence +150 stab / +90 slash / +35 crush / +200 magic, ranged defence
+445 / +370 / +320 (light / standard / heavy), poison and venom immune, attack speed 5, max hit 77. Defence reduction is
capped at 60% (floor 120, wiki hotfix 21 Oct 2026). Animated Sword: 120 hitpoints (wiki, raised by half 11 Nov 2026; the
cache has 80), Defence 115, Magic 90, +100 on every defence, wiki ranged defence "?" (UNVERIFIED, 100 used).

## 3. The first phase

| What | Value | Source |
|---|---|---|
| First cleave | 6 ticks after the fight starts; his line 2 ticks after | F 4 of 4, P t4029 / t4031 / t4035 |
| Cleave, 5 ticks apart | two, then the special 5 ticks after the second | R t360 / 365 / 370, t396 / 401 / 406, t433 / 438 / 443, t469 / 474 / 479 |
| After the special | next cleave 7 ticks on, the second 5 later, then he waits for the swords | R 3 of 4 at 7 (one at 8, t370 -> 378), F 18 of 18 |
| Special's animation | holds him still 5 ticks | F |
| Swords fly | 14 ticks after the special (a row of three: 14, 15, 16) | wiki; R stun at +14, +15, +14, +15 |
| Swords gone | 2 ticks after they fly | F |
| Stun | recover 8 ticks after "Agh!", next cleave 12 ticks after it | R t384 -> 392 -> 396, t421 -> 429 -> 433, t457 -> 465 -> 469; F 16 of 16; P 25 of 25 |
| Stun by a full sword | a four whose sword through him was fully charged before its flight tick: 12 ticks, next cleave 16 after | A 9 of 9 (`...-Xarth-Ocellus-01` t464 -> 476 -> 480); filled on the flight tick 8 (`-03` t914, `-07` t638); a full row-of-three sword 8 (9 of 9) |
| No sword strikes him | line 2 ticks on, held 3, heal 4 ticks on (a tenth of his hitpoints, spots 4173 / 4174), next cleave 7 after the swords | F 3 of 3, P 17 of 17 (t4059 -> 4061 -> 4063 -> 4066); wiki: levels +10..40 to 200% (Defence 150%) |
| Which set | fours only until his hp has once been at or under 80% (floored); then a row of three, a four, a row... | A 126 of 126 (a row came at 80.1%, a four at 81.8%) |

- Cleave: the 16 tiles round his 3x3 but the 3 behind him (F, 74 cleaves), and a player under him (A 9 of 9, P t4817);
  up to 77 (wiki max, UNVERIFIED for the tank: others took 36 and 22 unprayed in A), 0 to 7 through Protect from Melee (P
  202 cleaves 0-6, A the tank of a four 19 cleaves 0-7; F said 0-9).
- Out of reach on his beat he steps; a step into reach cleaves from the new tile that tick, else he casts the magic attack
  the tick after his beat, stepping then too (P t4538 / t4539, t4960 / t4961): sound 12432 at his middle, 2 ticks to land,
  21 and 22 through Protect from Melee (P), max 77 (wiki) UNVERIFIED.
- Star Explosion: round his middle by Chebyshev distance, the ring at 2, the middle three of each side at 3, one tile
  straight out at 4 and at 5, cut at the floor's edge (A 126 of 126; P t4045 reaches 27,33 from a middle on 32,33); hits
  twice, 3 and 5 ticks after the special, 20 to 34 whatever the prayer (P 64 hits, 20 at t4956; wiki says 25-35).
- Swords: three or four at the room's edges; ten sets are recorded (eight fours, two rows of three; A 126 specials), the
  wiki's eleventh is in none (UNVERIFIED). Each flies across the room (its lane 3 tiles wide): a row's sword hits 27 to 32,
  a four's lane (two swords flying at each other) 46 to 54 (P 22 hits, uncharged; wiki up to 55), and a bleed of 2 (bleed at
  6, 11, 16 ticks and by chance at the others, F 16 bleeds). Charged (hitpoints taken off it): its charge is added, capped
  at 70 (wiki); no recording has a charged sword on the recorder. One hit a tick however many lanes cover the player.
- A sword strikes him only with his whole 3x3 in its lane (F 41 of 41 sets). He takes one splat a tick on: each sword
  through him 12 to 15 plus its charge (A: one sword 12-15, two 24-30, a full one 92-95 = 12-15 + its 80; F said 12-16).
- A sword is fully charged at 119 taken: the sim keeps it at 1 hp (it is never killed).
- Dodge: a walk click on the tick a sword flies or a bolt strikes, while the player would be hit, moves him up to 3 tiles
  toward the clicked tile onto a tile that attack does not cover (F 75 dodges), with a roll (14705, 2-3 tiles) or backstep
  (14706, 1 tile). Not with an attack click. The sim teleports the player (F shows the move takes under a tick). P: 91 of 93
  dodges ended on the clicked tile; a click outside the closed middle stopped on its edge (t5986).
- Wind spells deal 125% more on a sword and always max (wiki); the sim applies the 2.25x, the always-max is not modelled
  (the engine has no hook for a guaranteed spell hit). A sword is never killed, only charged (UNVERIFIED: kept at 1 hp).
- He takes 15% of magic damage (wiki "roughly 85%" resisted; no recording has a cast at him). His 25% earth weakness is not
  modelled.

## 4. The last phase

- Starts the tick after his hp is under 34% (floored percent at or under 33), not at the wiki's 35%: A 13 of 15 last
  phases enrage 4 ticks after the first such tick (P t5703 1016 of 3000; 34.7% 14 ticks earlier did not start it); the
  other 2 fell inside a special's 5 still ticks and waited for their end.
- Tick offsets from its start (F 4 of 4, A 15 of 15): he goes to the side of the middle nearest his south-west tile at once
  and faces it (A 15 of 15: west 6, south 4, north 3, east 2; four-way ties west 4 of 4, east over north once);
  enrage animation at 3 with spots 4175 / 4177; the 9x9 but the middle closes at 5 with sound 12407 and spot 4178; seven fallen swords drop at 6
  and a player outside the middle is put on its nearest tile; the V of three lightning swords rises at 8 (tip toward the
  players, the others at his sides); first burst at 12, then every 11 ticks, each with spot 4175 on him 225 cycles on.
- A burst is the three patterns once each, the tip's never last (wiki). The sword each bolt spares is the one not lit; the
  bolt strikes these middle tiles: the tip spared = the two rows nearest him, a side spared = all but that
  side's two far tiles (F 96 bolts). Bolts land 4, 5 and 6 ticks after the burst.
- Bolt damage by bolt, unprayed and through Protect from Magic (F 125 bolts): 16-23 / 9-14, 10-24 / 6-14, 5-19 / 2-12 (P 43
  bolts through Protect from Melee: 16-22, 11-24, 5-15; the Protect from Magic ranges are F's only).
- A bolt reads the player's tile at the start of the tick; F shows the game reads where he ends it (7 of 7 who walked onto a
  struck tile were hit). UNVERIFIED simplification.
- Death: "...Formidable.", the fixtures fall and are gone a tick on, a sword (16656) stands where he stood, the run is won 10
  ticks after (F 4 of 4). The wiki's lower damage taken in this phase is not modelled (F: recorded hits as high as before).

## 5. Not modelled (engine gaps)

- 5% special attack energy per dodge (wiki): `EncounterContext` has no call to grant energy.
- A sword's charge bar and timer bar, and the pose he holds stunned (14692) and from his enrage (14696): one stand seq per npc.
- The V's two sides' own models (62641 / 62642): an npc has one model.
- Always-max wind spells, his earth weakness, raising his Defence after "Saradomin, give me strength": no engine hook. His
  Strength and Magic levels still rise and scale his max hits (UNVERIFIED scaling).
- The dodge move is a teleport, not the half-tick move of the game.

## 6. Lobby

`lobbyNpcId` 16652 (size 3). Posed extent from `standingExtent` over the stand seq: reach 191, top 287 (the stand seq is
skeletal: UNVERIFIED that the pose is the game's).
