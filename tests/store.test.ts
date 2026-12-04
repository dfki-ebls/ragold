// @vitest-environment node
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { readArchive, zipArchive } from "@/lib/archive";
import { db } from "@/lib/db";
import { reconcileDerived } from "@/lib/extract";
import {
  type Annotation,
  type AnnotationContent,
  type Dataset,
  datasetSchema,
  type Document,
} from "@/lib/schema";
import {
  addFiles,
  deleteAnnotation,
  deleteDocument,
  deleteInvalid,
  exportDataset,
  exportRaw,
  importArchive,
  openData,
  saveAnnotation,
  saveDocument,
  updateProject,
} from "@/lib/store";
import { sha256 } from "@/lib/utils";

const earlier = "2026-01-01T00:00:00.000Z";
const later = "2026-02-01T00:00:00.000Z";

function content(documentId: string): AnnotationContent {
  return {
    query: "Q?",
    response: "R",
    questionType: "simple",
    answerability: "answerable",
    passages: [{ documentId, text: "x", grade: "needed" }],
    keyFacts: [],
  };
}

function dataset(
  documents: Record<string, Document>,
  annotations: Record<string, Annotation> = {},
  updatedAt = earlier,
): Dataset {
  return {
    version: 4,
    author: "Ann",
    project: "Imported",
    createdAt: earlier,
    updatedAt,
    annotations,
    documents,
  };
}

