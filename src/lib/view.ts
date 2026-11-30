import { toast } from "sonner";
import { create } from "zustand";
import i18n from "@/i18n";
import type { AnnotationDraft } from "@/lib/annotation";
import { describeError } from "@/lib/errors";
import type { Annotation, Document } from "@/lib/schema";
import { type Archive, type ImportResult, useAnnotations, useDocuments } from "@/lib/store";

/** Fields of a document as edited in its form. */
export interface DocumentDraft {
  name: string;
  url: string;
  notes: string;
  /** File to attach to a document without one. */
  file?: File;
}

interface Drafts {
  annotations: AnnotationDraft;
  documents: DocumentDraft;
}

interface Records {
  annotations: Annotation;
  documents: Document;
}

/** Tables whose records are edited in a form. */
type Editable = keyof Drafts;

/** Record loaded into a form, a new one while `id` is null, with the unsaved changes. */
interface Editing<T> {
  id: string | null;
  draft: T | null;
}

interface View {
  tab: string;
  editing: { [T in Editable]: Editing<Drafts[T]> };
  /** Record to load once the user agrees to discard unsaved form changes. */
  pending: { table: Editable; id: string } | null;
  /**
   * Archive that awaits the confirmation of its import, sent by the app at `origin` if it is a transfer,
   * null while the archive of a transfer is still received, which takes a while for a large one.
   */
  importing: { archive: Archive | null; origin?: string } | null;
}

/** What the page shows, kept in a store so that imports can open what they added. */
export const useView = create<View>(() => ({
  tab: "guide",
  editing: {
    annotations: { id: null, draft: null },
    documents: { id: null, draft: null },
  },
  pending: null,
  importing: null,
}));

/** Element id of the tabs, which loading a record brings into view. */
export const TABS_ID = "tabs";

/** Bring the tabs into view after rendering, such as the form after loading a record. */
export function scrollToTabs(): void {
  requestAnimationFrame(() =>
    document.getElementById(TABS_ID)?.scrollIntoView({ behavior: "smooth", block: "start" }),
  );
}

/** Whether any form has unsaved changes. */
export function hasDrafts(): boolean {
  return Object.values(useView.getState().editing).some(({ draft }) => draft !== null);
}

/**
 * Form of `table` with the loaded `record`, a new one while `id` is null, and its `draft`,
 * which starts as `toDraft` of the record and is kept in the view until it is saved or closed.
 * A record deleted elsewhere is edited as an empty one and saved again.
 */
export function useEditor<T extends Editable>(
  table: T,
  toDraft: (record: Records[T] | undefined) => Drafts[T],
) {
  const records: { [K in Editable]: Record<string, Records[K]> } = {
    annotations: useAnnotations(),
    documents: useDocuments(),
  };
  const { id, draft } = useView((s) => s.editing[table]);
  const record = id === null ? undefined : records[table][id];
  const base = toDraft(record);

  const change = (changes: Partial<Drafts[T]>) => {
    useView.setState(({ editing }) => ({
      editing: {
        ...editing,
        [table]: { ...editing[table], draft: { ...(editing[table].draft ?? base), ...changes } },
      },
    }));
  };

  return { id, record, draft: draft ?? base, change, close: () => loadRecord(table, null) };
}

/** Load a record into the form of its table, or an empty form for null, discarding unsaved changes. */
export function loadRecord(table: Editable, id: string | null): void {
  useView.setState(({ editing }) => ({
    editing: { ...editing, [table]: { id, draft: null } },
    pending: null,
  }));

  if (id !== null) {
    scrollToTabs();
  }
}

/** Load a record into the form of its table, after a confirmation if that discards unsaved changes. */
export function editRecord(table: Editable, id: string): void {
  if (useView.getState().editing[table].draft === null) {
    loadRecord(table, id);
  } else {
    useView.setState({ pending: { table, id } });
  }
}

/** Show an error, as the message of `key` if given. */
export function reportError(
  error: unknown,
  key?: "header.importError" | "header.exportError",
): void {
  const message = describeError(error, i18n.t);
  toast.error(key ? i18n.t(key, { message }) : message);
}

/** Report an import, and load a single imported annotation into the form, larger imports stay in the library. */
export function showImported({ annotations, documents, imported, conflicts }: ImportResult): void {
  toast.success(i18n.t("header.importSuccess", { annotations, documents }));

  if (conflicts.length > 0) {
    toast.warning(i18n.t("header.importConflicts", { names: conflicts.join(", ") }));
  }

  if (imported.length === 1) {
    useView.setState({ tab: "annotations" });
    editRecord("annotations", imported[0]);
  }
}
