import { type ComponentType, lazy, useEffect, useState } from "react";
import type { Derived } from "@/lib/db";
import type { ViewerPassage, ViewerSelection } from "@/lib/selection";
import type { ViewerKind } from "@/lib/viewer";

/** Stored file with its derived words, which are missing until their extraction finished. */
interface ViewerFile {
  blob: Blob;
  derived?: Derived;
}

export interface ViewerProps {
  file: ViewerFile;
  name: string;
  /** Passages of the document, highlighted by grade, best effort. */
  passages: readonly ViewerPassage[];
  /** Passage to scroll to and emphasize, every new object scrolls again. */
  focus?: ViewerPassage;
  onSelect: (selection: ViewerSelection | null) => void;
}

type Converted<T> = { blob: Blob } & ({ value: T } | { error: unknown });

/** Content that `convert` makes of a file while it is shown, undefined until it is ready, thrown if it fails. */
export function useConverted<T>(
  convert: (blob: Blob, name: string) => Promise<T>,
  blob: Blob,
  name: string,
): T | undefined {
  const [converted, setConverted] = useState<Converted<T>>();

  useEffect(() => {
    let current = true;
    convert(blob, name).then(
      (value) => current && setConverted({ blob, value }),
      (error: unknown) => current && setConverted({ blob, error }),
    );

    return () => {
      current = false;
    };
  }, [convert, blob, name]);

  if (converted?.blob !== blob) {
    return undefined;
  }

  if ("error" in converted) {
    throw converted.error;
  }

  return converted.value;
}

/** Viewer of each kind, whose module is loaded on first render. */
export const VIEWERS: Record<ViewerKind, ComponentType<ViewerProps>> = {
  pdf: lazy(() => import("@/components/viewers/PdfViewer")),
  html: lazy(() => import("@/components/viewers/HtmlViewer")),
  text: lazy(() => import("@/components/viewers/TextViewer")),
  image: lazy(() => import("@/components/viewers/ImageViewer")),
  other: lazy(() => import("@/components/viewers/FileViewer")),
};
