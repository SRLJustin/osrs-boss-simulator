# Doom of Mokhaiotl (delves 1-8)

The sim's `doom` encounter: one delve of the Doom, chosen in the setup (Delve 1-8), solo, in his room under the Ruins
of Mokhaiotl. Numbers live in `src/content/doom/data.ts`; tests pinning them in
`src/content/doom/doom.test.ts`, and four recorded floors replayed tick by tick in `src/content/doom/replay.test.ts`
(`recorded.ts`). Section 12 lists what is left out.

Sources:
- [R] recordings read tick by tick: `replays/community/bosses/OSRS-Doom-1164-rev237-LeaguesVI`,
  `replays/community/bosses/OSRS-Doom-1168-rev237-LeaguesVI` (Leagues worlds keep the boss mechanics),
  `replays/bosses/OSRS-Doom` (rev 239), `replays/bosses/OSRS-Doom-2` and `replays/bosses/OSRS-Doom-3` (rev 241): 82
  floors over delves 1-11; counts below are over these five unless a file is named. The later counts (the earth
  tiles, shield ends, headicons, larva pairs, burrow orbs, tongue gaps) also take in `replays/bosses/OSRS-Doom-4-scuffed`
  and the three Grid Master recordings (`OSRS-Doom-3340`, `3342`, `3343`, rev 235; boosted damage, so no damage
  numbers from them). The transcripts were searched for the npc names and the boss's npc line: the Grid Master
  session `replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster` also holds his room (not mined here); the other
  name hits are lore items and a varbit of the same number. `Doom2_1` is a copy of `OSRS-Doom`.
- [W] wiki Doom of Mokhaiotl (infobox per delve, update history) and Doom of Mokhaiotl/Strategies oldid 15414508;
  Demonbane weapon oldid 15404771.
- [C] cache 2746 (npc, seq, spotanim and loc defs; regions 5269, 13668 and 14180 collision).
- UNVERIFIED marks a value none of those confirms; each is listed in section 12.

## 0. Ids [C, R]
- Npcs: Doom 14707, Shielded 14708, Burrowed 14709 (size 5, stand 12405 / burrowed stand 12421 and walk 12417);
  Demonic larva 14710, range 14711, magic 14712, melee 14713 (size 1, 2 hp), giant range 14788 / magic 14789 (size
  2, 4 hp); Volatile earth 14714 (1 hp), Earthen shield 14715 (size 3, not attackable).
- Seqs: orb 12406, rock throw 12407, beam charge 12408 / loop 12409 / cancel 12410 / fire 12411, area charge 12412 /
  loop 12413 / slam 12414 / return 12415, tongue 12416, emerge 12418, despawn 12422, shield break 12420, burrowed
  zoom 12417 / car slam 12419; earth 12432 / 12433, shield 12436, larva spawn 12458 / death 12459; the player's 1114
  as a rock shoves them.
- Locs: acid blood 57283 (no collision), rock 57286 (blocks); both added with shape 10 and a random rotation [R].
- Server sounds [R, counted in 1168]: rock burst 10331 (range 10), rock piece 10297 (range 1), hit on him 10345 (range
  9-10), orb leaving 10375 magic / 10341 ranged / 10367 melee (55 cycles in), orb burst 7023 / 7026 / 7025, shield
  break 10303 + 10301 (+45) + 10372 (+160).
- Charge bars (headbar 81) run 390 cycles for the melee charge, 510 under the shield and 600 burrowed [R: 200 / 1228 /
  705 bars].

## 1. Rooms and starts [R, C]
Template regions: delve 1 5269, delves 2-5 13668, delves 6-8 14180 (boss spawn tiles (1309,9571), (3421,6435),
(3549,6435): local (29,35) in each; 82 of 82 floors). Floor: local x 19-43, y 23-49 less the corners (14180 and 13668
differ by a few corner tiles; the sim reads the cache collision, so each is its own). The player's first tile: delve
1 local (31,23) (the corridor south of the room), delves 2-8 local (31,30). He surfaces at tick 0 (seq 12418, spotanim
3372), the game names the delve in red ("Delve level: N").

