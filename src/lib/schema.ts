import { z } from "zod";
import { isWebUrl, MEGABYTE } from "@/lib/utils";

/** Version of the format, imports of any other version are rejected. */
export const FORMAT_VERSION = 4;

/** Maximum size of a document file. */
export const MAX_FILE_SIZE_MB = 50;

/** CRAG question types (Yang et al. 2024, https://doi.org/10.52202/079017-0335). */
export const QUESTION_TYPES = [
  "simple",
  "simple_w_condition",
  "comparison",
  "aggregation",
  "set",
  "multi-hop",
  "post-processing",
  "false_premise",
] as const;

/** MTRAG answerability without CONVERSATIONAL (Katsis et al. 2025, https://arxiv.org/abs/2501.03468). */
export const ANSWERABILITIES = ["answerable", "partial", "unanswerable"] as const;

export const PASSAGE_GRADES = ["needed", "helpful", "misleading"] as const;

export const KEY_FACT_IMPORTANCES = ["must", "nice"] as const;

/** Rules beyond types and formats, their issues carry the code as message. */
const ISSUE_CODES = [
  "keyFactNotInResponse",
  "keyFactDuplicate",
  "documentMissing",
  "locationOrder",
] as const;

type IssueCode = (typeof ISSUE_CODES)[number];

const issueCodes: ReadonlySet<string> = new Set(ISSUE_CODES);

export function isIssueCode(value: string): value is IssueCode {
  return issueCodes.has(value);
}

function addIssue(ctx: z.RefinementCtx, code: IssueCode, path: PropertyKey[]): void {
  ctx.addIssue({ code: "custom", message: code, path });
}

// The JSON schema is registered in place, since `meta` clones it while its recursion refers to the original.
const metadata = z
  .record(z.string(), z.json().register(z.globalRegistry, { id: "Json" }))
  .meta({
    id: "Metadata",
    description: "Data of other tools, preserved on round trips and ignored by RAGold.",
  })
  .optional();

const text = z.string().trim().min(1).meta({
  id: "Text",
  description: "Text that is trimmed when read and must not be blank.",
});

const timestamp = z.iso
  .datetime()
  .transform((value) => new Date(value).toISOString())
  .meta({
    id: "Timestamp",
    description: "UTC ISO 8601 timestamp with any precision, normalized to milliseconds when read.",
  });

// Not trimmed when read, since ids that differ only by whitespace would collapse into one record.
const idSchema = z
  .string()
  .regex(/^\S(?:[\s\S]*\S)?$/, "Expected a non-blank id without surrounding whitespace.")
  .meta({ id: "Id", description: "Record key, not blank and without surrounding whitespace." });

const timestamps = { createdAt: timestamp, updatedAt: timestamp };

const originSchema = z
  .strictObject({
    name: text.describe("Name of the producing system, such as hivegent."),
    version: text.optional().describe("Version of the producing system."),
    url: z.url().optional().describe("URI of the exact source, such as a message."),
    metadata,
  })
  .meta({
    id: "Origin",
    description:
      "System that produced the record, absent if it was created in RAGold. Edits in RAGold keep it.",
  });

const lineNumber = z.int().min(1);

function spanSchema<T extends "page" | "line">(type: T) {
  return z
    .strictObject({ type: z.literal(type), from: lineNumber, to: lineNumber, metadata })
    .refine(({ from, to }) => from <= to, { message: "locationOrder", path: ["to"] })
    .meta({ description: `One-based, inclusive ${type} range, \`from <= to\`.` });
}

export const locationSchema = z
  .discriminatedUnion("type", [
    spanSchema("page"),
    spanSchema("line"),
    z
      .strictObject({ type: z.literal("heading"), text, metadata })
      .meta({ description: "Nearest heading before the passage, or the sheet of a workbook." }),
  ])
  .meta({ id: "Location", description: "Where the passage is found in its document." });

const passageSchema = z
  .strictObject({
    documentId: idSchema.describe("Key of the document in `documents`, which must exist."),
    text: text.describe("Plain text of the passage as found in the document."),
    grade: z
      .enum(PASSAGE_GRADES)
      .describe(
        "Graded relevance, as qrels needed=2 and helpful=1. " +
          "misleading marks a distractor, 0 for retrieval metrics.",
      ),
    location: locationSchema.optional(),
    metadata,
  })
  .meta({ id: "Passage" });

const keyFactSchema = z
  .strictObject({
    text: text.describe("Verbatim, case-sensitive excerpt of the response, unique per annotation."),
    importance: z
      .enum(KEY_FACT_IMPORTANCES)
      .describe("must: an answer without it is incomplete, nice: improves the answer."),
    metadata,
  })
  .meta({ id: "KeyFact" });

const annotationContentShape = {
  query: text.describe("Question as a user would ask it."),
  response: text.describe("Ideal answer."),
  questionType: z.enum(QUESTION_TYPES).describe("CRAG question type."),
  answerability: z.enum(ANSWERABILITIES).describe("MTRAG answerability."),
  passages: z.array(passageSchema).describe("Passages of the documents graded for the query."),
  keyFacts: z.array(keyFactSchema).describe("Parts of the response a good answer contains."),
  notes: text.optional().describe("Free-text notes."),
};

