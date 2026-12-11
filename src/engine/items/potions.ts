// Potions beyond facts.ts's POTIONS: the Chambers of Xeric potions (matched by item id, their names collide with
// the Nightmare Zone overload), the forgotten brew, the divine potions' hitpoint rule, and the energy, surge and
// antivenom potions (OTHER_POTIONS, by base name).

import type { ConsumableDef, Skill } from '../../shared';
import type { PotionFact } from './facts';

/** A potion fact plus the rules a timed or self-damaging potion adds. */
export interface PotionRow extends PotionFact {
  readonly refuseAtHp?: ConsumableDef['refuseAtHp'];
  readonly selfDamage?: number;
  readonly refusedWhile?: ConsumableDef['refusedWhile'];
  readonly timed?: ConsumableDef['timed'];
}

/** Divine potions cost 10 hitpoints and are refused at 10 or fewer [WIKI Divine_potion 15413456; line: wiki Divine_super_combat_potion]. */
export const DIVINE_DAMAGE = 10;
export const DIVINE_REFUSAL = 'You need more than 10 hitpoints to survive the power of a divine potion.';
export const DIVINE_ROW: Pick<PotionRow, 'selfDamage' | 'refuseAtHp'> = {
  selfDamage: DIVINE_DAMAGE,
  refuseAtHp: { hp: DIVINE_DAMAGE, message: DIVINE_REFUSAL },
};

const b = (skill: Skill, flat: number, percent: number) => ({ skill, flat, percent });

/**
 * Forgotten brew: Magic +3 + 8% of base, Prayer 2 + 10% of base up to 5% over the base level, Attack / Strength /
 * Defence -2 - 10% of current [WIKI Forgotten_brew 15400934].
 */
export const FORGOTTEN_BREW: PotionRow = {
  boosts: [b('magic', 3, 8), b('attack', -2, -10), b('strength', -2, -10), b('defence', -2, -10)],
  restorePrayer: { flat: 2, percent: 10, over: 5 },
  label: '+3+8% Magic, Prayer 2+10%',
};

const COMBAT = ['attack', 'strength', 'defence', 'ranged', 'magic'] as const;
const OVERLOAD_REFUSAL = 'You need more than 50 hitpoints to survive the power of overload.';

/**
 * Overload: every combat stat boosted by percent + flat; the standard strength is 13% + 5 [WIKI
 * Overload_(Chambers_of_Xeric) 15188136]; (-) 10% + 4 and (+) 16% + 6 are on the wiki too [WIKI Overload_(-),
 * Overload_(+) 15188137], and the (+) boost (99 -> 120), the 25-tick reboost, the 500-tick end and the hits of 10
 * on drink + 3, 5, 7, 9, 11 match replays/bosses/cox/OSRS-COX-Solo.bin (ticks 325 to 825). UNVERIFIED: the
 * 50-hitpoint refusal and its line (no recording drinks at 50 or less).
 */
function overload(percent: number, flat: number, name: string): PotionRow {
  return {
    boosts: COMBAT.map((s) => b(s, flat, percent)),
    timed: { kind: 'overload', percent, flat },
    refuseAtHp: { hp: 50, message: OVERLOAD_REFUSAL },
    refusedWhile: 'overload',
    label: `${name}: +${flat}+${percent}% combat stats, 50 damage`,
  };
}

/**
 * Xeric's aid: Hitpoints and Defence boosted (Hitpoints above its level), Attack / Strength / Ranged / Magic drained
 * by a share of the current level. Standard 12% + 2, 18% + 2, 9% + 2 [WIKI Xeric's_aid 15385394]; (-) 7% + 1,
 * 14% + 1, 7% + 1 and (+) 15% + 5, 20% + 5, 10% + 4 are on the wiki too [WIKI Xeric's_aid_(-), Xeric's_aid_(+)]. A (+)
 * drink in replays/bosses/cox/OSRS-COX-Solo.bin: Hitpoints +19, Defence 120 to 123, offence 120 to 104.
 */
function aid(hp: readonly [number, number], def: readonly [number, number], drain: readonly [number, number], name: string): PotionRow {
  return {
    boosts: [b('hitpoints', hp[1], hp[0]), b('defence', def[1], def[0]), ...(['attack', 'strength', 'ranged', 'magic'] as const).map((s) => b(s, -drain[1], -drain[0]))],
    label: `${name}: +${hp[1]}+${hp[0]}% Hitpoints, +${def[1]}+${def[0]}% Def, -${drain[0]}% offence`,
  };
}

