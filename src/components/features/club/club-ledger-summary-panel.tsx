import Link from "next/link";
import { formatKifAmount } from "@/domain/rules/kif-wallet";
import { ledgerTypeLabel, type ClubLedgerSummary } from "@/modules/clubs/ledger-repository";

type Props = {
  locale: string;
  summary: ClubLedgerSummary;
  labels: {
    title: string;
    subtitle: string;
    total: string;
    bookings: string;
    matches: string;
    tournaments: string;
    recent: string;
    empty: string;
    viewPlayers: string;
  };
  playersHref: string;
};

export function ClubLedgerSummaryPanel({ locale, summary, labels, playersHref }: Props) {
  const isEn = locale === "en";

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-xl shadow-slate-200/80 overflow-hidden">
      <div className="p-4 border-b border-[var(--border)] flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-foreground text-sm">{labels.title}</h2>
          <p className="text-[10px] text-[var(--foreground-muted)] mt-0.5">{labels.subtitle}</p>
        </div>
        <p className="text-2xl font-black text-[var(--gold)]">{formatKifAmount(summary.totalCredits)}</p>
      </div>

      <div className="grid grid-cols-3 gap-px bg-[var(--border)]">
        {[
          { label: labels.bookings, value: summary.bookingCredits },
          { label: labels.matches, value: summary.matchCredits },
          { label: labels.tournaments, value: summary.tournamentCredits },
        ].map((item) => (
          <div key={item.label} className="bg-[var(--surface)] p-3 text-center">
            <p className="text-sm font-bold text-foreground">{formatKifAmount(item.value)}</p>
            <p className="text-[9px] uppercase tracking-wider text-[var(--foreground-muted)] mt-1">
              {item.label}
            </p>
          </div>
        ))}
      </div>

      <div className="p-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--foreground-muted)] mb-2">
          {labels.recent}
        </p>
        {summary.recent.length === 0 ? (
          <p className="text-sm text-[var(--foreground-muted)]">{labels.empty}</p>
        ) : (
          <ul className="space-y-2">
            {summary.recent.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-3 text-xs border-b border-[var(--border)] pb-2 last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground truncate">
                    {ledgerTypeLabel(entry.type, locale)}
                  </p>
                  <p className="text-[10px] text-[var(--foreground-muted)] truncate">
                    {entry.description ??
                      (isEn ? "KIF tokens credit" : "Crédit Jetons KIF")}
                  </p>
                </div>
                <span className="shrink-0 font-bold text-emerald-400">
                  +{formatKifAmount(entry.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link
          href={playersHref}
          className="mt-4 inline-block text-[10px] font-bold uppercase tracking-wider text-[var(--gold)] hover:underline"
        >
          {labels.viewPlayers}
        </Link>
      </div>
    </section>
  );
}
