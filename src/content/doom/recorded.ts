// His seqs on four recorded floors, ticks from his emerge seq: replays/bosses/OSRS-Doom (rev 239), floors from its
// ticks 62 (delve 1), 175 (delve 2), 2267 (delve 1) and 2367 (delve 2). Read by replay.test.ts.

export type RecordedSeq = 'orb' | 'rock' | 'tongue' | 'charge' | 'cancel' | 'despawn';

export interface RecordedFloor {
  readonly source: string;
  readonly delve: number;
  readonly seqs: readonly (readonly [number, RecordedSeq])[];
}

export const RECORDED_FLOORS: readonly RecordedFloor[] = [
  {
    source: 'replays/bosses/OSRS-Doom t62', delve: 1,
    seqs: [[6, 'orb'], [12, 'orb'], [18, 'rock'], [30, 'orb'], [36, 'orb'], [42, 'rock'], [44, 'charge'], [48, 'cancel'], [49, 'cancel'], [55, 'orb'],
      [61, 'rock'], [63, 'charge'], [67, 'cancel'], [68, 'cancel'], [74, 'orb'], [80, 'rock'], [92, 'orb'], [97, 'despawn']],
  },
  {
    source: 'replays/bosses/OSRS-Doom t175', delve: 2,
    seqs: [[6, 'orb'], [12, 'rock'], [14, 'charge'], [20, 'cancel'], [21, 'cancel'], [27, 'orb'], [33, 'orb'], [39, 'rock'], [51, 'orb'], [57, 'orb'],
      [63, 'orb'], [69, 'rock'], [75, 'despawn']],
  },
  {
    source: 'replays/bosses/OSRS-Doom t2267', delve: 1,
    seqs: [[6, 'rock'], [18, 'orb'], [24, 'rock'], [36, 'orb'], [42, 'rock'], [54, 'orb'], [60, 'orb'], [66, 'rock'], [68, 'charge'], [72, 'cancel'], [73, 'despawn']],
  },
  {
    source: 'replays/bosses/OSRS-Doom t2367', delve: 2,
    seqs: [[6, 'orb'], [12, 'orb'], [18, 'orb'], [24, 'rock'], [26, 'charge'], [29, 'cancel'], [30, 'cancel'], [36, 'orb'], [42, 'orb'], [48, 'rock'],
      [50, 'charge'], [55, 'cancel'], [56, 'cancel'], [62, 'orb'], [68, 'rock'], [70, 'charge'], [74, 'cancel'], [75, 'cancel'], [81, 'orb'], [83, 'despawn']],
  },
];
