import { AeoBlock } from "@/components/home/AeoBlock";
import { AssistantSection } from "@/components/home/AssistantSection";
import { ClosingCta } from "@/components/home/ClosingCta";
import { ForYouSection } from "@/components/home/ForYouSection";
import { GuidesSection } from "@/components/home/GuidesSection";
import { HomeOpening } from "@/components/home/HomeOpening";
import { SiteCheckBand } from "@/components/home/SiteCheckBand";
import { WorkSection } from "@/components/home/WorkSection";
import { FaqSection } from "@/components/sections/FaqSection";
import { ProcessSection } from "@/components/sections/ProcessSection";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { StatBand } from "@/components/sections/StatBand";

/**
 * The home page. It opens on the liquid metal world (the story and the
 * visitor's question), then the proof: work, services, the live assistant.
 */
export function HomePage() {
  return (
    <div className="home-liquid">
      <HomeOpening />
      <ForYouSection />
      <WorkSection />
      <ServicesSection />
      <AssistantSection />
      <StatBand />
      <ProcessSection />
      <SiteCheckBand />
      <GuidesSection />
      <AeoBlock />
      <FaqSection />
      <ClosingCta />
    </div>
  );
}
