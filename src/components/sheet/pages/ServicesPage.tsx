import Link from "next/link";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import { PRICE_GROUPS } from "@/lib/pricing/data";
import { SERVICES } from "@/lib/services/data";

/** The six services, each with what it covers and where it starts. */
export function ServicesPage() {
  const fromPrice = (slug: string) => {
    const plan = PRICE_GROUPS.find((group) => group.serviceSlug === slug)?.plans[0];
    if (!plan) return null;
    const base = plan.price.startsWith("From") ? plan.price : `From ${plan.price}`;
    return plan.period ? `${base} ${plan.period}` : base;
  };

  return (
    <>
      <span className="spine" aria-hidden />
      <section className="band phead" aria-labelledby="services-title">
        <p className="tag mono">
          <span>Services</span>
        </p>
        <h1 id="services-title" className="h">
          Six things we build. <em>They work together.</em>
        </h1>
        <p className="lede">
          Start with a website and an assistant, or pick exactly what you need.
        </p>
      </section>

      <section className="band" style={{ paddingTop: 0 }} aria-label="Services">
        <ol className="slist">
          {[...SERVICES]
            .sort((a, b) => a.index - b.index)
            .map((service) => {
              const price = fromPrice(service.slug);
              return (
                <li key={service.slug}>
                  <span className="mono dim">{String(service.index + 1).padStart(2, "0")}</span>
                  <div>
                    <h2>
                      <Link
                        href={`/services/${service.slug}`}
                        data-conversion={CONVERSION_EVENTS.SERVICE_CLICK}
                        data-conversion-location="services_page"
                      >
                        {service.nav.label}
                      </Link>
                    </h2>
                    <p className="dim">{service.nav.tagline}</p>
                    <p>{service.description}</p>
                    <ul className="chips">
                      {service.detail.highlights.map((highlight) => (
                        <li key={highlight}>{highlight}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="sp">{price ?? "Quoted after a short call"}</p>
                </li>
              );
            })}
        </ol>
        <p style={{ marginTop: 32 }}>
          Not sure which you need?{" "}
          <Link href="/pricing" className="more" style={{ marginTop: 0 }}>
            See all prices
          </Link>{" "}
          or{" "}
          <Link href="/contact" className="more" style={{ marginTop: 0 }}>
            tell us about your business
          </Link>
          .
        </p>
      </section>
    </>
  );
}
