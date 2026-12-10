// What boot downloads before the boss select screen: every boss shown there, the player's kits, every item, the standard book's
// spell sprites and the engine's player assets (every weapon's seqs, shots and sounds; engine playerAssets()).
// Each encounter's own arena, npcs, seqs and sounds, and the loadout's spellbook sprites, load when its fight
// starts (fightManifest), so four arenas never download up front.

import { SPELLBOOK_ROWS, type AssetManifest, type Encounter, type EncounterOptions, type Loadout, type PlayerAppearance, type Spellbook } from '../shared';
import { weaponAssets, type PlayerAssets } from '../engine';

export function loadoutObjs(l: Loadout): number[] {
  return [...Object.values(l.equipment), ...l.inventory].flatMap((s) => (s ? [s.id] : []));
}

/** The loadout's weapons' seqs, shots and sounds (any worn or carried item, with its worn ammo). */
export function loadoutWeaponAssets(l: Loadout): PlayerAssets {
  const ammo = [l.equipment.ammo, l.equipment.quiver].flatMap((s) => (s ? [s.id] : []));
  return weaponAssets(loadoutObjs(l), ammo);
}

/** A book's on and off spell sprites: loaded with the fight so the Magic tab draws whole on its first open. */
export const spellbookSprites = (book: Spellbook): number[] => SPELLBOOK_ROWS[book].flatMap((r) => [r.sprite, r.spriteOff]);

const uniq = (xs: readonly number[]): number[] => [...new Set(xs)].filter((x) => x >= 0);

export interface BootInputs {
  readonly encounters: readonly Encounter[];
  readonly player: PlayerAppearance;
  /** The engine's playerAssets(): every seq, spotanim and sound it can put on the player. */
  readonly playerAssets: PlayerAssets;
  readonly itemIds: readonly number[];
}

export function bootManifest(b: BootInputs): AssetManifest {
  const p = b.player;
  const presets = b.encounters.flatMap((e) => e.info.presets.map(loadoutWeaponAssets));
  const pa: PlayerAssets = {
    npcs: b.playerAssets.npcs,
    seqs: [...b.playerAssets.seqs, ...presets.flatMap((x) => x.seqs)],
    spotAnims: [...b.playerAssets.spotAnims, ...presets.flatMap((x) => x.spotAnims)],
    sounds: [...b.playerAssets.sounds, ...presets.flatMap((x) => x.sounds)],
  };
  return {
    npcs: uniq([...b.encounters.map((e) => e.info.lobbyNpcId), ...pa.npcs]),
    locs: uniq(b.encounters.flatMap((e) => (e.info.lobbyLocId === undefined ? [] : [e.info.lobbyLocId]))),
    seqs: uniq([p.standSeq, p.walkSeq, p.runSeq, ...pa.seqs]),
    spotAnims: uniq([...pa.spotAnims]),
    regions: [],
    kits: p.kits.filter((k) => k >= 0),
    objs: uniq([...b.itemIds, ...b.encounters.flatMap((e) => e.info.presets.flatMap(loadoutObjs))]),
    sounds: uniq([...pa.sounds]),
    sprites: uniq(spellbookSprites('standard')),
  };
}

/** One fight: the encounter's assets for these options, the loadout's items and spellbook sprites, the add-on's sprites. */
export function fightManifest(enc: Encounter, options: EncounterOptions, loadout: Loadout, extraSprites: readonly number[] = []): AssetManifest {
  const a = enc.assets(options);
  const w = loadoutWeaponAssets(loadout);
  return {
    ...a,
    seqs: uniq([...(a.seqs ?? []), ...w.seqs]),
    spotAnims: uniq([...(a.spotAnims ?? []), ...w.spotAnims]),
    sounds: uniq([...(a.sounds ?? []), ...w.sounds]),
    objs: uniq([...(a.objs ?? []), ...loadoutObjs(loadout)]),
    sprites: uniq([...(a.sprites ?? []), ...spellbookSprites(loadout.spellbook ?? 'standard'), ...extraSprites]),
  };
}
