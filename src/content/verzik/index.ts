// Verzik Vitur, Theatre of Blood: Phase 2 and Phase 3, normal mode, solo (docs/bosses/verzik.md).
// The content module's export: verzikEncounter.

import { ATTACK_TILES_OPTION, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { BAS, HURT, NPC, REGION, SEQ, SOUND, SPOT, WEB_LOC } from './data';
import { createFight, OV, PHASE_OPTION } from './fight';
import { OVERLAY_SPRITES } from './overlay';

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

const toggle = (id: string, section: 'mechanics' | 'assists', label: string, help: string, def = true): EncounterOptionDef =>
  ({ kind: 'toggle', id, section, label, help, default: def });

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  toggle('nylos', 'mechanics', 'Nylocas', 'P2: the exploding nylo and the Athanatos; P3: the nylo special.'),
  toggle('slam', 'mechanics', 'Body slam', 'P2: beside her, she may slam you 3 tiles away and stun you.'),
  toggle('webs', 'mechanics', 'Webs', 'P3: she walks to the centre and spins webs that hold you.'),
  toggle('yellows', 'mechanics', 'Power blast', 'P3: stand on the yellow pool when the blast lands.'),
  toggle('greenBall', 'mechanics', 'Green ball', 'P3: 75% of your Hitpoints level, solo.'),
  toggle('tornado', 'mechanics', 'Tornado', 'P3 enrage: a tornado follows you for half your hitpoints.'),
  toggle(OV.ticks, 'assists', 'Attack ticks', 'The ticks to her next attack at her feet, red on 2.'),
  toggle(OV.tiles, 'assists', 'Verzik tiles', 'Her tiles; red in P3 while she targets you.'),
  toggle(OV.nextSpec, 'assists', 'Next special', 'P3, an icon of her next special and the attacks to it.'),
  toggle(OV.bombs, 'assists', 'Urnbomb tiles', 'Each P2 urnbomb tile, counted to the last tick to step off.'),
  toggle(OV.nylos, 'assists', 'Exploding nylo tiles', 'Each exploding nylo 2 tiles past its size, 1 once it chases you, and its tiles to you.'),
  toggle(OV.red, 'assists', 'Matomenos tiles', 'Each Matomenos and its 30-tick count.'),
  toggle(OV.purple, 'assists', 'Athanatos tiles', 'The Athanatos and its 50-tick count.'),
  toggle(OV.yellows, 'assists', 'Yellow pools', 'The pool counted to the last tick to reach it, with a hint arrow.'),
  toggle(OV.webHint, 'assists', 'Web hint arrow', 'A hint arrow to the start of the web run as she spins.'),
  toggle(OV.green, 'assists', 'Green ball ticks', 'Your tile and outline, the ticks to its impact.'),
  toggle(OV.tornado, 'assists', 'Tornado tile', 'Your tornado\'s true tile.'),
  toggle(ATTACK_TILES_OPTION, 'assists', 'Attack tiles', 'Left-click a tile under Verzik to attack her.'),
  toggle(PRAYER_HELPER_OPTION, 'assists', 'Prayer helper', 'Missiles for a P2 bomb on your tile, Magic below 35%, P3 Magic / Missiles per projectile.'),
];

const P2_ONLY = ['slam', OV.bombs, OV.red, OV.purple];
const P3_ONLY = ['webs', 'yellows', 'greenBall', 'tornado', OV.nextSpec, OV.yellows, OV.green, OV.tornado, OV.webHint];

export const verzikEncounter: Encounter = {
  info: {
    id: 'verzik',
    name: 'Verzik Vitur',
    subtitle: 'Theatre of Blood - Phase 2 and Phase 3',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Verzik_Vitur',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.p3,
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
    sprites: [...OVERLAY_SPRITES],
  }),
  create: (ctx) => createFight(ctx),
};
