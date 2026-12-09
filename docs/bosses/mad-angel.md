# Mad Angel (post-quest, Ardeaglais)

Sources:
- Recording: `replays/bosses/OSRS-MadAngel.bin` (official world, rev 239, two kills; transcript
  `_transcripts/poh/bosses_OSRS-MadAngel.txt`), cited "R t<tick>". Four more recordings of her
  (`OSRS-MadAngel2..5.bin`) were not read for this page.
- Wiki: "Mad Angel" (oldid 15409808) and "Mad Angel/Strategies" (oldid 15422937), cited W.
- Cache (C): npc / seq / spotanim defs and region 10018 collision (OpenRS2 `DEFAULT_CACHE_ID`).
- S: tick readings of 19 further kills (swings, cleaves, blasts, smites), used for the numbers R does not
  show; they were not re-checked, so every number only S gives is marked so in `data.ts`.
Code: `src/content/mad-angel/` (`data.ts` holds every number below).

## 0. Ids [C]
| kind | id | use |
|---|---|---|
| npc | 16305 | Mad Angel, size 3, stand 4588; levels 150 / 175 / 230 / 755 / 250 / 150 (att, def, str, hp, rng, mag) |
| npc | 16307 / 16306 | her waking form (R t91-94) / asleep; the sim spawns 16305 straight (the forms differ only in the wake) |
| seq | 3321 wake, 4589 melee, 4590 smite, 8543 smite enraged, 14443 blast throw, 14448 death | |
| seq | 14429-14432 sweep right (draw, cleave, across, reset), 14433-14436 left | |
| seq | 14437-14439 right enraged (draw, cleave, across), 14440-14442 left enraged | |
| spot | 4010 wake, 4011 / 4012 smite / enraged, 4013 smite impact on the player, 4014 throw, 4015 ball | |
| spot | 4016 explosion, 4017 bounce on her, 1448 shadow on the ball's tile, 2184 on each swept tile | |
| sound | 12056 bounce, 12055 her hit by it, 12054 explosion: the pinned cache lists 12054 / 12056 without data, so only 12055 plays | |

## 1. Arena
- Region 10018 (map square 39,34), plane 0. Her tile (SW of the 3x3) 2532,2215 and the player at 2537,2215 (R t91).
- The nave floor is x 2529..2537, y 2211..2221 minus tiles a loc blocks (C); the explosion and the cleaves reach it.

## 2. Stats [W]
755 hitpoints, attack 150, strength 230, defence 175, magic 150, ranged 250. Attack bonuses +200 melee, +280 magic,
+64 ranged; defence stab 60, slash 80, crush 40, magic 185, ranged 205 / 185 / 165 (light / standard / heavy).
Attack speed 6. Golem, weak to earth (15%), immune to poison, venom, burn, cannons and freeze.

## 3. Timings
- Wake 91, first swing t95 (+4), swings every 6 (t95, 101, 107) [R]. The sim wakes her on its tick 1; she cannot
  be hurt for 3 ticks (UNVERIFIED: the sim's reading of the 16307 form).
- Standard attack: slash, max 31, 0-5 through Protect from Melee [W]; hitsplat 2 ticks after the swing [S].
- A special after three standard attacks (smite t113 after swings t95, 101, 107) [R]. Each round holds blast, sweep
  and smite in an order of its own, never one twice in a row (S: 67 of 67); a setup switch drops one from the round.
- The special ends her turn: sweep and smite give her next turn 5 ticks after the last cleave / strike tick
  (R t213 -> t219); the blast leaves her swinging.
- Enrage at 350 hitpoints (W): at her next turn she says "...!" (R t179) and the first enraged special starts
  4 ticks later (R t183); from then on a special every turn, a fresh round first.

## 4. Specials
- Blast: throw (seq 14443), the ball leaves 1 tick later, lands 5 ticks after (enraged 4) on a tile within 2 of the
  player [S]. The player on that tile as the landing tick begins bounces it: 18-22 to her, her hitsplat 2 ticks
  after it returns, rethrown the next tick, three times, then the blast is over [W, S]. Otherwise it explodes:
  27-33 to the player (13-16 through Protect from Magic) and the graphic on every floor tile. The engine reads the
  player's tile before his own move, so a step onto the tile on the landing tick is too late (S counts 10 of 66
  bounces only from the tile before the move and 8 only after).
- Sweep: she faces the player's side (by the larger axis), draws the sword to a random side (seq draw) and cleaves
  4 times, 6 ticks apart (R t143 draw, t149 / 155 / 161 / 167; enraged 6 times, 4 apart, R t189 draw,
  t193-213) [R]. Each cleave sweeps the half of the nave in front of her on her sword's side, cut along the diagonal
  through her middle (S, 126 of 131), her own tiles included but not the player under her. 22-28 (11-14 through
  Protect from Melee) [UNVERIFIED low end]. Between cleaves the sword stays or crosses at 50% (S) and she turns to
  the player's tile as the tick began.
- Smite: lightning strike 6 ticks after the smite (enraged 6, 10, 12) [R t219 enraged smite, S]; the impact graphic
  on the player the tick before each. 28-32; Protect from Magic on before the strike takes 75% (7-8) [W]. Protect
  from Magic switched on the strike tick (and not the tick before) negates it and arms the player's next hit as a
  max hit [W]; the arming lasts 20 ticks (UNVERIFIED).

## 5. Not modelled
- The sweep's reward (a cleave dodged to her side: the next attack always hits and rolls at least half the max) and
  the golembane bonus on golem-slaying weapons (granite hammer, +30%) need engine support (a player-attack
  modifier, an npc attribute); until then the dodge only avoids the damage.
- S read 14-16 (half) for a smite prayed more than a tick early; the sim uses the wiki's 75% for any early prayer.
- The 16307 waking form, the remains npc, the smite's second and third strike prayers beyond the above.
