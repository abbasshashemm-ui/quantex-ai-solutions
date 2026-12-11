"use client";

import { useCallback } from "react";
import { StageView } from "./StageView";
import { GUIDE_OBJECT } from "./objects-map";

/** A guide's small chrome object in its header, turning slowly. Nothing more: the page is for reading. */
export function ArticleObject({ slug }: { slug: string }) {
  const kind = GUIDE_OBJECT[slug] ?? "mark";
  const load = useCallback(() => import("./object-view").then((m) => m.objectView(kind)), [kind]);
  return <StageView className="article-object" load={load} land={kind} landFill={0.69} />;
}
