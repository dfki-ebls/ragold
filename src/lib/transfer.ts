import { z } from "zod";
import i18n from "@/i18n";
import { readArchive } from "@/lib/archive";
import { describeError } from "@/lib/errors";
import { FORMAT_VERSION } from "@/lib/schema";
import { type Archive, importArchive, type ImportResult } from "@/lib/store";
import { MEGABYTE } from "@/lib/utils";
import { reportError, useView } from "@/lib/view";

/**
 * Receiver side of the transfer from an opener such as hivegent:
 * the opener calls `window.open("<ragold>/#import")`, waits for `ragold:ready`,
 * sends `ragold:import`, and receives `ragold:result`.
 */
const TRANSFER_HASH = "#import";

/** Cap of a transferred archive and its unpacked entries, since the sender is another app. */
const MAX_TRANSFER_SIZE = 1024 * MEGABYTE;

/** Message from the opener. */
const transferRequestSchema = z.strictObject({
  type: z.literal("ragold:import"),
  zip: z.instanceof(Blob),
});

/** Messages to the opener. */
type TransferResponse =
  | { type: "ragold:ready"; versions: number[] }
  | { type: "ragold:result"; ok: true; count: number }
  | { type: "ragold:result"; ok: false; error: string };

function respond(origin: string, response: TransferResponse): void {
  const opener: Window | null = window.opener;
  // Opaque origins such as sandboxed frames cannot be targeted by name.
  opener?.postMessage(response, origin === "null" ? "*" : origin);
}

function finish(origin: string, error?: unknown, count = 0): void {
  respond(
    origin,
    error === undefined
      ? { type: "ragold:result", ok: true, count }
      : { type: "ragold:result", ok: false, error: describeError(error, i18n.getFixedT("en")) },
  );
  history.replaceState(null, "", location.pathname + location.search);
}

/**
 * Announce readiness to the opener and keep the first valid archive as the import to confirm.
 * Malformed, repeated, and invalid messages are answered with an error, an invalid archive is also reported.
 * Called once on startup, independent of the stored data.
 */
export function listenForTransfer(): void {
  const source: Window | null = window.opener;

  if (location.hash !== TRANSFER_HASH || !source) {
    return;
  }

  let received = false;
  useView.setState({ importing: { archive: null } });

  window.addEventListener("message", (event) => {
    if (event.source !== source) {
      return;
    }

    const message = transferRequestSchema.safeParse(event.data);

    if (!message.success || received) {
      const error = received ? "Only one import is accepted per page load" : "Malformed message";
      respond(event.origin, { type: "ragold:result", ok: false, error });
      return;
    }

    received = true;
    readArchive(message.data.zip, MAX_TRANSFER_SIZE).then(
      (archive) => useView.setState({ importing: { archive, origin: event.origin } }),
      (error: unknown) => {
        useView.setState({ importing: null });
        finish(event.origin, error);
        reportError(error, "header.importError");
      },
    );
  });
  // The ready message carries no data, so any origin may receive it.
  respond("*", { type: "ragold:ready", versions: [FORMAT_VERSION] });
}

/** Import the received archive and report the result to the opener. */
export async function acceptTransfer(archive: Archive, origin: string): Promise<ImportResult> {
  try {
    const result = await importArchive(archive);
    finish(origin, undefined, result.imported.length);

    return result;
  } catch (error) {
    finish(origin, error);
    throw error;
  }
}

export function rejectTransfer(origin: string): void {
  finish(origin, new Error("Import cancelled by the user"));
}
