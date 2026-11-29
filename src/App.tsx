import { Suspense, use } from "react";
import { useTranslation } from "react-i18next";
import { AnnotationManager } from "@/components/AnnotationManager";
import { DocumentManager } from "@/components/DocumentManager";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { FaqPage } from "@/components/FaqPage";
import Header from "@/components/Header";
import { ImportDialog } from "@/components/ImportDialog";
import { InvalidRecords } from "@/components/InvalidRecords";
import { MetadataManager } from "@/components/MetadataManager";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAnnotations, useDocuments } from "@/lib/store";
import { loadRecord, TABS_ID, useView } from "@/lib/view";

/** The page once the stored data is open, or a recovery screen if that or rendering fails. */
export default function App({ opening }: { opening: Promise<void> }) {
  return (
    <>
      <ErrorBoundary>
        <Suspense>
          <Main opening={opening} />
        </Suspense>
      </ErrorBoundary>
      {/* Outside the boundary, so that transfers are answered even if the data failed to open. */}
      <ImportDialog />
    </>
  );
}

function Main({ opening }: { opening: Promise<void> }) {
  use(opening);
  const { t } = useTranslation();
  const annotations = useAnnotations();
  const documents = useDocuments();
  const activeTab = useView((s) => s.tab);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-6">
        <InvalidRecords />
        <MetadataManager />

        <Tabs value={activeTab} onValueChange={(tab: string) => useView.setState({ tab })}>
          <TabsList id={TABS_ID} className="mb-4 flex w-fit flex-wrap gap-1 h-auto mx-auto">
            <TabsTrigger value="guide">{t("tabs.guide")}</TabsTrigger>
            <TabsTrigger value="documents">
              {t("tabs.documents", { count: Object.keys(documents).length })}
            </TabsTrigger>
            <TabsTrigger value="annotations">
              {t("tabs.annotations", { count: Object.keys(annotations).length })}
            </TabsTrigger>
          </TabsList>

          {/* Kept mounted, so that switching tabs keeps the state of the forms such as their errors. */}
          <TabsContent value="guide" keepMounted>
            <FaqPage />
          </TabsContent>

          <TabsContent value="documents" keepMounted>
            <DocumentManager />
          </TabsContent>

          <TabsContent value="annotations" keepMounted>
            <AnnotationManager />
          </TabsContent>
        </Tabs>
      </main>
      <UnsavedChangesDialog />
    </div>
  );
}

/** Confirmation of loading a record into a form with unsaved changes. */
function UnsavedChangesDialog() {
  const { t } = useTranslation();
  const pending = useView((s) => s.pending);

  return (
    <AlertDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) useView.setState({ pending: null });
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("form.unsavedChangesTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("form.unsavedChanges")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => pending && loadRecord(pending.table, pending.id)}
          >
            {t("common.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
