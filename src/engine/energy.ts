// Run energy (docs/engine.md 10; wiki Run_energy 15359614). Stored 0..10000.

export const MAX_RUN_ENERGY = 10000;

/** Energy lost on a tick that moved 2 tiles. Weight in kg (0..64 counts). */
export function runDrain(weightKg: number, agility: number): number {
  const w = Math.min(64, Math.max(0, weightKg));
  return Math.floor(Math.floor(60 + (67 * w) / 64) * (1 - agility / 300));
}

/** A run tick's drain under a stamina effect: floor(0.3 * x) [WIKI Run_energy 15359614, Stamina_potion 15397662]. */
export function staminaDrain(drain: number): number {
  return Math.floor((drain * 30) / 100);
}

/** Energy regained on a tick that did not run 2 tiles. */
export function runRegen(agility: number): number {
  return Math.floor(agility / 10) + 15;
}
