# Ezekiel

The Fractured Archive, second boss of the raid's layout (solo: team scale 1). Code: `src/content/ezekiel/` (`data.ts`
numbers, `fight.ts`, `index.ts`, `ezekiel.test.ts`).
Sources: cache (OpenRS2 `DEFAULT_CACHE_ID`: npc 16652-16656, seqs, spotanims, map square 63,86 = region 16214 collision),
the OSRS wiki (Ezekiel oldid 15421824, Animated_Sword, The_Fractured_Archive/Strategies), our recording
`replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-02.bin` (one raid, cited as R with its
transcript ticks), and published fight logs of 20+ kills read for the port (F; counts in the code comments). A value none
of them gives is marked UNVERIFIED.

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
| First cleave | 6 ticks after the fight starts; his line 2 ticks after | F 4 of 4 |
| Cleave, 5 ticks apart | two, then the special 5 ticks after the second | R t360 / 365 / 370, t396 / 401 / 406, t433 / 438 / 443, t469 / 474 / 479 |
| After the special | next cleave 7 ticks on, the second 5 later, then he waits for the swords | R 3 of 4 at 7 (one at 8, t370 -> 378), F 18 of 18 |
| Special's animation | holds him still 5 ticks | F |
| Swords fly | 14 ticks after the special (a row of three: 14, 15, 16) | wiki; R stun at +14, +15, +14, +15 |
| Swords gone | 2 ticks after they fly | F |
| Stun | recover 8 ticks after "Agh!", next cleave 12 ticks after it | R t384 -> 392 -> 396, t421 -> 429 -> 433, t457 -> 465 -> 469; F 16 of 16 |
| No sword strikes him | line 2 ticks on, held 3, heal 4 ticks on (a tenth of his hitpoints), next cleave 7 after the swords | F 3 of 3; wiki: levels +10..40 to 200% (Defence 150%) |

- Cleave: the 16 tiles round his 3x3 but the 3 behind him (F, 74 cleaves), up to 77 (wiki max), 0 to 9 through Protect from
  Melee (F: 74 splats). If he cannot reach the player he casts a magic attack instead (wiki): 2 ticks to land, max 77
  UNVERIFIED (seen once in F, damage never recorded).
- Star Explosion: the tiles 4 steps (|dx| + |dy|) from his middle but his own, cut at the floor's edge; hits twice, 3 and 5
  ticks after the special, 20 to 35 whatever the prayer (F 29 hits; wiki says 25-35, the recorded 20s are under it).
- Swords: three or four at the room's edges in one of eleven sets (nine fours, two rows of three; F 44 specials). Each flies
  across the room (its lane 3 tiles wide) up to 55 and a bleed of 2 (wiki; F 28-55; bleed at 6, 11, 16 ticks and by chance at
  the others, F 16 bleeds). Charged (hitpoints taken off it): up to 70 (wiki), lower bound UNVERIFIED. One hit a tick however
  many lanes cover the player.
- A sword strikes him only with his whole 3x3 in its lane (F 41 of 41 sets). He takes one splat a tick on: each sword
  through him 12 to 16 plus its charge (F 53 strikes).
- Dodge: a walk click on the tick a sword flies or a bolt strikes, while the player would be hit, moves him up to 3 tiles
  toward the clicked tile onto a tile that attack does not cover (F 75 dodges), with a roll (14705, 2-3 tiles) or backstep
  (14706, 1 tile). Not with an attack click. The sim teleports the player (F shows the move takes under a tick).
- Wind spells deal 125% more on a sword and always max (wiki); the sim applies the 2.25x, the always-max is not modelled
  (the engine has no hook for a guaranteed spell hit). A sword is never killed, only charged (UNVERIFIED: kept at 1 hp).
- He takes 15% of magic damage (wiki "roughly 85%" resisted; no recording has a cast at him). His 25% earth weakness is not
  modelled.

## 4. The last phase

- Starts when his hitpoints fall under 35% (wiki; F by damage dealt), 1 to 6 ticks after the hit (F 13 kills).
- Tick offsets from its start (F 4 of 4): he goes to the nearest side of the middle at once and faces it (west 7 times of 13,
  south and east 3 each, north never: UNVERIFIED, taken as the south turned); enrage animation at 3 with spots 4175 / 4177;
  the 9x9 but the middle closes at 5; seven fallen swords drop at 6 and a player outside the middle is put on its nearest
  tile; the V of three lightning swords rises at 8 (tip toward the players, the others at his sides); first burst at 12, then
  every 11 ticks.
- A burst is the three patterns once each, the tip's never last (wiki). The sword each bolt spares is the one not lit; the
  bolt strikes the middle tiles shown by the hazard overlay: the tip spared = the two rows nearest him, a side spared = all but that
  side's two far tiles (F 96 bolts). Bolts land 4, 5 and 6 ticks after the burst.
- Bolt damage by bolt, unprayed and through Protect from Magic (F 125 bolts): 16-23 / 9-14, 10-23 / 6-14, 5-19 / 2-12.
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
