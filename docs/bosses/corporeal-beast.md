# Corporeal Beast

The Corporeal Beast and its dark energy core in the Corporeal Beast's Lair. Code: `src/content/corporeal-beast/`
(`data.ts` numbers, `fight.ts`, `corporeal-beast.test.ts`). One player; the fight is one kill (no respawn, no regen
while the room is empty). Tagged `Unfinished` while the open list in 9 and 10 stands.

Sources:
- [R] five recordings on a Grid Master world (rev 235): `replays/community/bosses/OSRS-CorporealBeast-3349-rev235-GridMaster`,
  `-3358-`, `-3359-` (84 kills), `-3365-` (143 kills) and `replays/community/combat/OSRS-CorpBeast-3356-rev235-GridMaster`.
  Teams of players with boosted stats (Defence 254 and the like): kill lengths, damage the players deal and the beast's
  hit values are not comparable; seqs, projectiles, tiles and tick timings are. The beast's attacks go at several
  players; only those aimed at the recorder are used for splat timings.
- The wiki: Corporeal_Beast oldid 15422659, Corporeal_Beast/Strategies 15399011, Dark_energy_core 15319904,
  Corpbane_weapons 15360288.
- The cache: npc 319 / 320, seqs 1676-1689, spotanims 314-319 and 1836, region 11842 collision.

## 1. Room

- Region 11842 (46 << 8 | 66), plane 2. The room's floor is x 2973..2998, y 4243..4268 (`FLOOR` in data.ts, from the
  cache collision); x 2964..2971 west of the wall is the entrance lobby.
- The cave entrance puts a player on (2974, 4256) [R3365 t13]. Start "Beside him" is (2992, 4256), a side tile west of
  the 5x5.
- The beast's spawn SW tile is (2993, 4254), facing west [R: 199 of 238 adds; the rest one tile off].

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | speed |
|---|---|---|---|---|---|---|
| Corporeal Beast | 319 | 5 (scale 300) | 785 | 2000 | 320 / 320 / 310 / 150 / 350 | 4 |
| Dark energy core | 320 | 1 | 75 | 25 | 1 / 1 / 20 / 1 / 1 | 2 |

Levels [CACHE] = the wiki. Beast bonuses [W]: +50 melee attack, +0 magic; defence stab +25, slash +200, crush +100,
magic +150, ranged +230 / +230 / +100. Core [W]: +10 melee and ranged defence, -5 magic.

Seqs [CACHE, R]: stand 1678, walk 1684, defend 1677, death 1676 (127 cycles), AoE cast 1679, magic 1680, drain 1681
(60 cycles each), claws 1682 / 1683, stomp 1686 (30 cycles); all framemap 304. Core stand 1688, jump 1689 (framemap
354). Spotanims: 314 drain, 315 AoE and splits, 316 magic, 318 stomp (on the beast, height 0), 319 the core in flight,
1836 the AoE splash. Sound: 3901 on the core's jump (area, range 4). The beast's casts sent no sound of their own in [R]
beyond the seq sounds.

## 3. Attacks

- Attack speed 4 [W; R: 2063 of 2103 gaps of 3 or 4 ticks]; a 3-tick gap 40 of 2103 [R] = 1 in 53, as the wiki's
  "occasionally attack 3 ticks after its last". The sim rolls it (what decides it: UNVERIFIED).
- First attack 1 tick after the beast appears with players in the room [R: 225 of 236 respawns].
- Choice [W]: in melee reach melee 40%, each spell 20%; else each spell 1/3.
- Claw (1682 / 1683), crush, max 33, splat on the claw's tick [R3365 t4411]; Protect from Melee blocks it [W].
- Magic (1680, 316, max 65) and drain (1681, 314, max 55): projectile from the target tile clamped into the inner 3x3
  of the 5x5, no actor; launch 21, end 21 + 10 x max(1, d) where d is from that source tile; heights 190 -> 124, angle
  10, progress 127 [R: 2409 launches, no exception]. Splat on cast + floor(end / 30) [R: 1160 of 1582 casts at the
  recorder; the other 422 show an earlier splat from another source, none a later one].
- Protect from Magic takes a third off every spell [W]: the sim rolls 0..floor(max x 2 / 3) (43 / 36 / 26 / 20 / 13).
- Drain [W]: a landed hit drains Magic or Prayer by 1-2 and heals the beast by half the damage; message on the splat
  tick, Prayer 54 / Magic 42 [R].
- A player under the beast gets no attack, only the stomp (see 5).

## 4. The AoE

