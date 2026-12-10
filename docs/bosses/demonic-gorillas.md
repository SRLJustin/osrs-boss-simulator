# Demonic gorilla

One demonic gorilla in the Crash Site Cavern as a practice fight: three attack styles, a protection prayer the
player's damage switches, and the boulder toss. Code: `src/content/demonic-gorillas/`; every number sits in its
`data.ts` with its source.

Sources:
- R = `replays/bosses/OSRS-DemonicGorillas` (rev 239, 800 ticks): four gorillas killed one at a time by one player
  with melee and ranged switches; 32 prayer switches from the player's hits, 27 style switches, 85 attack turns at
  the recording player. Ticks below are its tick numbers.
- `replays/bosses/OSRS-DemonicGorillas-2` to `-5` (rev 242): their transcripts decode no npc seqs and garble every
  projectile, so they give only boulder landing tiles (map anim 305) and npc tiles; no timing comes from them.
- W = the OSRS wiki, fetched 2026-12-10: Demonic_gorilla (oldid 15373646), Demonic_gorilla/Strategies (oldid 15404591).
- Cache 2746 (npc, seq defs; region 8536 collision).

## 1. Ids

| What | Id | Source |
|---|---|---|
| Npc per protection prayer: melee / ranged / magic | 7144 / 7145 / 7146 | cache names `mm2_demon_gorilla_1_*`; R: the id changes on every prayer switch |
| Second spawn set (same forms) | 7147 / 7148 / 7149 | R, not used |
| Size, level, model | 2x2, 275, model 31241 (all forms) | cache |
| Stand / walk | 7230 / 7233 | cache npc def |
| Defend, magic, punch, throw, chest beat, death | 7224, 7225, 7226, 7227, 7228, 7229 | R (framemap 1644 for all, cache) |
| Stone projectile / splat on the player | 1302 / 1303 | R |
| Spell projectile / splat (height 70) | 1304 / 1305 | R |
| Boulder projectile / landing map anim (height 10) | 856 / 305 | R |
| Sounds (synth): punch 3350, stone 3191 at flight end, spell 3529 on cast and 3528 at flight end, death 3351, hurt 3352 | | R synth_sound on the attack ticks |
| Boulder landing area sound | 1444, range 10 | R sound_area, 30 of 30 |

Stats (cache = W): 380 hp, 205 att, 195 str, 200 def, 195 rng, 195 mag. Bonuses (W): +43 melee and ranged attack,
+40 magic attack; defence +0 melee and ranged, +20 magic. W also lists the demon attribute and a 35% water
weakness (shared npc stats, not this folder).

## 2. Arena

Region 8536, plane 0. The fight uses its west chamber (open floor x 2140..2158, y 5675..5681 in the cache
collision), where the -2 recording's boulders land (2149..2154, 5674..5680). Player start (2150, 5677), gorilla SW
tile (2152, 5679): UNVERIFIED placement, two tiles apart.

## 3. Attacks

