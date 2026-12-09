# Sandbox (free practice)

A practice fight of the player's own: a combat dummy or a lineup of Fight Caves / Inferno monsters on the Fight
Caves floor, attacking the player (Versus) or each other (Free for all). Code: `src/content/sandbox/`; the export
is `sandboxEncounter`, its lobby npc is the combat dummy (npc 2668, size 1).

Tags: [CACHE] cache dump (cache 2746), [DOC] another page in this folder, [W] OSRS wiki, UNVERIFIED = no source
confirms it.

## 1. Options (setup screen)

| Option | Values | Meaning |
|---|---|---|
| Monster | Combat dummy (default), Yt-HurKot, Jal-Xil, Jal-Zek, TzTok-Jad, Mixed | What stands on the floor; Mixed cycles Yt-HurKot, Jal-Xil, Jal-Zek, Jad |
| Count | 1 2 3 4 6 8 | Monsters at the start; the Practice menu's "Add a monster" adds more up to 8 |
| Hitpoints | Default, 100, 500, 1000, 10000 | Each monster's hitpoints (the boss-bar pool stays the full amount) |
| Mode | Versus, Free for all | Versus: every monster targets the player. Free for all: each targets the nearest other monster |
| Monsters may attack you | on | Free for all only: the player counts as a candidate target |
| Monsters attack | on | Off: they stand and take hits |

Practice menu: Start (player back to the start tile), Add a monster, Heal the monsters.
The run is won when every monster of the lineup is dead; lost when the player dies (Invincible, on by default,
resets instead).

## 2. Numbers

Arena: Fight Caves, region 9551 [DOC jad.md 8]; the player starts on (2396, 5083) [DOC jad.md 8]. Monsters stand on
the free walkable anchor nearest (2398, 5090), at least 4 tiles from the player and with a tile between each other.

Monsters. Levels, hitpoints and sizes are [CACHE]; the rest per row.

| Monster | npc | size | hp | Attacks (max hit) | Speed | First attack | Source |
|---|---|---|---|---|---|---|---|
| Combat dummy | 2668 | 1 | 1000 | none | - | - | [CACHE] hp 1000, other levels 1; no stand or walk seq; defence bonuses 0 UNVERIFIED |
| Yt-HurKot (Fight Caves) | 3128 | 1 | 60 | melee crush 14 | 4 | +2 | [DOC jad.md 6.3] |
| Jal-Xil | 7702 | 3 | 125 | ranged 46, melee 19 | 4 | +4 | [DOC zuk.md 6.3], [W Jal-Xil] |
| Jal-Zek | 7703 | 4 | 220 | magic 70, melee 52 | 4 | +4 | [DOC zuk.md 6.3], [W Jal-Zek] |
| TzTok-Jad | 3127 | 5 | 250 | melee 97, ranged 97, magic 95 | 8 (4 after a melee) | +4 | [DOC jad.md 3, 5] |

"First attack" counts from the end of the 3-tick countdown (`COUNTDOWN_TICKS`, UNVERIFIED: a short get-ready beat;
monsters neither move nor act until it ends).

Hit timing, per attack tick T (the attack seq starts on T):
- Melee: the hitsplat on T [DOC jad.md 3.1].
- Jad ranged: prayer read on T+3, splat on T+5. Jad magic: prayer read on T+3, splat on T+3+floor((2+8d)/30)
  [DOC jad.md 3.1].
- Jal-Xil / Jal-Zek: projectile 1377 / 1376 from T, splat on T+floor((30+5d)/30), prayer read on T. Timing
  UNVERIFIED [DOC zuk.md 6.3].

Choice of attack: a monster uses a melee attack when it can reach (Jal-Xil also diagonally [W]) and otherwise
whichever ranged / magic attack it has within 15 tiles with line of sight, else it walks. Jad melees about a third
of the time when it could (UNVERIFIED, [DOC jad.md 5] has the same open point); the others melee whenever in reach.
Magic vs ranged for Jad is 50/50 [DOC jad.md 5].

Free for all: a monster's hit on another monster is rolled with the OSRS max-roll formula (attacker's bonus 0, the
defender's defence bonus of the style, level 9 + 64 base) and a uniform 0..max damage. UNVERIFIED: how the game
rolls npc-on-npc attacks is not documented in the sources used.

Deaths: the death seq plays on the death tick and the npc despawns 4 ticks later [DOC jad.md 6.3].

## 3. What is not here

- No arena choice (Fight Caves only), no per-monster stat editor, no teams, no boulders, no host boss with its own
  mechanics, no monster-specific specials (Jad's healers, Zuk's phases): each monster is its plain version.
- Jal-Zek has no block seq; the combat dummy has no animations.
- The Jad overlays (tick counters) are not drawn; the engine's prayer helper draws from the queued hits.
