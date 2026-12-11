# Mad Angel (post-quest, Ardeaglais)

Sources:
- Recordings (official world): `replays/bosses/OSRS-MadAngel.bin` (rev 239, two kills; transcript
  `_transcripts/poh/bosses_OSRS-MadAngel.txt`), cited "R t<tick>", and `OSRS-MadAngel2..5.bin` (19 more kills,
  transcripts `bosses_OSRS-MadAngel2..5.txt`), cited "R2..R5 t<tick>"; "R..R5" = counted over all five.
- Wiki: "Mad Angel" (oldid 15409808) and "Mad Angel/Strategies" (oldid 15422937), cited W.
- Cache (C): npc / seq / spotanim defs and region 10018 collision (OpenRS2 `DEFAULT_CACHE_ID`).
- S: older tick readings of further kills, used only where R..R5 were not re-counted; marked so in `data.ts`.
Code: `src/content/mad-angel/` (`data.ts` holds every number below).

## 0. Ids [C]
| kind | id | use |
|---|---|---|
| npc | 16305 | Mad Angel, size 3, stand 4588; levels 150 / 175 / 230 / 755 / 250 / 150 (att, def, str, hp, rng, mag) |
| npc | 16307 / 16306 / 16308 | her waking form (R t91-94) / asleep / remains (R t270); the sim spawns 16305 straight |
| seq | 3321 wake, 4589 melee, 4590 smite, 8543 smite enraged, 14443 blast throw, 14448 death | |
| seq | 14429-14432 sweep right (draw, cleave, across, reset), 14433-14436 left | |
| seq | 14437-14439 right enraged (draw, cleave, across), 14440-14442 left enraged; both end on 14432 / 14436 | |
| spot | 4010 wake, 4011 / 4012 smite / enraged, 4013 smite impact on the player, 4014 throw, 4015 ball | |
| spot | 4016 explosion, 4017 bounce on her, 1448 shadow on the ball's tile, 2184 on each swept tile | |
| sound | 12056 ball caught (R t242), 12054 explosion (R t188), both range 20; the pinned cache lists them without data, so both are silent | |

## 1. Arena
- Region 10018 (map square 39,34), plane 0. Her tile (SW of the 3x3) 2532,2215 and the player at 2537,2215 (R t79, t91).
- The floor the explosion and the cleaves paint is x 2529..2537, y 2210..2221 minus (2536,2210), (2537,2210),
  (2537,2211), (2537,2220), (2536,2221), (2537,2221): 102 tiles, the same in every explosion (R t188, R2 t407 /
  581 / 808 / 1103, R3 t687).

## 2. Stats [W]
755 hitpoints, attack 150, strength 230, defence 175, magic 150, ranged 250. Attack bonuses +200 melee, +280 magic,
+64 ranged; defence stab 60, slash 80, crush 40, magic 185, ranged 205 / 185 / 165 (light / standard / heavy).
Attack speed 6. Golem, weak to earth (15%), immune to poison, venom, burn, cannons and freeze.

