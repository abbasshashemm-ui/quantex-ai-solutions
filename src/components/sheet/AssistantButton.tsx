"use client";

import type { ReactNode } from "react";
import { openAssistant } from "./assistant-event";

/** Opens the live assistant sheet. */
export function AssistantButton({ children, className = "btn" }: { children: ReactNode; className?: string }) {
  return (
    <button type="button" className={className} onClick={openAssistant}>
      {children}
    </button>
  );
}
