// Ҳуруфи маҳаллӣ (бе CDN) бо дастгирии пурраи ҳарфҳои тоҷикӣ: Ғ Қ Ҳ Ӯ Ҷ Ӣ
import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/600.css";
import "@fontsource/noto-serif/700.css";
import "./globals.css";

import type { Metadata, Viewport } from "next";

import AppShell from "@/components/AppShell";
import PWA from "@/components/PWA";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: "TJ LAW UNIVERSITY — Факултети электронии ҳуқуқшиносӣ", template: "%s — TJ LAW UNIVERSITY" },
  description: "Платформаи ягонаи таълимӣ, илмӣ, ҳуқуқӣ ва касбии Факултети ҳуқуқшиносии Донишгоҳи миллии Тоҷикистон.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "TJ LAW", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#101C2C" }, { media: "(prefers-color-scheme: dark)", color: "#0b1420" }],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tg" suppressHydrationWarning>
      <body>
        <a href="#main" className="sr-only">Гузаштан ба мундариҷа</a>
        <ThemeProvider>
          <I18nProvider>
            <AuthProvider>
              <AppShell>{children}</AppShell>
              <PWA />
            </AuthProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
