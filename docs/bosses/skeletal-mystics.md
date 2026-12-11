# Skeletal Mystics (Chambers of Xeric)

A combat room of the Chambers of Xeric: skeleton mages in a sacrificial chamber whose sigil blocks the way on. The
sim builds the normal-mode solo room (3 mystics) with a Challenge Mode option. Code: `src/content/skeletal-mystics/`.

Sources:
- Recordings: `replays/bosses/cox/OSRS-COX-CM.bin` (room t3642-3891), `OSRS-COX-CM2.bin` (t3444-3645) and
  `OSRS-COX-CM3.bin` (t2488-2700, t7010-7320), official trio Challenge Mode raids. CM and CM2 show every mystic's
  seqs, spotanims and projectiles but none of their hits land on the recording player; CM3 shows the hits and stat
  drains on the recording player but its npc lines are partly undecoded. Three solo normal-mode rooms in Grid Master
  sessions (called GM below; their damage is boosted, so no damage number comes from them):
  `replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster` (t15473-15523, chunks at rotation 0),
  `OSRS-Yama-3389-rev235-GridMaster` (t4647-4684, rotation 2) and `OSRS-Hespori-3282-rev234-GridMaster`
  (t6347-6387). `OSRS-COX-Solo.bin` has no Mystics room.
- How the recordings were found: an index query for npc ids 7604-7606 over every indexed recording (CM, CM2 and
  the three GM sessions), then a grep of every transcript for the mystics' npc lines (ids and names) for files
  newer than the index (CM3).
- Wiki: Skeletal_Mystic (oldid 15315352), Chambers_of_Xeric/Strategies "Skeletal Mystics".
- Cache: npc, seq, spotanim and loc defs; region 13138 map and collision.

## 1. Room

- Template: the 4x4 chunks from (3264, 5248) on plane 1 of region 13138 (`build_area` in every recording; CM, CM2
  and GM 3389 use them at rotation 2, GM 3285 at rotation 0). Transcript tiles are template tiles; at rotation 2 a
  2x2 object's recorded tile is its north-east tile, at rotation 0 its south-west tile.
- Entrance at the south: the solo entrant's first room tile is (3280, 5249) (GM 3285 t15475, GM 3389 t4652); the
  sim starts the player there.
- Exit sigil: loc 29741 "Mark of Power", 2x2, shape 10, south-west tile (3270, 5264) (GM 3285 t15473; the rotation-2
  rooms show (3271, 5265)), added on entry (5/5).
- After the last mystic: three 1x1 portals, loc 49996 on (3278, 5250), 49997 on (3284, 5266), 49998 on
  (3271, 5266) (the same tiles at rotation 0 and 2: GM 3285, GM 3389, CM, CM2), and an invisible non-blocking loc
  29733 over the sigil. They appeared 0, 0, 1, 1 and 3 ticks after the last mystic despawned (GM 3285, GM 3282,
  GM 3389, CM, CM2); the sim uses 1.
- The floor is a winding cavern with pillars; some passages are one tile wide, which a 2x2 mystic cannot enter.

## 2. Npcs

| | |
|---|---|
| Ids | 7604, 7605, 7606 (one def: size 2, model 21196, scale 232, cache combat level 0, op 2 Attack) |
| Seqs | stand 5483, walk 5479, melee 5487, cast 5528, block 5489, death 5491 (one framemap, 1291) |
| Count | wiki Strategies: 3 at raid scale 1-2, 4 at 3-5 ... 12 at 27+. The solo GM rooms held 3 (3/3); both trio CM rooms 4 |
| Stats, normal | 160 hp, attack 140, strength 140, defence 187, magic 140, ranged 1 (wiki, scaled for one maxed player) |
| Stats, CM | 240 hp, attack 210, strength 210, defence 280, magic 210, ranged 1 (wiki) |
| Bonuses | melee attack +85, strength +50, magic attack +40, magic damage +38; defence stab 155, slash 155, crush 75, magic 140, ranged light 115, standard 115, heavy 75 (wiki) |
| Attributes | undead, Xerician; poison and venom 0% resistance (wiki) |
| Regen | 1 stat level per 25 ticks (wiki, Mod Ash) - not modelled |

Spawn tiles (south-west): the add tiles of the solo room in GM 3285 (rotation 0): 7604 (3280, 5265) t15476, 7605
(3278, 5272) and 7606 (3285, 5271) t15479. Every recorded room placed them differently (GM 3389: (3278, 5262),
(3281, 5268), (3285, 5269) as south-west tiles; CM and CM2 differ again), and recorded mystics roam a tile or two
before they engage (GM 3389 t4653-4659); the sim uses the GM 3285 set and does not roam.

## 3. Attacks

- Attack speed 4 (wiki; 44 of 49 cast-to-cast gaps of one mystic in CM + CM2, the rest 5-9).
- Range 10 (wiki). Two magic attacks and a melee punch (wiki).
- Not aggressive (wiki infobox). In the solo rooms no mystic cast before the player attacked it (6/6), although
  several stood within 10 tiles in sight of the player (GM 3285 7604 at distance 8 from t15479). First cast after
  the player's first shot on it: 5, 6, 3 ticks (GM 3285 t15479 -> 15484, t15491 -> 15497, t15507 -> 15510); the sim
  engages a mystic when the player attacks or hits it and casts 5 ticks later.
