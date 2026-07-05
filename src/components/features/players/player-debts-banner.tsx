import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { debtReasonLabel, type ClubDebtRow } from "@/modules/club-debts/repository";

type Props = {
  locale: string;
  debts: ClubDebtRow[];
  title: string;
  hint: string;
  bookingsHref: string;
};

export function PlayerDebtsBanner({ locale, debts, title, hint, bookingsHref }: Props) {
  if (debts.length === 0) return null;

  const total = debts.reduce((sum, d) => sum + d.amountCents, 0) / 100;

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-bold text-amber-900">{title}</p>
          <p className="text-xs text-amber-800/90">{hint}</p>
          <ul className="text-xs text-amber-900/80 space-y-1">
            {debts.map((debt) => (
              <li key={debt.id}>
                <span className="font-semibold">{debt.clubName}</span> —{" "}
                {debtReasonLabel(debt.reason, locale)} ·{" "}
                {(debt.amountCents / 100).toFixed(2)} {debt.currency}
              </li>
            ))}
          </ul>
          <p className="text-xs font-bold text-amber-900">
            {locale === "en" ? "Total pending" : "Total en attente"} : {total.toFixed(2)} DT
          </p>
          <Link href={bookingsHref} className="inline-block text-xs font-bold text-amber-900 underline">
            {locale === "en" ? "View my bookings" : "Voir mes réservations"}
          </Link>
        </div>
      </div>
    </div>
  );
}
