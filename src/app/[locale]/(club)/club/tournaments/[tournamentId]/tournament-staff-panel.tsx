"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { formatSetScores } from "@/domain/rules/match-score";
import {
  assignTeamsToPools,
  computePoolStandings,
  parsePoolLabelFromRound,
} from "@/domain/rules/tournament-pools";
import {
  computeClubStandingsFromAmericano,
  computeClubStandingsFromTeamResults,
} from "@/domain/rules/tournament-club-standings";
import type { TournamentParticipatingClub } from "@/domain/rules/tournament-club-standings";
import { formatTournamentFormatLabel } from "@/domain/rules/tournament-americano";
import {
  findKnockoutRoundReadyToAdvance,
  isKnockoutBracketRound,
  knockoutRoundDisplayLabel,
} from "@/domain/rules/tournament-bracket";
import { tournamentCategoryLabel, filterItemsByCategory, listDisplayCategories, type TournamentCategory } from "@/domain/rules/tournament-categories";
import { MatchScoreForm } from "@/components/features/matches/match-score-form";
import {
  advanceKnockoutRoundAction,
  generateTournamentScheduleAction,
  updateTournamentStatusAction,
} from "@/modules/tournaments/actions";
import type { TournamentFormat, TournamentStatus, TournamentScope } from "@/domain/types/tournaments";
import type {
  TournamentMatchWithMeta,
  TournamentEntryWithNames,
  TournamentSoloEntryWithName,
} from "@/modules/tournaments/repository";

type Props = {
  locale: string;
  tournamentId: string;
  format: TournamentFormat;
  tournamentScope: TournamentScope;
  status: TournamentStatus;
  entries: TournamentEntryWithNames[];
  soloEntries: TournamentSoloEntryWithName[];
  matches: TournamentMatchWithMeta[];
  participatingClubs: TournamentParticipatingClub[];
  configuredCategories: TournamentCategory[];
  canGenerateSchedule: boolean;
  isHost: boolean;
};

const STATUS_FLOW: TournamentStatus[] = [
  "draft",
  "registration_open",
  "in_progress",
  "completed",
];

