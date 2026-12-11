# Hespori

The Hespori patch in the cave under the Farming Guild's west wing. Code: `src/content/hespori/` (`data.ts` numbers,
`fight.ts`, `hespori.test.ts`). One fight from the wake (the player trying to harvest the grown plant) to the kill;
planting, growth and the seed harvest are out of scope.

Sources:
- [OFF] `replays/bosses/OSRS-Hespori.bin`: official world, 1 kill, wake at t20, death t111, a scythe and blisterwood
  stakes from (1247, 10085).
- [GM] `replays/community/bosses/OSRS-Hespori-3282-rev234-GridMaster.bin`: 14 kills on a Grid Master world from
  (1246, 10085) with a blowpipe; the player is boosted (kills in 43..61 ticks), so kill length and damage dealt are not
  comparable; Hespori's attacks, timings and the flowers match [OFF] wherever both show them.
- [TP] `replays/community/quests/OSRS-TwilightsPromise-1695-rev226.bin` (1 kill, 26 attacks, entangle at +87) and
  [CT] `replays/community/quests/OSRS-Contact-101-rev227-LeaguesV.bin` (1 kill, 11 attacks): attack seqs and
  projectiles only (their decodes give the spotanims other numbers: 1964 / 1965 / 1967 for 1639 / 1640 / 1642).
- The wiki: Hespori (oldid 15403580: infobox, Mechanics, Combat Achievements, Changes), Hespori/Strategies (15359177).
- The cache: npc defs 8583 / 8584 / 8585, their seqs, spotanims 1639..1643, region 5021.

Ticks below are counted from the wake (the tick the npc spawns), "+N".

## 1. Room

- Region 5021 (19 << 8 | 157), plane 0, a cave about 13 x 13 (x 1241..1253, y 10081..10093) round the 3x3 patch at
  (1246, 10086) [cache collision]. Instance tiles are these template coords in both recordings.
- On the wake the patch loc (34630, shape 10) is replaced by 26209 (an invisible blocker) and the exit 34436 is added
  at (1242, 10081) shape 9 rotation 1 [OFF t20]; when the npc is removed 34437 (the dead plant) takes the patch tile
  [OFF t115, GM].
- Player start: (1247, 10085), the tile south of the patch's middle [OFF t20].
- Wake message "The Hespori doesn't take kindly to your attempt to harvest it." [OFF t20, GM 14 of 14].

## 2. Npcs

| Npc | Id | Size | Stand | Notes |
|---|---|---|---|---|
| Hespori | 8583 | 3 | 8222 (walk 8222) | combat 284; hp 300, att 1, str 1, def 120, ranged 150, magic 126 [cache = wiki] |
| Flower (open) | 8584 | 1 | 8227 | hp 10, def 0; Attack op [cache] |
| Flower (closed) | 8585 | 1 | 8230 | no ops [cache] |

- Hespori bonuses [wiki infobox]: +150 ranged and +150 magic attack; defence stab +60, slash +20, crush +60, magic
  +80, ranged +80. Immune to poison, venom, cannons and freezes; 100% fire weakness (the shared npc stats table
  carries immunities and weaknesses).
- Seqs [cache, OFF, GM]: 8221 wake, 8224 ranged, 8223 magic and the entangle cast, 8225 death; flowers 8229 open,
  8228 close. All Hespori seqs share frame map 1846, the flowers' 1865 [cache].
- Flowers stand on (1243, 10083), (1251, 10083), (1243, 10091), (1251, 10091) in every kill [OFF, GM].

## 3. Hespori's attacks

- Speed 6 [wiki; OFF 14 of 14 gaps, GM 108 of 108]; the first attack at +3 [OFF, GM 15 of 15]. It never moves and
  attacks whatever the flowers do.
- Ranged or magic is a coin flip: 67 ranged, 67 magic over 15 kills; the next attack repeats the last 62 of 119 times.
- Ranged: seq 8224, two spore projectiles 1639 (launch 30 / land 60 and 55 / 85, heights 98 -> 58, slope 8, progress
  64), both hits 2 ticks after the attack [OFF, GM every ranged attack]. Max 8 each, 2 each through Protect from
  Missiles [wiki]; recorded up to 7. No server sound.
- Magic: seq 8223, the wave 1640 (launch 90, land 120, heights 340 -> 158, slope 8, progress 64), the impact 1641 sent
  on the player at the cast with delay 120 and sound 4063 delay 120 (67 of 67), the hit 4 ticks later. Max 14, 3
  through Protect from Magic [wiki]; recorded up to 14.
- Every hit Hespori takes plays 4060, blocked ones too [GM 476].
- Every recorded attack was at a player beside the patch (distance 1): the flight times at other distances are
  UNVERIFIED (kept fixed).
