# Tormented Demon

One Tormented Demon in the Ancient Guthixian Temple as a practice fight: three attack styles, a protection prayer
that follows the player's damage, the fire shield and its unshielded attack, the defenceless timer, and the bind
with two fire bombs. Code: `src/content/tormented-demons/`; every number sits in its `data.ts` with its source.

Sources:
- R = `replays/community/slayer/OSRS-TormentedDemon2-3312-rev234-GridMaster` (rev 234, 6161 ticks): one player farms
  the two demons of one room, ~236 kills, with an event-world twisted bow (2-tick shots, hits of 100+). Its splat
  sizes and the damage its prayed hits still deal are event effects and are not used; its timings, ids, flights and
  sounds are. Its `-3308` part (14 kills) agrees on every count it has.
- Q = `replays/community/quests/OSRS-WhileGuthixSleeps-1696-rev226` (the quest's own demons 13601 / 13602, fought by
  one player beside quest npcs): the only recording with the bind and the fire bombs (t1913, 1974, 2034, 2092).
  Rev 226 writes projectile heights in quarter units; they are multiplied by 4 here.
- W = the OSRS wiki, fetched 2026-12-11: Tormented_Demon (oldid 15387439), Tormented_Demon/Strategies (oldid 15403663).
- Cache (npc, seq and spotanim defs, item names).

Recording facts: every demon line in the transcripts is an `npc_info` child (`[sequence]`, `[spotanim] slot=`,
`[hit]`, `[headicon]`); a `[headicon]` line is sent on every prayer swap, also a swap to the style it already prays.

## 1. Ids

| What | Id | Source |
|---|---|---|
| Temple demons | 13599 (model 53287), 13600 (model 53285) | cache; R fights 13600 |
| Quest demons, summon placeholder | 13601 / 13602, 13603 / 13604 | cache; Q, R (13604 at each respawn) |
| Size, level | 3x3, 450 | cache = W |
| Ready / walk | 11391 / 11390 | cache npc def (framemap 2278) |
| Explosion (shield drop, bind), fire balls (magic), spare ribs (ranged), melee, death | 11387, 11388, 11389, 11392, 11394 | R |
| Defend 11393, summon 11395 | not played here | cache; R never plays 11393 |
| Spots on the demon: shield 2849, restore 2850, drop 2852, swipe 2851, rib cast 2858, death 2848, defenceless 3013, bind cast 177 (h 240) | | R, Q |
| Projectiles: magic 2853, ranged 2857, bind 178, fire bomb 2855 | | R, Q |
| On the player: magic impact 2854 (h 124, cycle 118), bind 179 (h 124) | | R, Q |
| Bomb tiles: shadow 1446 (cycle 30), explosion 2856 (cycle 115) | | Q map_anim |
| Sounds | melee 9219; ranged 9253 and magic 9229 at cycle 118; drop 9224 +0, 9210 +3, 9215 +36, 9259 +39; bind the same with 9224 at +30, plus 7099; bombs 9240 on bind + 4 | R 232 / 112 / 135 / 236 of each, Q 4 of 4 |

Stats (cache = W): 600 hp, 255 att, 255 str, 150 def, 255 rng, 255 mag. Bonuses (W): +400 melee, +300 ranged and
magic attack; defence stab +75, slash +175, crush +68, magic +5, ranged light +140 / standard +150 / heavy +90. W
also lists the demon attribute and a 30% water weakness (shared npc stats, not this folder).

## 2. Arena

Region 16197, plane 0. R's room: player tiles x 4072..4081, y 4425..4434; the demons respawn mostly on SW tiles
(4071, 4426) and (4079, 4430). The demon starts on (4071, 4426), the player on (4076, 4430): UNVERIFIED placement.

## 3. Attacks

- Attack speed 6 (W; R: 13 of 15 gaps with no prayer swap inside; every gap holding a swap ends 5 ticks after it).
- Melee lands on the attack tick (R 225 of 229). Ranged and magic land 4 ticks later at any distance (R 112 of 112,
  133 of 133): ranged 2857 start 60 end 118 slope 10 progress 200 height 400 -> 120 with the cast spot 2858; magic
  2853 start 30 end 118 slope 0 progress 160 height 345 -> 120 with the impact 2854 sent at the cast.
- Opening style (R first attack of 227 kills: melee 107, magic 65, ranged 55): melee 1 in 2, else ranged or magic.
  It keeps the style until a bind (R: no style change between attacks in a kill).
- In melee style it walks to the player; when a step is blocked it fires ranged or magic instead (W). Ranged and
  magic reach 8 is UNVERIFIED.
- Max hit 31 (W). Its first ranged or magic attack deals a quarter unless a slow unshielded hit landed (W Strategies
  "~75% less"): modelled as a max hit of 7.

## 4. Shield

- It drops the tick after the player's first attack (R 211 of 235: first player projectile -> drop + 1), with seq
  11387, spot 2852 and the drop sounds; its first attack comes 6 ticks after the drop (R 91 of 91 kills with no swap
  in between).
