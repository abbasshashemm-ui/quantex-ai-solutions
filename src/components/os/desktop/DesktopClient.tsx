"use client";

import { useOs } from "../os-context";

/** Opens the assistant window. The chat itself loads only then. */
export function OpenAssistantButton({ label }: { label: string }) {
  const { openAssistant } = useOs();
  return (
    <button type="button" className="os-button os-button--primary" onClick={() => openAssistant()}>
      {label}
    </button>
  );
}
