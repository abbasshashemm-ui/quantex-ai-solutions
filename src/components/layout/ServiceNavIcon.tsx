import type { NavServiceIcon } from "@/lib/services/data";

type ServiceNavIconProps = {
  icon: NavServiceIcon;
  className?: string;
};

/**
 * Where each service sits in the pyramid, from the base (0) to the apex (5):
 * the same order as the home page story and the service pages' viewport.
 */
const LAYER: Record<NavServiceIcon, number> = {
  layers: 0, // System design
  monitor: 1, // Websites
  search: 2, // SEO
  code: 3, // Custom software
  workflow: 4, // Automation
  chat: 5, // AI assistants
};

const APEX = 2;
const BASE = 21.5;
const HALF = 10.5;
const BANDS = 6;
const GAP = 0.85;
/** Fixed id: every copy of the gradient is identical, and useId differs between server and browser. */
const CHROME_ID = "quantex-layer-chrome";

const halfWidth = (y: number) => (HALF * (y - APEX)) / (BASE - APEX);

function band(k: number): string {
  const h = (BASE - APEX) / BANDS;
  const bottom = BASE - k * h;
  const top = k === BANDS - 1 ? APEX : bottom - h + GAP;
  const wb = halfWidth(bottom);
  const wt = halfWidth(top);
  const f = (n: number) => n.toFixed(2);
  return `M${f(12 - wb)} ${f(bottom)}H${f(12 + wb)}L${f(12 + wt)} ${f(top)}H${f(12 - wt)}Z`;
}

/**
 * A service's mark: the pyramid in six bands, with this service's layer in
 * chrome and the others dimmed.
 */
export function ServiceNavIcon({ icon, className = "h-5 w-5" }: ServiceNavIconProps) {
  const lit = LAYER[icon] ?? 0;
  return (
    <svg className={`layer-mark ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <defs>
        <linearGradient id={CHROME_ID} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#d4d4d1" />
          <stop offset="0.52" stopColor="#5a5a58" />
          <stop offset="0.66" stopColor="#a3a3a0" />
          <stop offset="1" stopColor="#f2f2ef" />
        </linearGradient>
      </defs>
      {Array.from({ length: BANDS }, (_, k) => (
        <path
          key={k}
          d={band(k)}
          fill={k === lit ? `url(#${CHROME_ID})` : "currentColor"}
          fillOpacity={k === lit ? 1 : 0.2}
        />
      ))}
    </svg>
  );
}
