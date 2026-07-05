"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import { PaymentMethodSelector } from "@/components/features/bookings/payment-method-selector";
import { tournamentEntryFeeAmount, tournamentRequiresPayment } from "@/domain/rules/tournament-payment";
import { createTournamentSoloEntryAction } from "@/modules/tournaments/actions";
import { tournamentCategoryLabel, type TournamentCategory } from "@/domain/rules/tournament-categories";

type Props = {
  locale: string;
  tournamentId: string;
  canRegister: boolean;
  categories: TournamentCategory[];
  entryFeeCents: number | null;
  walletBalance: number;
};

export function TournamentSoloRegisterForm({
  locale,
  tournamentId,
  canRegister,
  categories,
  entryFeeCents,
  walletBalance,
}: Props) {
  const router = useRouter();
  const [category, setCategory] = useState<TournamentCategory | "">(
    categories.length === 1 ? categories[0]! : "",
  );
  const [paymentMethod, setPaymentMethod] = useState<"wallet" | "on_site" | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const feeAmount = tournamentEntryFeeAmount(entryFeeCents);
  const requiresPayment = tournamentRequiresPayment(entryFeeCents);
  const isEn = locale === "en";

  if (!canRegister) {
    return null;
  }

  const onRegister = async () => {
    setError("");
    if (categories.length > 1 && !category) {
      setError("Choisis une catégorie.");
      return;
    }
    if (requiresPayment && !paymentMethod) {
      setError(isEn ? "Choose a payment method." : "Choisis un mode de paiement.");
      return;
    }
    setPending(true);
    const res = await createTournamentSoloEntryAction({
      locale,
      tournamentId,
      category: category || undefined,
      paymentMethod: paymentMethod ?? undefined,
    });
    setPending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  };

  return (
    <div className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-white">
      <h2 className="text-sm font-bold text-slate-800">Inscription Américano (solo)</h2>
      <p className="text-xs text-slate-500">
        Tu seras associé à différents partenaires à chaque rotation. Le classement se fait sur les
        points marqués.
      </p>
      {requiresPayment ? (
        <p className="text-xs font-semibold text-slate-700">
          {isEn ? "Entry fee" : "Frais d’inscription"} : {feeAmount.toFixed(2)} DT
        </p>
      ) : null}
      {categories.length > 1 ? (
        <select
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
      {error ? <p className="text-xs font-semibold text-rose-600">{error}</p> : null}
      <button
        type="button"
        disabled={pending || (requiresPayment && !paymentMethod)}
        onClick={onRegister}
        className={cn(
          "w-full rounded-xl py-3 text-sm font-bold",
          pending ? "bg-slate-200 text-slate-500" : "bg-sky-600 text-white hover:bg-sky-700",
        )}
      >
        {pending
          ? "Inscription…"
          : requiresPayment
            ? isEn
              ? `Register · ${feeAmount.toFixed(2)} DT`
              : `M’inscrire · ${feeAmount.toFixed(2)} DT`
            : "M’inscrire"}
      </button>
    </div>
  );
}
