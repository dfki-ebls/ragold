import { expect, it } from "vitest";
import { decodeText, lineStarts, partSpan, spanLocation, viewerKind } from "@/lib/viewer";

it("spans the lines of locations, with any line break", async () => {
  const text = await decodeText(new Blob(["a\rb\r\nc\nd"]));
  const starts = lineStarts(text);

  expect(starts).toEqual([0, 2, 4, 6]);
  expect(partSpan("line", { type: "line", from: 2, to: 3 }, starts, text.length)).toEqual([2, 6]);
  expect(partSpan("line", { type: "line", from: 4, to: 9 }, starts, text.length)).toEqual([6, 7]);
  expect(partSpan("line", { type: "page", from: 1, to: 1 }, starts, text.length)).toBeUndefined();
});

it("orders spans and omits unknown bounds", () => {
  expect(spanLocation("line", 12, 10)).toEqual({ type: "line", from: 10, to: 12 });
  expect(spanLocation("page", undefined, 4)).toBeUndefined();
});

it("chooses viewers by extension", () => {
  const names = ["a.PDF", "b.docx", "c.xlsx", "d.csv", "Dockerfile", "e.png", "f.dwg"];

  expect(names.map(viewerKind)).toEqual(["pdf", "html", "html", "text", "text", "image", "other"]);
});
