// Zalcano, the demon in the prison under Prifddinas (docs/bosses/zalcano.md). The content module's export: zalcanoEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { STAGE_SEQ, ITEM, LOC, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { LEVEL_CHOICES, LEVEL_OPTION, SUPPLY_CHOICES, SUPPLY_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (cache item index): dragon pickaxe 11920, crystal pickaxe 23680, graceful hood 11850, top 11854, legs 11856, gloves
// 11858, boots 11860, max cape 13342, Varrock armour 4 13107, Saradomin brew(4) 6685. The recorded player (R t0) wore
// a dragon pickaxe, graceful, a max cape and Varrock armour 4 and carried 5 brews and 4 staminas (stamina potions have
// no item row here, so they are left out).
const BREW = 6685;
const inv = (ids: readonly number[]): (ItemStack | null)[] => [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
const GRACEFUL = { head: one(11850), body: one(11854), legs: one(11856), hands: one(11858), feet: one(11860) };

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[]): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers: [], styleIndex: 0 };
}

const PRESETS: readonly Loadout[] = [
  setup('Dragon pickaxe (recorded)', { ...GRACEFUL, cape: one(13342), weapon: one(11920), body: one(13107) }, [BREW, BREW, BREW, BREW, BREW]),
  setup('Crystal pickaxe', { ...GRACEFUL, cape: one(13342), weapon: one(23680), body: one(13107) }, Array<number>(8).fill(BREW)),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  {
    kind: 'choice', id: SUPPLY_OPTION, section: 'mechanics', label: 'Tephra', choices: SUPPLY_CHOICES, default: 'Gather',
    help: 'Gather: Mine the glowing rock, Refine at the furnace and Imbue at the altar. Supplied: a stack of 50 imbued tephra at the start and after each shockwave.',
  },
  { kind: 'choice', id: LEVEL_OPTION, section: 'mechanics', label: 'Skill levels', help: 'Mining, Smithing and Runecraft: the tephra and mining max hits.', choices: LEVEL_CHOICES, default: '99' },
];

export const zalcanoEncounter: Encounter = {
  info: {
    id: 'zalcano',
    name: 'Zalcano',
    subtitle: "Zalcano's Prison, Prifddinas",
    wikiUrl: 'https://oldschool.runescape.wiki/w/Zalcano',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.zalcano,
    showcase: { seqs: [SEQ.rockfall, SEQ.symbols, SEQ.formation, SEQ.golem], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'down', label: 'Break her armour', kind: 'phase' },
      { id: 'tephra', label: 'Fill imbued tephra', kind: 'action' },
      { id: 'boulders', label: 'Boulders', kind: 'action' },
      { id: 'pebbles', label: 'Pebbles', kind: 'action' },
      { id: 'symbols', label: 'Demonic symbols', kind: 'action' },
      { id: 'golem', label: 'Golem', kind: 'action' },
      { id: 'formation', label: 'Rock formation', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.zalcano, NPC.weak, NPC.golem],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    locs: Object.values(LOC),
    objs: Object.values(ITEM),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
