// The Mage Arena II followers in the deep Wilderness: Justiciar Zachariah, Derwen and Porazdir, one per fight
// (docs/bosses/mage-arena-ii.md). The content module's export: mageArenaIIEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, BOSS, BOSS_KEYS, NPC, SEQ, SOUND, SPOT, type BossKey } from './data';
import { BARRAGE_OPTION, BOSS_OPTION, createFight, GOD_SPELL_OPTION, readOptions, SPECIAL_OPTION, VARIANT } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
/** The wiki guide's floor: 80 Magic for Charge, 75+ Prayer for Mystic Lore (other levels UNVERIFIED). */
const GUIDE = { attack: 70, strength: 70, defence: 70, ranged: 70, magic: 80, prayer: 77, hitpoints: 85, agility: 60 };

// Item ids (cache item index): god staves 2415 / 2416 / 2417, god capes 2412 / 2413 / 2414, imbued god capes 21791 /
// 21793 / 21795, black d'hide body 2503 / chaps 2497, Barrows gloves 7462 (the top Culinaromancer's gloves), book of darkness 12612, occult
// necklace 12002, ring of recoil 2550, Saradomin brew 6685, super restore 3024, shark 385, rune pouch 12791; trident of
// the swamp 12899, ancestral 21018 / 21021 / 21024, Elidinis' ward (f) 27251, tormented bracelet 19544, eternal boots
// 13235, magus ring 28313. Runes blood 565, air 556, fire 554.
const STAFF: { readonly [K in BossKey]: number } = { justiciar: 2415, derwen: 2416, porazdir: 2417 };
const CAPE: { readonly [K in BossKey]: number } = { justiciar: 2412, derwen: 2413, porazdir: 2414 };
const IMBUED: { readonly [K in BossKey]: number } = { justiciar: 21791, derwen: 21793, porazdir: 21795 };
const BREW = 6685, RESTORE = 3024, SHARK = 385, RECOIL = 2550, POUCH = 12791;
/** Fire Wave (spell obj 3321) stands in for the god spell, which the sim cannot cast (doc, Needs from the engine). */
const FIRE_WAVE = { spell: 3321, defensive: false } as const;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], stats: Loadout['stats'], extra: Partial<Loadout> = {}): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 0, ...extra };
}

// The wiki's Mage_Arena_II guide: dragonhide over robes, Culinaromancer's gloves, a book of darkness, the god cape,
// occult necklace, recoils; Protect from Magic and Mystic Lore; brews, restores, sharks, 50+ god spell casts. The
// guide's stamina potion, enchanted symbol and teleport have no use here. The high level set swaps in ancestral, the
// imbued cape and a trident (UNVERIFIED as a set players bring).
function presets(k: BossKey): Loadout[] {
  const b = BOSS[k].name;
  return [
    setup(`${b}: wiki guide (god staff, d'hide)`, {
      cape: one(CAPE[k]), amulet: one(12002), weapon: one(STAFF[k]), body: one(2503), shield: one(12612), legs: one(2497), hands: one(7462),
      ring: one(RECOIL),
    }, [POUCH, RECOIL, ...many(BREW, 6), ...many(RESTORE, 4), ...many(SHARK, 16)], ['protect_from_magic', 'mystic_lore'], GUIDE,
    { spellbook: 'standard', autocast: FIRE_WAVE, runePouch: [565, 556, 554].map((id) => ({ id, qty: 2000 })) }),
    setup(`${b}: high level (trident, ancestral)`, {
      head: one(21018), cape: one(IMBUED[k]), amulet: one(12002), weapon: one(12899), body: one(21021), shield: one(27251), legs: one(21024),
      hands: one(19544), feet: one(13235), ring: one(28313),
    }, [RECOIL, ...many(BREW, 6), ...many(RESTORE, 5), ...many(SHARK, 16)], ['protect_from_magic', 'augury'], ALL_99),
  ];
}
const PRESETS_BY: { readonly [K in BossKey]: readonly Loadout[] } = { justiciar: presets('justiciar'), derwen: presets('derwen'), porazdir: presets('porazdir') };
export const PRESETS: readonly Loadout[] = BOSS_KEYS.flatMap((k) => PRESETS_BY[k]);

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  {
    kind: 'toggle', id: GOD_SPELL_OPTION, section: 'mechanics', label: 'God spell only',
    help: 'Only its god spell harms it, as in the game. The sim cannot cast god spells yet.', default: false,
  },
  { kind: 'toggle', id: BARRAGE_OPTION, section: 'mechanics', label: 'Ice Barrage', help: 'A freeze aimed at your tile; step off it.', default: true },
  {
    kind: 'toggle', id: SPECIAL_OPTION, section: 'mechanics', label: 'Boss special',
    help: "Porazdir's energy ball, Derwen's healing balls, Zachariah's shock wave.", default: true,
  },
];

const HELP: { readonly [K in BossKey]: string } = {
  justiciar: 'Saradomin. Sword every 3 ticks if his shock wave drags you in.',
  derwen: 'Guthix. Energy balls that heal him; destroy them.',
  porazdir: 'Zamorak. An energy ball that hits through prayer up close.',
};
const KEY: { readonly [K in BossKey]: string } = { justiciar: '1', derwen: '2', porazdir: '3' };

export const mageArenaIIEncounter: Encounter = {
  info: {
    id: 'mage-arena-ii',
    name: 'Mage Arena II',
    subtitle: 'Wilderness - the god followers',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Mage_Arena_II',
    tags: ['Boss', 'Unfinished'],
    lobbyNpcId: NPC.justiciar,
    showcase: { seqs: [SEQ.zMagic, SEQ.zSlash, SEQ.zWave], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'barrage', label: 'Ice Barrage next', kind: 'action' },
      { id: 'special', label: 'Boss special next', kind: 'action' },
      { id: 'heal', label: 'Heal the boss', kind: 'action' },
    ],
    variants: {
      optionId: BOSS_OPTION,
      title: 'Choose a follower',
      list: BOSS_KEYS.map((k) => ({
        value: VARIANT[k], label: BOSS[k].name, key: KEY[k], help: HELP[k], subtitle: `Mage Arena II - ${BOSS[k].name}`, presets: PRESETS_BY[k],
      })),
    },
  },
  regions: (o) => [BOSS[readOptions(o).boss].region],
  assets: (o) => {
    const k = readOptions(o).boss;
    const b = BOSS[k];
    return {
      npcs: [NPC.justiciar, b.rising, b.npc, ...(k === 'derwen' ? [NPC.ball] : [])],
      seqs: [...new Set([SEQ.zStand, SEQ.zMagic, SEQ.zSlash, SEQ.zWave, b.stand, b.walk, b.rise, b.magic, b.melee, b.defend, b.death])],
      spotAnims: [
        b.impact.id, SPOT.splash, SPOT.barrage, SPOT.barrageHit, SPOT.smoke,
        ...(k === 'porazdir' ? [SPOT.pBall] : k === 'derwen' ? [SPOT.dBall, SPOT.dHeal] : [SPOT.zWave]),
      ],
      sounds: [
        b.hitSound, b.splashSound, b.hurt, b.deathSound, SOUND.rise, SOUND.barrageCast, SOUND.barrageHit,
        ...(k === 'derwen' ? [SOUND.ballHurt] : []),
      ],
      regions: [b.region],
    };
  },
  create: (ctx) => createFight(ctx),
};
