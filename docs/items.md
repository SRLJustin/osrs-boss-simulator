# Item database: every weapon, armour, jewellery, ammo, potion and food, with live stats

Spec for the searchable item picker and the engine's item tables. It answers the request to "search for all
weapons/armour/jewellery/gloves/boots/ammo/potions/food" with stats that match the live game.

Evidence tags: [CACHE] = decoded from OpenRS2 cache 2746 with the sim's own `src/cache` decoders, run from a
scratch script on 2026-10-28; [WIKI <page> <oldid>] = OSRS wiki page revision; [BUCKET] = wiki MediaWiki API
`action=bucket`, queried 2026-10-28; [RL] = RuneLite (BSD-2) source or api jar 1.13.0. UNVERIFIED = not proven.

## 1. Verdict

- **The cache has every equipment bonus, attack speed, attack range, 2h flag, wear slot, requirement, special
  attack cost and weight.** There are 34732 objs in config group 10 and all of them decode. The sim already
  fetches that group for equipment models (687 KB compressed), so the stats cost no extra bytes.
- Proof that the params are exact: the infobox_bonuses bucket was joined to cache ids through infobox_item.item_id,
  which gives 5285 (obj, wiki row) pairs. In **5064 of them all 14 bonuses agree exactly**. The 221 that differ are
  almost all join artefacts. A page with several versions (for example the "(broken)" Castle Wars variants, Iban's
  staff or Barrelchest anchor) maps every one of its ids to that page's first row (section 3.3).
- All 54 hand-typed rows in `src/engine/items/table.ts` match the cache params exactly. The only differences are
  four letter-case spellings in names. That table can therefore be generated from the cache instead of typed.
- **Missing from the cache:** (a) which **weapon category** (combat interface) an item uses. The server sends it
  in varbit 357 `COMBAT_WEAPON_CATEGORY` [RL VarbitID], and no obj param or obj-keyed enum holds it (section 4).
  (b) Food heal amounts and potion effects. (c) Set effects and passive mechanics (void, Tumeken's shadow x3,
  salve, slayer helm, crystal set and so on). (d) Full ammo-to-launcher rules: a param exists on only 30 of the
  127 bows and crossbows. (e) Attack animations, sounds and stance/walk sets per weapon. These come from
  recordings and are already in table.ts `WeaponExtra`.
- The **wiki fills (a) at runtime**. One CORS GET returns every weapon's combat style: 6.7 KB over the wire, 1315
  rows, and it covers 1189 of the 1263 cache weapons (the misses are legacy and placeholder ids). (b), (c) and (d)
  are small fact tables kept in source, each line citing the wiki or RuneLite (sections 6 and 7).

## 2. Obj fields used (config group 10) [CACHE]

The decoder is `src/cache/config/obj.ts` and keeps: name, wearPos1/2/3 (ops 13/14/27), stackable, members,
iops, notedId (op 97), notedTemplate (op 98) and params (op 249). It reads and drops these, which the item
database needs:

