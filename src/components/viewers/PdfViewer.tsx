// Imported first, since the viewer reads the library from the global scope that this module sets.
import { openPdf } from "@/lib/pdfjs";
import "pdfjs-dist/web/pdf_viewer.css";
import { EventBus, LinkTarget, PDFLinkService, PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import { useEffect, useRef, useState } from "react";
import type { ViewerProps } from "@/components/viewers/types";
import { ViewerLoading } from "@/components/viewers/ViewerLoading";
import {
  closestData,
  focusRange,
  type GradedRange,
  paintGrades,
  passageRanges,
  selectionHandlers,
  textSearch,
  type ViewerPassage,
} from "@/lib/selection";
import { pageLocator, spanLocation } from "@/lib/viewer";

/**
 * Call `paint` for each of `pages` now and again whenever pdf.js renders one of them,
 * since it rebuilds the text layers on rendering.
 */
function onTextLayers(
  viewer: PDFViewer,
  signal: AbortSignal,
  pages: ReadonlySet<number>,
  paint: (page: number, layer: Element) => void,
): void {
  const repaint = (page: number) => {
    const layer = viewer.container.querySelector(`[data-page-number="${page}"] .textLayer`);
    if (layer && pages.has(page)) paint(page, layer);
  };

  viewer.eventBus.on(
    "textlayerrendered",
    ({ pageNumber }: { pageNumber: number }) => repaint(pageNumber),
    {
      signal,
    },
  );
  pages.forEach(repaint);
}

/** Opens the PDF for as long as it is shown, its passages are located in the derived page text. */
export default function PdfViewer({ file, passages, focus, onSelect }: ViewerProps) {
  const { blob, derived } = file;
  const ref = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState<PDFViewer>();
  const [error, setError] = useState<unknown>();
  const locate = derived?.kind === "pages" ? pageLocator(derived.pages) : undefined;

  useEffect(() => {
    const container = ref.current;

    if (!container) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const eventBus = new EventBus();
    const linkService = new PDFLinkService({ eventBus, externalLinkTarget: LinkTarget.BLANK });
    // `abortSignal` detaches the listeners of the viewer, it is supported but missing from the typings.
    const options = {
      container,
      eventBus,
      linkService,
      removePageBorders: true,
      abortSignal: signal,
    };
    const viewer = new PDFViewer(options);
    const fit = () => {
      viewer.currentScaleValue = "page-width";
    };
    const observer = new ResizeObserver(fit);
    const loading = openPdf(blob);

    eventBus.on(
      "pagesinit",
      () => {
        fit();
        setViewer(viewer);
      },
      { signal },
    );
    linkService.setViewer(viewer);
    loading.then(
      (pdf) => {
        if (signal.aborted) {
          return;
        }

        observer.observe(container);
        linkService.setDocument(pdf);
        viewer.setDocument(pdf);
      },
      (error: unknown) => {
        if (!signal.aborted) setError(error);
      },
    );

    return () => {
      controller.abort();
      observer.disconnect();
      viewer.setDocument(null);
      linkService.setDocument(null);
      setViewer(undefined);
      void loading.then(
        (pdf) => pdf.loadingTask.destroy(),
        () => undefined,
      );
    };
  }, [blob]);

  useEffect(() => {
    if (!viewer || !locate) {
      return;
    }

    const controller = new AbortController();
    const painted = new Map<number, GradedRange[]>();
    const byPage = new Map<number, ViewerPassage[]>();
    let clear: (() => void) | undefined;

    for (const passage of passages) {
      const page = locate(passage)?.page;
      if (page) byPage.set(page, [...(byPage.get(page) ?? []), passage]);
    }

    onTextLayers(viewer, controller.signal, new Set(byPage.keys()), (page, layer) => {
      painted.set(page, passageRanges(textSearch(layer), byPage.get(page) ?? []));
      clear = paintGrades([...painted.values()].flat());
    });

    return () => {
      controller.abort();
      clear?.();
    };
  }, [viewer, locate, passages]);

  useEffect(() => {
    const page = focus && locate?.(focus)?.page;

    if (!viewer || !focus || !page) {
      return;
    }

    const controller = new AbortController();
    let clear: (() => void) | undefined;

    viewer.scrollPageIntoView({ pageNumber: page });
    onTextLayers(viewer, controller.signal, new Set([page]), (_, layer) => {
      const range = textSearch(layer)(focus);

      // Scroll to the passage once, repaints follow when the page is rendered again.
      if (range) clear = focusRange(range, !clear);
    });

    return () => {
      controller.abort();
      clear?.();
    };
  }, [viewer, locate, focus]);

  const handlers = selectionHandlers((selection) => {
    onSelect(
      selection && {
        text: selection.text.replace(/\s+/g, (space) => (space.includes("\n") ? "\n" : " ")),
        location: spanLocation(
          "page",
          closestData(selection.range.startContainer, "page-number"),
          closestData(selection.range.endContainer, "page-number"),
        ),
      },
    );
  });

  if (error) {
    throw error;
  }

  // pdf.js requires an absolutely positioned scroll container.
  return (
    <div className="relative h-full">
      {!viewer && <ViewerLoading />}
      <div ref={ref} className="absolute inset-0 overflow-auto" {...handlers}>
        <div className="pdfViewer" />
      </div>
    </div>
  );
}
