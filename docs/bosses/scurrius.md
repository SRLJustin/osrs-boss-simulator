# Scurrius, the Rat King

Content module `src/content/scurrius/` (export `scurriusEncounter`, id `scurrius`, lobby npc 7222 the solo form). Arena:
map square 51,154 (region 13210), base tile (3264, 9856), the lair under the Varrock Sewers. Every number below is also
in `data.ts` with its source.

Sources: **W** the OSRS wiki (Scurrius oldid 15409706, Scurrius/Strategies 15418461, Giant rat (Scurrius) 15418462),
**C** the cache (OpenRS2 `DEFAULT_CACHE_ID`: npc / seq / spotanim defs, region 13210 collision), **R**
`replays/bosses/OSRS-Scurrius.bin` (ten solo kills, rev 239, transcript tick numbers; kill one is t38-109), **R2**
`replays/gameplay audits/OSRS-Scurrius-Manual.bin` (thirteen solo kills), **R+R2** counts over those 23 kills,
`replays/gameplay audits/OSRS-Scurrius-AUTO.bin` (four public-lair kills, used only for the death timing), **O** a
second-hand log of four more solo kills (rev 243) and a write-up of main-game captures: not our recordings, so a figure
only O carries is second-hand. UNVERIFIED = no source settles it.

## 1. The fight

- Phase one (100% to 80%): he walks in on you; beside him he swipes his tail (melee, up to 13) or stomps (R+R2: 85
  swipes, 35 stomps); out of reach he stomps (5 of 5). Every 4 ticks (W; R: stomps t44, 48, 56, swipes t52, 60). First
  attack 4 ticks after he appears (R+R2: 15 of 23 kills, R 9 of 10; the rest 5-8).
