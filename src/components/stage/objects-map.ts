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
  "ai-for-clinics-lebanon": "chat",
  "ai-for-real-estate-lebanon": "stairs",
  "ai-for-restaurants-lebanon": "bubble",
  "ai-in-lebanon": "cedar",
  "get-recommended-by-chatgpt-and-ai-search": "question",
  "search-visibility-checklist": "lens",
  "seo-aeo-geo-explained": "globe",
};

/** The other pages that wait for an object, by path (after any language prefix). */
const PAGE_OBJECT: Record<string, ObjectKind> = {
  "/contact": "bubble",
  "/pricing": "stairs",
  "/ai-solutions": "mark",
  "/ai-solutions-lebanon": "cedar",
  "/work/eacml-copilot": "layers",
};

/** Service pages that open on their own scene, with no place for their object to land: nothing flies to them. */
const NO_LANDING = new Set(["business-process-automation", "custom-intelligent-chatbots", "custom-software-development", "seo", "custom-system-architectures"]);

/** The object that travels with a link to `pathname`, if that page has somewhere for it to land. */
export function routeObject(pathname: string): ObjectKind | undefined {
  const path = pathname.replace(/^\/(?:ar|fr)(?=\/|$)/, "").replace(/\/$/, "") || "/";
  const service = /^\/services\/([a-z-]+)$/.exec(path)?.[1];
  if (service) return NO_LANDING.has(service) ? undefined : SERVICE_OBJECT[service];
  const guide = /^\/insights\/([a-z0-9-]+)$/.exec(path)?.[1];
  if (guide) return GUIDE_OBJECT[guide] ?? "mark";
  return PAGE_OBJECT[path];
}
