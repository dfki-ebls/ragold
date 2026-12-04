# RAGold

A web-based annotation tool for RAG (Retrieval-Augmented Generation) datasets.
RAGold helps annotators create query-response pairs with graded passages and key facts.
Question types follow [CRAG](https://doi.org/10.52202/079017-0335) and answerability follows [MTRAG](https://arxiv.org/abs/2501.03468).

## Features

- Create and manage annotations with queries, responses, key facts, and passages graded as needed, helpful, or misleading.
- Classify questions by CRAG type and MTRAG answerability with plain-language options, and get soft hints for inconsistent passages.
- Add passages by selecting text in the built-in document viewer, which records the location automatically:
  page for PDF, nearest heading for DOCX, sheet for XLSX, and line numbers for text files.
  Images are previewed and other file types can be opened externally, with manual entry as a fallback for any file.
  All passages of a document are highlighted by grade and listed next to it for regrading, and passages transferred without a location are searched for by their text.
  The words of PDF, DOCX, and XLSX files are extracted once when they are stored, so that match badges need not parse them, while the viewer renders the original file.
- Mark key facts by selecting them in the ideal answer, with key facts that no longer match an edited answer flagged for review.
- Upload source documents (any file type, max 50 MB each) with drag-and-drop and bulk upload support, or add references without a file, such as printed sources or web pages, with a name and an optional link.
  Identical files are detected by their SHA-256 hash and stored only once.
  Deleting a document also removes the passages that refer to it after a confirmation.
- Export annotation datasets as zip archives and import such archives into the current project, keeping their ids.
- Receive archives from other apps such as hivegent through a browser-only transfer.
- All data is stored in IndexedDB and synced across tabs, where concurrent edits of the same record keep the last save.
  Unsaved form changes survive switching tabs, and discarding them by cancelling, loading another record, or leaving the page asks first.
  Every deletion asks for confirmation, and the libraries list the last edited records first.
- Available in English and German.

## Environment Variables

| Variable            | Description                                       |
| ------------------- | ------------------------------------------------- |
| `VITE_CONTACT_INFO` | Optional contact information displayed in the UI. |

## Data Format

Annotation datasets are exported as zip archives with the following structure:

```
ragold-<timestamp>.zip
├── annotations.json
└── files/
    └── <sha256>
```

The `annotations.json` file follows format version 4, whose JSON Schema is committed as [`schema.json`](schema.json) (regenerate it with `npm run schema`):

```json
{
  "version": 4,
  "author": "Ann",
  "project": "Handbook",
  "language": "en",
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z",
  "annotations": {
    "<annotationId>": {
      "query": "When was the plant opened?",
      "response": "The plant was opened in 1998.",
      "questionType": "simple",
      "answerability": "answerable",
      "passages": [
        {
          "documentId": "<documentId>",
          "text": "Opened in 1998, the plant ...",
          "grade": "needed",
          "location": { "type": "page", "from": 4, "to": 4 }
        }
      ],
      "keyFacts": [{ "text": "1998", "importance": "must" }],
      "origin": {
        "name": "hivegent",
        "version": "1.0.0",
        "url": "https://hivegent.example/chat/1#message-2"
      },
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-01T00:00:00.000Z"
    }
  },
  "documents": {
    "<documentId>": {
      "name": "Annual report",
      "file": { "name": "report.pdf", "size": 1024, "sha256": "<lowercase hex>" },
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-01T00:00:00.000Z"
    }
  }
}
```

- Objects are strict, absent values are omitted rather than null or empty, and reading and writing use the same schema.
- Texts are trimmed when read and must not be blank, record ids must not be blank or have surrounding whitespace, and timestamps are UTC ISO 8601 with any precision, normalized to milliseconds when read.
  RAGold creates UUIDv7 ids and keeps the ids of imported records.
- Every object may carry `metadata`, free JSON of other tools that RAGold keeps but ignores.
- `language` is the optional BCP 47 tag of the content, which is not validated, `notes` are optional for the dataset, annotations, and documents.
- `questionType` is one of the CRAG types `simple`, `simple_w_condition`, `comparison`, `aggregation`, `set`, `multi-hop`, `post-processing`, `false_premise`, and `answerability` is `answerable`, `partial`, or `unanswerable` (MTRAG without the conversational class).
- `grade` is `needed`, `helpful`, or `misleading`, which maps to graded qrels as 2, 1, and 0, misleading marking a distractor for robustness evaluations.
- `location` is `{ type: "page" | "line", from, to }` with one-based bounds, or `{ type: "heading", text }`, which also names the sheet of a workbook.
- Key facts are verbatim, case-sensitive excerpts of `response`, unique by text, with `importance` `must` or `nice`.
- Annotations and documents may have an `origin`, the producing system with its `name`, an optional `version`, and an optional `url` of the exact source, such as a message.
  Records created in RAGold have none, and edits in RAGold keep it.
- A document has a display `name`, an optional HTTP(S) `url`, and an optional `file` with the hex SHA-256 of its content, lowercased when read.
  Several documents may have the same file, which the archive holds once as `files/<sha256>`.
  A document without file is a reference whose passages are entered by hand.
  A document keeps its file once it has one, so a new version of a file is a new document.
- Every passage `documentId` refers to a document of the dataset.

Importing an archive verifies every file against its size and hash and writes everything in one transaction or nothing.
An archive picked by the user has no total size limit, so every export imports again.
An imported record replaces the local one with the same id unless that was updated later, so a record edited here since its last import is kept.
An imported document with another file than the local one with its id is left out and reported, and the annotations whose passages refer to it are skipped.
The project is only marked as changed if an import wrote records or filled fields.
The author, project, language, notes, and metadata of the archive only fill fields that are still empty.
Archives of other versions are rejected.

Records are stored in the browser in the same shape, validated when written, and checked once on startup.
Invalid records are moved aside and listed with an export of the raw data, concurrent edits in several tabs keep the last save.

## Passage Matching

Passages are either selected in RAGold from the rendered original (PDF text layer, DOCX and XLSX as HTML, plain text) or transferred as plain text derived from a converted document, so reading order, line breaks, hyphenation, and table layout may differ from the original.
Both sides are normalized before comparison (`normalizePassage` in [`src/lib/match.ts`](src/lib/match.ts)):

1. Apply Unicode NFKC and convert to lower case.
2. Join words hyphenated across line breaks, a hyphen (also soft, non-breaking, small, or fullwidth) followed by whitespace that contains a newline.
3. Replace every character that is not a letter, combining mark, or digit with a space.
4. Collapse whitespace and trim.

A passage matches a document if its normalized text is contained in the normalized document text.
Otherwise, it matches the window of about the passage's length whose tokens cover at least 80% of the passage tokens in order.
Passages of more than 2000 tokens match only by containment, and documents without any words are never reported as missing.
Evaluators should apply the same rule, which mirrors the approximate provenance matching of [KILT](https://doi.org/10.18653/v1/2021.naacl-main.200) (Petroni et al. 2021).

## Transfer

Other apps can send an archive without a file download.
They open RAGold with `window.open("<ragold>/#import")`, wait for `{ type: "ragold:ready", versions: [4] }`, and post `{ type: "ragold:import", zip }` with the archive as a `Blob` of at most 1 GB, packed and unpacked.
After the user confirms the import, RAGold answers with `{ type: "ragold:result", ok: true, count }` or `{ type: "ragold:result", ok: false, error }`.
Malformed messages, invalid archives, and every message after the import finished or was cancelled are answered with an error, since only one import is accepted per page load.
The message schemas are defined in [`src/lib/transfer.ts`](src/lib/transfer.ts).