- 80%: he runs (two tiles a tick) to a food pile, north, east or south. He parks (stand tiles below), and his first heal
  comes 2 ticks later (28 of 37 visits, else 1). Each turn heals him 5 or 10 (R+R2: 66 tens, 63 fives; W) and carries an
  attack the tick after the heal (106 of 129) or on it (23): magic 41, ranged 34, stomp 10, rat call 11 (turns with no rat
  alive). Heals come 5 / 6 / 7 ticks apart after a fur ball or bolt (21 / 28 / 30), 9 / 10 after a stomp or call (5 / 8).
  A full visit is 3 / 4 / 5 heals (15 / 8 / 9 visits); a heal that leaves him at 30% or less is the last (5 visits had 1
  or 2 heals: R t468, t580, t1117, R2 t1203, t1854, the visits' arrival ticks).
- Getting up: 3 / 4 ticks after the last heal (11 / 13) after a shot, 6 / 7 (3 / 10) after a stomp or call; with nothing
  (24 of 37), a feeding stomp (8) or a rat call (5). He walks two tiles off the pile, never towards it, 1 tick after
  getting up, 5 after a stomp or call (37 of 37). Then he swipes 2 / 3 / 4 times (2 / 8 / 5 rounds, never a stomp: 66 of
  66) and, 1-4 ticks after the last swipe (mostly 2-3), runs to a pile: the one he left in 3 of 14 visits. Up to three
  visits in a kill (R2 t1745).
- 30% is read off the pile only: on the way to a pile or at it he eats on (R t468: arrived at 146 of 500, healed once,
  got up). Off the pile at 30% or less he runs to the middle (3298, 9867 south-west tile) and stays: magic 39, ranged 33,
  stomp 68 (R+R2), rat call 1 in 8 of the slots with no rat alive (O; R+R2 4 of 18, too few to settle), every 4 ticks,
  the first 2 ticks after he arrives. All 23 kills reached the middle at 30% or less and died there. Healed above 30%
  he returns to eating (W; not seen in the recordings).
- He regenerates 1 hp with no splat every 20 ticks, on spawn + 20k + 1 (R+R2: 97 of 97).
- Death: the death seq plays and he is removed 5 ticks later (R: seq t104, removed t109; 27 of 27 in all three
  recordings). The rats stay (W).

Pile stand tiles (his south-west tile, R+R2): north (3297, 9873), east (3304, 9866), south (3298, 9860).

## 2. Attacks

| Attack | Seq | Hit | Notes |
|---|---|---|---|
| Tail swipe | 10693 | melee, max 13, lands on the swing tick (R t52 splat) | slash is UNVERIFIED (W names no style) |
| Bolt of electricity | 10696 / 10697 at a pile | magic, max 8 solo / 14 public, lands 4 ticks after the cast | projectile 2640, impact 2641 on you 100 up, splash 85 when it does not land |
| Flying fur | 10694 / 10695 | ranged, max 7 / 13, 4 ticks | projectile 2642, impact 2643 |
| Stomp | 10698 / 10699 | rubble, see 3 | |
| Rat call | 10703 at a pile, 10706 below 30% | six rats 2 ticks later | |

The projectile is start 30, end 120, slope 40, progress 0, height 200 -> 100 (R map_projanim, every shot). R shows the
source one tile east of his south-west tile; one sample. Prayer is read when the hit lands (W: "can be blocked with late
reactions"); Protect from Melee / Magic / Missiles block the matching hit (W).

## 3. Rubble

A stomp makes twelve draws: the player's tile and eleven random open floor tiles in x 27-42, y 4-19 local (R+R2: 1562
scattered tiles over 129 stomps, none at x 26); a draw on a tile already taken is lost (12 tiles in 84 of 129 stomps,
9-11 in most of the rest), a blocked tile is drawn again (UNVERIFIED, from the counts). Each tile draws spotanim 2644
delayed 60 cycles (R t44, 12 tiles) with sound 4175 (range 5, delay 240). Nine ticks later (R2: stomp t172 -> splat
t181) a player standing on one of the tiles after the tick before takes 14-22 solo, typeless, not prayable: R2 shows 14
(t181), 15 (t388) and 19 (t2278). W gives 15-22; a floor under 14 is UNVERIFIED (O notes a 12). Public: W's 15-24.

## 4. Rats

Giant rat 7223, 2x2, combat 46, hp 15, attack 100, strength 25, defence 10, melee +68 attack (W, C), bites every 4 ticks
for up to 4 (0 or 1 through Protect from Melee: W, O; R+R2: 619 bite gaps of 4, the rest longer). Six per call, each on open tiles
of its own, its south-west tile in x 26-42, y 4-19 and never in x 33-37, y 9-14 round the middle (R+R2: 234 rats, 0
there); at most 12 calls (W), 41 ticks apart (O; R+R2 one repeat call, 43) and never while one lives (W; O). A hit of
the player's kills one (W); a miss does not. A hit that rolls 0 on a successful accuracy roll reads as a miss here
(UNVERIFIED). Death seq 4935; the rat is removed 4 ticks after it dies (R+R2: 234 of 234). The rats' block seq 4934
(R+R2: 207 times) is not played: the encounter API has no npc block seq.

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
so his heals are those of one player (W: 5 or 10 per player). The public form runs the solo cadence (UNVERIFIED: the
public recording is not measured here).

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
- The rats' block seq 4934 (no npc block seq in the encounter API).
- The pet, drops and the food piles' heal for the player.
- Combat Achievements (`achievements.ts`): Novice, Champion, Perfect Scurrius (solo lair, no tail swipe or brick
  damage, every bolt / fur ball landing with a matching prayer) and Efficient Pest Control (six rat deaths within 5
  ticks, UNVERIFIED reading of "3 seconds"). Sit Rat is left out: a run carries no worn weapon and rat bone weapons
  are not modelled.
- Group size: one player, so teammates and the MVP split do not exist.

## 8. Practice panel

Start the fight; Food piles (sets him to 79%); Middle of the room (29%; at a pile he gets up on his next turn first);
Stomp now; Call the rats.

## 9. Reading the sources

R and R2 (23 solo kills) settle the spawn tile and facing, the phase-one mix, the pile visits (heals, gaps, getting up,
steps off, swipes, pile choice), the 30% rule, the middle's mix, the regen clock, the 4-tick landing of bolts and fur
balls (cast t91 -> splat t95, t95 -> t99), the projectile numbers, rubble ids, area and damage, rat spawn tiles and
removal, and the 5-tick death. O alone carries the rat-call cooldown (41) and the call's 1 in 8 in the middle.

## 10. Tests

`src/content/scurrius/scurrius.test.ts` pins each timing above on the real engine over a mask of the lair (turn gaps per
attack, the 30% cut, step-off delays, regen, rubble area, rat spawn hole and removal), and runs a full kill with a melee
preset through the eating rounds and the middle.
