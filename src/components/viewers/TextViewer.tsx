import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useConverted, type ViewerProps } from "@/components/viewers/types";
import { ViewerLoading } from "@/components/viewers/ViewerLoading";
import { indexAt } from "@/lib/match";
import type { Location } from "@/lib/schema";
import { closestData, selectionHandlers, useTextHighlights } from "@/lib/selection";
import { decodeText, lineLocator, lineStarts, partSpan, spanLocation } from "@/lib/viewer";

/** Lines rendered at once, more are added on request to keep the DOM small. */
const LINES_STEP = 2000;

/** Span of the lines of a location in the rendered text, where each line element starts with a break. */
function lineHint(text: string, location: Location | undefined) {
  return partSpan("line", location, lineStarts(text).slice(1), text.length);
}

/** Text files, decoded while they are shown. */
export default function TextViewer(props: ViewerProps) {
  const text = useConverted(decodeText, props.file.blob, props.name);
  return text === undefined ? <ViewerLoading /> : <TextContent text={text} {...props} />;
}

function TextContent({ text, passages, focus, onSelect }: ViewerProps & { text: string }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const { starts, locate } = lineLocator(text);
  // The focus is located in the full text, so that its lines are rendered before they are highlighted.
  const found = focus && locate(focus);
  const focusEnd = found ? indexAt(starts, found.end - 1) + 1 : 0;
  const [requested, setRequested] = useState(LINES_STEP);
  const limit = Math.max(requested, focusEnd + LINES_STEP);
  // Painted again when more lines are rendered.
  useTextHighlights(ref, limit, passages, focus, lineHint);

  // Split after the hooks, so that the compiler caches the lines together with the markup.
  const lines = text.split("\n");

  const handlers = selectionHandlers((selection) => {
    if (!selection) {
      onSelect(null);
      return;
    }

    const { range } = selection;
    const from = closestData(range.startContainer, "line");
    let to = closestData(range.endContainer, "line");

    // A selection ending at the start of a line does not include that line.
    if (from && to && to > from && range.endOffset === 0) {
      to--;
    }

    onSelect({ text: selection.text, location: spanLocation("line", from, to) });
  });

  return (
    <div className="space-y-3">
      <div ref={ref} className="w-max min-w-full font-mono text-xs leading-5" {...handlers}>
        {lines.slice(0, limit).map((line, i) => (
          <div
            key={i}
            data-line={i + 1}
            className="relative min-h-5 pl-14 whitespace-pre before:absolute before:left-0 before:w-10 before:text-right before:text-muted-foreground before:content-[attr(data-line)] before:select-none"
          >
            {line}
          </div>
        ))}
      </div>
      {limit < lines.length && (
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          {t("viewer.textTruncated", { shown: limit, total: lines.length })}
          <Button variant="outline" size="sm" onClick={() => setRequested(limit + LINES_STEP)}>
            {t("viewer.showMore")}
          </Button>
        </div>
      )}
    </div>
  );
}
