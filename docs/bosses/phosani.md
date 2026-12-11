# Phosani's Nightmare (Sisterhood Sanctuary, solo dream)

Sources: `replays/bosses/OSRS-Phosani.bin` (official world, rev 240, one full kill; its three phases and desperation are the
ground truth for every timing marked [REC] below, ticks counted from its transcript; the special cadence, melee share,
curse, spores and parasite numbers also count every Phosani kill in `replays/community/bosses/OSRS-Nightmare-3284-rev234-GridMaster`,
`-3346-rev235-GridMaster`, `-3350-rev235-GridMaster`, `-559-rev227-LeaguesV` and `-1148-rev237-LeaguesVI`: game modes
that change the player, not her cadence), the OSRS wiki ("Phosani's Nightmare",
"Phosani's Nightmare/Strategies", oldid 15429313, fetched 2026-12-10; the intro of the main page still says four shield
phases - the strategies page and the recording have three plus the desperation, since the 25 June 2025 update) and the
cache (OpenRS2 2746). Code: `src/content/phosani/` (`data.ts` holds every number below). [REC] = recorded, [W] = wiki,
[CACHE] = cache, [LOG] = third-party combat logs and packet captures of the fight that this doc reads but did not
re-measure, UNVERIFIED = neither a recording nor the wiki confirms it.

## 1. Ids [CACHE + REC]
| kind | id | use |
|---|---|---|
| npc | 9423 | asleep on arrival, stands on seq 8613, no Attack |
| npc | 9416 / 11153 / 9418 / 9417 | her four forms; 9419 / 11155 / 9421 / 9420 their weakened twins (shield down, totems up) |
| npc | 9422 | blast form (stand 8603); 11154 desperation; 9424 dying form (unused: the death seq plays on 11154) |
| npc | 9434 / 9435 / 9436 (sw), 9437-9439 (se), 9440-9442 (nw), 9443-9445 (ne) | totem dormant / ready (Charge) / charged; size 3 |
| npc | 9466 magic husk, 9467 ranged husk | 20 hp, size 1 |
| npc | 9468 parasite, 9469 weakened parasite | 55 hp base, scale 40 / 32 |
| npc | 9470 sleepwalker | 10 hp |
| seq | 8593 stand, 8592 walk, 8594 melee, 8595 magic, 8596 ranged, 8598 claws, 9102 / 9103 / 9104 claw run start / run / end | |
| seq | 8605 husks, 8606 parasite, 8599 curse, 8600 spores, 8601 flowers, 8607 leave, 8609 back, 8597 surge | |
| seq | 8611 wake, 8610 blast form, 8604 blast, 8612 death | |
| spot | 1764 magic shot (1765 impact), 1766 ranged shot, 1767 claw portal, 1768 totem bolt (1769 impact), 1779 / 1780 parasite burst, 1782 blast impact, 1783 flies | |
| spot | 1770 parasite flight, 1771-1775 parasite magic / drain / heal / ranged, 1776-1778 husk shots, 1781 trance bolt | |
| loc | 37738 / 37739 spore growing / armed, 37743-37745 white blossom planted / ready / open, 37740-37742 berries; shape 10, no collision | |

## 2. The dream
- Map square 60,155 (region 15515), plane 3, at the same world tiles (the recording sets world level 3 around 3872,9948) [REC].
  `regions()` is `[15515]`, `planes()` `[0, 1, 2, 3]`: the arena's plane 3 terrain is the hidden overlay colour, its
  tiled floor is shape-10 locs on plane 2 (cache loc ids 37674-37700) and the swamp round it is plane 0 [CACHE].
- Floor from the cache's plane 3 flags: x 3863-3881, y 9941-9961; y 9941 and 9961 only x 3870-3874, rows y <= 9944 and
  >= 9958 only x 3866-3878 (the totem corners and the gates are cut). Totems are 3x3 npcs on the cut corners:
  south-west tiles (3863,9942), (3879,9942), (3863,9958), (3879,9958).
- She stands at (3870,9949) (5x5, middle (3872,9951)) at the start, after her flowers and in her blast form [REC]; the
  player arrives at (3873,9948) [LOG].
- Wake-up: from the player's arrival, "will awaken in 10 seconds" on 3, "5 seconds" on 12, "has awoken" on 19, her first
  form on 27, first attack on 29. Recording: the messages 9 and 7 ticks apart, first attack 10 ticks after "has awoken"
  [REC 102, 111, 118, 128]. An option skips it.
