import { Download, Globe, RotateCcw, Upload } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { SupportedLanguage } from "@/i18n";
import { exportArchive, readArchive } from "@/lib/archive";
import { resetApp } from "@/lib/reset";
import { useAnnotations, useProject } from "@/lib/store";
import { hasDrafts, reportError, useView } from "@/lib/view";

export default function Header() {
  const { t, i18n } = useTranslation();
  const annotations = useAnnotations();
  const project = useProject();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [resetting, setResetting] = useState(false);
  const [isImporting, startImport] = useTransition();
  const [isExporting, startExport] = useTransition();
  const language: SupportedLanguage = i18n.language === "de" ? "de" : "en";
  const otherLanguage: SupportedLanguage = language === "de" ? "en" : "de";
  const switchLanguage = t("header.switchLanguage", {
    language: new Intl.DisplayNames(language, { type: "language" }).of(otherLanguage),
  });

  const isBusy = isImporting || isExporting;
  const annotationCount = Object.keys(annotations).length;
  const isMetadataComplete = project.author !== undefined && project.project !== undefined;
  const exportHint = !isMetadataComplete
    ? t("header.exportDisabledMeta")
    : annotationCount === 0
      ? t("header.exportDisabledEmpty")
      : undefined;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (file) {
      startImport(async () => {
        try {
          useView.setState({ importing: { archive: await readArchive(file) } });
        } catch (error) {
          reportError(error, "header.importError");
        }
      });
    }
  };

  const handleExport = () => {
    if (exportHint) {
      toast.warning(exportHint);
      return;
    }

    const unsaved = hasDrafts();
    startExport(async () => {
      try {
        const missing = await exportArchive();

        if (missing.length > 0) {
          toast.warning(t("header.exportMissingFiles", { names: missing.join(", ") }));
        } else if (unsaved) {
          toast.warning(t("header.exportUnsavedWarning"));
        } else {
          toast.success(t("header.exportSuccess"));
        }
      } catch (error) {
        reportError(error, "header.exportError");
      }
    });
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">{t("header.title")}</h1>

        <div className="flex items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void i18n.changeLanguage(otherLanguage)}
            aria-label={switchLanguage}
            title={switchLanguage}
          >
            <Globe />
            {otherLanguage.toUpperCase()}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            onChange={handleFileChange}
            className="hidden"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            aria-label={t("common.import")}
            title={t("header.importTooltip")}
          >
            {isImporting ? <Spinner /> : <Upload />}
            <span className="hidden sm:inline">{t("common.import")}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={isBusy}
            aria-disabled={exportHint !== undefined}
            className="aria-disabled:opacity-50"
            aria-label={t("common.export")}
            title={exportHint ?? t("header.exportTooltip")}
          >
            {isExporting ? <Spinner /> : <Download />}
            <span className="hidden sm:inline">{t("common.export")}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setResetting(true)}
            aria-label={t("common.reset")}
            title={t("header.resetTooltip")}
          >
            <RotateCcw />
            <span className="hidden sm:inline">{t("common.reset")}</span>
          </Button>
        </div>
      </div>
      <ConfirmDialog
        target={resetting || null}
        title={t("header.resetTitle")}
        description={t("header.resetConfirm")}
        action={t("common.reset")}
        onConfirm={() => resetApp().catch((error: unknown) => reportError(error))}
        onClose={() => setResetting(false)}
      />
    </header>
  );
}
