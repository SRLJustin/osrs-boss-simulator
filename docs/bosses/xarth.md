# Xarth

The Fractured Archive's tormented demon (fourth room, after Dreadnoth, before Ocellus), fought solo. Code:
`src/content/xarth/` (`data.ts` numbers, `fight.ts`, `index.ts`, `xarth.test.ts`, the replay check
`xarth.replay.test.ts` over `recorded.ts`); export `xarthEncounter`, id `xarth`.

Sources, tagged in `data.ts`:
- C: the cache (OpenRS2 `DEFAULT_CACHE_ID`): npc 16684-16688, seqs, spotanims, locs, map square 65,86 (region 16726).
- W: the OSRS wiki, Xarth (oldid 15424371), Corpse (Xarth) (oldid 15429575), The Fractured Archive/Strategies (oldid
  15430133).
- S: `replays/bosses/tfa/OSRS-TFA-Played-Xarth-Practice.bin`, a solo practice run (phase 1 and 17 phase 2 cycles,
  left with him back at 97%). Ticks are its transcript's.
- R: every other recording with Xarth in it under `replays/bosses/tfa/` (31 played, 4 spectated): 32 team fights once the
  copies of one raid seen by several clients are merged, teams of 4 to 7. Ticks are offsets from "Challenge started:
  Xarth." unless a transcript tick is named.

A value none of them gives is marked UNVERIFIED. Where a recording and the wiki disagree, the recording wins.

## 1. Room

- Region 16726, plane 0. The raid instance copies the square unrotated, so the transcripts' tiles are the template's.
- Open floor x 4183..4199, y 5527..5543 (C collision; walls loc 85 on its outer edge).
- Xarth 3x3 on (4190,5534), middle (4191,5535); he never moves (R). Invisible blockers (loc 26209) over his 3x3 at room
  load (R); the sim blocks those tiles.
- The player walks in on (4184,5535) as "Challenge started: Xarth." prints (R, S).
- Three pillars of rubble, 2x2, map locs (C): east (4196,5536) loc 62711, north (4193,5540) and south (4193,5530) loc
  62712. R also shows npc 16685 on each (not spawned in the sim: no stand seq, scale 48/34).

## 2. Npcs and stats

| npc | id | size | seqs |
|---|---|---|---|
| Xarth | 16684 | 3 (scale 165) | stand 14979, walk 14980 |
| Falling rubble | 16686 | 2 | 14997 + spot 4382 |
| Corpse | 16687 | 1 | stand 14999, walk 15000, death 15003, absorbed 15005 |

Xarth (W infobox): 2,450 hitpoints for a team of 1 or 2 (2,600 before 11 Nov 2026, as the cache still has), levels 250 /
225 / 170 / 350 magic / 220 ranged, attack +150 melee, +250 magic, +250 ranged, defence +60 stab / +105 slash / +20 crush /
+205 magic, ranged +125 / +230 / +155, speed 4, combat 912, Defence floor 102 (60% cap). S: one corpse healed 124 = 5% of
2,450 on his bar, which fits 2,450 solo. `src/shared/npcstats.ts` holds his poison and venom immunity, demon attribute
and 85% water weakness (W); the engine applies the weakness to water spells.

Corpse (W): 62 hitpoints, combat 89, +100 melee defence, ranged -20 light / +80 / +80.

## 3. Phase 1

Identical in every recording, tick for tick (S and all 32 R fights): magic at 6, 10, 14, 18, 22, the bind at 26, the
blast at 29, magic at 37 ... the bind at 88, the blast at 91, then phase 2's ranged at 101 and 105.

- Magic 14984 every 4 ticks: a fireball (projectile 4034, 30-90 cycles, heights 470 -> 120, angle 0, progress 160 in all
  493) lands 3 ticks on; synth 9229 with a 90-cycle delay sent with the cast. The impact spot 2854 (height 124) is sent on
  the hit tick, on every damaging hit and 17 of 26 zero hits (none on a miss); the sim sends it from the hit's roll.
- Damage: W max 36; through Protect from Magic R + S recorded 0 to 9 (99 fireballs). W: his magic and melee pierce prayer.
- A player beside him takes his melee (14983, spot 2851, W max 34, slash) in place of a magic: R shows it in phase 1
  twice (Ezekiel `-2raids-01` 22, `-2raids-02` 10), counted among the five.
