// The Pestilent Bloat, Theatre of Blood room 2 (docs/bosses/bloat.md). The content module's export: bloatEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, MODES, NPC, PARTY_LABELS, PLANES, REGION, SEQ, SOUND, SPOT, type Mode } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, anglerfish 13441, karambwan 3144, divine super
// combat 23685. He is fought in melee (ranged +800 / magic +600 defence, wiki); styleIndex 1 = the slash style.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [one(23685), ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(9).fill(one(13441)), ...Array(4).fill(one(3144))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, ['piety'], 1),
  preset('Budget (Whip)', {
    head: one(10828), cape: one(6570), amulet: one(24780), weapon: one(4151), body: one(11832), shield: one(12954),
    legs: one(11834), hands: one(7462), feet: one(11840), ring: one(11773),
  }, ['piety'], 1),
];

const modeOf = (o: Record<string, unknown>): Mode => MODES.find((m) => m === o.mode) ?? 'Normal';

export const bloatEncounter: Encounter = {
  info: {
    id: 'bloat',
    name: 'Pestilent Bloat',
    subtitle: 'Theatre of Blood - Room 2',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Pestilent_Bloat',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.Normal,
    showcase: { seqs: [SEQ.walk, SEQ.sleep], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'mode', section: 'preparation', label: 'Mode', help: 'Normal or Hard mode: hard drops flesh all fight long and turns more often.', choices: [...MODES], default: 'Normal' },
      { kind: 'choice', id: 'party', section: 'preparation', label: 'Party', help: 'Team size: his hitpoints.', choices: [...PARTY_LABELS], default: '4-man' },
      { kind: 'toggle', id: 'teamDamage', section: 'mechanics', label: 'Teammates attack', help: 'Your teammates hit him while he is down (about 5 damage a tick each).', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'down', label: 'Shut down (stomp)', kind: 'phase' },
      { id: 'run', label: 'Below 60% (runs)', kind: 'phase' },
      { id: 'low', label: 'Below 40% (walk / run swaps)', kind: 'phase' },
      { id: 'flesh', label: 'Drop flesh', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => PLANES,
  assets: (options) => ({
    npcs: [...new Set([NPC.Normal, NPC[modeOf(options)]])],
    seqs: Object.values(SEQ),
    spotAnims: [SPOT.fliesLarge, ...SPOT.flesh, SPOT.stunned, SPOT.splat],
    sounds: [SOUND.stomp, SOUND.splat, ...SOUND.flies],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
