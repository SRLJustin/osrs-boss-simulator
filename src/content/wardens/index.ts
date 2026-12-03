// Wardens P3 and P4, Tombs of Amascut (docs/bosses/wardens.md), solo. The content module's export: wardensEncounter.

import { INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { COLLAPSE_SOUNDS, LOC, NPC, PLANE, RAID_LEVELS, REGION, SEQ, SIDES, INVOCATIONS, SOUND, SPOT, STAGES, STAND } from './data';
import { createFight, INVOCATION_OPTION, OV } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids: brew 6685, super restore 3024, anglerfish 13441, divine super combat 23685, bastion 22461. The fang
// (26219) is the warden weapon of choice and the only style that reverses the siphons (melee); a Twisted bow
// main carries the fang and a defender for them.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, switches: number[], boost: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [...switches.map(one), one(boost), ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(13).fill(one(13441))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset("Osmumten's fang (Torva)", {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(26219), body: one(26384), shield: one(22322), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, [], 23685, ['piety'], 0),
  preset('Twisted bow + fang', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, [26219, 22322], 22461, ['rigour'], 1),
];

const ov = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'assists', label, help, default: true }) as const;
const flat = (o: object): number[] => Object.values(o).flatMap((v) => (typeof v === 'number' ? [v] : Array.isArray(v) ? v.flatMap((x) => (typeof x === 'number' ? [x] : flat(x as object))) : flat(v as object)));

export const wardensEncounter: Encounter = {
  info: {
    id: 'wardens',
    name: 'The Wardens',
    subtitle: 'Tombs of Amascut - P3 and P4',
    wikiUrl: "https://oldschool.runescape.wiki/w/Tumeken's_Warden",
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.Tumeken.warden,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'stage', section: 'preparation', label: 'Stage', help: 'Whole fight: P3, then P4 from the enrage at 5%, as in game. Phase 3 ends at the enrage; Phase 4 starts at it.', choices: [...STAGES], default: 'Whole fight' },
      { kind: 'choice', id: 'warden', section: 'preparation', label: 'Warden', help: "Tumeken's brings Zebak's and Ba-Ba's phantoms, Elidinis' brings Akkha's and Kephri's.", choices: [...SIDES], default: 'Tumeken' },
      { kind: 'choice', id: 'raidLevel', section: 'preparation', label: 'Raid level', help: 'Her hitpoints (x 1 + level/250) and the damage of every attack (up to x2.5).', choices: [...RAID_LEVELS], default: '300' },
      { kind: 'choice', id: 'invocation', section: 'mechanics', label: 'Speed invocation', help: 'Slams every 7 ticks (6 once she is under half hp); Overclocked 5, Overclocked 2 4, Insanity 3. Insanity also speeds the phantoms, Ba-Ba\'s boulders, siphon release and floor collapse. Blazing Tombs I and II add 200 raid levels each.', choices: [...INVOCATIONS], default: 'None' },
      { kind: 'toggle', id: INVOCATION_OPTION.aerialAssault, section: 'mechanics', label: 'Aerial Assault', help: "Kephri's Phantom's bombs explode on a 3x3 (off: one tile).", default: true },
      { kind: 'toggle', id: INVOCATION_OPTION.quietPrayers, section: 'mechanics', label: 'Quiet Prayers', help: 'Protection prayers are 10% less effective: a protected phantom attack still chips up to a tenth of its max.', default: false },
      { kind: 'toggle', id: INVOCATION_OPTION.deadlyPrayers, section: 'mechanics', label: 'Deadly Prayers', help: 'Every hit you take drains prayer by a fifth of its damage.', default: false },
      ov(OV.slam, 'Slam columns', 'The safe column of the next slam in green, the others in orange.'),
      ov(OV.ticks, 'Warden ticks', 'Ticks to the next slam, or to the siphons\' release.'),
      ov(OV.marker, 'Warden marker', 'Her tiles, grey while she charges.'),
      ov(OV.siphons, 'Siphon markers', 'Each energy siphon, grey once reversed.'),
      ov(OV.landing, 'Siphon landings', 'Where each siphon lands, counted to it.'),
      ov(OV.phantoms, 'Phantom markers', "Each phantom's tiles, Akkha's in its style colour."),
      ov(OV.phantomTicks, 'Phantom ticks', "Ticks to each phantom's next attack."),
      ov(OV.ground, 'Boulders and bombs', "Ba-Ba's boulders and Kephri's bombs, counted to the hit."),
      ov(OV.lightning, 'Red lightning', 'Each P4 lightning tile, counted to the strike, in three colours by tick.'),
      ov(OV.collapse, 'Floor collapse', 'The next P4 floor row to fall, counted to its first tile.'),
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: "The protection prayer for each phantom attack (Zebak's rock, Akkha's shot).", default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'enrage', label: 'Phase 4 (enrage)', kind: 'phase' },
      { id: 'siphons', label: 'Next slam: siphons', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: [...new Set([...SIDES.flatMap((s) => Object.values(NPC[s])), NPC.amascut, NPC.amascutEnraged, NPC.siphon, NPC.siphonReversed])],
    seqs: [...new Set([...flat(SEQ), ...Object.values(STAND)])],
    spotAnims: [...new Set(flat(SPOT))],
    sounds: [...Object.values(SOUND).map(([id]) => id), ...COLLAPSE_SOUNDS.map(([id]) => id)],
    regions: [REGION],
    locs: [...new Set(flat(LOC))],
  }),
  create: (ctx) => createFight(ctx),
};
