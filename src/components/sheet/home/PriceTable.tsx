"use client";

import { LocalLink } from "@/components/ui/LocalLink";
import { getProfile } from "@/lib/visitor/profiles";
import { useVisitorAnswer } from "@/lib/visitor/store";

export type PriceRow = {
  slug: string;
  label: string;
  tagline: string;
  from: string;
  /** Plans in this service, so an answer can name the one to start with. */
  plans: { id: string; name: string; price: string }[];
};

/**
 * The six services with where each starts. Once the visitor has answered,
 * the two that matter most for their business are marked, with the plan to
 * start on and its price, so the table and the answer never disagree.
 */
export function PriceTable({ rows }: { rows: PriceRow[] }) {
  const answer = useVisitorAnswer();
  const profile = answer ? getProfile(answer.profile) : null;
  const marked = profile ? profile.services.slice(0, 2) : [];

  return (
    <table className="tbl">
      <caption className="sr-only">Services and starting prices, in US dollars</caption>
      <tbody>
        {rows.map((row, index) => {
          const on = marked.includes(row.slug);
          const plan = on ? row.plans.find((p) => profile?.plans.includes(p.id)) : undefined;
          return (
            <tr key={row.slug} className={on ? "on" : undefined}>
              <td className="mono dim">{String(index + 1).padStart(2, "0")}</td>
              <td>
                <LocalLink href={`/services/${row.slug}`} data-conversion="service_click" data-conversion-location="home_prices">
                  {row.label}
                </LocalLink>
                {on ? <span className="here">← Start here{plan ? `: ${plan.name}` : ""}</span> : null}
              </td>
              <td className="d dim">{row.tagline}</td>
              <td className="p">{plan ? plan.price : row.from}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
