import type { LucideIcon } from "lucide-react";
import { FieldError } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { cn } from "cn";

/** Accessibility props of the control of a field, spread onto it. */
export interface ControlProps {
  id: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid": boolean;
  "aria-required"?: boolean;
}

interface FormFieldProps {
  /** Id of the control, from which the ids of the label, description, and error derive. */
  id: string;
  label: React.ReactNode;
  icon?: LucideIcon;
  required?: boolean;
  description?: React.ReactNode;
  error?: string;
  /** Content next to the label, such as an action. */
  action?: React.ReactNode;
  className?: string;
  /** A control that receives the props linking it, or the content of a group of controls. */
  children: ((control: ControlProps) => React.ReactNode) | React.ReactNode;
}

/** Labelled control or group of controls with its description and error, which it links to them. */
export function FormField({
  id,
  label,
  icon: Icon,
  required,
  description,
  error,
  action,
  className,
  children,
}: FormFieldProps) {
  const labelId = `${id}-label`;
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ") || undefined;
  const control = typeof children === "function";

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label id={labelId} htmlFor={control ? id : undefined} className="flex items-center gap-2">
          {Icon && <Icon className="size-4" />}
          {label}
          {required && <span aria-hidden="true">*</span>}
        </Label>
        {action}
      </div>
      {description && (
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {typeof children === "function" ? (
        children({
          id,
          "aria-labelledby": labelId,
          "aria-describedby": describedBy,
          "aria-invalid": error !== undefined,
          "aria-required": required,
        })
      ) : (
        <fieldset
          id={id}
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          className="min-w-0 space-y-3"
        >
          {children}
        </fieldset>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
