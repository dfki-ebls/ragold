import type { Table } from "dexie";
import { useLiveQuery, useSuspendingLiveQuery } from "dexie-react-hooks";
import { v7 as uuidv7 } from "uuid";
import { z } from "zod";
import {
  db,
  type Derived,
  type InvalidRow,
  newProject,
  now,
  PROJECT_KEY,
  type RecordTable,
  type Row,
} from "@/lib/db";
import { AppError } from "@/lib/errors";
import { deriveFiles } from "@/lib/extract";
import {
  type Annotation,
  type AnnotationContent,
  annotationSchema,
  type Dataset,
  datasetSchema,
  type Document,
  type DocumentContent,
  documentSchema,
  type FileInfo,
  fileSchema,
  FORMAT_VERSION,
  MAX_FILE_SIZE_MB,
  type Passage,
  type Project,
  projectSchema,
} from "@/lib/schema";
import { MEGABYTE, sha256 } from "@/lib/utils";
import { extractedParser } from "@/lib/viewer";

/** Records by id, as in archives. */
function byId<T>(rows: readonly Row<T>[]) {
  return Object.fromEntries(rows.map(({ id, ...row }) => [id, row]));
}

async function storedProject(): Promise<Project> {
  return (await db.project.get(PROJECT_KEY)) ?? newProject();
}

// The stored records are valid since startup, so they are read without parsing.
// Each query is shared by all components that use it and suspends until its first result.

export function useProject(): Project {
  return useSuspendingLiveQuery(storedProject, ["ragold", "project"]);
}

export function useAnnotations(): Record<string, Annotation> {
  return useSuspendingLiveQuery(
    async () => byId(await db.annotations.toArray()),
    ["ragold", "annotations"],
  );
}

export function useDocuments(): Record<string, Document> {
  return useSuspendingLiveQuery(
    async () => byId(await db.documents.toArray()),
    ["ragold", "documents"],
  );
}

export function useInvalid(): InvalidRow[] {
  return useSuspendingLiveQuery(() => db.invalid.toArray(), ["ragold", "invalid"]);
}

/** Stored content of a file with its derived content, null if it is missing, undefined while loading. */
export function useStoredFile(
  file: FileInfo | undefined,
): { blob: Blob; derived?: Derived } | null | undefined {
  const hash = file?.sha256;
  const parser = file && extractedParser(file.name);
  // Separate queries, so that deriving the words later keeps the identity of the blob.
  // Each result carries its key, since a query keeps its last result while it reruns for another one.
  const stored = useLiveQuery(
    async () => ({ hash, row: hash === undefined ? undefined : await db.files.get(hash) }),
    [hash],
  );
  const derived = useLiveQuery(
    async () => ({
      hash,
      parser,
      row: hash === undefined || !parser ? undefined : await db.derived.get([hash, parser]),
    }),
    [hash, parser],
  );

  if (hash === undefined) {
    return null;
  }

  if (stored?.hash !== hash || derived?.hash !== hash || derived.parser !== parser) {
    return undefined;
  }

  return stored.row ? { blob: stored.row.blob, derived: derived.row } : null;
}

async function quarantine<T>(
  table: Table<Row<T>, string>,
  name: RecordTable,
  schema: z.ZodType<T>,
): Promise<InvalidRow[]> {
  const invalid = (await table.toArray()).flatMap(({ id, ...row }) => {
    const { error } = schema.safeParse(row);
    return error ? [{ table: name, id, row, issues: error.issues }] : [];
  });
  await table.bulkDelete(invalid.map(({ id }) => id));

  return invalid;
}

/**
 * Move the stored records that do not match the schema into the invalid table, before the app reads them.
 * An invalid project starts over, as a missing one does.
 */
export function openData(): Promise<void> {
  return db.transaction("rw", [db.project, db.annotations, db.documents, db.invalid], async () => {
    const project = await db.project.get(PROJECT_KEY);
    const { error } = projectSchema.optional().safeParse(project);
    const invalid = [
      ...(await quarantine(db.annotations, "annotations", annotationSchema)),
      ...(await quarantine(db.documents, "documents", documentSchema)),
    ];

    if (error) {
      invalid.push({ table: "project", id: PROJECT_KEY, row: project, issues: error.issues });
      await db.project.delete(PROJECT_KEY);
    }

    await db.invalid.bulkPut(invalid);
  });
}