/** Revitalisation (+): drained stats and Prayer back by 11 + 30% of the level (Prayer 0 to 40 at 99 in replays/bosses/cox/OSRS-COX-Solo.bin); the other strengths have no numbers. */
const REVITALISATION_PLUS: PotionRow = {
  restoreStats: { flat: 11, percent: 30 },
  restorePrayer: { flat: 11, percent: 30 },
  label: 'Restores stats and Prayer 11+30%',
};

/** Prayer enhance (+): floor(level / 2 + 31) points, one every floor(500 / points) ticks [WIKI Prayer_enhance_(+) 15267305, a developer quote; 6 ticks at 82+, as the recording's rate varbit reads]. */
const PRAYER_ENHANCE_PLUS: PotionRow = {
  timed: { kind: 'prayer_enhance' },
  label: 'A Prayer point every few ticks for 500',
};

/** Item id of each dose, 4 to 1, of a Chambers of Xeric potion. */
const RAID: readonly (readonly [readonly number[], PotionRow])[] = [
  [[20988, 20987, 20986, 20985], overload(10, 4, 'Overload (-)')],
  [[20992, 20991, 20990, 20989], overload(13, 5, 'Overload')],
  [[20996, 20995, 20994, 20993], overload(16, 6, 'Overload (+)')],
  [[20976, 20975, 20974, 20973], aid([7, 1], [14, 1], [7, 1], "Xeric's aid (-)")],
  [[20980, 20979, 20978, 20977], aid([12, 2], [18, 2], [9, 2], "Xeric's aid")],
  [[20984, 20983, 20982, 20981], aid([15, 5], [20, 5], [10, 4], "Xeric's aid (+)")],
  [[20960, 20959, 20958, 20957], REVITALISATION_PLUS],
  [[20972, 20971, 20970, 20969], PRAYER_ENHANCE_PLUS],
];

export const RAID_POTION_BY_ID: ReadonlyMap<number, PotionRow> = new Map(RAID.flatMap(([ids, row]) => ids.map((id) => [id, row] as const)));

/**
 * By base name (dose suffix stripped). Stamina: 20% run energy and 70% less drain for 2 minutes [WIKI
 * Stamina_potion 15397662]. Egniol: Prayer floor(level / 4) + 7, 40% run energy, and a stamina effect [WIKI
 * Egniol_potion 15214950]. Surge: 25% special attack energy, one dose every 5 minutes [WIKI Surge_potion
 * 15328559]; its refusal line is not printed. Antipoisons (docs/engine.md 17): poison immunity per dose from the
 * table in [WIKI Poison "Curing poison"] and each potion's page; the antipoisons turn venom into poison, the
 * anti-venoms cure it, with venom immunity taken as the low end of the wiki's range (36-54 s -> 36 s, 18-36 s -> 18 s;
 * "approximately" 3.6 and 6.3 minutes) [WIKI Venom "Curing venom", Anti-venom, Anti-venom+, Extended_anti-venom+,
 * Antidote++].
 */
export const OTHER_POTIONS: { readonly [base: string]: PotionRow } = {
  'Stamina potion': { restoreEnergy: 20, timed: { kind: 'stamina' }, label: '+20% run energy, 70% less drain for 2 min' },
  'Egniol potion': {
    restorePrayer: { flat: 7, percent: 25 }, restoreEnergy: 40, timed: { kind: 'stamina' },
    label: 'Prayer 7+25%, +40% run energy, stamina',
  },
  'Surge potion': { restoreSpec: 25, timed: { kind: 'surge' }, refusedWhile: 'surge', label: '+25% special attack, once per 5 min' },
  Antipoison: { cure: { venom: false, poisonImmunity: 150 }, label: 'Cures poison, 90 s immunity' },
  Superantipoison: { cure: { venom: false, poisonImmunity: 600 }, label: 'Cures poison, 6 min immunity' },
  'Antidote+': { cure: { venom: false, poisonImmunity: 900 }, label: 'Cures poison, 9 min immunity' },
  'Antidote++': { cure: { venom: false, poisonImmunity: 1200, venomImmunity: 30 }, label: 'Cures poison, 12 min immunity' },
  'Anti-venom': { cure: { venom: true, poisonImmunity: 1200, venomImmunity: 60 }, label: 'Cures venom and poison, 12 min immunity' },
  'Anti-venom+': { cure: { venom: true, poisonImmunity: 1500, venomImmunity: 360 }, label: 'Cures venom and poison, 15 min immunity' },
  'Extended anti-venom+': { cure: { venom: true, poisonImmunity: 1770, venomImmunity: 630 }, label: 'Cures venom and poison, 17.7 min immunity' },
};
