import { MessageSquare, Trash2, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AddButtons, ChoiceToggle, useChoiceOptions } from "@/components/choices";
import { FormField } from "@/components/FormField";
import { FieldError } from "@/components/ui/field";
import { IconButton } from "@/components/IconButton";
import { Textarea } from "@/components/ui/textarea";
import type { AnnotationDraft } from "@/lib/annotation";
import { fieldError, type FieldIssue } from "@/lib/errors";
import {
  isKeyFactInResponse,
  KEY_FACT_IMPORTANCES,
  type KeyFact,
  type KeyFactImportance,
  withKeyFactImportance,
} from "@/lib/schema";
import { cn } from "cn";

interface ResponseEditorProps {
  response: string;
  keyFacts: KeyFact[];
  onChange: (changes: Partial<Pick<AnnotationDraft, "response" | "keyFacts">>) => void;
  /** Validation messages with their paths, such as `["keyFacts", 0, "text"]`. */
  errors: readonly FieldIssue[];
}

/** The ideal answer with key facts that are marked by selecting text in it, listed below it. */
export function ResponseEditor({ response, keyFacts, onChange, errors }: ResponseEditorProps) {
  const { t } = useTranslation();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [selected, setSelected] = useState("");
  const importanceOptions = useChoiceOptions(KEY_FACT_IMPORTANCES, "keyFactImportances");

  const setKeyFacts = (next: KeyFact[]) => onChange({ keyFacts: next });

  const addKeyFact = (importance: KeyFactImportance) => {
    if (keyFacts.some((fact) => fact.text === selected)) {
      toast.info(t("response.keyFactUpdated"));
    }

    setKeyFacts(withKeyFactImportance(keyFacts, selected, importance));
    // Collapse the selection so that typing afterwards does not replace the key fact.
    textarea.current?.setSelectionRange(
      textarea.current.selectionEnd,
      textarea.current.selectionEnd,
    );
    setSelected("");
  };

  return (
    <div className="space-y-4">
      <FormField
        id="response"
        label={t("response.label")}
        icon={MessageSquare}
        required
        description={t("response.description")}
        error={fieldError(errors, "response")}
      >
        {(control) => (
          <Textarea
            {...control}
            ref={textarea}
            value={response}
            onChange={(e) => onChange({ response: e.target.value })}
            onSelect={({ currentTarget: { value, selectionStart, selectionEnd } }) =>
              setSelected(value.slice(selectionStart, selectionEnd).trim())
            }
            placeholder={t("response.placeholder")}
            rows={6}
            className="min-h-36"
          />
        )}
      </FormField>

      <FormField
        id="key-facts"
        label={t("response.keyFacts")}
        description={response ? t("response.keyFactsDescription") : t("response.emptyHint")}
      >
        <div className="flex flex-wrap gap-2">
          <AddButtons options={importanceOptions} disabled={!selected} onAdd={addKeyFact} />
        </div>
        {keyFacts.length === 0 ? (
          <p className="text-sm text-muted-foreground/70 italic">{t("response.noKeyFacts")}</p>
        ) : (
          <ul className="space-y-2">
            {keyFacts.map((fact, i) => {
              const stale = !isKeyFactInResponse(fact.text, response);

              return (
                <li
                  key={fact.text}
                  className={cn(
                    "space-y-1 rounded-xl border p-2",
                    stale && "border-destructive/50 bg-destructive/5",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 text-sm">{fact.text}</span>
                    <ChoiceToggle
                      options={importanceOptions}
                      value={fact.importance}
                      aria-label={t("response.importance")}
                      onChange={(importance) =>
                        setKeyFacts(withKeyFactImportance(keyFacts, fact.text, importance))
                      }
                    />
                    <IconButton
                      label={t("common.remove")}
                      onClick={() => setKeyFacts(keyFacts.filter((_, j) => j !== i))}
                    >
                      <Trash2 />
                    </IconButton>
                  </div>
                  {stale && (
                    <p className="flex items-center gap-1 text-xs text-destructive">
                      <TriangleAlert className="size-3.5" />
                      {t("response.staleKeyFact")}
                    </p>
                  )}
                  <FieldError>
                    {stale ? undefined : fieldError(errors, "keyFacts", i, "text")}
                  </FieldError>
                </li>
              );
            })}
          </ul>
        )}
      </FormField>
    </div>
  );
}
