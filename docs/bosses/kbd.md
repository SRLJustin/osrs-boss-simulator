# King Black Dragon, measured

Scope: the fight in his lair as `src/content/kbd/` runs it: his approach, stepping off a player under him, the
4-tick attack cycle, melee, the four breaths and their effects, and the dragonfire protection rules.
Tags: [REC] measured from `replays/bosses/OSRS-KBD.bin` (12 kills in the shared lair, transcript
`replays/_transcripts/poh/bosses_OSRS-KBD.txt`; ticks `tN` are its tick headers); [WIKI] OSRS wiki
`King Black Dragon` (oldid 15385987), `King Black Dragon/Strategies` (oldid 15430501), `Poison` (oldid 15421204);
[CACHE] OpenRS2 `DEFAULT_CACHE_ID`; UNVERIFIED = no recording or wiki number.

## 1. Npc and stats

| id | what | size | stand / walk | notes |
|---|---|---|---|---|
| 239 | King Black Dragon [CACHE, REC] | 5 | 90 / 4635 | level 276; levels attack 240, defence 240, strength 240, hp 240, ranged 1, magic 240 |
| 2642 | the same model at scale 160, no Attack op [CACHE] | 5 | 90 / 4635 | not used |

[WIKI] aggressive stats all +0; defence stab 40, slash 90, crush 90, magic 80, ranged light / standard / heavy
70 / 70 / 40; attributes draconic, fiery; poison and venom not immune; burn immune.

Seqs [CACHE, all framemap 1080; REC ids on each attack]: melee 80 (49 cycles), headbutt 91 (34), fiery breath 81,
icy breath 82, toxic breath 83, shocking breath 84 (89 cycles each), block 4638, death 92 (349 cycles).
Breath projectiles [REC, CACHE]: fire 393, toxic 394, icy 395, shocking 396 (one model 17550, recoloured).
Synths on the attack tick [REC, every attack of the kind]: fire 585, toxic 587, shock 584, ice 586, melee and
headbutt 408, death 409.

## 2. Arena

Map square 35,73 (region 9033), plane 0 [CACHE]; the floor runs x 2256-2288, y 4680-4711 (walk mask in
`kbd.test.ts`). The lever sets the player down at (2271,4680) [REC t125]. His south-west tile on every respawn is
(2269,4697) [REC 12 of 12 adds]; the sim starts him there, 17 tiles from the player.

## 3. Movement and the cycle [REC]

- He walks toward the player while the player is more than 10 tiles from his footprint and breathes from 10
  (t134-137: two steps from (2256,4707), then a toxic breath at 10 tiles). He never walks in to melee: with the
  player 2-3 tiles out he stays and breathes (t141).
- One attack every 4 ticks [WIKI; REC 136 of 137 gaps, the other 7]. First attack the tick after he is up with
  the player in range (t223 -> t224, t309 -> t310).
- Choice [WIKI]: beside him, melee a third of the time (REC 51 of 155 attacks made from beside him); otherwise a
  breath, plain fire half the time (REC 50 of 94 breaths), else toxic, shocking or icy with equal odds (REC 15 / 13
  / 16). Out of melee reach only breaths. Melee comes only from a side tile, never a corner (REC all 51 swings).
- Two melee seqs: 80 and the headbutt 91 (REC 40 / 11); the wiki lists one melee attack, so both use it.
- A player under him is not attacked: he steps one tile a tick in a cardinal direction until the player is out
  [REC 13 steps on 9 occasions: t390, t470, t620, t690, t750, t774-775, t817, t887, t953-954 - mostly right after a
  respawn onto a player standing on his spawn]. West, east and south were seen, north never; the sim picks among
  the open directions evenly (UNVERIFIED). His next attack comes 4 ticks after the last step [REC 7 of 9: 390 ->
  394, 470 -> 474, 620 -> 624, 750 -> 754, 817 -> 821, 887 -> 891, 954 -> 958; 690 -> 691 and 775 -> 777 came
  sooner]. This is the wiki Strategies "walk-under method".

## 4. Melee

Stab, max 25 [WIKI] (REC highest of 51 swings: 19). The splat lands on the swing tick [REC t165, t228].
Protect from Melee blocks it.

## 5. Breaths

- Flight [REC 98 of 98]: from his middle tile plus 2 toward the target on each axis (`headTile`), start cycle 51,
  end 46 + 10 per tile (Chebyshev, source to target; 56 at 1 tile, 96 at 5, 146 at 10), heights 172 -> 124,
  slope 15, progress 127.
- Landing [REC]: the fiery breath's splat shows on the breath tick (51 of 51), a special's on the next tick
  (47 of 47), at every distance recorded (1 to 10 tiles). The sim reads Protect from Magic on that tick.
