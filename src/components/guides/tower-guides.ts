import { getGuideGroups, type Lang } from "@/lib/articles";
import type { TowerGuide } from "./GuideTower";

/** The short group names engraved on the tablets. */
const ENGRAVED: Record<string, { en: string; ar: string }> = {
  private: { en: "Private AI", ar: "ذكاء خاص" },
  business: { en: "Plan and buy", ar: "خطّط واشترِ" },
  industries: { en: "Industries", ar: "القطاعات" },
  search: { en: "Search", ar: "البحث" },
  more: { en: "More", ar: "المزيد" },
};

/** Each group's metal, so a topic keeps its finish wherever its guides appear. */
const FINISH: Record<string, number> = { private: 0, business: 1, industries: 2, search: 0, more: 1 };

/**
 * The guides as tower cartridges, in the order given by `hrefs` (default: every
 * guide, group by group). A change of group opens a wider gap in the tower.
 */
export function towerGuides(lang: Lang, hrefs?: readonly string[]): TowerGuide[] {
  const groups = getGuideGroups(lang);
  const all = groups.flatMap((group) =>
    group.items.map((item) => ({
      href: item.href,
      title: item.title,
      readingTime: item.readingTime,
      group: ENGRAVED[group.id]?.[lang] ?? group.label,
      groupId: group.id,
    })),
  );
  const picked = hrefs ? hrefs.flatMap((href) => all.filter((g) => g.href === href)) : all;
  let groupIndex = 0;
  return picked.map((g, i) => {
    if (i > 0 && g.groupId !== picked[i - 1].groupId) groupIndex += 1;
    return {
      href: g.href,
      title: g.title,
      readingTime: g.readingTime,
      group: g.group,
      groupIndex,
      finish: FINISH[g.groupId] ?? 0,
    };
  });
}
