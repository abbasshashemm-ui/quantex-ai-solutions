/** The chrome objects' names, and which one stands for each service (no three.js here). */
export type ObjectKind =
  | "mark"
  | "bubble"
  | "pyramid"
  | "gauge"
  | "cedar"
  | "globe"
  | "stairs"
  | "question"
  | "arrow"
  // The services, each in four parts (one per delivery step).
  | "screen"
  | "chat"
  | "gears"
  | "code"
  | "lens"
  | "layers";

/** Each service's object. */
export const SERVICE_OBJECT: Record<string, ObjectKind> = {
  "high-converting-websites": "screen",
  "custom-intelligent-chatbots": "chat",
  "business-process-automation": "gears",
  "custom-software-development": "code",
  seo: "lens",
  "custom-system-architectures": "layers",
};
