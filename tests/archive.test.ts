// @vitest-environment node
import { BlobReader, BlobWriter, ZipWriter } from "@zip.js/zip.js/lib/zip-core-custom.js";
import { describe, expect, it } from "vitest";
import { readArchive, zipArchive } from "@/lib/archive";
import type { Dataset } from "@/lib/schema";
import { sha256 } from "@/lib/utils";

const now = "2026-01-01T00:00:00.000Z";
const bytes = new TextEncoder().encode("content");
const hash = await sha256(bytes);

function zip(data: object, content = bytes, key = hash): Promise<Blob> {
  return zipArchive({ data, files: new Map([[key, new Blob([content])]]) });
}

describe("readArchive", () => {
  const data: Dataset = {
    version: 4,
    author: "Ann",
    project: "RAGold",
    createdAt: now,
    updatedAt: now,
    annotations: {},
    documents: {
      doc: {
        name: "Report",
        file: { name: "report.txt", size: bytes.byteLength, sha256: hash },
        origin: { name: "hivegent", version: "1.0.0", url: "https://example.org/chat/1" },
        createdAt: now,
        updatedAt: now,
      },
    },
  };

  it("verifies the files", async () => {
    const archive = await readArchive(await zip(data));

    expect(archive.data).toEqual(data);
    expect([...archive.files.keys()]).toEqual([hash]);
    await expect(readArchive(await zip(data, bytes.slice(1)))).rejects.toThrow("fileMismatch");
    await expect(readArchive(await zip(data, bytes.toReversed()))).rejects.toThrow("fileMismatch");
    await expect(readArchive(await zip(data, bytes, "0".repeat(64)))).rejects.toThrow(
      "fileMissing",
    );
  });

  it("reads one entry for documents with the same content", async () => {
    const twin = { ...data.documents.doc, name: "Twin" };
    const archive = await readArchive(
      await zip({ ...data, documents: { ...data.documents, twin } }),
    );

    expect(archive.files.size).toBe(1);
  });

  it("caps the size only if asked to", async () => {
    const blob = await zip(data);

    await expect(readArchive(blob, blob.size - 1)).rejects.toThrow("archiveTooLarge");
    expect((await readArchive(blob)).data).toEqual(data);
  });

  it("rejects data that unpacks beyond its declared size", async () => {
    const json = JSON.stringify(data);
    const deflated = new Blob([json, " ".repeat(1000)])
      .stream()
      .pipeThrough(new CompressionStream("deflate-raw"));
    const output = new BlobWriter();
    const writer = new ZipWriter(output, { useWebWorkers: false });
    await writer.add("annotations.json", new BlobReader(await new Response(deflated).blob()), {
      passThrough: true,
      compressionMethod: 8,
      crc32: 0,
      uncompressedSize: json.length,
    });
    await writer.close();

    await expect(readArchive(await output.getData())).rejects.toThrow("archiveUnreadable");
  });

  it("rejects other versions", async () => {
    await expect(readArchive(await zip({ ...data, version: 3 }))).rejects.toThrow(
      "versionUnsupported",
    );
  });
});
