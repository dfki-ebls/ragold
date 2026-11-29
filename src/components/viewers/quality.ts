import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { MatchQuality } from "@/lib/match";
import type { Document, Passage } from "@/lib/schema";
import { contentMatcher, decodeText, fileParser, parsedId, type Parser } from "@/lib/viewer";

/** Content of a file as read by its parser. */
interface Parsed {
  id: string;
  sha256: string;
  parser: Parser;
}

/**
 * Quality of the match of each passage in the file of its document, undefined if unknown.
 * Each content is matched against once per parser and set of files, text files are decoded for it.
 */
export function useMatchQualities(
  passages: readonly Passage[],
  documents: Record<string, Document>,
): (MatchQuality | undefined)[] {
  const parsedOf = (passage: Passage): Parsed | undefined => {
    const file = documents[passage.documentId]?.file;
    const parser = file && fileParser(file.name);
    return file && parser && { id: parsedId(file.sha256, parser), sha256: file.sha256, parser };
  };
  const parsed = [
    ...new Map(
      passages.flatMap((passage) => {
        const content = parsedOf(passage);
        return content ? [[content.id, content] as const] : [];
      }),
    ).values(),
  ].toSorted((a, b) => a.id.localeCompare(b.id));
  const matchers = useLiveQuery(async () => {
    // Read before decoding, since live queries track only the reads before other asynchronous work.
    const contents = await Promise.all(
      parsed.map(({ sha256, parser }) =>
        parser === "text"
          ? db.files.get(sha256).then((row) => row?.blob)
          : db.derived.get([sha256, parser]),
      ),
    );

    return new Map(
      await Promise.all(
        parsed.map(async ({ id }, i) => {
          const content = contents[i];
          const text = content instanceof Blob ? await decodeText(content) : content;
          return [id, text === undefined ? undefined : contentMatcher(text)] as const;
        }),
      ),
    );
  }, [parsed.map(({ id }) => id).join()]);

  return passages.map((passage) => {
    const id = parsedOf(passage)?.id;
    return id === undefined ? undefined : matchers?.get(id)?.(passage);
  });
}
