// Xarpus, Theatre of Blood room 5 (docs/bosses/xarpus.md). The content module's export: xarpusEncounter.

import { ATTACK_TILES_OPTION, INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { LOC, MODES, NPC, PARTY_LABELS, PLANE, REGION, SEQ, SOUND, SPOT, type Mode } from './data';
import { createFight, OV } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, anglerfish 13441, karambwan 3144, bastion 22461,
// divine super combat 23685, magic potion 3040. Players bring a bow, a blowpipe, the scythe or a sanguinesti
// staff to Xarpus (wiki Theatre of Blood/Strategies); styleIndex 1 = Rapid / the slash style, 0 = Accurate.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [one(boost), ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(9).fill(one(13441)), ...Array(4).fill(one(3144))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

// The scythe is first: the default, for the phase 2 melee walk.
const PRESETS: readonly Loadout[] = [
  preset('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, 23685, ['piety'], 1),
  preset('Twisted bow', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 22461, ['rigour'], 1),
  preset('Sanguinesti staff', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(22323), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
  }, 3040, ['augury'], 0),
  preset('Budget (Blowpipe)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503),
    legs: one(2497), hands: one(2491), feet: one(6328), ring: one(11771),
  }, 22461, ['eagle_eye'], 1),
];

const ov = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'assists', label, help, default: true }) as const;

const modeOf = (o: Record<string, unknown>): Mode => MODES.find((m) => m === o.mode) ?? 'Normal';

export const xarpusEncounter: Encounter = {
  info: {
    id: 'xarpus',
    name: 'Xarpus',
    subtitle: 'Theatre of Blood - Room 5',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Xarpus',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.Normal.combat,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'mode', section: 'preparation', label: 'Mode', help: 'Normal, Hard or Entry mode numbers.', choices: [...MODES], default: 'Normal' },
      { kind: 'choice', id: 'party', section: 'preparation', label: 'Party', help: 'Team size: his hitpoints, exhumes, heals and the spit order.', choices: [...PARTY_LABELS], default: 'Duo' },
      { kind: 'toggle', id: 'startP2', section: 'mechanics', label: 'Start at phase 2', help: 'Skip the exhumes: he flies up as you start, you beside him ready for the melee walk. Off: walk in and do phase 1.', default: true },
      { kind: 'toggle', id: 'teammates', section: 'mechanics', label: 'Teammates on exhumes', help: 'Your teammates stand on their own exhumes; you cover yours.', default: true },
      { kind: 'toggle', id: 'teamDamage', section: 'mechanics', label: 'Teammates attack', help: 'Your teammates hit him too (about 5 damage a tick each).', default: true },
      ov(OV.ticks, 'Draw ticks', 'Ticks to his next spit, then to his next stare turn.'),
      ov(OV.marker, 'Radius marker', 'His tiles under the tick counter.'),
      ov(OV.heal, 'Heal counter', 'Hitpoints the exhumes healed.'),
      ov(OV.exhumes, 'Exhume counter', 'Exhumes still to come.'),
      ov(OV.exhumeTiles, 'Exhume tiles', 'Each exhume tile, counted to its end.'),
      ov(OV.stare, 'Enraged LoS', 'The quadrant he stares at; attacking from it is retaliated.'),
      ov(OV.consume, 'Consume clicks', 'An Attack click on him from the stared quadrant is ignored.'),
      { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under him to attack him.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'p2', label: 'Phase 2 (spits)', kind: 'phase' },
      { id: 'p3', label: 'Phase 3 (stare)', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: (options) => ({
    npcs: [...new Set([NPC.Normal.combat, ...Object.values(NPC[modeOf(options)])])],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT).flatMap((v) => (typeof v === 'number' ? [v] : [...v])),
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: [LOC.exhume, LOC.pool],
  }),
  create: (ctx) => createFight(ctx),
};
