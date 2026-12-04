import { useState } from "react";
import { useTranslation } from "react-i18next";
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

interface ConfirmDialogProps<T> {
  /** What awaits confirmation, the dialog is open while it is not null. */
  target: T | null;
  title: string;
  description: React.ReactNode | ((target: T) => React.ReactNode);
  /** Label of the destructive action. */
  action: string;
  onConfirm: (target: T) => void;
  onClose: () => void;
}

/** Confirmation of a destructive action on `target`. */
export function ConfirmDialog<T>({
  target,
  title,
  description,
  action,
  onConfirm,
  onClose,
}: ConfirmDialogProps<T>) {
  const { t } = useTranslation();
  const describe = (current: T) =>
    typeof description === "function" ? description(current) : description;
  // The text is kept from opening, so that it stays while the dialog closes, such as after a deletion.
  const [previous, setPrevious] = useState(target);
  const [text, setText] = useState(() => target !== null && describe(target));

  if (target !== previous) {
    setPrevious(target);

    if (target !== null) {
      setText(describe(target));
    }
  }

  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              if (target !== null) onConfirm(target);
              onClose();
            }}
          >
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