async function fileInfo(bytes: Uint8Array<ArrayBuffer>, name: string) {
  return { name, size: bytes.byteLength, sha256: await sha256(bytes) };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

it("saves the last write, also of a record deleted elsewhere", async () => {
  const documentId = await saveDocument({ name: "Printed source" });
  const id = await saveAnnotation(content(documentId));
  await deleteAnnotation(id);

  expect(await saveAnnotation(content(documentId), id)).toBe(id);
  expect(await db.annotations.count()).toBe(1);
});

it("keeps the origin and metadata of an annotation through saves", async () => {
  const documentId = await saveDocument({ name: "Source" });
  const origin = { name: "hivegent" };
  const metadata = { tool: "x" };
  await db.annotations.put({
    ...content(documentId),
    origin,
    metadata,
    id: "ann",
    createdAt: earlier,
    updatedAt: earlier,
  });
  await saveAnnotation({ ...content(documentId), notes: "Edited" }, "ann");

  expect(await db.annotations.get("ann")).toMatchObject({ origin, metadata, notes: "Edited" });
});

it("reuses the document of a known file and stores its file again if it is missing", async () => {
  const [{ id }] = await addFiles([new File(["same"], "a.txt")]);
  const [again] = await addFiles([new File(["same"], "b.txt")]);

  expect(again).toEqual({ id, existing: "a.txt" });

  await db.files.clear();
  await addFiles([new File(["same"], "b.txt")]);

  expect([await db.documents.count(), await db.files.count()]).toEqual([1, 1]);
});

it("exports documents without their missing file and lists them", async () => {
  await updateProject({ author: "Ann", project: "P" });
  await addFiles([new File(["x"], "a.txt")]);
  await db.files.clear();
  const { data, files, missing } = await exportDataset();

  expect([Object.values(data.documents)[0].file, files.size, missing]).toEqual([
    undefined,
    0,
    ["a.txt"],
  ]);
});

it("attaches a file only to a document without one", async () => {
  const id = await saveDocument({ name: "Source" });
  await saveDocument({ name: "Source" }, id, new File(["first"], "a.txt"));
  await saveDocument({ name: "Source" }, id, new File(["second"], "b.txt"));

  expect((await db.documents.get(id))?.file?.name).toBe("a.txt");
  expect(await db.files.count()).toBe(1);
});

it("extracts outdated derived content again on startup, except of text files", async () => {
  await addFiles([new File(["x"], "a.docx"), new File(["y"], "b.txt")]);
  const stale = await Promise.all(
    ["x", "y"].map(async (text) => ({
      sha256: await sha256(new TextEncoder().encode(text)),
      parser: "docx" as const,
      extractor: 0,
      kind: "failed" as const,
      error: "stale",
    })),
  );
  await db.derived.bulkPut(stale);
  await reconcileDerived();

  expect(await db.derived.toArray()).toMatchObject([{ sha256: stale[0].sha256, kind: "failed" }]);
  expect((await db.derived.toArray())[0].extractor).toBeGreaterThan(0);
});

it("derives content per parser and deletes all of it with the last reference to the file", async () => {
  const bytes = new TextEncoder().encode("same");
  const file = await fileInfo(bytes, "a.docx");
  const document = (name: string) => ({
    name,
    file: { ...file, name },
    createdAt: earlier,
    updatedAt: earlier,
  });
  await importArchive({
    data: dataset({ a: document("a.docx"), b: document("b.xlsx") }),
    files: new Map([[file.sha256, new Blob([bytes])]]),
  });
  const id = await saveAnnotation(content("a"));

  expect((await db.derived.toArray()).map(({ parser }) => parser)).toEqual(["docx", "xlsx"]);

  await deleteDocument("a");

  expect([await db.files.count(), await db.derived.count()]).toEqual([1, 2]);
  expect((await db.annotations.get(id))?.passages).toEqual([]);

  await deleteDocument("b");

  expect([await db.files.count(), await db.derived.count()]).toEqual([0, 0]);
});

it("keeps an invalid project aside until the project fields are set", async () => {
  await db.project.update("project", { author: " " });
  await openData();
  await saveDocument({ name: "Source" });

  expect(await db.invalid.count()).toBe(1);

  await updateProject({ author: "Ann" });

  expect(await db.invalid.count()).toBe(0);
});

it("moves invalid records aside on open until they are deleted", async () => {
  const documentId = await saveDocument({ name: "Source" });
  const id = await saveAnnotation(content(documentId));
  await db.documents.update(documentId, { name: " " });
  await openData();

  expect(await db.documents.count()).toBe(0);
  expect(await db.invalid.toArray()).toMatchObject([
    { table: "documents", id: documentId, row: { name: " " } },
  ]);
  expect((await exportRaw()).data).toMatchObject({ documents: { [documentId]: { name: " " } } });

  await deleteInvalid();

  expect(await db.invalid.count()).toBe(0);
  expect((await db.annotations.get(id))?.passages).toEqual([]);
});

it("keeps the files of invalid documents until they are deleted", async () => {
  const bytes = new TextEncoder().encode("shared");
  const file = await fileInfo(bytes, "a.txt");
  const document = { file, createdAt: earlier, updatedAt: earlier };
  await importArchive({
    data: dataset({ a: { name: "A", ...document }, b: { name: "B", ...document } }),
    files: new Map([[file.sha256, new Blob([bytes])]]),
  });
  await db.documents.update("b", { name: " " });
  await openData();
  await deleteDocument("a");

  expect([...(await exportRaw()).files.keys()]).toEqual([file.sha256]);

  await deleteInvalid();

  expect(await db.files.count()).toBe(0);
});

it("replaces an invalid record by its fixed import and deletes its unused file", async () => {
  await updateProject({ author: "Ann", project: "P" });
  const [{ id: documentId }] = await addFiles([new File(["content"], "a.txt")]);
  const id = await saveAnnotation(content(documentId));
  await db.documents.update(documentId, { name: " " });
  await openData();
  const fixed = { name: "Fixed", createdAt: earlier, updatedAt: later };
  const data = datasetSchema.parse({
    ...(await exportRaw()).data,
    documents: { [documentId]: fixed },
  });
  await importArchive({ data, files: new Map() });

  expect(await db.files.count()).toBe(0);

  await deleteInvalid();

  expect((await exportDataset()).data.documents).toEqual({ [documentId]: fixed });
  expect((await db.annotations.get(id))?.passages).toHaveLength(1);
});

it("exports raw data that imports again", async () => {
  await updateProject({ author: "Ann", project: "P" });
  const [{ id }] = await addFiles([new File(["content"], "a.docx")]);
  await saveAnnotation(content(id));
  const archive = await readArchive(await zipArchive(await exportRaw()));
  await db.delete();
  await db.open();

  expect((await importArchive(archive)).annotations.added).toBe(1);
  expect(await db.derived.count()).toBe(1);
});

describe("importArchive", () => {
  const bytes = new TextEncoder().encode("content");
  const origin = { name: "hivegent", version: "1.0.0" };

  async function archive(updatedAt: string, files = true) {
    const document: Document = {
      name: "Report",
      file: await fileInfo(bytes, "report.txt"),
      origin,
      createdAt: earlier,
      updatedAt,
    };
    const annotation: Annotation = { ...content("doc"), origin, createdAt: earlier, updatedAt };
    const data = dataset({ doc: document }, { ann: annotation }, updatedAt);

    return {
      data,
      files: new Map(files ? [[document.file?.sha256 ?? "", new Blob([bytes])]] : []),
    };
  }

  it("keeps ids and replaces only older records", async () => {
    const first = await importArchive(await archive(later));
    const again = await importArchive(await archive(earlier));
    const newer = await importArchive(await archive("2026-03-01T00:00:00.000Z"));
    const project = await db.project.get("project");

    expect(first.annotations).toEqual({ added: 1, updated: 0, skipped: 0 });
    expect(again.annotations).toEqual({ added: 0, updated: 0, skipped: 1 });
    expect(newer.annotations).toEqual({ added: 0, updated: 1, skipped: 0 });
    expect(await db.annotations.toCollection().primaryKeys()).toEqual(["ann"]);
    expect([project?.author, project?.project]).toEqual(["Ann", "Imported"]);
  });

  it("replaces unedited records at the same time and keeps edited ones on their own", async () => {
    await importArchive(await archive(later));
    const again = await importArchive(await archive(later));
    await saveAnnotation({ ...content("doc"), notes: "Edited" }, "ann");
    const edited = await importArchive(await archive(later));

    expect([again.annotations, again.documents]).toEqual([
      { added: 0, updated: 1, skipped: 0 },
      { added: 0, updated: 1, skipped: 0 },
    ]);
    expect([edited.annotations, edited.documents]).toEqual([
      { added: 0, updated: 0, skipped: 1 },
      { added: 0, updated: 1, skipped: 0 },
    ]);
    expect((await db.annotations.get("ann"))?.notes).toBe("Edited");
  });

  it("compares timestamps as dates, whatever their precision", async () => {
    await importArchive(await archive("2026-02-01T00:00:01Z"));
    const result = await importArchive(await archive("2026-02-01T00:00:01.5Z"));

    expect(result.annotations).toEqual({ added: 0, updated: 1, skipped: 0 });
  });

  it("keeps the origin of imported records through edits and exports", async () => {
    await importArchive(await archive(later));
    await saveDocument({ name: "Renamed" }, "doc");
    const { data } = await exportDataset();

    expect([data.annotations.ann.origin, data.documents.doc.origin]).toEqual([origin, origin]);
  });

  it("keeps the project time if nothing is written", async () => {
    await importArchive(await archive(later));
    await db.project.update("project", { updatedAt: earlier });
    await importArchive(await archive(earlier));

    expect((await db.project.get("project"))?.updatedAt).toBe(earlier);
  });

  it("leaves out documents that change the file of their id", async () => {
    await importArchive(await archive(later));
    const { data } = await archive("2026-03-01T00:00:00.000Z");
    const file = { name: "report.txt", size: 1, sha256: "0".repeat(64) };
    const documents = { doc: { ...data.documents.doc, file } };
    const result = await importArchive({ data: { ...data, documents }, files: new Map() });

    expect([result.documents, result.conflicts]).toEqual([
      { added: 0, updated: 0, skipped: 0 },
      ["Report"],
    ]);
    expect(result.annotations).toEqual({ added: 0, updated: 0, skipped: 1 });
    expect((await db.documents.get("doc"))?.file?.sha256).toBe(await sha256(bytes));
  });

  it("writes nothing if a file is missing", async () => {
    await expect(importArchive(await archive(later, false))).rejects.toThrow("fileMissing");

    expect([await db.annotations.count(), await db.documents.count()]).toEqual([0, 0]);
  });
});
