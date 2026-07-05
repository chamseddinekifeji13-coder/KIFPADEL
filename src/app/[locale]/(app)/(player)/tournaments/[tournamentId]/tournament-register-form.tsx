"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import { PaymentMethodSelector } from "@/components/features/bookings/payment-method-selector";
import { tournamentEntryFeeAmount, tournamentRequiresPayment } from "@/domain/rules/tournament-payment";
import { createTournamentEntryAction } from "@/modules/tournaments/actions";
import { tournamentCategoryLabel, type TournamentCategory } from "@/domain/rules/tournament-categories";
import type { ProfilePick } from "@/modules/tournaments/repository";

type Props = {
  locale: string;
  tournamentId: string;
  partners: ProfilePick[];
  canRegister: boolean;
  categories: TournamentCategory[];
  entryFeeCents: number | null;
  walletBalance: number;
};

export function TournamentRegisterForm({
  locale,
  tournamentId,
  partners,
  canRegister,
  categories,
  entryFeeCents,
  walletBalance,
}: Props) {
  const router = useRouter();
  const [partnerId, setPartnerId] = useState("");
  const [category, setCategory] = useState<TournamentCategory | "">(
    categories.length === 1 ? categories[0]! : "",
  );
  const [paymentMethod, setPaymentMethod] = useState<"wallet" | "on_site" | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const feeAmount = tournamentEntryFeeAmount(entryFeeCents);
  const requiresPayment = tournamentRequiresPayment(entryFeeCents);
  const isEn = locale === "en";

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!canRegister) return;
    if (categories.length > 1 && !category) {
      setError("Choisis une catégorie.");
      return;
    }
    if (requiresPayment && !paymentMethod) {
      setError(isEn ? "Choose a payment method." : "Choisis un mode de paiement.");
      return;
    }
    setPending(true);
    try {
      const res = await createTournamentEntryAction({
        locale,
        tournamentId,
        partnerPlayerId: partnerId,
        category: category || undefined,
        paymentMethod: paymentMethod ?? undefined,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  if (!canRegister) {
    return (
      <p className="text-sm text-amber-700 bg-amber-500/10 rounded-xl p-3">
        Les inscriptions ne sont pas ouvertes pour ce tournoi.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-bold text-slate-900">S&apos;inscrire en équipe</h3>
      <p className="text-xs text-slate-500">
        Tu seras enregistré comme joueur 1 ; choisis ton partenaire (joueur 2).
      </p>
      {requiresPayment ? (
        <p className="text-xs font-semibold text-slate-700">
          {isEn ? "Entry fee" : "Frais d’inscription"} : {feeAmount.toFixed(2)} DT
        </p>
      ) : null}
      {categories.length > 1 ? (
        <select
          required
          value={category}
          onChange={(e) => setCategory(e.target.value as TournamentCategory)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">— Catégorie —</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {tournamentCategoryLabel(cat, locale)}
            </option>
          ))}
        </select>
      ) : categories.length === 1 ? (
        <p className="text-xs font-semibold text-slate-700">
          Catégorie : {tournamentCategoryLabel(categories[0]!, locale)}
        </p>
      ) : null}
      <select
        required
        value={partnerId}
        onChange={(e) => setPartnerId(e.target.value)}
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
      >
        <option value="">— Partenaire —</option>
        {partners.map((p) => (
          <option key={p.id} value={p.id}>
            {p.display_name ?? p.id.slice(0, 8)}
          </option>
        ))}
      </select>
      {requiresPayment ? (
        <PaymentMethodSelector
          locale={locale}
          theme="light"
          selected={paymentMethod}
          onSelect={setPaymentMethod}
          isRestricted={false}
          price={feeAmount}
          priceLabel={isEn ? "Entry fee" : "Inscription"}
          walletBalance={walletBalance}
          walletHref={`/${locale}/profile/wallet`}
        />
      ) : null}
      {error ? <p className="text-xs text-rose-600 font-semibold">{error}</p> : null}
      <button
        type="submit"
        disabled={pending || !partnerId || (requiresPayment && !paymentMethod)}
        className={cn(
          "w-full rounded-xl py-2 text-sm font-bold",
          pending ? "bg-slate-200 text-slate-500" : "bg-slate-900 text-white",
        )}
      >
        {pending
          ? "…"
          : requiresPayment
            ? isEn
              ? `Confirm · ${feeAmount.toFixed(2)} DT`
              : `Confirmer · ${feeAmount.toFixed(2)} DT`
            : "Confirmer l’inscription"}
      </button>
    </form>
  );
}