- Accuracy: a magic roll [WIKI Dragonfire: dragonfire rolls magic accuracy]; REC 3 of 47 specials were misses
  (block splat).
- Highest roll by protection [WIKI Strategies table, all 18 rows in `breathMax`]:

| protection | fire | toxic / shock / icy |
|---|---|---|
| none | 65 | 50 |
| antifire | 50 | 50 |
| super antifire | 0 | 50 |
| Protect from Magic | 20 | 15 |
| Protect from Magic + antifire | 5 | 15 |
| Protect from Magic + super antifire | 0 | 15 |
| anti-dragon shield (also dragonfire shield, ward), with or without the prayer | 15 | 10 |
| anti-dragon shield + antifire or super | 0 | 10 |
| ancient wyvern shield, with or without the prayer | 18 | 12 |
| ancient wyvern shield + antifire | 3 | 12 |
| ancient wyvern shield + super antifire | 0 | 12 |

  REC agrees: the recorded player wore no shield (avernic defender) under Protect from Magic with an extended
  super antifire: fire 0 on all 51, specials 1-15; unprotected before the potion, a toxic breath hit 45 (t138)
  and a shocking one 27 (t142).

## 6. Breath effects

- A special breath's effect: half of its hits unprotected, 1 in 8 with a shield or Protect from Magic [WIKI].
  REC: 2 of 46 prayed specials froze (t189, t903), the 1 unprayed icy breath froze (t310). The sim applies it
  only to a hit above 0 (UNVERIFIED reading of "upon a successful hit").
- Icy: frozen 10 ticks [WIKI]; REC "You've been frozen!" on the landing tick, then every walk refused through the
  10th tick after it (t190-200, t311-321, t904-914). The player can still attack (REC: fang swings at t321 and a
  special at t200 while frozen). The sim roots with `holdPlayer(now + 10, false)`.
- Toxic: poison starting at 8 [WIKI] = severity 40; damage floor((severity + 4) / 5) every 30 ticks, severity down 1
  a hit [WIKI Poison]. No message of its own. The Antipoison option (default on) keeps the poison off (REC: the
  player sipped extended antivenom+; no poison splat after any of the 16 toxic breaths).
- Shocking: every stat drained by 2 [WIKI]; message "You're shocked and weakened!" [REC t142, the same tick every
  skill level is re-sent, the unboosted ones at 97]. The sim shows the message only (see 9).

- Unprotected lines [WIKI Trivia]: a breath that harms a player with no dragonfire protection at all (no shield, no
  Protect from Magic, no antifire) sends "You're horribly burnt by the dragon's fiery breath!", "You're badly
  scalded by the dragon's toxic breath!", "You're zapped by the dragon's shocking breath!" or "You're chilled to
  the bone by the dragon's icy breath!". REC t137: the toxic line with an unprotected toxic breath (45 at t138).
  The sim sends it on the landing tick.
- Frozen walk refusals: "You're frozen and can't move!" every tick a walk is pending while frozen [REC 27 lines,
  t192-200, t313-321, t906-914]; not sent by the sim (see 9).

## 7. Death

Death seq 92 on the killing tick, the npc removed 6 ticks later [REC t202 -> t208, t288 -> t294, t368 -> t374].
Respawn (16 ticks [WIKI]) is not simulated: the run is won.

## 8. UNVERIFIED

- The 1-in-2 / 1-in-8 effect odds are the wiki's; the recording's 2 of 46 is low for 1 in 8. The effect only on a
  hit above 0 is a reading of the wiki.
- The headbutt (91) share 11 of 51 is recorded; that it hits like the plain swing is the wiki's single melee entry.
- Attack range 10 comes from one approach in the recording; the walk-in rule (step straight toward the player) is
  the engine's naive step.
- The unprotected lines: REC sent the toxic one on the breath tick (t137, before the t138 splat), the sim sends
  them on landing; the one unprotected shocking breath (t141, 27 at t142, antifire drunk on t142) sent none.
- Antifire potion on the fiery breath: the wiki Dragonfire page subtracts its protection after the roll (65 - 15,
  so 0 a quarter of the time); the sim rolls 0..50 instead (same max; see 9). No recording with a plain antifire.
- Sounds 2549, 410 and 509 / 510 recorded near blocks and player hits are not emitted (left to seq frame sounds
  and the engine's hit sounds; their owner is not confirmed).

## 9. Needs from the engine

- A command to drain the player's stats (shocking breath: every stat but Hitpoints -2, REC t142). Without it the
  breath shows its message and no drain.
- A post-roll damage reduction on a HitSpec (the antifire potion's -15 after the fiery breath's roll).
- The "You're frozen and can't move!" line on each tick a walk is refused under a root (`holdPlayer`
  drops the route instead).