| op | field | use | evidence |
|---|---|---|---|
| 75 | s16 weight, grams | run energy (`ItemCombatStats.weight`) | whip 453 = 0.453 kg |
| 94 | u16 category | fallback weapon category (4.2) | whip 150, dragon arrow 701, brew 69 |
| 148 | u16 placeholder id | dedupe | whip 4151 -> 14032 |
| 149 | u16 placeholder template | marks a placeholder (always 14401) | 10006 objs |
| 65 | flag | tradeable (RuneLite ItemLoader) | 4576 objs; tie-break in dedupe |
| 12 | i32 cost | not needed | |
| 11 / 160 | stack type 1 / 2 | stackable = type 1 only (the game client's stackable rule); charged weapons carry 160 | after the fix the only stacking weapons in cache 2746 are thrown (darts, knives, thrownaxes, chinchompas, javelins) |

Keep ops 75, 94, 148, 149 and 65 on `ObjDef`. These are read-only
additions and decoding speed is unchanged.

Wear slot = wearPos1, using the `EQ_INDEX` numbering already in `src/ui/screens/setups.ts`: 0 head, 1 cape,
2 amulet, 3 weapon, 4 body, 5 shield, 7 legs, 9 hands, 10 feet, 12 ring, 13 ammo. wearPos2 and wearPos3 are
the slots the item also hides (body 6 = arms, head 8 = hair, head 11 = jaw). **2h = wearPos1 3 and wearPos2 5**:
413 of the 422 wiki "2h" items have it, and 7 wiki "weapon" items do too, so this is about 98% agreement with the
wiki label. Cache 2746 has 128 objs with wearPos1 = 11 (jaw). They are treated as cosmetic and left out of search.

## 3. Item params (op 249) [CACHE]

### 3.1 Combat stats: verified against the wiki over 5285 pairs

| param | meaning | default | agreement |
|---|---|---|---|
| 0 / 1 / 2 / 3 / 4 | stab / slash / crush / magic / ranged attack | 0 | 5195 / 5200 / 5201 / 5180 / 5162 |
| 5 / 6 / 7 / 8 / 9 | stab / slash / crush / magic / ranged defence | 0 | 5161 / 5137 / 5151 / 5188 / 5167 |
| 10 | melee strength | 0 | 5233 |
| 12 | ranged strength (ammo, thrown, blowpipe, BoFa: dragon arrow 60, BoFa 106) | 0 | see 189 |
| 189 | ranged strength (armour and the tbow: tbow 20, Masori mask (f) 2, buckler 10) | 0 | 12 + 189 = wiki 5248/5285; no obj has both |
| 11 | prayer | 0 | 5254 |
| 299 | magic damage, tenths of a percent (occult 50 = 5%, kodai 150, ancestral hat 30) | 0 | 5265 with /10 |
| 14 | attack speed, ticks (whip 4, tbow 6, blowpipe 3, BoFa 5) | **4** | 1181/1266 weapons |
| 13 | attack range, tiles (tbow 10, ACB 8, DHCB 7, blowpipe 5, tridents 7); 0 = melee, meaning 1 | 0 | 271/305 where wiki > 1 |

Of the speed and range misses, 85 speed and 34 range: all the examples checked were join artefacts, legacy ids
(Crystal bow (i) 11748-11758 carry range 0 and no ranged strength in the cache) or wiki versions. The tbow's 6 is
its accurate-style speed, and rapid is -1 (4.3).

### 3.2 Requirements, ammo and other params

| param | meaning | evidence | status |
|---|---|---|---|
| 434 / 436 | requirement 1: skill / level (skill index 0 att, 1 def, 2 str, 3 hp, 4 rng, 5 pray, 6 mag, 18 slayer) | whip 0/70, tbow 4/85, scythe 0/80 | verified on samples |
| 435 / 437 | requirement 2 | scythe 2/90 | verified on samples |
| 191/613, 579/614, 610/615, 611/616, 612/617 | requirements 3 to 7 | void: def 42, rng 42, mag 42, hp 42, pray 22; Elidinis' ward 191=5/613=80 | pairing UNVERIFIED (elite void top 613=50 does not fit) |
| 23 | ranged level of a ranged item (dart 1..60, dragon arrow 60, tbow 85) | 1462 objs | UNVERIFIED meaning; 436 already gives this |
| 1562 | ammo family: 3 arrow, 5 bolt, -6 javelin/ballista, -7 bolt rack/Karil's, -8 atlatl | only 30 of 127 launchers, 38 of 229 ammo | partial |
| 1563 | ammo tier: on ammo its own tier (rune arrow 40, dragon arrow 60, amethyst 50, runite bolts 61, dragon bolts 64); on a launcher the highest tier it fires (MSB 50, dark bow 60, tbow 75, RCB 61, ACB 70); 0 = needs no ammo (BoFa) | | UNVERIFIED rule; only where 1562 is present |
| 2431 | dbrow ref (arrows 16924-16931, blowpipe 7128-7131): ammo row | | UNVERIFIED, not needed |
| 2432 | blowpipe tier (toxic 9, rosewood 7, ironwood 6, camphor 5) | | not needed |
| 1564 | coarse type (equipment = wear slot; 1001 food, 1002 potion, 1003 ?) | only 902 objs | **do not use**, incomplete |
| 468 | potion family (5 ranging, 11 super combat, 15 brew, 20 super restore, 22 stamina, 38 divine super combat; 44 on 196 drinks) | | UNVERIFIED; may help group doses, effects still need 7 |
| 1397 | 30 on the Virtus set only (wiki: Ancient Magicks bonus) | | UNVERIFIED |
| 2682 / 2736 / 2737 / 2731 | flag = 1 on tbow (+ corrupted), Tumeken's shadow, Scythe of Vitur variants, Rondache | | special-mechanic markers; mechanics still hand-coded |
| 42 | flag on god / heraldic / void items | 92 objs | not needed |
| 258, 295 | 400 objs with small ints; 4200 objs = 1 | | unknown, not needed |
| 451-458 | OC_ITEM_OP1..8 sub-op names (Check, Uncharge ...) | [RL ParamID] | UI only |
| 2257 | BANK_AUTOCHARGE dbrow | [RL ParamID] | not needed |

Requirements are optional for the sim. The picker can show "needs 85 Ranged" without blocking.

### 3.3 Why 221 pairs disagree
infobox_bonuses has no item id. The join goes page_name_sub -> infobox_item.item_id, and a multi-version page
whose bucket rows do not line up per version takes its first row. Examples: Bronze..Rune defender (broken)
all take the same row (the broken versions really have 0 stats in the cache), and Barrelchest anchor 10888 shows
0 in the cache against the wiki's 92 crush. That is an old id; its other ids match. None of the checked
disagreements are a cache mistake on a current item.

## 4. Weapon category and combat styles

### 4.1 What the cache has
- Enum 3908 `WEAPON_STYLES` [RL EnumID] maps each category index (36 entries; this is the varbit 357 value) to an
  enum of 6 style slots. Each slot is a struct with params 1407 `ATTACK_STYLE_NAME` ("Accurate", "Aggressive",
  "Controlled", "Defensive", "Ranging", "Longrange", "Casting", "Other") and an XP split: 1401 att, 1402 str,
  1403 def, 1404 hp, 1405 rng. For example category 4 slot 2 "Controlled" = 1401/1402/1403 = 4 each, 1404 = 4.
  Accurate and Rapid on bows share one struct, so **rapid's -1 tick and accurate's +3 are not in the cache**.
  The melee attack type (stab/slash/crush) is not in the cache either.
- dbtable 78 `CombatInterfaceWeaponCategory` [RL gameval] holds the interface rows (rows 3938..16914 named
  COMBAT_INTERFACE_UNARMED .. SLASHFLAIL). It is not decoded; the row-to-index mapping is UNVERIFIED.
- No item-to-category table: none of the 5961 enums is keyed by obj and holds a category. 906, 1739 and 4391 are
  the only enums holding the test weapons, and none is a category.

### 4.2 Item -> category: wiki at runtime, cache op 94 as fallback
Runtime query (GET, no custom headers, `origin=*`; answers with `access-control-allow-origin: *` and OPTIONS 200):

```
https://oldschool.runescape.wiki/api.php?action=bucket&format=json&origin=*&query=
bucket('infobox_bonuses').join('infobox_item','infobox_item.page_name_sub','infobox_bonuses.page_name_sub')
.select('infobox_item.item_id','combat_style')
.where(bucket.Or({'equipment_slot','weapon'},{'equipment_slot','2h'})).limit(5000).run()
```

Measured: 1315 rows, 77.7 KB of JSON, **6.7 KB on the wire**, 0.38 s. item_id can be non-numeric ("beta20604"),
so skip those. combat_style values (case varies, normalise to lower case) are Blunt, Staff, Stab Sword, Thrown,
Spear, Bow, Slash Sword, Axe, Unarmed, Powered Staff, Spiked, Banner, Crossbow, 2h Sword, Pickaxe, Polearm, Claw,
Polestaff, Bladed Staff, Scythe, Whip, Partisan, Salamander, Chinchompas, Blaster, Bulwark, Multi-Style,
Extending Chain Mace, Gun, Bludgeon, Multi-Melee, Flail.

Fallback when the wiki is unreachable or has no row: obj op 94. It is one-to-one for most melee
(21 slash sword, 25 stab sword, 35 axe, 36 spear, 39 spiked, 42 banner, 61 2h, 65 claw, 66 polearm, 67 pickaxe,
92 polestaff, 150 whip, 1193 scythe, 1588 partisan, 24 thrown, 37/567 crossbow, 64/106/15 bow). It is ambiguous
for 1 (staff, bladed staff, powered staff) and 26/55 (blunt, plus a few bludgeon/thrown). Cache the fetched map
in localStorage per wiki revision as a per-viewer convenience; the page must work without it.

### 4.3 Category -> styles: a fact table in source
About 32 categories x up to 4 buttons, taken from [WIKI Weapons/Types 15378242]: button name, attack type
(stab/slash/crush/standard/heavy/light/magic), stance (accurate/aggressive/controlled/defensive/rapid/longrange/
autocast) and its boost. The wiki lists Whip as Flick/Lash/Deflect, all slash, accurate/controlled/defensive,
and Bow as Accurate +3 Ranged, Rapid (no boost; speed -1 per [WIKI Attack_speed 15379352]) and Longrange
+3 Defence, range +2. This is the `WeaponStyle` table table.ts already has for 4 categories, extended to all of
them. It is about 3 KB of source.

### 4.4 Special attack cost [CACHE]
Enum 906 (obj -> int, tenths of a percent, 288 entries, default -1): whip, ACB, blowpipe, claws, AGS, DWH,
elder maul and voidwaker are 500; dragon crossbow 600, dark bow 550, zaryte crossbow 750. Weapons without a
spec (tbow, BoFa, scythe, rapier) are absent. Enum 1739 (obj -> string) is the spec's description text for a
tooltip. This replaces the hand-typed `specCost`.

## 5. The item record the engine needs

Built once in the browser from the decoded obj group and the wiki style map. Engine side, per
`src/shared/game.ts` `ItemCombatStats`; nothing new architecturally.

```
ItemRecord {
  id, name                      obj name (exact case)
  kind                          'equip' | 'food' | 'potion'
  slot                          EquipSlot from wearPos1 (2.)
  twoHanded                     wearPos1 3 && wearPos2 5
  bonuses                       params 0-11, 12+189, 299/10 (3.1)
  weapon?: { speed: p14, range: p13 || 1, category (4.2), styles (4.3), specCost: enum906/10 }
  ammo?:   { family: p1562, tier: p1563 }      only where present; else the ammo table (7.4)
  reqs:    [{skill, level}]                    434/436, 435/437 (+3..7 UNVERIFIED)
  weight:  op75 / 1000 kg
  icon:    inventoryModel + zoom2d/xan2d/yan2d/zan2d/offsets/recolor (rendered by src/render/icon.ts)
  members, stackable
}
```

Consumables add a `ConsumableDef` from the table in 7 (heal, kind, next dose, boosts, restores, timers). An
equipable or drinkable with no effect row still appears in search, marked "no effect in the sim".

## 6. Search: categories, filters, dedupe

### 6.1 Which objs are listed [CACHE]
- Equipment: wearPos1 >= 0, notedTemplate == -1, name not "null", and an iop of Wield/Wear/Equip.
  6385 objs have a wear slot -> minus 807 with no wear op and 104 null names -> **5474 equipables**:
  weapon 1263, head 1029, body 641, legs 595, shield 401, cape 379, feet 237, ammo 229, neck 229, hands 210,
  ring 133, jaw 128 (dropped).
- Consumables: notedTemplate == -1 and iop[0] "Eat" or "Drink": 342 Eat + 809 Drink = 1151.
- **Noted** objs have notedTemplate (op 98) != -1 and fail the filter. op 97 on an unnoted obj only links to its
  note (whip 4151 -> 4152).
- **Placeholders** (op 149 = 14401, 10006 objs) have no wear slot and no ops, so the filters above already drop
  all of them (0 of the 5474). Keep op 149 anyway as an explicit guard.
- **Duplicates**: grouping by (name, slot, all 17 stat params) gives 4359 distinct entries from 5474. There are
  418 groups with 1115 extra ids, mostly Last Man Standing / Bounty Hunter / Deadman copies, for example
  Abyssal whip 4151, 4178 (old, no wear slot) and 20405 (cost 750, untradeable). Show one per group and prefer,
  in order: has a note link (op 97) > tradeable (op 65) > lowest id. Keep the other ids mapped to the shown one so
  an imported Inventory Setup with id 20405 still resolves.
- Optional: hide ids the wiki does not know. All infobox_item ids (with removal_date) come in 4 paged queries,
  about 54 KB on the wire. This drops legacy ids such as Crystal bow (i) 11748-11758 and Crystal halberd
  13080-13101. Decide per section 9.

### 6.2 Categories (filter chips) and slot filter
Weapons (wearPos1 3; sub-filter by category: melee / ranged / magic from the category's styles), Armour
(head, body, legs, shield, cape), Jewellery (amulet, ring), Gloves (hands), Boots (feet), Ammo (13),
Potions (Drink), Food (Eat). Clicking a paper-doll slot opens search pre-filtered to that slot.

### 6.3 Matching
- Normalise: lower case, strip apostrophes and punctuation, collapse spaces; "(4)" dose suffixes are searchable
  ("brew 4").
- Rank: exact name > word-prefix match on every query word in order ("ab wh" -> Abyssal whip) > prefix of any
  word > subsequence (fuzzy) match. Ties go to items with more summed offensive bonuses for the active slot,
  then shorter name. Cap at 50 rows; render icons only for visible rows.
- Rows show the icon, the name, a dim version tag where names collide after dedupe, and the slot's key numbers
  (weapon: speed, best attack bonus, strength / ranged strength).

### 6.4 Icons
Render from the cache: inventoryModel through `src/render/icon.ts` (RuneLite ItemSpriteFactory port, already
credited). Each icon costs one archive-7 model group (typically a few KB), fetched lazily for visible rows and
memoised. Wiki images are not used: an extra host, and image licences vary.

## 7. Consumables: effects, delays, durations (not in the cache)

The cache only tells us which objs are food or potions (iops) and param 468 (potion family, UNVERIFIED). Effects
are a hand table in source. Each family has one formula row, and the dose chain is derived from names: the same
base name with "(n-1)", not noted, and after "(1)" the vial 229 (or nothing for mixes, UNVERIFIED). Cross-check
the instant amounts against [RL ItemStatChanges] (BSD-2; credit in THIRD-PARTY-NOTICES.md if code-shaped data is
taken from it).

### 7.1 Timers [WIKI Food 15373716, Potion 15351958] (also docs/engine.md 9)
- Food: 3-tick eat delay; adds 3 ticks to a running attack timer. Fast/combo food (karambwan, halibut and others
  marked on the Food page): attack delay 2, can be eaten in the same tick after a normal food.
- Potions: their own 3-tick potion timer, no attack delay, so food + potion + combo in one tick is legal.
  Barbarian mixes use the food timer and heal 6 [WIKI Prayer_potion 15374387].
- Stat boost decay: 1 level per minute (100 ticks), 90 s with Preserve [WIKI Super_combat_potion 15281186].

### 7.2 Food heals
| food | heal | source |
|---|---|---|
| Shark, halibut | 20 | [RL] food(20) |
| Manta ray, dark crab | 22 | [RL] food(22) |
| Cooked karambwan | 18, combo, attack delay 2 | [WIKI Cooked_karambwan 15364632] |
| Anglerfish | floor(hpMax/10) + C, C = 2/4/6/8/13 for hpMax <=24/<=49/<=74/<=92/>92; may overheal up to that amount (121 at 99) | [RL Anglerfish], [WIKI Anglerfish 15360516] |
| other foods | one number each | [RL] food(n) lists; [WIKI Food 15373716] table |

### 7.3 Potions (per dose; floor everywhere; "base" = real level, "cur" = current)
| potion | effect | duration | source |
|---|---|---|---|
| Attack / Strength / Defence | +3 + 10% | decays | [RL] |
| Super attack / strength / defence; super combat | +5 + 15% each | decays | [RL], [WIKI Super_combat_potion 15281186] |
| Ranging / bastion (ranged part) | +4 + 10% Ranged | decays | [WIKI Ranging_potion 15293943] |
| Magic / battlemage | +4 Magic | decays | [RL] |
| Divine (any) | the base potion's boost, -10 HP on drink, no decay | 5 min = 500 ticks | [WIKI Divine_potion 15203520], [WIKI Divine_ranging_potion 15331553] |
| Saradomin brew | HP +15% + 2 of base (overheals); Def +20% + 2 of base; Att/Str/Mag/Rng -10% - 2 of cur | instant | [WIKI Saradomin_brew 15322175], [RL SaradominBrew(0.15,0.2,0.1,2,2)] |
| Super restore | +8 + 25% of base, every drained stat incl. Prayer, not HP | instant | [WIKI Super_restore 15183989] |
| Prayer potion | +7 + 25% of base Prayer; 27% with prayer cape / max cape / ring of the gods (i) / holy wrench (+2% in RL) | instant | [WIKI Prayer_potion 15374387], [RL PrayerPotion] |
| Sanfew serum | +4 + 30% of base, all stats but HP; poison immunity 6 min | | [WIKI Sanfew_serum 15236706], [RL SuperRestore(.30,4)] |
| Stamina | +20% run energy; 70% less drain | 2 min = 200 ticks, redrink resets | [WIKI Stamina_potion 15365078] |
| Antifire | partial dragonfire protection (full with shield) | 6 min = 600 ticks | [WIKI Antifire_potion 15185102] |
| Extended antifire | same | 12 min = 1200 ticks | [WIKI Extended_antifire 15359567] |
| Super antifire | full immunity to regular dragonfire | 3 min = 300 ticks | [WIKI Super_antifire_potion 15364835] |
| Extended super antifire | same | 6 min = 600 ticks | [WIKI Extended_super_antifire 15188729] |
| Anti-venom+ | cures; poison immunity 15 min, venom immunity about 3.6 min | | [WIKI Anti-venom+ 15243456] |
| Zamorak brew, ancient brew, forgotten brew, Armadyl brew, moonlight, overloads, ToA/CoX/ToB supplies | per [RL ItemStatChanges] | | add when a boss needs them |

Durations other than divine and stamina, which the wiki states in minutes, are wiki numbers; none is checked
against a recording. UNVERIFIED by [REC].

### 7.4 Ammo rules (hand table)
Per launcher: the allowed ammo family and highest tier. Where params 1562/1563 exist (30 launchers), the table
must agree with them, which can be checked in a unit test. Sources are the wiki Arrows / Bolts pages and each
launcher's page (for example [WIKI Twisted_bow 15363157]). Special cases: BoFa and crystal bow need no ammo (1563
0), blowpipe darts are loaded, ballistas take javelins (-6), Karil's crossbow takes bolt racks (-7), and atlatl
takes atlatl darts (-8).

## 8. Size budget

| piece | where | bytes |
|---|---|---|
| obj group 10 (stats, names, icon defs) | OpenRS2, already fetched for equipment | 687 KB compressed, 0 extra |
| enum group 8 (spec cost 906, styles 3908) | OpenRS2 | 214 KB compressed; if too heavy, put 906/3908 values (about 3 KB) in source, citing [CACHE] |
| struct group 34 (style structs) | only if 3908 is read at runtime | 139 KB; avoid, use the 4.3 table |
| param group 11 (defaults: speed default 4) | OpenRS2 | 2.7 KB |
| weapon category map | wiki at runtime | 6.7 KB wire |
| optional wiki id set | wiki at runtime | about 54 KB wire |
| style table + consumables + ammo + set effects | source | about 10 KB |
| icons | model groups, lazy | a few KB per visible row |

Search index in memory: about 5.6k records. Build it in a worker or after first paint; it takes a few ms.

## 9. Wiki data licence and terms
- Site licence (siteinfo rightsinfo): **CC BY-NC-SA 3.0**. Copying wiki text or tables into our source or
  bundle requires attribution, non-commercial use, and share-alike licensing of the derived material, which
  conflicts with this repo's MIT licence. Bare numeric game facts (a bonus of 82, a speed of 4) are
  arguably not copyrightable, but that is not settled here.
- What this spec does to stay clear: equipment numbers come from the **cache**, not the wiki. The wiki is
  queried **at runtime by the viewer's browser** (the style map, the optional id set), so we do not redistribute
  it. The small source tables in 4.3 and 7 are facts restated and cited per row. Show a "Data: OSRS Wiki
  (CC BY-NC-SA 3.0)" credit in the picker whenever runtime wiki data is shown.
- API etiquette: browsers cannot set User-Agent. Send no custom headers (that keeps the request preflight-free),
  make one request per session, and cache it. `api.php?action=raw` answers 502 to scripts (a known quirk of the wiki API);
  the bucket API answered 200.
- The wiki DPS calculator (weirdgloop osrs-dps-calc) and its data files are not a source: no code, no JSON.

## 10. Open questions
1. Is the sim non-commercial? If not, even runtime use of CC BY-NC-SA wiki data needs a ruling from the maintainers.
2. Hide items the wiki does not list (legacy ids), or show everything the cache has (6.1)?
3. Read enum 906/3908 at runtime (214 KB) or put their values in source?
4. Requirement pairs 3-7 (191/613 ...) are UNVERIFIED (elite void top 613 = 50). Show requirements at all?
