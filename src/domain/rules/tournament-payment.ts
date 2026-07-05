/** Montant d'inscription en DT à partir des centimes stockés en base. */
export function tournamentEntryFeeAmount(entryFeeCents: number | null | undefined): number {
  if (entryFeeCents == null || entryFeeCents <= 0) return 0;
  const cents = Math.round(entryFeeCents);
  return cents / 100;
}

export function tournamentRequiresPayment(entryFeeCents: number | null | undefined): boolean {
  return tournamentEntryFeeAmount(entryFeeCents) > 0;
}
