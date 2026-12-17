// Real modification dates for the sitemap. Articles carry their own
// `dateModified`, the service pages share one date, and every other page uses
// the first date below. Bump a date when its pages' content changes so
// crawlers see an honest signal, not the build time.
export const SITE_CONTENT_UPDATED = "2026-10-08";
/** The service pages, in every language: last rewritten on this day. */
export const SERVICES_UPDATED = "2026-12-17";
/** The work page, in both its languages: first published on this day. */
export const WORK_UPDATED = "2026-12-17";

export function toDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}