## 3. Timings
- Wake 91, first swing t95 (+4), swings every 6 (t95, 101, 107) [R]. The sim wakes her on its tick 1; she cannot
  be hurt for 3 ticks (UNVERIFIED: the sim's reading of the 16307 form).
- One grid of turns: after a melee or a throw the next turn is 6 ticks on, after a smite 12, an enraged smite 18,
  a sweep 30, the "...!" 4 [R..R5: 312 of 312 gaps].
- Standard attack: slash, max 31 [W], 0-5 through Protect from Melee (R..R5 205 of 205 prayed splats); hitsplat 2
  ticks after the swing. The prayer is read on the swing tick: swung unprayed and prayed by the splat it hit 24,
  11, 24, 6 (R2 t778, R3 t178 / t589 / t878). She swings at a player up to 2 tiles from her footprint, under her
  included (R..R5: 208 of 215 from a side tile, 3 under her, 4 two tiles off, e.g. R t296, t396).
- A special after three standard attacks (smite t113 after swings t95, 101, 107) [R]. The specials come in rounds
  holding each of blast, sweep and smite once, shuffled, the first never the last one used; one run of rounds
  goes on through the enrage and her respawns (R..R5: 87 specials of 21 kills split into rounds with 0 repeats;
  restarting the round at the enrage breaks 9). A setup switch drops one from the round.
- While a ball is in play (its last landing tick included) her turns are swings that do not count toward the
  three, enraged too (R t237 throw, swings t243 / t249, last bounce t252, smite t255).
- Enrage: at a turn with 347 hitpoints or less (hits landing that tick count: R2 t398 391 -> 346 and "...!"),
  even with a ball in play (R2 t1059); 348 at a free turn did not (R2 t1053, R4 t671), so 346 or 347 - the
  wiki's 350 is wrong. She says "...!" and her next turn is 4 ticks later (R t179 -> t183, 21 of 21); from then on
  every turn is a special.
- Death seq, remains form 7 ticks later (R t263 -> t270, 21 of 21 kills).

## 4. Specials
- Blast: throw (seq 14443) facing the ball's tile; the ball (projectile from cycle 30) lands 6 ticks after the
  throw, enraged 5 (R t314 -> t320, enraged R t237 -> t242), on a floor tile within 2 of the player's tile on the
  throw tick, his own and hers included (R..R5 87 of 87; R5 t118 on his, 2 under her). She takes no step for the
  6 ticks after a throw (none inside 32 throws). The player on that tile as the landing tick begins bounces it:
  18-22 to her 2 ticks later [W, R t242 -> t244], rethrown on the landing tick, three times (landings 6 apart,
  enraged 5: R t320 / 326 / 332, R t242 / 247 / 252), then the blast is over. Otherwise it explodes: 27-33 to the
  player (R..R5 6 of 6; 13-16 through Protect from Magic [W, no sample]) and the graphic on all 102 floor tiles,
  2 cycles per tile of manhattan distance from the ball (R t188, 6 of 6).
- Sweep: she faces the player's side by the larger axis (a diagonal tie goes clockwise, (-1,1) north: R2 t132,
  R3 t1103; on her centre tile a random way, 9 recorded with no rule), draws the sword to a random side and
  cleaves 4 times, 6 ticks apart (R t143 draw, t149 / 155 / 161 / 167; enraged 6 times, 4 apart, R t189 draw,
  t193-213). Each cleave paints the half of the nave in front of her on her sword's side, cut along the diagonal
  through her middle, her centre at delay 0 and every tile 2 cycles per ring out from it (R..R5 142 of 142
  cleaves, tile sets and delays exact). It hits the player whose tile at the start of the tick is painted, under
  her too (25 hits, 14 under her; 117 clear tiles never hit). 11-14 through Protect from Melee (R..R5 25 of 25),
  22-28 without it [UNVERIFIED: W "~50%", no sample]. Between cleaves the sword stays or crosses at 50% (S) and
  she turns to the player's tile as the tick began; 3 ticks after the last cleave she faces the player again
  (R t167 -> t170, 22 of 23).
- Smite: lightning strike 6 ticks after the smite (enraged 6, 10, 12) [R t113 -> t119, t219 -> t225 / 229 / 231];
  the impact graphic on the player the tick before each. 28-32 unprayed (R t119 31, t225 31, t229 29; low end
  UNVERIFIED). Protect from Magic switched on the strike tick negates it (R..R5 57 of 57) and arms the player's
  next hit as a max hit [W]; the arming lasts 20 ticks (UNVERIFIED). Switched on the tick before it leaves 7-8
  (R t230 on, t231 7); on longer, 14-16 (R t261 15; S read 14-16) [UNVERIFIED: one recorded sample each].

## 5. Not modelled
- The sweep's reward (a cleave dodged to her side: the next attack always hits and rolls at least half the max) and
  the golembane bonus on golem-slaying weapons (granite hammer, +30%) need engine support (a player-attack
  modifier, an npc attribute); until then the dodge only avoids the damage.
- She steps out from under a player standing under her in the game; the sim's step does nothing there, so she
  stays and swings at him (her reach includes under her).
- The 16307 waking form and the remains npc.

## 6. UNVERIFIED
- The 3 untouchable wake ticks; the sweep's unprayed 22-28; the smite's low end 28 and its two prayed tiers; the
  20-tick max-hit arming; the explosion through Protect from Magic.
