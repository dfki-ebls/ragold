import { Download, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import i18n from "@/i18n";
import { exportRawArchive } from "@/lib/archive";
import { describeError, errorMessage } from "@/lib/errors";
import { resetApp } from "@/lib/reset";
import { useConfirmAction } from "@/lib/useConfirmAction";

/** Translation with a fallback, since the error may stem from i18n itself. */
function t(key: string, fallback: string): string {
  return i18n.t(key, { defaultValue: fallback });
}

/** Full-page error with its details, which offers to export the stored data before deleting it. */
export function RecoveryScreen({ error }: { error: unknown }) {
  const { isConfirming, confirm } = useConfirmAction();
  const details = describeError(error, i18n.t);

  const handleExport = () => {
    exportRawArchive().then(
      () => toast.success(t("errorBoundary.exportSuccess", "Data exported successfully.")),
      (error: unknown) =>
        toast.error(t("errorBoundary.exportFailed", "Export failed."), {
          description: errorMessage(error),
        }),
    );
  };

  const handleReset = () => {
    confirm("reset", () => {
      resetApp().catch((error: unknown) => toast.error(errorMessage(error)));
    });
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t("errorBoundary.title", "Something went wrong")}</CardTitle>
          <CardDescription>
            {t(
              "errorBoundary.description",
              "An unexpected error occurred. You can export your data before resetting the app.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {details && (
            <pre className="max-h-48 overflow-auto rounded-xl bg-muted p-3 text-xs whitespace-pre-wrap">
              {details}
            </pre>
          )}
          <Button variant="outline" onClick={handleExport}>
            <Download />
            {t("errorBoundary.exportButton", "Export Data")}
          </Button>
          <p className="text-xs text-muted-foreground">
            {t(
              "errorBoundary.resetDescription",
              "Resetting clears all stored data and reloads the app.",
            )}
          </p>
          <Button variant={isConfirming("reset") ? "destructive" : "outline"} onClick={handleReset}>
            <RotateCcw />
            {isConfirming("reset")
              ? t("errorBoundary.resetConfirm", "Confirm Reset")
              : t("errorBoundary.resetButton", "Reset App")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
