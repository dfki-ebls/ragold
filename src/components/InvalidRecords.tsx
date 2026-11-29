import { Download, TriangleAlert, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { exportRawArchive } from "@/lib/archive";
import { issueLine } from "@/lib/errors";
import { deleteInvalid, useInvalid } from "@/lib/store";
import { useConfirmAction } from "@/lib/useConfirmAction";
import { reportError } from "@/lib/view";

/** Stored records that did not match the format on startup, kept aside until they are removed. */
export function InvalidRecords() {
  const { t } = useTranslation();
  const invalid = useInvalid();
  const { isConfirming, confirm } = useConfirmAction();

  if (invalid.length === 0) {
    return null;
  }

  const handleExport = () => {
    exportRawArchive().catch((error: unknown) => reportError(error, "header.exportError"));
  };

  const handleRemove = () => {
    confirm("remove", () => {
      deleteInvalid().catch((error: unknown) => reportError(error));
    });
  };

  return (
    <Alert variant="destructive" className="mb-4">
      <TriangleAlert />
      <AlertTitle>{t("invalid.title", { count: invalid.length })}</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{t("invalid.description")}</p>
        <ul className="max-h-48 list-disc space-y-1 overflow-auto pl-4 text-xs">
          {invalid.map(({ table, id, issues }) => (
            <li key={`${table}/${id}`}>
              <span className="font-mono">
                {table}/{id}
              </span>
              : {issues.map((issue) => issueLine(issue, t)).join(", ")}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download />
            {t("errorBoundary.exportButton")}
          </Button>
          <Button
            variant={isConfirming("remove") ? "destructive" : "outline"}
            size="sm"
            onClick={handleRemove}
          >
            <Trash2 />
            {isConfirming("remove") ? t("common.confirm") : t("invalid.remove")}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
