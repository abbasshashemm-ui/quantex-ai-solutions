import type { AppGlyph } from "./apps";

/** Line icons for the apps, drawn on a 24-unit grid. */
const PATHS: Record<AppGlyph | "search" | "close" | "expand" | "shrink" | "send" | "menu", string> = {
  work: "M4 7.5h16v11H4zM9 7.5V5.5h6v2M4 12h16",
  services: "M5 5h5.5v5.5H5zM13.5 5H19v5.5h-5.5zM5 13.5h5.5V19H5zM13.5 13.5H19V19h-5.5z",
  assistant: "M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z",
  pricing: "M12 3.5v17M16.5 7.2c-.8-1.3-2.4-2-4.5-2-2.6 0-4.3 1.3-4.3 3.2 0 4.4 9 2.4 9 6.9 0 1.9-1.9 3.4-4.7 3.4-2.2 0-3.9-.8-4.8-2.3",
  guides: "M4.5 5.5c2.7-.6 5.2-.2 7.5 1.3v12c-2.3-1.5-4.8-1.9-7.5-1.3zM19.5 5.5c-2.7-.6-5.2-.2-7.5 1.3v12c2.3-1.5 4.8-1.9 7.5-1.3z",
  "site-check": "M12 20.5a8.5 8.5 0 1 1 8.5-8.5M12 12l4.5-3.5M17.5 16.5l2 2 3-3.5",
  about: "M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c.8-3.7 3.5-5.5 7-5.5s6.2 1.8 7 5.5",
  contact: "M4 6.5h16v11H4zM4.5 7l7.5 6 7.5-6",
  ai: "M8 8h8v8H8zM10 4.5V8M14 4.5V8M10 16v3.5M14 16v3.5M4.5 10H8M4.5 14H8M16 10h3.5M16 14h3.5",
  legal: "M7 3.5h7.5L18 7v13.5H7zM14 3.5V7.5h4M9.5 12h6M9.5 15.5h6",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20",
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  expand: "M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5l-6 6M4.5 19.5l6-6",
  shrink: "M19.5 10H14V4.5M4.5 14H10v5.5M14 10l6-6M10 14l-6 6",
  send: "M12 19V5M12 5l-6 6M12 5l6 6",
  menu: "M4.5 8h15M4.5 16h15",
};

export function Glyph({
  name,
  className,
}: {
  name: keyof typeof PATHS;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
