import type { Derived, ExtractedParser } from "@/lib/db";
import { hasWords, indexAt, type Match, type Span } from "@/lib/match";
import type { Location } from "@/lib/schema";
import { hintedLocator, type SearchedPassage, type SearchHint } from "@/lib/selection";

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

/** Hint for the pages or lines of a text whose parts begin at `starts`. */
export function partHint(type: "page" | "line", starts: readonly number[]): SearchHint {
  return (text) => (location) => partSpan(type, location, starts, text.length);
}

/** Hint with the span from the heading of a heading location to the end of the text, where its passage is searched first. */
export const headingHint: SearchHint = (text) => {
  const starts = new Map<string, number>();

  return (location) => {
    if (location?.type !== "heading") {
      return undefined;
    }

    const start = starts.get(location.text) ?? text.indexOf(location.text);
    starts.set(location.text, start);

    return start >= 0 ? [start, text.length] : undefined;
  };
};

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

  const locate = hintedLocator(text, partHint("page", starts));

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
  const locate = hintedLocator(text, partHint("line", starts));

  return { starts, locate };
}

/** Texts of the parts of a content, none if its extraction failed. */
function contentTexts(content: Derived | string): readonly string[] {
  if (typeof content === "string") {
    return [content];
  }

  switch (content.kind) {
    case "pages":
      return content.pages;
    case "sections":
      return content.sections.flatMap(({ heading, text }) =>
        heading === undefined ? [text] : [heading, text],
      );
    case "failed":
      return [];
  }
}

/** Search for passages in the sections of a document, starting at the heading of their location. */
function sectionLocator(texts: readonly string[]): Locate {
  const text = texts.join("\n");
  return hintedLocator(text, headingHint);
}

/** Why a passage is not found in its file, `incomplete` if the file was only partially searched. */
export type Absence = "missing" | "incomplete";

/**
 * Absence of passages from a text file or the derived words of a file, undefined if a passage is found.
 * The matcher is undefined if the file has no words, such as a scanned PDF.
 */
export function absenceMatcher(
  content: Derived | string,
): ((passage: SearchedPassage) => Absence | undefined) | undefined {
  const texts = contentTexts(content);
  const locate = texts.some(hasWords) ? contentLocator(content, texts) : undefined;
  const absence: Absence =
    typeof content !== "string" && content.kind === "sections" && content.truncated
      ? "incomplete"
      : "missing";

  return locate && ((passage) => (locate(passage) ? undefined : absence));
}

function contentLocator(content: Derived | string, texts: readonly string[]): Locate | undefined {
  if (typeof content === "string") {
    return lineLocator(content).locate;
  }

  switch (content.kind) {
    case "pages":
      return pageLocator(content.pages);
    case "sections":
      return sectionLocator(texts);
    case "failed":
      return undefined;
  }
}
