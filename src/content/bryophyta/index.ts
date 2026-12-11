// Bryophyta, the moss giantess, in her lair under the Varrock Sewers (docs/bosses/bryophyta.md). Export: bryophytaEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, BRYO_SEQ, GROWTHLING_SEQ, NPC, PRUNE, REGION, SOUND, SPAWN_SOUND, SPOT } from './data';
import { GROWTHLINGS_OPTION, POISON_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
/** The wiki's free-to-play floor: "at least 50 strength, attack, and defence", 37 Prayer and 59 Magic for Fire Blast. */
const F2P = { attack: 60, strength: 60, defence: 60, ranged: 60, magic: 60, prayer: 43, hitpoints: 60, agility: 50 };

// Item ids (cache item index): rune axe 1359, dragon axe 6739, swordfish 373, shark 385, strength potion 113, prayer
// potion 2434, super combat 12695; runes air 556, fire 554, death 560. The F2P sets are the wiki's Strategy text (green
// d'hide, rune full helm and kiteshield, amulet of power, rune scimitar; Fire Blast with a fire staff); the members set
// is the recorded one (Scythe of Vitur with an axe to swap to), the rest of its gear UNVERIFIED (the transcript shows
// only seqs).
const I = { runeAxe: 1359, dragonAxe: 6739, swordfish: 373, shark: 385, strength: 113, prayer: 2434, superCombat: 12695 } as const;
const FIRE_BLAST = { spell: 3307, defensive: false } as const;

function inventory(items: readonly ItemStack[]): (ItemStack | null)[] {
  return [...items, ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: readonly ItemStack[], stats: Loadout['stats'], quickPrayers: Prayer[], extra: Partial<Loadout> = {}): Loadout {
  return { name, equipment, inventory: inventory(inv), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, ...extra };
}

const PRESETS: readonly Loadout[] = [
  setup('F2P melee (rune scimitar)', {
    head: one(1163), amulet: one(1731), weapon: one(1333), body: one(1135), shield: one(1201), legs: one(1099), hands: one(1065), feet: one(1061),
  }, [one(I.runeAxe), one(I.strength), one(I.strength), ...many(I.swordfish, 25).map(one)], F2P, ['protect_from_magic'], { styleIndex: 1 }),
  setup('F2P magic (Fire Blast)', {
    head: one(579), amulet: one(1727), weapon: one(1387), body: one(577), legs: one(1011), hands: one(1065), feet: one(1061),
  }, [one(I.runeAxe), { id: 556, qty: 1000 }, { id: 554, qty: 1000 }, { id: 560, qty: 300 }, ...many(I.swordfish, 24).map(one)], F2P,
  ['protect_from_magic'], { styleIndex: 0, spellbook: 'standard', autocast: FIRE_BLAST }),
  setup('Melee (Scythe of Vitur)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386), hands: one(22981),
    feet: one(13239), ring: one(28307),
  }, [one(I.dragonAxe), one(I.superCombat), one(I.prayer), one(I.prayer), ...many(I.shark, 24).map(one)], ALL_99, ['protect_from_magic', 'piety'], { styleIndex: 1 }),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  {
    kind: 'toggle', id: GROWTHLINGS_OPTION, section: 'mechanics', label: 'Growthlings',
    help: 'Once she has lost a quarter of her hitpoints, your attacks can make her summon three growthlings. Wield an axe or magic secateurs to cut them down.',
    default: true,
  },
  {
    kind: 'toggle', id: POISON_OPTION, section: 'mechanics', label: 'Poison',
    help: 'On members worlds her hits can poison you, starting at 8. Turn it off for a free-to-play world.',
    default: true,
  },
];

export const bryophytaEncounter: Encounter = {
  info: {
    id: 'bryophyta',
    name: 'Bryophyta',
    subtitle: "Bryophyta's lair, Varrock Sewers",
    wikiUrl: 'https://oldschool.runescape.wiki/w/Bryophyta',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.bryophyta,
    showcase: { seqs: [BRYO_SEQ.melee, BRYO_SEQ.magic], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'growthlings', label: 'Summon growthlings', kind: 'action' },
      { id: 'heal', label: 'Heal Bryophyta', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.bryophyta, NPC.growthling],
    seqs: [...Object.values(BRYO_SEQ), ...Object.values(GROWTHLING_SEQ), PRUNE.seq],
    spotAnims: Object.values(SPOT),
    sounds: [SPAWN_SOUND.id, ...Object.values(SOUND), ...PRUNE.sounds],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
