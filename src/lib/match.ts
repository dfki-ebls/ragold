/** Share of passage tokens that the fallback must find in order within a window. */
const MATCH_THRESHOLD = 0.8;

/** Passages with more tokens are only matched by containment, since the in-order fallback is quadratic. */
const MAX_FUZZY_TOKENS = 2000;

const GRAPHEMES = new Intl.Segmenter(undefined, { granularity: "grapheme" });
// Hyphens, the soft hyphen, and the characters that NFKC maps to a hyphen.
const HYPHEN_BREAK = /[-\u00AD\u2010\u2011\uFE63\uFF0D][^\S\n]*\n\s*/y;
const WORD = /[\p{L}\p{M}\p{N}]/u;

/** `[start, end)` offsets into a text. */
export type Span = readonly [number, number];

export interface Match {
  start: number;
  end: number;
}

interface Normalized {
  text: string;
  /** Original `[start, end)` offsets of the segment that produced each character of `text`. */
  starts: Uint32Array;
  ends: Uint32Array;
}

function grow(array: Uint32Array) {
  const grown = new Uint32Array(array.length * 2);
  grown.set(array);
  return grown;
}

function normalize(text: string): Normalized {
  let output = "";
  let starts = new Uint32Array(text.length + 16);
  let ends = new Uint32Array(starts.length);
  let length = 0;
  let space = false;
  let skip = 0;

  // One entry per UTF-16 code unit, so that the arrays align with indices of the output.
  const append = (chars: string, start: number, end: number) => {
    while (length + chars.length > starts.length) {
      starts = grow(starts);
      ends = grow(ends);
    }

    starts.fill(start, length, length + chars.length);
    ends.fill(end, length, length + chars.length);
    length += chars.length;
    output += chars;
  };

  for (const { segment, index: start } of GRAPHEMES.segment(text)) {
    if (start < skip) {
      continue;
    }

    HYPHEN_BREAK.lastIndex = start;

    // Words hyphenated across lines are joined by dropping the hyphen and the break.
    if (HYPHEN_BREAK.test(text)) {
      skip = HYPHEN_BREAK.lastIndex;
      continue;
    }

    const end = start + segment.length;

    for (const char of segment.normalize("NFKC").toLowerCase()) {
      if (!WORD.test(char)) {
        space ||= length > 0;
        continue;
      }

      if (space) {
        append(" ", start, start);
        space = false;
      }

      append(char, start, end);
    }
  }

  return { text: output, starts: starts.subarray(0, length), ends: ends.subarray(0, length) };
}

/**
 * Canonical form for comparing passages: NFKC, lower case, words hyphenated across lines joined,
 * everything but letters, marks and digits replaced by single spaces.
 *
 * @example normalizePassage("**Well-\n  known** | ﬁle") === "wellknown file"
 */
export function normalizePassage(text: string): string {
  return normalize(text).text;
}

