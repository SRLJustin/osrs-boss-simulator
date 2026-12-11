// King Black Dragon in his lair (docs/bosses/kbd.md). The content module's export: kbdEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, ANTIFIRE_CHOICES, ANTIFIRE_OPTION, ANTIPOISON_OPTION, NPC_ID, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ammo = (id: number): ItemStack => ({ id, qty: 500 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (OpenRS2 cache names checked): anglerfish 13441, cooked karambwan 3144, super restore 3024, super combat
// potion 12695, divine ranging potion 23733. W Strategies "Equipment": an anti-dragon shield and Protect from
// Magic. The recorded kills wore Osmumten's fang and an avernic defender (no shield) under Protect from Magic.
// Not carried: antifire and antipoison potions (the sim has none: the Antifire and Antipoison options stand in).
const ANGLER = 13441;
const KARAMBWAN = 3144;
const RESTORE = 3024;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[]): Loadout {
  const inv = [boost, RESTORE, RESTORE, ...Array(15).fill(ANGLER), ...Array(8).fill(KARAMBWAN)];
  return {
    name, equipment, inventory: [...inv.map(one), ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers,
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Fang + anti-dragon shield (Bandos)', {
    head: one(11865), cape: one(21295), amulet: one(19553), weapon: one(26219), body: one(11832), shield: one(1540),
    legs: one(11834), hands: one(7462), feet: one(11840), ring: one(11773),
  }, 12695, ['protect_from_magic', 'piety']),
  setup('Fang + defender (as recorded)', {
    head: one(11865), cape: one(21295), amulet: one(1710), weapon: one(26219), body: one(29280), shield: one(22322),
    legs: one(29283), hands: one(7462), feet: one(11840), ring: one(11773),
  }, 12695, ['protect_from_magic', 'piety']),
  setup('Dragon hunter crossbow + ward (Crystal)', {
    head: one(23971), cape: one(22109), amulet: one(19547), weapon: one(21012), ammo: ammo(21944), body: one(23975), shield: one(22002),
    legs: one(23979), hands: one(7462), feet: one(13237), ring: one(11771),
  }, 23733, ['protect_from_magic', 'rigour']),
];

export const kbdEncounter: Encounter = {
  info: {
    id: 'kbd',
    name: 'King Black Dragon',
    subtitle: 'King Black Dragon Lair',
    wikiUrl: 'https://oldschool.runescape.wiki/w/King_Black_Dragon',
    // Unfinished until the shocking breath's stat drain exists (docs/bosses/kbd.md 9).
    tags: ['Boss'],
    lobbyNpcId: NPC_ID,
    showcase: { seqs: [SEQ.melee, SEQ.fire, SEQ.ice, SEQ.headbutt], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: ANTIFIRE_OPTION, section: 'preparation', label: 'Antifire', choices: ANTIFIRE_CHOICES, default: 'Super antifire',
        help: 'Dragonfire potion running: super stops his fire, plain cuts it; neither touches the toxic, shocking or icy breath.',
      },
      { kind: 'toggle', id: ANTIPOISON_OPTION, section: 'preparation', label: 'Antipoison', help: 'An antipoison running: the toxic breath cannot poison you.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'fire', label: 'Fiery breath next', kind: 'action' },
      { id: 'toxic', label: 'Toxic breath next', kind: 'action' },
      { id: 'shock', label: 'Shocking breath next', kind: 'action' },
      { id: 'ice', label: 'Icy breath next', kind: 'action' },
      { id: 'melee', label: 'Melee next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC_ID],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
