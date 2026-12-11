# Yama, the Master of Pacts

Code: `src/content/yama/` (numbers in `data.ts`, tests in `yama.test.ts`). Sources:

- Recordings (Grid Master worlds: boss mechanics as live, player boosted), queried through the index, never played:
  - `replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster` (rq file 80, 8 normal kills, t4022-7495)
  - `replays/community/bosses/OSRS-Yama-800-rev234-GridMaster` (rq 664, 6 normal kills)
  - `replays/community/bosses/OSRS-Yama-3386-rev235-GridMaster` (rq 321, 10 normal kills, then Catalyst and Familiar contracts)
  - `replays/community/bosses/OSRS-Yama-799-rev234-GridMaster` (rq 252: Divine Severance t2362-2604, Bloodied Blows
    t2852-3076, Glyphic Attenuation t3397-3582, Forfeit Breath t3730-3927, Sensory Clouding t4607-4812, Shard
    Acquisition t4966-5172)
  - `replays/community/bosses/OSRS-Yama-3389-rev235-GridMaster` (rq 226, 10 Familiar Acquisition kills)
  - Official world, rev 243: `replays/bosses/yama/OSRS-Yama-Contracts-DivineSeverance-ForfeitBreath-SensoryClouding-BloodiedBlows-GlyphicAttenuation`
    ("the official contract recording": Divine Severance t95-820, Forfeit Breath t1080-1591, Sensory Clouding
    t1754-2363, Bloodied Blows t2608-3044, Glyphic Attenuation t3285-3965)
- Wiki: Yama (oldid 15414330) and Yama/Strategies (oldid 15424253), including its Contracts section.
- Cache: npc 14176 size 5, stand 12140 / walk 12141, stats 320/225/350/2500/210/250; Void Flare 14179 size 2, 140 hp;
  Judge of Yama 14180 size 3; meteor 14182 size 7; glyph locs 56335 (shadow) / 56336 (fire), 3x3, walkable.

## 0. Ids

Seqs: auto / snap 12144 (autos with delay 30), special 12145, melee 12146, portal 12147, stomp 12148, summon 12156,
despawn 12161; flares 12133-12136; player portal 12149, land 12152, stone hop 12196; Judge 69 / 9042. Spotanims:
ranged 3243 (on Yama) / 3244 (on you), magic 3246 / 3247, fire special 3253 + projectile 3254 + 3255 on you (sent
with the cast, delay 180), shadow special 3256 + 3257 + 3258 on you as it lands (absorbed too: 80 t4613, t4946, t5391,
t5863), meteor 3270 / 3272, stomp 3259 + projectile 3260 (cast + 2, end cycle 90, heights 10, slope 127, progress
150: 80 t5069, t5133) + 3261 on you, glyph immunity 3280 / 3281, waves 3265 / 3266, fire streak 3267, crash 3262 +
3252, flare blasts 3237 / 3238 (on you 3241 / 3242), Judge bomb 2855 / 1446 / 2856. Overhead lines: portal "Begone" /
"Enough." / "You bore me."; meteor "Colabi, infernus" / "Ven, estella infernus" / "Colabesur infernus" (10 recorded);
stomp "Ven, umbra eclipta" / "Umbra apprerendehe" / "Umbra, proriumpse". Yama's greetings as the fight starts are the
recorded lines.

## 1. Arena

Map square 6045, plane 0. Yama's SW tile (1501,10076) in every phase; you start at (1504,10086) and land after each
Judge on a random tile of x 1502..1504, y 10085..10087 (107 recorded returns, every tile 7-16 times). The floor
(`FLOOR_ROWS`) is the walkable collision of the square; the recorded waves cover it plus 35 tiles of the throne steps
(514). Glyphs (shape 10, rotation 2: 80 t4027): set A (1497,10084), (1507,10084), (1502,10072); set B (1495,10077),
(1509,10077) (every kill); A holds the element of the first special.

## 2. Attack cycle

- 2.1 P1: summon at T, glyphs at T+5, slots every 8 ticks from T+8 (every kill in 80 and 664). Slot 1 is a special,
  then 3 autos, then a special (contracts: 7 ticks, a special after 2 autos, 252 kills). The first auto is the
  element opposite the first special; after a special the autos are its element (fire = magic, shadow = ranged).
  Specials alternate. Verified against the recordings.
- 2.2 An auto glows on you (3244 / 3247) and hits 3 ticks later (478 recorded autos, all +3). Max 46 (contracts 53) [W]; blocked by prayer; melee hits the tick after
  its swing (80 t4293/4300/4307) and goes 6 through Protect from Melee (P3 22) [W]. P3 ranged / magic pierce 3 [W].
- 2.3 Melee stance: after a melee hit on him he walks to you; ranged / magic stance he stays [W]. Melee when you
  are in reach on a slot.
