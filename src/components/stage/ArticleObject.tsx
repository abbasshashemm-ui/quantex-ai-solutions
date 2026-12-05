"use client";

import { useCallback } from "react";
import { StageView } from "./StageView";
import type { ObjectKind } from "./objects-map";

/** Each guide's object, by what it is about. */
const BY_SLUG: Record<string, ObjectKind> = {
  "ai-for-clinics-lebanon": "chat",
  "ai-for-real-estate-lebanon": "stairs",
  "ai-for-restaurants-lebanon": "bubble",
  "ai-in-lebanon": "cedar",
  "get-recommended-by-chatgpt-and-ai-search": "question",
  "search-visibility-checklist": "lens",
  "seo-aeo-geo-explained": "globe",
};

/** A guide's small chrome object in its header, turning slowly. Nothing more: the page is for reading. */
export function ArticleObject({ slug }: { slug: string }) {
  const kind = BY_SLUG[slug] ?? "mark";
  const load = useCallback(() => import("./object-view").then((m) => m.objectView(kind)), [kind]);
  return <StageView className="article-object" load={load} />;
}
