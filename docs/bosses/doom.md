# Doom of Mokhaiotl (delves 1-8)

The sim's `doom` encounter: one delve of the Doom, chosen in the setup (Delve 1-8), solo, in his room under the Ruins
of Mokhaiotl. Numbers live in `src/content/doom/data.ts`; tests pinning them in `src/content/doom/doom.test.ts` and
`src/content/doom/autopray.test.ts`.

Sources:
- [R] recordings read tick by tick (delves 1-8 across both): `replays/community/bosses/OSRS-Doom-1164-rev237-LeaguesVI`
  and `replays/community/bosses/OSRS-Doom-1168-rev237-LeaguesVI` (Leagues worlds keep the boss mechanics). The three
  Grid Master recordings (`OSRS-Doom-3340`, `3342`, `3343`) are boosted-stat clears too short to show the mechanics.
- [W] wiki Doom of Mokhaiotl (infobox per delve) and Doom of Mokhaiotl/Strategies oldid 15414508; Demonbane weapon
  oldid 15404771.
- [C] cache 2746 (npc, seq, spotanim and loc defs; regions 5269, 13668 and 14180 collision).
- UNVERIFIED marks a value none of those confirms; each is listed in section 12.

## 0. Ids [C, R]
- Npcs: Doom 14707, Shielded 14708, Burrowed 14709 (size 5, stand 12405 / burrowed stand 12421 and walk 12417);
  Demonic larva 14710, range 14711, magic 14712, melee 14713 (size 1, 2 hp), giant range 14788 / magic 14789 (size
  2, 4 hp); Volatile earth 14714 (1 hp), Earthen shield 14715 (size 3, not attackable).
- Seqs: orb 12406, rock throw 12407, beam charge 12408 / loop 12409 / cancel 12410 / fire 12411, area charge 12412 /
  loop 12413 / slam 12414 / return 12415, tongue 12416, emerge 12418, despawn 12422, shield break 12420, burrowed
  zoom 12417 / attack 12419; earth 12432 / 12433, shield 12436, larva spawn 12458 / death 12459.
- Locs: acid blood 57283 (no collision), rock 57286 (blocks); both added with shape 10 and a random rotation [R].
- Server sounds [R, counted in 1168]: rock burst 10331 (range 10), rock piece 10297 (range 1), hit on him 10345 (range
  9-10), orb leaving 10375 magic / 10341 ranged / 10367 melee (55 cycles in), orb burst 7023 / 7026 / 7025, shield
  break 10303 + 10301 (+45) + 10372 (+160).

## 1. Rooms and starts [R, C]
Template regions: delve 1 5269, delves 2-4 13668, delves 5-8 14180 (boss spawn tiles (1309,9571), (3421,6435),
(3549,6435): local (29,35) in each). Floor: local x 19-43, y 23-49 less the corners (14180 and 13668 differ by a few
corner tiles; the sim reads the cache collision, so each is its own). The player's first tile: delve 1 local
(31,23) (the corridor south of the room), delves 2-8 local (31,30). He surfaces at tick 0 (seq 12418, spotanim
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
between attack seqs 6, 6, 5, 5, 5, 5, 4 and 4 at delves 1-8; fire hits 60 / 80 / 99; 12 / 10 / 8 / 12 after a throw).
Orb max is the wiki's infobox, which lists 47, 50, 53, 57 and 65 in merged cells; which delves share 50 (2-4) and 53
(5-6) is UNVERIFIED (the recorded orb hits are mostly prayed: highest 33 at delve 2, 40 at delve 4, 32 at delve 5).

## 3. His turn [R]
- First attack 6 ticks after he surfaces (surfaced 111, orb 117). Then every attack: beside him (within 1 tile of
  his footprint) the tongue, otherwise an orb or a rock throw. He acts again attack speed ticks after an orb, twice
  that after a throw (three times at delve 8: 12 / 12 / 10 / 10 / 10 / 10 / 8 / 12), attack speed - 2 after the
  tongue (4 / 4 / 3 / 3 / 3 / 3 recorded, delves 7-8 UNVERIFIED).
- The orb is blue magic, green ranged, from delve 2 red melee. Its damage and prayer are rolled where it lands: 7 / 6
  / 5 ticks after the attack at delves 1-2 / 3-4 / 5-8 (cycles 55 to 205 / 175 / 145, angle 30, heights 387 to 100).
  Max by delve in section 2. An orb that lands unprayed bursts on the player (2490-2492); a rock's orbs always do.
