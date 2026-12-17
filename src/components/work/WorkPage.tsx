import Link from "next/link";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { PLATFORM_AR } from "@/lib/i18n/platform-ar";
import { PLATFORM, PLATFORM_PATH } from "@/lib/projects/platform";
import { FLAGSHIP_ID, getWorkProjects, OWN_IDS, WORK_AR, WORK_COPY, workAnchor, type WorkLang } from "@/lib/projects/work";
import { BOOK_MESSAGE, getServiceCopy } from "@/lib/services/copy";
import { bookCallHref, CONTACT } from "@/lib/site/contact";
import { FolioWorld } from "./FolioWorld";
import { ProjectFrame } from "./ProjectGallery";

/**
 * The work page: everything the studio has built, in one place. It opens on
 * its index beside a chrome flat file with a drawer for each project. The
 * flagship comes first, with its figures and the way to its case study, then
 * the client projects and the studio's own product, one to a row: the
 * screenshot, what it is, and where it lives if that is public. It closes on
 * the calls to action.
 */
export function WorkPage({ lang }: { lang: WorkLang }) {
  const t = WORK_COPY[lang];
  const rtl = lang === "ar";
  const ui = getServiceCopy(lang, "seo")?.ui;
  const flagship = lang === "ar" ? PLATFORM_AR : PLATFORM;
  const projects = getWorkProjects();
  const others = projects.filter((project) => project.id !== FLAGSHIP_ID);
  const groups = [
    { id: "folio-clients", title: t.client, projects: others.filter((project) => !OWN_IDS.includes(project.id)) },
    { id: "folio-own", title: t.own, projects: others.filter((project) => OWN_IDS.includes(project.id)) },
  ];
  const local = (path: string) => (rtl ? `/ar${path === "/" ? "" : path}` : path);
  const number = (n: number) => String(n).padStart(2, "0");
  const back = rtl ? "→" : "←";
  const arrow = rtl ? "←" : "→";
  const words = (id: string, description: string, tags: string[]) => (rtl ? (WORK_AR[id] ?? { description, tags }) : { description, tags });

  return (
    <article lang={lang} dir={rtl ? "rtl" : "ltr"} className={`folio-page${rtl ? " rtl-page" : ""}`}>
      <header className="folio-hero">
        <div className="folio-hero__text">
          <Link href={local("/")} data-interactive className="page-back">
            {back} {t.back}
          </Link>
          <p className="folio-code">
            {t.eyebrow} / {number(projects.length)} {t.projects}
          </p>
          <h1 className="alu-display folio-hero__title">{t.title}</h1>
          <p className="folio-hero__lede">{t.lede}</p>

          <nav aria-label={t.index}>
            <ol className="folio-index">
              {projects.map((project, i) => (
                <li key={project.id}>
                  <a href={`#${workAnchor(project)}`} data-folio-item data-interactive>
                    <span className="folio-code">{number(i + 1)}</span>
                    <span className="folio-index__name" dir="ltr">
                      {project.title}
                    </span>
                    <span className="folio-code folio-index__tag">{project.id === FLAGSHIP_ID ? t.flagship : words(project.id, "", project.tags).tags[0]}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
        <FolioWorld rtl={rtl} count={projects.length} />
      </header>

      <section id={workAnchor(projects[0])} className="folio-lead" aria-labelledby="folio-lead-title">
        <p className="folio-code folio-row__head">
          <span>{number(1)}</span>
          <span>{flagship.eyebrow}</span>
        </p>
        <h2 id="folio-lead-title" className="alu-display folio-lead__title" dir="ltr">
          {flagship.title}
        </h2>
        <p className="folio-lead__pitch">{flagship.pitch}</p>
        <dl className="folio-lead__stats">
          {flagship.stats.map((stat) => (
            <div key={stat.label}>
              <dd className="alu-display">
                <bdi>{stat.value}</bdi>
              </dd>
              <dt className="folio-code">{stat.label}</dt>
            </div>
          ))}
        </dl>
        <Link href={rtl ? `/ar${PLATFORM_PATH}` : PLATFORM_PATH} data-interactive className="btn-primary">
          {t.caseStudy}
        </Link>
      </section>

      {groups.map((group) => (
        <section key={group.id} aria-labelledby={group.id}>
          <h2 id={group.id} className="folio-code folio-list__title">
            {group.title}
          </h2>
          <ol className="folio-list">
            {group.projects.map((project) => {
              const { description, tags } = words(project.id, project.description, project.tags);
              return (
                <li key={project.id} id={workAnchor(project)} className="folio-row">
                  <p className="folio-code folio-row__head">
                    <span>{number(projects.indexOf(project) + 1)}</span>
                    <span>{tags.join(" · ")}</span>
                  </p>
                  <div className="folio-row__shot" data-reveal>
                    <ProjectFrame project={project} lead sampleLabel={t.sample} />
                  </div>
                  <div className="folio-row__text">
                    <h3 className="alu-display folio-row__title" dir="ltr">
                      {project.title}
                    </h3>
                    <p className="folio-row__body">{description}</p>
                    {project.href ? (
                      <a href={project.href} target="_blank" rel="noopener noreferrer" data-interactive className="folio-link">
                        {t.visit} <bdi dir="ltr">{project.url}</bdi> <span aria-hidden>↗</span>
                      </a>
                    ) : (
                      <p className="folio-code">{t.internal}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      {ui ? (
        <section className="folio-close" aria-labelledby="folio-close-title">
          <h2 id="folio-close-title" className="alu-display folio-close__title">
            {ui.readyTitle}
          </h2>
          <p className="folio-close__lead">{ui.readyLead}</p>
          <div className="folio-close__actions">
            <Link href={local("/contact")} data-interactive className="btn-primary">
              {ui.startProject}
            </Link>
            <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" data-interactive className="btn-secondary">
              {ui.whatsapp}
            </a>
            <a
              href={bookCallHref(BOOK_MESSAGE[lang])}
              target="_blank"
              rel="noopener noreferrer"
              data-interactive
              data-conversion={CONVERSION_EVENTS.BOOK_CALL_CLICK}
              data-conversion-location="work_cta"
              className="btn-secondary"
            >
              {ui.bookCall}
            </a>
          </div>
          <p className="folio-close__more">
            <Link href={local("/about")} data-interactive className="folio-link">
              {ui.aboutLink.label} {arrow}
            </Link>
          </p>
        </section>
      ) : null}
    </article>
  );
}