## 2. Delve table [W, R]
| delve | hp | attack speed | orb max | beam | after a throw | orb flight (cycles) | shockwaves | punish delay |
|---|---|---|---|---|---|---|---|---|
| 1 | 525 | 6 | 47 | 60 | 12 | 55-205 | 1 | 8 |
| 2 | 550 | 6 | 50 | 60 | 12 | 55-205 | 1 | 8 |
| 3 | 575 | 5 | 50 | 60 | 10 | 55-175 | 2 | 7 |
| 4 | 600 | 5 | 50 | 80 | 10 | 55-175 | 2 | 7 |
| 5 | 625 | 5 | 53 | 80 | 10 | 55-145 | 3 | 7 |
| 6 | 650 | 5 | 53 | 99 | 10 | 55-145 | 3 | 7 |
| 7 | 650 | 4 | 57 | 99 | 8 | 55-145 | 4 | 6 |
| 8 | 675 | 4 | 65 | 99 | 12 | 55-145 | 5 | 6 |

Stats are the same every delve: 300 / 90 / 190 / 110 / 275, defence +300 stab and slash, +60 crush, +160 magic and
every ranged class, defence drain floor 60 [W]. Attack speed, hp and the beam are read off the recordings too (gaps
between attack seqs 6, 6, 5, 5, 5, 5, 4 and 4 at delves 1-8; fire hits 60 / 80 / 99; 12 / 10 / 8 / 12 after a throw
with no charge, 28 of 29 at delve 1 and the like deeper). Orb max is the wiki's infobox, which lists 47, 50, 53, 57
and 65 in merged cells; which delves share 50 (2-4) and 53 (5-6) is UNVERIFIED (the recorded orb hits are mostly
prayed: highest 33 at delve 2, 40 at delve 4, 41 at delve 5, 31 at delve 6).

## 3. His turn [R]
- First attack 6 ticks after he surfaces (surfaced 111, orb 117). Then every attack: beside him (within 1 tile of
  his footprint) the tongue, otherwise an orb or a rock throw. He acts again attack speed ticks after an orb, twice
  that after a throw (three times at delve 8), attack speed - 2 after the tongue (4 / 4 / 3 / 3 / 3 / 3 / 2 / 2 at
  delves 1-8 over 84 swings: 7 / 8 / 21 / 15 / 5 / 5 / 1 / 22).
- The orb is blue magic, green ranged, from delve 2 red melee. Its damage and prayer are rolled where it lands: 7 / 6
  / 5 ticks after the attack at delves 1-2 / 3-4 / 5-8 (cycles 55 to 205 / 175 / 145, angle 30, heights 387 to 100).
  Max by delve in section 2. An orb that lands unprayed bursts on the player (2490-2492); a rock's orbs always do.
- The tongue is up to 40, halved by Protect from Melee, and lands the next tick [W].
- The chance an attack is a throw, by the orbs thrown since his last throw (the tongue does not count): delves 1-2
  0.04 / 0.45 / 0.76 / 1 after 0 / 1 / 2 / 3 orbs (5 of 118, 60 of 132, 50 of 66, 16 of 16), deeper 0.03 / 0.39 /
  0.77 / 1 (8 of 278, 136 of 348, 134 of 175, 33 of 33). Before his first orb of a delve, a shield or a burrow: 0.25 at
  delves 1-2 (11 of 44), 0.37 deeper (106 of 285). His next orb waits for a throw's orbs to land [R: delve 7 gap 8
  while the rock lands at 9].
- Larvae drop only on an attack's tick (282 of 282 drops outside the shield): 30% of attacks at delve 1 (55 of 182),
  20% at 2 (40 of 200), about 15% deeper (14-19% at delves 3-8).