/** Key facts with the importance of the one with `text` set, keeping its other fields, or with it added. */
export function withKeyFactImportance(
  keyFacts: readonly KeyFact[],
  text: string,
  importance: KeyFactImportance,
): KeyFact[] {
  const i = keyFacts.findIndex((fact) => fact.text === text);
  return i < 0
    ? [...keyFacts, { text, importance }]
    : keyFacts.with(i, { ...keyFacts[i], importance });
}

/** Key facts are verbatim, case-sensitive excerpts of the response. */
export function isKeyFactInResponse(text: string, response: string): boolean {
  return response.includes(text);
}

function checkKeyFacts(
  annotation: { keyFacts: readonly KeyFact[]; response: string },
  ctx: z.RefinementCtx,
): void {
  const seen = new Set<string>();

  annotation.keyFacts.forEach((fact, i) => {
    if (!isKeyFactInResponse(fact.text, annotation.response)) {
      addIssue(ctx, "keyFactNotInResponse", ["keyFacts", i, "text"]);
    }

    if (seen.has(fact.text)) {
      addIssue(ctx, "keyFactDuplicate", ["keyFacts", i, "text"]);
    }

    seen.add(fact.text);
  });
}

/** Fields of an annotation that the user edits, whose origin and metadata RAGold keeps as they are. */
export const annotationContentSchema = z
  .strictObject(annotationContentShape)
  .superRefine(checkKeyFacts);

export const annotationSchema = z
  .strictObject({
    ...annotationContentShape,
    origin: originSchema.optional(),
    metadata,
    ...timestamps,
  })
  .superRefine(checkKeyFacts)
  .meta({ id: "Annotation" });

export const fileSchema = z
  .strictObject({
    name: text.describe("Original file name, which chooses the viewer by its extension."),
    size: z
      .int()
      .min(0)
      .max(MAX_FILE_SIZE_MB * MEGABYTE)
      .describe("Size in bytes."),
    sha256: z
      .hash("sha256")
      .toLowerCase()
      .describe("Hex SHA-256 of the content, lowercased when read."),
    metadata,
  })
  .meta({
    id: "File",
    description: "Content shipped in archives as `files/<sha256>`, once for all documents with it.",
  });

const documentContentShape = {
  name: text.describe("Display name."),
  url: z
    .url()
    .refine(isWebUrl, "Expected an HTTP(S) URL.")
    .optional()
    .describe("Web source of the document, an HTTP(S) URL."),
  notes: text.optional(),
};

/** Fields of a document that the user edits. */
export const documentContentSchema = z.strictObject(documentContentShape);

export const documentSchema = z
  .strictObject({
    ...documentContentShape,
    file: fileSchema.optional(),
    origin: originSchema.optional(),
    metadata,
    ...timestamps,
  })
  .meta({
    id: "Document",
    description: "Source of passages, a lightweight reference unless it has a file.",
  });

const projectShape = {
  author: text.describe("Name of the annotator."),
  project: text.describe("Name of the dataset."),
  language: text.optional().describe("BCP 47 tag of the content language, not validated."),
  notes: text.optional(),
  metadata,
  ...timestamps,
};

/** Fields of the dataset as stored in the browser, where author and project stay unset until entered. */
export const projectSchema = z.strictObject({
  ...projectShape,
  author: text.optional(),
  project: text.optional(),
});

function checkReferences(
  data: { annotations: Record<string, Annotation>; documents: Record<string, Document> },
  ctx: z.RefinementCtx,
): void {
  for (const [id, annotation] of Object.entries(data.annotations)) {
    annotation.passages.forEach((passage, i) => {
      if (!Object.hasOwn(data.documents, passage.documentId)) {
        addIssue(ctx, "documentMissing", ["annotations", id, "passages", i, "documentId"]);
      }
    });
  }
}

/** `annotations.json` of archives. */
export const datasetSchema = z
  .strictObject({
    version: z.literal(FORMAT_VERSION),
    ...projectShape,
    annotations: z.record(idSchema, annotationSchema).describe("Annotations by id."),
    documents: z.record(idSchema, documentSchema).describe("Documents by id."),
  })
  .superRefine(checkReferences)
  .meta({
    title: "RAGold dataset",
    description:
      "Rules beyond this schema: key facts are verbatim, case-sensitive excerpts of the response and unique by text, " +
      "every passage documentId is a key of documents, and locations have from <= to.",
  });

export type QuestionType = (typeof QUESTION_TYPES)[number];
export type Answerability = (typeof ANSWERABILITIES)[number];
export type PassageGrade = (typeof PASSAGE_GRADES)[number];
export type KeyFactImportance = (typeof KEY_FACT_IMPORTANCES)[number];
export type Origin = z.output<typeof originSchema>;
export type Location = z.output<typeof locationSchema>;
export type Passage = z.output<typeof passageSchema>;
export type KeyFact = z.output<typeof keyFactSchema>;
export type AnnotationContent = z.output<typeof annotationContentSchema>;
export type Annotation = z.output<typeof annotationSchema>;
export type FileInfo = z.output<typeof fileSchema>;
export type DocumentContent = z.output<typeof documentContentSchema>;
export type Document = z.output<typeof documentSchema>;
export type Project = z.output<typeof projectSchema>;
export type Dataset = z.output<typeof datasetSchema>;

/** JSON Schema of `annotations.json`, the contract for producers such as hivegent, which describes what is read. */
export function datasetJsonSchema() {
  return z.toJSONSchema(datasetSchema, { io: "input" });
}

/** Path of the content with a hash in archives. */
export function filePath(sha256: string): string {
  return `files/${sha256}`;
}