/** Run `scope` in one transaction over all tables, so that it is written completely or not at all. */
function write<T>(scope: () => Promise<T>): Promise<T> {
  return db.transaction("rw", db.tables, scope);
}

/** Bump the time of the last change of the dataset, within the transaction of the change. */
async function touch(time: string): Promise<void> {
  await db.project.update(PROJECT_KEY, { updatedAt: time });
}

async function checkDocuments(passages: readonly Passage[]): Promise<void> {
  const ids = await db.documents.bulkGet(passages.map((p) => p.documentId));
  const issues = passages.flatMap((passage, i): z.core.$ZodIssue[] =>
    ids[i]
      ? []
      : [
          {
            code: "custom",
            message: "documentMissing",
            path: ["passages", i, "documentId"],
            input: passage.documentId,
          },
        ],
  );

  if (issues.length > 0) {
    throw new z.ZodError(issues);
  }
}

/** The file that a stored document refers to, if it has a usable one, such as an invalid document. */
const fileRefSchema = z.object({ file: z.object({ sha256: z.string() }) });

function fileRef(row: unknown) {
  return fileRefSchema.safeParse(row).data?.file;
}

function isInvalidDocument({ table }: InvalidRow): boolean {
  return table === "documents";
}

/** The files of the invalid documents among `rows`. */
function invalidFiles(rows: readonly InvalidRow[]): string[] {
  return rows.filter(isInvalidDocument).flatMap(({ row }) => fileRef(row)?.sha256 ?? []);
}

/**
 * Delete the files of `hashes` that no document refers to anymore, with their derived content.
 * Invalid documents count, since the raw export still ships their files.
 */
async function deleteUnusedFiles(hashes: readonly string[]): Promise<void> {
  if (hashes.length === 0) {
    return;
  }

  const [valid, invalid] = await Promise.all([
    db.documents.where("file.sha256").anyOf(hashes).keys(),
    db.invalid.toArray(),
  ]);
  const used = new Set([...valid, ...invalidFiles(invalid)]);
  const unused = hashes.filter((hash) => !used.has(hash));
  await db.files.bulkDelete(unused);
  await db.derived.where("sha256").anyOf(unused).delete();
}

/**
 * Delete the invalid records with the keys of valid ones that were just written, and their unused files.
 * A valid record replaces the invalid one with its key, such as a fixed one, by whichever writer creates it.
 */
async function deleteReplacedInvalid(keys: [RecordTable, string][]): Promise<void> {
  const replaced = (await db.invalid.bulkGet(keys)).filter((row) => row !== undefined);
  await db.invalid.bulkDelete(replaced.map(({ table, id }) => [table, id]));
  await deleteUnusedFiles(invalidFiles(replaced));
}

/** Remove the passages that refer to the documents of `ids`. */
async function removePassages(ids: ReadonlySet<string>, time: string): Promise<void> {
  const annotations = await db.annotations.toArray();
  await db.annotations.bulkPut(
    annotations.flatMap((annotation) => {
      const passages = annotation.passages.filter((p) => !ids.has(p.documentId));
      return passages.length < annotation.passages.length
        ? [{ ...annotation, passages, updatedAt: time }]
        : [];
    }),
  );
}

/**
 * Save an annotation, a new one without `id`, and return its id.
 * Its origin and metadata are kept. A record deleted elsewhere meanwhile is created again.
 * Throws a `ZodError` if the content is invalid or a passage refers to an unknown document.
 */
export function saveAnnotation(content: AnnotationContent, id = uuidv7()): Promise<string> {
  return write(async () => {
    const time = now();
    const existing = await db.annotations.get(id);
    const annotation = annotationSchema.parse({
      ...content,
      origin: existing?.origin,
      metadata: existing?.metadata,
      createdAt: existing?.createdAt ?? time,
      updatedAt: time,
    });
    await checkDocuments(annotation.passages);
    await db.annotations.put({ ...annotation, id });
    await deleteReplacedInvalid([["annotations", id]]);
    await touch(time);

    return id;
  });
}

export function deleteAnnotation(id: string): Promise<void> {
  return write(async () => {
    await db.annotations.delete(id);
    await touch(now());
  });
}

/** Content of a file, read before a transaction, which hashing would end. */
interface FileContent {
  info: FileInfo;
  blob: Blob;
}

