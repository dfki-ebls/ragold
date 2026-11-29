import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AnnotationForm } from "@/components/AnnotationForm";
import { EmptyState } from "@/components/EmptyState";
import { Library } from "@/components/Library";
import { ListItem } from "@/components/ListItem";
import { OriginBadge } from "@/components/OriginBadge";
import { PassageList } from "@/components/PassageCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Annotation, PASSAGE_GRADES } from "@/lib/schema";
import { deleteAnnotation, useAnnotations } from "@/lib/store";
import { useConfirmAction } from "@/lib/useConfirmAction";
import { formatTimestamp } from "@/lib/utils";
import { editRecord, reportError, useView } from "@/lib/view";

function DetailSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

function AnnotationItem({
  annotation,
  onEdit,
  onDelete,
  deleteConfirm,
}: {
  annotation: Annotation;
  onEdit: () => void;
  onDelete: () => void;
  deleteConfirm: boolean;
}) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const counts = PASSAGE_GRADES.map((grade) => ({
    grade,
    count: annotation.passages.filter((p) => p.grade === grade).length,
  })).filter(({ count }) => count > 0);

  const handleCopy = () => {
    navigator.clipboard
      .writeText(JSON.stringify(annotation, null, 2))
      .then(() => toast.success(t("annotationManager.copySuccess")))
      .catch(() => toast.error(t("annotationManager.copyError")));
  };

  const details = isExpanded ? (
    <div className="space-y-4">
      {annotation.passages.length > 0 && (
        <DetailSection label={t("passages.label")}>
          <PassageList passages={annotation.passages} />
        </DetailSection>
      )}
      <DetailSection label={t("response.label")}>
        <p className="text-sm whitespace-pre-wrap">{annotation.response}</p>
      </DetailSection>
      {annotation.keyFacts.length > 0 && (
        <DetailSection label={t("response.keyFacts")}>
          <ul className="space-y-1">
            {annotation.keyFacts.map((fact) => (
              <li key={fact.text} className="flex items-start gap-2 text-sm">
                <Badge variant={fact.importance === "must" ? "default" : "secondary"}>
                  {t(`keyFactImportances.${fact.importance}.label`)}
                </Badge>
                <span>{fact.text}</span>
              </li>
            ))}
          </ul>
        </DetailSection>
      )}
      {annotation.notes && (
        <DetailSection label={t("annotationManager.notes")}>
          <p className="text-sm whitespace-pre-wrap">{annotation.notes}</p>
        </DetailSection>
      )}
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
        <span>
          {t("annotationManager.created")}: {formatTimestamp(annotation.createdAt)}
        </span>
        <span>
          {t("annotationManager.updated")}: {formatTimestamp(annotation.updatedAt)}
        </span>
      </div>
    </div>
  ) : undefined;

  return (
    <ListItem
      onEdit={onEdit}
      onDelete={onDelete}
      onCopy={handleCopy}
      deleteConfirm={deleteConfirm}
      footer={details}
    >
      <div className="flex-1 min-w-0">
        <div className={isExpanded ? "font-medium" : "font-medium line-clamp-2"}>
          {annotation.query}
        </div>
        <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground flex-wrap">
          <Badge variant="secondary">{t(`questionTypes.${annotation.questionType}.label`)}</Badge>
          <Badge variant="outline">{t(`answerabilities.${annotation.answerability}.label`)}</Badge>
          {counts.map(({ grade, count }) => (
            <Badge key={grade} variant={grade === "misleading" ? "destructive" : "outline"}>
              {count} {t(`passageGrades.${grade}.label`)}
            </Badge>
          ))}
          <OriginBadge origin={annotation.origin} />
          <span className="text-xs">
            {t("common.lastEdited", { date: formatTimestamp(annotation.updatedAt) })}
          </span>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsExpanded(!isExpanded)}
          className="h-auto p-0 mt-2 text-muted-foreground hover:text-foreground"
        >
          {isExpanded ? <ChevronUp /> : <ChevronDown />}
          {isExpanded ? t("annotationManager.hideDetails") : t("annotationManager.showDetails")}
        </Button>
      </div>
    </ListItem>
  );
}

export function AnnotationManager() {
  const { t } = useTranslation();
  const annotations = useAnnotations();
  const { isConfirming, confirm } = useConfirmAction();
  const editingId = useView((s) => s.editing.annotations.id);
  const entries = Object.entries(annotations);

  const handleDelete = (id: string) => {
    confirm(id, () => {
      deleteAnnotation(id).then(
        () => toast.success(t("annotationManager.deleteSuccess")),
        (error: unknown) => reportError(error),
      );
    });
  };

  return (
    <div className="space-y-6">
      <AnnotationForm key={editingId} />
      <Library
        title={t("annotationManager.library", { count: entries.length })}
        items={entries}
        getKey={([id]) => id}
        searchTexts={([, annotation]) => [annotation.query, annotation.response, annotation.notes]}
        estimateSize={110}
        empty={
          <EmptyState
            message={t("annotationManager.empty")}
            hint={t("annotationManager.emptyHint")}
          />
        }
      >
        {([id, annotation]) => (
          <AnnotationItem
            annotation={annotation}
            onEdit={() => editRecord("annotations", id)}
            onDelete={() => handleDelete(id)}
            deleteConfirm={isConfirming(id)}
          />
        )}
      </Library>
    </div>
  );
}
