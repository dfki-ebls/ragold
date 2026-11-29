import { Folder, Languages, type LucideIcon, StickyNote, User } from "lucide-react";
import { type FocusEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { FieldError } from "@/components/FieldError";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { projectSchema } from "@/lib/schema";
import { type ProjectFields, updateProject, useProject } from "@/lib/store";
import { optionalText } from "@/lib/utils";
import { reportError } from "@/lib/view";

interface FieldDescriptor {
  field: keyof ProjectFields;
  icon: LucideIcon;
  required?: boolean;
  /** Shown while the typed value is invalid. */
  error?: "metadata.languageInvalid";
}

/** Fields of the grid, followed by the notes below it. */
const GRID_FIELDS: FieldDescriptor[] = [
  { field: "author", icon: User, required: true },
  { field: "project", icon: Folder, required: true },
  { field: "language", icon: Languages, error: "metadata.languageInvalid" },
];

/** Input of a project field, which is saved when it loses focus if it is valid. */
function ProjectField({ field, icon: Icon, required, error }: FieldDescriptor) {
  const { t } = useTranslation();
  const stored = useProject()[field];
  const [invalid, setInvalid] = useState(false);
  const id = `project-${field}`;

  const save = (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = optionalText(event.target.value);

    if (value === stored) {
      return;
    }

    if (!projectSchema.shape[field].safeParse(value).success) {
      setInvalid(true);
      return;
    }

    updateProject({ [field]: value }).catch((error: unknown) => reportError(error));
  };

  const props = {
    id,
    defaultValue: stored,
    "aria-invalid": invalid,
    onChange: () => setInvalid(false),
    onBlur: save,
    placeholder: t(`metadata.${field}Placeholder`),
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="flex items-center gap-2">
        <Icon className="w-4 h-4" />
        {t(`metadata.${field}`)}
        {required && " *"}
      </Label>
      {/* Keyed by the stored value, so that a stored change, also of another tab, replaces what was typed. */}
      {field === "notes" ? (
        <Textarea key={stored} {...props} rows={3} />
      ) : (
        <Input key={stored} {...props} />
      )}
      {error && <FieldError message={invalid ? t(error) : undefined} />}
    </div>
  );
}

export function MetadataManager() {
  return (
    <Card className="mb-4">
      <CardContent className="pt-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          {GRID_FIELDS.map((descriptor) => (
            <ProjectField key={descriptor.field} {...descriptor} />
          ))}
        </div>
        <ProjectField field="notes" icon={StickyNote} />
      </CardContent>
    </Card>
  );
}
