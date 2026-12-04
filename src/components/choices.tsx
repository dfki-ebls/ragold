import { Plus } from "lucide-react";
import type { AriaAttributes } from "react";
import { useTranslation } from "react-i18next";
import type { ControlProps } from "@/components/FormField";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { TranslationKeys } from "@/i18n/locales/en";
import { PASSAGE_GRADES, type PassageGrade } from "@/lib/schema";
import { cn } from "cn";

interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  description: string;
}

type ChoiceGroups = Pick<
  TranslationKeys,
  "questionTypes" | "answerabilities" | "passageGrades" | "keyFactImportances"
>;

/** Translated labels and descriptions of `values` from the i18n group `prefix`. */
export function useChoiceOptions<
  P extends keyof ChoiceGroups,
  T extends keyof ChoiceGroups[P] & string,
>(values: readonly T[], prefix: P): ChoiceOption<T>[] {
  const { t } = useTranslation();
  const group: keyof ChoiceGroups = prefix;
  const texts: Record<string, { label: string; description: string }> = t(group, {
    returnObjects: true,
  });

  return values.map((value) => ({ value, ...texts[value] }));
}

function optionOf<T extends string>(options: readonly ChoiceOption<T>[], value: unknown) {
  return options.find((option) => option.value === value);
}

/** Classes per option that set its `--tone` color. */
type Tones<T extends string> = Readonly<Record<T, string>>;

/** The colors of the passage highlights. */
export const GRADE_TONES: Tones<PassageGrade> = {
  needed: "[--tone:var(--grade-needed)]",
  helpful: "[--tone:var(--grade-helpful)]",
  misleading: "[--tone:var(--grade-misleading)]",
};

/** Tinted in the `--tone` color, filled and ringed once picked. */
const TONED =
  "border-(--tone) bg-(--tone)/50 hover:bg-(--tone)/80 aria-pressed:bg-(--tone) aria-pressed:inset-ring-2 aria-pressed:inset-ring-foreground/30";

function toneOf<T extends string>(tones: Tones<T> | undefined, value: T) {
  return tones && `${TONED} ${tones[value]}`;
}

/** Accessible name and state of a group, such as the props of a `FormField` control. */
type GroupAria = Partial<Omit<ControlProps, "id">> & Pick<AriaAttributes, "aria-label">;

interface ChoiceProps<T extends string> extends GroupAria {
  id?: string;
  options: readonly ChoiceOption<T>[];
  /** Nothing is selected until the user picks an option. */
  value: T | null;
  onChange: (value: T) => void;
}

/** Single choice as cards that show the full option descriptions. */
export function ChoiceCards<T extends string>({
  id,
  options,
  value,
  onChange,
  className,
  italic,
  "aria-invalid": invalid,
  ...aria
}: ChoiceProps<T> & {
  id: string;
  className?: string;
  /** Show the descriptions in italics, such as example questions. */
  italic?: boolean;
}) {
  return (
    <RadioGroup
      id={id}
      value={value}
      onValueChange={(next) => {
        const option = optionOf(options, next);
        if (option) onChange(option.value);
      }}
      className={cn("grid-cols-1 gap-2", className)}
      {...aria}
    >
      {options.map((option) => (
        <label
          key={option.value}
          htmlFor={`${id}-${option.value}`}
          className="flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition-colors hover:border-primary/50 has-data-checked:border-primary has-data-checked:bg-primary/5"
        >
          <RadioGroupItem
            id={`${id}-${option.value}`}
            value={option.value}
            className="mt-0.5"
            aria-invalid={invalid}
          />
          <span className="space-y-0.5">
            <span className="block text-sm font-medium">{option.label}</span>
            <span className={cn("block text-xs text-muted-foreground", italic && "italic")}>
              {option.description}
            </span>
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}

/** Compact single choice with the option descriptions as tooltips. */
export function ChoiceToggle<T extends string>({
  options,
  value,
  onChange,
  className,
  tones,
  ...aria
}: ChoiceProps<T> & { className?: string; tones?: Tones<T> }) {
  return (
    // Shrinks with truncated labels where its container is too narrow.
    <ToggleGroup
      variant="outline"
      size="sm"
      spacing={0}
      value={value ? [value] : []}
      onValueChange={(values) => {
        const option = optionOf(options, values[0]);
        if (option) onChange(option.value);
      }}
      className={cn("max-w-full", className)}
      {...aria}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          title={option.description}
          className={cn("min-w-0 shrink", toneOf(tones, option.value))}
        >
          <span className="truncate">{option.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function GradePicker({
  value,
  onChange,
  className,
  ...aria
}: Omit<ChoiceProps<PassageGrade>, "options"> & { className?: string }) {
  const { t } = useTranslation();
  const options = useChoiceOptions(PASSAGE_GRADES, "passageGrades");

  return (
    <ChoiceToggle
      options={options}
      value={value}
      onChange={onChange}
      className={className}
      tones={GRADE_TONES}
      aria-label={t("passages.grade")}
      {...aria}
    />
  );
}

/** One button per option that adds the current selection with that option, disabled without one. */
export function AddButtons<T extends string>({
  options,
  disabled,
  onAdd,
  tones,
}: {
  options: readonly ChoiceOption<T>[];
  disabled: boolean;
  onAdd: (value: T) => void;
  tones?: Tones<T>;
}) {
  return options.map((option) => (
    <Button
      key={option.value}
      type="button"
      variant={tones ? "secondary" : "outline"}
      size="sm"
      className={toneOf(tones, option.value)}
      title={option.description}
      disabled={disabled}
      onClick={() => onAdd(option.value)}
    >
      <Plus />
      {option.label}
    </Button>
  ));
}
