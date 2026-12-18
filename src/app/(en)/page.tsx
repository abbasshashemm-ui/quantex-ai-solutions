import { HomePage } from "@/components/pages/HomePage";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl, createPageMetadata } from "@/lib/seo/metadata";
import { buildHomePageSchemas } from "@/lib/seo/json-ld";

export const dynamic = "force-static";

export const metadata = createPageMetadata({
  title: "Quantex | Private AI, automation and websites from Beirut",
  description:
    "Quantex builds AI that checks documents, answers customers and runs on your own servers when it has to. Also automation, software and websites. Reply in 24 hours.",
  path: "/",
  languages: {
    en: absoluteUrl("/"),
    ar: absoluteUrl("/ar"),
    fr: absoluteUrl("/fr"),
    "x-default": absoluteUrl("/"),
  },
  keywords: [
    "web development Lebanon",
    "AI chatbots Beirut",
    "WhatsApp chatbot Lebanon",
    "website design Beirut",
    "Quantex AI Solutions",
  ],
});

export default function Home() {
  return (
    <>
      <JsonLd data={buildHomePageSchemas()} />
      <HomePage />
    </>
  );
}
