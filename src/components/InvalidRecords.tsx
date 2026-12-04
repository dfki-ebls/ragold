import { Download, TriangleAlert, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { issueLine } from "@/lib/errors";
import { deleteInvalid, useInvalid } from "@/lib/store";
import { exportRawData, reportError } from "@/lib/view";

/** Stored records that did not match the format on startup, kept aside until they are removed. */
export function InvalidRecords() {
  const { t } = useTranslation();
  const invalid = useInvalid();
  const [removing, setRemoving] = useState(false);

  if (invalid.length === 0) {
    return null;
  }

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
          <Button variant="outline" size="sm" onClick={exportRawData}>
            <Download />
            {t("common.exportData")}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setRemoving(true)}>
            <Trash2 />
            {t("invalid.remove")}
          </Button>
        </div>
      </AlertDescription>
      <ConfirmDialog
        target={removing || null}
        title={t("invalid.removeTitle")}
        description={t("invalid.removeConfirm", { count: invalid.length })}
        action={t("common.remove")}
        onConfirm={() => deleteInvalid().catch((error: unknown) => reportError(error))}
        onClose={() => setRemoving(false)}
      />
    </Alert>
  );
}
