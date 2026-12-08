"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const ChatWidget = dynamic(
  () => import("./ChatWidget").then((module) => ({ default: module.ChatWidget })),
  { ssr: false },
);

/** The pinned story fills these pages' first screens, and its own links sit where the launcher would. */
const STORY_PAGES = new Set(["/", "/ar", "/fr", "/prototype"]);

export function ChatWidgetGate() {
  const pathname = usePathname();
  if (STORY_PAGES.has(pathname.replace(/(.)\/$/, "$1"))) return null;
  return <ChatWidget />;
}