- The next player attack is the unshielded one (spot 2849 on it, R 227 of 232). The shield comes back (spot 2850) on
  the first attack after that one's hit has landed: R's 2-tick shots restore it on the third shot after the drop
  (219 of 232), which is the first after the unshielded hit's landing on drop + 4. Shielded, weapons that are neither
  demonbane nor abyssal deal 80% (W).
- Unshielded (W Strategies): crush melee, crossbows and ballistae, and spells (not a powered staff) add X^2 - 16 for
  weapon speed X > 4 (+33 / +20 / +9 for 7 / 6 / 5), and that attack's speed becomes 4. Into its prayer the hit
  deals only the bonus over 3, rounded down.

## 5. Prayer swap

- First prayer: uniform random (R the head icon at each respawn, sprite 0 / 1 / 2 of group 440 = melee / ranged /
  magic: 88, 83, 79 of 250, whatever the last life prayed).
- Every 150 damage since the last swap it prays the style of the last hit (W). R: the damage landing between 3
  ticks after one swap and 3 ticks after the next reaches 150 with its last hit in 656 of 723 swaps (3 = the bow's
  hit delay), so the game swaps on the tick the deciding attack fired. The sim swaps when that hit lands (see
  Needs from the engine). A protection prayer blocks the player's hits of that style (W; R's event world ignores it).
- Its next attack comes exactly 5 ticks after a swap (R 237 of 244 swaps between two attacks, gaps 5..12).

## 6. Defenceless

Spot 3013 thirty ticks after the fight's drop (R 8 of 8, Q) and after each bind (Q 3 of 3: 1943, 2004, 2064). W: 100%
accuracy until the player's first hit after the next bind. The sim sets its Defence level to 0 for it (near-certain
hits). The body loses its flames in game (model 53287 -> 55475, 53285 -> 55474, R body_customisation); not drawn.

## 7. Bind and fire bombs

- Cadence: W "roughly every 60 ticks (36s; 10 attacks)"; Q binds 61, 60 and 58 ticks apart with 5, 8 and 8 attacks
  between, so a clock: the first attack turn 60 ticks after the fight's drop or the last bind.
- Q t1913: seq 11387, spots 177 and 2852 on the demon, projectile 178 (start 46 end 76 slope 16 progress 64, height
  180 -> 0), spot 179 on the player, "The demon's spell binds you!", run off (varp 173 -> 0, back on + 5). The
  player stepped again on bind + 2 at t2092 (+ 3 at the other three); W: "2 ticks to move". The sim roots the bind
  tick and the next.
- Two bombs per demon: the player's tile and a walkable neighbour (W; Q t1913 with the player on (4136,4385): one
  demon's pair (4136,4385) + (4137,4385), the other demon's (4135,4384) + (4135,4386), both neighbours). Projectile 2855 start 45 end 115 slope 30 progress 128 height 344 -> 0; they land 4 ticks after
  the bind (sound 9240, Q 4 of 4) on the tile the player stood on after the tick before. Damage 40..45 (W "40+",
  infobox max 45); Q has no bomb splat. They land even if the demon died (W).
- After a bind the shield drops (no seq, spot 2852) and it changes to one of the other two styles (W). The next
  attack comes 6 ticks later (Q 2 of 4).

## 8. Death

Seq 11394 and spot 2848 (R 236 of 236), removed 6 ticks later (R 236 of 236). The fight is won then.

## UNVERIFIED

- Start tiles; ranged / magic reach 8; melee type (slash).
- Max hit 31 and the bomb's 40..45 (R is an event world, Q has no bomb splat).
- The first-attack weakening as a max hit of 7.
- Which tick reads the protection prayer for ranged / magic (the attack tick here: its impact gfx goes out with the cast).
- The bind cadence for the temple demons (only the quest pair is recorded binding).
- The 4-tick unshielded speed against several demons, the second and third demon behaviour (W "Multicombat"): one
  demon only.
- The heal to full when the player leaves (W): not modelled.

## Needs from the engine

- The player's attack damage at the moment it fires (or a hook on it): the game counts the 150 for a prayer swap on
  the deciding attack's firing tick; the sim counts on landing, up to the attack's hit delay later.
- An accuracy override for one npc (defenceless: 100% hits); the sim uses Defence level 0.
- A body model override on an npc (the flames-out models 55474 / 55475 while defenceless).
- Turning the player's run off and back on (the bind: run off for 5 ticks).
- The player's attack speed on the hit (the unshielded bonus reads `attackTimer` in `onPlayerAttack`) and a way to set
  the next attack's delay to 4 (the sim readies the attack 4 ticks after it instead).
- Registration (integrator): `src/content/index.ts`, `LOBBY_GROUPS` (Slayer), `lobbyExtents.fixture.ts` (13599: size
  3, measured stand cylinder radius 183, top 641), and `src/shared/npcstats.ts` demon attribute + 30% water weakness.
