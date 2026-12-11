# Araxxor

Slayer boss in the Morytania Spider Cave, 7x7, 1020 hitpoints. Module `src/content/araxxor/` (`data.ts` holds every
number with its source). Sources: **R** `replays/community/bosses/OSRS-Araxxor-1093-rev237.bin` (one kill, ticks
counted from his spawn), **R+** also `OSRS-Araxxor-{1084,1087,1088,1094,1095}-rev237` (main world) and the kill logs
`OSRS-Araxxor-3280-rev234-GridMaster` / `OSRS-Araxxor-4067-rev237-LeaguesVI` (npc side only), **C** the cache (npc, seq, spotanim and loc defs; regions 14489 and 14745), **W** the OSRS
wiki (Araxxor oldid 15423340, Araxxor/Strategies 15422628, Mirrorback / Acidic / Ruptura Araxyte 15371180 /
15398274 / 15371182). **UNVERIFIED** = no source of ours confirms it.

## 1. Fight

- He comes up at (3631, 9814) with nine eggs around him (R). The player enters at (3647, 9815) (UNVERIFIED).
- Attacks every 6 ticks, the first 6 after he comes up (R: melee at 6, 12 ... 36). Every seventh attack is the
  special: R special at 42, 84, 126. He melees (crush, W) a player beside him or under him, diagonals included;
  otherwise he attacks with ranged or magic at up to 10 tiles (UNVERIFIED reach), landing 3 ticks after the swing.
  From range every recorded attack was magic (R+ 41 of 41: seq 11479, projectile 1622 start 30 end 120 heights 69 / 50
  progress 62, splat at cast +4), all against players in melee gear, so the Distant attack option's Auto is magic. No
  recording has his ranged attack: its seq (11493, the cache's acid cannon), projectile (2360) and sound are UNVERIFIED.
- Protection prayers only reduce his hits: melee to 0-3 (R+ 250 of 262 Protect from Melee splats a tick after the
  swing, the rest 4-18 as a spit or acid can be; W says at most 5), ranged by about 45% (W), magic by about 50% (W). A
  landed magic hit drains 9% of the Prayer left, rounded down (W; R 1084 t796-838: 91, 83, 76, 70, 64, 59, 54).
- Aranea boots negate his ranged once every 8 ticks and his cleave once every 20, each with a message (W). Here
  the boots also negate a ranged hit that would have missed (UNVERIFIED).
- Max hits (W): melee 38, magic 21, ranged 34; the araxytes 15, but the Acidic's spit is capped at 7 here (R+ 79
  unprayed spits in the main-world logs, all 0-7).

## 2. Specials

The colour of the first egg chooses it (W; R white first -> spray): green the acid ball, white the spray, red the drip.
All leave acid pools (W) that go 199 ticks after acid last landed on them (R+ 88 of 96 at 199, 8 at 200; more acid on a
pool starts the wait again). A player who ends a tick on a pool takes 4-5 with a poison
hitsplat (W "starting from 4"; the range is UNVERIFIED; the sim has no venom, so no damage over time).

- Spray: nine blobs on different acid-free tiles within 3 of the player's tile as he throws, none under him (R+ 336 of
  336 blobs in 40 sprays, no tile twice; 6-8 when fewer tiles are free); each lands 90 cycles plus 10 a tile from his
  middle after the throw (R+ 672 of 672 end cycles).
- Ball: heads for the nearest of eight directions, 2 ticks later at his edge (UNVERIFIED), rolls 2 tiles a tick
  leaving a pool on its middle and the tile behind, bursts into up to six blobs at a wall. Hurts a player within
  its 3x3 once, 14-18 (W about 18).
- Drip: a blob homes on the player; 4 ticks later he drips for 7 ticks and the tile he stood on the tick before gets
  a pool on each of the next 6 ticks (W "for 6 ticks"; the 4 and 7 are UNVERIFIED).

## 3. Eggs and araxytes

Eggs are 65 hitpoints, defence 75 (C) and block their tiles. They hatch one at a time, south-easternmost first and
then clockwise (W; R tiles), the first 21 ticks after he comes up and the next every 42 (R: 21, 63, 105, 147, 189);
once enraged every 38, and the enrage cuts a longer wait to 38 (R+ 1087 / 1093 gaps of 38; 3280 enrages 2 and 1 ticks
after a hatch, next hatch 40 and 39 after it). The order repeats three times in one of three colour orders (W). An egg dealt damage
hatches a weakened araxyte; one dealt more than 58 spoils its turn; a destroyed egg lets the next hatch instead (W).

- Mirrorback (white): takes a fifth of what Araxxor takes (from 3 ticks after it hatches, UNVERIFIED) and throws half
  of that back at the player; a melee hit on it from beside it throws half the hit back; bites for up to 15 (W).
- Ruptura (red): walks to the player and blows up 2 ticks after reaching them: 70 / 49 / 28 / 7 on the player under /
  beside / 1 / 2 tiles away, 80 / 64 / 48 / 33 on npcs, scaled by its hitpoints left (W).
- Acidic (green): spits from up to 8 tiles, every 6 ticks, and bursts into 13 blobs within 4 tiles when it dies (W
  "7x7 AoE").

## 4. Enrage

Below 25% (W "falls below 255": here hp < 255): R 11488 then 11489 two ticks later (his front legs take the acid). No
more specials, an attack every 4 ticks, the first 5 ticks after the enrage (UNVERIFIED). The melee is a cleave
through a line of three tiles across the blow, through the player's tile as he swings; it hits whoever ends the next
tick in the line, the splat 2 ticks after the swing (R+ 52 of 57 cleaves; read a tick earlier 27 of 57), 25-38 with
no miss (R+ unprayed 25, 30, 36; the 25 floor UNVERIFIED), 12-19 through Protect from Melee (R+ main-world prayed
cleaves 28 of 30, the other two 5 and 7 as a spit can be; W says ~66% off), leaving acid 2 ticks later. A player under him makes
him cut himself for 8-12 3 ticks after the swing (W) and the line shrinks to the player's tile.

## 5. Death

Araxytes die with him, eggs crumble a tick later, all gone within 3 ticks and the acid clears; 5 ticks into his death
animation he is his corpse (UNVERIFIED timing). The fight ends there; Harvest and Destroy are not modelled.

## 6. Not modelled (engine gaps)

- Venom and its damage over time; the hit that would envenom is damage only.
- The enrage's Defence +35, Magic +28, Ranged +31 (`NpcSpawn` stats are fixed at spawn).
- The ranged hit's Defence drain on the player (no command lowers a player's skill).
- Which of ranged and magic he uses from range follows the player's lower defence roll (W); the sim reads no
  defence rolls, so the choice option's Auto is magic, what every recorded fight shows (R+).
- Thralls, Vengeance reflection, and a noxious halberd / crush / heavy-ranged weapon always max hitting the araxytes.