- After the fifth magic: the bind 14992 4 ticks later. Spot 4377 on the player; rooted from the bind's tick, the first
  step on bind + 3 (87 of 99 binds). Projectiles 4378 (60-120 cycles) land on bind + 4 on the player's tile and on a
  random tile of the 3x3 round it, his own included (S: one of three solo binds sent one projectile); shadow 1446 (30
  cycles) and impact 4379 (120 cycles) on each tile; area sounds 9221 / 9335 / 9215, impact 9240 at each tile. Whoever
  stands on a target tile at the end of bind + 3 is hit on bind + 4. Synth 7099 to the bound player on the bind's
  tick and 154 on it and the next two (S t171-173, R). The bind also turns run off for 4 ticks (R: varp 173 and
  varbit 13132 to 0 on its tick, back 4 later; not modelled). 21 hits through Protect from Magic were 14 to 19
  at 0 to 5 burn stacks (the burn does not raise it), the one unprayed hit 20 (W: up to 20).
- The blast 14989 (30-cycle delay, spot 4380) 3 ticks after the bind; it hits 3 ticks after its animation, decided by
  the tile the player ended the tick before on. Sheltered = from every one of his 9 tiles, the line between tile middles
  crosses a standing pillar's 2x2. Over every recording: each exposed recorder was hit, 113 of 113 sheltered were not.
  Exposed: 42 to 48 at 0 burn stacks (16 hits, one more of 28), +8% a stack (52-63 at 4-5), and 3 burn stacks (R 3 of
  3). Sheltered: nothing (R; W says about 25 and 2 stacks - the recordings win).
- As it hits, the pillar nearest the player collapses (R: the one nearest the recorder in 114 of 121 blasts, the rest
  followed the team; in 4 team fights two fell at once): npc 16686 with seq 14997 and spot 4382, gone 3 ticks later, the
  rubble loc replaced so its tiles open. Explosions 3310 on the tiles reached, delay = ring - 1 cycles from his middle;
  area sound 10579.
- Next magic 8 ticks after the blast. After the third blast: phase 2, his first ranged 10 ticks after it.
- W: a fire shield makes him immune to melee in phase 1 (the sim zeroes melee damage).

## 4. Phase 2

- On the third pillar's collapse 7 fires (loc 62713, walkable) light, always one of three fixed sets (46 of 46 kills:
  18 / 18 / 10; S the second), and the 8 burning corpse piles (locs 62748-62762) appear on fixed tiles.
- Two ranged 4 apart open it, then the cycle: corpse throws (S: one solo; R: 2, 3 or 4 by team), 2 apart, ranged 3
  after the last throw, four ranged a cycle 4 apart, the next throw 4 after the fourth.
- Ranged 14985: spot 4373 on him, projectile 4374 (60-120 cycles, angle 10, progress 200), lands 4 ticks on; synth 12687
  (120-cycle delay) with the shot; hit spot 4375 on the hit tick (302 of 366 prayed hits, none on a miss). Protect from
  Missiles blocks it (313 of 313). W max 34.
- A ranged slot becomes his melee when the target stands beside him (R: 12 times in phase 2).
- Throw: magic seq and projectile 4034 (end height 50) to an edge tile (Chebyshev 8 from his middle, never a corner;
  185 throws). The tiles follow one of 11 fixed orders, whatever the team size: all 44 fights recorded from inside
  follow one from their first corpse (S the second, 17 corpses); the first holds all 60 ring tiles and starts over at
  the 61st (R: 70 in one fight). A corpse rises there 3 ticks later with spot 4383, fading in over 30 cycles (255 -> 0)
  and facing his middle, walks a tile a tick from the next tick to the side of his 3x3 (6 tiles) - toward the side
  tile nearest it (Chebyshev, ties by the shorter Manhattan), straight along the longer gap until the gaps are equal,
  then diagonally (3152 of 3152 recorded steps; diagonal-first fits 1753) - is absorbed 2 ticks after it first
  stands beside him (74 of 74 unbound: seq 15005, spots 4386 / 4387, its ops removed) and gone 2 later. Corpses walk
  through each other (two on one tile on 209 of 5713 corpse ticks). He heals twice its hitpoints (W Corpse; S 124 from
  a full one).
- A corpse frozen beside him is absorbed 2 ticks after its last bound tick (R: barraged on arrival, absorbed 34 and 37
  ticks later = 32 / 35 with the Ice ancient sceptre, + 2); one frozen on its walk steps again cast + 36 (R 2 of 2).
- A killed corpse: seq 15003 with spots 4384 and 4385, gone 4 ticks later.
- The blast: his next attack after a second absorption since the last blast (S, R; W "a second absorption"); it does not
  use up a ranged slot. It hits 3 ticks on through any prayer (amounts as in phase 1), his next attack 10 after it.
