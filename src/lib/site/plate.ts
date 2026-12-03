/**
 * The studio's rating plate on the About page: what Quantex is and what it is
 * rated for, stamped like the plate on a machine. Every line is a claim the
 * About page backs up (clients, reply time, languages, ownership), so keep
 * them in step with `about.ts`. Stamped in English on every locale, as a
 * maker's plate is.
 */
export const PLATE = {
  title: "QUANTEX STUDIO",
  subtitle: "BUILT IN BEIRUT  ·  EST. 2024",
  rows: [
    { label: "SERIAL", value: "QX-0001" },
    { label: "BASED", value: "BEIRUT, LEBANON" },
    { label: "RATED", value: "10+ PAYING CLIENTS" },
    { label: "REPLY", value: "UNDER 24 H" },
    { label: "LANGUAGES", value: "EN · AR · FR" },
    { label: "LINE", value: "DIRECT · WHATSAPP" },
    { label: "OUTPUT", value: "WEBSITES · AI TOOLS · SOFTWARE · AUTOMATION", wide: true },
    { label: "OWNERSHIP", value: "100% YOURS" },
  ],
  signedLabel: "SIGNED",
  signature: "Abbas Hachem",
} as const;