- The tongue is up to 40, halved by Protect from Melee, and lands the next tick [W].
- The chance an attack is a throw, by the orbs thrown since his last throw: UNVERIFIED (0.3 after a delve's start,
  a shield or a burrow; 0, 0.5, 0.83, 1 at delves 1-2; 0, 0.3, 0.71, 1 deeper). His next orb waits for a throw's
  orbs to land [R: delve 7 gap 8 while the rock lands at 9].
- Larvae drop with an attack on its tick: 30% at delve 1, 15% deeper (UNVERIFIED rates).

## 4. Rock throw [R]
He throws a rock (spotanim 3384 ranged / 3385 magic, 60 to 210 cycles, 180 from delve 5) at a tile beside him on the
line to the player. It bursts 7 ticks after the throw (6 from delve 5): split graphic 3386 / 3387 on that tile,
shadows (2380) on the player's tile and on 7-8, 10-12, 12-15, 15-18, 17-20, 18-21, 20-24 and 16-26 pieces at delves
1-8 (the sim draws `rockPieces` picks within 4 tiles; repeated picks make one piece, so fewer land). The protection
prayers go off as it bursts (UNVERIFIED line: the sim says "Your protection prayers are disrupted."). 2 ticks on the
impact graphic (3404) shows on each piece; 3 ticks after the burst a rock stands on the marked tile (a player there
is moved to a random free tile around it), a player on any piece takes 0-21, and the rock's orbs leave from the pieces
(landing 90 / 120 / 150 cycles after, 150 / 180 at delve 2 and 30 / 60 / 90 from delve 7): 1 orb at delve 1, 2 at
delves 2-3, 3 from delve 4, alternating ranged and magic from the throw's style. Delve 8 throws two identical rocks
together, the second landing 3 ticks later and never on the first's pieces [W].

