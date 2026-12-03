import type { Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { AppProviders } from "@/components/providers/AppProviders";
import { SiteFooter } from "@/components/sheet/SiteFooter";
import { SiteHeader } from "@/components/sheet/SiteHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildGlobalSchemas } from "@/lib/seo/json-ld";
import { fontVariables } from "./fonts";
import "./globals.css";
import "./sheet.css";

const SKIP = { en: "Skip to content", ar: "انتقل إلى المحتوى", fr: "Aller au contenu" } as const;

export const rootViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The site is one drawing on warm paper.
  themeColor: "#f2f0ea",
  colorScheme: "light",
};

/**
 * The document every page is rendered into. Each language has its own root
 * layout (the (en), (ar) and (fr) route groups) so that <html lang> is right
 * in the HTML the server sends; they all render this.
 */
export function RootShell({
  lang,
  children,
}: Readonly<{
  lang: "en" | "ar" | "fr";
  children: React.ReactNode;
}>) {
  return (
    <html
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      suppressHydrationWarning
      className={`${fontVariables} sheet antialiased`}
    >
      <head>
        <link rel="alternate" type="application/rss+xml" title="Quantex guides" href="/feed.xml" />
        <link rel="llms-txt" href="/llms.txt" />
      </head>
      <body suppressHydrationWarning>
        <JsonLd data={buildGlobalSchemas()} />
        <AppProviders>
          <a className="skip" href="#main">
            {SKIP[lang]}
          </a>
          <SiteHeader lang={lang} />
          <main id="main" className="page">
            {children}
          </main>
          <SiteFooter lang={lang} />
        </AppProviders>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
