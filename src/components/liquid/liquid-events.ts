// Kept apart from the scene, so code that only sends the event never pulls
// three.js into its bundle.

/** Dispatched on window when the visitor's question is answered. */
export const LIQUID_PULSE_EVENT = "quantex:liquid-pulse";

export function pulseLiquid() {
  window.dispatchEvent(new Event(LIQUID_PULSE_EVENT));
}
