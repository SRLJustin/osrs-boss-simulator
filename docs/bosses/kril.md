# K'ril Tsutsaroth

Zamorak's Fortress, God Wars Dungeon. Code: `src/content/kril/` (`data.ts` numbers, `fight.ts`, `kril.test.ts`).
Sources: cache dumps of `DEFAULT_CACHE_ID` (npc, seq, spotanim and map configs), the game's own config names for those
ids, the OSRS wiki as fetched 2026-12-10 (K'ril_Tsutsaroth oldid 15428021, K'ril_Tsutsaroth/Strategies 15426948,
Tstanon_Karlak 15298479, Zakl'n_Gritch 15298478, Balfrug_Kreeyath 15430264, Flinching 15259611), map collision of
region 11603 plane 2. **No recording covers him**, so every timing below is the wiki's or the cache's, and what neither
gives is marked UNVERIFIED. Tagged `Unfinished` until the UNVERIFIED list below is closed by a recording.

## 1. Arena

- Region 11603 (45 << 8 | 83), plane 2. Walkable floor x 2918..2936, y 5318..5331 (19 x 14). The door is the gap in the
  north wall at x 2925 (y 5332); the Zamorak altar (loc 26363, 4x4, "Pray") stands at (2937, 5323) in the east wall.
  The test's collision is this box.
- Starts: Door (2925, 5331), the tile inside the door; South-east corner (2936, 5318), beside the altar, where the wiki's
  attackers wait for the respawn (Strategies "Attacker").
- Spawns (SW tiles): K'ril (2925, 5322), Tstanon (2932, 5328), Zakl'n (2919, 5327), Balfrug (2921, 5319), all facing
  south. UNVERIFIED: these are the wiki's map pins (K'ril (2925, 5324), Tstanon (2932, 5330), Zakl'n (2919, 5329),
  Balfrug (2921, 5321)) moved 2 tiles south. The calibration: Kree'arra's four wiki pins ((2832, 5304), (2833, 5299),
  (2840, 5305), (2828, 5301)) are each exactly 2 tiles north of her room's recorded spawns (docs/bosses/kree-arra.md);
  taken unmoved, Tstanon's 3x3 would reach into the north wall.

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| K'ril Tsutsaroth | 3129 | 5 | 650 | 255 | 340 / 300 / 270 / 1 / 200 | 6 | 46 slash, 10..30 magic, 35..49 smash |
| Tstanon Karlak | 3130 | 3 | 145 | 142 | 124 / 118 / 125 / 50 / 50 | 5 | 15 crush |
| Zakl'n Gritch | 3131 | 2 | 142 | 150 | 83 / 76 / 127 / 150 / 50 | 5 | 21 ranged |
| Balfrug Kreeyath | 3132 | 3 | 151 | 161 | 115 / 60 / 153 / 1 / 150 | 5 | 16 magic |

K'ril's bonuses: attack +160 melee, +0 magic, +0 ranged, strength +31; defence +70 stab, +80 slash / crush, +80 magic,
+80 ranged (all three classes). Bodyguards: no melee or ranged defence; magic defence Tstanon -5, Zakl'n -5, Balfrug +10;
Zakl'n +20 ranged attack. Not modelled here (the integrator's `npcstats.ts` rows): K'ril is poison and venom immune, and
all four are demons with a 30% (K'ril) / 40% (Tstanon, Zakl'n) / 25% (Balfrug) water weakness.

Seqs [cache]: K'ril stand 6935, walk 4070, melee 6948, magic slam 6950 (160 cycles), defend 6947, death 6949 (180 cycles).
Bodyguards: stand 66 and walk 63 (each npc's own), defend 65, death 67 (173 cycles before a held last frame), attack
Tstanon 64, Zakl'n 7077, Balfrug 4630 - all on the stand seq's framemap 1078. Spotanims: 1191 the slam on K'ril (its seq
6951 is 160 cycles, like 6950), 1225 the slam's projectile, 1224 its impact, 1222 / 1223 Zakl'n's throw and snowball,
1226 / 1227 Balfrug's cast and fireball. UNVERIFIED: which attack seq each bodyguard plays, 1224 as the impact on the
player, and every spotanim / projectile height.

