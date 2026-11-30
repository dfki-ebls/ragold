import { FileText, Link, PenLine, StickyNote, Upload } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { FieldError } from "@/components/FieldError";
import { Library } from "@/components/Library";
import { ListItem } from "@/components/ListItem";
import { OriginBadge } from "@/components/OriginBadge";
import { DocumentIcon } from "@/components/PassageCard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fieldError, fieldErrors, type FieldIssue } from "@/lib/errors";
import {
  type Annotation,
  type Document,
  documentContentSchema,
  MAX_FILE_SIZE_MB,
} from "@/lib/schema";
import {
  addFiles,
  deleteDocument,
  getFile,
  saveDocument,
  useAnnotations,
  useDocuments,
} from "@/lib/store";
import { downloadBlob, formatTimestamp, optionalText } from "@/lib/utils";
import {
  type DocumentDraft,
  editRecord,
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

const UNUSED: Usage = { annotations: 0, passages: 0 };

/** Number of annotations and passages that refer to each document. */
function documentUsage(annotations: Record<string, Annotation>): Map<string, Usage> {
  const usage = new Map<string, Usage>();

  for (const { passages } of Object.values(annotations)) {
    const ids = passages.map((p) => p.documentId);

    for (const id of new Set(ids)) {
      usage.set(id, {
        annotations: (usage.get(id)?.annotations ?? 0) + 1,
        passages: (usage.get(id)?.passages ?? 0) + ids.filter((other) => other === id).length,
      });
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
        <div className="space-y-2">
          <Label htmlFor={`${id}-name`} className="flex items-center gap-2">
            <PenLine className="w-4 h-4" />
            {t("documentManager.name")} *
          </Label>
          <Input
            id={`${id}-name`}
            value={fields.name}
            onChange={(e) => onChange({ name: e.target.value })}
            aria-invalid={!!fieldError(errors, "name")}
          />
          <FieldError message={fieldError(errors, "name")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-url`} className="flex items-center gap-2">
            <Link className="w-4 h-4" />
            {t("documentManager.url")}
          </Label>
          <Input
            id={`${id}-url`}
            type="url"
            value={fields.url}
            onChange={(e) => onChange({ url: e.target.value })}
            placeholder="https://"
            aria-invalid={!!fieldError(errors, "url")}
          />
          <FieldError message={fieldError(errors, "url")} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-notes`} className="flex items-center gap-2">
          <StickyNote className="w-4 h-4" />
          {t("documentManager.notes")}
        </Label>
        <Textarea
          id={`${id}-notes`}
          value={fields.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder={t("documentManager.notesPlaceholder")}
          rows={3}
        />
      </div>
    </>
  );
}

function DropZone({
  multiple,
  hint,
  disabled,
  onFiles,
}: {
  multiple?: boolean;
  hint: string;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          onFiles(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "flex min-w-0 w-full max-w-full flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-8 text-center transition-colors cursor-pointer",
          isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <Upload className="w-8 h-8 text-muted-foreground" />
        <span className="max-w-full text-sm font-medium wrap-break-word">
          {t("documentManager.dropzoneLabel")}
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
        disabled={disabled}
      />
    </>
  );
}

/**
 * Document loaded into the view, a new reference while none is, with the errors of its fields and its save.
 * A document deleted elsewhere is saved again.
 */
function useDocumentEditor() {
  const { t } = useTranslation();
  const editor = useEditor("documents", documentDraft);
  const [errors, setErrors] = useState<FieldIssue[]>([]);
  const [saving, startSaving] = useTransition();
  const { id, draft } = editor;

  const save = () => {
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

  return { ...editor, errors, saving, save };
}

/** Upload of files as new documents, or a new reference without file. */
function NewDocumentForm() {
  const { t } = useTranslation();
  const { draft, change, errors, saving, save } = useDocumentEditor();
  const [uploading, startUpload] = useTransition();

  const upload = (files: File[]) => {
    if (files.length === 0) {
      return;
    }

    startUpload(async () => {
      try {
        const results = await addFiles(files);
        const duplicates = results.flatMap(({ existing }, i) =>
          existing === undefined
            ? []
            : [t("documentManager.duplicate", { name: files[i].name, existing })],
        );
        const added = results.length - duplicates.length;

        if (duplicates.length > 0) {
          toast.info(duplicates.join("\n"));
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
          disabled={uploading}
          onFiles={upload}
        />
        <p className="text-sm text-muted-foreground">{t("documentManager.referenceDescription")}</p>
        <DocumentFieldsEditor id="reference" fields={draft} errors={errors} onChange={change} />
        <Button variant="outline" onClick={save} disabled={saving}>
          {t("documentManager.addReference")}
        </Button>
      </CardContent>
    </Card>
  );
}

/** Fields of the document loaded into the view, and a file to attach if it has none. */
function EditDocumentForm() {
  const { t } = useTranslation();
  const { record, draft, change, close, errors, saving, save } = useDocumentEditor();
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
      <CardContent className="w-full space-y-4">
        <DocumentFieldsEditor id="document" fields={draft} errors={errors} onChange={change} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <FileText className="size-4 text-muted-foreground" />
          <span className="min-w-0 truncate">{fileName ?? t("documentManager.noFile")}</span>
        </div>
        {record?.file === undefined && (
          <DropZone
            hint={t("documentManager.dropzoneHintAttach")}
            disabled={saving}
            onFiles={attach}
          />
        )}
        <div className="flex gap-3">
          <Button onClick={save} disabled={saving}>
            {t("common.save")}
          </Button>
          <Button variant="outline" onClick={close}>
            {t("common.cancel")}
          </Button>
        </div>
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
  const usageOf = (id: string) => usage.get(id) ?? UNUSED;
  const documentList = Object.entries(documents);

  const removeDocument = (id: string) => {
    deleteDocument(id).then(
      () => toast.success(t("documentManager.deleteSuccess")),
      (error: unknown) => reportError(error),
    );
  };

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
        title={t("documentManager.library", { count: documentList.length })}
        items={documentList}
        getKey={([id]) => id}
        searchTexts={([, doc]) => [doc.name, doc.file?.name]}
        estimateSize={72}
        empty={
          <EmptyState message={t("documentManager.empty")} hint={t("documentManager.emptyHint")} />
        }
      >
        {([id, doc]) => {
          const { file } = doc;

          return (
            <ListItem
              onEdit={() => editRecord("documents", id)}
              onDelete={() => setPendingDeleteId(id)}
              onDownload={file ? () => void handleDownload(file.sha256, file.name) : undefined}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <DocumentIcon document={doc} className="w-5 h-5 text-muted-foreground shrink-0" />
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
                    {usage.has(id) && (
                      <> · {t("documentManager.usage", { count: usageOf(id).passages })}</>
                    )}
                    <> · {t("common.lastEdited", { date: formatTimestamp(doc.updatedAt) })}</>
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
      <AlertDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("documentManager.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDeleteId &&
                t(
                  usage.has(pendingDeleteId)
                    ? "documentManager.deleteUsed"
                    : "documentManager.deleteUnused",
                  {
                    name: documents[pendingDeleteId]?.name ?? "",
                    ...usageOf(pendingDeleteId),
                  },
                )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingDeleteId) removeDocument(pendingDeleteId);
                setPendingDeleteId(null);
              }}
            >
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
