/** Share of passage tokens that the fallback must find in order within a window. */
const MATCH_THRESHOLD = 0.8;

const GRAPHEMES = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const HYPHEN_BREAK = /[-­‐][^\S\n]*\n\s*/y;
const WORD = /[\p{L}\p{M}\p{N}]/u;

/**
 * How well a passage was found: exactly as whole words, approximately, not at all,
 * or not in the searched part of a partially searched file.
 */
export type MatchQuality = "exact" | "fuzzy" | "none" | "incomplete";

/** `[start, end)` offsets into a text. */
export type Span = readonly [number, number];

export interface Match {
  start: number;
  end: number;
  quality: Exclude<MatchQuality, "none" | "incomplete">;
}

interface Normalized {
  text: string;
  /** Original `[start, end)` offsets of the segment that produced each character of `text`. */
  starts: number[];
  ends: number[];
}

function normalize(text: string): Normalized {
  const starts: number[] = [];
  const ends: number[] = [];
  let output = "";
  let space = false;
  let skip = 0;

  // One entry per UTF-16 code unit, so that the arrays align with indices of the output.
  const append = (chars: string, start: number, end: number) => {
    for (const unit of chars.split("")) {
      starts.push(start);
      ends.push(end);
      output += unit;
    }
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
        space ||= output.length > 0;
        continue;
      }

      if (space) {
        append(" ", start, start);
        space = false;
      }

      append(char, start, end);
    }
  }

  return { text: output, starts, ends };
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
export function indexAt(starts: readonly number[], offset: number): number {
  return lowerBound(starts, offset + 1) - 1;
}

/** Distance of `position` to `span`, zero inside. */
function distance(position: number, [start, end]: Span): number {
  return position < start ? start - position : Math.max(0, position - end + 1);
}

/** For each prefix of `b`, the length of the longest common subsequence with `a`. */
function lcsPrefixes(a: readonly string[], b: readonly string[]): number[] {
  const column = Array.from({ length: a.length + 1 }, () => 0);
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

/** Window of `size` tokens with the largest multiset overlap with `needle`, as its start index. */
function bestWindow(needle: readonly string[], tokens: readonly string[], size: number): number {
  const missing = new Map<string, number>();

  for (const token of needle) {
    missing.set(token, (missing.get(token) ?? 0) + 1);
  }

  let overlap = 0;
  let best = { start: 0, overlap: -1 };

  for (let i = 0; i < tokens.length; i++) {
    const added = missing.get(tokens[i]);

    if (added !== undefined) {
      missing.set(tokens[i], added - 1);
      overlap += added > 0 ? 1 : 0;
    }

    const removed = i >= size ? missing.get(tokens[i - size]) : undefined;

    if (removed !== undefined) {
      missing.set(tokens[i - size], removed + 1);
      overlap -= removed >= 0 ? 1 : 0;
    }

    if (i >= size - 1 && overlap > best.overlap) {
      best = { start: i - size + 1, overlap };
    }
  }

  return best.start;
}

interface Index extends Normalized {
  tokens: string[];
  /** Offset in `text` where each token starts, plus one past the end. */
  offsets: number[];
}

function indexOf(haystack: string): Index {
  const normalized = normalize(haystack);
  const tokens = normalized.text.split(" ");
  const offsets = [0];
  let offset = 0;

  for (const token of tokens) {
    offset += token.length + 1;
    offsets.push(offset);
  }

  return { ...normalized, tokens, offsets };
}

/** Search for a passage, preferring matches in or near `near`, an original span of the haystack. */
type PassageLocator = (passage: string, near?: Span) => Match | null;

/**
 * Locator of passages in `haystack`, returning `[start, end)` offsets into `haystack` with the quality.
 * Exact matches are normalized containment on word boundaries, the one closest to `near` wins.
 * Otherwise, containment within words and then the window of about the passage's length whose tokens
 * cover at least `MATCH_THRESHOLD` of the passage tokens in order are fuzzy matches,
 * searched in `near` first and then everywhere.
 * The haystack is indexed once on the first search, so reuse the locator for several passages.
 */
export function passageLocator(haystack: string): PassageLocator {
  let index: Index | undefined;

  return (passage, near) => {
    const needle = normalizePassage(passage);
    const { text, starts, ends, tokens, offsets } = (index ??= indexOf(haystack));

    if (!needle || !text) {
      return null;
    }

    const all: Span = [0, text.length];
    const region: Span = near ? [lowerBound(starts, near[0]), lowerBound(starts, near[1])] : all;
    const span = (start: number, end: number) => [starts[start], ends[end - 1]] as const;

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
      return { start, end, quality: bounded ? "exact" : "fuzzy" };
    };

    /** Window of tokens within `[from, to)` above the threshold. */
    const covered = (from: number, to: number): Match | null => {
      const needleTokens = needle.split(" ");
      const size = Math.min(needleTokens.length, to - from);

      if (size < 1) {
        return null;
      }

      const start = from + bestWindow(needleTokens, tokens.slice(from, to), size);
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

      return { start: matchStart, end: matchEnd, quality: "fuzzy" };
    };

    return (
      contained(true) ??
      contained(false) ??
      (near ? covered(indexAt(offsets, region[0]), indexAt(offsets, region[1] - 1) + 1) : null) ??
      covered(0, tokens.length)
    );
  };
}
