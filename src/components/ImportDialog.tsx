import { useLiveQuery } from "dexie-react-hooks";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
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
import { Spinner } from "@/components/ui/spinner";
import { db, PROJECT_KEY } from "@/lib/db";
import { adoptedFields, importArchive } from "@/lib/store";
import { acceptTransfer, rejectTransfer } from "@/lib/transfer";
import { reportError, showImported, useView } from "@/lib/view";

/**
 * Confirmation of the pending import, a file of the user or a transfer, which names what is added
 * and which project fields are adopted, or the wait for the archive of a transfer.
 */
export function ImportDialog() {
  const { t } = useTranslation();
  const pending = useView((s) => s.importing);
  // Read without suspending or throwing, since transfers are confirmed even if the data failed to open.
  const project = useLiveQuery(() => db.project.get(PROJECT_KEY).catch(() => undefined));
  const archive = pending?.archive;
  const origin = pending?.origin;
  // A transfer until its archive arrives, which has the origin of its sender.
  const transfer = pending !== null && (origin !== undefined || !archive);
  const adopted =
    archive && project
      ? adoptedFields(project, archive.data).map((field) => {
          const value = archive.data[field];
          return { field, value: typeof value === "string" ? value : JSON.stringify(value) };
        })
      : [];
  const counts = archive && {
    annotations: t("quantity.annotation", { count: Object.keys(archive.data.annotations).length }),
    documents: t("quantity.document", { count: Object.keys(archive.data.documents).length }),
  };

  const handleConfirm = () => {
    if (!archive) {
      return;
    }

    useView.setState({ importing: null });
    const loading = toast.loading(t("header.importing"));
    (origin === undefined ? importArchive(archive) : acceptTransfer(archive, origin))
      .then(showImported, (error: unknown) => reportError(error, "header.importError"))
      .finally(() => toast.dismiss(loading));
  };

  const handleCancel = () => {
    useView.setState({ importing: null });

    if (transfer) {
      rejectTransfer();
      toast.info(t("transfer.cancelled"));
    }
  };

  return (
    <AlertDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) handleCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(transfer ? "transfer.title" : "common.import")}</AlertDialogTitle>
          {archive ? (
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                {origin !== undefined
                  ? t("transfer.description", { origin, ...counts })
                  : t("header.importConfirm", counts ?? {})}
              </span>
              <span className="block">{t("header.importMerge")}</span>
              {adopted.map(({ field, value }) => (
                <span key={field} className="block">
                  {t("header.importAdopt", { field: t(`metadata.${field}`), value })}
                </span>
              ))}
            </AlertDialogDescription>
          ) : (
            <AlertDialogDescription className="flex items-center gap-2">
              <Spinner className="shrink-0" />
              {t("transfer.receiving")}
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          {archive && (
            <AlertDialogAction onClick={handleConfirm}>{t("common.import")}</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
