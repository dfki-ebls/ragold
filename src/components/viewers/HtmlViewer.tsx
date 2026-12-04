import DOMPurify from "dompurify";
import { TriangleAlert } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useConverted, type ViewerProps } from "@/components/viewers/types";
import { ViewerLoading } from "@/components/viewers/ViewerLoading";
import { fileHtml, MAX_SHEET_COLUMNS, MAX_SHEET_ROWS } from "@/lib/extract";
import { selectionHandlers, useTextHighlights } from "@/lib/selection";
import type { Location } from "@/lib/schema";
import { headingHint } from "@/lib/viewer";

/** Location of the nearest non-empty heading before `node`, such as the sheet of a workbook, undefined if there is none. */
function headingBefore(root: HTMLElement, node: Node): Location | undefined {
  let heading: Location | undefined;

  for (const element of root.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
    const before =
      element.contains(node) ||
      element.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING;

    if (!before) {
      break;
    }

    const text = element.textContent.trim();

    if (text) {
      heading = { type: "heading", text };
    }
  }

  return heading;
}

/** DOCX documents and XLSX workbooks, converted to HTML while they are shown. */
export default function HtmlViewer({ file, name, passages, focus, onSelect }: ViewerProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const converted = useConverted(fileHtml, file.blob, name);
  const html = converted && DOMPurify.sanitize(converted.html);
  useTextHighlights(ref, html, passages, focus, headingHint);

  const handlers = selectionHandlers((selection) => {
    onSelect(
      selection && {
        text: selection.text,
        location: headingBefore(selection.element, selection.range.startContainer),
      },
    );
  });

  if (html === undefined) {
    return <ViewerLoading />;
  }

  return (
    <div className="space-y-3">
      {converted?.truncated && (
        <Alert>
          <TriangleAlert />
          <AlertDescription>
            {t("viewer.sheetsTruncated", { rows: MAX_SHEET_ROWS, columns: MAX_SHEET_COLUMNS })}
          </AlertDescription>
        </Alert>
      )}
      <div
        ref={ref}
        className="prose prose-sm max-w-none dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: html }}
        {...handlers}
      />
    </div>
  );
}
