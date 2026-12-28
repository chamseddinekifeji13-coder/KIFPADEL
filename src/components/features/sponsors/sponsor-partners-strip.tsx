import { isPublicSponsor } from "@/domain/rules/public-sponsor-visibility";
import type { SponsorRow } from "@/modules/sponsors/repository";
import { SponsorLogoTile } from "@/components/features/sponsors/sponsor-logo-tile";

type Props = {
  sponsors: SponsorRow[];
  title: string;
  className?: string;
};

export function SponsorPartnersStrip({ sponsors, title, className = "" }: Props) {
  sponsors = sponsors.filter(isPublicSponsor);
  if (sponsors.length === 0) return null;

  return (
    <section className={`space-y-5 ${className}`} aria-label={title}>
      <p className="text-center text-[10px] font-black uppercase tracking-[0.2em] text-foreground-muted">
        {title}
      </p>
      <div className="rounded-[1.75rem] border border-border/60 bg-surface px-4 py-5 sm:px-6">
        <ul className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
          {sponsors.map((sponsor) => (
            <li key={sponsor.id}>
              <SponsorLogoTile
                name={sponsor.name}
                logoUrl={sponsor.logo_url}
                websiteUrl={sponsor.website_url}
                size="md"
                variant="light"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
