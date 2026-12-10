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
- Body: 688 - 52 - 56 = 580 px; padding 12; three panels side by side with 12 px gaps:
  A Gear 400 px, B Player 372 px, C Encounter = remaining (428 px at 1248; grows to 560 at 1360).
  Each panel is 556 px tall at 720, `overflow-y: auto` only as a fallback for long boss option lists (C).
- Below 1280 wide (out of scope, keep usable): under 1180 px panel C becomes a fourth tab of panel B.

### 3.3 Panel A: Gear (400 px)

Vertical budget at 720: header 44 + 12 + search 32 + 6 + chips 28 + 12 + grids 296 + 8 + hint 18 + 12 = 468 of 556.

- Header 44 px (`--m-panel-head`, radius 6 6 0 0, padding 0 12):
  - Loadout name: 15 px serif `--m-gold-hi`, click to rename inline (input 180 px). Below it 11 px `--m-dim`
    "Combat 126" (computed from levels).
  - Right: Presets select 148x30 (see 3.6), then two 30x30 icon buttons Import and Export (tooltips "Import from
    Inventory Setups (clipboard)", "Export to clipboard"). Import opens a paste box (textarea, imports on paste,
    Import button or Ctrl+Enter) taking a wiki DPS calculator loadout or an Inventory Setups export; a clipboard
    read only prefills it (a framed page may not read the clipboard). Ids with no item row are
    named in the footer status.
- Item search: one combobox for the whole loadout, 376x32, `--m-input`, 1 px `--m-line-hi`, radius 4, left 16 px
  magnifier glyph, placeholder "Search 12,345 items" with the real count (or "Search weapons" when a chip is
  active), a clear "x" when not empty. Details in 3.4.
- Category chips, one row of 9 under the search, 28 px tall, 32 px wide, gap 4 (9 x 32 + 8 x 4 = 320 px):
  All, Weapons, Armour, Jewellery, Gloves, Boots, Ammo, Potions, Food. Each is an icon (slot silhouettes from
  `WORN_ICON`: weapon 159, body 161, amulet 158, hands 164, feet 165, ammo 166; potions and food use item icons of
  a 4-dose potion and a shark) with a tooltip and `aria-label`; active chip bg `--m-gold` at 25% and a 1 px gold
  border. Arrow keys move between chips; the active category is also announced in the placeholder.
- Grids (top margin 12), centred as a 336 px block (132 + 32 + 172):
  - "Equipment" label (16 px tall) then the doll: 3 columns x 5 rows of 40x40 slots, gap 6 (132x224), the game's
    layout: head and quiver on row 1 (cape row 2 left), amulet, ammo; weapon, body, shield; hands, legs, ring;
    feet. Slot: bg `--m-well`, 1 px `--m-line`, radius 4; empty shows the `WORN_ICON` silhouette at 45% opacity
    (no text); filled shows the item icon (36x32 native, never scaled, `image-rendering: pixelated`) with the stack
    count in the game's yellow at top-left for stackables. Hover: border `--m-line-hi` and a tooltip (item name,
    then "Click: replace  Right-click: more").
  - "Inventory" label then 4 x 7 slots of 40x36, gap 4 (172x276), same slot style, drag to swap (kept from today).
  - Slot warnings: a 12 px `--m-warn` triangle at the top-right corner of a slot with a tooltip: crossbow with no
    bolts, bow with no arrows, blowpipe darts missing (UNVERIFIED how the engine models them), two-handed weapon with
    a shield, item has no combat data in the sim ("Stats unknown: counts as 0").
- Slot actions: left-click selects the slot as the search target (gold 2 px ring) and focuses the search with the
  slot's filter; right-click (or long-press) opens a small menu at the slot: Remove, Set quantity (stackables:
  numeric input 72 px, 1..2147483647), Move to inventory / Equip, Fill empty inventory slots (consumables).
- Hint row, 11 px `--m-dim`: "Click a slot, then search. Drag inventory items to swap. Right-click for more. Bank mode
  adds several of an item at once." A small "Bank mode" button sits beside the Inventory label (3.10).

### 3.4 Item search (combobox)

Data: every item in docs/items.md (the full item database; that doc does not exist at the time of writing - this
spec assumes it gives per item: id, name, variant label, category, equip slot, two-handed, stackable). Fallback until
then: build the list from the cache objs the sim already decodes, by these rules:
- Slot from `wearPos1` (`slotForWearPos`, numbering = RuneLite EquipmentInventorySlot, same as `EQ_INDEX`):
  0 head, 1 cape, 2 amulet, 3 weapon, 4 body, 5 shield, 7 legs, 9 hands, 10 feet, 12 ring, 13 ammo.
