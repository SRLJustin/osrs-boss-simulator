// Guardians, Chambers of Xeric, solo (docs/bosses/stone-guardians.md). The content module's export: stoneGuardiansEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { STAGE_SEQ, BLOCKERS, MINING_LEVELS, MODES, NPC, PLANE, REGION, ROCK, SEQ, SOUND } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (item tables): super combat 12695, Saradomin brew 6685, super restore 3024, shark 385, prayer potion 2434.
// The wiki's Guardians setup is the best pickaxe on hand; Smash (style 2) is the crush style the statues are weak to.
const SUPER_COMBAT = 12695, BREW = 6685, RESTORE = 3024, SHARK = 385, PRAYER = 2434;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[]): Loadout {
  const inv = [...inventory.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
  return { name, equipment, inventory: inv, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['piety'], styleIndex: 2 };
}

const PRESETS: readonly Loadout[] = [
  setup('Dragon pickaxe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(11920), body: one(26384), shield: one(22322),
    legs: one(26386), hands: one(22981), feet: one(13239), ring: one(28307),
  }, [SUPER_COMBAT, ...Array<number>(8).fill(BREW), ...Array<number>(6).fill(RESTORE), ...Array<number>(8).fill(SHARK)]),
  setup('Rune pickaxe (Fighter torso)', {
    head: one(10828), cape: one(6570), amulet: one(6585), weapon: one(1275), body: one(10551), shield: one(12954),
    legs: one(11834), hands: one(7462), feet: one(11840), ring: one(11773),
  }, [SUPER_COMBAT, ...Array<number>(4).fill(PRAYER), ...Array<number>(18).fill(SHARK)]),
];

const mech = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'mechanics', label, help, default: true }) as const;

export const stoneGuardiansEncounter: Encounter = {
  info: {
    id: 'stone-guardians',
    name: 'Guardians',
    subtitle: 'Chambers of Xeric - Solo',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Guardian_(Chambers_of_Xeric)',
    tags: ['Raid'],
    lobbyNpcId: NPC.left,
    showcase: { seqs: [SEQ.cleave, SEQ.stomp], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'mode', section: 'preparation', label: 'Mode', help: 'Challenge Mode statues have more hitpoints, hit harder and attack every 5 ticks.', choices: MODES, default: 'Normal' },
      { kind: 'choice', id: 'mining', section: 'preparation', label: 'Mining level', help: 'Sets their hitpoints (151 + Mining) and scales every pickaxe hit.', choices: MINING_LEVELS, default: '99' },
      mech('cleave', 'Cleave', 'A slash at you while you stand beside a statue.'),
      mech('stomp', 'Falling rocks', 'A stomp drops a rock on the 3x3 around your tile; run two tiles out to dodge it.'),
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Both statues', kind: 'phase' },
      { id: 'oneLeft', label: 'One statue left', kind: 'phase' },
      { id: 'nextCleave', label: 'Next attack: cleave', kind: 'action' },
      { id: 'nextStomp', label: 'Next attack: falling rock', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [SEQ.stand, SEQ.deadStand, SEQ.cleave, SEQ.stomp, SEQ.block, SEQ.death],
    spotAnims: [ROCK.projectile, ROCK.impact],
    sounds: Object.values(SOUND),
    locs: [BLOCKERS.id],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
