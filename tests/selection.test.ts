import { expect, it } from "vitest";
import { rangeLocation, textSearch, walkText } from "@/lib/selection";
import { headingHint } from "@/lib/viewer";

function render(html: string): HTMLElement {
  const root = document.createElement("div");
  root.innerHTML = html;

  return root;
}

it("maps matches across text nodes and block breaks to ranges", () => {
  const root = render("<p>The <b>quick</b> brown</p><p>fox jumps</p>");
  const { text, nodes } = walkText(root);
  const range = textSearch(root)({ text: "quick brown fox" });

  expect(text).toBe("\nThe quick brown\nfox jumps");
  expect(nodes).toHaveLength(4);
  expect(range?.toString()).toBe("quick brownfox");
  expect(range?.startContainer).toBe(nodes[1]);
  expect(range?.endContainer).toBe(nodes[3]);
  expect(range?.endOffset).toBe(3);
  expect(textSearch(root)({ text: "lazy dog" })).toBeNull();
});

it("starts at an actual heading when its name also occurs in the body", () => {
  const root = render(
    "<p>See Methods. Identical quote.</p><section><h2><b>Methods</b></h2><p>Identical quote.</p></section>",
  );
  const search = textSearch(root, headingHint);
  const text = "Identical quote";
  const range = search({ text, location: { type: "heading", text: "Methods" } });

  expect(range?.startContainer).toBe(root.querySelector("section > p")?.firstChild);
  expect(search({ text, location: { type: "heading", text: "Unknown" } })?.startContainer).toBe(
    root.firstElementChild?.firstChild,
  );
});

it("locates the pages of a range from either end and excludes an untouched last page", () => {
  const root = render(
    '<div data-page-number="1"><span>a</span></div><div data-page-number="2"><span>b</span><span>c</span></div>',
  );
  const [one, two, three] = [...root.querySelectorAll("span")].map(
    (span) => span.firstChild as Text,
  );
  const range = document.createRange();
  const locate = () => rangeLocation(range, "page", "page-number");

  range.setStart(one, 0);
  range.setEnd(two, 1);
  expect(locate()).toEqual({ type: "page", from: 1, to: 2 });

  range.setEnd(two, 0);
  expect(locate()).toEqual({ type: "page", from: 1, to: 1 });

  range.setEnd(three, 0);
  expect(locate()).toEqual({ type: "page", from: 1, to: 2 });

  const outside = root.appendChild(document.createElement("div"));
  range.setEnd(outside, 0);
  expect(locate()).toEqual({ type: "page", from: 1, to: 1 });
});