- Category: Weapons = weapon; Armour = head, cape, body, shield, legs; Jewellery = amulet, ring; Gloves = hands;
  Boots = feet; Ammo = ammo (also offered for the quiver slot); Potions = an inventory op "Drink"; Food = an
  inventory op "Eat". UNVERIFIED: that every potion and food obj uses exactly these op strings (check against
  docs/items.md or a cache scan before relying on it).
- Drop noted items (`notedTemplate >= 0`), placeholders and duplicate entries with the same name and stats (keep
  the lowest id) - UNVERIFIED which placeholder field the decoder exposes.
- Items with no engine data still list (every item stays searchable); their row carries a dim tag "no
  sim stats" (equipment) or "no effect" (consumables), so it is clear why they change nothing.

Matching and order:
- Case-insensitive; apostrophes, brackets and hyphens ignored; every typed word must prefix-match a word of the
  name ("bl d hide" finds "Black d'hide body"; "zcb" is not expected to match).
- Rank: exact name, then name starts with the query, then all words prefix-match, then substring; ties
  alphabetical. Empty query: items used in this encounter's presets first ("In presets" group header), then A-Z.
- Filter by the active chip and, when a slot is the target, by that slot.

Dropdown:
- Opens under the input on focus or typing, same width (376 px), max height 8 rows (8 x 36 + 2 = 290 px) and
  scrolls; it covers the grids (z-index above), never the search itself. Bg `--m-panel-head`, 1 px `--m-line-hi`,
  radius 4, shadow `0 12px 24px rgba(0,0,0,.5)`.
- Virtualised: only visible rows (plus 4 above/below) exist in the DOM; any result count works.
- Row 36 px, padding 0 10: 36x32 icon box, 8 px gap, name 13 px `--m-text` with the variant as a 12 px `--m-dim`
  suffix ("Dragon arrow  (p++)"), right-aligned 11 px `--m-dim` detail: slot ("Weapon, 2h", "Ring"), or the effect
  for consumables ("Heals 22", "+5+15% Ranged"). Highlight: bg `#3a3026` and a 2 px gold left bar.
- Header line 24 px inside the list: "214 matches" (11 px dim) and the category.
- Icons load lazily: a row shows its slot silhouette at 45% until `renderer.itemIcon(id)` returns the icon; visible
  ids are requested in one `assets.require({ objs })` batch per 100 ms of scrolling.

Keyboard and ARIA:
- Input `role=combobox`, `aria-expanded`, `aria-controls`, `aria-activedescendant`; list `role=listbox`, rows
  `role=option` + `aria-selected`.
- ArrowDown/ArrowUp move the highlight (first row highlighted by default), PageDown/PageUp by 8, Enter picks,
  Shift+Enter picks into the inventory instead of equipping, Esc closes the list (a second Esc clears the query),
  Tab moves to the chips. "/" focuses the search while the modal is open.
- Pick: equippable items go to their slot (two-handed removes the shield and says so in the status line);
  potions and food go to the target inventory slot, else the first empty one; stackables get qty 1 unless the
  slot already held that item (then keep its qty). After a pick the query stays selected so the next type
  replaces it.

### 3.5 Panel B: Player (372 px)

- Tab strip 44 px (`--m-panel-head`): three buttons 104x32, radius 4, icon 20 px (side tab sprites 775 skills,
  779 prayer, 774 combat) + 13 px label: Skills, Prayers, Style. Active: bg `--m-input`, 1 px gold border, text
  `--m-gold-hi`.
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
- Summary card pinned to the bottom of panel C (170 px, `--m-well`, radius 4, padding 10):
  - "Your setup" label; a 3-column table, rows 20 px, 12 px monospace values: Offence (Stab, Slash, Crush, Magic,
    Ranged), Defence (same five), Other (Strength, Ranged str, Magic dmg %, Prayer, Speed in ticks). Values from
    `ItemTables.combat` summed over the doll; unknown items count 0 and raise the slot warning.
  - Under it the warnings list (12 px, `--m-warn`, up to 3 lines, one per problem: "No food in inventory",
    "Crossbow has no bolts", "Shield removed: two-handed weapon").
  - Max hit / accuracy against the boss would go here when the engine exposes them (not specified here).