/** Index of the first element of the sorted `array` that is at least `value`. */
function lowerBound(array: ArrayLike<number>, value: number): number {
  let low = 0;
  let high = array.length;

  while (low < high) {
    const middle = (low + high) >>> 1;

    if (array[middle] < value) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
}

/** Index of the part that contains `offset`, given the sorted offsets where the parts start. */
export function indexAt(starts: ArrayLike<number>, offset: number): number {
  return lowerBound(starts, offset + 1) - 1;
}

/** Distance of `position` to `span`, zero inside. */
function distance(position: number, [start, end]: Span): number {
  return position < start ? start - position : Math.max(0, position - end + 1);
}

/** For each prefix of `b`, the length of the longest common subsequence with `a`. */
function lcsPrefixes(a: readonly string[], b: readonly string[]): number[] {
  const column = new Uint32Array(a.length + 1);
  const result = [0];

  for (const token of b) {
    let diagonal = 0;

    for (let i = 1; i <= a.length; i++) {
      const above = column[i];
      column[i] = a[i - 1] === token ? diagonal + 1 : Math.max(column[i - 1], above);
      diagonal = above;
    }

    result.push(column[a.length]);
  }

  return result;
}

/** Window of `size` tokens within `[from, to)` with the largest multiset overlap with `needle`, as its start index. */
function bestWindow(
  needle: readonly string[],
  tokens: readonly string[],
  from: number,
  to: number,
  size: number,
): number {
  const missing = new Map<string, number>();

  for (const token of needle) {
    missing.set(token, (missing.get(token) ?? 0) + 1);
  }

  let overlap = 0;
  let best = { start: from, overlap: -1 };

  for (let i = from; i < to; i++) {
    const added = missing.get(tokens[i]);

    if (added !== undefined) {
      missing.set(tokens[i], added - 1);
      overlap += added > 0 ? 1 : 0;
    }

    const removed = i - size >= from ? missing.get(tokens[i - size]) : undefined;

    if (removed !== undefined) {
      missing.set(tokens[i - size], removed + 1);
      overlap -= removed >= 0 ? 1 : 0;
    }

    if (i - from >= size - 1 && overlap > best.overlap) {
      best = { start: i - size + 1, overlap };
    }
  }

  return best.start;
}

interface Tokens {
  tokens: string[];
  /** Offset in the text where each token starts, plus one past the end. */
  offsets: Uint32Array;
}

function tokenize(text: string): Tokens {
  const tokens = text.split(" ");
  const offsets = new Uint32Array(tokens.length + 1);

  tokens.forEach((token, i) => {
    offsets[i + 1] = offsets[i] + token.length + 1;
  });

  return { tokens, offsets };
}

/** Search for a passage, preferring matches in or near `near`, an original span of the haystack. */
export type PassageLocator = (passage: string, near?: Span) => Match | null;

/**
 * Locator of passages in `haystack`, returning `[start, end)` offsets into `haystack`.
 * Normalized containment on word boundaries comes first, the one closest to `near` wins.
 * Otherwise, containment within words and then the window of about the passage's length whose tokens
 * cover at least `MATCH_THRESHOLD` of the passage tokens in order match,
 * searched in `near` first and then everywhere.
 * The haystack is indexed once on the first search, so reuse the locator for several passages.
 */
export function passageLocator(haystack: string): PassageLocator {
  let normalized: Normalized | undefined;
  let tokenized: Tokens | undefined;

  return (passage, near) => {
    const needle = normalizePassage(passage);

    if (!needle) {
      return null;
    }

    const { text, starts, ends } = (normalized ??= normalize(haystack));

    if (!text) {
      return null;
    }

    const all: Span = [0, text.length];
    const region: Span = near ? [lowerBound(starts, near[0]), lowerBound(starts, near[1])] : all;
    const span = (start: number, end: number) => [starts[start], ends[end - 1]] as const;
    const tokensOf = () => (tokenized ??= tokenize(text));

    /** Occurrence of the needle closest to the region. */
    const contained = (bounded: boolean): Match | null => {
      let best: { start: number; distance: number } | undefined;

      for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
        const end = i + needle.length;
        const onBoundary =
          (i === 0 || text[i - 1] === " ") && (end === text.length || text[end] === " ");
        const current = distance(i, region);

        if (bounded && !onBoundary) {
          continue;
        }

        if (best && current >= best.distance) {
          break;
        }

        best = { start: i, distance: current };
      }

      if (!best) {
        return null;
      }

      const [start, end] = span(best.start, best.start + needle.length);
      return { start, end };
    };

    /** Window of tokens within `[from, to)` above the threshold. */
    const covered = (from: number, to: number): Match | null => {
      const needleTokens = needle.split(" ");
      const size = Math.min(needleTokens.length, to - from);

      if (size < 1 || needleTokens.length > MAX_FUZZY_TOKENS) {
        return null;
      }

      const { tokens, offsets } = tokensOf();
      const start = bestWindow(needleTokens, tokens, from, to, size);
      const window = tokens.slice(start, start + size);
      const forward = lcsPrefixes(needleTokens, window);
      const matched = forward[size];

      if (matched / needleTokens.length < MATCH_THRESHOLD) {
        return null;
      }

      // Trim the window to its first and last token that take part in the in-order match.
      const last = forward.indexOf(matched) - 1;
      const backward = lcsPrefixes(
        needleTokens.toReversed(),
        window.slice(0, last + 1).toReversed(),
      );
      const first = last + 1 - backward.indexOf(matched);
      const [matchStart, matchEnd] = span(offsets[start + first], offsets[start + last + 1] - 1);

      return { start: matchStart, end: matchEnd };
    };

    /** Token window of the region, which needs the tokens. */
    const nearCovered = (): Match | null => {
      const { offsets } = tokensOf();
      return covered(indexAt(offsets, region[0]), indexAt(offsets, region[1] - 1) + 1);
    };

    return (
      contained(true) ??
      contained(false) ??
      (near ? nearCovered() : null) ??
      covered(0, tokensOf().tokens.length)
    );
  };
}

/** Whether a text has any word that passages can be matched with. */
export function hasWords(text: string): boolean {
  // Normalized only if needed, which is rare and costly for a large text.
  return WORD.test(text) || WORD.test(text.normalize("NFKC"));
}
