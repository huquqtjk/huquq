// Нуқтаи вуруди версияи мустақил: ҳамон экранҳо ва ҳамон қолаби (layout) frontend/src/app/layout.tsx.
import "@/app/globals.css";

import { createRoot } from "react-dom/client";

import AppShell from "@/components/AppShell";
import PWA from "@/components/PWA";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";

import { Router } from "./router";
import { installLocalServer } from "./server";

installLocalServer();
if (!window.location.hash) window.history.replaceState(null, "", "#/");

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <I18nProvider>
      <AuthProvider>
        <AppShell><Router /></AppShell>
        <PWA />
      </AuthProvider>
    </I18nProvider>
  </ThemeProvider>,
);
