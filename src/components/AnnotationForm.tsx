import {
  Lightbulb,
  Plus,
  Search,
  StickyNote,
  Tags,
  Library,
  CircleQuestionMark,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ChoiceCards, useChoiceOptions } from "@/components/choices";
import { FieldError } from "@/components/FieldError";
import { OriginBadge } from "@/components/OriginBadge";
import { PassageList } from "@/components/PassageCard";
import { PassageDialog } from "@/components/PassageDialog";
import { ResponseEditor } from "@/components/ResponseEditor";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { annotationDraft, annotationHints, draftContent } from "@/lib/annotation";
import { fieldError, fieldErrors, type FieldIssue } from "@/lib/errors";
import { saveAnnotation, useDocuments } from "@/lib/store";
import { reportError, scrollToTabs, useEditor } from "@/lib/view";
import {
  ANSWERABILITIES,
  annotationContentSchema,
  type Passage,
  QUESTION_TYPES,
} from "@/lib/schema";

/** Form of the annotation loaded into the view, a new one if none is, whose unsaved changes are kept in the view. */
export function AnnotationForm() {
  const { t } = useTranslation();
  const documents = useDocuments();
  const { id, draft: formData, change: update, close } = useEditor("annotations", annotationDraft);
  const [viewer, setViewer] = useState<{ focus?: Passage } | null>(null);
  const [errors, setErrors] = useState<FieldIssue[]>([]);
  const questionTypeOptions = useChoiceOptions(QUESTION_TYPES, "questionTypes");
  const answerabilityOptions = useChoiceOptions(ANSWERABILITIES, "answerabilities");

  const passageError = (index: number) => fieldError(errors, "passages", index);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = annotationContentSchema.safeParse(draftContent(formData), { reportInput: true });
    const messages = [
      ...fieldErrors(result.error?.issues ?? [], t),
      ...formData.passages.flatMap((passage, i) =>
        Object.hasOwn(documents, passage.documentId)
          ? []
          : [{ path: ["passages", i, "documentId"], text: t("issues.documentMissing") }],
      ),
    ];

    setErrors(messages);

    if (messages.length > 0 || !result.success) {
      toast.error(t("form.validationError"));
      return;
    }

    saveAnnotation(result.data, id ?? undefined).then(
      () => {
        if (id === null) {
          toast.success(t("annotationManager.createSuccess"));
          scrollToTabs();
        } else {
          toast.success(t("annotationManager.updateSuccess"));
        }

        close();
      },
      (error: unknown) => reportError(error),
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {id === null ? t("annotationManager.titleNew") : t("annotationManager.titleEdit")}
        </CardTitle>
        <CardAction>
          <OriginBadge origin={formData.origin} />
        </CardAction>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="space-y-2">
            <Label htmlFor="query" className="flex items-center gap-2">
              <Search className="size-4" />
              {t("annotationManager.query")} *
            </Label>
            <p className="text-sm text-muted-foreground">
              {t("annotationManager.queryDescription")}
            </p>
            <Textarea
              id="query"
              value={formData.query}
              onChange={(e) => update({ query: e.target.value })}
              placeholder={t("annotationManager.queryPlaceholder")}
              rows={2}
              aria-invalid={!!fieldError(errors, "query")}
            />
            <FieldError message={fieldError(errors, "query")} />
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Tags className="size-4" />
              {t("annotationManager.questionType")} *
            </Label>
            <p className="text-sm text-muted-foreground">
              {t("annotationManager.questionTypeDescription")}
            </p>
            <ChoiceCards
              id="question-type"
              options={questionTypeOptions}
              value={formData.questionType}
              onChange={(questionType) => update({ questionType })}
              className="sm:grid-cols-2"
              italic
            />
            <FieldError message={fieldError(errors, "questionType")} />
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <CircleQuestionMark className="size-4" />
              {t("annotationManager.answerability")} *
            </Label>
            <ChoiceCards
              id="answerability"
              options={answerabilityOptions}
              value={formData.answerability}
              onChange={(answerability) => update({ answerability })}
              className="sm:grid-cols-3"
            />
            <FieldError message={fieldError(errors, "answerability")} />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-2">
                <Library className="size-4" />
                {t("passages.label")}
              </Label>
              <Button type="button" variant="outline" size="sm" onClick={() => setViewer({})}>
                <Plus />
                {t("passages.add")}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              {Object.keys(documents).length > 0
                ? t("passages.description")
                : t("passages.noDocuments")}
            </p>
            <PassageList
              passages={formData.passages}
              onChange={(passages) => update({ passages })}
              onShow={(focus) => setViewer({ focus })}
              errorOf={passageError}
            />
            {annotationHints(formData).map((hint) => (
              <Alert key={hint}>
                <Lightbulb />
                <AlertDescription>{t(`hints.${hint}`)}</AlertDescription>
              </Alert>
            ))}
          </div>

          <ResponseEditor
            response={formData.response}
            keyFacts={formData.keyFacts}
            onChange={update}
            errors={errors}
          />

          <div className="space-y-2">
            <Label htmlFor="annotation-notes" className="flex items-center gap-2">
              <StickyNote className="size-4" />
              {t("annotationManager.notes")}
            </Label>
            <p className="text-sm text-muted-foreground">
              {t("annotationManager.notesDescription")}
            </p>
            <Textarea
              id="annotation-notes"
              value={formData.notes ?? ""}
              onChange={(e) => update({ notes: e.target.value })}
              placeholder={t("annotationManager.notesPlaceholder")}
              rows={2}
            />
          </div>

          <div className="flex gap-3">
            <Button type="submit">{id === null ? t("common.add") : t("common.update")}</Button>
            {id !== null && (
              <Button type="button" variant="outline" onClick={close}>
                {t("common.cancel")}
              </Button>
            )}
          </div>
        </form>
      </CardContent>

      {viewer && (
        <PassageDialog
          passages={formData.passages}
          focus={viewer.focus}
          onChange={(passages) => update({ passages })}
          onClose={() => setViewer(null)}
        />
      )}
    </Card>
  );
}
