# Skeletal Mystics (Chambers of Xeric)

A combat room of the Chambers of Xeric: skeleton mages in a sacrificial chamber whose sigil blocks the way on. The
sim builds the normal-mode solo room (3 mystics) with a Challenge Mode stats option. Code: `src/content/skeletal-mystics/`.

Sources:
- Recordings: `replays/bosses/cox/OSRS-COX-CM.bin` (room t3642-3891), `OSRS-COX-CM2.bin` (t3444-3645) and
  `OSRS-COX-CM3.bin` (t2488-2700, t7010-7320), all official trio Challenge Mode raids. CM and CM2 show every mystic's
  seqs, spotanims and projectiles but none of their hits land on the recording player; CM3 shows the hits and stat
  drains on the recording player but its npc lines are partly undecoded. `OSRS-COX-Solo.bin` and the two community
  raids have no Mystics room, so no number here is from a solo or normal-mode room.
- Wiki: Skeletal_Mystic (oldid 15315352), Chambers_of_Xeric/Strategies "Skeletal Mystics".
- Cache: npc, seq, spotanim and loc defs; region 13138 map and collision.

## 1. Room

- Template: the 4x4 chunks from (3264, 5248) on plane 1 of region 13138 (CM t3621 and CM2 `build_area`; the instance
  uses them at rotation 2). Transcript tiles are template tiles, so the sim uses them directly.
- Entrance at the south: the recording player's first room tiles were (3280, 5248) then (3280, 5250) (CM t3644-3645);
  the sim starts the player on (3280, 5250).
- Exit sigil: loc 29741 "Mark of Power", 2x2, shape 10, on (3271, 5265), added on entry (2/2).
- After the last mystic: three portals, loc 49996 on (3278, 5250), 49997 on (3284, 5266), 49998 on (3271, 5266),
  and an invisible non-blocking loc 29733 over the sigil tile (2/2). They appeared 1 tick after the last mystic
  despawned in CM (t3890 -> t3891) and 3 ticks after in CM2 (t3642 -> t3645); the sim uses 1.
- The floor is a winding cavern with pillars; some passages are one tile wide, which a 2x2 mystic cannot enter.

## 2. Npcs

| | |
|---|---|
| Ids | 7604, 7605, 7606 (one def: size 2, model 21196, scale 232, cache combat level 0, op 2 Attack) |
| Seqs | stand 5483, walk 5479, melee 5487, cast 5528, block 5489, death 5491 (one framemap, 1291) |
| Count | wiki Strategies: 3 at raid scale 1-2, 4 at 3-5 ... 12 at 27+. Both trio CM rooms held 4 (7604, 7605 twice, 7606) |
| Stats, normal | 160 hp, attack 140, strength 140, defence 187, magic 140, ranged 1 (wiki, scaled for one maxed player) |
| Stats, CM | 240 hp, attack 210, strength 210, defence 280, magic 210, ranged 1 (wiki) |
| Bonuses | melee attack +85, strength +50, magic attack +40, magic damage +38; defence stab 155, slash 155, crush 75, magic 140, ranged light 115, standard 115, heavy 75 (wiki) |
| Attributes | undead, Xerician; poison and venom 0% resistance (wiki) |
| Regen | 1 stat level per 25 ticks (wiki, Mod Ash) - not modelled |

Solo spawn tiles: the tiles where each id was first seen in CM - 7604 (3276, 5259) t3642, 7605 (3273, 5264) t3644,
7606 (3284, 5270) t3687. The room's chunks sit at rotation 2 in the instance, so a recorded 2x2 tile is the
north-east tile of the footprint: the sim's south-west tiles are those minus one on each axis, (3275, 5258),
(3272, 5263), (3283, 5269) (the flight rule in 3 fits 70/70 that way, 8/70 with the recorded tile as south-west).
All mystics were created with the room (one creationcycle), so their true spawn tiles are not in the recordings.

## 3. Attacks

