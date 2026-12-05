"use client";

import { useCallback } from "react";
import { StageView } from "./StageView";

/** The 404 page's broken triangle, mended by the pointer. */
export function ShatteredMark() {
  const load = useCallback(() => import("./shatter-view").then((m) => m.shatterView()), []);
  return <StageView className="shattered-mark" load={load} />;
}
