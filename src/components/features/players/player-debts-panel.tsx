"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { payClubDebtAction } from "@/modules/club-debts/actions";
import { debtReasonLabel, type ClubDebtRow } from "@/modules/club-debts/types";
import { formatKifAmount } from "@/domain/rules/kif-wallet";
import { cn } from "@/lib/utils/cn";

type Props = {
  locale: string;
  debts: ClubDebtRow[];
  walletBalance: number;
  labels: {
    title: string;
    hint: string;
    payCta: string;
    paying: string;
    topUpCta: string;
    insufficientBalance: string;
    paidSuccess: string;
  };
  walletHref: string;
};

export function PlayerDebtsPanel({ locale, debts, walletBalance, labels, walletHref }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (debts.length === 0) return null;

  const total = debts.reduce((sum, d) => sum + d.amountCents, 0) / 100;
  const en = locale === "en";

  const onPay = async (debtId: string, amountCents: number) => {
    setError("");
    setSuccess("");
    const amountDt = amountCents / 100;
    if (walletBalance < amountDt) {
      setError(labels.insufficientBalance);
      return;
    }

    setPendingId(debtId);
    const res = await payClubDebtAction({ locale, debtId });
    setPendingId(null);

    if (!res.ok) {
      if (res.code === "INSUFFICIENT_BALANCE") {
        setError(labels.insufficientBalance);
        return;
      }
      setError(res.error);
      return;
    }

    setSuccess(labels.paidSuccess);
    router.refresh();
  };

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-2">
            <p className="text-sm font-bold text-amber-900">{labels.title}</p>
            <p className="text-xs text-amber-800/90">{labels.hint}</p>
            <p className="text-[11px] text-amber-900/80">
              {en ? "Wallet balance" : "Solde Jetons KIF"} :{" "}
              <span className="font-semibold">{formatKifAmount(walletBalance)}</span>
            </p>
          </div>

          {error ? <p className="text-xs font-semibold text-rose-600">{error}</p> : null}
          {success ? <p className="text-xs font-semibold text-emerald-700">{success}</p> : null}

          <ul className="space-y-3">
            {debts.map((debt) => {
              const amountDt = debt.amountCents / 100;
              const canPay = walletBalance >= amountDt;
              return (
                <li
                  key={debt.id}
                  className="rounded-xl border border-amber-500/25 bg-white/40 p-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 text-xs text-amber-900/90">
                    <p className="font-semibold text-amber-900">{debt.clubName}</p>
                    <p>
                      {debtReasonLabel(debt.reason, locale)} · {amountDt.toFixed(2)} {debt.currency}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {canPay ? (
                      <button
                        type="button"
                        disabled={pendingId !== null}
                        onClick={() => void onPay(debt.id, debt.amountCents)}
                        className={cn(
                          "rounded-xl px-3 py-2 text-[10px] font-bold uppercase tracking-wider",
                          pendingId === debt.id
                            ? "bg-amber-900/10 text-amber-900/40"
                            : "bg-amber-600 text-white hover:bg-amber-700",
                        )}
                      >
                        {pendingId === debt.id ? labels.paying : labels.payCta}
                      </button>
                    ) : (
                      <Link
                        href={walletHref}
                        className="rounded-xl px-3 py-2 text-[10px] font-bold uppercase tracking-wider bg-amber-900/10 text-amber-900 hover:bg-amber-900/15"
                      >
                        {labels.topUpCta}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <p className="text-xs font-bold text-amber-900">
            {en ? "Total pending" : "Total en attente"} : {total.toFixed(2)} DT
          </p>
        </div>
      </div>
    </div>
  );
}
