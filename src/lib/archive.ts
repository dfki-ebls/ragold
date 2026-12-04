import { z } from "zod";
import { AppError } from "@/lib/errors";
import { datasetSchema, filePath, FORMAT_VERSION } from "@/lib/schema";
import { type Archive, type ArchiveContent, exportDataset, exportRaw } from "@/lib/store";
import { downloadBlob, MEGABYTE, sha256 } from "@/lib/utils";

const DATA_FILE = "annotations.json";

/** Native compression streams are fast enough for these sizes, so workers bring no benefit. */
const ZIP_OPTIONS = { useWebWorkers: false };

const versionSchema = z.object({ version: z.json().optional() }).catch({});

/** zip.js without workers and fallback codecs, loaded on first use. */
function zipjs() {
  return import("@zip.js/zip.js/lib/zip-core-custom.js");
}

/**
 * Read and validate a zip archive of `annotations.json` and `files/<sha256>`,
 * whose files must each match their declared size and hash.
 * `maxSize` caps the archive and its unpacked entries together in bytes, checked before anything is unzipped.
 * zip.js rejects an entry that unpacks to more than its declared size,
 * so capping the sum of the declared sizes bounds what a zip bomb unpacks.
 */
export async function readArchive(blob: Blob, maxSize = Infinity): Promise<Archive> {
  const tooLarge = () => new AppError("archiveTooLarge", { max: Math.floor(maxSize / MEGABYTE) });

  if (blob.size > maxSize) {
    throw tooLarge();
  }

  const { BlobReader, ZipReader } = await zipjs();
  const list = await new ZipReader(new BlobReader(blob), ZIP_OPTIONS).getEntries().catch(() => {
    throw new AppError("archiveUnreadable");
  });
  const entries = new Map(
    list.flatMap((entry) => (entry.directory ? [] : [[entry.filename, entry] as const])),
  );
  const unpacked = list.reduce((sum, { uncompressedSize }) => sum + uncompressedSize, 0);

  if (unpacked > maxSize) {
    throw tooLarge();
  }

  const entry = entries.get(DATA_FILE);

  if (!entry) {
    throw new AppError("dataMissing");
  }

  const json = await entry
    .arrayBuffer()
    .then((bytes): unknown => JSON.parse(new TextDecoder().decode(bytes)))
    .catch(() => {
      throw new AppError("archiveUnreadable");
    });
  const { version } = versionSchema.parse(json);

  if (version !== FORMAT_VERSION) {
    throw new AppError("versionUnsupported", {
      version: JSON.stringify(version ?? null),
      supported: FORMAT_VERSION,
    });
  }

  const data = datasetSchema.parse(json);
  const files = new Map<string, Blob>();

  // Documents with the same content share one entry, which is read and hashed once.
  for (const { file } of Object.values(data.documents)) {
    if (!file) {
      continue;
    }

    const zipped = entries.get(filePath(file.sha256));

    if (!zipped) {
      throw new AppError("fileMissing", { name: file.name });
    }

    if (zipped.uncompressedSize !== file.size) {
      throw new AppError("fileMismatch", { name: file.name });
    }

    if (files.has(file.sha256)) {
      continue;
    }

    const bytes = await zipped.arrayBuffer().catch(() => undefined);

    if (!bytes || (await sha256(bytes)) !== file.sha256) {
      throw new AppError("fileMismatch", { name: file.name });
    }

    files.set(file.sha256, new Blob([bytes]));
  }

  return { data, files };
}

/** Zip the data deflated and the files stored, since documents such as PDF, DOCX, or XLSX are compressed already. */
export async function zipArchive({ data, files }: ArchiveContent<object>): Promise<Blob> {
  const { BlobReader, BlobWriter, TextReader, ZipWriter } = await zipjs();
  const output = new BlobWriter("application/zip");
  const writer = new ZipWriter(output, ZIP_OPTIONS);
  await writer.add(DATA_FILE, new TextReader(JSON.stringify(data, null, 2)));

  for (const [hash, blob] of files) {
    await writer.add(filePath(hash), new BlobReader(blob), { level: 0 });
  }

  await writer.close();

  return output.getData();
}

async function downloadArchive(content: ArchiveContent<object>, prefix: string): Promise<void> {
  // UTC time of the export, such as 20260101-120000 for 2026-01-01T12:00:00.000Z.
  const time = new Date().toISOString().slice(0, 19).replaceAll(/[-:]/g, "").replace("T", "-");
  downloadBlob(await zipArchive(content), `${prefix}-${time}.zip`);
}

/** Download the dataset, and return the names of documents whose file is missing and was left out. */
export async function exportArchive(): Promise<string[]> {
  const { missing, ...content } = await exportDataset();
  await downloadArchive(content, "ragold");

  return missing;
}

/** Download everything stored as is, which a fixed `annotations.json` makes importable again. */
export async function exportRawArchive(): Promise<void> {
  await downloadArchive(await exportRaw(), "ragold-raw");
}
