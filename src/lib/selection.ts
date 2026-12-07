import { type RefObject, type SyntheticEvent, useEffect, useRef } from "react";
import { indexAt, type Match, passageLocator, type Span } from "@/lib/match";
import { type Location, type Passage, PASSAGE_GRADES, type PassageGrade } from "@/lib/schema";

/** Content picked in a document viewer, ready to become a passage. */
export interface ViewerSelection {
  text: string;
  location?: Location;
}

interface TextSelection {
  range: Range;
  text: string;
  /** The element the handlers are spread on. */
  element: HTMLElement;
}

/**
 * Event handlers reporting the non-empty selection inside the element they are spread on,
 * or null once it is gone. A pointer selection is reported on release, also outside the element.
 */
export function selectionHandlers(onSelect: (selection: TextSelection | null) => void) {
  const handle = (element: HTMLElement) => {
    const selection = window.getSelection();
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    const text = selection?.toString().trim() ?? "";
    const inside = range && !range.collapsed && element.contains(range.commonAncestorContainer);

    onSelect(inside && text ? { range: range.cloneRange(), text, element } : null);
  };

  return {
    onPointerDown: (event: SyntheticEvent<HTMLElement>) => {
      const element = event.currentTarget;
      const controller = new AbortController();
      const options = { signal: controller.signal };

      window.addEventListener(
        "pointerup",
        () => {
          controller.abort();
          handle(element);
        },
        options,
      );
      window.addEventListener("pointercancel", () => controller.abort(), options);
    },
    onKeyUp: (event: SyntheticEvent<HTMLElement>) => handle(event.currentTarget),
  };
}

/** The closest element with a `data-<name>` attribute around `node`. */
function closestDataElement(node: Node, name: string): Element | undefined {
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest(`[data-${name}]`) ?? undefined;
}

/** Numeric `data-<name>` attribute of the closest element around `node`, undefined if there is none. */
function closestData(node: Node, name: string): number | undefined {
  const value = closestDataElement(node, name)?.getAttribute(`data-${name}`);
  return value ? Number(value) : undefined;
}

/** Whether `range` selects no text of the element with `data-<name>` that it ends in. */
function endsBeforeText(range: Range, name: string): boolean {
  const element = closestDataElement(range.endContainer, name);

  if (!element) {
    return false;
  }

  const within = document.createRange();
  within.setStart(element, 0);
  within.setEnd(range.endContainer, range.endOffset);
  return within.toString().trim() === "";
}

/**
 * Location of the pages or lines between the elements with `data-<name>` around the ends of `range`.
 * An end outside such elements falls back to the other end,
 * and an element in which the range ends before any of its text is excluded.
 */
export function rangeLocation(
  range: Range,
  type: "page" | "line",
  name: string,
): Location | undefined {
  const start = closestData(range.startContainer, name);
  const end = closestData(range.endContainer, name);
  const from = start ?? end;
  const to = start && end && end > start && endsBeforeText(range, name) ? end - 1 : (end ?? start);

  return from && to ? { type, from, to } : undefined;
}

export function clearSelection(): void {
  window.getSelection()?.removeAllRanges();
}

/** Elements that separate words in the text of a viewer, such as pdf.js line ends or table cells. */
const BREAKS = new Set(["BR", "P", "DIV", "LI", "TD", "TH", "TR"]);

interface SearchText {
  text: string;
  headingStarts?: ReadonlyMap<string, number>;
}

/** Where the search for a passage starts, prepared once per text. */
export type SearchHint = (
  source: SearchText,
) => (location: Location | undefined) => Span | undefined;

/** Passage as searched in a document. */
export type SearchedPassage = Pick<Passage, "text" | "location">;

/** Passage as highlighted in a viewer. */
export type ViewerPassage = Pick<Passage, "text" | "location" | "grade">;

/** Text of the nodes in `root`, where elements such as table cells separate words. */
export function walkText(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const nodes: Text[] = [];
  const starts: number[] = [];
  const headingStarts = new Map<string, number>();
  let text = "";

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Text) {
      nodes.push(node);
      starts.push(text.length);
      text += node.data;
    } else if (node instanceof HTMLHeadingElement) {
      text += "\n";
      const heading = node.textContent.trim();

      if (heading && !headingStarts.has(heading)) {
        headingStarts.set(heading, text.length);
      }
    } else if (BREAKS.has(node.nodeName)) {
      text += "\n";
    }
  }

  return { text, nodes, starts, headingStarts };
}