## 5. Melee charge [R, W]
After a throw, 2 ticks on, half the time (never while the volatile earth is up): he prays ranged and magic and charges
13 ticks (UNVERIFIED: no plain charge ran its course in 1164 or 1168; the shield's charge ran 19-21 ticks from the
charge seq). Ranged and magic hits do nothing to him then; the first melee hit to land ends it (cancel seq 12410),
holds his next attack punish delay - 1 ticks (8 / 7 / 6) after that tick [R: whip swing 296, cancel 297, next attack
304 at delve 2], adds a hitsplat of its own the next tick (27 recorded with a whip; the sim has no gear bonuses for an
encounter and uses 27, UNVERIFIED for other gear; a fifth of the Strength bonus [W]), and clears acid in the player's
3x3. A kill within a tick of the punish rains holy water: 7 drops a tick apart (projectile 192, shadow 1446, splash
68), 4 hitpoints each (UNVERIFIED split of the wiki's 28); the wiki's 14 prayer points and 25% special attack have no
engine command and are not restored. Charged all the way the beam leaves seq 12411 with three projectiles
(3409-3411) and hits the next tick for the delve's beam, no prayer stops it [R: fire T, hit T+1: 60 / 80 / 99].

## 6. Larvae [W, R]
Larvae drop about 4 tiles past the player away from the Doom (during the shield from his north-west, 7-9 tiles out),
crawl a tile every 2 ticks to his centre tile and are taken in the tick after they get there: the demonic charge goes
up by 1, he heals 9 + charge and the player takes the charge (cap 12, 20 from delve 8: UNVERIFIED). 2 hp, 1 a hit,
2 from demonbane (Silverlight, Darklight, Arclight, Emberlight, Burning claws, Scorching bow, Purging staff, the
Demonbane spells, Eye of Ayak); a larva with the matching prayer takes nothing. Delves 1-2 half carry Protect from
Melee, delve 3 a random prayer, from 4 they are coloured (green takes only ranged, blue only magic, red only melee
and only under the shield). A larva bursts over its 3x3 (a giant's 4x4): the player takes 0-21, or the Doom takes 5-10
(100 to the shield) and the player nothing. Two of one colour at delves 5-7, a giant at delve 8 (4 hp, three times
the heal and the hit) outside the shield. A larva that has not reached him 30 ticks after it dropped goes once a
burrow moved him (wiki "about 20 seconds").

## 7. Volatile earth [R]
Delves 1-4: the turn after his 11th attack (UNVERIFIED count), delves 5-8: 6 ticks after he surfaces from a burrow.
19-28 earths (1 hp, every hit lands) come up on tiles of a pool (the first 32 while he stands at his start). He keeps
attacking 15 ticks, then plays seqs 12412 (+15), 12413 (+17), 12414 with graphic 3370 (+19) [R: 2390 -> 2405 /
2407 / 2409]; the shockwaves land at +21 and every 2 ticks after, for 26-42 each [R: 35 / 27 / 28 at delve 5], on
anyone outside the earthen shield. The second earth destroyed brings the shield (3x3, centre on that earth) which
walks to the first, diagonally first, a tile a tick (every 2 at delves 1-2), clearing acid under its centre, and
goes on arriving or when the shockwaves end.

## 8. Demonic shield (delve 3+) [W, R]
After 2 attacks and at 75% hp: seq 12408, the shield stands 2 ticks later (form 14708) with 500 points. It charges
17 ticks and fires the beam (fire seq 19 ticks after the raise at the earliest [R: 375 -> 395]); a demonbane hit
(always lands, takes at least 1) takes points off and restarts the charge (the sim restarts it for 17 ticks). Other hits
are told "The demonic shield resists your attack!". Larvae drop from the north-west every 7-9 ticks (the first at
+5); each larva killed meanwhile stores 3 damage for him (up to 50), a larva bursting on him takes 100 off the
shield. It ends broken or when the beam fires: stored damage hits him, at delves 3-4 he goes back to attacking
(half the time at once, UNVERIFIED), from delve 5 he burrows; the shield comes again two attacks after the
shockwaves that follow a burrow.

## 9. Acid blood (delve 3+) [W, R]
Every hit that hurts him sprays a blob (3445, flight 15 + 3 cycles a tile) just past his edge in this delve's
direction, plus 1 / 2 / 3 more at delves 3 / 4-7 / 8 (2-6 out and up to 2 to the side at delve 3, else 1-9 and 4),
with splat 3429-3432. Pools stand where they land; standing in one hurts 3-7 a tick (the venom is not modelled). None
while he is shielded or burrowed. A rock covers acid. The direction is picked once a delve.

## 10. Burrow (delve 5+) [R, W]
Ticks from the shield breaking (t0): t0 seq 12420 + 3375, falling rocks shadowed (2529; 28 / 23 / 16 at delves 5 /
6-7 / 8), t5 he burrows (14709), t6 the rocks stand. An eye (3416, 3415) marks where his centre will stop, from his
centre in the compass direction of the player, as far as the player plus 4: t8 and t22 at delve 5, t8, t23, t36 at
7-8 (t24, t37 at delve 6; UNVERIFIED ticks). 3 ticks later he zooms there at 4 tiles a tick (6 at delve 7, 8 at
delve 8, UNVERIFIED), breaking rocks under him and trampling a player in his way (10 / 20 / 30 / 40 at delves 5-8
[W]); one he stops on is shoved out. From delve 6 he throws an orb as he sets off and one more 2 ticks later half
the time, and a car slam 9 ticks after each eye: every rock within 15 tiles that no other rock shelters crumbles
and the player is hit unless a rock stands between them and his centre; the slam's damage is UNVERIFIED (26-42, the
shockwave's: the recorded player always had a rock between). Burrowed he charges 20 ticks (UNVERIFIED) and fires the
beam unless hit; any hit restarts it. He surfaces 9 ticks after the last eye, attacks 5 ticks later and the earth
comes up 1 tick after that (UNVERIFIED offsets).

## 11. Presets
Twisted bow, Scorching bow and Void (Twisted bow) setups from the wiki's Strategies page: demonbane switches
(Scorching bow, Darklight, Slayer's staff (e)), Noxious halberd and Scythe of Vitur for the punish, divine ranging,
brews, restores, anglerfish, a divine rune pouch holding soul, fire and death for the Arceuus spells. Quick prayers:
Rigour.

## 12. Not modelled, UNVERIFIED
Needs an engine hook (the encounter API has none):
- Player hits that always land while he charges, is shielded or burrowed [W]; a missed hit stays a miss (a hit on a
  larva or earth always lands, as recorded).
- Attacking a larva or earth while the weapon cools down, and demonbane attacks costing no delay [W].
- The damage bonus of demonbane weapons and spells against him.
- Gear bonuses (the punish's hitsplat uses 27), restoring prayer points and special attack (holy water).
- A combined overhead icon (ranged + magic) while he charges, and a charge bar over his head: the charge shows in the
  boss bar's second bar.
- A player's in-flight hits are lost when his form changes (the shield standing and going, the burrow), as the engine
  has no form change.

Left out: a run of delves in one fight (the demonic charge and acid carrying over), deep delves past 8, acid venom,
the Larva Tracker plugin aids, the delve prompt, loot and combat achievements.

UNVERIFIED values: rock throw odds, larva rates and the reach cap, the earth pool tiles and the 11-attack count, the
plain charge's 13 ticks, the burrow's eye ticks / zoom speed / 20-tick charge / surface offsets / car slam damage,
the shield's half-chance attack at its end, the larva pair's side-or-corner odds, rock orb counts at delves 2-3, the
protection-prayer message, delve 7-8 tongue gaps.
