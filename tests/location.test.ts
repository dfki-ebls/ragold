import { expect, it } from "vitest";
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
