import { lazy, Suspense, use } from "react";
import { useTranslation } from "react-i18next";
import { AnnotationManager } from "@/components/AnnotationManager";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DocumentManager } from "@/components/DocumentManager";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Header from "@/components/Header";
import { ImportDialog } from "@/components/ImportDialog";
import { InvalidRecords } from "@/components/InvalidRecords";
import { MetadataManager } from "@/components/MetadataManager";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAnnotations, useDocuments } from "@/lib/store";
import { loadRecord, type Tab, TABS_ID, useView } from "@/lib/view";

const FaqPage = lazy(() => import("@/components/FaqPage"));

function Loading() {
  return (
    <div className="flex justify-center p-8">
      <Spinner className="size-6 text-muted-foreground" />
    </div>
  );
}

/** The page once the stored data is open, or a recovery screen if that or rendering fails. */
export default function App({ opening }: { opening: Promise<void> }) {
  return (
    <>
      <ErrorBoundary>
        <Suspense fallback={<Loading />}>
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
  const annotationCount = Object.keys(annotations).length;
  const activeTab = useView((s) => s.tab);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-6">
        <InvalidRecords />
        <MetadataManager />

        <Tabs value={activeTab} onValueChange={(tab: Tab) => useView.setState({ tab })}>
          <TabsList
            id={TABS_ID}
            className="mb-4 mx-auto flex w-fit max-w-full justify-start overflow-x-auto scroll-mt-24"
          >
            <TabsTrigger value="guide">{t("tabs.guide")}</TabsTrigger>
            <TabsTrigger value="documents">
              {t("tabs.documents", { count: Object.keys(documents).length })}
            </TabsTrigger>
            <TabsTrigger value="annotations">
              {t("tabs.annotations", { count: annotationCount })}
            </TabsTrigger>
          </TabsList>

          {/* Kept mounted, so that switching tabs keeps the state of the forms such as their errors. */}
          <TabsContent value="guide" keepMounted>
            <Suspense fallback={<Loading />}>
              <FaqPage />
            </Suspense>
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

/** Confirmation of discarding the unsaved changes of a form. */
function UnsavedChangesDialog() {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      target={useView((s) => s.pending)}
      title={t("form.unsavedChangesTitle")}
      description={t("form.unsavedChanges")}
      action={t("form.discard")}
      onConfirm={({ table, id }) => loadRecord(table, id)}
      onClose={() => useView.setState({ pending: null })}
    />
  );
}
