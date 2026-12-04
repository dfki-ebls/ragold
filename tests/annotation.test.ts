import { expect, it } from "vitest";
import { addPassage, annotationHints } from "@/lib/annotation";
import { type Passage, withKeyFactImportance } from "@/lib/schema";

it("hints at passages that contradict the answerability", () => {
  const needed: Passage[] = [{ documentId: "d", text: "x", grade: "needed" }];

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

it("dedupes passages by document, text, and location", () => {
  const first = {
    documentId: "d",
    text: "A  b",
    grade: "needed",
    location: { type: "page", from: 1, to: 1 },
  } as const;
  const elsewhere = { ...first, location: { type: "page", from: 2, to: 2 } } as const;

  expect(addPassage([first], { ...first, text: "a b", grade: "helpful" })).toEqual({
    passages: [{ ...first, grade: "helpful" }],
    added: false,
  });
  expect(addPassage([first], elsewhere).added).toBe(true);
});
