// Plain-data fakes for ui tests and the dev harness (no DOM here).

import { INVENTORY_SIZE, SKILLS, type ActorView, type ItemStack, type SkillLevels, type WorldSnapshot } from '../../shared';

const skills = (over: Partial<Record<(typeof SKILLS)[number], number>> = {}): SkillLevels =>
  Object.fromEntries(SKILLS.map((s) => [s, { base: 99, current: over[s] ?? 99 }])) as SkillLevels;

const actor = (over: Partial<ActorView> & Pick<ActorView, 'key' | 'kind' | 'name'>): ActorView => ({
  combatLevel: 0,
  size: 1,
  prevTile: { x: 2400, y: 5085, plane: 0 },
  tile: { x: 2400, y: 5085, plane: 0 },
  moveMode: 'none',
  orientation: 0,
  facing: null,
  baseSeq: -1,
  actionSeq: null,
  spotAnims: [],
  health: null,
  healthUntil: 0,
  overhead: null,
  dead: false,
  tint: null,
  ...over,
});

/** Item ids are OSRS obj ids (wiki), used only as labels when no cache is loaded. */
const INVENTORY: readonly (ItemStack | null)[] = [
  { id: 11785, qty: 1 }, // armadyl crossbow
  { id: 12926, qty: 1 }, // toxic blowpipe
  { id: 3024, qty: 1 }, // super restore(4)
  { id: 3024, qty: 1 },
  { id: 6685, qty: 1 }, // saradomin brew(4)
  { id: 6685, qty: 1 },
  { id: 2444, qty: 1 }, // ranging potion(4)
  { id: 11212, qty: 85 }, // dragon arrow
  ...new Array<ItemStack | null>(INVENTORY_SIZE - 8).fill(null),
];

/** A Jad-like scene: local player p0 south of TzTok-Jad n1 (size 5), mid-fight. */
export function fakeSnapshot(tick = 10): WorldSnapshot {
  return {
    tick,
    cycleBase: tick * 30,
    baseX: 2368,
    baseY: 5056,
    localPlayer: 'p0',
    actors: [
      actor({ key: 'p0', kind: 'player', name: 'Player', combatLevel: 126, tile: { x: 2400, y: 5080, plane: 0 }, prevTile: { x: 2400, y: 5079, plane: 0 }, overhead: 'magic', health: 0.8, healthUntil: tick * 30 + 300 }),
      actor({ key: 'n1', kind: 'npc', npcId: 3127, name: 'TzTok-Jad', combatLevel: 702, size: 5, tile: { x: 2398, y: 5086, plane: 0 }, health: 0.62, healthUntil: tick * 30 + 300 }),
    ],
    projectiles: [],
    mapAnims: [],
    hitsplats: [
      { target: 'n1', kind: 'damage', value: 37, mine: true, startCycle: tick * 30 },
      { target: 'p0', kind: 'block', value: 0, mine: true, startCycle: tick * 30 },
    ],
    sounds: [],
    chat: [{ kind: 'game', text: 'Welcome to the Fight Cave.', tick }],
    destination: { x: 2402, y: 5078, plane: 0 },
    hud: {
      skills: skills({ ranged: 112, defence: 118, hitpoints: 79, prayer: 61 }),
      prayerPoints: 61,
      activePrayers: ['protect_from_magic', 'rigour'],
      quickPrayers: ['protect_from_magic'],
      quickPrayersOn: false,
      runEnergy: 7300,
      running: true,
      specEnergy: 500,
      inventory: INVENTORY,
      equipment: { weapon: { id: 11785, qty: 1 }, ammo: { id: 11212, qty: 1000 }, head: { id: 11664, qty: 1 }, body: { id: 11828, qty: 1 } },
      weaponName: 'Armadyl crossbow',
      combatLevel: 126,
      styles: ['Accurate', 'Rapid', 'Longrange'],
      specCost: 50,
      styleIndex: 1,
      autoRetaliate: false,
      attackTimer: 2,
      xpDrops: { ranged: 148, hitpoints: 49 },
      predictedHit: 37,
      unlocks: { deadeyeMysticVigour: false },
    },
    bossBar: { name: 'TzTok-Jad', hp: 155, maxHp: 250 },
  };
}
