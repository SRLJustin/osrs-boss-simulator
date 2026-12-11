// Verzik Vitur, Theatre of Blood: Phase 2 and Phase 3, normal mode, solo (docs/bosses/verzik.md).
// The content module's export: verzikEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, BAS, HURT, NPC, REGION, SEQ, SOUND, SPOT, WEB_LOC } from './data';
import { createFight, PHASE_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids: toxic blowpipe 12926 (the venom for the Athanatos), divine super combat 23685, divine ranging 23733,
// brew 6685, super restore 3024, karambwan 3144, anglerfish 13441.
const BREW = 6685, RESTORE = 3024;
function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (number | null)[] = [12926, ...boost, ...Array(9).fill(BREW), ...Array(7).fill(RESTORE), ...Array(4).fill(13441), ...Array(6).fill(3144)];
  return {
    name, equipment, inventory: [...inv, ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE).map((x) => (x === null ? null : one(x))),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex,
  };
}

/** Each style a player brings to Verzik (W Theatre of Blood/Strategies "Recommended equipment"). */
const PRESETS: readonly Loadout[] = [
  setup('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, [23685], ['piety'], 1),
  setup('Twisted bow (Masori)', {
    head: one(27235), cape: one(22109), amulet: one(19547), ammo: { id: 11212, qty: 500 }, weapon: one(20997), body: one(27238),
    legs: one(27241), hands: one(26235), feet: one(31097), ring: one(25975),
  }, [23733], ['rigour'], 1),
  setup('Sanguinesti staff (Ancestral)', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(22323), body: one(21021), legs: one(21024),
    hands: one(31106), feet: one(13235), ring: one(25975),
  }, [], ['augury'], 0),
];

const toggle = (id: string, label: string, help: string): EncounterOptionDef => ({ kind: 'toggle', id, section: 'mechanics', label, help, default: true });

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  toggle('nylos', 'Nylocas', 'P2: the exploding nylo and the Athanatos; P3: the nylo special.'),
  toggle('slam', 'Body slam', 'P2: beside her, she may slam you 3 tiles away and stun you.'),
  toggle('webs', 'Webs', 'P3: she walks to the centre and spins webs that hold you.'),
  toggle('yellows', 'Power blast', 'P3: stand on the yellow pool when the blast lands.'),
  toggle('greenBall', 'Green ball', 'P3: 75% of your Hitpoints level, solo.'),
  toggle('tornado', 'Tornado', 'P3 enrage: a tornado follows you for half your hitpoints.'),
];

const P2_ONLY = ['slam'];
const P3_ONLY = ['webs', 'yellows', 'greenBall', 'tornado'];

export const verzikEncounter: Encounter = {
  info: {
    id: 'verzik',
    name: 'Verzik Vitur',
    subtitle: 'Theatre of Blood - Phase 2 and Phase 3',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Verzik_Vitur',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.p3,
    showcase: { seqs: [SEQ.p3Melee, SEQ.p3Magic, SEQ.p3Ranged], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'p2Matomenos', label: 'P2: 35% and the Matomenos', kind: 'phase' },
      { id: 'p2End', label: 'P2: the end and her final form', kind: 'phase' },
      { id: 'p3Enrage', label: 'P3: the enrage (20%)', kind: 'phase' },
      { id: 'nextSpecial', label: 'P3: next attack is the special', kind: 'action' },
      { id: 'spawnNylo', label: 'Spawn an exploding nylo', kind: 'action' },
    ],
    variants: {
      optionId: PHASE_OPTION,
      title: 'Choose a phase',
      list: [
        { value: 'Phase 2', label: 'Phase 2', key: '2', subtitle: 'Theatre of Blood - Verzik Phase 2', help: 'Urnbombs, lightning, nylos, the Matomenos and blood spells; then her final form.', presets: PRESETS, hide: P3_ONLY },
        { value: 'Phase 3', label: 'Phase 3', key: '3', subtitle: 'Theatre of Blood - Verzik Phase 3', help: 'Her final form: autos, nylos, webs, yellows, the green ball and the enrage.', presets: PRESETS, hide: P2_ONLY },
      ],
    },
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [
      ...Object.values(SEQ).flatMap((v) => (typeof v === 'number' ? [v] : Object.values(v))),
      BAS.p2, BAS.p3Stand, BAS.p3Walk, ...Object.values(BAS.nylo).flat(), ...BAS.athanatos, ...BAS.matomenos, BAS.tornado,
    ],
    spotAnims: Object.values(SPOT),
    regions: [REGION],
    locs: [WEB_LOC],
    sounds: [...new Set([...Object.values(SOUND).map((x) => x[0]), ...Object.values(HURT)])],
  }),
  create: (ctx) => createFight(ctx),
};
