"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const ChatWidget = dynamic(
  () => import("./ChatWidget").then((module) => ({ default: module.ChatWidget })),
  { ssr: false },
);

/** The pinned story fills these pages' first screens, and its own links sit where the launcher would. */
const STORY_PAGES = new Set(["/", "/ar", "/fr", "/prototype"]);
/** The assistants page is a conversation with the assistant already, with its own bar to ask from. */
const OWN_CHAT = /^(?:\/(?:ar|fr))?\/services\/custom-intelligent-chatbots$/;

export function ChatWidgetGate() {
  const pathname = usePathname();
  const path = pathname.replace(/(.)\/$/, "$1");
  if (STORY_PAGES.has(path) || OWN_CHAT.test(path)) return null;
  return <ChatWidget />;
}
