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
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ChoiceCards, useChoiceOptions } from "@/components/choices";
import { FormField } from "@/components/FormField";
import { OriginBadge } from "@/components/OriginBadge";
import { PassageList } from "@/components/PassageCard";
import { PassageDialog } from "@/components/PassageDialog";
import { ResponseEditor } from "@/components/ResponseEditor";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  type AnnotationDraft,
  annotationDraft,
  annotationHints,
  draftContent,
} from "@/lib/annotation";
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
  const {
    id,
    record,
    draft: formData,
    change,
    close,
    cancel,
  } = useEditor("annotations", annotationDraft);
  const [viewer, setViewer] = useState<{ focus?: Passage } | null>(null);
  const [errors, setErrors] = useState<FieldIssue[]>([]);
  const [saving, setSaving] = useState(false);
  const questionTypeOptions = useChoiceOptions(QUESTION_TYPES, "questionTypes");
  const answerabilityOptions = useChoiceOptions(ANSWERABILITIES, "answerabilities");

  const passageError = (index: number) => fieldError(errors, "passages", index);

  const update = (changes: Partial<AnnotationDraft>) => {
    change(changes);
    setErrors((current) => {
      const kept = current.filter(({ path }) => !Object.hasOwn(changes, path[0]));
      return kept.length === current.length ? current : kept;
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (saving) {
      return;
    }

    const form = e.currentTarget;
    const result = annotationContentSchema.safeParse(draftContent(formData), { reportInput: true });
    const messages = [
      ...fieldErrors(result.error?.issues ?? [], t),
      ...formData.passages.flatMap((passage, i) =>
        Object.hasOwn(documents, passage.documentId)
          ? []
          : [{ path: ["passages", i, "documentId"], text: t("issues.documentMissing") }],
      ),
    ];

    // Rendered right away, so that the invalid controls can be found.
    flushSync(() => setErrors(messages));

    if (messages.length > 0 || !result.success) {
      toast.error(t("form.validationError"));
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    setSaving(true);
    saveAnnotation(result.data, id ?? undefined)
      .then(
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
      )
      .finally(() => setSaving(false));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {id === null ? t("annotationManager.titleNew") : t("annotationManager.titleEdit")}
        </CardTitle>
        <CardAction>
          <OriginBadge origin={record?.origin} />
        </CardAction>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-8">
          <FormField
            id="query"
            label={t("annotationManager.query")}
            icon={Search}
            required
            description={t("annotationManager.queryDescription")}
            error={fieldError(errors, "query")}
          >
            {(control) => (
              <Textarea
                {...control}
                value={formData.query}
                onChange={(e) => update({ query: e.target.value })}
                placeholder={t("annotationManager.queryPlaceholder")}
                rows={2}
              />
            )}
          </FormField>

          <FormField
            id="question-type"
            label={t("annotationManager.questionType")}
            icon={Tags}
            required
            description={t("annotationManager.questionTypeDescription")}
            error={fieldError(errors, "questionType")}
          >
            {(control) => (
              <ChoiceCards
                {...control}
                options={questionTypeOptions}
                value={formData.questionType}
                onChange={(questionType) => update({ questionType })}
                className="sm:grid-cols-2"
                italic
              />
            )}
          </FormField>

          <FormField
            id="answerability"
            label={t("annotationManager.answerability")}
            icon={CircleQuestionMark}
            required
            error={fieldError(errors, "answerability")}
          >
            {(control) => (
              <ChoiceCards
                {...control}
                options={answerabilityOptions}
                value={formData.answerability}
                onChange={(answerability) => update({ answerability })}
                className="sm:grid-cols-3"
              />
            )}
          </FormField>

          <FormField
            id="passages"
            label={t("passages.label")}
            icon={Library}
            description={
              Object.keys(documents).length > 0
                ? t("passages.description")
                : t("passages.noDocuments")
            }
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => setViewer({})}>
                <Plus />
                {t("passages.add")}
              </Button>
            }
          >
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
          </FormField>

          <ResponseEditor
            response={formData.response}
            keyFacts={formData.keyFacts}
            onChange={update}
            errors={errors}
          />

          <FormField
            id="annotation-notes"
            label={t("annotationManager.notes")}
            icon={StickyNote}
            description={t("annotationManager.notesDescription")}
          >
            {(control) => (
              <Textarea
                {...control}
                value={formData.notes ?? ""}
                onChange={(e) => update({ notes: e.target.value })}
                placeholder={t("annotationManager.notesPlaceholder")}
                rows={2}
              />
            )}
          </FormField>

          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              {id === null ? t("common.add") : t("common.update")}
            </Button>
            {id !== null && (
              <Button type="button" variant="outline" onClick={cancel}>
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
