import { Dexie, type Table } from "dexie";
import type { z } from "zod";
import type { Annotation, Document, Project } from "@/lib/schema";

/** Records as stored, keyed by their id. */
export type Row<T> = T & { id: string };

/** File content, stored once per content and keyed by its SHA-256 hash. */
interface FileRow {
  sha256: string;
  blob: Blob;
}

/** Text of a document under its nearest heading, such as a sheet of a workbook under its name. */
export interface Section {
  heading?: string;
  text: string;
}

/** Parsers of the files whose words are extracted when they are stored, chosen by the file extension. */
export type ExtractedParser = "pdf" | "docx" | "xlsx";

/**
 * Words of a PDF, DOCX, or XLSX file extracted when it is stored, which matching reads without parsing the file.
 * Keyed by content and parser, since the same content may be stored under different extensions.
 * Text files have none, since decoding them is cheap.
 */
export type Derived = {
  sha256: string;
  parser: ExtractedParser;
  /** Version of the extraction, older ones are extracted again on startup. */
  extractor: number;
} & (
  | { kind: "pages"; /** Text of each page of a PDF. */ pages: string[] }
  | {
      kind: "sections";
      /** Text of a DOCX document or XLSX workbook by heading. */ sections: Section[];
      /** Whether rows or columns of a workbook were left out. */ truncated: boolean;
    }
  | { kind: "failed"; /** Why the extraction failed. */ error: string }
);

export type RecordTable = "project" | "annotations" | "documents";

/** Stored record that did not match the schema on startup, moved aside as it was until the user removes it. */
export interface InvalidRow {
  table: RecordTable;
  id: string;
  row: unknown;
  issues: z.core.$ZodIssue[];
}

/** Key of the single row of the project table. */
export const PROJECT_KEY = "project";

export function now(): string {
  return new Date().toISOString();
}

export function newProject(): Project {
  const time = now();
  return { createdAt: time, updatedAt: time };
}

class Database extends Dexie {
  declare project: Table<Project, typeof PROJECT_KEY>;
  declare annotations: Table<Row<Annotation>, string>;
  declare documents: Table<Row<Document>, string>;
  declare files: Table<FileRow, string>;
  declare derived: Table<Derived, [sha256: string, parser: ExtractedParser]>;
  declare invalid: Table<InvalidRow, [RecordTable, string]>;

  constructor() {
    // Versions follow the format, later ones migrate with `upgrade`.
    super("ragold");
    this.version(4).stores({
      project: "",
      annotations: "id",
      documents: "id, file.sha256",
      files: "sha256",
      derived: "[sha256+parser], extractor",
      invalid: "[table+id]",
    });
    this.on("populate", (transaction) =>
      transaction.table("project").add(newProject(), PROJECT_KEY),
    );
    // A reset in another tab deletes the database, which this tab follows with a fresh start.
    this.on("versionchange", (event) => {
      if (event.newVersion === null) {
        location.reload();
      }
    });
  }
}

export const db = new Database();
