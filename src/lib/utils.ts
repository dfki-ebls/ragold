import dayjs from "dayjs";

/** Bytes of a megabyte, the unit of the size limits. */
export const MEGABYTE = 1024 * 1024;

/** Whether a value is an absolute http or https URL, of any host including localhost and IP addresses. */
export function isWebUrl(value: string): boolean {
  const protocol = URL.parse(value)?.protocol;

  return protocol === "http:" || protocol === "https:";
}

/** Trimmed text of an optional field, undefined if it is blank, so that the field is omitted. */
export function optionalText(value: string | undefined): string | undefined {
  return value?.trim() || undefined;
}

/** Save a blob through a temporary download link. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Revoked later, since the browser may still read the blob after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Short local date and time of an ISO timestamp. */
export function formatTimestamp(timestamp: string): string {
  return dayjs(timestamp).format("YYYY-MM-DD HH:mm");
}

/** Lowercase hex SHA-256 digest. */
export async function sha256(data: BufferSource): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
