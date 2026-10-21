import { PortfolioContent } from "@/components/portfolio/PortfolioContent";
import { PortfolioHero } from "@/components/portfolio/PortfolioHero";
import { DATA } from "@/data/resume";

export default function Page() {
  return (
    <main>
      <PortfolioHero
        name={DATA.name}
        location={DATA.location}
        contactHref={DATA.contact.social.LinkedIn.url}
      />
      <PortfolioContent />
    </main>
  );
}
