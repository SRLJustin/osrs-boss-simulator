# Commander Zilyana

Saradomin's Encampment, God Wars Dungeon. Code: `src/content/zilyana/` (`data.ts` numbers, `fight.ts`, `zilyana.test.ts`).
Sources: cache dumps (npc defs, seq lengths, spotanim seqs, region 11602 map), the OSRS wiki as fetched 2026-12-10
(Commander_Zilyana oldid 15410458, Commander_Zilyana/Strategies 15384275, Starlight 15298454, Growler 15298447,
Bree 15298452, Flinching 15259611), seq and spotanim names from the game's gameval tables.
**No recording covers her**, so every timing below is the wiki's or the cache's, and what neither gives is marked
UNVERIFIED. The encounter is tagged Unfinished until a recording checks the list in section 7.

## 1. Arena

- Region 11602 (45 << 8 | 82), plane 0. Walkable floor x 2889..2907, y 5258..5275 (19 x 18) from the map's collision.
  The Saradomin altar (loc 26364, 4x4) fills the west wall at (2885..2888, 5267..5270); the entrance is the east
  doorway (loc 26504) at (2908, 5265). The test's collision is this box.
- Starts: Door (2907, 5265), the tile inside the doorway; North-east (2907, 5272), tile 1 of the wiki Strategies page's
  Bow of Faerdhinen kiting markers (region local (27, 24)).
- Spawns (SW tiles): Zilyana (2897, 5269), the 2x2 the same marker export paints black (region local (17..18, 21..22)).
  Starlight (2894, 5266), Growler (2899, 5262), Bree (2893, 5271). UNVERIFIED: all four tiles and their facing.

## 2. Npcs

| Npc | id | size | level | hp | att / str / def / rng / mag | speed | max hit |
|---|---|---|---|---|---|---|---|
| Commander Zilyana | 2205 | 2 | 596 | 255 | 280 / 196 / 300 / 250 / 300 | 2 | 27 crush, 20 magic |
| Starlight | 2206 | 2 | 149 | 160 | 120 / 125 / 120 / 1 / 125 | 5 | 15 crush |
| Growler | 2207 | 3 | 139 | 146 | 100 / 101 / 120 / 1 / 150 | 5 | 16 magic |
| Bree | 2208 | 2 | 146 | 162 | 110 / 80 / 130 / 150 / 80 | 5 | 16 ranged |

Zilyana's bonuses [W]: +195 melee attack, +20 strength, +200 magic attack; defence +100 stab / slash / crush / magic,
ranged +100 light, +100 standard, +75 heavy (lowered 29 May 2024). Poison and venom immune (not modelled here: the
engine reads that from `NPC_STATS`, which has no row for her yet). The bodyguards' rows are their wiki infoboxes; the
wiki lists Growler and Bree with +0 magic / ranged attack, used as is.

Seqs [CACHE]: Zilyana stand 6966, walk 6965, melee 6967 (85 cycles), magic 6970 (270 cycles, frame sounds 3883),
defend 6969, death 6968 (445 cycles). Starlight stand 6374, walk 6373, attack 6376, defend 6375, death 6377 (472).
Growler stand 7032, walk 7033, magic 7037, defend 7035, death 7034 (394); its melee seq 7036 is unused (the wiki lists
magic only). Bree stand 4311, walk 4310, ranged 7026, defend 7027, death 7028 (492).
Spotanims [CACHE names]: 1196 her magic cast (seq 6971), 1221 the light strike (seq 7075), 1182 Growler's cast,
1183 his bolt, 1184 its impact (unused), 1185 Bree's launch, 1190 his arrow.

Boss select: lobby npc 2205, size 2; posed stand extent radius 137, top 260 (`standingExtent`, stand seq only).
Showcase seqs 6967 (melee) and 6970 (magic), both on her own framemap 1574.

## 3. Attacks

- Zilyana attacks every 2 ticks [W infobox, Strategies], only from melee range, both styles [W: "She will only use her
  magic attacks at melee distance"]. Melee is crush up to 27 and lands on the attack tick. Magic rolls 10..20 once it
  hits [W: minimum hit 10; Strategies "10-20"], blocked by Protect from Magic. She cannot attack with the player under
  her and walks after the player otherwise (kiting: she walks, the player runs).
- UNVERIFIED: the magic share (1 in 3 here), its hit one tick after the cast, where 1196 / 1221 are drawn (her / the
  player, from their names) and the strike's 20-cycle delay.
- Bodyguards attack every 5 ticks [W]: Starlight melee (crush), Growler magic, Bree ranged, each always at the player.
  Growler and Bree shoot from up to 16 tiles with line of sight (UNVERIFIED, as for Graardor's sergeants). Their
  projectiles use Graardor's model: launch cycle 41, end 46 + 5 per tile, the hit and its prayer read on the tick that
  cycle falls in (UNVERIFIED, no recording; heights 43 -> 31 and cast height 92 assumed).
- Flinching [W Flinching]: a hit on her while out of combat delays her next attack to at least hit + 1 (half her speed);
  she stays in combat 8 ticks after she last attacked or was delayed.
- Npcs do not block each other here: Starlight moves randomly while under Zilyana [W Starlight], so they share tiles.

## 4. Death

Each npc is removed when its death seq ends (cache lengths at 30 cycles a tick, rounded up): Zilyana 15 ticks,
Starlight 16, Growler 14, Bree 17. UNVERIFIED against a recording. Killing Zilyana wins the run with bodyguards alive.

## 5. Options and practice

Start (Door / North-east), Bodyguards (on). Practice: "Back to the start", the actions "Heal Commander Zilyana" and
"Magic on her next attack".

## 6. Setups

Wiki Strategies setups, first item per slot (off task: no slayer helmet): Bow of Faerdhinen with crystal armour and
Protect from Magic (the usual kiting setup), Tumeken's shadow with ancestral, imbued Saradomin cape and Protect from
Missiles. Items with no effect here (teleports, keys, bones to peaches) are one more anglerfish. The kill tests swap in
whip / Sanguinesti staff where the unit item table lacks the weapon's row.

## 7. UNVERIFIED and not modelled

- Every spawn tile and facing; the share of magic attacks; the magic hit delay and its graphics; all projectile cycles
  and heights; the bodyguards' attack range; first attack on tick 0; despawn ticks.
- Not modelled: Starlight's random movement under Zilyana (can move 2 tiles a tick); bodyguard aggression rules in
  teams (one player here); bodyguard respawns.

## 8. Needs from the engine

None for this version: the fight uses `queueHit` (with `minHit`), `projectile`, `spotAnim`, `stepToward` and the
controllers as Graardor does.
