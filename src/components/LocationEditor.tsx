import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FieldError } from "@/components/FieldError";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { issueText } from "@/lib/errors";
import { LOCATION_TYPES, type LocationDraft, parseLocation } from "@/lib/location";
import type { Location } from "@/lib/schema";
import { cn } from "cn";

type Checked = { ok: true; location: Location | undefined } | { ok: false; error: string };

/** Validated location of a draft, or why it is invalid. */
function checkLocation(draft: LocationDraft, t: TFunction, previous?: Location): Checked {
  const result = parseLocation(draft, previous);

  if (result.success) {
    return { ok: true, location: result.data };
  }

  const [issue] = result.error.issues;
  return {
    ok: false,
    error: issue.code === "custom" ? issueText(issue, t) : t("location.invalid"),
  };
}

/** Draft of a location for `LocationEditor`, with the error of its last check. */
export function useLocationDraft<T extends LocationDraft | null>(initial: T) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string>();

  /** Replace the draft and clear its error. */
  const reset = (next: T) => {
    setDraft(next);
    setError(undefined);
  };

  /** Validate the draft, showing why it is invalid, with the metadata of `previous` if the type stays. */
  const check = (previous?: Location): Checked | undefined => {
    const checked = draft ? checkLocation(draft, t, previous) : undefined;
    setError(checked?.ok === false ? checked.error : undefined);

    return checked;
  };

  return { draft, setDraft, error, reset, check };
}

interface LocationEditorProps {
  id: string;
  draft: LocationDraft;
  onChange: (draft: LocationDraft) => void;
  error?: string;
  /** Called on Enter, which would otherwise submit a surrounding form. */
  onSubmit: () => void;
}

/** Fields of a location of any type, whose inputs follow the chosen type. */
export function LocationEditor({ id, draft, onChange, error, onSubmit }: LocationEditorProps) {
  const { t } = useTranslation();

  const field = (name: "from" | "to" | "text", className: string) => (
    <Input
      id={`${id}-${name}`}
      type={name === "from" || name === "to" ? "number" : "text"}
      min={1}
      value={draft[name]}
      onChange={(e) => onChange({ ...draft, [name]: e.target.value })}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onSubmit();
        }
      }}
      placeholder={t(`location.${name}`)}
      aria-label={t(`location.${name}`)}
      aria-invalid={!!error}
      className={cn("h-8", className)}
    />
  );

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          id={id}
          size="sm"
          aria-label={t("location.type")}
          value={draft.type ?? ""}
          onChange={(e) =>
            onChange({
              ...draft,
              type: LOCATION_TYPES.find((type) => type === e.target.value) ?? null,
            })
          }
        >
          <NativeSelectOption value="">{t("location.types.none")}</NativeSelectOption>
          {LOCATION_TYPES.map((type) => (
            <NativeSelectOption key={type} value={type}>
              {t(`location.types.${type}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {(draft.type === "page" || draft.type === "line") && (
          <>
            {field("from", "w-24")}
            {field("to", "w-24")}
          </>
        )}
        {draft.type === "heading" && field("text", "min-w-48 flex-1")}
      </div>
      <FieldError message={error} />
    </div>
  );
}
