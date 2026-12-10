# Setup screen redesign (encounter modal)

Spec for rebuilding the pre-fight setup screen (`src/ui/screens/encounter.ts`, styles in `src/ui/screens/dom.ts`).

Scope: the reported items "pre-fight ui ... buttons are cut off", "skill inputs and item search styling is
quite bad" and "search for all weapons/armour/jewellery/gloves/boots/ammo/potions/food". Movement facing and
hp/damage accuracy are separate work, not covered here.

## 1. Goals

- Icon-led rows: skill icons, slot silhouettes, item icons in search results.
- Monospace numbers, current and base levels side by side.
- One search box for the whole loadout with keyboard navigation, listing every match in a scroll box.
- Search covers consumables as well as equipment, and matches obvious names.
- Warnings on slots, a live bonus summary, a short boost list with checks.
- Readable contrast in inputs and no page-level scrolling: the modal fits the window.

## 2. Our setup modal today (measured)

Opened in the real app (Menu > Encounters > Configure, dev server, headless Edge), cache 2746.

| Viewport | Modal | Left column content / visible |
|---|---|---|
| 1280x720 | 982x662 at (149,29) | 685 / 550 px (scrolls) |
| 1366x768 | 982x710 | 685 / 598 px (scrolls) |
| 1920x1080 | 982x797 | 685 / 685 px |

Cut off or badly styled:
1. "Set all to 99" is cut by the column edge at 1280x720 (button bottom 657, column bottom 637); the whole
   PLAYER block (8 stat inputs, Deadeye toggle) is below the fold at 1280x720 and 1366x768. Stats are only
   reachable by scrolling an inner column.
2. The right column is fixed at 240 px: "Jad spawn" (Random, Centre, South, SW, NW, SE) wraps NW/SE onto a second
   row; in the earlier build at 1280x800 the NW button was clipped at the column edge.
3. The modal is 982 px wide at every size: unused space at 1920, too short at 720 (header 58 + footer 54 eat height).
4. Equipment + inventory sit in a 704 px bordered box with 340 px of content centred: about 180 px dead space each
   side, while stats are pushed off screen.
5. Preset cards are 136x70 each (82 px of height for 4 choices) and only show two tiny icons.
6. Item picker: a 298 px popover opened to the right of the slot, covering
   the inventory; no item icons in rows; offers only items in the engine's hand-written table
   (`src/engine/items/table.ts`, for example 6 body items) - nothing else in the game can be found; no keyboard
   navigation (no arrow keys, Enter does nothing); "N of N shown. Type to narrow." footer is noise; the inventory
   picker offers every item unsorted; quantities cannot be set (a picked stack is qty 1).
7. Empty slots show 8 px uppercase text ("QUIVER") instead of the game's slot silhouettes; the doll has blank
   spacer cells, so it reads as a ragged grid.
8. Skill inputs: native number spinners 56 px wide, the name in 11 px dim text above, 4 columns over 704 px (big
   gaps), no skill icons, no boosted level, no feedback when a value is clamped.
9. Help is a literal " ?" appended to labels ("Healers ?") with a `title` tooltip: looks like a typo, not
   discoverable, no keyboard access.
10. Native checkboxes with `accent-color`, segmented buttons with -1 px overlaps, Tahoma 13 px everywhere, headings
    18 px: flat hierarchy.
11. Dim text `#8c7d64` on `#1f1a14` is 4.30:1, under 4.5:1 for 11 px labels.
12. No bonus summary, no warnings (two-handed weapon with a shield, crossbow without bolts, no food).
13. The right column repeats the subtitle ("ENCOUNTER / Fight Cave - Wave 63") already implied by the header.

## 3. Redesign

### 3.1 Tokens (replace `.rl-ui` variables for the modal; ASCII names)

| Token | Value | Use |
|---|---|---|
| `--m-backdrop` | `rgba(8,6,4,.72)` | behind the modal |
| `--m-bg` | `#1c1712` | modal body |
| `--m-panel` | `#262019` | the three column panels |
| `--m-panel-head` | `#2e261e` | panel header strips, modal header and footer |
| `--m-well` | `#15110d` | slots, list wells |
| `--m-input` | `#352c23` | inputs, selects, chips |
| `--m-line` | `#3d3328` | dividers, slot borders |
| `--m-line-hi` | `#5a4b3a` | input borders, hover borders |
| `--m-text` | `#e2d4b6` | body text (10.99:1 on panel) |
| `--m-dim` | `#a8977a` | labels, hints (5.66:1 on panel) |
| `--m-input-text` | `#efe3c8` | input text (10.74:1 on input) |
| `--m-gold` | `#c8a25a` | focus ring, active tab, selection |
| `--m-gold-hi` | `#f0d9a8` | headings, active text |
| `--m-ok` / `--m-warn` / `--m-bad` | `#6fae5c` / `#e0a040` / `#e07060` | boost up, warnings, drains/errors (6.05 / 7.12 / 5.11:1 on panel) |

