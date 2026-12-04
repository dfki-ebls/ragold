import { ThemeProvider } from "next-themes";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/i18n";
import App from "@/App";
import { Toaster } from "@/components/ui/sonner";
import { reconcileDerived } from "@/lib/extract";
import { openData } from "@/lib/store";
import { listenForTransfer } from "@/lib/transfer";
import { openInitialTab, protectDrafts, reportError } from "@/lib/view";
import "@/styles.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element not found");
}

// Ask the browser not to evict the stored data, denial is fine.
void navigator.storage?.persist().catch(() => false);
// Started before the data is opened, so that the opener gets an answer even if that fails.
listenForTransfer();
protectDrafts();
window.addEventListener("unhandledrejection", (event) => reportError(event.reason));

const opening = openData().then(openInitialTab);
// A failure to open is shown by the app.
void opening.then(
  () => reconcileDerived().catch((error: unknown) => reportError(error)),
  () => undefined,
);

createRoot(rootElement).render(
  <StrictMode>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <App opening={opening} />
      <Toaster richColors position="bottom-center" />
    </ThemeProvider>
  </StrictMode>,
);