## 4. Rock throw [R]
He throws a rock (spotanim 3384 ranged / 3385 magic, 60 to 210 cycles, 180 from delve 5) at a tile beside him on the
line to the player. It bursts 7 ticks after the throw (6 from delve 5): split graphic 3386 / 3387 on that tile,
shadows (2380) on the player's tile and on 7-8, 10-12, 12-15, 15-18, 17-20, 18-21, 20-24 and 16-26 pieces at delves
1-8 (the sim draws `rockPieces` picks within 4 tiles; repeated picks make one piece, so fewer land). The protection
prayers go off as it bursts (482 of 482 bursts with one on), with no chat line in any recording; nothing stops the
player turning one on again (no recorded refusal). 2 ticks on the
impact graphic (3404) shows on each piece; 3 ticks after the burst a rock stands on the marked tile, a player on any
piece takes 12-21 (12-21 over 20 recorded hits, the wiki's "up to 21"), and the rock's orbs leave from the pieces
(landing 90 / 120 / 150 cycles after, 150 / 180 at delve 2 and 30 / 60 / 90 from delve 7): 1 orb at delve 1, 2 at
delves 2-3, 3 from delve 4, alternating ranged and magic from the throw's style. A player still on the marked tile is
shoved to the tile south-west of it with seq 1114 (5 of 6 recorded shoves; the other went to another free tile), else
to a free tile around it [W]. Delve 8 throws two identical rocks together, the second landing 3 ticks later and never
on the first's pieces [W].

## 5. Melee charge [R, W]
2 ticks after a throw, in 221 of 504 throws outside the volatile earth (none of the 55 thrown while it was up), he
prays ranged and magic and charges 13 ticks (charge bar 390 cycles; the one plain charge left alone fired 13 ticks
after its seq, `OSRS-Doom-3` t15954 -> t15967). He shows the ranged + magic headicon through it (440 index 6 with
all 118 melee charge seqs in `OSRS-Doom-3`, none with the 74 shield raises). Ranged and magic hits do nothing to him
then (62 of 62 twisted bow arrows landing in a charge splashed 0, `OSRS-Doom`, `-2`, `-3`); every hit on him lands
while he charges, here and under the shield and burrow [W "100% accurate"]. A melee attack on him may fire on attack
cooldown and its own delay replaces the old [W]. The first melee hit to land ends the charge (cancel seq 12410, sent
on two ticks in the game, once in the sim), holds his next attack punish delay - 1 ticks (8 / 7 / 6) after that tick
[R: whip swing 296, cancel 297, next attack 304 at delve 2; the four floors in `recorded.ts`], adds a hitsplat of
its own the next tick, one per hitsplat that hurt, of a fifth of the worn Strength bonus floored [W; R: 320 bonus
splats of 23 in `OSRS-Doom-3` with a crystal halberd over ranged gear], and clears acid in the player's 3x3. A kill
within a tick of the punish rains holy water: 7 drops a tick apart (projectile 192 at 30 to 210 cycles, shadow 1446,
splash 68), 4 hitpoints and 3 prayer points a drop, 25% special attack at once as they leave [R: `OSRS-Doom-3` t733,
t4622, t12298: heal splats of 4, prayer up 3 a tick less the drain, spec energy +250 on the kill tick; the wiki's 14
prayer is less than recorded]. Charged all the way the beam leaves seq 12411 with
five projectiles (3409 at 0-25, 3410 at 1-26, 1-27 and 1-28, 3411 at 2-29 cycles; 29 of 29 standing beams) and hits
the next tick for the delve's beam, no prayer stops it [R: fire T, hit T+1: 60 / 80 / 99].

## 6. Larvae [W, R]
Larvae drop about 4 tiles past the player away from the Doom (during the shield from his north-west, 7-9 tiles out),
crawl a tile every 2 ticks to his centre tile and are taken in the tick after they get there: the demonic charge goes
up by 1, he heals 9 + charge and the player takes the charge, with no cap (255 recorded small absorbs; the charge
carries over delves in the game and reached 15 at delve 5). A giant puts the charge up by 3, heals 27 + charge and
hits for the charge (10 recorded: heal 45 / hit 18 at charge 18, 43 / 16 at 16). 2 hp, 1 a hit, 2 from demonbane
(Silverlight, Darklight, Arclight, Emberlight, Burning claws, Scorching bow, Purging staff, the Demonbane spells, Eye
of Ayak); a larva with the matching prayer takes nothing. Every hit on a larva lands. Delves 1-2 half carry Protect
from Melee, delve 3 a random prayer (headicon 440 index 0-2), from 4 they are coloured (green takes only ranged, blue
only magic, red only melee and only under the shield) and show the two prayers they use (index 6 ranged + magic on
the red, 7 melee + ranged on the blue, 8 melee + magic on the green, giants too) [R]. A larva or a volatile earth
may be attacked on attack cooldown: another weapon's attack then starts its own delay, a demonbane one or the Eye of
Ayak leaves the delay as it was [W]. A larva bursts over its 3x3 (a giant's 4x4): the player takes 0-21, or the
Doom takes 5-10 (100 to the shield) and the player nothing. Two of one colour at delves 5-7, beside each other on a
side in 57 of 79 recorded pairs (22 on a corner), a giant at delve 8 (4 hp) outside the shield [R: drop sizes 1 / 2
/ 1]. A larva that has not reached him 30 ticks after it dropped goes once a burrow moved him (wiki "about 20
seconds").

## 7. Volatile earth [R]
Delves 1-4: the turn after his 11th attack (30 of 30 casts), delves 5-8: 6 ticks after he surfaces from a burrow.
18-29 earths (1 hp, every hit lands for the attack's max hit [W]) come up on tiles of a fixed pool of 47 (`EARTH_POOL`:
every earth of 119 recorded casts; the first 32 alone in the 35 casts with him at his start, all 47 in the 84 after a
burrow; 18-29 over the 30 casts at delves 1-4, fewer deeper where rocks take the tiles). He keeps attacking 15 ticks, then plays seqs
12412 (+15), 12413 (+17), 12414 with graphic 3370 (+19, then every 2 ticks) [67 of 67 casts]; each shockwave lands 2
ticks after its slam seq, at +21 and every 2 ticks after, for 26-42 each (26-40 over 17 recorded hits; wiki 30-42),
on anyone outside the earthen shield. He attacks again 3 ticks after the last slam seq (57 of 58). The second earth
destroyed brings the shield (3x3, centre on that earth) which walks to the first, diagonally first, a tile a tick
(every 2 at delves 1-2), clearing acid under its centre, and goes on arriving or when the shockwaves end.

## 8. Demonic shield (delve 3+) [W, R]
After 2 attacks and at 75% hp: seq 12408, the shield stands 2 ticks later (form 14708) with 500 points. It charges
17 ticks (bar 510 cycles) and fires the beam (fire seq 19 ticks after the raise at the earliest [R: 375 -> 395]); a
demonbane hit (always lands, takes at least 1) takes points off and restarts the charge. Other hits are told "The
demonic shield resists your attack!". Larvae drop from the north-west, the first 5 ticks after the shield stands (158
of 158), then one every 7-9 ticks at delves 3-4, 5-7 at 5-6 and 4-6 from 7 (138, 207 and 216 recorded gaps); each
larva killed meanwhile stores 3 damage for him (up to 50), a larva bursting on him takes 100 off the shield. It ends
broken, or a tick after its beam fires at delves 3-4 (17 of 17); stored damage hits him. At delves 3-4 he attacks on
the tick it goes (53 of 53: 26 orbs, 19 throws, 8 tongues; 19 throws is the fresh-throw odds of section 3); from delve 5 he
burrows, the break coming 2 ticks after a fired beam (32 of 32). The shield comes again two attacks after the
shockwaves that follow a burrow.

## 9. Acid blood (delve 3+) [W, R]
Every hitsplat that hurts him outside the shield and the burrow sprays (every damaging hitsplat in the plain form,
delves 3-11): a blob (3445, flight 15 + 3 cycles a tile from his centre, 7263 of 7263 blobs) to the tile 3 past his
centre in this delve's direction, plus 1 / 2 / 3 more at delves 3 / 4-7 / 8 (2-6 out and up to 2 to the side at delve
3, else 1-9 and 4), with splat 3429-3432. The direction is picked once a delve (129 of 130 floors kept one). Pools
stand where they land; standing in one is a venom hit of 3-7 a tick (65 recorded venom splats of 3-7) and envenoms
a player without venom immunity [W]. A rock covers acid.

## 10. Burrow (delve 5+) [R, W]
Ticks from the shield breaking (t0), 123 recorded burrows: t0 seq 12420 + 3375, falling rocks shadowed (2529; 28 / 23
/ 16 at delves 5 / 6-7 / 8; one under his centre in 73 of 139), t5 he burrows (14709), t6 the rocks stand. At t8 an eye (3416, 3415) marks where his
centre will stop, from his centre in the compass direction of the player, as far as the player plus 4. 3 ticks later
he zooms there, one step a tick (at most 4) of up to 4 tiles at delves 5-6, 6 at 7 and 8 at 8 (504 steps), breaking
rocks under him and trampling a player in his way (10 / 20 / 30 / 40 at delves 5-8 [W]); one he stops on is shoved
out. Delve 5: two zooms, the next eye 9 ticks after his last step, and he surfaces 5 ticks after the last zoom's last
step (eyes t8 / t22, up at t32 in 19 of 29). From delve 6: three zooms; an orb (arcing like his standing ones, 0-90
cycles, heights 387 to 100) on every even tick from the zoom's start to the car slam (the game clock's parity: one
parity per recording, 53 of 59, 68 of 75, 159 of 181, 45 of 47, and both against each floor's start, so the sim's tick
count serves), which comes the tick after his
last step (seq 12419 and spotanim 3373, both 120 cycles on); it lands 6 ticks after its seq: the player is hit for
25-42 (16 recorded hits) unless a rock stands between them and his centre, and a tick later every rock within 15
tiles that no other rock shelters crumbles. The next eye comes 10 ticks after the slam seq and he surfaces 6 ticks
after the last (eyes t8 / t24 / t40 at delve 6, t8 / t23 / t38 at 7-8). Burrowed he charges 20 ticks (bar 600 cycles)
and fires the beam unless hit: three projectiles (3409 at 0-25, 3410 at 1-28, 3411 at 2-31 cycles) and no seq of his
(`OSRS-Doom-1164` t3442, `OSRS-Doom-1168` t1332); any hit restarts it. Surfaced, he attacks 5 ticks later (74 of 74)
and the earth comes up 1 tick after that.

