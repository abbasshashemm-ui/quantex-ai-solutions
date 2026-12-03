import Image from "next/image";
import Link from "next/link";
import { PROJECTS } from "@/lib/projects/data";

/** Every shipped project as a frame on the sheet, then the one in progress. */
export function WorkPage() {
  const shipped = PROJECTS.filter((project) => project.status !== "in-progress");
  const building = PROJECTS.filter((project) => project.status === "in-progress");

  return (
    <>
      <span className="spine" aria-hidden />
      <section className="band phead" aria-labelledby="work-title">
        <p className="tag mono">
          <span>Work</span>
        </p>
        <h1 id="work-title" className="h">
          Work we have shipped. <em>No two alike.</em>
        </h1>
        <p className="lede">Websites and apps running today for businesses in Lebanon and the region.</p>
      </section>

      <section className="band" style={{ paddingTop: 0 }} aria-label="Projects">
        <ol className="plist">
          {shipped.map((project, index) => (
            <li key={project.id} id={project.slug}>
              <figure className="frame">
                <span className="addr mono dim" dir="ltr">
                  {project.url}
                </span>
                {project.imageSrc ? (
                  <Image
                    src={project.imageSrc}
                    alt={project.imageAlt ?? project.title}
                    width={project.imageWidth ?? 1600}
                    height={project.imageHeight ?? 1000}
                    sizes="(min-width: 900px) 55vw, 100vw"
                    priority={index === 0}
                  />
                ) : null}
              </figure>
              <div>
                <p className="mono dim">
                  {String(index + 1).padStart(2, "0")} · {project.tags.join(" · ")}
                </p>
                <h2>{project.title}</h2>
                <p>{project.description}</p>
                {project.sampleData ? <p className="mono dim">The screenshot shows sample figures, not the client&apos;s own.</p> : null}
                {project.href ? (
                  <a href={project.href} target="_blank" rel="noopener noreferrer" className="more">
                    Visit {project.url} <span aria-hidden>↗</span>
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {building.map((project) => (
        <section key={project.id} className="band ai" aria-labelledby={`${project.slug}-title`}>
          <p className="tag mono">
            <span>In progress</span>
          </p>
          <div>
            <p className="mono" style={{ marginTop: 34 }}>
              {project.tags.join(" · ")}
            </p>
            <h2 id={`${project.slug}-title`} style={{ marginTop: 10 }}>
              {project.title}
            </h2>
            <p className="lede">{project.description}</p>
            <Link href={`/work/${project.slug}`} className="btn btn--sig" style={{ marginTop: 28 }}>
              See the project →
            </Link>
          </div>
          {project.highlights ? (
            <ul className="ticks">
              {project.highlights.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </>
  );
}