async function readFile(file: File): Promise<FileContent> {
  if (file.size > MAX_FILE_SIZE_MB * MEGABYTE) {
    throw new AppError("fileTooLarge", { name: file.name, max: MAX_FILE_SIZE_MB });
  }

  // Copied, since a file of the user's disk becomes unreadable once it changes.
  const bytes = await file.bytes();
  const info = fileSchema.parse({
    name: file.name,
    size: bytes.byteLength,
    sha256: await sha256(bytes),
  });

  return { info, blob: new Blob([bytes]) };
}

/**
 * Extract `files` before the transaction that stores them, which extraction would end,
 * and return the function that stores the used ones that are missing with their derived content within it.
 */
async function storeFiles(
  files: readonly FileContent[],
): Promise<(used?: readonly FileContent[]) => Promise<void>> {
  const derived = await deriveFiles(files.map(({ info, blob }) => ({ ...info, blob })));

  return async (used = files) => {
    const stored = new Set(
      await db.files
        .where(":id")
        .anyOf(used.map(({ info }) => info.sha256))
        .primaryKeys(),
    );
    const missing = used.filter(({ info }) => !stored.has(info.sha256));
    const hashes = new Set(missing.map(({ info }) => info.sha256));
    await db.files.bulkPut(missing.map(({ info, blob }) => ({ sha256: info.sha256, blob })));
    await db.derived.bulkPut(derived.filter(({ sha256 }) => hashes.has(sha256)));
  };
}

interface UploadResult {
  id: string;
  /** Name of the document that already had the content and was reused. */
  existing?: string;
}

/** Add a document for each file in one transaction, files with known content reuse their document. */
export async function addFiles(files: readonly File[]): Promise<UploadResult[]> {
  const contents: FileContent[] = [];

  // One at a time, so that only one file is copied and hashed at once.
  for (const file of files) {
    contents.push(await readFile(file));
  }

  const store = await storeFiles(contents);

  return write(async () => {
    const time = now();
    const results: UploadResult[] = [];

    for (const { info } of contents) {
      const existing = await db.documents.where("file.sha256").equals(info.sha256).first();

      if (existing) {
        results.push({ id: existing.id, existing: existing.name });
        continue;
      }

      const id = uuidv7();
      const document = documentSchema.parse({
        name: info.name,
        file: info,
        createdAt: time,
        updatedAt: time,
      });
      await db.documents.add({ ...document, id });
      results.push({ id });
    }

    // A reused document also gets its file back if that is missing.
    await store();
    await touch(time);

    return results;
  });
}

/**
 * Save the content of a document, a new one without `id`, and return its id.
 * A `file` is only attached to a document without one, since the file of a document never changes,
 * and a new version of a file is a new document. Its origin and metadata are kept.
 * A record deleted elsewhere meanwhile is created again.
 */
export async function saveDocument(
  content: DocumentContent,
  id = uuidv7(),
  file?: File,
): Promise<string> {
  const hasFile = file && (await db.documents.get(id))?.file;
  const attached = file && !hasFile ? await readFile(file) : undefined;
  const store = attached && (await storeFiles([attached]));

  return write(async () => {
    const existing = await db.documents.get(id);
    const time = now();
    const document = documentSchema.parse({
      ...content,
      file: existing?.file ?? attached?.info,
      origin: existing?.origin,
      metadata: existing?.metadata,
      createdAt: existing?.createdAt ?? time,
      updatedAt: time,
    });

    if (!existing?.file) {
      await store?.();
    }

    await db.documents.put({ ...document, id });
    await deleteReplacedInvalid([["documents", id]]);
    await touch(time);

    return id;
  });
}

/** Delete a document, the passages that refer to it, and its file unless another document has it. */
export function deleteDocument(id: string): Promise<void> {
  return write(async () => {
    const time = now();
    const document = await db.documents.get(id);
    await removePassages(new Set([id]), time);
    await db.documents.delete(id);

    if (document?.file) {
      await deleteUnusedFiles([document.file.sha256]);
    }

    await touch(time);
  });
}

export function countAnnotations(): Promise<number> {
  return db.annotations.count();
}

export async function getFile(hash: string): Promise<Blob | undefined> {
  return (await db.files.get(hash))?.blob;
}

export type ProjectFields = Pick<Project, "author" | "project" | "language" | "notes">;

/** Set fields of the project, undefined removes them. */
export function updateProject(fields: Partial<ProjectFields>): Promise<void> {
  return write(async () => {
    const project = projectSchema.parse({
      ...(await storedProject()),
      ...fields,
      updatedAt: now(),
    });
    await db.project.put(project, PROJECT_KEY);
    await deleteReplacedInvalid([["project", PROJECT_KEY]]);
  });
}