- Fire Blast: seq 5528, spotanim 1322 (red glow, height 164) on the mystic, projectile 130, impact 131 on the target
  (height 124). Vulnerability: seq 5528, spotanim 1321 (purple glow), projectile 109, impact 110. A miss shows the
  splash 85 (height 124). 47 Fire Blasts and 23 Vulnerabilities in CM + CM2, 16 and 7 cast on the recording player
  in CM3: 30 of 93, the sim casts Vulnerability one time in three.
- Projectile: start cycle 30, heights 340 -> 124, angle 0, progress 96 (every recorded cast). End cycle = 46 + 10 x
  the distance from the mystic's 2x2 footprint to the target tile (nearest footprint tile, 1 = adjacent): 70/70
  casts in CM + CM2 (from the south-west tile alone: 44/70); GM 3285 t15484 (3281, 5265) to (3284, 5257): 126.
- The impact or the splash spotanim is sent at the cast with the end cycle as its delay, and the hitsplat lands
  floor(end cycle / 30) ticks after the cast (CM3 Fire Blast hits on the recording player: 9/9, end cycles 56-106;
  GM 7/7). The sim rolls the hit and reads the prayer at the cast, and sends the impact or the splash from it.
- A missed spell shows the splash and no hitsplat (CM3 9/9, GM 12/12).
- Sounds (synths to the target; CM3, 23/23 casts on the recording player; GM the same): Fire Blast 155 at the cast,
  then 156 on a hit or 227 on a miss with the end cycle as delay; Vulnerability 127, then 3012 or 227. No area
  sounds; CM and CM2, where the mystics never targeted the recording player, carry none of these.
- Protect from Magic halves the mystics' accuracy and damage (wiki Strategies "reduces the mystics' accuracy and
  damage by roughly 50%"): the sim halves the attack roll and the max under the prayer.
- Vulnerability on a hit (impact 110, synth 3012):
  - Challenge Mode: no hitsplat; the player's Defence drops by 7 on the cast tick (CM3 t2500 123 -> 116, t7157
    122 -> 115, base 99; 2/2). The sim rolls it like a spell, shows no splat and lowers the current Defence by 7.
  - Normal mode: a damaging hit with no drain (GM 3285 t15492 -> 8 on t15495, t15514 -> 7 on t15517, Defence
    unchanged; 2/2; the wiki's "a damaging form of Vulnerability"). The sim deals it like Fire Blast.
- Melee: seq 5487 (6 recorded in CM + CM2). The wiki: a mystic that can reach a target praying Protect
  from Magic walks in and melees it; one that cannot reach keeps casting. The sim does that: with Protect from
  Magic on, a mystic steps toward the player and punches (crush) once on a side tile; if its step fails it casts.
- Damage: the CM Fire Blast hits on the recording player, all praying Protect from Magic, were 3-18 (CM3, 9).
- Death seq 5491, despawn 5 ticks later (7/7 in CM + CM2; GM 3285 t15493 -> 15498).

## 4. Options and practice

- Challenge Mode (stats, max hits, Vulnerability drain), Mystics (3 / 2 / 1), Attacks, Vulnerability, Melee.
- Practice: back to the entrance, next cast Vulnerability, leave one mystic, wake every mystic.
- Presets: twisted bow and Tumeken's shadow, both with a salve amulet(ei) and Protect from Magic (wiki Strategies).

## 5. UNVERIFIED

- Max hits: magic 24 normal / 36 CM, melee the same. The CM value is twice the highest prayed hit (18, CM3), normal
  scales it by the magic level ratio 140 / 210. An official-world recording of an unprayed solo room (magic and a
  punch landing on the recorder) would settle both.
- The Vulnerability drain as a rule: a flat 7 or a share of the level (both recorded drains at Defence 122-123).
  A CM drain at another Defence level would settle it. The normal-mode / CM split rests on two hits each; the
  normal-mode ones are Grid Master rooms, so a game-mode rule there cannot be excluded.
- First cast 5 ticks after the player's first attack (recorded 3-6); the roaming before engaging is not modelled.
- Spawn tiles: one recorded set of three (the game varies them per raid); the portal delay (0-3 recorded).
- The melee punch's sounds (no punch landed on the recording player).
- Team scaling (more mystics, higher stats for a bigger party) is not modelled beyond the count option.
- Salve amulet(ei) bonus needs the mystics marked undead in the shared npc stats table (integrator).

## 6. Needs from the engine

- None blocking. A Challenge Mode Vulnerability is a rolled hit that never lands (its apply tick is out of reach),
  because a hit that lands with 0 damage always draws a 0 splat; an engine "no splat on a landed hit" flag would
  replace that.
- The mystics are undead (wiki): their shared npc stats row needs the undead flag for the salve amulet (integrator).
