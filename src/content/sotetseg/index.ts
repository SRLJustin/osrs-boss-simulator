// Sotetseg, Theatre of Blood room 4 (docs/bosses/sotetseg.md). The content module's export: sotetsegEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, LOC, MAZE_ROLES, MODES, NPC, PARTY_LABELS, PLANE, REALM_PLANE, REALM_REGION, REGION, SEQ, SOUND, SPOT, type Mode } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, anglerfish 13441, karambwan 3144, bastion 22461,
// divine super combat 23685, magic potion 3040. Scythe or bow on him (wiki Theatre of Blood/Strategies);
// styleIndex 1 = the slash style / Rapid, 0 = Accurate.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [one(boost), ...Array(8).fill(one(6685)), ...Array(7).fill(one(3024)), ...Array(8).fill(one(13441)), ...Array(4).fill(one(3144))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, 23685, ['piety', 'protect_from_magic'], 1),
  preset('Twisted bow', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 22461, ['rigour', 'protect_from_magic'], 1),
  preset('Budget (Blowpipe)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503),
    legs: one(2497), hands: one(2491), feet: one(6328), ring: one(11771),
  }, 22461, ['eagle_eye', 'protect_from_magic'], 1),
];

const modeOf = (o: Record<string, unknown>): Mode => MODES.find((m) => m === o.mode) ?? 'Normal';

export const sotetsegEncounter: Encounter = {
  info: {
    id: 'sotetseg',
    name: 'Sotetseg',
    subtitle: 'Theatre of Blood - Room 4',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Sotetseg',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.Normal.combat,
    showcase: { seqs: [SEQ.melee, SEQ.ranged], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'mode', section: 'preparation', label: 'Mode', help: 'Hard: two big balls at once, all but one player taken into the realm, each seeing part of the path. Entry: a weaker Sotetseg.', choices: [...MODES], default: 'Normal' },
      { kind: 'choice', id: 'party', section: 'preparation', label: 'Party', help: 'Team size: his hitpoints, the big ball and who his orbs bounce to.', choices: [...PARTY_LABELS], default: 'Duo' },
      { kind: 'choice', id: 'mazeRole', section: 'mechanics', label: 'Maze', help: 'Shadow Realm: you are taken and walk the red path. Arena: follow the red glow of whoever was taken.', choices: [...MAZE_ROLES], default: 'Shadow Realm' },
      { kind: 'toggle', id: 'teamDamage', section: 'mechanics', label: 'Teammates attack', help: 'Your teammates hit him too (about 4 damage a tick each).', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'maze1', label: 'First maze (66%)', kind: 'phase' },
      { id: 'maze2', label: 'Second maze (33%)', kind: 'phase' },
      { id: 'big', label: 'Big ball next', kind: 'action' },
    ],
  },
  regions: () => [REGION, REALM_REGION],
  planes: () => [PLANE, REALM_PLANE],
  assets: (options) => ({
    npcs: [...new Set([NPC.Normal.combat, ...Object.values(NPC[modeOf(options)])])],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION, REALM_REGION],
    locs: Object.values(LOC),
  }),
  create: (ctx) => createFight(ctx),
};
