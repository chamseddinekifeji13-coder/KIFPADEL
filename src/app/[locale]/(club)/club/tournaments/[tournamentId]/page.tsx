import { ClubBackLink } from "@/components/layout/club-back-link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { requireUser } from "@/modules/auth/guards/require-user";
import { clubService } from "@/modules/clubs/service";
import {
  countBracketMatches,
  clubCanAccessTournament,
  getTournamentById,
  listEntriesWithDisplayNames,
  listParticipatingClubsForTournament,
  listSoloEntriesWithDisplayNames,
  listTournamentMatchesWithResults,
} from "@/modules/tournaments/repository";
import { canGenerateTournamentSchedule, parseTournamentCategories, tournamentCategoryLabel } from "@/domain/rules/tournament-categories";
import { formatTournamentFormatLabel } from "@/domain/rules/tournament-americano";
import { tournamentEntryFeeAmount } from "@/domain/rules/tournament-payment";
import { TournamentStaffPanel } from "@/app/[locale]/(club)/club/tournaments/[tournamentId]/tournament-staff-panel";
import { TournamentClubInvitePanel } from "@/app/[locale]/(club)/club/tournaments/[tournamentId]/tournament-club-invite-panel";
import { TournamentSponsorsPanel } from "@/app/[locale]/(club)/club/tournaments/[tournamentId]/tournament-sponsors-panel";
import {
  listActiveSponsorsForPublic,
  listSponsorsLinkedToTournament,
} from "@/modules/sponsors/repository";

type Props = { params: Promise<{ locale: string; tournamentId: string }> };

export default async function ClubTournamentDetailPage({ params }: Props) {
  const { locale, tournamentId } = await params;
  if (!isLocale(locale)) notFound();

  const dictionary = await getDictionary(locale as Locale);
  const clubLabels = dictionary.club;

  const user = await requireUser({ locale, redirectPath: `club/tournaments/${tournamentId}` });
  const managed = await clubService.getManagedClub(user.id);
  const tournament = await getTournamentById(tournamentId);

  if (!tournament || !managed) {
    notFound();
  }

  const accessRole = await clubCanAccessTournament(managed.id, tournament);
  if (!accessRole) {
    notFound();
  }

  const isHost = accessRole === "host";

  const [entries, soloEntries, matches, bracketCount, participatingClubs, tournamentSponsors, sponsorOptions] =
    await Promise.all([
    listEntriesWithDisplayNames(tournamentId),
    listSoloEntriesWithDisplayNames(tournamentId),
    listTournamentMatchesWithResults(tournamentId),
    countBracketMatches(tournamentId),
    listParticipatingClubsForTournament(tournamentId),
    listSponsorsLinkedToTournament(tournamentId),
    listActiveSponsorsForPublic(),
  ]);

  const configuredCategories = parseTournamentCategories(tournament.settings);

  const canGenerateSchedule =
    isHost &&
    tournament.status === "registration_open" &&
    bracketCount === 0 &&
    canGenerateTournamentSchedule(tournament.format, configuredCategories, entries, soloEntries);

  return (
    <div className="space-y-6">
      <ClubBackLink href={`/${locale}/club/tournaments`} label={clubLabels.navTournaments} />
      <header>
        <h1 className="text-2xl font-bold text-foreground">{tournament.title}</h1>
        <p className="text-sm text-[var(--foreground-muted)] mt-1 uppercase tracking-wide">
          {formatTournamentFormatLabel(tournament.format, locale)}
          {tournament.tournamentScope === "interclub" ? " · Inter-clubs" : ""} · {tournament.status}
          {configuredCategories.length > 0
            ? ` · ${configuredCategories.map((c) => tournamentCategoryLabel(c, locale)).join(", ")}`
            : ""}
        </p>
        {tournament.description ? (
          <p className="text-sm text-white/80 mt-2">{tournament.description}</p>
        ) : null}
        <div className="mt-2 text-xs text-[var(--foreground-muted)] space-y-1">
          {tournament.startsAt ? <p>Début : {new Date(tournament.startsAt).toLocaleString()}</p> : null}
          {tournament.endsAt ? <p>Fin : {new Date(tournament.endsAt).toLocaleString()}</p> : null}
          {tournament.entryFeeCents != null ? (
            <p>
              Frais : {tournamentEntryFeeAmount(tournament.entryFeeCents).toFixed(2)} TND
              {tournament.status === "registration_open"
                ? " · paiement Jetons KIF ou sur place"
                : ""}
            </p>
          ) : null}
        </div>
      </header>

      {tournament.status !== "draft" && tournament.status !== "cancelled" ? (
        <p className="text-xs text-[var(--foreground-muted)]">
          <a
            href={`/${locale}/tournaments/${tournamentId}/display`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[var(--gold)] hover:underline"
          >
            Ouvrir l’écran d’affichage (TV)
          </a>
        </p>
      ) : null}

      <TournamentSponsorsPanel
        locale={locale}
        tournamentId={tournamentId}
        sponsorOptions={sponsorOptions}
        linkedSponsors={tournamentSponsors}
        isHost={isHost}
      />

      <TournamentClubInvitePanel
        locale={locale}
        tournamentId={tournamentId}
        currentClubId={managed.id}
        participatingClubs={participatingClubs}
      />

      <TournamentStaffPanel
        locale={locale}
        tournamentId={tournamentId}
        format={tournament.format}
        tournamentScope={tournament.tournamentScope}
        status={tournament.status}
        entries={entries}
        soloEntries={soloEntries}
        matches={matches}
        participatingClubs={participatingClubs}
        configuredCategories={configuredCategories}
        canGenerateSchedule={canGenerateSchedule}
        isHost={isHost}
      />
    </div>
  );
}
