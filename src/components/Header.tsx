import { Download, Globe, Loader2, RotateCcw, Upload } from "lucide-react";
import { useRef, useTransition } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { SupportedLanguage } from "@/i18n";
import { exportArchive, readArchive } from "@/lib/archive";
import { resetApp } from "@/lib/reset";
import { useAnnotations, useProject } from "@/lib/store";
import { useConfirmAction } from "@/lib/useConfirmAction";
import { hasDrafts, reportError, useView } from "@/lib/view";

const languageLabels: Record<SupportedLanguage, string> = {
  de: "DE",
  en: "EN",
};

export default function Header() {
  const { t, i18n } = useTranslation();
  const annotations = useAnnotations();
  const project = useProject();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { isConfirming, confirm } = useConfirmAction();
  const [isBusy, startTransition] = useTransition();
  const language: SupportedLanguage = i18n.language === "de" ? "de" : "en";

  const annotationCount = Object.keys(annotations).length;
  const isMetadataComplete = project.author !== undefined && project.project !== undefined;

  const handleClear = () => {
    confirm("reset", () => {
      resetApp().catch((error: unknown) => reportError(error));
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (file) {
      startTransition(async () => {
        try {
          useView.setState({ importing: { archive: await readArchive(file) } });
        } catch (error) {
          reportError(error, "header.importError");
        }
      });
    }
  };

  const handleExport = () => {
    if (!isMetadataComplete) {
      toast.warning(t("header.exportDisabledMeta"));
      return;
    }

    if (annotationCount === 0) {
      toast.warning(t("header.exportDisabledEmpty"));
      return;
    }

    const unsaved = hasDrafts();
    startTransition(async () => {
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

  const toggleLanguage = () => {
    void i18n.changeLanguage(language === "de" ? "en" : "de");
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="max-w-4xl mx-auto px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-lg font-semibold">{t("header.title")}</h1>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleLanguage}
            title={language === "de" ? "Switch to English" : "Auf Deutsch wechseln"}
          >
            <Globe className="w-4 h-4 mr-2" />
            {languageLabels[language]}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            onChange={handleFileChange}
            className="hidden"
            id="import-file"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            title={t("header.importTooltip")}
          >
            <Upload className="w-4 h-4 mr-2" />
            {t("common.import")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={isBusy}
            title={
              !isMetadataComplete
                ? t("header.exportDisabledMeta")
                : annotationCount === 0
                  ? t("header.exportDisabledEmpty")
                  : t("header.exportTooltip")
            }
          >
            {isBusy ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            {t("common.export")}
          </Button>
          <Button
            variant={isConfirming("reset") ? "destructive" : "ghost"}
            size="sm"
            onClick={handleClear}
            title={t("header.resetTooltip")}
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            {isConfirming("reset") ? t("common.confirm") : t("common.reset")}
          </Button>
        </div>
      </div>
    </header>
  );
}