- Her form order is the cycle 9416, 11153, 9418, 9417 from a random start, one a phase [REC 9416 -> 11153 -> 9418].

## 3. Standard attacks
- Every 6 ticks [W, REC 128, 134, 140, 146, 152]. Magic or ranged 50/50; melee only with the player in reach (under her
  or touching her side): 6% of standard attacks in phases 1-2, 29% in phase 3 [REC: 9 of 142 and 29 of 100 standard
  attacks with the player in reach were melee; the wiki says "much higher" in phase 3].
- Max hits 80 (magic, ranged) and 73 (melee) [W]; the right protection blocks them fully [W]. Magic and ranged: prayer
  read and hit 4 ticks after her animation, her projectile leaves 3 ticks after it [REC magic 128 -> hit 132, projectile
  packet 131 end 33 cycles; heights 346 -> 124, angle 14, progress 96]. Melee: 2 ticks after the animation, always
  hits, no accuracy roll, and a step off her side before it lands dodges it [W, REC 134 -> 136].
- She roots for a few ticks after each animation (5 magic / ranged, 4 melee, 9 claws, 5 the rest; [LOG], UNVERIFIED)
  and walks to stand beside the player otherwise.
- Phase 3: on her animation the protection that would stop this attack is turned off; any other stays [W, REC message
  "disabled your prayer"]. `disablePrayer(prayer, now)` - it can be clicked back on at once.
- Accuracy and defence: wiki infobox 3,200 hp, 150 in every skill, +220 to all three attack bonuses, defence stab 120,
  slash 180, crush 40, magic 600, ranged 600 [W]; immune to poison, venom and freeze [W].

## 4. Shield, totems, blast
- Shield 400, any style wears it down; her hitpoints do not move until the shield is gone [W]. The hit shows its
  damage, `modifyIncoming` returns it and `onHit` puts the hitpoints back.
- Shield gone: her weakened form, totems awake (message "As the Nightmare's shield fails..." [REC 181]); a hit on a
  totem charges it by its damage, doubled for a magic hit, 200 each [W]; a totem never dies (hp 201 minus the charge,
  the bar reads what is left plus one, UNVERIFIED); charged ones turn into the charged npc and cannot be attacked
  (the game keeps a "Charge" option that answers "already charged" [LOG], not modelled).
- All four charged: she takes a third of her hitpoints on 3 (the last leaves her 1), leaves on 4, is in her blast form on
  6, "begins to charge up a devastating attack" on 8 [REC 259, 262, 263, 265, 267]. While charging she is not
  attackable.
- Sleepwalkers: 2, 3, 4 after the three phases, rising 2 ticks after the blast form [REC 265 -> 267], walking from tick
  4 (phases 1-2) or 7 (phase 3) after rising [LOG]; any damage kills one [W]; one beside her is taken in a tick later.
  The blast comes 2 ticks after the last is dead or taken in, at the latest 16 ticks after they rose; its damage is
  5 + floor(144 x taken in / spawned) [W table 5 / 41 / 77 / 113 / 149 with four]; impact graphic 4 ticks after the
  animation, hit 2 after; her next form 9 ticks after the blast animation [REC 278 -> 287 "restores her shield"].
- After the third blast: her desperation form, her hitpoints are 150 [W, REC "lashes out to survive"].

## 5. Specials
Her form's next special comes on a swing count kept through the shield and its weakened twin [REC, every phase of the
six recordings]: the first after 2-5 swings (phases seen 2:10, 3:15, 4:7, 5:2), each later one 4-8 swings after the
last (4:4, 5:15, 6:12, 7:5, 8:2), claws counted and a flowers / spores claw run counting 4. Any other swing is her
claws on a roll (12% of eligible swings with the shield up, 15% weakened; REC 12 of 177 and 28 of 220 swings, the
per-swing chance fitted), never her phase's first swing and never back to back; a set special can follow claws at once
(REC 11 of 72 gaps had no standard attack between two specials). The three come in this order from a random start
[REC 38 of 38 consecutive pairs; W sets A and B]:
9416 parasite, flowers, surge; 11153 surge, husks, spores; 9418 parasite, flowers, curse; 9417 spores, husks, curse.
A set special waits while a flowers or surge is still on or the player is in the husks' trance (UNVERIFIED); claws do not wait for
the trance [REC claws 8 ticks after the trance, 1 before the free].

