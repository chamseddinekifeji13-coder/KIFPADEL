import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { listDiscoverableChampionships } from "@/modules/championships/repository";
import type { ChampionshipStatus } from "@/domain/types/championships";

type Props = { params: Promise<{ locale: string }> };

function statusLabel(status: ChampionshipStatus, labels: Record<string, string>): string {
  const map: Record<ChampionshipStatus, string> = {
    draft: labels.leaguesStatusDraft,
    registration_open: labels.leaguesStatusRegistrationOpen,
    active: labels.leaguesStatusActive,
    completed: labels.leaguesStatusCompleted,
    cancelled: labels.leaguesStatusCancelled,
  };
  return map[status] ?? status;
}

function normalizeSeasonLabelForDisplay(label: string, locale: string): string {
  const source = typeof label === "string" ? label : String(label ?? "");
  const trimmed = source.trim();
  if (!trimmed) return source;
  if (locale !== "fr") return trimmed;

  // Harmonise les variantes saisies sans accents en affichage joueur.
  return trimmed
    .replace(/\bETE\b/gi, "ÉTÉ")
    .replace(/\bHIVER\b/gi, "HIVER")
    .replace(/\bAUTOMNE\b/gi, "AUTOMNE")
    .replace(/\bPRINTEMPS\b/gi, "PRINTEMPS");
}

export default async function PlayerLeaguesPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dictionary = await getDictionary(locale as Locale);
  const playerLabels = dictionary.player;
  const champLabels = dictionary.championships;

  const leagues = await listDiscoverableChampionships();

  return (
    <div className="flex-1 p-4 space-y-6 max-w-lg mx-auto pb-24">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">{playerLabels.leaguesPlayerTitle}</h1>
        <p className="mt-1 text-sm text-slate-600">{playerLabels.leaguesPlayerSubtitle}</p>
      </header>

      {leagues.length === 0 ? (
        <p className="text-sm text-slate-600">{playerLabels.leaguesPlayerEmpty}</p>
      ) : (
        <ul className="space-y-3">
          {leagues.map((league) => (
            <li key={league.id}>
              <Link
                href={`/${locale}/leagues/${league.id}`}
                className="group block w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60"
              >
                <p className="font-bold text-slate-900">{league.title}</p>
                <p className="mt-1 text-xs text-slate-600">
                  {league.clubName ? `${league.clubName} · ` : ""}
                  {normalizeSeasonLabelForDisplay(league.seasonLabel, locale)} ·{" "}
                  {statusLabel(league.status, champLabels)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
