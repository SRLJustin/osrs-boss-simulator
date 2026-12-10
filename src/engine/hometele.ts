// Lumbridge Home Teleport (standard spellbook): the five-stage cast. Seq and spotanim ids are the client's
// (RuneLite AnimationID / GraphicID BOOK_HOME_TELEPORT_1..5 and _1..4; spotanim seqs 4848 / 4854 / 4856 / 4858
// pair them with stages 1, 3, 4 and 5). The cast takes 24 ticks [W Lumbridge_Home_Teleport]; the stage starts
// split it in proportion to the stage seq lengths in the cache (349, 243, 158, 200, 260 cycles).
// In the sim it ends on the boss select screen. The player's own walk or attack click cancels it, as live; hits do not
// (live combat interrupts it, which would make it useless as the way out of a fight).

/** Ticks from the cast to the teleport. */
export const HOME_TELE_TICKS = 24;

/** Stage start tick (from the cast), the player's seq and the spotanim on the player (-1 = none). */
export const HOME_TELE_STAGES: readonly { readonly at: number; readonly seq: number; readonly spot: number }[] = [
  { at: 0, seq: 4847, spot: 800 },
  { at: 7, seq: 4850, spot: -1 },
  { at: 12, seq: 4853, spot: 802 },
  { at: 15, seq: 4855, spot: 803 },
  { at: 19, seq: 4857, spot: 804 },
];

/** Every seq and spotanim the cast plays (preload). */
export const HOME_TELE_SEQS = HOME_TELE_STAGES.map((s) => s.seq);
export const HOME_TELE_SPOTS = HOME_TELE_STAGES.map((s) => s.spot).filter((s) => s >= 0);

/** What happens `elapsed` ticks after the cast: a stage starting, the teleport, or nothing. */
export function homeTeleStep(elapsed: number): { readonly stage?: (typeof HOME_TELE_STAGES)[number]; readonly done: boolean } {
  if (elapsed >= HOME_TELE_TICKS) return { done: true };
  const stage = HOME_TELE_STAGES.find((s) => s.at === elapsed);
  return stage ? { stage, done: false } : { done: false };
}
