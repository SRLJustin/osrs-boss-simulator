// The solo kill of replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin (room C at rotation 0, the sim's
// room, so its template tiles are the sim's): transcript ticks, the recorder's tile at the end of each tick, his SW
// tile and form after each tick's move, and the damage shown on him. Grid Master boosts the player's damage; only
// the timings and tiles are checked against it.

export interface RecordedKill {
  readonly firstTick: number;
  readonly lastTick: number;
  /** Player tile at the end of tick t. */
  readonly player: { readonly [t: number]: readonly [number, number] };
  /** [tick, x, y, npc id] after the tick's move. */
  readonly boss: readonly (readonly [number, number, number, number])[];
  readonly damage: { readonly [t: number]: number };
  readonly wake: number;
  readonly stance: number;
  readonly attacks: readonly number[];
  readonly death: number;
}

export const RECORDED_843: RecordedKill = {
  // The sim starts the player on (3343, 5286), the recorder's tile at the end of t935.
  firstTick: 936,
  lastTick: 953,
  player: {
    935: [3343, 5286], 936: [3343, 5288], 937: [3343, 5290], 938: [3343, 5292], 939: [3343, 5294], 940: [3343, 5294],
    941: [3343, 5294], 942: [3343, 5294], 943: [3343, 5294], 944: [3343, 5294], 945: [3343, 5294], 946: [3343, 5294],
    947: [3343, 5294], 948: [3343, 5294], 949: [3343, 5294], 950: [3343, 5294], 951: [3343, 5294], 952: [3343, 5294],
  },
  boss: [
    [941, 3341, 5298, 7540], [942, 3341, 5298, 7540], [943, 3342, 5297, 7541], [944, 3343, 5296, 7541], [945, 3343, 5295, 7542],
    [946, 3343, 5295, 7542], [947, 3343, 5295, 7542], [948, 3343, 5295, 7542],
  ],
  damage: { 946: 98, 948: 170, 949: 32 },
  // Wake seq 7474 t941; ready seq 7478 and the fighting form t945; stab 7482 t948; death seq 7495 t949; removed t952.
  wake: 941,
  stance: 945,
  attacks: [948],
  death: 949,
};
