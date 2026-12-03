import type { Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { AppProviders } from "@/components/providers/AppProviders";
import { OsShell } from "@/components/os/OsShell";
import { buildCommandIndex } from "@/components/os/command-index";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildGlobalSchemas } from "@/lib/seo/json-ld";
import { fontVariables } from "./fonts";
import "./globals.css";
import "./os.css";

export const rootViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Quantex OS has one look: a dark desktop.
  themeColor: "#05070a",
  colorScheme: "dark",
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
      data-theme="dark"
      suppressHydrationWarning
      className={`${fontVariables} os antialiased`}
    >
      <head>
        <link rel="alternate" type="application/rss+xml" title="Quantex guides" href="/feed.xml" />
        <link rel="llms-txt" href="/llms.txt" />
      </head>
      <body
        suppressHydrationWarning
        className="os-body"
      >
        <JsonLd data={buildGlobalSchemas()} />
        <AppProviders>
          <OsShell lang={lang} index={buildCommandIndex(lang)}>
            {children}
          </OsShell>
        </AppProviders>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
