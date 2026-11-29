import { expect, it } from "vitest";
import { addPassage } from "@/lib/annotation";
import { locationDraft, parseLocation } from "@/lib/location";

it("parses location drafts through the schema", () => {
  const page = { ...locationDraft(undefined, "page"), from: " 4 " };

  expect(parseLocation(page).data).toEqual({ type: "page", from: 4, to: 4 });
  expect(parseLocation({ ...page, to: "2" }).success).toBe(false);
  expect(parseLocation({ ...page, type: null })).toEqual({ success: true, data: undefined });
  expect(parseLocation(locationDraft(undefined, "line")).data).toBeUndefined();
  expect(parseLocation(locationDraft({ type: "heading", text: "Intro" })).data).toEqual({
    type: "heading",
    text: "Intro",
  });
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
