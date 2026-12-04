import { ChevronDown, PencilLine } from "lucide-react";
import { type ReactNode, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AddButtons, GRADE_TONES, GradePicker, useChoiceOptions } from "@/components/choices";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { FormField } from "@/components/FormField";
import { DocumentIcon, PassageList } from "@/components/PassageCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LocationEditor, useLocationDraft } from "@/components/LocationEditor";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VIEWERS } from "@/components/viewers/types";
import { ViewerLoading } from "@/components/viewers/ViewerLoading";
import { clearSelection, type ViewerSelection } from "@/lib/selection";
import { useDocuments, useStoredFile } from "@/lib/store";
import { type Document, type Passage, PASSAGE_GRADES, type PassageGrade } from "@/lib/schema";
import { addPassage } from "@/lib/annotation";
import { locationDraft, type LocationType, withLocation } from "@/lib/location";
import { type ViewerKind, viewerKind } from "@/lib/viewer";

/** Location type that each viewer records, the default of manual entries, null if it cannot select. */
const VIEWER_LOCATION_TYPES: Record<ViewerKind, LocationType | null> = {
  pdf: "page",
  html: "heading",
  text: "line",
  image: null,
  other: null,
};

/** The document of the last passage, else the only document, else none so that the user chooses. */
function initialChoice(
  passages: readonly Passage[],
  documents: Record<string, Document>,
): string | undefined {
  const last = passages.at(-1);

  if (last && Object.hasOwn(documents, last.documentId)) {
    return last.documentId;
  }

  const ids = Object.keys(documents);

  return ids.length === 1 ? ids[0] : undefined;
}

function Message({ children }: { children: ReactNode }) {
  return <p className="py-12 text-center text-sm text-muted-foreground">{children}</p>;
}

interface PassageDialogProps {
  passages: readonly Passage[];
  /** Existing passage to show in its document. */
  focus?: Passage;
  onChange: (passages: Passage[]) => void;
  onClose: () => void;
}

/**
 * Document viewer for adding passages by selecting content, with manual entry as fallback.
 * The passages of the shown document are highlighted and listed for editing.
 */
