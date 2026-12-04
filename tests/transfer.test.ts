import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Archive } from "@/lib/store";
import { listenForTransfer, rejectTransfer } from "@/lib/transfer";
import { useView } from "@/lib/view";

const time = "2026-01-01T00:00:00.000Z";
const archive: Archive = {
  data: {
    version: 4,
    author: "Ann",
    project: "P",
    createdAt: time,
    updatedAt: time,
    annotations: {},
    documents: {},
  },
  files: new Map(),
};

vi.mock("@/lib/archive", () => ({ readArchive: () => Promise.resolve(archive) }));

const origin = "https://hivegent.example";
const zip = new Blob(["zip"]);
const postMessage = vi.spyOn(window, "postMessage").mockImplementation(() => {});
let stop: () => void;

beforeEach(() => {
  Object.defineProperty(window, "opener", { value: window, configurable: true });
  location.hash = "#import";
  postMessage.mockClear();
  const add = vi.spyOn(window, "addEventListener");
  listenForTransfer();
  const handler = add.mock.lastCall?.[1] as EventListener;
  add.mockRestore();
  stop = () => window.removeEventListener("message", handler);
});

afterEach(() => stop());

function send(data: unknown) {
  window.dispatchEvent(new MessageEvent("message", { data, origin, source: window }));
}

function results() {
  return postMessage.mock.calls
    .map(([message]) => message)
    .filter((m) => m.type === "ragold:result");
}

it("accepts one import and answers every later message with an error", async () => {
  send({ type: "ragold:import", zip });
  await vi.waitFor(() => expect(useView.getState().importing).toEqual({ archive, origin }));
  send({ type: "ragold:import", zip });
  rejectTransfer();
  send({ type: "ragold:import", zip });

  expect(results().map(({ ok }) => ok)).toEqual([false, false, false]);
});

it("answers a cancel during the wait and rejects a later message", () => {
  rejectTransfer();
  send({ type: "ragold:import", zip });

  expect(results().map(({ error }) => error)).toEqual([
    "Import cancelled by the user",
    "Only one import is accepted per page load",
  ]);
});