- Fire spreads once a cycle: 3 fires (2 or 1 in 48 of 267 cycles), each beside a burning fire (874 of 874), 6, 7 or 8
  ticks after the cycle's last corpse rose (110 / 80 / 77); one more as a phase 2 blast hits (S 4 of 6). Fires never go
  out. Teams that let several corpses reach him saw extra batches (not modelled, solo).
- Death 14995 with spot 4381 on him; "Challenge complete" 6 ticks after it (R).

## 5. Burn

W: 8% more damage taken a stack, at most 8. From S (solo; this model gives all 62 of its burn hitsplats their recorded
value, and R agrees on the timing):
- A fireball that deals damage adds a stack (154 -> 1, 162 -> 2, 166 -> 3) up to 5 (189 onward, 5 more damaging
  fireballs while at 5). Each attack stack lasts 20 ticks after the last one added. A blast adds 3.
- A burn hit every 4 ticks deals the stacks held. Being set alight restarts that clock: the next burn 1 tick after a
  damaging fireball (81 of 81, 44 of them off the old beat) and 4 after a blast (20 of 20, 4 with a burn running).
- Each tick ending on a fire adds a stack of its own (20 ticks each) and burns at once (241, 242, 243 -> 6, 7, 8).
- In a team a fireball can add 2 stacks (R) - not modelled.
The sim shows burns as normal hitsplats (the game uses its own burn hitsplat).

## 6. Team scaling (the sim is solo)

Scales with team size (W): his hitpoints (2,450 / 2,450 / 3,550 / 4,580 / 5,610 / 6,640 / 7,670 / 8,700 for 1-8), corpses
a cycle (1 / 2-4: 2 / 5-6: 3 / 7-8: 4; R: 2, 3 and 4 seen), bind projectiles (2 a player). Not modelled: a team, his
choice of target (solo, every attack is at the player), two pillars falling at once, 2-stack fireballs.

## 7. Setups

Preset 0: Twisted bow in fortified Masori (R: the recorder's gear) with an Ice ancient sceptre and Ice Barrage runes for
the corpses and an Abyssal bludgeon for phase 2 (W Strategies: crush, ice spells on corpses). Preset 1: Armadyl crossbow,
blowpipe for the corpses (W), sceptre, bludgeon. Both on the Ancient spellbook.

The phase 2 option (and the phase 2 practice) drops the pillars and lights the fires at once; his first ranged comes 7
ticks later, as after the last real collapse.

## 8. Replay check

`xarth.replay.test.ts` drives two recordings through the sim with the recorded player's tiles and protection prayer each
tick and the recorded corpse kills and freezes, and compares the fight's emits tick for tick:
- S, the whole run (487 ticks): every attack seq, every projectile at the player, every hitsplat tick on the player,
  every absorb, the impact spots on hit ticks, and the burns after each phase 2 blast (tick and value; fires left out,
  their tiles are random).
- `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-01.bin` (a team kill): every attack seq
  through phase 1 and the opening of phase 2, and which blasts hit the recorded player.
Fixed through it: corpses no longer block each other (an absorb came 31 ticks late behind a frozen one).

## 9. UNVERIFIED

- His melee's damage and prayed range (taken as W max 34 and the magic's 0-8; no recording has it land on a recorder)
  and its bleed (W, not modelled). A recording with the recorder tanking beside him in phase 2 would settle it.
- The low end of an unprayed bind hit (one recorded, 20; taken as 14-20): a run standing in binds without Protect from
  Magic would settle it.
- Whether the burn amp is read at the cast or as the hit lands (the sim reads it at the cast): blast hits with stacks
  added between its animation and its hit would settle it. Blast hits at 0 stacks are 42-48 (22 recorder hits); at 2
  and 4 stacks 43-51 and 52-67, two 67s above the 8% amp's 63.
- The ten shorter throw orders past their recorded length (the sim starts them over).
- Which pillar falls when two lie toward the player: the nearest one fits 115 of 122 recorder blasts, a wedge
  toward the faced player's octant 109; neither explains the blasts that felled two.

## 10. Needs from the engine

- Npc freeze state readable by an encounter (the fight duplicates the ice spell durations to know a corpse is bound).
- Undead Grasp / water binds, dousing (Corpse form 16688, in no recording), fire spells spawning more corpses, and the
  first binding cast ignoring the attack delay (W).
- 80% demonbane and magic defence from his Defence level (W).
- A burn hitsplat and a player bleed.
- A looping spotanim (the corpse's walking fire 4383 is sent with loop on; the sim plays it once).
- Turning the player's run off for 4 ticks (the bind).

## 11. Lobby

`lobbyNpcId` 16684, size 3 (scale 165). Showcase seqs: magic 14984, ranged 14985, bind 14992, blast 14989 (all his
skeleton, framemap 2721).
