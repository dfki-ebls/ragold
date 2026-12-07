import { expect, it } from "vitest";
import { absenceMatcher, decodeText, lineStarts, partSpan, viewerKind } from "@/lib/viewer";

it("spans the lines of locations, with any line break", async () => {
  const text = await decodeText(new Blob(["a\rb\r\nc\nd"]));
  const starts = lineStarts(text);

  expect(starts).toEqual([0, 2, 4, 6]);
  expect(partSpan("line", { type: "line", from: 2, to: 3 }, starts, text.length)).toEqual([2, 6]);
  expect(partSpan("line", { type: "line", from: 4, to: 9 }, starts, text.length)).toEqual([6, 7]);
  expect(partSpan("line", { type: "page", from: 1, to: 1 }, starts, text.length)).toBeUndefined();
});

const derived = { sha256: "a", parser: "pdf", extractor: 1 } as const;

it("reports absent passages, unknown for files without words", () => {
  const passage = (text: string) => ({ text });

  expect(absenceMatcher("The quick brown fox")?.(passage("quick fox lazy dog"))).toBe("missing");
  expect(absenceMatcher("The quick brown fox")?.(passage("quick brown"))).toBeUndefined();
  expect(absenceMatcher({ ...derived, kind: "pages", pages: ["", " \n"] })).toBeUndefined();
  expect(absenceMatcher({ ...derived, kind: "pages", pages: ["", "Hi"] })?.(passage("bye"))).toBe(
    "missing",
  );
  expect(absenceMatcher("")).toBeUndefined();
});

it("uses extracted section headings to guide fuzzy matches", () => {
  const absent = absenceMatcher({
    ...derived,
    parser: "docx",
    kind: "sections",
    sections: [
      { text: "See Methods. Epsilon delta gamma beta alpha." },
      { heading: "Methods", text: "Alpha beta gamma delta replacement." },
    ],
    truncated: false,
  });
  const text = "Alpha beta gamma delta epsilon";

  expect(absent?.({ text })).toBe("missing");
  expect(absent?.({ text, location: { type: "heading", text: "Methods" } })).toBeUndefined();
});

it("chooses viewers by extension", () => {
  const names = ["a.PDF", "b.docx", "c.xlsx", "d.csv", "Dockerfile", "e.png", "f.dwg"];

  expect(names.map(viewerKind)).toEqual(["pdf", "html", "html", "text", "text", "image", "other"]);
});
