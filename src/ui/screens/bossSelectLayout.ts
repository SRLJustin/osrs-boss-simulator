// Boss select screen geometry (docs/ux.md 2), pure so it is tested without a DOM: the index rail on the left
// (group headings with their boss names under each, in one or more columns), the caption at the bottom centre of
// the stage, and the stage the front boss is fitted into (what the top bar, the rail and the caption leave free).

import { TOP_BAR_H } from '../hud/layout';

/** A screen rectangle, CSS px. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Index rail spacing (CSS px). */
export const RAIL = {
  /** Inner padding. */
  pad: 18,
  /** Column width and the gap between columns. */
  col: 176,
  colGap: 14,
  /** A group heading's line (with the space above it) and a boss row. */
  head: 26,
  row: 20,
  /** Space after a group's last row. */
  groupGap: 8,
  /** Most columns, and the most of the window's width the rail may take. */
  maxCols: 3,
  maxFrac: 0.42,
} as const;

/** Caption: its height (kicker, name, detail, buttons, position cue), widest and its gap to the window's bottom. */
export const CAPTION = { h: 190, maxW: 560, bottom: 14, side: 56 } as const;

/** A heading's width where it cannot be measured (9.5 px capitals, .12em letter spacing): a generous estimate. */
export const estimateHeading = (text: string): number => Math.ceil(text.length * 7.4);

/** One group of the index: its boss count. */
export interface RailGroupSpec {
  readonly count: number;
}

export interface RailLayout {
  readonly cols: number;
  /** The rail's box on screen. */
  readonly box: Box;
  /** Height of all its content, and whether it scrolls (content taller than the box). */
  readonly height: number;
  readonly scroll: boolean;
  /** Each group's heading top left (content coordinates); its rows follow under it, RAIL.row apart. */
  readonly groups: readonly { readonly x: number; readonly y: number }[];
}

const groupH = (g: RailGroupSpec): number => RAIL.head + g.count * RAIL.row + RAIL.groupGap;

/** Groups split into `k` runs in order with the tallest run as short as possible: the start of each run. */
function split(groups: readonly RailGroupSpec[], k: number): { starts: number[]; tallest: number } {
  const h = groups.map(groupH);
  const n = h.length;
  // best[c][i]: tallest run splitting the first i groups into c runs.
  const best: number[][] = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity));
  const cut: number[][] = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(0));
  best[0]![0] = 0;
  for (let c = 1; c <= k; c++) {
    for (let i = 0; i <= n; i++) {
      let run = 0;
      for (let j = i; j >= 0; j--) {
        if (j < i) run += h[j]!;
        const v = Math.max(best[c - 1]![j]!, run);
        if (v < best[c]![i]!) {
          best[c]![i] = v;
          cut[c]![i] = j;
        }
      }
    }
  }
  const starts: number[] = [];
  let i = n;
  for (let c = k; c >= 1; c--) {
    i = cut[c]![i]!;
    starts.unshift(i);
  }
  return { starts, tallest: best[k]![n]! };
}

/**
 * The rail for a window (CSS px): the fewest columns whose tallest column fits under the top bar; when none fits
 * within RAIL.maxCols and maxFrac of the width, the most that do, scrolling.
 */
export function railLayout(width: number, height: number, groups: readonly RailGroupSpec[]): RailLayout {
  const top = TOP_BAR_H + 8;
  const room = Math.max(1, height - top - RAIL.pad);
  const widthOf = (k: number): number => 2 * RAIL.pad + k * RAIL.col + (k - 1) * RAIL.colGap;
  let most = 1;
  while (most < RAIL.maxCols && widthOf(most + 1) <= width * RAIL.maxFrac) most++;
  let k = most, s = split(groups, most);
  for (let c = 1; c <= most; c++) {
    const t = split(groups, c);
    if (t.tallest - RAIL.groupGap + RAIL.pad <= room) {
      k = c;
      s = t;
      break;
    }
  }
  const pos: { x: number; y: number }[] = [];
  let tallest = 0;
  s.starts.forEach((start, c) => {
    const end = s.starts[c + 1] ?? groups.length;
    let y = RAIL.pad;
    for (let g = start; g < end; g++) {
      pos[g] = { x: RAIL.pad + c * (RAIL.col + RAIL.colGap), y };
      y += groupH(groups[g]!);
    }
    tallest = Math.max(tallest, y - RAIL.groupGap + RAIL.pad);
  });
  const h = Math.min(tallest, room);
  return { cols: k, box: { x: 0, y: top, w: widthOf(k), h }, height: tallest, scroll: tallest > room, groups: pos };
}

/** The caption under the front boss and the stage it is fitted into: right of the rail, above the caption. */
export function stageLayout(width: number, height: number, rail: Box): { caption: Box; stage: Box } {
  const left = rail.x + rail.w, top = TOP_BAR_H + 12;
  const free = Math.max(1, width - left);
  const w = Math.min(CAPTION.maxW, Math.max(1, free - 2 * CAPTION.side));
  const caption: Box = { x: Math.round(left + (free - w) / 2), y: height - CAPTION.bottom - CAPTION.h, w, h: CAPTION.h };
  const stage: Box = { x: left + 24, y: top, w: Math.max(1, free - 48), h: Math.max(1, caption.y - top - 8) };
  return { caption, stage };
}
