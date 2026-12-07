import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useConverted, type ViewerProps } from "@/components/viewers/types";
import { ViewerLoading } from "@/components/viewers/ViewerLoading";
import { indexAt } from "@/lib/match";
import {
  rangeLocation,
  type SearchHint,
  selectionHandlers,
  useTextHighlights,
} from "@/lib/selection";
import { decodeText, lineLocator, lineStarts, partSpan } from "@/lib/viewer";

/** Lines rendered around the focused passage, more are added on request to keep the DOM small. */
const LINES_STEP = 2000;

/** Hint with the span of the lines of a location in the rendered text, which starts at line `first + 1` and where each line element starts with a break. */
const lineHint =
  (first: number): SearchHint =>
  ({ text }) => {
    const starts = lineStarts(text).slice(1);

    return (location) =>
      location?.type === "line" && location.to > first
        ? partSpan(
            "line",
            { ...location, from: Math.max(location.from - first, 1), to: location.to - first },
            starts,
            text.length,
          )
        : undefined;
  };

/** Text files, decoded while they are shown. */
export default function TextViewer(props: ViewerProps) {
  const text = useConverted(decodeText, props.file.blob, props.name);
  return text === undefined ? <ViewerLoading /> : <TextContent text={text} {...props} />;
}

function TextContent({ text, passages, focus, onSelect }: ViewerProps & { text: string }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const { starts, locate } = lineLocator(text);
  const [margin, setMargin] = useState({ before: LINES_STEP, after: LINES_STEP });
  // The focus is located in the full text, so that its lines are rendered before they are highlighted.
  const found = focus && locate(focus);
  const focusStart = found ? indexAt(starts, found.start) : 0;
  const focusEnd = found ? indexAt(starts, found.end - 1) + 1 : 0;
  const first = Math.max(0, focusStart - margin.before);
  const last = Math.min(starts.length, focusEnd + margin.after);
  // Painted again when other lines are rendered.
  useTextHighlights(ref, `${first}-${last}`, passages, focus, lineHint(first));

  // Split after the hooks, so that the compiler caches the lines together with the markup.
  const lines = text
    .slice(starts[first], last < starts.length ? starts[last] - 1 : text.length)
    .split("\n");

  const handlers = selectionHandlers((selection) => {
    onSelect(
      selection && {
        text: selection.text,
        location: rangeLocation(selection.range, "line", "line"),
      },
    );
  });

  const status = (side: "before" | "after") => (
    <div className="flex items-center gap-3 text-sm text-muted-foreground">
      {t("viewer.textTruncated", { shown: last - first, total: starts.length })}
      <Button
        variant="outline"
        size="sm"
        onClick={() => setMargin({ ...margin, [side]: margin[side] + LINES_STEP })}
      >
        {t("viewer.showMore")}
      </Button>
    </div>
  );

  return (
    <div className="space-y-3">
      {first > 0 && status("before")}
      <div ref={ref} className="w-max min-w-full font-mono text-xs leading-5" {...handlers}>
        {lines.map((line, i) => (
          <div
            key={first + i}
            data-line={first + i + 1}
            className="relative min-h-5 pl-14 whitespace-pre before:absolute before:left-0 before:w-10 before:text-right before:text-muted-foreground before:content-[attr(data-line)] before:select-none"
          >
            {line}
          </div>
        ))}
      </div>
      {last < starts.length && status("after")}
    </div>
  );
}
