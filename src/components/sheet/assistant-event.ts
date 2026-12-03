/** Dispatch on window to open the live assistant from anywhere on the page. */
export const ASSISTANT_EVENT = "quantex:assistant";

export function openAssistant() {
  window.dispatchEvent(new Event(ASSISTANT_EVENT));
}
