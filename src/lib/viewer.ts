import type { Derived, ExtractedParser, Section } from "@/lib/db";
import { indexAt, type Match, type Span } from "@/lib/match";
import type { Location } from "@/lib/schema";
import { hintedLocator, type SearchedPassage } from "@/lib/selection";

/** Viewers of files, DOCX and XLSX are shown as their extracted HTML. */
export type ViewerKind = "pdf" | "html" | "text" | "image" | "other";

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp"]);

const TEXT_EXTENSIONS = new Set(
  (
    "txt text md markdown rst adoc tex bib csv tsv log json jsonl ndjson xml yaml yml toml " +
    "ini cfg conf properties env html htm xhtml css scss js mjs cjs ts tsx jsx vue svelte " +
    "py ipynb r jl java kt scala groovy c h cc cpp hpp cs go rs rb php pl lua swift m " +
    "sh bash zsh fish ps1 bat sql graphql proto nix dockerfile makefile gradle srt vtt eml"
  ).split(" "),
);

/** Lowercase extension of a file name, the whole name if it has none, such as `dockerfile`. */
function fileExtension(name: string): string {
  return name.slice(name.lastIndexOf(".") + 1).toLowerCase();
}

/** Parsers of the words of files, text files are decoded when they are searched. */
export type Parser = ExtractedParser | "text";

/** Parser for a file name, chosen by its extension, undefined for files without words such as images. */
export function fileParser(name: string): Parser | undefined {
  const extension = fileExtension(name);

  if (extension === "pdf" || extension === "docx" || extension === "xlsx") {
    return extension;
  }

  return TEXT_EXTENSIONS.has(extension) ? "text" : undefined;
}

/** Parser for a file name whose words are extracted when it is stored, undefined for others. */
export function extractedParser(name: string): ExtractedParser | undefined {
  const parser = fileParser(name);
  return parser === "text" ? undefined : parser;
}

/** Identity of the words of a content read by a parser, as keyed by its derived content. */
export function parsedId(sha256: string, parser: Parser): string {
  return `${sha256}/${parser}`;
}

/** Viewer for a file name, chosen by its extension. */
export function viewerKind(name: string): ViewerKind {
  const parser = fileParser(name);

  if (parser === "docx" || parser === "xlsx") {
    return "html";
  }

  return parser ?? (IMAGE_EXTENSIONS.has(fileExtension(name)) ? "image" : "other");
}

/** Decode text as UTF-8, falling back to Windows-1252 for legacy files, with `\n` line breaks only. */
export async function decodeText(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  let text: string;

  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder("windows-1252").decode(buffer);
  }

  return text.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
}

/** Offsets where the lines of `text` start. */
export function lineStarts(text: string): number[] {
  const starts = [0];

  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) {
    starts.push(i + 1);
  }

  return starts;
}

/**
 * Span of the pages or lines of a location in a text of `length` whose parts begin at `starts`,
 * where the search for its passage starts.
 */
export function partSpan(
  type: "page" | "line",
  location: Location | undefined,
  starts: readonly number[],
  length: number,
): Span | undefined {
  return location?.type === type && location.from <= starts.length
    ? [starts[location.from - 1], starts.at(location.to) ?? length]
    : undefined;
}

/** Span from the heading of a heading location to the end of `text`, where its passage is searched first. */
export function headingSpan(text: string, location: Location | undefined): Span | undefined {
  const start = location?.type === "heading" ? text.indexOf(location.text) : -1;
  return start >= 0 ? [start, text.length] : undefined;
}

/** Location of a page or line span, undefined if a bound is unknown. */
export function spanLocation(
  type: "page" | "line",
  from: number | undefined,
  to: number | undefined,
): Location | undefined {
  return from && to ? { type, from: Math.min(from, to), to: Math.max(from, to) } : undefined;
}

type Locate = (passage: SearchedPassage) => Match | { page: number } | null;

/** Search for passages in the pages of a PDF, starting at the pages of their location. */
export function pageLocator(
  pages: readonly string[],
): (passage: SearchedPassage) => { page: number } | null {
  const starts: number[] = [];
  let text = "";

  for (const page of pages) {
    starts.push(text.length);
    text += `${page}\n`;
  }

  const locate = hintedLocator(text, (text, location) =>
    partSpan("page", location, starts, text.length),
  );

  return (passage) => {
    const found = locate(passage);
    return found && { page: indexAt(starts, found.start) + 1 };
  };
}

/** Search for passages in a text file, starting at the lines of their location. */
export function lineLocator(text: string): {
  starts: number[];
  locate: (passage: SearchedPassage) => Match | null;
} {
  const starts = lineStarts(text);
  const locate = hintedLocator(text, (text, location) =>
    partSpan("line", location, starts, text.length),
  );

  return { starts, locate };
}

/** Search for passages in the sections of a document, starting at the heading of their location. */
function sectionLocator(sections: readonly Section[]): Locate {
  const text = sections
    .flatMap(({ heading, text }) => (heading === undefined ? [text] : [heading, text]))
    .join("\n");

  return hintedLocator(text, headingSpan);
}

/** Why a passage is not found in its file, `incomplete` if the file was only partially searched. */
export type Absence = "missing" | "incomplete";

/**
 * Absence of passages from a text file or the derived words of a file, undefined if a passage is found.
 * The matcher is undefined if the file has no words.
 */
export function absenceMatcher(
  content: Derived | string,
): ((passage: SearchedPassage) => Absence | undefined) | undefined {
  const locate = contentLocator(content);
  const absence: Absence =
    typeof content !== "string" && content.kind === "sections" && content.truncated
      ? "incomplete"
      : "missing";

  return locate && ((passage) => (locate(passage) ? undefined : absence));
}

function contentLocator(content: Derived | string): Locate | undefined {
  if (typeof content === "string") {
    return lineLocator(content).locate;
  }

  switch (content.kind) {
    case "pages":
      return pageLocator(content.pages);
    case "sections":
      return sectionLocator(content.sections);
    case "failed":
      return undefined;
  }
}
