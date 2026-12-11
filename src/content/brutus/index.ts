// Brutus, the bull of the Lumbridge cow field (docs/bosses/brutus.md). The content module's export: brutusEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type AssetManifest, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, NPC, REGIONS, SEQ, SOUND, SPOT } from './data';
import { FIRST_SPECIALS, FIRST_SPECIAL_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const inventory = (items: readonly number[]): (ItemStack | null)[] =>
  [...items.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);

const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
/** A free-to-play player around the levels the wiki's free-to-play setups suit (UNVERIFIED as typical). */
const F2P = { attack: 60, strength: 60, defence: 50, ranged: 50, magic: 40, prayer: 31, hitpoints: 55, agility: 30 };

/** Item ids (cache): the wiki Strategies setups' first picks (oldid 15403476). */
const I = {
  swordfish: 373, strengthPotion: 113, shark: 385, prayerPotion: 2434, divineSuperCombat: 23685,
} as const;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: (ItemStack | null)[], quickPrayers: Prayer[], stats: Loadout['stats'], styleIndex = 1): Loadout {
  return { name, equipment, inventory: inv, stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  // W "Recommended equipment for Melee (free-to-play)": rune full helm, amulet of strength, red cape, rune
  // chainbody / plateskirt, rune scimitar, rune kiteshield, leather gloves; leather boots for the decorative boots.
  setup('Melee (free-to-play)', {
    head: one(1163), amulet: one(1725), cape: one(1007), body: one(1113), legs: one(1093), weapon: one(1333), shield: one(1201),
    hands: one(1059), feet: one(1061),
  }, inventory([...many(I.strengthPotion, 2), ...many(I.swordfish, INVENTORY_SIZE)]), ['protect_from_melee', 'ultimate_strength', 'incredible_reflexes'], F2P),
  // W "Recommended equipment for Ranged (free-to-play)": coif, amulet of power, green d'hide, maple shortbow, adamant arrows.
  setup('Ranged (free-to-play)', {
    head: one(1169), amulet: one(1731), cape: one(1007), body: one(1135), legs: one(1099), weapon: one(853), hands: one(1065), feet: one(1061),
    ammo: { id: 890, qty: 500 },
  }, inventory(many(I.swordfish, INVENTORY_SIZE)), ['protect_from_melee'], F2P),
  // W "Recommended equipment for Melee (high level)": Torva, amulet of torture (rancour is not in every cache), infernal
  // cape, Scythe of Vitur, ferocious gloves, primordial boots, Ultor ring; divine super combats and prayer potions.
  setup('Melee (high level)', {
    head: one(26382), amulet: one(19553), cape: one(21295), body: one(26384), legs: one(26386), weapon: one(22325), hands: one(22981),
    feet: one(13239), ring: one(28307),
  }, inventory([...many(I.divineSuperCombat, 2), ...many(I.prayerPotion, 4), ...many(I.shark, INVENTORY_SIZE)]), ['protect_from_melee', 'piety'], ALL_99),
];

export const brutusEncounter: Encounter = {
  info: {
    id: 'brutus',
    name: 'Brutus',
    subtitle: 'The bull of the Lumbridge cow field',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Brutus',
    tags: ['Boss'],
    lobbyNpcId: NPC.brutus,
    showcase: { seqs: [SEQ.attack, SEQ.stomp, SEQ.charge], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: FIRST_SPECIAL_OPTION, section: 'mechanics', label: 'First special', choices: FIRST_SPECIALS, default: 'Random',
        help: 'His first special after two basic attacks. They alternate after it.',
      },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start of the fight', kind: 'phase' },
      { id: 'safespot', label: 'Between the troughs', kind: 'phase' },
      { id: 'charge', label: 'Charge now', kind: 'action' },
      { id: 'stomp', label: 'Stomp now', kind: 'action' },
    ],
  },
  regions: () => [...REGIONS],
  assets: (): AssetManifest => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [...REGIONS],
  }),
  create: (ctx) => createFight(ctx),
};
