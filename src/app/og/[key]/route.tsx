import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getOgPages } from "@/lib/seo/og-pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(getOgPages()).map((key) => ({ key }));
}

/** The site's Y2K chrome: bright top, a hard dark horizon just below the middle, bright base. */
const CHROME =
  "linear-gradient(180deg, #ffffff 0%, #e4e4e1 30%, #9c9c98 47%, #3c3c3a 52%, #7a7a77 62%, #dcdcd8 84%, #ffffff 100%)";

// TTF copies of the site's fonts: the image renderer cannot read woff2.
const font = (file: string) => readFile(path.join(process.cwd(), "src/app/og/fonts", file));

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  const page = getOgPages()[key];
  if (!page) return new Response("Not found", { status: 404 });

  const [serif, sans] = await Promise.all([
    font("instrument-serif-latin-400-normal.ttf"),
    font("instrument-sans-latin-400-normal.ttf"),
  ]);
  const size = page.title.length > 60 ? 64 : page.title.length > 36 ? 80 : 100;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 72px 60px",
          color: "#ebebeb",
          fontFamily: "Instrument Sans",
          background: "radial-gradient(ellipse at 50% 40%, #1c1c1c 0%, #161616 55%, #0b0b0b 100%)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 20,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#9a9a9a",
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "Instrument Serif",
              fontSize: 64,
              lineHeight: 1,
              letterSpacing: 0,
              backgroundImage: CHROME,
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            QUANTEX
          </div>
          <div style={{ display: "flex" }}>{page.eyebrow}</div>
        </div>

        <div
          style={{
            display: "flex",
            fontFamily: "Instrument Serif",
            fontSize: size,
            lineHeight: 1.02,
            letterSpacing: -1,
            maxWidth: 1000,
          }}
        >
          {page.title}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.24)",
            paddingTop: 22,
            fontSize: 22,
            color: "#9a9a9a",
          }}
        >
          <div style={{ display: "flex" }}>quantexai.solutions</div>
          <div style={{ display: "flex" }}>Beirut, Lebanon</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Instrument Serif", data: serif, weight: 400, style: "normal" },
        { name: "Instrument Sans", data: sans, weight: 400, style: "normal" },
      ],
    },
  );
}
