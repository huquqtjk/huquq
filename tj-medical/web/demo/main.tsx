// Single-file interactive demo: the real web screens + the in-browser backend (src/mock).
import "../src/styles/globals.css";
import React from "react";
import { createRoot } from "react-dom/client";
import { assets } from "../src/components/ui";
import { I18nProvider } from "../src/lib/i18n";
import { HashNavProvider } from "../src/lib/nav";
import { SessionProvider } from "../src/lib/session";
import { MockApi } from "../src/mock/mockApi";
import { RouteView } from "../src/screens/Router";
// @ts-ignore - inlined by esbuild as a data: URL
import logo from "../public/brand/logo-256.png";

// esbuild gives a data: URL string; Next's image typings call it StaticImageData.
assets.logo = logo as unknown as string;
const api = new MockApi();
(window as any).tjmApi = api;

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <I18nProvider>
      <SessionProvider api={api}>
        <HashNavProvider>
          <RouteView />
        </HashNavProvider>
      </SessionProvider>
    </I18nProvider>
  </React.StrictMode>,
);
