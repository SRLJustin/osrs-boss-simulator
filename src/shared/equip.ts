// The game's wear rule, shared by the engine (an inventory Wield / Wear click) and the setup's bank.

import type { EquipSlot, ItemStack } from './game';

/**
 * Worn slots a wear into `target` empties: the target itself, the shield under a two-handed weapon and a
 * two-handed weapon under a shield. 'stack' = the same ammo is already worn and the stacks merge instead.
 */
export function wornOff(
  equipment: { readonly [K in EquipSlot]?: ItemStack },
  id: number,
  target: EquipSlot,
  twoHanded: boolean,
  isTwoHanded: (id: number) => boolean,
): EquipSlot[] | 'stack' {
  if (target === 'ammo' && equipment.ammo?.id === id) return 'stack';
  const off: EquipSlot[] = [target];
  if (twoHanded && equipment.shield) off.push('shield');
  if (target === 'shield' && equipment.weapon && isTwoHanded(equipment.weapon.id)) off.push('weapon');
  return off;
}
