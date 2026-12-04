import type { CellValue, Sheet } from "read-excel-file/browser";
import { db, type Derived, type ExtractedParser, type Section } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { walkText } from "@/lib/selection";
import { extractedParser, fileParser, parsedId } from "@/lib/viewer";

/** Version of the extraction, raising it extracts all stored files again on startup. */
const EXTRACTOR_VERSION = 3;

/** Rows and columns of each sheet of a workbook that are converted, which keeps large sheets responsive. */
export const MAX_SHEET_ROWS = 1000;
export const MAX_SHEET_COLUMNS = 100;

/** Milliseconds of a day, JavaScript dates have no leap seconds. */
const DAY = 86_400_000;

/** File to extract, keyed by the hash of its content. */
interface SourceFile {
  sha256: string;
  name: string;
  blob: Blob;
}

/** HTML of a file, truncated if rows or columns of a workbook were left out. */
export interface FileHtml {
  html: string;
  truncated: boolean;
}

/** Text of each page, extracted one page at a time to bound memory. */
async function pdfPages(blob: Blob): Promise<string[]> {
  const { openPdf } = await import("@/lib/pdfjs");
  const proxy = await openPdf(blob);
  const pages: string[] = [];

  try {
    for (let number = 1; number <= proxy.numPages; number++) {
      const page = await proxy.getPage(number);

      try {
        const { items } = await page.getTextContent();
        // Line ends become breaks as in the text layer, so that words of adjacent lines stay apart.
        pages.push(
          items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""),
        );
      } finally {
        page.cleanup();
      }
    }

    return pages;
  } finally {
    void proxy.loadingTask.destroy();
  }
}

async function docxHtml(blob: Blob): Promise<FileHtml> {
  const { default: mammoth } = await import("mammoth");
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });

  return { html: value, truncated: false };
}

/** Display text of a cell, dates without a time of day are shown as plain dates. */
function cellText(value: CellValue | null): string {
  if (value instanceof Date) {
    const iso = value.toISOString();
    return value.getTime() % DAY === 0 ? iso.slice(0, 10) : iso;
  }

  return value === null || typeof value === "function" ? "" : String(value);
}

/** Each sheet as a heading with its name, which locates passages, followed by a table of its rows. */
function sheetsHtml(sheets: readonly Sheet[]): FileHtml {
  const root = document.createElement("div");
  let truncated = false;

  for (const { sheet, data } of sheets) {
    truncated ||=
      data.length > MAX_SHEET_ROWS || data.some((row) => row.length > MAX_SHEET_COLUMNS);
    root.append(Object.assign(document.createElement("h2"), { textContent: sheet }));
    const table = root.appendChild(document.createElement("table"));

    for (const row of data.slice(0, MAX_SHEET_ROWS)) {
      const tableRow = table.insertRow();

      for (const cell of row.slice(0, MAX_SHEET_COLUMNS)) {
        tableRow.insertCell().textContent = cellText(cell);
      }
    }
  }

  return { html: root.innerHTML, truncated };
}

async function xlsxHtml(blob: Blob): Promise<FileHtml> {
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  return sheetsHtml(await readXlsxFile(blob));
}

/** HTML of a DOCX document with its images inline, or of the sheets of an XLSX workbook. */
export function fileHtml(blob: Blob, name: string): Promise<FileHtml> {
  return fileParser(name) === "xlsx" ? xlsxHtml(blob) : docxHtml(blob);
}

/** Text of HTML grouped under its headings, without markup. */
function htmlSections(html: string): Section[] {
  const sections: Section[] = [];
  let current: Section = { text: "" };

  for (const element of new DOMParser().parseFromString(html, "text/html").body.children) {
    const { text } = walkText(element);

    if (element instanceof HTMLHeadingElement) {
      sections.push(current);
      current = { heading: text.trim(), text: "" };
    } else {
      current.text += `${text}\n`;
    }
  }

  return [...sections, current].filter(({ heading, text }) => heading || text.trim());
}

/** Extract a file with its parser, a failure is recorded rather than thrown. */
async function deriveRow({
  sha256,
  name,
  blob,
  parser,
}: SourceFile & { parser: ExtractedParser }): Promise<Derived> {
  const row = { sha256, parser, extractor: EXTRACTOR_VERSION };

  try {
    if (parser === "pdf") {
      return { ...row, kind: "pages", pages: await pdfPages(blob) };
    }

    const { html, truncated } = await fileHtml(blob, name);

    return { ...row, kind: "sections", sections: htmlSections(html), truncated };
  } catch (error) {
    return { ...row, kind: "failed", error: errorMessage(error) };
  }
}

/** The files with words to extract but none of the current version, once per content and parser. */
async function outdated<T extends { sha256: string; name: string }>(
  files: readonly T[],
): Promise<(T & { parser: ExtractedParser })[]> {
  const keys = await db.derived.where("extractor").equals(EXTRACTOR_VERSION).primaryKeys();
  const current = new Set(keys.map(([sha256, parser]) => parsedId(sha256, parser)));
  const pending = new Map(
    files.flatMap((file) => {
      const parser = extractedParser(file.name);
      const id = parser && parsedId(file.sha256, parser);

      return id && !current.has(id) ? [[id, { ...file, parser }] as const] : [];
    }),
  );

  return [...pending.values()];
}

/** Extract the files without current derived content, one at a time to bound memory, before they are stored. */
export async function deriveFiles(files: readonly SourceFile[]): Promise<Derived[]> {
  const rows: Derived[] = [];

  for (const file of await outdated(files)) {
    rows.push(await deriveRow(file));
  }

  return rows;
}

/** Extract stored files whose derived content is missing or of an older extractor, whose rows are deleted first. */
export async function reconcileDerived(): Promise<void> {
  await db.derived.where("extractor").below(EXTRACTOR_VERSION).delete();
  const documents = await db.documents.toArray();

  for (const file of await outdated(documents.flatMap(({ file }) => file ?? []))) {
    const { sha256 } = file;
    const blob = (await db.files.get(sha256))?.blob;

    if (!blob) {
      continue;
    }

    const row = await deriveRow({ ...file, blob });
    // Skipped if the file was deleted meanwhile.
    await db.transaction("rw", db.files, db.derived, async () => {
      if ((await db.files.where("sha256").equals(sha256).count()) > 0) {
        await db.derived.put(row);
      }
    });
  }
}