- Poison [wiki infobox "Poisonous (4)"; OFF, GM]: every damaging ranged or magic attack set the player's poison to 16
  whenever the running one was weaker (5 of 5: OFF t25, t63, t105, GM t234, t1045), with "You have been poisoned!"
  only when none was running (OFF t25). The poison drops by one every 30 ticks from the first poisoning and its
  splat, floor((severity + 4) / 5) = 4, shows a tick after the drop (OFF set t25, drops t55 / t85, splats t56 /
  t86); a re-poison keeps that timer (OFF re-set t63, next splat t86).
- The "immune" message comes once per blocked hit (OFF t22: three for one scythe swing); the sim sends one per
  attack (the encounter is not told how many hits an attack makes).

## 4. Flowers and immunity

- All four open on the wake (seq 8229), and again on the hit that takes Hespori to 200 hp or less, then 100 or less
  [wiki "66% and 33%"; OFF and GM 30 reopens, each on the tick of the crossing hit: hp before 199..219 / 100..123].
  Hits landing on that tick after the crossing one still count (OFF t53: 18, 2, 1).
- A flower dies to one hit of anything (10 of 10 hp) [wiki; OFF 12 of 12, GM 168 of 168 hits are 10]. It plays 8228
  one tick after the hit and becomes the closed flower 3 ticks after it [OFF 10 of 12, GM 146 of 168; the rest a tick
  sooner].
- Hespori is immune while any flower is open: its hits are blocks (splat 12, 0) and the attack says "The Hespori is
  currently immune to your attacks." [OFF t22, t57]. The immunity ends with the last flower's death [wiki Changes,
  7 July 2021; OFF t35 -> the next attack hits].
- The verdict is taken when the player attacks: a hit fired before the flowers reopen still lands in full [GM, 14 of
  15 reopens show a damaging hit the tick after]. The sim keeps the verdict of the player's last attack on Hespori and
  applies it to the player's hits that land; hits from anything else follow the flowers at landing.

## 5. Entangle

- [wiki Mechanics] "The Hespori entangles you in some vines!": the player is rooted (no moves, no attacks); after 10
  ticks they take 40+ damage unless they break free by clicking a new tile or Hespori: each click says "You feel the
  vines loosen slightly as you try to move.", and the click after the 5th message frees them.
- [OFF t107, GM t553] cast with seq 8223 and sound 4062, the vine projectile 1642 (the wave's flight), landing 4
  ticks later with spotanim 1643 on the player, sound 4065 and the message. Both kills ended before the root did.
- When: recorded at +57 [GM], +87 [OFF] and +87 [TP]; no entangle in the 144 attacks before +57 over 17 kills, 3 in
  the 29 attacks at +57 or later [OFF, GM, TP, CT]. The Strategies page says it comes "if the fight lasts longer than
  30-40 seconds".

## 6. Death

- Seq 8225 and sound 4064 on the killing hit; removed 4 ticks later [OFF 1 of 1, GM 14 of 14]; then the dead plant
  loc (1.).

## 7. Options, practice, setups

- Option Entangle (on): turns the special off.
- Practice: back to the start; jump to the second flowers (200 hp) or the third (100 hp); the next attack is the
  entangle.
- Presets from Hespori/Strategies: best-in-slot melee (scythe, blowpipe for the flowers, claws) and entry-level melee
  (dragon scimitar, dragon dagger), both on Piety and Protect from Magic ("with high Ranged Defence armour, turn on
  Protect from Magic" [wiki]).
- Combat achievements (wiki): Weed Whacker (all flowers within 5 s), Hesporisn't (finish it with a special attack),
  Plant-Based Diet (no prayer points lost), Speed-Trialist (48 s), Speed-Chaser (36 s), Adept (5 kills). Not built.

## 8. UNVERIFIED

- Entangle timing: modelled as a 1 in 10 chance per attack from +54 on (3 of 29 recorded), never while one is in
  flight or on the player.
- Poison from a hit cut by a protection prayer (every recorded poisoning hit was unprayed).
- Entangle damage: 40..50, typeless, uncapped, through any prayer (the wiki says only "40+").
- Entangle clicks: one counted click per tick; walk clicks and Attack on Hespori count, other clicks (flowers, items,
  prayers) pass through. Six clicks free the player and the sixth is carried out.
- Flight times at a distance other than 1 (fixed in the sim).
- Hespori's attack range and line of sight (it attacks from anywhere in the room).
- Flower hits that roll 0 still kill (every recorded flower hit was 10).

## 9. Needs from the engine

- The attack tick of an incoming hit (`IncomingHit` has none): immunity is decided when the player attacks, and the
  sim approximates that with the last attack's verdict.
