// The Leviathan, Desert Treasure II: the awakened fight and the post-quest one (docs/bosses/leviathan.md).
// The content module's export: leviathanEncounter.

import { HINT_ARROW_SPRITE, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { MODE_OPTION, NPC, ORB, REGION, RUBBLE, SEQ, SOUND, SPOT } from './data';
import { createFight, OV } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids: divine ranging 23733, divine rune pouch 27281 (blood 565, death 560, soul 566, air 556 for the shadow
// spells), anglerfish 13441, brew 6685, super restore 3024, toxic blowpipe 12926.
const BREW = 6685, RESTORE = 3024;
function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, extra: number[], quickPrayers: Prayer[]): Loadout {
  const inv: number[] = [...extra, 23733, 27281, ...Array(4).fill(13441), ...Array(9).fill(BREW), ...Array(12).fill(RESTORE)];
  return {
    name, equipment, inventory: [...inv.map(one), ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 1,
    runePouch: [565, 560, 566, 556].map((id) => ({ id, qty: 16000 })), spellbook: 'ancient',
  };
}

/** Ranged setups of the wiki's The_Leviathan/Strategies (oldid 15384268), on the Ancient Magicks for the stun. */
const PRESETS: readonly Loadout[] = [
  setup('Twisted bow (Masori)', {
    head: one(27235), cape: one(28951), amulet: one(19547), ammo: { id: 11212, qty: 500 }, weapon: one(20997), body: one(27238),
    legs: one(27241), hands: one(26235), feet: one(13237), ring: one(28310),
  }, [12926], ['rigour']),
  setup('Zaryte crossbow (Masori)', {
    head: one(27235), cape: one(28951), amulet: one(19547), ammo: { id: 21944, qty: 500 }, weapon: one(26374), shield: one(21000),
    body: one(27238), legs: one(27241), hands: one(26235), feet: one(13237), ring: one(28310),
  }, [12926], ['rigour']),
  setup("Budget (Armadyl crossbow)", {
    head: one(1169), cape: one(10499), amulet: one(1712), ammo: { id: 21944, qty: 500 }, weapon: one(11785), body: one(2503),
    legs: one(2497), hands: one(2491), feet: one(6328), ring: one(11771),
  }, [], ['eagle_eye']),
];

const toggle = (id: string, section: 'mechanics' | 'assists', label: string, help: string): EncounterOptionDef => ({ kind: 'toggle', id, section, label, help, default: true });

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  toggle('tornado', 'mechanics', 'Tornado', 'Awakened: at 50% a tornado follows you and hits when it reaches you.'),
  toggle(OV.hitSquares, 'assists', 'Hit squares', 'Its tiles and its bite reach.'),
  toggle(OV.pathfinder, 'assists', 'Pathfinder', 'The abyssal pathfinder\'s aura and a hint arrow to it.'),
  toggle(OV.barrage, 'assists', 'Shadow spell reminder', '"Shadow Barrage" on it while the orbs are at their fastest.'),
  toggle(OV.timers, 'assists', 'Timers', 'Stun (S) and lightning (L) ticks on it, debris (R / E) on you.'),
  toggle(OV.fallen, 'assists', 'Fallen rocks', 'The rubble left on the floor.'),
  toggle(OV.falling, 'assists', 'Falling rocks', 'Each falling or thrown rock tile, counted to the last tick to step off.'),
  toggle(OV.sparks, 'assists', 'Lightning sparks', 'Each spark tile, counted to its landing.'),
  toggle(PRAYER_HELPER_OPTION, 'assists', 'Prayer helper', 'The protection prayer for each orb, on the tick it hits.'),
];

export const leviathanEncounter: Encounter = {
  info: {
    id: 'leviathan',
    name: 'The Leviathan',
    subtitle: 'Desert Treasure II - The Scar',
    wikiUrl: 'https://oldschool.runescape.wiki/w/The_Leviathan',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.boss,
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'fast', label: 'Volley: the fastest orbs', kind: 'phase' },
      { id: 'tornado', label: 'Awakened: the tornado (50%)', kind: 'phase' },
      { id: 'enrage', label: 'Enrage (20%)', kind: 'phase' },
      { id: 'stun', label: 'Stun it now', kind: 'action' },
    ],
    variants: {
      optionId: MODE_OPTION,
      title: 'Choose a mode',
      list: [
        { value: 'Awakened', label: 'Awakened', key: 'a', subtitle: 'Desert Treasure II - Awakened', help: '2,700 hitpoints, harder hits, a tornado at 50%, a + of rubble, 1-tick enrage.', presets: PRESETS },
        { value: 'Normal', label: 'Normal', key: 'n', subtitle: 'Desert Treasure II - Post-quest', help: '900 hitpoints: the volleys, specials and enrage of the post-quest fight.', presets: PRESETS, hide: ['tornado'] },
      ],
    },
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: [
      ...Object.values(ORB).flatMap((o) => [o.proj, o.slow, o.fast]),
      ...Object.values(SPOT).flatMap((v) => (typeof v === 'number' ? [v] : [...v])),
    ],
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: [RUBBLE.id],
    sprites: [HINT_ARROW_SPRITE],
  }),
  create: (ctx) => createFight(ctx),
};
