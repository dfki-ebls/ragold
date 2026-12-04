import { sameLocation, withLocation } from "@/lib/location";
import { normalizePassage } from "@/lib/match";
import type {
  Annotation,
  Answerability,
  AnnotationContent,
  Passage,
  QuestionType,
} from "@/lib/schema";
import { optionalText } from "@/lib/utils";

/** Content as edited in the form, whose classification stays unset until the annotator picks it. */
export type AnnotationDraft = Omit<AnnotationContent, "questionType" | "answerability"> & {
  questionType: QuestionType | null;
  answerability: Answerability | null;
};

const emptyDraft: AnnotationDraft = {
  query: "",
  response: "",
  questionType: null,
  answerability: null,
  passages: [],
  keyFacts: [],
};

/** Draft of the editable fields of an annotation, an empty one without annotation. */
export function annotationDraft(annotation: Annotation | undefined): AnnotationDraft {
  if (!annotation) {
    return emptyDraft;
  }

  const { query, response, questionType, answerability, passages, keyFacts, notes } = annotation;
  return { query, response, questionType, answerability, passages, keyFacts, notes };
}

/** The draft with blank notes omitted, ready for validation, which trims the texts. */
export function draftContent({ notes, ...draft }: AnnotationDraft) {
  return { ...draft, notes: optionalText(notes) };
}

type HintKey = "unanswerableWithNeeded" | "answerableWithoutNeeded";

/** Soft consistency hints that do not block saving, returned as i18n keys under `hints`. */
export function annotationHints(
  annotation: Pick<AnnotationDraft, "answerability" | "passages">,
): HintKey[] {
  const needed = annotation.passages.some((p) => p.grade === "needed");

  if (annotation.answerability === null) {
    return [];
  }

  if (annotation.answerability === "unanswerable") {
    return needed ? ["unanswerableWithNeeded"] : [];
  }

  return needed ? [] : ["answerableWithoutNeeded"];
}

/**
 * Add a passage, or regrade the one of the same document with the same normalized text and location.
 * A passage without location stands for any location, the existing one takes the new location.
 */
export function addPassage(
  passages: readonly Passage[],
  passage: Passage,
): { passages: Passage[]; added: boolean } {
  const text = normalizePassage(passage.text);
  const index = passages.findIndex(
    (p) =>
      p.documentId === passage.documentId &&
      normalizePassage(p.text) === text &&
      (!p.location || !passage.location || sameLocation(p.location, passage.location)),
  );

  if (index === -1) {
    return { passages: [...passages, passage], added: true };
  }

  const existing = passages[index];
  const regraded = withLocation(
    { ...existing, grade: passage.grade },
    existing.location ?? passage.location,
  );

  return { passages: passages.with(index, regraded), added: false };
}
