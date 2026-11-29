import { describe, expect, it } from "vitest";
import { annotationHints } from "@/lib/annotation";
import {
  type Dataset,
  datasetJsonSchema,
  datasetSchema,
  FORMAT_VERSION,
  withKeyFactImportance,
} from "@/lib/schema";

const now = "2026-01-01T00:00:00.000Z";

const dataset: Dataset = {
  version: FORMAT_VERSION,
  author: "Ann",
  project: "RAGold",
  language: "en",
  metadata: { tool: { name: "hivegent" } },
  createdAt: now,
  updatedAt: now,
  annotations: {
    "ann-1": {
      query: "When was RAGold released?",
      response: "RAGold was released in 2026.",
      questionType: "simple",
      answerability: "answerable",
      passages: [
        {
          documentId: "doc-1",
          text: "RAGold was released in 2026.",
          grade: "needed",
          location: { type: "page", from: 1, to: 2 },
        },
        { documentId: "doc-2", text: "Released 2026", grade: "irrelevant" },
      ],
      keyFacts: [{ text: "2026", importance: "must" }],
      origin: { name: "hivegent", version: "1.0.0", url: "https://example.org/chat/1#message-2" },
      createdAt: now,
      updatedAt: now,
    },
  },
  documents: {
    "doc-1": {
      name: "Report",
      file: { name: "report.pdf", size: 1, sha256: "0".repeat(64) },
      createdAt: now,
      updatedAt: now,
    },
    "doc-2": {
      name: "Website",
      url: "https://example.org",
      origin: { name: "hivegent" },
      createdAt: now,
      updatedAt: now,
    },
  },
};

const annotation = dataset.annotations["ann-1"];

function issues(data: object) {
  return datasetSchema.safeParse(data).error?.issues.map(({ path, message }) => ({
    path: path.join("."),
    message,
  }));
}

describe("datasetSchema", () => {
  it("reads what it writes", () => {
    expect(datasetSchema.parse(dataset)).toEqual(dataset);
  });

  it("trims texts and lowercases hashes", () => {
    const file = { ...dataset.documents["doc-1"].file, sha256: "A".repeat(64) };
    const parsed = datasetSchema.parse({
      ...dataset,
      author: " Ann\n",
      documents: { ...dataset.documents, "doc-1": { ...dataset.documents["doc-1"], file } },
    });

    expect(parsed.author).toBe("Ann");
    expect(parsed.documents["doc-1"].file?.sha256).toBe("a".repeat(64));
  });

  it("rejects unknown fields, nulls, blank texts, malformed formats, and other versions", () => {
    expect(issues({ ...dataset, extra: 1 })).toHaveLength(1);
    expect(issues({ ...dataset, notes: null })).toHaveLength(1);
    expect(issues({ ...dataset, notes: " " })).toHaveLength(1);
    expect(issues({ ...dataset, createdAt: "2026-01-01T00:00:00+01:00" })).toHaveLength(1);
    expect(issues({ ...dataset, version: 3 })).toHaveLength(1);
    expect(issues({ ...dataset, annotations: { " ": annotation } })).toHaveLength(1);
  });

  it("accepts any HTTP(S) URL as web source and rejects other schemes", () => {
    const withUrl = (url: string) => ({
      ...dataset,
      documents: { ...dataset.documents, "doc-2": { ...dataset.documents["doc-2"], url } },
    });

    expect(issues(withUrl("http://localhost:8080/x"))).toBeUndefined();
    expect(issues(withUrl("http://10.0.0.1/"))).toBeUndefined();
    expect(issues(withUrl("ftp://x"))).toHaveLength(1);
  });

  it("accepts an origin with any URI and rejects malformed ones", () => {
    const withOrigin = (origin: object) => ({
      ...dataset,
      documents: { ...dataset.documents, "doc-2": { ...dataset.documents["doc-2"], origin } },
    });

    expect(issues(withOrigin({ name: "tool", url: "urn:isbn:0451450523" }))).toBeUndefined();
    expect(issues(withOrigin({ version: "1.0.0" }))).toHaveLength(1);
    expect(issues(withOrigin({ name: " " }))).toHaveLength(1);
    expect(issues(withOrigin({ name: "tool", url: "chat 1" }))).toHaveLength(1);
    expect(issues(withOrigin({ name: "tool", extra: 1 }))).toHaveLength(1);
  });

  it("checks the rules beyond the JSON Schema", () => {
    const keyFacts = [
      { text: "2025", importance: "must" },
      { text: "2026", importance: "must" },
      { text: "2026", importance: "nice" },
    ];
    const passage = { ...annotation.passages[0], location: { type: "line", from: 3, to: 2 } };

    expect(
      issues({
        ...dataset,
        annotations: { a: { ...annotation, keyFacts, passages: [passage] } },
        documents: { "doc-1": dataset.documents["doc-1"] },
      }),
    ).toEqual([
      { path: "annotations.a.passages.0.location.to", message: "locationOrder" },
      { path: "annotations.a.keyFacts.0.text", message: "keyFactNotInResponse" },
      { path: "annotations.a.keyFacts.2.text", message: "keyFactDuplicate" },
    ]);
    expect(issues({ ...dataset, documents: {} })).toEqual([
      { path: "annotations.ann-1.passages.0.documentId", message: "documentMissing" },
      { path: "annotations.ann-1.passages.1.documentId", message: "documentMissing" },
    ]);
  });

  it("matches the committed schema.json", async () => {
    await expect(`${JSON.stringify(datasetJsonSchema(), null, 2)}\n`).toMatchFileSnapshot(
      "../schema.json",
    );
  });
});

it("hints at passages that contradict the answerability", () => {
  const needed = annotation.passages.slice(0, 1);

  expect(annotationHints({ answerability: "unanswerable", passages: needed })).toEqual([
    "unanswerableWithNeeded",
  ]);
  expect(annotationHints({ answerability: "partial", passages: [] })).toEqual([
    "answerableWithoutNeeded",
  ]);
  expect(annotationHints({ answerability: "answerable", passages: needed })).toEqual([]);
});

it("changes the importance of a key fact in place, keeping its metadata", () => {
  const facts = [{ text: "2026", importance: "nice" as const, metadata: { tool: "x" } }];

  expect(withKeyFactImportance(facts, "2026", "must")).toEqual([
    { text: "2026", importance: "must", metadata: { tool: "x" } },
  ]);
  expect(withKeyFactImportance(facts, "RAGold", "nice")).toHaveLength(2);
});
