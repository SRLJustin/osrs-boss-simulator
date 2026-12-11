// The Nylocas and Nylocas Vasilias, Theatre of Blood room 3 (docs/bosses/nylocas.md). Export: nylocasEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, ALL_NPCS, ALL_SEQS, ALL_SPOTS, ATTACK_SEQ, BOSS, PARTY_LABELS, PLANE, REGION, ROLE_LABELS, SOUND, SPAWN_SEQ } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, anglerfish 13441, bastion 22461,
// divine super combat 23685, magic potion 3040, toxic blowpipe 12926, sanguinesti staff 22323, scythe 22325.
// Each role brings switches for the other styles (wiki Theatre of Blood/Strategies, The Nylocas).
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, switches: number[], boost: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [...switches.map(one), one(boost), ...Array(9).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(10).fill(one(13441))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset('Melee (Scythe, Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, [12926, 22323], 23685, ['piety'], 1),
  preset('Ranged (Blowpipe, Masori)', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(12926), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310),
  }, [22325, 22323], 22461, ['rigour'], 1),
  preset('Magic (Sanguinesti, Ancestral)', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(22323), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
  }, [22325, 12926], 3040, ['augury'], 0),
];

export const nylocasEncounter: Encounter = {
  info: {
    id: 'nylocas',
    name: 'Nylocas Vasilias',
    subtitle: 'Theatre of Blood - Room 3',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Nylocas_Vasilias',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: BOSS.melee,
    showcase: { seqs: [ATTACK_SEQ.melee, SPAWN_SEQ], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'party', section: 'preparation', label: 'Party', help: 'Team size: nylocas, pillar and boss hitpoints, and how many teammates help.', choices: [...PARTY_LABELS], default: 'Trio' },
      { kind: 'choice', id: 'role', section: 'preparation', label: 'Your role', help: 'The nylocas you kill; teammates take the other styles.', choices: [...ROLE_LABELS], default: 'Melee' },
      { kind: 'toggle', id: 'teamDamage', section: 'mechanics', label: 'Teammates attack', help: 'Your teammates kill nylocas of their styles and hit the boss in their forms.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Wave 1', kind: 'phase' },
      { id: 'wave16', label: 'Wave 16 (flashing nylocas)', kind: 'phase' },
      { id: 'wave21', label: 'Wave 21 (cap 24)', kind: 'phase' },
      { id: 'boss', label: 'Nylocas Vasilias', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: ALL_NPCS,
    seqs: ALL_SEQS,
    spotAnims: ALL_SPOTS,
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
