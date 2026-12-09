// The Mad Angel, post-quest boss of Ardeaglais (docs/bosses/mad-angel.md). The content module's export: madAngelEncounter.

import { INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { SPECIAL_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): divine super combat 23685, prayer potion 2434, anglerfish 13441, Book of the Dead
// 25818, divine rune pouch 27281 (blood 565, fire 554, aether 30843, death 560). W Mad Angel/Strategies: melee, Protect
// from Melee for her swings and Protect from Magic for the smite; Obligator is two-handed (no shield); the granite
// hammer is its golembane weapon (the sim has no golembane bonus: UNVERIFIED how much it adds).
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, spec: number, extra: number[]): Loadout {
  const gear = [one(spec), ...extra.map(one), ...Array(8 - extra.length).fill(one(2434)), one(23685), one(25818)];
  const inv: (ItemStack | null)[] = [...gear, ...Array(INVENTORY_SIZE - 1 - gear.length).fill(one(13441)), one(27281)];
  return {
    name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false },
    quickPrayers: ['piety', 'protect_from_melee'], runePouch: [565, 554, 30843, 560].map((id) => ({ id, qty: 16000 })), spellbook: 'arceuus',
  };
}

const PRESETS: readonly Loadout[] = [
  preset('Melee (Obligator)', {
    head: one(24419), cape: one(21295), amulet: one(29801), weapon: one(34715), body: one(24420), legs: one(24421),
    hands: one(22981), feet: one(31097), ring: one(28307), ammo: one(22947),
  }, 33631, []),
  preset('Melee (Granite hammer)', {
    head: one(29028), cape: one(6570), amulet: one(6585), weapon: one(21742), body: one(29022), shield: one(12954),
    legs: one(29025), hands: one(7462), feet: one(11840), ring: one(11773),
  }, 11804, [1434]),
];

const toggle = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'mechanics', label, help, default: true }) as const;

export const madAngelEncounter: Encounter = {
  info: {
    id: 'mad-angel',
    name: 'Mad Angel',
    subtitle: 'Post-quest - Ardeaglais',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Mad_Angel',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.boss,
    options: [
      ...SETUP_OPTIONS,
      toggle(SPECIAL_OPTION.blast, 'Blast', 'The ball of light: stand on its shadow to bounce it back to her.'),
      toggle(SPECIAL_OPTION.sweep, 'Sweep', "Her sword's cleaves: step to the side opposite the sword, or behind her."),
      toggle(SPECIAL_OPTION.smite, 'Smite', 'Her lightning: Protect from Magic on the tick it strikes.'),
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'Protect from Melee for her swings; the explosion and the smite counted to their tick.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'enrage', label: 'Enrage (hp 350)', kind: 'phase' },
      { id: 'blast', label: 'Blast next', kind: 'action' },
      { id: 'sweep', label: 'Sweep next', kind: 'action' },
      { id: 'smite', label: 'Smite next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.boss],
    seqs: [
      SEQ.stand, SEQ.wake, SEQ.melee, SEQ.smite, SEQ.smiteEnraged, SEQ.blast, SEQ.death,
      ...Object.values(SEQ.sweep).flatMap((side) => Object.values(side)),
    ],
    spotAnims: Object.values(SPOT),
    sounds: [SOUND.bounce, SOUND.bounceHit, SOUND.explosion],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