## 11. Presets
Twisted bow, Scorching bow and Void (Twisted bow) setups from the wiki's Strategies page: demonbane switches
(Scorching bow, Darklight, Slayer's staff (e)), Noxious halberd and Scythe of Vitur for the punish, divine ranging,
brews, restores, anglerfish, a divine rune pouch holding soul, fire and death for the Arceuus spells. Quick prayers:
Rigour.

## 12. Not modelled, UNVERIFIED
Needs from the engine:
- A charge bar over his head (headbar 81): the charge shows in the boss bar's second bar instead.

How the sim does it, close to the game but not the same:
- Demonbane on him scales each rolled hit by the weapon's damage factor (the game raises the max hit, then rolls) and
  the attack roll by its accuracy factor; Mark of Darkness is not modelled, the purging staff only doubles the
  spells' accuracy bonus.

Left out: a run of delves in one fight (the demonic charge and acid carrying over), deep delves past 8, the delve
prompt, loot.

UNVERIFIED (each with the recording that would settle it):
- Orb max at delves 2-6 (merged wiki cells; recorded orb hits are mostly prayed): an unprayed run at delves 2-6.
- The free attack as the shield goes at delves 3-4 not counting towards the 11 before the earth: a delve 3-4 floor
  where the shield ends before the earth comes.
- The short grace after the shield breaks into the burrow, when the wiki says nothing hurts the player: not
  modelled; a recording with damage landing in those ticks.
- Delve 8, the second rock on a player still on the first's shadows: where it lands (a recording of it).