- Attack speed 5 (W; R 83 of 84 gaps between attacks with no prayer switch between).
- Melee (punch 7226, crush): lands on the attack tick (R, the player's hitsplat on the attack tick).
- Ranged (throw 7227): projectile 1302 from cycle 46, slope 5, progress 64, height 80 -> 0, ending at 46 + 5 per
  tile of edge distance (R: 51 at 1 tile 31 of 31, 56 at 2).
- Magic (7225): projectile 1304, same start, height 80 -> 70, ending at 46 + 4 per tile (R: 50, 54, 66 at 5 tiles).
- Hit delay of both: 1 tick for flight ends 50..56 (62 of 62), 2 ticks at 66 (2 of 2): `floor(end / 30)`.
- Prayer: the protection prayer on at the attack tick counts. R: 11 ranged / magic attacks where the right prayer
  came on only on the hitsplat tick dealt 18, 5, 23, 25, 5 and six 0s; an attack with the right prayer on at its
  attack tick always dealt 0. The sim reads prayer at the attack tick (`prayerTick` = attack tick).
- Melee style walks to the player; ranged and magic stay put in reach (W Strategies "Predicting their attack styles").
- Max hit 31 per normal attack (W infobox). UNVERIFIED: recorded hits reach 25.

## 4. Attack style switch

W Strategies "Attack style switching", checked against R (26 of 27 switches read so; the 27th had its third melee
hidden under a prayer switch's chest beat, R t710):
- After the third attack of its current style that dealt 0 (prayed or missed) it switches to one of the other two
  styles. A damaging hit neither counts nor resets the count (R t133: magic 18, then three 0s, switch at t153).
- The boulder toss is not counted (R t579, t584 boulder, t589, t597 -> switch).
- It says "Rhaaaaaaa!" on the third miss's attack tick + 2 (R 28 of 28).
- The next attack comes on the normal 5-tick cadence in the new style.

## 5. Prayer switch

R, 29 of 32 switches (W says "dealt damage at least four times, and 70 or more damage"; R switched after 2 and 3
hits several times, e.g. t202 after 43 + 30, so the sim keeps only the damage rule):
- Damage from player hits its prayer did not block adds up from the last switch; hits it blocked do not count.
- The player's attack that brings the total to 70 or more switches it to that attack's style, on that attack's
  tick; that hit still lands in full (t27: 40 + 19 + 30 melee, switch to protect from melee at t27, the 30 lands t28).
- The other 3 switches came on the killing blow (t116, t313, t664), below 70; not modelled.
- The switch is a chest beat 7228 and a form change; the next attack comes 5 ticks after it whenever the last one
  was (R 29 of 30). The player's attack on it ends (W "the player(s) attacking it will end combat"; R: the player
  clicks it again after every switch).
- A respawned gorilla stands in its melee form and beats its chest into its first prayer one tick later (R t219 ->
  t220, t323 -> t324, 6 of 6). The sim's gorilla does the same at tick 1; its first attack is 5 ticks after that.

## 6. Boulder toss

W Strategies "Boulder attack", R 20 at the recording player:
- Only in its ranged and magic styles; it takes an attack's turn on the 5-tick cadence.
- Chest beat 7228 and boulder 856 aimed at the player's tile at that moment, dropped from a neighbouring tile
  (R offsets -1..1 on each axis), start 15, end 150, height 600 -> 10, slope 10, progress 64.
- Lands 5 ticks later: map anim 305 and area sound 1444 on the tile (R t22 -> t27, t285 -> t290).
- A player on that tile before their step that tick takes floor(hitpoints / 3) (W "33% of their current health";
  R t351: 40 at 121 hitpoints while stepping off the tile that tick). One tile off is safe (R t22: stepped at t26).

## 7. Death

Seq 7229 and sound 3351; removed 2 ticks later (R t118 -> t120, 7 of 7 deaths).

## UNVERIFIED

- Boulder chance: 20 of 85 recorded ranged / magic-style attack turns were boulders; the sim uses 1 in 4.
- Ranged / magic reach 10 tiles (recorded attacks are 1..5 tiles out).
- Max hit 31 (W infobox; recorded hits reach 25).
- Start tiles and a fresh spawn's first attack 5 ticks after its first prayer.
- The new style after three misses is uniform among the other two (W gives no odds). W's note that a third miss
  taken off the correct prayer biases the next style is not modelled.
- W's "anti-safespot" switch from melee when it cannot reach is not modelled; a player under its 2x2 is not attacked.

## Needs from the engine

- The rolled damage and style of the player's attack on its attack tick (e.g. `onPlayerAttack` carrying them). The
  game counts the prayer-switch damage and switches on the player's attack tick; the sim can only count on landing
  (`modifyIncoming`), so its switch comes 1 tick (melee) or 2 ticks (arrows) after the game's, and a hit in flight
  when it switches is checked against the new prayer.
