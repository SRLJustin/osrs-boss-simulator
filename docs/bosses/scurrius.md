# Scurrius, the Rat King

Content module `src/content/scurrius/` (export `scurriusEncounter`, id `scurrius`, lobby npc 7222 the solo form). Arena:
map square 51,154 (region 13210), base tile (3264, 9856), the lair under the Varrock Sewers. Every number below is also
in `data.ts` with its source.

Sources: **W** the OSRS wiki (Scurrius oldid 15409706, Scurrius/Strategies 15418461, Giant rat (Scurrius) 15418462),
**C** the cache (OpenRS2 `DEFAULT_CACHE_ID`: npc / seq / spotanim defs, region 13210 collision), **R**
`replays/bosses/OSRS-Scurrius.bin` (one private kill, rev 239, transcript tick numbers), **R2**
`replays/gameplay audits/OSRS-Scurrius-Manual.bin`, **O** a second-hand log of four more solo kills (rev 243) and a
write-up of main-game captures: not our recordings, so a figure only O carries is second-hand. UNVERIFIED = no source
settles it.

## 1. The fight

- Phase one (100% to 80%): he walks in on you; beside him he swipes his tail (melee, up to 13) or stomps (7 : 3
  weighting, O); out of reach he stomps. Every 4 ticks (W; R: stomps t44, 48, 56, swipes t52, 60; R2). First attack
  4 ticks after he appears (O); R shows 6 with the player five tiles away: UNVERIFIED which.
- 80%: he runs (two tiles a tick, O) to a food pile, north, east or south (O: the same pile again in 1 round of 3).
  At the pile he eats in rounds of 3 to 5 turns, 5, 6 or 7 ticks apart (R: 70 -> 75 -> 81; O: 3, 9 and 6 of 18). Each
  turn heals him 5 or 10 (W, O: 10 in 12 of 22) and attacks: magic 4, ranged 4, stomp 2, rat call 1 (O). The turn after
  the last heal he gets up, in 3 of 6 rounds with a stomp of its own, walks two tiles off (not towards the pile), swipes
  3 to 5 times and runs back to a pile.
- 30%: he runs to the middle (3298, 9867 south-west tile; R2 shows him there) and stays: magic 2, ranged 2, stomp 3,
  rats 1, every 4 ticks (W, O). Healed above 30% he returns to eating (W).
- Death: the death seq plays and he is removed 5 ticks later (R: seq t104, removed t109). The rats stay (W).

## 2. Attacks

| Attack | Seq | Hit | Notes |
|---|---|---|---|
| Tail swipe | 10693 | melee slash, max 13, lands on the swing tick (R t52 splat) | style slash is UNVERIFIED (W names none) |
| Bolt of electricity | 10696 / 10697 at a pile | magic, max 8 solo / 14 public, lands 4 ticks after the cast | projectile 2640, impact 2641 on you 100 up, splash 85 when it does not land |
| Flying fur | 10694 / 10695 | ranged, max 7 / 13, 4 ticks | projectile 2642, impact 2643 |
| Stomp | 10698 / 10699 | rubble, see 3 | |
| Rat call | 10703 at a pile, 10706 below 30% | six rats 2 ticks later | |

The projectile is start 30, end 120, slope 40, progress 0, height 200 -> 100 (R map_projanim, every shot). R shows the
source one tile east of his south-west tile; one sample. Prayer is read when the hit lands (W: "can be blocked with late
reactions"); Protect from Melee / Magic / Missiles block the matching hit (W).

## 3. Rubble

A stomp puts rubble on twelve tiles: the player's tile and eleven random floor tiles (O: 12 in 18 of 25 stomps, fewer
where they overlapped); each tile draws spotanim 2644 delayed 60 cycles (R t44, 12 tiles) with sound 4175 (range 5,
delay 240). Nine ticks later (O; R2: stomp t172 -> splat t181) a player standing on one of the tiles after the tick
before takes 12-22 solo / 12-24 public, typeless, not prayable. W gives 15-22 / 15-24; R2 shows 14 (t181) and 15
(t388), so the sim's floor of 12 (the lowest in O) is UNVERIFIED. The tiles are drawn on the floor of the lair (x 26-42,
y 4-19 local, O).

## 4. Rats

Giant rat 7223, 2x2, combat 46, hp 15, attack 100, strength 25, defence 10, melee +68 attack (W, C), bites every 4 ticks
for up to 4 (0 or 1 through Protect from Melee: W, O). Six per call, each on its own floor tile with room for its body;
at most 12 calls, 41 ticks apart and never while one lives (W; O). A hit of the player's kills one (W); a miss does not.
A hit that rolls 0 on a successful accuracy roll reads as a miss here (UNVERIFIED). Death seq 4935 (340 cycles), the rat
is removed 12 ticks after it dies (from the seq length; UNVERIFIED).

## 5. Stats

| | Solo (7222) | Public (7221) |
|---|---|---|
| Hitpoints | 500 | 1,500 |
| Attack / Strength | 300 / 100 | 300 / 100 |
| Defence | 60 | 100 |
| Ranged / Magic | 50 / 50 | 100 / 100 |
| Combat level | 200 | 250 |
| Attack bonus (melee / magic / ranged) | +150 each | +150 each |
| Defence bonus (stab / slash / crush / magic / ranged) | 20 / 20 / 20 / 10 / 20 | same (UNVERIFIED: the wiki lists no difference) |

Both: size 3 (scale 90 in the cache), speed 4. The setup's Lair option picks the form; the public lair is fought alone,
so his heals are those of one player (W: 5 or 10 per player).

## 6. Presets

The wiki guide's six setups (low / mid and high level of melee, ranged, magic), each slot the first pick the item table
has, with the substitutions listed in `presets.ts` (Void left out, Saradomin d'hide for blessed, Torva as cache ids
26382-26386, a prayer potion for the saturated heart). Mid sets use 75s and 52 Prayer, high 99s: UNVERIFIED as what
a player of either has. The rat bone weapons (28792, 28794, 28796) are cache rows.

## 7. Not modelled

- Rat bone weapons add a flat +10 max hit at Scurrius and attack giant rats with no cooldown (W). Both are weapon
  rules in the engine (`src/engine/`), outside this module: not done.
- While he eats he takes slightly less damage (W gives no number): not modelled, UNVERIFIED.
- His eating stand at a pile (seq 10689): the npc's base stand animation cannot be switched by a module.
- The pet, drops and the food piles' heal for the player.
- Combat Achievements (`achievements.ts`): Novice, Champion, Perfect Scurrius (solo lair, no tail swipe or brick
  damage, every bolt / fur ball landing with a matching prayer) and Efficient Pest Control (six rat deaths within 5
  ticks, UNVERIFIED reading of "3 seconds"). Sit Rat is left out: a run carries no worn weapon and rat bone weapons
  are not modelled.
- Group size: one player, so teammates and the MVP split do not exist.

## 8. Practice panel

Start the fight; Food piles (sets him to 79%); Middle of the room (29%); Stomp now; Call the rats.

## 9. Reading the sources

R and R2 confirm: spawn tile and facing, the stomp / swipe cadence and seq ids, the 4-tick landing of bolts and fur balls
(cast t91 -> splat t95, t95 -> t99), the projectile numbers, rubble graphic and sound ids, the 5-tick death. The rest of
the cadence (pile rounds, heal split, steps off the pile, rat call gap) is O, from kills we do not have.

## 10. Tests

`src/content/scurrius/scurrius.test.ts` pins each timing above on the real engine over a mask of the lair, and runs a
full kill with a melee preset through the eating rounds and the middle.
