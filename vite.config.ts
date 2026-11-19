import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";
import { licenses } from "./vite.licenses.ts";

export default defineConfig({
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
  plugins: [
    tailwindcss(),
    react({ compiler: { logDiagnostics: true } }),
    licenses({
      fileName: "licenses.md",
      packages: [
        "@fontsource-variable/inter",
        "@tailwindcss/typography",
        "tailwindcss",
        "tw-animate-css",
      ],
    }),
  ],
  build: { target: "esnext" },
  test: {
    environment: "jsdom",
    exclude: [...configDefaults.exclude, ".direnv/**"],
  },
});