Radii: panels 6 px, inputs/buttons/slots 4 px, chips 14 px (pill). Shadow on the modal only:
`0 18px 40px rgba(0,0,0,.55)`. Focus: `outline: 2px solid var(--m-gold); outline-offset: 1px` on every control.

Fonts (no webfonts: the page stays code only and self-contained):
- Headings: `Georgia, "Times New Roman", serif`, bold. Modal title 20 px, panel titles 15 px.
- Body: `"Segoe UI", system-ui, -apple-system, Roboto, sans-serif`, 13 px / 1.35.
- Numbers (levels, bonuses, quantities): `ui-monospace, "Cascadia Mono", Consolas, monospace`, 13 px.
- Section labels: 11 px, uppercase, letter-spacing .08em, `--m-dim`.

All icons come from the cache (`src/ui/draw/ids.ts`): skill icons `SKILL_ICON` (staticons 197-204), empty slot
silhouettes `WORN_ICON` (wornicons 156-167; quiver 167 UNVERIFIED), prayer icons `PRAYER_ICON` on/off, side tab
icons (combat 774, skills 775, equipment 778, prayer 779), item icons via `renderer.itemIcon`. Bonus-type icons
(stab, slash, ...) have no known sprite id yet: use 3-letter text labels until one is found (UNVERIFIED).

### 3.2 Frame (fits 1280x720 with no clipping and no scroll for Jad)

- Backdrop covers the viewport; modal `width: clamp(1248px, calc(100vw - 32px), 1360px)`,
  `height: min(calc(100vh - 32px), 820px)`, centred. At 1280x720: 1248x688.
- Modal header 52 px, `--m-panel-head`, 1 px `--m-line` bottom, padding 0 16: boss name (20 px serif,
  `--m-gold-hi`), subtitle 12 px `--m-dim` after an 8 px gap ("Fight Cave - Wave 63"), tag chips (10 px, 1 px
  border, pill, `BOSS` red, `AVAILABLE` green), "Wiki" link button (24 px tall, icon + text, opens new tab),
  close button 32x32 at the far right (X glyph, `aria-label="Close"`).
- Footer 56 px, `--m-panel-head`, 1 px top line, padding 0 16: left a status line (13 px `--m-dim`: import/export
  results, "Loaded preset Twisted bow"); right "Cancel" (secondary, 36 px tall, min-width 96) and "Start
  encounter" (primary, 36 px tall, min-width 168, bg `--m-gold`, text `#1c1712` bold, 7.43:1; hover `#d8b46a`).
  Enter anywhere outside an input starts; Esc closes the open popover first, then the modal.
- Modal width `min(100vw - 32px, 1360px)` (1248 at 1280). Body: 686 - 52 - 56 = 578 px inside the 1 px border;
  padding 12; three panels with 12 px gaps: A Character 360 px, B Items and player = the rest (at least 256 px;
  410 at 1280, 524 at 1360), C Encounter options 300..428 px (428 from 1280 wide up, the options fit model's
  width). Each panel is 554 px tall at 720. The fit model is `SETUP` / `setupFit` in `bank.ts` (tests in
  `bank.test.ts`: 1280x720, 1600x900, 1920x1080 and 1000 wide); only the item grid scrolls.
- Below 1240 px wide the tab strip of panel B shows icons only (titles and aria labels keep the names); at
  1000 wide the item grid keeps 4 columns, the section tabs and quantity row wrap.

### 3.3 Panel A: Character (360 px)
- Header (min 44 px, grows to 56 with a two-line name): loadout name (click to rename, "Combat 126" under it),
  Presets menu (3.6), Import (paste box: a wiki DPS calculator loadout or an Inventory Setups export; a
  clipboard read only prefills it) and Export.