- 315 to the target's tile [R: 816 casts]: launch 21, end as above, heights 190 -> 0. It lands on cast + floor(end / 30).
- On the landing tick: splash 1836 on the tile, and six splits (815 of 816) to distinct tiles of the 7x7 round it,
  uniform over its 48 tiles (distances 1 / 2 / 3 seen 843 / 1636 / 2411 times, the rings' 8 / 16 / 24 tiles); each split
  launch 10, end 31 + 10 x d, heights 0 -> 0, angle 30, progress 0, with a splash on its tile delayed to its end cycle.
- Its own 3x3 hits on landing + 1: 40 on the tile, 30 beside it [W]; 806 of 807 casts with the recorder standing on the
  tile [R]. Each split's 3x3 hits on landing + 2 + floor(end / 30): 30 on its tile, 20 beside it [W]; one splat per d = 1
  split beside the recorder on landing + 3, 547 of 547 casts [R]. d = 2 / 3 splits: no sample.
- The player's tile at the start of the hit tick decides (the engine's prayer read time); 5 tiles from the AoE tile
  clears every part [W].

## 5. Stomp

- A 7-tick timer [W]; a player under the 5x5 takes 30-51, not prayable [W]. Seq 1686, spotanim 318, the splat and "You
  get trampled under the Beast's massive legs." on one tick [R3365 t9704, the only sample: 5 ticks after a respawn on
  top of the recorder, who stood under him t9697-9703; no attack in those ticks; a cast at t9705 once he was out].
- The sim's first check is 5 ticks after the start (that sample), then every 7.

## 6. Damage taken

- Half damage from everything but magic and a corpbane weapon on a stab style [W]; the corpbane ids are the wiki's list
  (spears, halberds, their poisoned versions, Guthan's warspear, Osmumten's fang, Thunder khopesh, Sunspear, King's
  barrage). Typeless hits land in full (UNVERIFIED).

## 7. Dark energy core

- Comes out on a 1 in 8 roll when the beast takes a hit of 32 or more, and when it attacks below 1,000 hp [W]. It comes
  out on an attack tick, in place of the attack, and the next attack is 4 ticks later [R: 90 of 93 throws 4 ticks after
  the previous attack, 3 after a 3-tick gap, 0 on the same tick as an attack; W "the attack timer is reset to 4 ticks"].
  The sim keeps a large hit's roll until the next attack.
- Throw [R: 93]: 319 from the beast's SW tile, launch 0, end 105 (68) or 55 (25, no distance rule), heights 190 -> 0,
  angle 5, progress 127; the core appears 2 ticks later on end 105, 1 on end 55 (93 of 93). Target tiles in [R] are
  x -4..5, y -4..8 from his SW tile; the sim picks an open room tile of that box.
- On a 2-tick clock from its first landing [W "every 2 ticks"; R: first siphon 1 or 2 ticks after a landing, next jump
  1 or 2 ticks after]: a player in its 3x3 is siphoned, else it jumps.
- Siphon: 5..10 [R: 314 siphons on the recorder, none above 10; the wiki says 5-13], the beast healed by half rounded
  down with a heal splat on the same tick, "The dark core creature steals some life from you for its master." [R: 360].
- Jump [R: 86]: seq 1689 and sound 3901 on the launch tick (84 of 84 checked), 319 from its tile, launch 30, end 105 at
  6 tiles or less else 155, heights 100 -> 0, angle 15, progress 0; it is removed the next tick and appears on the
  target tile 3 ticks after the launch (end 105) or 4 (end 155), 86 of 86, keeping its hp.
- Killed between a jump launch and its removal it never comes back [W]; otherwise it is removed 3 ticks after the
  killing hit (UNVERIFIED) and can be thrown again. The beast's death removes it [W].

## 8. Death

Seq 1676 on the killing tick; removed 6 ticks later [R: 227 of 227 kills]; the fight is won then.

## 9. UNVERIFIED

- What makes a 3-tick attack gap; the sim rolls 1 in 53.
- Diagonal melee reach (the sim claws from side tiles only).
- No attack while the player is under him: one sample, a fresh respawn.
- The stomp timer's phase (first check 5 ticks in, from one sample); an attack due on a stomp tick waiting a tick.
- Prayer read on the splat tick for every spell (the engine's rule); no recording shows a prayer switched in flight.
- Split hit timing for d = 2 / 3 splits.
- A killed core's removal 3 ticks later; poison slowing the core (not modelled).
- Typeless player hits landing in full.
- The beast does not walk: the recordings show him stepping now and then (94 steps in 9800 ticks of one file), and a
  tile a tick while a player stood under him.
- All recordings are a Grid Master world; hit values match the wiki only by the wiki's numbers.

## 10. Needs from the engine

- A player skill drain: the drain attack's Magic half only prints its message (Prayer uses `drainPrayer`).
- Poison on an npc (the core slows when poisoned) and a hook for it.
