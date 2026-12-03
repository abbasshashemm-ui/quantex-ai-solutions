import Image from "next/image";
import Link from "next/link";
import { PROJECTS } from "@/lib/projects/data";

/** Work, as an app: every shipped project, then the one in progress. */
export function WorkApp() {
  const shipped = PROJECTS.filter((project) => project.status !== "in-progress");
  const building = PROJECTS.filter((project) => project.status === "in-progress");

  return (
    <div className="os-app">
      <header className="os-app__head">
        <p className="os-app__kicker">Selected work</p>
        <h1 className="os-app__title">Work we have shipped</h1>
        <p className="os-app__lede">Websites and apps running today for businesses in Lebanon and the region.</p>
      </header>

      <ul className="os-gallery">
        {shipped.map((project) => (
          <li key={project.id} id={project.slug} className="os-gallery__item">
            <figure className="os-gallery__frame">
              <span className="os-gallery__address" dir="ltr">{project.url}</span>
              {project.imageSrc ? (
                <Image
                  src={project.imageSrc}
                  alt={project.imageAlt ?? project.title}
                  width={project.imageWidth ?? 1600}
                  height={project.imageHeight ?? 1000}
                  sizes="(min-width: 1100px) 520px, 100vw"
                  className="os-gallery__image"
                />
              ) : null}
            </figure>
            <div className="os-gallery__text">
              <p className="os-gallery__tags">{project.tags.join(" · ")}</p>
              <h2 className="os-gallery__name">{project.title}</h2>
              <p>{project.description}</p>
              {project.sampleData ? <p className="os-gallery__note">The screenshot shows sample figures, not the client&apos;s own.</p> : null}
              {project.href ? (
                <a href={project.href} target="_blank" rel="noopener noreferrer" className="os-link">
                  Visit {project.url} <span aria-hidden>↗</span>
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      {building.map((project) => (
        <section key={project.id} className="os-card os-card--wide" aria-labelledby={`${project.slug}-title`}>
          <p className="os-app__kicker">In progress · {project.tags.join(" · ")}</p>
          <h2 id={`${project.slug}-title`} className="os-card__title">{project.title}</h2>
          <p>{project.description}</p>
          {project.highlights ? (
            <ul className="os-ticks">
              {project.highlights.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          <Link href={`/work/${project.slug}`} className="os-link">
            See the project <span aria-hidden>→</span>
          </Link>
        </section>
      ))}
    </div>
  );
}
