// The client's text tags: <col=rrggbb> / </col> colour (</col> back to the draw colour),
// <shad=rrggbb> / <shad> (black) / </shad>, <str=rrggbb> / <str> (0x800000) / </str>, <u=rrggbb> / <u> (black)
// / </u>, <br> resets every style, <lt> <gt> are < and >, <img=N> is a mod icon (not drawn here, no sprite).
// Unknown tags are dropped, never drawn as text.

export interface TextRun {
  readonly text: string;
  readonly color: string;
  /** Shadow colour, null = none. */
  readonly shadow: string | null;
  readonly strike: string | null;
  readonly underline: string | null;
}

const hex = (s: string): string | null => (/^[0-9a-f]{1,6}$/i.test(s) ? `#${s.toLowerCase().padStart(6, '0')}` : null);

/** Split a tagged string into styled runs, starting from `color` and `shadow`. */
export function parseTags(text: string, color: string, shadow: string | null): TextRun[] {
  const out: TextRun[] = [];
  let col = color, shad = shadow, str: string | null = null, u: string | null = null;
  let buf = '';
  const flush = (): void => {
    if (buf) out.push({ text: buf, color: col, shadow: shad, strike: str, underline: u });
    buf = '';
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const end = ch === '<' ? text.indexOf('>', i + 1) : -1;
    if (end < 0) {
      buf += ch;
      continue;
    }
    const tag = text.slice(i + 1, end);
    i = end;
    if (tag === 'lt' || tag === 'gt') {
      buf += tag === 'lt' ? '<' : '>';
      continue;
    }
    flush();
    if (tag.startsWith('col=')) col = hex(tag.slice(4)) ?? col;
    else if (tag === '/col') col = color;
    else if (tag.startsWith('shad=')) shad = hex(tag.slice(5)) ?? shad;
    else if (tag === 'shad') shad = '#000000';
    else if (tag === '/shad') shad = shadow;
    else if (tag.startsWith('str=')) str = hex(tag.slice(4)) ?? str;
    else if (tag === 'str') str = '#800000';
    else if (tag === '/str') str = null;
    else if (tag.startsWith('u=')) u = hex(tag.slice(2)) ?? u;
    else if (tag === 'u') u = '#000000';
    else if (tag === '/u') u = null;
    else if (tag === 'br') {
      col = color;
      shad = shadow;
      str = null;
      u = null;
    }
  }
  flush();
  return out;
}

/** Text with the tags removed (<lt> / <gt> kept as characters). */
export function stripTags(text: string): string {
  return parseTags(text, '#ffffff', null).map((r) => r.text).join('');
}

/** "rrggbb" colour tag. */
export function colTag(color: string): string {
  return `<col=${color.replace('#', '').toLowerCase()}>`;
}

/** java.util.Random, enough of it for drawRandomAlphaAndSpacing. */
export function javaRandom(seed: number): () => number {
  const M = 0x5deece66dn, MASK = (1n << 48n) - 1n;
  let s = (BigInt(Math.trunc(seed)) ^ M) & MASK;
  return () => {
    s = (s * M + 0xbn) & MASK;
    return Number(BigInt.asIntN(32, s >> 16n));
  };
}

/**
 * The mouse-over text's jitter (seeded with cycle / 1000): an alpha of
 * 192..223 / 256 and an x offset per character that grows by 1 px with chance 1/4 per character.
 */
export function mouseoverJitter(seed: number, length: number): { alpha: number; offsets: number[] } {
  const rnd = javaRandom(seed);
  const alpha = (192 + (rnd() & 31)) / 256;
  const offsets: number[] = [];
  let x = 0;
  for (let i = 0; i < length; i++) {
    offsets.push(x);
    if ((rnd() & 3) === 0) x++;
  }
  return { alpha, offsets };
}