- 2.4 P3: slots every 7 from the landing + 6; slots 0 and 3 are shadow crashes, waves with slot 3, then a 10-slot
  cycle (crash, flares + auto, auto, crash, waves + auto, auto, crash + waves + auto, waves + auto, auto, auto). 80
  kill 1 (t4279-4405, the only kill past slot 13) has crashes after the 12144 on slots 0 / 3 / 7 / 10 / 13 (with the
  auto) / 17, waves on 3 / 11 / 13 / 14 and none on 17; kills 2-8 agree to slot 8. Past slot 18 UNVERIFIED. Autos
  alternate, starting with the element of the first special. In reach he melees and summons one shadow flare.
- 2.5 Phase ends: below 2/3 and 1/3 hp (contracts 3/4 and 1/2) [W]; the portal came 6-15 ticks after the
  threshold in 47 recorded phase ends: the sim flags it on a slot and portals on the next (8-15). 50% damage
  resistance in between [W].

## 3. Glyphs

Stand on a glyph's centre: absorbed the next tick (80 t4034 -> t4035), immunity 10 ticks (t4035 -> fades t4045; Glyphic
Attenuation 3 [W]) against that element's autos, specials, meteor / stomp and flare blasts. Fire: 2 / 6 / 9 / 12
damage by Yama's distance; shadow drains as much prayer [W] (x3 Glyphic), except 1 from 5 tiles out (49 shadow
glyphs in 43 duo kills: a fall of 1 in 24 of 33, never above 2 at that range; the one at 4 tiles fell 3, left). A used glyph stays used for the phase
(recordings); contracts respawn them after 20 ticks (UNVERIFIED time, [W] "faster").

## 4. Specials and hazards

- 4.1 P1 special: projectile et 180 = lands 6 ticks after the cast (82 specials; contracts et 150 = 5). No
  unprotected normal hit was recorded: max 60 UNVERIFIED (70 recorded in one contract). P2 Meteor Strike: npc at +2
  centred on you (gone 8 ticks later, 20 recorded), "prevents you from running" at +5 (80 t5104; the run lock is not
  simulated), damage at +6 by distance from its centre: kills within 1, 80 at 2, 40 at 3 [W] (recorded 56 at 2
  t4179, 36 at 3 t5105), then "set alight" and 11 burns of 1, 4 ticks apart, from +7 (80 t4180-4220, t5479-5519).
  Shadow Stomp: damage + 2-tick root at +5 (15 recorded), 60 max [W], prayer drain 10 UNVERIFIED.
- 4.2 Shadow waves: every floor tile's arrival in half ticks is linear (3265: 8 + (x-1490) + (y-10070); 3266:
  9 + (1513-x) + (y-10070); all 514 recorded delays of t4060 and t4195). Hit if you end the tick before its arrival on
  the tile (16 of 17 recorded hits; the arrival law is not settled by the duo recordings); 20 [W] (contracts 30
  UNVERIFIED). Waves and crashes turn protection prayers off ("You've been injured...", recorded); the 1-tick lock is
  UNVERIFIED.
- 4.3 Shadow crash: fireballs at cast + 2, + 5, + 8 on your tile (3 tiles out on a cardinal line, 2 on a diagonal),
  their shadows 3 ticks later (recorded shapes and delays, 80 t5213-5222). The tile you stand on at the END of the
  converge tick decides it, the splat comes the tick after (22 of 26 still on a shadow tile then were hit at + 1; 1
  of 32 who stepped off during that tick; files 80, 664, 321, 252). 20 [W]; contracts up to 34 (252 t3902, t5155).
  A Glyph of Shadow absorbs it (252 t5072).
- 4.4 Hazard before each special after the first, sent two slots ahead (all 36 wave / streak starts in 80 / 664;
  when the portal takes the next slot the hazard still comes, 2 / 1 ticks before it): a wave 10 ticks before a shadow special or the flare snap (80 t4060 -> t4070), a fire streak set 9 ticks
  before a fire one (t4093 -> t4102); P2 two waves at -10 and -6 from both sides (t4195 / t4199 -> t4205) or one
  streak set. Contracts at 7 ticks: -9 / -5 / -8 (the official contract recording). Streaks: 6-10 random rows (59
  recorded sets: 6 rows 7, 7 19, 8 22, 9 9, 10 2), each from a random edge, 3 ticks on the edge, then 1 tile, then 2
  a tick (80 t4093-4109). A streak hits you only if you stood still ("seared", recorded message, 15 dmg UNVERIFIED;
  contract hits 24 / 30 / 25 in 252).

## 5. Void flares

