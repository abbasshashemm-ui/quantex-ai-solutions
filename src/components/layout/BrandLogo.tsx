import { getImageProps } from "next/image";

type BrandLogoProps = {
  className?: string;
  priority?: boolean;
  variant?: "full" | "mark";
};

/** Dark artwork for the light theme, light artwork for the dark theme. */
const MARK = {
  light: "/quantex-mark-dark.png",
  dark: "/quantex-mark.png",
  alt: "Quantex",
  width: 40,
  height: 40,
  sizes: "40px",
  className: "h-9 w-auto",
} as const;

const CHROME_ID = "quantex-wordmark-chrome";

export function BrandLogo({
  className,
  priority = false,
  variant = "full",
}: BrandLogoProps) {
  // The wordmark is live text beside a drawn triangle, so it needs no image.
  // The triangle carries the same Y2K chrome as the letters (--chrome-y2k).
  // A fixed id: the header and footer copies are identical, and useId gave
  // the server and the browser different ids (a hydration mismatch).
  if (variant === "full") {
    return (
      <span className={`brand-wordmark ${className ?? ""}`}>
        <svg viewBox="0 0 20 18" aria-hidden className="brand-wordmark__mark">
          <defs>
            <linearGradient id={CHROME_ID} x1="0" y1="1" x2="0" y2="17" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#fff" />
              <stop offset="0.3" stopColor="#e4e4e1" />
              <stop offset="0.47" stopColor="#9c9c98" />
              <stop offset="0.52" stopColor="#3c3c3a" />
              <stop offset="0.62" stopColor="#7a7a77" />
              <stop offset="0.84" stopColor="#dcdcd8" />
              <stop offset="1" stopColor="#fff" />
            </linearGradient>
          </defs>
          <path d="M10 1 19 17H1Z" fill="none" stroke={`url(#${CHROME_ID})`} strokeWidth="2" strokeLinejoin="round" />
        </svg>
        Quantex
      </span>
    );
  }

  const shared = {
    alt: MARK.alt,
    width: MARK.width,
    height: MARK.height,
    sizes: MARK.sizes,
    quality: 70,
    priority,
  };
  const { props: dark } = getImageProps({
    ...shared,
    priority: false,
    src: MARK.dark,
  });
  const { props: light } = getImageProps({ ...shared, src: MARK.light });
  const size = className ?? MARK.className;

  // Both are in the page and CSS shows the one for the current theme (the
  // theme can change without a reload, which <picture> could not follow).
  // Only the light file is preloaded; the dark one is lazy, so it is fetched
  // only once it is shown.
  /* eslint-disable @next/next/no-img-element -- props come from getImageProps */
  return (
    <>
      <img {...light} alt={MARK.alt} className={`${size} brand-logo-light`} />
      <img {...dark} alt="" className={`${size} brand-logo-dark`} />
    </>
  );
  /* eslint-enable @next/next/no-img-element */
}
