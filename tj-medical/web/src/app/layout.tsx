import type { Metadata, Viewport } from "next";
import "../styles/globals.css";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "TJ MEDICAL — Корти электронии тиббӣ",
  description: "TJ MEDICAL — National Digital Health System prototype: electronic medical card for citizens of the Republic of Tajikistan.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.ico", apple: "/icons/apple-touch-icon.png" },
  applicationName: "TJ MEDICAL",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#0b2a4a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tg">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