- Body, padding 12: "Equipment" over the doll (3 x 5 slots of 40x40, gap 6, the game's layout, empty slots show
  the `WORN_ICON` silhouette) beside "Inventory" over 4 x 7 slots of 40x36, gap 4; then, only while a rune pouch
  is carried or worn, "Rune pouch" over one slot per rune type of that pouch (divine 4, rune pouch 3: `pouchSlots`
  in `bank.ts`, the divine one when both are there), each with its rune icon and amount; then "Deposit
  inventory" and "Deposit worn items"; then the Spellbook buttons (same state as the Magic tab, `withSpellbook`).
  The pouch row is the only thing that comes and goes.
- Slot warnings: a `--m-warn` triangle on a worn slot (two-handed weapon with a shield, crossbow without bolts,
  bow without arrows, no combat data in the sim) with its text in the tooltip.
- Click a slot (empty or filled): it becomes the target (gold ring), the Items tab opens filtered to what fits it
  (the slot's items; any item for an inventory slot; runes for a pouch slot) and its search takes focus; the
  next item clicked (or Enter in the search) goes into that slot. Esc in the search clears the query, then the
  target. Shift-click an inventory item: wear it. Right-click a worn or inventory item: Replace, Remove, Take off
  or Wear, Fill empty inventory slots, a quantity field for stacks, and "Edit runes..." on a rune pouch.
  Right-click a pouch slot: empty it.

### 3.4 Drag and drop
Pointer events (they work in the framed page; no HTML drag data): a drag starts after 5 px, a ghost of the icon
follows the pointer, and the slot under it is outlined gold when the drop is allowed and red when refused
(`dropItem` in `bank.ts` decides both). Esc or a release outside the frame cancels.
- Grid item -> inventory slot: a stackable becomes one stack there with the selected quantity (its stack elsewhere
  moves there, joined); anything else fills that slot and, for a quantity above 1, the next free slots (All =
  every free one). What the slot held goes back to the bank.
- Grid item -> worn slot: worn by the game's wear rule when it fits that slot (ammo also fits the quiver); a wrong
  slot is refused with "That goes in the <slot> slot."
- Grid item -> pouch slot: runes and combination runes only, the selected quantity (All = 16,000), a rune already
  in the pouch joins its stack (16,000 at most).
- Inventory -> inventory swaps; -> worn slot wears (the old item takes that inventory slot); -> pouch slot moves the
  runes (up to 16,000, the rest stays); -> grid deposits.
- Worn -> inventory slot takes it off onto that slot (or its stack); onto an item that fits the worn slot it swaps;
  otherwise into the first free slot. Worn -> grid removes it; worn -> another worn slot only between ammo and quiver.
- Pouch slot -> inventory takes the runes out (onto their stack if there is one); -> another pouch slot swaps; ->
  grid empties it.

### 3.5 Panel B: Items and player

- Tab strip 44 px (`--m-panel-head`): five buttons, icon 18 px (side tab sprites 777 inventory, 775 skills, 779
  prayer, 774 combat, 780 spellbook) + 12 px label: Items, Skills, Prayers, Style, Magic. Items is selected when
  the setup opens. Active: bg `--m-input`, 1 px gold border, text `--m-gold-hi`.
- Items tab (3.10): search, section tabs, the item grid, the quantity row, the count line.
- Skills tab (padding 12):
  - Row 28 px: "Levels" label, right: quick-set buttons "All 70" "All 90" "All 99" (28 px tall, 12 px).
  - Grid 2 columns x 4 rows, cell 168x34, gap 6 x 12 (4 x 34 + 3 x 6 = 154 px): skill icon 20x20, 6 px gap, the
    current level 13 px monospace right-aligned in 30 px (`--m-ok` when boosted, `--m-bad` when drained, else
    `--m-text`), " / " `--m-dim`, base input 48x28 monospace centred, no spinner arrows
    (`appearance: textfield`), `--m-input`, 1 px `--m-line-hi`. ArrowUp/ArrowDown change by 1, PageUp/PageDown by
    10, out-of-range typing clamps on blur and flashes the border `--m-warn` for 600 ms. `aria-label` "Attack base
    level". Order: Attack, Strength / Defence, Ranged / Magic, Prayer / Hitpoints, Agility.
  - "Start boosted" label, then a list of boost rows (30 px, 1 px `--m-line` dividers, bg `--m-well`, radius 4
    on the box): the 36x32 item icon unscaled in a 36 px left cell, 13 px name, check mark on the right when on. Rows are the boosting potions in
    docs/items.md that the engine can apply (today: Ranging, Bastion, Magic potion per `src/engine/items/table.ts`).
    Choosing one updates the current levels above live. Needs a new Loadout field for start boosts (today Jad's
    presets put the boost potion in inventory slot 1; the engine-side meaning is not decided here: UNVERIFIED).
- Prayers tab: "Quick prayers at start" label; the prayer book from `PRAYER_ICON` in book order, 5 columns of 34x34
  cells, gap 6 (194x234), centred. Selected: `PRAYER_GLOW` (4892) behind the icon; a prayer above the Prayer level
  shows its `off` sprite and cannot be selected (tooltip "Needs 74 Prayer"). Below: the Deadeye and Mystic Vigour
  switch row (moved here from the stats block) - when on, those two replace Eagle Eye and Mystic Might in place.
- Style tab: one row per style of the equipped weapon, 44 px: style name 14 px bold, "Ranged, Rapid" 12 px dim,
  gold check when it is `loadout.styleIndex`. Empty hand shows the unarmed styles.

### 3.6 Presets

- The Presets select in panel A's header: 148x30, `--m-input`, label "Presets" + chevron. Its menu (same style as
  the search dropdown, rows 40 px): weapon icon in a 36 px cell + preset name 13 px + a 11 px dim line with the
  body and ammo names; first entry "Last used" (when there is one), last entry "Empty, all 99". The loaded preset
  carries a gold check; once edited, the header name gets a "(edited)" suffix in `--m-dim`.
