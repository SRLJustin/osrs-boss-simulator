// Example content module (docs/adding-a-boss.md). Not in the registry; copy this folder to start a new boss.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type ItemStack, type Loadout } from '../../shared';
import { NPC_ID, REGION, SEQ } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });

// Item ids (engine items table): abyssal whip 4151, shark 385, super restore 3024.
const PRESETS: readonly Loadout[] = [{
  name: 'Melee (whip)',
  equipment: { weapon: one(4151) },
  inventory: [...Array(20).fill(one(385)), ...Array(8).fill(one(3024))].slice(0, INVENTORY_SIZE),
  stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 },
  unlocks: { deadeyeMysticVigour: false },
  quickPrayers: ['piety'],
}];

export const exampleEncounter: Encounter = {
  info: {
    id: 'example',
    name: 'Yt-HurKot',
    subtitle: 'Example encounter',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Yt-HurKot',
    tags: ['Example'],
    lobbyNpcId: NPC_ID,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: 'attacks', section: 'mechanics', label: 'Attacks', help: 'The npc attacks you.', default: true },
    ],
    presets: PRESETS,
    practice: [{ id: 'start', label: 'Start', kind: 'phase' }],
  },
  regions: () => [REGION],
  assets: () => ({ npcs: [NPC_ID], seqs: Object.values(SEQ), regions: [REGION] }),
  create: (ctx) => createFight(ctx),
};