Boss select: lobby npc 3129, standing extent radius 396, top 593 (stand seq 6935); showcase seqs 6948 (melee) and 6950
(magic slam).

## 3. Attacks

- K'ril attacks every 6 ticks, only from melee range (his magic too, Strategies "General strategy"): 1/3 magic, 2/3
  melee [W Strategies "Attack Styles"; Mod Ash 7 Apr 2020: "more like a 2/3"]. Melee is slash up to 46 and lands on the
  attack tick. Magic is 10..30 once it hits [Mod Ash 24 Oct 2018] and is a projectile: launch cycle 41, end 46 + 5 per
  tile, the hit and its prayer read on the tick that cycle falls in (2 ticks at one tile). UNVERIFIED: the flight
  numbers (no recording). He cannot attack with the player under him; out of reach he walks to the player.
- Prayer smash [W Strategies "Prayer Smash"]: while his target prays Protect from Melee, 1 in 9 of his melee attacks is
  the smash: he yells "YARRRRRRR!", hits 35..49 uniformly through the prayer [Mod Ash 7 Apr 2020] and drains half the
  current prayer points, rounded down (a quarter with a Spectral spirit shield). Without Protect from Melee it never
  happens (the "Yarr No More" combat achievement). UNVERIFIED: the smash's seq (6948 here) and the tick of the drain
  (with the hit, here).
- Bodyguards attack every 5 ticks; Tstanon from melee range, Zakl'n and Balfrug from up to 16 tiles with line of sight
  (UNVERIFIED: the wiki gives no range). Balfrug's damage is dealt on his attack tick, before his fireball arrives
  [W Balfrug_Kreeyath]; Zakl'n's lands after the snowball's flight (same UNVERIFIED flight as the slam). They stack (the
  wiki stacks Tstanon on Zakl'n for Blood Barrage), so they do not block each other. One player: they always target you.
  First attacks of all four are on tick 0 once in range (UNVERIFIED).
- Flinching [W Flinching]: a hit on K'ril while he is out of combat delays his next attack to at least hit + 3 (half his
  speed); he is in combat for 8 ticks after he last attacked or was delayed.

## 4. Death

K'ril's death seq is 6 ticks, the bodyguards' 6 (cache lengths at 30 cycles per tick); each is removed then.
UNVERIFIED: the recorded Kree'arra is removed 4 ticks after a longer seq, so seq length is not the rule. Killing K'ril
wins the run with bodyguards still alive.

## 5. Options and practice

Start (Door / South-east corner), Bodyguards (on). Practice: "Back to the start", the actions "Heal K'ril Tsutsaroth"
and "Prayer smash on his next attack" (forced whatever the roll or the prayer).

## 6. Setups

Wiki Strategies solo setups, first item per slot that fits (off task: no slayer helmet): Osmumten's fang with Torva helm,
Masori (f), avernic defender and Protect from Melee (the Emberlight is the wiki's first pick; the fang stands in, demonbane
is not modelled); Tumeken's shadow with ancestral and Protect from Missiles; twisted bow with Masori (f) and Protect from
Melee. Items with no effect here (teleports, antidotes) are one more anglerfish. Unit tests carry only the hand item rows,
so the kill tests use whip / Sanguinesti staff for weapons without one.

## 7. UNVERIFIED

1. Spawn tiles (wiki pins moved 2 south, section 1) and the facing.
2. Projectile flight of the slam and Zakl'n's snowball (launch 41, end 46 + 5 per tile), all heights, 1224 as the impact.
3. The bodyguards' attack seqs (64 / 7077 / 4630) and the smash's seq.
4. Zakl'n's and Balfrug's attack range (16) and every first-attack tick.
5. Despawn ticks after death (6 / 6).

## 8. Needs from the engine

- Player poison: his melee poisons from 16, even through Protect from Melee [W Strategies]. The encounter API has no
  way to poison the player, so it is not modelled (an antidote in the setups does nothing).
- Npc stat rows (shared `npcstats.ts`): poison / venom immunity for K'ril, demon attribute and water weakness for all four.
