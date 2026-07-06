"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { settleClubDebtAction } from "@/modules/club-debts/actions";
import { debtReasonLabel, type ClubDebtRow } from "@/modules/club-debts/types";
import { cn } from "@/lib/utils/cn";

type Props = {
  locale: string;
  debts: ClubDebtRow[];
  labels: {
    title: string;
    empty: string;
    markPaid: string;
    waive: string;
    amountLabel: string;
  };
};

export function ClubDebtsPanel({ locale, debts, labels }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const onSettle = async (debtId: string, status: "paid" | "waived") => {
    setError("");
    setPendingId(debtId);
    const res = await settleClubDebtAction({ locale, debtId, status });
    setPendingId(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  };

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-xl shadow-slate-200/80 overflow-hidden">
      <div className="p-4 border-b border-[var(--border)]">
        <h2 className="font-bold text-foreground text-sm">{labels.title}</h2>
        <p className="text-[10px] text-[var(--foreground-muted)] mt-0.5">
          {debts.length} {locale === "en" ? "pending" : "en attente"}
        </p>
      </div>
      {error ? <p className="px-4 pt-3 text-xs font-semibold text-rose-400">{error}</p> : null}
      {debts.length === 0 ? (
        <p className="p-4 text-sm text-[var(--foreground-muted)]">{labels.empty}</p>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {debts.map((debt) => (
            <li key={debt.id} className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-foreground text-sm truncate">{debt.playerName}</p>
                <p className="text-[11px] text-[var(--foreground-muted)]">
                  {debtReasonLabel(debt.reason, locale)} ·{" "}
                  {(debt.amountCents / 100).toFixed(2)} {debt.currency}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  disabled={pendingId !== null}
                  onClick={() => void onSettle(debt.id, "paid")}
                  className={cn(
                    "rounded-xl px-3 py-2 text-[10px] font-bold uppercase tracking-wider",
                    pendingId === debt.id
                      ? "bg-slate-100 text-white/40"
                      : "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25",
                  )}
                >
                  {labels.markPaid}
                </button>
                <button
                  type="button"
                  disabled={pendingId !== null}
                  onClick={() => void onSettle(debt.id, "waived")}
                  className={cn(
                    "rounded-xl px-3 py-2 text-[10px] font-bold uppercase tracking-wider",
                    pendingId === debt.id
                      ? "bg-slate-100 text-white/40"
                      : "bg-slate-100 text-white/70 hover:bg-white/15",
                  )}
                >
                  {labels.waive}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
