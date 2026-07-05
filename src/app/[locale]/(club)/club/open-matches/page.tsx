import Link from "next/link";
import type { Metadata } from "next";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { notFound } from "next/navigation";
import { requireUser } from "@/modules/auth/guards/require-user";
import { clubService } from "@/modules/clubs/service";
import { matchService } from "@/modules/matches/service";
import { MatchCard } from "@/components/features/matches/match-card";
import type { MatchGenderType } from "@/domain/types/core";

type ClubOpenMatchesPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: ClubOpenMatchesPageProps): Promise<Metadata> {
  const { locale } = await params;
  const dictionary = await getDictionary(locale as Locale);
  return {
    title: dictionary.club.openMatchesTitle,
    description: dictionary.club.openMatchesSubtitle,
  };
}

export default async function ClubOpenMatchesPage({ params }: ClubOpenMatchesPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = await getDictionary(locale as Locale);
  const labels = dictionary.club;
  const playerLabels = dictionary.player;

  const user = await requireUser({ locale, redirectPath: "club/open-matches" });
  const managedClub = await clubService.getManagedClub(user.id);

  if (!managedClub) {
    return (
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--foreground-muted)]">
        {labels.noClubAccessSubtitle}
      </div>
    );
  }

  const matches = await matchService.getOpenMatchesByClub(managedClub.id, null);

  const matchTypeUi = {
    labelByType: {
      all: playerLabels.matchTypeLabelAll,
      men_only: playerLabels.matchTypeLabelMenOnly,
      women_only: playerLabels.matchTypeLabelWomenOnly,
      mixed: playerLabels.matchTypeLabelMixed,
    } as Record<MatchGenderType, string>,
    titleByType: {
      all: playerLabels.matchTypeTitleAll,
      men_only: playerLabels.matchTypeTitleMenOnly,
      women_only: playerLabels.matchTypeTitleWomenOnly,
      mixed: playerLabels.matchTypeTitleMixed,
    } as Record<MatchGenderType, string>,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">{labels.openMatchesTitle}</h1>
          <p className="text-[var(--foreground-muted)] text-sm mt-1">{labels.openMatchesSubtitle}</p>
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--gold)]">
          {matches.length} {labels.openMatchesCount}
        </p>
      </div>

      {matches.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-sm text-[var(--foreground-muted)]">{labels.openMatchesEmpty}</p>
          <Link
            href={`/${locale}/play-now`}
            className="mt-4 inline-block text-xs font-bold text-[var(--gold)] hover:underline"
          >
            {locale === "en" ? "View public play-now list ↗" : "Voir la liste publique Play-now ↗"}
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {matches.map((match) => (
            <MatchCard
              key={match.id}
              locale={locale}
              matchTypeUi={matchTypeUi}
              match={{
                id: match.id,
                starts_at: match.starts_at,
                clubName: match.clubName,
                clubCity: match.clubs?.city?.trim() || managedClub.city || "Tunis",
                clubAddress: match.clubAddress,
                playerCount: match.playerCount,
                price_per_player: match.price_per_player ?? 0,
                match_gender_type: match.match_gender_type,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
