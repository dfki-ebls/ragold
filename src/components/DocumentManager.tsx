import { FileText, Link, PenLine, StickyNote, Upload } from "lucide-react";
import { type FormEvent, useRef, useState, useTransition } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FormField } from "@/components/FormField";
import { Library } from "@/components/Library";
import { ListItem } from "@/components/ListItem";
import { OriginBadge } from "@/components/OriginBadge";
import { DocumentIcon } from "@/components/PassageCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { fieldError, fieldErrors, type FieldIssue } from "@/lib/errors";
import {
  type Annotation,
  type Document,
  documentContentSchema,
  MAX_FILE_SIZE_MB,
} from "@/lib/schema";
import { addFiles, getFile, saveDocument, useAnnotations, useDocuments } from "@/lib/store";
import { carriesFiles, downloadBlob, optionalText } from "@/lib/utils";
import {
  type DocumentDraft,
  editRecord,
  removeRecord,
  reportError,
  scrollToTabs,
  useEditor,
  useView,
} from "@/lib/view";
import { cn } from "cn";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface Usage {
  annotations: number;
  passages: number;
}

/** Number of annotations and passages that refer to each document, absent for unused ones. */
function documentUsage(annotations: Record<string, Annotation>): Map<string, Usage> {
  const usage = new Map<string, Usage>();

  for (const { passages } of Object.values(annotations)) {
    const seen = new Set<string>();

    for (const { documentId } of passages) {
      const entry = usage.get(documentId) ?? { annotations: 0, passages: 0 };
      entry.passages++;

      if (!seen.has(documentId)) {
        entry.annotations++;
        seen.add(documentId);
      }

      usage.set(documentId, entry);
    }
  }

  return usage;
}

function documentDraft(document: Document | undefined): DocumentDraft {
  return { name: document?.name ?? "", url: document?.url ?? "", notes: document?.notes ?? "" };
}

/** Fields of a document with name, link, and notes, as edited and as added without file. */
function DocumentFieldsEditor({
  id,
  fields,
  errors,
  onChange,
}: {
  id: string;
  fields: DocumentDraft;
  errors: readonly FieldIssue[];
  onChange: (changes: Partial<DocumentDraft>) => void;
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id={`${id}-name`}
          label={t("documentManager.name")}
          icon={PenLine}
          required
          error={fieldError(errors, "name")}
        >
          {(control) => (
            <Input
              {...control}
              value={fields.name}
              onChange={(e) => onChange({ name: e.target.value })}
              placeholder={t("documentManager.namePlaceholder")}
            />
          )}
        </FormField>
        <FormField
          id={`${id}-url`}
          label={t("documentManager.url")}
          icon={Link}
          error={fieldError(errors, "url")}
        >
          {(control) => (
            <Input
              {...control}
              type="url"
              value={fields.url}
              onChange={(e) => onChange({ url: e.target.value })}
              placeholder="https://"
            />
          )}
        </FormField>
      </div>
      <FormField id={`${id}-notes`} label={t("documentManager.notes")} icon={StickyNote}>
        {(control) => (
          <Textarea
            {...control}
            value={fields.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
            placeholder={t("documentManager.notesPlaceholder")}
            rows={3}
          />
        )}
      </FormField>
    </>
  );
}

function DropZone({
  multiple,
  hint,
  busy,
  onFiles,
}: {
  multiple?: boolean;
  hint: string;
  /** Whether the files are being processed, which pauses the zone. */
  busy: boolean;
  onFiles: (files: File[]) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          if (carriesFiles(e.dataTransfer)) {
            e.preventDefault();
            setIsDragging(true);
          }
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          onFiles(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "flex min-w-0 w-full max-w-full flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-8 text-center transition-colors cursor-pointer *:pointer-events-none",
          isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
          busy && "cursor-not-allowed opacity-50",
        )}
      >
        {busy ? (
          <Spinner className="size-8 text-muted-foreground" />
        ) : (
          <Upload className="size-8 text-muted-foreground" />
        )}
        <span className="max-w-full text-sm font-medium wrap-break-word">
          {t(busy ? "documentManager.uploading" : "documentManager.dropzoneLabel")}
        </span>
        <span className="max-w-full text-xs text-muted-foreground wrap-break-word">{hint}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
        disabled={busy}
      />
    </>
  );
}

/**
 * Document loaded into the view, a new reference while none is, with the errors of its fields and its submit.
 * A document deleted elsewhere is saved again.
 */
function useDocumentEditor() {
  const { t } = useTranslation();
  const editor = useEditor("documents", documentDraft);
  const [errors, setErrors] = useState<FieldIssue[]>([]);
  const [saving, startSaving] = useTransition();
  const { id, draft } = editor;

  const submit = (event: FormEvent) => {
    event.preventDefault();

    if (saving) {
      return;
    }

    const result = documentContentSchema.safeParse(
      { name: draft.name, url: optionalText(draft.url), notes: optionalText(draft.notes) },
      { reportInput: true },
    );
    setErrors(fieldErrors(result.error?.issues ?? [], t));

    if (!result.success) {
      return;
    }

    startSaving(async () => {
      try {
        await saveDocument(result.data, id ?? undefined, draft.file);
        toast.success(t(id === null ? "documentManager.created" : "documentManager.saved"));
        editor.close();
      } catch (error) {
        reportError(error);
      }
    });
  };

  return { ...editor, errors, saving, submit };
}

