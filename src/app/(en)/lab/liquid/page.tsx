import type { Metadata } from "next";
import { LiquidWorld } from "@/components/lab/liquid/LiquidWorld";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-static";

// A design prototype: reachable by link, kept out of search and the sitemap.
export const metadata: Metadata = createPageMetadata({
  title: "Lab: liquid metal",
  description: "Design prototype: the Quantex home page as a world of liquid metal.",
  path: "/lab/liquid",
  noIndex: true,
});

export default function LiquidLabPage() {
  return <LiquidWorld />;
}