| special | what | timings |
|---|---|---|
| Claws | portals within two tiles of the player 40%, elsewhere 9% (the player's own tile always, none under her but her four corners); hit 50-65 [W] | come up 4 ticks after her animation [REC rift map anims; the wiki says 3] |
| Flowers | she leaves, is back at the centre 2 ticks later, segment animation 3 later, claws 9 after that: 5 sets, one every 5 ticks, end animation 5 after the last, next turn 6 later | [REC 158, 160, 163, 172-192, 197, 203] |
| Spores | a layout of 12-17 spores, armed on tick 5, a player within a tile sets one off and is drowsy 25 ticks (a new infection restarts it); claws 6 ticks after her animation, 6 sets, her next attack 42 after the animation | [LOG; REC drowsy 25 ticks in 8 of 8, next attack 395 -> 437] |
| Curse | message 2 ticks after, prayers shuffled: you click Protect from Magic and it stops ranged, Missiles stops melee, Melee stops magic [W]; ends 5 ticks after her fifth turn from it, or at the blast | [W, REC 494; the wear-off message came 33 ticks after the curse message in all 15 recorded curses that ran to the end; the 8 checked turn by turn each had five 6-tick turns, so a fixed 33 is not ruled out] |
| Surge | she leaves, stands at a lane end facing along it 2 ticks later, crosses on 6 for 43-85, next attack 5 later; a shield broken before she lands nulls it, next attack 9 after the leave | [REC 306, 308, 312, 317] |
| Husks | trance 4 ticks after her animation (you are held where you stand), a magic and a ranged husk beside you, first attacks 3 and 5 ticks after they rise, then every 6, max hit 26 [W]; the last one dying frees you | [REC trance 354, free 363; LOG] |
| Parasite | infected 5 ticks after her animation; bursts 20 later (21 if a Sanfew serum or Relicym's balm weakened it, REC 9 of 9) for 56-80 (LOG; REC one burst of 56) or 3-10 (REC weakened bursts 3, 10, 3, 5, 5, 5, 5, 6); the parasite acts 6 ticks after it is out, every 4: heals her shield or the least charged totem by 31-50, else attacks (12 max, 10 weakened) | [REC infect 258, weakened 266, burst 279; LOG] |

- Drowsy (WIKI): run off, attacks 2 ticks slower (doubled for magic), each yawn drains prayer: 5 + one per 20 left every 6
  ticks from tick 2 (REC `-1148-rev237-LeaguesVI` t5040: drains on 2, 8, 14, 20 after the infection message of 7, 7, 6,
  6 at 59, 49, 39, 30 prayer, worn off on 25; the wiki rounds it to 6).
- Claws hits recorded: 54 (official world), and 43-72 in the game-mode recordings, against the wiki's 50-65 (kept).
- Corpse flowers: the planted cross is white (safe) in one quadrant's two arms and berries elsewhere; in a quadrant
  between a berry line and the player, a fly per berry line hurts 1-20 each tick, heals her shield twice that, and any hit
  on her shield heals it instead [W, LOG].

## 6. Desperation
Claws without end, a set every 5 ticks; one sleepwalker at a time from the eight edge tiles, the first 2 ticks after her
form then every 8, walking from tick 7; each taken in hits for 15, 4 ticks later [W, LOG].

## 7. Setup
Presets: Inquisitor's set with the mace or the Scythe of Vitur, Tumeken's shadow for the totems, Voidwaker for the
last stand, Sanfew serums for the parasite [W Strategies, Equipment]. Options: wake-up countdown.
Practice: Phase 1, 2, 3 and Desperation jumps.

## 8. Not modelled
- Attack speed while drowsy and running while drowsy: the engine has no hook to slow the player's attacks or to switch
  their run off; the run toggle is refused while drowsy and a yawn drains prayer.
- Crush always hitting for its max against husks and weakened parasites [W]: no hook to force a player hit's roll.
- The totem overlay interface, the pool in the sanctuary and the cursed overhead icon.
- A husk, parasite or sleepwalker hitting from a spot the player's own attacks cannot reach is not special-cased.
- UNVERIFIED: the minions' defence bonuses and accuracy, her roots after animations, the set special waiting out the trance, the husk's
  ranged projectile heights, the totem bar reading.
