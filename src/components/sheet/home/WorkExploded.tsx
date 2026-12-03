import Image from "next/image";
import { LocalLink } from "@/components/ui/LocalLink";
import { PROJECTS, type Project } from "@/lib/projects/data";
import { InView } from "../InView";

/**
 * Bottom to top. These are what every client is handed (BRAND.md, "Proof":
 * you own the code, domain and accounts). If a project is ever hosted on a
 * Quantex account instead, change its layer here before showing it.
 */
const LAYERS = [
  { name: "Domain", lines: ["Registered in", "the client's name."] },
  { name: "Hosting", lines: ["The client's own account.", "We are added as users."] },
  { name: "Code", lines: ["Full source in the client's", "repository, documented."] },
  { name: "Analytics", lines: ["The client's account.", "The numbers are theirs."] },
  { name: "Design", lines: ["Drawn for one business.", "No template underneath."] },
] as const;

const W = 320;
const D = 200;
const OX = 200;
const OY = 470;
const LX = 600;
/** A point on a layer lying flat, seen from above at an angle. */
const P = (u: number, v: number) => [OX + (u - v) * 0.866, OY + (u + v) * 0.5] as const;
const FLAT = `matrix(0.866,0.5,-0.866,0.5,${OX},${OY})`;

function LayerArt({ index, project }: { index: number; project: Project }) {
  switch (index) {
    case 0:
      return (
        <text x="96" y="188" fontSize="30" fontWeight="700" fill="#111214">
          {project.url}
        </text>
      );
    case 1:
      return (
        <g stroke="#111214" fill="none">
          {[0, 1, 2, 3].map((k) => (
            <g key={k}>
              <rect x={30 + k * 70} y="40" width="50" height="120" />
              <path d={`M${30 + k * 70} 70h50M${30 + k * 70} 100h50M${30 + k * 70} 130h50`} />
            </g>
          ))}
        </g>
      );
    case 2:
      return (
        <g fill="#2e3034">
          {[160, 120, 200, 90, 170, 140, 60, 180, 110, 150].map((w, k) => (
            <rect key={k} x={30 + (k % 3) * 18} y={28 + k * 16} width={w} height="6" />
          ))}
        </g>
      );
    case 3:
      return (
        <g fill="#2e3034">
          {[40, 62, 55, 90, 78, 120, 104].map((h, k) => (
            <rect key={k} x={40 + k * 36} y={170 - h} width="22" height={h} />
          ))}
          <path d="M30 175h270" stroke="#111214" />
        </g>
      );
    default:
      return project.imageSrc ? (
        <image href={project.imageSrc} width={W} height={D} preserveAspectRatio="xMidYMin slice" />
      ) : null;
  }
}

export function WorkExploded() {
  const lead = PROJECTS.find((p) => p.id === "bahira");
  const rest = ["almanya", "chandelier-solderie", "trago"].flatMap((id) => PROJECTS.filter((p) => p.id === id));
  if (!lead) return null;
  const outline = [P(0, 0), P(W, 0), P(W, D), P(0, D)].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [rx, ry] = P(W, 0);

  return (
    <section className="band work" id="work" aria-labelledby="work-title">
      <p className="tag mono">
        <span>The proof</span>
      </p>
      <InView className="xw">
        <div>
          <h2 id="work-title" className="h">
            Work we have shipped.
          </h2>
          <p className="lede">
            {lead.title}: {lead.description} Taken apart, it is five layers, and every one of them belongs to the client.
          </p>
          <p className="own">
            Fire us any time. <em>You keep everything.</em>
          </p>
          <p className="mono dim" style={{ marginTop: 24 }}>
            Fig. 2 — {lead.url}, taken apart
          </p>
        </div>
        <div>
          <svg className="xsvg" viewBox="0 70 860 640" role="img" aria-label={`${lead.title} website, drawn as five separate layers, each owned by the client`}>
            {LAYERS.map((layer, i) => (
              <g key={layer.name} className="ly" style={{ ["--i" as string]: i }}>
                <polygon points={outline} fill="#fff" fillOpacity="0.86" stroke="#111214" strokeWidth="1.5" />
                <g transform={FLAT}>
                  <LayerArt index={i} project={lead} />
                </g>
                <g className="lab">
                  <path d={`M${(rx + 6).toFixed(1)} ${ry}H${LX - 8}`} stroke="#111214" strokeDasharray="3 3" />
                  <circle cx={rx} cy={ry} r="3.5" fill="#ff4a1c" />
                  <text x={LX} y={ry - 22} className="t" fill="#111214">
                    {layer.name}
                  </text>
                  <text x={LX} y={ry - 2} fill="#2e3034">
                    {layer.lines[0]}
                  </text>
                  <text x={LX} y={ry + 16} fill="#2e3034">
                    {layer.lines[1]}
                  </text>
                  <text x={LX} y={ry + 36} className="st">
                    ✓ OWNED BY CLIENT
                  </text>
                </g>
              </g>
            ))}
          </svg>
          <ol className="xlist">
            {[...LAYERS].reverse().map((layer) => (
              <li key={layer.name}>
                <b>{layer.name}</b>
                {layer.lines.join(" ")} <span className="mono">✓ Owned by client</span>
              </li>
            ))}
          </ol>
        </div>
      </InView>

      <ul className="strip">
        {rest.map((project) => (
          <li key={project.id}>
            <LocalLink href={`/work#${project.slug}`} className="frame">
              <span className="addr mono dim" dir="ltr">
                {project.url}
              </span>
              {project.imageSrc ? (
                <Image
                  src={project.imageSrc}
                  alt={project.imageAlt ?? project.title}
                  width={project.imageWidth ?? 1600}
                  height={project.imageHeight ?? 1000}
                  sizes="(min-width: 900px) 30vw, 100vw"
                />
              ) : null}
              <p>
                <b>{project.title}</b>
              </p>
            </LocalLink>
          </li>
        ))}
      </ul>
      <LocalLink href="/work" className="more">
        All the work <span aria-hidden>→</span>
      </LocalLink>
    </section>
  );
}
