import { type RefObject, type SyntheticEvent, useEffect } from "react";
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

/** Numeric `data-<name>` attribute of the closest element around `node`, undefined if there is none. */
export function closestData(node: Node, name: string): number | undefined {
  const element = node instanceof Element ? node : node.parentElement;
  const value = element?.closest(`[data-${name}]`)?.getAttribute(`data-${name}`);
  return value ? Number(value) : undefined;
}

export function clearSelection(): void {
  window.getSelection()?.removeAllRanges();
}

/** Elements that separate words in the text of a viewer, such as pdf.js line ends or table cells. */
const BREAKS = new Set([
  "BR",
  "P",
  "DIV",
  "LI",
  "TD",
  "TH",
  "TR",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
]);

/** Where the search for a passage starts in the text of a viewer, such as the span of its heading. */
type SearchHint = (text: string, location: Location | undefined) => Span | undefined;

/** Passage as searched in a document. */
export type SearchedPassage = Pick<Passage, "text" | "location">;

/** Passage as highlighted in a viewer. */
export type ViewerPassage = Pick<Passage, "text" | "location" | "grade">;

/** Text of the nodes in `root`, where elements such as table cells separate words. */
export function walkText(root: Node): { text: string; nodes: Text[]; starts: number[] } {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const nodes: Text[] = [];
  const starts: number[] = [];
  let text = "";

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Text) {
      nodes.push(node);
      starts.push(text.length);
      text += node.data;
    } else if (BREAKS.has(node.nodeName)) {
      text += "\n";
    }
  }

  return { text, nodes, starts };
}

/** Search for passages in `text` with `passageLocator`, starting at the span that `hint` gives for their location. */
export function hintedLocator(
  text: string,
  hint?: SearchHint,
): (passage: SearchedPassage) => Match | null {
  const locate = passageLocator(text);
  return (passage) => locate(passage.text, hint?.(text, passage.location));
}

/** Range of a passage in a text, null if it is not found. */
type TextSearch = (passage: SearchedPassage) => Range | null;

/** Search for passages in the text of `root`, starting at the `hint`. */
export function textSearch(root: Node, hint?: SearchHint): TextSearch {
  const { text, nodes, starts } = walkText(root);
  const locate = hintedLocator(text, hint);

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

/** Emphasize `range` above the passage highlights and optionally scroll to it, returns a cleanup function. */
export function focusRange(range: Range, scroll = true): () => void {
  if (scroll) {
    range.startContainer.parentElement?.scrollIntoView({ block: "center" });
  }

  return paintHighlight("ragold-focus", [range], 1);
}

/**
 * Highlight `passages` by grade inside `ref` once `content` is rendered, painted again when it changes,
 * and scroll to `focus` once it is rendered.
 */
export function useTextHighlights(
  ref: RefObject<HTMLElement | null>,
  content: unknown,
  passages: readonly ViewerPassage[],
  focus: SearchedPassage | undefined,
  hint?: SearchHint,
): void {
  const ready = content !== undefined;

  useEffect(() => {
    const root = ref.current;
    return content !== undefined && root
      ? paintGrades(passageRanges(textSearch(root, hint), passages))
      : undefined;
  }, [ref, content, passages, hint]);

  useEffect(() => {
    const root = ref.current;
    const range = ready && focus && root ? textSearch(root, hint)(focus) : null;
    return range ? focusRange(range) : undefined;
  }, [ref, ready, focus, hint]);
}
