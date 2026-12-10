# Xarth

The Fractured Archive's tormented demon (fourth room, after Dreadnoth, before Ocellus), fought solo. Code:
`src/content/xarth/` (`data.ts` numbers, `fight.ts`, `index.ts`, `xarth.test.ts`); export `xarthEncounter`, id `xarth`.

Sources, tagged in `data.ts`:
- C: the cache (OpenRS2 `DEFAULT_CACHE_ID`): npc 16684-16688, seqs, spotanims, locs, map square 65,86 (region 16726).
- W: the OSRS wiki, Xarth (oldid 15424371), Corpse (Xarth) (oldid 15429575), The Fractured Archive/Strategies (oldid
  15430133).
- S: `replays/bosses/tfa/OSRS-TFA-Played-Xarth-Practice.bin`, a solo practice run (phase 1 and nine phase 2 cycles,
  failed with him back at 97%). Ticks are its transcript's.
- R: the team raids `replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-01..03` (one raid, three clients,
  a wipe in phase 2) and `...-Xarth-Ocellus-01..06` (kills); the shelter count also reads every other
  `replays/bosses/tfa/*Xarth*` transcript (31 files). Ticks of `-03`, `-Ocellus-01` and `-Ocellus-05` as cited.

A value none of them gives is marked UNVERIFIED.

## 1. Room

- Region 16726, plane 0. The raid instance copies the square unrotated, so the transcripts' tiles are the template's.
- Open floor x 4183..4199, y 5527..5543 (C collision; walls loc 85 on its outer edge).
- Xarth 3x3 on (4190,5534), middle (4191,5535); he never moves (R). Invisible blockers (loc 26209) over his 3x3 at room
  load (R); the sim blocks those tiles.
- The player walks in on (4184,5535) as "Challenge started: Xarth." prints (R, 3 of 3 raids).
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
2,450 on his bar, which fits 2,450 solo.

Corpse (W): 62 hitpoints, combat 89, +100 melee defence, ranged -20 light / +80 / +80.

## 3. Phase 1 (R 18 cycles, S 3)

- First magic 6 ticks after the start (R 6 transcripts of 3 raids, S). Magic 14984 every 4 ticks: a fireball (projectile 4034, 30-90
  cycles, heights 470 -> 120) lands 3 ticks on, impact 2854, synth 9229 at 90 cycles.
- Damage: W max 36; through Protect from Magic S recorded 0 to 8 (15 fireballs). W: his magic and melee pierce prayer.
- After the fifth magic: the bind 14992 4 ticks later. Spot 4377 on the player; rooted from the bind's tick, first step
  on bind + 3 (R 3 of 3, clicks every tick from bind + 1). Projectiles 4378 (60-120 cycles) land on bind + 4 on the
  player's tile and one beside it (W: two a player, one random in the 3x3); shadow 1446 (30 cycles) and impact 4379
  (120 cycles) on each tile; area sounds 9221 / 9335 / 9215, impact 9240 at each tile. Whoever stands on a target tile
  at the end of bind + 3 is hit on bind + 4 (R, S: 17 recorder hits of 14-19, mostly through Protect from Magic; W: up to 20).
- The blast 14989 (30-cycle delay, spot 4380) 3 ticks after the bind; it hits 3 ticks after its animation, decided by
  the tile the player ended the tick before on. Sheltered = from every one of his 9 tiles, the line between tile middles
  crosses a standing pillar's 2x2. Over 31 recordings: every exposed recorder was hit, 113 of 113 sheltered were not.
  Exposed: W 45 + 3 burn stacks (R 43-67 with stacks; the sim rolls 42-50 before burn). Sheltered: nothing (R; W says
  about 25 and 2 stacks - not seen).
- As it hits, the pillar nearest the player collapses (R: the one nearest the recorder in 114 of 121 blasts, the rest followed the team):
  npc 16686 with seq 14997 and spot 4382, gone 3 ticks later, the rubble loc replaced so its tiles open. Explosions
  3310 on the tiles reached, delay = ring - 1 cycles from his middle; area sound 10579.
- Next magic 8 ticks after the blast (R, S). After the third blast: phase 2, his first ranged 10 ticks after it.
- W: a fire shield makes him immune to melee in phase 1 (the sim zeroes melee damage).
- A player beside him takes his melee (14983, spot 2851, W max 34, slash) in place of a magic (UNVERIFIED in phase 1:
  R shows his melee only in phase 2).

## 4. Phase 2 (S 9 cycles solo; R 23 cycles in 3 raids)

- On the third pillar's collapse 7 fires (loc 62713, walkable) light 3 to 6 tiles from his middle (S 7, R 7 and 7) and
  the 8 burning corpse piles (locs 62748-62762) appear on fixed tiles round the room (R: the same 8 in -03 and -Ocellus-01).