/** Upload of files as new documents, or a new reference without file. */
function NewDocumentForm() {
  const { t } = useTranslation();
  const { draft, change, errors, saving, submit } = useDocumentEditor();
  const [uploading, startUpload] = useTransition();

  const upload = (files: File[]) => {
    if (files.length === 0) {
      return;
    }

    startUpload(async () => {
      try {
        const results = await addFiles(files);
        let added = 0;

        for (const [i, { existing }] of results.entries()) {
          if (existing === undefined) {
            added++;
          } else {
            toast.info(t("documentManager.duplicate", { name: files[i].name, existing }));
          }
        }

        if (added > 0) {
          toast.success(t("documentManager.uploadSuccess", { count: added }));
          scrollToTabs();
        }
      } catch (error) {
        reportError(error);
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("documentManager.titleNew")}</CardTitle>
      </CardHeader>
      <CardContent className="w-full space-y-4">
        <DropZone
          multiple
          hint={t("documentManager.dropzoneHint", { max: MAX_FILE_SIZE_MB })}
          busy={uploading}
          onFiles={upload}
        />
        <form onSubmit={submit} noValidate className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("documentManager.referenceDescription")}
          </p>
          <DocumentFieldsEditor id="reference" fields={draft} errors={errors} onChange={change} />
          <Button type="submit" variant="outline" disabled={saving}>
            {t("documentManager.addReference")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

/** Fields of the document loaded into the view, and a file to attach if it has none. */
function EditDocumentForm() {
  const { t } = useTranslation();
  const { record, draft, change, cancel, errors, saving, submit } = useDocumentEditor();
  const fileName = record?.file?.name ?? draft.file?.name;

  const attach = (files: File[]) => {
    if (files.length === 1) {
      change({ file: files[0] });
    } else if (files.length > 1) {
      toast.error(t("documentManager.singleFile"));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("documentManager.titleEdit")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} noValidate className="w-full space-y-4">
          <DocumentFieldsEditor id="document" fields={draft} errors={errors} onChange={change} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <FileText className="size-4 text-muted-foreground" />
            <span className="min-w-0 truncate">{fileName ?? t("documentManager.noFile")}</span>
          </div>
          {record?.file === undefined && (
            <DropZone
              hint={t("documentManager.dropzoneHintAttach")}
              busy={saving}
              onFiles={attach}
            />
          )}
          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              {t("common.save")}
            </Button>
            <Button type="button" variant="outline" onClick={cancel}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function DocumentManager() {
  const { t } = useTranslation();
  const documents = useDocuments();
  const annotations = useAnnotations();
  const editingId = useView((s) => s.editing.documents.id);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const usage = documentUsage(annotations);

  const handleDownload = async (sha256: string, name: string) => {
    const blob = await getFile(sha256).catch(() => undefined);

    if (blob) {
      downloadBlob(blob, name);
    } else {
      toast.error(t("documentManager.downloadError"));
    }
  };

  return (
    <div className="space-y-6">
      {editingId === null ? <NewDocumentForm /> : <EditDocumentForm key={editingId} />}

      <Library
        title={t("documentManager.library", { count: Object.keys(documents).length })}
        records={documents}
        searchTexts={(doc) => [doc.name, doc.file?.name, doc.url, doc.notes]}
        estimateSize={72}
        empty={
          <EmptyState message={t("documentManager.empty")} hint={t("documentManager.emptyHint")} />
        }
      >
        {(id, doc) => {
          const { file } = doc;
          const used = usage.get(id);

          return (
            <ListItem
              onEdit={() => editRecord("documents", id)}
              onDelete={() => setPendingDeleteId(id)}
              onDownload={file ? () => void handleDownload(file.sha256, file.name) : undefined}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <DocumentIcon document={doc} className="size-5 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{doc.name}</span>
                    <OriginBadge origin={doc.origin} />
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {file ? (
                      <>
                        {formatFileSize(file.size)} ·{" "}
                        <span title={t("documentManager.fingerprintHint")} className="font-mono">
                          {t("documentManager.fingerprint", { hash: file.sha256.slice(0, 12) })}
                        </span>
                      </>
                    ) : (
                      t("documentManager.noFile")
                    )}
                    {used && <> · {t("documentManager.usage", { count: used.passages })}</>}
                    <> · {t("common.lastEdited", { date: doc.updatedAt })}</>
                  </div>
                  {doc.url && (
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate text-xs text-primary hover:underline"
                    >
                      {doc.url}
                    </a>
                  )}
                  {doc.notes && (
                    <div className="text-xs text-muted-foreground truncate">{doc.notes}</div>
                  )}
                </div>
              </div>
            </ListItem>
          );
        }}
      </Library>
      <ConfirmDialog
        target={pendingDeleteId}
        title={t("documentManager.deleteTitle")}
        description={(id) => {
          const name = documents[id]?.name ?? "";
          const used = usage.get(id);

          return used
            ? t("documentManager.deleteUsed", {
                name,
                passages: t("quantity.passage", { count: used.passages }),
                annotations: t("quantity.annotation", { count: used.annotations }),
              })
            : t("documentManager.deleteUnused", { name });
        }}
        action={t("common.delete")}
        onConfirm={(id) => removeRecord("documents", id)}
        onClose={() => setPendingDeleteId(null)}
      />
    </div>
  );
}
