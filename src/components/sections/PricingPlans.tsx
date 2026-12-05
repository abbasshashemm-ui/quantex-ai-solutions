import { LocalLink as Link } from "@/components/ui/LocalLink";
import { CONVERSION_EVENTS } from "@/lib/analytics/events";
import type { PriceGroup } from "@/lib/pricing/data";
import { PriceBlocks } from "@/components/stage/PriceBlocks";

// Keep "$700" reading left-to-right inside Arabic text.
function Money({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$[\d,]+)/).map((part, i) =>
        part.startsWith("$") ? (
          <bdi key={i} dir="ltr">
            {part}
          </bdi>
        ) : (
          part
        ),
      )}
    </>
  );
}

export function PricingPlans({
  group,
  headingLevel = 2,
  lang = "en",
}: {
  group: PriceGroup;
  headingLevel?: 2 | 3;
  lang?: "en" | "ar" | "fr";
}) {
  const ar = lang === "ar";
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section aria-labelledby={`price-${group.id}`}>
      <Heading
        id={`price-${group.id}`}
        className="alu-display page-h2"
      >
        {group.title}
      </Heading>
      <p className="mt-3 max-w-2xl text-base text-foreground/80">{group.intro}</p>
      <PriceBlocks plans={group.plans.length} featured={group.plans.findIndex((p) => p.featured)} />
      <ul
        className={`price-cols mt-4 grid gap-x-10 gap-y-12 ${
          group.plans.length === 3 ? "lg:grid-cols-3" : "md:grid-cols-2"
        }`}
      >
        {group.plans.map((plan) => (
          <li
            key={plan.id}
            className={`price-col flex flex-col${plan.featured ? " price-col--featured" : ""}`}
          >
            <p className="page-label">
              {plan.name}
              {plan.featured ? (ar ? " · الأكثر اختياراً" : lang === "fr" ? " · Le plus choisi" : " · Most chosen") : ""}
            </p>
            <p className="price-col__price">
              <Money text={plan.price} />
              {plan.period ? <span className="price-col__period">{plan.period}</span> : null}
            </p>
            {plan.setup ? (
              <p className="mt-1 text-sm text-foreground/70"><Money text={plan.setup} /></p>
            ) : null}
            <p className="mt-4 text-sm text-foreground/85">{plan.blurb}</p>
            <ul className="price-col__features">
              {plan.features.map((f) => (
                <li key={f}>
                  <Money text={f} />
                </li>
              ))}
            </ul>
            <Link
              href="/contact"
              data-interactive
              data-conversion={CONVERSION_EVENTS.PRICING_PLAN_CLICK}
              data-conversion-location={`pricing_${plan.id}`}
              className="aeo-link price-col__cta"
            >
              {ar ? "ابدأ الآن" : lang === "fr" ? "Commencer" : "Get started"}{" "}
              <span aria-hidden>{ar ? "←" : "→"}</span>
            </Link>
          </li>
        ))}
      </ul>
      {group.note ? (
        <p className="mt-4 text-sm text-foreground/70"><Money text={group.note} /></p>
      ) : null}
    </section>
  );
}