export function PassageDialog({
  passages,
  focus: initialFocus,
  onChange,
  onClose,
}: PassageDialogProps) {
  const { t } = useTranslation();
  const documents = useDocuments();
  const [documentId, setDocumentId] = useState(() =>
    initialFocus ? initialFocus.documentId : initialChoice(passages, documents),
  );
  const [focus, setFocus] = useState(initialFocus);
  const [selection, setSelection] = useState<ViewerSelection | null>(null);
  // Kept here, so that switching documents does not drop the text typed by hand.
  const [manualText, setManualText] = useState("");
  const gradeOptions = useChoiceOptions(PASSAGE_GRADES, "passageGrades");
  const doc = documentId === undefined ? undefined : documents[documentId];
  const file = useStoredFile(doc?.file);
  const kind = doc?.file ? viewerKind(doc.file.name) : "other";
  const Viewer = VIEWERS[kind];
  const locationType = VIEWER_LOCATION_TYPES[kind];
  const shown = passages.flatMap((p, i) => (p.documentId === documentId ? [i] : []));
  const highlighted = shown.map((i) => passages[i]);
  // Translated outside of the markup, where the compiler would cache the viewer together with the selection.
  const listTitle = t("passages.listDocument", { count: shown.length });

  const add = (passage: Omit<Passage, "documentId">) => {
    if (documentId === undefined) {
      return;
    }

    // Omitted rather than undefined, as stored records have no undefined fields.
    const result = addPassage(passages, withLocation({ ...passage, documentId }, passage.location));
    onChange(result.passages);
    toast.success(t(result.added ? "passages.added" : "passages.updated"));
  };

  const addSelection = (grade: PassageGrade) => {
    if (selection) {
      add({ ...selection, grade });
    }

    clearSelection();
    setSelection(null);
  };

  const choose = (id: string) => {
    setSelection(null);
    setFocus(undefined);
    setDocumentId(id);
  };

  const viewer =
    documentId === undefined ? (
      <Message>{t("passages.choosePrompt")}</Message>
    ) : !doc ? (
      <Message>{t("passages.deletedDocument")}</Message>
    ) : !doc.file ? (
      <Message>{t("passages.noFileDescription")}</Message>
    ) : file === undefined ? (
      <ViewerLoading />
    ) : file ? (
      <ErrorBoundary key={doc.file.sha256} fallback={<Message>{t("viewer.error")}</Message>}>
        <Suspense fallback={<ViewerLoading />}>
          <Viewer
            file={file}
            name={doc.file.name}
            passages={highlighted}
            focus={focus?.documentId === documentId ? focus : undefined}
            onSelect={setSelection}
          />
        </Suspense>
      </ErrorBoundary>
    ) : (
      <Message>{t("viewer.notFound")}</Message>
    );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="flex h-[min(92vh,64rem)] flex-col gap-4 sm:max-w-[min(72rem,calc(100%-2rem))]"
      >
        <DialogHeader>
          <DialogTitle>{t("passages.dialogTitle")}</DialogTitle>
          <DialogDescription>{t("passages.dialogDescription")}</DialogDescription>
        </DialogHeader>

        <DocumentPicker
          documents={documents}
          passages={passages}
          value={documentId}
          onChange={choose}
        />

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_26rem] lg:overflow-visible">
          <div className="flex min-h-[40vh] flex-col gap-2 lg:min-h-48">
            {file && locationType && (
              <div className="flex flex-wrap items-center gap-2">
                <AddButtons
                  options={gradeOptions}
                  disabled={!selection}
                  onAdd={addSelection}
                  tones={GRADE_TONES}
                />
                <span className="text-sm text-muted-foreground">{t("passages.selectHint")}</span>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-auto rounded-2xl border bg-muted/30 p-4">
              {viewer}
            </div>
          </div>
          {documentId !== undefined && (
            <section className="space-y-2 lg:overflow-auto">
              {doc && (
                <ManualEntry
                  key={documentId}
                  defaultOpen={locationType === null}
                  locationType={locationType}
                  text={manualText}
                  onTextChange={setManualText}
                  onAdd={add}
                />
              )}
              <h3 className="text-sm font-medium">{listTitle}</h3>
              <PassageList
                passages={passages}
                shown={shown}
                onChange={onChange}
                // A new object scrolls to the passage again after the user scrolled away.
                onShow={(passage) => setFocus({ ...passage })}
              />
            </section>
          )}
        </div>

        <DialogFooter>
          <Button onClick={onClose}>{t("common.done")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DocumentItem {
  id: string;
  document: Document;
}

/** Searchable choice of a document, with the passage count of each. */
function DocumentPicker({
  documents,
  passages,
  value,
  onChange,
}: {
  documents: Record<string, Document>;
  passages: readonly Passage[];
  value: string | undefined;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  const items: DocumentItem[] = Object.entries(documents)
    .map(([id, document]) => ({ id, document }))
    .toSorted((a, b) => a.document.name.localeCompare(b.document.name));
  const counts = Map.groupBy(passages, (p) => p.documentId);

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="passage-document">{t("passages.document")}</Label>
      <Combobox
        items={items}
        value={items.find((item) => item.id === value) ?? null}
        onValueChange={(item) => {
          if (item) onChange(item.id);
        }}
        itemToStringLabel={(item) => item.document.name}
        isItemEqualToValue={(item, other) => item.id === other.id}
        defaultOpen={value === undefined}
        autoHighlight
      >
        <ComboboxInput
          id="passage-document"
          placeholder={t("passages.searchDocuments")}
          className="min-w-0 flex-1 sm:max-w-md"
        />
        <ComboboxContent>
          <ComboboxEmpty>{t("passages.noMatch")}</ComboboxEmpty>
          <ComboboxList>
            {(item: DocumentItem) => {
              const count = counts.get(item.id)?.length;

              return (
                <ComboboxItem key={item.id} value={item}>
                  <DocumentIcon document={item.document} className="text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{item.document.name}</span>
                  {count !== undefined && <Badge variant="secondary">{count}</Badge>}
                </ComboboxItem>
              );
            }}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

function ManualEntry({
  defaultOpen,
  locationType,
  text,
  onTextChange,
  onAdd,
}: {
  defaultOpen: boolean;
  locationType: LocationType | null;
  text: string;
  onTextChange: (text: string) => void;
  onAdd: (passage: Omit<Passage, "documentId">) => void;
}) {
  const { t } = useTranslation();
  const [grade, setGrade] = useState<PassageGrade | null>(null);
  const location = useLocationDraft(locationDraft(undefined, locationType));

  const submit = () => {
    const checked = location.check();

    if (!checked?.ok) {
      return;
    }

    if (!grade || !text.trim()) {
      toast.error(t("passages.manualIncomplete"));
      return;
    }

    onAdd({ text: text.trim(), location: checked.location, grade });
    onTextChange("");
    setGrade(null);
    location.reset(locationDraft(undefined, location.draft.type));
  };

  return (
    <Collapsible defaultOpen={defaultOpen} className="rounded-2xl border p-3">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 text-left text-sm font-medium">
        <PencilLine className="size-4" />
        {t("passages.manualTitle")}
        <ChevronDown className="ml-auto size-4 transition-transform group-data-panel-open:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 pt-3">
        <p className="text-sm text-muted-foreground">{t("passages.manualDescription")}</p>
        <FormField id="manual-text" label={t("passages.manualText")}>
          {(control) => (
            <Textarea
              {...control}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              placeholder={t("passages.manualTextPlaceholder")}
              rows={3}
              className="max-h-40"
            />
          )}
        </FormField>
        <FormField id="manual-location" label={t("location.label")}>
          {({ id }) => (
            <LocationEditor
              id={id}
              draft={location.draft}
              onChange={location.setDraft}
              error={location.error}
              onSubmit={submit}
            />
          )}
        </FormField>
        <FormField id="manual-grade" label={t("passages.grade")}>
          {(control) => (
            <GradePicker
              {...control}
              value={grade}
              onChange={setGrade}
              className="w-full *:flex-1"
            />
          )}
        </FormField>
        <Button disabled={!text.trim() || !grade} onClick={submit} className="w-full">
          {t("passages.manualAdd")}
        </Button>
      </CollapsibleContent>
    </Collapsible>
  );
}