function nextStatus(s: TournamentStatus): TournamentStatus | null {
  const i = STATUS_FLOW.indexOf(s);
  if (i < 0 || i >= STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[i + 1]!;
}

function generateButtonLabel(format: TournamentFormat): string {
  if (format === "pools") return "Générer les poules";
  if (format === "americano") return "Générer les rotations";
  return "Générer le tableau (KO)";
}

function scheduleHint(format: TournamentFormat): string {
  if (format === "pools") {
    return "Poules de 4 équipes max — chaque équipe affronte les autres de sa poule. Classement sur les victoires.";
  }
  if (format === "americano") {
    return "Inscription solo — 4, 8, 12 ou 16 joueurs. Partenaires rotatifs ; classement sur les points marqués.";
  }
  return "Élimination directe — nombre d’équipes = puissance de 2 (4, 8, 16…).";
}

export function TournamentStaffPanel({
  locale,
  tournamentId,
  format,
  tournamentScope,
  status,
  entries,
  soloEntries,
  matches,
  participatingClubs,
  configuredCategories,
  canGenerateSchedule,
  isHost,
}: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string | null>(null);

  const ns = nextStatus(status);
  const activeEntries = entries.filter((e) => e.status !== "withdrawn");
  const activeSolo = soloEntries.filter((e) => e.status !== "withdrawn");

  const onStatus = async (s: TournamentStatus) => {
    setError("");
    setPending("status");
    const res = await updateTournamentStatusAction({ locale, tournamentId, status: s });
    setPending(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  };

  const onGenerate = async () => {
    setError("");
    setPending("gen");
    const res = await generateTournamentScheduleAction({ locale, tournamentId });
    setPending(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  };

  const onAdvanceKnockout = async (category: TournamentCategory | null, currentRound: string) => {
    setError("");
    setPending(`advance-${category ?? "open"}-${currentRound}`);
    const res = await advanceKnockoutRoundAction({
      locale,
      tournamentId,
      category,
      currentRound,
    });
    setPending(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  };

  const displayCategories = listDisplayCategories(
    configuredCategories,
    activeEntries,
    matches,
    activeSolo,
  );

  const clubStandings =
    tournamentScope === "interclub"
      ? format === "americano"
        ? computeClubStandingsFromAmericano(
            participatingClubs,
            activeSolo.map((e) => ({
              representingClubId: e.representingClubId,
              americanoPoints: e.americanoPoints,
            })),
          )
        : computeClubStandingsFromTeamResults(
            participatingClubs,
            activeEntries.map((e) => ({ id: e.id, representingClubId: e.representingClubId })),
            matches.map((m) => ({
              team1EntryId: m.team1EntryId,
              team2EntryId: m.team2EntryId,
              winnerTeam: m.winnerTeam,
            })),
          )
      : [];

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold uppercase tracking-wide text-[var(--gold)]">
        Format : {formatTournamentFormatLabel(format, locale)}
        {tournamentScope === "interclub" ? " · Inter-clubs" : ""}
      </p>

      {tournamentScope === "interclub" ? (
        <div className="rounded-xl border border-[var(--border)] p-3 space-y-2">
          <h3 className="text-xs font-bold uppercase text-[var(--foreground-muted)]">Clubs participants</h3>
          <ul className="text-sm text-white space-y-1">
            {participatingClubs.map((club) => (
              <li key={club.id} className="flex justify-between gap-2">
                <span>
                  {club.clubName}
                  {club.role === "host" ? " (hôte)" : ""}
                </span>
                <span className="text-[10px] uppercase text-[var(--foreground-muted)]">{club.status}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {clubStandings.length > 0 ? (
        <div className="rounded-xl border border-[var(--border)] p-3 space-y-2">
          <h3 className="text-xs font-bold uppercase text-[var(--foreground-muted)]">Classement par club</h3>
          <ul className="text-sm text-white space-y-1">
            {clubStandings.map((row, index) => (
              <li key={row.clubId} className="flex justify-between gap-2">
                <span>
                  {index + 1}. {row.clubName}
                </span>
                <span className="text-[var(--gold)] font-bold">
                  {format === "americano"
                    ? `${row.americanoPoints} pts`
                    : `${row.wins}V · ${row.losses}D`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {error ? <p className="text-xs font-semibold text-rose-400">{error}</p> : null}

      <div className="flex flex-wrap gap-2">
        {ns ? (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => onStatus(ns)}
            className="rounded-xl px-4 py-2 text-xs font-bold bg-white/10 text-white hover:bg-white/15"
          >
            Statut → {ns}
          </button>
        ) : null}
        {isHost ? (
          <button
            type="button"
            disabled={!canGenerateSchedule || pending !== null}
            onClick={onGenerate}
            className={cn(
              "rounded-xl px-4 py-2 text-xs font-bold",
              canGenerateSchedule && !pending
                ? "bg-[var(--gold)] text-white"
                : "bg-white/5 text-white/40",
            )}
          >
            {pending === "gen" ? "…" : generateButtonLabel(format)}
          </button>
        ) : (
          <p className="text-xs text-[var(--foreground-muted)]">
            Seul le club hôte génère le planning et saisit les scores.
          </p>
        )}
      </div>
      <p className="text-[10px] text-[var(--foreground-muted)]">{scheduleHint(format)}</p>

      {format === "knockout" && status === "in_progress" && isHost ? (
        <div className="flex flex-wrap gap-2">
          {displayCategories.map((category) => {
            const catMatches = filterItemsByCategory(matches, category);
            const ready = findKnockoutRoundReadyToAdvance(
              catMatches.map((m) => ({
                round: m.round,
                position: m.position,
                category: m.category,
                team1EntryId: m.team1EntryId,
                team2EntryId: m.team2EntryId,
                winnerTeam: m.winnerTeam,
              })),
              category,
            );
            if (!ready) return null;
            const pendingKey = `advance-${category ?? "open"}-${ready.currentRound}`;
            return (
              <button
                key={category ?? "open"}
                type="button"
                disabled={pending !== null}
                onClick={() => onAdvanceKnockout(category, ready.currentRound)}
                className={cn(
                  "rounded-xl px-4 py-2 text-xs font-bold",
                  pending === null
                    ? "bg-[var(--gold)] text-white"
                    : "bg-white/5 text-white/40",
                )}
              >
                {pending === pendingKey
                  ? "…"
                  : `Générer ${knockoutRoundDisplayLabel(ready.nextRound, locale)}${
                      displayCategories.length > 1
                        ? ` (${tournamentCategoryLabel(category, locale)})`
                        : ""
                    }`}
              </button>
            );
          })}
        </div>
      ) : null}

      {status !== "draft" && status !== "cancelled" ? (
        <a
          href={`/${locale}/tournaments/${tournamentId}/display`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xs font-bold text-[var(--gold)] hover:underline"
        >
          Ouvrir l’écran d’affichage (TV) ↗
        </a>
      ) : null}

      {format === "americano" ? (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase text-[var(--foreground-muted)]">
            Joueurs ({activeSolo.length})
          </h3>
          <ul className="text-sm text-white space-y-1">
            {activeSolo.map((e) => (
              <li key={e.id} className="flex justify-between gap-2">
                <span>
                  {e.playerName}
                  {e.category ? (
                    <span className="ml-2 text-[10px] uppercase text-[var(--foreground-muted)]">
                      {tournamentCategoryLabel(e.category, locale)}
                    </span>
                  ) : null}
                </span>
                <span className="text-[var(--gold)] font-bold">{e.americanoPoints} pts</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase text-[var(--foreground-muted)]">
            Équipes ({activeEntries.length})
          </h3>
          <ul className="text-sm text-white space-y-1">
            {activeEntries.map((e) => (
              <li key={e.id}>
                {e.player1Name} + {e.player2Name}
                {e.category ? (
                  <span className="ml-2 text-[10px] uppercase text-[var(--foreground-muted)]">
                    {tournamentCategoryLabel(e.category, locale)}
                  </span>
                ) : null}
                {e.seed != null ? ` · seed ${e.seed}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {format === "pools" ? (
        <div className="space-y-4">
          {displayCategories.map((category) => {
            const catEntries = filterItemsByCategory(activeEntries, category);
            const catMatches = filterItemsByCategory(matches, category);
            const labels = assignTeamsToPools(catEntries.length).map((p) => p.poolLabel);
            if (labels.length === 0) {
              return null;
            }
            return (
              <div key={category ?? "open"} className="space-y-3">
                {displayCategories.length > 1 ? (
                  <h4 className="text-xs font-bold uppercase text-[var(--gold)]">
                    {tournamentCategoryLabel(category, locale)}
                  </h4>
                ) : null}
                {labels.map((poolLabel) => {
                  const standings = computePoolStandings(
                    catEntries.map((e) => ({
                      id: e.id,
                      label: `${e.player1Name} / ${e.player2Name}`,
                    })),
                    catMatches.map((m) => ({
                      poolLabel: parsePoolLabelFromRound(m.round) ?? "",
                      team1EntryId: m.team1EntryId,
                      team2EntryId: m.team2EntryId,
                      winnerTeam: m.winnerTeam,
                    })),
                    poolLabel,
                  );
                  return (
                    <div key={`${category ?? "open"}-${poolLabel}`} className="rounded-xl border border-[var(--border)] p-3">
                      <h4 className="text-xs font-bold uppercase text-[var(--gold)] mb-2">
                        Poule {poolLabel}
                      </h4>
                      {standings.length === 0 ? (
                        <p className="text-xs text-[var(--foreground-muted)]">Pas encore de résultats.</p>
                      ) : (
                        <ul className="text-xs text-white space-y-1">
                          {standings.map((row, index) => (
                            <li key={row.entryId} className="flex justify-between">
                              <span>
                                {index + 1}. {row.label}
                              </span>
                              <span className="text-[var(--foreground-muted)]">
                                {row.wins}V · {row.losses}D
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase text-[var(--foreground-muted)]">Matchs</h3>
        {matches.length === 0 ? (
          <p className="text-sm text-[var(--foreground-muted)]">Aucun match généré.</p>
        ) : (
          <ul className="space-y-3">
            {matches.map((m) => {
              const e1 = entries.find((e) => e.id === m.team1EntryId);
              const e2 = entries.find((e) => e.id === m.team2EntryId);
              const poolLabel = parsePoolLabelFromRound(m.round);
              const americanoRound = m.round.startsWith("americano-r")
                ? m.round.replace("americano-r", "Rotation ")
                : null;
              const roundLabel = isKnockoutBracketRound(m.round)
                ? knockoutRoundDisplayLabel(m.round, locale)
                : poolLabel
                  ? `Poule ${poolLabel}`
                  : (americanoRound ?? m.round);

              return (
                <li
                  key={m.id}
                  className="rounded-xl border border-[var(--border)] bg-black/20 p-3 text-sm text-white"
                >
                  <p className="text-[10px] font-bold uppercase text-[var(--gold)]">
                    {m.category ? `${tournamentCategoryLabel(m.category, locale)} · ` : ""}
                    {roundLabel} · #{m.position + 1}
                  </p>
                  {format !== "americano" ? (
                    <>
                      <p className="mt-1">
                        <span className="text-slate-400">A</span>{" "}
                        {e1 ? `${e1.player1Name} / ${e1.player2Name}` : "—"}
                      </p>
                      <p>
                        <span className="text-slate-400">B</span>{" "}
                        {e2 ? `${e2.player1Name} / ${e2.player2Name}` : "—"}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xs text-[var(--foreground-muted)]">
                      Match Américano — 4 joueurs (voir page match pour détail)
                    </p>
                  )}
                  {m.winnerTeam ? (
                    <div className="mt-2 space-y-1">
                      <p className="text-emerald-400 font-bold">Vainqueur : équipe {m.winnerTeam}</p>
                      {m.setScores?.length ? (
                        <p className="text-xs text-[var(--foreground-muted)]">
                          Score : {formatSetScores(m.setScores)}
                        </p>
                      ) : null}
                    </div>
                  ) : m.matchId && isHost ? (
                    <div className="mt-3 border-t border-[var(--border)] pt-3">
                      <MatchScoreForm locale={locale} matchId={m.matchId} tournamentId={tournamentId} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
