import { AeoBlock } from "@/components/home/AeoBlock";
import { GuidesSection } from "@/components/home/GuidesSection";
import { SiteCheckBand } from "@/components/home/SiteCheckBand";
import { FaqSection } from "@/components/sections/FaqSection";
import { StoryHome } from "@/components/story/StoryHome";

/**
 * The home page: the chrome pyramid story, then the free site check and the
 * reading (guides, answers, questions) that search engines and AI assistants
 * quote.
 */
export function HomePage() {
  return (
    <>
      <StoryHome lang="en" />
      <SiteCheckBand />
      <GuidesSection />
      <AeoBlock />
      <FaqSection />
    </>
  );
}