Summoned instead of the 1st or 2nd shadow special (2nd or 3rd when the phase opened with shadow) [W], once a phase,
2 ticks after a snap. Phase 1 takes either recorded pair, phase 2 the other (80 the first pair in P1 twice; the
official contract recording the second at t1162, t1836, t3367), one of each element. A snap flare explodes 26 ticks
after spawning (8 of 10 recorded); P3 pairs 25 (80 t4335) and share one element (6 of 6 pairs), P3 melee flares are
shadow and explode at 17 (28 of 28 shadow); all P3 flares spawn at half health [W]. A blast heals Yama the flare's
health left on its tick (80 t4098 heal 42) and hits you the tick after for 0.3 of that health + 0..2 (t4099 14; P3
heals 61 / 66 / 72 with hits 20 / 22 / 23; [W] 42-44 at full) - exact law UNVERIFIED.

## 6. Judge of Yama

The portal (slot), the teleport 6 ticks later to (1479,10077), the Judge at (1478,10098). The stones are hopped for
you on the recorded ticks (80 t4108-4122); the game needs a Jump click per stone. Until you stand on the last stone
(end of the tick before his attack) the Judge drops fire spells down the columns (visual here: they wait 2 ticks on
their spawn tile, then fall a tile a tick, 80 t4109 -> t4111); from then on bombs
on your tile (43 duo kills: his 3rd attack was a bomb 73 of 73 times with the player on the last stone or the
platform and spells 11 of 11 without; 1st and 2nd always spells; 4th on 337 of 337 bombs). At the recorded hops
that is spells on attacks 1-3, then a bomb every 5 ticks (attacks at land + 1, 5, 9, 13, 18, 23 ...: 80
t4109-4146), landing 4 ticks later (20 UNVERIFIED max). Cavern shake 5-7 on its 5th and 13th attack [W], the splat 2
ticks after the attack (80 t4126 shake -> 6 at t4128). 400 hp, prays ranged and your last style (melee first), you
always hit its max [W]. Its death returns you to the arena 9 ticks later and Yama to his tile (t4150 -> t4159).

## 7. Contracts

Setup: Yama opens the setup screen directly (no chooser). Its Contract option holds Normal (the default) and
each contract; a value no longer listed runs Normal. Replays from the old chooser carry `fight: 'Normal'` /
`'Contract'` and still read as recorded (`readOptions` in `fight.ts`).

Every contract [W Strategies]: levels 400 / 402 / 247 / 275 / 241, max 53, 7-tick slots, a special after every 2
autos, specials land in 5, thresholds 3/4 and 1/2, Judge bombs every 3 ticks, two each (your tile and your last tile
UNVERIFIED), P3 extra waves on slot 1 (252 kills). A contract's 20-tick flares come one at a time with no cast, round
(1495,10081), (1507,10073), (1510,10081), (1498,10073), fuse 25, and each restarts the count of autos before the next
special (official contract recording t108-308: flare t108, autos t112 / t119, special t126). Their clock offset
differs per fight (252 P1 +7, the official recording +11): the sim uses 252's. Then:

| Contract | Simulated |
|---|---|
| Forfeit Breath | a 100 breath meter (boss bar): -1 every 4 ticks, -1 per damage; 0 kills you. The game drains run energy (no engine call yet). Hazards one phase ahead: P1 two waves (-9 / -5), P2 three (-9 / -5 / -1, sides alternating; official recording t1260/1264/1268 -> t1269, t1302/1306/1310 -> t1311). |
| Glyphic Attenuation | 2875 hp, +666 defence except crush 80 (P3 108), glyphs 3 ticks, 3x glyph penalty. Prayer-bonus effects not simulated. |
| Sensory Clouding | always melee stance, autos up to 26 through prayer (UNVERIFIED), lethal flares, attack range -5 (UNVERIFIED for "halved"). |
| Divine Severance | protection prayers forced off 2 ticks after activation, autos fully blocked, flares (81 hp) every 20 ticks (252 t2362 kill: P1 at 7 and 27, P2 10 and 30, P3 20, 40, 60), lethal flares. |
| Bloodied Blows | 3000 hp, 4 flares (two at half health); Yama's Wretched Strength min hit = (1 - his hp share) x max (UNVERIFIED reading); yours not simulated. |
| Acquisition (Catalyst / Worm / Shard / Oathplate / Harmony) | 4 flares, a one-set crash after each auto in P1 / P2 (252 t4966 kill: crash 4 ticks after each auto), 5 crash sets in P3. Halved healing and the Oathplate shadow pools not simulated. |
| Familiar Acquisition | flares (81 hp) every 20 ticks, autos up to 8 through prayer (226: 11 prayed magic hits, 5-8), consumables refused (message wording UNVERIFIED). Hazards one phase ahead as Forfeit Breath. |

## 8. Solo

The game's fight is duo-focused; the sim is solo: Yama targets you only and the Judge's west pocket is yours.
