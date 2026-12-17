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

/** Each guide's object, by what it is about. */
export const GUIDE_OBJECT: Record<string, ObjectKind> = {
  "ai-document-processing": "gears",
  "ai-drawing-compliance-checks": "gauge",
  "ai-for-clinics-lebanon": "chat",
  "ai-for-real-estate-lebanon": "stairs",
  "ai-for-restaurants-lebanon": "bubble",
  "ai-in-lebanon": "cedar",
  "get-recommended-by-chatgpt-and-ai-search": "question",
  "on-premises-ai-guide": "layers",
  "search-visibility-checklist": "lens",
  "seo-aeo-geo-explained": "globe",
  "two-week-ai-pilot": "stairs",
  "whatsapp-ai-assistant-cost": "bubble",
  "why-our-ai-never-decides": "arrow",
};
