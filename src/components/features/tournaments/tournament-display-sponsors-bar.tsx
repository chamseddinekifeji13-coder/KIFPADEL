import { isPublicSponsor } from "@/domain/rules/public-sponsor-visibility";
import type { SponsorRow } from "@/modules/sponsors/repository";
import { SponsorLogoTile } from "@/components/features/sponsors/sponsor-logo-tile";

type Props = {
  sponsors: SponsorRow[];
  title: string;
  variant?: "tv" | "inline" | "inline-light";
};

export function TournamentDisplaySponsorsBar({ sponsors, title, variant = "tv" }: Props) {
  sponsors = sponsors.filter(isPublicSponsor);
  if (sponsors.length === 0) {
    return null;
  }

  if (variant === "inline" || variant === "inline-light") {
    const light = variant === "inline-light";
    return (
      <section className="space-y-3" aria-label={title}>
        <p
          className={`text-[10px] font-black uppercase tracking-[0.2em] ${
            light ? "text-slate-500" : "text-white/40"
          }`}
        >
          {title}
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-4">
          {sponsors.map((sponsor) => (
            <li key={sponsor.id}>
              <SponsorLogoTile
                name={sponsor.name}
                logoUrl={sponsor.logo_url}
                websiteUrl={sponsor.website_url}
                size="md"
                variant={light ? "light" : "dark"}
              />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <footer
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/95 backdrop-blur-sm"
      aria-label={title}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-6 py-4 md:flex-row md:justify-between">
        <p className="shrink-0 text-[10px] font-black uppercase tracking-[0.25em] text-[var(--gold)]">
          {title}
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-5 md:justify-end">
          {sponsors.map((sponsor) => (
            <li key={sponsor.id}>
              <SponsorLogoTile
                name={sponsor.name}
                logoUrl={sponsor.logo_url}
                websiteUrl={sponsor.website_url}
                size="lg"
                variant="dark"
              />
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