/** Delete the invalid records, the passages that refer to invalid documents, and their unused files. */
export function deleteInvalid(): Promise<void> {
  return write(async () => {
    const time = now();
    const invalid = await db.invalid.toArray();
    await removePassages(new Set(invalid.filter(isInvalidDocument).map(({ id }) => id)), time);
    await db.invalid.clear();
    await deleteUnusedFiles(invalidFiles(invalid));
    await touch(time);
  });
}

interface ImportCounts {
  added: number;
  updated: number;
  skipped: number;
}

export interface ImportResult {
  annotations: ImportCounts;
  documents: ImportCounts;
  /** Ids of the annotations that were added or updated. */
  imported: string[];
  /**
   * Names of the incoming documents left out, since they have another file than the local ones with their ids.
   * The annotations that refer to them are skipped too.
   */
  conflicts: string[];
}

interface Timestamped {
  updatedAt: string;
}

/**
 * Whether an incoming record was updated no earlier than the local one.
 * The same time means that the local one was not edited since that export, which would have updated it.
 */
function isRecent(incoming: Timestamped, local: Timestamped): boolean {
  return Date.parse(incoming.updatedAt) >= Date.parse(local.updatedAt);
}

/** The stored records with the ids of `incoming`, by id. */
async function storedById<T>(
  table: Table<Row<T>, string>,
  incoming: readonly [id: string, record: T][],
): Promise<Map<string, T>> {
  const rows = await table.bulkGet(incoming.map(([id]) => id));

  return new Map(rows.flatMap((row): [string, T][] => (row ? [[row.id, row]] : [])));
}

/** The incoming records that are new or at least as recent as the local ones with the same id, as rows to put. */
function merge<T extends Timestamped>(
  incoming: readonly [id: string, record: T][],
  local: ReadonlyMap<string, T>,
  counts: ImportCounts,
): Row<T>[] {
  return incoming.flatMap(([id, record]) => {
    const existing = local.get(id);

    if (existing && !isRecent(record, existing)) {
      counts.skipped++;
      return [];
    }

    counts[existing ? "updated" : "added"]++;
    return [{ ...record, id }];
  });
}

/** Fields of the project that an import fills if they are unset. */
const ADOPTED_FIELDS = ["author", "project", "language", "notes", "metadata"] as const;

/** The unset fields of `project` that an import of `data` fills. */
export function adoptedFields(project: Project, data: Dataset): (typeof ADOPTED_FIELDS)[number][] {
  return ADOPTED_FIELDS.filter(
    (field) => project[field] === undefined && data[field] !== undefined,
  );
}

/** Records of an archive that an import writes, with the files they need, computed against the local records. */
async function planImport({ data, files }: Archive) {
  const documentEntries = Object.entries(data.documents);
  const annotationEntries = Object.entries(data.annotations);
  const [localDocuments, localAnnotations, project] = await Promise.all([
    storedById(db.documents, documentEntries),
    storedById(db.annotations, annotationEntries),
    storedProject(),
  ]);
  const changesFile = ([id, { file }]: [string, Document]) => {
    const local = localDocuments.get(id)?.file;
    return local !== undefined && file?.sha256 !== local.sha256;
  };
  const conflicts = documentEntries.filter(changesFile);
  const left = new Set(conflicts.map(([id]) => id));
  const importable = annotationEntries.filter(
    ([, { passages }]) => !passages.some(({ documentId }) => left.has(documentId)),
  );
  const counts = {
    annotations: { added: 0, updated: 0, skipped: annotationEntries.length - importable.length },
    documents: { added: 0, updated: 0, skipped: 0 },
  };
  const annotations = merge(importable, localAnnotations, counts.annotations);
  const documents = merge(
    documentEntries.filter((entry) => !changesFile(entry)),
    localDocuments,
    counts.documents,
  );
  const used = documents.flatMap(({ file }) => {
    if (!file) {
      return [];
    }

    const blob = files.get(file.sha256);

    if (!blob) {
      throw new AppError("fileMissing", { name: file.name });
    }

    return [{ info: file, blob }];
  });
  const adopted = adoptedFields(project, data).map((field) => [field, data[field]]);

  return {
    counts,
    annotations,
    documents,
    used,
    project,
    adopted,
    conflicts: conflicts.map(([, { name }]) => name),
  };
}

