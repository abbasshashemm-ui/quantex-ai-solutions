import Link from "next/link";
import { SERVICES } from "@/lib/services/data";
import { PRICE_GROUPS } from "@/lib/pricing/data";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";

/** Services, as an app: the six things the studio builds, each with where it starts. */
export function ServicesApp() {
  const fromPrice = (slug: string) =>
    PRICE_GROUPS.find((group) => group.serviceSlug === slug)?.plans[0]?.price ?? null;

  return (
    <div className="os-app">
      <header className="os-app__head">
        <p className="os-app__kicker">What we build</p>
        <h1 className="os-app__title">One studio, six ways to grow</h1>
        <p className="os-app__lede">
          Start with a website and an assistant, or pick exactly what you need. Everything is designed to work together.
        </p>
      </header>

      <ul className="os-grid">
        {SERVICES.map((service) => {
          const price = fromPrice(service.slug);
          return (
            <li key={service.slug}>
              <Link
                href={`/services/${service.slug}`}
                className="os-card os-card--link"
                data-conversion={CONVERSION_EVENTS.SERVICE_CLICK}
                data-conversion-location="services_app"
              >
                <span className="os-card__index" aria-hidden>{String(service.index + 1).padStart(2, "0")}</span>
                <h2 className="os-card__title">{service.nav.label}</h2>
                <p className="os-card__tagline">{service.nav.tagline}</p>
                <p>{service.description}</p>
                <ul className="os-tags">
                  {service.detail.highlights.map((highlight) => (
                    <li key={highlight}>{highlight}</li>
                  ))}
                </ul>
                <span className="os-card__foot">
                  {price ? <span>{price}</span> : <span>Priced after a short call</span>}
                  <span aria-hidden>→</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="os-app__foot">
        Not sure which you need? <Link href="/pricing" className="os-link">See all prices</Link> or{" "}
        <Link href="/contact" className="os-link">tell us about your business</Link>.
      </p>
    </div>
  );
}