- The option groups scroll inside 556 - 44 - 170 - 12 = 330 px when a boss has many options; Jad's (1 choice,
  2 toggles, 1 choice: about 232 px) fit with no scroll.

### 3.8 Acceptance checks (for whoever builds it)
- At 1280x720, 1366x768, 1600x900 and 1920x1080 with the Jad encounter: no element's right or bottom edge is past its
  panel's inner edge (same measuring script as section 2), no panel scrolls, the Start button is fully visible.
- Search "shark", "saradomin brew", "dragon arrow", "ferocious", "salve", "void", "bl d hide" each return the
  expected items with icons; ArrowDown x2 + Enter equips the third result; Shift+Enter puts a potion in the
  inventory.
- Every control is reachable with Tab and shows the gold focus ring; contrast of all text >= 4.5:1.

### 3.9 Magic setup
- Runes (15 base, 8 combination) and both rune pouches are listed by `RUNE_ENTRIES` in `catalogue.ts` (they have no
  item-table row): found under All items and the Runes chip, inventory targets only, runes stack.
- A rune pouch slot's right-click menu has "Edit runes...": up to 3 rune types (Rune pouch) or 4 (Divine rune pouch, by the id in the slot), 1 to 16,000 each, saved on
  `loadout.runePouch` (`magicSetup.ts`), base and combination runes alike (wiki Divine rune pouch loadouts hold
  dust, steam and aether runes). The presets that hold 4 runes (Leviathan, Ocellus) carry the divine pouch.
  In a fight the pouch's "Open" lists its runes in the chatbox (`pouchLines`, `entries.ts`).
- The player panel's Magic tab picks the spellbook and, for a staff that can autocast from it, the autocast spell
  (`autocastSpells`); a book change drops an autocast of another book. Saved loadouts keep both.

### 3.10 Bank mode
A layer over the setup modal (`src/ui/screens/bankScreen.ts`, pure rules in `bank.ts`, styles `bankCss.ts`) that
edits the setup's own loadout: every change goes through the setup's `setLoadout`, so closing it (Done, X, Esc)
leaves the setup as edited. It has no Start button. The one-slot picker is unchanged.
- Left column: the equipment doll (click a worn item: off into the inventory, a stackable joins its stack, to the
  bank when the inventory is full), "Deposit worn items", a hint, and the Spellbook buttons (same state as the
  Magic tab, `withSpellbook`).
- Centre: a search box over the setup's catalogue (runes and rune pouches included), tabs All / Food / Potions /
  Runes / Gear taken from the catalogue's own category (food, potion, rune; anything with a worn slot is Gear), and
  a grid in two sections: "In loadouts" (every item worn, carried or in the rune pouch of any registered
  encounter's presets, variants included, and of the saved loadouts) then "Everything else", each in search order.
  The grid is virtualised (only rows in view are in the DOM) and is the only part that scrolls. Under it: a status
  line ("The inventory is full."), the Quantity row 1 / 5 / 10 / X / All with the X box (the choice lasts the
  session), and "N of M shown." (plus "Search or pick a tab to narrow." above 200).
- Withdraw (click, or right-click Withdraw-1 / 5 / 10 / X / All): an item that does not stack takes one free
  inventory slot each, All filling every free slot; a stackable (runes, ammo) takes one slot or joins its stack,
  with the amount as its quantity (All = 10,000, the bank here holds no counts).
- Shift-click a bank item or an inventory item, or right-click Wear: worn by the game's wear rule (`wornOff` in
  `src/shared/equip.ts`, the same function the engine's Wield / Wear uses): a two-handed weapon takes the shield off,
  a shield a two-handed weapon, the same ammo stacks. What comes off goes to the inventory, the worn item's own
  slot first, and to the bank when there is no room.
- Right column: the inventory (click: back to the bank; drag onto another slot: swap, same helper as the setup;
  right-click a rune pouch: the setup's pouch editor, its runes in the slot's tooltip), "Deposit inventory", Done.
  A deposited pouch keeps its runes on the loadout, as a banked pouch does.
- Fit: `bankFit` in `bank.ts` is the layout model (modal `min(100vw - 32px, 1360px)` x the setup's height, side
  columns 236 px, cells 40x36 + 4); `bank.test.ts` checks both side columns fit whole and the grid keeps at least 8
  rows at 1280x720, 1600x900 and 1920x1080, and that only the grid narrows down to 1000 px wide.