/**
 * Import an archive in one transaction, keeping its ids.
 * An incoming record replaces the local one with the same id unless that was updated later.
 * The file of a document is bound to its id, so an incoming one with another file is left out,
 * together with the annotations whose passages refer to it.
 * The unset fields of the project are adopted from the archive, and its time only changes with the data.
 */
export async function importArchive(archive: Archive): Promise<ImportResult> {
  // Planned before the transaction to extract only the files that it writes, and again within it.
  const store = await storeFiles((await planImport(archive)).used);

  return write(async () => {
    const { counts, annotations, documents, used, project, adopted, conflicts } =
      await planImport(archive);

    await store(used);
    await db.documents.bulkPut(documents);
    await db.annotations.bulkPut(annotations);
    await deleteReplacedInvalid([
      ...documents.map(({ id }): [RecordTable, string] => ["documents", id]),
      ...annotations.map(({ id }): [RecordTable, string] => ["annotations", id]),
    ]);

    if (documents.length + annotations.length + adopted.length > 0) {
      await db.project.put(
        projectSchema.parse({ ...project, ...Object.fromEntries(adopted), updatedAt: now() }),
        PROJECT_KEY,
      );
      await deleteReplacedInvalid([["project", PROJECT_KEY]]);
    }

    return { ...counts, imported: annotations.map(({ id }) => id), conflicts };
  });
}

/** Archive content, `annotations.json` and the content of the files by hash. */
export interface ArchiveContent<T> {
  data: T;
  files: ReadonlyMap<string, Blob>;
}

/** Validated content of an archive. */
export type Archive = ArchiveContent<Dataset>;

/** The stored files of documents, possibly invalid ones, by hash. */
async function storedFiles(documents: Record<string, unknown>): Promise<Map<string, Blob>> {
  const hashes = new Set(Object.values(documents).flatMap((row) => fileRef(row)?.sha256 ?? []));
  const rows = await db.files.bulkGet([...hashes]);

  return new Map(rows.flatMap((row) => (row ? [[row.sha256, row.blob]] : [])));
}

/**
 * Read the records as a dataset, throws a `ZodError` if it does not validate.
 * Documents whose file is missing from the browser are exported without it and listed.
 * Throws an `AppError` if a passage refers to an invalid document, which has to be removed first.
 */
export function exportDataset(): Promise<Archive & { missing: string[] }> {
  return db.transaction("r", db.tables, async () => {
    const [project, annotations, documents, invalid, hashes] = await Promise.all([
      storedProject(),
      db.annotations.toArray(),
      db.documents.toArray(),
      db.invalid.toArray(),
      db.files.toCollection().primaryKeys(),
    ]);
    const invalidDocuments = new Set(
      invalid.flatMap(({ table, id }) => (table === "documents" ? [id] : [])),
    );
    const blocked = annotations.some(({ passages }) =>
      passages.some(({ documentId }) => invalidDocuments.has(documentId)),
    );

    if (blocked) {
      throw new AppError("documentInvalid");
    }

    const stored = new Set(hashes);
    const missing: string[] = [];
    const data = datasetSchema.parse({
      version: FORMAT_VERSION,
      ...project,
      annotations: byId(annotations),
      documents: Object.fromEntries(
        documents.map(({ id, file, ...document }) => {
          if (file && !stored.has(file.sha256)) {
            missing.push(document.name);
            return [id, document];
          }

          return [id, { ...document, file }];
        }),
      ),
    });

    return { data, files: await storedFiles(data.documents), missing };
  });
}

/** Everything stored as is in the archive layout, the invalid records in their tables, without validation. */
export function exportRaw(): Promise<ArchiveContent<object>> {
  return db.transaction("r", db.tables, async () => {
    const [project, annotations, documents, invalid] = await Promise.all([
      storedProject(),
      db.annotations.toArray(),
      db.documents.toArray(),
      db.invalid.toArray(),
    ]);
    const rawRows = (table: RecordTable) =>
      Object.fromEntries(
        invalid.filter((row) => row.table === table).map(({ id, row }) => [id, row]),
      );
    const rawProject = invalid.find(({ table }) => table === "project")?.row;
    const data = {
      version: FORMAT_VERSION,
      ...(typeof rawProject === "object" && rawProject !== null ? rawProject : project),
      annotations: { ...byId(annotations), ...rawRows("annotations") },
      documents: { ...byId(documents), ...rawRows("documents") },
    };

    return { data, files: await storedFiles(data.documents) };
  });
}