/** Search for passages in `text`, starting at the span that `hint` gives for their location. */
export function hintedLocator(
  source: SearchText,
  hint?: SearchHint,
): (passage: SearchedPassage) => Match | null {
  const locate = passageLocator(source.text);
  const spanOf = hint?.(source);

  return (passage) => locate(passage.text, spanOf?.(passage.location));
}

/** Range of a passage in a text, null if it is not found. */
type TextSearch = (passage: SearchedPassage) => Range | null;

/** Search for passages in the text of `root`, starting at the `hint`. */
export function textSearch(root: Node, hint?: SearchHint): TextSearch {
  const source = walkText(root);
  const { nodes, starts } = source;
  const locate = hintedLocator(source, hint);

  // An end offset belongs to the node it ends, not to the one starting there.
  const point = (offset: number, end: boolean) => {
    const index = indexAt(starts, end ? offset - 1 : offset);
    return [nodes[index], offset - starts[index]] as const;
  };

  return (passage) => {
    const found = locate(passage);

    if (!found) {
      return null;
    }

    const range = document.createRange();
    range.setStart(...point(found.start, false));
    range.setEnd(...point(found.end, true));

    return range;
  };
}

/**
 * Paint ranges with the CSS Custom Highlight API, returns a cleanup function.
 * Higher priorities are painted on top.
 */
export function paintHighlight(name: string, ranges: Range[], priority = 0): () => void {
  if (!("highlights" in CSS)) {
    return () => undefined;
  }

  const highlight = new Highlight(...ranges);
  highlight.priority = priority;
  CSS.highlights.set(name, highlight);

  return () => CSS.highlights.delete(name);
}

export interface GradedRange {
  grade: PassageGrade;
  range: Range;
}

/** Ranges of the passages found by `search`. */
export function passageRanges(
  search: TextSearch,
  passages: readonly ViewerPassage[],
): GradedRange[] {
  return passages.flatMap((passage) => {
    const range = search(passage);
    return range ? [{ grade: passage.grade, range }] : [];
  });
}

/** Paint ranges with the `ragold-<grade>` highlights, returns a cleanup function. */
export function paintGrades(ranges: Iterable<GradedRange>): () => void {
  const byGrade = Map.groupBy(ranges, ({ grade }) => grade);
  const cleanups = PASSAGE_GRADES.map((grade) =>
    paintHighlight(
      `ragold-${grade}`,
      (byGrade.get(grade) ?? []).map(({ range }) => range),
    ),
  );

  return () => cleanups.forEach((cleanup) => cleanup());
}

/** Nearest ancestor of `node` that scrolls vertically. */
function scrollParent(node: Node): HTMLElement | null {
  for (let element = node.parentElement; element; element = element.parentElement) {
    const { overflowY } = getComputedStyle(element);
    const scrolls = overflowY === "auto" || overflowY === "scroll";

    if (scrolls && element.scrollHeight > element.clientHeight) {
      return element;
    }
  }

  return null;
}

/** Emphasize `range` above the passage highlights and optionally center it in its scroll container, returns a cleanup function. */
export function focusRange(range: Range, scroll = true): () => void {
  const container = scroll ? scrollParent(range.commonAncestorContainer) : null;

  if (container) {
    const box = range.getBoundingClientRect();
    const offset = box.top - container.getBoundingClientRect().top;
    container.scrollBy({ top: offset - Math.max(0, (container.clientHeight - box.height) / 2) });
  }

  return paintHighlight("ragold-focus", [range], 1);
}

/**
 * Highlight `passages` by grade inside `ref` once its text is rendered, painted again when `key` changes,
 * and scroll to `focus` once it is rendered.
 * The `key` identifies the rendered text and is undefined while there is none.
 */
export function useTextHighlights(
  ref: RefObject<HTMLElement | null>,
  key: string | number | undefined,
  passages: readonly ViewerPassage[],
  focus: SearchedPassage | undefined,
  hint?: SearchHint,
): void {
  const ready = key !== undefined;
  const search = useRef<TextSearch>(undefined);

  // Both highlight effects share one index of the text, which this effect refreshes first.
  useEffect(() => {
    const root = ref.current;
    search.current = ready && root ? textSearch(root, hint) : undefined;
  }, [ref, key, ready, hint]);

  useEffect(
    () => (search.current ? paintGrades(passageRanges(search.current, passages)) : undefined),
    [key, passages, hint],
  );

  useEffect(() => {
    const range = focus && search.current?.(focus);
    return range ? focusRange(range) : undefined;
  }, [ready, focus]);
}
