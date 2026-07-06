"use client";

import Link from "next/link";
import { Coins, Banknote, ShieldAlert } from "lucide-react";
import { formatKifAmount } from "@/domain/rules/kif-wallet";
import { cn } from "@/lib/utils/cn";

export type PlayerPaymentMethod = "wallet" | "on_site";

interface PaymentMethodSelectorProps {
  selected: PlayerPaymentMethod | null;
  onSelect: (method: PlayerPaymentMethod) => void;
  isRestricted: boolean;
  price: number;
  priceLabel?: string;
  walletBalance?: number;
  walletHref?: string;
  locale?: string;
  theme?: "dark" | "light";
}

export function PaymentMethodSelector({
  selected,
  onSelect,
  isRestricted,
  price,
  priceLabel = "Total",
  walletBalance = 0,
  walletHref,
  locale = "fr",
  theme = "dark",
}: PaymentMethodSelectorProps) {
  const isEn = locale === "en";
  const isLight = theme === "light";
  const balance = Number.isFinite(walletBalance) ? walletBalance : 0;
  const insufficient = price > 0 && balance < price;
  const walletDisabled = insufficient;
  const walletSelected = selected === "wallet" && !walletDisabled;

  const handleWalletClick = () => {
    if (walletDisabled) return;
    onSelect("wallet");
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span
          className={cn(
            "text-[10px] uppercase font-bold tracking-wider",
            isLight ? "text-slate-500" : "text-[var(--foreground-muted)]",
          )}
        >
          {isEn ? "Payment" : "Mode de paiement"}
        </span>
        {isRestricted && (
          <div className="flex items-center gap-1 text-amber-400">
            <ShieldAlert className="h-3 w-3" />
            <span className="text-[10px] font-medium">
              {isEn ? "KIF tokens required" : "Jetons KIF requis"}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleWalletClick}
          disabled={walletDisabled}
          aria-pressed={walletSelected}
          className={cn(
            "tap-target relative min-h-[88px] p-4 rounded-xl border-2 transition-all duration-100 touch-manipulation text-left",
            walletSelected
              ? isLight
                ? "border-sky-600 bg-sky-50"
                : "border-[var(--gold)] bg-[var(--gold)]/10"
              : walletDisabled
                ? isLight
                  ? "border-amber-300 bg-amber-50 opacity-80 cursor-not-allowed"
                  : "border-amber-500/35 bg-amber-500/5 opacity-80 cursor-not-allowed"
                : isLight
                  ? "border-slate-200 bg-white hover:border-slate-300 active:border-sky-400 active:scale-[0.98] cursor-pointer"
                  : "border-[var(--border)] bg-[var(--background)] [@media(hover:hover)]:hover:border-[var(--foreground-muted)] active:border-[var(--gold)]/50 active:scale-[0.98] cursor-pointer",
          )}
        >
          <div className="flex flex-col items-center gap-1.5 text-center">
            <Coins
              className={cn(
                "h-5 w-5",
                walletSelected
                  ? isLight
                    ? "text-sky-600"
                    : "text-[var(--gold)]"
                  : isLight
                    ? "text-slate-400"
                    : "text-[var(--foreground-muted)]",
              )}
            />
            <span
              className={cn(
                "text-xs font-bold",
                walletSelected
                  ? isLight
                    ? "text-sky-700"
                    : "text-[var(--gold)]"
                  : isLight
                    ? "text-slate-900"
                    : "text-foreground",
              )}
            >
              {isEn ? "KIF tokens" : "Jetons KIF"}
            </span>
            <span className={cn("text-[10px]", isLight ? "text-slate-500" : "text-[var(--foreground-muted)]")}>
              {priceLabel} · {price} DT
            </span>
            <span
              className={cn(
                "text-[10px] font-bold",
                insufficient ? "text-amber-600" : isLight ? "text-slate-700" : "text-white/80",
              )}
            >
              {isEn ? "Balance" : "Solde"} : {formatKifAmount(balance)}
            </span>
            {insufficient ? (
              <span className={cn("text-[10px] font-bold", isLight ? "text-amber-600" : "text-amber-300")}>
                {isEn ? "Insufficient balance" : "Solde insuffisant"}
              </span>
            ) : null}
            {insufficient && walletHref ? (
              <Link
                href={walletHref}
                className={cn(
                  "text-[10px] font-bold underline",
                  isLight ? "text-sky-600" : "text-[var(--gold)]",
                )}
                onClick={(e) => e.stopPropagation()}
              >
                {isEn ? "Top up" : "Recharger"}
              </Link>
            ) : null}
          </div>
          {walletSelected ? (
            <div
              className={cn(
                "absolute top-2 right-2 h-2 w-2 rounded-full",
                isLight ? "bg-sky-600" : "bg-[var(--gold)]",
              )}
            />
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => !isRestricted && onSelect("on_site")}
          disabled={isRestricted}
          aria-pressed={selected === "on_site" && !isRestricted}
          className={cn(
            "tap-target relative min-h-[88px] p-4 rounded-xl border-2 transition-all duration-100 touch-manipulation text-left",
            isRestricted
              ? isLight
                ? "border-slate-200 bg-slate-50 opacity-50 cursor-not-allowed"
                : "border-[var(--border)] bg-[var(--background)] opacity-50 cursor-not-allowed"
              : selected === "on_site"
                ? isLight
                  ? "border-sky-600 bg-sky-50 cursor-pointer"
                  : "border-[var(--gold)] bg-[var(--gold)]/10 cursor-pointer"
                : isLight
                  ? "border-slate-200 bg-white hover:border-slate-300 active:border-sky-400 active:scale-[0.98] cursor-pointer"
                  : "border-[var(--border)] bg-[var(--background)] [@media(hover:hover)]:hover:border-[var(--foreground-muted)] active:border-[var(--gold)]/50 active:scale-[0.98] cursor-pointer",
          )}
        >
          <div className="flex flex-col items-center gap-1.5 text-center">
            <Banknote
              className={cn(
                "h-5 w-5",
                selected === "on_site" && !isRestricted
                  ? isLight
                    ? "text-sky-600"
                    : "text-[var(--gold)]"
                  : isLight
                    ? "text-slate-400"
                    : "text-[var(--foreground-muted)]",
              )}
            />
            <span
              className={cn(
                "text-xs font-bold",
                selected === "on_site" && !isRestricted
                  ? isLight
                    ? "text-sky-700"
                    : "text-[var(--gold)]"
                  : isRestricted
                    ? isLight
                      ? "text-slate-400"
                      : "text-[var(--foreground-muted)]"
                    : isLight
                      ? "text-slate-900"
                      : "text-foreground",
              )}
            >
              {isEn ? "Pay at club" : "Payer sur place"}
            </span>
            <span className={cn("text-[10px]", isLight ? "text-slate-500" : "text-[var(--foreground-muted)]")}>
              {priceLabel} · {price} DT
            </span>
            <span className={cn("text-[10px]", isLight ? "text-slate-500" : "text-[var(--foreground-muted)]")}>
              {isEn ? "At the club desk" : "Au comptoir du club"}
            </span>
          </div>
          {selected === "on_site" && !isRestricted ? (
            <div
              className={cn(
                "absolute top-2 right-2 h-2 w-2 rounded-full",
                isLight ? "bg-sky-600" : "bg-[var(--gold)]",
              )}
            />
          ) : null}
        </button>
      </div>
    </div>
  );
}