- Applying a preset replaces gear, inventory, levels, quick prayers and style and says so in the footer status.
- Your loadouts: every import is saved (localStorage `sim.loadouts`, gear, inventory and rune pouch only, same
  name replaces, newest 30 kept; `src/ui/screens/savedLoadouts.ts`) and listed in a "Your loadouts" group above
  the encounter's presets, each row with an always visible "x" remove button. Loading one keeps the levels on
  screen.
- An encounter with variants (`EncounterInfo.variants`, Ocellus' phases) first shows a chooser in the same layer:
  the modal's tokens, header and close button, 440 px wide, one 56 px button per variant with its key in a box,
  the label in the serif and a dim help line. The variant's key picks it, Esc closes. The setup that follows lists
  only that variant's presets and options and shows the variant in its subtitle.

### 3.7 Panel C: Encounter options and summary (428 px at 1280)

- Header 44 px: "Encounter options" 15 px serif, a dim "Hover for details", and "Reset to defaults" (disabled
  while every option is at its default).
- Option groups in order Fight start, Boss mechanics, then an add-on's group (sections preparation, mechanics,
  extra; docs/addons.md): 11 px gold label, then the group's choices, one row each, then its toggles two to a
  row. Short choices (label <= 11 characters, up to four choices of <= 3 characters: Sol's modifier tiers) pair
  up two to a row.
  - The extra group: three to a row (12 px labels that may wrap) in their own scroll box, which takes the height
    the other groups leave (at least 92 px). Rows below the box show a scroll cue: a fade and "N more below - scroll" on its bottom edge (the boost preview has the same cue).
  - Every option is one row and one target (min 26 px): hover or focus shows a tip left of the row with the
    option's help and "Default: ...". A changed value gets a 5 px gold dot at the row's left and a gold label;
    toggling only flips classes, so nothing moves.
  - Toggle row: the whole row is the switch button (role switch): label, then the 34x18 track at the right.
  - Choice row: label, then a segmented control (24 px buttons) right-aligned; the default choice carries a dim
    corner dot. A control too wide for the row wraps under the label (Jad's six spawn choices) - never clips.
- The setup summary sits at the bottom of panel B under every tab (100 px card + 12 margin, `--m-well`): a "Your
  setup" line with the first warning right of it ("No food in inventory (+1 more)", all of them in its tooltip),
  a 5-column table (Stab, Slash, Crush, Magic, Ranged) with an Offence and a Defence row, and one line with
  Strength, Ranged str, Magic dmg %, Prayer and Speed in ticks. Values from `ItemTables.combat` summed over the
  doll; unknown items count 0 and raise the slot warning.

### 3.8 Acceptance checks (for whoever builds it)
- At 1280x720, 1366x768, 1600x900 and 1920x1080 with the Jad encounter: no element's right or bottom edge is past its
  panel's inner edge (same measuring script as section 2), no panel scrolls, the Start button is fully visible.
- Search "shark", "saradomin brew", "dragon arrow", "ferocious", "salve", "void", "bl d hide" each list the
  expected items with icons; Enter takes the first shown item (into the target slot if one is chosen), Shift+Enter
  wears it.
- Every control is reachable with Tab and shows the gold focus ring; contrast of all text >= 4.5:1.

### 3.9 Magic setup
- Runes (15 base, 8 combination) and both rune pouches are listed by `RUNE_ENTRIES` in `catalogue.ts` (they have no
  item-table row): listed in the Runes section, runes stack.
- The character column's pouch slots (3.3, 3.4) and a rune pouch item's right-click "Edit runes..." edit the same
  list. "Edit runes...": up to 3 rune types (Rune pouch) or 4 (Divine rune pouch, by the id in the slot), 1 to 16,000 each, saved on
  `loadout.runePouch` (`magicSetup.ts`), base and combination runes alike (wiki Divine rune pouch loadouts hold
  dust, steam and aether runes). The presets that hold 4 runes (Leviathan, Ocellus) carry the divine pouch.
  In a fight the pouch's "Open" lists its runes in the chatbox (`pouchLines`, `entries.ts`).
- The player panel's Magic tab picks the spellbook and, for a staff that can autocast from it, the autocast spell
  (`autocastSpells`); a book change drops an autocast of another book. Saved loadouts keep both.

### 3.10 Items tab (the bank)
The setup's gear editor, drawn like the game's bank (`bankScreen.ts`; rules `bank.ts`, list `bankItems.ts`, styles
`bankCss.ts`). It only edits the setup's Loadout: imports, presets, saved loadouts, replays and `startOptions` are
unchanged.
- Search (every typed word prefix-matches a word of the name: "bl d hide"), section tabs All / Weapons / Ammo / Armour / Runes /
  Potions / Food / Other, the grid (virtualised: only rows in view are in the DOM; the only part that scrolls),
  the Quantity row 1 / 5 / 10 / X / All with the X box (the choice lasts the session), and "N of M shown, H
  variants hidden."
- Click an item: withdraw the quantity (a stackable takes one slot or joins its stack, All = 10,000; anything else
  one free slot each, All = every free slot), or fill the target slot (3.3). Shift-click: wear (`wornOff` in
  `src/shared/equip.ts`, the engine's wear rule; what comes off goes to the inventory, the bank when it is full).
  Right-click: Withdraw-1 / 5 / 10 / X / All, Wear. Drag: 3.4. A small gold dot marks items used in any
  encounter's presets (variants included) or a saved loadout.
- Sections, in order, each with a heading in the grid (`bankGroupOf`): Weapons - melee, ranged (bows, crossbows,
  non-stacking thrown weapons, salamanders), magic (staves, powered and bladed staves), by the weapon's combat
  interface (mjolnirs, sceptres, banners and unknown ones by their biggest attack bonus); Ammo - arrows, bolts,
  darts / knives / thrownaxes, javelins, chinchompas, other (worn ammo, and stackable thrown weapons, by name);
  Armour - head, cape, neck, body, legs, shield and off-hand, hands, feet, ring; Runes and pouches; Potions; Food;
  Other (items a preset carries that the item tables do not list).
- Order inside a section (`rankScore`): items used in loadouts first, then weapons by their style's attack bonus
  plus strength, ammo by ranged strength plus ranged attack, armour by 2 x its best style's offence + defence / 5 +
  2 x prayer, potions with a sim effect by the size of it, food by heal, runes pouches first then the cache's rune
  order; ties by name. A search ranks by match first.
- Hidden variants (`hiddenVariants`, first rule wins; an item used in a loadout is never hidden; typing an item's
  full name lists it): "(l)" locked copies; "uncharged" / "(empty)" / "(inactive)" / "(inert)"; Barrows " 100 /
  75 / 50 / 25 / 0" when the fresh item exists, crystal " n/10", "broken"; lower "(n)" doses and charges when a
  higher n exists, and the bare name when numbered ones exist (uncharged glory); "(p)" / "(p+)" / "(kp)" when the
  "(p++)" item exists; "<name> (<tag>)" with the same slot and stats as a listed <name> (ornament kits, trimmed,
  heraldic, recolours, Deadman / Bounty Hunter / NMZ copies), unless the tag changes what it does (i, e, ei, ri,
  c, a, au, u, r, lit, full and the poison tags). Noted, placeholder and same-name-and-stats copies never reach
  the list (the item index, `src/cache/items.ts`).
- Cache 2746 (`bankItems.net.test.ts`, SIM_NET): 5,396 entries, 4,078 listed, 1,318 hidden (locked 98, uncharged
  59, degraded 167, dose 495, poison 160, cosmetic 339).