- Attack speed 4 (wiki; 44 of 49 cast-to-cast gaps of one mystic in CM + CM2, the rest 5-9).
- Range 10 (wiki). Two magic attacks and a melee punch (wiki).
- Fire Blast: seq 5528, spotanim 1322 (red glow, height 164) on the mystic, projectile 130, impact 131 on the target
  (height 124). Vulnerability: seq 5528, spotanim 1321 (purple glow), projectile 109, impact 110. A miss shows the
  splash 85 (height 124). 47 Fire Blasts and 23 Vulnerabilities in CM + CM2, 16 and 7 cast on the recording player
  in CM3: 30 of 93, the sim casts Vulnerability one time in three.
- Projectile: start cycle 30, heights 340 -> 124, angle 0, progress 96 (every recorded cast). End cycle = 46 + 10 x
  the distance from the mystic's 2x2 footprint to the target tile (nearest footprint tile, 1 = adjacent): 70/70
  casts in CM + CM2 (from the south-west tile alone: 44/70).
- The impact or the splash spotanim is sent at the cast with the end cycle as its delay, and the hitsplat lands
  floor(end cycle / 30) ticks after the cast (CM3 Fire Blast hits on the recording player: 9/9, end cycles 56-106).
  The sim rolls the hit and reads the prayer at the cast, and sends the impact or the splash from that roll.
- Sounds (synths to the target; CM3, 23/23 casts on the recording player): Fire Blast 155 at the cast, then 156 on a
  hit or 227 on a miss with the end cycle as delay; Vulnerability 127, then 3012 or 227. No area sounds; CM and CM2,
  where the mystics never targeted the recording player, carry none of these.
- Melee: seq 5487 (6 recorded in CM + CM2). The wiki: a mystic that can reach a target praying Protect
  from Magic walks in and melees it; one that cannot reach keeps casting. The sim does that: with Protect from
  Magic on, a mystic steps toward the player and punches (crush) once on a side tile; if its step fails it casts.
- Damage: the CM Fire Blast hits on the recording player while praying Protect from Magic were 3-18 (CM3). The wiki
  says the prayer cuts accuracy and damage by about half. Vulnerability: the 2 that hit the recording player (CM3
  t2500, t7157, praying Protect from Magic; impact 110 and synth 3012) showed no hitsplat and lowered Defence by 7 on
  the cast tick (123 -> 116, 122 -> 115); 3 more prayed ones missed (splash 85, synth 227). A magic miss shows no
  hitsplat (CM3, 9/9).
- Death seq 5491, despawn 5 ticks later (7/7).
- Aggression: the wiki infobox says not aggressive, yet recorded mystics attacked players who had not hit them.
  The sim engages a mystic when the player is within 10 tiles in its line of sight, or attacks or hits it.

## 4. Options and practice

- Challenge Mode (stats and max hits), Mystics (3 / 2 / 1), Attacks, Vulnerability, Melee.
- Practice: back to the entrance, next cast Vulnerability, leave one mystic.
- Presets: twisted bow and Tumeken's shadow, both with a salve amulet(ei) and Protect from Magic (wiki Strategies).

## 5. UNVERIFIED

- Max hits: magic 24 normal / 36 CM, melee the same; the CM value is twice the highest prayed hit seen (18), normal
  scales it by the magic level ratio 140 / 210. No melee hit is recorded.
- Protect from Magic: modelled as the prayed max = half the max, with full accuracy (the wiki also lowers accuracy).
- Vulnerability's damage (none seen on a prayed player, 2/2) and its unprayed effect; it is a plain magic hit here.
- The Defence drain of Vulnerability is not applied (see below); its size (7 in 2/2 at Defence 122-123) as a rule.
- Spawn tiles (first-seen tiles), first attack 2 ticks after engaging, the aggression rule, the portal delay.
- The melee punch's sounds (no punch landed on the recording player).
- Team scaling (more mystics, higher stats for a bigger party) is not modelled beyond the count option.
- Salve amulet(ei) bonus needs the mystics marked undead in the shared npc stats table (integrator).

## 6. Needs from the engine

- A player stat drain (Vulnerability lowers Defence by 7 on the cast tick).
- No hitsplat on an npc magic miss (the engine shows a 0 block splat; the game shows only the splash).
- Prayer that lowers an npc's accuracy as well as its damage (the wiki's "roughly 50%" for both).