- Two ranged 4 apart open it, then the cycle: corpse throws (S: one solo; R: 2 in the -03 raid, 3 in -Ocellus-05 with 5 players), 2 apart,
  ranged 3 after the last throw, four ranged a cycle 4 apart, the next throw 4 after the fourth.
- Ranged 14985: spot 4373 on him, projectile 4374 (60-120 cycles), lands 4 ticks on, hit spot 4375, synth 12687.
  Protect from Missiles blocks it (S, R: 0 every time). W max 34.
- A ranged slot becomes his melee when the target stands beside him (R: Ocellus-01 3097, 3118); melee hurts him now (W).
- Throw: magic seq and projectile 4034 to an edge tile (Chebyshev 8 from his middle, never a corner; 185 throws). A
  corpse rises there 3 ticks later with spot 4383, walks a tile a tick from the next tick to the side of his 3x3, is
  absorbed 2 ticks after it first stands beside him (seq 15005, spots 4386 / 4387) and gone 2 later (S 17 corpses, 12 absorbed; R -03 12 absorbed).
  He heals twice its hitpoints (W Corpse; S 124 from a full one).
- The blast: his next attack after a second absorption since the last blast (S 6 of 6, R 6 of 6; W "a second
  absorption"). It hits 3 ticks on through any prayer, 42-50 (S 42-48, R 42-50), his next attack 10 after it.
- Fire spreads: 3 new fires beside burning ones 6 to 8 ticks after each cycle's corpse rises (S 13 of 13), one more as a
  phase 2 blast hits (S). Fires never go out (no fire removed in any recording).
- Death 14995; "Challenge complete" 6 ticks after it (R).

## 5. Burn

W: 8% more damage taken a stack, at most 8. From S (solo, so every stack is the recorder's own):
- A fireball that deals damage adds a stack (154 -> 1, 162 -> 2, 166 -> 3) up to 5 (189 onward). Each attack stack
  lasts 20 ticks after the last one added.
- A burn hit every 4 ticks deals the stacks held; the first 1 tick after a fireball, 4 after a blast (R 2479 -> 2483).
- Each tick ending on a fire adds a stack of its own (20 ticks each) and burns at once (241, 242, 243 -> 6, 7, 8).
- The phase 2 blast leaves 3 (burn 3 five times after 291, 339, 387, 473); W: the exposed phase 1 blast 3.
The sim shows burns as normal hitsplats (the game uses its own burn hitsplat).

## 6. Team scaling (the sim is solo)

Scales with team size (W): his hitpoints (2,450 / 2,450 / 3,550 / 4,580 / 5,610 / 6,640 / 7,670 / 8,700 for 1-8), corpses
a cycle (1 / 2-4: 2 / 5-6: 3 / 7-8: 4; R: 2 and 3 seen), bind projectiles (2 a player). Not modelled: a team and his
choice of target (solo, every attack is at the player).

## 7. Setups

Preset 0: Twisted bow in fortified Masori (R: the recorder's gear) with an Ice ancient sceptre and Ice Barrage runes for
the corpses and an Abyssal bludgeon for phase 2 (W Strategies: crush, ice spells on corpses). Preset 1: Armadyl crossbow,
blowpipe for the corpses (W), sceptre, bludgeon. Both on the Ancient spellbook.

## 8. UNVERIFIED

- Melee in phase 1 and his melee's prayed range (taken as the magic's 0-8); bleed from his melee (W) not modelled.
- Bind damage without Protect from Magic (taken as 14-20 whatever the prayer).
- Sheltered phase 1 blast damage (R: none; W: about 25).
- Exact fire spread ticks (6-8 picked at random), the count after an absorption, start fire distances (3-6).
- Burn stack lifetimes, the attack-stack cap of 5 and the first burn tick after a blast.
- A corpse frozen beside him: absorbed 2 ticks after its last bound tick. The sim learns of a freeze from the player's
  ice spell landing (Rush 8 / Burst 16 / Blitz 24 / Barrage 32 ticks, +10% with the sceptre).
- Practice and the phase 2 option: his first ranged 6 ticks after the start.

## 9. Needs from the engine

- Npc freeze state readable by an encounter (the fight duplicates the ice spell durations to know a corpse is bound).
- Undead Grasp / water binds, dousing (Corpse form 16688), fire spells spawning more corpses, and the first binding cast
  ignoring the attack delay (W).
- Elemental weakness (85% water), 80% demonbane and magic defence from his Defence level (W); venom apart from poison
  (`src/shared/npcstats.ts` has him poison immune and a demon).
- A burn hitsplat and a player bleed.
- A looping spotanim (the corpse's walking fire 4383 loops in game; the sim plays it once).

## 10. Lobby

`lobbyNpcId` 16684, size 3 (scale 165). Showcase seqs: magic 14984, ranged 14985, bind 14992, blast 14989 (all his
skeleton, framemap 2721).
